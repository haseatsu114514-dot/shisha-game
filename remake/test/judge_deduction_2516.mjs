import assert from "node:assert/strict";
import { judgeDeductionReason, JUDGE_DEDUCTION_LINES } from "../js/craft/feedback.js";

const items = ["holes", "heat", "shisha", "care1", "care2"];
const judges = ["samechan", "uezono", "dr_charcoal", "sensu", "emil", "da_silva"];
const perfect = () => Object.fromEntries(items.map(item => [item, 100]));
const labels = ["穴", "炭", "完成品", "調整1", "調整2"];
const width = text => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) <= 127 ? .5 : 1), 0);

// 一行に収まる・句点や改行を含まない。博士は味そのものを評さない。
for (const judge of judges) for (const [key, text] of Object.entries(JUDGE_DEDUCTION_LINES[judge])) {
  assert(width(text) <= 22, `${judge}/${key} exceeds the one-line copy budget`);
  assert(!/[\n。、]/u.test(text), `${judge}/${key}`);
  if (judge === "dr_charcoal") assert(!/味|香り/u.test(text), `dr_charcoal/${key} must not judge taste`);
}

for (const [index, item] of items.entries()) {
  const cs = { parts: { ...perfect(), [item]: 70 } };
  const before = JSON.stringify(cs);
  assert.equal(judgeDeductionReason(cs).item, item);
  assert(judgeDeductionReason(cs).text.startsWith(labels[index]));
  assert(judgeDeductionReason(cs).text.length <= 26);
  const neutral = judgeDeductionReason(cs);
  assert.deepEqual(judgeDeductionReason(cs, "unknown-judge"), neutral);
  const texts = judges.map(judge => {
    const reason = judgeDeductionReason(cs, judge);
    // 出来の見方は全員同じ（VSF48）。落とした工程が一つなら、どの審査員もそれを自分の口調で挙げる。
    assert.equal(reason.item, item, `${judge} names the only lost step`);
    assert(reason.text.startsWith(labels[index]), `${judge}/${item}`);
    return reason.text;
  });
  assert.equal(new Set(texts).size, judges.length, "Every judge has a distinct voice for the shared item");
  assert.equal(JSON.stringify(cs), before);
}

// 試喫の記録が無い台: 全員が共通の「いちばん点を落とした工程」を挙げ、違うのは口調だけ。審査員ごとに見る工程は変わらない。
const standardCup = { aroma: 100, taste: 46, smoke: 65, draw: 80, heatStability: 82, burnRisk: 25, duration: 70, craftQuality: 82 };
const sharp = { chapter: 1, mode: "tournament", foilSkipped: true, holes: { skipped: true },
  parts: { heat: 100, shisha: 82, care1: 100, care2: 100 }, stats: standardCup };
