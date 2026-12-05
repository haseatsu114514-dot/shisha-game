import { withMinigameStyles } from "./minigame-styles.js";
import { openMinigamePause } from "./minigame-pause.js";
import { activityTutorialPortrait, addActivityTutorial } from "../core/activity-tutorial.js";
// Caller awaits preceding VN. Practice never reads or writes story/save state.
import { el } from "../core/util.js";
import { anySignal } from "../core/abort-signal.js";
import { buildVersioned } from "../core/asset-version.js";
import { imgFileUrl } from "../core/img-file.js";
import { onStageFit } from "../core/stage-fit.js";
import { portraitStyle } from "../core/portrait-style.js";
import { portraitAsset } from "../core/portrait-resolver.js";
import { svg } from "../core/transition-kit.js";
import { SE, unlockAudio, playAxeSe, preloadAxeSe } from "../core/audio.js";
import { RINGS, KILLS, CLUSTERS, LINE, BLADE, POWER, SWAY, AIM_RANGE, MODES, DIVISIONS, BOARD, RULESET, gaugeAt, axisAt, releaseAimAt, resolveThrow, totalOf, gradeOf, killState, canCall, closuresOf, halfOf, liftFor } from "./axe-model.js";
import { AXE_FEEL } from "./axe-feel.js";
import { createMatch, takeTurn, turnOf, planOpponent, matchResult, resolveTurn, inSuddenDeath, suddenDeathTarget, DIFFICULTIES } from "./axe-match.js";
import { COMPANIONS, reaction, matchReaction, portraitFocus } from "./axe-companions.js";
import { axeRules } from "./axe-rules.js";
import { TARGET, FLIGHT, flightPose, flightTime, flightDuration, impactPose } from "./axe-flight.js";
import { createAxe, renderAxe, setAxePalette } from "./axe-geometry.js";
import { shotFeedback, sessionStats, impactFeedback, contactHold, powerVerdict, declarationCue, killPlaces, clusterPlaces, quiverAt, zoneLabel, haloFor } from "./axe-presentation.js";
import { coachDialog } from "./axe-coach.js";
import { pickChallenges, evaluateChallenges, heatOf, rankOf, titleOf, rankTargets } from "./axe-challenges.js";
import { attachAxePullInput } from "./axe-pull-input.js";
import { flickDriftScale } from "./axe-pull-model.js";
import { AXE_EQUIPMENT, AXE_EQUIPMENT_VERSION, axePower, axeGreenBand } from "./axe-equipment.js";
const active = new WeakMap(), artReady = new Map();
let instances = 0;
function decodeArt(url) {
  if (!artReady.has(url)) {
    const image = new Image(); image.src = url;
    artReady.set(url, image.decode().catch(error => { artReady.delete(url); throw error; }));
  }
  return artReady.get(url);
}
// The WATL board (five 2x10 planks, calm light centre) from Codex, #2198 / AXR06. The older square board stays in the repository.
const ART = { bg: imgFileUrl("backgrounds/bg_axe_lounge_night.webp"), board: imgFileUrl("ui/axe_throw/target_board_watl_c_800.webp"),
  // 一人称レーンの背景（#3639）と、引いた時の手元の原画。
  lane: imgFileUrl("backgrounds/bg_axe_lane.webp"), laneAim: imgFileUrl("backgrounds/bg_axe_lane_aim.webp") };
const READY_HAND_ART = imgFileUrl("backgrounds/bg_axe_lane_aim_ready.webp");
// ゲージ・札の絵の部品（#3207・AXR14）と、見出しの板・投げ数の溝・黒板の窓・ランクの丸・帯・木片（#3423・AXQ03）。
// 木片以外は CSS の border-image で描く。読み込み中に先に解いておき、構えた瞬間や結果の出遅れを防ぐ。
const UI_ART = ["gauge-frame", "gauge-needle", "button-throw-orange", "button-throw-green", "tag-slate", "tag-slate-blue", "tag-selected", "tag-selected-amber",
  "hud-plate", "score-slot", "chalk-window", "rank-medallion", "banner-orange", "banner-green", "wood-chips", "cut-mark"]
  .map(name => imgFileUrl("ui/axe_throw/" + name + ".webp"));
// 刺さった跡の絵（cut-mark.webp 128×256）。残った投の跡はこの絵を下に敷き、その上に点数を出す。
const CUT_MARK = imgFileUrl("ui/axe_throw/cut-mark.webp");
// 木片の絵（wood-chips.webp 512×256・4×2 のマス、1マス128）。刺さった所から飛ぶ破片を、マスごとに切り出して描く。
const CHIPS = { src: imgFileUrl("ui/axe_throw/wood-chips.webp"), cell: 128, cols: 4, rows: 2, size: 26 };
// Only the target is decoded early so it appears without a late pop-in; other art waits for the loading step.
if (typeof Image !== "undefined") { decodeArt(ART.board).catch(() => {}); }
// Load the first-person controls only for this minigame, like the craft water UI.
let aimStyle;
function loadAimStyle() {
  if (!aimStyle) aimStyle = new Promise((resolve, reject) => {
    const href = buildVersioned(new URL("../../css/axe-aim.css", import.meta.url).href);
    const link = el("link", { rel: "stylesheet", href });
    link.onload = resolve;
    link.onerror = () => { link.remove(); aimStyle = null; reject(new Error("Axe aiming styles unavailable")); };
    document.head.append(link);
  });
  return aimStyle;
}
const { x: CX, y: CY, radius: R } = TARGET;
// #3807: frame the lane and the scoring board with one camera. The hand stays at arm's length.
const FPS_CENTER_Y = 211;
const FPS_BOARD_TRANSFORM = `translate(${CX} ${FPS_CENTER_Y}) scale(.895) translate(${-CX} ${-CY})`;
// 引き構え。原画（1672×941）から、右側で立てた腕と斧を切り抜く。
const WINDUP_HAND_SILHOUETTE = [
  "M1158 0 H1170 L1193 60 Q1203 61 1207 64 Q1218 81 1225 106",
  "C1229 125 1223 217 1219 241 Q1215 245 1195 245 L1186 253",
  "Q1191 260 1195 272 Q1214 275 1220 286 Q1227 297 1233 332",
  "C1238 353 1247 394 1247 433 Q1253 450 1250 485 C1244 538 1243 593 1244 642",
  "C1244 721 1250 759 1260 792 Q1278 877 1299 941 H1116",
  "C1116 897 1124 849 1124 810 C1128 774 1126 745 1129 704",
  "C1132 653 1129 599 1136 553 Q1142 505 1154 480 Q1129 482 1126 463",
  "Q1126 450 1129 414 Q1106 403 1107 381 Q1107 372 1113 368",
  "Q1098 364 1103 349 Q1104 340 1111 334 Q1096 329 1108 308 L1112 303",
  "Q1095 306 1096 293 Q1108 280 1114 260 Q1118 250 1124 248",
  "Q1107 247 1101 242 C1098 205 1094 148 1096 118 Q1095 102 1102 91",
  "L1116 65 Q1121 61 1132 61 Z",
].join(" ");
// 通常の構え。原画（1670×941）から、的へ伸ばした右腕と斧を切り抜く。
const READY_HAND_SILHOUETTE = [
  "M1056 95 C1074 131 1093 156 1112 176 C1146 181 1161 201 1171 220",
  "C1181 237 1178 344 1170 370 Q1169 379 1133 380 L1141 437",
  "Q1151 440 1164 443 Q1177 446 1178 468 Q1185 472 1184 483 L1192 517",
  "Q1202 520 1213 537 Q1240 551 1261 575 Q1290 594 1326 625",
  "Q1368 642 1413 675 Q1440 692 1473 725 Q1505 751 1556 778 Q1628 819 1670 853 V941 H1160",
  "C1161 895 1149 850 1141 815 Q1135 764 1135 727 C1132 682 1127 653 1126 604",
  "C1111 612 1090 604 1090 588 Q1089 579 1094 571 Q1076 565 1078 550",
  "Q1075 541 1081 536 Q1070 525 1079 516 Q1069 512 1075 495 Q1062 491 1074 474",
  "Q1075 470 1076 458 Q1075 447 1090 446 L1096 445 L1090 383",
  "Q1067 384 1064 378 C1050 337 1040 288 1040 250 Q1041 210 1048 193 Z",
].join(" ");
// Solid plank edges inside the 1254px artwork (alpha 250+, asset_sources/ui/axe-watl-20261101/adoption.json); the transparent margin is not wood.
const OPAQUE = { left: 69 / 1254, right: 1185 / 1254, top: 61 / 1254, bottom: 1190 / 1254 };
const PLANK = { left: CX + BOARD.left * R, right: CX + BOARD.right * R, top: CY + BOARD.top * R, bottom: CY + BOARD.bottom * R };
const cycles = { horizontal: 3600, vertical: 3600, power: 2400 };
// The camera frames the scoring area (the 1 ring and the gauge sweep) rather than the whole five planks.
// #2729 (2026-11-08): framed just outside the gauge sweep (±1.2) so the 1 ring fills about 82% of the view (was 71%).
const VIEW = { x: CX - 200, y: CY - 200, size: 400 };
// The judge's close-up after a stuck throw: ±.2 of the 1-ring radius around the blade.
const ZOOM = .2;
const SERIES = [1, 3];
// 弾き損ねの理由の札の言葉（2026-11-13 手応えレビュー指摘3）
const FLICK_MISS = { shallow: ["弾きが浅い", "↑ もう少し上まで弾く"], lean: ["斜めすぎ", "↑ まっすぐ上へ弾く"],
  down: ["上へ弾いて投げる", "↑ 下ではなく上へ"], hold: ["長めに押す", "押している長さが回転"] };
// Where the owner's lesson happens: the first paid throw at the bar, or before hiyori's three throws.
// Each context swaps only the greeting and the send-off.
export const LESSON_CONTEXTS = ["first", "event"];
const LESSON_STEPS = ["welcome", "target", "horizontal", "vertical", "power", "result", "finish"];
const TAP_LESSON_VARIANTS = ["welcome", "first_welcome", "event_welcome", "power", "finish"];
// Keep the companion's face and reaction selection; use a brief line in the first-person lane.
function shortHiyori(text, phase, shot, called, context, actor) {
  if (phase === "result" && shot && actor === "player") {
    const lines = { bull: "ど真ん中ね", killshot: "キルショットね", "killshot-miss": "惜しい、青の外ね", hit: "いい当たりね", miss: "もう少しだったね", drop: "惜しい、落ちちゃった" };
    return lines[shot.outcome] || "次も見てるね";
  }
  if (phase === "choice" && called && !context.suddenDeath) return "キルショットね";
  const first = text.trim().replace(/^…+\s*/u, "").split(/[。！？\n]/u)[0];
  if (first && first.length <= 10) return first;
  if (context.suddenDeath) return "ここで決着ね";
  if (phase === "summary") return "いい勝負だったね";
  if (context.switching) return "次は向こうの板ね";
  if (context.last) return "最後の一投ね";
  return actor === "opponent" ? "私も投げるね" : "肩の力を抜いてね";
}

// 斧投げの CSS を読んでいる間も、同じ舞台への二度目の呼び出しには一度目と同じ約束を返す
// （始まった後の startAxeThrow の active と同じ決まり。CSS を後から読む形にした 1bebe1b5 で、読み込み中だけ崩れていた）
const starting = new WeakMap();
export function runAxeThrow(options = {}) {
  const host = options.host === undefined ? document.getElementById("stage") || document.getElementById("axe-app") : options.host;
  const known = host && typeof host === "object" ? starting.get(host) ?? active.get(host) : null;
  if (known) return known;
  const flow = withMinigameStyles("axe", options.signal, () => startAxeThrow(options));
  if (!host || typeof host !== "object") return flow;
  starting.set(host, flow);
  const clear = () => { if (starting.get(host) === flow) starting.delete(host); };
  flow.then(clear, clear);
  return flow;
}

