import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { composeTenYearsLines } from "../js/scenes/ten-years-lines.js";
import { affinityLevel, AFFINITY_RANK_PTS } from "../js/core/stats.js";
import { enterEphemeralState, newState } from "../js/core/state.js";
import { selectStoryEnding } from "../js/core/story-routes.js";
import { chapterDay, relationshipElapsedDay } from "../js/core/chapter-clock.js";
import { invitationVisitSpot, visitReminderSpot } from "../js/daily/invitations.js";
import { exhibitionResultReason } from "../js/craft/tournament-result-reason.js";
import { CH5_SCENE_BG, CH5_SCENE_BGM, CH5_DEFAULT_BGM, CH5_PROLOGUE, CH5_LEGACY_PROLOGUE, CH5_PROLOGUE_COVERED,
  CH5_FREE_SCENES, CH5_MATCH_SCENES, CH5_AFTERMATH,
  CH5_ENDING_IDS, CH5_SCENE_FILES, CH5_GUEST_VISITS, canAdvanceToChapterFive, advanceToChapterFive, chapterFiveProgress,
  chapterFiveFreeRemaining, chapterFiveTimeoutPending, recordChapterFiveScheduleDecision,
  beginChapterFiveMatch, chapterFiveMatchOutcome, chapterFiveEndingContext, beginChapterFiveFinale,
  completeChapterFiveScene, recordChapterFiveSecondCup, chapterFiveSecondCupVotes, chapterFiveVoteTally,
  CH5_AUDIENCE, CH5_FIRST_CUP_VOTES, CH5_PREP_TRIALS, chapterFivePrepScene, chapterFivePreparation,
  chapterFivePrepPending, chapterFivePrepEcho, recordChapterFivePrepTrial, CH5_PREP_TRIAL_STAMINA,
  recordChapterFivePrepAdjustment, CH5_LIME_CONDITION, CH5_LIME_MILESTONES,
  chapterFiveLimeDue, CH5_CREDITS_FLAG, chapterFiveCreditsPending, recordChapterFiveCredits,
  chapterFiveTrueEndReached, CH5_POST_ENDING, CH5_CONFLICT_SCENES, CH5_TALK_SCENES, chapterFivePostEndingContext,
  chapterFivePostEndingPlan, chapterFivePostEndingUndecided, beginChapterFivePostEnding, chapterFivePostEndingNext,
  chapterFivePostEndingUnresolved, completeChapterFivePostEnding, CH5_CALL_SCENES, CH5_MASHIRO_LOVER_ECHO, chapterFiveLoverEcho,
  chapterFiveRelationshipDialogue,
  CH5_AFTER_MATCH_OPENINGS, CH5_AFTER_MATCH_TAIL, chapterFiveAftermathScene, chapterFiveSceneTail } from "../js/chapters/ch5-progress.js";

const readData = name => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL("../data/manifest.json", import.meta.url)));

// 場面表の全IDが台本に実在し、本文がある。廃止した夢の前後と振り返りの仮台本は通しの台本にも登録しない。
const files = { ch5_main: readData("dialogue/ch5_main").dialogues, ending: readData("dialogue/ending").dialogues,
  relationship_conflicts: readData("dialogue/relationship_conflicts").dialogues };
{
  const rio = files.ending.find(scene => scene.dialogue_id === "epilogue_rio");
  const noor = files.ending.find(scene => scene.dialogue_id === "epilogue_noor");
  const script = (save, source) => chapterFiveRelationshipDialogue(save, source).lines.map(line => line.text).join("\n");
  // 絆Lvだけ上がった保存では、先の約束まで済ませたことにしない。
  const save = { lovers: ["rio"], loveLevel: { rio: 5 }, loverEventsSeen: ["lover_rio_lv4"] };
  assert.match(script(save, rio), /朝ご飯/);
  assert.doesNotMatch(script(save, rio), /指輪/);
  save.loverEventsSeen.push("lover_rio_lv5");
  assert.match(script(structuredClone(save), rio), /指輪のサイズ/);
  assert.doesNotMatch(script({}, rio), /指輪/, "Changing the read history never modifies the loaded dialogue");
  assert.equal(rio.lines.find(line => line.type === "show_cg")?.cg_id, "cg_rio_epilogue");
  assert.ok(!rio.branches.early.some(line => line.type === "show_cg"), "the ring still stays off the schedule visit");
  const ten = files.ending.find(scene => scene.dialogue_id === "ending_ten_years");
  const tenText = ten.lines.map(line => line.text || "").join("\n");
  assert.match(tenText, /スミさんから継いだtonari/);
  assert.match(tenText, /なるは、パティスリーで腕を振るってるらしい。/);
  assert.match(tenText, /マドレーヌが、なるの焼いたやつだった。[\s\S]*かいがらのふち/);
  assert.match(tenText, /今も吸ってるのか、やってるのかは、分からない/);
  assert.match(tenText, /袋の裏に店までの道を描いてもらった/);
  assert.doesNotMatch(tenText, /フレーバー|吸わせ|KEMURIYAをやりながら/);
  assert.deepEqual(ten.lines.filter(line => line.cue).map(line => line.cue),
    ["tonari", "gallery", "mint", "sweets", "sea", "tonari", "park", "door"]);
  assert.doesNotMatch(script({}, noor), /テレビ電話|パンを焼いて|五時間も先/);
  assert.doesNotMatch(script({ flags: { _ch5_noor_calls: { ch5_noor_call_dusk: 5 } } }, noor), /パンを焼いて/);
  assert.match(script({ flags: { _ch5_noor_calls: { ch5_noor_call_morning: 5 } } }, noor), /五時間も先[\s\S]*パンを焼いて/);
  // #5260: 初デート（Lv1）を読んだ保存だけ、後日談でその日の記憶を返す。未読・旧保存は現稿。
  const tsumugi = files.ending.find(scene => scene.dialogue_id === "epilogue_tsumugi");
  const minto = files.ending.find(scene => scene.dialogue_id === "epilogue_minto");
  assert.doesNotMatch(script({}, tsumugi), /一本手前で曲がろうか/);
  assert.match(script({ loverEventsSeen: ["lover_tsumugi_lv1"] }, tsumugi),
    /手は、このままで\nじゃあ、一本手前で曲がろうか\n……はじめさんも、道、覚えてたんですね\n……帰りに、tonariの前を通ってもいいですか/);
  assert.match(script({}, minto), /肩に額を預けた。\n味見の皿を置いて、俺から栞さんの手を取った。\nうん。食べながら、店でのことも聞かせて\nじゃあ、まず今日のお客さんの話からね/,
    "without the first date, only the two contest lines are left out");
  assert.match(script({ loverEventsSeen: ["lover_minto_lv1"] }, minto),
    /俺から栞さんの手を取った。\n今日は、俺が先\n……ふふ。じゃあ、食べてる間は離してね\nうん。食べながら/);
  assert.doesNotMatch(script({}, minto), /どっちの話も聞きたい/);
  assert.doesNotMatch(script({}, noor), /五、六、七、二/);
  assert.match(script({ loverEventsSeen: ["lover_noor_lv1"] }, noor), /木目を指でなぞった。\n……五、六、七、二\n戻った！\nここでは、俺がガイドですから\n二か所目は、明日ね/);
  assert.match(script({ loverEventsSeen: ["lover_noor_lv1"], flags: { _ch5_noor_calls: { ch5_noor_call_morning: 5 } } }, noor),
    /パンを焼いて[\s\S]*二人の時計が一緒だね[\s\S]*……五、六、七、二/, "both the morning call and the first date");
  assert.doesNotMatch(script({ loverEventsSeen: ["lover_tsumugi_lv1"] }, noor), /五、六、七、二/, "another person's record does not count");
  const namePromise = { loverEventsSeen: ["lover_noor_lv1", "lover_noor_lv4"], flags: { _ch5_noor_calls: { ch5_noor_call_morning: 5 } } };
  assert.match(script(structuredClone(namePromise), noor),
    /何回も来るから[\s\S]*パンを焼いて[\s\S]*五、六、七、二[\s\S]*俺の手を握った。[\s\S]*\n……ヌール\n[\s\S]*ちょっと、黙ってみた$/);
  assert.doesNotMatch(script({ loveLevel: { noor: 5 }, loverEventsSeen: ["lover_noor_lv4_b", "lover_tsumugi_lv4"] }, noor), /黙ってみた/);
  assert.doesNotMatch(script({}, noor), /黙ってみた/, "the first reading and older saves retain the original closing line");
  assert.deepEqual([CH5_SCENE_BG.epilogue_rio, CH5_SCENE_BG.epilogue_mashiro, CH5_SCENE_BG.epilogue_hiyori,
    CH5_SCENE_BG.epilogue_samechan], ["bg_fookah_showroom", "bg_mukai_shop_day", "bg_home_night", "bg_shishark"]);
}
// 十年後（#5629）。締めくくり未読でも♥5なら表示。単独交際の追記だけを区別する。
{
  const dialogues = Object.fromEntries(files.ending.map(row => [row.dialogue_id, row]));
  const { lines, branches } = dialogues.ending_ten_years;
  const ids = ["kumicho", "kuraudo", "ayatori", "steve", "volk", "da_silva", "master_hookah", "sheikh"];
  assert.deepEqual(Object.keys(branches), ids);
  const at = lines.findIndex(line => line.cue === "sweets");
  const save = newState();
  const restore = enterEphemeralState(save);
  const read = extras => composeTenYearsLines(lines, extras, dialogues, affinityLevel);
  try {
    const max = AFFINITY_RANK_PTS[5];
    for (const id of ids) {
      const part = branches[id];
      assert.equal(part.length, 4);
      assert.equal(part[0].cue, id, `${id}の十年後は本人の絵で始まる`);
      assert(part.slice(1).every(line => !line.cue), `${id}の台詞の途中で絵を替えない`);
      assert(part.every(line => line.text && !line.face));
      save.affinity[id] = max - 1;
      assert.equal(read(), lines);
      save.affinity[id] = max;
      assert.deepEqual(read(), [...lines.slice(0, at), ...part, ...lines.slice(at)], id);
      delete save.affinity[id];
    }
    const heroines = ["rio", "ageha", "samechan", "hiyori", "mashiro", "noor"];
    for (const id of [...ids, ...heroines, "sumi", "adam", "naru", "minto", "tsumugi"]) save.affinity[id] = max;
    const episodes = heroines.flatMap(id => dialogues["ending_ten_years_" + id].lines);
    const all = [...lines.slice(0, at), ...episodes, ...ids.flatMap(id => branches[id]), ...lines.slice(at)];
    assert.deepEqual(read(), all, "全員♥5、共通の5人は一度だけ");
    save.lovers = ["rio"];
    delete save.affinity.rio;
    assert.deepEqual(read({ episode: dialogues.ending_ten_years_rio.lines }), all, "単独交際と♥5の重複なし");
    save.lovers = ["minto"];
    save.affinity.rio = max;
    const extra = dialogues.ending_ten_years_minto_extra.lines;
    assert.deepEqual(read({ afterCue: { mint: extra } }), [...all.slice(0, at), ...extra, ...all.slice(at)]);
    assert.deepEqual(read(), all, "再読で追加行が残らない");
  } finally {
    restore();
  }
}

files.ch1_sumi = readData("dialogue/ch1_sumi").dialogues;
const connected = [];
for (const [file, ids] of Object.entries(CH5_SCENE_FILES)) {
  for (const id of ids) {
    assert(files[file].some(row => row.dialogue_id === id && row.lines?.length), `${file}:${id}`);
    connected.push(id);
  }
}
for (const id of ["ch5_dream_in", "ch5_dream_out", "ch5_reflection_placeholder"]) {
  assert(!files.ch5_main.some(row => row.dialogue_id === id), `${id} must stay out of the active chapter script`);
}
assert.equal(new Set(connected).size, connected.length, "A scene is listed twice");
// 背景の対応表は全接続場面を覆い、実在の bg だけを使う。
for (const id of connected) assert(CH5_SCENE_BG[id], `bg missing for ${id}`);
for (const bg of Object.values(CH5_SCENE_BG))
  assert(manifest.backgrounds.includes(`${bg}.png`), `unknown background ${bg}`);
// BGM の切替表（#1668 2-7）は接続済みの場面だけを指し、登録曲か待機用の合成曲を使う。
const hasBgm = key => key === "bgm_tournament_wait"
  || manifest.bgm.some(file => file.replace(/\.[^.]+$/, "") === key);
assert(hasBgm(CH5_DEFAULT_BGM), `unknown bgm ${CH5_DEFAULT_BGM}`);
for (const [id, key] of Object.entries(CH5_SCENE_BGM)) {
  assert(connected.includes(id), `bgm for unconnected scene ${id}`);
  assert(hasBgm(key), `unknown bgm ${key}`);
}

// story_routes との整合: つむぎ目線の新人編と橋渡しは opening、プロローグの最後（挑戦状）は before_match[0]、
// 後日談は after_match と同じ順（#4253）。旧来の並びも最後は同じ挑戦状。
const routes = readData("story_routes");
const r5 = routes.chapters["5"];
assert.deepEqual(CH5_PROLOGUE.slice(0, -1).map(scene => scene.id), r5.opening);
assert.equal(CH5_PROLOGUE.at(-1).id, r5.before_match[0]);
assert.equal(CH5_LEGACY_PROLOGUE.at(-1).id, r5.before_match[0]);
// 未読のまま博士へ挑む時に読む順（ch5-daily.js の readBeforeChallenge）: 博士が叩かれる夜（#6376）→ 記録に残らない一日
assert.deepEqual(r5.before_match.slice(1, 3), ["ch5_doctor_backlash", "ch5_unrecorded_day"]);
assert.deepEqual(r5.postpone, ["ch5_timeout"]);
assert.equal(CH5_MATCH_SCENES.firstCup, r5.first_cup[0]);
assert.equal(CH5_MATCH_SCENES.beforeSecond, r5.second_cup[0]);
assert.equal(CH5_MATCH_SCENES.win, r5.on_win[0]);
assert.equal(CH5_MATCH_SCENES.loss, r5.on_loss_or_tie[0]);
assert.deepEqual(CH5_AFTERMATH.map(scene => scene.id), r5.after_match);
// 勝負のあと（STK03・STK04）: 前半は勝敗で台本が分かれ、後半と帰店は共通。千翠への返事は前半の末尾に続ける。
assert.deepEqual(r5.after_match, ["ch5_doctor_after_match", "ch5_doctor_cocreation", "ch5_return_to_tonari"]);
assert.equal(CH5_AFTER_MATCH_OPENINGS.win, r5.after_match[0]);
assert.deepEqual([CH5_AFTER_MATCH_OPENINGS.loss, CH5_AFTER_MATCH_OPENINGS.lossClose, CH5_AFTER_MATCH_OPENINGS.tie],
  r5.after_match_loss_or_tie);
assert.deepEqual([CH5_AFTER_MATCH_TAIL], r5.after_match_tail);
for (const id of [...Object.values(CH5_AFTER_MATCH_OPENINGS), CH5_AFTER_MATCH_TAIL])
  assert(connected.includes(id), `${id} is loaded by ch5`);
for (const key of ["start", "normal", "daily", "salaryman_name"]) assert(CH5_ENDING_IDS.includes(routes.ending[key]), key);
for (const id of routes.heroine_ids) assert(CH5_ENDING_IDS.includes(routes.romance[id].epilogue), id);
// スタッフロールの後（IR32）: 修羅場と話し直しの場面は story_routes の conflict / romance と同じ。
assert.deepEqual(CH5_POST_ENDING, { open: routes.conflict.open, close: routes.conflict.close, pending: routes.conflict.pending_ending,
  aftercare: routes.conflict.aftercare });
assert.deepEqual(Object.keys(CH5_CONFLICT_SCENES), routes.heroine_ids);
assert.deepEqual(Object.keys(CH5_TALK_SCENES), routes.heroine_ids);
for (const id of routes.heroine_ids) {
  assert.equal(CH5_CONFLICT_SCENES[id], routes.romance[id].conflict, id);
  assert.equal(CH5_TALK_SCENES[id], routes.romance[id].talk, id);
}
for (const id of [...Object.values(CH5_POST_ENDING), ...Object.values(CH5_CONFLICT_SCENES), ...Object.values(CH5_TALK_SCENES)])
  assert(connected.includes(id), `${id} is loaded by ch5`);
assert(!CH5_ENDING_IDS.includes(CH5_POST_ENDING.pending), "The pending scene is after the roll, not in the finale");
// 打ち上げの済みの印は ch5-party.js の PARTY_FLAG と同じ名前。
assert.match(readFileSync(new URL("../js/chapters/ch5-party.js", import.meta.url), "utf8"),
  /export const PARTY_FLAG = "_ch5_after_party";/);

