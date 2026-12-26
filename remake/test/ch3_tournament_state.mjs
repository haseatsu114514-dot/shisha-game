import "./tournament_resource_snapshot.mjs";
import "./tournament_standings.mjs";
import { judgeSpendPlan } from "../js/chapters/tournament-ballot.js";
import assert from "node:assert/strict";
import { newState } from "../js/core/state.js";
import { CONTESTANTS, JUDGES, SPEND, judgesFor, tournamentProgress, resources, startAttempt,
  beginStep, finishStep, recoverStep, buildTastingPlan, tastingEffect,
  castVotes, standings, recordResult, CH3_PRIZE, TOURNAMENT_RULES_VERSION,
  LEGACY_RIVAL_QUALITY, V2_RIVAL_QUALITY, RIVAL_QUALITY, CH3_FINAL_RIVAL_SHIFT } from "../js/chapters/ch3-tournament-state.js";
import { formatForChapter } from "../js/craft/tournament-format.js";
import { FINAL_ONLY_POINTS } from "../js/chapters/tournament-ballot.js";

const copy = value => JSON.parse(JSON.stringify(value));
const makeState = () => {
  const value = newState();
  value.chapter = 3; value.day = 42; value.stamina = 78; value.weatherSeed = 7317;
  value.flavorStock = { double_apple: 44, citrus: 28 };
  value.flags._ch2_tournament = { stage: "complete", result: { rank: 1 } };
  value.tournament = { attempts: 2, lastRank: 1 };
  value.lovers = ["minto"]; value.contacts = ["sumi", "minto"];
  return value;
};
const craft = { careHistory: [], total: 0 };
// 全国大会では最後の一口まで投票を待ち、3回目の途中で保存しても2回目を繰り返さない。
{
  const current = makeState();
  const match = startAttempt(current, { ...craft, chapter: 3, mode: "tournament", tournamentFormat: formatForChapter(3) });
  for (let step = 1; step <= 11; step++) {
    const cs = beginStep(current);
    if (step >= 10) cs.careHistory.push({ score: 96 });
    finishStep(current, cs);
    if (step >= 8 && step <= 10) assert.equal(castVotes(match, step - 8, 96), true);
  }
  assert.equal(match.voted, 3);
  assert.equal(castVotes(match, 3, 96), false);
  assert.throws(() => recordResult(current, 96), /3回/);
  const stamina = current.stamina;
  beginStep(current);
  current.stamina -= 4;
  const restored = copy(current);
  recoverStep(restored);
  assert.equal(restored.stamina, stamina);
  const last = beginStep(restored);
  assert.equal(last.careHistory.length, 2);
  last.careHistory.push({ score: 94 });
  finishStep(restored, last);
  const final = tournamentProgress(restored);
  assert.equal(final.step, 12);
  assert.equal(castVotes(final, 3, 96), true);
  const money = restored.money;
  const result = recordResult(restored, 96);
  assert.equal(result.win, true);
  assert.equal(result.careHistory.length, 3);
  assert.equal(result.rows.reduce((sum, row) => sum + row.points, 0), 44);
  assert.equal(recordResult(restored, 0), result);
  assert.equal(final.history.length, 1);
  assert.equal(restored.money, money + CH3_PRIZE);
}
function legacyRules(p, version) {
  if (version === undefined) delete p.rulesVersion;
  else p.rulesVersion = version;
  delete p.votes.uezono;
  // 接戦の配り方（VBD04）より前の試合。審査の票と見せる票を分けていない。
  delete p.closeRace;
  delete p.judged;
  // 最終評価だけで決める試合（FVO02）より前の試合。途中の回にも票が入り、比較票を使う。
  delete p.finalOnly;
  p.comparisonBallot = true;
  p.tastingPlan = buildTastingPlan(p.tastingSeed, judgesFor(p));
  if (version !== 3) {
    delete p.personalBallots;
    delete p.comparisonBallot;
    delete p.rivalForm;
  }
  return p;
}

