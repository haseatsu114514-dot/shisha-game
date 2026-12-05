// 炭の在庫（COAL01〜03）。炭は1箱ずつ買って個数で減る消耗品。
// 家シーシャ1回で3個、大会は炭の配置の個数（立ち上げ）と、調整で交換した個数を使う。
// 大会で手持ちが足りない分は、会場が一番下のフラット炭を支給する（在庫は減らない）。店の練習・まかない・リハーサルなどは店や会場の炭で、在庫を減らさない。
import { state, cleanCoalStock } from "./state.js";
import { COAL_BOX_PIECES, COAL_STOCK_MAX, HOME_SHISHA_COALS, SUPPLIED_COAL } from "./rules.js";

export { COAL_BOX_PIECES, HOME_SHISHA_COALS, SUPPLIED_COAL };
export const COAL_IDS = Object.freeze(Object.keys(COAL_BOX_PIECES));
/** 家シーシャで先に使う順（安い通常の炭から。PRO は大会のために残す） */
const HOME_ORDER = ["flat_charcoal", "cube_charcoal", "dense_flat_charcoal", "dense_cube_charcoal"];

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

/** 箱を足す（買った・当たった）。持ち物の一覧に出るよう、初めての炭は owned にも入れる。足した個数を返す */
export function addCoalBoxes(id, boxes = 1, s = state) {
  if (!isCoal(id) || !Number.isInteger(boxes) || boxes < 1) return 0;
  s.coalStock = cleanCoalStock(s.coalStock);
  const before = coalStock(id, s);
  s.coalStock[id] = Math.min(COAL_STOCK_MAX, before + boxes * coalBoxPieces(id));
  if (Array.isArray(s.owned) && !s.owned.includes(id)) s.owned.push(id);
  return s.coalStock[id] - before;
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

/** 家シーシャができるだけの炭があるか */
export const homeCoalsReady = (s = state) => coalTotal(s) >= HOME_SHISHA_COALS;

/** 家シーシャの3個を使う。安い通常の炭から順に、種類をまたいで使う。使った内訳 { 炭のID: 個数 } を返す（足りなければ何も使わず null） */
export function useHomeCoals(s = state) {
  if (!homeCoalsReady(s)) return null;
  const used = {};
  let left = HOME_SHISHA_COALS;
  for (const id of HOME_ORDER) {
    if (!left) break;
    const n = useCoals(id, left, s);
    if (n) { used[id] = n; left -= n; }
  }
  return used;
}

/**
 * 大会で炭を使う。pieces は使う炭のIDの並び（立ち上げの配置の炭、または調整で交換する炭）。
 * 手持ちから1個ずつ使い、無い分は支給のフラット炭に替える。{ types: 実際に使う炭の並び, supplied: 支給の個数 } を返す
 */
export function useTournamentCoals(pieces, s = state) {
  let supplied = 0;
  const types = (pieces || []).map((id) => {
    if (useCoals(id, 1, s)) return id;
    supplied += 1;
    return SUPPLIED_COAL;
  });
  return { types, supplied };
}