function clearedCh4Save() {
  const value = newState();
  Object.assign(value, { chapter: 4, phase: "cleared", day: 60, slot: 1 });
  value.flags = { _ch4_cleared: true };
  value.stats = { technique: 41, sense: 42, guts: 43, charm: 44, insight: 45 };
  return value;
}
const roundTrip = value => assert.deepEqual(
  chapterFiveProgress(JSON.parse(JSON.stringify(value))), value.flags._ch5);
const rejects = (value, op) => {
  const prior = structuredClone(value);
  assert.equal(op(value), false);
  assert.deepEqual(value, prior, "A rejected operation must not change the state");
};
function entered() {
  const value = clearedCh4Save();
  assert.equal(advanceToChapterFive(value), true);
  return value;
}
function toFree() {
  const value = entered();
  for (const scene of CH5_PROLOGUE) assert.equal(completeChapterFiveScene(value, scene.id), true, scene.id);
  return value;
}
function toScheduled() {
  const value = toFree();
  assert.equal(completeChapterFiveScene(value, "ch5_unrecorded_day"), true);
  assert.equal(recordChapterFiveScheduleDecision(value, "decide"), true);
  assert.equal(completeChapterFiveScene(value, "ch5_schedule_contact"), true);
  return value;
}
function toBeforeSecond() {
  const value = toScheduled();
  assert.equal(beginChapterFiveMatch(value), true);
  for (const id of [CH5_MATCH_SCENES.arrival, CH5_MATCH_SCENES.firstCup, CH5_MATCH_SCENES.beforeSecond])
    assert.equal(completeChapterFiveScene(value, id), true, id);
  return value;
}
function toAftermath() {
  const value = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(value, { total: 90, category: "steady" }), true);
  assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.win), true);
  assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.afterglow), true);
  return value;
}
/** 後日談を、今読む場面（前半は勝敗に合う台本）の順に最後まで読む。読んだIDを返す。 */
function readAftermath(value) {
  const order = [];
  for (let scene; (scene = chapterFiveAftermathScene(value));) {
    assert.equal(completeChapterFiveScene(value, scene.id), true, scene.id);
    order.push(scene.id);
  }
  return order;
}
function toFinale() {
  const value = toAftermath();
  assert.deepEqual(readAftermath(value), CH5_AFTERMATH.map(scene => scene.id), "A win reads the table as it is");
  return value;
}

// 章の入口: 第4章を終えた保存だけが進める。
for (const change of [
  value => { value.chapter = 3; },
  value => { value.phase = "aftermath"; },
  value => { delete value.flags._ch4_cleared; },
  value => { value.flags._ch4_cleared = false; },
]) {
  const invalid = clearedCh4Save(); change(invalid);
  assert.equal(canAdvanceToChapterFive(invalid), false);
  rejects(invalid, advanceToChapterFive);
}
assert.equal(canAdvanceToChapterFive(null), false);
assert.throws(() => chapterFiveProgress(clearedCh4Save()));

const value = clearedCh4Save();
assert.equal(canAdvanceToChapterFive(value), true);
assert.equal(advanceToChapterFive(value), true);
assert.equal(value.chapter, 5);
assert.equal(value.day, 61);
assert.equal(value.slot, 0);
assert.equal(value.phase, "opening");
assert.deepEqual(value.statsAtChapterStart, value.stats);
assert.notEqual(value.statsAtChapterStart, value.stats);
assert.deepEqual(value.flags._ch5, { startDay: 61, stage: 0, part: "prologue", titleSeen: false,
  read: {}, scheduleDecision: null, aftermath: 0, finale: 0, finaleScenes: null, won: null, secondCup: null,
  prologueRoute: "tsumugi" });
assert.equal(value.flags._ch5_match_scheduled, false);
assert.equal(value.flags._ch5_match_started, false);
assert.equal(value.flags._ch4_cleared, true, "The Chapter 4 clear record must stay");
assert.equal(chapterDay(value), 1, "Chapter 5 starts on local day 1");
assert.equal(relationshipElapsedDay(value), 117, "The existing relationship clock calculation is unchanged");
{
  const resumed = JSON.parse(JSON.stringify(value));
  resumed.day = 63;
  const beforeRead = structuredClone(resumed);
  assert.equal(chapterDay(resumed), 3, "A resumed Chapter 5 save uses its original start day");
  assert.deepEqual(chapterFiveProgress(resumed), resumed.flags._ch5);
  assert.equal(relationshipElapsedDay(resumed), 119);
  assert.deepEqual(resumed, beforeRead, "Reading both clocks and progress must not change a save");
}
for (const startDay of [undefined, null, 0, -1, 61.5, "61", Number.NaN]) {
  const legacy = { chapter: 5, day: 63, flags: { _ch5: { startDay } } };
  const beforeRead = structuredClone(legacy);
  assert.equal(chapterDay(legacy), 63, `Invalid startDay ${String(startDay)} keeps the old fallback`);
  assert.deepEqual(legacy, beforeRead);
}
assert.equal(chapterDay({ chapter: 5, day: 63, flags: {} }), 63, "Older saves without _ch5 keep the fallback");
for (const chapter of [1, 4])
  assert.equal(chapterDay({ chapter, day: 63, flags: { _ch5: { startDay: 61 } } }), 63);
for (const [chapter, field] of [[2, "_ch2_day1"], [3, "_ch3_intro"]])
  assert.equal(chapterDay({ chapter, day: 63, flags: { [field]: { startDay: 61 }, _ch5: { startDay: 50 } } }), 3);
assert.equal(canAdvanceToChapterFive(value), false, "A second advance must be refused");
rejects(value, advanceToChapterFive);
roundTrip(value);

// プロローグ: つむぎ目線の新人編から挑戦状まで、順番どおりに1回ずつ（#4253）。順番違い・別partの場面は確定しない。
assert.deepEqual(CH5_PROLOGUE.map(scene => scene.id), ["ch5_tsumugi_interview", "ch5_tsumugi_first_day", "ch5_tsumugi_lessons", "ch5_tsumugi_cough",
  "ch5_tsumugi_doctor", "ch5_tsumugi_look_first", "ch5_tsumugi_full_house", "ch5_tsumugi_third", "ch5_shop_hands", "ch5_opening"]);
for (const wrong of ["ch5_opening", "ch5_bridge_after_return", "ch5_tsumugi_serving", "ch5_unrecorded_day", "ch5_schedule_contact", "ch5_timeout"])
  rejects(value, v => completeChapterFiveScene(v, wrong));
for (const [index, scene] of CH5_PROLOGUE.entries()) {
  assert.equal(value.flags._ch5.stage, index);
  assert.equal(completeChapterFiveScene(value, scene.id), true, scene.id);
  rejects(value, v => completeChapterFiveScene(v, scene.id));
  roundTrip(value);
}
assert.equal(value.flags._ch5.part, "free");
assert.equal(value.phase, "daily");

// 自由行動: 自由場面は順不同で1回ずつ。連絡の場面は選択の記録が先。
// 新人編で読んだ場面と重なる自由場面（と「初めての客」）は出さず、確定もしない。相談相手だけが残る。
assert.deepEqual(chapterFiveFreeRemaining(value).map(scene => scene.id),
  CH5_FREE_SCENES.map(scene => scene.id).filter(id => !CH5_PROLOGUE_COVERED.includes(id)));
assert.deepEqual(chapterFiveFreeRemaining(value).map(scene => scene.id),
  ["ch5_free_mashiro_visit", "ch5_doctor_backlash", "ch5_free_tonari_practice", "ch5_tsumugi_counsel", "ch5_free_eden_adam"]);
for (const id of CH5_PROLOGUE_COVERED) rejects(value, v => completeChapterFiveScene(v, id));
rejects(value, v => completeChapterFiveScene(v, "ch5_timeout"));
rejects(value, v => completeChapterFiveScene(v, "ch5_schedule_contact"));
rejects(value, v => recordChapterFiveScheduleDecision(v, "bogus"));
assert.equal(value.flags._ch5.scheduleDecision, null);
assert.equal(completeChapterFiveScene(value, "ch5_free_tonari_practice"), true, "Free scenes are order-free");
rejects(value, v => completeChapterFiveScene(v, "ch5_free_tonari_practice"));
assert.deepEqual(chapterFiveFreeRemaining(value).map(scene => scene.id),
  ["ch5_free_mashiro_visit", "ch5_doctor_backlash", "ch5_tsumugi_counsel", "ch5_free_eden_adam"]);
// #1588: EDEN の任意場面も自由行動の一つとして1回だけ読める（tonari の並びとは別の入口）。
assert.equal(CH5_FREE_SCENES.find(scene => scene.id === "ch5_free_eden_adam")?.location, "EDEN");
assert.equal(completeChapterFiveScene(value, "ch5_free_eden_adam"), true);
rejects(value, v => completeChapterFiveScene(v, "ch5_free_eden_adam"));
assert.deepEqual(chapterFiveFreeRemaining(value).map(scene => scene.id),
  ["ch5_free_mashiro_visit", "ch5_doctor_backlash", "ch5_tsumugi_counsel"]);
assert.equal(completeChapterFiveScene(value, "ch5_unrecorded_day"), true);
rejects(value, v => completeChapterFiveScene(v, "ch5_unrecorded_day"));
roundTrip(value);

// 旧来の並び（prologueRoute の無い、つむぎ目線編より前に第5章へ入った保存）: 橋渡し→帰郷の2場面のあと、
// 自由行動でつむぎの6場面と「初めての客」を読む。途中の保存（stage 1・自由行動の stage 2）もそのまま読める。
{
  const legacy = clearedCh4Save();
  assert.equal(advanceToChapterFive(legacy), true);
  delete legacy.flags._ch5.prologueRoute;
  assert.deepEqual(CH5_LEGACY_PROLOGUE.map(scene => scene.id), ["ch5_bridge_after_return", "ch5_opening"]);
  rejects(legacy, v => completeChapterFiveScene(v, "ch5_tsumugi_interview"));
  for (const [index, scene] of CH5_LEGACY_PROLOGUE.entries()) {
    assert.equal(legacy.flags._ch5.stage, index);
    assert.equal(completeChapterFiveScene(legacy, scene.id), true, scene.id);
    roundTrip(legacy);
  }
  assert.equal(legacy.flags._ch5.part, "free");
  assert.equal(legacy.flags._ch5.stage, 2);
  assert.deepEqual(chapterFiveFreeRemaining(legacy).map(scene => scene.id), CH5_FREE_SCENES.map(scene => scene.id));
  assert.equal(completeChapterFiveScene(legacy, "ch5_tsumugi_serving"), true);
  // 並びの印が違う（stage が合わない・知らない値）保存は読まない。
  for (const broken of [{ prologueRoute: "tsumugi" }, { prologueRoute: "other" }]) {
    const copy = structuredClone(legacy);
    Object.assign(copy.flags._ch5, broken);
    assert.throws(() => chapterFiveProgress(copy), `prologueRoute ${broken.prologueRoute}`);
  }
}

// defer 経路: 先送りは free のまま、timeout を読むまで決定が残り、読了で白紙に戻る。
{
  const deferred = toFree();
  assert.equal(recordChapterFiveScheduleDecision(deferred, "defer"), true);
  assert.equal(completeChapterFiveScene(deferred, "ch5_schedule_contact"), true);
  assert.equal(deferred.flags._ch5.part, "free");
  assert.equal(deferred.flags._ch5_match_scheduled, false);
  assert.equal(chapterFiveTimeoutPending(deferred), true);
  roundTrip(deferred);
  assert.equal(completeChapterFiveScene(deferred, "ch5_timeout"), true);
  assert.equal(deferred.flags._ch5.scheduleDecision, null);
  assert.equal(chapterFiveTimeoutPending(deferred), false);
  roundTrip(deferred);
}

// decide 経路: 記録直後（free のまま decide）の保存も検証を通る。確定で scheduled へ、phase は daily のまま。
assert.equal(recordChapterFiveScheduleDecision(value, "decide"), true);
assert.equal(value.flags._ch5.part, "free");
assert.doesNotThrow(() => chapterFiveProgress(JSON.parse(JSON.stringify(value))));
assert.equal(completeChapterFiveScene(value, "ch5_schedule_contact"), true);
assert.equal(value.flags._ch5.part, "scheduled");
assert.equal(value.flags._ch5_match_scheduled, true);
assert.equal(value.phase, "daily");
// 勝負は翌日（日常ループはその朝で終わる・#2033）。
assert.equal(value.flags._ch5.matchDay, value.day + 1);
roundTrip(value);
rejects(value, v => completeChapterFiveScene(v, "ch5_match_day_arrival"));

// scheduled の取り消し: timeout で free へ戻り、もう一度連絡できる。
{
  const cancelled = structuredClone(value);
  assert.equal(completeChapterFiveScene(cancelled, "ch5_timeout"), true);
  assert.equal(cancelled.flags._ch5.part, "free");
  assert.equal(cancelled.flags._ch5_match_scheduled, false);
  assert.equal(cancelled.flags._ch5.scheduleDecision, null);
  assert.equal(cancelled.flags._ch5.matchDay, undefined, "取り消した日程は勝負の日として残らない");
  roundTrip(cancelled);
  assert.equal(recordChapterFiveScheduleDecision(cancelled, "decide"), true);
  assert.equal(completeChapterFiveScene(cancelled, "ch5_schedule_contact"), true);
  assert.equal(cancelled.flags._ch5.part, "scheduled");
}

// 試合: begin でだけ match へ。順序は arrival → firstCup → beforeSecond → 二本目の制作 → 挙手の合計で勝敗。
assert.equal(beginChapterFiveMatch(value), true);
assert.equal(value.flags._ch5.part, "match");
assert.equal(value.flags._ch5_match_started, true);
assert.equal(value.phase, "tournament");
rejects(value, beginChapterFiveMatch);
assert.equal(chapterFiveMatchOutcome(value), null, "No outcome before the second cup is made");
rejects(value, v => recordChapterFiveSecondCup(v, { total: 90, category: "steady" }));
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.firstCup));
assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.arrival), true);
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.beforeSecond));
assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.firstCup), true);
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.win));
assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.beforeSecond), true);
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.afterglow));
// 二本目を作るまで、勝ちの場面も負けの場面も読めない。
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.win));
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.loss));
for (const bad of [{ total: 90, category: "bogus" }, { total: Number.NaN, category: "steady" }])
  rejects(value, v => recordChapterFiveSecondCup(v, bad));
assert.equal(recordChapterFiveSecondCup(value, { total: 90, category: "steady" }), true);
rejects(value, v => recordChapterFiveSecondCup(v, { total: 10, category: "offband" }));
assert.equal(chapterFiveMatchOutcome(value), "win");
assert.deepEqual(chapterFiveVoteTally(value), { first: { hajime: 19, machine: 21 },
  second: { hajime: 23, machine: 17 }, total: { hajime: 42, machine: 38 } });
roundTrip(value);
assert.equal(value.flags._ch5.secondCup.review, undefined, "Old-style records without review lines stay valid");
{
  // #1909: 結果カードの2行は任意で、文字列2行までだけを保存する。
  const reviewed = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(reviewed, { total: 90, category: "steady",
    review: ["今回よかったこと：x", "", 3, "次に変える一つ：y", "z"] }), true);
  assert.deepEqual(reviewed.flags._ch5.secondCup.review, ["今回よかったこと：x", "次に変える一つ：y"]);
  roundTrip(reviewed);
  reviewed.flags._ch5.secondCup.review = [1];
  assert.throws(() => chapterFiveProgress(reviewed), "A malformed review must not pass save validation");
}
assert.equal(value.flags._ch5.secondCup.mix, undefined, "Old-style records without mix stay valid");
{
  // フレーバーカード用の実配合。正の有限値だけを残し、旧保存の欠落は許容する。
  const mixed = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(mixed, { total: 90, category: "steady",
    mix: { double_apple: 12, empty: 0, negative: -1, bad: Number.NaN } }), true);
  assert.deepEqual(mixed.flags._ch5.secondCup.mix, { double_apple: 12 });
  roundTrip(mixed);
  for (const badMix of [null, [], {}, { double_apple: 0 }, { double_apple: -1 }, { double_apple: "12" }]) {
    const broken = JSON.parse(JSON.stringify(mixed));
    broken.flags._ch5.secondCup.mix = badMix;
    assert.throws(() => chapterFiveProgress(broken), "A malformed secondCup.mix must not pass save validation");
  }
}
assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.win), true);
rejects(value, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.loss));
assert.equal(completeChapterFiveScene(value, CH5_MATCH_SCENES.afterglow), true);
assert.equal(value.flags._ch5.part, "aftermath");
assert.equal(value.flags._ch5.won, true);
assert.equal(value.phase, "aftermath");
roundTrip(value);

