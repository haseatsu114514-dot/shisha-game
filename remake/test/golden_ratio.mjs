// Issue #627: 配合の黄金比（割合・±5ポイント・境界を含む・整数で判定）
// node remake/test/golden_ratio.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};

const { DB } = await import("../js/core/data.js");
const { newGame } = await import("../js/core/state.js");
const { evaluateMix, goldenRatioOf, goldenLabel } = await import("../js/craft/steps.js");

const read = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const flavors = read("../../data/flavors.json").flavors;
const recipes = read("../../data/recipes.json").recipes;
DB.flavors = flavors;
DB.flavorById = Object.fromEntries(flavors.map((f) => [f.id, f]));
DB.equipment = read("../../data/equipment.json").equipment;
DB.equipById = Object.fromEntries(DB.equipment.map((e) => [e.id, e]));
DB.recipes = recipes;
const save = newGame();
save.chapter = 1;

// データ: golden はオーナー確定分だけ。キーは flavors と同じ系統ID、値は正の整数。
// 確定していた氷レモネード（レモン7：ミント3）は 2026-12-04 に没（HSN07）にしたので、今は無い。
const withGolden = recipes.filter((r) => r.golden);
assert.deepEqual(withGolden.map((r) => r.id), [], "golden is only for owner-confirmed recipes (none since ice_lemonade was dropped)");
for (const r of withGolden) {
  assert.deepEqual(Object.keys(r.golden).sort(), [...r.flavors].sort(), `${r.id}: golden keys must match flavors`);
  for (const v of Object.values(r.golden)) assert(Number.isInteger(v) && v > 0, `${r.id}: golden values are positive integers`);
}
// 判定の仕組みは残す（今後のレシピで使う）。没にした氷レモネードと同じ形の fixture で確かめる
const lemonade = { id: "test_golden_lemon_mint", name: "黄金比fixture", flavors: ["mint", "lemon"], ratio: { lemon: 7, mint: 3 }, golden: { lemon: 7, mint: 3 } };
const withFixture = [...recipes, lemonade];
DB.recipes = withFixture;
assert.equal(goldenLabel(lemonade), "レモン7：ミント3");

const judge = (mix) => goldenRatioOf(lemonade, mix)?.level ?? null;
// 黄金比（境界5.0ポイントを含む）
for (const [l, m] of [[8, 4], [9, 3], [9, 4], [10, 4], [10, 5], [11, 4], [11, 5], [12, 4], [13, 7], [14, 6], [15, 5]]) {
  assert.equal(judge({ lemon: l, mint: m }), "hit", `lemon ${l} / mint ${m} is golden`);
}
// 惜しい（12ポイント以内）と、どちらでもない
for (const [l, m] of [[7, 5], [10, 3], [9, 5], [12, 8], [16, 4]]) assert.equal(judge({ lemon: l, mint: m }), "near", `lemon ${l} / mint ${m} is near`);
for (const [l, m] of [[10, 2], [6, 6], [2, 10]]) assert.equal(judge({ lemon: l, mint: m }), null, `lemon ${l} / mint ${m} is neither`);
// 一番足りない葉（惜しいときだけ）
assert.equal(goldenRatioOf(lemonade, { lemon: 7, mint: 5 }).short, "lemon");
assert.equal(goldenRatioOf(lemonade, { lemon: 12, mint: 3 }).short, "mint");
assert.equal(goldenRatioOf(lemonade, { lemon: 9, mint: 3 }).short, null);
// 同じ系統の銘柄は合算する（mint 1g＋クールミント 2g＝ミント3g）
assert.equal(judge({ lemon: 9, mint: 1, cool_mint: 2 }), "hit");
// golden の無いレシピは判定しない
assert.equal(goldenRatioOf(recipes.find((r) => r.id === "sumi_basic"), { double_apple: 9, mint: 3 }), null);

