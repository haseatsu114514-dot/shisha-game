import { applyTournamentFormat, careRounds, tournamentFormat, tournamentSteps } from "./tournament-format.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { craftTest } from "./test-controls.js";
export { craftTest };
import { craftContext, craftMode, craftModeNote } from "./context.js";
// シーシャ作りのセッション（1台ぶんの状態）と作業台画面。
// 工程の中身は steps.js（選ぶ工程）と各ミニゲーム（holes/heat/steam/pull/care）。
// 大会では章の台本（chapters/ch1.js）が工程の間に実況や会話を挟むので、
// ここは「工程を1つずつ呼べる部品」を提供するだけにしている。
import { el, sleep } from "../core/util.js";
import { showScreen, setBg, retire, layers, flash, shake, imageReady, toast } from "../core/ui.js";
import { createRankMusic } from "./rank-music.js";
import { SE, craftMusicActive, createCraftRankCue, mountCraftMusic } from "../core/audio.js";
import { bgUrl, DB } from "../core/data.js";
import { equippedRigId, pickHomeRigId } from "../core/home-rig-pick.js";
import { state, timeOfDay, save } from "../core/state.js";
import { GAME_CRAFT_VERSION, renewalCraft } from "../core/craft-version.js";
import { currentCondition, addStamina, tier01 } from "../core/stats.js";
import { growthSkill, growthCraftCondition, growthLesson, precisionBonuses, LESSON_TUNING, SKILL_TUNING } from "../core/growth-effects.js";
import { noteGrowthCraftOwner } from "../core/growth-memory.js";
import { buildWorkerScene, WORKER_STEPS, benchBgRef } from "./worker.js";
import { sceneArtUrls } from "../core/scene-art.js";
import { buildAudience, audienceFor } from "./audience.js";
import { buildGuide, STEP_BRIEFS, TUTORIAL_STEP_HELP } from "./bench-ui.js";
import { evaluationOf } from "./feedback.js";
import { clearComments, completed } from "./broadcast.js";
import { isRainy } from "../daily/weather.js";
import { runHoles } from "./holes.js";
import { availableHoleTemplates } from "./holes_templates.js";
import { runHeat } from "./heat.js";
import { runSteamDodge } from "./steam.js";
import { runCare, runPull } from "./pull.js";
import { applyCraftSkin, craftSkinUrls } from "./skin.js";
import { createDrawGauge, updateDrawGauge } from "./draw-gauge.js";
import { drawWeightFor, drawWeightLabel } from "./weight.js";
import { drawResistance } from "./draw-feel.js";
import { buildMixTemperatureGauge } from "./thermometer.js";
import { buildThermalAtmosphere } from "./thermal.js";
import { buildPanelSmoke } from "./smoke-art.js";
import { temperatureAfterSteam, rollSteamVariation } from "./conditions.js";
import { steamEnvironment, steamForecastProfile } from "./steam-climate.js";
import { screenBlast } from "./blast.js";
import { artImg } from "./art.js";
import { LEAF_MAX, flavorLeafStages, flavorLeafDescription, ensureFlavorLife } from "./flavor-life.js";
import { buildCraftProgress } from "./progress.js";
import { warmCraftAssets } from "./readiness.js";
import { prepareBenchEntry, craftStylesReady } from "./loading.js";
import { applyCoalTraining } from "./coals.js";
import { attachBenchAppearance } from "../appearance/bench.js";
import { mountCraftRank, craftRankProgress, CRAFT_GRADES } from "./rank-hud.js";
import { craftRankThresholds } from "./common.js";
import { climbingCraftScore, volkStepBonus } from "./score.js";
import { cumulativeRankScore, cumulativeRankFloors, cumulativeRankMeasured, cumulativeRankWindow, guardRankDrop, guardedRankValue, guardCareStart, careOperated, expireCareStartGuard } from "./cumulative-rank.js";
import { growthEnabled, levelGrowth } from "../core/growth-mode.js";
import { buildRigRecord } from "./rig-record.js";
import { buildRivalWindows } from "./rival-windows.js";
import { demoFor, openDemoSheet } from "./demo.js";
import { craftStageEnabled } from "./stage-layout.js";
import { assistBenchNote } from "./retry-assist-level.js";

// ライバルの顔アイコンを読むまでの間（作業台の準備が済んでから）
const RIVAL_FACE_DELAY_MS = 1200;

/**
 * テスト用フック。auto を "good" / "bad" にすると、各ミニゲームが操作なしで
 * その腕前相当の結果を出して進む（UIの流れ自体は通常どおり通る）。
 */


export const MODE_LABEL = { tutorial: "LESSON", drill: "PRACTICE", rehearsal: "REHEARSAL", tournament: "SMOKE CROWN CUP", home: "HOME SHISHA" };
const MODE_NOTE = { tutorial: "レッスン", drill: "練習モード", rehearsal: "リハーサル", tournament: "大会", home: "寝る前の一台" };

// 自主練のメニュー（本番のミニゲームを単体で回す）
export const DRILLS = {
  holes: { label: "アルミ穴あけ", desc: "アルミに均等な穴を開ける", stats: ["technique", "sense"] },
  heat: { label: "炭焼き", desc: "炭がフラッシュする取り頃を見極める", stats: ["sense", "insight"] },
  steam: { label: "蒸らし", desc: "待つ間の雑念を避け続ける", stats: ["guts", "insight"] },
  pull: { label: "吸い出し", desc: "吸い方で熱を適温へ運ぶ", stats: ["technique", "sense"] },
  care: { label: "熱管理（本番形式）", desc: "炭の交換と吸い方で適温を保つ", stats: ["technique", "sense"] },
};

export function newSession(mode) {
  // 大会の焦げ経路は高温側の実在する条件を固定する。通常プレイと他の自動操作は同じ抽選を使う。
  const steamVariation = craftTest.auto === "burn" ? { offset: .05, transfer: 1.08 } : rollSteamVariation();
  // 作り始めたときの台を一台分固定する。レッスンは店の台、ミャアは家でのみ使用。
  const equip = { ...state.equip };
  if (mode === "tutorial") delete equip.rig;
  else equip.rig = mode === "home" ? pickHomeRigId(state.owned, equip.rig) : equippedRigId(state);
  const cs = {
    mode,
    ...(mode === "tournament" && state.chapter <= 4 ? { tastingVersion: 1 } : {}),
    craftVersion: GAME_CRAFT_VERSION,
    chapter: state.chapter,
    audienceIds: audienceFor(mode, state.chapter),
    condition: growthCraftCondition(state, mode, currentCondition()), // 本番の胆力はこの一台だけ
    environment: { ...steamEnvironment(isRainy(), state.day, state.weatherSeed ?? 0, timeOfDay()), ...(growthLesson(state,"M-W5") ? { precision:true, precisionAmount:LESSON_TUNING.climateVariation } : {}) },
    steamVariation,
    steamPrediction: steamForecastProfile(tier01("insight"), steamVariation,
      { readBonus: growthSkill(state, "K14") ? SKILL_TUNING.forecastRead : 0 }),
    masteryAtStart: { ...state.flavorMastery }, // 練習後の成長で、作り終えた一台の評価を変えない
    equip,
    rokuroPieces: { ...state.flags?._rokuro_pieces },
    appearance: { ...state.appearance },
    mix: {},
    mixInfo: null,
    pack: null,
    availableHoleTemplateIds: availableHoleTemplates(state.flags).map((template) => template.id),
    holeTemplateId: null,
    holes: null,
    heat: null,
    place: null,
    steamSeconds: null,
    steam: null,
    pull: null,
    pullDone: false,
    care: null,
    careHistory: [],
    stats: null,
    total: 0,
    arcade: { total: 0, parts: {} },
    retryUsed: false,
  };
  if (mode === "tournament") applyTournamentFormat(cs);
  applyCoalTraining(cs, state.flags);
  // E07(#1081): 葉の持ち/消耗は一台の全工程で共有する状態として、ここで一度だけ生む。
  // 蒸らし・提供で傷んだ葉を、調整（熱管理）や場面切替・SAVE/LOAD で新品へ戻さない。
  ensureFlavorLife(cs);
  noteGrowthCraftOwner(cs, state);
  return cs;
}

