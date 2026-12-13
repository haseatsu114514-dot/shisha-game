// 接戦の配り方（VBD04・2026-12-12 オーナー「割と投票が勝つ時は圧勝しちゃうのが気になる　接戦を演出したい」）。
// 新しく始めた試合は、順位を審査の票（今までどおりの本命と2番手への票）で決め、見せる票は同じ順位のまま差を詰める。
// 第1〜4章の試合を、出来を変えながら通しで比べる:
// - 見せる票の最終順位（全員）が、接戦の配り方より前の試合と同じ。
// - 審査の票は、接戦の配り方より前の試合の票と同じ（勝率・調整は変わらない）。
// - 各審査員の持ち点は、回ごとも合計も同じ。全員に基礎票が残る。
// - 1位と2位の差は1〜3点（同点にしない）。
// 第2・3章は、途中の回にも票が入る旧方式と、最終評価だけで決める新しい試合（FVO・4・3・2・1点）の両方を比べる。
import assert from "node:assert/strict";
import { closeRaceRound, closeRaceGap, closeRaceVotes } from "../js/chapters/tournament-ballot.js";
import { beginCh1Votes, castCh1Votes, CH1_JUDGES } from "../js/craft/ch1-votes.js";
import * as ch2 from "../js/chapters/ch2-tournament-state.js";
import * as ch3 from "../js/chapters/ch3-tournament-state.js";
import * as ch4 from "../js/chapters/ch4-tournament-state.js";

let seed = 20261212;
const random = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 0x100000000);
const clamp = n => Math.max(0, Math.min(100, Math.round(n * 10) / 10));
const sum = row => Object.values(row).reduce((a, b) => a + b, 0);
const ids = rows => rows.map(row => row.id);
let matches = 0, closest = Infinity, widest = 0;

function compare(label, close, legacy, rows, legacyRows, judges) {
  assert.deepEqual(ids(rows), ids(legacyRows), `${label}: 順位は今までの審査と同じ`);
  for (const judge of judges) {
    assert.deepEqual(close.judged[judge], legacy.votes[judge], `${label}: 審査の票は今までと同じ（${judge}）`);
    assert.equal(sum(close.votes[judge]), sum(legacy.votes[judge]), `${label}: 持ち点の合計（${judge}）`);
  }
  assert(rows.every(row => row.points >= 1), `${label}: 全員に基礎票`);
  const margin = rows[0].points - rows[1].points;
  assert(margin >= 1 && margin <= 3, `${label}: 1位と2位は1〜3点差（${margin}）`);
  closest = Math.min(closest, margin); widest = Math.max(widest, margin);
  matches++;
}
function sameSpend(label, closeRounds, legacyRounds, judges) {
  for (const [round, picks] of legacyRounds.entries()) for (const judge of judges) {
    if (!picks) { assert(!closeRounds[round], `${label}: ${round}回目は票なし`); continue; } // 最終評価だけの試合の途中の回
    assert.equal(sum(closeRounds[round][judge].points), sum(picks[judge].points), `${label}: ${round}回目の持ち点（${judge}）`);
  }
}

// 隣の順位との差: 審査で 0〜7点差 → 1点、8〜15 → 2点、16以上 → 3点（同点は途中の回だけ同点のまま）。
assert.deepEqual([0, 1, 7, 8, 15, 16, 40].map(closeRaceGap), [0, 1, 1, 2, 2, 3, 3]);

// 一回分の配り方: 持ち点どおり、並びどおり。最後の回は審査の順位と必ず同じ並び（同点なし）。
for (let n = 0; n < 4000; n++) {
  const order = ["a", "b", "c", "d"].sort(() => random() - .5);
  const judged = {}, shown = {};
  let level = 1 + Math.floor(random() * 30);
  for (const id of order) { judged[id] = level; level = Math.max(0, level - Math.floor(random() * 9)); }
  // 途中の回まで詰めてある見せる票（審査の並びに近く、差は小さい）。
  let low = 1 + Math.floor(random() * 10);
  for (const id of [...order].reverse()) { shown[id] = low; low += Math.floor(random() * 3); }
  if (random() < .3) [shown[order[0]], shown[order[1]]] = [shown[order[1]], shown[order[0]]];
  const plan = ["j1", "j2", "j3", "j4"].slice(0, 3 + Math.floor(random() * 2)).map(judge => ({
    judge, amount: 2 + Math.floor(random() * 4), prefer: [...order].sort(() => random() - .5) }));
  const final = random() < .5;
  const result = closeRaceRound({ order, judged, shown, plan, final });
  if (!result) { assert(final); continue; }
  const after = { ...shown };
  for (const { judge, amount } of plan) {
    assert.equal(sum(result[judge].points), amount);
    assert(Object.values(result[judge].points).every(v => Number.isInteger(v) && v > 0));
    for (const [id, v] of Object.entries(result[judge].points)) after[id] += v;
  }
  if (final) for (let i = 0; i < order.length - 1; i++) assert(after[order[i]] > after[order[i + 1]], "最後の回は審査の並びどおり");
}

