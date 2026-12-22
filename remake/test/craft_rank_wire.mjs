import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const context = vm.createContext({});
let grantedAwards;
const values = {
  grantAwards(ids) { grantedAwards = [...ids]; },
  state: { chapter: 2, flags: {}, owned: [] }, DB: { equipById: {}, flavorById: {} },
  clamp: (n, lo, hi) => Math.max(lo, Math.min(hi, n)),
};
async function load(source, deps = {}) {
  const module = new vm.SourceTextModule(source, { context });
  await module.link(spec => {
    if (deps[spec]) return deps[spec];
    const match = [...source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)].find(m => m[2] === spec);
    const names = match[1].split(',').map(n => n.trim());
    return new vm.SyntheticModule(names, function () {
      for (const name of names) this.setExport(name, values[name] ?? (() => 0));
    }, { context });
  });
  await module.evaluate();
  return module;
}
const read = file => readFileSync(new URL(`../js/craft/${file}.js`, import.meta.url), 'utf8');
const common = await load(read('common'));
const rank = await load(read('rank-hud'));
const { cumulativeRankScore, cumulativeRankMeasured, CUMULATIVE_FLOORS, cumulativeRankFloors, cumulativeRankWindow, guardRankDrop, guardedRankValue, guardCareStart, careOperated, expireCareStartGuard } = await import('../js/craft/cumulative-rank.js');
const foil = await import('../js/craft/holes_logic.js');
const cumulative = new vm.SyntheticModule(['cumulativeRankScore','cumulativeRankFloors','guardedRankValue','careOperated','expireCareStartGuard'], function () {
  this.setExport('cumulativeRankScore', cumulativeRankScore);
  this.setExport('cumulativeRankFloors', cumulativeRankFloors);
  this.setExport('guardedRankValue', guardedRankValue);
  this.setExport('careOperated', careOperated);
  this.setExport('expireCareStartGuard', expireCareStartGuard);
}, { context });
const format = await load(read('tournament-format'));
const score = (await load(read('score'), { './tournament-format.js': format, './common.js': common, './rank-hud.js': rank, './cumulative-rank.js': cumulative })).namespace;
// Independent reference of the redesigned final formula (FB §1): weights water .20 / holes .30 /
// heat .25 / shisha .15 / care .05+.05, bonus excluded from the rank score, missing stages count as 0.
function previousTotal(cs) {
  const w = cs.holes.skipped
    ? (cs.chapter === 1 && cs.mode === 'tournament' ? { heat: .25, shisha: .45, care1: .05, care2: .05 } : { heat: .25, shisha: .15, care1: .05, care2: .05 })
    : { holes: .30, heat: .25, shisha: .15, care1: .05, care2: .05 };
  const parts = { holes: cs.holes.score, heat: cs.heat.score, shisha: cs.stats.craftQuality, care1: cs.careHistory[0].score, care2: cs.careHistory[1].score };
  const sum = Object.values(w).reduce((a, b) => a + b, 0);
  return Math.round(Object.entries(w).reduce((total, [key, weight]) => total + parts[key] * (weight / sum), 0) * 10) / 10;
}
function fbRank(cs, total) {
  if (total >= 92) {
    const others = [cs.heat.score, cs.stats.craftQuality, cs.careHistory[0].score, cs.careHistory[1].score];
    if ((cs.holes.skipped || cs.holes.score >= 90) && others.every(s => s >= 80)) return 'S';
    return 'A';
  }
  return total >= 80 ? 'A' : total >= 65 ? 'B' : 'C';
}
const { gradeOf, CRAFT_RANK_THRESHOLDS: floors } = common.namespace;
const snapshot = n => rank.namespace.craftRankProgress(n, floors);
const oldGrade = s => s >= 90 ? 'S' : s >= 80 ? 'A' : s >= 65 ? 'B' : s >= 50 ? 'C' : 'D';

test('seven provisional floors preserve all legacy grade boundaries', () => {
  // CRN12: D〜S の境目は従来どおり。SS・SSS は表示だけの上の段で、ほぼ完璧な一台なら届く 93・96
  assert.deepEqual(Array.from(floors), [0, 50, 65, 80, 90, 93, 96]);
  assert(Object.isFrozen(floors));
  for (let i = 1; i < floors.length; i++) assert(floors[i] > floors[i - 1]);
  for (const n of [NaN, -Infinity, Infinity, ...Array.from({ length: 12001 }, (_, i) => i / 100 - 10), 49.9, 50, 64.9, 65, 79.9, 80, 89.9, 90, 92.9, 93, 95.9, 96, 100]) {
    assert.equal(gradeOf(n), oldGrade(n), String(n));
    if (Number.isFinite(n)) assert.equal(snapshot(n).grade.replace(/^SS+$/, 'S'), gradeOf(n));
  }
  assert.equal(snapshot(91.5).progress, .5);
  assert.equal(snapshot(96).progress, 1);
});

