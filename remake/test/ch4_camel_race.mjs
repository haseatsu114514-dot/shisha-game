// 第4章ドバイ・ラクダレースの接続（ch4-camel-race.js）: 段階と日付・昼の行動の消費・自己ベスト・一度限りの育成報酬。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newState } from "../js/core/state.js";
import { advanceToChapterFour, completeChapterFourScene, endChapterFourDay, CH4_PROLOGUE } from "../js/chapters/ch4-progress.js";
import { chapterFourMapModel } from "../js/chapters/ch4-map-model.js";
import { CAMEL_FLAG, CAMEL_SCENES, CH4_CAMEL_SCENE_FILES, CAMEL_STAGES, camelRaceRecord, camelRaceDestination, camelRaceOpen,
  recordCamelRaceResult, consumeCamelRaceDaytime, advanceCamelRaceStage, resultSceneFor, camelSceneBg, CAMEL_TRACK_BG, CAMEL_SHOP_BG,
  camelTalkAfterRace, CAMEL_NAME_FLAG, CAMEL_MASTER_FLAG, CAMEL_NAME_PLAYS, CAMEL_RESULT_TALKS, camelResultTalk,
  CAMEL_DAILY_SPOT_ID, camelDailySpot, availableCamelCups, CH5_CAMEL_MEET, chapterFiveCamelMeetDue, advanceChapterFiveCamelMeet,
  CAMEL_STABLE_FLAG, CAMEL_STABLE_TALKS, camelStableTalk, recordCamelStableTalk } from "../js/chapters/ch4-camel-progress.js";
import * as camelProgress from "../js/chapters/ch4-camel-progress.js";
const PORTRAIT_FACES = JSON.parse(readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8")).portraits;
import { PLAY_REWARDS } from "../js/core/growth-board-data.js";
import { newGrowth, claimPlayRewards, MAX_LEVEL, totalExpFor } from "../js/core/growth.js";
import { simulateRace, camelMastered, camelExpert, CAMEL_CUPS } from "../js/minigames/camel-race-model.js";
import { classifyFlag, buildCarryPackage } from "../js/core/carry.js";

const emptyCups = () => Object.fromEntries(CAMEL_CUPS.slice(1).map(cup => [cup.id, { qualified: false, mastered: false, best: null }]));
const readData = name => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url)));

// 台本はすべて実在し、本文がある。登録ファイルは1つ。話者は characters.json に居る。
{
  const rows = readData("dialogue/ch4_camel_race").dialogues;
  const characters = new Set(readData("characters").map(c => c.id));
  assert.deepEqual(Object.keys(CH4_CAMEL_SCENE_FILES), ["ch4_camel_race"]);
  assert.deepEqual([...CH4_CAMEL_SCENE_FILES.ch4_camel_race].sort(), rows.map(row => row.dialogue_id).sort());
  for (const row of rows) {
    assert(row.lines.length >= 3, row.dialogue_id);
    for (const line of row.lines) if (line.speaker) assert(characters.has(line.speaker), `${row.dialogue_id}: ${line.speaker}`);
    // 大会の予告・結果に触れない（交流の時系列ルール: 大会前後どちらで読んでも成立する）。
    const text = row.lines.map(line => line.text || "").join("");
    assert(!/明日の大会|本番よろしく|いよいよ|優勝おめでとう|負けた/.test(text), `${row.dialogue_id} assumes a tournament timeline`);
  }
  assert(characters.has("faris") && characters.has("khalil"));
  assert.equal(camelSceneBg(CAMEL_SCENES.meet), CAMEL_SHOP_BG);
  assert.equal(camelSceneBg(CAMEL_SCENES.watch), CAMEL_TRACK_BG);
  assert.equal(camelSceneBg("ch4_festa"), null);
  assert.equal(resultSceneFor(1), CAMEL_SCENES.win); assert.equal(resultSceneFor(2), CAMEL_SCENES.place);
  assert.equal(resultSceneFor(3), CAMEL_SCENES.place); assert.equal(resultSceneFor(4), CAMEL_SCENES.last);
}

function dubaiFreeDay() {
  const value = newState();
  Object.assign(value, { chapter: 3, phase: "cleared", day: 45 });
  value.flags._ch3_cleared = true;
  assert(advanceToChapterFour(value));
  for (const scene of CH4_PROLOGUE) assert(completeChapterFourScene(value, scene.id));
  assert.equal(value.phase, "daily");
  return value;
}
const camelOf = value => chapterFourMapModel(value).destinations.find(item => item.id === "camel");

