// node --experimental-vm-modules remake/test/hiyori_chapter_visits.mjs
// 章側で精算する店でも、相席は入店前に決まった店で一度だけ。
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
const context = vm.createContext({ console });
const calendar = new vm.SourceTextModule(source + `
  export { performSpotAction };
  export function setChapter(def) { chapterDef = def; }
`, { context });
const state = { slot: 1 };
const visits = [];
let scheduled;
const ports = {
  state, openingStatus: () => ({ ok: true }),
  hiyoriShopLocation: () => scheduled,
  visitHiyoriAtShop: async (spot, { scheduledSpot }) => visits.push([spot.id, scheduledSpot]),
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
for (const [chapter, id] of [[2, "ch2_ageha"], [2, "adam"], [5, "minto"]]) {
  state.chapter = chapter;
  const shop = { id, kind: "rival", previewUrl: "shop.webp" };
  for (const [planned, used] of [[id, false], ["other", true], [id, true]]) {
    visits.length = 0;
    scheduled = planned;
    calendar.namespace.setChapter({ performSpot: async () => {
      scheduled = null; // 来店済みになると地図の候補から外れる
      return { used };
    } });
    await calendar.namespace.performSpotAction(shop, {}, false);
    assert.deepEqual(visits, used && planned === id ? [[id, id]] : []);
  }
}
