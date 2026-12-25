// レシピ帳（2026-12-22 オーナー「名称はサンプルレシピとかにする　自分で決めるのはオリジナルレシピ」「フレーバー買ったり手に入れたら
// サンプルが解放」「各葉っぱ5レシピついてくるとか規則性を持たせたい平等に」・RCE07・RCE08）。
//   - サンプルレシピ: 葉（系統）ごとに決まった5件（2種ミックス3つ＋3種ミックス2つ。data/recipes.json の leaf）。
//     その葉を一度でも手に入れると、5件とも静かに載る。通知・発見・会話での入手は無く、採点・経験値・講評にも関わらない。
//     何が載るかは手に入れた葉の記録（flavors・flavorStock）だけで決まるので、レシピ側の保存は持たない。
//   - オリジナルレシピ: 自分で組んで名前をつけた一台（ownRecipes・RCP01）。
// ほかの部品を読まない（読込の core/state.js が通る）。
export const SAMPLES_PER_LEAF = 5;
export const isSample = recipe => !!recipe?.leaf;
/** 一覧や詳細で名前のそばに付ける札。 */
export const recipeKindTag = own => own ? "オリジナル" : "サンプル";

/** 一度でも手に入れた葉の系統を、手に入れた順に返す。 */
export function gotLeaves(save, flavorById = {}) {
  const ids = [...(Array.isArray(save?.flavors) ? save.flavors : []),
    ...Object.entries(save?.flavorStock || {}).filter(([, grams]) => grams > 0).map(([id]) => id)];
  return [...new Set(ids.filter(id => flavorById[id]).map(id => flavorById[id].family || id))];
}

/** 載っているサンプルを、葉ごとに [{ leaf, recipes }] で返す（手に入れた順。5件そろっている葉だけ）。 */
export function sampleBook(save, recipes = [], flavorById = {}) {
  const byLeaf = new Map();
  for (const recipe of Array.isArray(recipes) ? recipes : []) if (isSample(recipe)) byLeaf.set(recipe.leaf, [...(byLeaf.get(recipe.leaf) || []), recipe]);
  return gotLeaves(save, flavorById).filter(leaf => byLeaf.has(leaf)).map(leaf => ({ leaf, recipes: byLeaf.get(leaf) }));
}
/** 載っているサンプルを一列で。 */
export const knownSamples = (save, recipes, flavorById) => sampleBook(save, recipes, flavorById).flatMap(group => group.recipes);

// 自分で組んで名前をつけた一台（RCP01）の保存の形。足す・並べる・名前を変えるは core/own-recipes.js。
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
  let soulChosen = false;
  for (const entry of Array.isArray(raw) ? raw : []) {
    const name = cleanOwnName(entry?.name);
    if (!name || typeof entry.id !== "string" || !/^own_\d+$/.test(entry.id) || seen.has(entry.id) || !isOwnMix(entry.mix)) continue;
    seen.add(entry.id);
    const recipe = { id: entry.id, name, mix: { ...entry.mix },
      day: Number.isInteger(entry.day) && entry.day > 0 ? entry.day : null };
    if (entry.soul === true && !soulChosen) {
      recipe.soul = true;
      soulChosen = true;
    }
    out.push(recipe);
  }
  return out.slice(0, OWN_RECIPE_MAX);
}

// 魂の一台は配合確定時の記録で判定。成功した一台の総合点にだけ加える。
export const soulBonus = cs => cs?.mixInfo?.soulName && cs.pullDone && !cs.failed && !cs.pull?.failed && cs.mode !== "tutorial" ? 1 : 0;