// 段階0→1→2→3 を日付で進める。会話の段階は時間を使わず、レースは昼の行動を使う。
{
  const value = dubaiFreeDay();
  assert(camelRaceOpen(value));
  assert.deepEqual(camelRaceRecord(value), { stage: 0, meetDay: null, inviteDay: null, watched: false, plays: 0, lastPlayDay: null, best: null, cups: emptyCups() });
  const before = structuredClone(value);
  let camel = camelOf(value);
  assert.deepEqual(value, before, "Reading the destination mutated the save");
  assert.equal(camel.kind, "camel"); assert.equal(camel.consumes, false); assert.equal(camel.ok, true);
  assert.match(camel.label, /店員と話す/);
  assert.deepEqual(chapterFourMapModel(value).destinations.map(item => item.id), ["souq", "festa", "center_cafe", "tour_desk", "shop", "camel", "inn"]);
  // 知り合う（DAY1）。同じ日はまた話せない。翌日に誘われる。
  assert(advanceCamelRaceStage(value, CAMEL_SCENES.meet));
  assert(!advanceCamelRaceStage(value, CAMEL_SCENES.meet), "meeting twice does nothing");
  assert.equal(camelRaceRecord(value).stage, CAMEL_STAGES.met);
  assert.equal(camelRaceRecord(value).meetDay, value.day);
  camel = camelOf(value);
  assert.equal(camel.ok, false); assert.match(camel.why, /また明日/);
  assert(!advanceCamelRaceStage(value, CAMEL_SCENES.watch), "cannot skip to the track");
  assert.equal(endChapterFourDay(value), "next_day");
  camel = camelOf(value);
  assert.equal(camel.ok, true); assert.match(camel.label, /ファーリスとまた話す/); assert.equal(camel.consumes, false);
  assert(advanceCamelRaceStage(value, CAMEL_SCENES.invite));
  assert.equal(camelRaceRecord(value).stage, CAMEL_STAGES.invited);
  // 誘われた日はまだ行けない（レースは翌朝）。翌日の昼に行ける。夜（slot 1）は行けない。
  camel = camelOf(value);
  assert.equal(camel.ok, false); assert.match(camel.why, /明日の朝/); assert.equal(camel.consumes, true);
  assert.equal(endChapterFourDay(value), "next_day");
  camel = camelOf(value);
  assert.equal(camel.ok, true); assert.match(camel.label, /ラクダレース場へ/);
  value.slot = 1;
  assert.equal(camelOf(value).ok, false); assert.match(camelOf(value).why, /朝/);
  value.slot = 0;
  // 本番を見た記録は一度だけ。レース前に中断しても次はレースから（watched が残る）。
  assert(advanceCamelRaceStage(value, CAMEL_SCENES.watch));
  assert.equal(camelRaceRecord(value).watched, true);
  assert.equal(camelRaceRecord(value).stage, CAMEL_STAGES.invited, "the stage opens only after a finished race");
  assert.equal(camelRaceRecord(value).habiba, undefined, "見学だけで中断した場合は育成を記録しない");
  // 初回完走: 記録・自己ベスト・昼の行動の消費。
  const day = value.day;
  const first = recordCamelRaceResult(value, { total: 61, rank: 3, grade: "B", time: 53.21 }, 2);
  assert.deepEqual(first, { firstClear: true, newBest: true, plays: 2 });
  assert(consumeCamelRaceDaytime(value));
  assert.equal(value.slot, 1);
  assert(!consumeCamelRaceDaytime(value), "the daytime slot is spent once");
  let record = camelRaceRecord(value);
  assert.equal(record.stage, CAMEL_STAGES.unlocked);
  assert.deepEqual(record.best, { total: 61, rank: 3, grade: "B", time: 53.21, chapter: 4, day });
  assert.equal(record.lastPlayDay, day);
  camel = camelOf(value);
  assert.equal(camel.ok, false); assert.match(camel.why, /今日はもう走った/); assert.match(camel.purpose, /自己ベスト 61/);
  // 日が変わって再挑戦。悪い結果では自己ベストは変わらず、良い結果で更新。報酬は初回だけ。
  assert.equal(endChapterFourDay(value), "next_day");
  assert.equal(value.slot, 0);
  camel = camelOf(value);
  assert.equal(camel.ok, true); assert.match(camel.label, /練習レース/); assert.equal(camel.consumes, true);
  const worse = recordCamelRaceResult(value, { total: 40, rank: 4, grade: "C", time: 60 });
  assert.deepEqual(worse, { firstClear: false, newBest: false, plays: 3 });
  assert.equal(camelRaceRecord(value).best.total, 61);
  const better = recordCamelRaceResult(value, { total: 92, rank: 1, grade: "S", time: 50.4 });
  assert.deepEqual(better, { firstClear: false, newBest: true, plays: 4 });
  assert.equal(camelRaceRecord(value).best.total, 92);
  assert.equal(recordCamelRaceResult(value, null), null);
  assert.equal(recordCamelRaceResult(value, { rank: 1 }), null, "a result without a score is not recorded");
  // 大会の進行・シェイクの秘匿には触れない。
  assert.equal(value.flags._ch4.part, "free");
  assert.equal(value.flags._ch4_sheikh_revealed, false);
  assert.deepEqual(value.stats, newState().stats, "no direct stat gains");
  // 壊れた保存は安全に読む。
  value.flags[CAMEL_FLAG] = { stage: 9, plays: "x", best: { total: "no" } };
  assert.deepEqual(camelRaceRecord(value), { stage: 3, meetDay: null, inviteDay: null, watched: false, plays: 0, lastPlayDay: null, best: null, cups: emptyCups() });
}

// 第4章の自由行動の外では出ない（プロローグ・前夜・大会・他章）。
{
  const value = newState();
  assert.equal(camelRaceDestination(value), null);
  const dubai = dubaiFreeDay();
  dubai.flags._ch4.part = "eve"; dubai.phase = "daily";
  assert.equal(camelRaceDestination(dubai), null);
  dubai.flags._ch4.part = "free"; dubai.phase = "tournament";
  assert.equal(camelRaceDestination(dubai), null);
  // 14日化で _ch4.part が無くなっても、ドバイ滞在中の daily なら開く。
  const future = newState(); Object.assign(future, { chapter: 4, phase: "daily", day: 60 });
  assert(camelRaceOpen(future));
  assert.equal(camelRaceDestination(future).kind, "camel");
}

