// 大会の救済の難易度（WIN13）: 1敗でイージー、6敗でベリーイージーも選べる。ライバルの強さは変えない。
import assert from "node:assert/strict";
import { RETRY_ASSIST_EFFECTS, RETRY_ASSIST_MAX_LEVEL, RETRY_ASSIST_NAMES, retryAssistLevelFor, assistLevelOf, assistEffect,
  assistBenchNote, chosenAssistLevel } from "../js/craft/retry-assist-level.js";

assert.equal(RETRY_ASSIST_MAX_LEVEL, 2);
assert.deepEqual([...RETRY_ASSIST_NAMES], ["ノーマル", "イージー", "ベリーイージー"]);
assert.deepEqual([0, 1, 2, 3, 5, 6, 8, 9, 30].map(retryAssistLevelFor), [0, 1, 1, 1, 1, 2, 2, 2, 2]);
assert.deepEqual([undefined, null, NaN, -3, 3.9].map(retryAssistLevelFor), [0, 0, 0, 0, 1]);
// ベリーイージーは針がさらに遅く、判定が広い。試喫時に大目に見る減点も増える。
assert.deepEqual({ ...RETRY_ASSIST_EFFECTS[0] }, { slow: 1, window: 1, holesGood: 1, reliefRate: 0, reliefCap: 0 });
assert.deepEqual({ ...RETRY_ASSIST_EFFECTS[1] }, { slow: 1.1, window: 1.15, holesGood: 1.15, reliefRate: .2, reliefCap: 2 });
assert.deepEqual({ ...RETRY_ASSIST_EFFECTS[2] }, { slow: 3.2, window: 4, holesGood: 3.2, reliefRate: .3, reliefCap: 4 });
assert.equal(RETRY_ASSIST_EFFECTS.length, RETRY_ASSIST_MAX_LEVEL + 1);
// その一台の段。段を持たない旧保存の救済はイージー、救済なしは段を持っていても0。範囲外は丸める。
assert.equal(assistLevelOf(null), 0);
assert.equal(assistLevelOf({ retryAssist: false, retryAssistLevel: 2 }), 0);
assert.equal(assistLevelOf({ retryAssist: true }), 1);
assert.equal(assistLevelOf({ retryAssist: true, retryAssistLevel: 0 }), 1);
assert.equal(assistLevelOf({ retryAssist: true, retryAssistLevel: 2 }), 2);
assert.equal(assistLevelOf({ retryAssist: true, retryAssistLevel: 9 }), 2);
assert.equal(assistEffect({ retryAssist: true, retryAssistLevel: 2 }), RETRY_ASSIST_EFFECTS[2]);
assert.equal(assistEffect({}), RETRY_ASSIST_EFFECTS[0]);
// 選んだ挑戦の段。6敗でもイージーを選べば1。段を持たない旧保存はイージー。
assert.equal(chosenAssistLevel({ retryAssist: false, losses: 9, retryAssistLevel: 2 }), 0);
assert.equal(chosenAssistLevel({ retryAssist: true, losses: 9, retryAssistLevel: 2 }), 2);
assert.equal(chosenAssistLevel({ retryAssist: true, losses: 9, retryAssistLevel: 1 }), 1);
assert.equal(chosenAssistLevel({ retryAssist: true, losses: 9 }), 1);
// 作業台の札
assert.equal(assistBenchNote({ retryAssist: true }), "今回のみイージー");
assert.equal(assistBenchNote({ retryAssist: true, retryAssistLevel: 2 }), "今回のみベリーイージー");
console.log("PASS: retry assist offers イージー after the first loss and ベリーイージー after six, old saves read as イージー");
