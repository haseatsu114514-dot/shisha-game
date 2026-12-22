// 自分で組んだ一杯に名前をつけて、レシピ帳に残す（RCP01・#5265）: 名前の整え方・保存と壊れた件・書いた順・聞く条件・
// 香りの記憶・周回・葉の改名。採点・発見・経験値には関わらない。
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const data = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"))[name];
const { DB } = await import("../js/core/data.js");
DB.flavors = data("flavors"); DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f])); DB.recipes = data("recipes");
const core = await import("../js/core/state.js");
const own = await import("../js/core/own-recipes.js");
const { asksOwnName } = await import("../js/daily/home-shisha.js");
const { plainOwnName, ownMixText } = await import("../js/daily/own-recipe.js");
const { evaluateMix } = await import("../js/craft/steps.js");
const { discoverRecipe } = await import("../js/daily/home-research.js");
const { growthRecallOptions, rememberHomeTrial } = await import("../js/core/growth-memory.js");
const growth = await import("../js/core/growth.js");
const { buildCarryPackage } = await import("../js/core/carry.js");
growth.setGrowthPreview(true);
const F = DB.flavorById;

// 名前: 1行・16字まで。タグはただの文字のまま（表示は textContent）。空白だけなら空
assert.equal(own.cleanOwnName("  夜更かし\n の　一杯 "), "夜更かし の 一杯");
assert.equal(own.cleanOwnName("あ".repeat(40)), "あ".repeat(16));
assert.equal(own.cleanOwnName("😀".repeat(20)), "😀".repeat(16), "surrogate pairs are not split");
assert.equal(own.cleanOwnName("\u202Eabc\u0007"), "abc");
assert.equal(own.cleanOwnName("<b>強</b>"), "<b>強</b>");
for (const empty of ["", "　 ", null, undefined]) assert.equal(own.cleanOwnName(empty), "");
assert.equal(plainOwnName({ mint: 4, orange: 8 }), "オレンジとミント");
assert(Array.from(plainOwnName({ double_apple: 4, grapefruit: 4, passion_fruit: 4 })).length <= own.OWN_NAME_MAX);
assert.equal(ownMixText({ mint: 4, orange: 8 }), "オレンジ 8g・ミント 4g");
assert.deepEqual(own.ownRatio({ orange: 8, mint: 4 }), { orange: 2, mint: 1 });
assert.deepEqual(own.ownRatio({ orange: 7, mint: 5 }), { orange: 7, mint: 5 });

// 保存の形が見る12gは、家の一服の量と同じ
const { HOME_GRAMS } = await import("../js/craft/mix-ratio.js");
const { isOwnMix } = await import("../js/core/recipe-book.js");
assert.deepEqual([HOME_GRAMS - 1, HOME_GRAMS, HOME_GRAMS + 1].map(g => isOwnMix({ mint: g })), [false, true, false]);

// 残す・同じ一杯は二つ残さない・12gでない物は残さない。LOADしても変わらない
{
  const s = core.newGame(); s.day = 6;
  const first = own.addOwnRecipe(s, { name: "宿題の夜", mix: { lemon: 7, vanilla: 5 } });
  assert.deepEqual(first, { id: "own_1", name: "宿題の夜", mix: { lemon: 7, vanilla: 5 }, day: 6, after: 0 });
  assert.equal(own.addOwnRecipe(s, { name: "別の名前", mix: { vanilla: 5, lemon: 7 } }), null);
  assert.equal(own.addOwnRecipe(s, { name: "軽い", mix: { lemon: 6 } }), null);
  assert.equal(own.addOwnRecipe(s, { name: " ", mix: { lemon: 6, mint: 6 } }), null);
  own.addOwnRecipe(s, { name: "二杯目", mix: { lemon: 6, mint: 6 } });
  core.save(); core.load();
  assert.deepEqual(own.ownRecipes(core.state, F).map(r => [r.id, r.name]), [["own_1", "宿題の夜"], ["own_2", "二杯目"]]);
  assert.ok(!own.renameOwnRecipe(core.state, "own_1", ""), "空の名前には変えない");
  assert.equal(own.renameOwnRecipe(core.state, "own_1", "冬休みの夜").name, "冬休みの夜");
  assert.equal(own.removeOwnRecipe(core.state, "own_2"), true);
  assert.equal(own.removeOwnRecipe(core.state, "own_2"), false);
  assert.equal(own.addOwnRecipe(core.state, { name: "三杯目", mix: { lemon: 4, mint: 8 } }).id, "own_2");
  assert.deepEqual(core.state.recipes, {}, "発見したレシピの記録には混ざらない");
}

// 壊れた保存は、その件だけ落とす。無い葉の件は保存に残し、画面には出さない
{
  const ok = { id: "own_3", name: "残る", mix: { mint: 12 }, day: 2, after: 0 };
  assert.deepEqual(own.sanitizeOwnRecipes([null, 5, { ...ok, id: "x" }, { ...ok, name: "" }, { ...ok, mix: { mint: 11 } }, { ...ok, mix: { mint: 12.5 } }, ok, ok]), [ok]);
  for (const broken of [undefined, null, {}, "x"]) assert.deepEqual(own.sanitizeOwnRecipes(broken), []);
  assert.deepEqual(own.ownRecipes({ ownRecipes: [{ ...ok, mix: { gone_leaf: 12 } }] }, F), []);
  const old = JSON.parse(JSON.stringify(core.newGame())); delete old.ownRecipes;
  store.set("old-save", JSON.stringify(old));
  assert.deepEqual(core.readSlotMigrated("old-save").ownRecipes, [], "導入前の保存は空から始める");
  const full = { recipes: {}, ownRecipes: [] };
  for (let i = 0; i < own.OWN_RECIPE_MAX; i++) full.ownRecipes.push({ ...ok, id: `own_${i + 1}`, mix: { [`leaf_${i}`]: 12 } });
  assert.equal(own.addOwnRecipe(full, { name: "あふれ", mix: { mint: 12 } }), null);
}