let bench = null;
const BENCH_LOADING_LABEL = "作業台を準備しています…";

const benchBackdrop = cs => bgUrl(benchBgRef(cs), timeOfDay());
const usesSmokeArt = step => ["timer", "steam", "pull", "care", "care1", "care2", "care3"].includes(step);
const PORTRAIT_CRAFT_STEPS = new Set(["water", "mix", "pack", "holes", "heat", "timer", "steam", "pull", "care", "care1", "care2", "care3"]);
const isPortraitMode = () => globalThis.document?.documentElement?.dataset?.vt === "on";
const isPortraitCraftStep = step => isPortraitMode() && PORTRAIT_CRAFT_STEPS.has(step);
const needsPanelSmoke = () => !craftStageEnabled() && !isPortraitMode();

/** 入場が決まった会話から、同じ URL の取得とデコードを先行させる。制作状態や画面はまだ作らない。 */
export function warmBenchEntry(mode, step = "setup", { timeout = null } = {}) {
  // 会話中の先読みは失敗しても進行を止めない。入場ゲートで再試行して必ず待つ。
  craftStylesReady(mode)?.catch(() => {});
  const chapter = state.chapter;
  const cs = { mode, chapter, audienceIds: audienceFor(mode, chapter) };
  // imageReady が入場時や別経路からの同じ URL をまとめる。実際の画面ではその時点の素材を選ぶ。
  // 先読みだけなら、入場の待機上限を会話中に使い切らない。
  const firstStep = warmCraftAssets(mode, { cs, step, timeout });
  for (const url of [...sceneArtUrls(benchBackdrop(cs), { homeRigs: false }), ...craftSkinUrls()]) imageReady(url, null);
  return firstStep;
}

// 同時に待つベース/工程の準備を一つにまとめる。作りパート内ではローディング漫画を出さず、長く待つ時だけ軽い表示を添える。
function waitForBenchAssets(b, task, assets = task, notice = true) {
  b.pendingWork = (b.pendingWork || 0) + 1;
  b.pendingAssets = (b.pendingAssets || 0) + 1;
  b.root.inert = true;
  b.root.setAttribute("aria-busy", "true");
  // 作りパート内の素材待ちに漫画つきロード画面は出さない（2026-12-04 正本／2026-12-05 #4821 仕様訂正）。
  // 待ちが長いときだけ、従来の小さい表示を出す。
  if (notice && !b.loadingTimer && !b.loading) b.loadingTimer = setTimeout(() => {
    b.loadingTimer = null;
    if (!b.pendingAssets || !b.root.isConnected) return;
    b.loading = el("div.craft-loading", { role: "status", dataset: { test: "craft-loading" }, text: BENCH_LOADING_LABEL });
    b.root.append(b.loading);
  }, 220);
  const assetsReady = Promise.resolve(assets).finally(() => {
    if (--b.pendingAssets) return;
    clearTimeout(b.loadingTimer); b.loadingTimer = null;
    b.loading?.remove(); b.loading = null;
  });
  const complete = Promise.all([task, assetsReady]).finally(() => {
    if (--b.pendingWork) return;
    b.root.inert = false;
    b.root.removeAttribute("aria-busy");
  });
  return Object.assign(complete, { assetsReady });
}

// 縦の作業台では工程名と助言を直接読む。通気など本編の作業台をそのまま見せる時だけ見出しを組む。
function benchHeading(cs) {
  const title = el("div.bench-title"), hint = el("div.bench-hint");
  const mode = el("span.bench-mode", [craftMode(cs, MODE_LABEL), el(cs.retryAssist ? "small.retry-assist" : "small", {
    text: cs.retryAssist ? assistBenchNote(cs) : craftModeNote(cs, MODE_NOTE),
  })]);
  return { title, hint, mode, heading: el("div.bench-heading", [title, hint]) };
}

function setHeading(b, title, hint) {
  b.root.craftTitle = title;
  b.root.craftHint = hint;
  if (b.title) b.title.textContent = title;
  if (b.hint) b.hint.textContent = hint;
}

/**
 * 作業台画面を開く（すでに開いていれば再利用）。
 * 戻り値の panel に各工程が中身を描き、左側は作業風景の静止モックアップ。
 */
