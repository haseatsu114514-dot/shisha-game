// 工程に応じた人物・手元を既存の台へ重ねる。実入力の穴あけと吸引中の泡を表示する。
import { el } from "../core/util.js";
import { bgUrl, makingUrl, portraitInfo } from "../core/data.js";
import { state, timeOfDay } from "../core/state.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { artImg, standArt, standHeight, mountedBowlArt, bowlArtFiles } from "./art.js";
import { buildWorkerActions, workerSceneKey, workerImage } from "./worker-scenes.js";
import { buildWorkerHoles } from "./worker-holes.js";
import { imageReady } from "../core/ui.js";
import { renderSceneArt, sceneArtUrls } from "../core/scene-art.js";

/** 作業台の背景。店仕事の明示指定を優先し、大会は保存された制作の章に合わせる。 */
export function benchBgRef(cs) {
  if (cs?.venueBg) return cs.venueBg;
  if (cs?.mode === "tournament") {
    // 制作に章番号がない旧セーブも、再開した章の会場に戻す。
    const chapter = cs.chapter ?? state?.chapter;
    return TOURNAMENT_VENUE_BG[chapter] ?? TOURNAMENT_VENUE_BG[1];
  }
  return cs?.venue === "home" ? "bg_home" : "bg_tonari_inside";
}
/** 作業風景の左上の場所の札 */
export const benchPlaceTag = (cs) => cs?.venueLabel || (cs?.mode === "tournament" ? cs.eventTitle || "SMOKE CROWN CUP" : cs?.venue === "home" ? "HOME" : "TONARI");

export const WORKER_STEPS = {
  setup: "道具を選ぶ", mix: "香りを合わせる",
  pack: "葉を詰める", holes: "アルミに穴を開ける", vent: "蓋の通気を選ぶ", heat: "炭の焼け具合を確かめる",
  place: "炭を置く", steam: "蒸らしを待つ", pull: "煙の温度を合わせる",
  care: "最後の一口まで整える",
};

/** 作業台のシーシャ台（本体・ステム・受け皿・ボウル）。GAME OVER の影絵にも同じ組み方を使う。 */
export function buildHookahRig(cls) {
  const base = standArt(60, "worker-base");
  const bowl = artImg("bowl_empty_silicone.png", 29, "worker-bowl");
  base.style.bottom = "0px";
  bowl.style.bottom = `${standHeight(60) * .975}px`;
  return el(`div.${cls}`, { "aria-hidden": "true" }, [base, bowl]);
}