// 初回完走の経験値は一度だけ。未完走では無し。周回の引き継ぎでは記録を捨てる（progression＝reset）。
{
  const reward = PLAY_REWARDS.find(item => item.id === "camel-finish");
  assert.deepEqual(reward, { id: "camel-finish", game: "camel", clears: 1, label: "ラクダレースを完走", gift: { sense: 1 } });
  const value = dubaiFreeDay();
  const g = newGrowth();
  assert.deepEqual(claimPlayRewards(g, value).filter(item => item.label === reward.label), []);
  recordCamelRaceResult(value, { total: 30, rank: 4, grade: "C", time: 62 });
  const got = claimPlayRewards(g, value).filter(item => item.label === reward.label);
  assert.equal(got.length, 1);
  assert.deepEqual(got[0], { label: reward.label, xp: 60, parts: [] });
  assert.equal(g.xp, 60);
  assert.equal(g.earned, 0);
  recordCamelRaceResult(value, { total: 99, rank: 1, grade: "S", time: 50 });
  assert.deepEqual(claimPlayRewards(g, value).filter(item => item.label === reward.label), [], "claimed once");
  assert.equal(classifyFlag(CAMEL_FLAG), "progression");
}
// ドバイ14日の日常ループの地図（ch4-dubai-daily.js）: 段階で場所と押せる条件が変わる。読むだけで保存を変えない。
{
  const value = dubaiFreeDay();
  const fields = { region: "dubai", kind: "ch4_dubai" };
  const spotOf = () => camelDailySpot(value, fields);
  const before = structuredClone(value);
  let spot = spotOf();
  assert.deepEqual(value, before, "Building the daily spot mutated the save");
  assert.equal(spot.id, CAMEL_DAILY_SPOT_ID); assert.equal(spot.region, "dubai"); assert.equal(spot.kind, "ch4_dubai");
  assert.equal(spot.place, "camel"); assert.equal(spot.label, "Dr.fookah の店先"); assert.equal(spot.unavailable, "");
  assert.equal(spot.hasNew(), true);
  assert(Object.isFrozen(spot));
  advanceCamelRaceStage(value, CAMEL_SCENES.meet);
  spot = spotOf();
  assert.match(spot.unavailable, /また明日/); assert.equal(spot.unavailableTag, "また明日"); assert.equal(spot.hasNew(), false);
  value.day += 1;
  assert.equal(spotOf().unavailable, "");
  advanceCamelRaceStage(value, CAMEL_SCENES.invite);
  spot = spotOf();
  assert.equal(spot.label, "ラクダレース場"); assert.equal(spot.preview, CAMEL_TRACK_BG); assert.equal(spot.unavailableTag, "レースは明日の朝");
  value.day += 1;
  assert.equal(spotOf().unavailable, "", "the race opens the next daytime");
  value.slot = 1;
  assert.equal(spotOf().unavailableTag, "昼の行動で参加");
  assert.equal(spotOf().unavailable, "レースは朝 明日の「昼の行動」で参加しよう");
  value.slot = 0;
  recordCamelRaceResult(value, { total: 70, rank: 2, grade: "A", time: 52 });
  assert.equal(spotOf().unavailableTag, "今日はもう走った");
  assert.equal(spotOf().hasNew(), false, "replays are not new events");
  value.day += 1;
  assert.equal(spotOf().unavailable, "");
  assert.match(spotOf().desc, /自己ベスト 70/);
  value.flags._ch4.part = "eve";
  assert.equal(spotOf(), null, "not on the map after the free days");
}
// ハビーバの特技は出走前の完走数で判定。同じ日の連戦でも、獲得した記念品は保存順によらず一つずつ残る。
{
  let value = dubaiFreeDay();
  const finish = fields => {
    assert(recordCamelRaceResult(value, { total: 60, rank: 2, ...fields }));
    return camelRaceRecord(value).habiba;
  };
  assert.deepEqual(finish({ skill: "breath", bestCombo: 4, counters: 1 }), { skill: null, medals: ["dawn"] });
  assert.deepEqual(finish({ skill: "breath", bestCombo: 5 }), { skill: "breath", medals: ["dawn", "bell"] });
  assert.deepEqual(finish({ skill: null, rank: 1 }), { skill: null, medals: ["dawn", "bell", "star", "steps"] });
  const medals = ["dawn", "bell", "shield", "star", "steps"];
  assert.deepEqual(finish({ skill: "grit", counters: 2 }), { skill: "grit", medals });
  assert.equal(finish({ skill: null }).skill, null);
  assert.equal(finish({ skill: "wind" }).skill, null);
  assert.deepEqual(finish({ skill: "wind" }), { skill: "wind", medals });
  value = JSON.parse(JSON.stringify(value));
  assert.deepEqual(camelRaceRecord(value).habiba, { skill: "wind", medals });
  assert.deepEqual(finish({ rank: 1, bestCombo: 8, counters: 3 }), { skill: "wind", medals });
}
// 結果から次走の技を選んですぐ帰った場合は、この完走で習得した技までが対象。
{
  const value = dubaiFreeDay();
  recordCamelRaceResult(value, { total: 55, rank: 4, skill: null, nextSkill: "breath" });
  assert.equal(camelRaceRecord(value).habiba.skill, "breath");
  recordCamelRaceResult(value, { total: 55, rank: 4, skill: "breath", nextSkill: "wind" });
  assert.equal(camelRaceRecord(value).habiba.skill, null);
}
// 旧セーブでは、表示・中断・出走できない大会で記録を変えない。次の完走で過去の走数と順位から分かる分だけ補う。
{
  const value = dubaiFreeDay();
  value.flags[CAMEL_FLAG] = { plays: 3, best: { total: 90, rank: 1 } };
  const before = structuredClone(value);
  assert.equal(camelRaceRecord(value).habiba, undefined);
  assert.equal(recordCamelRaceResult(value, null), null);
  assert.equal(recordCamelRaceResult(value, { cup: "expert", rank: 1, total: 100, bestCombo: 5, counters: 2 }), null);
  assert.deepEqual(value, before);
  recordCamelRaceResult(value, { total: 40, rank: 4, skill: "unknown", bestCombo: "5", counters: 2.5 });
  assert.deepEqual(camelRaceRecord(value).habiba, { skill: null, medals: ["dawn", "star", "steps"] });
  const old = dubaiFreeDay();
  old.flags[CAMEL_FLAG] = { plays: 6, cups: { expert: { best: { total: 99, rank: 1 } } } };
  recordCamelRaceResult(old, { total: 40, rank: 4, skill: "wind" });
  assert.deepEqual(camelRaceRecord(old).habiba, { skill: "wind", medals: ["dawn", "star", "steps", "crown"] });
}
// 壊れた保存の特技・記念品は読み出すときに整える。元の配列には触れない。
{
  const value = dubaiFreeDay();
  value.flags[CAMEL_FLAG] = { plays: 2, habiba: { skill: "grit", medals: ["shield", "bad", null, "dawn", "shield"] } };
  const before = structuredClone(value);
  assert.deepEqual(camelRaceRecord(value).habiba, { skill: null, medals: ["dawn", "shield"] });
  assert.deepEqual(value, before);
  value.flags[CAMEL_FLAG].habiba = { skill: "unknown", medals: "bell" };
  assert.deepEqual(camelRaceRecord(value).habiba, { skill: null, medals: ["dawn"] });
}
// 大会の段階、旧セーブ、複数走、夜の一度きりの精算と周回の保持。
{
  const value = dubaiFreeDay();
  assert.deepEqual(availableCamelCups(value), ["practice", "rookie"]);
  assert.equal(recordCamelRaceResult(value, simulateRace({ cup: "standard" }).score), null, "locked events cannot be recorded");
  assert.equal(value.flags._camel_cups, undefined, "rejected runs do not mutate the save");
  const rookie = simulateRace({ cup: "rookie", policy: "good" }).score;
  recordCamelRaceResult(value, rookie);
  assert.deepEqual(availableCamelCups(value), ["practice", "rookie", "standard"]);
  const standard = simulateRace({ cup: "standard", policy: "good" }).score;
  assert(camelMastered(standard));
  recordCamelRaceResult(value, standard);
  assert.deepEqual(availableCamelCups(value), CAMEL_CUPS.map(cup => cup.id));
  // 上級は、お手本の操作でも勝てない seed がある（2026-11-11 の調整。camel_race_model.mjs が割合を確かめる）。ここは記録の流れを見るので、勝てる seed を使う。
  const expert = simulateRace({ seed: 2, cup: "expert", policy: "perfect" }).score;
  assert(camelExpert(expert));
  recordCamelRaceResult(value, expert);
  assert(camelRaceRecord(value).cups.expert.mastered);
  assert(camelRaceRecord(value).habiba.medals.includes("crown"));
  // 三段階（#3779）: 入門・標準・上級大会の3位以内が初級・中級・上級のクリア
  assert.deepEqual(value.growth.playTiers.camel.cleared, ["easy", "normal", "hard"]);
  // #4195 M-35: 上級は標準の3位以内（中級のクリア）で開く。中級認定は別の目標。練習レースの自己ベストは練習の記録に別に残す
  {
    const plain = dubaiFreeDay();
    recordCamelRaceResult(plain, simulateRace({ cup: "rookie", policy: "good" }).score);
    const qualifiedOnly = { ...simulateRace({ cup: "standard", policy: "good" }).score, rank: 3, parts: { timing: 0, stamina: 0 } };
    assert(!camelMastered(qualifiedOnly));
    recordCamelRaceResult(plain, qualifiedOnly);
    assert.deepEqual(availableCamelCups(plain), CAMEL_CUPS.map(cup => cup.id), "標準の3位以内で上級が開く");
    assert.equal(camelRaceRecord(plain).cups.standard.mastered, false);
    assert.equal(camelRaceRecord(plain).practiceBest, undefined);
    const practice = simulateRace({ cup: "practice", policy: "good" }).score;
    recordCamelRaceResult(plain, practice);
    assert.equal(camelRaceRecord(plain).practiceBest.total, Math.round(practice.total));
    recordCamelRaceResult(plain, { ...practice, total: practice.total - 10 });
    assert.equal(camelRaceRecord(plain).practiceBest.total, Math.round(practice.total), "低い練習は練習の自己ベストを下げない");
    const played = dubaiFreeDay();
    played.flags._camel_cups = { expert: { best: { total: 40, rank: 4, grade: "C" } } };
    assert(availableCamelCups(played).includes("expert"), "一度走った大会は閉じない");
  }
  const g = newGrowth();
  const rewards = claimPlayRewards(g, value);
  assert.equal(rewards.find(row => row.label === "ラクダレース中級認定").xp, 90);
  // 完走・中級認定・上級クリアは別々に一度ずつ
  assert.equal(rewards.find(row => row.label === "ラクダレース 上級クリア").xp, 120);
  assert.equal(g.xp, 60 + 90 + 120);
  assert.equal(g.earned, 0);
  assert.equal(rewards.filter(row => /ラクダ/.test(row.label)).length, 3, "old finish, mastery and the top tier are separate");
  assert.equal(g.rewards["camel-master"], true);
  assert.equal(g.rewards["camel-hard"], true);
  assert.deepEqual(claimPlayRewards(g, JSON.parse(JSON.stringify(value))), [], "SAVE/LOAD cannot duplicate the gift");
  value.growth = g;
  assert.equal(classifyFlag("_camel_cups"), "unlock");
  const carry = buildCarryPackage(value);
  assert.deepEqual(carry.flags._camel_cups, value.flags._camel_cups);
  assert.equal(carry.growth.rewards["camel-master"], true);
  const next = dubaiFreeDay(); Object.assign(next.flags, carry.flags);
  assert.equal(next.flags._ch4_camel, undefined, "story progress resets for the next cycle");
  assert.deepEqual(availableCamelCups(next), CAMEL_CUPS.map(cup => cup.id));
  assert.deepEqual(claimPlayRewards(carry.growth, next), [], "NG+ cannot duplicate the gift");
  const legacy = structuredClone(next);
  legacy.cycle = 2;
  legacy.flags[CAMEL_FLAG] = { plays: 2, best: { total: 51, rank: 2 }, cups: legacy.flags._camel_cups };
  assert.deepEqual(camelRaceRecord(legacy).habiba.medals, ["dawn"], "旧セーブの2周目でも前周の優勝を引き継がない");
  recordCamelRaceResult(next, { total: 40, rank: 4 });
  assert.deepEqual(camelRaceRecord(next).habiba, { skill: null, medals: ["dawn"] }, "周回前の大会記録から記念品を戻さない");
  const cap = newGrowth(); cap.level = MAX_LEVEL; cap.xp = totalExpFor(MAX_LEVEL);
  const capped = claimPlayRewards(cap, value).find(row => row.label === "ラクダレース中級認定");
  assert.equal(capped, undefined, "at the cap mastery is recorded without an XP notice");
  assert.equal(cap.xp, totalExpFor(MAX_LEVEL));
  assert.equal(cap.rewards["camel-master"], true);
}
// 第5章でドバイにいる日（chapters/ch5-dubai.js）: 第4章で一度でも走った人は、練習レースへまた通える。走っていない人は第5章の店先から
// （2026-11-07 オーナー決定）。第4章の店先の場面（「大会の人だ」「宿の前に迎えに行く」）は第5章では読まない。日付は通算の value.day。
{
  const fields = { region: "dubai", kind: "ch5_dubai", stamina: 0 };
  const raced = { stage: CAMEL_STAGES.unlocked, meetDay: 47, inviteDay: 48, watched: true, plays: 1, lastPlayDay: 49,
    best: { total: 61, rank: 3, grade: "B", time: 53.2, chapter: 4, day: 49 } };
  const chapterFive = (camel, region = "dubai") => {
    const value = newState();
    Object.assign(value, { chapter: 5, phase: "daily", day: 60, slot: 0 });
    value.flags._ch2_region = region;
    if (camel) value.flags[CAMEL_FLAG] = structuredClone(camel);
    return value;
  };
  let value = chapterFive(raced);
  const before = structuredClone(value);
  assert(camelRaceOpen(value));
  const destination = camelRaceDestination(value);
  assert.deepEqual([destination.ok, destination.consumes, destination.label], [true, true, "ラクダレース場で練習レース"]);
  let spot = camelDailySpot(value, fields);
  assert.deepEqual(value, before, "Building the Chapter 5 spot mutated the save");
  assert.deepEqual([spot.id, spot.kind, spot.region, spot.place, spot.label, spot.preview, spot.unavailable, spot.hasNew()],
    [CAMEL_DAILY_SPOT_ID, "ch5_dubai", "dubai", "camel", "ラクダレース場", CAMEL_TRACK_BG, "", false]);
  assert.match(spot.desc, /自己ベスト 61/);
  assert.doesNotMatch(spot.desc, /宿/, "Hajime stays at the Sheikh's residence in Chapter 5, not the inn");
  // 1日1回・昼だけ（第5章の通算の日で比べる。第4章の記録日 49 より後なので、最初の日から走れる）
  recordCamelRaceResult(value, { total: 70, rank: 2, grade: "A", time: 52 });
  spot = camelDailySpot(value, fields);
  assert.deepEqual([spot.unavailableTag, camelRaceRecord(value).lastPlayDay, camelRaceRecord(value).best.chapter], ["今日はもう走った", 60, 5]);
  value.day += 1;
  assert.equal(camelDailySpot(value, fields).unavailable, "");
  value.slot = 1;
  assert.equal(camelDailySpot(value, fields).unavailableTag, "昼の行動で参加");
  assert.equal(camelDailySpot(value, fields).unavailable, "レースは朝 明日の「昼の行動」で参加しよう");
  assert.equal(chapterFiveCamelMeetDue(value), false, "a Chapter 4 racer needs no shop-front meeting");
  // 2026-11-07 オーナー決定「第4章のラクダレースを飛ばしたプレイヤーも、第5章側で前提を補ってルートに入れる」:
  // 第4章で走っていない人（知らない・知り合っただけ・誘われただけ・本番を見ただけ）は、第5章では店先の場面（時間は使わない）から。
  // 読み終えると誘われた段階になり、翌日以降の昼にレース場（宿ではなく店の前で待ち合わせ）。本番を見た記録は残す。
  for (const camel of [null, { stage: 0 }, { stage: 1, meetDay: 47 }, { stage: 2, meetDay: 47, inviteDay: 48 }, { stage: 2, meetDay: 47, inviteDay: 48, watched: true }]) {
    const label = JSON.stringify(camel);
    value = chapterFive(camel);
    assert(camelRaceOpen(value), label);
    assert(chapterFiveCamelMeetDue(value), label);
    const meet = camelRaceDestination(value);
    assert.deepEqual([meet.ok, meet.consumes, meet.label], [true, false,
      (camel?.stage || 0) === 0 ? "Dr.fookah ドバイ店の店先で 店員と話す" : "Dr.fookah ドバイ店で ファーリスに顔を出す"], label);
    spot = camelDailySpot(value, fields);
    assert.deepEqual([spot.label, spot.x, spot.y, spot.preview, spot.unavailable, spot.hasNew()], ["Dr.fookah の店先", 46, 42, CAMEL_SHOP_BG, "", true], label);
    assert.deepEqual([spot.facilityIcon, spot.destinationType, spot.storeLogo], ["fookah_storefront", "meeting", null], label);
    assert.doesNotMatch(spot.desc, /宿|大会/, label);
    assert.equal(advanceChapterFiveCamelMeet(value), true, label);
    assert.equal(advanceChapterFiveCamelMeet(value), false, `${label}: only once`);
    const after = camelRaceRecord(value);
    assert.deepEqual([after.stage, after.inviteDay, after.watched, after.meetDay], [CAMEL_STAGES.invited, 60, camel?.watched === true, camel?.meetDay ?? 60], label);
    assert.equal(value.flags[CH5_CAMEL_MEET.flag], true, label);
    assert.equal(chapterFiveCamelMeetDue(value), false, label);
    spot = camelDailySpot(value, fields);
    assert.deepEqual([spot.label, spot.unavailable, spot.unavailableTag], ["ラクダレース場", "レースは明日の朝 六時に店の前で待ち合わせ", "レースは明日の朝"], label);
    assert.deepEqual([spot.facilityIcon, spot.destinationType, spot.storeLogo], ["camel_race_track", "game", "dubai_camel_race"], label);
    value.day = 61;
    const race = camelRaceDestination(value);
    assert.deepEqual([race.ok, race.consumes], [true, true], `${label}: the next daytime goes to the track`);
    assert.equal(camelDailySpot(value, fields).hasNew(), true, label);
  }
  // 第4章は今までどおり（宿の前で迎えに来てくれる）。第5章の店先の判定は第4章では立たない
  value = newState();
  Object.assign(value, { chapter: 4, phase: "daily", day: 48, slot: 0 });
  value.flags[CAMEL_FLAG] = { stage: CAMEL_STAGES.invited, meetDay: 47, inviteDay: 48 };
  assert.equal(camelRaceDestination(value).why, "レースは明日の朝 宿の前で迎えに来てくれる", "Chapter 4 keeps the inn pick-up line");
  assert.equal(chapterFiveCamelMeetDue(value), false);
  assert.equal(advanceChapterFiveCamelMeet(value), false, "the Chapter 5 meeting never advances a Chapter 4 save");
  // 第5章でも、ドバイ以外（地元・隣町・東京）や自由行動の外では出ない。ほかの章の値でも開かない
  for (const region of ["home", "widehanga", "tokyo", null]) assert.equal(camelDailySpot(chapterFive(raced, region), fields), null, String(region));
  for (const region of ["home", "widehanga", "tokyo", null]) assert.equal(camelDailySpot(chapterFive(null, region), fields), null, `never raced, ${region}`);
  value = chapterFive(raced); value.phase = "tournament";
  assert.equal(camelRaceDestination(value), null, "not on the match day");
  for (const chapter of [3, 6]) { value = chapterFive(raced); value.chapter = chapter; assert.equal(camelRaceOpen(value), false, `chapter ${chapter}`); }
  // 第5章の再会の場面（ch5_dubai.json）: 話者は characters.json に居る。大会・王者・シェイクの正体・宿には触れない
  const characters = new Set(readData("characters").map(c => c.id));
  const reunion = readData("dialogue/ch5_dubai").dialogues.find(row => row.dialogue_id === "ch5_dubai_camel_again");
  assert(reunion?.lines.length >= 3, "ch5_dubai_camel_again exists");
  assert.deepEqual([...new Set(reunion.lines.map(line => line.speaker).filter(Boolean))].sort(), ["faris", "hajime", "khalil"]);
  for (const line of reunion.lines) if (line.speaker) assert(characters.has(line.speaker), line.speaker);
  assert.doesNotMatch(reunion.lines.map(line => line.text).join(""), /大会|王者|優勝|世界一|シェイク|宿/, "the reunion stays off the tournament and the inn");
  // 第5章の店先の場面: 初対面・顔見知り・第4章で招待を聞いた・本番の見学済みの4通り（#5595）
  const shop = readData("dialogue/ch5_dubai").dialogues.find(row => row.dialogue_id === CH5_CAMEL_MEET.scene);
  assert(shop, "ch5_dubai_camel_meet exists");
  const known = shop.lines[0];
  assert.deepEqual([known.type, known.condition_type, known.flag, known.threshold, known.next_true, known.next_false],
    ["condition", "flag_count", "_ch5_camel_known", 1, "again", "first"]);
  for (const key of ["first", "again"]) assert(shop.branches[key]?.length >= 3, key);
  assert(shop.branches.first.some(line => line.type === "set_flag" && line.flag === "_met_faris"), "the first meeting introduces Faris");
  const watched = shop.branches.again.find(line => line.type === "condition");
  assert.deepEqual([watched.condition_type, watched.flag, watched.threshold, watched.next_true, watched.next_false],
    ["flag_count", "_ch5_camel_known", 3, "again_track", "again_before_watch"]);
  const invited = shop.branches[watched.next_false][0];
  assert.deepEqual([invited.condition_type, invited.flag, invited.threshold, invited.next_true, invited.next_false],
    ["flag_count", "_ch5_camel_known", 2, "again_invited", "again_shop"]);
  for (const key of ["first", "again_shop"]) assert.match(JSON.stringify(shop.branches[key]), /今は騎手がロボット/,
    "players who did not hear the invitation still get the explanation");
  assert.match(JSON.stringify(shop.branches.again_invited), /前に話した.*今度こそ ロボットの騎手を見たい/,
    "remember the invitation without claiming Hajime saw the race");
  assert.doesNotMatch(JSON.stringify(shop.branches.again_invited), /今は騎手がロボット|見せたいもの/);
  assert.match(JSON.stringify(shop.branches.again_track), /理解の早い子/, "players who saw the race are remembered by Khalil");
  const shopRows = [shop.lines, ...Object.values(shop.branches)].flat();
  assert.deepEqual([...new Set(shopRows.map(line => line.speaker).filter(Boolean))].sort(), ["faris", "hajime"]);
  assert.doesNotMatch(JSON.stringify(shopRows), /大会|王者|優勝|世界一|シェイク|宿/, "the Chapter 5 shop front stays off the tournament and the inn");
  assert.equal(classifyFlag(CH5_CAMEL_MEET.flag), "progression");
  assert.equal(classifyFlag("_ch5_camel_known"), "progression");
  // ch5-dubai.js: 店先の場面は一時の印を立てて読み、後で消す。会い直したので、レース場の前の再会（日本に帰ったんじゃ…）は読まない
  const ch5Dubai = readFileSync(new URL("../js/chapters/ch5-dubai.js", import.meta.url), "utf8");
  assert.match(ch5Dubai, /if \(chapterFiveCamelMeetDue\(owner\)\) return meetFarisAtShop\(owner\)/);
  assert.match(ch5Dubai, /owner\.flags\[CH5_CAMEL_KNOWN\] = camel\.stage === CAMEL_STAGES\.unknown \? 0 : camel\.watched \? 3 : camel\.stage/);
  assert.match(ch5Dubai, /delete owner\.flags\[CH5_CAMEL_KNOWN\]/);
  assert.match(ch5Dubai, /owner\.flags\[CAMEL_AGAIN\.flag\] = true/);
  assert.match(ch5Dubai, /レースは明日の朝 「昼の行動」で参加しよう/);
}
// 初回の会話は読了まで待つ。再訪は、通いの朝のやり取り（VAR04・daily/venue-arrivals.js）を挟んでレースへ。第5章の最初の再会だけは残す。
{
  const { runInNewContext } = await import("node:vm");
  const source = readFileSync(new URL("../js/chapters/ch4-camel-race.js", import.meta.url), "utf8")
    .replace(/^import [\s\S]*?;\n/gm, "").replace(/^export \*[^\n]*\n/gm, "").replace("export async function", "async function");
  const loadVisit = ({ stage = CAMEL_STAGES.unlocked, watched = true, readDone = true, current = true, aborted = false } = {}) => {
    const calls = [], owner = { flags: {}, day: 50, chapter: 4 }, art = { started: 0 };
    const camel = { stage, watched, plays: stage === CAMEL_STAGES.unlocked ? 1 : 0, cups: {} };
    const context = { state: owner, CAMEL_SCENES, CAMEL_STAGES,
      camelRaceDestination: () => ({ ok: true }), camelRaceRecord: () => camel,
      advanceCamelRaceStage: (_, id) => { calls.push(["advance", id]); return true; },
      save: () => calls.push(["save"]), availableCamelCups: () => [],
      playArrival: async (venue, options) => { calls.push(["arrival", venue, options.save === owner, typeof options.read]); return null; },
      paidAction: async work => ({ value: await work() }),
      runCamelRace: async options => { calls.push(["race", options.tutorial]); return { completed: false }; },
      // レースの絵はレースへ進む訪問の入口で読み始める（import しただけでは読まない・#3500 E-2）
      loadCamelArt: () => { art.started++; return Promise.resolve(null); } };
    const visit = runInNewContext(source + "\nvisitCamelRace;", context);
    return { calls, art, run: (extra = {}) => visit({ host: {}, signal: { aborted }, isCurrent: () => current,
      read: async id => { calls.push(["read", id]); return readDone; },
      beforeRace: () => calls.push(["before"]), ...extra }) };
  };
  for (const [stage, scene] of [[CAMEL_STAGES.unknown, CAMEL_SCENES.meet], [CAMEL_STAGES.met, CAMEL_SCENES.invite]]) {
    const entry = loadVisit({ stage }); await entry.run();
    assert.deepEqual(entry.calls, [["read", scene], ["advance", scene], ["save"]]);
    assert.equal(entry.art.started, 0, "meeting/invitation visits do not prepare race art");
  }
  const first = loadVisit({ stage: CAMEL_STAGES.invited, watched: false }); await first.run();
  assert.deepEqual(first.calls, [["read", CAMEL_SCENES.watch], ["advance", CAMEL_SCENES.watch], ["save"], ["before"], ["race", true]]);
  assert.equal(first.art.started, 1, "race art starts loading at the visit entrance, before the viewing scene");
  const interrupted = loadVisit({ stage: CAMEL_STAGES.invited, watched: false, readDone: false }); await interrupted.run();
  assert.deepEqual(interrupted.calls, [["read", CAMEL_SCENES.watch]], "interrupted dialogue neither saves nor starts the race");
  const watched = loadVisit({ stage: CAMEL_STAGES.invited }); await watched.run();
  assert.deepEqual(watched.calls, [["before"], ["race", true]], "a saved viewing is not replayed after an interrupted first race");
  const repeat = loadVisit(); await repeat.run();
  assert.deepEqual(repeat.calls, [["arrival", "camel_track", true, "function"], ["before"], ["race", false]],
    "repeat visits read the morning exchange through the caller's reader, then race without saving");
  assert.equal(repeat.art.started, 1, "repeat visits start the race art while the morning exchange is read");
  const reunion = loadVisit(); await reunion.run({ replayIntro: true });
  assert.deepEqual(reunion.calls, [["read", CAMEL_SCENES.replay], ["before"], ["race", false]], "Chapter 5 still reads its first reunion, without a second exchange");
  const reunionInterrupted = loadVisit({ readDone: false }); await reunionInterrupted.run({ replayIntro: true });
  assert.deepEqual(reunionInterrupted.calls, [["read", CAMEL_SCENES.replay]]);
  for (const options of [{ current: false }, { aborted: true }]) {
    const cancelled = loadVisit(options); await cancelled.run();
    assert.deepEqual(cancelled.calls, [], "cancelled repeat entry does not start or consume anything");
  }
  const chapterFive = readFileSync(new URL("../js/chapters/ch5-dubai.js", import.meta.url), "utf8");
  assert.match(chapterFive, /replayIntro: !owner\.flags\[CAMEL_AGAIN\.flag\]/, "Chapter 5 requests only its unread reunion");
}