test('live average includes only completed items and never mutates the session', () => {
  assert.equal(score.provisionalCraftScore({}), null);
  assert.equal(score.provisionalCraftScore({ total: 0, mixInfo: { score: 99 } }), null);
  assert.equal(score.provisionalCraftScore({ holes: { score: 0 } }), 0);
  const cs = { holes: { score: 80 }, heat: { score: 40 }, stats: { craftQuality: 100 }, careHistory: [{ score: 90 }] };
  // 重み再配分（FB: water .20 / holes .30 / heat .25 / shisha .15 / care .05）後の加重平均。
  assert.ok(Math.abs(score.provisionalCraftScore(cs) - 385 / 6) < 1e-6);
  cs.pullDone = true;
  const before = JSON.stringify(cs);
  assert.ok(Math.abs(score.provisionalCraftScore(cs) - 53.5 / .75) < 1e-6);
  assert.equal(JSON.stringify(cs), before);
  const skipped = { ...cs, holes: { skipped: true, score: 0 }, mode: 'tournament', chapter: 1 };
  assert.ok(Math.abs(score.provisionalCraftScore(skipped) - 59.5 / .75) < 1e-6);
  assert.equal(score.provisionalCraftScore({ holes: { score: NaN }, heat: { score: Infinity } }), null);
});

test('first chapter keeps a high A eligible to win below its S floor', () => {
  const first = cumulativeRankFloors({ chapter: 1 });
  assert.equal(rank.namespace.craftRankProgress(81.9, first).grade, 'B');
  assert.equal(rank.namespace.craftRankProgress(82, first).grade, 'A');
  assert.equal(rank.namespace.craftRankProgress(88.8, first).grade, 'A');
  assert.equal(rank.namespace.craftRankProgress(88.9, first).grade, 'S');
  assert.equal(rank.namespace.craftRankProgress(90.3, cumulativeRankFloors({ chapter: 2 })).grade, 'S');
});

test('water level preference does not reduce cumulative rank for a new cup', () => {
  const cs = { chapter: 2, mode: 'tournament', rankSteps: ['setup'] };
  const ranks = [['low', '軽い'], ['ideal', '普通'], ['high', '重い']].map(([zone, drawFeel]) =>
    cumulativeRankScore({ ...cs, waterResult: { zone, drawFeel, score: 100 } }, {}));
  assert.ok(ranks[0] > 0);
  assert.deepEqual(ranks, [ranks[0], ranks[0], ranks[0]]);
  const partial = progress => cumulativeRankScore({ ...cs, waterRankPreview: { progress, score: 100, drawFeel: '軽い' } }, {});
  assert.equal(partial(0), 0);
  assert(partial(.1) > 0 && partial(.1) < partial(.5) && partial(.5) < ranks[0]);
  assert.equal(partial(1), ranks[0]);
});

test('one cup earns points from D, including a partial steam, and keeps its grade at judging', () => {
  const cs = { chapter: 2, mode: 'tournament', rankSteps: ['setup','mix','holes','heat','steam','pull','care1','care2'],
    stats: { craftQuality: 100 }, masteryAtStart: {}, mix: { mint: 12 }, careHistory: [] };
  const points = () => cumulativeRankScore(cs, {});
  const seen = [points()];
  cs.mixInfo = { regOk: true };
  cs.pack = "normal";
  assert.equal(points(), seen[0], "choosing the mix and pack does not add rank");
  for (const field of ['waterResult','holes','heat']) {
    cs[field] = { score: 100 }; seen.push(points());
  }
  cs.steamLive = { progress: .75 }; seen.push(points());
  delete cs.steamLive;
  cs.steam = { score: 92, unhitFraction: .8 }; seen.push(points());
  cs.pullDone = true; cs.pull = { score: 95 }; seen.push(points());
  cs.careHistory.push({ score: 95 }); seen.push(points());
  cs.careHistory.push({ score: 99 }); seen.push(points());
  assert.equal(seen[0], 0);
  assert(seen.slice(1).every((n, i) => n > seen[i]));
  assert.equal(score.finalize(cs).rankScore, seen.at(-1));
  assert.equal(cs.rank, 'S');
  assert.equal(score.finalize(cs).rankScore, seen.at(-1));
  assert.equal(cumulativeRankScore({ ...cs, rankSteps: ['heat'] }, {}), 27.6);
});

test('cumulative rank stays unmeasured until the first scored action (#4559)', () => {
  const steps = ['setup','mix','holes','heat','steam','pull','care1','care2'];
  const cs = { chapter: 2, rankSteps: steps, careHistory: [] };
  assert.equal(cumulativeRankScore(cs, {}), 0);
  assert.equal(cumulativeRankMeasured(cs), false, 'score 0 before any action is not a D yet');
  assert.equal(cumulativeRankMeasured(cs, { step: 'holes', score: 100, progress: 0 }), false);
  assert.equal(cumulativeRankMeasured(cs, { step: 'holes', score: 100, progress: .25 }), true, 'a step in progress counts once it moves');
  assert.equal(cumulativeRankMeasured(cs, { step: 'shisha', score: 0, progress: .5, pull: { score: 90 } }), true);
  cs.mixInfo = { regOk: true }; cs.pack = 'normal';
  assert.equal(cumulativeRankMeasured(cs), false, 'choosing the mix and pack is not scored');
  cs.waterResult = { score: 100 };
  assert.equal(cumulativeRankMeasured(cs), true, 'measured water is the first scored action');
  const heatOnly = { rankSteps: ['heat'] };
  assert.equal(cumulativeRankMeasured(heatOnly), false);
  heatOnly.heatLive = { score: 40 };
  assert.equal(cumulativeRankMeasured(heatOnly), true);
  const skipped = { rankSteps: steps, holes: { skipped: true, score: 0 }, careHistory: [] };
  assert.equal(cumulativeRankMeasured(skipped), false, 'a skipped foil step is not scored');
  skipped.steamLive = { progress: 0, hits: 1 };
  assert.equal(cumulativeRankMeasured(skipped), true, 'surviving the steam step is being scored');
});

