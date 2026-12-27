// node --experimental-vm-modules remake/test/night_home_resume.mjs
// 就寝前の経験値精算で保存し、同じ夜から再開しても帰り道を作らない。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
const context = vm.createContext({ console });
const calendar = new vm.SourceTextModule(source + `
  export { endDay };
  export function setChapter(def) { chapterDef = def; }
`, { context });
const state = { chapter: 5, day: 107, slot: 2, flags: { _home_tonight: true } };
const busy = [], played = [];
let checkpoint;
const ports = {
  state, config: { fastDaily: true },
  conditionForRatio: () => ({ health: 100 }),
  runNightPlan: async () => 0,
  maybeStrainTalk: async (_, { busyNight }) => { busy.push(busyNight); return false; },
  presentNight: async () => { checkpoint = structuredClone(state); },
  play: async id => { played.push(id); },
};
await calendar.link(async spec => {
  const names = new Set();
  for (const [, list, path] of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*"([^"]+)"/g)) {
    if (path === spec) for (const part of list.split(",")) names.add(part.trim().split(/\s+as\s+/)[0]);
  }
  return new vm.SyntheticModule([...names], function () {
    for (const name of names) this.setExport(name, ports[name] ?? (() => {}));
  }, { context });
});
await calendar.evaluate();
calendar.namespace.setChapter({ untilDay: 155, nightEvents: [] });
await calendar.namespace.endDay();
assert.equal(checkpoint.slot, 2);
assert.equal(checkpoint.flags._home_tonight, true);
assert.equal(state.day, 108);
assert.equal(state.flags._home_tonight, undefined);

Object.assign(state, checkpoint);
await calendar.namespace.endDay();
assert.deepEqual(busy, [true, true]);
assert.deepEqual(played, []);
assert.equal(state.flags._home_tonight, undefined);

state.slot = 2;
await calendar.namespace.endDay();
assert.deepEqual(busy, [true, true, false]);
assert.deepEqual(played, ["remake_homecoming_0"]);
console.log("night_home_resume OK");
