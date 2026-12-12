// 家・大会での発見と、交流で教わった一台は同じレシピ帳に一度だけ載せる。
export const RESEARCH_FLAG = "_home_research";

/** 新しく載せたレシピを返す。すでにある記録の入手日・入手経路は変えない。 */
export function recordRecipe(save, recipe, { day = save?.day, via = "home" } = {}) {
  if (!save || !recipe?.id || save.recipes?.[recipe.id]) return null;
  (save.recipes ||= {})[recipe.id] = { day, [via]: true };
  const notes = save.flags?.[RESEARCH_FLAG];
  if (notes && typeof notes === "object" && notes[recipe.id]) {
    delete notes[recipe.id];
    if (!Object.keys(notes).length) delete save.flags[RESEARCH_FLAG];
  }
  return recipe;
}

/** 配合を直接教わる会話のメモ。第3章以降の「試してから返す」ヒントは対象外。 */
export const recipeGiftNote = recipe => recipe?.gift ? recipe.hint_note || `idea_${recipe.id}` : null;
export const returnFlag = recipe => `_recipe_return_${recipe.id}`;

/** 読み終えた交流の記録から旧セーブの不足分を補う。日付が分からない場合は空欄にする。 */
export function restoreSocialRecipes(save, recipes) {
  if (!save?.flags) return;
  for (const r of recipes) {
    const note = recipeGiftNote(r);
    if ((note && save.flags[`_note_${note}`]) || (r.find && save.flags[returnFlag(r)])) {
      recordRecipe(save, r, { day: null, via: "social" });
    }
  }
}