test('pressing earns timing points before release adds the size score exactly once', () => {
  const ring = { ...foil.RINGS[0], phase: 0, holes: [], taken: [] };
  const pressing = foil.liveFoilProgress([ring], 1, 'EXCELLENT');
  assert.equal(pressing.score, 70);
  assert.equal(pressing.progress, 1 / ring.targets);
  assert.equal(foil.liveFoilProgress([ring], 1, 'OK').score, 28);
  assert.equal(ring.holes.length, 0);
  ring.holes.push({ a: 0, d: 0, k: 0, judge: 'EXCELLENT', size: foil.HOLE_SIZES.small });
  ring.taken[0] = true;
  const release = foil.liveFoilProgress([ring]);
  assert.equal(release.progress, pressing.progress);
  assert.equal(release.score, 100);
});

test('the live foil estimate lands on the confirmed foil score at the last punch (#4567)', () => {
  const DEG = Math.PI / 180, goodWin = 11;
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const steps = ['setup', 'mix', 'holes', 'heat', 'steam', 'pull', 'care1', 'care2'];
  for (const [bias, spread, shallowRate] of [[0, 2, 0], [2, 6, .05], [4, 10, .15]]) {
    const rings = foil.RINGS.map(ring => ({ ...ring, phase: random() * 6, holes: [], taken: Array(ring.targets).fill(false) }));
    const tally = { perfect: 0, good: 0, rough: 0, tooClose: 0, shallow: 0 };
    const cs = { chapter: 2, rankSteps: steps, waterResult: { zone: 'ideal', score: 100 }, holeRankTally: tally, careHistory: [] };
    let last = null;
    for (const ring of rings) for (let k = 0; k < ring.targets; k++) {
      const offset = Math.max(-15, Math.min(15, bias + spread * (random() - .5) * 2));
      const shallow = random() < shallowRate;
      const d = Math.abs(offset);
      const kind = d <= 3.6 ? 'perfect' : d <= goodWin ? 'good' : 'rough';
      ring.taken[k] = true;
      ring.holes.push({ a: ring.phase + k * 2 * Math.PI / ring.targets + offset * DEG, d, k,
        size: shallow ? foil.HOLE_SIZES.shallow : foil.HOLE_SIZES.small, kind });
      if (shallow) tally.shallow++; else tally[kind]++;
      last = foil.liveFoilProgress(rings, goodWin, .6);
    }
    const confirmed = foil.evaluateFoil(rings, tally, .6, goodWin);
    assert.equal(last.progress, 1);
    assert.equal(last.score, confirmed.score, `bias ${bias}: the last punch already shows the confirmed foil score`);
    const atLastPunch = cumulativeRankScore(cs, {}, { step: 'holes', ...last });
    cs.holes = confirmed;
    assert.equal(cumulativeRankScore(cs, {}), atLastPunch, 'confirming the foil does not move the rank score');
  }
  // 途中でも、確定と同じ物差しで良い穴は伸び、浅い穴は減る。
  const ring = { ...foil.RINGS[0], phase: 0, holes: [], taken: [] };
  const live = () => cumulativeRankScore({ rankSteps: steps, holeRankTally: tally, careHistory: [] }, {},
    { step: 'holes', ...foil.liveFoilProgress([ring], goodWin, 1) });
  const tally = { shallow: 0 };
  const punch = (k, offset, size = foil.HOLE_SIZES.small) => {
    ring.holes.push({ a: k * 2 * Math.PI / ring.targets + offset * DEG, d: Math.abs(offset), k, size });
    if (size === foil.HOLE_SIZES.shallow) tally.shallow++;
  };
  punch(0, 1); const first = live();
  punch(1, 1); const second = live();
  assert(second > first, 'an excellent punch raises the live rank score');
  punch(2, 1, foil.HOLE_SIZES.shallow);
  // 新採点では浅い穴もタイミング点は得る（この3穴は全て OK 判定=40点）が、サイズ点は0。
  // 見込みスコア = 40×0.7 + (200/3)×0.3 = 48。
  assert(foil.liveFoilProgress([ring], goodWin, 1).score === 48, 'a shallow hole earns timing points but zero size points');
  assert(live() > second, 'the shallow hole still adds its timing share to the rank score');
});