// レースの後の会話（ミニゲームのドラマ・SPC26）: 通算3回目でハビーバの名前、上級を初めて勝ち切った日に房飾り。一度ずつ、上級が先。
{
  const value = newState();
  value.flags[CAMEL_FLAG] = { stage: CAMEL_STAGES.unlocked, plays: 2 };
  assert.equal(CAMEL_NAME_PLAYS, 3);
  assert.equal(camelTalkAfterRace(value), null, "two plays: nothing yet");
  value.flags[CAMEL_FLAG].plays = 3;
  assert.deepEqual(camelTalkAfterRace(value), { scene: CAMEL_SCENES.name, flag: CAMEL_NAME_FLAG });
  value.flags[CAMEL_NAME_FLAG] = true;
  assert.equal(camelTalkAfterRace(value), null);
  value.flags._camel_cups = { rookie: { qualified: true }, standard: { qualified: true, mastered: true }, expert: { qualified: true, mastered: true } };
  assert.deepEqual(camelTalkAfterRace(value), { scene: CAMEL_SCENES.master, flag: CAMEL_MASTER_FLAG });
  value.flags[CAMEL_MASTER_FLAG] = true;
  assert.equal(camelTalkAfterRace(value), null, "once each");
  const both = newState();
  both.flags[CAMEL_FLAG] = { stage: CAMEL_STAGES.unlocked, plays: 5 };
  both.flags._camel_cups = { expert: { mastered: true } };
  assert.equal(camelTalkAfterRace(both).scene, CAMEL_SCENES.master, "the milestone comes before the name story");
  for (const flag of [CAMEL_NAME_FLAG, CAMEL_MASTER_FLAG]) assert.equal(classifyFlag(flag), "progression", flag);
  const rows = JSON.parse(readFileSync(new URL("../../data/dialogue/ch4_camel_race.json", import.meta.url), "utf8")).dialogues;
  for (const id of [CAMEL_SCENES.name, CAMEL_SCENES.master]) {
    const row = rows.find(item => item.dialogue_id === id);
    assert(row?.lines?.length && row.lines.every(line => ["", "hajime", "faris", "khalil"].includes(line.speaker)), id);
    assert.equal(camelSceneBg(id), CAMEL_TRACK_BG, `${id} is at the track`);
  }
}

