import assert from "node:assert/strict";
import fs from "node:fs";
import { ballotFlavorComment, ballotTemperatureComment, ballotRankComment, ballotLikingComment, ballotTastingComment } from "../js/craft/judge-ballot-comment.js";
import { judgeComment, judgeDeductionReason, evaluationOf, feedbackLine } from "../js/craft/feedback.js";
import { temperatureBands, isIdealTemperature } from "../js/craft/temperature-model.js";
import { allRecordedTemperaturesIdeal } from "../js/craft/temperature-records.js";
import { formatForChapter } from "../js/craft/tournament-format.js";
import { improvementOf } from "../js/craft/advice.js";

const round = (inZone = true) => ({ temp: .54, score: inZone ? 95 : 40, inZone });
const cup = (quality = 80) => ({ parts: { shisha: quality }, pull: round(), careHistory: [round(), round()] });
const saved = cs => JSON.parse(JSON.stringify(cs));
const repeat = /同じ手順でもう一台作り 今回の仕上がりを再現/;

// Reproduce the score-axis mismatch with the actual flavor data and production scoring.
globalThis.document = { addEventListener() {} };
globalThis.window = {};
const [{ DB }, { newGame }, { pullResult }, { finalize }] = await Promise.all([
  import("../js/core/data.js"), import("../js/core/state.js"),
  import("../js/craft/conditions.js"), import("../js/craft/score.js"),
]);
DB.flavorById = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url))).flavors.map(f => [f.id, f]));
DB.equipById = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/equipment.json", import.meta.url))).equipment.map(e => [e.id, e]));
newGame();
{
  const cs = { mode: "tournament", chapter: 1, water: .5, mix: { double_apple: 12 },
    equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
    holes: { total: 22, evenness: .6, outerEven: .6, innerExcess: 0, score: 60, minimumComplete: true },
    heat: { heatPower: 50, heatStability: 50, burnRisk: 30, aromaRetention: 55, score: 60 },
    mixInfo: { score: 60, intensity: 5, total: 12 }, steam: { min: 5, hits: 2, score: 70 }, pack: "normal" };
  const bands = temperatureBands(cs);
  cs.pull = { ...pullResult(bands.center, 2, 0, bands, 3), temp: bands.center, pulls: 2 };
  const adjustment = { ...pullResult(bands.center, 1, 0, bands, 2), temp: bands.center, pulls: 1 };
  cs.careHistory = [{ ...adjustment }, { ...adjustment }];
  finalize(cs);
  assert.deepEqual([cs.pull, ...cs.careHistory].map(result => [result.score, result.inZone]), [[100, true], [100, true], [100, true]]);
  assert.equal(evaluationOf(cs.parts.shisha).mark, "○", "An actual composite cup score can remain below the temperature scores");
  assert.match(feedbackLine("uezono", "pull", evaluationOf(cs.parts.shisha)), /温度をもっと揃えたい/, "Reproduce the original cause");
  const restored = saved(cs), before = JSON.stringify(restored);
  assert.match(judgeComment(restored), /提供も2回の調整も いい温度だった/);
  assert.equal(JSON.stringify(restored), before);
  const stronger = saved(cs);
  Object.assign(stronger.holes, { score: 95, evenness: .95, outerEven: .95 });
  Object.assign(stronger.heat, { score: 95, heatPower: 95, heatStability: 95, burnRisk: 5, aromaRetention: 95 });
  delete stronger.stats; finalize(stronger);
  assert.equal(evaluationOf(stronger.parts.shisha).mark, "○");
  assert.match(improvementOf(stronger), /蒸らしでは雑念が近づく前に 心を空いている方へ動か/,
    "Recorded steam results can explain what to practice despite three recorded temperature successes");
}

// 調整回数が異なる新規戦は、最後の一口の記録が揃ってから全工程の温度を褒める。
for (const [chapter, praise] of [[1, /最初の一口から最後まで いい温度/], [4, /提供も3回の調整も いい温度/]]) {
  const tournamentFormat = formatForChapter(chapter);
  const cs = { ...cup(), tournamentFormat, careHistory: Array.from({ length: tournamentFormat.rounds }, () => round()) };
  assert.match(judgeComment(saved(cs)), praise);
  cs.careHistory.pop();
  assert.doesNotMatch(judgeComment(saved(cs)), praise);
}