assert.deepEqual(CONTESTANTS, ["hajime", "ayatori", "steve", "volk"]);
assert.deepEqual(JUDGES, ["emil", "dr_charcoal", "sensu", "uezono"]);
assert.equal(SPEND.reduce((sum, value) => sum + value, 0), 10);
const value = makeState(), before = copy(value);
assert.equal(tournamentProgress(value).stage, "entry");
let p = startAttempt(value, craft);
assert.equal(p.attempts, 1);
assert.equal(startAttempt(value, craft).attempts, 1); // 二度押しでも二台目にしない
assert.deepEqual(p.tastingPlan, buildTastingPlan(p.tastingSeed));
for (const round of p.tastingPlan) for (const judge of JUDGES) {
  assert.deepEqual([...round[judge].order].sort(), [...CONTESTANTS].sort());
  if (judge === "sensu") assert.equal(round[judge].waterAfterSaku, true);
}

// 現在工程だけはLOAD時に戻り、確定済みの前工程は戻らない。
beginStep(value); value.flavorStock.double_apple -= 9; value.stamina -= 3;
beginStep(value); value.flavorStock.citrus -= 4; // 二度呼んでも開始スナップを上書きしない
const midStep = copy(value); recoverStep(midStep);
assert.deepEqual(resources(midStep), resources(before));
assert.equal(midStep.flags._ch3_tournament.step, 0);
recoverStep(midStep); assert.deepEqual(resources(midStep), resources(before));
finishStep(value, { ...craft, mix: { double_apple: 9 } });
const committed = copy(value); recoverStep(committed);
assert.equal(committed.flavorStock.double_apple, 35);
assert.equal(committed.flavorStock.citrus, 24);
assert.equal(committed.stamina, 75);
assert.equal(committed.flags._ch3_tournament.step, 1);

// 柑橘の残り香は直後の試喫だけ。水を飲めばゼロ、次が他人ならはじめに作用しない。
const direct = { order: ["ayatori", "hajime", "volk", "steve"], waterAfterSaku: false };
assert.deepEqual(tastingEffect(direct, "emil"), { ...direct, affected: "hajime", delta: -2 });
assert.deepEqual(tastingEffect(direct, "dr_charcoal"), { ...direct, affected: "hajime", delta: 2 });
assert.equal(tastingEffect({ ...direct, waterAfterSaku: true }, "emil").delta, 0);
assert.equal(tastingEffect({ order: ["ayatori", "steve", "hajime", "volk"], waterAfterSaku: false }, "emil").affected, "steve");
assert.equal(tastingEffect({ order: ["hajime", "volk", "steve", "ayatori"], waterAfterSaku: false }, "emil").affected, null);
const plans = Array.from({ length: 32 }, (_, seed) => buildTastingPlan(seed)[0].emil);
assert(plans.some(plan => plan.order[0] === "ayatori"));
assert(plans.some(plan => plan.order[0] !== "ayatori"));
assert(plans.some(plan => plan.waterAfterSaku));
assert(plans.some(plan => !plan.waterAfterSaku));
// この数値の旧残り香テストは、保存互換の版1としてそのまま残す。
const withWater = legacyRules(startAttempt(makeState(), craft), 1);
const withoutWater = legacyRules(startAttempt(makeState(), craft), 1);
withWater.tastingPlan[1].dr_charcoal = { ...direct, waterAfterSaku: true };
withoutWater.tastingPlan[1].dr_charcoal = direct;
castVotes(withWater, 0, 83);
castVotes(withoutWater, 0, 83);
assert.deepEqual(withWater.votes, withoutWater.votes, "The pre-service poll cannot taste Ayatori's aroma");
assert(judgesFor(withWater).every(judge => withWater.lastVotes[judge].tactic === null));
castVotes(withWater, 1, 83);
castVotes(withoutWater, 1, 83);
// 水を飲めばヴォルク（84）が一番、残り香（＋2）があればはじめが一番になる。
assert.deepEqual([withWater.votes.dr_charcoal.hajime, withWater.lastVotes.dr_charcoal.first], [2, "volk"]);
assert.deepEqual([withoutWater.votes.dr_charcoal.hajime, withoutWater.lastVotes.dr_charcoal.first], [3, "hajime"]);

