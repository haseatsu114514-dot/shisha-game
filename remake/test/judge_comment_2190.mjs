import assert from "node:assert/strict";
import fs from "node:fs";
import { ballotFlavorComment } from "../js/craft/judge-ballot-comment.js";
import { judgeComment, evaluationOf, feedbackLine } from "../js/craft/feedback.js";
import { temperatureBands, isIdealTemperature } from "../js/craft/temperature-model.js";
import { allRecordedTemperaturesIdeal } from "../js/craft/temperature-records.js";
import { improvementOf } from "../js/craft/advice.js";

const round = (inZone = true) => ({ temp: .54, score: inZone ? 95 : 40, inZone });
const cup = (quality = 80) => ({ parts: { shisha: quality }, pull: round(), careHistory: [round(), round()] });
const saved = cs => JSON.parse(JSON.stringify(cs));
const repeat = /同じ手順でもう一台作り、今回の仕上がりを再現/;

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
  assert.match(judgeComment(restored), /提供も2回の調整も、いい温度だった/);
  assert.equal(JSON.stringify(restored), before);
  const stronger = saved(cs);
  Object.assign(stronger.holes, { score: 95, evenness: .95, outerEven: .95 });
  Object.assign(stronger.heat, { score: 95, heatPower: 95, heatStability: 95, burnRisk: 5, aromaRetention: 95 });
  delete stronger.stats; finalize(stronger);
  assert.equal(evaluationOf(stronger.parts.shisha).mark, "○");
  assert.match(improvementOf(stronger), /蒸らしでは雑念が近づく前に、心を空いている方へ動か/,
    "Recorded steam results can explain what to practice despite three recorded temperature successes");
}

// The complete cup can be ○/△ while all three recorded temperature results succeeded.
for (const quality of [40, 65, 80, 89, 90, 100]) {
  const cs = saved(cup(quality)), before = JSON.stringify(cs);
  assert.match(judgeComment(cs), /提供も2回の調整も、いい温度だった/);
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
  assert.match(judgeComment(saved(cs)), /提供も2回の調整も、いい温度だった/);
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
for (const [part, expected] of [["holes", /針が目印に重なったところ/], ["heat", /炭の縁が光る/]]) {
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
assert.equal(feedbackLine("uezono", "pull", evaluationOf(80)), "いいねえ。次は温度をもっと揃えたいね");
assert.deepEqual([64, 65, 89, 90].map(value => evaluationOf(value).mark), ["△", "○", "○", "◎"]);
console.log("PASS: saved stage temperatures drive final comments; composite quality, legacy data and leaf narrowing stay separate");

DB.broadcast = JSON.parse(fs.readFileSync(new URL("../data/broadcast.json", import.meta.url)));
for (const judge of ["uezono", "samechan", "dr_charcoal", "sensu", "emil", "da_silva"]) {
  for (const [kind, mix] of [["single", { lemon: 12, mint: 0 }], ["mix", { cola: 1, mint: 4, lemon: 7 }]]) {
    const pool = DB.broadcast.judgeBallot[judge][kind];
    const expected = pool.map(line => line.replaceAll("{main}", "レモン").replaceAll("{side}", "ミント")
      .replaceAll("{mainNote}", "果実の香り").replaceAll("{sideNote}", "すっと抜ける清涼感"));
    const recent = [];
    for (let i = 0; i < 12; i++) {
      const line = ballotFlavorComment(judge, mix);
      assert(expected.includes(line), "Uses the recorded leaves and the judge's matching recipe pool");
      assert(!recent.slice(-2).includes(line), "The last two lines do not repeat");
      recent.push(line);
    }
  }
}
// 各会場の実際の審査席で、共通の講評にその章の単体・ミックス用の講評が加わる。
const venues = { 2: ["samechan", "dr_charcoal", "sensu"], 3: ["emil", "dr_charcoal", "sensu", "uezono"],
  4: ["sensu", "da_silva", "emil", "dr_charcoal"] };
const random = Math.random;
try {
  Math.random = () => 1 - Number.EPSILON;
  for (const [chapter, judges] of Object.entries(venues)) {
    for (const judge of judges) {
      for (const [kind, mix] of [["single", { lemon: 12 }], ["mix", { lemon: 8, mint: 4 }]]) {
        const lines = DB.broadcast.tournamentBallotLines[chapter][judge][kind];
        const expected = lines.map(line => line.replaceAll("{main}", "レモン").replaceAll("{side}", "ミント")
          .replaceAll("{mainNote}", "果実の香り").replaceAll("{sideNote}", "すっと抜ける清涼感"));
        assert.equal(new Set(expected).size, 2);
        const draw = () => ballotFlavorComment(judge, mix, chapter);
        assert.deepEqual([draw(), draw()], [...expected].reverse());
        assert(!expected.includes(draw()), "The next remark rotates back to the shared pool");
      }
    }
  }
} finally {
  Math.random = random;
}
// 同じ文を全銘柄に当てて、銘柄ごとの台本なしで台帳の属性を引けることを確かめる。
DB.broadcast.judgeBallot.testJudge = { single: ["{mainNote}"] };
for (const leaf of Object.values(DB.flavorById)) {
  const expected = DB.broadcast.ballotAromas[leaf.category];
  assert(expected);
  assert.equal(ballotFlavorComment("testJudge", { [leaf.id]: 8 }), expected);
}
delete DB.broadcast.judgeBallot.testJudge;
assert.equal(ballotFlavorComment("uezono", { lemon: 0, mint: -1 }), null);
assert.equal(ballotFlavorComment("uezono", { unknown: 12 }), null);
console.log("PASS: single and mixed ballot feedback uses actual flavors and varies by judge");