test('each step gauge spans that step on the rank scale, and good actions and misses move it visibly (#4567)', () => {
  const steps = ['setup', 'mix', 'holes', 'heat', 'steam', 'pull', 'care1', 'care2'];
  const cs = { chapter: 2, rankSteps: steps, foilOptIn: true, careHistory: [], waterResult: { zone: 'ideal', score: 85 }, holes: { score: 75 } };
  const place = (step, live = null) => {
    const band = cumulativeRankWindow(cs, {}, step, live);
    assert.equal(band.value, cumulativeRankScore(cs, {}, live), 'a non-negative position is the rank score');
    return 100 * (band.value - band.from) / (band.to - band.from);
  };
  assert.equal(cumulativeRankWindow(cs, {}, 'mix'), null, 'unscored steps have no band');
  // 炭: 何も取っていない時は空、取り頃の炭1個で帯の約1/3、生の炭は減る。
  cs.heatLive = { count: 3, timings: [], score: 0 };
  assert(Math.abs(place('heat')) < .5);
  cs.heatLive = { count: 3, timings: [{ phase: 'just', score: 100 }], score: 100 / 3 };
  const oneCoal = place('heat');
  assert(oneCoal > 30, `a coal at the cue fills about a third: ${oneCoal}`);
  cs.heatLive = { count: 3, timings: [{ phase: 'just', score: 100 }, { phase: 'raw', score: 15 }], score: 115 / 3 };
  assert(place('heat') < oneCoal - 10, 'a raw coal visibly lowers the heat gauge');
  cs.heat = { score: 75 }; delete cs.heatLive;
  // 蒸らし: 被弾は帯の1割以上下がる。
  cs.steamLive = { hits: 0, progress: .5, elapsed: .5 };
  const calm = place('steam', { step: 'steam', score: 100, progress: .5 });
  cs.steamLive = { hits: 1, progress: .5, elapsed: .5 };
  assert(place('steam', { step: 'steam', score: 86, progress: .5 }) < calm - 10, 'a hit visibly lowers the steam gauge');
  // 吸い出し: 余分な一口は帯の1割以上下がる。
  cs.steam = { score: 86, unhitFraction: 1 }; delete cs.steamLive;
  const draw = { step: 'shisha', pull: { score: 95, pulls: 3 }, progress: 1 };
  const served = place('pull', draw);
  cs.pullRankLive = { step: 'pull', pulls: 4, extra: 1 };
  assert(place('pull', draw) < served - 10, 'one draw too many visibly lowers the pull gauge');
  // 前の工程の減点で合計が0を割っていても、帯の中の位置は一操作ごとに動く。
  const poor = { chapter: 2, rankSteps: steps, foilOptIn: true, careHistory: [], waterResult: { zone: 'high', score: 0 } };
  assert.equal(cumulativeRankScore(poor, {}), 0);
  const one = cumulativeRankWindow(poor, {}, 'holes', { step: 'holes', score: 95, progress: 1 / 24 });
  const two = cumulativeRankWindow(poor, {}, 'holes', { step: 'holes', score: 95, progress: 2 / 24 });
  assert(two.value > one.value && one.value < 0, 'the position keeps moving while the total is still below zero');
});

test('ヌール protects a real grade loss once per part without refunding points (#5593)', () => {
  const cs = { chapter: 1, rankSteps: ['setup','mix','holes','heat','steam','pull','care1','care2'],
    waterResult: { zone: 'ideal', score: 100 }, holes: { score: 42 }, stats: { craftQuality: 40 } };
  const before = cumulativeRankScore(cs, {});
  assert(before >= 12);
  cs.steam = { score: 0, hits: 1 };
  const after = cumulativeRankScore(cs, {});
  assert(after < 12);
  assert.equal(guardRankDrop(cs, 'steam', null, after, true), false);
  assert.equal(guardRankDrop(cs, 'steam', before, 12, true), false, 'a miss within a grade costs nothing');
  assert.equal(guardRankDrop(cs, 'steam', before, after, false), false, 'a mere redraw never spends the skill');
  assert.equal(cs.rankGuard, undefined);
  const plain = score.finalize(structuredClone(cs));
  assert.equal(plain.rank, 'D');
  assert.equal(guardRankDrop(cs, 'steam', before, after, true), true);
  assert.equal(guardedRankValue(cs, after), 12, 'only the floor, no progress toward the next grade');
  const held = score.finalize(structuredClone(cs));
  assert.equal(held.rank, 'C');
  for (const key of ['total', 'gradeScore', 'rankScore', 'parts']) assert.deepEqual(held[key], plain[key], key);
  assert.equal(guardRankDrop(cs, 'steam', after, after, true), false, 'no double charge for one result');
  assert.equal(guardedRankValue(cs, after), 12);
  assert.equal(guardRankDrop(cs, 'steam', after, after - 1, true), false);
  assert.equal(guardedRankValue(cs, after - 1), after - 1);
  for (const step of ['pull','care1','care2']) {
    assert.equal(guardRankDrop(cs, step, 82.1, 81.9, true), true, step);
    assert.equal(guardedRankValue(cs, 81.9), 82, 'use the actual chapter threshold');
    assert.equal(guardRankDrop(cs, step, 81.9, 84, false), false);
    assert.equal(guardedRankValue(cs, 84), 84);
    assert.equal(guardRankDrop(cs, step, 84, 81.9, true), false, 'recovery does not grant another use');
    assert.equal(guardedRankValue(cs, 81.9), 81.9);
  }
  const next = { chapter: 2 };
  assert.equal(guardRankDrop(next, 'steam', 68, 67.9, true), true);
  assert.equal(guardedRankValue(next, 67.9), 68);
  next.failed = 'burnt';
  assert.equal(guardedRankValue(next, 0), 0, 'the skill cannot save a failed bowl');
});

