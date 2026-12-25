// 第5章・機械仕掛けの神。帰郷後のプロローグ→自由行動→日程→試合当日→後日談→フィナーレまでを、場面単位で保存する。
// 状態遷移は ch5-progress.js。ここは表示と再生だけを持つ。
import { playDuel } from "./battle-versus.js";
import { DB, bgUrl } from "../core/data.js";
import { el } from "../core/util.js";
import { completionActions, createChapterActions } from "../core/chapter-actions.js";
import { chapterRecoveryActions, chapterRetryAction } from "../core/chapter-recovery.js";
import { createChapterCard } from "../core/chapter-card.js";
import { chapterDay } from "../core/chapter-clock.js";
import { createChapterMenu } from "../core/chapter-menu.js";
import { chapterGrowthNight } from "../core/chapter-growth.js";
import { awardChapterClearExp, awardFinalPreparationExp, awardTournamentExp, awardSceneExp, presentNight, reflectAtSpot, consultLessons } from "../core/growth.js";
import { gainBattleMastery } from "../core/flavor-mastery.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { canReflect } from "../daily/reflection.js";
import { loverMilestonesDue, prepareLoverMilestones, readLoverMilestone } from "./lover-entry.js";
import { state, save } from "../core/state.js";
import { layers, showScreen, setBg, enterScene, chapterTitle, modal, withSceneLoading, toast } from "../core/ui.js";
import { sceneMoment } from "../core/scene-motions.js";
import { play, hooks, vnTest, clearLog } from "../vn/engine.js";
import { playChapterPoem } from "../scenes/chapter-poem.js";
import { stopBgm, playBgm, preloadBgm, duckBgm, bgmDuckLevel, requestedBgm } from "../core/audio.js";
import { shurabaBgm, STORY_BGM } from "../core/story-audio.js";
import { CHAPTER_TITLE_ART } from "../core/chapter-title-art.js";
import { selectStoryEnding } from "../core/story-routes.js";
import { playStaffRoll } from "../scenes/staff-roll.js";
import { playTenYears, buildTenYearsLines } from "../scenes/ten-years.js";
import { playResult } from "../scenes/result.js";
import { chapterGrowthChart } from "../daily/status.js";
import { readDialogues } from "../core/chapter-data.js";
import { newSession, openBench, waitBenchReady, warmBenchEntry } from "../craft/session.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { runPull, runCare } from "../craft/pull.js";
import { finalize } from "../craft/score.js";
import { CRAFT_STEPS } from "../craft/practice.js";
import { servedEvaluationLines } from "../craft/served-eval.js";
import { craftReviewLines } from "../craft/advice.js";
import { flavorCardButton } from "../craft/flavor-card-share.js";
import { craftReviewBlock } from "../craft/tournament-graphics.js";
import { exhibitionResultReason } from "../craft/tournament-result-reason.js";
import { naruTastingCategory } from "../craft/naru-tasting.js";
import { CH5_SCENE_BG, CH5_SCENE_BGM, CH5_DEFAULT_BGM, CH5_MATCH_SCENES, CH5_SCENE_FILES, CH5_PREP_TRIALS,
  chapterFiveAftermathScene, chapterFiveSceneTail,
  chapterFivePrepScene, chapterFivePreparation, chapterFivePrepPending, chapterFivePrepEcho, chapterFiveLoverEcho, chapterFiveRelationshipDialogue,
  canAffordChapterFivePrepTrial, CH5_PREP_TRIAL_STAMINA_NOTE,
  recordChapterFivePrepTrial, recordChapterFivePrepAdjustment, chapterFiveCallOpen, CH5_CALL_OPEN_NOTE,
  canAdvanceToChapterFive, advanceToChapterFive, chapterFiveProgress, chapterFiveRead,
  chapterFiveTimeoutPending, recordChapterFiveScheduleDecision, chapterFiveDeadlineDue, chapterFiveDeadlineReached, returnForChapterFiveDeadline,
  beginChapterFiveMatch, chapterFiveMatchOutcome, chapterFiveVoteTally, CH5_FIRST_CUP_VOTES, CH5_LEVEL_VOTE_VERSION, chapterFiveReducedMastery, recordChapterFiveSecondCup,
  chapterFiveEndingContext, beginChapterFiveFinale, completeChapterFiveScene, CH5_LIME_MILESTONES, chapterFiveLimeDue,
  chapterFiveCreditsPending, recordChapterFiveCredits, chapterFiveTrueEndReached, chapterFiveFreeRemaining,
  chapterFivePostEndingPlan, chapterFivePostEndingUndecided, beginChapterFivePostEnding, chapterFivePostEndingNext,
  completeChapterFivePostEnding, CH5_POST_ENDING, chapterFivePostEndingCast, chapterFivePostEndingTense } from "./ch5-progress.js";
import { setSceneMood } from "../core/scene-mood.js";
import { readCycleMeta, recordTrueEndForRun } from "../core/cycle-meta.js";
import { chapterFiveUnrecordedDialogue } from "./ch5-unrecorded.js";
import { CH5_BEFORE_TITLE, CH5_TSUMUGI_ROUTE, chapterFivePrologue, chapterFivePrologueBatch } from "./ch5-prologue.js";

let session = null;
const current = owner => session === owner && owner.active && owner.state === state;
const test = name => `ch5-${name}`;

// 試合当日の場面カード文案（到着→一杯目→二杯目の前の順）。
const MATCH_CARDS = {
  arrival: { title: "tonariの店長　はじめ", description: "試合当日。SHISHA-9000との二本勝負に向かう。" },
  firstCup: { title: "一台目", description: "一台目は、9000が、はじめの待ち方を再現する。" },
  beforeSecond: { title: "二台目の前に", description: "ここまでの日々が、二台目を作る。" },
};
const MATCH_ORDER = ["arrival", "firstCup", "beforeSecond"];
const SENDOFF_VOLUME = 0.355; // 休業日の朝、店の曲を約9dB下げる
// 二本目の前の場面のうち、この cue の行は制作後に回し、実際の調整実績で差し替える。
const ADJUST_CUE = "second_cup_adjust";
// この cue の行（初めて会う客に尋ね、先に吸ってもらう。STK02）も制作後に回し、調整の行に続けて台本のまま読む。
// 提供できなかった一台（failed）では読まない。
const NEWCOMER_CUE = "second_cup_newcomer";
// つむぎの接客を読んだ保存では、初めて会う客への最後の一言を、この cue の行（つむぎの受け売り）に替える
// （2026-11-24 添削 N7）。読んでいなければ NEWCOMER_CUE の行のまま。接客は、つむぎ目線の新人編では
// ch5_tsumugi_look_first、旧来の並びの保存では自由行動の ch5_tsumugi_serving（#4253）。
const NEWCOMER_TSUMUGI_CUE = "second_cup_newcomer_tsumugi";
const NEWCOMER_TSUMUGI_SOURCES = Object.freeze(["ch5_tsumugi_look_first", "ch5_tsumugi_serving"]);
const HELD_CUES = [ADJUST_CUE, NEWCOMER_CUE, NEWCOMER_TSUMUGI_CUE];
// 調整の区分（naruTastingCategory と同じ土台）→ 制作直後の地の文。steady / unknown は台本の本文のまま。failed は FAILED_LINES。
const ADJUST_LINES = {
  recovered: "一度、熱が揺れた。炭を一つ離して、戻す。客がもう一度ホースを持つまで、待った。",
  offband: "炭を動かした。それでも最後まで、熱は落ち着ききらなかった。客は黙って、ホースを持った。",
};
// 失敗した一台の地の文（#5257）。提供の前（吸い出しまで）に崩れた時は客の前へ出さず、提供の後の調整で崩れた時は客が置いたホースを待つ。
const FAILED_LINES = {
  beforeServe: "俺はホースを置いた。これじゃ、あの席に持っていけない。",
  afterServe: "客がホースを置いた。俺は、もう一度その手が伸びるのを待った。",
};

