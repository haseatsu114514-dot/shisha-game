// 縦画面「煙の舞台」（C案）の様式（2026-11-27 オーナー「第1章を今日作った縦UIで作って」・要望台帳 VPN）。
// 試作 remake/previews/portrait-stage/ で詰めた縦の画面（上に絵・真ん中にテロップ・下に補助ボタンの段と大きなパッド）で、本編の第1章を遊ぶ。
// 通常起動では縦の外枠を表示する間、#stage のレイアウトと描画を止める。操作は各場面のコマンドか共通の部品へ渡す。
// 進行・判定・報酬・保存は本編のまま。
// 写す場面: タイトル・会話と返事・登場カットイン（縦のポスター）・地図・tonari の行動選びなどのボタンの画面・確かめの小窓・
//   MENU・LIME・設定・セーブ／ロード・LOG・店・章のクリア（シート）・場面転換や日付の札などの覆い・
//   シーシャ作りのうち縦の画面がある工程（作る場面。いまは水入れ・詰め方・穴あけ・炭焼き・蒸らし時間・VPN30・VPN31。vertical/craft.js の登録表）。
// 大会の会場会話・投票・幕間・表彰は本編の演出で進める。
// 専用の外枠がない場面では本編の操作部品を縦長の舞台に表示する。
import { usePortraitRenderer } from "../core/portrait-mode.js";
import { state } from "../core/state.js";
import { el } from "../core/util.js";
import { on } from "../core/bus.js";
import { isCovering } from "../core/transitions.js";
import { detectState, isLoading, scenePreparation, topDialogOpen } from "./vertical/detect.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { createFrame } from "./vertical/frame.js";
import { installVerticalKeyboard } from "./vertical/keyboard.js";
import { createAffinityNotices } from "./vertical/affinity-notice.js";
import { activeDialogueId, refreshPortraits } from "../vn/engine.js";
import { createTalkScene } from "./vertical/talk.js";
import { createMapScene } from "./vertical/map.js";
import { createMenuScene } from "./vertical/menu.js";
import { createTitleScene } from "./vertical/title.js";
import { createCoverScene } from "./vertical/cover.js";
import { createSheetScene } from "./vertical/sheet.js";
import { createScrollCues } from "./vertical/scroll-cues.js";
import { awardTutorial } from "./vertical/award-tutorial.js";
import { createBoardScene, boardOpen } from "./vertical/board.js";
import { createCraftScene, craftOpen, benchDemoOpen } from "./vertical/craft.js";
import { createHomeBreath } from "./vertical/home-breath.js";
import { createHomeScene, homeShishaOpen } from "./vertical/home.js";
import { livePortraitScene, setLivePortraitScene } from "./vertical/live-stage.js";
import { createMotionLayer } from "./vertical/motion-layer.js";

import { createTournamentResultScene } from "./vertical/tournament-result.js";

const PHONE_LANDSCAPE = "(orientation: landscape) and (pointer: coarse)";
const DETECT_MS = 110;      // 場面の確認は 1 秒に 9 回ほど
const SYNC_MS = 250;        // 変化の通知が無くても、この間隔で写し直す
const HOLD_MS = 600;        // 短い場面転換の間は縦の覆いを保つ
const STUCK_MS = 6000;      // 何も写せない覆いがタップを待ったままなら、本編の操作部品を出す
const COVER_MAX_MS = 20000; // 覆いの中身が変わらないまま続く上限
let active = false, query = null, session = null;

/** 様式「縦画面」の出し入れ（looks/index.js から呼ばれる）。PCでは横長の窓でも縦の外枠を動かす。 */
export async function setActive(on) {
  if (active === !!on) return;
  active = !!on;
  if (!active) {
    query?.removeEventListener("change", syncOrientation);
    query = null;
    session?.stop();
    session = null;
    return;
  }
  // 横持ちで起動しても、最初の回転前に縦表示の準備とエラー処理を済ませる。
  const orientation = window.matchMedia(PHONE_LANDSCAPE);
  query = orientation;
  await withMinigameStyles(["look-vertical", "look-vertical-live"], null, () => {
    if (query !== orientation) return;
    query.addEventListener("change", syncOrientation);
    syncOrientation();
    delete document.documentElement.dataset.vtPending;
  });
}