// 挙手: 一本目は台本どおり 9000 が僅かに先取。二本目は出来で動き、一方的にはならない。
assert.deepEqual(CH5_FIRST_CUP_VOTES, { hajime: 19, machine: 21 });
assert.equal(CH5_FIRST_CUP_VOTES.hajime + CH5_FIRST_CUP_VOTES.machine, CH5_AUDIENCE);
assert(CH5_FIRST_CUP_VOTES.machine > CH5_FIRST_CUP_VOTES.hajime);
for (let total = 0; total <= 100; total += 1) {
  assert(chapterFiveSecondCupVotes(total) >= chapterFiveSecondCupVotes(Math.max(0, total - 1)), `monotonic at ${total}`);
  assert(chapterFiveSecondCupVotes(total) < CH5_AUDIENCE * 0.7, `not one-sided at ${total}`);
}
for (let tenths = 0; tenths <= 1000; tenths++) {
  const total = tenths / 10;
  const tie = CH5_FIRST_CUP_VOTES.machine;
  const before = chapterFiveSecondCupVotes(total, false, false) - tie;
  const after = chapterFiveSecondCupVotes(total) - tie;
  assert.equal(Math.sign(after), Math.sign(before), `same match outcome at ${total}`);
  assert(Math.abs(after) <= Math.abs(before), `same or closer finish at ${total}`);
}
assert.equal(chapterFiveSecondCupVotes(100, true), chapterFiveSecondCupVotes(0));

// 通常のレベル制では入場時だけ新しい観客投票を選ぶ。試合途中の旧保存は同じ点でも旧判定。
for (const [category, threshold] of [["steady", 95.5], ["recovered", 97.5], ["offband", 99.5], ["unknown", 95.5]]) {
  for (const [total, expected] of [[threshold - 2.1, "loss"], [threshold - 2, "tie"], [threshold - .1, "tie"], [threshold, "win"], [100, "win"]]) {
    const match = toScheduled();
    match.growth = { levelVersion: 1, level: 50 };
    assert(beginChapterFiveMatch(match));
    for (const id of [CH5_MATCH_SCENES.arrival, CH5_MATCH_SCENES.firstCup, CH5_MATCH_SCENES.beforeSecond])
      assert(completeChapterFiveScene(match, id));
    const loaded = JSON.parse(JSON.stringify(match));
    assert(recordChapterFiveSecondCup(loaded, { total, category }));
    assert.equal(chapterFiveMatchOutcome(loaded), expected, `${category} ${total}`);
    assert.deepEqual(chapterFiveVoteTally(loaded).first, CH5_FIRST_CUP_VOTES);
    roundTrip(loaded);
  }
}
{
  const oldMatch = toBeforeSecond();
  oldMatch.growth = { levelVersion: 1, level: 50 };
  assert(recordChapterFiveSecondCup(oldMatch, { total: 85, category: "steady" }));
  assert.equal(chapterFiveMatchOutcome(oldMatch), "win", "入場後の移行で判定を変えない");
}
{
  const oldMatch = toBeforeSecond();
  oldMatch.flags._ch5.levelAudienceVote = 2;
  const resumed = JSON.parse(JSON.stringify(oldMatch));
  assert(recordChapterFiveSecondCup(resumed, { total: 95, category: "offband" }));
  assert.equal(chapterFiveMatchOutcome(resumed), "win", "旧レベル制で入場済みなら適温外でも従来の票を維持する");
  roundTrip(resumed);
}

// U5: 入場後の制作途中は章別 SAVE に残らない。読込後も未制作で、二本目を記録できる。
{
  const enteredMatch = toBeforeSecond();
  const resumed = JSON.parse(JSON.stringify(enteredMatch));
  assert.equal(chapterFiveProgress(resumed).part, "match");
  assert.equal(chapterFiveProgress(resumed).secondCup, null);
  assert.equal(chapterFiveVoteTally(resumed), null);
  assert.equal(chapterFiveMatchOutcome(resumed), null);
  const oldMatch = JSON.parse(JSON.stringify(resumed));
  delete oldMatch.flags._ch5.closeAudienceVote;
  assert(recordChapterFiveSecondCup(oldMatch, { total: 90, category: "steady" }));
  assert.deepEqual(chapterFiveVoteTally(oldMatch).second, { hajime: 24, machine: 16 });
  assert.equal(recordChapterFiveSecondCup(resumed, { total: 90, category: "steady" }), true);
  assert.equal(chapterFiveMatchOutcome(resumed), "win");
}

// 二本目の完成後は票・結果を保存から読む。同数は勝ちにならず、敗北と同じ後日談へ進む。
for (const [total, category, expected, reason] of [
  [90, "steady", "win", "二台目の挙手で6票差をつけ、合計4票差で逆転した。"],
  [84, "recovered", "tie", "二台目で2票差を返し、合計で並んだ。"],
  [81, "offband", "loss", "二台目は同票。一台目の2票差が残った。"],
  [63, "offband", "loss", "二台目で12票差がつき、合計で14票届かなかった。"],
]) {
  const match = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(match, { total, category }), true);
  const tally = chapterFiveVoteTally(match);
  assert.equal(tally.second.hajime, chapterFiveSecondCupVotes(total));
  assert.equal(tally.second.hajime + tally.second.machine, CH5_AUDIENCE);
  assert.equal(tally.total.hajime, tally.first.hajime + tally.second.hajime);
  assert.equal(tally.total.machine, tally.first.machine + tally.second.machine);
  assert.equal(chapterFiveMatchOutcome(match), expected);
  assert.equal(exhibitionResultReason(tally), reason);
  const result = expected === "win" ? [CH5_MATCH_SCENES.win, CH5_MATCH_SCENES.afterglow] : [CH5_MATCH_SCENES.loss];
  for (const id of result) assert.equal(completeChapterFiveScene(match, id), true);
  const resumed = JSON.parse(JSON.stringify(match));
  assert.deepEqual(chapterFiveProgress(resumed), match.flags._ch5);
  assert.deepEqual(chapterFiveVoteTally(resumed), tally);
  assert.equal(chapterFiveMatchOutcome(resumed), expected);
  assert.equal(resumed.flags._ch5.won, expected === "win");
  assert.equal(resumed.flags._ch5.part, "aftermath");
  rejects(resumed, v => recordChapterFiveSecondCup(v, { total: 10, category: "offband" }));
}

// 勝敗は二本目の出来だけで変わる。能力値・任意場面の既読は二本目の制作を通してだけ効く。
{
  const outcomeFor = (total, category = "steady", failed = false, tweak = () => {}) => {
    const match = toBeforeSecond();
    tweak(match);
    assert.equal(recordChapterFiveSecondCup(match, { total, category, failed }), true);
    return chapterFiveMatchOutcome(match);
  };
  assert.equal(outcomeFor(95), "win");
  assert.equal(outcomeFor(85, "recovered"), "win");
  assert.equal(outcomeFor(84.9, "recovered"), "tie");
  assert.equal(outcomeFor(83, "recovered"), "tie");
  assert.equal(outcomeFor(82.9, "recovered"), "loss");
  assert.equal(outcomeFor(78, "recovered"), "loss");
  assert.equal(outcomeFor(60, "offband"), "loss");
  assert.equal(outcomeFor(95, "steady", true), "loss", "An unserved cup cannot win");
  for (const level of [1, 100]) {
    const tweak = save => { for (const key of Object.keys(save.stats)) save.stats[key] = level; };
    assert.equal(outcomeFor(60, "offband", false, tweak), "loss");
    assert.equal(outcomeFor(90, "steady", false, tweak), "win");
  }
}

// 旧の挙手式で総合78から確定した勝ちも、読込では得票をそのまま使う。
{
  const saved = toBeforeSecond();
  saved.flags._ch5.secondCup = { total: 78, category: "recovered", votes: { hajime: 22, machine: 18 } };
  assert.equal(chapterFiveMatchOutcome(saved), "win");
  assert.equal(completeChapterFiveScene(saved, CH5_MATCH_SCENES.win), true);
  assert.equal(completeChapterFiveScene(saved, CH5_MATCH_SCENES.afterglow), true);
  const resumed = JSON.parse(JSON.stringify(saved));
  assert.equal(chapterFiveMatchOutcome(resumed), "win");
  assert.deepEqual(chapterFiveVoteTally(resumed).second, { hajime: 22, machine: 18 });
}

// 同数も負けと同じく、勝利フラグなしで後日談へ続く。
{
  const tied = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(tied, { total: 84, category: "recovered" }), true);
  assert.equal(chapterFiveMatchOutcome(tied), "tie");
  rejects(tied, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.win));
  assert.equal(completeChapterFiveScene(tied, CH5_MATCH_SCENES.loss), true);
  assert.equal(tied.flags._ch5.won, false);
  assert.deepEqual(readAftermath(tied), [CH5_AFTER_MATCH_OPENINGS.tie, "ch5_doctor_cocreation", "ch5_return_to_tonari"]);
  assert.equal(tied.flags._ch5.part, "finale");
  roundTrip(tied);
}

// 勝負のあと・前半（STK03）: 勝った博士を折れさせない。台本は勝敗と、二台目で9000の挙手が一台目より減ったかで決まる。
{
  const afterMatch = (cup, { legacy = false } = {}) => {
    const match = toBeforeSecond();
    if (legacy) { delete match.flags._ch5.secondCup; match.flags._ch5.read[CH5_MATCH_SCENES.win] = true; }
    else assert.equal(recordChapterFiveSecondCup(match, cup), true);
    const outcome = chapterFiveMatchOutcome(match);
    for (const id of outcome === "win" ? [CH5_MATCH_SCENES.win, CH5_MATCH_SCENES.afterglow] : [CH5_MATCH_SCENES.loss]) {
      if (match.flags._ch5.read[id] !== true) assert.equal(completeChapterFiveScene(match, id), true, id);
    }
    assert.equal(match.flags._ch5.part, "aftermath");
    return match;
  };
  const cases = [
    [{ total: 90, category: "steady" }, "win", CH5_AFTER_MATCH_OPENINGS.win],
    [{ total: 84, category: "recovered" }, "tie", CH5_AFTER_MATCH_OPENINGS.tie],
    // 合計は9000だが、二台目の9000の挙手は一台目（21）より少ない 20 → 「票が減りました」
    [{ total: 82, category: "recovered" }, "loss", CH5_AFTER_MATCH_OPENINGS.lossClose],
    // 二台目も9000の挙手が減っていない負け → 「票が割れました」（減ったとは言わない）
    [{ total: 80, category: "offband" }, "loss", CH5_AFTER_MATCH_OPENINGS.loss],
    [{ total: 55, category: "offband" }, "loss", CH5_AFTER_MATCH_OPENINGS.loss],
    [{ total: 95, category: "steady", failed: true }, "loss", CH5_AFTER_MATCH_OPENINGS.loss],
  ];
  for (const [cup, outcome, opening] of cases) {
    const save = afterMatch(cup);
    assert.equal(chapterFiveMatchOutcome(save), outcome, JSON.stringify(cup));
    const votes = chapterFiveVoteTally(save).second.machine;
    assert.equal(opening === CH5_AFTER_MATCH_OPENINGS.lossClose || opening === CH5_AFTER_MATCH_OPENINGS.tie,
      outcome !== "win" && votes < CH5_FIRST_CUP_VOTES.machine, `${opening} must match the recorded hands (${votes})`);
    assert.deepEqual(chapterFiveAftermathScene(save), { ...CH5_AFTERMATH[0], id: opening });
    // 勝敗に合わない前半は確定できない（負けた保存に、博士が折れる勝ちの台本を読ませない）。
    for (const other of Object.values(CH5_AFTER_MATCH_OPENINGS).filter(id => id !== opening))
      rejects(save, v => completeChapterFiveScene(v, other));
    rejects(save, v => completeChapterFiveScene(v, CH5_AFTER_MATCH_TAIL));
    rejects(save, v => completeChapterFiveScene(v, "ch5_doctor_cocreation"));
    // 保存→読み込みしても同じ台本。後半と帰店は勝敗共通。
    const resumed = JSON.parse(JSON.stringify(save));
    assert.deepEqual(readAftermath(resumed), [opening, "ch5_doctor_cocreation", "ch5_return_to_tonari"]);
    assert.equal(resumed.flags._ch5.part, "finale");
    assert.equal(resumed.flags._ch5.aftermath, CH5_AFTERMATH.length);
    assert.equal(chapterFiveAftermathScene(resumed), null, "No aftermath scene outside the aftermath");
    roundTrip(resumed);
  }
  // 勝ち固定の頃の旧保存（二本目の記録なし）は勝ちの台本。
  assert.equal(chapterFiveAftermathScene(afterMatch(null, { legacy: true })).id, CH5_AFTER_MATCH_OPENINGS.win);
  assert.equal(chapterFiveAftermathScene(toBeforeSecond()), null);
  // 千翠への返事は、どの前半の末尾にも同じ台本を続ける。ほかの場面には足さない。
  for (const id of Object.values(CH5_AFTER_MATCH_OPENINGS)) assert.deepEqual(chapterFiveSceneTail(id), [CH5_AFTER_MATCH_TAIL]);
  for (const id of ["ch5_doctor_cocreation", "ch5_return_to_tonari", CH5_MATCH_SCENES.loss, CH5_AFTER_MATCH_TAIL])
    assert.deepEqual(chapterFiveSceneTail(id), []);

  // 台本: 負け・同数の三つは、博士の最初の2行だけが違う。勝った博士は折れない。9000 はどの結果でも「先に尋ねます」。
  const lines = id => files.ch5_main.find(row => row.dialogue_id === id).lines;
  const texts = id => lines(id).map(line => line.text);
  const { win, loss, lossClose, tie } = CH5_AFTER_MATCH_OPENINGS;
  for (const id of [lossClose, tie]) {
    assert.equal(lines(id).length, lines(loss).length, id);
    assert.deepEqual(lines(id).filter((_, index) => index !== 1 && index !== 2),
      lines(loss).filter((_, index) => index !== 1 && index !== 2), `${id}: only the doctor's first two lines differ`);
    for (const index of [1, 2]) assert.equal(lines(id)[index].speaker, "dr_charcoal", id);
  }
  assert.equal(texts(lossClose)[1], "合計は、9000です。……なのに、二台目の票が減りました");
  assert.equal(texts(lossClose)[2], "同じ精度で出しました。減る理由が、記録にありません");
  assert(/^合計は、同数です。/.test(texts(tie)[1]) && texts(tie)[1].includes("9000の票が減りました"), texts(tie)[1]);
  assert(/^合計は、9000です。/.test(texts(loss)[1]) && !texts(loss)[1].includes("減"), "A wide loss must not claim 9000 lost hands");
  assert(!texts(loss)[2].includes("減"), texts(loss)[2]);
  for (const id of [loss, lossClose, tie]) {
    assert(texts(id).includes("二台目の前に話したお客さん、今日は時間があるって言ってました"), id);
    assert(!texts(id).some(text => /正解の味|誤差だと思っていた|おめでとう/.test(text)), `${id}: the doctor must not concede`);
    assert(!lines(id).some(line => line.face === "evil"), `${id}: no villain face`);
    assert(!lines(id).some(line => line.speaker === "hajime" && /^（/.test(line.text)), `${id}: no added monologue`);
  }
  for (const id of [win, loss, lossClose, tie])
    assert(lines(id).some(line => line.speaker === "shisha_9000" && line.text === "記録にない項目です。次回から、先に尋ねます"), id);
  // 前半（勝ち）は元の11行のまま。検品札から先は後半へ移した（STK04）。
  assert.equal(lines(win).length, 11);
  assert.equal(texts(win).at(-1), "要ると思います。俺も、あの一台から習いたいです");
  assert(!texts(win).some(text => /検品札|エンコード/.test(text)));
  // 千翠への返事（STK05）: 採点の言い方にしない。
  const tail = lines(CH5_AFTER_MATCH_TAIL);
  assert(tail.some(line => line.speaker === "hajime"
    && line.text === "俺が作れない日は、つむぎちゃんが作ります。つむぎちゃんが作れない日は、俺が"));
  assert(tail.some(line => line.speaker === "sensu") && !tail.some(line => /点|合格|採点/.test(line.text)));
  // 後半（勝敗共通）: 場面の区切りの地の文で始まり、検品札 → エンコード → 味の分からない審査員 → 一緒に作る一台。
  const record = files.ch5_main.find(row => row.dialogue_id === "ch5_doctor_cocreation");
  const recordTexts = record.lines.map(line => line.text);
  assert.equal(record.lines[0].speaker, "");
  assert.equal(recordTexts[1], "博士はケースを開けた。配線に、小さな検品札が付いている。");
  const at = text => recordTexts.indexOf(text);
  const order = ["記録を符号に変えることを、エンコードと言います",
    "何を吸っても砂のように感じる時期があった。今も、戻ったとは言えない",
    "私はこれまでの大会で、君に点を入れました。味は、分からないまま",
    "熱と、煙と、吸った人の顔。それで、採点はできてしまった",
    "だから、舌が利かなくても作れる一台が欲しかった。私のような作り手のためにも",
    "……味は、まだ遠いです。でも、手は覚えていました"].map(at);
  assert(order.every((index, i) => index >= 0 && (i === 0 || index > order[i - 1])), `order: ${order}`);
  assert.equal(order.at(-1), record.lines.length - 1, "The scene still ends on the doctor's last line");
  // 温度計の一言は、第2章で借りた保存だけ（フラグが無ければ分岐を読まない）。
  const thermo = record.lines.find(line => line.type === "condition" && line.condition_type === "flag");
  // 博士が一人だけ会った人（C.STATIONのつむぎ。#4253）の一言は、新人編の博士の場面を読んだ保存だけ
  const metOne = record.lines.find(line => line.type === "condition" && line.next_true === "met_one");
  assert.deepEqual([metOne.condition_type, metOne.dialogue], ["story_seen", "ch5_tsumugi_doctor"]);
  assert.equal(record.lines[record.lines.indexOf(metOne) - 1].text, "……会ってなくても、その人たちの手は、今日の9000の煙にいました");
  assert.match(record.branches.met_one[0].text, /店先で会った人の一行もあります/);
  assert.deepEqual([thermo.condition_type, thermo.flag, thermo.next_true, thermo.next_false],
    ["flag", "_stk_kemuri_thermo_borrowed", "thermo", undefined]);
  assert.equal(record.lines.indexOf(thermo), order[3] + 1, "Right after the judging lines");
  assert.deepEqual(record.branches.thermo.map(line => [line.speaker, line.text]),
    [["dr_charcoal", "県大会の前に貸した温度計。あれが、9000のいちばん古い部品です"]]);
  assert(!recordTexts.includes(record.branches.thermo[0].text), "The thermometer line is only in the branch");
}