const { button, perform } = createChapterActions({ card: true, current, test, logName: "[ch5]", renderError });

function menuButton(owner) {
  return el("button.btn", { type: "button", text: "MENU", dataset: { test: test("menu") },
    onclick: () => openMenu(owner) });
}

const openMenu = createChapterMenu({ current, test, title: "第五章 MENU" });

function hud() {
  layers.hud.replaceChildren();
  layers.hud.classList.remove("show");
}

const card = createChapterCard({ hud, screen: "ch5", test, heading: "第五章 ／ 機械仕掛けの神", menuButton });

const TSUMUGI_OSHI_SCENE = "ch5_tsumugi_oshi";
// 十年後の交際相手別追加分（#5366）。state.lovers がちょうど1人の時だけ、その1人の分を差し込む。なるは全員共通のまま。
const TEN_YEARS_LOVERS = Object.freeze({
  rio: { dialogue: "ending_ten_years_rio" },
  ageha: { dialogue: "ending_ten_years_ageha" },
  samechan: { dialogue: "ending_ten_years_samechan" },
  hiyori: { dialogue: "ending_ten_years_hiyori" },
  mashiro: { dialogue: "ending_ten_years_mashiro" },
  noor: { dialogue: "ending_ten_years_noor" },
  tsumugi: { dialogue: "ending_ten_years_tsumugi_extra", afterCue: "gallery" },
  minto: { dialogue: "ending_ten_years_minto_extra", afterCue: "mint" },
});

/** 必要な台本をすべて確認してから DB に公開する。欠けていれば状態を進めない。 */
async function loadDialogues() {
  const files = { ...CH5_SCENE_FILES,
    ending: [...CH5_SCENE_FILES.ending, "ending_ten_years", ...Object.values(TEN_YEARS_LOVERS).map(entry => entry.dialogue)],
    ch5_shops: [TSUMUGI_OSHI_SCENE,
      "ch5_naru_bond_finale", "ch5_kumicho_bond_finale", "ch5_kuraudo_bond_finale"] };
  const groups = await Promise.all(Object.entries(files).map(async ([file, ids]) => [ids, await readDialogues(file, ids)]));
  for (const [ids, dialogues] of groups) {
    Object.assign(DB.dialogues, Object.fromEntries(ids.map(id => [id, dialogues[id]])));
  }
}

let routesTask = null;
/** 正本 data/story_routes.json（フィナーレとスタッフロールの後の振り分けにだけ使う）。失敗したら次回また取りに行く。 */
function loadEndingRoutes() {
  routesTask ||= (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("../data/story_routes.json", { cache: "no-cache", signal: controller.signal });
      if (!response.ok) throw new Error(`story_routes: HTTP ${response.status}`);
      const routes = await response.json();
      if (typeof routes.ending?.start !== "string" || typeof routes.ending?.normal !== "string"
        || typeof routes.ending?.daily !== "string" || typeof routes.ending?.salaryman_name !== "string"
        || !Array.isArray(routes.heroine_ids)
        || !routes.romance || typeof routes.romance !== "object"
        || typeof routes.conflict?.open !== "string" || typeof routes.conflict?.pending_ending !== "string") {
        throw new Error("story_routes: 形式を確認してください");
      }
      return routes;
    } finally { clearTimeout(timer); }
  })().catch(error => { routesTask = null; throw error; });
  return routesTask;
}

/** 第4章の完了カードからの入口。 */
export function beginChapterFive() {
  if (!canAdvanceToChapterFive(state)) return false;
  return openChapter(true);
}

export function resumeChapterFive() {
  if (state?.chapter !== 5) return false;
  return openChapter(false);
}

async function openChapter(advance) {
  if (session) { session.active = false; session.controller?.abort(); }
  const owner = session = { state, growthDay: state.day, active: true, busy: false, menuBusy: false, controller: null };
  document.body.classList.remove("ch2-city", "ch2-main", "ch2-tournament", "ch3-intro", "ch3-aftermath", "ch3-tournament", "ch4-intro");
  document.body.classList.add("ch5-intro");
  hud();
  showScreen("ch5-loading", null);
  window.addEventListener("pagehide", () => { owner.active = false; owner.controller?.abort(); }, { once: true });
  await perform(owner, async () => {
    // 台本不足のまま第4章のクリアセーブを進めない。文字だけの画面の待ちは、長いと漫画のロード画面にする（core/ui.js）。
    void preloadBgm(CH5_DEFAULT_BGM);
    await withSceneLoading(loadDialogues(), "橙須の場面を準備しています…");
    if (!current(owner)) return;
    if (advance) {
      if (!advanceToChapterFive(state)) return;
      stopBgm();
      save();
    }
    if (!current(owner)) return;
    const progress = chapterFiveProgress(state);
    playBgm(CH5_DEFAULT_BGM); // 仮置き: 第5章専用BGMが無いので既存曲を流用（#1177 で差し替え）
    if (progress.part === "prologue" && !progress.titleSeen) {
      const scene = chapterFivePrologue(progress)[progress.stage];
      await setBg(bgUrl(CH5_SCENE_BG[scene.id]), { instant: true });
      if (!current(owner)) return;
      if (scene.id === CH5_BEFORE_TITLE) {
        // つむぎ目線の面接は章題の前に、カードを挟まず読む。巻頭ポエムは挑戦状の直前へ移した（#4253。readScene）
        if (!await readAndCommit(owner, CH5_BEFORE_TITLE)) return;
      } else if (progress.prologueRoute !== CH5_TSUMUGI_ROUTE) {
        if (!await playChapterPoem(5, { owner, current })) return; // 旧来の並び: 章タイトルの前の巻頭ポエム
      }
      await chapterTitle(CHAPTER_TITLE_ART.find(entry => entry.chapter === 5));
      if (!current(owner)) return;
      progress.titleSeen = true;
      save();
    }
    await renderStage(owner);
  });
}

