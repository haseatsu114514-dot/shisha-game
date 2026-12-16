// node remake/test/save_recovery.mjs
import assert from "node:assert/strict";
import { on } from "../js/core/bus.js";
import * as core from "../js/core/state.js";

const files = new Map();
let blocked = "*";
globalThis.localStorage = {
  getItem: key => files.get(key) ?? null,
  setItem(key, raw) {
    if (blocked === "*" || blocked === key) throw new Error("容量不足");
    files.set(key, String(raw));
  },
  removeItem(key) { files.delete(key); },
};
const events = [];
for (const name of ["save-failed", "save-recovered", "save-conflict", "save-persisted"]) {
  on(name, payload => events.push([name, payload]));
}
const auto = () => files.get(core.SAVE_KEY);
const resume = entry => core.loadFromSlot(entry.key, { expectedRaw: entry.raw, expectedAutoRaw: entry.autoRaw });
core.useBedtimeSaves(true);
core.newGame();
assert.equal(events[0][0], "save-failed", "detect disabled storage before the first scene");
assert.equal(core.save(), false);
assert.equal(events.length, 1);
blocked = null;
Object.assign(core.state, { phase: "daily", day: 2, money: 100 });
assert(core.save());
assert.deepEqual(events.map(([name]) => name), ["save-failed", "save-recovered", "save-persisted"]);
assert.deepEqual(events.at(-1)[1], { immediate: true, protect: false });

// 中断用の保存はAUTOと独立。行動中の不完全な状態やデバッグ試遊を含めない。
events.length = 0;
const parent = auto();
core.state.money = 90;
core.save();
const first = core.peekInterruptedSaveEntry();
assert.equal(first.data.money, 90);
assert.equal(core.peekResumeSaveEntry().raw, parent);
const release = core.holdActionSave(core.state);
core.state.money = 80;
assert.equal(core.save(), false);
release();
const leave = core.enterEphemeralState(core.newState());
assert(core.save());
leave();
assert.equal(core.peekInterruptedSaveEntry().raw, first.raw);
core.save();
const latest = core.peekInterruptedSaveEntry();
assert.equal(latest.data.money, 80);
assert.deepEqual(events, [], "no cloud transport or ordinary save notice for interruptions");
assert.equal(resume(first), null, "reject stale pick when recovery changed");
assert.equal(auto(), parent);
const pair = files.get(latest.key);
for (const invalid of ["{", JSON.stringify({ base: parent, raw: JSON.stringify({ ...latest.data, day: 3 }) }),
  JSON.stringify({ base: parent, raw: JSON.stringify({ ...latest.data, schema: core.SCHEMA + 1 }) })]) {
  files.set(latest.key, invalid);
  assert.equal(core.peekInterruptedSaveEntry(), null);
}
files.set(latest.key, pair);
files.set(core.SAVE_KEY, JSON.stringify({ ...JSON.parse(parent), money: 70 }));
assert.equal(core.peekInterruptedSaveEntry(), null, "even the same day in another tab has a different parent");
assert.equal(resume(latest), null);
assert.equal(core.save(), false);
assert.equal(events.at(-1)[0], "save-conflict");
assert.equal(files.get(latest.key), pair);
files.set(core.SAVE_KEY, parent);

// タブのメモリを捨て、タイトルで選択。失敗しても候補を失わない。
core.setState(null);
blocked = core.SAVE_KEY;
assert.equal(resume(latest), null);
assert.equal(auto(), parent);
assert.equal(files.get(latest.key), pair);
blocked = null;
assert.equal(resume(latest).money, 80);
assert.equal(JSON.parse(auto()).money, 80);
assert.equal(core.peekInterruptedSaveEntry(), null);
assert.equal(core.peekPreviousSaveEntry(), null);
core.state.money = 60;
core.save();
assert(core.peekInterruptedSaveEntry());
assert(core.saveNow().saved);
assert.equal(core.peekInterruptedSaveEntry(), null);
assert.deepEqual(events.at(-1)[1], { immediate: true, protect: false });
blocked = latest.key;
core.state.money = 55;
core.save();
assert.equal(events.at(-1)[0], "save-failed");
assert.equal(core.peekInterruptedSaveEntry(), null);
assert.equal(JSON.parse(auto()).money, 60);
assert(core.flushPendingSave(), "the tab still has a safe snapshot for a forced update");
assert.equal(JSON.parse(auto()).money, 55);
assert.deepEqual(events.at(-1)[1], { immediate: true, protect: false });
blocked = null;

// 新規開始の最初の書き込みでは、既存のAUTOを保護できるまで上書きしない。
const old = auto();
core.newGame(old);
blocked = "suien_remake_before_replace";
assert.equal(core.save(), false);
assert.equal(auto(), old);
assert.equal(events.at(-1)[0], "save-failed");
blocked = null;
assert(core.save());
assert.deepEqual(events.at(-1)[1], { immediate: true, protect: true });
const previous = core.peekPreviousSaveEntry();
assert.equal(previous.raw, old);
assert.equal(core.SAVE_SLOTS.some(slot => slot.key === previous.key || slot.key === first.key), false);
core.state.money++;
assert(core.save());
assert.deepEqual(events.at(-1)[1], { immediate: false, protect: false });
assert.equal(resume(previous), null, "the displayed AUTO also has to match");
const confirmed = core.peekPreviousSaveEntry();
assert.equal(confirmed.raw, old, "regular saves preserve the undo entry");
const current = auto();
blocked = core.SAVE_KEY;
assert.equal(resume(confirmed), null);
assert.equal(auto(), current);
assert.equal(core.peekPreviousSaveEntry().raw, old);
blocked = null;
assert.equal(resume(confirmed).money, 55);
assert.equal(core.peekPreviousSaveEntry().raw, current, "undo the restore");
assert.equal(events.at(-1)[1].protect, true);
assert.equal(resume(previous), null);
assert.equal(core.protectAutoSave(current), false, "changed AUTO blocks transfer");
assert.equal(core.peekPreviousSaveEntry().raw, current);
core.wipeSave();
assert.equal(core.peekPreviousSaveEntry(), null);
assert.equal(core.peekInterruptedSaveEntry(), null);
console.log("save_recovery OK");
