import assert from "node:assert/strict";
import { chooseRunawayCells, runawayHeat, runawaySectors, RUNAWAY_TUNING } from "../js/craft/runaway-cells.js";

const count = 31, rainbow = [15 / count, 16 / count];
const platinum = [[13 / count, 15 / count, "low"], [16 / count, 18 / count, "high"]];
assert.deepEqual(chooseRunawayCells(0, count, rainbow, platinum), []);
assert.deepEqual(chooseRunawayCells(1, count, rainbow, platinum), [13, 17]);
assert.deepEqual(chooseRunawayCells(2, count, rainbow, platinum), [13, 17, 14, 16]);
// 良い色を使い切った残りは虹に近い方から。両端（最低温・最高温）へ分かれない（2026-12-09 オーナー指摘）
assert.deepEqual(chooseRunawayCells(3, count, rainbow, platinum), [13, 17, 14, 16, 12, 18]);
// 虹がまだ盤に無い時は、虹へ向かう側の端に寄せる（温めるなら右、冷ますなら左）
assert.deepEqual(chooseRunawayCells(2, count, null, [], [], 1), [30, 29, 28, 27]);
assert.deepEqual(chooseRunawayCells(2, count, null, [], [], 0), [0, 1, 2, 3]);
assert.deepEqual(chooseRunawayCells(3, count, rainbow, platinum, [[8 / count, 9 / count]]), [13, 17, 14, 16, 8, 12]);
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
console.log("[runaway cells] PASS: zero hits, platinum outside-in, green fallback, nearest-to-rainbow rest, off-dial rainbow side, rainbow protection, random directions, three-design art");