// 最後の回で配りきれない時は、見せる票を審査の票へそろえる（持ち点の差し引きは同じ、順位は審査どおり）。
{
  const judges = ["j1", "j2"], contestants = ["a", "b", "c"];
  const p = { closeRace: true, baseVotes: { a: 1, b: 1, c: 1 },
    votes: { j1: { a: 5, b: 0, c: 0 }, j2: { a: 4, b: 0, c: 0 } },
    judged: { j1: { a: 0, b: 3, c: 2 }, j2: { a: 0, b: 2, c: 2 } } };
  const total = (votes, id) => p.baseVotes[id] + judges.reduce((n, judge) => n + votes[judge][id], 0);
  const rank = votes => [...contestants].sort((x, y) => total(votes, y) - total(votes, x));
  const picks = { j1: { first: "b", second: null, points: { b: 1 } }, j2: { first: "c", second: null, points: { c: 1 } } };
  const shown = closeRaceVotes(p, { judges, contestants, picks, final: true, rank,
    amounts: { j1: 1, j2: 1 }, prefer: { j1: ["b", "c", "a"], j2: ["c", "b", "a"] } });
  for (const judge of judges) {
    assert.equal(sum(shown[judge].points), 1, "差し引きはこの回の持ち点");
    for (const [id, n] of Object.entries(shown[judge].points)) p.votes[judge][id] += n;
  }
  assert.deepEqual(p.votes, p.judged);
  assert.deepEqual(rank(p.votes), ["b", "c", "a"]);
}

// 第1章（いままでの審査）
for (let n = 0; n < 240; n++) {
  const base = 70 + random() * 30;
  const parts = Array.from({ length: 5 }, () => clamp(base + (random() - .5) * 14));
  const cs = { holes: { score: parts[0] }, heat: { score: parts[1] }, stats: { craftQuality: parts[2] },
    careHistory: [{ score: parts[3] }, { score: parts[4] }], total: parts.reduce((a, b) => a + b, 0) / 5 };
  const play = closeRace => {
    const attempt = {};
    beginCh1Votes(attempt, { closeRace, rivalForm: { naru: [0, 8, -8][n % 3], adam: [8, -8, 0][n % 3], minto: [-8, 0, 8][n % 3] } });
    const serveBonus = n % 4;
    for (let round = 0; round < 4; round++) assert(castCh1Votes(attempt, round, cs, { serveBonus }));
    return attempt.voteAttempt;
  };
  const close = play(true), legacy = play(false);
  compare(`第1章 ${n}`, close, legacy, close.result.rows, legacy.result.rows, CH1_JUDGES);
  sameSpend(`第1章 ${n}`, close.picks, legacy.picks, CH1_JUDGES);
  assert.equal(close.votes.sensu.hajime, close.beforeLast.sensu.hajime + 1, "千須の最後の1点ははじめへ");
}

// 第2章・第3章（途中の回にも票が入る旧方式と、最終評価だけの試合・FVO）
for (const [chapter, model] of [[2, ch2], [3, ch3]]) for (const finalOnly of [false, true]) {
  for (let n = 0; n < 240; n++) {
    const base = 70 + random() * 30, weatherSeed = Math.floor(random() * 0xffffffff);
    const qualities = Array.from({ length: 4 }, () => clamp(base + (random() - .5) * 16));
    const play = closeRace => {
      const value = { chapter, day: 42, weatherSeed, flags: {} };
      const p = model.startAttempt(value, { careHistory: [] });
      if (!finalOnly) { delete p.finalOnly; p.comparisonBallot = true; }
      assert.equal(!!p.finalOnly, finalOnly, `第${chapter}章の新しい試合は最終評価だけ`);
      if (!closeRace) { delete p.closeRace; delete p.judged; }
      qualities.forEach((quality, round) => assert(model.castVotes(p, round, quality)));
      return p;
    };
    const close = play(true), legacy = play(false);
    const judges = Object.keys(legacy.votes);
    compare(`第${chapter}章 ${n}`, close, legacy, model.standings(close), model.standings(legacy), judges);
    sameSpend(`第${chapter}章 ${n}`, close.roundVotes, legacy.roundVotes, judges);
    assert.deepEqual(close.lastVotes, close.roundVotes[3]);
  }
}

// 第4章（11工程を通し、蒸らしの後・提供の後・調整1・調整2の後に票が入る）
for (let n = 0; n < 160; n++) {
  const base = 75 + random() * 25, weatherSeed = Math.floor(random() * 0xffffffff);
  const score = () => clamp(base + (random() - .5) * 14);
  const cs = { chapter: 4, mode: "tournament", holes: { score: score() }, heat: { score: score() }, steam: { score: score() },
    pull: { score: score(), temp: .54, pulls: 2 }, pullDone: true, careHistory: [{ score: score() }, { score: score() }],
    stats: { craftQuality: score() }, servedQuality: score(), total: 0 };
  const play = closeRace => {
    const value = { chapter: 4, cycle: 1, weatherSeed, flags: { _ch4: { part: "tournament", read: { ch4_tournament_start: true } } } };
    const p = ch4.startChapterFourCraft(value, cs);
    assert(p);
    if (!closeRace) { delete p.closeRace; delete p.judged; }
    for (let step = 0; step < 11; step++) {
      ch4.beginChapterFourStep(value);
      const c = structuredClone(cs);
      if (step === 10) c.total = clamp(base);
      ch4.finishChapterFourStep(value, c);
    }
    return ch4.chapterFourMatch(value);
  };
  const close = play(true), legacy = play(false);
  assert.equal(close.voted, 4);
  const judges = ch4.chapterFourJudges(close);
  compare(`第4章 ${n}`, close, legacy, close.result.rows, legacy.result.rows, judges);
  sameSpend(`第4章 ${n}`, close.roundVotes, legacy.roundVotes, judges);
  assert.equal(close.result.win, legacy.result.win);
}

console.log(`PASS: close-race votes keep every placing in ${matches} matches (chapters 1-4); winner margins ${closest}-${widest}`);
