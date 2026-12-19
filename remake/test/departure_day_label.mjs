// 出発準備期間の日付表示（#5658）。出発前と到着後で同じ「DAY 2」に見える問題:
// セーブ見出し（タイトルCONTINUE・セーブ画面で共有）と縦マップ左上は、準備期間だけ
// 既存の chapterDayTitle() 書式「出発前 N日目」を使う。日付の進行・セーブ内容は変えない。
// node --experimental-vm-modules remake/test/departure_day_label.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { chapterDay, chapterDayTitle, departurePrep } from "../js/core/chapter-clock.js";

const root = new URL("../", import.meta.url);
const context = vm.createContext({ console, Math, Date, Promise, setTimeout, clearTimeout });
const mods = new Map();
const values = {
  "ui.js": { modal: async () => null },
  "state.js": { SCHEMA: 1, autoSaveResult: () => ({ saved: true }), loadFromSlot: () => true, peekResumeSaveEntry: () => null },
  "cycle-display.js": { cycleBadgeText: () => "" },
  "chapter-clock.js": { chapterDay, chapterDayTitle, departurePrep },
};
async function load(name, path) {
  if (mods.has(name)) return mods.get(name);
  let mod;
  if (values[name]) {
    mod = new vm.SyntheticModule(Object.keys(values[name]), function () {
      for (const [key, value] of Object.entries(values[name])) this.setExport(key, value);
    }, { context, identifier: name });
  } else {
    mod = new vm.SourceTextModule(await fs.readFile(new URL(path, root), "utf8"), { context, identifier: name });
  }
  mods.set(name, mod);
  await mod.link((specifier) => load(specifier.split("/").at(-1), specifier));
  return mod;
}
const saves = (await load("saves.js", "js/scenes/saves.js")).namespace;
await (await load("saves.js", "js/scenes/saves.js")).evaluate();
const { saveHeadline } = saves;

// 第3章: 準備2日目（通算30日目・夜）。到着後の DAY2（通算34日目）と見分けがつくこと。
const ch3Prep = { chapter: 3, day: 30, phase: "daily", slot: 1, flags: { _ch3_prep: { startDay: 29, days: 3, departed: false }, _ch3_intro: { startDay: 33 } } };
assert.equal(saveHeadline(ch3Prep), "第3章　出発前 2日目・夜");
// 第3章: 到着後は従来どおり DAY 表記。
const ch3Arrived = { chapter: 3, day: 34, phase: "daily", slot: 1, flags: { _ch3_prep: { startDay: 29, days: 3, departed: true }, _ch3_intro: { startDay: 33 } } };
assert.equal(saveHeadline(ch3Arrived), "第3章　DAY 2・夜");
// 第4章: 準備2日目（通算50日目・昼）も同じ書式。到着後（通算53日目）は DAY 2。
const ch4Prep = { chapter: 4, day: 50, phase: "daily", slot: 0, flags: { _ch4_prep: { startDay: 49, days: 3, departed: false }, _ch4: { startDay: 52 } } };
assert.equal(saveHeadline(ch4Prep), "第4章　出発前 2日目・昼");
const ch4Arrived = { chapter: 4, day: 53, phase: "daily", slot: 0, flags: { _ch4_prep: { startDay: 49, days: 3, departed: true }, _ch4: { startDay: 52 } } };
assert.equal(saveHeadline(ch4Arrived), "第4章　DAY 2・昼");
// 準備期間の無い章・旧セーブは従来どおり。
assert.equal(saveHeadline({ chapter: 1, day: 5, phase: "daily", slot: 0, flags: {} }), "第1章　DAY 5・昼");
assert.equal(saveHeadline({ chapter: 3, day: 34, phase: "daily", slot: 1, flags: { _ch3_intro: { startDay: 33 } } }), "第3章　DAY 2・夜");

// 縦マップ左上（looks/vertical/map.js の HUD sub）も同じ書式を使うこと（実ファイルの配線確認）。
const mapSource = await fs.readFile(new URL("js/looks/vertical/map.js", root), "utf8");
assert.match(mapSource, /sub: hud\?\.day \? `\$\{chapterDayTitle\(state\)\}/, "縦マップの日付が chapterDayTitle を使っていない");

console.log("departure_day_label: ok");