// 4回の票は各審査員10点。投票の再呼出し、JSON保存・再開でも加算しない。
// 途中の回にも票が入る旧方式（FVO02 より前に始めた試合）の境界。最終評価だけの試合は末尾で確かめる。
assert.equal(p.finalOnly, true, "新しい試合は最終評価だけで票を決める");
delete p.finalOnly; p.comparisonBallot = true;
let prior = copy(p.votes);
for (const [round, quality] of [95, 40, 97, 95].entries()) {
  assert.equal(castVotes(p, round, quality), true);
  assert.deepEqual(p.roundVotes[round], p.lastVotes);
  for (const judge of JUDGES) {
    const last = p.lastVotes[judge];
    const gained = Object.fromEntries(CONTESTANTS.map(id => [id, p.votes[judge][id] - prior[judge][id]])
      .filter(([, points]) => points > 0));
    assert.deepEqual(last.points, gained);
    assert.equal(Object.values(gained).reduce((sum, points) => sum + points, 0), judgeSpendPlan(p, judge)[round]);
  }
  const after = copy(p.votes);
  assert.equal(castVotes(p, round, quality), false);
  assert.deepEqual(p.votes, after);
  p = copy(p); value.flags._ch3_tournament = p;
  prior = copy(p.votes);
}
for (const judge of JUDGES) assert.equal(CONTESTANTS.reduce((sum, id) => sum + p.votes[judge][id], 0), 10);
assert(standings(p).every(row => row.points >= 1));
assert.equal(standings(p).reduce((sum, row) => sum + row.points, 0), 44);
assert.deepEqual(standings(p).map(row => [row.id, row.rank]),
  standings({ ...p, baseVotes: undefined }).map(row => [row.id, row.rank]));

// 不正な持ち点でも全審査員を一部だけ確定しない。
const bad = startAttempt(makeState(), craft);
delete bad.finalOnly; bad.comparisonBallot = true;
bad.votes.sensu.ayatori = 10;
const untouched = copy(bad.votes);
assert.throws(() => castVotes(bad, 0, 90), /持ち点/);
assert.deepEqual(bad.votes, untouched);
assert.equal(bad.voted, 0);

assert.throws(() => recordResult(value, 95), /2回/);
p.step = 11; p.craft.careHistory = [{ score: 90 }, { score: 94 }];
const result = recordResult(value, 95);
assert.deepEqual(recordResult(value, 95), result);
assert.equal(p.history.length, 1);
assert.equal(result.win, result.rank === 1);
assert.equal(result.careHistory.length, 2);
assert.deepEqual(result.tastingPlan, p.tastingPlan);

// 敗北後だけ再戦し、失敗した一台の消費は元へ。以前の章と交流は保持する。
p.stage = "defeat";
p.failure = "low_score";
p.defeatRead = true;
startAttempt(value, craft);
assert.equal(p.attempts, 2);
assert.equal(p.voted, 0);
assert.equal(p.defeatRead, false, "A new failed attempt must be able to read its own defeat scene");
assert.deepEqual(resources(value), resources(before));
assert.equal(p.history.length, 1);
assert.equal(CH3_PRIZE, 200000, "decided chapter 3 prize");
assert.equal(value.money, before.money + (result.win ? CH3_PRIZE : 0), "prize follows the recorded result and survives retry");
for (const key of ["tournament", "lovers", "contacts", "inbox", "keepsakes", "relationshipMemories"]) {
  assert.deepEqual(value[key], before[key], key);
}

// 制作の高低で勝敗が変わる。低品質の一台を脚本だけで優勝へ変えない。
for (const [quality, expectedWin] of [[98, true], [25, false]]) {
  const caseState = makeState(), caseProgress = startAttempt(caseState, craft);
  for (let round = 0; round < SPEND.length; round++) castVotes(caseProgress, round, quality);
  caseProgress.step = 11;
  caseProgress.craft.careHistory = [{ score: quality }, { score: quality }];
  const moneyBefore = caseState.money;
  const outcome = recordResult(caseState, quality);
  assert.equal(outcome.win, expectedWin);
  assert.equal(caseProgress.prizeReceived, expectedWin ? CH3_PRIZE : undefined, "receipt for the winner only");
  assert.equal(outcome.rank, standings(caseProgress).find(row => row.id === "hajime").rank);
  assert.equal(caseState.money, moneyBefore + (expectedWin ? CH3_PRIZE : 0), "prize only on a win");
  recordResult(caseState, quality);
  assert.equal(caseState.money, moneyBefore + (expectedWin ? CH3_PRIZE : 0), "prize is paid once");
}
assert.throws(() => tournamentProgress({ chapter: 2, flags: {} }), /第3章/);