function syncOrientation() {
  if (!query.matches || usePortraitRenderer()) session ??= start();
  else {
    session?.stop();
    session = null;
  }
}

function portraitScene(own, frontMotion) {
  // 夜明けの絵が薄れる先も上窓で描く。縦の演出自体は #vt-motion に置いてある。
  if (frontMotion?.matches(".tr-dawn")) return { kind: "gap", hold: true };
  // 大会入場と巻頭詩は全章で縦の専用表示を使う。外枠で写すと非描画の #viewport 内の詩はコマごと隠れる。
  const frontFx = document.getElementById("fx")?.lastElementChild;
  const fullPage = !frontMotion && frontFx?.matches(".entrance, .chapter-poem");
  const chapterOneCard = state?.chapter === 1 && (frontMotion ? frontMotion.matches(".day-card") :
    frontFx?.matches('.beat, .round-cut, .day-card, .tr-dawn'));
  const interlude = (fullPage || chapterOneCard) && !topDialogOpen() && !document.querySelector("#modal.show");
  if (!interlude && !boardOpen() && !topDialogOpen() && !livePortraitScene()
    && !document.body.classList.contains("in-vn") && !document.body.classList.contains("vn-open")
    && !document.querySelector("#modal.show, #stage dialog.judge-ballot[open]")
    && !document.querySelector("#fx > :is(.ts-splash, .ts-eyecatch, .round-cut, .entrance, .standings.tournament-board, .sui-cut.ts-final, .lime-coach)")
    && document.querySelector("#screen > .bench:is([data-portrait-holes], [data-portrait-pull], [data-portrait-dodge]):not(.done)")
    && craftOpen()) {
    return { kind: "scene", name: "craft" };
  }
  let found = interlude ? { kind: "scene", name: "interlude" } : boardOpen() ? { kind: "scene", name: "board" } : detectState(own, true);
  // お手本動画シートが出ている間は、作業台ごと元の構図のまま見せる（シートの動画・操作と暗幕・重なりは本物の DOM のまま）。
  // 通常の作業台の写し（craft）より先に判定し、シートを閉じたら通常の写しへ戻る。
  if (found.kind !== "scene" && !topDialogOpen() && !document.querySelector("#modal.show") && benchDemoOpen()) {
    found = { kind: "scene", name: "benchDemo" };
  }
  // 作業台に重なった大会中継・投票は、前面の大会用レイアウトで操作する。
  const tournament = found.name === "tournament" || found.name === "tournamentResult";
  const live = !interlude && !tournament && livePortraitScene();
  if (live) return { kind: "live", name: live };
  if (found.variant === "end" && document.querySelector('#screen > .gameover[data-layout="manga"]:not(.done)')) {
    found = { kind: "scene", name: "continue" };
  } else if (found.variant === "end" && document.querySelector("#screen > .end-screen.clear:not(.done) [data-test=end-chapter2]")) {
    found = { kind: "scene", name: "chapterClear" };
  }
  // 寝る前の家シーシャの小窓（daily/home-shisha.js）は、汎用のシート・選択肢ではなく専用の縦の画面で写す（vertical/home.js・HSN01）
  if (found.kind === "scene" && (found.name === "sheet" || found.name === "menu") && !topDialogOpen() && homeShishaOpen()) found = { kind: "scene", name: "home" };
  // シーシャ作り: 作業台の今の工程に縦の画面があれば、作る場面として写す（会話・写せる小窓が上に出ている間と、画面の一番上の小窓の間は除く）
  if (found.kind !== "scene" && !topDialogOpen() && craftOpen()) found = { kind: "scene", name: "craft" };
  // 地図のピンが現れる演出・地図の上のスロットの間も、地図のまま写す
  if (found.kind === "none" && document.querySelector("#screen > .map[data-vertical-map]:not(.done), #screen > .map:not(.done) .map-pins > .spot-pin") && !document.getElementById("modal")?.classList.contains("show")
    && !document.querySelector("#fx > :is(.gboard, .reel-intro, .kuji-overlay)")) found = { kind: "scene", name: "map" };
  return found;
}