// 採点: 配合点は黄金比の有無で変わらない（加点の置き場所は未決定）
const mixOf = (mix, mode = "practice") => evaluateMix({ mode, mix, equip: { bowl: "silicone_bowl" } });
const hit = mixOf({ lemon: 9, mint: 3 });
assert.equal(hit.recipe?.id, "test_golden_lemon_mint");
assert.equal(hit.golden, "hit");
assert.equal(mixOf({ lemon: 10, mint: 2 }).golden, null);
// 同じ配合を golden 無しのデータで採点して、点が同じことを確かめる
const withoutGolden = (fn) => {
  DB.recipes = withFixture.map(({ golden, ...r }) => r);
  try { return fn(); } finally { DB.recipes = withFixture; }
};
for (const [mix, mode] of [[{ lemon: 9, mint: 3 }, "practice"], [{ lemon: 7, mint: 5 }, "practice"], [{ lemon: 13, mint: 7 }, "tournament"], [{ lemon: 14, mint: 6 }, "tournament"]]) {
  const plain = withoutGolden(() => mixOf(mix, mode));
  assert.equal(plain.golden, null);
  assert.equal(mixOf(mix, mode).score, plain.score, `golden does not change the mix score: ${JSON.stringify(mix)} ${mode}`);
}
assert.equal(mixOf({ lemon: 7, mint: 5 }).golden, "near");
assert.equal(mixOf({ lemon: 7, mint: 5 }).goldenShort, "lemon");
// 別の葉が混ざればレシピ不成立なので判定しない
assert.equal(mixOf({ lemon: 8, mint: 3, vanilla: 1 }).golden, null);
// チュートリアルでは判定しない
assert.equal(mixOf({ lemon: 9, mint: 3 }, "tutorial").golden, null);

// 1章大会で20gのうち7gがミントでも、比率の判定と配合点は独立。
const heavy = mixOf({ lemon: 13, mint: 7 }, "tournament");
assert.equal(heavy.golden, "hit");
assert.equal(heavy.score, 90);
assert.deepEqual(heavy.notes, ["黄金比（レモン7：ミント3）"]);

// 台詞: 氷レモネードは没（HSN07）。なるのヒント（レモンとミントを7対3）とメモの印も残さない
const naru = JSON.stringify(read("../../data/dialogue/ch1_naru.json"));
assert(!naru.includes("recipe_hint_ice_lemonade") && !naru.includes("7対3") && !naru.includes("ミントにレモン"), "naru's lemonade hint is gone");
assert(!recipes.some((r) => r.id === "ice_lemonade"), "ice_lemonade is dropped");
DB.recipes = recipes;

// 以前の減点対象6組、別銘柄、単体、多種、レシピ成立、極端な比率も基礎点は同じ。
for (const mix of [
  { mint: 6, vanilla: 6 }, { double_apple: 6, coconut: 6 }, { vanilla: 6, coconut: 6 },
  { mint: 6, coconut: 6 }, { blueberry: 6, pineapple: 6 }, { pineapple: 6, double_apple: 6 },
  { cool_mint: 6, vanilla: 6 }, { mint: 2, cool_mint: 2, nightside_blast_mint: 2, vanilla: 6 },
  { mint: 6, vanilla: 6, coconut: 6 }, { mint: 3, coconut: 3, vanilla: 3, pineapple: 2, blueberry: 1 },
  { double_apple: 12 }, { double_apple: 8, mint: 4 }, { double_apple: 11.9, mint: .1 },
]) {
  for (const mode of ["practice", "tournament"]) {
    const info = mixOf(mix, mode);
    assert.equal(info.score, 90, JSON.stringify(mix));
    assert.deepEqual(info.notes, [], "no verdict based on the pairing");
    assert(!("ngReasons" in info));
  }
}
assert(mixOf({ mint: 0 }).score < 90);
console.log("[golden ratio] PASS: boundaries, family sums, base score independent of blend, recipe and golden ratio");