// 版4は4人審査。旧保存の残り票と確定済みの結果は再評価しない。
assert.equal(TOURNAMENT_RULES_VERSION, 4);
assert.deepEqual(LEGACY_RIVAL_QUALITY, { ayatori: 82, steve: 80, volk: 84 });
assert.deepEqual(V2_RIVAL_QUALITY, { ayatori: 86, steve: 85, volk: 88 });
assert.deepEqual(RIVAL_QUALITY, { ayatori: 84.5, steve: 83.5, volk: 86.5 });
{
  const fresh = makeState(); fresh.weatherSeed = 0; // 通常の調子で各版の基準値を照合。
  const current = startAttempt(fresh, craft);
  assert.equal(current.rulesVersion, 4);
  for (let round = 0; round < SPEND.length; round++) castVotes(current, round, 84);
  assert.equal(current.quality.volk, 86.5 + CH3_FINAL_RIVAL_SHIFT, "最終評価だけの試合は旧方式の優勝率へそろえる差を足す");
  const midState = makeState(); midState.weatherSeed = 0;
  const midVotes = startAttempt(midState, craft);
  delete midVotes.finalOnly;
  castVotes(midVotes, 0, 84);
  assert.equal(midVotes.quality.volk, 86.5);
  // 版2で始めた試合（2026-11-20以前の途中保存）は、版2の値のまま最後まで進む。
  const v2State = makeState();
  legacyRules(startAttempt(v2State, craft), 2);
  const v2Loaded = copy(v2State), v2Progress = tournamentProgress(v2Loaded);
  castVotes(v2Progress, 0, 84);
  assert.equal(v2Progress.quality.volk, 88);
  const old = makeState(), legacy = legacyRules(startAttempt(old, craft), undefined);
  castVotes(legacy, 0, 84);
  const committed = copy(legacy.votes);
  const loaded = copy(old), resumed = tournamentProgress(loaded);
  castVotes(resumed, 1, 84);
  assert.equal(resumed.quality.volk, 84);
  for (const judge of judgesFor(resumed)) for (const id of CONTESTANTS) assert(resumed.votes[judge][id] >= committed[judge][id]);
  assert.equal(startAttempt(loaded, craft).rulesVersion, undefined, "Continuing a running legacy craft keeps its rule set");
  resumed.stage = "defeat";
  assert.equal(startAttempt(loaded, craft).rulesVersion, 4, "Only a new attempt opts into the new rules");
}
{
  const old = makeState(), v3 = legacyRules(startAttempt(old, craft), 3);
  // 版4の審査（4人目の審査員を足しただけ）を版3と見比べる。見せる票を詰める前の配り方で照合する。
  const current = startAttempt(makeState(), craft);
  delete current.closeRace; delete current.judged;
  // 接戦の試合（VBD04）も、審査の票は同じ配り方になる。
  const close = startAttempt(makeState(), craft);
  for (const p of [current, close]) { delete p.finalOnly; p.comparisonBallot = true; }
  for (const p of [v3, current, close]) {
    p.rivalForm = { ayatori: 8, steve: 0, volk: -8 };
    castVotes(p, 0, 85);
  }
  const reloaded = copy(old), resumed = tournamentProgress(reloaded);
  for (const [index, quality] of [86, 83, 98].entries()) {
    castVotes(resumed, index + 1, quality);
    castVotes(current, index + 1, quality);
    castVotes(close, index + 1, quality);
  }
  assert.deepEqual(Object.keys(resumed.votes), ["emil", "dr_charcoal", "sensu"]);
  for (const judge of judgesFor(resumed)) {
    assert.deepEqual(current.votes[judge], resumed.votes[judge]);
    assert.deepEqual(current.roundVotes.map(row => row[judge]), resumed.roundVotes.map(row => row[judge]));
    assert.deepEqual(close.judged[judge], resumed.votes[judge]);
  }
  assert.deepEqual(standings(close).map(row => row.id), standings({ ...close, votes: close.judged }).map(row => row.id));
  assert.equal(resumed.quality.ayatori, 86.5, "Version 3 keeps the saved rival form");
  resumed.step = 11;
  resumed.craft.careHistory = [{ score: 83 }, { score: 98 }];
  const result = recordResult(reloaded, 98);
  assert.equal(result.rulesVersion, 3);
  assert.equal(result.rows.reduce((sum, row) => sum + row.points, 0), 34);
  assert.deepEqual(recordResult(copy(reloaded), 0), result);
}
{
  const voteWithDraw = drawFeel => {
    const value = makeState(); value.weatherSeed = 0;
    // 吸い感の好みだけで票が動くかを比べる。見せる票を詰める前の配り方（審査の票と同じ）で照合する。
    const p = startAttempt(value, { ...craft, waterResult: { drawFeel } });
    delete p.closeRace; delete p.judged; delete p.finalOnly;
    p.comparisonBallot = true;
    p.tastingPlan[1].uezono.waterAfterSaku = true;
    castVotes(p, 0, 85);
    castVotes(p, 1, 86);
    return p.roundVotes;
  };
  const liked = voteWithDraw("普通"), light = voteWithDraw("軽い");
  assert.deepEqual(liked[0], light[0], "The draw does not affect votes before service");
  assert.equal(liked[1].uezono.first, "hajime");
  assert.notEqual(light[1].uezono.first, "hajime");
  // 博士は軽い吸い感が好みなので、上園とは反対に動く。重い吸い感が好みのエミルは、どちらの台でも票は同じ。
  assert.equal(light[1].dr_charcoal.first, "hajime");
  assert.notEqual(liked[1].dr_charcoal.first, "hajime");
  assert.deepEqual(liked[1].emil, light[1].emil);
}
{
  const cases = [NaN, Infinity, -Infinity, -1, 101, "90", null];
  for (const invalid of cases) {
    const bad = startAttempt(makeState(), craft), before = copy(bad);
    assert.throws(() => castVotes(bad, 0, invalid), /工程成績/);
    assert.deepEqual(bad, before, "Invalid performance cannot commit any votes");
  }
  for (const invalid of [null, 0, 5, "2", NaN]) {
    const v = makeState(), bad = startAttempt(v, craft);
    bad.rulesVersion = invalid;
    assert.throws(() => tournamentProgress(v), /採点規則/);
  }
}
{
  const v = makeState(), p = startAttempt(v, craft);
  p.step = 11; p.craft.careHistory = [{ score: 90 }, { score: 94 }];
  for (let round = 0; round < SPEND.length; round++) castVotes(p, round, 98);
  const before = copy(v);
  assert.throws(() => recordResult(v, Infinity), /総合成績/);
  assert.deepEqual(v, before, "Invalid final score cannot pay a prize or record a result");
  const result = recordResult(v, 98);
  assert.equal(result.rulesVersion, 4);
  assert.equal(recordResult(v, 1), result, "A saved winning result is not recomputed");
}
console.log("PASS: chapter3 four-person 4x10 voting, conditional citrus, save rollback, retry and honest ranking");

