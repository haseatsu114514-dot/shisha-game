// 手持ちの台を選ぶ。装備・家の背景・制作・旧セーブ移行で共用するため、画面や state には依存しない。
import { DB } from "./data.js";
import { CUSTOM_STANDS } from "./rules.js";

export const SUMI_RIG = "home_rig_set";   // ミャア 卓上台（試作の熟練度経験値6）
export const PRO_RIG = "home_rig_pro";    // 大会公式モデルの台（試作の熟練度経験値7.5・くじの景品）
// データの読込前でも、旧セーブの装備とミャアの返却を判定できるようにする。
const FALLBACK_XP = new Map([
  [SUMI_RIG, 6], [PRO_RIG, 7.5], ["stand_stainless", 7], ["stand_walnut", 8],
  ...CUSTOM_STANDS.map(id => [id, 9]),
]);

/** 借りたミャアは自宅専用。自分の台だけを入手順で選べる。 */
export function ownedRigIds(owned) {
  return [...new Set(Array.isArray(owned) ? owned : [])].filter(id => id !== SUMI_RIG && FALLBACK_XP.has(id));
}

export function isOwnedRig(s, id) {
  return id !== SUMI_RIG && FALLBACK_XP.has(id) && Array.isArray(s?.owned) && s.owned.includes(id);
}

/** 台で家シーシャを1回したときの熟練度経験値。台でない・不明なIDは0 */
export function homeRigXp(id) {
  const gear = DB.equipById?.[id];
  const xp = Number(gear?.home_xp);
  if (gear?.type === "homeware" && Number.isFinite(xp) && xp > 0) return xp;
  return FALLBACK_XP.get(id) || 0;
}

/** 自宅は装備中の台を優先。未指定なら従来通り熟練度の伸び順、同率は公式→卓上→所持順。 */
export function pickHomeRigId(owned = [], equipped) {
  if (isOwnedRig({ owned }, equipped)) return equipped;
  const list = [...new Set([PRO_RIG, SUMI_RIG, ...owned])].filter((id) => owned.includes(id));
  return list.reduce((best, rig) => homeRigXp(rig) > (best ? homeRigXp(best) : 0) ? rig : best, null);
}

/** 自前の台がないとき、大会では公式モデルが支給される。所持品には加えない。 */
export function equippedRigId(s) {
  return pickHomeRigId(ownedRigIds(s?.owned), s?.equip?.rig) || PRO_RIG;
}

/** 自分の台が先に手に入った場合も、以後は売却してもスミさんの台を借りない。
 * 実際に卓上台を返したときだけ true。購入・くじの確定時と旧セーブ移行時に共通で使う。 */
export function closeSumiRigLoan(s) {
  if (!s.flags._sumi_rig_returned && !ownedRigIds(s.owned).length) return false;
  s.flags._sumi_rig_returned = true;
  if (!s.owned.includes(SUMI_RIG)) return false;
  s.owned = s.owned.filter(id => id !== SUMI_RIG);
  return true;
}

export const SUMI_RIG_RETURN_NOTICE = "ミャアの卓上台をスミさんに返した";
