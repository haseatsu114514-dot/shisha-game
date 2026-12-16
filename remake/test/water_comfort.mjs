// node remake/test/water_comfort.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { WATER, STEM_TIP, DEEP_WATER_LIMIT, waterComfort, evaluateWater } from "../js/craft/water.js";

import { waterBottle } from "../js/looks/vertical/craft/water-bottle.js";
import { bottleLiquid, spillStream } from "../js/looks/vertical/craft/water-tilt.js";

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};
const { DB } = await import("../js/core/data.js");
const { newGame } = await import("../js/core/state.js");
const { computeShisha } = await import("../js/craft/score.js");
for (const [name, key] of [["flavors", "flavor"], ["equipment", "equip"]]) {
  const rows = JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"))[name];
  DB[name] = rows;
  DB[`${key}ById`] = Object.fromEntries(rows.map(row => [row.id, row]));
}
newGame();

let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
const near = (a, b, epsilon = 1e-10) => assert.ok(Math.abs(a - b) < epsilon, `${a} != ${b}`);

check("the water surface reaches the lower lip only after tipping", () => {
  for (const model of ["pro", "tabletop", "stand_stainless", "stand_walnut", "stand_custom"]) {
    const shape = waterBottle(model);
    const { pose, upright } = bottleLiquid(shape);
    const [, cy] = shape.pivot;
    const lip = angle => {
      const a = angle * Math.PI / 180;
      return cy + (shape.rim - cy) * Math.cos(a) + shape.half[0][0] * Math.sin(a);
    };
    near(upright(1), shape.rim);
    let previousAngle = 0;
    for (const q of [.9, .56, .44, .1]) {
      assert.deepEqual(pose(q, 0), { angle: 0, surface: upright(q) });
      const mid = pose(q, .5), full = pose(q, 1);
      assert.ok(mid.surface > lip(mid.angle), model);
      near(full.surface, lip(full.angle));
      assert.ok(full.angle > previousAngle, model);
      previousAngle = full.angle;
    }
  }
});

check("the last water falls from the release point after the bottle moves away", () => {
  const draw = spillStream();
  assert.equal(draw(.03, null, 0, 800), null);
  const jet = draw(.08, [450, 350], .6, 800);
  const tail = draw(.04, null, 0, 800);
  assert.equal(tail.transform, jet.transform);
  assert.notEqual(tail.path, jet.path);
  assert.equal(draw(.3, null, 0, 800), null);
});

check("named thresholds", () => {
  assert.equal(STEM_TIP, .30);
  assert.equal(DEEP_WATER_LIMIT, .85);
  assert.ok(STEM_TIP < WATER.low && WATER.high < DEEP_WATER_LIMIT);
});
for (const [q, band, drawW, bubble] of [
  [0, "none", -10, 0], [.30, "shallow", -5, .75], [.37, "shallow", -2.5, .75],
  [.44, "ideal", 0, 1], [.50, "ideal", 0, 1], [.56, "ideal", 0, 1],
  [.705, "deep", -4, 1], [.85, "deep", -8, 1], [1, "deep", -8, 1],
]) check(`quantity ${q}: ${band}`, () => {
  const result = waterComfort(q);
  assert.equal(result.band, band);
  near(result.drawW, drawW);
  assert.equal(result.bubble, bubble);
});
check("legacy non-numeric/non-finite water is ideal", () => {
  for (const q of [undefined, null, NaN, Infinity, -Infinity, "0", "0.5", {}, true]) {
    assert.deepEqual(waterComfort(q), { band: "ideal", drawW: 0, bubble: 1 });
  }
});
check("continuous at both ideal edges and deep saturation", () => {
  for (const edge of [WATER.low, WATER.high, DEEP_WATER_LIMIT]) {
    near(waterComfort(edge - 1e-9).drawW, waterComfort(edge).drawW, 1e-6);
    near(waterComfort(edge + 1e-9).drawW, waterComfort(edge).drawW, 1e-6);
  }
});
check("explicit none/shallow step at stem tip (spec table)", () => {
  assert.equal(waterComfort(STEM_TIP - 1e-9).drawW, -10);
  assert.equal(waterComfort(STEM_TIP).drawW, -5);
});
check("all water penalties are non-positive and smaller than fluffy draw +12", () => {
  for (let i = 0; i <= 1000; i++) {
    const { drawW } = waterComfort(i / 1000);
    assert.ok(drawW <= 0 && Math.abs(drawW) < 12);
  }
});

