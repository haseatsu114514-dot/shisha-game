// 自分で組んで、名前をつけた一杯（RCP01・2026-12-22 オーナー「自分で組みたい人の邪魔をしないか心配」→ #5265）。
// レシピ帳は「名前のついた一杯を書き留める帳面」。data/recipes.json のレシピと同じ並びに、自分の名前で残す。
// 銘柄と量（12g）をそのまま持つ。採点・発見・経験値には関わらない。件数は画面に出さない。DOM も state も読まない。
import { cleanOwnName, isOwnMix, OWN_RECIPE_MAX, sanitizeOwnRecipes } from "./recipe-book.js";

export { cleanOwnName, OWN_NAME_MAX, OWN_RECIPE_MAX, sanitizeOwnRecipes } from "./recipe-book.js";

/** 銘柄も量も同じ配合か。家の試作（growth-memory.js）と共通。 */
export const sameMix = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => a[id] === b[id]);
const sameLeaves = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(id => b[id] > 0);

/** 書いた順の一覧。今の版に無い葉を使う件は出さない（保存は直さない）。 */
export const ownRecipes = (s, flavors) => sanitizeOwnRecipes(s?.ownRecipes)
  .filter(entry => Object.keys(entry.mix).every(id => Object.hasOwn(flavors, id)));

/** 同じ銘柄・同じ量の一杯。 */
export const ownRecipeOf = (s, mix, flavors) => ownRecipes(s, flavors).find(entry => sameMix(entry.mix, mix)) || null;
/** 量は違っても、同じ葉だけで組んだ一杯（新しい方）。 */
export const ownRecipeWithLeaves = (s, mix, flavors) => ownRecipes(s, flavors).reverse().find(entry => sameLeaves(entry.mix, mix)) || null;

/** 名前をつけて残す（保存を変える）。同じ一杯がもうある・上限・葉や量が12gに合わない時は null。 */
export function addOwnRecipe(s, { name, mix, day = s?.day } = {}) {
  const label = cleanOwnName(name);
  if (!s || !label || !isOwnMix(mix)) return null;
  const list = sanitizeOwnRecipes(s.ownRecipes);
  if (list.length >= OWN_RECIPE_MAX || list.some(entry => sameMix(entry.mix, mix))) return null;
  const next = 1 + Math.max(0, ...list.map(entry => Number(entry.id.slice(4))));
  // after: その時までに載っていたレシピの数。発見・交流のレシピと、書いた順に並べるため（日付は周回で戻るので使わない）
  const entry = { id: `own_${next}`, name: label, mix: { ...mix }, day: Number.isInteger(day) && day > 0 ? day : null,
    after: Object.keys(s.recipes || {}).length };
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

/** 発見・交流で載ったレシピ（載った順のID）と自分の一杯を、書いた順に並べて新しい方から返す。 */
export function recipeBookOrder(recordedIds, own) {
  const rest = [...own], out = [];
  recordedIds.forEach((id, at) => {
    while (rest.length && rest[0].after <= at) out.push(rest.shift());
    out.push(id);
  });
  return [...out, ...rest].reverse();
}
