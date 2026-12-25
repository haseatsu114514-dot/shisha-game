// node remake/test/pull_gauge.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../js/craft/pull.js", import.meta.url), "utf8");
const read = pattern => {
  const found = source.match(pattern);
  assert.ok(found, `pull gauge block exists: ${pattern}`);
  return found[0];
};
const zones = vm.runInNewContext(read(/export const ZONES = \[[\s\S]*?\n\];/).replace("export const ZONES", "const ZONES") + "\nZONES");
const tuning = vm.runInNewContext(read(/export const PULL_TUNING = \{[^\n]+\};/).replace("export const PULL_TUNING", "const PULL_TUNING") + "\nPULL_TUNING");
const pullDeltaBlock = read(/  const pullDelta = \(zone, at\) => \{[\s\S]*?\n  \};/);
const pullDelta = drift => vm.runInNewContext(`${pullDeltaBlock}\npullDelta`, {
  mode: { drift }, PULL_TUNING: tuning, CARE_PULL_SCALE: .25,
  clamp: (value, low, high) => Math.max(low, Math.min(high, value)),
});
for (const drift of [false, true]) {
  const delta = pullDelta(drift), scale = drift ? .25 : 1;
  const [down, keep, up] = zones;
  const downValues = Array.from({ length: 101 }, (_, i) => delta(down, down.from + (down.to - down.from) * i / 100));
  const upValues = Array.from({ length: 101 }, (_, i) => delta(up, up.from + (up.to - up.from) * i / 100));
  assert(downValues.every((value, i) => i === 0 || value >= downValues[i - 1]), "下げ吸いは左ほど強い");
  assert(upValues.every((value, i) => i === 0 || value >= upValues[i - 1]), "上げ吸いは右ほど強い");
  assert(Math.abs(delta(down, down.from) - (-.145 * scale)) < 1e-12);
  assert(Math.abs(delta(down, down.to) - (-.085 * scale)) < 1e-12);
  assert(Math.abs(delta(keep, .5)) < 1e-12);
  assert(Math.abs(delta(up, up.from) - (.115 * scale)) < 1e-12);
  assert(Math.abs(delta(up, up.to) - (.175 * scale)) < 1e-12);
}

const landingAtBlock = read(/  const landingAt = at => \{[\s\S]*?\n  \};/);
const stopPosition = at => (Math.floor(at * 31) + .5) / 31;
for (const [fromCell, width] of [[8, 1], [14, 2]]) {
  const from = fromCell / 31, to = (fromCell + width) / 31;
  const rainbowStop = { from, to, center: (from + to) / 2 };
  const landingAt = vm.runInNewContext(`${landingAtBlock}\nlandingAt`, { mode: { drift: false }, rainbowStop, stopPosition });
  for (let cell = fromCell; cell < fromCell + width; cell++) {
    for (const offset of [.1, .5, .9]) assert(Math.abs(landingAt((cell + offset) / 31) - rainbowStop.center) < 1e-12);
  }
  assert.equal(landingAt((fromCell - .5) / 31), stopPosition((fromCell - .5) / 31));
  assert.equal(landingAt((fromCell + width + .5) / 31), stopPosition((fromCell + width + .5) / 31));
}
assert.match(source, /center: \(left\.cell\.from \+ right\.cell\.to\) \/ 2/, "2目盛りの虹も範囲全体の中心を使う");
const timing = read(/const timing = [^;\n]+;/);
for (const level of [false, true]) for (const drift of [false, true]) for (const rainbowLanding of [false, true]) {
  const at = .47, landed = .5;
  const actual = vm.runInNewContext(`${timing}\ntiming`, { levelGrowth: () => level, mode: { drift }, rainbowLanding, landed, at });
  assert.equal(actual, level ? at : drift || rainbowLanding ? landed : at, "会心はタップ位置。旧盤の虹と調整だけは吸着後の位置");
}
assert.match(source, /if \(snapNeedle\) \{\s+const snapped = await animateDraw\(\{ duration: 220,[\s\S]*?update: progress => moveNeedle\(at \+ \(landed - at\) \* progress\)/,
  "虹の停止位置から中心まで針をアニメーションさせる");
console.log("PASS: 虹の中心確定と針の吸着、両方向の単調な火力");
