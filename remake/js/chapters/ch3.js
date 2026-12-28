import { runTournamentEve } from "./tournament-eve.js";
import { shareCatSouvenir } from "../daily/tetsuko-souvenirs.js";
// 第3章・東京到着から全国大会前夜までを、場面単位で保存する。
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { ROKURO_PLACE, kilnPiece, workshopOpen } from "../core/rokuro.js";
import { DB, bgUrl, displayName, loadConfessionDialogue, loadDeferredDialogues } from "../core/data.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { el } from "../core/util.js";
import { createChapterActions } from "../core/chapter-actions.js";
import { createChapterMenu } from "../core/chapter-menu.js";
import { chapterRecoveryActions, chapterRetryAction } from "../core/chapter-recovery.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { chapterGrowthNight } from "../core/chapter-growth.js";
import { awardSceneExp, consultLessons, readyLessons } from "../core/growth.js";
import { state, save, timeOfDay } from "../core/state.js";
import { layers, showScreen, setBg, enterScene, chapterTitle, toast, withScenePreparation, withSceneLoading } from "../core/ui.js";
import { chapterTitleEntry } from "../core/chapter-title-art.js";
import { play, hooks } from "../vn/engine.js";
import { playChapterPoem } from "../scenes/chapter-poem.js";
import { stopBgm, playBgm, preloadBgm } from "../core/audio.js";
import { shinkansenRide, sceneMoment } from "../core/scene-motions.js";
import { onDialogueEnter } from "../daily/romance.js";
import { pendingFriendLime, readFriendLime } from "./friend-entry.js";
import { questionVisitDue, playQuestionVisit, finaleAtVisit, playFinale, recordRomanceChoice, bondCondition } from "../daily/bonds.js";
import { CH3_CONFESSION_IDS, confessionAnswer } from "./ch3-romance-entry.js";
import { loverMilestonesDue, prepareLoverMilestones, readLoverMilestone } from "./lover-entry.js";
import { MUKAI_DELIVERY_STEPS, runMukaiDeliveryWork } from "./ch3-deliveries.js";
import { chapterThreeScenes, canAdvanceToChapterThree, advanceToChapterThree, chapterThreeProgress,
  completeChapterThreeScene, chapterThreeFreeTime, completeChapterThreeFreeTime,
  chapterThreePrepPending, departChapterThree, chapterThreeDaily } from "./ch3-progress.js";
import { CH3_PREP_SCENES, chapterThreePrepEvents } from "./ch3-prep.js";
import { CH3_SERVICE_IDS, chapterThreeWorkDialogue, recordChapterThreeWorkChoice,
  runChapterThreeService } from "./ch3-work-progress.js";
import { syncTokyoVisits, dueTokyoVisit, completeTokyoVisitAction, visitContacts, playerRegion } from "../core/tokyo-visits.js";

import { createChapterThreeWayfinding } from "./ch3-wayfinding.js";
import { availableChapterThreeTrials } from "./ch3-trial-progress.js";
import { openShop } from "../daily/shop.js";
import { canReflect, reflectAt } from "../daily/reflection.js";
import { chapterThreeGymAvailability, visitChapterThreeGym, restChapterThreeFreeTime } from "./ch3-activities.js";
import { djNightChoices } from "../minigames/dj.js";
import { chapterThreeOutings, visitChapterThreeOuting } from "./ch3-outings.js";
import { outingCounts } from "./ch3-outing-progress.js";
import { readDialogues, loadStoryRoutes } from "../core/chapter-data.js";
import { CH3_STORY_DIALOGUE_FILES, EVENING_WINDOW, availableOptionalScenes, commitOptionalRead,
  selectChapterThreeEvening, eveningRecord } from "./ch3-story-wiring.js";
import { createChapterCard } from "../core/chapter-card.js";

const FILES = {
  ch3_prologue: ["ch3_childhood_opening", "ch3_ayatori_research", "ch3_train_arrival"],
  ch3_main: ["ch3_opening", "ch3_registration", "ch3_individuality_doubt", "ch3_tokyo_shop_gap", "ch3_abyss_recovery",
    "ch3_naru_contact_before_tournament", "ch3_naru_work", "ch3_strategy", "ch3_tournament_eve"],
  ch3_double_apple: ["ch3_mukai_arrival", "ch3_double_apple_incident", "ch3_rest_before_recovery",
    "ch3_daily_cup_1", "ch3_work_without_taste", "ch3_taste_return"],
  ch3_mukai: ["ch3_mukai_intro"],
  ch3_deliveries: MUKAI_DELIVERY_STEPS.filter(step => step.id !== "ch3_mukai_intro").map(step => step.id),
  ch3_rivals: ["ch3_ayatori_first", ...CH3_SERVICE_IDS, "ch3_ayatori_advice", "ch3_steve_low_heat"],
  ch3_volk: ["ch3_volk_first"],
  // 出発前の準備3日と出発の朝（VOL02）。旧行程の保存も、章頭の回想の前に列車の4行（ch3_train_departure）を読む。
  ch3_departure: CH3_PREP_SCENES,
};
// 任意8場面・前夜デート・前夜の修羅場未遂（#1176 GAP 3-B）。既存ファイルの配列へ足し、新しいファイルはそのまま加える。
for (const [file, ids] of Object.entries(CH3_STORY_DIALOGUE_FILES)) {
  if (file !== "confession") FILES[file] = [...(FILES[file] || []), ...ids];
}

let session = null;
const current = owner => session === owner && owner.active && owner.state === state;
const test = name => `ch3-intro-${name}`;

const { button, perform } = createChapterActions({ card: true, current, test, logName: "[ch3 intro]", renderError });

function menuButton(owner) {
  return el("button.btn", { type: "button", text: "MENU", dataset: { test: test("menu") },
    onclick: () => openMenu(owner) });
}

const openMenu = createChapterMenu({
  current, test, title: "東京編 MENU",
  rulesAvailable: () => true, rulesLabel: "大会の規則",
});

