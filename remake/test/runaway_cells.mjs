import assert from "node:assert/strict";
import { chooseRunawayCells, runawayHeat, runawaySectors, RUNAWAY_TUNING } from "../js/craft/runaway-cells.js";

const count = 31, rainbow = [15 / count, 16 / count];
const platinum = [[13 / count, 15 / count, "low"], [16 / count, 18 / count, "high"]];
assert.deepEqual(chooseRunawayCells(0, count, rainbow, platinum), []);
assert.deepEqual(chooseRunawayCells(3, count, rainbow, platinum), [13, 17, 14]);
assert.deepEqual(chooseRunawayCells(6, count, rainbow, platinum), [13, 17, 14, 16, 0, 30]);
assert.deepEqual(chooseRunawayCells(5, count, rainbow, platinum, [[8 / count, 9 / count]]), [13, 17, 14, 16, 8]);
assert(!chooseRunawayCells(100, count, rainbow, platinum).includes(15), "虹は変換しない");
assert.equal(chooseRunawayCells(100, count, rainbow, platinum).length, count - 1);
for (const roll of [0, .2, .8, 1]) {
  const left = runawayHeat(.3, roll), right = runawayHeat(.7, roll);
  assert(left <= -RUNAWAY_TUNING.minHeat && left >= -RUNAWAY_TUNING.maxHeat);
  assert(right >= RUNAWAY_TUNING.minHeat && right <= RUNAWAY_TUNING.maxHeat);
  assert.equal(left, -right);
}
assert.equal(RUNAWAY_TUNING.leafDamage, 1);
for (const [design, symbol] of [["a", "!"], ["b", "✕"], ["c", "⚡"]]) {
  const svg = runawaySectors([14, 16], count, (a,b) => `${a},${b}`, (a,b) => [a,b], 10, design);
  assert.equal((svg.match(/class="pull-runaway-cell"/g) || []).length, 2);
  assert(svg.includes(`>${symbol}</text>`));
}
console.log("[runaway cells] PASS: zero hits, platinum outside-in, green fallback, rainbow protection, random directions, three-design art");
