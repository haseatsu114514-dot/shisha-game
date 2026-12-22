// 以前の喫茶こはくのヒントと、ライバルから聞いた配合用。今の寄り道でひらめいた一台は読了時に直接レシピ帳へ載せる。
export const recallFlag = (r) => `_cafe_recall_${r.id}`;
export const ideaFlag = (r) => `_note_idea_${r.id}`;

/** 配合の画面で「ひらめき」に出してよいか（こはくで思いついた・思い出したものは洞察に関係なく出す） */
export function cafeNoted(save, r) {
  return !!(save.flags?.[ideaFlag(r)] || save.flags?.[recallFlag(r)]);
}

/** 聞いた配合を試した記録。以前のレシピ帳も既に試したものとして扱う。 */
export function triedNotedMix(save, recipe) {
  return !!(save.recipes?.[recipe.id] || save.flags?._tried_mix_notes?.[recipe.id]);
}

export function markNotedMixTried(save, recipe) {
  if (recipe && (cafeNoted(save, recipe) || (recipe.hint_note && save.flags?.[`_note_${recipe.hint_note}`]))) {
    (save.flags._tried_mix_notes ||= {})[recipe.id] = true;
  }
}

export function comboName(recipe, flavors = []) {
  return recipe.flavors.map((id) => {
    const f = flavors.find((x) => x.id === id);
    return String(f?.short_name || f?.name || id).split(" ").pop(); // 「dobaj メロン」→「メロン」
  }).join("＋");
}

/** ステータス画面の「試したい配合」: こはくでメモした・ライバルから聞いた配合のうち、まだ作っていないもの。
 * 旧セーブのメモは保管レシピ（tier 無し・#5265）でも読み返せるままにする（作っても記帳はされない）。 */
export function triedLater(save, recipes) {
  return recipes.filter((r) => !triedNotedMix(save, r)
    && (cafeNoted(save, r) || (r.hint_note && save.flags?.[`_note_${r.hint_note}`])));
}
