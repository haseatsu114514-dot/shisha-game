// 無料・有料の交流★5、ロードの復旧、再精算でも人物の技は一度だけ。
// 実 stats / growth / state を使う。VN・DOM は使わない（通常プレイや画面の目視とは別）。
import assert from 'node:assert/strict';
globalThis.document = { addEventListener() {} };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const core = await import('../js/core/state.js');
const stats = await import('../js/core/stats.js');
const { CONSUMABLES, useConsumable } = await import('../js/core/consumables.js');
const growth = await import('../js/core/growth.js');
const { CHAR_TYPE } = await import('../js/core/growth-board-data.js');
const { personalSkill } = await import('../js/core/level-skills.js');
const MAX = stats.AFFINITY_RANK_PTS[5];
function fresh() { core.newGame(); core.state.phase = 'daily'; growth.ensureGrowth(); return core.state; }
const fires = s => ({ ...s.growth.hidane });

// ガムは対面で増えた分だけ。初対面の保証・LIME・♥5・恋人の絆には使わない。
for (const [id, bonus] of [['heart_gum', 10], ['triple_gum', 20]]) {
  const s = fresh();
  s.ramuneStock = { [id]: 1, chai: 1 };
  assert(useConsumable(CONSUMABLES.find(item => item.id === id)));
  assert(useConsumable(CONSUMABLES.find(item => item.id === 'chai')));
  s.affinity.adam = MAX;
  s.lovers = ['samechan'];
  stats.gainAffinity('adam', 12);
  stats.gainAffinity('naru', 12, { firstMeeting: true });
  stats.gainAffinity('naru', 12, { source: 'lime' });
  stats.gainAffinity('naru', 12, { remote: true });
  stats.gainAffinity('naru', 12, { dialogueEnd: AbortSignal.abort() });
  stats.gainAffinity('naru', 0);
  const restore = stats.privateBondScope();
  try { stats.gainAffinity('samechan', 12); } finally { restore(); }
  assert.deepEqual(s.consumableEffects.gum, { bonus, remaining: 2 });
  s.met.minto = true;
  s.affinity.minto = 9;
  s.affinityCarry.minto = 0.5;
  core.save(); assert(core.load());
  const visit = core.state;
  assert.deepEqual(visit.consumableEffects.gum, { bonus, remaining: 2 });
  await stats.paidAction(() => {
    // 同じ交流の会話と来店の報酬。計12 × 0.85で通常は+10。
    stats.gainAffinity('minto', 6, { dialogueEnd: new AbortController().signal });
    stats.gainAffinity('minto', 6);
    assert.equal(stats.gainAffinity('tsumugi', 12), 10, '別の相手には適用しない');
  });
  assert.equal(visit.affinity.minto, 9 + (bonus === 10 ? 11 : 12));
  assert(Math.abs(visit.affinityCarry.minto - (0.5 + (bonus === 10 ? 0.22 : 0.24))) < 1e-9);
  assert.deepEqual(visit.consumableEffects, { gum: { bonus, remaining: 1 }, chai: { bonus: 10, remaining: 2 } });
  core.save(); assert(core.load());
  assert.equal(stats.gainAffinity('minto', 12), bonus === 10 ? 11 : 12, 'ロード後も残り1回を適用する');
  assert.deepEqual(core.state.consumableEffects, { chai: { bonus: 10, remaining: 2 } });
  core.state.affinityCarry.minto = 0;
  assert.equal(stats.gainAffinity('minto', 12), 10, '3回目の交流は通常どおり');
}

// 無料LIMEで♥5。経験値を付けずにその場で習得。保存・LOAD・再精算で重ならない。
{
  const s = fresh(); s.affinity.naru = MAX - 1;
  const before = fires(s);
  for (let i = 0; i < 3; i++) stats.gainAffinity('naru', 2, { source: 'lime', onGain() {} });
  assert.equal(stats.affinityLevel('naru'), 5);
  assert.equal(s.growth.xp, 0, 'LIMEの♥5は経験値にしない（SPEC 1.1）');
  assert(s.growth.learned.includes(personalSkill("naru").id));
  assert(!s.growth.gifted.naru, 'LIMEの♥5ではその場で贈り物を渡さない');
  core.save(); assert(core.load());
  growth.settleGrowth();
  const g = core.state.growth;
  assert.equal(g.xp, 0, '精算でも経験値は付けない');
  assert.deepEqual(fires(core.state), before);
  assert.equal(g.learned.filter(id => id === personalSkill('naru').id).length, 1);
  const once = fires(core.state);
  growth.settleGrowth(); core.save(); assert(core.load()); growth.settleGrowth();
  assert.deepEqual(fires(core.state), once, '再精算・LOADで二重に渡さない');
}

// 以前の保存で♥5のまま受け取っていない人（恋人を含む）。CHAR_TYPE に無い人と、盤が無効な時は対象外。
{
  const s = fresh(); s.affinity.adam = MAX; s.lovers = ['samechan'];
  for (const id of ['sumi', 'tsumugi', 'noor']) s.affinity[id] = MAX;
  const ids = Object.keys(CHAR_TYPE).filter(id => stats.affinityLevel(id) >= 5);
  assert(ids.includes('adam') && ids.includes('samechan'), `fixture: ${ids}`);
  for (const id of ['sumi', 'tsumugi', 'noor']) assert(ids.includes(id), id);
  growth.setGrowthPreview(false); assert.equal(growth.settleGrowth(), null); assert.equal(s.growth.earned, 0);
  growth.setGrowthPreview(true); growth.settleGrowth();
  for (const id of ids) {
    const lesson = personalSkill(id);
    if (lesson) assert(s.growth.learned.includes(lesson.id), id);
    else assert.equal(id, "sumi");
  }
  assert(!s.growth.nodes.includes("M-S1"), "スミさんの技はレベルで覚える");
  assert.equal(s.growth.earned, 0);
  fresh(); growth.settleGrowth();
  assert.deepEqual(core.state.growth.gifted, {}, '別のセーブ（新規）には引き継がない');
}

// 自由行動で♥5になった時は、その場で渡した分を夜に重ねない。
{
  const s = fresh(); s.affinity.naru = MAX - 1;
  await stats.paidAction(() => { stats.gainAffinity('naru', 4); stats.addStamina(-10); return true; }, { exp: { key: 'naru', person: 'naru' } });
  assert.equal(stats.affinityLevel('naru'), 5);
  assert.equal(s.growth.learned.filter(id => id === personalSkill('naru').id).length, 1, '自由行動でも即時習得');
  const once = fires(s);
  growth.settleGrowth();
  assert.deepEqual(fires(s), once, '夜の精算で重ねない');
}

console.log('affection regressions: free ♥5 gift recovery / no EXP / no duplicate gifts across settle, SAVE/LOAD and paid visits: PASS');
