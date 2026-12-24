// 炭の在庫（COAL01〜03）。炭は1箱ずつ買って個数で減る消耗品。
// 家シーシャ1回で3個、大会は炭の配置の個数（立ち上げ）と、調整で交換した個数を使う。
// 大会で手持ちが足りない分は、会場が選んだ形の通常炭を支給する（在庫は減らない）。店の練習・まかない・リハーサルなどは店や会場の炭で、在庫を減らさない。
import { state, cleanCoalStock } from "./state.js";
import { COAL_BOX_PIECES, COAL_STOCK_MAX, HOME_SHISHA_COALS, SUPPLIED_COAL } from "./rules.js";

export { COAL_BOX_PIECES, HOME_SHISHA_COALS, SUPPLIED_COAL };
export const COAL_IDS = Object.freeze(Object.keys(COAL_BOX_PIECES));
const SHAPES = ["flat_charcoal", "cube_charcoal"];

export const isCoal = (id) => Object.hasOwn(COAL_BOX_PIECES, id);
export const coalBoxPieces = (id) => COAL_BOX_PIECES[id] || 0;
const count = (n) => Number.isInteger(n) && n > 0 ? Math.min(COAL_STOCK_MAX, n) : 0;

/** その炭の残りの個数 */
export const coalStock = (id, s = state) => isCoal(id) ? count(s?.coalStock?.[id]) : 0;
/** 全部の炭の残りの合計 */
export const coalTotal = (s = state) => COAL_IDS.reduce((sum, id) => sum + coalStock(id, s), 0);
/** 残りのある炭のID（並びは COAL_BOX_PIECES の順） */
export const coalsInStock = (s = state) => COAL_IDS.filter((id) => coalStock(id, s) > 0);

export { cleanCoalStock };

/** 持ち物の一覧に出るよう、初めての炭は owned にも入れる。在庫に入った個数を返す。 */
export function addCoalPieces(id, pieces, s = state) {
  if (!isCoal(id) || !Number.isInteger(pieces) || pieces < 1) return 0;
  s.coalStock = cleanCoalStock(s.coalStock);
  const before = coalStock(id, s);
  s.coalStock[id] = Math.min(COAL_STOCK_MAX, before + pieces);
  if (Array.isArray(s.owned) && !s.owned.includes(id)) s.owned.push(id);
  return s.coalStock[id] - before;
}

/** 買った箱・当たった箱を個数に直して足す。 */
export function addCoalBoxes(id, boxes = 1, s = state) {
  if (!Number.isInteger(boxes) || boxes < 1) return 0;
  return addCoalPieces(id, boxes * coalBoxPieces(id), s);
}

/** その炭を最大 n 個使う。使えた個数を返す（足りない分は呼び出し側が支給などで補う） */
export function useCoals(id, n, s = state) {
  const have = coalStock(id, s);
  const used = Math.min(have, Number.isInteger(n) && n > 0 ? n : 0);
  if (!used) return 0;
  s.coalStock = cleanCoalStock(s.coalStock);
  if (have - used > 0) s.coalStock[id] = have - used;
  else delete s.coalStock[id];
  return used;
}

/** 持ち物の札の文字。炭は残りの個数を添える（例「フラット炭 51個」） */
export const coalChipText = (item, s = state) => isCoal(item?.id) ? `${item.name} ${coalStock(item.id, s)}個` : item?.name ?? "";

/** 一台には同じ炭を使う。装備欄には形ごとに一枠を出し、手持ちにPROがあれば候補にする。 */
export function coalChoices(s = state) {
  const choices = [];
  for (const shape of SHAPES) {
    const dense = "dense_" + shape;
    if (coalStock(dense, s) > 0) choices.push(dense);
    else if (shape === SUPPLIED_COAL || coalStock(shape, s) || [shape, dense].includes(s.equip?.charcoal)) choices.push(shape);
  }
  return choices;
}

/** 装備した形で同じ炭を3個そろえる。残数が足りない時は、同じ形の別等級だけを試す。 */
export function homeCharcoal(s = state) {
  const equipped = isCoal(s.equip?.charcoal) ? s.equip.charcoal : SUPPLIED_COAL;
  const other = equipped.startsWith("dense_") ? equipped.slice(6) : "dense_" + equipped;
  return [equipped, other].find(id => coalStock(id, s) >= HOME_SHISHA_COALS);
}
export const homeCoalsReady = (s = state) => !!homeCharcoal(s);

/** 装備している炭が3個そろう時だけ、自宅の一台に使う。 */
export function useHomeCoals(s = state) {
  const id = homeCharcoal(s);
  if (!id) return null;
  return { [id]: useCoals(id, HOME_SHISHA_COALS, s) };
}

/** 一種類でそろえた一組。PROが一組分ない時は、同じ形の通常炭を使う。 */
export function useTournamentCoals(pieces, s = state) {
  if (!pieces?.length) return { types: [], supplied: 0 };
  const requested = isCoal(pieces[0]) ? pieces[0] : SUPPLIED_COAL;
  const type = requested.startsWith("dense_") && coalStock(requested, s) < pieces.length
    ? requested.slice("dense_".length) : requested;
  const used = useCoals(type, pieces.length, s);
  return { types: Array(pieces.length).fill(type), supplied: pieces.length - used };
}