function start() {
  const root = document.documentElement;
  if (usePortraitRenderer()) root.dataset.vtOnly = "on";
  root.dataset.vt = "on"; // 本編の会話の箱を縦のテロップと同じ比にする（css/look-vertical.css）
  refreshPortraits();
  let scene = null, sceneName = "";
  const frame = createFrame({
    dir: (dir) => { scene?.dir?.(dir); wake(400); },
    a: () => { scene?.a?.(); wake(400); },
    chip: (id) => { scene?.chip?.(id); wake(400); },
    tapPicture: () => { scene?.tap?.(); wake(400); },
    tapTelop: () => { scene?.tap?.(); wake(400); },
  });
  // タイトルからのロードでは本編の煙そのものを縦の舞台に重ねる。時計も SE も本編が所有する。
  const resumeSmoke = el("div.vt-resume-smoke", { "aria-hidden": "true" });
  document.body.append(resumeSmoke);
  // 演出（モーショングラフィックス）の縦の舞台（VPO02）。場面の確認・中継・DOM の見張りでは、外枠と同じく自分の物として除く
  const motionLayer = createMotionLayer();
  const scrollCues = createScrollCues(frame.root, motionLayer.root);
  const own = [frame.root, frame.affinityLayer, resumeSmoke, motionLayer.root, scrollCues.layer];
  const scenes = {
    // CONTINUE は本編の文字・ボタン・アニメーションを直接表示する。
    continue: { native: true }, tournament: { native: true }, tournamentResult: createTournamentResultScene(),
    interlude: { native: true }, chapterClear: { native: true },
    // 章の読み込み失敗画面と、お手本動画シート表示中の作業台は、元の構図全体をそのまま見せる。
    chapterError: { native: true }, benchDemo: { native: true },
    title: createTitleScene(frame), vn: createTalkScene(frame), map: createMapScene(frame), menu: createMenuScene(frame),
    sheet: createSheetScene(frame), cover: createCoverScene(frame, own), board: createBoardScene(frame), craft: createCraftScene(frame),
    home: createHomeScene(frame),
  };
  frame.over.addEventListener("click", (event) => {
    if (sceneName === "cover" && !event.target.closest("button")) scenes.cover.overTap();
  });
  frame.mount();
  motionLayer.mount();
  window.__verticalLook = { scene: () => sceneName }; // 確認・検査用
  // PC のキーボード: ←↑→↓ を十字キー、Enter・Space・Z を丸ボタンへ（本編の場面が受けなかったキーだけ・#4867）
  const offKeyboard = installVerticalKeyboard(frame, {
    dir: (dir) => { scene?.dir?.(dir); wake(400); },
    a: () => { scene?.a?.(); wake(400); },
  }, () => !stopped && !!scene && !scene.native && !frame.root.hidden);

  let stopped = false, frameId = 0, timer = 0;
  let dirty = true, detectSoon = true, lastDetect = 0, lastSync = 0;
  let candidate = null, streak = 0, fresh = true;
  let holdSince = 0, pressable = false, gap = false, noneSince = 0, hold = false, coverBlocked = false;

  let preparation = null;
  const homeBreath = createHomeBreath(frame.picture);
  const affinity = createAffinityNotices(frame.affinityLayer, wake);
  const offAffinity = on("vertical-affinity", (notice) => affinity.enqueue(notice));
  // 会話や家シーシャの小さな熟練度の伸びと好感度、段階アップの報酬を同じ空き帯で順に見せる。
  const offMastery = on("vertical-mastery", (notice) => affinity.enqueue(notice));
  const offReward = on("vertical-reward", notice => affinity.enqueueReward(notice));
  const offState = on("state-replaced", () => {
    affinity.clear();
    homeBreath.clear();
    scenes.sheet.clearAffinity();
    wake();
  });

  function setScene(next) {
    if ((next || "") === sceneName) return;
    scene?.leave?.();
    frame.reset();
    sceneName = next || "";
    if (next === "home") homeBreath.preload();
    scene = next ? scenes[next] : null;
    frame.root.dataset.scene = sceneName;
    frame.root.dataset.layout = scene?.layout || ""; // "full": 下画面を出さない場面（試作どおりのタイトルなど）
    frame.root.hidden = !scene || !!scene.native;
    root.toggleAttribute("data-vt-continue", next === "continue");
    root.toggleAttribute("data-vt-tournament", next === "tournament");
    root.toggleAttribute("data-vt-result", next === "tournamentResult");
    root.toggleAttribute("data-vt-interlude", next === "interlude");
    root.toggleAttribute("data-vt-clear", next === "chapterClear");
    if (next === "home") homeBreath.preload();
    if (next !== "cover") holdSince = 0; // 覆いを待つ時間は、覆いに入るたびに数え直す（前の転換から数えると、すぐ待ちすぎと判断してしまう）
    if (scene && !scene.native) {
      root.dataset.vtShell = "on";
      scene.enter();
      dirty = true;
    } else {
      delete root.dataset.vtShell;
      frame.setNotices([]);
    }
    window.dispatchEvent(new Event("resize")); // 回転案内の出し入れを rotate-guard に測り直させる
  }

  /** 定期の確認（1 秒に 9 回ほど）。DOM の変化を受けた臨時の確認では、外枠を引っ込める・つなぐ判断だけを行う。 */
  function evaluate(now, periodic) {
    // はじめてアワードを取った後の案内の③: アワードの一覧（本編の舞台の上・award-tutorial.js）。一覧が無ければ片付ける
    awardTutorial(frame).syncList();
    const wipe = document.querySelector("#wipe.resume");
    if (wipe) resumeSmoke.append(...wipe.querySelectorAll(".wipe-smoke, .wipe-haze"));
    // 漫画を読んでいる間は背後の場面を保ち、閉じたら最初の確認で次の場面を出す。
    if (isLoading()) {
      preparation = null;
      root.dataset.vtLoading = "on";
      if (!scene && !document.getElementById("stage")?.dataset.portraitScene) setScene("cover");
      holdSince = noneSince = 0;
      coverBlocked = false;
      fresh = true;
      return;
    }
    if (root.dataset.vtLoading) delete root.dataset.vtLoading;
    preparation = scenePreparation();
    if (preparation) {
      root.removeAttribute("data-vt-native");
      setLivePortraitScene("");
      hold = true;
      gap = false;
      pressable = false;
      setScene("cover");
      holdSince = noneSince = 0;
      coverBlocked = false;
      return;
    }
    const found = portraitScene(wipe ? [...own, wipe] : own, motionLayer.root.lastElementChild);
    if (found.kind === "live") {
      root.removeAttribute("data-vt-native");
      setScene(null);
      setLivePortraitScene(found.name);
      candidate = null; streak = 0; noneSince = 0; fresh = true;
      return;
    }
    const wasLive = !!document.getElementById("stage")?.dataset.portraitScene;
    setLivePortraitScene("");
    const dialogOpen = found.kind === "none" && topDialogOpen();
    if (found.kind !== "none") noneSince = 0;
    if (found.kind !== "cover") coverBlocked = false;
    hold = !!found.hold;
    gap = found.kind === "gap";
    // 縦の舞台で演出（モーショングラフィックス）が出ている間は、外枠を引っ込めない（回転案内を演出の上に出さない・VPO02）。
    // 演出の下が場面の切り替えの途中でも待ちすぎと判断しないよう、待つ時間は演出が終わってから数え直す
    const motionOn = motionLayer.root.childElementCount > 0;
    if (motionOn) { noneSince = 0; if (holdSince) holdSince = now; coverBlocked = false; }
    if (gap || scene || wasLive) {
      if (found.kind === "scene") setScene(found.name);
      else if (gap) {
        // 前の画面は片付け済み。次の画面や会話の素材を待つ間は縦の幕を保つ。
        holdSince = 0;
        pressable = false;
        setScene("cover");
      } else if (found.kind === "cover") {
        holdSince ||= now;
        pressable = !!found.pressable;
        const cover = scenes.cover;
        const since = now - Math.max(holdSince, sceneName === "cover" ? cover.activeAt() : 0);
        const limit = pressable && !(sceneName === "cover" && cover.hasContent()) ? STUCK_MS : COVER_MAX_MS;
        if (since > limit) coverBlocked = true;
        setScene(since > limit ? null : "cover");
      } else if (dialogOpen) setScene(null);
      else {
        // 未対応の場面でも、すぐには引っ込めない。短い間は外枠のまま待ち、続いたら元の操作部品を出す
        noneSince ||= now;
        hold = now - noneSince < HOLD_MS;
        setScene(hold ? "cover" : null);
      }
      candidate = null; streak = 0;
    } else if (found.kind === "scene") {
      // 未対応からの復帰は、定期の確認で2回続けて同じ場面と判定してから（切り替えのちらつきを避ける）
      if (found.name !== candidate) { candidate = found.name; streak = 0; }
      if (periodic) streak++;
      if (found.name === "interlude" || fresh || streak >= 2) { setScene(found.name); candidate = null; streak = 0; fresh = false; }
    } else if (!coverBlocked && found.kind === "cover" && found.base) {
      if (found.kind !== candidate) { candidate = found.kind; streak = 0; }
      if (periodic) streak++;
      if (streak >= 2) {
        holdSince = now; pressable = !!found.pressable;
        setScene("cover");
        candidate = null; streak = 0;
      }
    } else if (motionOn) {
      // 回転案内の場面で演出が始まった（または演出の下が写せない場面）: 演出の間だけ外枠の覆いで待つ
      hold = true;
      setScene("cover");
      candidate = null; streak = 0;
    } else { candidate = null; streak = 0; }
    // 未移植の場面も端末を回さず、その場で本編のボタンを使う。
    root.toggleAttribute("data-vt-native", !scene && !dialogOpen);
  }

  /** 本編のトースト・報酬の札を、上の知らせとして写す。 */
  function syncNotices() {
    const lines = [];
    for (const toast of document.querySelectorAll("#toasts > .toast")) lines.push(toast.receipt ? toast : toast.textContent.trim());
    for (const card of document.querySelectorAll("#banners > .gain-card:not(.out, .affinity)")) {
      const part = (selector) => card.querySelector(selector)?.textContent.trim() || "";
      lines.push([part(".gc-main"), part(".gc-points"), part(".gc-sub")].filter(Boolean).join(" "));
    }
    for (const cut of document.querySelectorAll("#fx > .lvup:not(.out)")) if (cut.dataset.line) lines.push(cut.dataset.line);
    frame.setNotices(lines);
  }

  function affinityReady() {
    return !document.hidden && !root.dataset.vtLoading && !preparation && !isCovering() && !motionLayer.root.childElementCount &&
      !document.querySelector("#wipe.resume, #wipe.black, #wipe.cover") && !topDialogOpen();
  }

  function affinityPlacement() {
    // 成長札はタブや装備の選択に重ねず、ゲームに戻った時に続きを見せる。
    const reward = affinity.rewardNext;
    if (reward && sceneName === "sheet") return null;
    if (sceneName === "craft" && frame.root.querySelector(".vtc-intro:not([hidden])")) return null;
    if (sceneName === "vn") {
      if (frame.root.dataset.posters === "true" || frame.root.querySelector(".vt-cutin:not([hidden])")) return null;
      const picture = frame.picture.getBoundingClientRect();
      const telop = frame.telop.getBoundingClientRect();
      const unit = picture.width / 39;
      // 窓辺の一服は、はじめの顔と台を避けて夜空の余白に表示する。
      if (activeDialogueId() === "home_shisha_night" && unit) {
        return { y: picture.top + 10 * unit, dialogue: true };
      }
      const bottom = telop.top - 0.7 * unit;
      // 通常の立ち絵の顔は絵の上半分に収まる。長い選択肢などで空き帯がなければ待つ。
      if (!unit || bottom - 10.4 * unit < picture.top + picture.height * 0.52) return null;
      return { y: bottom, dialogue: true };
    }
    if (sceneName === "sheet" && !["menu", "shop"].includes(scene.kind)) return null;
    // 読了後、次の画面が開くまで背景だけの間にも、終わったイベントの札を出す。
    const betweenScenes = sceneName === "cover" && gap && !document.body.matches(".in-vn, .vn-open");
    if (!betweenScenes && !(reward && sceneName === "home") && !["map", "menu", "board", "craft", "sheet"].includes(sceneName) &&
        !(sceneName === "" && document.getElementById("stage")?.dataset.portraitScene)) return null;
    const unit = frame.affinityLayer.getBoundingClientRect().width / 39;
    return { y: frame.hud.getBoundingClientRect().bottom + 0.8 * unit, dialogue: false };
  }

  let lastCueSync = -Infinity;
  function runStep(now, fromTimer = false) {
    const previousScene = scene;
    const periodic = fromTimer || now - lastDetect >= DETECT_MS;
    if (detectSoon || periodic) {
      detectSoon = false;
      if (periodic) lastDetect = now;
      evaluate(now, periodic);
    }
    if (scene?.sync && !root.dataset.vtLoading && (dirty || now - lastSync >= SYNC_MS)) {
      dirty = false;
      lastSync = now;
      scene.sync?.({ pressable, gap, hold, preparation });
      syncNotices();
    }
    if (scene !== previousScene || now - lastCueSync >= SYNC_MS) {
      lastCueSync = now;
      scrollCues.sync(!!root.dataset.vtLoading || !!preparation || isCovering());
    }
    if (activeDialogueId() === "home_shisha_night") {
      homeBreath.sync(now, sceneName === "vn" && !root.dataset.vtLoading && !isCovering());
    } else if (homeBreath.active) homeBreath.clear();
    const inLime = sceneName === "sheet" && scene.kind === "lime";
    const atHome = activeDialogueId() === "home_shisha_night";
    const ready = (atHome || affinity.pending || inLime) && affinityReady();
    if (!atHome && homeBreath.active) homeBreath.clear();
    const breathingIn = atHome && homeBreath.sync(now, ready && sceneName === "vn");
    const placement = ready && affinity.pending && !inLime && !breathingIn ? affinityPlacement() : null;
    const visible = affinity.sync(placement);
    frame.root.toggleAttribute("data-affinity-notice", visible && !placement.dialogue);
    if (inLime) scenes.sheet.syncAffinity(ready);
  }

  function schedule() {
    if (stopped || document.hidden || timer) return;
    timer = setTimeout(poll, scene ? Math.min(SYNC_MS, DETECT_MS) : DETECT_MS);
  }
  function poll() {
    timer = 0;
    if (stopped || document.hidden) return;
    runStep(performance.now(), true);
    schedule();
  }
  function wake() {
    if (stopped || document.hidden) return;
    if (frameId) return;
    frameId = requestAnimationFrame((now) => { frameId = 0; if (!stopped) { runStep(now, false); schedule(); } });
  }

  // 本編の DOM の変化を見張る。自分の外枠の中の変化は数えない。会話の文字送りだけの変化は、同じフレームのうちに写す
  const observer = new MutationObserver((records) => {
    let typed = false, other = false;
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (target === motionLayer.root && record.type === "childList") { dirty = true; other = true; continue; }
      if (!target || own.some((mine) => mine.contains(target))) continue;
      // 盤・操作は縦の画面へ移した実物。元の蒸らし温度計の更新でシーンを測り直さない。
      // 結果カード・ガイド・工程の切り替わりは .steam の外にあり、通常どおり検出する。
      if (sceneName === "craft" && target.closest(".bench[data-portrait-dodge] .steam")) continue;
      // 吸い出し内部の数値・表示文の更新では場面は切り替わらない。針は専用の購読、
      // 温度と文は通常の sync、吸う・提供の可否は次のフレームで反映する。
      if (sceneName === "craft" && target.closest(".bench[data-portrait-pull] .pull")) {
        if (record.attributeName === "disabled") { dirty = true; wake(); }
        continue;
      }
      // 穴あけ内部の針位置・時間バー・押しゲージ・火の粉の更新では場面全体を再検出しない。
      if (sceneName === "craft" && target.closest(".bench[data-portrait-holes] .holes")) {
        if (target.closest(".fx-layer")) continue;
        if (record.type === "attributes" && (target.classList.contains("foil-cursor") || target.closest(".hr-time-bar") || record.attributeName === "style")) continue;
        dirty = true;
        wake();
        continue;
      }
      // 縦のメーターは本編の針位置を直接購読する。吸引中の温度や進捗の描画でシーン全体を再検出しない。
      if (sceneName === "craft" && record.attributeName === "style" && target.closest(".pull-play, .pull .thermo")) continue;
      if (scene?.syncText && target.closest?.("#vn .vn-text, #vn .vn-inner")) typed = true;
      else other = true;
    }
    if (typed && !other) scene.syncText();
    if (other) {
      dirty = detectSoon = true;
      wake();
    }
  });
  observer.observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["class", "hidden", "style", "src", "disabled", "aria-busy", "aria-disabled", "aria-pressed", "data-screen", "data-revealing", "data-slot", "data-health", "data-tab", "aria-selected", "aria-expanded", "aria-checked", "title", "data-rain", "open", "data-step"],
  });

  const onResize = () => { motionLayer.relayout(); scene?.relayout?.(); detectSoon = true; dirty = true; wake(); };
  const onVisibility = () => {
    if (stopped) return;
    if (document.hidden) {
      cancelAnimationFrame(frameId); frameId = 0; clearTimeout(timer); timer = 0;
      if (homeBreath.active) homeBreath.pause();
      affinity.sync(null);
      scenes.sheet.syncAffinity(false);
      return;
    }
    detectSoon = true; dirty = true; wake();
  };
  window.addEventListener("resize", onResize);
  window.visualViewport?.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  runStep(performance.now(), true);
  schedule();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      setLivePortraitScene("");
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
      observer.disconnect();
      scrollCues.stop();
      offAffinity();
      offMastery();
      offReward();
      offState();
      offKeyboard();
      homeBreath.clear();
      affinity.clear();
      homeBreath.clear();
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      setScene(null);
      frame.unmount();
      document.getElementById("wipe")?.append(...resumeSmoke.children);
      resumeSmoke.remove();
      motionLayer.unmount();
      root.removeAttribute("data-vt-native");
      delete window.__verticalLook;
      delete root.dataset.vtOnly;
      delete root.dataset.vt;
      delete root.dataset.vtLoading;
      refreshPortraits();
      delete root.dataset.vtShell;
      window.dispatchEvent(new Event("resize")); // 回転案内と会話の箱を現行どおりに戻す
    },
  };
}
