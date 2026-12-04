// 家シーシャに使う台の選び方（#638）。寝る前の一服（daily/home-rig.js の homeRig）と、
// その場面の背景に置く台（core/scene-art.js の寝る前の一服の卓）で同じ台を使うため、ここに1つだけ置く。
// scene-art.js は core/ui.js から読まれるので、ui.js を読む daily/home-rig.js を読めない（循環）。ここは data.js だけを読む。
import { DB } from "./data.js";

export const SUMI_RIG = "home_rig_set";   // ミャア 卓上台（試作の熟練度経験値6）
export const PRO_RIG = "home_rig_pro";    // 大会公式モデルの台（試作の熟練度経験値7.5・くじの景品）
const FALLBACK_XP = { [SUMI_RIG]: 6, [PRO_RIG]: 7.5 };

/** 台で家シーシャを1回したときの熟練度経験値。台でない・不明なIDは0 */
export function homeRigXp(id) {
  const gear = DB.equipById?.[id];
  const xp = Number(gear?.home_xp);
  if (gear?.type === "homeware" && Number.isFinite(xp) && xp > 0) return xp;
  return FALLBACK_XP[id] || 0;
}

/** 家で使う台のID（持っている中で一番伸びのいい台。同じなら大会公式モデル→卓上台→所持順）。なければ null */
export function pickHomeRigId(owned = []) {
  const list = [...new Set([PRO_RIG, SUMI_RIG, ...owned])].filter((id) => owned.includes(id));
  return list.reduce((best, rig) => homeRigXp(rig) > (best ? homeRigXp(best) : 0) ? rig : best, null);
}