function hud(owner, visible = false) {
  layers.hud.replaceChildren(...(visible ? [el("div.ch2-tournament-vn-menu", [menuButton(owner)])] : []));
  layers.hud.classList.toggle("show", visible);
}

function footerActions(owner, name) {
  if (!["scene", "free", "ready"].includes(name)) return [];
  const actions = [];
  if (name !== "scene") {
    actions.push(button(owner, name === "free" && freeTimeChoices(state).length
      ? "東京の地図で行き先を選ぶ" : "東京の地図", "map", () => openTokyoMap(owner), name === "free"));
  }
  actions.push(
    button(owner, "東京の店で葉を買う", "shop", async () => {
      await openShop({ branch: "tokyo" });
      if (current(owner)) await renderStage(owner);
    }),
    button(owner, "LIME・地元との連絡", "lime", async () => {
      const social = await withSceneLoading(import("./ch3-social.js"), "LIMEを準備しています…");
      if (!current(owner)) return;
      const controller = owner.controller = new AbortController();
      try { await social.openTokyoLime({ signal: controller.signal }); }
      finally { if (owner.controller === controller) owner.controller = null; }
      if (current(owner)) await renderStage(owner);
    }),
  );
  return actions;
}

const card = createChapterCard({ hud, screen: "ch3-intro", test, heading: "第三章 ／ 嘘つきたちの夜", menuButton,
  chapterClear: false, footerActions,
  beforeNote: (sceneId, root) => sceneId ? createChapterThreeWayfinding(state, chapterThreeScenes(state), sceneId, root) : null });

/** 章の台本は必要な場面をすべて確認してから DB に公開する。 */
async function loadIntroDialogues() {
  await loadStoryRoutes();
  const groups = await Promise.all(Object.entries(FILES).map(async ([file, ids]) => {
    if (file !== "hiyori") return [ids, await readDialogues(file, ids)];
    // 夜の通話だけ切り出すと、タイトルで先読みしない環境では出発前のtonariで
    // ピーチ・約束・絆の判定に使うルートが空になる。同じ台本の取得と登録を共有する。
    const { dialogues } = await loadDeferredDialogues();
    for (const id of ids) {
      if (!dialogues[id]?.lines?.length) throw new Error(`${file}: 台本が不足しています ${id}`);
    }
    return [ids, dialogues];
  }));
  for (const [ids, dialogues] of groups) {
    Object.assign(DB.dialogues, Object.fromEntries(ids.map(id => [id, dialogues[id]])));
  }
}

// VNの名乗りと初登場カットインは読了前に書かれる。未完時はこの場面で名乗る人物の
// identityだけ戻し、選択・好感度など別の成果には触れない。
function meetingCheckpoint(dialogue) {
  const metIds = new Set(), introIds = new Set();
  const collect = lines => {
    for (const line of lines || []) {
      const id = /^_met_(.+)$/.exec(line.flag || "")?.[1];
      if (line.type === "set_flag" && id) { metIds.add(id); introIds.add(id); }
      if (typeof line.speaker === "string" && line.speaker) introIds.add(line.speaker);
      if (typeof line.portrait === "string" && line.portrait) introIds.add(line.portrait);
      if (line.type === "intro" && line.char_id) introIds.add(line.char_id);
    }
  };
  collect(dialogue.lines);
  for (const lines of Object.values(dialogue.branches || {})) collect(lines);
  const metNames = [...metIds], introNames = [...introIds];
  const trackedFlag = key => metNames.some(id => key === `_met_${id}`)
    || introNames.some(id => key === `_intro_${id}` || key.startsWith(`_intro_${id}_`));
  const met = Object.fromEntries([...metIds].filter(id => Object.hasOwn(state.met, id)).map(id => [id, state.met[id]]));
  const flags = Object.fromEntries(Object.entries(state.flags).filter(([key]) => trackedFlag(key)));
  return () => {
    for (const id of metIds) {
      if (Object.hasOwn(met, id)) state.met[id] = met[id];
      else delete state.met[id];
    }
    for (const key of Object.keys(state.flags)) if (trackedFlag(key)) delete state.flags[key];
    Object.assign(state.flags, flags);
  };
}

export function beginChapterThree() {
  if (!canAdvanceToChapterThree(state)) return false;
  return openChapter(true);
}

async function loadTournament() {
  const [mod] = await withSceneLoading(Promise.all([
    import("./ch3-tournament.js"), withMinigameStyles("tournament"),
  ]), "全国大会を準備しています…");
  return mod;
}

export async function resumeChapterThree() {
  if (state?.chapter !== 3) return false;
  if (state.flags?._ch3_tournament_won || state.flags?._ch3_aftermath || state.flags?._ch3_cleared) {
    await (await import("./ch3-aftermath.js")).runChapterThreeAftermath();
    return true;
  }
  let tournament = false;
  try {
    tournament = state.flags?._ch3_tournament && chapterThreeProgress(state).stage === chapterThreeScenes(state).length;
  } catch (error) {
    if (!(error instanceof ChapterSaveError)) throw error;
    return openChapter(false, error);
  }
  if (tournament) {
    const owner = state;
    const mod = await loadTournament();
    if (state !== owner) return false;
    await mod.runChapterThreeTournament();
    return true;
  }
  return openChapter(false);
}

