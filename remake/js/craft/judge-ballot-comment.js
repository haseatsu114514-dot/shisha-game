// 投票の講評。銘柄の組み合わせごとの台本は作らず、実際に詰めた葉を文に入れる。
import { DB } from "../core/data.js";
import { pickFresh } from "../core/util.js";
import { withoutMakerPrefix } from "./served-eval.js";

const recentByPool = new WeakMap();

export function ballotFlavorComment(judge, mix, chapter) {
  const entries = Object.entries(mix || {}).filter(([, grams]) => Number.isFinite(grams) && grams > 0)
    .sort((a, b) => b[1] - a[1]);
  const leaves = entries.slice(0, 2).map(([id]) => DB.flavorById[id]);
  const names = leaves.map(leaf => leaf?.short_name || leaf?.name);
  if (!names.length || names.some(name => !name)) return null;
  const kind = entries.length === 1 ? "single" : "mix";
  const pool = DB.broadcast.judgeBallot?.[judge]?.[kind];
  if (!pool?.length) return null;
  if (!recentByPool.has(pool)) recentByPool.set(pool, []);
  const regional = DB.broadcast.tournamentBallotLines?.[chapter]?.[judge]?.[kind];
  const template = pickFresh(regional ? [...pool, ...regional] : pool, recentByPool.get(pool), 2);
  let [main, side] = names.map(withoutMakerPrefix);
  // 同じ香りの別銘柄は、メーカー名を残すと二つの葉を区別できる。
  if (main === side) [main, side] = names;
  const note = leaf => DB.broadcast.ballotAromas?.[leaf?.category] || "香り";
  return template.replaceAll("{main}", main).replaceAll("{side}", side || "")
    .replaceAll("{mainNote}", note(leaves[0])).replaceAll("{sideNote}", note(leaves[1]));
}