// ---------------------------------------------------------------- 最終評価だけで決める（FVO02）
// 途中の3回は票を入れずに回だけ進む。最後に4人の審査員が4台を並べ、4・3・2・1 点を配る。試喫の残り香は最後の一口に効く。
assert(CH3_FINAL_RIVAL_SHIFT > 0 && CH3_FINAL_RIVAL_SHIFT < 5, "旧方式と同じ優勝率へそろえる小さな差");
for (const quality of [98, 90, 84, 70, 30]) {
  const v = makeState(), match = startAttempt(v, { careHistory: [{ score: quality }, { score: quality }], total: quality });
  assert.equal(match.finalOnly, true);
  assert.equal(match.comparisonBallot, false);
  for (let round = 0; round < 3; round++) {
    assert.equal(castVotes(match, round, Math.max(0, quality - 40)), true);
    assert.equal(match.voted, round + 1);
    assert.equal(match.lastVotes, null, "途中の回は票を見せない");
    for (const judge of JUDGES) assert.deepEqual(Object.values(match.votes[judge]), [0, 0, 0, 0], "途中の回に票は入らない");
    assert.equal(castVotes(match, round, quality), false);
    assert.equal(tournamentProgress(copy(v)).voted, round + 1, "途中で保存しても同じ回から続く");
  }
  assert.throws(() => castVotes(match, 3, NaN), /工程成績/, "最後の回も成績を確かめる");
  assert.equal(match.voted, 3);
  assert.equal(castVotes(match, 3, quality), true);
  for (const judge of JUDGES) {
    assert.deepEqual(Object.values(match.judged[judge]).sort((a, b) => b - a), [...FINAL_ONLY_POINTS], `${judge}は4・3・2・1点`);
    assert.equal(Object.values(match.votes[judge]).reduce((a, b) => a + b, 0), 10);
    assert("tactic" in match.lastVotes[judge], "試喫の残り香は最後の票に記録する");
  }
  assert([0, 1, 2].every(round => !match.roundVotes[round]));
  match.step = 11;
  const outcome = recordResult(v, quality);
  assert.equal(outcome.rank, standings({ ...match, votes: match.judged }).find(row => row.id === "hajime").rank);
  if (outcome.win) {
    const margin = outcome.rows[0].points - outcome.rows[1].points;
    assert(margin >= 1 && margin <= 3, "勝つ時は1〜3点差の接戦");
  }
  if (quality >= 98) assert.equal(outcome.win, true);
  if (quality <= 30) assert.equal(outcome.rank, 4);
}
{
  // 最終評価だけの試合の不正な持ち点は、最後の回で全員分を確定しない。
  const v = makeState(), bad = startAttempt(v, craft);
  for (let round = 0; round < 3; round++) castVotes(bad, round, 90);
  bad.votes.sensu.ayatori = 10;
  const untouched = copy(bad.votes);
  assert.throws(() => castVotes(bad, 3, 90), /持ち点/);
  assert.deepEqual(bad.votes, untouched);
  assert.equal(bad.voted, 3);
}
console.log("PASS: chapter3 final-only votes: mid rounds pass without votes, 4 judges deal 4-3-2-1 at the final, legacy rules kept");