// 二台目（STK02）: 初めて会う客に尋ねる4行は制作のあとに読む（場面本体から外す cue）。地の文の一行は場面本体に置く。
{
  const scene = files.ch5_main.find(row => row.dialogue_id === CH5_MATCH_SCENES.beforeSecond);
  const held = scene.lines.filter(line => line.cue);
  assert.deepEqual(held.map(line => line.cue),
    ["second_cup_adjust", ...Array(4).fill("second_cup_newcomer"), ...Array(2).fill("second_cup_newcomer_tsumugi")]);
  assert.deepEqual(scene.lines.slice(-7), held, "The held lines close the scene, in play order");
  assert.deepEqual(held.slice(1, 5).map(line => [line.speaker, line.text]), [
    ["", "隣の席では、別の客が時計を見てからホースを手に取った。"],
    ["hajime", "このあと、どのくらいゆっくりできますか"],
    ["customer", "……三十分くらい。このあと、人と会うので"],
    ["hajime", "なら、先にどうぞ。いちばん香るのは、今なので"],
  ]);
  // つむぎの接客を読んだ保存では、最後の一言をつむぎの受け売りに替える（2026-11-24 添削 N7。ch5.js が既読で選ぶ）
  assert.deepEqual(held.slice(5).map(line => [line.speaker, line.text]), [
    ["hajime", "なら、先にどうぞ。最初は、ゆっくり吸ってください"],
    ["hajime", "（……つむぎちゃんの、受け売りだ）"],
  ]);
  // 受け売りの元は、つむぎ目線の新人編の接客（ch5_tsumugi_look_first）と、旧来の並びの自由場面（ch5_tsumugi_serving）。
  for (const id of ["ch5_tsumugi_look_first", "ch5_tsumugi_serving"])
    assert(files.ch5_main.find(row => row.dialogue_id === id).lines
      .some(line => line.text?.includes("最初は、ゆっくり吸ってください")), `The borrowed words are Tsumugi's own: ${id}`);
  const body = scene.lines.filter(line => !line.cue);
  const voice = body.findIndex(line => line.text === "9000がなぞるのは、大会の日の俺だ。店の声は、記録にない。");
  assert(voice > 0 && body[voice].speaker === "", "The line is narration, not Hajime's inner voice");
  assert.equal(body[voice - 1].text, "うん。今日は時間、あるから。さっきより少し軽いと嬉しいな");
  // ch5.js は cue の行を場面本体から外し、制作のあとに読む。
  const runner = readFileSync(new URL("../js/chapters/ch5.js", import.meta.url), "utf8");
  for (const cue of ["second_cup_adjust", "second_cup_newcomer", "second_cup_newcomer_tsumugi"]) assert(runner.includes(`"${cue}"`), cue);
  assert(runner.includes('NEWCOMER_TSUMUGI_SOURCES = Object.freeze(["ch5_tsumugi_look_first", "ch5_tsumugi_serving"])'),
    "The variant is chosen by whether one of Tsumugi's serving scenes was read");
}

// 開幕と決戦当日（STK01・STK05）: 博士が「借りものの集まり」と問い、千翠が博士の側に立つ。当日は見学席にいる。
{
  const lines = id => files.ch5_main.find(row => row.dialogue_id === id).lines;
  // 条件の行（保存に応じて一行だけ返す。2026-11-24 添削 N1・N6）は数えずに並びを見る
  const opening = lines("ch5_opening").filter(line => line.type !== "condition").map(line => [line.speaker || "", line.text || line.type]);
  const at = text => opening.findIndex(([, body]) => body === text);
  const s1 = ["（……言い返せない。でも、うなずけない）",
    "炭の置き方はなるさん。待ち方はスティーブさん。記録で、全部たどれます",
    "君の手も、借りものの集まりです。なら、9000と何が違いますか",
    "（……違わない、のかもしれない）",
    "ですから、比べましょう。同じ葉で二本勝負です"].map(at);
  assert(s1.every((index, i) => index >= 0 && (i === 0 || index === s1[i - 1] + 1)), `S1 order: ${s1}`);
  // 博士の問いの前後に、第1章の取材の答え（N6）と、東京の夜に塗りつぶした名前（N1）を一行ずつ返す。読んだ保存だけ
  {
    const raw = lines("ch5_opening"), branches = files.ch5_main.find(row => row.dialogue_id === "ch5_opening").branches;
    const ask = raw.findIndex(line => line.text === "君の手も、借りものの集まりです。なら、9000と何が違いますか");
    assert.deepEqual([raw[ask - 1].flag, raw[ask - 1].next_true, raw[ask - 1].next_false],
      ["interview_honest", "interview_honest_echo", "interview_pride_check"]);
    assert.deepEqual([raw[ask + 1].flag, raw[ask + 1].next_true], ["_stk_ch3_names_blacked", "names_blacked_echo"]);
    assert.equal(branches.interview_pride_check[0].flag, "interview_pride");
    for (const key of ["interview_honest_echo", "interview_pride_echo", "names_blacked_echo"]) assert.equal(branches[key].length, 1, key);
  }
  const sensu = ["うちの新人は、三ヶ月で一人の夜に立つ。隣に、師匠はいない",
    "その夜の客にも、外れのない一台を。私は、博士の側に立つ"].map(at);
  assert(sensu[0] > at("博士はケースをしまい、今日の注文をした。まずは客として、一台吸っていくという。") && sensu[1] === sensu[0] + 1);
  for (const index of sensu) assert.equal(opening[index][0], "sensu");
  // 第5章の独白は「（混ざったままで、俺だった）」の一度だけ。開幕に結論の独白を足さない。
  const everyLine = files.ch5_main.flatMap(row => [...row.lines, ...Object.values(row.branches || {}).flat()]);
  assert.equal(everyLine.filter(line => line.text === "（混ざったままで、俺だった）").length, 1);
  assert(at("毎回、同じお客さんが両方を吸います。もう一度吸いたい方へ一票") > s1.at(-1));
  const arrival = lines(CH5_MATCH_SCENES.arrival).map(line => line.text);
  assert(arrival.some(text => /見学席の端で腕を組んでいた/.test(text)));
  assert(arrival.some(text => /反対の端には、千翠が座っていた/.test(text)));
  assert(arrival.includes("試喫と投票は、公募で集まった一般のお客さんにお願いします"));
  assert(arrival.includes("君の煙も、9000の煙も、皆さんが吸うのは今日が初めてです"));
}

// 勝ち固定の頃の保存（二本目の記録なしで勝ちの場面まで読んだ）は、そのまま余韻へ続けられる。
{
  const legacy = toBeforeSecond();
  delete legacy.flags._ch5.secondCup;
  legacy.flags._ch5.read[CH5_MATCH_SCENES.win] = true;
  assert.equal(chapterFiveMatchOutcome(legacy), "win");
  assert.equal(completeChapterFiveScene(legacy, CH5_MATCH_SCENES.afterglow), true);
  assert.equal(legacy.flags._ch5.won, true);
  const before = toBeforeSecond();
  delete before.flags._ch5.secondCup;
  assert.equal(chapterFiveMatchOutcome(before), null);
  assert.equal(recordChapterFiveSecondCup(before, { total: 60, category: "offband" }), true);
}

// 試合（負け・分岐）: 負け/同数は勝利フラグなしで後日談へ。余韻は入らない。
{
  const lost = toBeforeSecond();
  rejects(lost, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.afterglow));
  assert.equal(recordChapterFiveSecondCup(lost, { total: 55, category: "offband" }), true);
  assert.equal(chapterFiveMatchOutcome(lost), "loss");
  rejects(lost, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.win));
  assert.equal(completeChapterFiveScene(lost, CH5_MATCH_SCENES.loss), true);
  assert.equal(lost.flags._ch5.part, "aftermath");
  assert.equal(lost.flags._ch5.won, false);
  rejects(lost, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.afterglow));
  rejects(lost, v => completeChapterFiveScene(v, CH5_MATCH_SCENES.win));
  roundTrip(lost);
}

// 後日談: 順序どおり3場面（勝負のあと・前半 → 後半 → tonari へ戻る）でフィナーレへ。phase は aftermath のまま。
assert.equal(CH5_AFTERMATH.length, 3);
rejects(value, v => completeChapterFiveScene(v, CH5_AFTERMATH[1].id));
rejects(value, v => completeChapterFiveScene(v, CH5_AFTERMATH[2].id));
assert.equal(completeChapterFiveScene(value, CH5_AFTERMATH[0].id), true);
rejects(value, v => completeChapterFiveScene(v, CH5_AFTERMATH[0].id));
rejects(value, v => completeChapterFiveScene(v, CH5_AFTERMATH[2].id));
roundTrip(value);
assert.equal(completeChapterFiveScene(value, CH5_AFTERMATH[1].id), true);
assert.equal(value.flags._ch5.part, "aftermath", "The second half does not end the aftermath");
roundTrip(value);
assert.equal(completeChapterFiveScene(value, CH5_AFTERMATH[2].id), true);
assert.equal(value.flags._ch5.part, "finale");
assert.equal(value.phase, "aftermath");
roundTrip(value);

// 旧保存（「勝負のあと」が一場面だった頃）: 読み終えた保存の aftermath: 2 はそのまま読める。
// 「tonariへ戻る」の手前で止まっていた保存（aftermath: 1）は、後半を読んでから戻る。
{
  for (const reach of [save => save, save => {
    assert.equal(beginChapterFiveFinale(save, ["ending_start", "ending_normal", "ending_daily_smoke"]), true);
    for (const id of save.flags._ch5.finaleScenes) assert.equal(completeChapterFiveScene(save, id), true, id);
    return save;
  }]) {
    const legacy = reach(toFinale());
    legacy.flags._ch5.aftermath = 2;
    delete legacy.flags._ch5.read.ch5_doctor_cocreation;
    assert.doesNotThrow(() => chapterFiveProgress(JSON.parse(JSON.stringify(legacy))), legacy.flags._ch5.part);
    for (const bad of [0, 1, 4]) {
      const broken = JSON.parse(JSON.stringify(legacy));
      broken.flags._ch5.aftermath = bad;
      assert.throws(() => chapterFiveProgress(broken), `aftermath: ${bad} after the aftermath`);
    }
  }
  const parked = toAftermath();
  parked.flags._ch5.aftermath = 1;
  parked.flags._ch5.read.ch5_doctor_after_match = true;
  const resumed = JSON.parse(JSON.stringify(parked));
  assert.deepEqual(readAftermath(resumed), ["ch5_doctor_cocreation", "ch5_return_to_tonari"]);
  assert.equal(resumed.flags._ch5.part, "finale");
}

// フィナーレ: begin の検証を通った3場面だけが、順序どおり確定できる。
rejects(value, v => completeChapterFiveScene(v, "ending_start"));
for (const bad of [
  ["ending_start", "ending_normal"],
  ["ending_daily_smoke", "ending_normal", "ending_start"],
  ["ending_start", "ending_normal", "ch5_opening"],
  ["ending_start", "ending_normal", "ending_daily_smoke", "ending_start"],
  // 中間は、賄い（ending_normal）か、賄いの後に恋人一人の後日談（STK11）。逆順・後日談2本・賄いの重複は受け付けない。
  ["ending_start", "epilogue_minto", "ending_normal", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "epilogue_minto", "epilogue_rio", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "ending_normal", "ending_normal", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "ending_normal", "epilogue_minto", "epilogue_rio", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "ending_salaryman_name", "ending_daily_smoke"],
  ["ending_start", "ending_normal", "epilogue_minto", "ending_salaryman_name"],
]) rejects(value, v => beginChapterFiveFinale(v, bad));
const FINALE = ["ending_start", "ending_normal", "ending_daily_smoke"];
assert.equal(beginChapterFiveFinale(value, FINALE), true);
assert.deepEqual(value.flags._ch5.finaleScenes, FINALE);
rejects(value, v => beginChapterFiveFinale(v, FINALE));
rejects(value, v => completeChapterFiveScene(v, "ending_normal"));
for (const id of FINALE) assert.equal(completeChapterFiveScene(value, id), true, id);
assert.equal(value.flags._ch5.part, "cleared");
assert.equal(value.flags._ch5_cleared, true);
assert.equal(value.phase, "cleared");
roundTrip(value);
rejects(value, v => completeChapterFiveScene(v, "ending_start"));

// スタッフロール（#517）: cleared になってから一度だけ確定する。確定前に再開すると、もう一度流す。
{
  const before = toFinale();
  assert.equal(chapterFiveCreditsPending(before), false, "Not before the finale is read");
  assert.equal(recordChapterFiveCredits(before), false);
  assert.equal(before.flags[CH5_CREDITS_FLAG], undefined);
  assert.equal(chapterFiveCreditsPending(value), true, "Pending right after the last ending scene");
  const resumed = structuredClone(value);
  assert.equal(chapterFiveCreditsPending(resumed), true, "A save closed during the roll plays it again");
  assert.equal(recordChapterFiveCredits(value), true);
  assert.equal(value.flags[CH5_CREDITS_FLAG], true);
  assert.equal(chapterFiveCreditsPending(value), false);
  assert.equal(recordChapterFiveCredits(value), false, "Recorded only once");
  assert.equal(value.flags._ch5.part, "cleared", "The roll does not change the chapter state");
  roundTrip(value);
}

// 真エンド（#1228 の周回解放条件）: 決着→フィナーレ→スタッフロールを流し終えたら到達。勝敗は問わない。
for (const won of [true, false]) {
  const ended = toBeforeSecond();
  assert.equal(recordChapterFiveSecondCup(ended, won ? { total: 90, category: "steady" } : { total: 55, category: "offband" }), true);
  for (const id of won ? [CH5_MATCH_SCENES.win, CH5_MATCH_SCENES.afterglow] : [CH5_MATCH_SCENES.loss])
    assert.equal(completeChapterFiveScene(ended, id), true, id);
  assert.equal(readAftermath(ended).length, CH5_AFTERMATH.length);
  assert.equal(ended.flags._ch5.won, won);
  assert.equal(chapterFiveTrueEndReached(ended), false, `Not before the finale (won: ${won})`);
  assert.equal(beginChapterFiveFinale(ended, FINALE), true);
  for (const id of FINALE.slice(0, -1)) assert.equal(completeChapterFiveScene(ended, id), true, id);
  assert.equal(ended.flags._ch5.part, "finale");
  ended.flags[CH5_CREDITS_FLAG] = true; // 旗だけ先に立っていても、フィナーレの途中では到達しない
  assert.equal(chapterFiveTrueEndReached(ended), false, `Not during the finale (won: ${won})`);
  delete ended.flags[CH5_CREDITS_FLAG];
  assert.equal(completeChapterFiveScene(ended, FINALE.at(-1)), true);
  assert.equal(ended.flags._ch5.part, "cleared");
  assert.equal(chapterFiveTrueEndReached(ended), false, `Not while the first roll is pending (won: ${won})`);
  assert.equal(recordChapterFiveCredits(ended), true);
  assert.equal(chapterFiveProgress(ended).tenYears, won ? 0 : undefined);
  assert.equal(chapterFiveTrueEndReached(ended), true, `Reached after the roll (won: ${won})`);
  assert.equal(chapterFiveTrueEndReached(structuredClone(ended)), true, "Read back from the save");
}