export function openBench(cs, { steps = [], entryStep = steps[0]?.[0] || "setup", entryAssets = null } = {}) {
  // 第2〜4章は保存済みの一台を直接復元する。完了済みの採点は保持し、再開する作業台も統一する。
  steps = tournamentSteps(cs, steps);
  if (!cs.preview) cs.craftVersion = GAME_CRAFT_VERSION;
  applyCoalTraining(cs, state.flags);
  // 会話のあとに作業台へ戻るときも、作業台の背景（暗めの会場／店）に戻す
  // 制作中は大会用の台だけを見せる。家背景に所持品の台を重ねない（#873）。
  const bg = () => setBg(benchBackdrop(cs), { tint: "dim", fast: true, ready: craftSkinUrls(), homeRigs: false });
  if (bench && bench.cs === cs && bench.root.isConnected && !bench.root.classList.contains("done")) {
    const background = bg();
    bench.ready = waitForBenchAssets(bench, Promise.all([bench.ready, background]),
      Promise.all([bench.ready.assetsReady, background.assetsReady]));
    return bench;
  }
  // 工程ごとに保存から一台を複製する大会では、連続する作業台に曲と停止処理を引き継ぐ。
  const carry = !cs.preview && cs.mode === "tournament" && bench?.owner === state &&
    bench.cs.mode === cs.mode && bench.cs.chapter === cs.chapter && !bench.disposed &&
    bench.releaseMusic && craftMusicActive(bench.music);
  const music = carry ? bench.music : null;
  const releaseMusic = carry ? bench.releaseMusic : null;
  if (carry) bench.releaseMusic = null;
  bench?.dispose();
  const entry = cs.preview ? null : new AbortController();
  const stylesReady = craftStylesReady(cs.mode, entry?.signal);
  // 縦の各工程は自前の作業風景・温度計を持つ。従来の作業風景は
  // 実物を縦に配置する工程（通気と0分蒸らし）に入った時だけ準備する。
  const direct = portraitOnly() && !cs.preview;
  const worker = direct ? null : buildWorkerScene(cs);
  const audience = buildAudience(cs, { direct });
  const labels = direct ? null : benchHeading(cs);
  const iconRail = craftStageEnabled() && !renewalCraft(cs);
  const phaseProgress = buildCraftProgress(steps, { iconRail, direct });
  const progress = phaseProgress.root, progressCount = phaseProgress.count;
  const guide = direct ? null : buildGuide();
  const panel = el("div.bench-panel");
  // TH62: 顔のバッジは廃止。疲れは作業中のはじめの表情と汗で見せる。
  const leaf = direct ? null : buildLeafIcon();
  worker?.footer.append(leaf.root);
  // 版（リニューアル／桜井版・CRN16）は CSS とカウントダウン（core/ui.js）が見る
  const root = el("div.bench", { dataset: { mode: cs.mode, chapter: cs.chapter, ...(cs.practiceKind ? { practiceKind: cs.practiceKind } : {}), craftVersion: renewalCraft(cs) ? "renewal" : "sakurai" } }, [
    el("div.bench-top", [labels?.mode, progress]),
    el("div.bench-left", [
      worker?.root,
      audience?.root,
    ]),
    el("div.bench-right", [el("div.bench-head", [labels?.heading, guide?.root]), panel]),
  ]);
  const panelSmoke = direct ? null : buildPanelSmoke(root);
  if (panelSmoke) root.querySelector(".bench-right").prepend(panelSmoke.root);
  applyCraftSkin(root);
  const thermal = direct ? null : buildThermalAtmosphere(root, worker, cs);
  showScreen("bench", root, { ready: stylesReady });
  root.craftProgress = phaseProgress.state;
  root.craftGuide = guide?.root ?? portraitGuide(root, panel);
  panel.addGuideExtra = entries => root.craftGuide.extras?.unshift(...entries);
  bench = { cs, owner:state, direct, steps, iconRail, root, worker, audience, panel, labels, title: labels?.title, hint: labels?.hint, guide, progress, progressCount, phaseProgress, thermal, leaf, panelSmoke,
    sequence: steps.map(([id]) => id), prefetchSteps: new Set() };
  const b = bench;
  let mounted = root.isConnected;
  let finishMount = () => {};
  const mountReady = mounted ? Promise.resolve() : new Promise(resolve => { finishMount = resolve; });
  const observer = new MutationObserver(records => {
    // 幕で一時的に空になる。挿入前は別の画面が確定したときだけ破棄する。
    const connected = root.isConnected;
    if (!mounted && connected) {
      mounted = true;
      finishMount();
    }
    const screenChanged = records.some(record => record.target === layers.screen && record.attributeName === "data-screen");
    if (root.classList.contains("done") || (!connected && (mounted || screenChanged))) b.dispose();
  });
  b.dispose = () => {
    if (b.disposed) return;
    b.disposed = true;
    entry?.abort();
    observer.disconnect();
    finishMount();
    thermal?.dispose();
    b.worker?.dispose();
    b.rankCue?.stop();
    b.releaseMusic?.();
    b.rankHud?.dispose();
    b.rivals?.dispose();
  };
  stylesReady?.catch(b.dispose);
  observer.observe(layers.screen, { childList: true, attributes: true, attributeFilter: ["data-screen"] });
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  // 再開時には工程表を省略する呼び出しもある。その場合は保存済みの配点と盤を引き継ぐ。
  if (bench.sequence.length) {
    // 同じ一台の続きで作業台を開き直す時は、済んだ工程の配点を捨てない（#5958）。
    // 調整だけの作業台が吸い出しまでの工程を rankSteps から落とすと、累積ランクが崩れる。
    const addedCare = cs.rankSteps?.length && cs.pullDone && !cs.failed
      ? bench.sequence.find(key => key.startsWith("care") && !cs.rankSteps.includes(key)) : null;
    if (addedCare) {
      // 調整が採点対象に加わる前の実点を覚え、未操作の開始時点で段が落ちないよう守る。
      guardCareStart(cs, cumulativeRankScore(cs, DB.flavorById), addedCare);
    }
    cs.rankSteps = [...new Set([...(cs.rankSteps || []), ...bench.sequence])];
    if (levelGrowth() && cs.rankBoardNodes == null) cs.rankLevel ??= state.growth?.level || 1;
    else cs.rankBoardNodes ??= growthEnabled() ? new Set(state.growth?.nodes || []).size : 0;
  }
  // レッスンも大会と同じ暫定ランクを表示。配合だけの接客と、前工程を補う単工程ドリルは総合を捏造しない。
  const rankedLesson = steps.some(([id]) => ["setup", "water", "holes", "heat", "pull", "care1", "care2", "care3"].includes(id));
  if (cs.mode !== "drill" && (cs.mode !== "tutorial" || rankedLesson)) {
    bench.rankHud = mountCraftRank(root.querySelector(".bench-top"), null, { preserveMode: true, direct });
    root.craftRank = bench.rankHud.state;
    const query = globalThis.location?.search;
    if (!cs.preview) {
      b.music = music ?? createRankMusic(cs.rankModel?.musicBand);
      b.releaseMusic = releaseMusic ?? mountCraftMusic(b.music);
    }
    b.rankCue = createCraftRankCue(query && new URLSearchParams(query).get("rankVoice"));
    updateBenchRank();
    // 一台の記録（CFX03）: ランクと同じ場面だけ、作業風景の隅に工程の灯を並べる
    if (!direct) {
      bench.record = buildRigRecord();
      // 新しい配置（CSL）では、灯とライバルの小窓を作業風景の上ではなく上のレールへ置く（気配の光は作業風景に残す）
      const workerStage = worker.root.querySelector(".bench-worker-stage");
      const railHost = craftStageEnabled() ? root.querySelector(".bench-top") : workerStage;
      workerStage?.append(bench.record.aura);
      if (iconRail) {
        // 工程と出来栄えは別の情報。採点履歴は既存の「?」で、時計を止めて読める。
        const record = el("section.craft-record-review", { "aria-label": "工程ごとの仕上がり" }, [
          el("strong", { text: "この一台の仕上がり" }), bench.record.root,
        ]);
        guide.note.after(record);
      } else railHost?.append(bench.record.root);
      bench.record.restore(cs);
      // ライバルの小窓（CFX04）: 大会だけ。隣の台の進み具合を工程ごとの灯で見せる
      bench.rivals = buildRivalWindows(cs);
      if (bench.rivals) {
        railHost?.append(bench.rivals.root);
        bench.rivals.restore(bench.record);
      }
    }
  }
  if (worker) attachBenchAppearance(bench, cs);
  const background = bg();
  // 背景と様式が揃った時に表示準備を1件と数える。既存のゲージは4件のまま。
  const sceneReady = stylesReady ? Promise.all([background.assetsReady, stylesReady]) : background.assetsReady;
  const workerGate = isPortraitCraftStep(entryStep) ? null : worker?.ready;
  const preparationSteps = [sceneReady, warmCraftAssets(cs.mode, { cs, step: entryStep }), workerGate, entryAssets];
  const assets = Promise.all(preparationSteps);
  // 背景の演出が終わるまで操作は止める。本編の作りパートでは漫画ゲートを出さず、遅い時だけ軽い準備表示を出す。
  const gate = prepareBenchEntry(cs.preview ? Promise.all([background, assets]) : assets,
    cs.chapter, preparationSteps, { preview: !!cs.preview });
  bench.ready = waitForBenchAssets(bench, Promise.all([background, gate, mountReady]), assets, !cs.preview);
  // 水入れから直接始めるレッスンでは、入場が水入れの準備も兼ねる。
  if (entryStep === "water") void b.ready.then(() => prefetchAfter(b, "water"), () => {});
  if (b.rankCue && b.rankGrade === "D" && b.sequence.length && !Object.keys(cs.arcade?.parts || {}).length) {
    void b.ready.then(() => {
      if (bench === b && root.isConnected && !root.classList.contains("done") && b.rankGrade === "D") void b.rankCue.play("D");
    }, () => {});
  }
  if (panelSmoke && needsPanelSmoke()) {
    if (cs.preview || !steps.length || usesSmokeArt(entryStep)) panelSmoke.prepare();
    else void bench.ready.then(() => {
      // 蒸らし以降の煙。最初の工程を描き終えた後の空き時間で生成する。
      const prepare = () => { if (root.isConnected) panelSmoke.prepare(); };
      if (typeof requestIdleCallback === "function") requestIdleCallback(prepare, { timeout: 1500 });
      else setTimeout(prepare, 0);
    }, () => {});
  }
  // ライバルの顔は飾り。作業台の準備が済んでから少し間を置いて読む（工程の開始に要る画像と通信を取り合わない）
  if (bench.rivals) {
    const rivals = bench.rivals, later = () => setTimeout(() => rivals.showFaces(), RIVAL_FACE_DELAY_MS);
    bench.ready.then(later, later);
  }
  renderFatigue();
  return bench;
}

// 水入れとタイマーは工程表の SETUP / STEAM の中にある。
function nextBenchSteps(b, step) {
  if (step === "timer") return ["steam"];
  const { sequence, cs } = b;
  const id = step === "water" && !sequence.includes("water") ? "setup"
    : step === "care" && cs.careRound ? `care${cs.careRound}` : step;
  const current = sequence.indexOf(id);
  const next = current >= 0 ? sequence[current + 1] : null;
  if (step === "setup" && next === "mix") return ["water", "mix"];
  if (next === "steam") return ["timer"];
  return next ? [next] : [];
}

function prefetchAfter(b, step) {
  for (const next of nextBenchSteps(b, step)) {
    if (b.prefetchSteps.has(next)) continue;
    b.prefetchSteps.add(next);
    setTimeout(() => {
      if (bench === b && b.root.isConnected && !b.root.classList.contains("done")) {
        warmCraftAssets(b.cs.mode, { cs: b.cs, step: next });
        if (!isPortraitCraftStep(next)) b.worker?.prepare(["care1", "care2", "care3"].includes(next) ? "care" : next);
      }
    }, 0);
  }
}