// #2031: 賞金の共通化は、章別の結果確定・支払済みフラグ・丸めと上限を変えない。新規支払いは実加算額も記録する。
// 旧支払ブロックを同じ章モジュールへ戻し、公開recordResultの返却値・例外・全stateを比較する。
const { readFile } = await import("node:fs/promises");
const { MAX_MONEY } = await import("../js/core/rules.js");
const prizeOutcome = action => {
  try { return { result: action() }; }
  catch (error) { return { error: error.name, message: error.message }; }
};
let prizeCases = 0;
for (const chapter of [2, 3]) {
  const url = new URL(`../js/chapters/ch${chapter}-tournament-state.js`, import.meta.url);
  const actual = await import(url.href);
  let source = await readFile(url, "utf8");
  const rank = chapter === 2 ? "p.result.rank" : "rank";
  const legacy = `if (${rank} === 1 && !p.prizePaid) {
    const before = value.money;
    const next = Math.min(legacyMaxMoney, Math.max(0, Math.round((before || 0) + CH${chapter}_PRIZE)));
    p.prizePaid = true;
    value.money = next;
    p.prizeReceived = Math.max(0, next - Math.max(0, Math.round(Number(before) || 0)));
  }`;
  const award = new RegExp(`payTournamentPrize\\(value, p, ${rank.replaceAll(".", "\\.")}, CH${chapter}_PRIZE\\);|if \\(${rank.replaceAll(".", "\\.")} === 1 && !p\\.prizePaid\\) \\{[\\s\\S]*?\\n  \\}`, "g");
  assert.equal([...source.matchAll(award)].length, 1, "replace only the chapter's prize block");
  source = source.replace(award, legacy)
    .replace(/from "(\.[^"]+)"/g, (_, path) => `from "${new URL(path, url).href}"`);
  source += `\nimport { MAX_MONEY as legacyMaxMoney } from "${new URL("../core/rules.js", url).href}";\n`;
  const oracle = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const amount = actual[`CH${chapter}_PRIZE`];
  const prizeBase = newState();
  for (const money of [undefined, null, 0, -1000000, -amount, -1, 0.4, 0.5, 100, MAX_MONEY - amount,
    MAX_MONEY - 0.5, MAX_MONEY, MAX_MONEY + 1, NaN, Infinity, -Infinity, "100", "", false, true, 1n, Symbol("money")])
    for (const paid of [undefined, false, true, 0, 1, "paid"]) for (const quality of [98, 25]) {
      const run = api => {
        const state = structuredClone(prizeBase);
        Object.assign(state, { chapter, day: 42, weatherSeed: 7317, money });
        const p = api.startAttempt(state, { careHistory: [{ score: quality }, { score: quality }] });
        p.prizePaid = paid; p.step = 11;
        for (let round = 0; round < 4; round++) api.castVotes(p, round, quality);
        const first = prizeOutcome(() => api.recordResult(state, quality));
        const second = prizeOutcome(() => api.recordResult(state, quality));
        assert.equal(second.result, p.result, "a recorded result is returned without a second payment");
        const once = state.money;
        if (!first.error) {
          assert.equal(p.history.length, 1);
          const won = first.result.rank === 1;
          assert.equal(state.money, won && !paid
            ? Math.min(MAX_MONEY, Math.max(0, Math.round((money || 0) + amount))) : money);
          // JSON保存に載る値はLOAD後も再支払しない。履歴や章別の票も保持する。
          if (typeof money !== "bigint" && typeof money !== "symbol") {
            const loaded = copy(state), before = copy(loaded);
            api.recordResult(loaded, quality);
            assert.deepEqual(loaded, before);
          }
        }
        assert.equal(state.money, once);
        return { state, first, second };
      };
      assert.deepEqual(run(actual), run(oracle), `chapter=${chapter}, money=${String(money)}, paid=${String(paid)}, quality=${quality}`);
      prizeCases++;
    }
}
console.log(`PASS: ${prizeCases} chapter2/3 legacy prize comparisons, repeat and JSON LOAD`);