async function openChapter(advance, resumeError) {
  if (session) { session.active = false; session.controller?.abort(); session.rollbackMeeting?.(); }
  const owner = session = { state, growthDay: state.day, active: true, busy: false, menuBusy: false, controller: null, rollbackMeeting: null };
  document.body.classList.remove("ch2-city", "ch2-main", "ch2-tournament");
  document.body.classList.add("ch3-intro");
  hud(owner);
  showScreen("ch3-loading", null);
  window.addEventListener("pagehide", () => { owner.active = false; owner.controller?.abort(); owner.rollbackMeeting?.(); }, { once: true });
  await perform(owner, async () => {
    if (resumeError) throw resumeError;
    // 台本不足のまま第2章のクリアセーブを進めない。
    void preloadBgm("tonari");
    await withSceneLoading(Promise.all([loadIntroDialogues(), withMinigameStyles("ch3")]), "東京の場面を準備しています…");
    if (!current(owner)) return;
    if (advance) {
      if (!advanceToChapterThree(state)) return;
      stopBgm();
      void preloadBgm("tonari"); // 前章で同じ曲が鳴っていた場合も、停止後に次の再生へ備える。
      save();
    }
    if (!current(owner)) return;
    const progress = chapterThreeProgress(state);
    // 出発前の準備期間がある保存（新規に第3章へ入った保存。VOL02）は、章頭から出発までを renderPrep で。
    if (chapterThreePrepPending(state)) {
      await renderPrep(owner);
      return;
    }
    if (progress.prologueStep !== undefined && progress.prologueStep < 4) {
      await renderPrologue(owner);
      return;
    }
    playBgm("tonari");
    if (!progress.titleSeen) {
      await setBg(bgUrl("bg_tokyo_station_day"), { instant: true });
      if (!current(owner)) return;
      if (!await playChapterPoem(3, { owner, current })) return; // 章タイトルの前の巻頭ポエム
      await chapterTitle(chapterTitleEntry(3)); // 登録済みの章題（第4・5章と同じ・#2688 F6）
      if (!current(owner)) return;
      progress.titleSeen = true;
      save();
    }
    await renderStage(owner);
  });
}

/** 公園の回想 → 現在（洞吹の調べもの）。灰色になった回想が煙のにじみでほどける間に背景を替える（#2688 A3・TMG60） */
const leavesToPresent = () => sceneMoment("leafWave", () => setBg(bgUrl("bg_ch3_saku_video"), { instant: true }));

async function readPrologue(owner, id, bg, ride = null) {
  if (ride) await ride();
  else await enterScene(bg ? bgUrl(bg) : null);
  if (!current(owner)) return false;
  showScreen("none", null);
  hud(owner);
  const controller = owner.controller = new AbortController();
  try {
    const result = await play(DB.dialogues[id], { signal: controller.signal });
    return current(owner) && !!result && !result.cancelled;
  } finally {
    if (owner.controller === controller) owner.controller = null;
  }
}

async function renderPrologue(owner) {
  if (!current(owner)) return;
  const progress = chapterThreeProgress(state);
  const fromChildhood = progress.prologueStep === 0; // この流れで公園の回想を読んだときだけ、現在へ戻る落ち葉の波
  if (progress.prologueStep === 0) {
    // 旧行程は東京へ向かう列車の中から始まる（列車の4行は ch3_departure.json へ移した）。
    if (!await readPrologue(owner, "ch3_train_departure", null)) return;
    if (!await readPrologue(owner, "ch3_childhood_opening", null)) return;
    progress.prologueStep = 1;
    save();
  }
  if (progress.prologueStep === 1) {
    // 色の抜けた公園の回想が煙のにじみでほどけて現在へ（#2688 A3・TMG60）
    if (!await readPrologue(owner, "ch3_ayatori_research", "bg_ch3_saku_video", fromChildhood ? leavesToPresent : null)) return;
    progress.prologueStep = 2;
    save();
  }
  if (progress.prologueStep === 2) {
    if (!await playChapterPoem(3, { owner, current })) return; // 章タイトルの前の巻頭ポエム
    await chapterTitle(chapterTitleEntry(3)); // 登録済みの章題（第4・5章と同じ・#2688 F6）
    if (!current(owner)) return;
    progress.titleSeen = true;
    progress.prologueStep = 3;
    save();
  }
  if (progress.prologueStep === 3) {
    playBgm("tonari");
    // 地元→東京の往路。車窓が覆っている間に新幹線到着時の背景へ替える（#1059）。
    const ride = () => shinkansenRide(async () => { await setBg(bgUrl("bg_ch3_train_arrival"), { instant: true }); },
      { from: "home", to: "tokyo" });
    if (!await readPrologue(owner, "ch3_train_arrival", "bg_ch3_train_arrival", ride)) return;
    progress.prologueStep = 4;
    save();
  }
  await renderStage(owner);
}

/**
 * 出発前の準備3日（VOL02）: 章頭の回想 → 洞吹の調べもの → 章題 → 準備1日目の朝のtonari →
 * 地元・柚ヶ谷の日常ループ3日（最後の日の昼に耳鼻科、夜に出発前夜）→ 出発の朝の新幹線 → 東京DAY1。
 * 進み具合は flags._ch3_prep.step（0〜6）。各段は読み終えた時だけ進め、中断・LOADは同じ段から。
 */
async function renderPrep(owner) {
  if (!current(owner)) return;
  const prep = state.flags._ch3_prep;
  const progress = chapterThreeProgress(state);
  const fromChildhood = prep.step === 0; // この流れで公園の回想を読んだときだけ、現在へ戻る落ち葉の波
  if (prep.step === 0) {
    if (!await readPrologue(owner, "ch3_childhood_opening", null)) return;
    prep.step = 1;
    save();
  }
  if (prep.step === 1) {
    // 色の抜けた公園の回想が煙のにじみでほどけて現在へ（#2688 A3・TMG60）
    if (!await readPrologue(owner, "ch3_ayatori_research", "bg_ch3_saku_video", fromChildhood ? leavesToPresent : null)) return;
    prep.step = 2;
    save();
  }
  if (prep.step === 2) {
    if (!await playChapterPoem(3, { owner, current })) return; // 章タイトルの前の巻頭ポエム
    await chapterTitle(chapterTitleEntry(3)); // 登録済みの章題（第4・5章と同じ・#2688 F6）
    if (!current(owner)) return;
    progress.titleSeen = true;
    prep.step = 3;
    save();
  }
  if (prep.step === 3) {
    playBgm("tonari");
    if (!await readPrologue(owner, "ch3_prep_opening", "bg_tonari_inside_day")) return;
    prep.step = 4;
    save();
  }
  if (prep.step === 4) {
    const { runDeparturePrep, departureMorningReached } = await withSceneLoading(import("./departure-prep.js"),
      "地元の地図を準備しています…");
    if (!current(owner)) return;
    showScreen("none", null);
    await runDeparturePrep({ destination: "東京", ...chapterThreePrepEvents(prep) });
    // 出発の朝まで来た時だけ先へ。LOAD・タイトルへ戻った場合はここで止める。
    if (!current(owner) || !departureMorningReached(state)) return;
    hud(owner);
    prep.step = 5;
    save();
  }
  if (prep.step === 5) {
    stopBgm();
    void preloadBgm("tonari");
    if (!await readPrologue(owner, "ch3_train_departure", "bg_ch3_train_arrival")) return;
    prep.step = 6;
    save();
  }
  if (prep.step === 6) {
    playBgm("tonari");
    // 地元→東京の往路。車窓が覆っている間に新幹線到着時の背景へ替える（#1059）。
    const ride = () => shinkansenRide(async () => { await setBg(bgUrl("bg_ch3_train_arrival"), { instant: true }); },
      { from: "home", to: "tokyo" });
    if (!await readPrologue(owner, "ch3_train_arrival", "bg_ch3_train_arrival", ride)) return;
    if (!departChapterThree(state)) throw new Error("東京へ出発できません");
    save();
  }
  await renderStage(owner);
}