// フィナーレ（恋人の epilogue が入る分岐）も完走できる。賄い（ending_normal）を読んでから後日談へ進む（STK11）。
// 賄いを読まずに後日談だけを挟む旧保存の並び（名乗りあり・なし）も、そのまま最後まで読める。
for (const scenes of [
  ["ending_start", "ending_normal", "epilogue_minto", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "epilogue_minto", "ending_daily_smoke", "ending_salaryman_name"],
  ["ending_start", "epilogue_minto", "ending_daily_smoke"],
]) {
  const withEpilogue = toFinale();
  assert.equal(beginChapterFiveFinale(withEpilogue, scenes), true, scenes.join());
  for (const id of scenes.slice(0, -1)) assert.equal(completeChapterFiveScene(withEpilogue, id), true, id);
  assert.equal(withEpilogue.flags._ch5.part, "finale");
  const resumed = JSON.parse(JSON.stringify(withEpilogue));
  roundTrip(resumed);
  rejects(resumed, v => completeChapterFiveScene(v, scenes[0]));
  assert.equal(completeChapterFiveScene(resumed, scenes.at(-1)), true);
  assert.equal(resumed.flags._ch5.part, "cleared");
  assert.equal(resumed.flags._ch5_cleared, true);
  assert.equal(resumed.flags._ch5.finale, scenes.length);
  roundTrip(resumed);
}

// 恋人の後日談の接続（#517・STK11）: 保存の lovers から中間の場面が決まる。賄い（ending_normal）は誰でも読み、
// 恋人がちょうど一人ならその後に後日談を続ける。恋人なし・複数・未解決は賄いだけ（分岐の条件は変えていない）。
{
  const routes = readData("story_routes");
  const ending = value => selectStoryEnding(routes, value, chapterFiveEndingContext(routes, value));
  const COMMON = ["ending_start", "ending_normal", "ending_daily_smoke"];
  const single = toFinale();
  assert.deepEqual(chapterFiveEndingContext(routes, single), { present: [], accepted: [], unresolved: [] });
  assert.deepEqual(ending(single), COMMON, "No lover, no epilogue");
  for (const id of routes.heroine_ids) {
    const loved = toFinale();
    loved.lovers = [id];
    const scenes = ending(loved);
    assert.deepEqual(scenes, ["ending_start", "ending_normal", routes.romance[id].epilogue, "ending_daily_smoke"], id);
    assert(CH5_ENDING_IDS.includes(scenes[2]), `${scenes[2]} is loaded by ch5`);
    // ch5.js は、この並びの最後に鉄仮面さんの名乗りを足して固定する。
    assert.equal(beginChapterFiveFinale(loved, [...scenes, routes.ending.salaryman_name]), true, id);
  }
  const duplicated = toFinale();
  duplicated.lovers = ["rio", "rio", "steve"];
  assert.deepEqual(ending(duplicated), ["ending_start", "ending_normal", "epilogue_rio", "ending_daily_smoke"],
    "Duplicates and non-heroines are ignored");
  const two = toFinale();
  two.lovers = ["minto", "tsumugi"];
  assert.deepEqual(ending(two), COMMON, "Two lovers wait for the post-ending talk");
  const unresolved = toFinale();
  unresolved.lovers = ["minto"];
  unresolved.flags._story_shuraba_unresolved = true;
  assert.deepEqual(ending(unresolved), COMMON, "An unresolved conflict keeps the normal ending");
  // ending_daily_smoke（#5257）: 「軽めにできる？」の常連に、葉をほぐす → 吸い出しまで済ませて出す → 吸う間を見て炭を離す、の順。
  {
    const daily = files.ending.find(row => row.dialogue_id === "ending_daily_smoke").lines.map(line => line.text);
    const steps = ["いつもの袋を開けて、教わった手つきで葉をほぐす。", "ゆっくり蒸らし、吸い出しを済ませて、客の前に置いた。",
      "一口目から、次の一口までが、今日は少し長い。炭を一つ離した。", "……ああ、これ。やっぱり、ここ来ると落ち着く"].map(text => daily.indexOf(text));
    assert(steps.every((index, i) => index > 0 && (i === 0 || index === steps[i - 1] + 1)), `daily smoke order: ${steps}`);
  }
  // ending_normal: ペンを止めた理由（STK11）と、tonari の名前の由来の一往復。鉄仮面さんの名乗りと最後の画は変えない。
  const endingLines = id => files.ending.find(row => row.dialogue_id === id).lines.map(line => [line.speaker || "", line.text]);
  const normal = endingLines("ending_normal");
  const at = text => normal.findIndex(([, body]) => body === text);
  // 賄いの後半は、スミさんが tonari を譲る話（2026-11-27 STK72「自分の店を持てる」を、2026-12-12 #5275「はじめの店は tonari を続ける」で組み直し）。
  // 休みの日は、はじめがつむぎに頼む。店の名前は、最後の場面で『tonari』と「今度は、最後まで書けた」
  const order = ["裏返して、店の名前を書きかけたところで、ペンを止めた。",
    "三ヶ月目に決めた名前は、もう書けなかった。あれは、俺ひとりの城の名前だった。",
    "店はもう、お前が回してる。俺が言うことも、だいぶ減ったな",
    "スミさん。tonariって、どうしてこの名前なんですか",
    "客の隣に座れる店にしたかった……それだけだ",
    "……で、この店の話だ"].map(at);
  assert(order.every((index, i) => index >= 0 && (i === 0 || index === order[i - 1] + 1)), `ending_normal order: ${order}`);
  assert.deepEqual(order.map(index => normal[index][0]), ["", "", "sumi", "hajime", "sumi", "sumi"]);
  for (const text of ["次の更新で、ここの契約はお前の名前にする", "店ごと譲る。半分はまけとく。残りは、お前の手で返せ",
    "つむぎちゃんに、頼みます", "看板は掛け替えていい。名前は、それまでに決めとけ。今度は、書けるだろ"])
    assert(normal.some(([, body]) => body === text), text);
  // 駅の向こうの新店は出さない（#5275）
  assert(!files.ending.some(row => row.lines.some(line => /駅の向こう/.test(line.text || ""))), "No new shop across the station");
  assert(!normal.some(([, body]) => body === "tonariは任せた。お前の店の名前は、その先まで取っとけ"), "The old ending line is replaced");
  assert.deepEqual(endingLines("ending_salaryman_name").filter(([speaker]) => speaker).slice(0, 5).map(([, text]) => text), [
    "ダブルアップルにミント少し、ですね", "……今日の、[pause]良かったよ", "……笑いました？",
    "……表です。表克己。いつも、ありがとうございます", "ありがとうございます……また明日"]);
  // 名乗りの後はトロフィー。つむぎのノートの似顔を読んだ保存だけ、その後に『表さん』を書き足す一行（2026-11-24 添削 N9）
  {
    const name = files.ending.find(row => row.dialogue_id === "ending_salaryman_name");
    const trophy = name.lines.findIndex(line => line.text === "客が帰ったあと、カウンターのいちばん古いトロフィーを拭いた。");
    assert(trophy > 0, "The trophy line stays");
    // ノートの似顔は、つむぎ目線の新人編では初日（ch5_tsumugi_first_day）、旧来の並びでは自由場面の開店前の練習（#4253）。
    // 2026-12-19 TSG58 で猫から似顔に替えた（葉っぱ耳の猫は出さない・TSG15）
    const [first, tail] = name.lines.slice(trophy + 1, trophy + 3);
    assert.deepEqual([first.type, first.condition_type, first.dialogue, first.next_true],
      ["condition", "story_seen", "ch5_tsumugi_first_day", "omote_note"]);
    assert.deepEqual([tail.type, tail.condition_type, tail.dialogue, tail.next_true],
      ["condition", "story_seen", "ch5_tsumugi_little_notes", "omote_note"]);
    assert.match(name.branches.omote_note.find(line => line.type !== "sfx").text, /『表さん』/);
    for (const id of ["ch5_tsumugi_first_day", "ch5_tsumugi_little_notes"])
      assert(files.ch5_main.find(row => row.dialogue_id === id).lines
        .some(line => line.text?.includes("ネクタイを締めていた")), `The necktie portrait is in Tsumugi's notebook scene: ${id}`);
    // 終幕の最後（2026-11-27 オーナー「バトンが渡るとこにエモさ」）: 第1章の戸締まりの夜（ch1_sumi_closing）を、はじめ→つむぎで写す。
    // スミさんが数え直す（マスター・スミ・ひより・はじめ・つむぎ）。ひよりに会っていない保存では、はじめが聞き返す。最後は入口の灯り。
    const closing = files.ch1_sumi.find(row => row.dialogue_id === "ch1_sumi_closing").lines.map(line => line.text);
    assert(closing.includes("戸締まり、頼む。明日の朝、返せ") && closing.includes("暇だったからな"), "The first chapter's night is still there");
    const mirror = name.lines.slice(trophy + 3).map(line => line.text).filter(Boolean);
    for (const text of ["炭を扱う前に、息を吐くようになったね", "暇だったから", "戸締まり、頼める？ 明日の朝、返して",
      "マスター、俺、ひより、はじめ……それから、お前だ"]) assert(mirror.includes(text), text);
    assert(mirror.includes("スミさんが、昔からそうしてきたように。"));
    // 物語の最後は、半年後、tonari を継いだ最初の朝（#5275）。第1章の最初の一文と鍵束の重さを写し、「いらっしゃいませ」で終わる
    const shop = mirror.slice(mirror.indexOf("スミさんが、昔からそうしてきたように。") + 1);
    assert.equal(shop[0], "半年後。契約書の名前が変わって、最初の朝。");
    assert.equal(shop[1], "窓から差す光が、カウンターの木目を柔らかく照らしている。", "The first line of Chapter 1 (ch1_main)");
    for (const text of ["買い物メモの裏に、店の名前を書いた。『tonari』。今度は、最後まで書けた。", "……返さなくていい鍵もある",
      "手のひらの鍵束が、思ったより重かった。"])
      assert(shop.includes(text), text);
    const finale = name.lines.slice(name.lines.findIndex(line => line.type === "bg"));
    assert.equal(finale[0].bg, "res://assets/backgrounds/bg_tonari_inside_day.png", "The last morning is at tonari");
    assert(closing.includes("裏口の閉まる音。手のひらの鍵束が、思ったより重かった。"), "The first chapter's key ring line");
    assert.equal(shop.at(-1), "いらっしゃいませ");
    const met = name.lines.find(line => line.type === "condition" && line.condition_type === "met");
    assert.deepEqual([met.char_id, met.next_true, met.next_false], ["hiyori", "hiyori_met", "hiyori_unmet"]);
    assert.equal(name.branches.hiyori_unmet[0].text, "ひより？");
    // 終幕の開始: 帰ってきたスミさんに、はじめが「おかえりなさい」を返す
    assert.deepEqual(endingLines("ending_start").filter(([speaker]) => speaker).slice(0, 3).map(([, text]) => text),
      ["おかえりなさい、スミさん", "……ここは、もうお前の店だろ", "スミさんが帰ってくる店でもあるんで"]);
  }

// つむぎ目線の新人編（#4253）: 面接は判明の一行まで名前・一人称・店名を出さない。つむぎ目線の間は本人の立ち絵を出さず、
// はじめは立ち絵を明示する。三人目で視点がはじめに戻る（はじめの立ち絵を下げ、以後つむぎの立ち絵を出す）。恋愛状態で分けない。
{
  const scene = id => files.ch5_main.find(row => row.dialogue_id === id);
  const interview = scene("ch5_tsumugi_interview").lines;
  const reveal = interview.findIndex(line => line.speaker === "hajime" && line.text === "つむぎちゃん？");
  assert(reveal > 0, "The applicant is revealed by Hajime's call");
  const before = interview.slice(0, reveal);
  assert(before.every(line => !line.text || !/つむぎ|はじめ|tonari|スミ|私|俺|パーカー|タブレット/.test(line.text)), "Nothing gives her away before the call");
  assert.deepEqual(before.filter(line => line.speaker).map(line => [line.speaker, line.text]), [["???", "……あの。面接、ここで合ってますか"]]);
  assert.equal(interview[reveal - 1].type, "bg", "The tonari background appears with the reveal");
  const pov = ["ch5_tsumugi_interview", "ch5_tsumugi_first_day", "ch5_tsumugi_lessons", "ch5_tsumugi_cough", "ch5_tsumugi_doctor",
    "ch5_tsumugi_look_first", "ch5_tsumugi_full_house"];
  for (const id of pov) {
    const rows = [...scene(id).lines, ...Object.values(scene(id).branches || {}).flat()];
    for (const line of rows) {
      if (line.speaker === "tsumugi") assert.equal(line.portrait, false, `${id}: Tsumugi is the viewpoint (${line.text})`);
      if (line.speaker === "hajime") assert.equal(line.portrait, "hajime", `${id}: Hajime is seen (${line.text})`);
      assert(!line.text || !/^（/.test(line.text) || line.speaker === "", `${id}: her inner voice has no name tag`);
      assert(line.condition_type !== "romance" && line.condition_type !== "lover", `${id}: same story for every romance state`);
    }
  }
  const third = scene("ch5_tsumugi_third").lines;
  const swap = third.findIndex(line => line.type === "hide_portrait" && line.char_id === "hajime");
  assert(swap > 0 && third[swap - 1].text === "（……今日は、ホースを置くまで待つ日だ）", "She answers her interview question herself");
  assert.equal(third[swap + 1].type, "fx");
  assert(third.slice(0, swap).every(line => line.speaker !== "tsumugi" || line.portrait === false));
  assert(third.slice(swap).every(line => line.speaker !== "hajime" || line.portrait === undefined), "Back to Hajime's eyes");
  assert(third.slice(swap).some(line => line.text === "つむぎは、俺がホースを置くまで、何も言わなかった。"));
  assert.equal(third.at(-1).text, "（……休みの日は、つむぎちゃんが開ける）");
  // 煙の色は、つむぎ目線の地の文だけに出す本人の知覚。はじめ目線へ戻った後と橋渡しには出さない。
  const colorLines = id => scene(id).lines.filter(line => line.speaker === "" && /色/.test(line.text || "")).length;
  for (const id of ["ch5_tsumugi_first_day", "ch5_tsumugi_cough", "ch5_tsumugi_look_first"]) assert(colorLines(id) >= 1, id);
  assert(!third.slice(swap).some(line => /色/.test(line.text || "")), "No smoke colors in Hajime's eyes");
  assert.equal(colorLines("ch5_shop_hands"), 0);
  // 教わった手つきを名前と一緒に渡す（2026-11-27 オーナー）。どの保存でも会っている大会の相手だけを名指しし、
  // つむぎはその人の手を描く（2026-12-19 TSG58 で猫から手に替えた。六つとも、はじめに渡った手）
  const lessons = scene("ch5_tsumugi_lessons").lines.map(line => line.text || "");
  for (const name of ["なる", "スティーブ", "ヴォルク", "洞吹", "太陽", "王煙楼"]) assert(lessons.some(text => text.includes(name)), name);
  assert(lessons.includes("（……全部、はじめさんなのに）"));
  assert(lessons.includes("描き終えたページを見た。手が、六つ並んでいる。"));
  // 第5章のつむぎの場面に、猫の落書きと葉っぱ耳の猫を残さない（TSG15・TSG58）。旧来の並びの自由場面・送り出し・終幕の黒板も同じ
  {
    const shops = readData("dialogue/ch5_shops").dialogues;
    const rows = [...CH5_PROLOGUE.map(entry => scene(entry.id)), scene("ch5_match_day_arrival"),
      ...["serving", "makes_for_hajime", "busy_night", "little_notes", "counsel", "menu_board"].map(id => scene(`ch5_tsumugi_${id}`)),
      shops.find(row => row.dialogue_id === "ch5_tsumugi_oshi"),
      ...["ending_salaryman_name", "epilogue_tsumugi"].map(id => files.ending.find(row => row.dialogue_id === id))];
    for (const row of rows) {
      for (const line of [...row.lines, ...Object.values(row.branches || {}).flat()]) {
        assert(!/葉っぱの耳|葉の耳/.test(line.text || ""), `${row.dialogue_id}: ${line.text}`);
        if (row.dialogue_id.startsWith("ch5_") && row.dialogue_id !== "ch5_tsumugi_oshi") assert(!/猫/.test(line.text || ""), `${row.dialogue_id}: ${line.text}`);
      }
      for (const choice of row.lines.filter(line => line.type === "choice"))
        assert(![choice.prompt, ...choice.choices.map(option => option.text)].some(text => /猫/.test(text || "")), row.dialogue_id);
    }
  }
  // 在学中のバイト（TSG34）: 面接で、大学へは最低限通い、授業のない日にシフトを入れる。課題「光」は講評展示で出し直せる
  const asked = scene("ch5_tsumugi_interview").lines.map(line => line.text);
  for (const text of ["……行ってます。最低限、ですけど。シフトは、授業のない日に", "課題は、……講評展示で、もう一回出せるんです。光の"])
    assert(asked.includes(text), text);
  // 満席の夜の三番と五番はプレイヤーが選ぶ。どちらも失敗にしない（両方の分岐に戻り先の台詞がある）。
  const house = scene("ch5_tsumugi_full_house");
  const choice = house.lines.find(line => line.type === "choice");
  assert.deepEqual(choice.choices.map(option => option.next), ["five_first", "three_first"]);
  for (const key of ["five_first", "three_first"]) assert(house.branches[key].length >= 2, key);
  assert.equal(house.lines.at(-1).text, "声は、裏返らなかった。");
  // 課題のやり直し（TSG36・TSG58）: 閉店後、炭場のはじめの手と赤い炭を一枚だけ描いて止める（第1章の何十枚からの変化）。
  // その後で黒板の相談。翌朝の黒板は灯りの点いた夜のカウンター（明るいところから描く）
  const houseText = house.lines.map(line => line.text);
  const one = houseText.indexOf("（……一枚で、足りてる）");
  assert(one > 0 && one < houseText.indexOf("……はじめさん。相談が、あります"), "One drawing before the blackboard talk");
  assert(houseText.includes("描いたのは、夜のカウンター。灯りが一つと、煙の上がる台。"));
  // #4647 の黒板Bの縦スチル（葉っぱ耳の猫）は、すぐ近くに別のスチルがあるので画像ごと外した（2026-12-19 オーナー「はっきり削れるやつは消して」・SCT01）。黒板の文は残す。
  assert(!house.lines.some(line => line.type === "show_cg" || line.type === "hide_cg"), "No still on the chalkboard morning");
  // 三人目の冒頭（つむぎ目線）: 前の日の黒板を消せた朝と、講評展示の一行。「足りない」（第1章）→「ない」（第3章）→「ある」
  const thirdText = third.map(line => line.text);
  const shown = thirdText.indexOf("「光が、あるね」");
  assert(shown > thirdText.indexOf("端から、ゆっくり消した。手は、止まらなかった。") && shown < thirdText.indexOf("はじめさんの、休みの日。昼のtonariは、私の番だった。"),
    "The critique comes after the board is wiped and before Hajime arrives");
  assert(shown < swap, "Only Tsumugi knows the critique");
  // はじめの呼び方は「つむぎちゃん」のまま（2026-11-27 オーナー）。第5章の話し言葉に呼び捨てを残さない。
  for (const row of files.ch5_main) {
    for (const line of [...row.lines, ...Object.values(row.branches || {}).flat()]) {
      if (line.speaker === "hajime" && line.text?.includes("つむぎ")) assert.match(line.text, /つむぎちゃん/, `${row.dialogue_id}: ${line.text}`);
    }
  }
  // 深化（2026-11-27 オーナー）: 対決のきっかけ・育成の苦悩・博士とつむぎ・送り出し。新人編の場面を読んだ保存だけに出す行は
  // story_seen で分け、旧来の並びの保存（新人編を読んでいない）では読まない。
  const gated = (id, key) => {
    const row = scene(id);
    const line = row.lines.find(item => item.type === "condition" && item.next_true === key);
    assert(line && line.condition_type === "story_seen" && row.branches[key]?.length, `${id}: ${key}`);
    return line.dialogue;
  };
  const opening = scene("ch5_opening").lines.map(line => line.text);
  assert(opening.includes("作れるのは、君だけです。新人は動画をなぞって、外す"), "The world-final video is the doctor's reason to challenge");
  assert.equal(gated("ch5_opening", "cough_confess"), "ch5_tsumugi_cough");
  assert.match(scene("ch5_opening").branches.cough_confess[0].text, /私です/);
  assert.equal(gated("ch5_opening", "manual_echo"), "ch5_shop_hands");
  assert(scene("ch5_shop_hands").lines.some(line => line.text?.includes("『つむぎちゃんへ』")), "The unfinished manual");
  assert.equal(gated("ch5_copy_first_cup", "cough_echo"), "ch5_tsumugi_cough");
  assert.equal(gated("ch5_unrecorded_day", "unsaid"), "ch5_tsumugi_cough");
  const arrival = scene("ch5_match_day_arrival");
  const sendoff = arrival.lines.find(line => line.next_true === "sendoff");
  assert.equal(sendoff?.condition_type, "story_seen");
  assert.equal(sendoff.dialogue, "ch5_tsumugi_full_house");
  assert.deepEqual(arrival.branches[sendoff.next_false], [{
    type: "condition", condition_type: "story_seen", dialogue: "ch5_tsumugi_menu_board", next_true: "sendoff",
  }], "The old blackboard scene also unlocks the send-off");
  assert.equal(arrival.lines.filter(line => line.next_true === "sendoff").length, 1);
  assert(arrival.branches.sendoff.some(line => line.text === "いってらっしゃい、はじめさん"));
  // #5225: 新人編の2択の答えは、後の場面で一言だけ返る。答えた場面は返る場面より前に読み（新人編の順）、
  // 記録の無い保存では返る場面を台本どおりに読む（どの条件にも next_false の行を足さない）。
  const order = CH5_PROLOGUE.map(entry => entry.id);
  for (const [setIn, readIn, flags] of [
    ["ch5_tsumugi_first_day", "ch5_tsumugi_third", ["_ch5_face_evening", "_ch5_face_kept"]],
    ["ch5_tsumugi_lessons", "ch5_match_day_arrival", ["_ch5_cat_timer", "_ch5_cat_dragon"]],
    ["ch5_tsumugi_doctor", "ch5_doctor_cocreation", ["_ch5_doctor_smoke", "_ch5_doctor_light"]],
  ]) {
    const source = scene(setIn), target = scene(readIn);
    const choice = source.lines.find(line => line.type === "choice" && line.choices.every(option => source.branches[option.next]));
    assert(choice, `${setIn}: a choice records the answer`);
    assert.deepEqual(choice.choices.map(option => source.branches[option.next].find(line => line.type === "set_flag")?.flag), flags, setIn);
    assert(order.indexOf(setIn) >= 0 && (order.indexOf(readIn) < 0 || order.indexOf(setIn) < order.indexOf(readIn)), `${setIn} before ${readIn}`);
    const rows = [...target.lines, ...Object.values(target.branches || {}).flat()];
    const reads = rows.filter(line => line.type === "condition" && flags.includes(line.flag));
    assert.deepEqual([...new Set(reads.map(line => line.flag))].sort(), [...flags].sort(), `${readIn}: both answers come back`);
    for (const line of reads) {
      assert(target.branches[line.next_true]?.length, `${readIn}: ${line.next_true}`);
      // 「そうでなければ」の先は、もう一方の答えを確かめる条件だけ（記録の無い保存には何も足さない）
      if (line.next_false !== undefined) assert.deepEqual(target.branches[line.next_false].map(row => reads.includes(row)), [true], readIn);
    }
  }
  // 巻頭ポエムは新人編の保存では挑戦状の直前、章題は面接の後（ch5.js）。旧来の並びは章題の前のまま。
  const runner = readFileSync(new URL("../js/chapters/ch5.js", import.meta.url), "utf8");
  assert.match(runner, /scene\.id === CH5_BEFORE_TITLE/);
  assert.match(runner, /id === "ch5_opening" && chapterFiveProgress\(state\)\.prologueRoute === CH5_TSUMUGI_ROUTE && !chapterFiveRead\(state, id\)/);
}
  // 終幕を何度も閉じない（C9・STK27）: 日常の場面の次が名乗りなら、ch5.js はカードを挟まず続けて読む。並びと保存の形は変えない。
  assert.match(readFileSync(new URL("../js/chapters/ch5.js", import.meta.url), "utf8"),
    /FINALE_CONTINUES = Object\.freeze\(\{ ending_daily_smoke: "ending_salaryman_name" \}\)/);
}

