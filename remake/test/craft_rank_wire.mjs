import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const context = vm.createContext({});
const values = {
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
const { cumulativeRankScore, CUMULATIVE_FLOORS, cumulativeRankFloors } = await import('../js/craft/cumulative-rank.js');
const cumulative = new vm.SyntheticModule(['cumulativeRankScore','cumulativeRankFloors'], function () {
  this.setExport('cumulativeRankScore', cumulativeRankScore);
  this.setExport('cumulativeRankFloors', cumulativeRankFloors);
}, { context });
const score = (await load(read('score'), { './common.js': common, './rank-hud.js': rank, './cumulative-rank.js': cumulative })).namespace;
// Independent reference of the pre-wiring final formula, including skipped foil.
function previousTotal(cs) {
  const w = cs.holes.skipped
    ? (cs.chapter === 1 && cs.mode === 'tournament' ? [0, .2, .4, .2, .2] : [0, .2, .2, .2, .2])
    : [.2, .2, .2, .2, .2];
  const parts = [cs.holes.score, cs.heat.score, cs.stats.craftQuality, cs.careHistory[0].score, cs.careHistory[1].score];
  const sum = w.reduce((a, b) => a + b, 0);
  return Math.round(parts.reduce((total, part, i) => total + part * (w[i] / sum), 0) * 10) / 10;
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
  assert.equal(score.provisionalCraftScore(cs), 70);
  cs.pullDone = true;
  const before = JSON.stringify(cs);
  assert.equal(score.provisionalCraftScore(cs), 77.5);
  assert.equal(JSON.stringify(cs), before);
  const skipped = { ...cs, holes: { skipped: true, score: 0 }, mode: 'tournament', chapter: 1 };
  assert.equal(score.provisionalCraftScore(skipped), 82.5);
  assert.equal(score.provisionalCraftScore({ holes: { score: NaN }, heat: { score: Infinity } }), null);
});

test('first chapter keeps a high A eligible to win below its S floor', () => {
  const first = cumulativeRankFloors({ chapter: 1 });
  assert.equal(rank.namespace.craftRankProgress(85.4, first).grade, 'B');
  assert.equal(rank.namespace.craftRankProgress(85.5, first).grade, 'A');
  assert.equal(rank.namespace.craftRankProgress(90.3, first).grade, 'A');
  assert.equal(rank.namespace.craftRankProgress(90.4, first).grade, 'S');
  assert.equal(rank.namespace.craftRankProgress(90.3, cumulativeRankFloors({ chapter: 2 })).grade, 'S');
});

test('one cup earns points from D, including a partial steam, and keeps its grade at judging', () => {
  const cs = { chapter: 2, mode: 'tournament', rankSteps: ['setup','mix','holes','heat','steam','pull','care1','care2'],
    stats: { craftQuality: 100 }, masteryAtStart: {}, mix: { mint: 12 }, careHistory: [] };
  const points = () => cumulativeRankScore(cs, {});
  const seen = [points()];
  for (const field of ['waterResult','mixInfo','holes','heat']) {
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
    cs.masteryAtStart = { [flavor]: 36 };
    assert.equal(grade(cs), 'SSS');
    cs.heat = { score: 50 }; cs.pull = { score: 45 };
    assert(!['SS','SSS'].includes(grade(cs)));
  }
});

test('final totals, parts, bonus and D–S ranks match the unchanged scoring formula', () => {
  for (const chapter of [1, 2]) for (const mode of ['tournament', 'rehearsal']) for (const skipped of [false, true]) for (const n of [0, 49.9, 65, 90, 95, 98, 100]) {
    const cs = { chapter, mode, holes: { score: n, skipped }, heat: { score: 80 }, stats: { craftQuality: 96 }, careHistory: [{ score: 70 }, { score: 100 }] };
    const next = score.finalize(structuredClone(cs));
    assert.equal(next.total, previousTotal(cs));
    assert.equal(next.rank, oldGrade(next.total));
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
  assert.equal(shallow.total, 85.7);
  const precise = score.finalize({ ...structuredClone(cs), waterResult: { score: 100 } });
  assert.equal(precise.parts.water, 100);
  assert.equal(precise.total, 90.5);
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