// #3097（RLS03）: 二度目からの結果の会話は、通算の完走回数で巡回する。2回目のレースは従来どおり先頭（保存の値は増やさない）
{
  assert.deepEqual([...CAMEL_RESULT_TALKS.best], [CAMEL_SCENES.replayBest, "ch4_camel_replay_best_b", "ch4_camel_replay_best_c"]);
  assert.deepEqual([...CAMEL_RESULT_TALKS.usual], [CAMEL_SCENES.replayUsual, ...["b", "c", "d"].map(suffix => `ch4_camel_replay_usual_${suffix}`)]);
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(plays => camelResultTalk(plays, false)),
    [CAMEL_SCENES.replayUsual, ...["b", "c", "d"].map(suffix => `ch4_camel_replay_usual_${suffix}`), CAMEL_SCENES.replayUsual, "ch4_camel_replay_usual_b"]);
  assert.deepEqual([2, 3, 4, 5].map(plays => camelResultTalk(plays, true)),
    [CAMEL_SCENES.replayBest, "ch4_camel_replay_best_b", "ch4_camel_replay_best_c", CAMEL_SCENES.replayBest]);
  for (const broken of [undefined, null, "x", -3, 0, 1]) assert.equal(camelResultTalk(broken, false), CAMEL_SCENES.replayUsual, `plays ${broken}`);
  const rows = Object.fromEntries(JSON.parse(readFileSync(new URL("../../data/dialogue/ch4_camel_race.json", import.meta.url), "utf8")).dialogues
    .map(row => [row.dialogue_id, row]));
  for (const id of [...CAMEL_RESULT_TALKS.best, ...CAMEL_RESULT_TALKS.usual]) {
    assert(rows[id]?.lines?.length >= 6, `${id} has a script`);
    assert(CH4_CAMEL_SCENE_FILES.ch4_camel_race.includes(id), `${id} is loaded in chapters 4 and 5`);
    assert.equal(camelSceneBg(id), CAMEL_TRACK_BG, `${id} is read at the track`);
  }
  const race = readFileSync(new URL("../js/chapters/ch4-camel-race.js", import.meta.url), "utf8");
  assert.match(race, /first \? resultSceneFor\(best\.rank\) : camelResultTalk\(outcome\.plays, outcome\.newBest\)/);
}

