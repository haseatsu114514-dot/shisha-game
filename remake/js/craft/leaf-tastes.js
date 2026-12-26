// 葉の味の印（core/flavor-genres.js の四つ）。配合の棚に出す印と、審査員の好みの採点（judge-liking.js）で同じ物を使う。
import { DB } from "../core/data.js";
import { FLAVORS } from "../daily/tonari-floor-data.js";
import { flavorAttribute } from "../daily/shop-display.js";

/** 主の味を先頭に、葉が持つ味。印が二つの葉もある（レモン＝フルーティと刺激）。 */
export function leafTastes(id) {
  const leaf = FLAVORS[id], main = leaf?.family ?? flavorAttribute(DB.flavorById[id]);
  if (!main) return [];
  return [...new Set([main, ...(leaf?.also ?? []), ...(id === "double_apple" ? ["fruit"] : [])])];
}

/** 一台に占める四つの味の割合。印が二つの葉は半分ずつに数える。 */
export function tasteShares(mix) {
  const shares = {}, leaves = Object.entries(mix || {}).filter(([, grams]) => grams > 0);
  const total = leaves.reduce((sum, [, grams]) => sum + grams, 0);
  for (const [id, grams] of leaves) {
    const tastes = leafTastes(id);
    for (const taste of tastes) shares[taste] = (shares[taste] ?? 0) + grams / tastes.length / total;
  }
  return shares;
}