// The complete cup can be ○/△ while all three recorded temperature results succeeded.
for (const quality of [40, 65, 80, 89, 90, 100]) {
  const cs = saved(cup(quality)), before = JSON.stringify(cs);
  assert.match(judgeComment(cs), /提供も2回の調整も いい温度だった/);
  assert.doesNotMatch(judgeComment(cs), /もっと揃え|合わなかった/);
  assert.equal(allRecordedTemperaturesIdeal(cs), true);
  assert.match(improvementOf(cs), repeat);
  assert.equal(JSON.stringify(cs), before, "Final comments do not mutate saved craft data");
}

// A real miss in any recorded stage stays a miss even when the composite quality is ◎.
for (const index of [0, 1, 2]) {
  const cs = cup(95), rounds = [cs.pull, ...cs.careHistory];
  Object.assign(rounds[index], round(false), { temp: .25 });
  assert.match(judgeComment(saved(cs)), /温度が合わなかったところ/);
  assert.equal(allRecordedTemperaturesIdeal(cs), false);
  assert.match(improvementOf(cs), /熱を戻して/);
}

// Synthetic saved history, not a reachable fresh safe-count run: explicit historical successes remain authoritative.
{
  const cs = cup();
  cs.pull.temp = temperatureBands(cs).ideal[0] + .001;
  cs.leaf = { hp: 2, max: 5, burn: 1, dmg: 10, steps: 10 };
  assert(!isIdealTemperature(cs.pull.temp, temperatureBands(cs)), "Fixture reproduces the later narrower band");
  assert.match(judgeComment(saved(cs)), /提供も2回の調整も いい温度だった/);
  assert.match(improvementOf(saved(cs)), repeat);
}

// Missing, invalid, skipped and failed records must not manufacture thermal praise or blame.
for (const makeUnknown of [
  cs => { delete cs.pull; },
  cs => { delete cs.pull.inZone; },
  cs => { delete cs.pull.score; },
  cs => { cs.pull.temp = NaN; },
  cs => { cs.pull.skipped = true; },
  cs => { cs.pull.failed = "leaf"; cs.pull.inZone = false; },
  cs => { cs.careHistory = [round()]; },
  cs => { cs.careHistory = [, round()]; },
]) {
  const cs = cup(); makeUnknown(cs);
  assert.equal(judgeComment(cs), feedbackLine("uezono", "default", evaluationOf(80)));
  assert.equal(allRecordedTemperaturesIdeal(cs), false);
  assert.doesNotMatch(improvementOf(cs), /熱を戻して|少し下げて/, "Unverified records without a temperature miss do not invent thermal blame");
}
assert.equal(judgeComment(undefined), feedbackLine("uezono", "default", evaluationOf(0)));