test('care entering the scored steps after the draw does not drop the grade before any care action (#5958)', () => {
  const perfect = { score: 100 };
  const cs = { chapter: 2, mode: 'tournament', rankSteps: ['setup','mix','holes','heat','steam','pull'],
    waterResult: { zone: 'ideal', score: 100 }, holes: perfect, heat: { ...perfect, count: 3, timings: [{ phase: 'just', score: 100 }, { phase: 'just', score: 100 }, { phase: 'just', score: 100 }] },
    steam: { score: 100, unhitFraction: 1, hits: 0 }, pullDone: true, pull: { score: 100, pulls: 2 }, careHistory: [], care: null };
  const before = cumulativeRankScore(cs, {});
  assert.equal(rank.namespace.craftRankProgress(before, cumulativeRankFloors(cs)).grade, 'S');
  // 吸い出しまでの作業台と調整の作業台が分かれ、調整が後から採点対象に加わる進み方。
  assert.equal(guardCareStart(cs, before, 'care1'), true);
  cs.rankSteps = [...cs.rankSteps, 'care1', 'care2'];
  const atCareStart = cumulativeRankScore(cs, {});
  assert(atCareStart < before, 'the unoperated care steps diluting the score is the bug itself');
  assert.equal(guardedRankValue(cs, atCareStart), 88.5, 'the grade floor from before care is held while care is untouched');
  assert.equal(rank.namespace.craftRankProgress(guardedRankValue(cs, atCareStart), cumulativeRankFloors(cs)).grade, 'S');
  // 調整を実際に操作したら保護は終わり、その後は実点どおりに下がり得る。
  assert.equal(careOperated(cs, 'care1'), false);
  assert.equal(expireCareStartGuard(cs, false), false);
  assert.equal(guardedRankValue(cs, atCareStart), 88.5);
  cs.careHistory.push({ score: 40 });
  assert.equal(careOperated(cs, 'care2'), false, 'a later round is not operated by the first round');
  assert.equal(careOperated(cs, 'care1'), true);
  assert.equal(expireCareStartGuard(cs, careOperated(cs, 'care1')), true);
  assert.equal(guardedRankValue(cs, cumulativeRankScore(cs, {})), cumulativeRankScore(cs, {}));
  // 失敗した一台と、段の下限が無い点では保護を作らない。
  const failed = { chapter: 2, failed: 'burnt' };
  assert.equal(guardCareStart(failed, 93.8), false);
  assert.equal(failed.rankGuard, undefined);
  const low = { chapter: 2 };
  assert.equal(guardCareStart(low, 5), false);
  assert.equal(low.rankGuard, undefined);
});

test('misses can demote a cup mid-step and recovery is earned once', () => {
  const cs = { chapter: 1, rankSteps: ['setup','mix','holes','heat','steam','pull','care1','care2'],
    mixInfo: { regOk: true }, waterResult: { zone: 'ideal', score: 100 }, holes: { score: 42 } };
  const points = () => cumulativeRankScore(cs, {});
  const grade = () => rank.namespace.craftRankProgress(points(), cumulativeRankFloors(cs)).grade;
  const before = points();
  assert.equal(grade(), 'C');
  cs.steamLive = { progress: 0, hits: 1 };
  assert.equal(grade(), 'D');
  const afterHit = points();
  assert(afterHit < before);
  assert.equal(points(), afterHit);
  cs.steam = { score: 86, unhitFraction: .9, hits: 1 };
  delete cs.steamLive;
  assert.equal(grade(), 'C');

  for (const zone of ['low','high']) {
    cs.waterRankPreview = { zone, score: 80 };
    const outside = points();
    cs.waterRankPreview = { zone: 'ideal', score: 85 };
    assert(points() > outside);
  }
  delete cs.waterRankPreview;
  const beforeCoal = points();
  const raw = { phase: 'raw', score: 15 };
  cs.heatLive = { count: 3, timings: [raw], score: 5 };
  assert(points() < beforeCoal);
  cs.heatLive = { count: 3, timings: [raw, {phase:'just', score:100}, {phase:'just', score:100}], score: 72 };
  const withCoals = points();
  assert(withCoals > beforeCoal);
  cs.heat = cs.heatLive; delete cs.heatLive;
  assert.equal(points(), withCoals);
  cs.holeRankTally = { shallow: 1, tooClose: 1 };
  assert.equal(points(), withCoals, "timing counts do not deduct points a second time");
  delete cs.holeRankTally;
  for (const step of ['pull','care1','care2']) {
    const beforeDraw = points();
    cs.pullRankLive = { step, extra: 1 };
    assert(Math.abs((beforeDraw - points()) - 2.5 / .94) < .1);
    cs.pullRankLive.extra = 2;
    assert(Math.abs((beforeDraw - points()) - 5 / .94) < .1);
    delete cs.pullRankLive;
    const done = { score: 80, extraPulls: 2 };
    if (step === 'pull') { cs.pull = done; cs.pullDone = true; }
    else (cs.careHistory ??= []).push(done);
    const afterDraw = points();
    cs.pullRankLive = { step, extra: 2 };
    assert.equal(points(), afterDraw);
    delete cs.pullRankLive;
  }
});

