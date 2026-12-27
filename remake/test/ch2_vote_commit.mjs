import assert from "node:assert/strict";
import { castVotes, CONTESTANTS, JUDGES, SPEND, RIVAL_QUALITY } from "../js/chapters/ch2-tournament-state.js";

// 後段の審査員だけ持ち点が不足する旧/不整合SAVEでも、先行の票を確定しない。
const p = {
  voted: 0,
  votes: Object.fromEntries(JUDGES.map(judge => [judge,
    Object.fromEntries(CONTESTANTS.map(id => [id, 0]))])),
  quality: { hajime: 44 }, lastVotes: { previous: true },
};
p.votes[JUDGES[1]].hajime = 10;
const before = structuredClone(p);
assert.throws(() => castVotes(p, 0, 88), /審査員の持ち点が不足しています/);
assert.deepEqual(p, before, "不足時に先行審査員の票だけを書き込まない");
console.log("PASS chapter 2 vote commit is atomic on insufficient later votes");

const LEGACY_JUDGES = ["uezono", "dr_charcoal", "sensu"];

// main 7fa356769 の変更前関数を基に、同点を出場順に合わせ、審査員ごとの加減点を無くした比較用実装。
// 配合と吸い感の記録が無い保存では好みが付かないので、どの審査員も同じ出来だけで並べる（VSF48）。
function referenceCastVotes(p, round, performance) {
  if (round !== p.voted || round < 0 || round >= SPEND.length) return false;
  const quality = { ...RIVAL_QUALITY, hajime: bounded(performance) };
  const lastVotes = {};
  for (const judge of LEGACY_JUDGES) {
    const order = CONTESTANTS.slice().sort((a, b) => quality[b] - quality[a]);
    const amount = SPEND[round], row = p.votes[judge];
    const available = 10 - Object.values(row).reduce((sum, n) => sum + n, 0);
    if (available < amount) throw new Error("審査員の持ち点が不足しています");
    row[order[0]] += amount - 1;
    row[order[1]]++;
    // 表示専用（#909）。この回に誰へ何点入れたか。得点・順位の計算には使わない。
    lastVotes[judge] = { first: order[0], second: order[1], points: { [order[0]]: amount - 1, [order[1]]: 1 } };
  }
  p.lastVotes = lastVotes;
  p.voted++;
  p.quality = quality;
  return true;
}

const bounded = value => Math.max(0, Math.min(100, Number(value) || 0));
const fresh = round => ({ voted: round,
  votes: Object.fromEntries(LEGACY_JUDGES.map(judge => [judge, Object.fromEntries(CONTESTANTS.map((id, i) =>
    [id, i === 0 ? SPEND.slice(0, round).reduce((a, b) => a + b, 0) : 0]))])),
  quality: { previous: 44 }, lastVotes: { previous: true }, untouched: { record: [1, 2] },
});
let comparisons = 0;
const compare = (left, right, label) => { assert.deepEqual(left, right, label); comparisons++; };
// 出来だけなら組長の86が境目。吸い感の記録がある一台は、上園の好みに合うクラウド（84＋3×1.2）との比べになる。
for (const [craft, rows] of [
  [undefined, [[85.99, "kumicho", "hajime"], [86, "hajime", "kumicho"], [86.01, "hajime", "kumicho"]]],
  [{ waterResult: { drawFeel: "普通" } }, [[83.99, "kuraudo", "hajime"], [84, "hajime", "kuraudo"], [84.01, "hajime", "kuraudo"]]],
  [{ waterResult: { drawFeel: "軽い" } }, [[87.59, "kuraudo", "hajime"], [87.6, "hajime", "kuraudo"], [87.61, "hajime", "kuraudo"]]],
]) for (const [score, first, second] of rows) {
  const vote = { ...fresh(1), ...(craft ? { craft } : {}) };
  assert(castVotes(vote, 1, score));
  compare(vote.lastVotes.uezono, { first, second, points: { [first]: 2, [second]: 1 } }, `上園の評価点 ${score} ${craft?.waterResult.drawFeel ?? "記録なし"}`);
}
function compareRecord(actual, expected, round, label) {
  const { roundVotes, ...record } = actual;
  compare(record, expected, label);
  compare(roundVotes[round], expected.lastVotes, "display history retains the actual allocation");
}
for (let round = 0; round < SPEND.length; round++) for (const judge of LEGACY_JUDGES) {
  const bad = fresh(round);
  bad.votes[judge].hajime = 10;
  // JSON経由の旧/不整合SAVEも、繰り返しの呼出しも、一切補填せず同じ例外を返す。
  for (const save of [bad, JSON.parse(JSON.stringify(bad))]) {
    const before = structuredClone(save), votes = save.votes, quality = save.quality, last = save.lastVotes;
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.throws(() => castVotes(save, round, 88), { message: "審査員の持ち点が不足しています" });
      compare(save, before, `round${round}/${judge}: no partial commit`);
      assert.equal(save.votes, votes); assert.equal(save.quality, quality); assert.equal(save.lastVotes, last);
    }
  }
}
const scores = [...Array.from({ length: 101 }, (_, i) => i), -20, 120, undefined, null, false, "81", NaN, Infinity];
for (const score of scores) {
  let actual = fresh(0), expected = structuredClone(actual);
  for (let round = 0; round < SPEND.length; round++) {
    const rows = LEGACY_JUDGES.map(judge => actual.votes[judge]);
    compare(castVotes(actual, round, score), referenceCastVotes(expected, round, score), "normal return");
    compareRecord(actual, expected, round, `normal record: score${score}/round${round}`);
    LEGACY_JUDGES.forEach((judge, i) => assert.equal(actual.votes[judge], rows[i], "keep successful row identity"));
    const once = structuredClone(actual);
    compare(castVotes(actual, round, score), false, "a committed vote cannot be cast twice");
    compare(actual, once, "repeat call preserves votes/quality/lastVotes/voted");
    // 次の回はSAVE/LOADで読み戻した状態から投票する。
    actual = JSON.parse(JSON.stringify(actual)); expected = JSON.parse(JSON.stringify(expected));
  }
}
// 既存の演算で扱う値を新しく正規化しない。成功する不整合値も旧実装と同じまま。
for (const value of [undefined, null, false, "0", NaN, -1]) {
  const actual = fresh(0); actual.votes[LEGACY_JUDGES[2]].kumicho = value; // いちばんに選ばれる組長の欄が壊れている
  const expected = structuredClone(actual);
  compare(castVotes(actual, 0, 81), referenceCastVotes(expected, 0, 81), "legacy numeric handling return");
  compareRecord(actual, expected, 0, "legacy numeric handling record");
}
for (const round of [-1, 4, 1]) {
  const actual = fresh(0), before = structuredClone(actual);
  compare(castVotes(actual, round, 88), false, "out of range or wrong round returns false");
  compare(actual, before, "rejected round never writes");
}
console.log(`PASS chapter 2 atomic vote commit: ${comparisons} checks; contestant-order ties and JSON SAVE verified`);
