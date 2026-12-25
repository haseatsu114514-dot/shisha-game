// 自分で組んで、名前をつけた一台（RCP01・2026-12-22 オーナー「自分で組みたい人の邪魔をしないか心配」→ #5265）。
// 画面では「オリジナルレシピ」。サンプルレシピ（data/recipes.json）とは別に、書いた順で残す。
// 銘柄と量（12g）をそのまま持つ。「魂の一台」に選んだ一件だけに印を残す。DOM も state も読まない。
import { cleanOwnName, isOwnMix, OWN_RECIPE_MAX, sanitizeOwnRecipes } from "./recipe-book.js";

export { cleanOwnName, OWN_NAME_MAX, OWN_RECIPE_MAX, sanitizeOwnRecipes } from "./recipe-book.js";

/** 銘柄も量も同じ配合か。家の試作（growth-memory.js）と共通。 */
export const sameMix = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => a[id] === b[id]);
const sameLeaves = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => b[id] > 0);

/** 書いた順の一覧。今の版に無い葉を使う件は出さない（保存は直さない）。 */
export const ownRecipes = (s, flavors) => sanitizeOwnRecipes(s?.ownRecipes)
  .filter(entry => Object.keys(entry.mix).every(id => Object.hasOwn(flavors, id)));

/** 選んだ「魂の一台」。まだ選んでいない時・今の版に無い葉を使う時は null。 */
export const soulRecipe = (s, flavors) => ownRecipes(s, flavors).find(entry => entry.soul) || null;

/** 自分の一台を一つだけ選ぶ。解除は null。見つからない ID では今の印を動かさない。 */
export function setSoulRecipe(s, id) {
  if (!Array.isArray(s?.ownRecipes)) return false;
  const list = sanitizeOwnRecipes(s.ownRecipes);
  const selected = list.find(entry => entry.id === id);
  if (id !== null && !selected) return false;
  for (const entry of list) delete entry.soul;
  if (selected) selected.soul = true;
  s.ownRecipes = list;
  return true;
}

/** 同じ銘柄・同じ量の一台。 */
export const ownRecipeOf = (s, mix, flavors) => ownRecipes(s, flavors).find(entry => sameMix(entry.mix, mix)) || null;
/** 量は違っても、同じ葉だけで組んだ一台（新しい方）。 */
export const ownRecipeWithLeaves = (s, mix, flavors) => ownRecipes(s, flavors).reverse().find(entry => sameLeaves(entry.mix, mix)) || null;

/** 名前をつけて残す（保存を変える）。同じ一台がもうある・上限・葉や量が12gに合わない時は null。 */
export function addOwnRecipe(s, { name, mix, day = s?.day } = {}) {
  const label = cleanOwnName(name);
  if (!s || !label || !isOwnMix(mix)) return null;
  const list = sanitizeOwnRecipes(s.ownRecipes);
  if (list.length >= OWN_RECIPE_MAX || list.some(entry => sameMix(entry.mix, mix))) return null;
  const next = 1 + Math.max(0, ...list.map(entry => Number(entry.id.slice(4))));
  const entry = { id: `own_${next}`, name: label, mix: { ...mix }, day: Number.isInteger(day) && day > 0 ? day : null };
  s.ownRecipes = [...list, entry];
  return entry;
}

export function renameOwnRecipe(s, id, name) {
  const label = cleanOwnName(name), entry = label && s?.ownRecipes?.find?.(item => item?.id === id);
  if (!entry) return null;
  entry.name = label;
  return entry;
}

export function removeOwnRecipe(s, id) {
  if (!Array.isArray(s?.ownRecipes) || !s.ownRecipes.some(item => item?.id === id)) return false;
  s.ownRecipes = s.ownRecipes.filter(item => item?.id !== id);
  return true;
}

const gcd = (a, b) => b ? gcd(b, a % b) : a;
/** 量を最も小さい整数の比にする（8g と 4g → 2：1）。レシピ帳の「割合の目安」と同じ書き方。 */
export function ownRatio(mix) {
  const by = Object.values(mix).reduce(gcd, 0) || 1;
  return Object.fromEntries(Object.entries(mix).map(([id, g]) => [id, g / by]));
}