test("heat timing and rainbow stops add small rank bonuses, and a third draw costs rank", () => {
  const cs = { rankSteps: ["heat", "pull"], heatLive: { count: 3, score: 33, timings: [{ phase: "pre", score: 99 }] } };
  const points = (pull = null) => cumulativeRankScore(cs, {}, pull && { step: "shisha", progress: 1, pull });
  const ordinary = points();
  cs.heatLive.timings[0].phase = "just";
  assert(points() > ordinary, "same heat score, greater gain for taking a coal at the cue");
  const draw = { score: 95, pulls: 2 };
  const unmarked = points(draw);
  draw.rankBonus = .2;
  const gold = points(draw);
  draw.rankBonus = .45;
  const rainbow = points(draw);
  assert(unmarked < gold && gold < rainbow);
  cs.pullRankLive = { step: "pull", pulls: 3, extra: 0 };
  const third = points(draw);
  assert(third < rainbow && rainbow - third < 1.2);
  cs.pull = { ...draw, pulls: 3 };
  cs.pullDone = true;
  delete cs.pullRankLive;
  assert.equal(points(), third);
});

test('every flavor can reach SSS after growth, with or without foil, and perfection starts at S', () => {
  const grade = cs => rank.namespace.craftRankProgress(cumulativeRankScore(cs, {}), CUMULATIVE_FLOORS).grade;
  for (const flavor of ['mint', 'lemon', 'new-single-flavor']) for (const skipped of [false, true]) {
    const perfect = { score: 100 };
    const cs = { rankSteps: ['setup','mix','holes','heat','steam','pull','care1','care2'], waterResult: perfect,
      mixInfo: { regOk: true, score: 25 }, mix: { [flavor]: 12 }, holes: skipped ? { skipped } : perfect,
      heat: perfect, steam: perfect, pull: perfect, pullDone: true, careHistory: [perfect, perfect] };
    assert.equal(grade(cs), 'S');
    cs.rankBoardNodes = 32;
    assert.equal(grade(cs), 'SS');
    const finish = () => score.finalize({ ...structuredClone(cs), chapter: 2, mode: 'tournament', stats: { craftQuality: 100 } });
    assert.equal(finish().rank, 'SS');
    assert.deepEqual(grantedAwards, ['craft_s', 'craft_ss']);
    cs.masteryAtStart = { [flavor]: 36 };
    assert.equal(grade(cs), 'SSS');
    assert.equal(finish().rank, 'SSS');
    assert.deepEqual(grantedAwards, ['craft_s', 'craft_ss', 'smoke_three_stars']);
    cs.heat = { score: 50 }; cs.pull = { score: 45 };
    assert(!['SS','SSS'].includes(grade(cs)));
  }
});

test('a partial draw and the final hit feed the same cumulative meter as their stored results', () => {
  const cs = { rankSteps: ['steam', 'pull'], steamLive: { hits: 1, progress: 1 } };
  const hit = { step: 'steam', progress: 1, score: 86 };
  const scoreAtHit = cumulativeRankScore(cs, {}, hit);
  delete cs.steamLive;
  cs.steam = { score: 86, hits: 1, unhitFraction: 1 };
  assert.equal(cumulativeRankScore(cs, {}), scoreAtHit);
  const draw = { step: 'shisha', pull: { score: 90 }, progress: .5 };
  assert(cumulativeRankScore(cs, {}, draw) > scoreAtHit);
  cs.pullRankLive = { step: 'pull', extra: 1 };
  const lastDraw = cumulativeRankScore(cs, {}, { ...draw, progress: 1 });
  delete cs.pullRankLive;
  cs.pullDone = true;
  cs.pull = { score: 90, extraPulls: 1 };
  assert.equal(cumulativeRankScore(cs, {}), lastDraw);
});