// A low composite score or an in-zone score cannot turn a good temperature into a miss.
for (const part of ["shisha", "care1", "care2"]) {
  const cs = cup();
  cs.parts = { holes: 95, heat: 95, shisha: 95, care1: 95, care2: 95, [part]: 70 };
  if (part !== "shisha") cs.careHistory[part === "care1" ? 0 : 1].score = 70;
  assert.match(improvementOf(cs), repeat);
  delete cs.pull.inZone;
  assert.match(improvementOf(cs), repeat, "An in-band legacy temperature also rules out a thermal correction");
}
for (const [part, expected] of [["holes", /針が目印に重なったところ/], ["heat", /炭がフラッシュする/]]) {
  const cs = cup(); cs.parts[part] = 10;
  assert.match(improvementOf(cs), expected, "Known holes/heat practice stays actionable");
}
{
  const cs = cup(); cs.pull.pulls = 5;
  assert(allRecordedTemperaturesIdeal(cs));
  assert.match(improvementOf(cs), /提供.*吸う回数を減らし/, "Excessive pulls precede the neutral fallback");
  cs.careHistory[1] = { score: 40, temp: .2, pulls: 3, inZone: false };
  assert.match(improvementOf(cs), /調整2回目.*熱を戻して/, "A measured temperature miss precedes excessive pulls");
  cs.careHistory[1] = { score: 0, temp: 1, pulls: 3, failed: "burnt", inZone: false };
  assert.match(improvementOf(cs), /調整2回目.*熱が上がり切る前/, "Recorded heat failure precedes excessive pulls");
  Object.assign(cs.careHistory[1], { temp: .54, pulls: 1, failed: "leaf" });
  assert.match(improvementOf(cs), /提供.*吸う回数を減らし/, "Earlier excessive pulls precede cumulative leaf advice");
  cs.pull.pulls = 2;
  assert.match(improvementOf(cs), /調整2回目で葉が尽きた/, "Leaf failure retains its existing cause");
  cs.careHistory[1] = { score: 0, temp: .54, pulls: 1, failed: "unknown", inZone: false };
  assert.equal(improvementOf(cs), "", "Unknown failure without actionable evidence does not recommend repeating it");
}

// Stage-specific feedback and the established evaluation thresholds remain unchanged.
assert.equal(feedbackLine("uezono", "pull", evaluationOf(80)), "いいねえ 次は温度をもっと揃えたいね");
assert.deepEqual([64, 65, 89, 90].map(value => evaluationOf(value).mark), ["△", "○", "○", "◎"]);
console.log("PASS: saved stage temperatures drive final comments; composite quality, legacy data and leaf narrowing stay separate");

DB.broadcast = JSON.parse(fs.readFileSync(new URL("../data/broadcast.json", import.meta.url)));
{
  const craft = {
    ...cup(),
    pull: { temp: .54, score: 49, inZone: true },
    careHistory: [
      { temp: .7, score: 84, inZone: false, over: true, under: false },
      { temp: .35, score: 84, inZone: false, over: false, under: true },
    ],
  };
  const judge = "uezono", voice = DB.broadcast.judgeBallot[judge];
  assert.equal(ballotTemperatureComment(judge, 1, craft), null);
  assert.equal(ballotTemperatureComment(judge, 2, craft), voice.ideal);
  assert.equal(ballotTemperatureComment(judge, 3, craft), voice.hot);
  assert.equal(ballotTemperatureComment(judge, 4, craft), voice.cold);
  for (const grade of ["B", "A", "S", "SS", "SSS"]) assert.equal(ballotRankComment(judge, grade), voice.rankGood);
  for (const grade of ["C", "D"]) assert.equal(ballotRankComment(judge, grade), voice.rankLow);
  assert.equal(ballotRankComment(judge, null), null);
  assert.equal(ballotTemperatureComment(judge, 2, {}), null);
  assert.equal(ballotTemperatureComment(judge, 2, { pull: { ...craft.pull, failed: "burnt" } }), null);
  assert.equal(ballotTemperatureComment(judge, 2, { pull: { temp: .9, score: 95 } }), voice.hot);
  assert.equal(ballotTemperatureComment(judge, 2, { pull: { temp: .54, score: 95, inZone: false } }), voice.outside);
}
for (const judge of ["uezono", "samechan", "dr_charcoal", "sensu", "emil", "da_silva"]) {
  for (const [kind, mix, expectedDetail] of [
    ["single", { lemon: 12, mint: 0 }, "課題の葉"],
    ["mix", { cola: 1, mint: 4, lemon: 7 }, "課題の葉が58％ 残りは清涼系と甘い系統"],
  ]) {
    const pool = DB.broadcast.judgeBallot[judge][kind];
    const expected = pool.map(template => template.replace(/\{base\}|\{blend\}/, expectedDetail));
    const recent = [];
    for (let i = 0; i < 12; i++) {
      const line = ballotFlavorComment(judge, mix, "lemon");
      assert(expected.includes(line), "Each judge names the actual composition in their own words");
      assert(!recent.slice(-2).includes(line), "The last two lines do not repeat");
      recent.push(line);
    }
  }
}

