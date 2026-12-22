// 寝る前の家シーシャの「研究」（HSN04〜06・HSN08。2026-12-04 オーナー「家シーシャはレシピ帳というよりはリラックスな感じと研究で
// 好きに組み合わせて熟練度を得る感じ、そして組み合わせによっては隠しレシピを発見したりする」「全く同じ比率にならなくても近ければ
// これをもう少しこうしたら〜とかで開拓することがある」→「今あるレシピを家で発見可に」）。DOM を持たない。
//
// 今夜の配合を、レシピ（data/recipes.json）の flavors（系統の組）と ratio（割合の目安）に照らす:
//   - found: 系統の組が同じで、どの系統も割合の差が許容範囲内 → レシピ帳に載る（{ day, home: true }）
//   - near:  組が同じで ±RATIO_NEAR ポイント以内 → 「次は○○を多めにしたら」（いちばん足りない系統）
//   - pair:  組が同じで、それより遠い → 「次は配分を変えてみても」
// near・pair の気づきは、組み方を先に知っている一台（人のヒント・物語。isHintedRecipe）だけ（RCP03・2026-12-22 オーナー
// 「自分で組みたい人の邪魔をしないか心配」）。通常発見は found だけで、近くても何も言わない。
// 店の練習・まかない等の制作では発見しない（UXC04）。家シーシャと、大会（found だけ・HSN10）で見つかる。
// 判定対象は tier の付いた採用レシピだけ（#5265）。入門用（sample）は作っても発見として再登録せず、
// tier の無い保管レシピは発見も気づきも出さない。レシピを採用するときは flavors と ratio に tier を足す。
// 気づき（near・pair）は研究ノート（flags._home_research）に残し、見つけたら消す。周回では持ち越さない（core/carry.js）。
import { DB } from "../core/data.js";
import { growthLesson, LESSON_TUNING } from "../core/growth-effects.js";
import { recipeUnlocked, sceneRecipeRead, recordRecipe, RESEARCH_FLAG, isActiveRecipe, isSampleRecipe, isHintedRecipe } from "../core/recipe-book.js";
import { flavorFamilyGrams } from "../craft/score.js";

/** 制作・家・大会とも、目安からの差を各系統の割合（ポイント）で判定する。 */
export const RATIO_FOUND = 10;
/** なる「配合の勘」は発見だけ。12gで目安から2gずれた配合（約16.7ポイント差）まで拾う。 */
const discoveryTolerance = save => growthLesson(save, "M-W3") ? LESSON_TUNING.discoveryTolerance : RATIO_FOUND;
/** これ以内なら「もう少し○○を」と分かる（目安から2g強まで） */
export const RATIO_NEAR = 20;
export { RESEARCH_FLAG };

const familyOf = (id, flavorById = DB.flavorById) => flavorById?.[id]?.family || id;

/** 配合（銘柄ID→g）の系統の組（並べ替えた系統IDの配列）。 */
export function mixFamilies(mix, flavorById = DB.flavorById) {
  return [...new Set(Object.entries(mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0).map(([id]) => familyOf(id, flavorById)))].sort();
}

/** 系統の組が同じレシピ（なければ null）。 */
export function recipeForMix(mix, recipes = DB.recipes, flavorById = DB.flavorById) {
  const families = mixFamilies(mix, flavorById);
  if (!families.length) return null;
  return (recipes || []).find(r => r.flavors?.length === families.length && families.every(id => r.flavors.includes(id))) || null;
}

/**
 * 割合の目安への近さ。{ level: "found" | "near" | "pair", short, long, worst } か null（目安が無い・組が違う）。
 * short はいちばん足りない系統、long はいちばん多すぎる系統（どちらも差が1ポイント未満なら null）。
 */
export function ratioFit(recipe, mix, flavorById = DB.flavorById, tolerance = RATIO_FOUND) {
  // 同じ葉の別比率も一つの名前で扱う。各葉の最大のずれが最小のものを次の試作の手掛かりにする。
  const fit = ratio => fitOneRatio(ratio, mix, flavorById, tolerance);
  let best = fit(recipe?.ratio);
  for (const [i, ratio] of (recipe?.variations || []).entries()) {
    const next = fit(ratio);
    if (next && (!best || next.worst < best.worst)) best = { ...next, variation: i + 1 };
  }
  return best;
}

function fitOneRatio(ratio, mix, flavorById, tolerance) {
  if (!ratio || typeof ratio !== "object") return null;
  const keys = Object.keys(ratio);
  const families = mixFamilies(mix, flavorById);
  if (!keys.length || families.length !== keys.length || families.some(k => !Number.isFinite(ratio[k]) || ratio[k] <= 0)) return null;
  const weight = keys.reduce((sum, k) => sum + ratio[k], 0);
  const grams = keys.map((k) => flavorFamilyGrams(mix, k, flavorById));
  const total = grams.reduce((sum, g) => sum + g, 0);
  if (!(weight > 0) || !(total > 0) || grams.some((g) => !(g > 0))) return null;
  let worst = 0, short = null, long = null, shortGap = -1, longGap = 1;
  keys.forEach((k, i) => {
    const diff = (100 * grams[i]) / total - (100 * ratio[k]) / weight; // 負＝その系統が足りない
    worst = Math.max(worst, Math.abs(diff));
    if (diff < shortGap) { shortGap = diff; short = k; }
    if (diff > longGap) { longGap = diff; long = k; }
  });
  // 同じ銘柄の小数gを合算しても、境界ちょうどなら含める。表示用の整数％には丸めない。
  const within = limit => worst <= limit + 1e-9;
  const level = within(tolerance) ? "found" : within(RATIO_NEAR) ? "near" : "pair";
  return { level, short: level === "found" ? null : short, long: level === "found" ? null : long, worst };
}