function startAxeThrow({ host = document.getElementById("stage") || document.getElementById("axe-app"),
  signal, mode = "practice", tutorial = false, opponent = tutorial ? null : "hiyori", allowRetry = true, difficulty = "normal", seed,
  division = "rec", bestOf = 1, lessonContext = null, steady, gearId = "house", inputMode = "tap-pull", autoAdvance = true, reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches,
  onMatchComplete } = {}) {
  if (!host?.isConnected) return Promise.reject(new Error("Connected game host required"));
  if (active.has(host)) return active.get(host);
  const versus = mode === "versus", tapPull = inputMode === "tap-pull";
  const equipment = AXE_EQUIPMENT[gearId];
  steady ??= equipment?.steady ?? 1;
  if (!Object.hasOwn(AXE_EQUIPMENT, gearId) || !["tap-pull", "gauges"].includes(inputMode) || typeof tutorial !== "boolean" || tutorial && (mode !== "practice" || opponent !== null) || (!versus && !Object.hasOwn(MODES, mode))
    || versus && !(opponent === "hiyori" && difficulty !== "secret" || opponent === "adam" && difficulty === "secret")
    || opponent === "adam" && !versus || opponent !== null && !Object.hasOwn(COMPANIONS, opponent)
    || !Object.hasOwn(DIVISIONS, division) || !SERIES.includes(bestOf) || !Number.isFinite(steady) || steady < .5 || steady > 1
    || lessonContext !== null && (!tutorial || !LESSON_CONTEXTS.includes(lessonContext))) return Promise.reject(new RangeError("Unknown axe mode, division, lesson or companion"));
  const rivalName = opponent === "adam" ? "アダム" : "ひより";
  const rules = tutorial ? { throws: 1, max: 8, half: 0 } : MODES[versus ? "league" : mode], companion = COMPANIONS[opponent];
  const baseSeed = (seed ?? crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0;
  const gameSeed = index => (baseSeed + index * 7919) >>> 0;
  const series = versus ? { bestOf, games: [], wins: { player: 0, opponent: 0 }, winner: null } : null;
  let match, gameIndex = 0;
  try { match = versus ? createMatch(difficulty, gameSeed(0), division) : null; }
  catch (error) { return Promise.reject(error); }
  const soloOptions = { division, throws: rules.throws };
  // Session goals sit on top of the rules: they never change a score or the opponent's plan.
  const challengeIds = tutorial ? [] : pickChallenges(versus ? "league" : mode, baseSeed);
  const previousShots = [], previousGoals = new Set(), clearedGoals = new Set();
  const challengeState = (shots, finished) => evaluateChallenges(challengeIds, shots, finished)
    .map(goal => previousGoals.has(goal.id) ? { ...goal, state: "done", value: goal.goal } : goal);
  const result = (completed, shots) => {
    const allShots = previousShots.concat(shots), total = totalOf(allShots), games = gameIndex + 1;
    const maximum = rules.max * games;
    return { completed, cancelled: !completed, throws: structuredClone(allShots), total,
      grade: completed ? gradeOf(total, maximum) : null, ruleset: RULESET, mode, opponent, division, throwCount: rules.throws * games, maximum,
      challenges: challengeState(shots, completed || bestOf > 1 && gameRecorded), rank: completed ? rankOf(total, maximum) : null,
      title: completed && !tutorial ? titleOf(allShots, maximum) : null, stats: sessionStats(allShots),
      inputVersion: tapPull ? "gauge-flick-v1" : "gauges-v1", equipment: { id: gearId, version: AXE_EQUIPMENT_VERSION, steady, powerErrorScale: equipment.powerErrorScale },
      ...(tutorial ? { tutorial: true, lessonContext } : {}),
      ...(versus ? { match: { ...matchResult(match), winner: completed ? matchResult(match).winner : null,
        player: structuredClone(match.player), opponent: structuredClone(match.opponent), suddenDeathThrows: structuredClone(match.suddenDeath), difficulty, division, seed: match.seed },
        series: { bestOf, games: structuredClone(series.games), wins: { ...series.wins }, winner: completed ? seriesWinner() : null } } : {}) };
  };
  let gameRecorded = false;
  if (signal?.aborted) return Promise.resolve(result(false, []));
  let finish;
  const promise = new Promise(resolve => { finish = resolve; }); active.set(host, promise);
  const previousFocus = document.activeElement, lifetime = new AbortController();
  // A stage caller can replace #screen while the match overlay is its sibling.
  const callerScreen = (versus || tutorial) && host.id === "stage" ? host.querySelector("#screen") : null;
  const callerContent = callerScreen ? [...callerScreen.childNodes] : [];
  let phase = "loading", elapsed = 0, stamp = null, frame = 0, lastHudRender = -Infinity, aim = { x: 0, y: 0 }, power = POWER.ideal;
  let shots = match?.player || [], pending = null, called = null, lastAction = -Infinity;
  let actor = "player", matchLines = null;
  let portraitKey = null;
  let portraitManifest = null;
  const faceArt = (id, face) => portraitAsset(portraitManifest, id, face, portraitStyle());
  let declareTimer = 0, declareNode = null, declareMarker = null;
  let held = 0, focusUntil = -1, focusUsed = false, helpPanel = null, coachPanel = null, coachLines = null, quiver = null;
  let spotlight = null;
  const taught = new Set();
  let pauseDialog = null;
  let pullInput = null, rawPower = 0, windowFocused = true;
  let lastThrowInput = null;
  // 接触の止め（ヒットストップ）: この投で板に当たった音を鳴らしたか、止めの間のフレーム数、着弾の揺れの位相（投ごとに変える）
  let contacted = null, holdFrame = 0, shakePhase = [0, 0], missNote = "";
  const T = AXE_FEEL.tempo, C = AXE_FEEL.cue;
  const isPaused = () => document.hidden || !windowFocused || Boolean(helpPanel || coachPanel || spotlight?.showing || pauseDialog?.open);
  const suddenDeath = () => versus && inSuddenDeath(match);
  /** The thrower's newest resolved shot: a sudden-death round once the ten throws are in, else the game history. */
  const latest = id => { const round = match?.suddenDeath.at(-1); return round?.[id] && match[id].length === rules.throws ? round[id] : (versus ? match[id] : shots).at(-1); };
  const seriesWinner = () => {
    const need = Math.ceil((bestOf + 1) / 2);
    if (series.wins.player >= need) return "player";
    if (series.wins.opponent >= need) return "opponent";
    if (series.games.length >= bestOf) return series.wins.player > series.wins.opponent ? "player" : series.wins.player < series.wins.opponent ? "opponent" : "draw";
    return null;
  };
  const root = el("section.axe-game", { role: "dialog", "aria-modal": "true", "aria-label": "斧投げ・" + rules.throws + "投",
    tabindex: "-1", dataset: { test: "axe-game" }, style: { "--axe-bg": "url('" + ART.bg + "')" } });
  root.classList.toggle("axe-first-person", tapPull); root.dataset.inputMode = inputMode; root.dataset.gearId = gearId;
  root.dataset.mode = mode; root.dataset.division = division;
  if (tapPull) root.dataset.scoreLayout = host.dataset.axeScoreLayout === "top" ? "top" : "side";
  root.dataset.tutorial = String(tutorial);
  root.dataset.reducedMotion = String(reducedMotion);
  if (host.id === "stage" || host.closest("#stage")) root.classList.add("axe-in-stage"); // 試遊ページも #stage の中（#3076）なら本編と同じ大きさ規格
  const round = el("span.axe-round", { dataset: { test: "axe-round" } });
  // 遊び方・操作は常に出さず「？」から開く（#2718 のUI方針）。名前は読み上げ用の文字で付ける。
  const rulesButton = el("button.axe-button.axe-rules-button.axe-help", { type: "button", title: "遊び方・ルール", dataset: { test: "axe-rules" }, onclick: openRules },
    [el("span", { "aria-hidden": "true", text: "？" }), el("span.axe-quiet", { text: "遊び方・ルール" })]);
  const subtitle = tutorial ? "マキの無料1投レッスン" : versus ? rivalName + "と10投対戦 · " + DIFFICULTIES[difficulty].name + (bestOf > 1 ? " · " + bestOf + "本マッチ" : "") : mode === "league" ? "10投ゲーム · 5投で的を交代" : "3投の練習";
  const heading = el("header.axe-header", [el("div", [el("h1", { text: tutorial ? "AXE LESSON" : "AXE THROW" }),
    el("p", { text: subtitle + (tutorial ? "" : " · " + DIVISIONS[division].name) })]), round, rulesButton,
    // #2834: 「やめる」も「？」と同じ丸い札（✕）。名前は読み上げ用の文字で付ける。
    el("button.axe-button.axe-close.axe-help", { type: "button", title: "やめる", dataset: { test: "axe-cancel" }, onclick: askQuit },
      [el("span", { "aria-hidden": "true", text: "✕" }), el("span.axe-quiet", { text: "やめる" })])]);
  // 一人称の得点はレーンの端にまとめる。？／×は左上に独立させ、投げる面を空ける。
  const scorePill = tapPull ? el("div.axe-score-pill", { dataset: { test: "axe-score-pill" } }) : null;
  const scoreLatest = el("strong"), scoreOpponent = el("strong");
  const scoreLatestLabel = el("span", { text: "直近" });
  const scoreRound = el("span.axe-score-round");
  if (scorePill) scorePill.append(round);
  const divisionBadge = el("span.axe-division", { text: DIVISIONS[division].short, title: DIVISIONS[division].name + "：" + DIVISIONS[division].note, dataset: { test: "axe-division" } });
  if (scorePill) scorePill.append(divisionBadge); else heading.insertBefore(divisionBadge, round);
  const matchScore = el("div.axe-match-score", { hidden: !versus, "aria-live": "polite", dataset: { test: "axe-match-score" } });
  const matchRecords = el("div.axe-match-records", { hidden: true, dataset: { test: "axe-match-records" } });
  const totalValue = el("strong", { text: "0" });
  // 次のランクまでの残り（指摘12・桜井 #023「目の前に吊られたごほうび」）。ひとりで投げる時だけ、合計点の脇に小さく
  const nextGoal = el("em.axe-total-next", { hidden: true, dataset: { test: "axe-total-next" } });
  const total = scorePill
    ? el("div.axe-total.axe-score-reading", { dataset: { test: "axe-total", reading: "total" } }, [el("span", { text: versus ? "あなた" : "累計" }), totalValue])
    : el("div.axe-total", { dataset: { test: "axe-total" } }, [
      el("small", { text: versus ? "あなたの合計" : "合計点" }), totalValue, el("span", { text: "/ " + rules.max + "点" }), nextGoal,
    ]);
  if (!scorePill) heading.insertBefore(total, round);
  const scoreFigures = scorePill ? el("section.axe-score-figures", { "aria-label": "得点" }, [
    el("div.axe-score-reading", { dataset: { reading: "latest" } }, [scoreLatestLabel, scoreLatest]),
    total,
    versus ? el("div.axe-score-reading", { dataset: { reading: "opponent" } }, [el("span", { text: rivalName }), scoreOpponent]) : null,
    scoreRound,
  ]) : null;
  const heat = el("span.axe-heat", { hidden: true, "aria-live": "polite", dataset: { test: "axe-heat" } });
  if (scorePill) scorePill.append(heat); else heading.insertBefore(heat, round);
  const scoreboard = el("div.axe-scoreboard", { role: "table", "aria-label": "各投の得点", dataset: { test: "axe-scoreboard" } });
  const goals = el("ul.axe-challenges", { hidden: !challengeIds.length, "aria-label": "この回のチャレンジ", dataset: { test: "axe-challenges" } });
  const portrait = el("img.axe-portrait", { alt: companion?.name || "", dataset: { test: "axe-portrait" } });
  const comment = el("p.axe-comment", { "aria-live": "polite", dataset: { test: "axe-comment" } });
  const companionCard = companion ? el("div.axe-companion", [el("div.axe-portrait-frame", [portrait]), el("div.axe-companion-copy", [el("strong", { text: companion.name }), comment])]) : null;
  // 描画は2枚に分ける（2026-11-10）: 木の板・塗装・過去の切れ込みは動かない下の層（.axe-target-art）、
  // 照準・針・飛ぶ斧・着弾の演出は上の層（.axe-target）。毎フレーム描き直すのは上の層だけになる。
  let boardScaleG = null; // 一人称の表示変換グループ（上の層）。構築の最後に board の中身をここへ寄せる
  const artBoard = svg("svg", { viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`, class: "axe-target-art", "aria-hidden": "true" });
  const board = svg("svg", { viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`, class: "axe-target", role: "button", tabindex: "0",
    "aria-label": "的。ゲージ操作中はタップでも止められる。構える前は青をタップして宣言できる", "data-test": "axe-target" });
  board.addEventListener("click", event => {
    // 2026-11-13 オーナー「狙いの定め方が分かりずらい」「タップで位置決めるのもむずい」「縦横の軸は最初のに戻してもいい、投げる時だけ」:
    // 弾いて投げる操作でも、狙いは横→縦のゲージを的のタップで止める。上へ弾くのは投げる時（power）だけで、その時は的に触れても狙いは動かない。
    if (tapPull) {
      if (phase === "power" || actor !== "player" || isPaused()) return; // 投げる時は上へ弾く入力（pointer）が持つ。クリックで二度投げない
      if (phase === "result") {
        // 結果の表示中に的へ触れると次の投の構えへ（指摘8）。宣言を選べるよう、構えの前で止める
        if (elapsed >= T.resultMin && nextIsPlayerAim()) { lastAction = performance.now(); unlockAudio(); advanceFromResult(); }
        return;
      }
      if (phase === "horizontal" || phase === "vertical") { act(); return; }
      if (phase !== "choice" || suddenDeath()) return;
      act(); return;
    }
    if (cycles[phase]) { act(); return; }
    if (phase !== "choice" || actor !== "player" || isPaused() || suddenDeath()) return;
    const point = board.createSVGPoint(); point.x = event.clientX; point.y = event.clientY;
    const ctm = (boardScaleG || board).getScreenCTM(); if (!ctm) return; // 一人称では変換グループの CTM で板ローカル座標へ戻す
    const p = point.matrixTransform(ctm.inverse());
    const nearest = KILLS.map(k => ({ id: k.id, d: Math.hypot(p.x - (CX + k.x * R), p.y - (CY + k.y * R)) })).sort((a, b) => a.d - b.d)[0];
    if (nearest.d <= 26) selectCall(nearest.id);
    else if (called && Math.hypot(p.x - CX, p.y - CY) < R * .7) selectCall(null);
  }, { signal: lifetime.signal });
  if (tapPull) {
    for (const layer of [artBoard, board]) layer.setAttribute("viewBox", "-170 -65 1000 562.5");
  }
  const plankWidth = (PLANK.right - PLANK.left) / (OPAQUE.right - OPAQUE.left), plankHeight = (PLANK.bottom - PLANK.top) / (OPAQUE.bottom - OPAQUE.top);
  const plank = svg("g", { class: "axe-plank" }, [svg("image", { href: ART.board, x: PLANK.left - OPAQUE.left * plankWidth, y: PLANK.top - OPAQUE.top * plankHeight,
    width: plankWidth, height: plankHeight, preserveAspectRatio: "none" })]);
  // The wood, its paint and the cuts form one group, so the close-up can show the same board through <use>.
  const artId = "axe-art-" + (++instances), vignetteId = artId + "-vignette";
  const artChildren = [plank];
  artChildren.push(svg("rect", { class: "axe-vignette", x: PLANK.left, y: PLANK.top, width: PLANK.right - PLANK.left,
    height: PLANK.bottom - PLANK.top, fill: `url(#${vignetteId})` }));
  const art = svg("g", { id: artId, class: "axe-art" }, artChildren);
  // 静止層も一人称では同じ表示変換で縮める。寄り表示（zoom）は <use> が art 自体を参照するので変換を受けず、
  // 板ローカル座標のまま従来どおり大きく見える。板の足元にはレーンの床へ柔らかい影を落として奥行きを出す。
  const floorShadowId = artId + "-floor-shadow";
  const boardScaleArt = svg("g", { class: "axe-board-scale" });
  if (tapPull) boardScaleArt.setAttribute("transform", FPS_BOARD_TRANSFORM);
  if (tapPull) boardScaleArt.append(svg("ellipse", { class: "axe-floor-shadow", cx: CX, cy: PLANK.bottom,
    rx: (PLANK.right - PLANK.left) / 2, ry: 17, fill: `url(#${floorShadowId})`, "aria-hidden": "true" }));
  boardScaleArt.append(art);
  artBoard.append(svg("defs", {}, [svg("radialGradient", { id: vignetteId, cx: CX, cy: CY, r: R * 1.62, gradientUnits: "userSpaceOnUse" }, [
    svg("stop", { offset: "0", "stop-color": "#fff3d6", "stop-opacity": .08 }), svg("stop", { offset: ".55", "stop-color": "#000", "stop-opacity": 0 }),
    svg("stop", { offset: "1", "stop-color": "#000", "stop-opacity": .58 })]),
    svg("radialGradient", { id: floorShadowId }, [
      svg("stop", { offset: "0", "stop-color": "#000", "stop-opacity": .42 }), svg("stop", { offset: ".7", "stop-color": "#000", "stop-opacity": .2 }),
      svg("stop", { offset: "1", "stop-color": "#000", "stop-opacity": 0 })])]),
    boardScaleArt);
  let laneHands = null, handFront = null, frontHands = null;
  if (tapPull) {
    // Fit the narrower lane to the original camera; the board and its shadow meet the rear floor seam.
    const w = 1000, h = 562.5;
    artBoard.insertBefore(svg("image", { class: "axe-lane-bg", href: ART.lane,
      x: CX - w / 2, y: -65, width: w, height: h }), artBoard.firstChild);
    const handId = artId + "-hands", frontId = handId + "-front";
    const handArt = svg("defs");
    laneHands = svg("g", { class: "axe-lane-aim", opacity: 0 });
    // Keep the lower-right sleeve behind the action button, as in the original framing.
    frontHands = svg("g", { class: "axe-hand-front-img", opacity: 0, "clip-path": `url(#${frontId})` });
    const poses = {
      ready: { href: READY_HAND_ART, outline: READY_HAND_SILHOUETTE, sourceWidth: 1670, x: 143, y: -60, width: 620, height: 654 },
      windup: { href: ART.laneAim, outline: WINDUP_HAND_SILHOUETTE, sourceWidth: 1672, x: 93, y: -66, width: 666, height: 598 },
    };
    for (const [pose, { href, outline, sourceWidth, ...frame }] of Object.entries(poses)) {
      const id = handId + "-" + pose, clipId = id + "-outline";
      handArt.append(
        svg("clipPath", { id: clipId }, [svg("path", { d: outline })]),
        svg("svg", { id, ...frame, viewBox: `0 0 ${sourceWidth} 941`, preserveAspectRatio: "none" }, [
          svg("image", { href, width: sourceWidth, height: 941, preserveAspectRatio: "none", "clip-path": `url(#${clipId})` }),
        ]),
      );
      for (const layer of [laneHands, frontHands]) layer.append(svg("use", { class: "axe-hand-pose", href: "#" + id, "data-pose": pose }));
    }
    artBoard.append(handArt, laneHands);
    handFront = svg("svg", { viewBox: "-170 -65 1000 562.5", class: "axe-hand-front", "aria-hidden": "true" }, [
      svg("defs", {}, [svg("clipPath", { id: frontId }, [svg("path", { d: "M-170 -65H830V396H565V497.5H-170Z" })])]), frontHands]);
  }
  // Painted markings at the official proportions: 20 mm black lines, red bulls, blue killshots.
  // WATL: the inner killshot is outlined in red pen, the outer may be red; the pen lines sit inside each circle so the blue reads at its true size.
  const markings = svg("g", { class: "axe-markings", "aria-hidden": "true" });
  const lineWidth = LINE * 2 * R;
  for (const ring of RINGS.slice(2)) markings.append(svg("circle", { cx: CX, cy: CY, r: ring.radius * R, fill: "none", stroke: "#1c1410", "stroke-width": lineWidth, opacity: .9 }));
  for (const [i, n] of ["1", "2", "3", "4"].entries()) markings.append(svg("text", { x: CX + 7, y: CY - (RINGS[5 - i].radius + RINGS[4 - i].radius) / 2 * R, "dominant-baseline": "central", fill: "#f1e3c8", opacity: .8, "font-size": 22, "font-weight": 900, "paint-order": "stroke", stroke: "#1c1410", "stroke-width": 3 }, [n]));
  const clusterNodes = new Map();
  for (const c of CLUSTERS) {
    const node = svg("g", { "data-cluster": c.id }, [
      svg("circle", { cx: CX + c.x * R, cy: CY + c.y * R, r: RINGS[1].radius * R, fill: "none", stroke: "#1c1410", "stroke-width": lineWidth, opacity: .9 }),
      svg("circle", { cx: CX + c.x * R, cy: CY + c.y * R, r: RINGS[0].radius * R, fill: "#c23b2a" }),
      svg("path", { class: "axe-closed-mark", d: `M${CX + c.x * R - 13} ${CY + c.y * R - 13}l26 26M${CX + c.x * R + 13} ${CY + c.y * R - 13}l-26 26`, stroke: "#10090a", "stroke-width": 3.5, "stroke-linecap": "round", opacity: 0 }),
    ]);
    markings.append(node); clusterNodes.set(c.id, node);
  }
  const markers = new Map();
  for (const target of KILLS) {
    const marker = svg("g", { "data-killshot": target.id }, [
      svg("circle", { cx: CX + target.x * R, cy: CY + target.y * R, r: target.outer * R - 1, fill: "#2f7fc1", stroke: "#c23b2a", "stroke-width": 2 }),
      svg("circle", { cx: CX + target.x * R, cy: CY + target.y * R, r: target.inner * R - .6, fill: "#163f78", stroke: "#e2412c", "stroke-width": 1.2 }),
    ]); markings.append(marker); markers.set(target.id, marker);
  }
  art.append(markings);
  const cuts = svg("g", { class: "axe-cuts", "aria-hidden": "true" });
  art.append(cuts);
  // While aiming, the zone the blade would score glows: the blade-touch rule made visible.
  const zoneHalo = svg("circle", { class: "axe-zone-halo", r: 0, fill: "none", opacity: 0 });
  const impacts = svg("g", { class: "axe-impacts" });
  // This effect follows the active game clock so rules and background tabs freeze it too.
  const impactRing = svg("circle", { r: 18, fill: "none", "stroke-width": 3 });
  // 明るい板の上でも輪が沈まないよう、色の輪の下に暗い輪を重ねる（#016・#130「明るい背景でも暗い背景でも目立つ」）
  const darkRing = svg("circle", { class: "axe-impact-dark-ring", r: 18, fill: "none", stroke: "#2a1a10", "stroke-width": 5 });
  const echoRing = svg("circle", { r: 18, fill: "none", "stroke-width": 1.5 });
  const impactFlash = svg("circle", { r: 30, fill: "#fff5da" });
  const dust = Array.from({ length: 10 }, () => svg("circle", { r: 3, fill: "#d8b477" }));
  // 木片: 8種の絵を順に使い回す。動き（飛ぶ向き・回転・縮み）は drawImpact がこれまでどおり g に掛ける。
  const splinters = Array.from({ length: 24 }, (_, i) => {
    const chip = i % (CHIPS.cols * CHIPS.rows), half = CHIPS.size / 2;
    return svg("g", { class: "axe-chip" }, [svg("svg", {
      x: -half, y: -half, width: CHIPS.size, height: CHIPS.size, overflow: "hidden",
      viewBox: `${chip % CHIPS.cols * CHIPS.cell} ${Math.floor(chip / CHIPS.cols) * CHIPS.cell} ${CHIPS.cell} ${CHIPS.cell}`,
    }, [svg("image", { href: CHIPS.src, width: CHIPS.cell * CHIPS.cols, height: CHIPS.cell * CHIPS.rows })])]);
  });
  const prizeId = artId + "-prize";
  board.append(svg("defs", {}, [svg("linearGradient", { id: prizeId, x2: ".22", y2: "1" },
    ["#ffffff", "#ff7996", "#ffd254", "#92f797", "#5cdfff", "#ba97ff"].map((color, i) =>
      svg("stop", { offset: i / 5, "stop-color": color })))]));
  const burst = svg("text", { class: "axe-score-burst", "text-anchor": "middle", "font-size": 38,
    "font-weight": 900, "paint-order": "stroke", stroke: "#17120e", "stroke-width": 4 });
  const impactFx = svg("g", { class: "axe-impact-fx", opacity: 0, "aria-hidden": "true", "pointer-events": "none" }, [impactFlash, darkRing, impactRing, echoRing, ...dust, ...splinters, burst]);
  const trail = svg("path", { class: "axe-flight-trail", fill: "none", stroke: "#fff1cf", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0 });
  // 買った斧は飛ぶ姿・刺さった姿にも出る（指摘11）。相手の番は店の斧に持ち替える。
  const flying = createAxe(equipment); flying.classList.add("axe-flight"); flying.setAttribute("opacity", 0);
  // Two afterimages a few frames behind make the tumble readable at speed.
  const ghosts = [createAxe(equipment), createAxe(equipment)];
  ghosts.forEach(node => { node.classList.add("axe-ghost"); node.setAttribute("opacity", 0); node.setAttribute("aria-hidden", "true"); });
  // A soft contact shadow on the wood grows as the axe arrives, so its depth reads.
  const shadowId = artId + "-shadow";
  board.append(svg("defs", {}, [svg("radialGradient", { id: shadowId }, [
    svg("stop", { offset: "0", "stop-color": "#120a05", "stop-opacity": .95 }), svg("stop", { offset: ".6", "stop-color": "#120a05", "stop-opacity": .55 }),
    svg("stop", { offset: "1", "stop-color": "#120a05", "stop-opacity": 0 })])]));
  const contactShadow = svg("ellipse", { class: "axe-contact-shadow", rx: 0, ry: 0, fill: `url(#${shadowId})`, opacity: 0 });
  // 宣言した青を囲む輪。光らせる効果（filter）の代わりに線で描く。
  const calledRing = svg("circle", { class: "axe-called-ring", r: KILLS[0].outer * R + 5, fill: "none", stroke: "#fff5b1", "stroke-width": 3, opacity: 0 });
  const callLight = svg("g", { class: "axe-call-light", fill: "none", "pointer-events": "none", "aria-hidden": "true" });
  // One short cue at the chosen blue or the blade contact. It never enters the scoring art used by the zoom.
  function lightCall(kind, point) {
    callLight.replaceChildren();
    if (!point || !tapPull || actor !== "player" || suddenDeath()) return;
    callLight.setAttribute("transform", `translate(${CX + point.x * R} ${CY + point.y * R})`);
    const iris = svg("g", { class: "axe-call-iris", "data-cue": kind }, [
      svg("circle", { r: 25, "stroke-width": 7, opacity: .32 }),
      svg("circle", { r: 25, "stroke-width": 2 }),
      svg("path", { d: "M-42 0h10M32 0h10M0 -42v10M0 32v10", "stroke-width": 3, "stroke-linecap": "round" }),
    ]);
    if (kind === "hit") {
      iris.append(svg("path", { d: "M-42 -23l-10 -7m18 59-9 10m56-75 6-13m16 67 12 9m6-49 10-4",
        stroke: "#fff5c9", "stroke-width": 3, "stroke-linecap": "round" }));
    }
    callLight.append(iris);
  }
  const bladePx = BLADE.halfLength * R;
  // The white blade marker is the 4 in cutting edge: the highest zone it touches scores.
  // A dark outline under the white blade keeps it readable on light and dark wood alike.
  const bladeShape = `M0 ${-bladePx}V${bladePx} M-7 ${-bladePx}H7 M-7 ${bladePx}H7 M-16 0H-7 M7 0H16`;
  const crosshairLines = [svg("path", { d: `M0 ${-bladePx}V${bladePx}`, stroke: "#fff5d9", "stroke-width": 4, "stroke-linecap": "round" }),
    svg("path", { d: `M-7 ${-bladePx}H7 M-7 ${bladePx}H7 M-16 0H-7 M7 0H16`, stroke: "#fff5d9", "stroke-width": 2.5, "stroke-linecap": "round" }),
    svg("circle", { r: 3.6, fill: "none", stroke: "#fff5d9", "stroke-width": 2.2 })];
  for (const node of crosshairLines) node.setAttribute("stroke", "currentColor");
  const crosshair = svg("g", { class: "axe-crosshair" }, [
    svg("path", { class: "axe-crosshair-outline", d: bladeShape, stroke: "#160f0a", "stroke-width": 8, "stroke-linecap": "round", fill: "none", opacity: .8 }),
    svg("circle", { class: "axe-crosshair-outline", r: 3.6, fill: "none", stroke: "#160f0a", "stroke-width": 6, opacity: .8 }), ...crosshairLines]);
  // 狙いの印（#3639）: 指先でつまんで動かせる二重リング＋上下左右のノッチ＋中心の縦スリット（斧の刃の向き）。
  // 暗い木目でも沈まないよう暗い下地の輪を敷く。座標・判定は従来どおり aim の位置そのもの。
  const fixedAim = svg("g", { class: "axe-fixed-aim" }, [
    svg("circle", { r: 19, fill: "none", stroke: "#160f0a", "stroke-width": 6, opacity: .5 }),
    svg("circle", { r: 17, fill: "none", stroke: "#fff3dc", "stroke-width": 2.5 }),
    svg("circle", { r: 7, fill: "none", stroke: "#fff3dc", "stroke-width": 2 }),
    svg("path", { d: "M0 -22V-13 M0 13V22 M-22 0H-13 M13 0H22", stroke: "#fff3dc", "stroke-width": 2.5, "stroke-linecap": "round" }),
    svg("path", { d: "M0 -4.5V4.5", stroke: "#fff3dc", "stroke-width": 2, "stroke-linecap": "round" })]);
  // 弾き方の小さな見本（指摘13）: はじめの一投の構えで、狙いの下から指が「上へ弾く」動きを2回だけ見せる。読む代わりに見せる
  const flickHint = svg("g", { class: "axe-flick-hint", opacity: 0, "aria-hidden": "true", "pointer-events": "none", "data-test": "axe-flick-hint" });
  function playFlickHint() {
    flickHint.replaceChildren(svg("g", { class: "axe-flick-hint-motion" }, [
      svg("path", { d: "M0 22V-34M-13 -20L0 -34L13 -20", fill: "none", stroke: "#160f0a", "stroke-width": 9, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: .7 }),
      svg("path", { d: "M0 22V-34M-13 -20L0 -34L13 -20", fill: "none", stroke: "#fff1cf", "stroke-width": 4.5, "stroke-linecap": "round", "stroke-linejoin": "round" }),
      svg("circle", { cx: 0, cy: 30, r: 11, fill: "#f2d3ae", stroke: "#5e412d", "stroke-width": 2.5 }),
    ]));
  }
  const showsFlickHint = () => tapPull && actor === "player" && phase === "power" && !pullInput?.pulling && (tutorial || !versus && gameIndex === 0 && shots.length === 0);
  const powerShift = svg("path", { class: "axe-power-shift", fill: "none", stroke: "#aee0c0", "stroke-width": 3 });
  const releaseDot = svg("circle", { class: "axe-release-dot", r: 4, fill: "#aee0c0" });
  const impactMark = svg("g", { class: "axe-impact-mark", opacity: 0 }, [svg("path", { class: "axe-impact-outline", d: `M0 ${-bladePx}V${bladePx}`, stroke: "#0a0d0e", "stroke-width": 5, "stroke-linecap": "round", opacity: .55 }),
    svg("path", { d: `M0 ${-bladePx}V${bladePx}`, stroke: "#fff5d9", "stroke-width": 2, "stroke-dasharray": "3 3" }),
    svg("circle", { r: 3, fill: "#fff5d9" })]);
  const xNeedle = svg("path", { class: "axe-x-needle", d: `M0 ${PLANK.top - 6}V${PLANK.bottom + 6}`, stroke: "#91cfe6", "stroke-width": 2.5 });
  const yNeedle = svg("path", { class: "axe-y-needle", d: `M${PLANK.left - 6} 0H${PLANK.right + 6}`, stroke: "#e5bd70", "stroke-width": 2.5 });
  // 狙い目の印（2026-11-13 オーナー「的の真ん中かキルショットのやつとか、狙いの定め方が分かりずらい」）:
  // 横を止める間は板の上下の縁に、縦を止める間は左右の縁に、金の三角で「ここで止める」位置（宣言した青、なければ開いている赤）を出す。
  // 針が印に重なると針が緑に太くなる（刃が赤／青に触れる幅。縦は4インチの刃の分だけ広い）。
  const guideTri = (x, y, rotate) => svg("path", { d: "M0 0L-11 -18H11Z", transform: `translate(${x} ${y}) rotate(${rotate})`, fill: "#ffd36b", stroke: "#2a1a10", "stroke-width": 2.5, "stroke-linejoin": "round" });
  const guideX = svg("g", { class: "axe-aim-guide", "data-guide": "horizontal", opacity: 0, "aria-hidden": "true", "pointer-events": "none" }, [guideTri(0, PLANK.top + 26, 0), guideTri(0, PLANK.bottom - 4, 180)]);
  const guideY = svg("g", { class: "axe-aim-guide", "data-guide": "vertical", opacity: 0, "aria-hidden": "true", "pointer-events": "none" }, [guideTri(PLANK.left + 2, 0, -90), guideTri(PLANK.right - 2, 0, 90)]);
  /** 今止めたい所（宣言した青か開いている赤）と、刃がそこへ触れる幅 */
  function aimTarget() {
    const k = KILLS.find(t => t.id === called);
    if (k) return { x: k.x, y: k.y, tolX: k.outer, tolY: k.outer + BLADE.halfLength, kind: "kill" };
    const closed = closuresOf(shots, shots.length, rules.throws, division);
    const target = CLUSTERS.find(c => !closed.cluster.has(c.id) && !closed.bull.has(c.id));
    return target && { x: target.x, y: target.y, tolX: RINGS[0].radius, tolY: RINGS[0].radius + BLADE.halfLength, kind: "bull" };
  }
  const sdBadge = svg("text", { class: "axe-sd-badge", x: CX, y: VIEW.y + 26, "text-anchor": "middle", fill: "#9cecff", "font-size": 22, "font-weight": 900, opacity: 0 }, ["SUDDEN DEATH"]);
  const gaugeLabel = (x, y, text, fill, anchor, step) => svg("text", { class: "axe-gauge-label", "data-gauge": step, x, y, "text-anchor": anchor, fill, "font-size": 22, "font-weight": 900,
    "paint-order": "stroke", stroke: "#140d08", "stroke-width": 4 }, [text]);
  board.append(zoneHalo, callLight, calledRing, powerShift, releaseDot, contactShadow, impacts, impactMark, trail, ...ghosts, flying, fixedAim, crosshair, flickHint, impactFx,
    ...(tapPull ? [] : [
      gaugeLabel(CX, VIEW.y + VIEW.size - 10, "↔ 横", "#a9dcef", "middle", "horizontal"),
      gaugeLabel(VIEW.x + VIEW.size - 8, CY - 26, "↕ 縦", "#f1c983", "end", "vertical"),
    ]), guideX, guideY, xNeedle, yNeedle, sdBadge);
  // 一人称の手（指摘2）: 以前はSVGの手と斧を重ねていたが、#3639 で構えの絵（背景に描き込んだ右手と斧）に置き換えた。
  // 狙いの間は laneAim の絵が手元を担い、投げた瞬間に素のレーンへ戻って飛ぶ斧（SVG）へ繋ぐ。hands は常に null（姿勢まわりの分岐は休眠）。
  const hands = null;
  if (hands) board.append(hands);
  // 一人称では上の層（照準・針・飛ぶ斧・着弾）も静止層と同じ表示変換で縮める。中身はすべて板ローカル座標のまま。
  boardScaleG = svg("g", { class: "axe-board-scale" });
  if (tapPull) boardScaleG.setAttribute("transform", FPS_BOARD_TRANSFORM);
  while (board.firstChild) boardScaleG.append(board.firstChild);
  board.append(boardScaleG);
  // 構えの姿勢（回転の中心は画面の右下の外＝肘のあたり）。flight は tick がフォロースルーを描く
  // 回転の中心は握り（手の斧の柄の下）。構えは迷ったら1.5倍（#028）で、腕が上がったと分かる大きさに
  const HAND_PIVOT = " 615 430", HAND_POSES = { rest: "", ready: "translate(0 -27) rotate(-6" + HAND_PIVOT + ")", windup: "translate(4 -46) rotate(-9" + HAND_PIVOT + ")" };
  // 振り抜き（放した瞬間）は、手の斧の頭が飛ぶ斧の出どころ（axe-feel.js の path.start）に重なる高さ。そこから前へ下ろしながら消える
  function handFollow(ms) {
    const k = Math.min(1, Math.max(0, ms / AXE_FEEL.hands.follow));
    return { transform: `translate(${-60 * k} ${-90 + 130 * k}) rotate(${-10 - 25 * k}${HAND_PIVOT})`, opacity: reducedMotion ? 0 : 1 - k };
  }
  const note = el("p.axe-note", { dataset: { test: "axe-note" } });
  const announcement = el("p.axe-announcement", { "aria-live": "polite", "aria-atomic": "true" });
  const resultLabel = el("span.axe-result-label"), resultNumber = el("span"), resultUnit = el("small", { text: "PTS" });
  const resultValue = el("strong.axe-result-value", [resultNumber, resultUnit]), resultTip = el("p.axe-result-tip");
  const rankLetter = el("strong"), rankTitle = el("span");
  const rankBadge = el("div.axe-rank", { hidden: true, dataset: { test: "axe-rank" } }, [el("small", { text: "RANK" }), rankLetter, rankTitle]);
  // 自分が弾いた強さの振り返り（指摘4）: 刺さる範囲（茶）・緑の帯・この投の位置（印）と、向きと量の言葉
  const powerMark = el("i.axe-power-review-mark"), powerWords = el("span.axe-power-review-text");
  const powerReview = el("div.axe-power-review", { hidden: true, role: "img", dataset: { test: "axe-power-review" } }, [
    el("span.axe-power-review-bar", { "aria-hidden": "true" }, [
      el("i.axe-power-review-stick", { style: { left: POWER.stickMin * 100 + "%", width: (POWER.stickMax - POWER.stickMin) * 100 + "%" } }),
      el("i.axe-power-review-sweet", { style: { left: POWER.sweetMin * 100 + "%", width: (POWER.sweetMax - POWER.sweetMin) * 100 + "%" } }), powerMark]),
    powerWords]);
  const resultCard = el("div.axe-result-card", { hidden: true, dataset: { test: "axe-result" } }, [resultLabel, resultValue, powerReview, rankBadge, resultTip]);
  const status = el("p.axe-call-status", { dataset: { test: "axe-call-status" } });
  const normalCall = el("button.axe-button", { text: "通常", dataset: { call: "normal" }, onclick: () => selectCall(null) });
  const calls = tapPull ? null : el("div.axe-calls", [normalCall,
    ...KILLS.map(target => el("button.axe-button", { text: killPlaces[target.id] + "の青",
      dataset: { call: target.id }, onclick: () => selectCall(target.id) }))]);
  const callOrder = ["upper-left", "lower-left", "upper-right", "lower-right"];
  const callDial = svg("svg", { class: "axe-call-dial", viewBox: "0 0 56 56", "aria-hidden": "true" }, [
    svg("circle", { cx: 28, cy: 28, r: 14, fill: "none", stroke: "currentColor", "stroke-width": 2 }),
    svg("path", { d: "M28 8v12m0 16v12M8 28h12m16 0h12", fill: "none", stroke: "currentColor", "stroke-width": 3 }),
    ...callOrder.map((id, i) => svg("circle", { cx: i < 2 ? 12 : 44, cy: i % 2 ? 44 : 12, r: 5, "data-blue": id })),
  ]);
  const callCount = el("span.axe-call-count", { "aria-hidden": "true" });
  const callName = el("span.axe-call-name", { text: "キルショット" });
  const callToggle = tapPull ? el("button.axe-call-toggle", {
    type: "button", dataset: { test: "axe-call-picker" }, onclick: cycleCall,
  }, [callDial, callName, callCount]) : null;
  const cancelCall = tapPull ? el("button.axe-call-cancel", {
    type: "button", hidden: true, title: "通常投げに戻す", "aria-label": "宣言を取り消して通常投げに戻す",
    dataset: { test: "axe-call-cancel" }, onclick: () => selectCall(null),
  }, [svg("svg", { viewBox: "0 0 40 40", "aria-hidden": "true" }, [
    svg("path", { d: "M15 8 5 17l10 9m-8-9h17c12 0 12 15 0 15h-5", fill: "none", stroke: "currentColor", "stroke-width": 4, "stroke-linecap": "round", "stroke-linejoin": "round" }),
  ])]) : null;
  const calledPlace = tapPull ? el("span.axe-quiet", { role: "status", "aria-atomic": "true" }) : null;
  const callControls = tapPull ? el("div.axe-call-controls", [callToggle, cancelCall, calledPlace]) : null;
  const verdictWord = el("strong");
  const callVerdict = tapPull ? el("div.axe-call-verdict", { hidden: true, role: "status", dataset: { test: "axe-call-verdict" } }, [
    el("i", { "aria-hidden": "true" }), el("span", [el("small", { text: "キルショット" }), verdictWord]),
  ]) : null;
  const needle = el("span.axe-needle", { dataset: { test: "axe-needle" } });
  const liveValue = el("strong"), liveReason = el("span.axe-live-reason");
  const liveScore = el("div.axe-live-score", { hidden: true, dataset: { test: "axe-live-score" } }, [el("span.axe-live-label", { text: "今の刃先" }), liveValue, liveReason]);
  // #2834: 工程は ↔ ↕ ↻ の3チップ。工程名は読み上げ用の文字で残し、チップの下には確定した値だけを出す。
  const steps = el("ol.axe-steps", { "aria-label": "投げるまでの3段階", dataset: { test: "axe-steps" } },
    ["① 横", "② 縦", "③ 回転"].map((text, i) => el("li", { dataset: { step: ["horizontal", "vertical", "power"][i] } },
      [el("span", [el("b", { "aria-hidden": "true", text: ["↔", "↕", "↻"][i] }), el("span.axe-quiet", { text })]), el("strong", { text: "—" })])));
  const powerLabel = el("span.axe-power-label", { text: "③ 回転（放すタイミング）" });
  const powerReadout = el("strong.axe-power-readout", { dataset: { test: "axe-power-cue" } });
  const powerFill = el("span.axe-power-fill");
  const gauge = el("div.axe-gauge", { role: "img", "aria-label": "回転ゲージ。緑の帯が刃から当たる回転" }, [
    el("span.axe-stick", { style: { "--from": POWER.stickMin * 100 + "%", "--size": (POWER.stickMax - POWER.stickMin) * 100 + "%" } }),
    el("span.axe-sweet", { style: { "--from": POWER.sweetMin * 100 + "%", "--size": (POWER.sweetMax - POWER.sweetMin) * 100 + "%" } }), powerFill, needle]);
  // カプセルの矢印（2026-11-22 オーナー要望「飛ばした軌道の形に矢印が曲がる」）:
  // 引いている間の傾き bend（±1）で軸が二次曲線に曲がり、先端が進む向きへ傾く。bend = 0 は従来のまっすぐな矢印。
  // 矢印の根元はグリップ円の初期位置（静止時の円の上端 y=218）に固定し、円が上昇しても付いていかない
  // （2026-11-22 オーナー追加指示「矢印は〇の先から出るのではなく、〇の初期位置からぐいーんという軌道で」。
  // 一度は根元を円に追随させたが、実物を見たオーナーが起点固定へ変更した）。
  // stretch は引きの量（swipeProgress 0..1）: 引くほど先端が上へ伸び（52→28）、弧の膨らみも増えて軌道らしくなる。
  function flickArrowD(bend, stretch = 0) {
    const b = Math.max(-1, Math.min(1, bend)) * 38;
    const s = Math.max(0, Math.min(1, stretch));
    const baseY = 218, tip = { x: 72 + b, y: 52 - 24 * s };
    const ctrl = { x: 72 + b * (1 / 3 + s / 6), y: baseY + (tip.y - baseY) * .45 };
    const tx = tip.x - ctrl.x, ty = tip.y - ctrl.y, len = Math.hypot(tx, ty), ux = tx / len, uy = ty / len;
    const wing = side => `${(tip.x - ux * 24 - uy * 19 * side).toFixed(1)} ${(tip.y - uy * 24 + ux * 19 * side).toFixed(1)}`;
    return `M72 ${baseY}Q${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${tip.x.toFixed(1)} ${tip.y.toFixed(1)}M${wing(-1)}L${tip.x.toFixed(1)} ${tip.y.toFixed(1)}L${wing(1)}`;
  }
  const flickArrowPath = svg("path", { d: flickArrowD(0), stroke: "#fff2bd", "stroke-width": 4.5, "stroke-linecap": "round", "stroke-linejoin": "round" });
  // 縦画面の「○」（2026-12-05 #4867 オーナー「下半分の丸を上にスワイプして弾く」「○の中に斧マーク」）: 下半分の操作の台に置く大きな円。
  // 中は投げる斧の絵（throwing_axe.webp）。指（マウス）について上がり、離すと上へ弾かれて消える（.axe-puck-fling）。
  // 横画面は今までどおり SVG のカプセルとグリップ（.axe-swipe-grip）で見せ、この円は出さない（css/axe-aim.css）。
  const puckArt = () => el("img", { src: imgFileUrl("ui/axe_throw/throwing_axe.webp"), alt: "", draggable: "false" });
  const pullHandle = el("button.axe-pull-handle", { type: "button", "aria-label": "○を上へ素早くスワイプして投げる（狙いはそのまま）。Spaceは緑の帯で離す", dataset: { test: "axe-pull-handle" } }, [
    el("span.axe-flick-seat", { "aria-hidden": "true" }),
    el("span.axe-flick-emblem", { "aria-hidden": "true" }, [
      svg("svg", { viewBox: "0 0 144 300", class: "axe-flick-arrows", fill: "none" }, [
        svg("path", { class: "axe-flick-capsule", d: "M16 250V56Q16 25 48 19L78 14Q128 10 128 50V250Q127 280 72 288Q17 285 16 250Z", fill: "#151b1d", "fill-opacity": .93, stroke: "#e0b674", "stroke-width": 3 }),
        svg("path", { class: "axe-flick-rails", d: "M55 232V80m34 152V80", stroke: "#886b48", "stroke-width": 2 }),
        svg("g", { class: "axe-flick-arrow" }, [flickArrowPath]),
        // グリップは円＋斧を1つのグループにし、引きの transform（--axe-swipe-y とデモアニメ）を一体で受ける
        // （2026-11-22 オーナー要望「斧の絵は〇の中に」。以前は円だけグループ外で、斧だけが上へ飛んで見えた）
        svg("g", { class: "axe-swipe-grip" }, [
          svg("circle", { cx: 72, cy: 246, r: 29, fill: "#332822", stroke: "#ffda95", "stroke-width": 3 }),
          svg("image", { x: 50, y: 224, width: 44, height: 44, transform: "rotate(15 72 246)", href: imgFileUrl("ui/axe_throw/throwing_axe.webp") }),
        ]),
      ]),
    ]),
    el("span.axe-flick-puck", { "aria-hidden": "true", dataset: { test: "axe-flick-puck" } }, [puckArt()]),
    el("span.axe-flick-caption", { "aria-hidden": "true", text: "○を上へスワイプ" }),
  ]);
  // swipePx: 引いている間の上への移動（舞台の CSS px）。離した時の○の位置から弾き飛ばす（--axe-puck-from）。rootHeight は舞台の CSS px の高さ
  let swipeShown = false, arrowBend = 0, swipePx = 0, rootHeight = 0;
  pullHandle.addEventListener("animationend", e => {
    if (e.animationName === "axe-swipe-demo" || e.animationName === "axe-puck-demo") pullHandle.dataset.demonstrate = "false";
  }, { signal: lifetime.signal });
  const green = axeGreenBand(gearId);
  const pullTrack = el("div.axe-pull-track", [el("i.axe-pull-green", { style: { top: green.min * 100 + "%", height: (green.max - green.min) * 100 + "%" } }), pullHandle]);
  const timing = el("div.axe-timing", [powerLabel, powerReadout, gauge, ...(tapPull ? [pullTrack] : [])]);
  const feedback = el("p.axe-feedback", { dataset: { test: "axe-feedback" } });
  // #2729 (2026-11-08): the throw button stands on its own below the panel, with an axe on it, so the place to throw reads at a glance.
  const actionLabel = el("span.axe-action-label");
  const action = el("button.axe-button.axe-primary.axe-throw-button", { dataset: { test: "axe-action" }, onclick: act }, [el("span.axe-throw-icon", [axeMark()]), actionLabel]);
  const steadiness = el("p.axe-steadiness", { dataset: { test: "axe-steadiness" } });
  const stability = el("div.axe-stability-meter", { role: "meter", "aria-label": "腕の安定", "aria-valuemin": "0", "aria-valuemax": "100" }, [el("i")]);
  const focusButton = el("button.axe-button", { text: "息を整える · 1回", dataset: { test: "axe-focus" }, onclick: focusAim });
  function focusAim() {
    if (actor !== "player" || isPaused() || !cycles[phase] || focusUsed || performance.now() - lastAction < T.guard) return;
    if (tapPull) root.focus();
    focusUsed = true; focusUntil = held + SWAY.focusDuration; SE.select(); render();
  }
  const reaim = el("button.axe-button.axe-reaim", { text: "構え直す", dataset: { test: "axe-reaim" }, onclick: () => {
    if (actor === "player" && !isPaused() && performance.now() - lastAction >= T.guard && ["horizontal", "vertical", "power"].includes(phase)) {
      pullInput?.cancel(); pullInput?.setAim({ x: 0, y: 0 }); rawPower = 0; lastAction = performance.now(); aim = { x: 0, y: 0 }; power = POWER.ideal; held = 0; focusUntil = -1; setPhase("choice");
      if (tapPull && !isPaused()) root.focus();
    }
  } });
  function resetThrow() { pullInput?.cancel(); rawPower = 0; pullInput?.setAim({ x: 0, y: 0 }); aim = { x: 0, y: 0 }; power = POWER.ideal; held = 0; focusUntil = -1; focusUsed = false; impacts.replaceChildren(); quiver = null; }
  function newGame(index) {
    if (index > 0) {
      previousShots.push(...shots);
      for (const goal of challengeState(shots, true)) if (goal.state === "done") previousGoals.add(goal.id);
    } else {
      previousShots.length = 0;
      previousGoals.clear();
    }
    gameIndex = index; gameRecorded = false;
    if (versus) match = createMatch(difficulty, gameSeed(index), division);
    actor = "player"; shots = match?.player || []; called = null; resetThrow(); taught.clear(); clearedGoals.clear();
  }
  const retry = el("button.axe-button.axe-retry", { text: "もう一度", dataset: { test: "axe-retry" }, onclick: () => {
    if (!isPaused() && performance.now() - lastAction >= T.guard && phase === "summary") {
      lastAction = performance.now();
      if (series) { series.games = []; series.wins = { player: 0, opponent: 0 }; }
      newGame(0); setPhase("choice");
      if (tapPull && !isPaused()) root.focus();
    }
  } });
  const controls = el("div.axe-controls", [focusButton, reaim]);
  const keyhint = el("p.axe-keyhint", { text: "ボタン / 的をタップ" }); // キーの名前は出さない（2026-11-27 オーナー「PC版のスペースとかの表示を全てのゲームから無くす」）
  // The judge's close-up: the same painted board through <use>, the 4in blade and the zone it touched.
  const zoomBlade = svg("g", {}, [svg("path", { stroke: "#160f0a", "stroke-width": 2.6, "stroke-linecap": "round", fill: "none" }),
    svg("path", { stroke: "#fff7e0", "stroke-width": 1.2, "stroke-linecap": "round", fill: "none" })]);
  const zoomView = svg("svg", { class: "axe-zoom-view", viewBox: "0 0 1 1", "aria-hidden": "true" }, [svg("use", { href: "#" + artId }), zoomBlade]);
  const zoomScore = el("strong"), zoomZone = el("span"), zoomPower = el("span.axe-zoom-power");
  const zoom = el("figure.axe-zoom", { hidden: true, role: "img", dataset: { test: "axe-zoom" } }, [zoomView, el("figcaption", [zoomScore, zoomZone, zoomPower])]);
  // 的に集中する配置（2026-11-10 オーナー指摘「UI配置が悪く斧や的に集中しづらい」「狙いを決める所が常に右にある」）:
  // 的は中央。狙いの札（通常・青の宣言）は的の上に重ね、構えたら消える。回転ゲージは的のすぐ右に縦で立つ。
  // 左は見守りの一言とチャレンジ（投げている間は消える）、右は結果と操作のボタンだけ。
  const throwZone = el("div.axe-throw", { dataset: { test: "axe-throw" } }, [action, retry]);
  const aimPanel = tapPull ? el("div.axe-aim-panel", [callControls]) : null;
  const boardPane = el("div.axe-board-pane", [
    el("p.axe-legend", { text: "赤6 · 5の円 · リング4〜1 · 宣言した青7／8" }), artBoard, board, zoom, calls, status, handFront]),
    side = el("aside.axe-side", { dataset: { test: "axe-side" } }, [matchScore, goals, companionCard]),
    panel = el("aside.axe-panel", [matchRecords, steps, liveScore, resultCard, note, feedback, steadiness, stability, keyhint, controls, throwZone]);
  const body = el("div.axe-body", [side, boardPane, aimPanel, timing, panel]);
  // #2729 (2026-11-08): the per-throw strip shares the sign's row (between the title and the total), so the board gets that row's height.
  if (scorePill) scorePill.append(scoreFigures, scoreboard); else heading.insertBefore(scoreboard, total);
  root.append(heading, body, announcement);
  if (scorePill) root.append(scorePill, callVerdict, el("i.axe-swipe-release", { "aria-hidden": "true" }), el("i.axe-puck-fling", { "aria-hidden": "true" }, [puckArt()]));
  // #2718: 始まった瞬間の切り替えの幕。見た目だけ（文字はCSSで描き、読み上げ・入力・時計・判定には触れない）。動きを減らす設定では出さない。
  if (!reducedMotion) {
    const label = tutorial ? "マキの無料1投レッスン" : versus ? rivalName + "と対戦" : mode === "league" ? "10投ゲーム" : "3投の練習";
    const cutin = el("div.axe-cutin", { "aria-hidden": "true", dataset: { test: "axe-cutin" } }, [
      el("span.axe-cutin-top"), el("span.axe-cutin-bottom"), el("span.axe-cutin-slash"),
      el("span.axe-cutin-card", [el("span.axe-cutin-tag", { dataset: { text: "MINI GAME" } }),
        el("span.axe-cutin-title", { dataset: { text: tutorial ? "AXE LESSON" : "AXE THROW" } }), el("span.axe-cutin-label", { dataset: { text: label } })]),
    ]);
    const dismiss = () => cutin.remove(), timer = setTimeout(dismiss, T.cutin);
    cutin.addEventListener("animationend", event => { if (event.target === cutin) dismiss(); }, { signal: lifetime.signal });
    lifetime.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    root.append(cutin);
  }
  host.append(root);
  if (tapPull) observePullTrackSize();
  if (tapPull) pullInput = attachAxePullInput({ root, board, handle: pullHandle, signal: lifetime.signal, target: TARGET,
    // 狙いはゲージで決める。的に触れても狙いは動かさず、投げる時（power）だけ上へ弾く
    aimOnTouch: false, canAim: () => false,
    canPull: () => actor === "player" && phase === "power" && !isPaused(),
    onAim: () => {},
    onPower: raw => {
      rawPower = raw; power = axePower(raw, gearId);
      if (pullInput?.pulling) pullHandle.dataset.demonstrate = "false";
      pullHandle.style.setProperty("--axe-swipe-y", (-190 * (pullInput?.swipeProgress || 0)).toFixed(1) + "px");
      // 縦画面の○は指と同じだけ上がる（swipeProgress 1 ＝ 画面の高さの3割。台の上端で止めるのは CSS）。離した後の 0 では上書きしない
      if (pullInput?.pulling) swipePx = (pullInput.swipeProgress || 0) * .30 * (rootHeight || root.clientHeight);
      pullHandle.style.setProperty("--axe-swipe-px", (pullInput?.pulling ? swipePx : 0).toFixed(1) + "px");
      render();
    },
    // tilt: 弾いた向きの傾き（横/縦の速さ比、±1 で 45°）。斜めに弾いた分だけ斧が横へ流れ、着地点が横へずれる
    // （2026-11-22 オーナー要望）。まっすぐ弾けば 0。狙いの記録（baseAim）は触れた所のまま
    onRelease: (lean, tilt, source) => {
      if (actor !== "player" || phase !== "power" || isPaused()) return;
      lastThrowInput = source;
      lastAction = performance.now(); unlockAudio(); void preloadAxeSe();
      // 緑の帯の外で弾くと力んで横へ流れやすい（指摘7・桜井 #236。帯の内外で結果が変わるように）。
      // 小さい斜めは減衰カーブ（flickDriftScale）で弱める（2026-11-22 アシスト）
      const inBand = power >= POWER.sweetMin && power <= POWER.sweetMax;
      const drift = flickDriftScale(tilt) * AXE_FEEL.flick.drift * (inBand ? 1 : AXE_FEEL.flick.leanOutside);
      const release = releaseAimAt(aim, held, power, shots.length, held < focusUntil, steady);
      pending = { ...preview({ x: release.x, y: release.y, power, called, drift }), baseAim: { ...aim }, sway: release.sway };
      root.style.setProperty("--axe-puck-from", swipePx.toFixed(1) + "px");
      playAxeSe("throw"); setPhase("flight");
    },
    // 弾き損ねは理由を札で返す（指摘3・桜井 #104「ノーリアクションを排除せよ」）。触れただけ・戻しただけは黙って取り消す
    onCancel: reason => { rawPower = 0; if (phase === "power") { power = POWER.ideal; render(); if (reason) flickMissCue(reason); } },
  });
  root.addEventListener("keydown", key, { signal: lifetime.signal });
  root.addEventListener("pointerup", event => event.stopPropagation(), { signal: lifetime.signal });
  document.addEventListener("visibilitychange", () => { pullInput?.cancel(); stamp = null; render(); }, { signal: lifetime.signal });
  signal?.addEventListener("abort", () => cleanup(false), { once: true, signal: lifetime.signal });
  window.addEventListener("blur", () => { windowFocused = false; pullInput?.cancel(); stamp = null; render(); }, { signal: lifetime.signal });
  window.addEventListener("focus", () => { windowFocused = true; stamp = null; render(); }, { signal: lifetime.signal });
  window.addEventListener("pagehide", () => cleanup(false), { signal: lifetime.signal });
  loadArt();
  // Focus can force layout; apply the initial loading DOM before doing so.
  root.focus();
  frame = requestAnimationFrame(tick); return promise;
  function observePullTrackSize() {
    const stage = root.closest("#stage");
    let sizeFrame = 0, stageScale = Number(stage?.style.getPropertyValue("--k"));
    const resize = () => {
      if (!root.isConnected) return;
      const { height } = root.getBoundingClientRect();
      if (!height) return;
      rootHeight = root.clientHeight;
      const cssScale = height / rootHeight || 1;
      const trackHeight = Math.max(80, Math.min(228, height * .32)) / cssScale + "px";
      if (pullTrack.style.height !== trackHeight) pullTrack.style.height = trackHeight;
    };
    // The release track is only a visual guide. Read its size after layout,
    // never between the DOM writes in render() or in the moving aim loop.
    const observer = new ResizeObserver(resize);
    observer.observe(root, { box: "border-box" });
    const queueResize = () => {
      if (sizeFrame) return;
      sizeFrame = requestAnimationFrame(() => { sizeFrame = 0; resize(); });
    };
    // ResizeObserver does not see the transform-only scale changes of #stage.
    const unsubscribe = stage ? onStageFit(({ stage: fitted, k }) => {
      if (fitted === stage && k !== stageScale) { stageScale = k; queueResize(); }
    }) : null;
    if (!stage) window.addEventListener("resize", queueResize, { signal: lifetime.signal });
    lifetime.signal.addEventListener("abort", () => {
      observer.disconnect();
      unsubscribe?.();
      cancelAnimationFrame(sizeFrame);
    }, { once: true });
  }
  function showFace(face) {
    const art = faceArt(portraitKey, face);
    if (portrait.src === art.src) return;
    const focus = art.style === "new"
      ? { x: art.ax, y: 1 - art.h - art.b + art.h * 0.16 }
      : portraitFocus(opponent, face);
    portrait.style.setProperty("--focus-x", focus.x); portrait.style.setProperty("--focus-y", focus.y);
    portrait.src = art.src;
  }
  function openRules() {
    if (helpPanel || coachPanel || spotlight?.showing || phase === "closed") return;
    pullInput?.cancel();
    helpPanel = axeRules(() => {
      helpPanel.remove(); helpPanel = null; heading.inert = body.inert = scoreboard.inert = false;
      stamp = null; render(); root.focus();
    }, { inputMode });
    heading.inert = body.inert = scoreboard.inert = true;
    root.append(helpPanel); stamp = null; render(); helpPanel.querySelector("button").focus();
  }
  function teach(id) {
    if (!tutorial || !coachLines || coachPanel || spotlight?.showing || phase === "closed") return;
    pullInput?.cancel();
    // 弾いて投げるレッスンは6枚。先に投げさせ、刺さった所の点を見てから得点の決まりを言う。
    // 旧ゲージ式は今までどおり7枚。
    // 2026-11-13: 弾いて投げる操作も狙いは横・縦のゲージに戻したので、横・縦の説明を挟む（投げ方だけ上へ弾く）
    const ids = tapPull ? ["welcome", "horizontal", "vertical", "power", "target", "finish"] : LESSON_STEPS;
    const titles = { welcome: lessonContext === "first" ? "はじめての一投、マキと。" : lessonContext === "event" ? "投げる前に、マキから。" : "マキと、まずは一投。", target: "的と得点、刃が触れた所", horizontal: "① 横の位置を止める", vertical: "② 縦の位置を止める", power: "③ 緑の回転で放す", result: "今の一投を振り返ろう", finish: "レッスン完了" };
    const last = shots.at(-1);
    const key = lessonContext && coachLines[lessonContext + "_" + id] ? lessonContext + "_" + id : id;
    const line = coachLines[tapPull && TAP_LESSON_VARIANTS.includes(key) ? key + "_tap" : key];
    if (tapPull) { titles.power = "③ 上へ弾いて投げる"; titles.target = "今の一投と、刃が触れた所"; }
    const scoreLine = last ? `今回は${last.score}点。${shotFeedback(last, { inputMode, source: lastThrowInput }).tip}` : "";
    const text = tapPull && id === "target" && last ? scoreLine + "\n" + line
      : line + (id === "result" && last ? " " + scoreLine : "");
    const next = () => {
      coachPanel?.remove(); coachPanel = null;
      spotlight?.destroy(); spotlight = null;
      heading.inert = body.inert = scoreboard.inert = false;
      stamp = null; render(); root.focus({ preventScroll: true });
      // 説明の裏で弾き方の見本が終わってしまわないよう、閉じた所で見せ直す
      if (showsFlickHint()) playFlickHint();
      if (id === "welcome" && !tapPull) teach("target");
      else if (id === "finish") cleanup(true);
    };
    const skip = () => cleanup(false);
    if (document.documentElement.dataset.vt === "on" && activityTutorialPortrait() && teachPortrait(id, line.split("\n"), last, scoreLine, next, skip)) return;
    coachPanel = coachDialog({ text, title: titles[id], step: ids.indexOf(id) + 1, total: ids.length, kind: id, context: lessonContext,
      portrait: faceArt("maki", "normal"), nextLabel: tapPull && id === "target" ? "わかった" : null,
      onNext: next, onSkip: skip });
    coachPanel.dataset.lesson = id;
    heading.inert = body.inert = scoreboard.inert = true;
    root.append(coachPanel); stamp = null; render(); coachPanel.querySelector('[data-test="axe-coach-next"]').focus();
  }
  function teachPortrait(id, lines, last, scoreLine, onClose, onSkip) {
    const aimCue = { target: action, text: "このボタンでも針を止められるよ" };
    const guided = {
      welcome: [
        { target: plank, text: lines[0] },
        { target: action, text: lines[1] },
        { target: action, text: lines[2] },
      ],
      horizontal: [
        { target: plank, text: "針が左右に動くよ。金の印に重なったら的をタップしな" },
        aimCue,
      ],
      vertical: [
        { target: plank, text: "今度は上下に動く針だよ。金の印に重なったら、もう一度タップ" },
      ],
      power: tapPull ? [
        { target: pullTrack, text: "狙いが決まったら、この帯をまっすぐ上へ弾きな" },
        { target: pullTrack, text: "速すぎても遅すぎても斧が落ちる。ひと息で弾くよ" },
      ] : [
        { target: gauge, text: lines[0] },
        { target: gauge, text: lines[1] },
        { target: focusButton, text: "「息を整える」で、1投に1回だけ揺れを抑えられるよ" },
      ],
      target: [
        ...(tapPull && last ? [{ target: resultCard, text: scoreLine }] : []),
        ...lines.map((text, i) => ({ target: i === 1 && last?.stuck ? zoom : plank, text })),
      ],
      result: [
        { target: resultCard, text: scoreLine || lines[0] },
        { target: last?.stuck ? zoom : resultCard, text: last?.stuck ? lines[1] : lines[2] },
      ],
      finish: lines.map((text, i) => ({ target: i === 0 ? resultCard : action, text })),
    }[id];
    spotlight = addActivityTutorial(root, {
      id: `axe-${id}`, speaker: "maki", name: "斧崎マキ", steps: guided,
      face: imgFileUrl(`ui/face_icons/${portraitStyle() === "new" ? "new/" : ""}face_maki.webp`),
      auto: false, remember: false, signal: lifetime.signal,
    });
    const finishLabel = id === "finish" ? ({ first: "本番へ", event: "投げに行く" }[lessonContext] || "レッスンを終える")
      : id === "welcome" ? "1投教わる" : id === "target" && tapPull ? "わかった" : "やってみる";
    if (spotlight.open({ finishLabel, skipLabel: lessonContext ? "説明をとばす" : "レッスンをやめる", onClose, onSkip })) {
      stamp = null; render();
      return true;
    }
    spotlight.destroy(); spotlight = null;
    return false;
  }
  function loadArt() {
    setPhase("loading");
    const timeout = new AbortController(), timer = setTimeout(() => timeout.abort(), 15000);
    const stopTimer = () => clearTimeout(timer);
    lifetime.signal.addEventListener("abort", stopTimer, { once: true });
    let signal;
    // 最初の取得も Promise の中で始め、同期的な失敗でも下の「failed」（再試行の案内）へ入れる（#4612）
    Promise.resolve()
      .then(() => {
        signal = anySignal([lifetime.signal, timeout.signal]);
        return fetch(new URL("../../data/manifest.json", import.meta.url), { cache: "no-cache", signal });
      })
      .then(response => { if (!response.ok) throw new Error("Axe artwork catalogue unavailable"); return response.json(); })
      .then(manifest => {
        if (phase === "closed") return;
        portraitManifest = manifest;
        const lessonArt = tapPull ? [loadAimStyle()] : [];
        if (tutorial) {
          if (!manifest.portraits?.maki?.faces?.includes("normal")) throw new Error("Teacher artwork missing from catalogue");
          lessonArt.push(decodeArt(faceArt("maki", "normal").src),
            fetch(new URL("../../../data/dialogue/axe_tutorial.json", import.meta.url), { signal })
              .then(response => { if (!response.ok) throw new Error("Axe lesson unavailable"); return response.json(); })
              .then(data => {
                coachLines = Object.fromEntries(data.dialogues.map(dialogue => [dialogue.lines[0].id, dialogue.lines.map(line => line.text).join("\n")]));
                if (!LESSON_STEPS.every(id => typeof coachLines[id] === "string")
                  || lessonContext && !["welcome", "finish"].every(id => typeof coachLines[lessonContext + "_" + id] === "string")
                  || tapPull && !TAP_LESSON_VARIANTS.every(id => typeof coachLines[id + "_tap"] === "string"))
                  throw new Error("Axe lesson incomplete");
              }));
        }
        const artwork = [...Object.values(ART), ...UI_ART];
        if (tapPull) artwork.push(READY_HAND_ART);
        if (!companion) return Promise.all([...artwork.map(decodeArt), ...lessonArt]);
        portraitKey = companion.portraitKey || manifest.titleArts?.find(entry => entry.file.endsWith(companion.titleSuffix))?.character;
        if (!portraitKey || !companion.faces.every(face => manifest.portraits?.[portraitKey]?.faces?.includes(face)))
          throw new Error("Companion artwork missing from catalogue");
        showFace(companion.faces[0]);
        return Promise.all([
          ...[...artwork, ...companion.faces.map(face => faceArt(portraitKey, face).src)].map(decodeArt),
          ...(versus ? [fetch(new URL("../../../data/dialogue/axe_versus.json", import.meta.url), { signal })
            .then(response => { if (!response.ok) throw new Error("Axe match dialogue unavailable"); return response.json(); })
            .then(data => {
              matchLines = Object.fromEntries((opponent === "adam" ? data.axe_versus.adam.lines : data.axe_versus.lines).map(line => [line.id, line.text]));
              if (!["before", "call", "hit", "bull", "killshot", "killshot-miss", "miss", "drop", "ahead", "behind", "level", "player", "opponent", "draw", "switch", "sudden", "sudden-call", "sudden-hit", "sudden-miss"].every(key => typeof matchLines[key] === "string"))
                throw new Error("Axe match dialogue incomplete");
            })] : []),
        ]);
      })
      .then(() => { if (phase !== "closed") setPhase("choice"); }, () => { if (phase !== "closed") setPhase("failed"); })
      .finally(() => { stopTimer(); lifetime.signal.removeEventListener("abort", stopTimer); });
  }
  function canChooseCall() {
    return actor === "player" && (phase === "choice" || tapPull && phase === "power" && !pullInput?.pulling)
      && !isPaused() && !suddenDeath() && performance.now() - lastAction >= T.guard;
  }
  function callStatus(history) {
    const status = killState(history, rules.throws);
    if (status.remaining && !KILLS.some(target => canCall(target.id, history, rules.throws))) status.remaining = 0;
    return status;
  }
  // Only the resolved throw consumes a call. Skip closed/ineligible blues, then return to normal.
  function cycleCall() {
    if (!canChooseCall()) return;
    const next = callOrder.slice(callOrder.indexOf(called) + 1).find(id => canCall(id, shots, rules.throws));
    selectCall(next || null);
  }
  function selectCall(id) {
    if (!canChooseCall() || id && !canCall(id, shots, rules.throws)) return;
    const previous = called;
    called = id;
    render();
    if (!tapPull) {
      const cue = declarationCue(previous, id);
      if (cue) showDeclareCue(cue);
      return;
    }
    callToggle.focus({ preventScroll: true });
    calledPlace.textContent = id ? "キルショット、" + killPlaces[id] : "通常投げ";
    lightCall(previous ? "turn" : "declare", KILLS.find(point => point.id === id));
    if (!id) { clearDeclareCue(); return; }
    unlockAudio();
    showDeclareCue(previous
      ? { kind: "retarget", target: id, label: killPlaces[id], duration: 320 }
      : { kind: "challenge", target: id, label: "キルショット", place: "挑戦", duration: 1000 });
  }
  function showDeclareCue(cue) {
    clearDeclareCue();
    declareMarker = markers.get(cue.target) || null;
    declareMarker?.classList.add("axe-declare-flash");
    declareNode = el("div.axe-declare", { "aria-hidden": "true", dataset: { test: cue.test || "axe-declare", kind: cue.kind || "declare" } }, [
      el("strong", { text: cue.label }), cue.place ? el("span", { text: cue.place }) : null,
    ]);
    if (tapPull && cue.kind === "goal") {
      declareNode.append(svg("svg", { class: "axe-award-sparks", viewBox: "0 0 44 92", "aria-hidden": "true" }, [
        svg("path", { d: "m21 7 2 7 7 3-7 2-2 8-3-8-7-2 7-3zM10 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2z", fill: "#ffda79" }),
        svg("path", { d: "m32 32 2 6 5 2-5 2-2 6-2-6-5-2 5-2z", fill: "#a0efff" }),
        svg("path", { d: "m4 43 8-10m13 48 8-11", stroke: "#ffacb2", "stroke-width": 3, "stroke-linecap": "round" }),
      ]));
    }
    root.append(declareNode);
    // 宣言は刃を構える「チャキッ」、最後の1投・持ち替え・延長戦は太鼓、目標達成は「シャーン」（2026-11-11 オーナー「効果音しょぼかったり」）。
    // 弾き損ねの札は軽い選択音だけ（失敗を責める音にしない）
    if (cue.kind === "challenge") {
      playAxeSe("cueDrum", { rate: 1.18 });
      playAxeSe("call");
    } else if (cue.kind === "retarget") playAxeSe("stop", { rate: 1.35 });
    else if (cue.kind === "flick") SE.select();
    else if (cue.kind === "goal" && tapPull) {
      if (latest("player")?.score > 0) playAxeSe("goalFanfare");
    } else playAxeSe(cue.kind === "goal" ? "cueClear" : cue.kind === "last" || cue.kind === "half" ? "cueDrum" : "call");
    declareTimer = setTimeout(clearDeclareCue, cue.duration || C.declare);
  }
  /** 弾き損ねの理由の札（700ms）。投げは使わない */
  function flickMissCue(reason) {
    const words = FLICK_MISS[reason];
    if (!words || isPaused()) return;
    showDeclareCue({ label: words[0], place: words[1], kind: "flick", test: "axe-flick-cue", duration: C.flick });
    root.dataset.flickMiss = reason;
    missNote = words[0] + "。" + words[1].replace("↑ ", "");
    announcement.textContent = missNote;
  }
  /** ひとりで投げる時の、次のランクまでの残り点。最後の一投で届くものだけ（指摘12） */
  function rankLine(reachable = Infinity) {
    return rankTargets(totalOf(shots), rules.max).filter(t => t.need <= reachable).slice(0, 2)
      .map((t, i) => (i ? "" : "あと") + t.need + "点で" + t.rank).join(" · ");
  }
  function switching() { return rules.half > 0 && actor === "player" && shots.length === rules.half; }
  /** Big moments only: the final throw, the half switch, sudden death, and a goal clearing on this throw. */
  function phaseCue(next) {
    if (tutorial || isPaused()) return;
    if (next === "choice" && actor === "player" && suddenDeath()) {
      showDeclareCue({ label: "SUDDEN DEATH", kind: "last", test: "axe-sd-cue", duration: C.sudden, place: "同点 · " + killPlaces[called] + "の青を1本ずつ" });
    } else if (next === "choice" && switching()) {
      showDeclareCue({ label: "SWITCH", kind: "half", test: "axe-half-cue", duration: C.half, place: "後半 · 的を交代" });
    } else if (next === "choice" && actor === "player" && rules.throws > 1 && shots.length === rules.throws - 1) {
      const gap = versus ? matchResult(match).playerTotal - matchResult(match).opponentTotal : 0;
      showDeclareCue({ label: "LAST THROW", kind: "last", test: "axe-last-cue", duration: C.last,
        place: !versus ? rankLine(8) || "最後の一投" : gap > 0 ? gap + "点リード · 逃げ切れ" : gap < 0 ? -gap + "点差 · 逆転を狙え" : "同点 · この一投で決まる" });
    } else if (next === "result" && actor === "player" && challengeIds.length) {
      const fresh = evaluateChallenges(challengeIds, shots).filter(c => c.state === "done" && !clearedGoals.has(c.id) && !previousGoals.has(c.id));
      fresh.forEach(c => clearedGoals.add(c.id));
      if (fresh.length) showDeclareCue({ label: tapPull ? "目標達成" : "CHALLENGE CLEAR", kind: "goal", test: "axe-goal-cue", duration: C.goal, place: fresh.map(c => tapPull ? c.short : c.label).join(" / ") });
    }
  }
  function clearDeclareCue() {
    clearTimeout(declareTimer); declareTimer = 0; missNote = ""; delete root.dataset.flickMiss;
    declareNode?.remove(); declareNode = null;
    declareMarker?.classList.remove("axe-declare-flash"); declareMarker = null;
  }
  function recordGame() {
    if (!series || gameRecorded) return;
    gameRecorded = true;
    const game = matchResult(match);
    series.games.push({ game: gameIndex + 1, playerTotal: game.playerTotal, opponentTotal: game.opponentTotal, winner: game.winner, suddenDeath: game.suddenDeath });
    if (game.winner === "player" || game.winner === "opponent") series.wins[game.winner]++;
  }
  // 結果画面のジングル。勝ち・好記録＝歓声付きファンファーレ、負け＝下がる音、引き分け・練習の低得点＝短い合成音。
  function summaryJingle() {
    const outcome = versus ? matchResult(match).winner : tutorial || gradeOf(totalOf(shots), rules.max) !== "again" ? "player" : "draw";
    if (outcome === "player") playAxeSe("win");
    else if (outcome === "opponent") playAxeSe("lose");
    else SE.jingle();
  }
  function setPhase(next) {
    clearDeclareCue();
    phase = next; elapsed = 0; stamp = null;
    if (next === "choice" || next === "opponent-ready" || next === "summary") callLight.replaceChildren();
    if (next === "choice" && actor === "player" && suddenDeath()) called = suddenDeathTarget(match.suddenDeath.length);
    if (next === "summary") {
      recordGame();
      if (onMatchComplete && series && seriesWinner()) onMatchComplete(result(true, shots));
      summaryJingle();
    }
    if (next === "power" && tapPull) {
      pullHandle.dataset.demonstrate = String(!swipeShown);
      swipeShown = true;
      if (showsFlickHint()) playFlickHint();
    }
    phaseCue(next);
    if (next === "flight") {
      root.dataset.slowMotion = String(Boolean(pending.called) && !reducedMotion);
      if (pending.called) lightCall("release", KILLS.find(point => point.id === pending.called));
      contacted = null; holdFrame = 0;
      for (const node of [flying, ...ghosts]) setAxePalette(node, actor === "player" ? equipment : null);
      const pose = flightPose(pending, reducedMotion ? FLIGHT.travel + FLIGHT.fall : 0);
      renderAxe(flying, pose); flying.setAttribute("opacity", pose.opacity);
    }
    render();
    if (tutorial && coachLines && !taught.has(next) && ["choice", "horizontal", "vertical", "power", "result", "summary"].includes(next)) {
      taught.add(next); teach(({ choice: "welcome", summary: "finish", ...(tapPull ? { result: "target" } : {}) })[next] || next);
    }
  }
  function preview(input) { return versus ? resolveTurn(match, "player", input) : resolveThrow(input, shots, soloOptions); }
  // 引いている間の横の流れの見込み（離した時と同式）。予測の刃先・予測線・今の得点に出す
  function pullDrift() {
    if (!pullInput?.pulling) return 0;
    const inBand = power >= POWER.sweetMin && power <= POWER.sweetMax;
    return flickDriftScale(pullInput.tilt) * AXE_FEEL.flick.drift * (inBand ? 1 : AXE_FEEL.flick.leanOutside);
  }
  function act() {
    if (isPaused() || !["choice", "horizontal", "vertical", "power", "result", "summary", "failed"].includes(phase)
      || cycles[phase] && elapsed < T.guard || performance.now() - lastAction < T.guard) return;
    lastAction = performance.now(); unlockAudio(); void preloadAxeSe();
    if (phase === "failed") loadArt();
    else if (phase === "choice") { held = 0; SE.select(); setPhase("horizontal"); }
    else if (phase === "horizontal") { aim.x = axisAt(gaugeAt(elapsed, cycles.horizontal)); playAxeSe("stop"); setPhase("vertical"); }
    else if (phase === "vertical") { aim.y = axisAt(gaugeAt(elapsed, cycles.vertical)); playAxeSe("stop"); setPhase("power"); }
    else if (phase === "power") {
      if (tapPull) return;
      power = axePower(gaugeAt(elapsed, cycles.power), gearId);
      const release = releaseAimAt(aim, held, power, shots.length, held < focusUntil, steady);
      pending = { ...preview({ x: release.x, y: release.y, power, called }), baseAim: { ...aim }, sway: release.sway };
      playAxeSe("throw"); setPhase("flight");
    }
    else if (phase === "result") advanceFromResult();
    else if (phase === "summary") {
      if (series && !seriesWinner()) { newGame(gameIndex + 1); setPhase("choice"); }
      else cleanup(true);
    }
    if (tapPull && ["choice", "power"].includes(phase) && !isPaused()) root.focus();
  }
  /** 結果から次へ: 相手の番・集計・自分の次の投。ボタン・キー・的へのタップ・対戦の自動送りが同じ道を通る */
  function advanceFromResult() {
    if (phase !== "result") return;
    if (versus && actor === "player" && turnOf(match) === "opponent") {
      actor = "opponent";
      const input = planOpponent(match);
      pending = { ...resolveTurn(match, "opponent", input), baseAim: { x: input.x, y: input.y },
        sway: { x: 0, y: 0, amplitude: 0, fatigue: 0, focused: false } };
      aim = { ...pending.aim }; power = pending.power; called = pending.called;
      impacts.replaceChildren(); quiver = null; setPhase("opponent-ready");
    } else if (versus ? turnOf(match) === null : shots.length === rules.throws) setPhase("summary");
    else { actor = "player"; called = null; resetThrow(); setPhase("choice"); }
  }
  /** 結果の次が自分の狙い（相手の番・集計ではない）か */
  function nextIsPlayerAim() {
    if (phase !== "result" || tutorial) return false;
    return versus ? actor === "opponent" && turnOf(match) === "player" : shots.length < rules.throws;
  }
  /** 対戦の自動送り（指摘8・桜井 #073「遅さは罪」）: 自分の結果→相手の番、相手の結果→自分の番。
   *  最後の投・サドンデス・集計の前は手動のまま（見せ場はプレイヤーの間で）。0 は自動で進まない */
  function autoWait() {
    if (!versus || !autoAdvance || phase !== "result" || suddenDeath() || match.suddenDeath.length) return 0;
    if (actor === "player" && turnOf(match) === "opponent" && match.player.length < rules.throws) return T.autoToOpponent;
    if (actor === "opponent" && turnOf(match) === "player") return T.autoToPlayer;
    return 0;
  }
  function askQuit() {
    if (phase === "closed" || pauseDialog?.open) return;
    // 集計画面の×は結果を確定しない（確定は集計画面の「終了」だけ）。
    if (phase === "summary") { cleanup(false); return; }
    if (["loading", "failed"].includes(phase) || phase === "choice" && shots.length === 0 && gameIndex === 0 && !coachPanel && !spotlight?.showing) {
      cleanup(false);
      return;
    }
    pullInput?.cancel();
    pauseDialog = openMinigamePause(root, { id: "axe", onResume: () => { stamp = null; render(); root.focus(); }, onQuit: () => cleanup(false) });
    stamp = null;
    render();
  }
  function key(event) {
    if (pauseDialog?.open || event.defaultPrevented) return;
    if (event.key === "Tab") {
      const nodes = [...root.querySelectorAll('button:not([disabled]):not([hidden]),.axe-target[aria-disabled="false"]')].filter(n => n.getClientRects().length);
      const index = nodes.indexOf(document.activeElement);
      nodes[(index + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus(); event.preventDefault(); event.stopPropagation(); return;
    }
    if (event.key === "Escape") {
      event.preventDefault(); event.stopPropagation();
      if (event.repeat) return;
      if (helpPanel) { helpPanel.querySelector("button")?.click(); return; }
      if (tapPull && called && actor === "player" && !suddenDeath() && ["choice", "power"].includes(phase)) selectCall(null);
      else askQuit();
      return;
    }
    if (event.key.toLowerCase() === "f" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault(); event.stopPropagation(); if (!event.repeat) focusAim(); return;
    }
    if (tapPull && [" ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) && phase === "power") return;
    if (event.key === " " || event.key === "Enter") {
      event.stopPropagation();
      if (event.target.tagName === "BUTTON") { if (event.repeat) event.preventDefault(); return; }
      event.preventDefault(); if (!event.repeat) act();
    }
  }
  function axeMark() {
    return svg("svg", { class: "axe-mark", viewBox: "0 0 24 24", "aria-hidden": "true" }, [
      svg("path", { d: "M14.5 3.5 20.5 9.5", stroke: "currentColor", "stroke-width": 2.6, "stroke-linecap": "round", fill: "none" }),
      svg("path", { d: "M9 5c3-2.6 7-2.4 9.5.3L11.6 12.2C8.8 10.7 7.7 7.4 9 5Z", fill: "currentColor" }),
      svg("path", { d: "M12.6 9.2 3.6 20.4", stroke: "currentColor", "stroke-width": 2.6, "stroke-linecap": "round", fill: "none" }),
    ]);
  }
  function tileMark(shot) { return !shot ? "" : shot.outcome === "killshot" ? "K" : shot.outcome === "bull" ? "●" : !shot.stuck ? "↓" : shot.called ? "×" : ""; }
  // hud=false は毎フレームの軽い更新: 針と帯の色だけ動かし、読み上げ用の文（毎フレーム変わる％）は 0.1 秒ごとの render() に任せる。
  function renderPowerMotion(powerActive, hud = true) {
    const strength = power < POWER.stickMin ? "弱すぎる・落下" : power > POWER.stickMax ? "強すぎる・落下"
      : power >= POWER.sweetMin && power <= POWER.sweetMax ? "適正" : "刺さる回転";
    if (tapPull) {
      pullHandle.disabled = actor !== "player" || phase !== "power" || isPaused();
      pullHandle.style.backgroundColor = equipment.grip;
      root.dataset.rawPower = String(rawPower); root.dataset.pulling = String(Boolean(pullInput?.pulling));
      // カプセルの矢印を、今引いている傾きへなめらかに曲げる（離したらまっすぐへ戻る）。縦の伸縮アニメは CSS 側で維持
      const bendTarget = pullInput?.pulling ? pullInput.tilt : 0;
      arrowBend += (bendTarget - arrowBend) * .35;
      if (Math.abs(bendTarget - arrowBend) < .003) arrowBend = bendTarget;
      // 矢印はグリップ円の初期位置を起点に固定し、引くほど弧が伸びる（根元は円の上昇に追随しない）
      const arrowD = flickArrowD(arrowBend, pullInput?.swipeProgress || 0);
      if (flickArrowPath.getAttribute("d") !== arrowD) flickArrowPath.setAttribute("d", arrowD);
      root.dataset.flickTilt = String(pullInput?.pulling ? pullInput.tilt : 0);
    }
    powerFill.style.transform = "scaleY(" + power + ")";
    needle.style.transform = "translateY(" + (1 - power) * 100 + "%)";
    const quality = strength === "適正" ? "sweet" : power < POWER.stickMin || power > POWER.stickMax ? "drop" : "edge";
    if (timing.dataset.quality !== quality) timing.dataset.quality = quality;
    if (!hud) return strength;
    const label = powerActive ? "③ 回転 " + Math.round(power * 100) + "% · " + strength : "③ 回転";
    if (powerLabel.textContent !== label) powerLabel.textContent = label;
    const readout = phase !== "power" ? strength : tapPull ? "上へ弾く"
      : strength === "適正" ? "いま放す！" : power < POWER.sweetMin ? "緑の帯まで待つ" : power <= POWER.stickMax ? "回り気味 · 次の緑で放す" : "回りすぎ · 次の緑で放す";
    if (powerReadout.textContent !== readout) powerReadout.textContent = readout;
    const gaugeLabel = label + "。緑は適正、茶色は刺さる範囲";
    if (gauge.getAttribute("aria-label") !== gaugeLabel) gauge.setAttribute("aria-label", gaugeLabel);
    const shift = liftFor(power);
    const shiftText = Math.abs(shift) < .006 ? "回転による上下ずれなし" : "回転の補正 " + (shift > 0 ? "↓ 下" : "↑ 上") + Math.round(Math.abs(shift) * 100) + "%";
    const feedbackText = powerActive ? shiftText + " · 白い刃先が着地点" : "針から伸びる線で位置を確認";
    if (feedback.textContent !== feedbackText) feedback.textContent = feedbackText;
    return strength;
  }
  // The moving aim needs every animation frame. Scoreboard, text, portraits and
  // accessibility labels can follow at a lower rate without making the cursor lag.
  function renderAimMotion(release, landing, powerActive = phase === "power", hud = true) {
    root.dataset.timing = String(gaugeAt(elapsed, cycles[phase] || 3200));
    root.dataset.aimX = String(aim.x); root.dataset.aimY = String(aim.y); root.dataset.power = String(power);
    root.dataset.held = String(held); root.dataset.focusRemaining = String(Math.max(0, focusUntil - held));
    root.dataset.releaseX = String(release.x); root.dataset.releaseY = String(release.y);
    root.dataset.landingX = String(landing.x); root.dataset.landingY = String(landing.y);
    crosshair.setAttribute("transform", `translate(${CX + landing.x * R} ${CY + landing.y * R})`);
    fixedAim.setAttribute("transform", `translate(${CX + aim.x * R} ${CY + aim.y * R})`);
    xNeedle.setAttribute("transform", `translate(${CX + aim.x * R} 0)`);
    yNeedle.setAttribute("transform", `translate(0 ${CY + aim.y * R})`);
    const goal = actor === "player" && (phase === "horizontal" || phase === "vertical") ? aimTarget() : null;
    if (goal) {
      guideX.setAttribute("transform", `translate(${CX + goal.x * R} 0)`); guideY.setAttribute("transform", `translate(0 ${CY + goal.y * R})`);
    }
    guideX.setAttribute("opacity", goal && phase === "horizontal" ? 1 : 0); guideY.setAttribute("opacity", goal && phase === "vertical" ? 1 : 0);
    const onGoal = !!goal && (phase === "horizontal" ? Math.abs(aim.x - goal.x) <= goal.tolX : Math.abs(aim.y - goal.y) <= goal.tolY);
    if (goal) root.dataset.aimGoal = goal.kind;
    if (root.dataset.onTarget !== String(onGoal)) {
      root.dataset.onTarget = String(onGoal);
      for (const [needle, base] of [[xNeedle, "#91cfe6"], [yNeedle, "#e5bd70"]]) { needle.setAttribute("stroke", onGoal ? "#8ff0a4" : base); needle.setAttribute("stroke-width", onGoal ? 5 : 2.5); }
    }
    if (phase === "power") {
      const rx = CX + release.x * R, ry = CY + release.y * R, lx = CX + landing.x * R, ly = CY + landing.y * R;
      // 横の流れがある時は、放す位置から着地点へ曲がる予測線にする（飛行の曲がり方と揃える）。流れが無ければ従来の縦線
      powerShift.setAttribute("d", Math.abs(lx - rx) < 1 ? `M${rx} ${ry}V${ly}` : `M${rx} ${ry}Q${rx} ${(ry + ly) / 2} ${lx} ${ly}`);
      releaseDot.setAttribute("cx", rx); releaseDot.setAttribute("cy", ry);
    }
    return renderPowerMotion(powerActive, hud);
  }
  function render() {
    lastHudRender = performance.now();
    const focusedButton = document.activeElement?.tagName === "BUTTON" && root.contains(document.activeElement) ? document.activeElement : null;
    if (phase === "horizontal") aim.x = axisAt(gaugeAt(elapsed, cycles.horizontal));
    if (phase === "vertical") aim.y = axisAt(gaugeAt(elapsed, cycles.vertical));
    if (phase === "power" && !tapPull) power = axePower(gaugeAt(elapsed, cycles.power), gearId);
    const moving = Boolean(cycles[phase]), sd = suddenDeath() || Boolean(versus && match.suddenDeath.length && turnOf(match) === null && phase !== "choice");
    const currentShots = versus ? match[actor] : shots;
    const shown = ["result", "summary"].includes(phase) ? (versus ? latest(actor) : shots.at(-1)) : null;
    const displayedShot = ["flight", "opponent-ready"].includes(phase) ? pending : shown;
    const driftNow = !displayedShot && tapPull && phase === "power" ? pullDrift() : 0;
    const release = displayedShot?.aim || releaseAimAt(aim, moving ? held : 0, power, shots.length, moving && held < focusUntil, steady);
    const landing = displayedShot?.landing || (moving ? { x: release.x + driftNow, y: release.y + (phase === "power" ? liftFor(power) : 0) } : aim);
    const throwIndex = Math.min(currentShots.length, rules.throws - 1);
    const currentHalf = halfOf(["result", "summary"].includes(phase) && !sd ? Math.max(0, currentShots.length - 1) : throwIndex, rules.throws);
    root.dataset.actor = actor; root.dataset.playerThrows = String(shots.length);
    root.dataset.opponentThrows = String(match?.opponent.length || 0);
    root.dataset.phase = phase;
    root.dataset.auto = autoWait() ? (actor === "player" ? "opponent" : "player") : "";
    if (hands && phase !== "flight") {
      const pose = ["horizontal", "vertical", "power"].includes(phase) && actor === "player" ? (pullInput?.pulling ? "windup" : "ready") : "rest";
      if (hands.dataset.pose !== pose) { hands.dataset.pose = pose; hands.setAttribute("transform", HAND_POSES[pose]); hands.setAttribute("opacity", 1); }
    }
    if (tapPull) {
      // 狙いの間は構えを出し、フリックを保持している間だけ引いた絵に切り替える。
      const aimShown = actor === "player" && ["choice", "horizontal", "vertical", "power"].includes(phase) ? 1 : 0;
      const handPose = aimShown && pullInput?.pulling ? "windup" : "ready";
      if (root.dataset.handPose !== handPose) root.dataset.handPose = handPose;
      // オーナー指示（2026-11-21）: 腕と斧は描かない。手元レイヤーは常に出さない。
      laneHands.setAttribute("opacity", 0);
      frontHands.setAttribute("opacity", 0);
    }
    root.dataset.outcome = displayedShot?.outcome || "";
    root.dataset.special = String(Boolean(displayedShot) && impactFeedback(displayedShot).special);
    root.dataset.focused = String(moving && held < focusUntil);
    root.dataset.paused = String(isPaused()); root.dataset.called = called || "";
    root.dataset.half = String(currentHalf); root.dataset.suddenDeath = String(sd); root.dataset.game = String(gameIndex + 1);
    root.dataset.suddenDeathRounds = String(match?.suddenDeath.length || 0);
    board.dataset.half = String(currentHalf);
    // Secondary readouts stay for screen readers; the board and gauge already show them.
    for (const node of [powerLabel, feedback, steadiness, keyhint]) node.classList.add("axe-quiet");
    note.classList.toggle("axe-quiet", !["choice", "loading", "failed", "opponent-ready"].includes(phase));
    const powerActive = phase === "power" || Boolean(displayedShot);
    const strength = renderAimMotion(release, landing, powerActive);
    const phaseIndex = ["horizontal", "vertical", "power"].indexOf(phase);
    liveScore.hidden = !moving;
    if (moving) {
      const previewShot = preview({ x: release.x, y: release.y, power: phase === "power" ? power : POWER.ideal, called, drift: driftNow });
      root.dataset.previewScore = String(previewShot.score); root.dataset.previewOutcome = previewShot.outcome;
      liveValue.textContent = previewShot.score + "点";
      crosshair.style.color = previewShot.score > 0 ? "#f8fff1" : "#f0a58b";
      const halo = haloFor(previewShot);
      zoneHalo.setAttribute("opacity", halo ? .95 : 0);
      if (halo) { zoneHalo.setAttribute("cx", CX + halo.x * R); zoneHalo.setAttribute("cy", CY + halo.y * R); zoneHalo.setAttribute("r", halo.r * R); zoneHalo.dataset.kind = halo.kind; }
      liveReason.textContent = previewShot.outcome === "drop" ? previewShot.dropReason === "weak" ? "柄から当たる・落下" : "回りすぎ・落下"
        : !previewShot.stuck ? "板の外" : called && !previewShot.score ? "宣言した青以外は0点" : previewShot.zone?.kind === "closed" ? "閉じた円 · 0点" : "";
    } else { root.dataset.previewScore = ""; root.dataset.previewOutcome = ""; zoneHalo.setAttribute("opacity", 0); }
    const axisText = (value, negative, positive) => Math.abs(value) < .035 ? "中央" : (value < 0 ? negative : positive) + Math.round(Math.abs(value) / 1.2 * 100) + "%";
    for (const [i, step] of [...steps.children].entries()) {
      const locked = Boolean(displayedShot) || phaseIndex > i, live = phaseIndex === i;
      step.dataset.state = live ? "live" : locked ? "locked" : "waiting";
      if (live) step.setAttribute("aria-current", "step"); else step.removeAttribute("aria-current");
      const value = i === 0 ? axisText(aim.x, "左", "右") : i === 1 ? axisText(aim.y, "上", "下") : Math.round(power * 100) + "%";
      step.lastChild.textContent = locked ? "✓ " + value : live ? value : "—";
    }
    timing.hidden = tapPull ? actor !== "player" || phase !== "power" || isPaused() && !spotlight?.showing : !moving && !displayedShot;
    timing.dataset.active = String(powerActive); feedback.hidden = ["loading", "failed", "summary"].includes(phase);
    const sdRound = versus ? match.suddenDeath.length : 0;
    const roundNumber = Math.min(currentShots.length + (shown ? 0 : 1), rules.throws);
    round.textContent = sd ? (versus ? (actor === "player" ? "あなた " : rivalName + " ") : "") + "サドンデス " + Math.max(1, sdRound + (phase === "choice" && actor === "player" ? 1 : 0))
      : (versus ? (actor === "player" ? "あなた " : rivalName + " ") : "") + Math.min(currentShots.length + (["result", "summary"].includes(phase) ? 0 : 1), rules.throws) + " / " + rules.throws + " 投"
      + (rules.half ? (currentHalf ? " · 後半" : " · 前半") : "") + (series && bestOf > 1 ? " · G" + (gameIndex + 1) : "");
    totalValue.textContent = String(totalOf(shots));
    if (scoreFigures) {
      const lastDuel = match?.suddenDeath.at(-1);
      const rivalLatest = versus && (lastDuel
        ? Boolean(lastDuel.opponent)
        : match.opponent.length > 0 && match.opponent.length === match.player.length);
      const recent = latest(rivalLatest ? "opponent" : "player");
      scoreLatest.classList.toggle("axe-prize-score", phase === "result" && actor === "player" && !rivalLatest
        && recent === shown && shown?.outcome === "killshot" && shown.score > 0);
      const values = [
        [scoreLatest, recent ? "+" + recent.score : "—"],
        [scoreLatestLabel, recent && versus ? (rivalLatest ? rivalName : "あなた") + "の一投" : "直近"],
        [scoreOpponent, versus ? String(totalOf(match.opponent)) : ""],
        [scoreRound, sd ? "延長" : roundNumber + " / " + rules.throws + " 投"],
      ];
      for (const [node, text] of values) if (node.textContent !== text) node.textContent = text;
    }
    const goalLine = !versus && !tutorial && phase !== "summary" ? rankTargets(totalOf(shots), rules.max)[0] : null;
    nextGoal.hidden = !goalLine;
    if (goalLine && nextGoal.textContent !== goalLine.rank + "まで" + goalLine.need) nextGoal.textContent = goalLine.rank + "まで" + goalLine.need;
    const heatValue = actor === "player" && !tutorial ? heatOf(shots) : 0;
    root.dataset.heat = String(heatValue);
    heat.hidden = heatValue < 2;
    if (!heat.hidden && heat.textContent !== "連続 ×" + heatValue) heat.textContent = "連続 ×" + heatValue;
    if (challengeIds.length) {
      const finished = phase === "summary", goalState = challengeState(shots, finished);
      const goalRecord = goalState.map(c => c.state + c.value).join(",");
      goals.hidden = moving || ["flight", "opponent-ready", "loading", "failed"].includes(phase);
      if (goals.dataset.record !== goalRecord) {
        goals.dataset.record = goalRecord;
        goals.replaceChildren(...goalState.map(c => el("li", { dataset: { state: c.state, goal: c.id }, title: c.label,
          "aria-label": c.label + (c.state === "done" ? "・達成" : c.state === "failed" ? "・未達成" : c.end ? "・継続中" : "・" + c.value + "/" + c.goal) }, [
          el("i", { text: c.state === "done" ? "✓" : c.state === "failed" ? "×" : "◇", "aria-hidden": "true" }),
          el("span", { text: c.short }),
          c.state === "open" && !c.end && c.goal > 1 ? el("small", { text: c.value + "/" + c.goal }) : null,
        ])));
      }
    }
    // League-style scoreboard: one row per thrower, a divider at the half, calls as axe marks.
    const rows = versus ? ["player", "opponent"] : ["player"];
    // Aiming changes the needle, not the active score tile. Keep the existing scoreboard DOM.
    const showingScore = phase === "result" || phase === "summary";
    const record = rows.map(id => (versus ? match[id] : shots).map(shot => shot.score + ":" + shot.outcome + ":" + (shot.called || "")).join(",")).join("|") + "|" + (match?.suddenDeath.map(r => (r.player?.score ?? "-") + "/" + (r.opponent?.score ?? "-")).join(",") || "") + ":" + showingScore + ":" + actor + ":" + sd;
    if (scoreboard.dataset.record !== record) {
      scoreboard.dataset.record = record;
      scoreboard.replaceChildren(...rows.map(id => {
        const list = versus ? match[id] : shots, mine = id === actor;
        const current = showingScore ? list.length - 1 : list.length;
        const ks = callStatus(list);
        const tiles = Array.from({ length: rules.throws }, (_, i) => el("span.axe-tile", {
          dataset: { outcome: list[i]?.outcome || "", filled: String(Boolean(list[i])), current: String(mine && !sd && i === current), half: String(halfOf(i, rules.throws)) },
          "aria-label": (i + 1) + "投目 " + (list[i] ? list[i].score + "点" : "未投擲"), title: list[i] ? (i + 1) + "投目 " + list[i].score + "点" + (list[i].called ? "（" + killPlaces[list[i].called] + "の青）" : "") : (i + 1) + "投目",
        }, [el("i", { "aria-hidden": "true", text: String(i + 1) }), el("strong", { text: list[i] ? String(list[i].score) : "—" }), el("em", { text: tileMark(list[i]) })]));
        const sdTiles = (match?.suddenDeath || []).map((r, i) => el("span.axe-tile.axe-tile-sd", { dataset: { outcome: r[id]?.outcome || "", filled: String(Boolean(r[id])), current: String(mine && sd && !r[id]) },
          "aria-label": "サドンデス" + (i + 1) + " " + (r[id] ? r[id].score + "点" : "未投擲") }, [el("i", { text: "SD" + (i + 1) }), el("strong", { text: r[id] ? String(r[id].score) : "—" }), el("em", { text: tileMark(r[id]) })]));
        return el("div.axe-score-row", { role: "row", dataset: { thrower: id, active: String(mine) } }, [
          // #2834: ひとりで投げる時の「各投」は帯を見れば分かるので読み上げ用だけ。対戦の名前は見せる。
          el(versus ? "span.axe-score-name" : "span.axe-score-name.axe-quiet", { text: versus ? (id === "player" ? "あなた" : rivalName) : "各投" }),
          el("div.axe-score-tiles", tapPull ? { tabindex: phase === "summary" ? "0" : "-1", role: "group", "aria-label": "各投の得点。延長戦は横にスクロール" } : {}, [...tiles, ...sdTiles]),
          // #2834: 宣言の残りは青いバッジ1つ（斧のマーク＋数）。
          el("span.axe-score-calls", { role: "img", title: "キルショットの宣言 残り" + ks.remaining + "回", "aria-label": "宣言 残り" + ks.remaining + "回", dataset: { remaining: String(Math.max(ks.remaining, 0)) } },
            [axeMark(), el("b", { "aria-hidden": "true", text: String(Math.max(ks.remaining, 0)) })]),
          el("span.axe-score-total", { text: String(totalOf(list)) }),
        ]);
      }));
    }
    if (versus) {
      const totals = matchResult(match);
      matchScore.textContent = "あなた " + totals.playerTotal + " — " + totals.opponentTotal + " " + rivalName + (sd && sdRound ? " · SD " + sdRound : "") + (bestOf > 1 ? " · " + series.wins.player + "勝" + series.wins.opponent + "敗" : "");
      matchRecords.hidden = phase !== "summary";
      if (phase === "summary" && matchRecords.dataset.record !== JSON.stringify(match)) {
        matchRecords.dataset.record = JSON.stringify(match);
        matchRecords.replaceChildren(...["player", "opponent"].map(id => el("div", [
          el("strong", { text: id === "player" ? "あなた" : rivalName }),
          el("p", { text: match[id].map((shot, i) => (i + 1) + ":" + shot.score).join(" · ") + (match.suddenDeath.length ? " · SD " + match.suddenDeath.map(r => r[id]?.score ?? "-").join("/") : "") }),
        ])), ...(bestOf > 1 ? [el("div.axe-series-line", [el("strong", { text: "マッチ" }), el("p", { text: series.games.map(g => "G" + g.game + " " + g.playerTotal + "-" + g.opponentTotal).join(" · ") })])] : []));
      }
    }
    const ks = callStatus(currentShots);
    // #2834: 残り回数の文は青いバッジと読み上げに任せ、画面には宣言中・サドンデスの時だけ出す。
    status.dataset.kind = sd ? "sudden-death" : called ? "called" : "remaining";
    status.textContent = sd ? "サドンデス：" + killPlaces[called] + "の青 · 点が上回った方の勝ち" : called ? (tapPull ? "キルショット宣言\n" : "宣言中：") + killPlaces[called] + "の青 · 青以外0点"
      : "キルショット 残り" + ks.remaining + "回" + (ks.bonus ? "（落下で+" + ks.bonus + "）" : "") + (ks.mustRow ? " · " + (ks.mustRow === "upper" ? "上" : "下") + "の青だけ" : "");
    const callAvailable = canChooseCall() && !sd;
    for (const button of calls?.children || []) {
      const id = button.dataset.call;
      button.disabled = !callAvailable || (id === "normal" ? tapPull && !called : !canCall(id, shots, rules.throws));
      button.setAttribute("aria-pressed", String((called || "normal") === id));
      if (id !== "normal") {
        const target = KILLS.find(t => t.id === id), closed = ks.closed.includes(target.row);
        button.title = closed ? "この高さは成功済み・閉鎖中" : ks.mustRow && ks.mustRow !== target.row ? "追加の宣言は反対の高さの青だけ" : ks.remaining === 0 ? "宣言を使い切りました" : "宣言した青に命中で7／8点。外すと0点";
        button.dataset.closed = String(closed);
        const label = killPlaces[id] + (closed ? " 閉鎖" : "の青");
        if (button.textContent !== label) button.textContent = label;
      }
    }
    for (const target of KILLS) {
      // The blue just thrown stays bright while its result (and close-up) is on screen, even though its height has now closed.
      const justThrown = phase === "result" && shown?.called === target.id;
      const marker = markers.get(target.id); marker.setAttribute("opacity", ks.closed.includes(target.row) && !sd && !justThrown ? .28 : 1);
      if (called === target.id) { calledRing.setAttribute("cx", CX + target.x * R); calledRing.setAttribute("cy", CY + target.y * R); }
      marker.setAttribute("data-callable", String(phase === "choice" && actor === "player" && !sd && !tapPull && canCall(target.id, shots, rules.throws)));
    }
    // Closures of this half, from the current thrower's own history.
    const closureIndex = ["result", "summary"].includes(phase) && !sd ? Math.max(0, currentShots.length - 1) : throwIndex;
    const closed = closuresOf(currentShots, closureIndex, rules.throws, division);
    for (const c of CLUSTERS) {
      const node = clusterNodes.get(c.id), gone = division === "pro" ? closed.cluster.has(c.id) : closed.bull.has(c.id);
      node.dataset.closed = String(gone); node.dataset.fiveClosed = String(division === "am" && closed.five.has(c.id));
      node.lastChild.setAttribute("opacity", gone ? .75 : 0);
      node.children[1].setAttribute("opacity", gone ? .35 : 1);
      node.firstChild.setAttribute("opacity", division === "pro" && gone || division === "am" && closed.five.has(c.id) ? .35 : .9);
    }
    // Earlier throws of this half stay as cuts in the wood.
    const cutRecord = currentShots.map((s, i) => halfOf(i, rules.throws) === currentHalf && i !== (displayedShot === shown ? currentShots.length - 1 : -1) && s.stuck ? i : "").join(",") + ":" + actor + ":" + String(sd);
    if (cuts.dataset.record !== cutRecord) {
      cuts.dataset.record = cutRecord;
      cuts.replaceChildren(...currentShots.flatMap((s, i) => halfOf(i, rules.throws) === currentHalf && s.stuck && !(shown && i === currentShots.length - 1) && !sd ? [svg("g", { transform: `translate(${CX + s.landing.x * R} ${CY + s.landing.y * R})` }, [
        svg("image", { href: CUT_MARK, x: -bladePx * .55, y: -bladePx * 1.1, width: bladePx * 1.1, height: bladePx * 2.2, opacity: .9 }),
        svg("path", { d: `M0 ${-bladePx * .9}V${bladePx * .9}`, stroke: "#2a1a10", "stroke-width": 2.6, "stroke-linecap": "round", opacity: .85 }),
        svg("text", { x: 7, y: 7, fill: "#f6e5c8", "font-size": 22, "font-weight": 900, "paint-order": "stroke", stroke: "#1b120c", "stroke-width": 2.5 }, [String(s.score)]),
      ])] : []));
    }
    if (companion) {
      const bonusEarned = shots.length > 0 && killState(shots, rules.throws).bonus > killState(shots.slice(0, -1), rules.throws).bonus;
      const context = { heat: heatOf(shots), last: shots.length === rules.throws - 1, grade: phase === "summary" ? gradeOf(totalOf(shots), rules.max) : null,
        switching: phase === "choice" && switching(), bonus: bonusEarned, suddenDeath: sd };
      const line = versus && matchLines ? matchReaction(matchLines, phase, match, actor, pending, called, { ...context, faces: companion.faces, versusOnly: opponent === "adam" }) : reaction(opponent, phase, shots, called, context);
      const text = tapPull && opponent === "hiyori" ? shortHiyori(line.text, phase, shown, called, context, actor) : line.text;
      if (comment.textContent !== text) comment.textContent = text;
      if (portraitKey) showFace(line.face);
    }
    calledRing.setAttribute("opacity", called && (!tapPull || actor === "player") ? 1 : 0);
    fixedAim.setAttribute("opacity", moving ? .8 : 0);
    const hint = showsFlickHint();
    flickHint.setAttribute("opacity", hint ? 1 : 0);
    if (hint) flickHint.setAttribute("transform", `translate(${CX + aim.x * R} ${CY + aim.y * R + 58})`);
    powerShift.setAttribute("opacity", phase === "power" ? 1 : 0);
    releaseDot.setAttribute("opacity", phase === "power" ? 1 : 0);
    impactMark.setAttribute("transform", `translate(${CX + landing.x * R} ${CY + landing.y * R})`);
    impactMark.setAttribute("opacity", displayedShot ? .85 : 0);
    impactMark.style.color = displayedShot?.score > 0 ? "#fff4cb" : "#ef9f86";
    for (const node of impactMark.querySelectorAll(":scope > :not(.axe-impact-outline)")) { node.setAttribute("stroke", "currentColor"); if (node.getAttribute("fill") !== "none") node.setAttribute("fill", "currentColor"); }
    crosshair.style.opacity = ["choice", "horizontal", "vertical", "power"].includes(phase) ? "1" : "0";
    xNeedle.setAttribute("opacity", phase === "horizontal" ? 1 : moving ? .4 : 0); yNeedle.setAttribute("opacity", phase === "vertical" ? 1 : phase === "power" ? .4 : 0);
    sdBadge.setAttribute("opacity", sd ? 1 : 0);
    if (phase !== "flight") { flying.setAttribute("opacity", 0); trail.setAttribute("opacity", 0); contactShadow.setAttribute("opacity", 0); ghosts.forEach(node => node.setAttribute("opacity", 0)); }
    // The close-up opens on the result of a stuck axe, on the side away from where it landed.
    const zoomShot = phase === "result" && shown?.stuck ? shown : null;
    zoom.hidden = !zoomShot;
    if (zoomShot) {
      const zx = CX + zoomShot.landing.x * R, zy = CY + zoomShot.landing.y * R, half = ZOOM * R;
      zoomView.setAttribute("viewBox", `${zx - half} ${zy - half} ${half * 2} ${half * 2}`);
      for (const line of zoomBlade.children) line.setAttribute("d", `M${zx} ${zy - bladePx}V${zy + bladePx} M${zx - 3} ${zy}H${zx + 3}`);
      zoom.dataset.side = zoomShot.landing.x < 0 ? "right" : "left";
      zoom.dataset.scored = String(zoomShot.score > 0);
      const label = zoneLabel(zoomShot);
      zoomScore.textContent = zoomShot.score + "点"; zoomZone.textContent = label;
      zoomPower.textContent = "回転 " + Math.round(zoomShot.power * 100) + "%";
      zoom.setAttribute("aria-label", "刃の着地点の拡大。" + zoomShot.score + "点・" + label + "・" + zoomPower.textContent);
    }
    if (calls) calls.hidden = phase !== "choice" || sd;
    if (callToggle) {
      callControls.hidden = !["choice", "power"].includes(phase) || sd || Boolean(pullInput?.pulling);
      callToggle.disabled = !callAvailable || !called && ks.remaining === 0;
      cancelCall.hidden = !called;
      cancelCall.disabled = !callAvailable;
      const count = "×" + Math.max(0, ks.remaining);
      if (callCount.textContent !== count) callCount.textContent = count;
      const name = called ? killPlaces[called] : "キルショット";
      if (callName.textContent !== name) callName.textContent = name;
      if (callToggle.dataset.target !== (called || "")) {
        callToggle.dataset.target = called || "";
        for (const dot of callDial.querySelectorAll("[data-blue]")) dot.classList.toggle("selected", dot.dataset.blue === called);
      }
      const callLabel = (called ? "キルショット、" + name + "を宣言中。次の狙いへ" : "キルショットに挑戦") + "（残り" + ks.remaining + "回）";
      if (callToggle.title !== callLabel) {
        callToggle.title = callLabel;
        callToggle.setAttribute("aria-label", callLabel);
      }
      aimPanel.hidden = actor !== "player" || isPaused() || !["choice", "horizontal", "vertical", "power"].includes(phase);
      const verdict = phase === "result" && actor === "player" && shown?.called && !sd && !isPaused()
        ? shown.outcome === "killshot" ? "hit" : "miss" : "";
      callVerdict.hidden = !verdict;
      if (verdict && callVerdict.dataset.result !== verdict) {
        callVerdict.dataset.result = verdict;
        verdictWord.textContent = verdict === "hit" ? "命中" : "外れ";
      }
    }
    reaim.hidden = !cycles[phase]; retry.hidden = !allowRetry || phase !== "summary" || Boolean(series && !seriesWinner());
    controls.hidden = steadiness.hidden = !moving;
    focusButton.disabled = isPaused() || focusUsed || performance.now() - lastAction < T.guard;
    const remaining = Math.max(0, focusUntil - held);
    const fatigue = (displayedShot?.sway || release.sway).fatigue;
    stability.hidden = !moving;
    stability.dataset.focused = String(remaining > 0);
    const stabilityValue = remaining > 0 ? remaining / SWAY.focusDuration : 1 - fatigue;
    stability.style.setProperty("--axe-steady", stabilityValue.toFixed(3));
    stability.setAttribute("aria-label", remaining > 0 ? "集中の残り時間" : "腕の安定");
    stability.setAttribute("aria-valuenow", String(Math.round(stabilityValue * 100)));
    const focusText = remaining > 0 ? "集中中" : focusUsed ? "集中は使用済み" : "息を整える · 1回";
    const focusCaption = tapPull ? (remaining > 0 ? "集中中" : focusUsed ? "使用済み" : "集中") : focusText;
    if (focusButton.textContent !== focusCaption) focusButton.textContent = focusCaption;
    if (tapPull && focusButton.getAttribute("aria-label") !== focusText) focusButton.setAttribute("aria-label", focusText);
    const steadyText = remaining > 0 ? "集中 · あと" + (remaining / 1000).toFixed(1) + "秒"
      : "腕の疲れ " + (fatigue < .3 ? "小" : fatigue < .7 ? "中" : "大") + (steady < 1 ? " · マイ斧で揺れ−" + Math.round((1 - steady) * 100) + "%" : " · 白い刃先を見よう");
    if (steadiness.textContent !== steadyText) steadiness.textContent = steadyText;
    keyhint.hidden = !moving;
    keyhint.textContent = phase === "power" ? "緑の帯でタップ" : "的をタップで止める";
    if (tapPull) keyhint.textContent = phase === "power" ? "的に触れて上へ弾く" : "的をタップで針を止める";
    board.setAttribute("aria-disabled", String(!moving && !(phase === "choice" && actor === "player" && !sd) || actor !== "player" || isPaused()));
    board.setAttribute("aria-label", moving ? ({ horizontal: "横", vertical: "縦", power: "回転" })[phase] + "ゲージ。タップまたはSpaceで止める" : "斧投げの的。赤6点・5の円・リング4〜1点・宣言した青7／8点。青をタップで宣言");
    if (tapPull) board.setAttribute("aria-label", phase === "power" ? "上へ弾いて投げる" : moving ? ({ horizontal: "横", vertical: "縦" })[phase] + "の針。金の印に重なったらタップで止める" : "的をタップで構える");
    reaim.disabled = retry.disabled = isPaused() || performance.now() - lastAction < T.guard;
    action.disabled = isPaused() || ["loading", "flight", "opponent-ready"].includes(phase) || cycles[phase] && elapsed < T.guard || performance.now() - lastAction < T.guard;
    const nextAction = { loading: "読み込み中…", failed: "もう一度読み込む", choice: "構える", horizontal: "横を止める", vertical: "縦を止める", power: strength === "適正" ? "いま放す！" : "緑の帯で放す",
      "opponent-ready": rivalName + "が構えている…", flight: "飛んでいく…", result: versus ? turnOf(match) === "opponent" ? rivalName + "の番へ" : turnOf(match) === null ? "結果を見る" : "あなたの番へ" : shots.length === rules.throws ? "結果を見る" : "次の一投へ",
      summary: series && !seriesWinner() ? "第" + (gameIndex + 2) + "ゲームへ" : "終了" }[phase] || "";
    const label = tapPull && phase === "power" ? "上へ弾いて投げる" : nextAction;
    if (actionLabel.textContent !== label) actionLabel.textContent = label;
    if (tapPull && phase === "power") action.disabled = true;
    const last = shown;
    resultCard.hidden = !["result", "summary"].includes(phase);
    rankBadge.hidden = phase !== "summary" || tutorial;
    const review = phase === "result" && actor === "player" && last ? powerVerdict(last.power, { inputMode, source: lastThrowInput }) : null;
    powerReview.hidden = !review;
    if (review) {
      powerMark.style.left = Math.max(0, Math.min(100, last.power * 100)) + "%";
      powerReview.dataset.zone = review.zone;
      if (powerWords.textContent !== review.short) powerWords.textContent = review.short;
      powerReview.setAttribute("aria-label", review.text);
    }
    if (!resultCard.hidden) {
      if (phase === "summary") {
        const stats = sessionStats(shots), totals = versus ? matchResult(match) : null;
        resultLabel.textContent = tutorial ? "LESSON COMPLETE" : versus ? (bestOf > 1 ? "GAME " + (gameIndex + 1) + " · " : "") + ({ player: "YOU WIN", opponent: "GOOD MATCH", draw: "DRAW" })[totals.winner]
          + (totals.suddenDeath ? " · SUDDEN DEATH " + totals.suddenDeath.rounds : "") + (series && seriesWinner() && bestOf > 1 ? " · MATCH " + ({ player: "WON", opponent: "LOST", draw: "DRAW" })[seriesWinner()] : "")
          : ({ great: "GREAT THROWING", good: "NICE SESSION", again: "KEEP THROWING" })[gradeOf(totalOf(shots), rules.max)];
        resultNumber.textContent = String(countedTotal()); resultUnit.textContent = "/ " + rules.max;
        const goalsDone = challengeState(shots, true).filter(c => c.state === "done").length;
        resultTip.textContent = "平均 " + stats.average.toFixed(2) + "点/投 · ブル " + stats.bulls + " · キル " + stats.killshots + "/" + stats.calls + " · 落下 " + stats.drops
          + (challengeIds.length ? " · チャレンジ " + goalsDone + "/" + challengeIds.length : "");
        rankBadge.dataset.rank = tutorial ? "" : rankOf(totalOf(shots), rules.max);
        rankBadge.dataset.stamped = String(countedTotal() === totalOf(shots));
        rankLetter.textContent = rankBadge.dataset.rank; rankTitle.textContent = tutorial ? "" : "「" + titleOf(shots, rules.max) + "」";
      } else if (last) {
        const feedbackText = shotFeedback(last, { inputMode, source: lastThrowInput, closed });
        resultLabel.textContent = sd ? (last.score ? "SUDDEN DEATH HIT" : "SUDDEN DEATH MISS") : feedbackText.label;
        resultNumber.textContent = "+" + last.score; resultUnit.textContent = "PTS";
        const target = last.zone?.kind === "bull" ? clusterPlaces[last.zone.cluster] + "の赤" : last.zone?.kind === "five" ? zoneLabel(last) : "";
        resultTip.textContent = actor === "player" ? feedbackText.tip : rivalName + "の一投 · 回転 " + Math.round(last.power * 100) + "%" + (target ? " · " + target : "");
      }
    }
    drawImpact(displayedShot);
    const nextNote = document.hidden ? "一時停止中" : phase === "loading" ? "準備中…" : phase === "failed" ? "画像を読み込めませんでした。もう一度お試しください。"
      : phase === "choice" ? sd ? "サドンデス。" + killPlaces[called] + "の青へ、1本。" : switching() ? "後半5投。的を交代。閉じた赤と5は再び開く。" : !tutorial && rules.throws > 1 && shots.length === rules.throws - 1 ? lastNote() : "狙いを決めて、構える。" : phase === "horizontal" ? "① 横の位置を止めよう" : phase === "vertical" ? "② 縦の位置を止めよう"
      : phase === "opponent-ready" ? sd ? rivalName + "のサドンデス" : called ? rivalName + "がキルショットを宣言" : rivalName + "の投擲を見よう" : phase === "power" ? "③ 白い刃先＋緑の回転で放す" : phase === "flight" ? "それっ！"
      : phase === "result" ? !last ? "" : last.outcome === "drop" ? (last.dropReason === "weak" ? "柄から当たって落下 · 0点" : "回りすぎて落下 · 0点") : last.outcome === "killshot" ? "キルショット！ " + last.score + "点"
      : last.outcome === "killshot-miss" ? (last.stuck ? "宣言した青い的から外れた · 0点" : "板の外 · 0点") : last.score ? (last.outcome === "bull" ? "ど真ん中！ " : "命中！ ") + last.score + "点" : last.zone?.kind === "closed" ? "閉じた円に触れた · 0点" : "的の外 · 0点"
      : "合計 " + totalOf(shots) + " / " + rules.max + "点";
    const inputNote = tapPull && ["choice", "power"].includes(phase) ? phase === "choice" ? "的をタップして構える" : "上へ弾いて投げる" : nextNote;
    const finalNote = versus && phase === "summary" ? ({ player: "あなたの勝ち", opponent: rivalName + "の勝ち", draw: "引き分け" })[matchResult(match).winner] + (matchResult(match).suddenDeath ? " · サドンデス" + matchResult(match).suddenDeath.rounds + "本" : "") + (bestOf > 1 ? " · マッチ " + series.wins.player + "-" + series.wins.opponent : "") : inputNote;
    if (note.textContent !== finalNote) note.textContent = finalNote;
    const spoken = missNote || finalNote;
    if (announcement.textContent !== spoken) announcement.textContent = spoken;
    // Disabling a focused native button otherwise sends Space/Enter to the VN below.
    if (focusedButton?.disabled) root.focus();
  }
  /** 集計の合計を素早く数え上げる（指摘12・桜井 #198）。ランクの札は数え終わってから押す */
  function countedTotal() {
    const sum = totalOf(shots);
    if (phase !== "summary" || reducedMotion || tutorial) return sum;
    return Math.round(sum * Math.min(1, elapsed / T.countUp));
  }
  function lastNote() {
    if (!versus) return "ラスト1投。いま合計" + totalOf(shots) + "点。";
    const { playerTotal: p, opponentTotal: o } = matchResult(match);
    return "ラスト1投。" + (p > o ? p - o + "点リード、" + rivalName + "の最後の一投が残る。" : p < o ? o - p + "点差。ここで詰めたい。" : "同点。この一投が流れを決める。");
  }
  // 着弾の手応え（指摘1・6・10）: 物理の反応（木片・暗い閃光・揺れ）は刺さったら必ず、祝福（色の輪・歓声・+N）は得点した時だけ。
  // 揺れは大中小で型ごと変え（小＝横だけ、中＝横＋縦、大＝横縦＋手前へ）、位相を投ごとにずらして毎回同じ揺れにしない（#103）。
  function drawImpact(shot) {
    const effect = impactFeedback(shot), F = AXE_FEEL.impact;
    root.dataset.impact = phase === "result" && shot ? (effect.celebration ? "celebration" : effect.physical ? "physical" : "none") : "";
    const show = phase === "result" && effect.physical && !reducedMotion && elapsed < effect.duration;
    impactFx.setAttribute("opacity", show ? Math.min(1, (1 - elapsed / effect.duration) * 2) : 0);
    boardPane.style.transform = "";
    total.style.setProperty("--score-glow", "0");
    if (!show) return;
    const party = effect.celebration, progress = Math.min(1, elapsed / effect.duration), x = CX + shot.landing.x * R, y = CY + shot.landing.y * R;
    const S = AXE_FEEL.shake, pattern = S[effect.tier === "large" ? "large" : effect.tier === "medium" ? "medium" : "small"];
    const k = (effect.special ? F.specialScale : 1) * (effect.tier === "wood" ? F.strength.wood / F.strength.small : 1);
    const decay = Math.max(0, 1 - elapsed / F.recoilMs) ** 2;
    const punch = Math.max(0, 1 - elapsed / F.punchMs) * (effect.special ? F.specialPunch : F.punch) * (party ? 1 : .5);
    const dx = Math.sin(elapsed * S.speedX + shakePhase[0]) * pattern.x * decay * k, dy = Math.cos(elapsed * S.speedY + shakePhase[1]) * pattern.y * decay * k;
    boardPane.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${(1 + punch + pattern.scale * decay).toFixed(4)})`;
    if (party) total.style.setProperty("--score-glow", String(Math.max(0, 1 - progress)));
    impactFx.setAttribute("transform", `translate(${x} ${y})`);
    // 閃光: 得点した時は最初の数フレームを暗・明で入れ替えてから明るく（明るい板でも沈まない）。0点は暗い木の粉の色
    const dark = party && elapsed < F.darkFlashMs && Math.floor(elapsed / 17) % 2 === 0;
    impactFlash.setAttribute("r", 8 + Math.min(1, elapsed / F.flashGrow) * (effect.special ? F.specialFlashRadius : F.flashRadius) * (party ? 1 : .6));
    impactFlash.setAttribute("fill", !party ? "#3a2a1c" : dark ? "#2a1a10" : "#fff5da");
    impactFlash.setAttribute("opacity", !party ? Math.max(0, 1 - elapsed / F.flashFade) * .5
      : dark ? .35 : Math.max(0, 1 - elapsed / (effect.special ? F.specialFlashFade : F.flashFade)) * (effect.special ? .9 : .7));
    const ringR = 8 + Math.sqrt(progress) * F.ringRadius[effect.special ? "special" : shot.score >= 6 ? "medium" : "small"];
    for (const [ring, strength] of [[darkRing, .5], [impactRing, .8]]) { ring.setAttribute("r", ringR); ring.setAttribute("opacity", party ? (1 - progress) * strength : 0); }
    impactRing.setAttribute("stroke", effect.color);
    echoRing.setAttribute("r", 5 + Math.sqrt(progress) * F.echoRadius[shot.score >= 6 ? "medium" : "small"]);
    echoRing.setAttribute("stroke", effect.color); echoRing.setAttribute("opacity", party ? (1 - progress) * .5 : 0);
    for (const [i, mote] of dust.entries()) {
      const angle = i * 2.4, distance = 8 + progress * (F.dustSpread + i * F.dustStep);
      mote.setAttribute("cx", Math.cos(angle) * distance); mote.setAttribute("cy", Math.sin(angle) * distance + progress * 12);
      mote.setAttribute("r", 2 + progress * 7); mote.setAttribute("opacity", (1 - progress) * .25);
    }
    for (const [i, shard] of splinters.entries()) {
      const visible = party || i < F.woodChips;
      shard.setAttribute("opacity", visible ? 1 : 0);
      if (!visible) continue;
      const angle = i * 137.5, radian = angle * Math.PI / 180, distance = 6 + progress * (i % 3 ? F.chipNear : F.chipFar) * (party ? 1 : .7);
      shard.setAttribute("transform", `translate(${Math.cos(radian) * distance} ${Math.sin(radian) * distance + progress * progress * F.chipFall}) rotate(${angle + progress * 200}) scale(${(1 - progress * .8) * (i % 2 ? .65 : 1)})`);
    }
    burst.textContent = effect.burst;
    const prize = tapPull && actor === "player" && shot.outcome === "killshot" && shot.score > 0;
    burst.setAttribute("font-size", prize ? 47 : party ? 38 : 30);
    burst.setAttribute("y", F.burstTop - progress * F.burstRise); burst.setAttribute("fill", prize ? `url(#${prizeId})` : effect.color);
  }
  function tick(now) {
    if (phase === "closed") return;
    if (!host.isConnected || !root.isConnected || callerScreen && (!callerScreen.isConnected
      || callerScreen.childNodes.length !== callerContent.length
      || callerContent.some((node, i) => callerScreen.childNodes[i] !== node))) { cleanup(false); return; }
    const delta = stamp === null ? 0 : Math.min(50, Math.max(0, now - stamp)); stamp = now;
    if (!isPaused()) { pullInput?.tick(delta); elapsed += delta; if (cycles[phase]) held += delta; }
    if (phase === "opponent-ready" && !isPaused() && elapsed >= T.opponentReady) {
      playAxeSe("throw"); setPhase("flight");
    }
    if (phase === "flight" && !isPaused()) {
      // A called throw (killshot or sudden death) slows down for its final approach.
      const slow = root.dataset.slowMotion === "true", gear = actor === "player" ? equipment : null;
      // 接触の止め（ヒットストップ・指摘1・桜井 #003・#047）: 板に届いた瞬間、飛ぶ斧を接触の姿のまま止めて見せる。
      // 刺さった投は強さに応じて 50〜110ms、柄や回りすぎで当たった投は当たった姿を見せてから落とす。止めの間は板を左右に震わせる。
      // ?feel=freeze:contact なら止めたまま進まない（ヒットポーズと木片の位置合わせ用）。
      const arrive = flightDuration({ stuck: true }, slow);
      const hold = reducedMotion ? 0 : AXE_FEEL.debug.freeze === "contact" ? Infinity : contactHold(pending);
      const touching = !reducedMotion && elapsed >= arrive && elapsed < arrive + hold;
      const display = reducedMotion ? FLIGHT.travel + FLIGHT.fall : touching ? FLIGHT.travel : flightTime(elapsed >= arrive ? elapsed - hold : elapsed, slow);
      const pose = flightPose(pending, display);
      root.dataset.hitstop = String(touching);
      // 当たった音は止めの先頭で鳴らす（音のピークと止めを重ねる。#165）。刺さったら0点でも衝突音、キルショットは刃が鳴る「キィーン」付き。
      // 柄から当たる・回りすぎは「コンッ」。床に落ちた時の「ガシャン」は下の drop（板の外は跳ね返らない）。
      if (display >= FLIGHT.travel && contacted !== pending) {
        contacted = pending;
        if (pending.called && actor === "player" && !suddenDeath()) {
          const hit = pending.outcome === "killshot";
          lightCall(hit ? "hit" : "miss", hit ? pending.landing : KILLS.find(point => point.id === pending.called));
          if (tapPull && !hit) playAxeSe("stop", { rate: .68 });
        }
        if (pending.stuck) playAxeSe(pending.outcome === "killshot" ? "killshot" : "stick", { scored: pending.score > 0, rate: gear?.stickRate || 1 });
        else if (pending.dropReason !== "off-board") playAxeSe("bounce");
      }
      if (touching) {
        holdFrame++;
        boardPane.style.transform = `translate(${(holdFrame % 2 ? 1 : -1) * AXE_FEEL.hitstop.shake}px, 0px)`;
      } else if (holdFrame) { holdFrame = 0; boardPane.style.transform = ""; }
      // 振り抜いた手のフォロースルー（指摘2・#077）。放した後もしばらく見せてから消す
      if (hands && actor === "player") { const follow = handFollow(elapsed); hands.dataset.pose = "follow"; hands.setAttribute("transform", follow.transform); hands.setAttribute("opacity", follow.opacity); }
      const TR = AXE_FEEL.trail;
      if (!reducedMotion && display < FLIGHT.travel) {
        const points = TR.offsets.map(offset => flightPose(pending, Math.max(0, display - offset)));
        trail.setAttribute("d", points.map((p, i) => `${i ? "L" : "M"}${p.bladeX} ${p.bladeY}`).join(" "));
        trail.setAttribute("opacity", TR.opacity * Math.min(1, display / 120));
        ghosts.forEach((node, i) => {
          renderAxe(node, flightPose(pending, Math.max(0, display - (i + 1) * TR.ghostStep)));
          node.setAttribute("opacity", TR.ghostOpacity[i] * Math.min(1, display / 80));
        });
        const near = display / FLIGHT.travel, size = 6 + 16 * near;
        contactShadow.setAttribute("cx", CX + pending.landing.x * R); contactShadow.setAttribute("cy", CY + pending.landing.y * R + 4);
        contactShadow.setAttribute("rx", size); contactShadow.setAttribute("ry", size * .42);
        contactShadow.setAttribute("opacity", TR.shadow * near * near);
      } else {
        trail.setAttribute("opacity", 0); contactShadow.setAttribute("opacity", 0);
        ghosts.forEach(node => node.setAttribute("opacity", 0));
      }
      renderAxe(flying, pose); flying.setAttribute("opacity", pose.opacity);
      if (pose.done && !touching) {
        let shot = pending;
        if (versus) {
          match = takeTurn(match, actor, { ...shot.aim, power: shot.power, called: shot.called, baseAim: shot.baseAim, sway: shot.sway, drift: shot.drift });
          shots = match.player; shot = latest(actor);
        } else shots.push(shot);
        pending = null; root.dataset.hitstop = "false";
        if (holdFrame) { holdFrame = 0; boardPane.style.transform = ""; }
        // 得点と失敗の合図は止めが明けてから重ねる（ギュッとしてパッ）。床に落ちた音も落ち切った時に
        if (!shot.stuck) playAxeSe("drop");
        if (!shot.score) playAxeSe("miss");
        // 着弾の揺れの位相を投ごとに変える（同じ揺れの繰り返しにしない）
        const n = (versus ? match.player.length + match.opponent.length + match.suddenDeath.length * 2 : shots.length) + gameIndex * 31;
        const mix = Math.imul((baseSeed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0;
        shakePhase = [(mix % 6283) / 1000, ((mix >>> 13) % 6283) / 1000];
        if (shot.stuck) {
          const embedded = createAxe(gear); renderAxe(embedded, impactPose(shot)); embedded.dataset.scored = String(shot.score > 0);
          // The handle quivers around the cutting edge for a moment after the thunk; the edge itself never moves.
          if (!reducedMotion) {
            const node = svg("g", { class: "axe-quiver" }); node.append(...embedded.childNodes); embedded.append(node);
            const edge = node.querySelector(".axe-cut-contact");
            quiver = { node, x: Number(edge.getAttribute("cx")), y: Number(edge.getAttribute("cy")) };
          }
          impacts.append(embedded);
        }
        setPhase("result");
        if (shot.score >= 6 && !(tapPull && declareNode?.dataset.kind === "goal")) playAxeSe("cheer");
      }
    }
    // 対戦の自動送り（タップで即。最後の投・サドンデス・集計の前は手動）
    if (phase === "result" && !isPaused()) {
      const wait = autoWait();
      if (wait && elapsed >= wait) { lastAction = performance.now(); advanceFromResult(); }
    }
    if (phase === "summary" && !isPaused() && !reducedMotion && elapsed <= T.countUp + 60) render();
    if (phase === "result" && elapsed <= AXE_FEEL.impact.duration + 100 && !isPaused()) drawImpact(versus ? latest(actor) : shots.at(-1));
    if (phase === "result" && quiver && !isPaused()) {
      const q = quiverAt(elapsed);
      quiver.node.setAttribute("transform", q ? `translate(${quiver.x} ${quiver.y}) rotate(${q.rotate}) scale(1 ${q.scale}) translate(${-quiver.x} ${-quiver.y})` : "");
      if (!q) quiver = null;
    }
    if (cycles[phase] && !isPaused()) {
      // Re-enable the stop control on the first eligible frame even while the
      // secondary HUD is throttled; its click timing is part of aiming.
      if (now - lastHudRender >= 100 || action.disabled && elapsed >= T.guard && performance.now() - lastAction >= T.guard) render();
      else {
        if (phase === "horizontal") aim.x = axisAt(gaugeAt(elapsed, cycles.horizontal));
        if (phase === "vertical") aim.y = axisAt(gaugeAt(elapsed, cycles.vertical));
        if (phase === "power" && !tapPull) power = axePower(gaugeAt(elapsed, cycles.power), gearId);
        const release = releaseAimAt(aim, held, power, shots.length, held < focusUntil, steady);
        const landing = { x: release.x + (phase === "power" && tapPull ? pullDrift() : 0), y: release.y + (phase === "power" ? liftFor(power) : 0) };
        renderAimMotion(release, landing, phase === "power", false);
      }
    } else if (!isPaused() && action.disabled && !["loading", "flight", "opponent-ready"].includes(phase)
      && performance.now() - lastAction >= T.guard) render();
    frame = requestAnimationFrame(tick);
  }
  function cleanup(completed) {
    if (phase === "closed") return;
    clearDeclareCue(); phase = "closed"; cancelAnimationFrame(frame); lifetime.abort(); root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    root.remove(); active.delete(host); if (previousFocus?.isConnected) previousFocus.focus(); finish(result(completed, shots));
  }
}

