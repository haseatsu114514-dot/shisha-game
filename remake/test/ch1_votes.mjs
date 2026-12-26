import assert from "node:assert/strict";
import { beginCh1Votes, castCh1Votes, ch1Standings, CH1_JUDGES, CH1_CONTESTANTS } from "../js/craft/ch1-votes.js";

import { formatForChapter } from "../js/craft/tournament-format.js";
import { tournamentResultReason } from "../js/craft/tournament-result-reason.js";
import { tournamentBallot } from "../js/chapters/tournament-ballot.js";

// 三人が別々の台に注目する。次点との差がちょうど12なら比較票、12を超えると次点へ戻す。
{
  const seats = ["hajime", "adam", "naru", "minto"];
  const scores = { hajime: 95, adam: 90, naru: 89, minto: 78 };
  const vote = (judge, round) => tournamentBallot(seats, judge, round, id => scores[id],
    (a, b) => seats.indexOf(a) - seats.indexOf(b), true);
  assert.deepEqual([0, 1, 2].map(judge => vote(judge, 0)), [
    ["hajime", "adam"], ["hajime", "naru"], ["hajime", "minto"],
  ]);
  assert.deepEqual(vote(0, 1), ["hajime", "naru"]);
  scores.minto = 77.9;
  assert.deepEqual(vote(2, 0), ["hajime", "adam"]);
}

const craft = parts => ({ holes: { score: parts[0] }, heat: { score: parts[1] },
  stats: { craftQuality: parts[2] }, careHistory: [{ score: parts[3] }, { score: parts[4] }],
  total: parts.reduce((a, b) => a + b, 0) / 5 });
function match(parts, serveBonus = 0, legacy = false, closeRace = !legacy) {
  const attempt = {};
  beginCh1Votes(attempt, { personalBallots: !legacy, closeRace });
  if (legacy) delete attempt.voteAttempt.comparisonBallot;
  const cs = craft(parts);
  for (let round = 0; round < 4; round++) {
    assert.equal(castCh1Votes(attempt, round, cs, { serveBonus }), true);
    assert.equal(castCh1Votes(attempt, round, cs), false, "二重投入しない");
  }
  return attempt.voteAttempt;
}
for (const score of [60, 70, 80, 82, 84, 85, 86, 88, 90, 100]) {
  const p = match([score, score, score, score, score]);
  assert.deepEqual(p, match([score, score, score, score, score]), "同じ制作は同じ票");
  for (const judge of CH1_JUDGES) assert.equal(Object.values(p.votes[judge]).reduce((a, b) => a + b, 0), 10);
  assert.equal(p.result.rows.reduce((a, b) => a + b.points, 0), 34);
  assert(p.result.rows.every(row => row.points >= 1), "全員に最低1票");
  const old = structuredClone(p);
  delete old.baseVotes;
  const oldRows = ch1Standings(old, score).rows;
  assert.deepEqual(p.result.rows.map(row => [row.id, row.rank]), oldRows.map(row => [row.id, row.rank]), "基礎票は順位を変えない");
  assert(p.result.rows.every(row => row.points === oldRows.find(previous => previous.id === row.id).points + 1));
}
// 現行の第1章は準備・提供・調整の3回投票。セーブを挟んでも各審査員の10点を使い切る。
for (const style of [null, "sakurai"]) for (const personalBallots of [true, false]) {
  let attempt = {};
  const format = formatForChapter(1);
  beginCh1Votes(attempt, { style, personalBallots, format });
  const cs = { tournamentFormat: format, total: 100, holes: { score: 100 }, heat: { score: 100 },
    stats: { craftQuality: 100, aroma: 100, taste: 100, heatStability: 100, burnRisk: 0, draw: 100, smoke: 100 },
    pull: { score: 100 }, careHistory: [] };
  for (const round of [0, 1]) assert(castCh1Votes(attempt, round, cs));
  attempt = JSON.parse(JSON.stringify(attempt));
  assert.equal(attempt.voteAttempt.result, null);
  assert.throws(() => castCh1Votes(attempt, 2, cs), /工程成績/);
  cs.careHistory.push({ score: 100 });
  assert(castCh1Votes(attempt, 2, cs));
  const p = attempt.voteAttempt;
  assert.equal(p.voted, 3);
  assert.equal(p.result.rank, 1);
  assert.equal(p.beforeLast.sensu.hajime + 1, p.votes.sensu.hajime);
  assert.equal(p.result.rows.reduce((sum, row) => sum + row.points, 0), 34);
  for (const judge of CH1_JUDGES) assert.equal(Object.values(p.votes[judge]).reduce((a, b) => a + b, 0), 10);
  assert.equal(castCh1Votes(attempt, 3, cs), false);
}
// 3回投票と、旧試合の途中までの3回分は区別する。
{
  const rows = [{ id: "hajime", rank: 1, points: 11 }, { id: "naru", rank: 2, points: 9 }];
  const rounds = [{}, {}, { sensu: { points: { hajime: 2 } } }];
  assert.match(tournamentResultReason(rows, { rounds, careCount: 1 }), /^調整後の投票で/);
  assert.match(tournamentResultReason(rows, { rounds }), /^持ち点で/);
  assert.match(tournamentResultReason(rows, { rounds: [{}, ...rounds], careCount: 3 }), /^最後の調整後の投票で/);
}
const fresh = match([90, 90, 90, 90, 90]);
// 接戦の配り方（VBD04）: 審査の票は今までどおり 18・7・5・4。見せる票は同じ順位のまま差を詰める（審査で11点差 → 2点差）。
const judgedRows = ch1Standings({ ...fresh, votes: fresh.judged }, 90).rows;
assert.deepEqual(judgedRows.map(row => [row.id, row.points]), [["hajime",18],["adam",7],["naru",5],["minto",4]]);
assert.deepEqual(fresh.result.rows.map(row => [row.id, row.points]), [["hajime",11],["adam",9],["naru",8],["minto",6]]);
assert.deepEqual(match([90, 90, 90, 90, 90], 0, false, false).result.rows.map(row => [row.id, row.points]),
  [["hajime",18],["adam",7],["naru",5],["minto",4]], "接戦の配り方より前の試合は、今までの票のまま");
