// 投票の講評。実際に詰めた葉の属性と配分を読む。
import { DB } from "../core/data.js";
import { pickFresh } from "../core/util.js";
import { flavorFamily } from "../core/flavor-mastery.js";
import { mixPercents } from "./mix-ratio.js";

const recentByPool = new WeakMap();

function describeBlend(leaves, requiredFlavor) {
  const total = leaves.reduce((sum, leaf) => sum + leaf.grams, 0);
  const required = leaves.filter(leaf => leaf.family === requiredFlavor);
  const requiredGrams = required.reduce((sum, leaf) => sum + leaf.grams, 0);
  if (requiredGrams > 0 && required.length < leaves.length) {
    const side = leaves.filter(leaf => leaf.family !== requiredFlavor);
    const categories = [...new Set(side.map(leaf => leaf.category))].join("と");
    const { base } = mixPercents({ base: requiredGrams, side: total - requiredGrams });
    return `課題の葉が${base}％、残りは${categories}`;
  }

  const groups = new Map();
  for (const { category, grams } of leaves) groups.set(category, (groups.get(category) || 0) + grams);
  if (required.length === leaves.length || groups.size === 1) {
    const ratio = Object.values(mixPercents(Object.fromEntries(leaves.map(({ id, grams }) => [id, grams])))).join("対");
    const label = required.length ? "課題と同系統の葉" : leaves[0].category;
    return `${label}どうしで${ratio}`;
  }

  const [[category, grams], ...side] = [...groups].sort((a, b) => b[1] - a[1]);
  const { base } = mixPercents({ base: grams, side: total - grams });
  return `${category}が${base}％、残りは${side.map(([name]) => name).join("と")}`;
}

export function ballotFlavorComment(judge, mix, requiredFlavor) {
  const entries = Object.entries(mix || {}).filter(([, grams]) => Number.isFinite(grams) && grams > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!entries.length || entries.some(([id]) => !DB.flavorById[id])) return null;
  const leaves = entries.map(([id, grams]) => ({ id, grams, family: flavorFamily(id, DB.flavorById),
    category: DB.broadcast.ballotCategories?.[DB.flavorById[id].category] || "ほかの系統" }));
  const kind = entries.length === 1 ? "single" : "mix";
  const pool = DB.broadcast.judgeBallot?.[judge]?.[kind];
  if (!pool?.length) return null;
  if (!recentByPool.has(pool)) recentByPool.set(pool, []);
  const template = pickFresh(pool, recentByPool.get(pool), 2);
  const [first] = leaves;
  return kind === "single"
    ? template.replaceAll("{base}", first.family === requiredFlavor ? "課題の葉" : first.category)
    : template.replaceAll("{blend}", describeBlend(leaves, requiredFlavor));
}
