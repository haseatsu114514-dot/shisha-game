import "./ch2_vote_commit.mjs";
// 持ち点の不可逆性、JSON中断復元、再挑戦の消費、既存記録の保持。
import assert from 'node:assert/strict';
import { newState } from '../js/core/state.js';
import { tournamentProgress, startAttempt, beginStep, finishStep, recoverStep,
  castVotes, standings, recordResult, JUDGES, CH2_PRIZE } from '../js/chapters/ch2-tournament-state.js';
import { tournamentResultReason } from '../js/craft/tournament-result-reason.js';
const copy = value => JSON.parse(JSON.stringify(value));
const s = newState();
s.chapter = 2; s.day = 28; s.stamina = 79; s.flavorStock = { double_apple: 40, mint: 8 };
s.lovers = ['minto']; s.contacts = ['sumi','minto']; s.inbox = [{ id:'existing',done:true,log:[{text:'keep'}] }];
const before = copy(s);
assert.equal(tournamentProgress(s).stage, 'entry');
const craft = { careHistory: [], total: 0 };
let p = startAttempt(s, craft);
// SAVEの瞬間に材料が減っていても、未確定の同じ配合へ戻れば二重に減らない。
beginStep(s); s.flavorStock.double_apple -= 9; s.stamina -= 4;
const loaded = copy(s); recoverStep(loaded);
assert.deepEqual(loaded.flavorStock, before.flavorStock); assert.equal(loaded.stamina, 79);
assert.equal(tournamentProgress(loaded).step, 0); assert.deepEqual(tournamentProgress(loaded).craft, craft);
recoverStep(loaded); assert.deepEqual(loaded.flavorStock, before.flavorStock);
// 確定済み消費はLOADしても巻き戻らず、一度だけ残る。
finishStep(s, { ...craft, mix:{ double_apple:9 } });
const committed = copy(s); recoverStep(committed);
assert.equal(committed.flavorStock.double_apple, 31); assert.equal(committed.stamina, 75);
assert.equal(tournamentProgress(committed).step, 1);
assert.deepEqual(Object.keys(p.votes), ['samechan', 'dr_charcoal', 'sensu']);
let previous = copy(p.votes);
for (const [round, quality] of [95,30,98,96].entries()) {
  const prior = copy(p.votes);
  assert(castVotes(p, round, quality));
  // #909: 表示用の「この回の票」は実際の増分と完全に一致する。
  // 接戦の配り方（VBD04）では、持ち点の多い回は3人以上に入ることがある。first・second は多く入れた順の上の2人。
  for (const judge of JUDGES) {
    const gained = Object.fromEntries(Object.entries(p.votes[judge]).map(([c, n]) => [c, n - prior[judge][c]]).filter(([, n]) => n > 0));
    const last = p.lastVotes[judge];
    assert.deepEqual(last.points, gained);
    const recipients = Object.keys(gained);
    assert.equal(!!last.first, recipients.length > 0);
    assert.equal(!!last.second, recipients.length > 1);
    if (last.first) assert.equal(gained[last.first], Math.max(...Object.values(gained)));
    if (last.second) {
      assert.notEqual(last.first, last.second);
      assert(last.points[last.first] >= last.points[last.second]);
      assert.equal(gained[last.second], Math.max(...recipients.filter(id => id !== last.first).map(id => gained[id])));
    }
    if (judge === "sensu" && round === 0) assert.deepEqual(gained, {}, "千須は序盤を見送る");
  }
  const once = copy(p.votes), onceLast = copy(p.lastVotes); assert.equal(castVotes(p,round,quality),false);
  assert.deepEqual(p.votes,once); assert.deepEqual(p.lastVotes,onceLast);
  for (const judge of JUDGES) {
    assert(Object.values(p.votes[judge]).reduce((a,b)=>a+b,0)<=10);
    for(const id of Object.keys(previous[judge])) assert(p.votes[judge][id]>=previous[judge][id]);
  }
  previous = copy(p.votes);
  // 実際のJSON保存後も、既存票を取り消していない。
  p = JSON.parse(JSON.stringify(p)); s.flags._ch2_tournament = p;
}
for(const judge of JUDGES) assert.equal(Object.values(p.votes[judge]).reduce((a,b)=>a+b,0),10);
assert(standings(p).every(row => row.points >= 1));
assert.equal(standings(p).reduce((sum, row) => sum + row.points, 0), 34);
const legacyRows = standings({ ...p, baseVotes: undefined });
assert.deepEqual(standings(p).map(row => [row.id, row.rank]), legacyRows.map(row => [row.id, row.rank]));
assert.throws(()=>recordResult(s,96),/2回/);
p.craft.careHistory = [{score:91},{score:99}];
const result = recordResult(s,96); assert.deepEqual(recordResult(s,96),result); assert.equal(p.history.length,1);
assert.equal(result.careHistory.length,2);
startAttempt(s,craft); assert.equal(p.attempts,2); assert.equal(p.history.length,1);
assert.deepEqual(s.flavorStock,before.flavorStock); assert.equal(s.stamina,79);
assert.equal(CH2_PRIZE,100000,'decided chapter 2 prize');
assert.equal(s.money, before.money + (result.rank === 1 ? CH2_PRIZE : 0), 'prize follows the recorded result and survives retry');
for(const key of ['tournament','lovers','loverSince','lastDate','inbox','contacts','keepsakes','relationshipMemories']) assert.deepEqual(s[key],before[key],key);
for(const [quality,expected] of [[98,1],[20,4]]) {
  const v=newState(); v.chapter=2; const t=startAttempt(v,craft);
  for(let r=0;r<4;r++)castVotes(t,r,quality);
  assert.equal(standings(t).find(row=>row.id==='hajime').rank,expected);
  t.craft.careHistory = [{score:quality},{score:quality}];
  const moneyBefore = v.money;
  recordResult(v,quality);
  assert.equal(v.money, moneyBefore + (expected === 1 ? CH2_PRIZE : 0), 'prize only on a win');
  assert.equal(t.prizeReceived, expected === 1 ? CH2_PRIZE : undefined, 'receipt for the winner only');
  recordResult(v,quality);
  assert.equal(v.money, moneyBefore + (expected === 1 ? CH2_PRIZE : 0), 'prize is paid once');
}
console.log('PASS: chapter2 irrevocable 3×10 votes, good/bad ranks, JSON checkpoint rollback, committed consumption, retry, two cares and chapter1/relationships');