export function buildWorkerScene(cs) {
  // 固定CSSの顔位置・汗・息と蒸らし専用絵は旧版で配置済み。同じ版を保つ。
  const lessonOpening = step => cs.mode === "tutorial" && (!step || step === "mix");
  const faceUrl = face => portraitInfo("hajime", face, "classic")?.src;
  const openingUrl = faceUrl(lessonOpening("") ? "normal" : "serious");
  const calmUrl = makingUrl("hajime_steam_wait.png");
  const caption = el("span.bench-worker-caption", { text: "一台を仕上げる" });
  const actions = buildWorkerActions(refreshScene);
  const holes = buildWorkerHoles(() => { if (holes.available) refreshScene("holes"); });
  actions.root.append(holes.root);
  const equipment = buildHookahRig("worker-equipment");
  const baseH = standHeight(60) * .4;
  // 確定した水位（cs.water 0〜1）を、ベルの胴に溜まる水として描く。ガラスの奥に置き、半透明の本体越しに見せる。
  // 水面の高さだけを動かし、泡や判定とは分ける。cs.water が未設定の間は隠す。
  const waterLevel = el("div.worker-water-level", { "aria-hidden": "true", dataset: { test: "worker-water-level" },
    style: { bottom: `${baseH * .05}px`, width: `${60 * .60}px`, height: `${baseH * .5}px` },
  }, [el("i.worker-water-body"), el("i.worker-water-surface")]);
  const applyWaterLevel = (value) => {
    const has = Number.isFinite(value);
    waterLevel.hidden = !has;
    if (!has) return;
    const v = Math.max(0, Math.min(1, value));
    waterLevel.style.setProperty("--water-q", v.toFixed(3));
    waterLevel.dataset.band = v < .45 ? "low" : v > .55 ? "high" : "ideal";
  };
  applyWaterLevel(cs.water);
  const baseArt = equipment.querySelector(".worker-base");
  if (baseArt) equipment.insertBefore(waterLevel, baseArt); else equipment.append(waterLevel);
  const water = el("div.worker-water", { "aria-hidden": "true", dataset: { test: "worker-bubbles" },
    style: { bottom: `${baseH * .18}px`, height: `${baseH * .36}px` },
  }, Array.from({ length: 9 }, (_, i) => el("i", { style: { "--bubble-x": `${24 + (i * 19 % 53)}%`, "--bubble-delay": `${i * -.11}s` } })));
  equipment.append(water);
  const stage = el("div.bench-worker-stage", {
    role: "img", "aria-label": "はじめとシーシャの作業台を描いた静止イメージ",
    style: { backgroundImage: `url("${bgUrl(benchBgRef(cs), timeOfDay())}")` },
  }, [
    el("div.worker-counter", { style: { backgroundImage: `url("${makingUrl("bench_base.png")}")` } }),
    equipment,
    actions.root,
    el("div.worker-vignette"),
    // 疲れたときの汗と荒い息（TH43）。顔の横に出す。
    el("i.worker-sweat", { "aria-hidden": "true" }, [el("i"), el("i")]),
    el("i.worker-breath", { "aria-hidden": "true" }),
    el("span.worker-scene-tag", { text: benchPlaceTag(cs) }),
  ]);
  // 家の練習窓は家の背景を使うが、所持品の台は描かない。作業中に見せる台は大会用だけ（#873）。
  const homeBg = benchBgRef(cs) === "bg_home" ? bgUrl("bg_home", timeOfDay()) : null;
  if (homeBg) {
    const backdrop = el("div", { style: { position: "absolute", inset: "0", zIndex: "-1", pointerEvents: "none", backgroundSize: "cover", backgroundPosition: "35% center" } });
    renderSceneArt(backdrop, homeBg, { homeRigs: false });
    stage.prepend(backdrop);
  }
  // 名前と体調バッジは出さない。疲れは人物の表情と汗、吸引は水泡で伝える。
  const footer = el("div.bench-worker-name", [caption]);
  const root = el("div.bench-worker", { dataset: { test: "worker-window", step: "" } }, [
    stage, footer,
  ]);
  // 表情: 蒸らしの雑念（揺れ）を優先し、落ち着いているときは疲れ具合で変える（TH43）。
  let mental = "steady", fatigue = 0;
  const portraits = new Map();
  let actor, actorUrl, backupUrl, disposed = false;
  function refresh() {
    if (!disposed && root.isConnected) applyFace();
  }
  function refreshScene(key) {
    if (key === workerSceneKey(root.dataset.step, root.dataset.draw, cs.mode)) refresh();
  }
  const preparePortrait = url => {
    if (!url) return;
    if (!portraits.has(url)) {
      const img = el("img.worker-actor", { alt: "", draggable: false });
      portraits.set(url, workerImage(img, url, () => {
        const step = root.dataset.step;
        if (url === openingUrl || url === backupUrl || url === faceUrl(faceFor(step, mental)) || (url === calmUrl && wantsCalm(step, mental))) refresh();
      }));
    }
    return portraits.get(url).prepare();
  };
  const faceFor = (step, mood) => lessonOpening(step) ? "normal"
    : mood === "shaken" ? "surprise" : mood === "unsteady" ? "sad" : ["serious", "normal", "sad"][fatigue] || "serious";
  const isSettled = mood => mood === "steady" || mood === "clear";
  const wantsCalm = (step, mood) => ["steam", "timer"].includes(step) && isSettled(mood) && fatigue < 2;
  const drawCaption = kind => kind === "up" ? "上げ吸い…" : kind === "down" ? "下げ吸い…" : "温度を保ちながら吸う…";
  const applyFace = () => {
    const { step, draw } = root.dataset;
    const waiting = step === "steam";
    const face = faceFor(step, mental);
    const calm = waiting && wantsCalm(step, mental) && portraits.get(calmUrl)?.loaded;
    // 欲しい表情が届くまでは、読めている通常の立ち絵を表示する。
    const src = calm ? calmUrl : [faceUrl(face), actorUrl === calmUrl ? null : actorUrl, openingUrl, backupUrl]
      .find(url => portraits.get(url)?.loaded);
    if (src !== actorUrl) {
      actor?.remove();
      actorUrl = src;
      actor = portraits.get(src)?.img;
      if (actor) stage.prepend(actor);
    }
    root.dataset.face = face;
    root.dataset.waiting = String(!!calm);
    const sceneKey = workerSceneKey(step, draw, cs.mode);
    const scene = actions.show(sceneKey === "holes" && !holes.available ? null : sceneKey);
    root.dataset.scene = scene ? sceneKey : waiting ? "focus" : "fallback";
    root.dataset.artFallback = String(!!sceneKey && !scene);
    holes.show(sceneKey === "holes" && !!scene);
    const description = draw ? `はじめの作業風景：${drawCaption(draw)}。ベースの水が泡立っている`
      : scene?.description || `はじめの作業風景：${WORKER_STEPS[step] || "一台を仕上げる"}`;
    stage.setAttribute("aria-label", description);
    if (waiting) {
      caption.textContent = WORKER_STEPS.steam;
      const settled = isSettled(mental);
      stage.setAttribute("aria-label", calm ? (mental === "clear" ? "はじめが目を閉じ、無心で蒸らしを待つ" : "はじめが目を閉じて精神を集中し、蒸らしを待つ") : fatigue === 2 && settled ? "蒸らしを待つはじめの目元に疲れが出ている" : !settled ? "蒸らしを待つはじめの目元に動揺が出ている" : "はじめが集中して蒸らしを待つ");
    }
  };
  const requestFace = (step, mood) => preparePortrait(faceUrl(faceFor(step, mood)));
  const updateExpression = () => {
    void requestFace(root.dataset.step, mental);
    if (wantsCalm(root.dataset.step, mental)) void preparePortrait(calmUrl);
    applyFace();
  };
  const ready = Promise.all([
    preparePortrait(openingUrl),
    ...sceneArtUrls(homeBg, { homeRigs: false }).map(url => imageReady(url, 15000)),
  ]).then(([openingReady]) => {
    if (disposed) return;
    if (!openingReady) {
      backupUrl = faceUrl(lessonOpening("") ? "serious" : "normal");
      if (backupUrl !== openingUrl) void preparePortrait(backupUrl);
    }
    // 場面転換で挿入が遅れる間にも、最初に出す立ち絵を用意しておく。
    if (!root.isConnected) applyFace();
  });
  const prepare = step => {
    const key = workerSceneKey(step, null, cs.mode);
    void requestFace(step, "steady");
    return Promise.all([
      actions.prepare(key),
      key === "holes" ? holes.prepare() : null,
      wantsCalm(step, "steady") ? preparePortrait(calmUrl) : null,
      ["pull", "care"].includes(step) ? actions.prepare("inhale") : null,
    ]);
  };
  return { caption, footer, root, ready, prepare, dispose() {
    disposed = true;
    holes.dispose();
  }, setStep(step) {
    holes.reset();
    root.dataset.step = step;
    const installed = ["heat", "place", "timer", "steam", "pull", "care", "serve"].includes(step);
    const bowl = (installed && mountedBowlArt(cs, 26, "worker-bowl")) || artImg(bowlArtFiles(cs)[0], 26, "worker-bowl");
    bowl.style.bottom = `${standHeight(60) * .975}px`;
    equipment.querySelector(".worker-bowl")?.replaceWith(bowl);
    delete root.dataset.draw;
    mental = "steady"; root.dataset.mental = mental;
    caption.textContent = WORKER_STEPS[step] || "一台を仕上げる";
    applyFace();
    // 装飾だけを切り替える呼出しでも、必要な工程画像だけを裏で用意する（縦画面の非表示作業窓では通信・デコードを省く）。
    if (globalThis.document?.documentElement?.dataset?.vt !== "on") void prepare(step);
  }, punch(event) {
    if (root.dataset.step === "holes") holes.punch(event);
  }, setWater(value) {
    applyWaterLevel(value);
  }, setMental(level) {
    if (mental === level && root.dataset.mental === level) return;
    mental = level; root.dataset.mental = level;
    updateExpression();
  }, setFatigue(level) {
    if (fatigue === level && root.dataset.fatigue === String(level)) return;
    fatigue = level; root.dataset.fatigue = String(level);
    updateExpression();
  }, flinch() {
    root.classList.remove("flinch"); void root.offsetWidth; root.classList.add("flinch");
  }, setDraw(kind, duration = 0) {
    if (kind) {
      root.dataset.draw = kind;
      root.style.setProperty("--draw-duration", `${duration}ms`);
      applyFace();
      caption.textContent = drawCaption(kind);
    } else {
      delete root.dataset.draw;
      applyFace();
      caption.textContent = WORKER_STEPS[root.dataset.step] || "一台を仕上げる";
    }
  } };
}
