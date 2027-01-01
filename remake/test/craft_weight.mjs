// 重さモデル（DESIGN-FA）と完成品ランク・穴スコアの受け入れ基準（DESIGN-FB §8）の数値検証。
// node remake/test/craft_weight.mjs
import assert from "node:assert/strict";

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};

const { calculateDrawWeight, waterWeightRatio, drawWeightLabel } = await import("../js/craft/weight.js");
const { craftGrade } = await import("../js/craft/score.js");
const { evaluateFoil } = await import("../js/craft/holes_logic.js");

const W = (hagalType, ratio, packing, openings) =>
  calculateDrawWeight({ hagalType, waterWeightRatio: ratio, packing, effectiveOpenings: openings }).drawWeight;

// FA §5.1: 最低限必要なテストケース（No.1〜14）
const cases = [
  ["silicone", 0, "normal", 24, 34],
  ["phunnel", 0, "normal", 24, 50],
  ["straight", 0, "normal", 24, 58],
  ["silicone", -1, "fluffy", 36, 0],
  ["silicone", 1, "firm", 12, 68],
  ["phunnel", -1, "fluffy", 36, 16],
  ["phunnel", 1, "firm", 12, 84],
  ["straight", -1, "fluffy", 36, 24],
  ["straight", 1, "firm", 12, 92],
  ["phunnel", 0, "firm", 36, 60],
  ["phunnel", 0, "normal", 12, 56],
  ["phunnel", .5, "firm", 18, 75],
  ["phunnel", 0, "normal", 6, 56],
  ["phunnel", 0, "normal", 42, 44],
];
for (const [hagal, ratio, packing, openings, expected] of cases) {
  assert.equal(W(hagal, ratio, packing, openings), expected, `${hagal}/${ratio}/${packing}/${openings}`);
}
// 内訳も式どおりに返る。
assert.deepEqual(calculateDrawWeight({ hagalType: "straight", waterWeightRatio: .5, packing: "firm", effectiveOpenings: 18 }).breakdown,
  { base: 50, hagal: 8, water: 6, packing: 16, holes: 3 });

// 水量の正規化は実水量から区分線形（min 0 / 適正 .50 / max 1）。
assert.equal(waterWeightRatio(0), -1);
assert.equal(waterWeightRatio(.25), -.5);
assert.equal(waterWeightRatio(.5), 0);
assert.equal(waterWeightRatio(.75), .5);
assert.equal(waterWeightRatio(1), 1);
assert.equal(waterWeightRatio(Number.NaN), 0);

// 単調性: 水量増で重さは減らない／fluffy < normal < firm／実効開口増で重さは増えない／
// 同一条件でシリコンとストレートの差は常に24。
for (const hagal of ["silicone", "phunnel", "straight", "other"]) {
  for (const packing of ["fluffy", "normal", "firm"]) {
    let prev = -Infinity;
    for (const ratio of [-1, -.5, 0, .5, 1]) {
      const w = W(hagal, ratio, packing, 24);
      assert(w >= prev, `water monotonicity ${hagal}/${packing}`);
      prev = w;
    }
    let prevE = Infinity;
    for (const openings of [6, 12, 18, 24, 30, 36, 42]) {
      const w = W(hagal, 0, packing, openings);
      assert(w <= prevE, `openings monotonicity ${hagal}/${packing}`);
      prevE = w;
    }
  }
  assert(W(hagal, 0, "fluffy", 24) < W(hagal, 0, "normal", 24));
  assert(W(hagal, 0, "normal", 24) < W(hagal, 0, "firm", 24));
}
for (const [ratio, packing, openings] of [[0, "normal", 24], [.5, "firm", 18], [-.5, "fluffy", 30]]) {
  assert.equal(W("straight", ratio, packing, openings) - W("silicone", ratio, packing, openings), 24);
}

// 表示ラベル（FA §1.4）の境界。
assert.equal(drawWeightLabel(0), "かなり軽い");
assert.equal(drawWeightLabel(19.9), "かなり軽い");
assert.equal(drawWeightLabel(20), "軽め");
assert.equal(drawWeightLabel(44.9), "軽め");
assert.equal(drawWeightLabel(45), "バランス");
assert.equal(drawWeightLabel(55), "バランス");
assert.equal(drawWeightLabel(55.1), "重め");
assert.equal(drawWeightLabel(80), "重め");
assert.equal(drawWeightLabel(80.1), "かなり重い");
assert.equal(drawWeightLabel(100), "かなり重い");

