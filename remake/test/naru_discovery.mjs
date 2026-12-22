// #5593 「配合の勘」は家・大会の発見だけ。黄金比・配合点・旧「焼き際」の温度加点とは独立。
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const { DB } = await import("../js/core/data.js");
const { discoverRecipe, settleResearch, ratioFit } = await import("../js/daily/home-research.js");
const { evaluateMix } = await import("../js/craft/steps.js");
const { bonusOf } = await import("../js/craft/score.js");
const { shishaStamina } = await import("../js/core/growth-effects.js");
const { addStamina } = await import("../js/core/stats.js");
const data = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"))[name];
DB.flavors = data("flavors");
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.recipes = data("recipes");
core.newGame();
growth.setGrowthPreview(true);
const mix = { double_apple: 6, mint: 6 };
const base = DB.recipes.find(r => r.id === "sumi_basic");
const noLesson = evaluateMix({ mode: "tournament", equip: {}, mix });
assert.equal(noLesson.recipe, null);
assert.equal(settleResearch(core.state, mix), null, "勘が無ければ見つからず、近いとも言わない（RCP03）");
assert.equal(discoverRecipe(core.state, mix, { via: "tournament" }), null);
growth.ensureGrowth().nodes = ["M-W3", "M-B5"];
core.save(); core.load();
assert.equal(ratioFit(base, mix).level, "near", "正式な配合の条件は広がらない");
assert.equal(settleResearch(core.state, mix).level, "found");
assert.equal(core.state.flags._home_research, undefined);
assert.deepEqual(evaluateMix({ mode: "tournament", equip: {}, mix }), noLesson);
assert.equal(evaluateMix({ mode: "home", equip: {}, mix: { black_tea: 2, lemon: 10 } }).score, 90);
assert.equal(discoverRecipe(core.state, mix, { via: "tournament" }), null, "重複発見はしない");
core.save(); core.load();
assert(core.state.recipes.sumi_basic.home);
const cup = { mode: "tournament", pullDone: true, pull: { temp: .60, score: 90 } };
const legacy = { version: 1, learned: true, recorded: true, hit: true, bonus: .6, low: .59, high: .62, temp: .6 };
assert.deepEqual(bonusOf({ ...cup, naruFinish: legacy }), bonusOf(cup), "旧記録で温度加点を復活させない");

const sample = learned => ({ flags: {}, day: 5, growth: { nodes: learned ? ["M-W3"] : [] } });
const options = { via: "tournament" };
assert.equal(discoverRecipe(sample(true), { double_apple: 5, mint: 7 }, options), null, "3g差は範囲外");
assert.equal(discoverRecipe(sample(true), { double_apple: 6, mint: 4, lemon: 2 }, options), null);
assert.equal(discoverRecipe(sample(true), { double_apple: 6, mint: 2, cool_mint: 4 }, options), base);
assert.equal(discoverRecipe(sample(true), mix, { ...options, recipes: [{ ...base, scene_unlock: "research" }] }), null);
for (const [grams, found] of [[58, true], [57.99, false], [92, true], [92.01, false]]) {
  const s = sample(true);
  const recipe = discoverRecipe(s, { peach: grams, mint: 100 - grams }, options);
  assert.equal(recipe?.id, found ? "peach_sorbet" : undefined);
  if (found) assert.deepEqual(s.recipes[recipe.id], { day: 5, tournament: true });
}
// 既存データに無い黄金比を仮置きし、勘で発見できる6gずつを黄金比として採点しないことも見る。
base.golden = base.ratio;
const golden = grams => evaluateMix({ mode: "tournament", mix: { double_apple: grams, mint: 12 - grams }, equip: {} }).golden;
assert.deepEqual([8, 7, 6].map(golden), ["hit", "near", null]);
growth.setGrowthPreview(false);
assert.deepEqual([8, 7, 6].map(golden), ["hit", "near", null]);
delete base.golden;
assert.equal(discoverRecipe(sample(true), mix, options), null);
assert.equal(shishaStamina(core.state, -24), -24);
growth.setGrowthPreview(true);
core.state.stats.guts = 0;
for (const [cost, expected] of [[-24, -20], [-16, -14], [-14, -12], [0, 0], [5, 5]]) {
  core.state.stamina = 70;
  assert.equal(addStamina(shishaStamina(core.state, cost)), expected);
}
assert.equal(addStamina(-16), -16, "同じ消費量の移動・来店で割り引かない");

// 実データの全レシピで正しい葉の組み合わせを1g刻みで試す。解禁が要るものは解禁後で比較。
function* portions([first, ...rest], total) {
  if (!rest.length) { yield { [first]: total }; return; }
  for (let g = 1; g <= total - rest.length; g++) {
    for (const other of portions(rest, total - g)) yield { [first]: g, ...other };
  }
}
let tried = 0, normal = 0, learned = 0;
for (const recipe of DB.recipes) {
  const recipes = [{ ...recipe, scene_unlock: null, tier: "discovery" }];
  for (const grams of portions(recipe.flavors, 12)) {
    const fit = ratioFit(recipe, grams);
    const before = discoverRecipe(sample(false), grams, { recipes });
    const after = discoverRecipe(sample(true), grams, { recipes });
    assert.equal(!!before, fit.worst <= 10 + 1e-9);
    assert.equal(!!after, fit.worst <= 17 + 1e-9);
    normal += !!before; learned += !!after; tried++;
  }
}
assert(learned > normal);
console.log(`Naru: ${DB.recipes.length} recipes, ${tried} mixes at 12g, ${normal} -> ${learned} discoveries. SAVE/LOAD, scoring and Mashiro stamina PASS`);