/** 配合のうち、その系統でいちばん多く入れた銘柄（気づきの文で、プレイヤーが詰めた葉の名前を使うため）。 */
export function leafOfFamily(mix, family, flavorById = DB.flavorById) {
  return Object.entries(mix || {}).filter(([id, g]) => g > 0 && familyOf(id, flavorById) === family)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || family;
}

/** 研究ノート（ヒントを聞いた一台への気づき）。保存の値は直さず、読める形だけを返す。旧セーブに残る通常発見の気づきは出さない。 */
export function researchNotes(save) {
  const raw = save?.flags?.[RESEARCH_FLAG];
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw)
    .map(([id, note]) => ({ id, recipe: (DB.recipes || []).find((r) => r.id === id), ...note }))
    .filter((note) => isActiveRecipe(note.recipe) && isHintedRecipe(save, note.recipe)
      && !save.recipes?.[note.id] && (note.level === "near" || note.level === "pair"));
}

/**
 * 割合の目安どおり（found）なら、その一台をレシピ帳に載せる（保存を変える）。載せたレシピか null（組が違う・遠い・すでに載っている）。
 * via は見つけた場（"home" ＝寝る前の家シーシャ・"tournament" ＝大会の制作。2026-12-04 オーナー「大会でも近い比率で作ったら開放入れたい」HSN10）。
 * 研究ノートにその一台の気づきがあれば消す。
 */
export function discoverRecipe(save, mix, { day = save?.day, via = "home", recipes = DB.recipes, flavorById = DB.flavorById } = {}) {
  if (!save) return null;
  const recipe = recipeForMix(mix, recipes, flavorById);
  if (!isActiveRecipe(recipe) || isSampleRecipe(recipe)) return null;
  if (!recipeUnlocked(save, recipe)) return null;
  const fit = ratioFit(recipe, mix, flavorById, discoveryTolerance(save));
  return fit?.level === "found" ? recordRecipe(save, recipe, { day, via, variation: fit.variation }) : null;
}

/**
 * 今夜の配合で研究を進める（保存を変える）。{ level, recipe, short, long } か null。
 * found はレシピ帳に載せる（すでに載っていれば何もしない＝null）。near・pair はヒントを聞いた一台だけ研究ノートに残す（ほかは null）。
 */
export function settleResearch(save, mix, { day = save?.day, recipes = DB.recipes, flavorById = DB.flavorById } = {}) {
  if (!save) return null;
  const recipe = recipeForMix(mix, recipes, flavorById);
  if (!isActiveRecipe(recipe) || isSampleRecipe(recipe)) return null;
  if (!recipeUnlocked(save, recipe) || save.recipes?.[recipe.id]) return null;
  const fit = ratioFit(recipe, mix, flavorById, discoveryTolerance(save));
  if (!fit) return null;
  if (fit.level === "found") {
    recordRecipe(save, recipe, { day, variation: fit.variation });
    return { level: fit.level, recipe, short: null, long: null, hinted: isHintedRecipe(save, recipe) };
  }
  if (!isHintedRecipe(save, recipe)) return null;
  save.flags ||= {};
  const notes = save.flags[RESEARCH_FLAG] && typeof save.flags[RESEARCH_FLAG] === "object" ? save.flags[RESEARCH_FLAG] : {};
  const short = fit.short && leafOfFamily(mix, fit.short, flavorById);
  const long = fit.long && leafOfFamily(mix, fit.long, flavorById);
  notes[recipe.id] = { level: fit.level, short, long, mix: { ...mix }, day };
  save.flags[RESEARCH_FLAG] = notes;
  return { level: fit.level, recipe, short, long };
}

/** 自分で見つけた一台か（家シーシャ・大会）。店で載せた旧セーブの記録は false。 */
export const selfFound = (entry) => !!(entry?.home || entry?.tournament);

/**
 * 自分で見つけて（家・大会）、まだその人から話を聞いていないレシピは、人に結びつくメモ（「アダム直伝」など）を出さない（交流の時系列）。
 * 聞いた話（hint_note のメモ）・思いついた話（idea のメモ）があれば、レシピの memo をそのまま出す。
 */
export function recipeMemoKnown(save, recipe) {
  if (!recipe) return false;
  if (recipe.scene_unlock) return sceneRecipeRead(save, recipe);
  const entry = save?.recipes?.[recipe.id];
  if (!selfFound(entry) && !entry?.social) return true;
  const flags = save.flags || {};
  if (recipe.hint_note) return !!flags[`_note_${recipe.hint_note}`];
  if (recipe.idea_hint && !recipe.idea) return !!flags[`_note_idea_${recipe.id}`];
  return true;
}