console.log("[craft weight] PASS: drawWeight formula cases, water normalization, monotonicity, and labels (DESIGN-FA)");

// FB §8 採点の受け入れ基準: ランク条件。
const all = (v) => ({ water: v, holes: v, heat: v, shisha: v, care1: v, care2: v });
assert.equal(craftGrade(100, all(100)).grade, "S");
assert.equal(craftGrade(92, all(92)).grade, "S");
assert.equal(craftGrade(93, { ...all(90), holes: 100 }).grade, "S", "holes 100 with others 90 still reaches S");
const holesShort = craftGrade(95.5, { ...all(100), holes: 89.9 });
assert.equal(holesShort.grade, "A");
assert.match(holesShort.gradeNote, /穴あけ 89\.9 \/ 必要 90\.0/);
const stageShort = craftGrade(94.2, { ...all(95), holes: 98, care1: 79.9 });
assert.equal(stageShort.grade, "A");
assert.match(stageShort.gradeNote, /調整1回目 79\.9 \/ 必要 80\.0/);
assert.equal(craftGrade(85, all(85)).grade, "A");
assert.equal(craftGrade(85, all(85)).gradeNote, "");
assert.equal(craftGrade(70, all(70)).grade, "B");
assert.equal(craftGrade(60, all(60)).grade, "C");

// FB §8 穴あけ採点の受け入れ基準。
const ringOf = (list, targets = list.length) => [{
  id: "outer", r: .8, targets, taken: list.map(() => true), weight: .5,
  holes: list.map((hole, k) => ({ a: k * Math.PI * 2 / targets, k, ...hole })),
}];
const judgedHoles = (judges, dur = .18, size = 1) => judges.map((judge) => ({ judge, dur, size }));
assert.equal(evaluateFoil(ringOf(judgedHoles(Array(24).fill("EXCELLENT"))), {}, 1).score, 100);
assert.equal(evaluateFoil(ringOf(judgedHoles(Array(24).fill("GOOD"))), {}, 1).score, 86, "all GOOD with stable size");
const halfHalf = [
  ...judgedHoles(Array(12).fill("EXCELLENT")),
  ...judgedHoles(Array(12).fill("GOOD")),
];
// サイズ90点: 18穴が中央値どおり（100点）、6穴が60msずれて60点 → (1800+360)/24 = 90。
for (let i = 18; i < 24; i++) halfHalf[i] = { ...halfHalf[i], dur: .24 };
const halfResult = evaluateFoil(ringOf(halfHalf), {}, 1);
assert.equal(halfResult.timingScore, 90);
assert.equal(halfResult.sizeScore, 90);
assert.equal(halfResult.score, 90, "EXCELLENT 12 + GOOD 12 with size 90 reaches the S hole minimum");
const longPress = evaluateFoil(ringOf(judgedHoles(Array(24).fill("EXCELLENT"), .30, 1.7)), {}, 1);
assert.equal(longPress.score, 28, "an automatic large hole earns at most OK timing and no size points");
const shallowAll = evaluateFoil(ringOf(judgedHoles(Array(24).fill("EXCELLENT"), .035, .2)), {}, 1);
assert.equal(shallowAll.score, 70, "all shallow caps at 70");
const withMiss = evaluateFoil(ringOf(judgedHoles(Array(23).fill("EXCELLENT")), 24), {}, 1);
assert.equal(withMiss.judges.miss, 1, "the missing target stays in the denominator as MISS");
// 最初の穴だけ失敗しても後続の精度に影響しない。
const firstBad = evaluateFoil(ringOf([{ judge: "MISS", dur: .18, size: 1 }, ...judgedHoles(Array(23).fill("EXCELLENT"))]), {}, 1);
assert.equal(firstBad.timingScore, 2300 / 24);

console.log("[craft weight] PASS: grade thresholds with stage minimums and hole scoring acceptance cases (DESIGN-FB)");
