// 喫茶こはくでは新しくひらめかない。旧セーブの配合メモ、聞いた話、試した記録は使い続けられる。
import assert from "node:assert/strict";
import fs from "node:fs";
import { triedLater, cafeNoted, comboName, markNotedMixTried, triedNotedMix } from "../js/daily/cafe-ideas.js";

const recipes = JSON.parse(fs.readFileSync(new URL("../../data/recipes.json", import.meta.url), "utf8")).recipes;
const flavors = JSON.parse(fs.readFileSync(new URL("../../data/flavors.json", import.meta.url), "utf8")).flavors;

const save = { flags: { _cafe_idea_wait: 2 }, recipes: {} };
const notes = recipes.filter(recipe => recipe.idea || recipe.recall);
assert(notes.some(recipe => recipe.idea) && notes.some(recipe => recipe.recall));
assert.deepEqual(triedLater(save, recipes), [], "ひらめき待ちの旧セーブでも新しいメモを作らない");

for (const recipe of notes) {
  assert(!cafeNoted(save, recipe));
  if (recipe.idea) save.flags[`_note_idea_${recipe.id}`] = true;
  else save.flags[`_cafe_recall_${recipe.id}`] = true;
  assert(cafeNoted(save, recipe));
}
assert.deepEqual(triedLater(save, recipes), notes, "旧メモをステータスで読み返せる");
assert.equal(comboName(recipes.find((r) => r.id === "cream_soda"), flavors), "メロン＋バニラ");
for (const recipe of notes) {
  markNotedMixTried(save, recipe);
  assert(triedNotedMix(save, recipe));
  assert(!triedLater(save, recipes).includes(recipe), "試したら一覧から外れる");
}
assert.deepEqual(triedLater(save, recipes), []);
const applePie = recipes.find(r => r.id === "apple_pie");
const heard = { flags: { _note_recipe_hint_apple_pie: true }, recipes: {} };
assert.deepEqual(triedLater(heard, recipes), [applePie]);
assert(!cafeNoted(heard, applePie));
heard.recipes.apple_pie = { day: 3 };
assert.deepEqual(triedLater(heard, recipes), [], "聞いた配合もレシピ帳に載っていれば出さない");

// 台詞: 全角48字以内・手動改行なし・心の声は（）で閉じる
const width = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? .5 : 1), 0);
for (const r of recipes) {
  for (const text of [...(r.recall || []), ...(r.idea?.lines || [])]) {
    assert(width(text) <= 48 && !text.includes("\n") && text.startsWith("（") && text.endsWith("）"), `${r.id}: ${text}`);
  }
}
console.log("[cafe ideas] PASS: legacy idea and recall notes, rival hints, tried records and line width");
