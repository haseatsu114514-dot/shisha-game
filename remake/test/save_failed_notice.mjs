// 端末に保存できない時、遊びを止めずに一度だけ知らせ、保存できるようになったら戻る（#3726 B-7）。
import assert from 'node:assert/strict';
import * as core from '../js/core/state.js';
import { on } from '../js/core/bus.js';

let full = false;
const files = new Map();
globalThis.localStorage = {
  getItem: key => files.get(key) ?? null,
  setItem(key, value) {
    if (full) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    files.set(key, String(value));
  },
  removeItem(key) { files.delete(key); },
};
const events = [];
const autosaves = [];
on('save-failed', () => events.push('failed'));
on('save-recovered', () => events.push('recovered'));
on('autosave-saved', () => autosaves.push(JSON.parse(files.get(core.SAVE_KEY))));

core.newGame();
assert.equal(core.save(), true);
assert.deepEqual(events, [], 'no failure notice while saving works');
assert.equal(JSON.parse(files.get(core.SAVE_KEY)).money, core.state.money, 'the first save of a new game is written');
assert.equal(autosaves.length, 0, 'the first write of a new game is not announced (#4716: only when the day turns)');
core.state.day += 1; // 寝て日付が変わった
assert.equal(core.save(), true);
assert.equal(autosaves.length, 1, 'sleeping into the next day announces the autosave');
assert.equal(autosaves[0].day, core.state.day, 'completion follows persistence');
core.state.money += 100;
assert.equal(core.save(), true);
assert.equal(autosaves.length, 1, 'a save within the same day is not announced');

const releaseHold = core.holdActionSave(core.state);
assert.equal(core.save(), false);
assert.equal(autosaves.length, 1, 'an action hold does not announce a new save');
releaseHold();

full = true;
const before = core.state.money;
core.state.day += 1;
assert.equal(core.save(), false, 'save reports failure');
assert.equal(core.save(), false);
assert.equal(core.saveToSlotResult(core.SAVE_SLOTS[0].key).autoSaved, false);
assert.deepEqual(events, ['failed'], 'only the first failure is announced');
assert.equal(autosaves.length, 1, 'no completion when the write fails');
assert.equal(core.state.money, before, 'play state is untouched');

full = false;
assert.equal(core.save(), true);
assert.deepEqual(events, ['failed', 'recovered']);
assert.equal(autosaves.length, 2, 'the day that failed to save is announced once it is written');
full = true;
core.save();
assert.deepEqual(events, ['failed', 'recovered', 'failed'], 'a new failure after recovery is announced again');

full = false;
assert.equal(core.saveToSlotResult(core.SAVE_SLOTS[1].key).manualSaved, true);
assert.equal(core.autoSaveResult().saved, true);
assert.equal(autosaves.length, 2, 'explicit saving keeps its own feedback');
core.state.day += 1;
files.set(core.SAVE_KEY, 'another tab changed the autosave');
assert.equal(core.save(), false);
assert.equal(autosaves.length, 2, 'another tab’s save is not an automatic completion in this tab');
console.log('save notices: autosave announced when the day turns, once per failing stretch');