for (const [challenge, mix, expected] of [
  ["strawberry", { afsahr_strawberry: 8, mint: 2, rose: 2 }, "課題の葉が67％ 残りは清涼系と花の香り"],
  ["strawberry", { afsahr_strawberry: 4, strawberry: 4, mint: 2, rose: 2 }, "課題の葉が67％ 残りは清涼系と花の香り"],
  ["strawberry", { afsahr_strawberry: 8, strawberry: 4 }, "課題と同系統の葉どうしで67対33"],
  ["mint", { mint: 8, cool_mint: 4 }, "課題と同系統の葉どうしで67対33"],
  ["chocolate", { chocolate: 4, mint: 8 }, "課題の葉が33％ 残りは清涼系"],
  ["mint", { mint: 12 }, /課題の葉(?:一本|だけ)/],
  [null, { peach: 12 }, /果実系(?:一本|だけ)/],
  [null, { mango: 8, peach: 4 }, "果実系どうしで67対33"],
  [null, { mango: 4, peach: 4, mint: 5 }, "果実系が62％ 残りは清涼系"],
]) {
  const line = ballotFlavorComment("emil", mix, challenge);
  if (expected instanceof RegExp) assert.match(line, expected);
  else assert(line.includes(expected), `Composition should contain ${expected}: ${line}`);
  assert.doesNotMatch(line, /マンゴー|ピーチ|ミント|ストロベリー|チョコレート|\{/);
}

// 好みの一言（VSF48）。はじめに入れた時は合った所を、いちばんにしなかった時は合わなかった所を話す。吸う前の準備の回では話さない。
const drawCup = { water: .51, pack: "firm", waterResult: { drawFeel: "普通", resistance: .25 } }; // 普通の重め寄りの水位にデンスパックを合わせて、重くなった一台
const forHajime = [{ id: "hajime", points: 1 }], forNaru = [{ id: "naru", points: 1 }];
{
  const voices = DB.broadcast.judgeBallot, sweet = { ...drawCup, mix: { chocolate: 12 } };
  assert.equal(ballotLikingComment("emil", 2, drawCup, forHajime), voices.emil.drawMatch);
  assert.equal(ballotLikingComment("emil", 1, drawCup, forHajime), null, "吸う前の回では好みを話さない");
  assert.equal(ballotLikingComment("emil", 2, drawCup, forNaru), null, "ほかの台に入れた時は、合った所を言わない");
  assert.equal(ballotLikingComment("dr_charcoal", 2, sweet, forHajime), voices.dr_charcoal.tasteGood);
  // 途中でも投票する試合は、提供と次の回で一つずつ。最後にだけ投票する試合は一つだけ。
  assert.equal(ballotLikingComment("emil", 2, sweet, forHajime), voices.emil.tasteGood);
  assert.equal(ballotLikingComment("emil", 3, sweet, forHajime), voices.emil.drawMatch);
  assert.equal(ballotLikingComment("emil", 4, sweet, forHajime), null, "同じことを繰り返さない");
  assert.equal(ballotLikingComment("emil", 4, sweet, forHajime, true), voices.emil.tasteGood);
  // 合わなかった所は、熱が合っていた一口の時だけ話す。熱を外した一口は、好みより先に温度の感想を話す。
  const served = { ...drawCup, mix: { mint: 12 }, tastingVersion: 1, pack: "firm", mixInfo: { score: 96 }, pull: { ...round(),
    tasting: { aroma: 95, taste: 52, smoke: 75, draw: 78, duration: 72, heatStability: 90, burnRisk: 5 } }, careHistory: [round(), round()] };
  assert.equal(ballotLikingComment("emil", 2, served, forNaru), voices.emil.tasteBad);
  assert.equal(ballotLikingComment("samechan", 2, served, forNaru), voices.samechan.tasteBad);
  assert.equal(ballotLikingComment("samechan", 3, served, forNaru), voices.samechan.drawHeavy);
  assert.equal(ballotLikingComment("dr_charcoal", 2, served, forNaru), voices.dr_charcoal.drawHeavy);
  for (const vote of [forNaru, forHajime]) assert.equal(ballotLikingComment("sensu", 2, served, vote), null, "隣の吸い感は好みどおりとも重すぎとも言わない");
  assert.equal(ballotLikingComment("dr_charcoal", 2, { ...served, pull: { ...served.pull, inZone: false, over: true, temp: .9 } }, forNaru), null);
  for (const voice of Object.values(voices)) for (const key of ["tasteGood", "tasteBad", "drawLight", "drawHeavy"])
    if (voice[key]) assert(voice[key].length <= 26 && !/[！？].|\n| .* /u.test(voice[key]), `${key}: ${voice[key]}`);
}

// 同じ文を全銘柄に当てて、銘柄ごとの台本なしで台帳の属性を引けることを確かめる。
DB.broadcast.judgeBallot.testJudge = { single: ["{base}"] };
for (const leaf of Object.values(DB.flavorById)) {
  const expected = DB.broadcast.ballotCategories[leaf.category];
  assert(expected);
  assert.equal(ballotFlavorComment("testJudge", { [leaf.id]: 8 }), expected);
}
delete DB.broadcast.judgeBallot.testJudge;
assert.equal(ballotFlavorComment("uezono", { lemon: 0, mint: -1 }), null);
assert.equal(ballotFlavorComment("uezono", { unknown: 12 }), null);
console.log("PASS: ballot feedback reflects the required flavor family, proportions, categories and single leaves");

// 記録した一口だけを比較する。温度帯の変化や後から付いた葉の傷みで過去を変えない。
{
  const { captureImpression, mixFinish, mixFinishLine, mixImpressionComment } = await import("../js/craft/mix-impression.js");
  const { evaluateMix } = await import("../js/craft/steps.js");
  const { computeShisha } = await import("../js/craft/score.js");
  DB.recipes = JSON.parse(fs.readFileSync(new URL("../../data/recipes.json", import.meta.url))).recipes;
  function make(mix, positions, scores = [100, 100, 100]) {
    const cs = { mode: "tournament", mix, pullDone: true, careHistory: [] };
    cs.mixInfo = evaluateMix(cs);
    const { ideal: [low, high] } = temperatureBands(cs);
    for (const [i, position] of positions.entries()) {
      const record = { score: scores[i], temp: low + (high - low) * position, inZone: position >= 0 && position <= 1 };
      record.impression = captureImpression(cs, record);
      if (i) cs.careHistory.push(record);
      else cs.pull = record;
    }
    return cs;
  }
  const taste = (cs, round, judge = "uezono") => mixImpressionComment(judge, round, cs);
  const mix = { lemon: 8, mint: 4 };
  const shifted = make(mix, [.05, .95, .05]);
  assert.equal(taste(shifted, 1), null);
  assert.match(taste(shifted, 3), /酸味をはっきり/);
  assert.match(taste(shifted, 4), /酸味を穏やかに/);
  assert.match(judgeComment(shifted), /提供も2回の調整も いい温度だった/);
  const later = saved(shifted);
  later.leaf = { hp: 1, max: 5, dmg: 12 };
  assert.equal(taste(later, 2), taste(make(mix, [.05]), 2));
  assert.equal(taste(later, 3), taste(shifted, 3));
  assert.match(taste(later, 4, "dr_charcoal"), /熱/);
  assert.doesNotMatch(taste(later, 4, "dr_charcoal"), /酸味|甘さ|香り/);
  const warm = make(mix, [.999]);
  const narrower = { ...warm, leaf: { hp: 1, max: 5, dmg: 12 } };
  assert(warm.pull.temp > temperatureBands(narrower).ideal[1]);
  assert.equal(computeShisha(warm).burnRisk, computeShisha(narrower).burnRisk);
  assert.equal(taste({ ...shifted, stats: { drawFeel: "重い" } }, 4, "sensu"), taste(shifted, 4, "sensu"), "吸い感の好みはミックスの印象に混ぜない");
  const steady = make(mix, [.5, .5, .5]);
  assert.equal(mixFinish(steady).mixScore, 100);
  assert.equal(mixFinish(shifted).mixScore, 100);
  assert.equal(computeShisha(steady).mixScore, 100);
  assert.equal(steady.mixInfo.score, 90);
  const recovery = make(mix, [-.2, .5, .5], [20, 95, 75]);
  assert.equal(taste(recovery, 2), null);
  assert.match(taste(recovery, 3), /今の一口/);
  assert.equal(mixFinish(recovery).mixScore, 99);
  assert.match(mixFinishLine({ ...recovery, careRound: 1, care: recovery.careHistory[0] }), /95点.*立て直し/);
  const best = make(mix, [.5, .5, .5], [70, 100, 95]);
  assert.deepEqual(mixFinish(best).highlights.map(h => h.index), [1, 2]);
  assert.equal(mixFinish(make({ mint: 12 }, [.5, .5])).mixScore, 100);
  assert.equal(mixFinish(make({ mint: 6, coconut: 6 }, [.5, .5])).mixScore, 100);
  const sorbet = make({ peach: 8, mint: 4 }, [.5]);
  // サンプルレシピと同じ配合でも、審査員はその連想を言わない。印象に残った味だけを話す（RCE08）
  assert(DB.recipes.some(r => r.impression === "桃のシャーベット" && r.flavors.length === 2 && r.ratio.peach === 3));
  assert.match(taste(sorbet, 2), /甘さが印象に残った/);
  // 白紙の味カード（伏せて提供）は煙幕に替えた（AYS01）。旧保存に残る印では配合の印象を伏せない。
  assert.equal(taste({ ...sorbet, blindService: true }, 2), taste(sorbet, 2));
  assert.doesNotMatch(taste(make({ peach: 6, mint: 6 }, [.5]), 2) || "", /シャーベット/);
  assert.equal(mixFinish({ ...sorbet, failed: true }), null);
  const legacy = saved(sorbet);
  delete legacy.pull.impression;
  assert.equal(mixFinish(legacy), null);
  assert.equal(taste(legacy, 2), null);
  assert(computeShisha(sorbet).craftQualityRaw > computeShisha(legacy).craftQualityRaw);
  assert.deepEqual(computeShisha(sorbet), computeShisha(saved(sorbet)));
  const tasted = { ...sorbet, tastingVersion: 1, pack: "firm", steamSeconds: 360 };
  const tastedLegacy = { ...legacy, tastingVersion: 1, pack: "firm", steamSeconds: 360 };
  assert(computeShisha(tasted).taste > 50);
  assert(computeShisha(tasted).craftQualityRaw < computeShisha({ ...tasted, tastingVersion: undefined }).craftQualityRaw);
  assert(computeShisha(tasted).craftQualityRaw > computeShisha(tastedLegacy).craftQualityRaw);
  for (const bad of [{ skipped: true }, { failed: "cold" }, { impression: {} }, { score: NaN }]) {
    const cs = saved(sorbet);
    Object.assign(cs.pull, bad);
    assert.equal(taste(cs, 2), null);
    assert.equal(mixFinish(cs), null);
  }
  console.log("PASS: saved mix impressions, change and continuity, no sample associations, best two, old saves");
}

// 投票は準備が1、試喫の回は準備が0。本人が話す一口の記録を読み、現在の完成品の数値で書き換えない。
{
  const craft = { ...cup(), tastingVersion: 1, pack: "normal", mixInfo: { score: 96 },
    stats: { aroma: 0, taste: 0, duration: 0, smoke: 0 } };
  craft.pull.tasting = { aroma: 95, taste: 52, smoke: 75, draw: 78, duration: 72, heatStability: 90, burnRisk: 5 };
  const before = JSON.stringify(craft);
  const talks = { uezono: 1, da_silva: 1, dr_charcoal: 2, sensu: 3, samechan: 3, emil: 3 }; // どの一口を話すか（1＝提供、3＝最後の調整のあと）
  const ballot = (judge, cs = craft) => ballotTastingComment(judge, talks[judge] + 1, cs);
  const hot = { temp: .9, score: 40, inZone: false, over: true, under: false };
  const cool = { temp: .2, score: 40, inZone: false, over: false, under: true };
  const expected = { uezono: /香りも味/, dr_charcoal: /熱が安定/, sensu: /最後まで/, samechan: /ホース/, emil: /二度/, da_silva: /一口目/ };
  for (const [judge, pattern] of Object.entries(expected)) {
    assert.match(ballot(judge), pattern);
    for (const turn of [1, 2, 3, 4]) {
      if (turn !== talks[judge] + 1) assert.equal(ballotTastingComment(judge, turn, craft), null);
    }
    const lines = new Set();
    for (const temperature of [round(), hot, cool]) {
      const cs = saved(craft);
      Object.assign([cs.pull, ...cs.careHistory][talks[judge] - 1], temperature);
      const comment = ballot(judge, cs), review = judgeDeductionReason(cs, judge);
      assert.equal(ballotTastingComment(judge, 4, cs, true), comment);
      assert.equal(review.item === null, temperature.inZone);
      assert(comment.length <= 24 && review.text.length <= 22);
      assert.doesNotMatch(comment, /[！？].|\n| .* /u, "The ballot displays just one short sentence");
      assert.notEqual(review.text, comment);
      if (judge === "dr_charcoal") assert.doesNotMatch(comment + review.text, /味|香り/u);
      lines.add(comment);
    }
    assert.equal(lines.size, 3, "Ideal, hot and cool comments should differ");
  }
  const recovered = saved(craft);
  Object.assign(recovered.pull, hot);
  assert.match(ballot("dr_charcoal", recovered), /適温に戻せ/);
  assert.match(judgeComment(recovered), /立て直し/);
  const fading = saved(craft);
  fading.pull.tasting.duration = 20;
  assert.equal(ballot("uezono", fading), ballot("uezono"));
  assert.match(ballot("emil", fading), /香りを残して/);
  assert.equal(judgeDeductionReason(fading, "sensu").item, "duration");
  const weakTaste = { ...craft, mixInfo: { score: 0 } };
  assert.match(ballot("uezono", weakTaste), /味の輪郭/);
  // 吸い感や味の好みは一口の感想を書き換えない（別の一言として先に話す）。
  assert.equal(ballot("emil", { ...craft, ...drawCup, mix: { chocolate: 12 } }), ballot("emil"));
  // 結果の一言は、適温で終えた台なら好みに合わなかった所を挙げる。熱を外して終えた台は、一口の感想が先。
  const heavy = { ...craft, ...drawCup };
  assert.deepEqual(judgeDeductionReason(heavy, "dr_charcoal"), { item: "draw", text: `吸い感：${DB.broadcast.judgeBallot.dr_charcoal.drawHeavy}` });
  assert.deepEqual(judgeDeductionReason(heavy, "sensu"), judgeDeductionReason(craft, "sensu"), "隣の吸い感では減点理由にしない");
  assert.deepEqual(judgeDeductionReason({ ...heavy, mix: { mint: 12 } }, "emil"), { item: "taste", text: `味：${DB.broadcast.judgeBallot.emil.tasteBad}` });
  assert.deepEqual(judgeDeductionReason(heavy, "emil"), judgeDeductionReason(craft, "emil"), "好みに合えば一口の感想のまま");
  const overheated = saved(heavy);
  Object.assign(overheated.careHistory[1], hot);
  assert.equal(judgeDeductionReason(overheated, "sensu").item, "care2");
  for (const legacy of [{ ...craft, tastingVersion: undefined }, { ...craft, pull: round() },
    { ...craft, pull: { ...craft.pull, failed: "leaf" } }]) {
    assert.equal(ballot("uezono", legacy), null);
    assert.deepEqual(judgeDeductionReason(legacy, "uezono"), judgeDeductionReason({ ...legacy, tastingVersion: undefined }, "uezono"));
  }
  assert.equal(ballot("sensu", { ...craft, careHistory: [round()] }), null);
  assert.equal(JSON.stringify(craft), before);
}
console.log("PASS: each judge comments on their own recorded tasting, with recovery, fading, and legacy fallbacks");