export async function waitBenchReady(cs, step = null, options = {}) {
  const b = bench;
  if (b?.cs !== cs) return;
  if (!step) { await b.ready; return; }
  if (usesSmokeArt(step) && needsPanelSmoke()) b.panelSmoke?.prepare();
  const assets = Promise.all([
    b.ready.assetsReady,
    warmCraftAssets(cs.mode, { cs, step, ...options }),
    isPortraitCraftStep(step) ? null : b.worker?.prepare(step),
  ]);
  await waitForBenchAssets(b, Promise.all([b.ready, assets]), assets);
  prefetchAfter(b, step);
}
export function craftBeatDelay(cs) {
  return bench?.cs === cs ? bench.music?.beatDelay?.() ?? null : null;
}

export function benchRoot(cs) {
  return bench?.cs === cs && bench.root.isConnected && !bench.root.classList.contains("done") ? bench.root : null;
}

/** 表示している作業台に対応する一台。画面の差し替え中には前の一台を返さない。 */
export function sessionAtBench(root) {
  return root && bench?.root === root && root.isConnected && !root.classList.contains("done") ? bench.cs : null;
}

// 縦の説明は作業台の時計と同じ「開いた／閉じた」を共有する。操作を止めてから時計へ通知する。
function portraitGuide(root, panel) {
  const guide = new EventTarget();
  let open = false;
  guide.text = "";
  guide.extras = [];
  Object.defineProperty(guide, "open", {
    get: () => open,
    set(value) {
      if (open === !!value) return;
      open = !!value;
      panel.inert = open;
      root.dataset.helpPaused = String(open);
      guide.dispatchEvent(new Event("toggle"));
    },
  });
  return guide;
}

// 通気と0分蒸らしだけは作業台そのものが画面になる。切り替え時に限り見出し・札を付け替える。
function setBenchLayout(b, direct) {
  if (b.direct === direct) return false;
  b.direct = direct;
  const top = b.root.querySelector(".bench-top");
  b.root.craftGuide.open = false;
  b.labels?.mode.remove();
  b.labels?.heading.remove();
  b.labels = direct ? null : benchHeading(b.cs);
  b.title = b.labels?.title;
  b.hint = b.labels?.hint;
  if (b.labels) {
    top.prepend(b.labels.mode);
    b.root.querySelector(".bench-head").prepend(b.labels.heading);
  }
  b.guide?.root.remove();
  b.guide = direct ? null : buildGuide();
  if (b.guide) b.root.querySelector(".bench-head").append(b.guide.root);
  b.root.craftGuide = b.guide?.root ?? portraitGuide(b.root, b.panel);
  b.progress?.remove();
  b.phaseProgress = buildCraftProgress(b.steps, { iconRail: b.iconRail, direct });
  // 水入れを済ませたことは、通気の画面を挟んでも同じ一台の工程表に残す。
  if (b.root.craftProgress?.water) b.phaseProgress.state.water = true;
  b.progress = b.phaseProgress.root;
  b.progressCount = b.phaseProgress.count;
  b.root.craftProgress = b.phaseProgress.state;
  if (b.progress) top.append(b.progress);
  if (b.rankHud) {
    b.rankHud.dispose();
    b.rankHud = mountCraftRank(top, null, { preserveMode: true, direct });
    b.root.craftRank = b.rankHud.state;
  }
  if (direct) {
    top.querySelector(".bench-appearance-button")?.remove();
    b.worker?.dispose?.();
    b.worker?.root.remove();
    b.worker = null;
    b.leaf = null;
  } else b.leaf = buildLeafIcon();
  return true;
}

