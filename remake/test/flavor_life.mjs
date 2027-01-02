import assert from 'node:assert/strict';
import {ensureFlavorLife,burnFlavorLeaf,flavorLeafStages} from '../js/craft/flavor-life.js';
const cs={},leaf=ensureFlavorLife(cs);
assert.deepEqual(flavorLeafStages(leaf),['red','red','red','red','red']);
burnFlavorLeaf(leaf);
assert.deepEqual(flavorLeafStages(leaf),['brown','red','red','red','red']);
burnFlavorLeaf(leaf);
assert.deepEqual(flavorLeafStages(leaf),['black','red','red','red','red']);
burnFlavorLeaf(leaf);
assert.deepEqual(flavorLeafStages(leaf),['gone','red','red','red','red']);
assert.equal(leaf.hp,4);
burnFlavorLeaf(leaf);
assert.deepEqual(flavorLeafStages(leaf),['gone','brown','red','red','red']);
for(let i=5;i<=13;i++){
  burnFlavorLeaf(leaf);
  const stages=flavorLeafStages(leaf);
  assert.equal(stages.filter(s=>s==='red').length,leaf.hp,'red count must match the remaining usable leaves');
  assert(stages.filter(s=>s==='brown'||s==='black').length<=1,'only one leaf may deteriorate at once');
}
assert.deepEqual(flavorLeafStages(leaf),['gone','gone','gone','gone','brown']);
assert.equal(leaf.hp,0,'last red turning brown ends the flavor life');
const before={...leaf}; burnFlavorLeaf(leaf); assert.deepEqual(leaf,before,'no damage after red leaves run out');
assert.equal(ensureFlavorLife(cs),leaf,'same life state is carried into the next stage');
console.log('PASS: five red leaves, one-at-a-time red→brown→black→gone, untouched reserve, last red runs out after 13 damage steps, and shared state');

// ---- #1106: ダメージ蓄積・体力合成・長時間蒸らし・帯の縮み ----
import {applyLeafDamage,leafDamageRatio,flavorMixLife,steamDamageMult,leafDamagePerPull,LEAF_FAIL_STEPS,LEAF_DAMAGE} from '../js/craft/flavor-life.js';
import {temperatureBands} from '../js/craft/temperature-model.js';
import {leafHpPercent,versusSteamedLeaf} from '../js/craft/flavor-life.js';
import {steamPresets,steamSecondsOf} from '../js/craft/steam-time.js';

{
  const cup = { practiceKind: "versus" };
  const initial = ensureFlavorLife(cup);
  const original = structuredClone(initial);
  assert.deepEqual(steamPresets(cup), [3, 5, 8]);
  for (const [seconds, allowed] of [[180, 180], [300, 300], [480, 480], [490, 480], [540, 480], [600, 480]]) {
    const selection = { ...cup, steamSeconds: seconds };
    assert.equal(steamSecondsOf(selection), allowed);
    const forecast = versusSteamedLeaf(selection);
    assert.equal(forecast.dmg, 0);
    assert.equal(leafHpPercent(forecast), 100);
    assert.deepEqual(initial, original, "changing the timer never spends leaf HP");
  }
  applyLeafDamage(initial, 12.99);
  assert.equal(leafHpPercent(initial), 1);
  applyLeafDamage(initial, 1);
  assert.equal(leafHpPercent(initial), 0);
}