// craft_scoring_spec.mjs と同じ固定構成。水以外の入力は共通。
const cs = {
  equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
  holes: { total: 22, evenness: .6, outerEven: .6, innerExcess: 0, score: 60, minimumComplete: true },
  heat: { heatPower: 50, heatStability: 50, burnRisk: 30, aromaRetention: 55, score: 60 },
  mixInfo: { score: 60, intensity: 5, total: 12 },
  mix: { double_apple: 12 },
  pull: { score: 60, temp: .432, pulls: 3 },
  steam: { min: 5, hits: 2, score: 70 },
  care: { score: 60 }, pack: "normal",
};
check("choosing any of the three feels preserves base quality and exposes the completed draw", () => {
  const stats = [0, .5, 1].map(water => computeShisha({ ...cs, water, waterResult: evaluateWater(water, 0) }));
  assert.deepEqual(stats.map(cup => cup.drawFeel), ["軽い", "普通", "重い"]);
  assert.equal(new Set(stats.map(cup => cup.craftQualityRaw)).size, 1);
});
const before = structuredClone(cs);
const ideal = computeShisha({ ...cs, water: .5 });
const none = computeShisha({ ...cs, water: 0 });
check("G6: ideal water leaves the craft score unpenalized", () => {
  // 同じ構成の水量適正時の内訳。穴数由来の熱安定減点は適用しない。
  assert.deepEqual(ideal, { draw: 80, smoke: 56, heatStability: 59, burnRisk: 25,
    aroma: 69, taste: 42, duration: 47, craftQuality: 63, craftQualityRaw: 62.558,
    drawWeight: 35, drawWeightLabel: "軽め",
    drawWeightBreakdown: { base: 50, hagal: -16, water: 0, packing: 0, holes: 1 } });
});
check("G6: missing water and whole ideal band have identical complete stats", () => {
  for (const water of [undefined, NaN, "0", WATER.low, .5, WATER.high]) {
    assert.deepEqual(computeShisha({ ...cs, water }), ideal);
  }
  assert.deepEqual(computeShisha(cs), ideal);
});
check("draw and taste order, exact extreme penalties, smoke and other stats invariant", () => {
  for (const water of [0, STEM_TIP, .375, .7, DEEP_WATER_LIMIT, 1]) {
    const stats = computeShisha({ ...cs, water });
    for (const key of ["draw", "taste"]) {
      assert.ok(ideal[key] > stats[key], `${water}: ${key} penalty`);
      if (water !== 0) assert.ok(stats[key] > none[key], `${water}: none is worst ${key}`);
    }
    for (const key of ["smoke", "heatStability", "burnRisk", "aroma", "duration"]) {
      assert.equal(stats[key], ideal[key], `${water}: invariant ${key}`);
    }
  }
  assert.equal(ideal.draw - none.draw, 10);
  assert.equal(ideal.taste - none.taste, 5);
});
check("quality impact measurement and input remains unchanged", () => {
  near(ideal.craftQualityRaw - none.craftQualityRaw, 1);
  assert.equal(ideal.craftQuality - none.craftQuality, 1);
  assert.deepEqual(cs, before);
  console.log(JSON.stringify({ ideal, none, craftQualityDifference: ideal.craftQuality - none.craftQuality,
    craftQualityRawDifference: ideal.craftQualityRaw - none.craftQualityRaw }));
});
console.log(`water comfort: ${checks} passed, 0 failed`);