for (const [scores, rank, points, text] of [
  [[87, 87, 87, 89], 1, [16, 9], "二度目の調整後の投票で、2位より5点多く取った。最終7点差。"],
  [[95, 95, 95, 95], 1, [20, 5], "提供後の投票で、2位より5点多く取った。最終15点差。"],
  [[60, 60, 60, 60], 4, [1, 12], "準備の投票で、首位に3点及ばなかった。最終11点差。"],
]) {
  const value = newState(); value.chapter = 2; value.weatherSeed = 0; // 通常の調子で講評の文面を固定。
  const attempt = startAttempt(value, { careHistory: [{ score: scores[2] }, { score: scores[3] }] });
  // 旧セーブで始まった審査も、当時の審査席と配点から同じ講評を返す（接戦の配り方より前の試合）。
  attempt.votes.uezono = attempt.votes.samechan;
  delete attempt.votes.samechan;
  delete attempt.closeRace; delete attempt.judged;
  scores.forEach((score, round) => assert(castVotes(attempt, round, score)));
  const result = recordResult(value, scores[3]);
  const saved = tournamentProgress(copy(value));
  assert.equal(result.rank, rank);
  assert.equal(saved.result.rows.find(row => row.id === 'hajime').points, points[0]);
  assert.equal(saved.result.rows[rank === 1 ? 1 : 0].points, points[1]);
  assert.equal(tournamentResultReason(saved.result.rows, { rounds: saved.roundVotes, quality: saved.quality }), text);
  if (rank === 1) {
    saved.roundVotes[0] = null;
    assert.equal(tournamentResultReason(saved.result.rows, { rounds: saved.roundVotes }), `持ち点で2位に${points[0] - points[1]}点差をつけた。`);
  }
  assert.deepEqual(startAttempt(value, craft).roundVotes, [], '再挑戦の票は新しい台から記録する');
}
console.log('PASS: chapter2 result reasons use recorded round increments, final margin and legacy fallback');
// 登録済みの大会ロジック入口から、独立した全国大会stateの回帰も走らせる。
await import('./ch3_tournament_state.mjs');
await import('./ngplus_difficulty.mjs');

import "./tournament_finish_step.mjs";

// 最終審査の接戦で、サメちゃんだけが軽い吸い感を評価し、実際の票が動く。
function finalDrawBallot(water) {
  const value = newState();
  value.chapter = 2;
  const match = startAttempt(value, { water, waterResult: { drawFeel: water < .44 ? "軽い" : "普通" } });
  // 審査員ごとの見方を比べる。見せる票を詰める前の配り方（審査の票と同じ）で照合する。
  delete match.closeRace; delete match.judged;
  match.rivalForm = null;
  match.comparisonBallot = false;
  for (let round = 0; round < 4; round++) assert.equal(castVotes(match, round, 85), true);
  assert.equal(castVotes(match, 3, 85), false);
  return match.lastVotes;
}
const lightBallot = finalDrawBallot(.2), normalBallot = finalDrawBallot(.5);
assert.ok(lightBallot.samechan.points.hajime > (normalBallot.samechan.points.hajime || 0));
assert.deepEqual(lightBallot.dr_charcoal, normalBallot.dr_charcoal);