// #3097 計画 4-6: ラクダレース場の待ち時間（ch4_camel_stable_a〜_c）。_a→_b→_c の順に一度ずつ、読み終えた本数だけを保存する
{
  assert.deepEqual([...CAMEL_STABLE_TALKS], ["a", "b", "c"].map(suffix => `ch4_camel_stable_${suffix}`));
  const probe = newState();
  assert.equal(recordCamelStableTalk(probe, CAMEL_STABLE_TALKS[1]), false, "only the next scene can be recorded");
  for (const [index, id] of CAMEL_STABLE_TALKS.entries()) {
    assert.equal(camelStableTalk(probe), id);
    assert(recordCamelStableTalk(probe, id));
    assert.equal(probe.flags[CAMEL_STABLE_FLAG], index + 1);
    assert.equal(recordCamelStableTalk(probe, id), false, `${id} is read once`);
  }
  assert.equal(camelStableTalk(probe), null, "after the three, the revisit goes back to the usual flow");
  for (const broken of [undefined, null, "x", -2]) {
    probe.flags[CAMEL_STABLE_FLAG] = broken;
    assert.equal(camelStableTalk(probe), CAMEL_STABLE_TALKS[0], String(broken));
  }
  assert.equal(camelStableTalk(null), CAMEL_STABLE_TALKS[0]);
  assert.equal(recordCamelStableTalk(null, CAMEL_STABLE_TALKS[0]), false);
  assert.equal(classifyFlag(CAMEL_STABLE_FLAG), "progression");
  probe.flags[CAMEL_STABLE_FLAG] = 2;
  assert.equal(buildCarryPackage(probe).flags[CAMEL_STABLE_FLAG], undefined, "NG+ reads the waiting scenes again");
  // 台本: 8〜12行。話者はファーリス・ハリール・はじめ、表情は立ち絵が実在するもの。報酬・旗の行は置かない
  const rows = Object.fromEntries(readData("dialogue/ch4_camel_race").dialogues.map(row => [row.dialogue_id, row]));
  for (const id of CAMEL_STABLE_TALKS) {
    const row = rows[id];
    assert(row && row.lines.length >= 8 && row.lines.length <= 12, `${id}: ${row?.lines.length} lines`);
    assert(CH4_CAMEL_SCENE_FILES.ch4_camel_race.includes(id), `${id} is loaded with the race scenes`);
    assert.equal(camelSceneBg(id), CAMEL_TRACK_BG, `${id} is read at the track`);
    for (const line of row.lines) {
      assert.equal(line.type, undefined, `${id}: no reward or flag rows`);
      assert(["", "hajime", "faris", "khalil"].includes(line.speaker), `${id}: ${line.speaker}`);
      if (!line.speaker) { assert.doesNotMatch(line.text, /[。、]/u, `${id}: narration without punctuation`); continue; }
      assert.doesNotMatch(line.text, /。$/, `${id}: dialogue does not end with 。`);
      // 立ち絵の表情は画像の一覧（remake/data/manifest.json）で確かめる。CI の quick は画像を取得しない部分チェックアウト
      assert(PORTRAIT_FACES[line.speaker]?.faces?.includes(line.face), `${id}: ${line.speaker} ${line.face}`);
    }
    assert.doesNotMatch(row.lines.map(line => line.text).join(""), /大会|優勝|審査|シェイク|恋|好き|宿/, `${id} stays off the tournament, romance and the inn`);
  }
}

