// サンプルレシピ（RCE08・2026-12-22 オーナー「各葉っぱ5レシピついてくるとか規則性を持たせたい平等に」）:
// どの葉にも5件（2種ミックス3つ＋3種ミックス2つ）・その葉を手に入れると静かに載る・採点や講評に関わらない・旧セーブの片付け。
// node remake/test/samples.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const { DB } = await import("../js/core/data.js");
const core = await import("../js/core/state.js");
const { SAMPLES_PER_LEAF, gotLeaves, isSample, knownSamples, sampleBook } = await import("../js/core/recipe-book.js");
const { DUBAI_FLAVORS, homeShopFlavors, addFlavorStock, releasedFlavor } = await import("../js/daily/shop.js");
const { TOKYO_FLAVORS, WIDEHANGA_FLAVORS } = await import("../js/daily/shop-catalogs.js");
const { recipeGrams } = await import("../js/craft/mix-ratio.js");
const { evaluateMix } = await import("../js/craft/steps.js");
const { mixImpressionComment } = await import("../js/craft/mix-impression.js");
const { homeShishaDialogue, recipeMix } = await import("../js/daily/home-shisha.js");
const { buildCarryPackage } = await import("../js/core/carry.js");

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
DB.flavors = read("../../data/flavors.json").flavors;
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipment = read("../../data/equipment.json").equipment;
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
DB.recipes = read("../../data/recipes.json").recipes;
const familyOf = id => DB.flavorById[id]?.family || id;

// ---------------------------------------------------------------- 規則: どの葉も同じ5件
// 葉（系統）が初めて手に入る章。店ごとの棚と発売章から数える。アールグレイは、第1章でリオがくれる新作のサンプルが最初
const first = { earlgrey: 1 };
for (const chapter of [1, 2, 3, 4, 5]) {
  const shelves = [homeShopFlavors({ chapter, day: 7 }), chapter >= 2 && WIDEHANGA_FLAVORS, [3, 5].includes(chapter) && TOKYO_FLAVORS, chapter >= 4 && DUBAI_FLAVORS].filter(Boolean).flat();
  for (const id of shelves) if (releasedFlavor(id, chapter)) first[familyOf(id)] ??= chapter;
}
const samples = DB.recipes.filter(isSample);
const byLeaf = Object.groupBy(samples, r => r.leaf);
assert.deepEqual(Object.keys(byLeaf).sort(), Object.keys(first).sort(), "店に並ぶ葉には、どれにもサンプルがある");
for (const [leaf, list] of Object.entries(byLeaf)) {
  assert.equal(list.length, SAMPLES_PER_LEAF, `${leaf}: 5件`);
  assert.deepEqual(list.map(r => r.flavors.length).sort(), [2, 2, 2, 3, 3], `${leaf}: 2種ミックス3つと3種ミックス2つ`);
  for (const r of list) {
    assert.ok(r.flavors.includes(leaf), `${r.id}: ${leaf} を使う`);
    for (const id of r.flavors) assert.ok(first[id] <= first[leaf], `${r.id}: ${id} は第${first[leaf]}章ではまだ手に入らない`);
  }
}
const sets = new Set();
for (const r of DB.recipes) {
  assert.deepEqual(Object.keys(r.ratio).sort(), [...r.flavors].sort(), `${r.id}: ratio の葉`);
  for (const n of Object.values(r.ratio)) assert.ok(Number.isInteger(n) && n > 0, `${r.id}: 正の整数の比`);
  assert.ok(!/ミント|ストロベリー/.test(r.name), `${r.id}: 名前に課題の葉の語を入れない`);
  for (const key of ["tier", "meet", "find", "gift", "hint_note", "scene_unlock", "memo", "idea"]) assert.ok(!(key in r), `${r.id}: ${key} は廃止`);
}
for (const r of samples) {
  const key = [...r.flavors].sort().join("+");
  assert.ok(!sets.has(key), `${r.id}: 同じ葉の組が二つ`);
  sets.add(key);
  assert.ok(r.impression && !/[。\n]/.test(r.impression), `${r.id}: 香りの連想`);
  // 目安どおりに量っても、少ない葉が落ちたり割合が大きくずれたりしない
  for (const grams of [10, 12, 15, 20]) {
    const made = recipeGrams(r.flavors, r.ratio, grams), weight = Object.values(r.ratio).reduce((a, b) => a + b, 0);
    assert.equal(made.reduce((a, b) => a + b, 0), grams);
    r.flavors.forEach((id, i) => assert.ok(made[i] > 0 && Math.abs(100 * made[i] / grams - 100 * r.ratio[id] / weight) <= 10 + 1e-9, `${r.id}: ${grams}g の ${id}`));
  }
}
assert.equal(new Set(DB.recipes.map(r => r.id)).size, DB.recipes.length);
assert.equal(new Set(DB.recipes.map(r => r.name)).size, DB.recipes.length, "同じ名前は無い");

