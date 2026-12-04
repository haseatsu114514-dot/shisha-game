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
assert.equal(autosaves.length, 1);
assert.equal(autosaves[0].money, core.state.money, 'completion follows persistence');

const releaseHold = core.holdActionSave(core.state);
assert.equal(core.save(), false);
assert.equal(autosaves.length, 1, 'an action hold does not announce a new save');
releaseHold();

full = true;
const before = core.state.money;
assert.equal(core.save(), false, 'save reports failure');
assert.equal(core.save(), false);
assert.equal(core.saveToSlotResult(core.SAVE_SLOTS[0].key).autoSaved, false);
assert.deepEqual(events, ['failed'], 'only the first failure is announced');
assert.equal(autosaves.length, 1, 'no completion when the write fails');
assert.equal(core.state.money, before, 'play state is untouched');

full = false;
assert.equal(core.save(), true);
assert.deepEqual(events, ['failed', 'recovered']);
assert.equal(autosaves.length, 2, 'automatic saving resumes after recovery');
full = true;
core.save();
assert.deepEqual(events, ['failed', 'recovered', 'failed'], 'a new failure after recovery is announced again');

full = false;
assert.equal(core.saveToSlotResult(core.SAVE_SLOTS[1].key).manualSaved, true);
assert.equal(core.autoSaveResult().saved, true);
assert.equal(autosaves.length, 2, 'explicit saving keeps its own feedback');
files.set(core.SAVE_KEY, 'another tab changed the autosave');
assert.equal(core.save(), false);
assert.equal(autosaves.length, 2, 'another tab’s save is not an automatic completion in this tab');
console.log('save notices: automatic completion after real writes and once per failing stretch');