// スタッフロールの後の修羅場と話し直し（IR32）: 恋人なし・1人は何も足さない。2人以上は共通のエンディング→スタッフロール→
// 修羅場（開始→恋人ごとの反応→謝罪→話し直しの決意）→一人ずつの話し直し。読んだ人から未解決を外す。報酬は付けない。
{
  const routes = readData("story_routes");
  const toCleared = (lovers, flags = {}) => {
    const save = toFinale();
    save.lovers = [...lovers];
    Object.assign(save.flags, flags);
    const scenes = selectStoryEnding(routes, save, chapterFiveEndingContext(routes, save));
    assert.equal(beginChapterFiveFinale(save, scenes), true);
    for (const id of scenes) assert.equal(completeChapterFiveScene(save, id), true, id);
    return save;
  };
  const credits = save => { assert.equal(recordChapterFiveCredits(save), true); return save; };
  // 読む: 謝罪の台本は読んでいる間に _story_shuraba_unresolved を立てる（engine の set_flag）。ここではそれを再現する。
  const read = (save, id) => {
    if (id === CH5_POST_ENDING.close) save.flags._story_shuraba_unresolved = true;
    assert.equal(completeChapterFivePostEnding(save, id), true, id);
    roundTrip(save);
  };
  const readAll = save => {
    const order = [];
    for (let next; (next = chapterFivePostEndingNext(save));) { read(save, next.id); order.push(next.id); }
    return order;
  };
  const untouched = save => ({ money: save.money, stats: save.stats, statXp: save.statXp, day: save.day, slot: save.slot,
    stamina: save.stamina, phase: save.phase, finaleScenes: save.flags._ch5.finaleScenes, finale: save.flags._ch5.finale });

  // 恋人なし・1人: 並びは空で固定し、何も読まない（完了カード、初回はタイトルへ）。
  for (const lovers of [[], ["rio"]]) {
    const save = toCleared(lovers);
    assert.deepEqual(save.flags._ch5.finaleScenes, lovers.length
      ? ["ending_start", "ending_normal", "epilogue_rio", "ending_daily_smoke"]
      : ["ending_start", "ending_normal", "ending_daily_smoke"]);
    assert.equal(chapterFivePostEndingUndecided(save), false, "Not before the roll");
    rejects(save, v => beginChapterFivePostEnding(v, chapterFivePostEndingPlan(routes, v)));
    credits(save);
    assert.equal(chapterFivePostEndingUndecided(save), true);
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan, { kind: "none", scenes: [], unresolved: [] }, `lovers: ${lovers}`);
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    assert.deepEqual(save.flags._ch5.postEnding, { scenes: [], step: 0, unresolved: [] });
    assert.equal(chapterFivePostEndingUndecided(save), false, "Decided once");
    assert.equal(chapterFivePostEndingNext(save), null);
    rejects(save, v => beginChapterFivePostEnding(v, plan));
    rejects(save, v => completeChapterFivePostEnding(v, CH5_POST_ENDING.open));
    roundTrip(save);
  }

  // 新しいフィナーレは名乗りを読んでからクリア。3場面の旧保存は上で継続検証する。
  {
    const reading = toFinale();
    const scenes = ["ending_start", "ending_normal", "ending_daily_smoke", "ending_salaryman_name"];
    assert.equal(beginChapterFiveFinale(reading, scenes), true);
    for (const id of scenes.slice(0, -1)) assert.equal(completeChapterFiveScene(reading, id), true, id);
    assert.equal(reading.flags._ch5.part, "finale");
    const resumed = JSON.parse(JSON.stringify(reading));
    assert.equal(completeChapterFiveScene(resumed, "ending_salaryman_name"), true);
    assert.equal(resumed.flags._ch5.part, "cleared");
    roundTrip(resumed);
  }

  // 恋人2人・3人: 修羅場はその場の恋人全員の反応を、弱い怒りから強い怒りへの固定順で（2026-12-03 オーナー決定・Issue #4690）。
  // 話し直しは恋人になった順に一人ずつ（反応の並びには合わせない）。
  for (const [lovers, reactions] of [[["minto", "tsumugi"], ["minto", "tsumugi"]], [["rio", "hiyori", "samechan"], ["rio", "samechan", "hiyori"]]]) {
    const save = credits(toCleared(lovers));
    assert.deepEqual(save.flags._ch5.finaleScenes, ["ending_start", "ending_normal", "ending_daily_smoke"],
      "Two or more lovers keep the common ending before the roll");
    assert.equal(chapterFiveTrueEndReached(save), true, "The true end is the roll; the talk comes after it");
    assert.deepEqual(chapterFivePostEndingContext(routes, save), { present: lovers, unresolved: [] });
    const plan = chapterFivePostEndingPlan(routes, save);
    const conflict = [CH5_POST_ENDING.open, ...reactions.map(id => CH5_CONFLICT_SCENES[id]), CH5_POST_ENDING.close,
      CH5_POST_ENDING.pending];
    const talks = lovers.map(id => CH5_TALK_SCENES[id]);
    assert.deepEqual(plan, { kind: "conflict", scenes: [...conflict, ...talks, CH5_POST_ENDING.aftercare], unresolved: lovers });
    const before = untouched(save);
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    rejects(save, v => beginChapterFivePostEnding(v, plan));
    assert.deepEqual(chapterFivePostEndingUnresolved(save), lovers);
    assert.deepEqual(chapterFivePostEndingNext(save), { id: CH5_POST_ENDING.open, talk: null, index: 0, total: lovers.length });
    // 今読むべき場面だけ。先の反応・話し直しや、別の恋人の場面は確定しない。
    for (const wrong of [CH5_CONFLICT_SCENES[reactions[0]], CH5_POST_ENDING.close, talks[0], CH5_CONFLICT_SCENES.ageha, "ending_normal"])
      rejects(save, v => completeChapterFivePostEnding(v, wrong));
    // 修羅場の途中で保存→読み込み: 読み終えた場面の次から。
    read(save, CH5_POST_ENDING.open);
    read(save, CH5_CONFLICT_SCENES[reactions[0]]);
    const midConflict = JSON.parse(JSON.stringify(save));
    assert.equal(chapterFivePostEndingNext(midConflict).id, CH5_CONFLICT_SCENES[reactions[1]], "Resumes mid-conflict");
    rejects(midConflict, v => completeChapterFivePostEnding(v, CH5_POST_ENDING.open));
    for (const id of conflict.slice(2)) read(save, id);
    assert.equal(save.flags._story_shuraba_unresolved, true, "The apology leaves it unresolved");
    assert.deepEqual(chapterFivePostEndingUnresolved(save), lovers, "Nobody is resolved by the apology alone");
    // 話し直しは一人ずつ。読んだ人だけ未解決から外れ、途中で保存→読み込みしても次の人から。
    assert.deepEqual(chapterFivePostEndingNext(save), { id: talks[0], talk: lovers[0], index: 1, total: lovers.length });
    read(save, talks[0]);
    assert.deepEqual(chapterFivePostEndingUnresolved(save), lovers.slice(1));
    assert.equal(save.flags._story_shuraba_unresolved, true, "Still unresolved while someone waits");
    const midTalk = JSON.parse(JSON.stringify(save));
    assert.deepEqual(chapterFivePostEndingNext(midTalk), { id: talks[1], talk: lovers[1], index: 2, total: lovers.length });
    rejects(midTalk, v => completeChapterFivePostEnding(v, talks[0]));
    // 最後の話し直しの後、スミさんの締め（STK12）を一度だけ読んで終わる。締めは話し直しの数に入れない。
    const afterTalks = JSON.parse(JSON.stringify(save));
    for (const id of talks.slice(1)) read(afterTalks, id);
    assert.deepEqual(chapterFivePostEndingNext(afterTalks), { id: CH5_POST_ENDING.aftercare, talk: null, index: 0, total: lovers.length });
    assert.equal(afterTalks.flags._story_shuraba_unresolved, undefined, "Released by the talks, before the closing");
    assert.deepEqual(readAll(save), [...talks.slice(1), CH5_POST_ENDING.aftercare]);
    assert.deepEqual(chapterFivePostEndingUnresolved(save), []);
    assert.equal(save.flags._story_shuraba_unresolved, undefined, "Released after every talk");
    assert.equal(chapterFivePostEndingNext(save), null);
    for (const id of [...conflict, ...talks, CH5_POST_ENDING.aftercare]) assert.equal(save.flags._ch5.read[id], true, id);
    rejects(save, v => completeChapterFivePostEnding(v, talks.at(-1)));
    assert.deepEqual(untouched(save), before, "The post-ending pays nothing and does not move the day or the finale");
    assert.deepEqual(save.lovers, lovers, "Nobody is dumped or forgiven by the talk");
    assert.equal(save.flags._ch5.part, "cleared");
    assert.equal(chapterFiveTrueEndReached(save), true);
  }

  // 打ち上げで修羅場が済んでいれば（PTY02）、二度起こさず話し直しの決意→話し直しだけ。
  // 旧保存（反応まで読んだ恋人の記録 _ch5_party_conflict が無い）は区別できないので、従来どおり恋人全員が未解決（#2815）。
  {
    const save = credits(toCleared(["tsumugi", "ageha"], { _ch5_after_party: true, _story_shuraba_unresolved: true }));
    assert.equal(save.flags._ch5.finaleScenes[1], "ending_normal");
    assert.deepEqual(chapterFivePostEndingContext(routes, save), { present: [], unresolved: ["tsumugi", "ageha"] });
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan, { kind: "pending", scenes: [CH5_POST_ENDING.pending, CH5_TALK_SCENES.tsumugi, CH5_TALK_SCENES.ageha,
      CH5_POST_ENDING.aftercare], unresolved: ["tsumugi", "ageha"] });
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    assert.deepEqual(readAll(save), plan.scenes);
    assert.equal(save.flags._story_shuraba_unresolved, undefined);
  }
  // 打ち上げで修羅場が起きなかった（その時は恋人が1人だった）なら、スタッフロールの後に修羅場から。
  {
    const save = credits(toCleared(["mashiro", "rio"], { _ch5_after_party: true }));
    assert.equal(chapterFivePostEndingPlan(routes, save).kind, "conflict");
  }
  const CONFLICT_CALL_IDS = Object.values(CH5_CALL_SCENES);
  // #2815: 打ち上げで反応まで読んだ恋人（_ch5_party_conflict）と、その後に恋人になった相手（持ち越しの告白）を区別する。
  const party = (lovers, reacted) => credits(toCleared(lovers,
    { _ch5_after_party: true, _story_shuraba_unresolved: true, _ch5_party_conflict: reacted }));
  // 打ち上げの後に一人だけ増えた場合、打ち明けとその人の返事を決意の場面で読む。
  const pending = files.ending.find(scene => scene.dialogue_id === CH5_POST_ENDING.pending);
  for (const id of routes.heroine_ids) {
    const others = routes.heroine_ids.filter(other => other !== id);
    const reacted = others.slice(0, 2);
    const save = party([...reacted, id], reacted);
    assert(beginChapterFivePostEnding(save, chapterFivePostEndingPlan(routes, save)));
    const lines = chapterFiveRelationshipDialogue(structuredClone(save), pending).lines;
    assert(lines.some(line => line.text?.includes("他にも恋人")));
    assert.deepEqual([...new Set(lines.map(line => line.speaker).filter(who => who && who !== "hajime"))], [id]);
    assert.deepEqual(lines.slice(-pending.lines.length), pending.lines);
    for (const other of [party(reacted, reacted), party([...reacted, id], undefined), party([...reacted, id, others[2]], reacted)]) {
      assert.equal(chapterFiveRelationshipDialogue(other, pending), pending, "Only a single new lover gets a separate call");
    }
  }
  // 地元の恋人だけの修羅場の後、何も増えない: 反応済みの2人の話し直しだけ（反応を二度読まない）。
  {
    const save = party(["tsumugi", "minto"], ["tsumugi", "minto"]);
    assert.deepEqual(chapterFivePostEndingContext(routes, save), { present: [], unresolved: ["tsumugi", "minto"] });
    assert.deepEqual(chapterFivePostEndingPlan(routes, save), { kind: "pending",
      scenes: [CH5_POST_ENDING.pending, CH5_TALK_SCENES.tsumugi, CH5_TALK_SCENES.minto, CH5_POST_ENDING.aftercare],
      unresolved: ["tsumugi", "minto"] });
  }
  // 2026-12-05（Issue #4690）: 打ち上げの修羅場のお開きの後にスミさんの締めを読んでいれば（_ch5_party_sumi_cover）、
  // スタッフロールの後には足さない（二度読まない）。話し直しを読み終えたら、そのまま締めのリザルトへ。
  {
    const save = credits(toCleared(["tsumugi", "minto"], { _ch5_after_party: true, _story_shuraba_unresolved: true,
      _ch5_party_conflict: ["tsumugi", "minto"], _ch5_party_sumi_cover: true }));
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan, { kind: "pending", scenes: [CH5_POST_ENDING.pending, CH5_TALK_SCENES.tsumugi, CH5_TALK_SCENES.minto],
      unresolved: ["tsumugi", "minto"] }, "Sumi's talk was read at the party");
    assert.equal(beginChapterFivePostEnding(save, plan), true, "a plan without the tail is valid");
    for (const id of plan.scenes) { assert.equal(chapterFivePostEndingNext(save).id, id); assert.equal(completeChapterFivePostEnding(save, id), true); }
    assert.equal(chapterFivePostEndingNext(save), null, "nothing follows the last talk");
    assert.equal(save.flags._ch5.read[CH5_POST_ENDING.aftercare], undefined, "Sumi's talk is not read twice");
  }
  // 打ち上げで修羅場が起きなかったなら、スタッフロールの後の修羅場の後に、従来どおりスミさんの締めを一度。
  {
    const save = credits(toCleared(["mashiro", "rio"], { _ch5_after_party: true }));
    assert.equal(chapterFivePostEndingPlan(routes, save).scenes.at(-1), CH5_POST_ENDING.aftercare);
  }
  // ヌール＋地元の恋人の修羅場（ヌールはテレビ電話）の後: 二人とも反応済み。話し直しだけで、着信も反応も読み直さない。
  {
    const save = party(["noor", "tsumugi"], ["noor", "tsumugi"]);
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan.scenes, [CH5_POST_ENDING.pending, CH5_TALK_SCENES.noor, CH5_TALK_SCENES.tsumugi, CH5_POST_ENDING.aftercare]);
  }
  // 修羅場の後に凛想が恋人になった（第4章までの恋愛ルートの持ち越しの告白）: 凛想は反応を読んでいないので話し直しへ送らない。
  // 「説明して、って言ったよね」（shuraba_rio の発話の引用）を、読んでいない人に読ませない。
  {
    const save = party(["tsumugi", "minto", "rio"], ["tsumugi", "minto"]);
    assert.deepEqual(chapterFivePostEndingContext(routes, save), { present: ["rio"], unresolved: ["tsumugi", "minto"] });
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan, { kind: "pending",
      scenes: [CH5_POST_ENDING.pending, CH5_TALK_SCENES.tsumugi, CH5_TALK_SCENES.minto, CH5_POST_ENDING.aftercare],
      unresolved: ["tsumugi", "minto"] });
    assert(!plan.scenes.includes(CH5_TALK_SCENES.rio) && !plan.scenes.includes(CH5_CONFLICT_SCENES.rio));
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    assert.deepEqual(readAll(save), plan.scenes);
    assert.equal(save.flags._story_shuraba_unresolved, undefined, "Released after the talks of those who reacted");
    assert.deepEqual(save.lovers, ["tsumugi", "minto", "rio"], "Nobody is dumped or forgiven");
  }
  // 修羅場の後に2人が恋人になった（凛想とドバイのヌール）: その2人の修羅場を、ヌールの着信から読む。反応済みの2人は反応を読み直さない。
  {
    const save = party(["tsumugi", "minto", "rio", "noor"], ["tsumugi", "minto"]);
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan, { kind: "conflict", scenes: [CH5_CALL_SCENES.noor, CH5_POST_ENDING.open,
      CH5_CONFLICT_SCENES.rio, CH5_CONFLICT_SCENES.noor, CH5_POST_ENDING.close, CH5_POST_ENDING.pending,
      CH5_TALK_SCENES.tsumugi, CH5_TALK_SCENES.minto, CH5_TALK_SCENES.rio, CH5_TALK_SCENES.noor, CH5_POST_ENDING.aftercare],
      unresolved: ["tsumugi", "minto", "rio", "noor"] });
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    assert.deepEqual(chapterFivePostEndingNext(save), { id: CH5_CALL_SCENES.noor, talk: null, index: 0, total: 4 });
    read(save, CH5_CALL_SCENES.noor);
    const resumed = JSON.parse(JSON.stringify(save));
    roundTrip(resumed);
    assert.equal(chapterFivePostEndingNext(resumed).id, CH5_POST_ENDING.open, "LOAD after the call resumes at the open, not the call");
    assert.deepEqual(readAll(save), plan.scenes.slice(1));
  }
  // 打ち上げでは修羅場にならず（恋人はヌールだけ・お祝いの着信）、その後に地元の恋人が増えた: スタッフロールの後の修羅場で、
  // 開始（はじめの打ち明け）より前にヌールのテレビ電話をつなぐ。地元の恋人だけなら着信を挟まない。
  {
    const save = credits(toCleared(["noor", "tsumugi"], { _ch5_after_party: true }));
    const plan = chapterFivePostEndingPlan(routes, save);
    assert.deepEqual(plan.scenes.slice(0, 2), [CH5_CALL_SCENES.noor, CH5_POST_ENDING.open]);
    assert.equal(beginChapterFivePostEnding(save, plan), true);
    assert.deepEqual(readAll(save), plan.scenes);
    assert(!chapterFivePostEndingPlan(routes, credits(toCleared(["minto", "rio"]))).scenes.some(id => CONFLICT_CALL_IDS.includes(id)));
  }
  // 着信は修羅場の開始の前だけ。開始の後や、修羅場の無い並びには置けない。
  for (const scenes of [
    [CH5_POST_ENDING.open, CH5_CALL_SCENES.noor, CH5_CONFLICT_SCENES.noor, CH5_CONFLICT_SCENES.tsumugi, CH5_POST_ENDING.close,
      CH5_POST_ENDING.pending, CH5_TALK_SCENES.noor],
    [CH5_CALL_SCENES.noor, CH5_POST_ENDING.pending, CH5_TALK_SCENES.noor],
  ]) {
    const save = credits(toCleared(["noor", "tsumugi"]));
    assert.equal(beginChapterFivePostEnding(save, { scenes, unresolved: ["noor"] }), false, scenes.join(","));
  }
  // 恋人がいないのに未解決の印だけ残る保存は、話し直す相手がいないので何も足さない。
  {
    const save = credits(toCleared([], { _story_shuraba_unresolved: true }));
    assert.deepEqual(chapterFivePostEndingPlan(routes, save), { kind: "none", scenes: [], unresolved: [] });
  }

  // 旧保存: この接続より前にスタッフロールまで見終えた保存（postEnding なし）も読めて、次に開いた時に並びを決める。
  {
    const legacy = JSON.parse(JSON.stringify(credits(toCleared(["minto", "rio"]))));
    assert.equal(legacy.flags._ch5.postEnding, undefined);
    roundTrip(legacy);
    assert.equal(chapterFivePostEndingUndecided(legacy), true);
    assert.equal(beginChapterFivePostEnding(legacy, chapterFivePostEndingPlan(routes, legacy)), true);
    assert.equal(chapterFivePostEndingNext(legacy).id, CH5_POST_ENDING.open);
    // 旧版で固定したフィナーレ（読みかけ）は差し替えない。恋人が2人なら、読み終えてスタッフロールの後に修羅場へ。
    const reading = toFinale();
    reading.lovers = ["minto", "rio"];
    assert.equal(beginChapterFiveFinale(reading, ["ending_start", "ending_normal", "ending_daily_smoke"]), true);
    assert.equal(completeChapterFiveScene(reading, "ending_start"), true);
    const resumed = JSON.parse(JSON.stringify(reading));
    rejects(resumed, v => beginChapterFiveFinale(v, ["ending_start", "epilogue_minto", "ending_daily_smoke"]));
    assert.equal(chapterFivePostEndingUndecided(resumed), false, "Not during the finale");
    for (const id of ["ending_normal", "ending_daily_smoke"]) assert.equal(completeChapterFiveScene(resumed, id), true, id);
    credits(resumed);
    assert.equal(chapterFivePostEndingPlan(routes, resumed).kind, "conflict");
  }

  // 締め（STK12）を足す前に並びを固定した保存: 締めは読まず、話し直しを読み終えたら終わる（壊れた保存にしない）。
  {
    const save = credits(toCleared(["minto", "tsumugi"]));
    const plan = chapterFivePostEndingPlan(routes, save);
    const legacyPlan = { scenes: plan.scenes.filter(id => id !== CH5_POST_ENDING.aftercare), unresolved: plan.unresolved };
    assert.equal(beginChapterFivePostEnding(save, legacyPlan), true);
    roundTrip(save);
    assert.deepEqual(readAll(save), legacyPlan.scenes);
    assert.equal(chapterFivePostEndingNext(save), null);
    // 締めは末尾だけ。話し直しの途中や、修羅場の前には置けない。
    const fresh = () => credits(toCleared(["minto", "tsumugi"]));
    const mid = [...legacyPlan.scenes]; mid.splice(mid.length - 1, 0, CH5_POST_ENDING.aftercare);
    assert.equal(beginChapterFivePostEnding(fresh(), { scenes: mid, unresolved: plan.unresolved }), false);
    assert.equal(beginChapterFivePostEnding(fresh(), { scenes: [CH5_POST_ENDING.aftercare, ...legacyPlan.scenes], unresolved: plan.unresolved }), false);
  }

  // 壊れた並びの保存は throw。決めるのはスタッフロールの後だけ。
  const decided = () => {
    const save = credits(toCleared(["minto", "tsumugi"]));
    assert.equal(beginChapterFivePostEnding(save, chapterFivePostEndingPlan(routes, save)), true);
    return save;
  };
  for (const change of [
    save => { delete save.flags[CH5_CREDITS_FLAG]; },
    save => { save.flags._ch5.postEnding.step = 99; },
    save => { save.flags._ch5.postEnding.step = -1; },
    save => { save.flags._ch5.postEnding.unresolved = ["minto"]; },
    save => { save.flags._ch5.postEnding.unresolved = ["tsumugi", "minto"]; },
    save => { save.flags._ch5.postEnding.scenes.splice(1, 1); }, // 反応が1人だけの修羅場
    save => { save.flags._ch5.postEnding.scenes.push("epilogue_minto"); },
    save => { save.flags._ch5.postEnding.scenes = [CH5_POST_ENDING.pending]; save.flags._ch5.postEnding.unresolved = []; },
    save => { save.flags._ch5.postEnding = null; },
  ]) {
    const broken = JSON.parse(JSON.stringify(decided())); change(broken);
    assert.throws(() => chapterFiveProgress(broken));
  }
  {
    const early = toFinale();
    early.flags._ch5.postEnding = { scenes: [], step: 0, unresolved: [] };
    assert.throws(() => chapterFiveProgress(early), "Not decided before the finale ends");
  }
  for (const bad of [
    { scenes: [CH5_POST_ENDING.pending], unresolved: [] },
    { scenes: [CH5_POST_ENDING.pending, CH5_TALK_SCENES.rio], unresolved: ["minto"] },
    { scenes: [CH5_POST_ENDING.open, CH5_CONFLICT_SCENES.rio, CH5_POST_ENDING.close, CH5_POST_ENDING.pending, CH5_TALK_SCENES.rio],
      unresolved: ["rio"] },
    { scenes: ["ending_normal"], unresolved: [] },
    null,
  ]) rejects(credits(toCleared(["minto", "rio"])), v => beginChapterFivePostEnding(v, bad));
}