// ---------------------------------------------------------------- 載り方: 手に入れた葉だけで決まる
{
  const s = core.newGame();
  s.flavors = []; s.flavorStock = {};
  const book = () => sampleBook(s, DB.recipes, DB.flavorById).map(({ leaf, recipes }) => [leaf, recipes.length]);
  assert.deepEqual(book(), [], "何も持っていなければ空");
  addFlavorStock("peach", 50);
  assert.deepEqual(book(), [["peach", 5]], "葉を手に入れると、相手の葉が無くても5件とも載る");
  addFlavorStock("cool_mint", 50); addFlavorStock("mint", 50);
  assert.deepEqual(book(), [["peach", 5], ["mint", 5]], "同じ系統の銘柄は、同じ5件");
  addFlavorStock("peach", -50);
  assert.deepEqual(book(), [["peach", 5], ["mint", 5]], "使い切っても消えない");
  assert.deepEqual(knownSamples(s, DB.recipes, DB.flavorById).map(r => r.leaf), [...Array(5).fill("peach"), ...Array(5).fill("mint")]);
  // 保存には何も足さない
  localStorage.setItem("samples", JSON.stringify(s));
  const loaded = core.readSlotMigrated("samples");
  assert.ok(!("recipes" in loaded));
  assert.deepEqual(gotLeaves(loaded, DB.flavorById), ["peach", "mint"]);
  assert.ok(!("recipes" in buildCarryPackage(s)), "周回で持ち越すのは葉の記録だけ");
  for (const broken of [null, {}, { flavors: "x", flavorStock: null }, { flavors: ["gone_leaf"], flavorStock: { gone_too: 5 } }]) {
    assert.deepEqual(sampleBook(broken, DB.recipes, DB.flavorById), []);
  }
  assert.deepEqual(sampleBook(s, null, DB.flavorById), []);
}

// ---------------------------------------------------------------- 従っても従わなくても同じ
{
  core.newGame();
  for (const r of samples) {
    const mix = recipeMix(r, { owned: r.flavors, stockOf: () => 99 });
    const info = evaluateMix({ mode: "tournament", mix, equip: {} });
    assert.deepEqual([info.score, info.recipe, info.golden, info.notes], [90, null, null, []], `${r.id}: 点も印も付かない`);
  }
  const mix = recipeMix(samples[0], { owned: samples[0].flavors, stockOf: () => 99 });
  const night = homeShishaDialogue({ mix, info: evaluateMix({ mode: "home", mix, equip: {} }) }, { id: "home_rig_set" }, () => 0);
  assert.ok(!night.lines.some(line => /思い出した|レシピ帳|名前がある/.test(line.text || "")), "家の夜も、サンプルと同じだとは言わない");
  for (const judge of ["uezono", "samechan", "emil"]) {
    const comment = mixImpressionComment(judge, 1, { mode: "tournament", mix, mixInfo: { recipe: samples[0] }, equip: {} });
    assert.ok(!String(comment || "").includes(samples[0].impression), "審査員の一言にも出ない");
  }
}

// 店から外れた葉の在庫・経験・履歴・オリジナルの分量はロード時に置き換えない。
{
  const { rememberHomeTrial, homeTrials } = await import("../js/core/growth-memory.js");
  const s = core.newGame(), mix = { hazelnut: 8, vanilla: 4 };
  addFlavorStock("hazelnut", 25);
  s.flavorMastery = { hazelnut: 35 };
  s.ownRecipes = [{ id: "own_1", name: "木の実", mix, day: 1 }];
  rememberHomeTrial(s, mix, DB.flavorById);
  localStorage.setItem("nuts", JSON.stringify(s));
  const loaded = core.readSlotMigrated("nuts");
  assert.equal(loaded.flavorStock.hazelnut, 25);
  assert.equal(loaded.flavorMastery.hazelnut, 35);
  assert.deepEqual(loaded.ownRecipes, s.ownRecipes);
  assert.deepEqual(homeTrials(loaded, DB.flavorById)[0].mix, mix);
}

// ---------------------------------------------------------------- 旧セーブ（schema 35 まで）: 発見・交流の記録と印を片付ける
{
  const old = { ...JSON.parse(JSON.stringify(core.newGame())), schema: 35, flavors: ["peach"], flavorStock: { peach: 20 },
    recipes: { peach_sorbet: { day: 3, home: true }, mix_050: { day: 6, social: true }, unknown: { day: 1 } },
    ownRecipes: [{ id: "own_1", name: "帰り道", mix: { orange: 8, mint: 4 }, day: 5, after: 2 }] };
  Object.assign(old.flags, { _home_research: { mix_001: { level: "near" } }, _tried_mix_notes: { mix_001: true }, _cafe_recall_x: true, _note_idea_x: true,
    _note_recipe_hint_x: true, _recipe_return_x: true, _note_ch1_other: true });
  localStorage.setItem("old", JSON.stringify(old));
  const s = core.readSlotMigrated("old");
  assert.equal(s.recipes, undefined);
  assert.deepEqual(Object.keys(s.flags).filter(key => /_home_research|_tried_mix|_cafe_recall|_note_idea|_note_recipe|_recipe_return/.test(key)), []);
  assert.equal(s.flags._note_ch1_other, true, "ほかのメモは残す");
  assert.equal(s.ownRecipes[0].name, "帰り道", "自分で名前をつけた一杯はそのまま");
  assert.deepEqual(sampleBook(s, DB.recipes, DB.flavorById).map(g => g.leaf), ["peach"], "手に入れた葉のサンプルは、すぐ見られる");
}
console.log(`[samples] PASS: ${Object.keys(byLeaf).length} leaves × ${SAMPLES_PER_LEAF}, shelves by chapter, silent unlock, no effect on scoring, old saves`);