// amount=1 は従来の1段階ずつと同じ。13回で赤が尽きて失敗域に達する。
{
  const c={},l=ensureFlavorLife(c);
  for(let i=0;i<LEAF_FAIL_STEPS;i++) applyLeafDamage(l,1);
  assert.equal(l.hp,0,'amount=1 fails after exactly LEAF_FAIL_STEPS over-pulls (same as legacy)');
  assert.deepEqual(flavorLeafStages(l),['gone','gone','gone','gone','brown']);
}
// 端数ダメージ：1.0たまるまで段階は進まない。体力の高い配合（amount<1）は傷みにくい。
{
  const c={},l=ensureFlavorLife(c);
  applyLeafDamage(l,0.5); assert.equal(l.steps,0,'half a point does not advance a stage yet');
  assert.equal(l.hp,5,'no leaf lost before one full point');
  applyLeafDamage(l,0.5); assert.equal(l.steps,1,'two halves advance exactly one stage');
  assert.equal(l.hp,4);
}
// 大きなダメージは一度に複数段階進む（脆い配合・長時間蒸らしの合わせ技）。
{
  const c={},l=ensureFlavorLife(c);
  applyLeafDamage(l,3); assert.equal(l.steps,3,'amount=3 advances three stages at once');
}
// leafDamageRatio は 0〜1。帯の縮みの強さに使う。
{
  const c={},l=ensureFlavorLife(c);
  assert.equal(leafDamageRatio(l),0,'fresh leaf has zero damage ratio');
  l.dmg=LEAF_FAIL_STEPS/2; assert(Math.abs(leafDamageRatio(l)-0.5)<1e-9,'half damage ~ 0.5 ratio');
  l.dmg=LEAF_FAIL_STEPS*2; assert.equal(leafDamageRatio(l),1,'ratio is clamped at 1');
}
// 体力（mix_life）はグラム比で合成。未設定は既定1.0。
{
  const catalog={soft:{heat_tolerance:1,mix_life:0.8},hard:{heat_tolerance:1,mix_life:1.2},plain:{heat_tolerance:1}};
  assert(Math.abs(flavorMixLife({mix:{soft:10,hard:10}},catalog)-1.0)<1e-9,'equal grams of 0.8 and 1.2 average to 1.0');
  assert(Math.abs(flavorMixLife({mix:{soft:30,hard:10}},catalog)-0.9)<1e-9,'gram-weighted: 3:1 of 0.8/1.2 = 0.9');
  assert.equal(flavorMixLife({mix:{plain:10}},catalog),LEAF_DAMAGE.mixLifeDefault,'unset flavor uses the default (unchanged difficulty)');
  assert.equal(flavorMixLife({mix:{}},catalog),LEAF_DAMAGE.mixLifeDefault,'empty mix uses the default');
}
// 長時間蒸らし：8分以下は1.0、10分で最大、間は線形。
{
  assert.equal(steamDamageMult({steamSeconds:300}),1,'5min steam: no extra damage');
  assert.equal(steamDamageMult({steamSeconds:480}),1,'8min steam: still no extra damage');
  assert.equal(steamDamageMult({steamSeconds:600}),LEAF_DAMAGE.longSteamMult,'10min steam: full multiplier');
  const nine=steamDamageMult({steamSeconds:540});
  assert(nine>1&&nine<LEAF_DAMAGE.longSteamMult,'9min steam sits between 8 and 10 min');
}
// 1回のダメージ量は蒸らし等で決まる。耐久度はダメージ量ではなく開始枚数（容量）で効く（#5747・二重定義の回避）。
{
  const catalog={soft:{heat_tolerance:1,mix_life:0.8},plain:{heat_tolerance:1}};
  assert.equal(leafDamagePerPull({mix:{plain:10},steamSeconds:300},catalog),LEAF_DAMAGE.perOverPull,'default flavor + normal steam = base damage');
  const hot=leafDamagePerPull({mix:{soft:10},steamSeconds:600},catalog);
  assert(Math.abs(hot-LEAF_DAMAGE.perOverPull*LEAF_DAMAGE.longSteamMult)<1e-9,'long steam stacks; mix_life no longer divides damage');
  assert.equal(leafDamagePerPull({mix:{soft:10},steamSeconds:300},catalog),LEAF_DAMAGE.perOverPull,'fragile flavor takes the same per-pull damage (its weakness is fewer leaves)');
}
// 適温帯はダメージで細くなる。中心は動かず、幅だけが damageScale 倍に縮む。
{
  const catalog={a:{heat_tolerance:1}};
  const fresh=temperatureBands({mix:{a:10},leaf:{dmg:0}},catalog);
  const hurt=temperatureBands({mix:{a:10},leaf:{dmg:LEAF_FAIL_STEPS/2}},catalog);
  assert(Math.abs(fresh.center-hurt.center)<1e-12,'damage never moves the center');
  const freshWidth=fresh.ideal[1]-fresh.ideal[0],hurtWidth=hurt.ideal[1]-hurt.ideal[0];
  const expected=1-LEAF_DAMAGE.bandNarrow*0.5;
  assert(Math.abs(hurtWidth/freshWidth-expected)<1e-9,'ideal band narrows by damageScale');
  assert(Math.abs((hurt.optimal[1]-hurt.optimal[0])/(fresh.optimal[1]-fresh.optimal[0])-expected)<1e-9,'optimal band narrows by the same scale');
  assert.equal(fresh.damageScale,1,'fresh leaf keeps full width');
  assert(hurt.damageScale<1&&hurt.damageScale>0,'damaged leaf exposes a narrower damageScale');
}
console.log('PASS: #1106 accumulation, gram-ratio life, long-steam multiplier, and band narrowing');