async function readScene(owner, scene) {
  if (scene.id !== "ch3_ayatori_mukai_visit") return readDialogueScene(owner, scene);
  const { adjustChapterThreeService } = await import("./ch3-service.js");
  if (!current(owner)) return false;
  return runChapterThreeService(owner.state, {
    read: id => readDialogueScene(owner, { ...scene, id }),
    adjust: () => adjustChapterThreeService({ isCurrent: () => current(owner) }),
    save, isCurrent: () => current(owner),
  });
}

async function readDialogueScene(owner, scene) {
  if (!current(owner)) return false;
  if (scene.file === "confession") {
    try { await withSceneLoading(loadConfessionDialogue(), "告白の場面を準備しています…"); } catch {
      if (current(owner)) toast("会話を読み込めませんでした。もう一度お試しください");
      return false;
    }
    if (!current(owner)) return false;
    for (const id of CH3_STORY_DIALOGUE_FILES.confession) {
      if (!DB.dialogues[id]?.lines?.length) throw new Error(`台本がありません: ${id}`);
    }
  }
  const original = DB.dialogues[scene.id];
  const source = original && chapterThreeWorkDialogue(state, original);
  if (!source) throw new Error(`台本がありません: ${scene.id}`);
  // 旧台本に仮置きされた tonari 等の metadata.bg は、東京の場面へ持ち込まない。
  const dialogue = { ...source, metadata: { ...source.metadata, bg: "" } };
  const restoreMeeting = meetingCheckpoint(dialogue);
  const background = bgUrl(scene.bg, source.bgTime ?? timeOfDay());
  // 行き先を決めた時点で前のカードを外し、背景待ちを同じ自由時間と誤認させない（背景は標準の幕で替える）。
  showScreen("none", null);
  hud(owner);
  await withScenePreparation(setBg(background));
  if (!current(owner)) return false;
  // 名乗りの制御行などは読了時のcheckpointまで未確定。会話中の保存を避ける。
  hud(owner);
  const controller = new AbortController();
  owner.controller = controller;
  const startStage = state.flags?._ch3_intro?.stage;
  let finished = false, restored = false;
  const rollbackMeeting = () => {
    if (restored || finished || owner.state !== state || state.flags?._ch3_intro?.stage !== startStage) return;
    restoreMeeting();
    restored = true;
  };
  owner.rollbackMeeting = rollbackMeeting;
  let strategyChoice = null;
  const selected = {};
  const previousOnChoice = hooks.onChoice;
  const choiceHook = (...args) => {
    previousOnChoice?.(...args);
    if (args[0] === scene.id) selected[args[1]] = args[2];
    if (args[0] === "ch3_strategy" && args[1] === "ch3_strategy_choice") strategyChoice = args[2];
  };
  hooks.onChoice = choiceHook;
  try {
    const result = await play(dialogue, { signal: controller.signal, ...(scene.cast?.length ? { cast: scene.cast } : {}) });
    finished = current(owner) && !controller.signal.aborted && !!result && !result.cancelled;
    if (finished && strategyChoice) state.flags._ch3_strategy = strategyChoice;
    if (finished) recordChapterThreeWorkChoice(state, scene.id, selected);
    // 告白の返事（#1930）。第3章から読み込んだ保存では hooks.onEnter が無いことがあるため、読了後に入った返事で確定する。
    if (finished) for (const id of CH3_CONFESSION_IDS) {
      const answer = confessionAnswer(result.visited, id);
      if (answer) onDialogueEnter(answer, DB.dialogues[answer]);
    }
    return finished;
  } finally {
    if (choiceHook && hooks.onChoice === choiceHook) hooks.onChoice = previousOnChoice;
    if (owner.controller === controller) owner.controller = null;
    rollbackMeeting();
    if (owner.rollbackMeeting === rollbackMeeting) owner.rollbackMeeting = null;
  }
}