// 待ち時間の接続（ch4-camel-race.js）: 二度目からの訪問で、結果の会話を読み終えた後に一本。三本の後は結果の会話まで。
// 初めてのレースの日・一度きりの会話の日・結果の会話を中断した日は読まない。勝敗・記録・報酬・昼の枠は、待ち時間の有無で変わらない。
{
  const { runInNewContext } = await import("node:vm");
  const source = readFileSync(new URL("../js/chapters/ch4-camel-race.js", import.meta.url), "utf8")
    .replace(/^import [\s\S]*?;\n/gm, "").replace(/^export \*[^\n]*\n/gm, "").replace("export async function", "async function");
  const runOf = rank => ({ cup: "practice", total: 90 - rank * 10, rank, grade: "B", time: 55 });
  // 本物の進み具合の関数でレースを完走した訪問を一回流す（stop の場面は読み切らない＝中断）
  const visit = async (owner, { rank = 2, stop = null } = {}) => {
    const calls = [];
    const context = { ...camelProgress, state: owner, save: () => calls.push(["save"]), toast: () => {}, growthEnabled: () => false,
      playArrival: async () => null, loadCamelArt: () => Promise.resolve(null),
      paidAction: async (work, options) => { const value = await work(); calls.push(["paid", options.consumed(value)]); return { value }; },
      runCamelRace: async () => ({ completed: true, best: runOf(rank), runs: [runOf(rank)] }) };
    const run = runInNewContext(`${source}\nvisitCamelRace;`, context);
    const result = await run({ host: {}, isCurrent: () => true, beforeRace: () => {}, read: async id => { calls.push(["read", id]); return id !== stop; } });
    return { result, calls, reads: calls.filter(call => call[0] === "read").map(call => call[1]), saves: calls.filter(call => call[0] === "save").length };
  };
  const raced = () => {
    const value = dubaiFreeDay();
    value.flags[CAMEL_FLAG] = { stage: CAMEL_STAGES.unlocked, watched: true, plays: 1, meetDay: value.day - 2, inviteDay: value.day - 1,
      lastPlayDay: value.day - 1, best: { total: 95, rank: 1, grade: "S", time: 50, chapter: 4, day: value.day - 1 } };
    value.flags[CAMEL_NAME_FLAG] = true; // ハビーバの名前の会話は済ませた（巡回だけを見る）
    return value;
  };
  const nextDay = value => { value.day += 1; value.slot = 0; };
  const owner = raced(), twin = structuredClone(owner);
  const usual = CAMEL_RESULT_TALKS.usual, [a, b, c] = CAMEL_STABLE_TALKS;
  for (const [stop, expected, turn] of [[null, [usual[0], a], 1], [null, [usual[1], b], 2], [c, [usual[2], c], 2], [null, [usual[3], c], 3], [null, [usual[0]], 3]]) {
    nextDay(owner); nextDay(twin);
    const { result, calls, reads, saves } = await visit(owner, { stop });
    assert.deepEqual(reads, expected, `turn ${turn}`);
    assert.equal(owner.flags[CAMEL_STABLE_FLAG], turn);
    assert.equal(saves, reads.length === 2 && stop === null ? 2 : 1, "the race saves once; a finished waiting scene saves once more");
    assert.deepEqual({ ...result }, { used: true, exerted: true, slotsUsed: 0 }); // vm の中で作った値なので、こちらの形に写して比べる
    assert(calls.some(call => call[0] === "paid" && call[1] === false), "a repeat race has no first-clear reward");
    // 同じレースを待ち時間なしで確定した場合と、記録・報酬・昼の枠・能力・お金・体力が同じ
    recordCamelRaceResult(twin, runOf(2)); consumeCamelRaceDaytime(twin);
    const { [CAMEL_STABLE_FLAG]: _turn, ...flags } = owner.flags;
    assert.deepEqual(flags, twin.flags, `turn ${turn}: only the waiting-scene count differs`);
    for (const key of ["slot", "day", "stats", "money", "stamina", "growth", "affinity"]) assert.deepEqual(owner[key], twin[key], key);
  }
  // 結果の会話を読み切らなかった日は、待ち時間も読まない（本数は進めない）
  const cut = raced(); nextDay(cut);
  assert.deepEqual((await visit(cut, { stop: usual[0] })).reads, [usual[0]]);
  assert.equal(cut.flags[CAMEL_STABLE_FLAG], undefined);
  // 一度きりの会話（通算3回目・ハビーバの名前）の日は、その会話だけ。待ち時間は次の再訪へ
  const named = raced(); delete named.flags[CAMEL_NAME_FLAG]; named.flags[CAMEL_FLAG].plays = 2; nextDay(named);
  assert.deepEqual((await visit(named)).reads, [CAMEL_SCENES.name]);
  assert.equal(named.flags[CAMEL_NAME_FLAG], true); assert.equal(named.flags[CAMEL_STABLE_FLAG], undefined);
  nextDay(named);
  assert.deepEqual((await visit(named)).reads, [usual[2], a]);
  // 初めてのレースの日（本番を見た日）は、初回の結果の会話だけ
  const first = dubaiFreeDay();
  first.flags[CAMEL_FLAG] = { stage: CAMEL_STAGES.invited, watched: true, meetDay: first.day - 2, inviteDay: first.day - 1 };
  const opening = await visit(first, { rank: 2 });
  assert.deepEqual(opening.reads, [CAMEL_SCENES.place]);
  assert(opening.calls.some(call => call[0] === "paid" && call[1] === true), "the first finish keeps its one-time reward");
  assert.equal(first.flags[CAMEL_STABLE_FLAG], undefined);
  // 第5章のドバイでも、同じ巡回を読む（大会・宿に触れない文なので、大会の後でも成り立つ）
  const chapterFive = newState();
  Object.assign(chapterFive, { chapter: 5, phase: "daily", day: 60, slot: 0 });
  chapterFive.flags._ch2_region = "dubai";
  chapterFive.flags[CAMEL_FLAG] = structuredClone(raced().flags[CAMEL_FLAG]);
  chapterFive.flags[CAMEL_FLAG].lastPlayDay = 49;
  chapterFive.flags[CAMEL_NAME_FLAG] = true;
  assert.deepEqual((await visit(chapterFive)).reads, [usual[0], a]);
}

console.log("ch4_camel_race: ok");

