// node remake/test/pull_water.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { waterComfort, STEM_TIP, WATER } from "../js/craft/water.js";

let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`PASS ${name}`); }
const cases = [
  [0, "none", 0],
  [STEM_TIP - 1e-9, "none", 0],
  [STEM_TIP, "shallow", .75],
  [WATER.low - 1e-9, "shallow", .75],
  [WATER.low, "ideal", 1],
  [WATER.high, "ideal", 1],
  [WATER.high + 1e-9, "deep", 1],
  [1, "deep", 1],
  [undefined, "ideal", 1],
];

// 実際の doPull 内の開始処理を実行。音声入口を記録して、none の未開始と停止を確認する。
const source = fs.readFileSync(new URL("../js/craft/pull.js", import.meta.url), "utf8");
const start = source.match(/    const strength = [^\n]+;\n(?:    \/\/[^\n]*\n)*    stopBubbles = [^\n]+;/);
assert.ok(start, "doPull bubble start block exists");
for (const [water, band, bubble] of cases) {
  check(`${water}: ${band} bubble coefficient`, () => {
    assert.equal(waterComfort(water).band, band);
    assert.equal(waterComfort(water).bubble, bubble);
  });
  for (const id of ["down", "keep", "up"]) {
    check(`${water}: ${id} starts/stops only audible bubbles`, () => {
      const cs = { water }, before = structuredClone(cs), calls = [];
      let stops = 0;
      const context = { cs, z: { id }, waterComfort, startBubbling: options => {
        calls.push(options.strength); return () => { stops++; };
      } };
      vm.runInNewContext(`let stopBubbles; ${start[0]}\nstopBubbles();`, context);
      assert.deepEqual(calls, bubble ? [(id === "keep" ? .65 : 1) * bubble] : []);
      assert.equal(stops, bubble ? 1 : 0);
      assert.deepEqual(cs, before, "presentation does not mutate craft state");
    });
  }
}
check("the result cards omit water comfort commentary", () => {
  const cards = [...source.matchAll(/await resultCard\(panel, ([\s\S]*?)\);/g)];
  assert.equal(cards.length, 3);
  for (const [, card] of cards) assert.doesNotMatch(card, /吸い心地|cs\.water/);
});
console.log(`pull water: ${checks} passed, 0 failed`);