test('steam rank grows with survival, greets clears and grazes immediately, and still penalizes a hit', () => {
  const cs = { rankSteps: ['heat', 'steam'], heat: { score: 85 }, steamLive: { hits: 0, progress: .4 } };
  const points = (score = 100) => cumulativeRankScore(cs, {}, { step: 'steam', score });
  const survival = points();
  cs.steamLive.grazes = 1;
  const graze = points();
  cs.steamLive.bulletsCleared = 2;
  const clear = points();
  assert(survival < graze && graze < clear);
  cs.steamLive.progress = .5;
  const later = points();
  assert(later > clear);
  cs.steamLive.hits = 1;
  assert(points(86) < later);
  cs.steam = { score: 86, hits: 1, unhitFraction: .5, grazes: 1, bulletsCleared: 2 };
  cs.steamLive.elapsed = 1;
  const active = points(86);
  delete cs.steamLive;
  assert.equal(cumulativeRankScore(cs, {}), active);
  cs.steam.bulletsCleared = 100;
  const capped = cumulativeRankScore(cs, {});
  cs.steam.bulletsCleared *= 2;
  assert.equal(cumulativeRankScore(cs, {}), capped);
});

test('climbing rank starts unmeasured and opens one grade per finished step, with live progress between steps', () => {
  const steps = ['setup', 'mix', 'pack', 'holes', 'place', 'heat', 'steam', 'pull', 'care1', 'care2'];
  const liveScore = (cs, live) => score.climbingCraftScore(cs, steps, floors, live);
  const grade = cs => snapshot(liveScore(cs)).grade;
  assert.equal(liveScore({}), null);
  assert.equal(score.climbingCraftScore({ mixInfo: { score: 99 } }, ['mix']), null);
  assert.equal(liveScore({ heat: { score: NaN } }), null);
  // 全部満点の一台は、初手の途中からDと進捗を出し、工程ごとに1段ずつ上がる。
  const cs = {};
  assert.equal(liveScore(cs, { step: 'holes', score: 100, progress: .25 }), 12.5);
  assert.equal(liveScore(cs, { step: 'holes', score: 100, progress: .5 }), 25);
  const seen = [];
  cs.holes = { score: 100 }; seen.push(grade(cs));
  cs.heat = { score: 100 }; seen.push(grade(cs));
  // 蒸らしの最中は、当たっていない時間の分だけ上限がじわじわ上がる
  const during = [0, .25, .5, .75, .99].map(progress => liveScore(cs, { step: 'steam', score: 100, progress }));
  for (let i = 1; i < during.length; i++) assert(during[i] > during[i - 1], `steam progress must raise the climb ${JSON.stringify(during)}`);
  cs.steam = { score: 100 }; seen.push(grade(cs));
  cs.stats = { craftQuality: 100 }; cs.pullDone = true; seen.push(grade(cs));
  cs.careHistory = [{ score: 100 }]; seen.push(grade(cs));
  const before = JSON.stringify(cs);
  cs.careHistory.push({ score: 100 }); seen.push(grade(cs));
  assert.deepEqual(seen, ['C', 'B', 'A', 'S', 'SS', 'SSS']);
  assert.notEqual(JSON.stringify(cs), before);
  // 出来が平均70の一台は、Bで止まる（上限ではなく平均で抑えられる）。蒸らしで当たらなくても平均より上には行かない
  const middling = { holes: { score: 70 }, heat: { score: 70 } };
  assert.equal(liveScore(middling, { step: 'steam', score: 100, progress: 1 }), 70);
  assert(liveScore(middling, { step: 'steam', score: 86, progress: .75 }) < liveScore(middling, { step: 'steam', score: 100, progress: .75 }));
  // 全工程を終えたら、最終の総合（ボーナス前）と一致する（蒸らしは採点の平均には入らない）
  const full = { holes: { score: 90 }, heat: { score: 80 }, steam: { score: 30 }, pullDone: true, stats: { craftQuality: 100 }, careHistory: [{ score: 70 }, { score: 60 }] };
  assert.equal(score.climbingCraftScore(full, steps), score.finalize(structuredClone({ ...full, chapter: 2, mode: 'rehearsal' })).total);
  // 調整なしの台は完成時の採点まで段階の上限を保つ
  const noCare = steps.filter(id => !id.startsWith('care'));
  assert.equal(score.climbingCraftScore({ holes: { score: 90 }, heat: { score: 90 }, steam: {}, pullDone: true, stats: { craftQuality: 90 } }, noCare), 90);
  assert.equal(snapshot(score.climbingCraftScore({ heat: { score: 100 } }, ["heat"])).grade, "C");
  assert.equal(grade({ waterResult: { score: 100 }, holes: { score: 100 } }), "C");
  // 穴あけの重みが .30 に上がった分、水・穴が満点なら炭0点でも B 帯に入る（FB の重み再配分）。
  assert.equal(grade({ waterResult: { score: 100 }, holes: { score: 100 }, heat: { score: 0 } }), "B");
  // 調整の重みが各 .05 に下がったため（FB）、調整1回目0点でも穴・炭・完成品が満点なら登り表示は SS 帯まで届く。
  assert.equal(grade({ holes: { score: 100 }, heat: { score: 100 }, steam: {}, pullDone: true,
    stats: { craftQuality: 100 }, careHistory: [{ score: 0 }] }), "SS");
});