const mint = match([90, 90, 90, 90, 90], 0, true);
assert.equal(CH1_JUDGES.reduce((sum, judge) => sum + mint.votes[judge].minto, 0), 0, "旧方式のみんと0票を再現");
assert.equal(mint.result.rows.find(row => row.id === "minto").points, 1);
assert.equal(CH1_CONTESTANTS.length, 4);
// 千翠の最後の1点は、出来によらず、もう一口吸った台（はじめ）へ入る（#3916）。80点の一台は入賞を逃す。
assert.equal(match([80, 80, 80, 80, 80]).result.rank, 4);
assert.equal(match([90, 90, 90, 90, 90]).result.rank, 1);
for (const score of [60, 80, 90, 100]) assert.equal(match([score, score, score, score, score]).lastPoint, "hajime");
// 最後の1点ははじめへ。審査点で並んだ工程でもはじめに票が入る。
const close = match([78, 84, 94, 81, 93], 0, true); // 旧試合を読み込んだ時の同点判定
assert.equal(close.lastPoint, "hajime");
assert.equal(close.beforeLast.sensu.hajime + 1, close.votes.sensu.hajime);
assert.equal(close.beforeLast.sensu.naru, close.votes.sensu.naru);
assert.deepEqual(close.result.rows.slice(0, 2).map(row => [row.id, row.points]), [["hajime", 13], ["adam", 13]]);
// 審査員の見方（どの回に効くか）を比べる。見せる票を詰める前の配り方で照合する。
const unprepared = match([85, 85, 85, 85, 85], 0, false, false);
const prepared = match([85, 85, 85, 85, 85], 5, false, false);
assert.notDeepEqual(prepared.picks[1], unprepared.picks[1], "準備の加点で提供の票が動く");
for (const round of [0, 2, 3]) assert.deepEqual(prepared.picks[round], unprepared.picks[round]);
for (const base of [60, 70, 80, 84, 85, 86, 90]) {
  // 審査の票は、工程を良くして減らない。見せる票は順位を落とさない。
  const baseline = match([base, base, base, base, base]);
  for (let part = 0; part < 5; part++) {
    const higher = [base, base, base, base, base]; higher[part] += 2;
    const upgraded = match(higher);
    for (const judge of CH1_JUDGES) assert(upgraded.judged[judge].hajime >= baseline.judged[judge].hajime, "改善で得票は減らない");
    assert(upgraded.result.rank <= baseline.result.rank, "改善で順位は下がらない");
  }
}
const loaded = JSON.parse(JSON.stringify({ voteAttempt: match([88, 88, 88, 88, 88]) }));
const result = structuredClone(loaded.voteAttempt.result);
assert.equal(castCh1Votes(loaded, 3, craft([100, 100, 100, 100, 100])), false);
assert.deepEqual(loaded.voteAttempt.result, result, "確定済み結果を再計算しない");
console.log("PASS: Chapter 1 deterministic votes, limits, ties, monotonicity and saved result");
