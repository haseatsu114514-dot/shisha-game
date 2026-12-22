// 家・大会での発見と、交流で教わった一台は同じレシピ帳に一度だけ載せる。
export const RESEARCH_FLAG = "_home_research";

/** 製品版の3区分（#5265・2026-12-22）。data/recipes.json の tier が正本。
 * sample=見本（最初から帳面で見られる。作っても発見として再登録しない）／
 * discovery=通常の自力発見／story=交流・物語（解禁条件は従来どおり）。
 * tier の無いレシピは研究資料として保管し、発見・気づきの判定対象にしない。 */
export const isSampleRecipe = (recipe) => recipe?.tier === "sample";
export const isActiveRecipe = (recipe) => !!recipe?.tier;
/** 組み方を先に知っているレシピか（RCP03）。人からヒントを聞いた一台（find）と、物語で組み合わせを知る一台（scene_unlock: "research"）だけ。
 * 配合の気づき（もう少し多め・控えめ）はここだけに出す。通常発見で出すと、好きに組んだ一杯が「まだ正解ではない」ように見えるため。 */
export const isHintedRecipe = (save, recipe) => !!recipe && (recipe.find ? !!save?.flags?.[`_note_${recipe.hint_note}`]
  : recipe.scene_unlock === "research" && sceneRecipeRead(save, recipe));

/** 家や大会で別の比率を先に発見したら、手帳と再現の目安をその比率に合わせる。 */
export function rememberedRatio(recipe, entry) {
  return recipe.variations?.[entry?.variation - 1] ?? recipe.ratio;
}

/** 新しく載せたレシピを返す。すでにある記録の入手日・入手経路は変えない。 */
export function recordRecipe(save, recipe, { day = save?.day, via = "home", variation = 0 } = {}) {
  if (!save || !recipe?.id || save.recipes?.[recipe.id]) return null;
  (save.recipes ||= {})[recipe.id] = { day, [via]: true };
  if (variation) save.recipes[recipe.id].variation = variation;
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
export const sceneRecipeNote = recipe => recipe.scene_unlock ? `recipe_scene_${recipe.id}` : null;
/** 日常・スポットでのひらめき、人づて、他の店で訊いた会話（recipe.meet・daily/recipe-encounters.js）のメモ。 */
export const recipeMeetNote = recipe => recipe?.meet ? `recipe_meet_${recipe.id}` : null;
export const recipeMeetRead = (save, recipe) => !!recipe?.meet && !!save?.flags?.[`_note_${recipeMeetNote(recipe)}`];
export const sceneRecipeRead = (save, recipe) => !!save?.flags?.[`_note_${sceneRecipeNote(recipe)}`];

/** free_discovery は先に家や大会でも見つかる。人物のメモは場面を読んだ後だけ。 */
export function recipeUnlocked(save, recipe) {
  return !!recipe && (!recipe.scene_unlock || recipe.free_discovery === true || sceneRecipeRead(save, recipe) || !!save?.recipes?.[recipe.id]);
}

/** 会話が終わった時点でメモを確定。隠しレシピは、解禁後に試作して初めて記帳する。 */
export function completeRecipeNote(save, recipe, note, day = save.day) {
  save.flags[`_note_${note}`] = true;
  if (recipe.memo_after?.note === note || recipe.scene_unlock === "research") return null;
  // 自分のひらめきは思い出、教わった・訊いた一台は交流として記帳する
  const own = recipe.scene_unlock === "memory" || (recipe.meet?.kind === "idea" && note === recipeMeetNote(recipe));
  return recordRecipe(save, recipe, { day, via: own ? "memory" : "social" });
}

export function recipeMemoAfter(save, recipe) {
  const after = recipe.memo_after;
  return after && (save.flags?.[`_note_${after.note}`] || readInOldSave(save, after.legacy_read)) ? after.text : "";
}

function readInOldSave(save, path, expected = true) {
  return !!path && path.split(".").reduce((value, key) => value?.[key], save) === expected;
}

/** 読み終えた交流の記録から旧セーブの不足分を補う。日付が分からない場合は空欄にする。
 * 補うのはレシピ帳の記帳だけ。読了印（_note_ フラグ）は実際に場面を読んだ時にだけ立てる
 * （ロードのたびにフラグが増えると、保存の往復で状態が変わってしまうため）。 */
export function restoreSocialRecipes(save, recipes) {
  if (!save?.flags || !Array.isArray(recipes)) return;
  for (const r of recipes) {
    const scene = sceneRecipeNote(r);
    if (scene && (sceneRecipeRead(save, r) || readInOldSave(save, r.legacy_read, r.legacy_value))) {
      if (r.memo_after?.note !== scene && r.scene_unlock !== "research") {
        recordRecipe(save, r, { day: null, via: r.scene_unlock === "memory" ? "memory" : "social" });
      }
    }
    const note = recipeGiftNote(r);
    if ((note && save.flags[`_note_${note}`]) || (r.find && save.flags[returnFlag(r)])) {
      recordRecipe(save, r, { day: null, via: "social" });
    }
  }
}