async function renderStage(owner) {
  if (!current(owner)) return;
  syncTokyoVisits(state);
  const progress = chapterThreeProgress(state);
  // 東京も日常ループで遊ぶ行程（版3・VOL03）は、大会の朝（DAY14）まで日常ループ。以後は今までの大会の朝のカード。
  if (chapterThreeDaily(state) && state.day < progress.startDay + 13) { await renderTokyoDaily(owner); return; }
  const scene = chapterThreeScenes(state)[progress.stage];
  const free = chapterThreeFreeTime(state);
  if ((scene || free) && !await chapterGrowthNight(owner, () => current(owner))) return;
  if (free) { await renderFreeTime(owner, free); return; }
  if (!scene) {
    // 前夜の自由時間を通らなかった夜（約束がない・休んだ）は、ここで一度だけ「過ごさなかった」と確定する。
    if (!state.flags._ch3_evening && !await settleEveningAtReady(owner)) return;
    if (!current(owner)) return;
    if (!await chapterGrowthNight(owner, () => current(owner), { evePlace: "tokyo_shrine" })) return;
    card(owner, "ready", "全国大会の朝", "洞吹、スティーブ、ヴォルクと同じ舞台へ。手順と、昨日決めた一台を確かめる。", [
      button(owner, "HAZE: NATIONAL TOKYOへ", "tournament", async () => {
        const mod = await loadTournament();
        if (current(owner)) await mod.runChapterThreeTournament();
      }, true),
    ], "全員20gで制作し、提供後の45分間に3回調整します。");
    return;
  }
  if (scene.id === "ch3_opening" && state.flags._ch3_opening_read) {
    await withScenePreparation(enterScene(bgUrl(TOURNAMENT_VENUE_BG[3])));
    if (!current(owner)) return;
    card(owner, "scene", "DAY 1・全国大会の参加登録", "東京駅から会場へ。受付で出場手続きを済ませ、競技規則を受け取る。", [
      button(owner, state.flags._ch3_rules_read ? "mukaiへ向かう"
        : state.flags._ch3_registration_read ? "競技規則を確認する" : "参加登録をする", "continue", async () => {
        if (!state.flags._ch3_registration_read) {
          if (!await readScene(owner, { id: "ch3_registration", bg: TOURNAMENT_VENUE_BG[3] })) return;
          state.flags._ch3_registration_read = true;
          save();
        }
        if (!state.flags._ch3_rules_read) {
          await (await import("../scenes/rule-sheet.js")).openRuleSheet();
          if (!current(owner)) return;
          state.flags._ch3_rules_read = true;
          save();
        }
        if (!completeChapterThreeScene(state, "ch3_opening")) return;
        save();
        await renderStage(owner);
      }, true),
    ], "受付で受け取った規則は、あとからMENUでも読み返せる。", "ch3_registration");
    return;
  }
  const background = bgUrl(scene.bg, timeOfDay());
  await withScenePreparation(enterScene(background));
  if (!current(owner)) return;
  await prepareLoverMilestones(["mashiro"]);
  if (!current(owner)) return;
  card(owner, "scene", `DAY ${scene.day}・${scene.label}`, `${scene.location}へ向かう。`, [
    button(owner, "続きを読む", "continue", async () => {
      if (scene.id === "ch3_mukai_intro") {
        if (!await runMukaiDeliveryWork(owner.state, { read: step => readScene(owner, step), save,
          isCurrent: () => current(owner) })) {
          if (current(owner)) await renderStage(owner);
          return;
        }
      } else if (!await readScene(owner, scene)) return;
      if (scene.id === "ch3_opening") {
        state.flags._ch3_opening_read = true;
        save();
        await renderStage(owner);
        return;
      }
      if (scene.id === "ch3_tournament_eve" && !await runTournamentEve()) return;
      if (!completeChapterThreeScene(state, scene.id)) return;
      save();
      await renderStage(owner);
    }, true),
    ...trialActions(owner),
    ...bondActions(owner),
    ...friendActions(owner),
    ...await optionalActions(owner),
  ], scene.id === "ch3_ayatori_advice" ? "煙幕を初めて訪ねた日から、数日が過ぎた。" : "", scene.id);
}

/** 東京の14日（版3）。日常ループの地図・本筋・寄り道は chapters/ch3-tokyo-daily.js。大会の朝に戻る。 */
async function renderTokyoDaily(owner) {
  const tokyo = await withSceneLoading(import("./ch3-tokyo-daily.js"), "東京の地図を準備しています…");
  if (!current(owner)) return;
  showScreen("none", null);
  await tokyo.runChapterThreeTokyo({
    readScene: scene => readScene(owner, scene),
    openRuleSheet: async () => (await import("../scenes/rule-sheet.js")).openRuleSheet(),
  });
  if (!current(owner) || state.day < tokyo.tokyoTournamentDay(state)) return;
  hud(owner);
  await renderStage(owner);
}

/**
 * 任意場面の入口は、毎日必ず出る場面カードに置く。自由時間のカードは約束かジム会員の時だけ開く
 * ため、そこに置くと任意場面の多くに届かない。読んでも自由時間ウィンドウは消費しない（仮置き。
 * 差し替えは ch3-story-wiring.js の commitOptionalRead だけ）。
 */
async function optionalActions(owner) {
  const scenes = availableOptionalScenes(await loadStoryRoutes(), state);
  const count = scenes.length + readyVolkLessons().length;
  return count ? [button(owner, `寄り道をする（${count}）`, "optional-open", () => renderOptional(owner))] : [];
}

function readyVolkLessons() {
  const first = chapterThreeScenes(state).findIndex(scene => scene.id === "ch3_volk_first");
  const known = state.met?.volk || state.flags?._met_volk || (state.affinity?.volk || 0) > 0;
  return first >= 0 && state.flags?._ch3_intro?.stage > first && known ? readyLessons("volk") : [];
}