// 発見・交流のレシピと、書いた順で一つの帳面に並ぶ（新しい方から）
{
  const s = core.newGame();
  s.recipes = { a: {}, b: {} };
  const x = own.addOwnRecipe(s, { name: "x", mix: { lemon: 6, mint: 6 } });
  s.recipes.c = {};
  const y = own.addOwnRecipe(s, { name: "y", mix: { lemon: 5, mint: 7 } });
  assert.deepEqual(own.recipeBookOrder(Object.keys(s.recipes), [x, y]).map(r => r.id || r), [y.id, "c", x.id, "b", "a"]);
  assert.deepEqual(own.recipeBookOrder([], []), []);
}

// 聞くのは、自分で2種類以上を組んだ、まだ名前の無い一杯だけ。同じ配合をまた作っても聞き直さない
{
  const s = core.newGame(); Object.assign(s, { chapter: 1, day: 6 });
  const result = (mix, more = {}) => ({ mix, again: false, info: evaluateMix({ mode: "home", mix, equip: {} }), ...more });
  const mine = { lemon: 7, vanilla: 5 };
  assert.equal(asksOwnName(result(mine), s), true);
  assert.equal(asksOwnName(result(mine), s, { fromBook: true }), false);
  assert.equal(asksOwnName(result(mine, { again: true }), s), false);
  assert.equal(asksOwnName(result({ lemon: 12 }), s), false);
  assert.equal(asksOwnName(null, s), false);
  assert.equal(asksOwnName(result({ blueberry: 8, vanilla: 4 }), s), false, "サンプルと同じ配合には、もう名前がある");
  const named = { orange: 9, mint: 3 };
  assert.equal(asksOwnName(result(named), s), true);
  s.recipes.mix_003 = { day: 6, home: true };
  assert.equal(asksOwnName(result(named), s), false, "その夜に見つけて載った一台には、もう名前がある");
  own.addOwnRecipe(s, { name: "宿題の夜", mix: mine });
  assert.equal(asksOwnName(result(mine), s), false);
  Object.assign(s, { chapter: 2, day: 9 }); s.flags._ch2_taste_distant = true;
  assert.equal(asksOwnName(result({ lemon: 6, vanilla: 6 }), s), false, "味が遠い間は聞かない");
}

// 採点・発見は、名前をつけても変わらない
{
  const s = core.newGame(), mix = { orange: 8, mint: 4 };
  const before = evaluateMix({ mode: "tournament", mix, equip: {} });
  own.addOwnRecipe(s, { name: "帰り道", mix });
  assert.deepEqual(evaluateMix({ mode: "tournament", mix, equip: {} }), before);
  assert.equal(before.score, 90);
  assert.equal(discoverRecipe(s, mix)?.id, "mix_003", "同じ配合に名前のあるレシピも、今までどおり見つかる");
  assert.equal(own.ownRecipeWithLeaves(s, { orange: 1, mint: 1 }, F).name, "帰り道");
  assert.equal(own.ownRecipeWithLeaves(s, { orange: 1, mint: 1, lemon: 1 }, F), null);
}

// 香りの記憶: 名前をつけた一杯が名前で並び、同じ配合の「家の試作」とは重ねない
{
  const s = core.newGame(), mix = { orange: 8, mint: 4 };
  growth.ensureGrowth(s).nodes = ["K02"];
  rememberHomeTrial(s, mix, F);
  const recall = () => growthRecallOptions(s, [], F, ["orange", "mint"]).map(o => o.name);
  assert.deepEqual(recall(), [`家の試作 DAY ${s.day}`]);
  own.addOwnRecipe(s, { name: "帰り道", mix });
  assert.deepEqual(recall(), ["帰り道"]);
  assert.deepEqual(growthRecallOptions(s, [], F, ["orange"]), [], "使えない葉の一杯は出さない");
}

// 周回: 発見したレシピと一緒に持ち越す（別の複製）
{
  const s = core.newGame(); own.addOwnRecipe(s, { name: "帰り道", mix: { orange: 8, mint: 4 } });
  const pkg = buildCarryPackage(s);
  assert.deepEqual(pkg.ownRecipes, s.ownRecipes);
  assert.notEqual(pkg.ownRecipes, s.ownRecipes);
}

// 銘柄の統合（旧IDの葉）は、自分の一杯の配合にも届く
{
  const { RETIRED_FLAVOR_IDS } = await import("../js/core/flavor-mastery.js");
  const [oldId, newId] = Object.entries(RETIRED_FLAVOR_IDS)[0] || [];
  if (oldId) {
    const s = core.newGame(); s.ownRecipes = [{ id: "own_1", name: "昔の葉", mix: { [oldId]: 8, lemon: 4 }, day: 1, after: 0 }];
    core.migrateFlavorIds(s);
    assert.deepEqual(s.ownRecipes[0].mix, { lemon: 4, [newId]: 8 });
  }
}
console.log("[own recipes] PASS: names, save/load, broken entries, book order, when to ask, scoring untouched, recall, NG+ carry, leaf migration");