async function readScene(owner, id, { keepHud = false } = {}) {
  if (!current(owner)) return false;
  const source = chapterFiveRelationshipDialogue(state, chapterFiveUnrecordedDialogue(state, DB.dialogues[id]));
  if (!source) throw new Error(`台本がありません: ${id}`);
  // 台本の metadata.bg は持ち込まず、ch5-progress.js の対応表（仮置き）で背景を決める。
  // 二本目の調整の行と、そのあとの初めて会う客の行は、制作の後で読む（ここでは外す）。
  const lines = id === CH5_MATCH_SCENES.beforeSecond ? source.lines.filter(line => !HELD_CUES.includes(line.cue)) : source.lines;
  // 試作の返り（#1666）は同じ場面の末尾に続けて読み、読了の確定も親場面と一緒にする。
  // 恋人のましろの訪問（#2024 A2）も同じく末尾に続け、親場面と一緒に確定する。
  // 勝負のあと・前半（勝敗で台本が分かれる）の末尾には、勝敗共通の千翠への返事を続ける（STK05）。
  let loverEcho = chapterFiveLoverEcho(state, id);
  if (loverEcho.length) {
    const ready = await prepareLoverMilestones(["mashiro"]);
    if (!current(owner)) return false;
    if (!ready) { toast("会話を読み込めませんでした。もう一度お試しください"); return false; }
    loverEcho = chapterFiveLoverEcho(state, id, { milestoneDue: loverMilestonesDue(["mashiro"]).length > 0 });
  }
  const echo = [...chapterFiveSceneTail(id), ...chapterFivePrepEcho(state, id), ...loverEcho].map(echoId => {
    if (!DB.dialogues[echoId]) throw new Error(`台本がありません: ${echoId}`);
    return DB.dialogues[echoId].lines;
  });
  // 「記録にない日」は博士が来る前の接客から始め、親場面と一緒に読了を確定する。
  const beforeDoctor = id === "ch5_unrecorded_day" ? DB.dialogues[TSUMUGI_OSHI_SCENE].lines : [];
  const dialogue = { ...source, lines: [...beforeDoctor, ...lines, ...echo.flat()], metadata: { ...source.metadata, bg: "" } };
  const bgm = chapterFivePostEndingTense(id) ? shurabaBgm() : CH5_SCENE_BGM[id] || CH5_DEFAULT_BGM;
  void preloadBgm(bgm);
  showScreen("none", null);
  if (!keepHud) hud(); // 日常ループ（#2033）の途中では、日常のHUDを消さない
  await setBg(bgUrl(CH5_SCENE_BG[id]));
  // つむぎ目線の新人編から入った保存では、巻頭ポエム（博士の一人称）を挑戦状の直前に読む（#4253）。初めて読むときだけ
  if (id === "ch5_opening" && chapterFiveProgress(state).prologueRoute === CH5_TSUMUGI_ROUTE && !chapterFiveRead(state, id)) {
    if (!await playChapterPoem(5, { owner, current })) return false;
  }
  if (!current(owner)) return false;
  // 挑戦状と9000の登場は、第1章の優勝の夜の「???」と同じ横線のノイズで見出しが置き換わる（#2688 A6）。初めて読むときだけ
  const scan = SCAN_SCENES[id];
  if (scan && !chapterFiveRead(state, id)) { await sceneMoment("scanGlitch", scan); if (!current(owner)) return false; }
  if (!current(owner)) return false;
  // 試合当日は見送りの分岐が終わり、背景が研究所に替わるまで店の曲を薄く残す（#5185）。
  const arrival = id === CH5_MATCH_SCENES.arrival;
  playBgm(arrival ? CH5_DEFAULT_BGM : bgm);
  const previousLevel = arrival ? bgmDuckLevel() : 1;
  if (arrival) duckBgm(SENDOFF_VOLUME, 240);
  const onBackground = arrival ? ref => {
    if (current(owner) && bgUrl(ref) === bgUrl(CH5_SCENE_BG[CH5_MATCH_SCENES.firstCup])) playBgm(bgm);
  } : null;
  // 読了のcheckpointまで保存を出さない。会話中のMENUは置かない。
  const controller = new AbortController();
  owner.controller = controller;
  let scheduleChoice = null;
  const previousOnChoice = hooks.onChoice;
  const choiceHook = id === "ch5_schedule_contact" ? (...args) => {
    previousOnChoice?.(...args);
    if (args[0] === "ch5_schedule_contact" && args[1] === "ch5_schedule_contact_choice") scheduleChoice = args[2];
  } : null;
  const previousCondition = hooks.evalCondition;
  const conditionHook = arrival ? line => line.condition_type === "story_seen"
    ? chapterFiveRead(owner.state, line.dialogue)
    : previousCondition?.(line) : null;
  if (choiceHook) hooks.onChoice = choiceHook;
  if (conditionHook) hooks.evalCondition = conditionHook;
  try {
    // スタッフロールの後の修羅場の開始は、同席している恋人だけを視線のカットインに出す（motion gaze）
    const cast = id === CH5_POST_ENDING.open ? chapterFivePostEndingCast(state) : null;
    const result = await play(dialogue, { signal: controller.signal, onBackground, ...(cast?.length ? { cast } : {}) });
    const finished = current(owner) && !controller.signal.aborted && !!result && !result.cancelled;
    if (finished && id === "ch5_schedule_contact") {
      // ※捕捉できなかった場合は安全側（先送り）に倒す。日程を誤って確定させない。
      recordChapterFiveScheduleDecision(state, scheduleChoice ?? "defer");
    }
    return finished;
  } finally {
    // 通常は研究所への曲替えで音量が戻る。店で中断したときだけ自分の減衰を解く。
    if (arrival && requestedBgm() === CH5_DEFAULT_BGM && bgmDuckLevel() === SENDOFF_VOLUME) duckBgm(previousLevel);
    if (choiceHook && hooks.onChoice === choiceHook) hooks.onChoice = previousOnChoice;
    if (conditionHook && hooks.evalCondition === conditionHook) hooks.evalCondition = previousCondition;
    if (owner.controller === controller) owner.controller = null;
  }
}

/**
 * 会えた恋人の未読の節目（lover_events.json）を一つだけ読む（#2024 A2。第3章の readLoverMilestoneAt と同じ形）。
 * 読了と既読の保存は romance.js が持つ。中断すれば未読のまま残る。
 */