async function consultVolk(owner) {
  if (!current(owner) || !readyVolkLessons().length) return;
  const background = bgUrl("bg_volk_shop", timeOfDay());
  showScreen("none", null); hud(owner);
  await withScenePreparation(setBg(background));
  if (!current(owner)) return;
  const controller = owner.controller = new AbortController();
  try { await consultLessons("volk", { bg: background, signal: controller.signal }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

/**
 * 友人になった相手からのたまのLIME（#2022）。文面と間隔は daily/bonds.js（第1・2章と同じ）。
 * 東京で一緒に働くましろは、会えているので送ってこない。本筋の予定は進めない。
 */
function friendActions(owner) {
  if (!pendingFriendLime({ exclude: ["mashiro"] }).length) return [];
  return [button(owner, "友人・知り合いのLIMEを読む", "friend-lime", async () => {
    showScreen("none", null);
    hud(owner);
    await readFriendLime({ exclude: ["mashiro"] });
    if (current(owner)) await renderStage(owner);
  })];
}

/**
 * 回復後の試作（#1654）。洞吹・スティーブの場面を読んだあと、大会前の場面カードに一度ずつ出す。
 * 寄り道と同じく本筋の予定は進めない。完了と講評の既読は ch3-trials.js が保存する。
 */
function trialActions(owner) {
  const trials = availableChapterThreeTrials(state);
  return trials.length ? [button(owner, `mukaiで試作する（${trials.length}）`, "trial-open", () => renderTrials(owner))] : [];
}

/**
 * ましろの♥3の質問と締めくくり（#2022）。条件は第1章と同じ daily/bonds.js（質問は練習の後・♥3、締めくくりは
 * 寄り道の全段階と質問の後・♥5）。寄り道と同じく本筋の予定は進めず、既読・回答・贈り物は bonds.js が保存する。
 */
function bondActions(owner) {
  // 恋人になった後は、同じ入口で恋人の節目（#2024）。ましろは東京在住なので、会いに行ける。
  if (loverMilestonesDue(["mashiro"]).length) return [button(owner, "ましろと過ごす（恋人）", "bond-lover", async () => {
    await readLoverMilestoneAt(owner, "mashiro");
    if (current(owner)) await renderStage(owner);
  })];
  const kind = questionVisitDue("mashiro") ? "question" : finaleAtVisit("mashiro") ? "finale" : null;
  return [
    ...kind ? [button(owner, kind === "question" ? "ましろと話す（mukai）" : "ましろに呼ばれる（mukai）",
      `bond-${kind}`, () => readBond(owner, kind))] : [],
    // 洞吹・スティーブ・ヴォルクの締めくくり（#2028）。条件は daily/bonds.js（LIME交換の寄り道と、答えを返す／タイマーを借りる外出・
    // 鉄の煙の四度目の後・♥5）。
    // 友情の着地だけ。版3の東京は日常ループの店（ch3-tokyo-daily.js）から読むので、ここは旧行程の保存のため。
    ...finaleAtVisit("ayatori") ? [button(owner, "洞吹に呼ばれる（煙幕）", "bond-ayatori-finale",
      () => readBond(owner, "finale", "ayatori"))] : [],
    ...finaleAtVisit("steve") ? [button(owner, "スティーブに呼ばれる（Smoke & Glory）", "bond-steve-finale",
      () => readBond(owner, "finale", "steve"))] : [],
    ...finaleAtVisit("volk") ? [button(owner, "ヴォルクに呼ばれる（鉄の煙）", "bond-volk-finale",
      () => readBond(owner, "finale", "volk"))] : [],
  ];
}

async function readBond(owner, kind, id = "mashiro") {
  if (!current(owner)) return;
  const background = bgUrl({ ayatori: "bg_yohaku_shop", steve: "bg_steve_shop", volk: "bg_volk_shop" }[id] || "bg_mukai_shop", timeOfDay());
  showScreen("none", null);
  hud(owner);
  await withScenePreparation(setBg(background));
  if (!current(owner)) return;
  const controller = owner.controller = new AbortController();
  // 第3章から読み込んだ保存でも、恋愛／友情の実回答と lover・romance_open の分岐を読めるようにする。
  const previousChoice = hooks.onChoice, previousCondition = hooks.evalCondition;
  const choiceHook = (...args) => { previousChoice ? previousChoice(...args) : recordRomanceChoice(args[5], args[4]); };
  const conditionHook = line => previousCondition?.(line) ?? bondCondition(line);
  hooks.onChoice = choiceHook;
  hooks.evalCondition = conditionHook;
  try {
    const options = { bg: background, signal: controller.signal };
    if (kind === "question") await playQuestionVisit("mashiro", options);
    else if (finaleAtVisit(id)) await playFinale(id, options);
  } finally {
    if (hooks.onChoice === choiceHook) hooks.onChoice = previousChoice;
    if (hooks.evalCondition === conditionHook) hooks.evalCondition = previousCondition;
    if (owner.controller === controller) owner.controller = null;
  }
  if (current(owner)) await renderStage(owner);
}

async function renderTrials(owner) {
  if (!current(owner)) return;
  const trials = availableChapterThreeTrials(state);
  if (!trials.length) { await renderStage(owner); return; }
  await withScenePreparation(enterScene(bgUrl("bg_mukai_shop", timeOfDay())));
  if (!current(owner)) return;
  card(owner, "trial", "mukaiの作業台", "聞いたことを、自分の一台で確かめる。作っても、予定は進まない。", [
    ...trials.map(trial => button(owner, trial.label, `trial-${trial.id}`, () => runTrial(owner, trial.id))),
    button(owner, "戻る", "trial-back", () => renderStage(owner)),
  ], "ましろと客席の反応まで見て、一度ずつ試せる。");
}

async function runTrial(owner, id) {
  const trials = await withSceneLoading(import("./ch3-trials.js"), "作業台を準備しています…");
  if (!current(owner)) return;
  const controller = owner.controller = new AbortController();
  try { await trials.runChapterThreeTrial(id, { signal: controller.signal, isCurrent: () => current(owner) }); }
  finally { if (owner.controller === controller) owner.controller = null; }
  if (current(owner)) await renderStage(owner);
}

async function renderOptional(owner) {
  if (!current(owner)) return;
  const scenes = availableOptionalScenes(await loadStoryRoutes(), state);
  const lessons = readyVolkLessons();
  if (!scenes.length && !lessons.length) { await renderStage(owner); return; }
  card(owner, "optional", "寄り道", "本筋の合間に、立ち寄れる場面がある。読んでも、予定は進まない。", [
    ...scenes.map(scene => button(owner, `${scene.label}（${scene.location}）`, `optional-${scene.id}`,
      () => readOptional(owner, scene.id))),
    ...lessons.map(lesson => button(owner, `鉄の煙でヴォルクに相談する（${lesson.name}）`, "lesson-volk", async () => {
      await consultVolk(owner);
      if (current(owner)) await renderStage(owner);
    })),
    button(owner, "戻る", "optional-back", () => renderStage(owner)),
  ], "読んだ場面は、あとから読み返せません。");
}

async function readOptional(owner, id) {
  // 押した時点で条件を引き直す。古い画面・二重クリックで再読や条件外の場面を読まない。
  const scene = availableOptionalScenes(await loadStoryRoutes(), state).find(item => item.id === id);
  if (scene && !await readScene(owner, scene)) return;
  if (scene) {
    commitOptionalRead(state, id);
    awardSceneExp(id);
    save();
    // 既存の「鉄の煙」への段階訪問。配達や初来店を前倒しせず、その場で授業を相談する。
    if (current(owner) && scene.location === "鉄の煙" && scene.met?.includes("volk")) {
      await consultVolk(owner);
    }
  }
  await renderStage(owner);
}

/** 前夜の再生と確定。ウィンドウを通る場合は訪問の完了・自由時間の消費も同じ一回で行う。 */
async function playEvening(owner, result, { plan = null, window = null, definitions = null } = {}) {
  for (const id of result.scenes) {
    // cast: 視線のカットイン（台本の motion "gaze" の短い版）に出すのは、その場にいる恋人だけ
    if (!await readScene(owner, { id, bg: "bg_street_night", cast: result.participants })) return false;
  }
  // 前夜デートは訪問デートと同じ一回の行動。ch3_visit_*_date は再生せず、完了だけを訪問の記録へ渡す。
  if (result.kind === "date") {
    await shareCatSouvenir(plan.characterId);
    if (!current(owner)) return false;
  }
  if (result.kind === "date" && !completeTokyoVisitAction(state, definitions, plan.id, window)) return false;
  if (window && !completeChapterThreeFreeTime(state, window.id)) return false;
  state.flags._ch3_evening = eveningRecord(result);
  save();
  if (result.kind === "date") for (const id of result.participants) await readLoverMilestoneAt(owner, id);
  return true;
}

/**
 * 恋人と会えた後の節目（lover_events.json）。第1・2章のデートの後と同じく、未読を一つだけ読む（#2024）。
 * 絆は足さない（東京の訪問デートは絆・能力を動かさない）。中断しても未読のまま次に会えた時へ回る。
 */
async function readLoverMilestoneAt(owner, id) {
  // 場面カードの東京では現在地の印が地元のまま。地元が舞台の節目は帰郷してから（#2024）
  const home = playerRegion(state) === "home";
  if (!current(owner) || !await prepareLoverMilestones([id]) || !current(owner)
    || !loverMilestonesDue([id], { home }).length) return;
  showScreen("none", null);
  hud(owner);
  const controller = owner.controller = new AbortController();
  try { await readLoverMilestone(id, { signal: controller.signal, home }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

async function settleEveningAtReady(owner) {
  const [routes, social] = await Promise.all([loadStoryRoutes(), import("./ch3-social.js")]);
  const definitions = await social.loadTokyoSocial();
  if (!current(owner)) return false;
  const result = selectChapterThreeEvening(routes, state, definitions);
  if (result.kind !== "rest") return playEvening(owner, result, { definitions });
  state.flags._ch3_evening = eveningRecord(result);
  save();
  return true;
}

async function renderFreeTime(owner, window) {
  const social = await import("./ch3-social.js");
  const definitions = await social.loadTokyoSocial();
  if (!current(owner)) return;
  const plan = dueTokyoVisit(state, window);
  const id = plan?.characterId;
  const eligible = id && visitContacts(state, definitions).includes(id)
    && (!plan.met || !state.flags._story_shuraba_unresolved);
  const name = id ? displayName(id, state, { context: "private" }) : "";
  // 前夜に会う約束がある時は、訪問デート（ch3_visit_*_date）の代わりに前夜の場面を一度だけ再生する。
  const routes = await loadStoryRoutes();
  const evening = eligible && plan.met && window.id === EVENING_WINDOW
    ? selectChapterThreeEvening(routes, state, definitions, window) : null;
  const eveningNow = evening?.kind === "rest" ? null : evening;
  const gym = chapterThreeGymAvailability(state, window.id);
  await enterScene(bgUrl(window.slot ? "bg_tokyo_map_night" : "bg_tokyo_map_day"), { map: true });
  if (!current(owner)) return;
  card(owner, "free", `DAY ${window.day - state.flags._ch3_intro.startDay + 1}・${window.slot ? "夜" : "昼"}${plan ? "の約束" : "の自由時間"}`,
    eveningNow ? eveningNow.kind === "date" ? `大会前夜。${name}と過ごす時間になった。`
      : "大会前夜。誰と過ごすか、決めきれないまま夜になった。"
      : eligible ? `${name}と${plan.met ? "東京の街を散歩する" : "東京駅で合流する"}時間になった。`
      : plan ? "この時間は静かに過ごそう。会えなくても、二人の関係は変わらない。"
        : social.tokyoVisitReminder() || "次の予定まで、少し時間がある。地図で行き先を選ぶか、休んで過ごそう。", [
    ...(eligible ? [button(owner, eveningNow ? "前夜を過ごす" : plan.met ? "二人で散歩する" : "東京駅へ迎えに行く", "visit", async () => {
      const kind = plan.met ? "date" : "meetup";
      if (dueTokyoVisit(state, window)?.id !== plan.id) return;
      if (eveningNow) {
        const result = selectChapterThreeEvening(routes, state, definitions, window);
        if (result.kind !== "rest" && !await playEvening(owner, result, { plan, window, definitions })) return;
        await renderStage(owner);
        return;
      }
      const bg = window.slot ? "bg_tokyo_station_night" : "bg_tokyo_station_day";
      if (!await readScene(owner, { id: `ch3_visit_${id}_${kind}`, bg })) return;
      await shareCatSouvenir(id);
      if (!current(owner) || !completeTokyoVisitAction(state, definitions, plan.id, window)) return;
      completeChapterThreeFreeTime(state, window.id);
      save();
      if (kind === "date") await readLoverMilestoneAt(owner, id);
      await renderStage(owner);
    }, true)] : []),
    ...(gym.ok ? [button(owner, "サクッとジムで体を動かす", "gym", async () => {
      await trainInTokyo(owner, window.id);
      if (current(owner)) await renderStage(owner);
    }, true)] : []),
    button(owner, "この時間は休む", "visit-rest", async () => {
      if (!restChapterThreeFreeTime(window.id, { isCurrent: () => current(owner) })) return;
      await renderStage(owner);
    }),
  ], eveningNow ? "前夜の過ごし方は、一回の自由時間を使います。"
    : plan ? "合流と散歩は、それぞれ一回の自由時間を使います。"
    : freeTimeHint(window), "");
}

/** 「今日は誰に何を聞きに行くか」「大会までに何を試すか」を、行ける行き先の理由から短く示す。 */
function freeTimeHint(window) {
  // 通いの行き先（洞吹の煙幕・客のスティーブ）は、初めての時だけ候補に挙げる。
  const outings = chapterThreeOutings(state, window.id).filter(item => !item.repeat || item.talks && !outingCounts(state)[item.id]);
  const trials = availableChapterThreeTrials(state);
  const parts = [
    ...outings.map(item => `${item.label.replace(/\s*に(顔を出す|寄る)$/, "")}：${item.reasonText}`),
    ...(trials.length ? [`mukaiの作業台：${trials.map(trial => trial.label).join("・")}`] : []),
  ];
  return parts.length ? `今日の候補 ― ${parts.slice(0, 2).join(" ／ ")}`
    : "mukaiの手伝いや公園の散歩も、一回の自由時間を使います。";
}

/** 今の自由時間に地図から選べる行き先。試作は予定を進めないので、自由時間を消費しない。 */
function freeTimeChoices(value) {
  const window = chapterThreeFreeTime(value);
  if (!window) return [];
  return [
    ...chapterThreeOutings(value, window.id),
    // 池の弁天堂の参拝は時間を使わない。
    ...(canReflect(value) ? [{ id: "reflect", place: "shrine", label: "池の弁天堂に参拝する", reasonText: "池に浮かぶお堂に手を合わせる", ok: true, consumes: false, reflect: true }] : []),
    // 夜だけ、路地の地下のクラブSEAMでDJ（時間を使わない。初回は店主の針間ヨルとの出会い。DJS11）
    ...djNightChoices(value, window),
    ...(workshopOpen(value) ? [{ id: "kumogama", place: "kumogama", label: ROKURO_PLACE.label,
      reasonText: kilnPiece(value) ? "窯の器を見に行く" : "ろくろ体験・昼の行動1回・3,000円", ok: true, consumes: !kilnPiece(value) }] : []),
    ...availableChapterThreeTrials(value).map(trial => ({ id: `trial-${trial.id}`, trialId: trial.id, place: "mukai",
      label: `作業台で${trial.label}`, reasonText: "聞いたことを、自分の一台で確かめる", ok: true, consumes: false })),
  ];
}

async function openTokyoMap(owner) {
  const { openChapterThreeMap } = await withSceneLoading(import("./ch3-map.js"), "東京の地図を準備しています…");
  if (!current(owner)) return;
  const window = chapterThreeFreeTime(state);
  const actions = freeTimeChoices(state);
  const selection = await openChapterThreeMap(state, chapterThreeScenes(state), {
    freeTime: !!window, allowGym: !!window && chapterThreeGymAvailability(state, window.id).ok, actions,
  });
  if (!current(owner) || !selection || !window) return;
  if (selection === "gym") await trainInTokyo(owner, window.id);
  else {
    const action = actions.find(item => item.id === selection.action);
    if (action?.trialId) { await runTrial(owner, action.trialId); return; }
    if (action?.reflect) { await reflectAt("tokyo_shrine"); if (current(owner)) await renderStage(owner); return; }
    if (action?.id === "kumogama") {
      const { visitWorkshop } = await withSceneLoading(import("../daily/rokuro-workshop.js"), "工房を開いています…");
      if (!current(owner)) return;
      const controller = owner.controller = new AbortController();
      try {
        const sameWindow = () => current(owner) && state.day === window.day && state.slot === window.slot
          && chapterThreeFreeTime(state)?.id === window.id;
        if (await visitWorkshop({ signal: controller.signal, isCurrent: sameWindow }) && sameWindow()
          && completeChapterThreeFreeTime(state, window.id)) save();
      } finally { if (owner.controller === controller) owner.controller = null; }
      if (current(owner)) await renderStage(owner);
      return;
    }
    if (action?.dj) { await visitClub(owner); if (current(owner)) await renderStage(owner); return; }
    if (action) await goOuting(owner, window.id, action.id);
  }
  if (current(owner)) await renderStage(owner);
}

async function visitClub(owner) {
  const club = await withSceneLoading(import("../daily/dj-club.js"), "クラブを準備しています…");
  if (!current(owner)) return false;
  hud(owner);
  const controller = owner.controller = new AbortController();
  // 旧行程の自由時間カードでは、何セット遊んでも同じカードに戻る。
  try { return await club.visitDjClub({ usesAction: false, signal: controller.signal, isCurrent: () => current(owner) }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

async function goOuting(owner, windowId, id) {
  if (!current(owner)) return false;
  showScreen("none", null);
  hud(owner);
  const controller = owner.controller = new AbortController();
  try { return await visitChapterThreeOuting(windowId, id, { signal: controller.signal, isCurrent: () => current(owner) }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

async function trainInTokyo(owner, windowId) {
  if (!current(owner) || !chapterThreeGymAvailability(state, windowId).ok) return false;
  showScreen("none", null);
  hud(owner);
  const controller = owner.controller = new AbortController();
  try { return await visitChapterThreeGym(windowId, { signal: controller.signal, isCurrent: () => current(owner) }); }
  finally { if (owner.controller === controller) owner.controller = null; }
}

function renderError(owner, error) {
  hud(owner);
  card(owner, "error", "東京編を再開できませんでした", "通信と保存地点を確認してください。読み終えた場面から再開できます。", [
    button(owner, "もう一度読み込む", "reload", chapterRetryAction(error, () => state.chapter === 3 ? resumeChapterThree() : beginChapterThree()), true),
    ...chapterRecoveryActions(error, owner, button, chapterThreeProgress),
  ]);
}