/** ガイドを開いて説明文を先に読み、閉じられるまで操作を止めて待つ。閉じたら true、画面が差し替わったら false。 */
function waitGuideRead(b, current, panelId, text) {
  const guide = b.root.craftGuide, note = b.guide?.note, fullNote = note?.textContent ?? guide.text;
  const tip = b.guide?.root.querySelector(".bench-guide-tip"), summary = b.guide?.root.querySelector("summary");
  // 固定作業台の縮小後も、初回説明は読める文字と押せる閉じ口を保つ。
  const styles = !tip ? [] : [
    [tip, { width: "min(760px, calc(92vw / var(--k, 1)))" }],
    [note, { fontSize: "calc(16px / var(--k, 1))", lineHeight: "1.5" }],
    [tip.querySelector("b"), { fontSize: "calc(16px / var(--k, 1))" }],
    [tip.querySelector("small"), { fontSize: "calc(14px / var(--k, 1))" }],
    [summary, { width: "calc(44px / var(--k, 1))", height: "calc(44px / var(--k, 1))" }],
  ].map(([node, values]) => ({ node, values, previous: Object.fromEntries(Object.keys(values).map(key => [key, node.style[key]])) }));
  styles.forEach(({ node, values }) => Object.assign(node.style, values));
  // 最初はスミの既存説明だけ。詳しい操作は従来の「?」に残す。
  if (note) note.textContent = text;
  else guide.text = text;
  return new Promise(resolve => {
    const finish = ok => {
      guide.removeEventListener("toggle", closed);
      b.root.removeEventListener?.("pointerdown", tapAway, true);
      observer.disconnect();
      styles.forEach(({ node, previous }) => Object.assign(node.style, previous));
      if (note) {
        if (current() || note.textContent === text) note.textContent = fullNote;
      } else if (guide.text === text) guide.text = fullNote;
      if (b.panel.dataset.step === panelId) {
        guide.open = false;
        b.panel.inert = false;
        b.root.dataset.helpPaused = "false";
      }
      resolve(ok);
    };
    const closed = () => { if (!guide.open) finish(current()); };
    const observer = new MutationObserver(() => { if (!current()) finish(false); });
    guide.addEventListener("toggle", closed);
    // CRN07: 説明は、閉じるボタンだけでなく画面のどこを押しても閉じる（説明の中の「お手本を見る」などはそのまま押せる）
    const tapAway = (event) => {
      if (guide.contains(event.target)) return;
      event.preventDefault(); event.stopPropagation();
      guide.open = false;
    };
    if (tip && renewalCraft(b.cs)) b.root.addEventListener?.("pointerdown", tapAway, true); // 桜井版は閉じるボタンだけ（CRN16）
    observer.observe(b.root.ownerDocument.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-step"] });
    guide.open = true;
    // toggleの配送を待たず、この描画から操作を止める。
    b.panel.inert = true;
    b.root.dataset.helpPaused = "true";
    // 既存の自動操作フックも、表示してからガイドを閉じて進む。
    if (craftTest.auto) sleep(120).then(() => { if (current()) guide.open = false; });
  });
}

/** 初回の操作説明を、時計・カウントダウンを始める前に既存ガイドで読む。 */
export async function explainTutorialStep(cs, id, panelId = id) {
  const b = bench, owner = state;
  const current = () => bench === b && state === owner && benchRoot(cs) === b?.root && b.panel.dataset.step === panelId;
  if (!current()) return false;
  if (cs.mode !== "tutorial") return true;
  const lesson = cs.lessonHelp?.[id] || TUTORIAL_STEP_HELP[id];
  b.explainedLessons ??= new Set();
  if (!lesson || b.explainedLessons.has(id)) return true;
  if (b.pendingHelp?.id === id) return (await b.pendingHelp.promise) && current();
  const pending = waitGuideRead(b, current, panelId, lesson.detail);
  b.pendingHelp = { id, promise: pending };
  const acknowledged = await pending;
  b.pendingHelp = null;
  if (!acknowledged || !current()) return false;
  b.explainedLessons.add(id);
  return true;
}

/**
 * 選ぶ工程（機材・配合・詰め・配置・蒸らし時間）は、セーブ内で初回だけ、
 * 操作の前に説明をガイドで読む（オーナー指示 2026-11-09「説明の次にボタン」）。
 * 既読は state.flags.seenStepIntro に残し、2回目以降は直接操作できる。
 * 読み返しは従来どおり「?」ガイドからできる。panelId はパネルの工程IDが
 * 説明のキーと違う場合（蒸らし時間はパネルが steam でキーが timer）に渡す。
 */
// ブラウザテストの既定は、よその店の人（suien_roamers）と同じ流儀で案内を止める。
const stepIntroOff = () => { try { return globalThis.localStorage?.getItem("suien_step_intro") === "off"; } catch { return false; } };

export async function explainStepOnce(cs, id, panelId = id, { hasRegulation = false } = {}) {
  // 単体ページの説明は一台ごとに完結させ、本編の既読設定を読み書きしない。
  if (cs.practiceKind === "versus") return explainTutorialStep(cs, id, panelId);
  const b = bench, owner = state;
  const current = () => bench === b && state === owner && benchRoot(cs) === b?.root && b.panel.dataset.step === panelId;
  if (!current()) return false;
  if (craftTest.auto || cs.preview || stepIntroOff() || (cs.mode !== "tutorial" && state.flags._tutorial_done)) return true;
  const seen = state.flags.seenStepIntro ||= {};
  if (seen[id]) return true;
  if (b.pendingIntro?.id === id) return (await b.pendingIntro.promise) && current();
  // 課題の配合と本番用タイマーでは、練習の固定レシピ・時間を案内しない。
  const match = cs.mode === "tournament";
  const rehearsal = cs.mode === "rehearsal";
  const useCurrentHelp = (id === "mix" && (match || (rehearsal && hasRegulation)))
    || (id === "timer" && (match || rehearsal));
  const text = cs.lessonHelp?.[id]?.detail || (useCurrentHelp ? "" : TUTORIAL_STEP_HELP[id]?.detail) || b.guide?.note.textContent || b.root.craftGuide.text;
  if (!text) { seen[id] = true; return true; }
  const pending = waitGuideRead(b, current, panelId, text);
  b.pendingIntro = { id, promise: pending };
  const acknowledged = await pending;
  b.pendingIntro = null;
  if (!acknowledged || !current()) return false;
  seen[id] = true;
  save();
  return true;
}

// 加熱前の共通の柱。配合・詰めのプレビューも同じ一本を使い、初回説明や結果カードで
// 操作パネルが空になっても残す。実温度を扱う工程では各ミニゲームの温度計へ渡す。
export function preparationGauge(cs) {
  if (bench?.cs !== cs) return buildMixTemperatureGauge(cs, { vertical: true });
  return bench.preheat ??= buildMixTemperatureGauge(cs, { vertical: true });
}

/** 工程の見出しを切り替え、パネルを空にして返す */
export function stepPanel(id, titleText, hintText = "", { brief = STEP_BRIEFS[id] || hintText, presentationStep = id, lessonStep = presentationStep, directDraw = false } = {}) {
  const b = bench;
  if (b.rankLive) setBenchRankProgress(b.cs, null);
  clearComments();
  const lesson = b.cs.mode === "tutorial" ? b.cs.lessonHelp?.[lessonStep] || TUTORIAL_STEP_HELP[lessonStep] : null;
  const native = presentationStep === "vent" || (id === "steam" && titleText === "0分蒸らし");
  const layoutChanged = setBenchLayout(b, portraitOnly() && !b.cs.preview && !native);
  const guide = b.root.craftGuide;
  guide.open = false;
  guide.hidden = !hintText && !lesson;
  setHeading(b, titleText, lesson?.brief || brief);
  if (b.direct) {
    guide.text = lesson?.detail || hintText;
    guide.extras = [];
  } else {
    b.guide.root.querySelector(".bench-demo-link")?.remove();
    b.guide.root.querySelector(".bench-guide-image")?.remove();
    b.guide.root.querySelector(".bench-guide-extra")?.remove(); // 前の工程が「?」へ足した補足（詰め方の一覧など）
    if (demoFor(lessonStep, b.root.dataset.craftVersion)) {
      const link = el("button.bench-demo-link", { type: "button", text: "お手本を見る" });
      link.addEventListener("click", () => {
        if (bench === b && b.panel.dataset.step === id && !b.root.dataset.demoPaused) openDemoSheet(b.root, lessonStep);
      });
      // 工程名の旧見出しは非表示。再表示の入口は、操作できる「?」説明内へ置く。
      b.guide.note.after(link);
    }
    b.guide.note.textContent = lesson?.detail || hintText;
    if (lesson?.image) b.guide.note.after(el("img.bench-guide-image", lesson.image));
  }
  b.phaseProgress.update(id === "care" && b.cs.careRound ? `care${b.cs.careRound}` : id, titleText, lessonStep);
  // 短い操作案内は、隠れている見出しではなく既存のスミさんの欄へ。
  // 蒸らし弾幕中は従来どおり無言とし、説明は「?」で読み返せる。
  const coaching = lesson && lessonStep !== "steam" ? `スミ「${lesson.brief}」` : hintText;
  b.audience?.setStep(coaching, presentationStep);
  // 吸い出しの情報欄へ移した葉を、工程を消す前に作業風景へ戻す。
  if (!b.worker && native) {
    b.worker = buildWorkerScene(b.cs);
    b.root.querySelector(".bench-left").prepend(b.worker.root);
    attachBenchAppearance(b, b.cs);
  }
  b.worker?.footer.append(b.leaf.root);
  // 同じ台のやり直しでも前の工程の操作を持ち越さない。
  delete b.panel.craftStep;
  delete b.panel.craftResult;
  b.panel.directCraft = b.direct;
  // 初回の説明中（操作の札がまだ無い時）から吸い感だけは見せる。
  b.panel.drawGauge = b.panel.directCraft && directDraw ? { current: drawResistance(b.cs), forecast: null } : null;
  b.panel.replaceChildren();
  b.panel.dataset.step = id;
  b.root.dataset.step = id;
  // 採点する工程に入ったら、ランクのゲージをその工程の帯（空から）に切り替える（#4567）。
  if (b.rankHud && !b.rankLive && (layoutChanged || rankGaugeStep(b))) updateBenchRank();
  const showPreheat = !b.panel.directCraft && ["setup", "mix", "pack", "holes", "place", "heat"].includes(id);
  if (craftStageEnabled() && showPreheat) {
    const gauge = preparationGauge(b.cs);
    gauge.updateBands();
    b.panel.before(gauge.root);
  } else b.preheat?.root.remove();
  if (!b.panel.drawGauge && ["pack", "holes"].includes(presentationStep)) {
    b.drawGauge ??= createDrawGauge();
    b.panel.before(b.drawGauge);
    b.drawGauge.hidden = false;
    updateDrawGauge(b.drawGauge, drawResistance(b.cs));
    // 予測される重さ（DESIGN-FA §1.4）。未実施工程は中立値で計算し、内訳も併記する。
    b.weightPreview ??= el("div.draw-weight-preview", { dataset: { test: "draw-weight-preview" } });
    b.panel.before(b.weightPreview);
    b.weightPreview.hidden = false;
    const predicted = drawWeightFor(b.cs);
    const signed = (value) => `${value > 0 ? "+" : ""}${Math.round(value)}`;
    const target = Number.isFinite(b.cs.targetDrawWeight)
      ? `・目標 ${Math.round(b.cs.targetDrawWeight)}（差 ${signed(predicted.drawWeight - b.cs.targetDrawWeight)}）` : "";
    b.weightPreview.textContent = `予測される重さ ${Math.round(predicted.drawWeight)}（${drawWeightLabel(predicted.drawWeight)}）`
      + `：ハガル ${signed(predicted.breakdown.hagal)}・水入れ ${signed(predicted.breakdown.water)}・パッキング ${signed(predicted.breakdown.packing)}・穴あけ ${signed(predicted.breakdown.holes)}${target}`;
  } else {
    if (b.drawGauge) b.drawGauge.hidden = true;
    if (b.weightPreview) b.weightPreview.hidden = true;
  }
  b.worker?.setStep(presentationStep);
  renderFatigue();
  if (b.worker) b.worker.caption.textContent = WORKER_STEPS[presentationStep] || titleText;
  b.thermal?.setStep(id);
  if (b.leaf) {
    b.leaf.root.hidden = !["pull", "care"].includes(id);
    b.leaf.render(b.cs.leaf);
  }
  // 蒸らしのやり直しでも前回の温度を残さず、炭を置いた直後の温度から始める。
  if (id === "steam") b.thermal?.update(temperatureAfterSteam(b.cs, 0));
  if (["pull", "care"].includes(id)) b.thermal?.update(b.cs.care?.temp ?? b.cs.pull?.temp ?? b.cs.steam?.temp ?? 0);
  return b.panel;
}

/** 同じ一台の実温度を、蒸らし以降の背景と煙の絵へ返す。 */
export function setBenchTemperature(cs, temp) {
  if (bench?.cs === cs && !bench.root.classList.contains("done")) bench.thermal?.update(temp);
}
/** 吸い出し・熱管理の一口を左の作業風景へつなぐ。今後の吸引動画もこの状態を読む。 */
export function setBenchDraw(cs, kind, duration = 0) {
  if (bench?.cs === cs) bench.worker?.setDraw(kind, duration);
}
/** 確定した水量を左の作業風景のボトル内部の水位へ反映する。 */
export function setBenchWater(cs) {
  if (bench?.cs === cs && bench.root.isConnected) bench.worker?.setWater(cs?.water);
}
/** 穴あけ側が確定した実穴の座標だけを、左の手元へ渡す。 */
export function setBenchHoleAction(cs, event) {
  if (bench?.cs === cs && bench.root.isConnected) bench.worker?.punch(event);
}
export function pauseBenchTemperature(cs, paused) {
  if (bench?.cs === cs) bench.thermal?.pause(paused);
}
/**
 * 赤い葉5枚のうち使用中の1枚だけが茶→黒→消える。次の赤い葉は変色しない（TH77〜82）。
 */
function buildLeafIcon() {
  const leaves = Array.from({ length: LEAF_MAX }, (_, i) => el("span.flavor-leaf", { "aria-hidden": "true", dataset: { slot: i, stage: "red" } }, [
    artImg("ui_mockup_flavor_leaf.png", 34, "leaf-skin", { h: 34 }),
  ]));
  const root = el("span.leaf-icon", { hidden: true, role: "img", dataset: { test: "leaf-icon", hp: String(LEAF_MAX) } }, leaves);
  return { root, render(leaf, { hit = false } = {}) {
    const hp = leaf?.hp ?? LEAF_MAX, burn = leaf?.burn ?? 0;
    root.dataset.hp = String(hp);
    root.dataset.burn = String(burn);
    flavorLeafStages(leaf).forEach((stage, i) => { leaves[i].dataset.stage = stage; });
    const description = flavorLeafDescription(leaf);
    root.setAttribute("aria-label", description);
    root.title = description;
    if (hit) { root.classList.remove("hit"); void root.offsetWidth; root.classList.add("hit"); }
  } };
}

/** フレーバーが傷んだら葉を更新する。音と揺れは呼び出し側で鳴らす。 */
export function setBenchLeaf(cs, hit = false) {
  if (bench?.cs === cs) bench.leaf?.render(cs.leaf, { hit });
}
/** 吸い出し・熱管理では、同じ葉の状態をモックアップの情報欄へ置く。 */
export function dockBenchLeaf(cs, host) {
  if (bench?.cs !== cs || !bench.leaf) return;
  const root = bench.leaf.root;
  host.prepend(root);
}
/** 配合（フレーバーを決める工程）でも「フレーバーの持ち」を先に見せたいときに使う（#1081 E02）。 */
export function setBenchLeafVisible(cs, visible) {
  if (bench?.cs === cs && bench.leaf) bench.leaf.root.hidden = !visible;
}

/**
 * はじめの疲れ（TH29・TH43）。札や文字は出さず、作業中のはじめの表情と汗で見せる。
 * 0=元気（真剣な顔）、1=少し疲れ（汗がにじむ）、2=ばてている（沈んだ顔・汗と荒い息）。体調の黄・赤と、吸いすぎ・熱すぎの疲れの重い方。
 */
export function fatigueOf(cs) {
  const health = { green: 0, yellow: 1, red: 2 }[cs.condition?.health] ?? 0;
  return Math.max(health, Math.min(2, cs.strain || 0));
}
function renderFatigue() {
  if (bench) bench.worker?.setFatigue(fatigueOf(bench.cs));
}
/**
 * 吸いすぎ・熱すぎで、はじめの体力が削れてデバフが付く（TH29）。レッスンでは起きない。
 * 体力が体調の境界を割れば、その一台の残りは悪い方の体調で作る。
 */
export function strainBench(cs, stamina = 4) {
  if (cs.mode === "home") return true; // 家の消費は HOME_STAMINA 一回だけ。工程は続ける。
  if (cs.mode === "tutorial" || bench && (bench.cs!==cs || bench.owner!==state)) return false;
  const rate = growthSkill(state, "K08") ? SKILL_TUNING.strain : 1;
  const progress = (cs.strainRemainder || 0) + rate;
  cs.strain = (cs.strain || 0) + Math.floor(progress);
  cs.strainRemainder = progress - Math.floor(progress);
  if (cs.practiceKind !== "rival_battle") addStamina(-stamina * rate);
  const now = growthCraftCondition(state, cs.mode, currentCondition()), order = ["green", "yellow", "red"];
  if (order.indexOf(now.health) > order.indexOf(cs.condition?.health ?? "yellow")) cs.condition = now;
  if (bench?.cs === cs) {
    renderFatigue();
    bench.worker?.flinch();
  }
  return true;
}

// ---------------------------------------------------------------- 旧SCORE保存との互換

// 工程の点（0〜100）1点あたりの重み。穴・炭・完成品・調整1・調整2を各20%にする。
// 完成品の20%は配合・蒸らし・吸い出しで分ける。満点は100,000点。
const SCORE_WEIGHT = { mix: 50, holes: 200, heat: 200, steam: 50, pull: 100, care1: 200, care2: 200, care: 200 };
/**
 * 工程の点をスコアへ入れる。key は工程名（mix/holes/heat/steam/pull/care1/care2/care3）。"heat:1" のような部分点は、
 * 同じ工程の最終点が入ると置き換わる。やり直した工程は前の点と入れ替える。
 */
export function scoreStep(cs, key, score) {
  cs.arcade ??= { total: 0, parts: {} };
  const step = key.split(":")[0];
  if (!key.includes(":")) for (const k of Object.keys(cs.arcade.parts)) if (k.startsWith(`${step}:`)) delete cs.arcade.parts[k];
  // 旧保存由来の異常値（上限超・Infinity / NaN）が記録用スコアへ流れ込まないよう入口で丸める（#1364）
  const numericScore = Number(score);
  const cleanScore = Number.isFinite(numericScore) ? Math.min(100, Math.max(0, numericScore)) : 0;
  // 調整を何回行っても配点の合計は400。3分割の端数は中央の回で受ける。
  const turn = /^care([123])$/.exec(step);
  const weight = turn && tournamentFormat(cs)
    ? Math.round(400 * turn[1] / careRounds(cs)) - Math.round(400 * (turn[1] - 1) / careRounds(cs))
    : SCORE_WEIGHT[step] ?? 0;
  cs.arcade.parts[key] = Math.round(cleanScore * weight);
  cs.arcade.total = Object.values(cs.arcade.parts).reduce((a, b) => a + b, 0);
  if (!key.includes(":") && bench?.cs === cs) {
    if (bench.rankLive?.step === step) bench.rankLive = null;
    if (step === "pull" && bench.rankLive?.step === "shisha") bench.rankLive = null;
    // 調整の履歴は結果札の確認後に入る。確定した工程点は札を開く時点で出す。
    if (turn) bench.rankLive = { step, score: cleanScore, progress: 1 };
    if (step !== "pull" || cs.pullDone) updateBenchRank({ settled: true });
    bench.record?.mark(step, cleanScore); // care1/care2/care3 は「整」の灯にまとまる
    bench.rivals?.mark(step);
  }
  // 旧保存と記録の互換用。制作中や結果画面には表示しない。
  return cs.arcade.total;
}

/** ステージ座標（1280×720）でのボウルの位置。爆発の爆心にする。 */
function bowlOrigin() {
  const stage = document.getElementById("stage")?.getBoundingClientRect();
  const bowl = bench?.root.querySelector(".worker-bowl")?.getBoundingClientRect();
  if (!stage?.width || !bowl?.width) return { x: 385, y: 240 };
  const scale = stage.width / 1280;
  return { x: (bowl.left + bowl.width / 2 - stage.left) / scale, y: (bowl.top + bowl.height * .3 - stage.top) / scale };
}

/**
 * その一台がダメになった演出（TH06・TH17・TH19・TH20）。burnt=画面全体の大爆発と焦げた背景、
 * cold=煙が消えて冷え切った色、leaf=フレーバーが抜けてくすんだ色。終わると結果へ進む。
 */
export async function failBench(cs, kind) {
  if (bench?.cs !== cs || !bench.root.isConnected) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  bench.thermal?.fail(kind);
  if (kind === "burnt") {
    SE.burst();
    shake(undefined, 700);
    await Promise.all([screenBlast(bowlOrigin(), { reduced }), sleep(reduced ? 400 : 1900)]);
    return;
  }
  if (kind === "cold") SE.miss(); else { SE.crack(); shake(undefined, 380); }
  flash(kind === "cold" ? "white" : "red", 300);
  await sleep(reduced ? 300 : 1200);
}

/** 採点状態から表示だけを更新する。 */
// ランクの絵（D〜SSS・CSL10）。帯の中では大きな文字だけが読める大きさなので、
// ランクが変わった瞬間に舞台へ大きく出して補助名（Smokin' など）まで読ませ、帯の定位置へ縮めて収める。
const rankArt = grade => `img/ui/craft-rank/rank-${grade}.webp`;
function burstRank(b, grade) {
  const root = b.root, hud = b.rankHud?.root;
  if (portraitOnly() || !hud || !root.isConnected || craftTest.auto || document.hidden) return;
  if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll(":scope > :is(.craft-rank-burst, .craft-rank-burst-flare)").forEach(node => node.remove());
  // 余白にランクを大きく写している時（スマホで親指ボタンがある時・js/core/side-area.js）は、そこへ収める
  const side = document.querySelector('[data-test="side-rank"]:not([hidden])');
  const box = root.getBoundingClientRect(), k = box.width / 1280 || 1, target = (side ?? hud).getBoundingClientRect();
  const burst = el("img.craft-rank-burst", { src: rankArt(grade), alt: "", draggable: false, dataset: { grade } });
  // 着地点（帯のランク）の中心と大きさを、作業台の座標で渡す。
  burst.style.setProperty("--to-x", `${((target.left + target.width / 2) - box.left) / k}px`);
  burst.style.setProperty("--to-y", `${((target.top + target.height / 2) - box.top) / k}px`);
  burst.style.setProperty("--to-s", String(Math.max(.08, (target.height / k) / 300)));
  root.append(burst);
  // 出る瞬間に後ろへ光の放射を広げる（CRN22）。場面ごとの出どころ（css の --from-x / --from-y）を絵から写す。
  const flare = el("span.craft-rank-burst-flare", { "aria-hidden": "true" });
  const from = getComputedStyle(burst);
  for (const key of ["--from-x", "--from-y"]) flare.style.setProperty(key, from.getPropertyValue(key).trim());
  burst.before(flare);
  flare.addEventListener("animationend", () => flare.remove(), { once: true });
  setTimeout(() => flare.remove(), 1400);
  // 帯（または余白）のランクへ収まった瞬間に、札を光らせて小さく沈ませる（帯の並びを押し広げないよう、元の大きさより大きくしない）。
  burst.addEventListener("animationend", () => {
    burst.remove();
    const landing = side ?? hud;
    if (landing.isConnected && !document.hidden) landing.animate?.([{ scale: ".84", filter: "brightness(2)" }, { scale: "1", filter: "brightness(1)" }], { duration: 300, easing: "ease-out" });
  }, { once: true });
  setTimeout(() => { burst.remove(); flare.remove(); }, 2600);
}

/** 操作中の値は開いている作業台だけで保持する。 */
export function setBenchRankProgress(cs, live, { pulse = false, miss = false, drawing = false, preview = false, rankMiss = miss } = {}) {
  if (!benchRoot(cs) || bench.owner !== state || !bench.rankHud) return;
  bench.rankLive = live;
  const judgment = live && !drawing && !preview ? { miss: rankMiss } : null;
  updateBenchRank({ live: true, pulse, miss, drawing, judgment });
}

// 工程中のゲージ（#4567）。今の工程の帯を、進み具合と出来で満たす。採点しない工程（配合・詰め方など）の間は直前の工程の帯のまま。
const RANK_PANEL_STEP = { setup: "water", holes: "holes", heat: "heat", steam: "steam", pull: "pull" };
function rankGaugeStep(b) {
  const live = b.rankLive?.step;
  if (live) return live === "shisha" ? "pull" : live;
  const panel = b.panel.dataset.step;
  return panel === "care" ? (b.cs.careRound ? `care${b.cs.careRound}` : null) : RANK_PANEL_STEP[panel] ?? null;
}
function stepRankGauge(b, floors, grade) {
  const windowOf = step => {
    const band = step && cumulativeRankWindow(b.cs, DB.flavorById, step, b.rankLive);
    return band && band.to - band.from > .01 ? band : null;
  };
  let step = rankGaugeStep(b), band = windowOf(step);
  if (!band) band = windowOf(step = b.rankGaugeStep);
  if (!band) return null;
  // 工程が替わった（または初めて帯を出す）時は、前の表示から縮む動きや赤い光を見せない。
  const reset = step !== b.rankGaugeStep;
  b.rankGaugeStep = step;
  const at = value => (value - band.from) / (band.to - band.from);
  const inside = value => Number.isFinite(value) && value > band.from && value < band.to ? at(value) : null;
  const index = CRAFT_GRADES.indexOf(grade);
  // 帯の中の境目: 次のランクに上がる所（届いたらその場で上がる）と、今のランクから下がる所。
  // 工程の始めにミスが続いて帯の左端を割った分は、赤い「借り」として左から見せる（取り返すと縮む）。
  const position = at(band.value);
  return { step, stepFill: Math.min(1, Math.max(0, position)), debt: position < -.005 ? Math.min(1, -position) : 0, reset,
    marks: { next: inside(floors[index + 1]), floor: index > 0 ? inside(floors[index]) : null } };
}

/**
 * ランクとゲージを今の採点から描き直す。ゲージが次のランクの境目に届いたら、工程の途中でもその場で上がる（#4567）。
 * settled は工程の点が確定した時（操作中の暫定ではない更新）。大きなランクの絵はそこでまとめて出す。
 */
function updateBenchRank({ live = !!bench?.rankLive, pulse = false, miss = false, drawing = false, judgment = null, settled = !live } = {}) {
  if (!bench?.rankHud) return;
  const cs = bench.cs;
  const final = !!cs.parts && Number.isFinite(cs.total);
  const cumulative = !!cs.rankSteps?.length;
  const legacyFinal = final && !Number.isFinite(cs.rankScore);
  const thresholds = cumulative && !legacyFinal ? cumulativeRankFloors(cs) : craftRankThresholds(cs);
  let score;
  if (final) score = cs.rankScore ?? cs.total;
  // 採点される操作がまだ無い間は、スコア0でもランクを付けない（#4559）。
  else if (cumulative && !cumulativeRankMeasured(cs, bench.rankLive)) score = null;
  else if (cumulative) score = cumulativeRankScore(cs, DB.flavorById, bench.rankLive);
  else score = climbingCraftScore(cs, bench.sequence, thresholds, bench.rankLive);
  // 調整を実際に操作し始めたら、開始時点の段の保護（#5958）は畳んで実点に戻す。
  if (cumulative && cs.rankGuard?.careStart) {
    const key = cs.rankGuard.careStartKey;
    const liveCare = bench.rankLive?.step === key && bench.rankLive.progress > 0;
    expireCareStartGuard(cs, liveCare || careOperated(cs, key));
  }
  // 未確定の押し込み・吸い出し中の補間・再描画では回数を使わない。
  let guarded = false;
  if (cumulative && !legacyFinal && score !== null && !cs.failed && growthLesson(state, "M-W10")) {
    if (!final && (judgment || (!live && !cs.waterRankPreview && !cs.pullRankLive))) {
      guarded = guardRankDrop(cs, rankGaugeStep(bench), bench.confirmedRankScore, score, judgment?.miss);
      bench.confirmedRankScore = score;
    } else if (!final && (drawing || cs.pullRankLive)) {
      // 吸い始めに口数だけ先に増える。降格が決まるのは一口の着地点。
      score = Math.max(score, bench.confirmedRankScore ?? 0);
    }
    score = guardedRankValue(cs, score);
  }
  const progress = score === null ? null : craftRankProgress(score, thresholds);
  if (guarded) toast("もう一回！　ランクを守った", { kind: "rank-guard", ms: 1600 });
  // 初回制作では、水を注ぐ前と配合の秤が空の間は札を隠す。確定した水の点とゲージは引き継ぐ。
  if (cs.chapter === 1 && cs.mode === "tutorial") {
    const emptyMix = bench.panel.dataset.step === "mix" && !Object.values(cs.mix).some(grams => grams > 0);
    if (bench.rankHud.state) bench.rankHud.state.hidden = !progress || emptyMix;
    if (bench.rankHud.root) bench.rankHud.root.hidden = !progress || emptyMix;
  }
  const before = bench.rankGrade ?? null;
  const order = grade => CRAFT_GRADES.indexOf(grade);
  const gauge = progress && cumulative && !legacyFinal ? stepRankGauge(bench, thresholds, progress.grade) : null;
  // 札の上がり下がりの動きは、操作の途中で境目を越えた時も出す。
  bench.rankHud.update(progress && { ...progress, ...gauge, trackAcrossGrades: true,
    artwork: { wide: rankArt(progress.grade), compact: rankArt(progress.grade) } }, { animate: true, pulse, miss, drawing });
  bench.rankGrade = progress?.grade ?? null;
  bench.root.onCraftRank?.();
  if (bench.rankHud.root) bench.rankHud.root.dataset.provisional = String(!final);
  if (!progress) return;
  // 曲は今の帯に合わせて上下する。
  bench.music?.setGrade(progress.grade);
  // 声はこの一台で初めて届いたランクだけ。蒸らしの被弾で下がって戻った時に同じ声を繰り返さない。
  const top = bench.rankCueTop;
  if (before && order(progress.grade) < order(before)) bench.rankCue.stop();
  if (before && order(progress.grade) > order(top ?? before)) void bench.rankCue.play(progress.grade);
  if (!top || order(progress.grade) > order(top)) {
    bench.rankCueTop = progress.grade;
    // 表示と声の出だしを揃える。最高段を更新した時だけ、次の一声を用意する。
    bench.rankCue.warm?.(CRAFT_GRADES[order(progress.grade) + 1]);
  }
  // 大きなランクの絵は操作を隠さないよう、工程の点が確定した時に、その工程で上がった分をまとめて出す。
  // 起点は最初に付いたランク。
  bench.rankSettled ??= progress.grade;
  if (settled) {
    if (order(progress.grade) > order(bench.rankSettled)) burstRank(bench, progress.grade);
    bench.rankSettled = progress.grade;
  }
}

/** 左側の工程キャプションを更新。今後の作業アニメーションもここで同期する。 */
export function refreshBench() {
  if (!bench) return;
  updateBenchRank();
  if (bench.worker) bench.worker.root.dataset.ready = String(!!(bench.cs.pullDone || bench.cs.practiceSource));
  // pullDoneは失敗時にも立つので、成功した提供だけを現在地にする。
  // panelの工程IDは結果評価が参照するためpullのまま保持する。
  if (bench.panel.dataset.step === "pull" && bench.cs.pullDone && bench.cs.pull && !bench.cs.pull.failed) {
    const context=craftContext(bench.cs);
    bench.phaseProgress.update("serve", context.title);
    setHeading(bench, context.title, context.summary);
    bench.root.craftGuide.open = false;
    bench.root.craftGuide.hidden = true;
    bench.root.dataset.step = "serve";
    bench.worker?.setStep("serve");
    if (bench.worker) bench.worker.caption.textContent = context.summary;
  }
}

// 札には総合のうち、今回の操作で増えた分だけを出す。調整の履歴は札を閉じてから入る。
function precisionNote(cs, step) {
  if (step === "care" && !(cs.careRound >= 1 && cs.careRound <= careRounds(cs))) return "";
  const volk = step === "pull" || step === "care" ? volkStepBonus(cs, cs[step]) : 0;
  if (!cs?.[step]?.manualJusts && !volk) return "";
  const previous = precisionBonuses(state, step === "care" ? cs : { ...cs, [step]: null });
  const current = precisionBonuses(state, step === "care" ? { ...cs, careHistory: [...(cs.careHistory || []), cs.care] } : cs);
  const notes = [];
  if (current.precision > previous.precision) notes.push("キルショット");
  if (current.crimson > previous.crimson) notes.push("紅炎");
  if (volk) notes.push("Точность");
  return notes.length ? `${notes.join("・")}で総合評価が少し上昇` : "";
}

/** 結果は左下の人物へ。審査点・好感度は変えず、実際の工程スコアを読む。 */
export function presentBenchResult(panel, title, advice = "") {
  const score = bench?.panel === panel ? bench.cs[panel.dataset.step]?.score ?? 0 : 0;
  const evaluation = evaluationOf(score);
  if (bench?.panel === panel) {
    reactAudience(bench.cs, evaluation.kind, { force: true, score, title, text: advice, final: true });
    completed(bench.cs, panel.dataset.step, score);
  }
  return { evaluation, hasAudience: !!(bench?.panel === panel && bench.audience),
    precision: bench?.panel === panel ? precisionNote(bench.cs, panel.dataset.step) : "" };
}

/** その一台を見ている人だけが反応する。古い工程の非同期処理から次の画面へ漏らさない。 */
export function reactAudience(cs, kind, options) {
  if (bench?.cs === cs && bench.root.isConnected && !bench.root.classList.contains("done")) bench.audience?.react(kind, options);
}

/** 被弾や深呼吸の表情は、その一台の作業風景だけへ返す。 */
export function setPlayerMental(cs, level) {
  if (bench?.cs === cs && bench.root.isConnected && bench.panel.dataset.step === "steam") bench.worker?.setMental(level);
}

/** 大会実況は、審査員と同じ左下の欄でパッキーが話す。 */
export function tickerSay(text) {
  if (bench?.cs.mode === "tournament" && bench.root.isConnected && !bench.root.classList.contains("done")) bench.audience?.say(text);
}

// ---------------------------------------------------------------- 自主練

/** ドリルを1本。戻り値は出来の段階 0〜2 */
/** 工程をひとつ反復する。venue: "home" なら家の作業台（#638） */
export async function runDrill(kind, { venue = null } = {}) {
  try {
    return await drill(kind, { venue });
  } finally {
    retire(layers.screen.querySelector(":scope > .bench")); // 終わった作業台は次の会話で片付く
  }
}

async function drill(kind, { venue = null } = {}) {
  const cs = kind === "care" ? (await import("./practice.js")).newCarePracticeSession("drill") : newSession("drill");
  if (venue) cs.venue = venue;
  const labels = { holes: "FOIL", heat: "HEAT", steam: "STEAM", pull: "PULL" };
  openBench(cs, { steps: kind === "care" ? [["care1", "熱管理"]] : [[kind, labels[kind]]] });
  await waitBenchReady(cs);
  if (kind === "holes") { await runHoles(cs); return tier(cs.holes.score); }
  if (kind === "heat") { await runHeat(cs); return tier(cs.heat.score); }
  if (kind === "care") { await runCare(cs, { round: 1 }); return tier(cs.care.score); }
  if (kind === "steam") { cs.steamMin = 5; await runSteamDodge(cs); return cs.steam.hits === 0 ? 2 : cs.steam.hits <= 2 ? 1 : 0; }
  cs.place = "triangle";
  cs.heat = { heatPower: 10, just: 1 };
  await runPull(cs);
  return tier(cs.pull.score);
}
const tier = (score) => (score >= 85 ? 2 : score >= 60 ? 1 : 0);