// #5193 試遊では、長く蒸らした負担を含めても一台の量が増えるほど焦げにくい。
// 基準ダメージ（perOverPull）は #5747 で 13/16 倍に較正し直したため、期待値は基準値から導く。
import {leafProperties} from '../js/astra/leaf-properties.js';
import {leafSteamTarget} from '../js/astra/leaf-heat.js';
assert.deepEqual([12, 16, 20].map(leafSteamTarget), [300, 450, 600]);
let previous = Infinity;
for (let grams = 12; grams <= 20; grams++) {
  const batch = { steamSeconds: leafSteamTarget(grams) };
  const leaves = ensureFlavorLife(batch);
  leaves.durability = leafProperties.lifeScale(grams);
  applyLeafDamage(leaves, leafDamagePerPull(batch, {}));
  assert(leaves.dmg < previous);
  assert.equal(leaves.hp, 5, 'one standard pull stays below one full stage at the #5747 base damage');
  previous = leaves.dmg;
  applyLeafDamage(ensureFlavorLife(batch), 1);
  assert(Math.abs(leaves.dmg - previous - 1 / leaves.durability) < 1e-10);
}
assert(Math.abs(previous - LEAF_DAMAGE.perOverPull * LEAF_DAMAGE.longSteamMult / leafProperties.lifeScale(20)) < 1e-10);

// ---- #5747: 耐久度 → 開始枚数（0.5刻み）・容量・半葉・分布 ----
import fs from 'node:fs';
import {DB} from '../js/core/data.js';
import {leafCountFromLife,leafSizesForCount,leafCapacityForSizes,mixLeafCount,applyLeafCapacity,leafKeepBonus,LEAF_MAX,restoreLeafForInsurance} from '../js/craft/flavor-life.js';
const realFlavors = JSON.parse(fs.readFileSync(new URL('../../data/flavors.json', import.meta.url))).flavors;
DB.flavorById = Object.fromEntries(realFlavors.map(f => [f.id, f]));