test('steam uses the remaining stage score through the result card and hands off to measured shisha', () => {
  const steps = ['holes', 'heat', 'steam', 'pull', 'care1', 'care2'];
  const cs = { holes: { score: 95 }, heat: { score: 95 } };
  const reading = (steamScore, progress) => score.climbingCraftScore(cs, steps, floors, { step: 'steam', score: steamScore, progress });
  assert(reading(100, .75) > reading(100, .5));
  assert(reading(100, .75) > reading(86, .75));
  assert(reading(86, .75) > reading(72, .75));
  assert.equal(reading(86, 1), score.climbingCraftScore({ ...cs, steam: { score: 86 } }, steps, floors));
  const served = { ...cs, pullDone: true, stats: { craftQuality: 88 } };
  assert.equal(score.climbingCraftScore({ ...served, steam: { score: 86 } }, steps, floors), score.climbingCraftScore({ ...served, steam: { score: 100 } }, steps, floors));
  assert.deepEqual(cs, { holes: { score: 95 }, heat: { score: 95 } });
});

test('final totals, parts, bonus and ranks match the redesigned scoring formula (FB)', () => {
  for (const chapter of [1, 2]) for (const mode of ['tournament', 'rehearsal']) for (const skipped of [false, true]) for (const n of [0, 49.9, 65, 90, 95, 98, 100]) {
    const cs = { chapter, mode, holes: { score: n, skipped }, heat: { score: 80 }, stats: { craftQuality: 96 }, careHistory: [{ score: 70 }, { score: 100 }] };
    const next = score.finalize(structuredClone(cs));
    assert.equal(next.total, previousTotal(cs));
    assert.equal(next.rank, fbRank(cs, next.gradeScore));
    assert.deepEqual(JSON.parse(JSON.stringify(next.parts)), {
      ...(skipped ? {} : { holes: n }), heat: 80, shisha: 96, care1: 70, care2: 100,
    });
    assert.equal(next.bonusNotes.length, 0);
  }
});

test('measured water contributes to the final result without penalizing a missing measurement', () => {
  const cs = { chapter: 2, holes: { score: 90 }, heat: { score: 90 }, stats: { craftQuality: 90 },
    careHistory: [{ score: 90 }, { score: 90 }] };
  assert.equal(score.finalize(structuredClone(cs)).total, 90);
  const shallow = score.finalize({ ...structuredClone(cs), waterResult: { score: 0 } });
  assert.equal(shallow.parts.water, 0);
  assert.equal(shallow.total, 72); // 水入れの重み .20（FB）: (0×.20 + 90×.80) / 1.00
  const precise = score.finalize({ ...structuredClone(cs), waterResult: { score: 100 } });
  assert.equal(precise.parts.water, 100);
  assert.equal(precise.total, 92); // (100×.20 + 90×.80) / 1.00
});

test('final bonus and cap stay separate from the provisional average', () => {
  values.state.rehearsal = 'great';
  values.state.flags._last_night = 'practice';
  const cs = { chapter: 1, mode: 'rehearsal', pullDone: true, holes: { score: 98 }, heat: { score: 98 }, stats: { craftQuality: 98 }, careHistory: [{ score: 98 }, { score: 98 }] };
  assert.equal(score.provisionalCraftScore(cs), 98);
  assert.equal(score.finalize(cs).total, 100);
  assert.equal(cs.rank, 'S');
  assert.equal(snapshot(cs.total).grade, 'SSS');
  assert.equal(cs.bonusNotes.length, 2);
  delete values.state.rehearsal;
  delete values.state.flags._last_night;
});


test('regulation distributes the same care budget across one, two or three adjustments', () => {
  const ranks = [];
  for (const chapter of [1, 2, 3, 4]) {
    const tournamentFormat = format.namespace.formatForChapter(chapter);
    const keys = Array.from({ length: tournamentFormat.rounds }, (_, i) => 'care' + (i + 1));
    const cs = { chapter, tournamentFormat, mode: 'tournament', pullDone: true,
      rankSteps: ['water', 'holes', 'heat', 'steam', 'pull', ...keys],
      waterResult: { score: 100 }, holes: { score: 100 }, heat: { score: 100 }, steam: { score: 100 },
      pull: { score: 100 }, stats: { craftQuality: 100 },
      careHistory: keys.map(() => ({ score: 70, extraPulls: 1 })) };
    const weight = score.scoreWeights(cs);
    assert.deepEqual(Object.keys(weight).filter(key => key.startsWith('care')), keys);
    assert.equal(score.finalize(cs).gradeScore, 97);
    assert.deepEqual(Object.keys(cs.parts).filter(key => key.startsWith('care')), keys);
    ranks.push(cs.rankScore);
    const lastKey = keys.at(-1);
    assert(cumulativeRankWindow(cs, {}, lastKey));
    const partial = structuredClone(cs);
    partial.careHistory.pop();
    assert.equal(cumulativeRankScore(partial, {}, { step: lastKey, score: 70, progress: 1 }),
      cumulativeRankScore({ ...partial, careHistory: [...partial.careHistory, { score: 70 }] }, {}));
    assert(score.finalize(partial).gradeScore < 97);
    assert.match(score.craftGrade(97, { [lastKey]: 79 }).gradeNote, new RegExp('調整' + keys.length + '回目'));
  }
  assert.equal(new Set(ranks).size, 1, 'the same care quality and extra draws yield the same cumulative score');
});