for (const [cs, item] of [
  [sharp, "shisha"],
  [{ ...sharp, parts: { ...sharp.parts, heat: 87 } }, "shisha"], // 第1章の穴あけ省略は完成品を倍に見る
  [{ ...sharp, parts: { ...sharp.parts, care1: 10 } }, "care1"],
  [{ chapter: 2, mode: "tournament", parts: { holes: 60, heat: 100, shisha: 82, care1: 100, care2: 100 }, stats: standardCup }, "holes"],
  [{ parts: { ...perfect(), shisha: 70 } }, "shisha"],
  [{ parts: { care2: 40, care1: 40 } }, "care1"],
]) {
  assert.equal(judgeDeductionReason(cs).item, item);
  assert.deepEqual(new Set(judges.map(judge => judgeDeductionReason(cs, judge).item)), new Set([item]));
  assert.equal(new Set(judges.map(judge => judgeDeductionReason(cs, judge).text)).size, judges.length);
}
// 落とした工程が無ければ、本人の言葉でほめる（item は null）。記録が無ければ断定しない。
for (const judge of judges) {
  assert.deepEqual(judgeDeductionReason({ parts: perfect() }, judge), { item: null, text: JUDGE_DEDUCTION_LINES[judge].clear });
  assert.match(judgeDeductionReason(undefined, judge).text, /確認できない/);
  assert.match(judgeDeductionReason({ parts: { heat: NaN, shisha: Infinity } }, judge).text, /確認できない/);
}
assert.equal(judgeDeductionReason({ parts: Object.fromEntries(items.map(item => [item, 60])) }).item, "holes");
assert.equal(judgeDeductionReason({ parts: { care2: 40, care1: 40 } }).item, "care1");
assert.match(judgeDeductionReason({ parts: perfect() }).text, /減点なし/);
assert.equal(judgeDeductionReason({ parts: perfect() }).item, null);
assert.match(judgeDeductionReason().text, /確認できない/);
assert.match(judgeDeductionReason({ parts: { heat: NaN, shisha: Infinity } }).text, /確認できない/);
assert.equal(judgeDeductionReason({ parts: { holes: 0, heat: 80 }, foilSkipped: true }).item, "heat");
assert.equal(judgeDeductionReason({ parts: { holes: 0, heat: 80 }, holes: { skipped: true } }).item, "heat");
// The chapter-one foil-free cup weights the finished cup twice as much as each remaining item.
const skipped = { chapter: 1, mode: "tournament", foilSkipped: true, parts: { heat: 60, shisha: 75, care1: 100, care2: 100 } };
assert.equal(judgeDeductionReason(skipped).item, "shisha");
assert.equal(judgeDeductionReason({ ...skipped, chapter: 2 }).item, "heat");
assert.equal(judgeDeductionReason({ ...skipped, mode: "practice" }).item, "heat");
assert.equal(judgeDeductionReason({ ...skipped, parts: { heat: 50, shisha: 75 } }).item, "heat");

// Run production scoring, then the display helper: totals, grades and all saved data must stay identical.
globalThis.document = { addEventListener() {} };
globalThis.window = {};
const { newGame } = await import("../js/core/state.js");
const { finalize } = await import("../js/craft/score.js");
newGame();
for (const [score, rank] of [[20, "C"], [65, "B"], [85, "A"], [100, "S"]]) {
  const cs = { chapter: 2, mode: "tournament", holes: { score }, heat: { score },
    stats: { craftQuality: score }, careHistory: [{ score }, { score }] };
  finalize(cs);
  assert.equal(cs.total, score);
  assert.equal(cs.rank, rank);
  const before = JSON.stringify(cs);
  for (const judge of judges) judgeDeductionReason(cs, judge);
  assert.equal(JSON.stringify(cs), before);
}
for (const [chapter, skipped, total] of [[2, false, 52.8], [1, true, 84.7], [2, true, 78.5]]) {
  const cs = { chapter, mode: "tournament", holes: { score: 10, skipped }, heat: { score: 80 },
    stats: { craftQuality: 95 }, careHistory: [{ score: 30 }, { score: 70 }] };
  finalize(cs);
  assert.equal(cs.total, total);
  const before = JSON.stringify(cs);
  for (const judge of judges) judgeDeductionReason(cs, judge);
  assert.equal(JSON.stringify(cs), before);
}
assert.equal(judgeDeductionReason({ ...skipped, chapter: undefined }).item, "shisha", "Legacy cups use the current chapter like finalize");
// Judge phrasing cannot change the tournament vote allocation or its ranking.
const { castVotes, standings, CONTESTANTS, JUDGES } = await import("../js/chapters/ch2-tournament-state.js");
for (const total of [20, 65, 85, 100]) {
  const cs = { total, parts: { ...perfect(), heat: total } };
  const run = withReasons => {
    const p = { voted: 0, votes: Object.fromEntries(JUDGES.map(judge => [judge, Object.fromEntries(CONTESTANTS.map(id => [id, 0]))])) };
    for (let round = 0; round < 4; round++) {
      if (withReasons) for (const judge of judges) judgeDeductionReason(cs, judge);
      assert(castVotes(p, round, cs.total));
    }
    return { votes: p.votes, rows: standings(p) };
  };
  assert.deepEqual(run(true), run(false));
}
console.log("PASS: shared weakest step in each judge's voice, praise, fallback, ties, missing records, foil weights and unchanged scores/votes/rankings");
