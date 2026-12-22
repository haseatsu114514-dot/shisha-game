// なる「配合の勘」（M-W3）: 家で、最近試していない組み合わせを自分で作った夜だけ、熟練度が多めに育つ（RCE08 で発見の許容幅から替えた）。
// 配合点・黄金比・旧「焼き際」の温度加点とは独立。ましろ「肩の力を抜いて」の体力も一緒に見る。
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const { DB } = await import("../js/core/data.js");
const { applyHomeShisha, recipeMix } = await import("../js/daily/home-shisha.js");
const { addOwnRecipe } = await import("../js/core/own-recipes.js");
const { evaluateMix } = await import("../js/craft/steps.js");
const { bonusOf } = await import("../js/craft/score.js");
const { shishaStamina, LESSON_TUNING } = await import("../js/core/growth-effects.js");
const { addStamina } = await import("../js/core/stats.js");
const data = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"))[name];
DB.flavors = data("flavors");
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipment = data("equipment");
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
DB.recipes = data("recipes");
core.newGame();
growth.setGrowthPreview(true);

const RIG = { id: "home_rig_set", xp: 6 };
/** 一晩ぶんの熟練度の合計と、印。learned は配合の勘を灯しているか。 */
function night(mix, { learned = true, day = 5, fromBook = false, before = () => {}, grantMastery = true } = {}) {
  const s = core.newGame();
  Object.assign(s, { chapter: 1, day, slot: 1, stamina: 100 });
  s.flavorStock = Object.fromEntries(DB.flavors.map(f => [f.id, 50]));
  s.coalStock = { ...(s.coalStock || {}), flat_charcoal: 9 };
  growth.ensureGrowth(s).nodes = learned ? ["M-W3"] : [];
  before(s);
  const result = applyHomeShisha(mix, RIG, s, { fromBook, grantMastery });
  assert.ok(result, JSON.stringify(mix));
  return { s, fresh: result.freshBonus, xp: result.masteryGains.reduce((sum, g) => sum + g.delta, 0) };
}
const mix = { double_apple: 6, mint: 6 };
const near = (a, b) => assert.ok(Math.abs(a - b) < .01, `${a} ≒ ${b}`);
const plain = night(mix, { learned: false });
assert.equal(plain.fresh, false);
const fresh = night(mix);
assert.equal(fresh.fresh, true);
near(fresh.xp, plain.xp * LESSON_TUNING.freshMix);
assert.equal(night({ mint: 12 }).fresh, false, "単体の夜は数えない");
assert.equal(night(mix, { fromBook: true }).fresh, false, "レシピ帳どおりの夜は数えない");
assert.equal(night(mix, { before: s => addOwnRecipe(s, { name: "いつもの", mix }) }).fresh, false, "名前をつけた一杯をまた作る夜は数えない");
assert.equal(night(mix, { before: s => { s.growth.memory = { homeTrials: [{ day: 3, mix }] }; } }).fresh, false, "少し前にも試した配合は数えない");
assert.equal(night({ double_apple: 7, mint: 5 }, { before: s => { s.growth.memory = { homeTrials: [{ day: 3, mix }] }; } }).fresh, true, "量を変えれば新しい配合");
// 作りパートまで作る夜は、作り終えてから育つ（runHomeShisha）。印だけ先に渡す
const craft = night(mix, { grantMastery: false });
assert.deepEqual([craft.fresh, craft.xp], [true, 0]);
// サンプルレシピと同じ配合を自分で組んでも、同じ扱い（従っても従わなくても変わらない）
const sample = DB.recipes.find(r => r.leaf === "peach");
assert.equal(night(recipeMix(sample, { owned: sample.flavors, stockOf: () => 99 })).fresh, true);

// 点には関わらない
core.newGame();
const before = evaluateMix({ mode: "tournament", equip: {}, mix });
growth.ensureGrowth().nodes = ["M-W3", "M-B5"];
core.save(); core.load();
assert.deepEqual(evaluateMix({ mode: "tournament", equip: {}, mix }), before);
const cup = { mode: "tournament", pullDone: true, pull: { temp: .60, score: 90 } };
const legacy = { version: 1, learned: true, recorded: true, hit: true, bonus: .6, low: .59, high: .62, temp: .6 };
assert.deepEqual(bonusOf({ ...cup, naruFinish: legacy }), bonusOf(cup), "旧記録で温度加点を復活させない");
// 既存データに無い黄金比を仮置きし、配合の勘で黄金比の幅が広がらないことも見る。
const golden = { id: "test_golden", name: "黄金比fixture", flavors: ["double_apple", "mint"], ratio: { double_apple: 2, mint: 1 }, golden: { double_apple: 2, mint: 1 } };
DB.recipes = [...DB.recipes, golden];
const level = grams => evaluateMix({ mode: "tournament", mix: { double_apple: grams, mint: 12 - grams }, equip: {} }).golden;
assert.deepEqual([8, 7, 6].map(level), ["hit", "near", null]);
growth.setGrowthPreview(false);
assert.deepEqual([8, 7, 6].map(level), ["hit", "near", null]);
assert.equal(shishaStamina(core.state, -24), -24);
growth.setGrowthPreview(true);
core.state.stats.guts = 0;
for (const [cost, expected] of [[-24, -20], [-16, -14], [-14, -12], [0, 0], [5, 5]]) {
  core.state.stamina = 70;
  assert.equal(addStamina(shishaStamina(core.state, cost)), expected);
}
assert.equal(addStamina(-16), -16, "同じ消費量の移動・来店で割り引かない");
console.log(`Naru: fresh home mixes ×${LESSON_TUNING.freshMix}, repeats and book nights unchanged. SAVE/LOAD, scoring and Mashiro stamina PASS`);
