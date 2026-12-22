// 家・大会での発見と、交流で教わった一台は同じレシピ帳に一度だけ載せる。
export const RESEARCH_FLAG = "_home_research";

/** 画面での呼び名（2026-12-22 オーナー「名称はサンプルレシピとかにする　自分で決めるのはオリジナルレシピ」・RCE07）。
 * ゲームに元からある配合（data/recipes.json。最初から載る3件も、見つけた・教わった一台も）は「サンプルレシピ」、
 * 自分で組んで名前をつけた一杯（state.ownRecipes）は「オリジナルレシピ」。一覧や札では「サンプル」「オリジナル」と短く書く。 */
export const recipeKindTag = own => own ? "オリジナル" : "サンプル";

/** 製品版の3区分（#5265・2026-12-22）。data/recipes.json の tier が正本。
 * sample=入門用（最初から帳面で見られる。作っても発見として再登録しない）／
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
/** 寝る前の家シーシャの途中でひらめいた時のメモ（RCE06）。場所の会話（recipe_meet_*）とは別の印にして、出どころを書き分ける。 */
export const recipeHomeNote = recipe => recipe?.meet ? `recipe_home_${recipe.id}` : null;
/** 読んだメモの出どころの一行。通知の詳細に使う。 */
export const recipeNoteOrigin = (recipe, note) => !note || !recipe?.meet ? ""
  : note === recipeHomeNote(recipe) ? "家シーシャの途中でひらめいた配合" : note === recipeMeetNote(recipe) ? recipe.meet.origin || "" : "";
/** レシピ帳に残す出どころの一行。まだ読んでいなければ ""。 */
export const recipeMetOrigin = (save, recipe) => [recipeHomeNote(recipe), recipeMeetNote(recipe)]
  .filter(note => note && save?.flags?.[`_note_${note}`]).map(note => recipeNoteOrigin(recipe, note))[0] || "";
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
  const own = recipe.scene_unlock === "memory" || (recipe.meet?.kind === "idea" && note === recipeMeetNote(recipe))
    || !!recipe.meet && note === recipeHomeNote(recipe);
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

// 自分で組んで名前をつけた一杯（RCP01）の保存の形。足す・並べる・名前を変えるは core/own-recipes.js。
// 読込（core/state.js）が通るので、ほかの部品を読まないここに置く。
export const OWN_NAME_MAX = 16;
const OWN_MIX_GRAMS = 12; // craft/mix-ratio.js の HOME_GRAMS と同じ（own_recipes.mjs が照合する）
/** 保存が際限なく増えないための上限（1晩に1杯なので、ふつうは届かない）。 */
export const OWN_RECIPE_MAX = 99;

/** 名前を1行に整える。制御文字・文字の向きを変える印・片割れの文字は空白にし、長い分は切る。空なら ""。 */
export const cleanOwnName = text => Array.from(String(text ?? "").normalize("NFC")
  .replace(/[\p{Cc}\p{Cs}\u2028\u2029\u202A-\u202E\u2066-\u2069]/gu, " ").replace(/\s+/g, " ").trim())
  .slice(0, OWN_NAME_MAX).join("").trim();

/** 家の一服ぶん（12g・整数）の配合か。 */
export const isOwnMix = mix => !!mix && typeof mix === "object" && !Array.isArray(mix) && Object.keys(mix).length > 0
  && Object.entries(mix).every(([id, g]) => id && Number.isInteger(g) && g > 0)
  && Object.values(mix).reduce((sum, g) => sum + g, 0) === OWN_MIX_GRAMS;

/** ロード時の整理。壊れた件だけ落とし、残りの順と中身は変えない。 */
export function sanitizeOwnRecipes(raw) {
  const seen = new Set(), out = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    const name = cleanOwnName(entry?.name);
    if (!name || typeof entry.id !== "string" || !/^own_\d+$/.test(entry.id) || seen.has(entry.id) || !isOwnMix(entry.mix)) continue;
    seen.add(entry.id);
    out.push({ id: entry.id, name, mix: { ...entry.mix },
      day: Number.isInteger(entry.day) && entry.day > 0 ? entry.day : null,
      after: Number.isInteger(entry.after) && entry.after >= 0 ? entry.after : 0 });
  }
  return out.slice(0, OWN_RECIPE_MAX);
}