// 閉店後の試作（#1666）: 練習を読んでから、試作→再調整の順に1回だけ記録する。体力だけを使う。
for (const trial of CH5_PREP_TRIALS) for (const adjusted of [true, false]) {
  const prepared = toFree();
  assert.equal(chapterFivePrepPending(prepared), false, "Prep waits for the practice scene");
  rejects(prepared, v => recordChapterFivePrepTrial(v, trial.id));
  assert.equal(completeChapterFiveScene(prepared, "ch5_free_tonari_practice"), true);
  assert.equal(chapterFivePrepPending(prepared), true);
  assert.equal(chapterFivePreparation(prepared), null);
  prepared.stamina = CH5_PREP_TRIAL_STAMINA - 1;
  rejects(prepared, v => recordChapterFivePrepTrial(v, trial.id));
  prepared.stamina = CH5_PREP_TRIAL_STAMINA;
  const before = structuredClone(prepared);
  rejects(prepared, v => recordChapterFivePrepAdjustment(v, adjusted));
  rejects(prepared, v => recordChapterFivePrepTrial(v, "bogus"));
  assert.equal(recordChapterFivePrepTrial(prepared, trial.id), true);
  assert.equal(prepared.stamina, 0, "The trial consumes its cost exactly once");
  rejects(prepared, v => recordChapterFivePrepTrial(v, trial.id));
  rejects(prepared, v => recordChapterFivePrepAdjustment(v, "yes"));
  assert.equal(chapterFivePrepPending(prepared), true, "Re-adjustment is still to choose");
  assert.deepEqual(chapterFivePrepEcho(prepared, CH5_MATCH_SCENES.beforeSecond), [], "No echo before the choice is done");
  roundTrip(prepared);
  assert.equal(recordChapterFivePrepAdjustment(prepared, adjusted), true);
  rejects(prepared, v => recordChapterFivePrepAdjustment(v, !adjusted));
  assert.equal(chapterFivePrepPending(prepared), false);
  assert.deepEqual(chapterFivePreparation(prepared), { trial: trial.id, adjusted });
  before.stamina -= CH5_PREP_TRIAL_STAMINA;
  for (const key of ["day", "slot", "money", "stamina", "stats"])
    assert.deepEqual(prepared[key], before[key], `Only the initial trial consumes stamina (${key})`);
  roundTrip(prepared);
  // 結果は二杯目の前と帰店後の会話へ返る。勝ち・負けのどちらの後日談でも同じ返答を読む。
  const suffix = adjusted ? "adjusted" : "kept";
  assert.deepEqual(chapterFivePrepEcho(prepared, CH5_MATCH_SCENES.beforeSecond), [`ch5_prep_recall_${trial.id}_${suffix}`]);
  assert.deepEqual(chapterFivePrepEcho(prepared, "ch5_return_to_tonari"), [`ch5_prep_answer_${trial.id}_${suffix}`]);
  assert.deepEqual(chapterFivePrepEcho(prepared, "ch5_doctor_after_match"), []);
  for (const id of [chapterFivePrepScene("trial", trial.id), chapterFivePrepScene("adjust", trial.id),
    chapterFivePrepScene("keep"), ...chapterFivePrepEcho(prepared, CH5_MATCH_SCENES.beforeSecond),
    ...chapterFivePrepEcho(prepared, "ch5_return_to_tonari")]) assert(connected.includes(id), `${id} must be loaded`);
  assert.equal(completeChapterFiveScene(prepared, "ch5_unrecorded_day"), true);
  assert.equal(recordChapterFiveScheduleDecision(prepared, "decide"), true);
  assert.equal(completeChapterFiveScene(prepared, "ch5_schedule_contact"), true);
  assert.equal(beginChapterFiveMatch(prepared), true);
  assert.deepEqual(chapterFivePreparation(prepared), { trial: trial.id, adjusted }, "The record survives into the match");
  roundTrip(prepared);
}
// 旧保存（試作の記録なし）は試作なしで最後まで読め、返りの会話は足さない。
{
  const legacy = toAftermath();
  assert.equal(chapterFivePreparation(legacy), null);
  assert.deepEqual(chapterFivePrepEcho(legacy, "ch5_return_to_tonari"), []);
}

