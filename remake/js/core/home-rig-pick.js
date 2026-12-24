// 手持ちの台を選ぶ。装備・家の背景・制作・旧セーブ移行で共用するため、画面や state には依存しない。
import { DB } from "./data.js";
import { CUSTOM_STANDS } from "./rules.js";

export const SUMI_RIG = "home_rig_set";   // ミャア 卓上台（試作の熟練度経験値6）
export const PRO_RIG = "home_rig_pro";    // 大会公式モデルの台（試作の熟練度経験値7.5・くじの景品）

// 大会公式台を起点に、第二世代は得意な工程を選び、第三世代で両方を補う。
// くじの限定仕上げは同じ第三世代。所持・売買・周回の判定には現物のIDを使う。
export const RIG_STAGES = Object.freeze([
  { id: PRO_RIG, stage: 1, label: "公式" },
  { id: "stand_stainless", stage: 2, label: "吸い出し" },
  { id: "stand_walnut", stage: 2, label: "水入れ" },
  { id: "stand_custom", stage: 3, label: "両立" },
]);

export function rigStage(id) {
  const base = CUSTOM_STANDS.includes(id) ? "stand_custom" : id;
  return RIG_STAGES.find(rig => rig.id === base) ?? null;
}

export function rigStageName(id) {
  const rig = rigStage(id);
  return rig ? ["", "Ⅰ", "Ⅱ", "Ⅲ"][rig.stage] + "型・" + rig.label : "";
}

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

/** 本体の選択肢は同じ性能を一つにまとめる。装備中の現物、通常仕上げ、取得順の順で代表を選ぶ。 */
export function rigChoices(s) {
  const owned = ownedRigIds(s?.owned);
  const current = equippedRigId(s);
  return RIG_STAGES.map(stage => {
    if (owned.includes(current) && rigStage(current) === stage) return current;
    return owned.includes(stage.id) ? stage.id : owned.find(id => rigStage(id) === stage);
  }).filter(Boolean);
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