// Receipt tracks the credited amount at the cap. Old paid saves have no receipt and stay untouched.
const { payTournamentPrize } = await import("../js/chapters/tournament-prize.js");
const { CH2_PRIZE } = await import("../js/chapters/ch2-tournament-state.js");
for (const [amount, oldReceipts] of [[CH2_PRIZE, [65000, 100000]], [CH3_PRIZE, [90000, 150000]]]) {
  const capped = { money: MAX_MONEY - 99 }, progress = { prizePaid: false };
  payTournamentPrize(capped, progress, 1, amount);
  assert.equal(capped.money, MAX_MONEY);
  assert.equal(progress.prizeReceived, 99);
  const loaded = copy({ capped, progress });
  payTournamentPrize(loaded.capped, loaded.progress, 1, amount);
  assert.deepEqual(loaded, { capped, progress }, "LOAD never grants the unpaid remainder");
  const legacy = { money: 25000 }, oldProgress = { prizePaid: true };
  payTournamentPrize(legacy, oldProgress, 1, amount);
  assert.equal(legacy.money, 25000, "old winner gets no retroactive award");
  assert.equal(oldProgress.prizeReceived, undefined, "old receipt remains unknown");
  for (const formerAmount of oldReceipts) {
    const paid = { money: 25000 + formerAmount }, receipt = { prizePaid: true, prizeReceived: formerAmount };
    payTournamentPrize(paid, receipt, 1, amount);
    assert.equal(paid.money, 25000 + formerAmount, "a previous payout is never adjusted");
    assert.equal(receipt.prizeReceived, formerAmount, "keep the original amount for the result screen");
  }
}