// 保存の検証: 壊れた保存・part とフラグの食い違いは throw。
for (const [base, change] of [
  [toFree(), save => { save.chapter = 4; }],
  [toFree(), save => { delete save.flags._ch5; }],
  [toFree(), save => { save.flags._ch5.part = "bogus"; }],
  [toFree(), save => { save.flags._ch5.part = "prologue"; }],
  [toFree(), save => { save.flags._ch5.read = []; }],
  [toScheduled(), save => { save.flags._ch5_match_scheduled = false; }],
  [toAftermath(), save => { save.flags._ch5.won = null; }],
  [toAftermath(), save => { save.flags._ch5.won = false; }],
  [toAftermath(), save => { save.flags._ch5.secondCup.votes.hajime = 41; }],
  [toAftermath(), save => { save.flags._ch5.secondCup.category = "bogus"; }],
  [toFree(), save => { save.flags._ch5.prep = { trial: "heat", adjusted: true }; }], // 練習の読了前
  [toFree(), save => { save.flags._ch5.read.ch5_free_tonari_practice = true; save.flags._ch5.prep = { trial: "bogus", adjusted: null }; }],
  [toFree(), save => { save.flags._ch5.read.ch5_free_tonari_practice = true; save.flags._ch5.prep = null; }],
]) {
  const broken = JSON.parse(JSON.stringify(base)); change(broken);
  assert.throws(() => chapterFiveProgress(broken));
}
{
  const cleared = toFinale();
  assert.equal(beginChapterFiveFinale(cleared, FINALE), true);
  for (const id of FINALE) completeChapterFiveScene(cleared, id);
  const noClearFlag = JSON.parse(JSON.stringify(cleared));
  delete noClearFlag.flags._ch5_cleared;
  assert.throws(() => chapterFiveProgress(noClearFlag));
  const shortFinale = toFinale();
  assert.equal(beginChapterFiveFinale(shortFinale, FINALE), true);
  shortFinale.flags._ch5.finaleScenes = FINALE.slice(0, 2);
  assert.throws(() => chapterFiveProgress(shortFinale));
}

// 節目の LIME（#1668 2-8）: 本文は data/lime_messages.json。第5章で実際に会った相手だけ、節目ごとに1通。
{
  const lime = readData("lime_messages").messages;
  const chapterFive = lime.filter(m => m.trigger_condition === CH5_LIME_CONDITION);
  const milestones = Object.values(CH5_LIME_MILESTONES);
  const width = text => [...text].reduce((sum, ch) => sum + (/[\x20-\x7e]/.test(ch) ? 0.5 : 1), 0);
  assert(chapterFive.length > 0, "Chapter 5 milestone messages must exist");
  for (const m of chapterFive) {
    assert.equal(m.chapter, 5, `${m.id}: chapter`);
    assert(milestones.includes(m.milestone), `${m.id}: milestone`);
    assert.equal(m.type, "chat", `${m.id}: no invitations from the final chapter`);
    // 送り主は、その場面で実際に話した相手（会っていない人物からの一斉の応援にしない）。
    const scene = files.ch5_main.find(row => row.dialogue_id === m.after_scene);
    assert(CH5_FREE_SCENES.some(entry => entry.id === m.after_scene) && scene, `${m.id}: after_scene`);
    assert(scene.lines.some(line => line.speaker === m.sender), `${m.id}: ${m.sender} must appear in ${m.after_scene}`);
    for (const line of m.messages) {
      assert.equal(line.sender, m.sender);
      assert(width(line.text) <= 48 && !line.text.includes("\n") && !line.text.endsWith("。"), `${m.id}: ${line.text}`);
    }
    assert(m.replies?.length >= 1, `${m.id}: the player can answer`);
    for (const reply of m.replies) {
      assert(width(reply.text) <= 19, `${m.id}: reply button too long: ${reply.text}`);
      assert(width(reply.response) <= 48, `${m.id}: ${reply.response}`);
      assert.equal(reply.affinity, 0, `${m.id}: the finale does not add affinity by LIME`);
    }
  }
  assert.equal(new Set(chapterFive.map(m => `${m.sender}:${m.milestone}`)).size, chapterFive.length, "One message per sender per milestone");

  const contacts = ids => id => ids.includes(id);
  const all = contacts(["mashiro", "adam", "tsumugi", "minto", "rio"]);
  const due = (save, milestone, has = all) => chapterFiveLimeDue(save, milestone, lime, has).map(m => m.id);
  const meet = (save, ...ids) => { for (const id of ids) save.flags._ch5.read[id] = true; return save; };

  // 節目の外では届かない。自由行動・試合中・フィナーレでは空。
  for (const save of [meet(toFree(), "ch5_free_mashiro_visit", "ch5_free_eden_adam"),
    meet(toBeforeSecond(), "ch5_free_mashiro_visit", "ch5_free_eden_adam"),
    meet(toFinale(), "ch5_free_mashiro_visit", "ch5_free_eden_adam")]) {
    for (const milestone of milestones) assert.deepEqual(due(save, milestone), []);
  }
  // 日程が決まった夜: 会った相手だけ。誰にも会っていなければ一通も届かない（連絡先があっても）。
  assert.deepEqual(due(toScheduled(), CH5_LIME_MILESTONES.prep), []);
  assert.deepEqual(due(meet(toScheduled(), "ch5_free_mashiro_visit"), CH5_LIME_MILESTONES.prep), ["lime_ch5_prep_mashiro"]);
  assert.deepEqual(due(meet(toScheduled(), "ch5_free_eden_adam"), CH5_LIME_MILESTONES.prep), ["lime_ch5_prep_adam"]);
  {
    const save = meet(toScheduled(), "ch5_free_mashiro_visit", "ch5_free_eden_adam");
    save.flags._story_shuraba_unresolved = true;
    save.lovers = ["mashiro", "rio"];
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep), ["lime_ch5_prep_adam"]);
    save.lovers = ["minto", "rio"];
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep), ["lime_ch5_prep_mashiro", "lime_ch5_prep_adam"]);
  }
  assert.deepEqual(due(meet(toScheduled(), "ch5_free_mashiro_visit", "ch5_free_eden_adam"), CH5_LIME_MILESTONES.afterMatch), []);
  // 連絡先が無ければ、会っていても届かない。判定は渡された関数だけで、連絡先を追加しない。
  {
    const save = meet(toScheduled(), "ch5_free_mashiro_visit", "ch5_free_eden_adam");
    const before = structuredClone(save);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep, contacts(["adam"])), ["lime_ch5_prep_adam"]);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep, contacts([])), []);
    assert.deepEqual(save, before, "Selecting messages must not change the save");
  }
  // 読み終えた（done）ものは再送しない。読み終える前に離れたもの（done でない）は届け直す。
  {
    const save = meet(toScheduled(), "ch5_free_mashiro_visit");
    save.inbox = [{ id: "lime_ch5_prep_mashiro", originId: "lime_ch5_prep_mashiro", msg: { sender: "mashiro" }, done: false }];
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep), ["lime_ch5_prep_mashiro"]);
    save.inbox[0].done = true;
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep), []);
  }
  // 勝負のあと: 博士との二場面（前半・後半）を読んでから、tonari へ戻る前だけ。勝ち・負けで同じ。
  for (const save of [toAftermath(), (() => {
    const lost = toBeforeSecond();
    assert.equal(recordChapterFiveSecondCup(lost, { total: 55, category: "offband" }), true);
    assert.equal(completeChapterFiveScene(lost, CH5_MATCH_SCENES.loss), true);
    return lost;
  })()]) {
    meet(save, "ch5_free_mashiro_visit", "ch5_free_eden_adam");
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.afterMatch), [], "Not before the doctor's scene");
    assert.equal(completeChapterFiveScene(save, chapterFiveAftermathScene(save).id), true);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.afterMatch), [], "Not between the doctor's two scenes");
    assert.equal(completeChapterFiveScene(save, CH5_AFTERMATH[1].id), true);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.afterMatch), ["lime_ch5_after_mashiro", "lime_ch5_after_adam"]);
    const unresolved = structuredClone(save);
    unresolved.flags._story_shuraba_unresolved = true;
    unresolved.lovers = ["mashiro", "rio"];
    assert.deepEqual(due(unresolved, CH5_LIME_MILESTONES.afterMatch), ["lime_ch5_after_adam"]);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.prep), []);
    assert.equal(completeChapterFiveScene(save, CH5_AFTERMATH[2].id), true);
    assert.deepEqual(due(save, CH5_LIME_MILESTONES.afterMatch), [], "Not after returning to tonari");
  }
  // 第5章の場面で会っていない相手（つむぎ・みんと・凛想など）からは届かない。朝の配信条件にも乗らない。
  assert(chapterFive.every(m => ["mashiro", "adam"].includes(m.sender)));
}

// 恋人のましろの節目は、第5章の tonari の訪問につなぐ（#2024 A2）。恋人でなければ何も足さない。
{
  const friend = newState(), lover = newState();
  lover.lovers = ["mashiro"];
  assert.deepEqual(chapterFiveLoverEcho(friend, "ch5_free_mashiro_visit", { milestoneDue: true }), []);
  assert.deepEqual(chapterFiveLoverEcho(lover, "ch5_free_first_visitor", { milestoneDue: true }), []);
  assert.deepEqual(chapterFiveLoverEcho(lover, "ch5_free_mashiro_visit"), [CH5_MASHIRO_LOVER_ECHO.visit]);
  assert.deepEqual(chapterFiveLoverEcho(lover, "ch5_free_mashiro_visit", { milestoneDue: true }),
    [CH5_MASHIRO_LOVER_ECHO.visit, CH5_MASHIRO_LOVER_ECHO.memory]);
  const visit = files.ch5_main.find(row => row.dialogue_id === "ch5_free_mashiro_visit");
  const unresolved = { lovers: ["mashiro", "rio"], flags: { _story_shuraba_unresolved: true } };
  assert.deepEqual(chapterFiveLoverEcho(unresolved, visit.dialogue_id, { milestoneDue: true }), []);
  assert.deepEqual(chapterFiveLoverEcho(unresolved, visit.dialogue_id), []);
  assert.deepEqual(chapterFiveRelationshipDialogue(unresolved, visit).lines, visit.branches.after_conflict);
  assert(visit.branches.after_conflict.some(line => line.text?.includes("勝負のない日")), "The tea recalled later is still given");
  assert.equal(chapterFiveRelationshipDialogue(lover, visit), visit);
  assert.equal(chapterFiveRelationshipDialogue({ ...unresolved, lovers: ["tsumugi", "rio"] }, visit), visit);
  const lines = id => files.ch5_main.find(row => row.dialogue_id === id).lines;
  // 一人称は僕、台詞の文末に句点を付けない。
  for (const id of Object.values(CH5_MASHIRO_LOVER_ECHO)) for (const line of lines(id)) {
    if (line.speaker) assert(!/。$/.test(line.text), `${id}: ${line.text}`);
    if (line.speaker === "mashiro") assert(!/私|あたし/.test(line.text), `${id}: ${line.text}`);
  }
}

// ---- 日本へ寄る人の tonari の一台（#4010）: 自由行動の並びに入れず、本人のLIMEの誘いを受けた昼に tonari で読む ----
{
  const scenes = Object.fromEntries(readData("dialogue/ch5_main").dialogues.map(d => [d.dialogue_id, d]));
  const lime = readData("lime_messages").messages;
  for (const [who, scene] of Object.entries(CH5_GUEST_VISITS)) {
    assert(scenes[scene]?.lines?.length, `${scene}: 台本`);
    assert(CH5_SCENE_FILES.ch5_main.includes(scene), `${scene}: 第5章で読み込む`);
    assert(!CH5_FREE_SCENES.some(entry => entry.id === scene), `${scene}: 勝負までの自由場面の並びは変えない`);
    const invite = lime.find(m => m.accept_event === scene);
    assert.equal(invite?.sender, who, `${scene}: 本人から誘う`);
    assert.deepEqual([invite.type, invite.chapter, invite.region, invite.time_slot], ["invitation", 5, "home", "noon"]);
    assert.equal(visitReminderSpot(invite), "tonari");
    assert.equal(invitationVisitSpot({ event: scene }, invite), "tonari", "約束の行き先は tonari");
    assert(scenes[scene].lines.some(line => line.speaker === who));
  }
  // 王煙楼: 約束（段階3でLIMEを交換）を聞いた人にだけ届く。lime_wang_08（4日目）の「寄る日を考えよう」の後
  const wang = lime.find(m => m.accept_event === CH5_GUEST_VISITS.master_hookah);
  assert(wang.trigger_condition === "ch5_started" && wang.trigger_day > lime.find(m => m.id === "lime_wang_08").trigger_day);
  const body = JSON.stringify(scenes[CH5_GUEST_VISITS.master_hookah].lines);
  assert.doesNotMatch(body, /ライチ|シェイク|先生/, "前夜祭の味・師弟の話は持ち込まない");
}

console.log("PASS: Chapter 5 runner state keeps the road to the SHISHA-9000 finale in order");