// 換算表: 弱い≈3〜3.5、中間≈4、強い≈4.5〜5（オーナー目安）。
for (const [life, count] of [[0.80, 3], [0.85, 3.5], [0.90, 3.5], [0.95, 4], [1.00, 4], [1.05, 4.5], [1.10, 4.5], [1.15, 5], [1.20, 5]]) {
  assert.equal(leafCountFromLife(life), count, `life ${life} -> ${count} leaves`);
}
assert.equal(leafCountFromLife(undefined), 4, 'unset life defaults to the standard 4 leaves');
assert.equal(leafCountFromLife(0.5), 3, 'count is clamped at 3');
assert.equal(leafCountFromLife(1.5), 5, 'count is clamped at 5');
// 容量 = 3N-2。半葉は最初に傷む側、最後の葉は必ず通常葉。
for (const [count, capacity] of [[3, 7], [3.5, 8.5], [4, 10], [4.5, 11.5], [5, 13]]) {
  assert.equal(leafCapacityForSizes(leafSizesForCount(count)), capacity, `capacity for ${count} leaves`);
}
assert.deepEqual(leafSizesForCount(3.5), [0.5, 1, 1, 1]);
assert.deepEqual(leafSizesForCount(4.5), [0.5, 1, 1, 1, 1]);
assert.deepEqual(leafSizesForCount(5), [1, 1, 1, 1, 1]);
// 大会の保険は配合の容量を変えずに、最後の赤い葉だけを戻す。
for (const count of [3, 3.5, 4, 4.5, 5]) {
  const sizes = leafSizesForCount(count);
  const capacity = leafCapacityForSizes(sizes);
  const l = { sizes, capacity, startCount: count };
  applyLeafDamage(l, capacity + 0.25);
  assert.equal(l.hp, 0);
  restoreLeafForInsurance(l);
  assert.deepEqual([l.hp, l.burn, l.steps], [1, 0, (sizes.length - 1) * 3]);
  assert.deepEqual(flavorLeafStages(l).filter(stage => stage !== 'gone'), ['red']);
  assert.equal(l.capacity, capacity);
  assert.equal(l.dmg, capacity - LEAF_DAMAGE.perOverPull);
  applyLeafDamage(l, LEAF_DAMAGE.perOverPull);
  assert.equal(l.hp, 0, `next standard over-pull exhausts the restored leaf for ${count} leaves`);
}
// 実データの分布: 全113件に mix_life が付き、枚数が目で分かるほど散らばる（最頻は4）。
{
  const dist = {};
  for (const f of realFlavors) {
    assert(Number.isFinite(f.mix_life) && f.mix_life > 0, `${f.id} has an explicit mix_life`);
    const n = mixLeafCount({ mix: { [f.id]: 12 } });
    dist[n] = (dist[n] || 0) + 1;
  }
  assert.deepEqual(dist, { '3': 7, '3.5': 21, '4': 47, '4.5': 23, '5': 15 }, 'leaf-count distribution across all flavors');
}
// 配合への適用: 最弱級（0.80）は3枚・容量7で、過吸い9回で尽きる。最強級（1.20）は5枚・容量13で16回。
{
  const weak = { mix: { absal_earlgrey: 12 } };
  const wl = ensureFlavorLife(weak);
  assert.equal(wl.startCount, 3); assert.equal(wl.capacity, 7); assert.equal(wl.hp, 3);
  for (let i = 0; i < 8; i++) applyLeafDamage(wl, LEAF_DAMAGE.perOverPull);
  assert(wl.hp > 0, 'weakest mix survives 8 over-pulls');
  applyLeafDamage(wl, LEAF_DAMAGE.perOverPull);
  assert.equal(wl.hp, 0, 'weakest mix fails on the 9th over-pull');
  const strong = { mix: { espresso: 12 } };
  const sl = ensureFlavorLife(strong);
  assert.equal(sl.startCount, 5); assert.equal(sl.capacity, 13);
  for (let i = 0; i < 15; i++) applyLeafDamage(sl, LEAF_DAMAGE.perOverPull);
  assert(sl.hp > 0, 'strongest mix survives 15 over-pulls');
  applyLeafDamage(sl, LEAF_DAMAGE.perOverPull);
  assert.equal(sl.hp, 0, 'strongest mix fails on the 16th over-pull');
  // 標準4枚は13回で尽きる（従来のペース）。
  const mid = { mix: { vanilla: 12 } };
  const ml = ensureFlavorLife(mid);
  assert.equal(ml.startCount, 3.5, 'vanilla (0.94) starts at 3.5 leaves');
  const standard = { mix: { orange: 12 } };
  const cl = ensureFlavorLife(standard);
  assert.equal(cl.startCount, 4); assert.equal(cl.capacity, 10);
  for (let i = 0; i < 12; i++) applyLeafDamage(cl, LEAF_DAMAGE.perOverPull);
  assert(cl.hp > 0); applyLeafDamage(cl, LEAF_DAMAGE.perOverPull);
  assert.equal(cl.hp, 0, 'standard 4-leaf mix fails on the 13th over-pull, like the legacy 5-leaf pace');
}
// 半葉の進み方: 0.5のダメージで半葉だけが茶になる。赤の量は 3.5→3.0。
{
  const cs = { mix: { vanilla: 12 } };
  const l = ensureFlavorLife(cs);
  assert.deepEqual(flavorLeafStages(l), ['half-red', 'red', 'red', 'red', 'gone']);
  applyLeafDamage(l, 0.5);
  assert.deepEqual(flavorLeafStages(l), ['half-brown', 'red', 'red', 'red', 'gone']);
  assert.equal(l.hp, 3, 'hp counts whole red leaves');
  cs.pullDone = true;
  const kept = leafKeepBonus(cs);
  assert.equal(kept.red, 3, 'a browned half leaf no longer counts as red');
  assert(Math.abs(kept.bonus - 1.5 * 3 / 3.5) < 1e-9, 'keep bonus scales with the start count');
  const fresh = { mix: { vanilla: 12 }, pullDone: true };
  ensureFlavorLife(fresh);
  assert.deepEqual(leafKeepBonus(fresh), { red: 3.5, bonus: 1.5 }, 'an untouched mix earns the full keep bonus at any start count');
}
// 適用ガード: チュートリアル・大会の葉量耐久・傷んだ葉には容量を付けない。
{
  const tutorial = { mode: 'tutorial', mix: { absal_earlgrey: 12 } };
  const tl = ensureFlavorLife(tutorial);
  assert.equal(tl.startCount, 5, 'tutorial keeps the legacy 5 leaves');
  const cup = { mix: { absal_earlgrey: 12 } };
  const cl = ensureFlavorLife(cup);
  cl.durability = 14;
  applyLeafCapacity(cup);
  assert.equal(cl.startCount, 3, 'capacity was applied before durability existed');
  const cup2 = { mix: { vanilla: 12 }, leaf: { hp: 5, max: 5, burn: 0, dmg: 0, steps: 0, durability: 14 } };
  ensureFlavorLife(cup2);
  assert.equal(cup2.leaf.startCount, 5, 'a leaf with gram durability keeps 5 leaves');
  const hurt = { mix: { absal_earlgrey: 12 } };
  const hl = ensureFlavorLife(hurt);
  applyLeafDamage(hl, 1);
  hurt.mix = { espresso: 12 };
  applyLeafCapacity(hurt);
  assert.equal(hl.startCount, 3, 'a damaged leaf never changes capacity mid-session');
  assert.equal(LEAF_MAX, 5);
}
console.log('PASS: #5747 durability -> leaf counts (0.5 steps), capacities, half-leaf damage, distribution, and apply guards');