async function readLoverMilestoneAt(owner, id) {
  if (!current(owner)) return false;
  const controller = owner.controller = new AbortController();
  try { return await readLoverMilestone(id, { signal: controller.signal }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

// 節目の LIME の画面表記（#1668 2-8）。
const LIME_SCREEN = {
  [CH5_LIME_MILESTONES.prep]: { title: "日程が決まった夜", time: "夜" },
  [CH5_LIME_MILESTONES.afterMatch]: { title: "勝負のあと", time: "夜" },
};

/**
 * 節目の LIME を共通の受信箱で読む。第5章で会った相手からだけ届き、スマホを閉じてから保存する。
 * 読み終える前に離れた分は受信箱から外し、次にこのカードへ戻ったときに届け直す（第5章には LIME 一覧の入口が無い）。
 */
async function deliverLime(owner, milestone) {
  const { hasContact } = await import("../daily/spots.js");
  if (!current(owner)) return false;
  const due = chapterFiveLimeDue(state, milestone, DB.lime, hasContact);
  if (!due.length) return true;
  const { deliverLimeMessage, openLime } = await import("../daily/phone.js");
  if (!current(owner)) return false;
  const ids = new Set(due.map(m => m.id));
  state.inbox = state.inbox.filter(item => !ids.has(item.originId || item.id));
  showScreen("none", null);
  hud();
  const items = due.map(deliverLimeMessage);
  const controller = owner.controller = new AbortController();
  try {
    // onRead は本文の既読時（返信前）にも呼ばれる。保存は一組を閉じる時まで待つ。
    await openLime({ story: { ...LIME_SCREEN[milestone], items, sequential: true, signal: controller.signal } });
  } finally {
    owner.state.inbox = owner.state.inbox.filter(item => item.done || !items.includes(item));
    if (owner.controller === controller) owner.controller = null;
  }
  if (!current(owner) || controller.signal.aborted) return false;
  save();
  return true;
}

/** 読了 → 確定 → 保存。確定できなければ（別partの場面など）保存せず false。 */
async function readAndCommit(owner, id, options = {}) {
  const optional = chapterFiveFreeRemaining(state).some(scene => scene.id === id);
  if (!await readScene(owner, id, options)) return false;
  if (!completeChapterFiveScene(state, id)) return false;
  if (optional) awardSceneExp(id);
  if (state.flags._ch5_cleared) {
    awardChapterClearExp();
    // 最終場面は「数日後のtonari」。残る経験をここで精算する。日数・体力は新設しない。
    await presentNight();
    if (!current(owner)) return false;
  }
  save();
  return true;
}

async function renderStage(owner) {
  if (!current(owner)) return;
  if (!await chapterGrowthNight(owner, () => current(owner))) return;
  const progress = chapterFiveProgress(state);
  const returnedFrom = returnForChapterFiveDeadline(state);
  if (progress.part === "prologue") {
    const [scene, ...following] = chapterFivePrologueBatch(progress);
    return renderScene(owner, scene, "", following);
  }
  if (progress.part === "free") {
    if (chapterFiveDeadlineDue(state)) {
      if (!progress.read.ch5_deadline) return renderDeadlineCard(owner, returnedFrom);
      // 旧版で期限の電話を読んだ後に日程を取り消した保存。電話を繰り返さず、当日の勝負へ進む。
      completeChapterFiveScene(state, "ch5_deadline");
      save();
      return renderScheduled(owner);
    }
    if (chapterFiveTimeoutPending(state)) return renderTimeoutCard(owner);
    return chapterFivePrepPending(state) ? renderPrep(owner) : renderFree(owner);
  }
  // 日を決めた夜の途中の保存は、日常ループで翌朝（勝負の日）まで進めてからカードへ。
  if (progress.part === "scheduled" && Number.isInteger(progress.matchDay) && state.day < progress.matchDay) return renderFree(owner);
  if (progress.part === "scheduled") return renderScheduled(owner);
  if (progress.part === "match") return renderMatch(owner);
  if (progress.part === "aftermath") {
    if (!await deliverLime(owner, CH5_LIME_MILESTONES.afterMatch)) return;
    // 勝負のあと・前半は、勝敗（と実際の挙手）に合う台本を読む
    return renderScene(owner, chapterFiveAftermathScene(state), "");
  }
  if (progress.part === "finale") return renderFinale(owner);
  // スタッフロールを流し終えた後、恋人が2人以上なら修羅場と話し直し（IR32）。済んでいれば完了カード。
  if (!chapterFiveCreditsPending(state)) {
    const due = await preparePostEnding(owner);
    if (!current(owner)) return;
    if (due) return renderPostEnding(owner);
    if (progress.tenYears !== undefined) return showResult(owner);
  }
  return renderComplete(owner);
}

/** 読んだ後にその場にいる人へ、心得の盤で灯した授業を相談できる場面（SBD91。灯していなければ何も起きない） */
const LESSON_AFTER_SCENE = Object.freeze({ ch5_doctor_cocreation: "dr_charcoal" });

async function renderScene(owner, scene, dayLabel, following = []) {
  await enterScene(bgUrl(CH5_SCENE_BG[scene.id]));
  if (!current(owner)) return;
  card(owner, "scene", `${dayLabel ? `${dayLabel}・` : ""}${scene.label}`, `${scene.location}で、次の話を読む。`, [
    button(owner, "続きを読む", "continue", async () => {
      for (const next of [scene, ...following]) {
        if (!await readAndCommit(owner, next.id)) return;
      }
      // 勝負のあと、一緒に一台作った博士に相談する
      const teacher = LESSON_AFTER_SCENE[scene.id];
      if (teacher) await consultLessons(teacher, { bg: bgUrl(CH5_SCENE_BG[scene.id]) });
      if (!current(owner)) return;
      await renderStage(owner);
    }, true),
  ], "", scene.id);
}

// 走査の見出し（#2688 A6）
const SCAN_SCENES = Object.freeze({ ch5_opening: { from: "???", to: "挑戦状" }, [CH5_MATCH_SCENES.arrival]: { from: "???", to: "SHISHA-9000" } });

/** スタッフロール前の煙の本数（#2688 A8）。登場カットインのある人のうち出会った人数を使う */
function metPlumeCount() {
  const art = DB.manifest?.introArt || {};
  const order = ["sumi", "naru", "tsumugi", "minto", "adam", "ageha", "mashiro", "ayatori", "hiyori", "samechan", "noor", "sheikh", "dr_charcoal"];
  return order.filter(id => state.met?.[id] && art[id]?.color).length;
}

/** 章内日90日目の朝（#5525）。博士の期限が来たので、勝負の日を確定するまで自由行動には戻さない。 */
async function renderDeadlineCard(owner, returnedFrom) {
  await enterScene(bgUrl(CH5_SCENE_BG.ch5_deadline));
  if (!current(owner)) return;
  const lead = returnedFrom === "dubai" ? "ドバイから東京を経て、店に戻った。"
    : returnedFrom === "tokyo" ? "東京から戻り、荷物を抱えたまま店の鍵を開けた。"
    : "博士の研究所から店に電話がかかってきた。";
  card(owner, "scene", "勝負の日が来た", `${chapterDay(state)}日目の朝。${lead}`, [
    button(owner, "続きを読む", "continue", async () => {
      if (!await readAndCommit(owner, "ch5_deadline")) return;
      await renderStage(owner);
    }, true),
  ], "", "ch5_deadline");
}

/** 先送りを選んだ直後の復帰先。timeout を読むまで自由行動のカードは出さない。 */
async function renderTimeoutCard(owner) {
  await enterScene(bgUrl(CH5_SCENE_BG.ch5_timeout));
  if (!current(owner)) return;
  card(owner, "scene", "日程は先送り", "tonariで、次の話を読む。", [
    button(owner, "続きを読む", "continue", async () => {
      if (!await readAndCommit(owner, "ch5_timeout")) return;
      await renderStage(owner);
    }, true),
  ], "", "ch5_timeout");
}

/** 閉店後の試作（#1666）: 何を試すか → スミさんが吸って返す → 直すか、そのまま覚えるか。 */
async function renderPrep(owner) {
  await enterScene(bgUrl(CH5_SCENE_BG.ch5_free_tonari_practice));
  if (!current(owner)) return;
  const prep = chapterFivePreparation(state);
  if (!prep) {
    if (!canAffordChapterFivePrepTrial(state)) {
      card(owner, "prep", "閉店後の試作", CH5_PREP_TRIAL_STAMINA_NOTE, [
        button(owner, "日常に戻る", "prep-back", () => renderFree(owner), true),
      ]);
      return;
    }
    card(owner, "prep", "閉店後の試作", "ダブルアップル12グラム。今夜は、何を試す？",
      CH5_PREP_TRIALS.map(trial => button(owner, trial.label, `prep-${trial.id}`, async () => {
        if (!await readScene(owner, chapterFivePrepScene("trial", trial.id))) return;
        if (!recordChapterFivePrepTrial(state, trial.id)) return;
        save();
        await renderStage(owner);
      })), "できた一台は、スミさんが吸って返してくれる。");
    return;
  }
  const trial = CH5_PREP_TRIALS.find(entry => entry.id === prep.trial);
  const settle = (adjusted, sceneId) => async () => {
    if (!await readScene(owner, sceneId)) return;
    if (!recordChapterFivePrepAdjustment(state, adjusted)) return;
    save();
    if (chapterFiveCallOpen(state)) toast(CH5_CALL_OPEN_NOTE);
    await renderStage(owner);
  };
  card(owner, "prep", "もう一台か、このままか", `スミさんの返答: ${trial.point}`, [
    button(owner, trial.adjust, "prep-adjust", settle(true, chapterFivePrepScene("adjust", trial.id)), true),
    button(owner, "このまま、手に覚えさせる", "prep-keep", settle(false, chapterFivePrepScene("keep"))),
  ], `試したこと: ${trial.label}`);
}

/**
 * 自由行動（#2033）: 第1・2章と同じ日常ループ（daily/calendar.js）で、地図・日付・昼夜・体力・育成（上限100）。
 * tonari の3場面・閉店後の試作・EDEN・博士への連絡は chapters/ch5-daily.js が行き先に差し込む。
 * 博士と日を決めると翌朝が勝負の日になり、ループが終わってここへ戻る（日程のカードへ）。
 */
async function renderFree(owner) {
  // 打ち上げの有無はここで確定している。初回は日常と並行して読み、読了後の再開では取得しない。
  const [{ runChapterFiveDaily }, party] = await Promise.all([
    import("./ch5-daily.js"), state.flags._ch5_after_party ? null : import("./ch5-party.js"),
  ]);
  if (!current(owner)) return;
  showScreen("none", null);
  playBgm(CH5_DEFAULT_BGM);
  // 帰国後の tonari の打ち上げ（一度だけ。誰の隣に座るか・恋人が2人以上なら修羅場）。中断なら次の入場でやり直す。
  if (party) await party.runAfterParty();
  if (!current(owner)) return;
  const io = { readAndCommit: id => readAndCommit(owner, id, { keepHud: true }), readScene: id => readScene(owner, id, { keepHud: true }),
    readLoverMilestone: id => readLoverMilestoneAt(owner, id) };
  await runChapterFiveDaily(io);
  if (!current(owner)) return;
  hud();
  await renderStage(owner);
}

function startMatch(owner) {
  if (!beginChapterFiveMatch(state)) throw new Error("試合を開始できません");
  awardFinalPreparationExp();
  save();
  return renderStage(owner);
}

async function renderScheduled(owner) {
  const deadline = chapterFiveDeadlineReached(state);
  // 期限の朝に博士と話したら、日程を決めた夜のLIMEや予約の取り消しを挟まず会場へ。読了直後の保存からも同じ経路。
  if (deadline && chapterFiveRead(state, "ch5_deadline")) {
    const { finishDoctorScheduling } = await import("./ch5-daily.js");
    if (!current(owner)) return;
    finishDoctorScheduling();
    return startMatch(owner);
  }
  await enterScene(bgUrl(CH5_SCENE_BG.ch5_schedule_contact));
  if (!current(owner) || !await deliverLime(owner, CH5_LIME_MILESTONES.prep)) return;
  const actions = [
    button(owner, "会場へ行く", "go-venue", async () => {
      // Q15: 会場入りの確認。本文は台本コメントの指定どおり一字も変えない。
      const choice = await modal({ title: "会場へ行く", body: "この先、勝負の終わりまで自由行動に戻れません。会場へ向かいますか", options: [
        { label: "向かう", value: "go", test: test("venue-go"), primary: true },
        { label: "まだ行かない", value: "stay", test: test("venue-stay") },
      ] });
      if (!current(owner)) return;
      // 「まだ行かない」は保留だけ。日程はそのままで、このカードに留まる。
      if (choice === "go") return startMatch(owner);
    }, true),
  ];
  if (!deadline) actions.push(button(owner, "日程を取り消す", "cancel-schedule", async () => {
    if (!await readAndCommit(owner, "ch5_timeout")) return;
    await renderStage(owner);
  }));
  card(owner, "scheduled", "勝負の日程が決まった", "店の休業日。博士との勝負は、その日になった。", actions,
    deadline ? "博士と約束した勝負の日だ。会場へ向かおう。" : "会場へ向かう準備ができたら「会場へ行く」。日程を変えたいときは取り消せる。");
}

async function renderMatch(owner) {
  const key = MATCH_ORDER.find(name => !chapterFiveRead(state, CH5_MATCH_SCENES[name]));
  if (key) {
    const id = CH5_MATCH_SCENES[key];
    const text = MATCH_CARDS[key];
    void preloadBgm(CH5_SCENE_BGM[id] || CH5_DEFAULT_BGM);
    await enterScene(bgUrl(CH5_SCENE_BG[id]));
    if (!current(owner)) return;
    card(owner, "match", text.title, text.description, [
      button(owner, "続きを読む", "continue", async () => {
        // 到着→一杯目→二杯目の前は短い連続場面なので、カードを挟まず続けて読む。各場面の読了ごとに保存する。
        for (const name of MATCH_ORDER) {
          const sceneId = CH5_MATCH_SCENES[name];
          if (chapterFiveRead(state, sceneId)) continue;
          if (name === "firstCup") {
            await playDuel("shisha_9000");
            if (!current(owner)) return;
          }
          if (!await readAndCommit(owner, sceneId)) return;
        }
        await renderStage(owner);
      }, true),
    ], "", id);
    return;
  }
  // 一本目は台本の固定票。二本目だけ実制作し、確定後は保存済みの挙手と結果を表示する。
  const outcome = chapterFiveMatchOutcome(state);
  if (outcome === null) return renderSecondCupReady(owner);
  const sequence = outcome === "win"
    ? [CH5_MATCH_SCENES.win, CH5_MATCH_SCENES.afterglow] : [CH5_MATCH_SCENES.loss];
  const first = sequence.find(id => !chapterFiveRead(state, id)) ?? sequence[0];
  await enterScene(bgUrl(CH5_SCENE_BG[first]));
  if (!current(owner)) return;
  const tally = chapterFiveVoteTally(state);
  const cup = chapterFiveProgress(state).secondCup;
  const cardAction = flavorCardButton({ mix: cup?.mix, event: "EXHIBITION MATCH" });
  card(owner, "match", "二台分の挙手", "同じ観客が、二台とも吸った。合計で決まる。", [
    cardAction,
    button(owner, "結果を聞く", "continue", async () => {
      for (const id of sequence) {
        if (chapterFiveRead(state, id)) continue;
        if (!await readAndCommit(owner, id)) return;
      }
      await renderStage(owner);
    }, true),
  ].filter(Boolean), "", first, [
    tally ? el("div.tournament-result-reason", { text: exhibitionResultReason(tally), dataset: { test: "tournament-result-reason" } }) : null,
    tally ? el("details.tournament-result-details", [el("summary", { text: "挙手の内訳" }), el("p.ch2-contest-note", { text: voteNote(tally) })]) : null,
    craftReviewBlock(cup?.review, test("craft-review")),
  ]);
}

// 挙手の数だけを並べる。審査員の採点表や恋愛の加点は出さない（第5章は観客投票）。
function voteNote(tally) {
  return `一台目 はじめ ${tally.first.hajime}／9000 ${tally.first.machine}　`
    + `二台目 はじめ ${tally.second.hajime}／9000 ${tally.second.machine}　`
    + `合計 はじめ ${tally.total.hajime}／9000 ${tally.total.machine}`;
}

async function renderSecondCupReady(owner) {
  void warmBenchEntry("tournament");
  await enterScene(bgUrl(CH5_SCENE_BG[CH5_MATCH_SCENES.beforeSecond]));
  if (!current(owner)) return;
  const tally = `一台目の挙手は はじめ ${CH5_FIRST_CUP_VOTES.hajime}／9000 ${CH5_FIRST_CUP_VOTES.machine}。`;
  const note = chapterFiveProgress(state).levelAudienceVote === CH5_LEVEL_VOTE_VERSION
    ? "提供から二度の調整まで、適温を保つと有利。途中で外しても、最後に戻せば挽回できる。"
    : "二台目は提供のあと、同じ一台を二度調整する。";
  card(owner, "second-cup", "二台目", "同じダブルアップル12g。今度は、目の前の客を待つ一台を作る。", [
    button(owner, "二台目を作る", "second-cup-start", () => craftSecondCup(owner), true),
  ], tally + note, CH5_MATCH_SCENES.beforeSecond);
}

/** U1 の制作開始境界。入場後、二本目だけ実制作する。U5: セッション途中は保存・工程 rollback しない。 */
async function craftSecondCup(owner) {
  // 途中離脱・再読込では secondCup が null のままなので、二本目の前から丸ごと作り直す。
  playBgm("bgm_ch5_duel");
  const cs = newSession("tournament");
  cs.levelFinal = chapterFiveReducedMastery(chapterFiveProgress(state).levelAudienceVote);
  cs.eventTitle = "EXHIBITION MATCH";
  cs.eventNote = "SHISHA-9000 戦・二台目";
  cs.orderFlavorIds = ["double_apple"]; // 課題はダブルアップル単体。ほかの葉は混ぜない。
  hud();
  openBench(cs, { steps: CRAFT_STEPS });
  await waitBenchReady(cs);
  if (!current(owner)) return;
  for (const step of [stepSetup, stepWater, stepMix, stepPack, runHoles, stepPlace, runHeat, stepSteamTime, runSteamDodge]) {
    await step(cs);
    if (!current(owner)) return;
    if (cs.failed) break;
  }
  // 吸い出しの画面離脱は負けにしない。記録を残さず二本目の前へ戻す。
  if (!cs.failed && await runPull(cs) === false) { if (current(owner)) await renderStage(owner); return; }
  if (!current(owner)) return;
  let served = false;
  if (!cs.failed) {
    // 提供直後のひと口。実配合と提供時の温度から（第1章と同じ部品）。
    if (!await playLines(owner, "ch5_second_cup_served", servedEvaluationLines(cs))) return;
    served = true;
    for (const round of [1, 2]) {
      openBench(cs, { steps: CRAFT_STEPS });
      await waitBenchReady(cs);
      if (!current(owner)) return;
      await runCare(cs, { round });
      if (!current(owner) || cs.failed) break;
    }
  }
  if (!current(owner)) return;
  const failed = !!cs.failed;
  if (!failed) finalize(cs);
  const category = failed ? "failed" : naruTastingCategory(cs);
  // 完成した実績から観客票を一度だけ確定。再表示・再読込では保存済みの secondCup を読む。
  if (!recordChapterFiveSecondCup(state, { total: cs.total, category, failed, review: craftReviewLines(cs), mix: cs.mix })) throw new Error("二本目の記録を確定できません");
  // 報酬表への対応（仮）: 一対一の勝利側は1位、既存の敗北側（同数を含む）は2位相当。挙手・勝敗は変えない。
  const won = chapterFiveMatchOutcome(state) === "win";
  if (won) notifyMastery(gainBattleMastery(state, cs.mix, DB.flavorById), cs.mix);
  awardTournamentExp(won ? 1 : 2, cs);
  save();
  const held = DB.dialogues[CH5_MATCH_SCENES.beforeSecond]?.lines || [];
  const text = failed ? FAILED_LINES[served ? "afterServe" : "beforeServe"]
    : ADJUST_LINES[category] || held.find(line => line.cue === ADJUST_CUE)?.text;
  // 調整の行に続けて、初めて会う客に尋ねる行を台本のまま読む。提供できなかった一台では読まない（先に吸ってもらえない）。
  const newcomer = held.filter(line => line.cue === NEWCOMER_CUE);
  const borrowed = held.filter(line => line.cue === NEWCOMER_TSUMUGI_CUE);
  const greeting = borrowed.length && NEWCOMER_TSUMUGI_SOURCES.some(id => chapterFiveRead(state, id))
    ? [...newcomer.slice(0, -1), ...borrowed] : newcomer;
  const after = [...(text ? [{ speaker: "", face: "", text }] : []),
    ...(failed ? [] : greeting)];
  if (after.length && !await playLines(owner, "ch5_second_cup_adjust", after)) return;
  await renderStage(owner);
}

/** 場面として保存しない短い地の文（制作の合間）を読む。 */
async function playLines(owner, id, lines) {
  if (!current(owner)) return false;
  showScreen("none", null);
  hud();
  await setBg(bgUrl(CH5_SCENE_BG[CH5_MATCH_SCENES.beforeSecond]));
  if (!current(owner)) return false;
  const controller = new AbortController();
  owner.controller = controller;
  try {
    const result = await play({ dialogue_id: id, lines }, { signal: controller.signal });
    return current(owner) && !controller.signal.aborted && !!result && !result.cancelled;
  } finally { if (owner.controller === controller) owner.controller = null; }
}

async function renderFinale(owner) {
  let progress = chapterFiveProgress(state);
  if (!progress.finaleScenes) {
    // 中間は共通の賄い（ending_normal）。恋人がちょうど1人なら、賄いの後にその人の後日談（epilogue_*）を続ける（#517・STK11）。
    // 読み終えたらスタッフロール（renderStaffRoll）。恋人が2人以上なら、その後に修羅場と話し直し（renderPostEnding）。
    const routes = await loadEndingRoutes();
    if (!current(owner)) return;
    const scenes = [...selectStoryEnding(routes, state, chapterFiveEndingContext(routes, state)), routes.ending.salaryman_name];
    if (!beginChapterFiveFinale(state, scenes)) throw new Error("フィナーレを開始できません");
    save();
    progress = chapterFiveProgress(state);
  }
  const scene = { id: progress.finaleScenes[progress.finale], label: "フィナーレ", location: "tonari" };
  await enterScene(bgUrl(CH5_SCENE_BG[scene.id]));
  if (!current(owner)) return;
  card(owner, "scene", scene.label, "物語の締めくくりを読む。", [
    button(owner, "続きを読む", "continue", async () => {
      if (!await readAndCommit(owner, scene.id)) return;
      // 日常の場面の次が名乗りなら、カードを挟まずに続けて読む。確定と保存は場面ごと。
      const following = FINALE_CONTINUES[scene.id];
      const { finaleScenes, finale } = chapterFiveProgress(state);
      if (following && finaleScenes?.[finale] === following && !await readAndCommit(owner, following)) return;
      await renderStage(owner);
    }, true),
  ], "", scene.id);
}

// 終幕を何度も閉じない（全体講評 C9・STK27）: 日常の場面を読み終えたら、同じ日の閉店前として、鉄仮面さんの名乗りまで続けて読む。
// 間で閉じた保存は、名乗りの場面のカードから再開する。
const FINALE_CONTINUES = Object.freeze({ ending_daily_smoke: "ending_salaryman_name" });

/** タイトル画面へ戻る（起動し直してタイトルを出す）。 */
function backToTitle() {
  save();
  location.reload();
}

/** 十年後の差し込み分。既存の後日談と同じく、交際相手がちょうど1人の時だけ返す。 */
function tenYearsExtras(value) {
  const lovers = [...new Set(value?.lovers || [])].filter(id => Object.hasOwn(TEN_YEARS_LOVERS, id));
  if (lovers.length !== 1) return null;
  const entry = TEN_YEARS_LOVERS[lovers[0]];
  const lines = DB.dialogues[entry.dialogue]?.lines;
  if (!lines?.length) return null;
  return entry.afterCue ? { afterCue: { [entry.afterCue]: lines } } : { episode: lines };
}

/** 話し直しがすべて終わってから十年後へ。スタッフロールだけを見直した場合は従来のリザルトへ。 */
async function showResult(owner, { toTitle = true } = {}) {
  hud();
  const progress = chapterFiveProgress(state);
  const tally = chapterFiveVoteTally(state);
  const match = { won: progress.won, tally: tally?.total || null };
  if (progress.tenYears !== undefined) {
    playBgm(STORY_BGM.ending);
    const lines = buildTenYearsLines(DB.dialogues.ending_ten_years.lines, tenYearsExtras(state));
    await playTenYears(lines, {
      start: progress.tenYears, current: () => current(owner),
      bookmark: index => { progress.tenYears = index; save({ quiet: true }); },
    });
    if (!current(owner)) return;
    stopBgm();
    noteTrueEnd();
  }
  while (current(owner)) {
    // 別のクリアデータを読み込んだ場合は、その周回の持ち物で開始すると誤解させない。
    const meta = readCycleMeta();
    const nextCycle = progress.tenYears !== undefined && meta.unlocked && meta.carryPackage?.fromCycleId === state.cycleId
      ? state.cycle + 1 : 0;
    const choice = await playResult(state, { match, nextCycle, next: toTitle ? "タイトルへ" : "もどる" });
    if (!current(owner)) return;
    if (!choice.startCycle) {
      delete progress.tenYears;
      if (toTitle) return backToTitle();
      return renderComplete(owner);
    }
    // タイトルと同じ引き継ぎ選択・上書き確認。取り消しなら読み直さずに選択へ戻る。
    const [{ openNextCycleOptions }, chapter] = await Promise.all([import("../scenes/title.js"), import("./ch1.js")]);
    if (!current(owner)) return;
    const result = await openNextCycleOptions(meta);
    if (result.started) {
      owner.active = false;
      document.body.classList.remove("ch5-intro");
      clearLog();
      stopBgm(0);
      void chapter.startNewGame();
      return;
    }
  }
}

/**
 * フィナーレの後のスタッフロール（#517）。初めて流し終えたら記録し、リザルト（#2902）を見せてタイトルへ戻る。
 * 途中で閉じたら、次に再開したとき完了カードから流し直す（一度も最後まで見ていない端末では飛ばせない）。
 * 見終えた保存からの見直しはいつでも飛ばせて、リザルトの後に完了カードへ戻る。
 */
async function renderStaffRoll(owner) {
  const first = chapterFiveCreditsPending(state);
  hud();
  // 出会った人数に応じて白い煙が一本にまとまり、スタッフロールへ（#2688 A8）。初めて流すときだけ
  if (first) { await sceneMoment("mixedSmoke", metPlumeCount()); if (!current(owner)) return; }
  await playStaffRoll({ ...(first ? {} : { skippable: true }), ...(vnTest.turbo ? { durationMs: 1500 } : {}) });
  if (!current(owner)) return;
  if (!first) return showResult(owner, { toTitle: false });
  if (!recordChapterFiveCredits(state)) throw new Error("スタッフロールの記録を確定できません");
  noteTrueEnd({ justFinished: true }); // タイトルの「つづきから」にクリア後のデータが加わる
  save();
  // 恋人が2人以上なら、タイトルの前にスタッフロールの後の修羅場と話し直し（IR32）。読み終えたらタイトルへ。
  const due = await preparePostEnding(owner);
  if (!current(owner)) return;
  if (due) return renderPostEnding(owner);
  await showResult(owner);
}

/**
 * スタッフロールの後の並びを、まだなら一度だけ決めて保存する（IR32）。読む場面が残っていれば true。
 * この接続より前にスタッフロールまで見終えた保存も、次に開いた時にここで決まる。
 */
async function preparePostEnding(owner) {
  if (chapterFivePostEndingUndecided(state)) {
    const routes = await loadEndingRoutes();
    if (!current(owner)) return false;
    if (!beginChapterFivePostEnding(state, chapterFivePostEndingPlan(routes, state))) {
      throw new Error("スタッフロールの後の場面を決められません");
    }
    save();
  }
  return !!chapterFivePostEndingNext(state);
}

/**
 * スタッフロールの後（IR32）。修羅場（開始→恋人ごとの反応→謝罪→話し直しの決意）は続けて読み、
 * 話し直しは本人が決めた日に一人ずつ、カードから読む。場面ごとに確定・保存するので、途中のLOADは読みかけの場面から。
 * 報酬・経験は付けない。全部読み終えたらタイトルへ（以後の再開は完了カード）。
 */
async function renderPostEnding(owner) {
  const next = chapterFivePostEndingNext(state);
  if (!next) return renderComplete(owner);
  await enterScene(bgUrl(CH5_SCENE_BG[next.id]));
  if (!current(owner)) return;
  const [title, description, note] = next.talk
    ? ["話し直し", next.talk === "noor" ? "ヌールさんが決めた夜、テレビ電話で話す。" : "本人が決めた日に、一人ずつ会って話す。", `${next.index}人目／${next.total}人`]
    : next.id === CH5_POST_ENDING.aftercare
      ? ["閉店後のtonari", "最後の一人と話した夜。店に戻る。", ""]
      : ["後日のtonari", "閉店後のtonariで、次の話を読む。", ""];
  card(owner, "scene", title, description, [
    button(owner, "続きを読む", "continue", async () => {
      // 修羅場（開始・反応・謝罪）の間は、場面をまたいで背景の色を落とす。抜ける時は必ず戻す
      try {
        for (;;) {
          const scene = chapterFivePostEndingNext(state);
          setSceneMood(scene && chapterFivePostEndingTense(scene.id) ? "dread" : "");
          if (!scene || !await readScene(owner, scene.id)) return;
          if (!completeChapterFivePostEnding(state, scene.id)) return;
          save();
          const following = chapterFivePostEndingNext(state);
          if (!following) { setSceneMood(""); return showResult(owner); } // 話し直しまで読み終えたら、締めのリザルトからタイトルへ
          if (following.talk || following.id === CH5_POST_ENDING.aftercare) break; // 場所が変わるので、カードと背景を出し直す
        }
      } finally { setSceneMood(""); }
      await renderStage(owner);
    }, true),
  ], note, next.id);
}

/**
 * スタッフロールまで見終えていれば、真エンドとして周回を解放する（#1228。条件は chapterFiveTrueEndReached）。
 * 初回のスタッフロール直後は、この周回を引き継ぎ元にする。完了カードからの再通知は、同じ周回ならパッケージの
 * 最新化だけで、別の周回のパッケージは巻き戻さない（recordTrueEndForRun）。
 * 記録できなくても締めの表示は止めない（次の完了カードで再通知）。
 * 解放済みなら、タイトルで始められる周回数を返す（それ以外は 0）。
 */
function noteTrueEnd({ justFinished = false } = {}) {
  try {
    if (!chapterFiveTrueEndReached(state)) return 0;
    recordTrueEndForRun(state, { justFinished });
    const meta = readCycleMeta();
    return meta.unlocked && meta.carryPackage ? meta.carryPackage.fromCycle + 1 : 0;
  } catch {
    return 0; // 締めの表示を止めない
  }
}

/**
 * 第五章・完。フィナーレの直後に一度出し、章の伸びをレーダーで見せてからスタッフロールへ進む（Refs #2033）。
 * スタッフロールを流し終えるまではタイトルへ抜ける操作を出さない（初回は飛ばせない）。
 */
function renderComplete(owner) {
  // 見終えた保存を開いたとき・盤を使って戻ったときも通知する（接続前に見終えた保存の解放と、パッケージの最新化）。
  const nextCycle = noteTrueEnd();
  const pending = chapterFiveCreditsPending(state);
  // 章の振り返りを読んでいる間に、終幕の曲を用意する。再訪時は押したときだけ読み込む。
  if (pending) void preloadBgm(STORY_BGM.staffRoll);
  const next = button(owner, pending ? "スタッフロールへ" : "スタッフロールを見る", "complete-credits", () => renderStaffRoll(owner), true);
  const actions = completionActions(owner, button, next, { onTitle: pending ? undefined : backToTitle });
  if (!pending && chapterFiveProgress(state).won) {
    actions.push(button(owner, "十年後の後日談を読む", "ten-years", () => {
      chapterFiveProgress(state).tenYears = 0;
      return showResult(owner);
    }));
  }
  actions.push(...reflectionActions(owner)); // 時間を使わない参拝はスタッフロールの前後どちらでも出す
  card(owner, "complete", "第五章・完", "SHISHA-9000 の勝負は終わった。店の明かりが、いつもの夜に戻っていく。", actions,
    `ここまでが、この物語の終わりです。${nextCycle ? `タイトルの「つづきから」で「クリア後のデータ」を選ぶと、${nextCycle}周目をはじめられます。` : ""}`, "",
    // 他の章と同じ比較。淡い面が第5章のはじめ、明るい面がいま。
    [el("div.end-radar", { dataset: { test: test("growth") } }, [
      chapterGrowthChart(state, 300),
      el("p", { text: "この章で伸びたもの ── 淡い面が章のはじめ、明るい面がいまの自分。" }),
    ])]);
}

function reflectionActions(owner) {
  return canReflect() ? [button(owner, "観音堂に参拝する（時間は進まない）", "reflect", async () => {
    await reflectAtSpot("kannon");
    if (current(owner)) await renderStage(owner);
  })] : [];
}

function renderError(owner, error) {
  card(owner, "error", "第5章を再開できませんでした", "通信と保存地点を確認してください。読み終えた場面から再開できます。", [
    button(owner, "もう一度読み込む", "retry", chapterRetryAction(error, () => state.chapter === 5 ? resumeChapterFive() : beginChapterFive()), true),
    ...chapterRecoveryActions(error, owner, button, chapterFiveProgress),
  ]);
}