// 大会ごとの規定と、ゲーム内の試喫時間による消耗。旧保存・特別戦は従来どおり。
import {advanceTastingTime,leafCapacityOf} from "../js/craft/flavor-life.js";
import {applyTournamentFormat,bowlCapacity,careRounds,elapsedMinutes,tournamentSteps} from "../js/craft/tournament-format.js";
{
  const steps = [["pull"], ["care1"], ["care2"]];
  for (const [chapter, grams, times, damage] of [
    [1, 10, [15], 1/4], [2, 15, [15, 30], 1/3], [3, 20, [15, 30, 45], 3/8], [4, 20, [20, 40, 60], 1/2],
  ]) {
    const session = () => applyTournamentFormat({chapter, mode: "tournament", mix: {lemon: grams}});
    let cup = session();
    assert.equal(bowlCapacity(cup, 12), grams);
    assert.equal(bowlCapacity(cup, 22), grams);
    assert.equal(careRounds(cup), times.length);
    assert.deepEqual(tournamentSteps(cup, steps).map(([key]) => key), ["pull", ...times.map((_, i) => "care" + (i+1))]);
    assert.equal(ensureFlavorLife(cup).durability, grams / 10);
    for (const [i, minutes] of times.entries()) {
      assert.equal(elapsedMinutes(cup, i+1), minutes);
      advanceTastingTime(cup, i+1);
      assert.equal(cup.tastedMinutes, minutes);
      const before = cup.leaf.dmg;
      cup = JSON.parse(JSON.stringify(cup));
      advanceTastingTime(cup, i+1);
      assert.equal(cup.leaf.dmg, before, "loading the same round cannot damage the leaf twice");
    }
    assert(Math.abs(cup.leaf.dmg - damage) < 1e-9);
    applyLeafDamage(cup.leaf, 1);
    assert(Math.abs(cup.leaf.dmg - damage - 10/grams) < 1e-9);
    const fragile = session(), last = ensureFlavorLife(fragile);
    applyLeafDamage(last, (leafCapacityOf(last) - 0.2) * last.durability);
    advanceTastingTime(fragile, times.length);
    assert.equal(last.hp, 1, "elapsed time alone never causes a loss");
  }
  for (const cup of [{chapter: 1, mode: "tournament"}, applyTournamentFormat({chapter: 5, mode: "tournament"})]) {
    assert.equal(bowlCapacity(cup, 12), 12);
    assert.deepEqual(tournamentSteps(cup, steps), steps);
    advanceTastingTime(cup, 1);
    assert.equal(cup.leaf, undefined);
  }
}
console.log("PASS: tournament weights, judging minutes, durability and resuming each interval");
