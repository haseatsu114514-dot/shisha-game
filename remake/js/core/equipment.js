// 装備中の一式と、制作中の一台は別々のスナップショットを持つ。
import { DB } from "./data.js";
import { coalChoices, isCoal, SUPPLIED_COAL } from "./coal-stock.js";
import { hasCoalTraining } from "../craft/coals.js";
import { compatibleEquipment } from "../craft/equipment-style.js";

export function compatiblePair(bowl, hms) {
  return compatibleEquipment(DB.equipById[bowl], DB.equipById[hms]);
}

export function equipmentChoices(owner, type) {
  const owned = new Set(owner.owned);
  const ids = type === "charcoal"
    ? (hasCoalTraining(owner.flags) ? coalChoices(owner) : [SUPPLIED_COAL])
    : [...owned];
  return ids.filter(id => owned.has(id)).map(id => DB.equipById[id]).filter(item => item?.type === type);
}

// 同じ形のPROを買っても、器や色を変えるだけなら通常炭を使い続ける。
function keepCurrentCoal(owner, id) {
  return id === owner.equip?.charcoal && isCoal(id) && owner.owned.includes(id)
    && (id === SUPPLIED_COAL || hasCoalTraining(owner.flags));
}

// 旧セーブの装備を読み出す。使える器を優先し、ロートスを売った場合は陶器を探す。
// 組める一式が無ければ空き枠のまま返し、所持品やセーブ自体は変更しない。
export function currentEquipment(owner, preferred = owner.equip) {
  const first = type => {
    const ids = equipmentChoices(owner, type).map(item => item.id);
    const id = preferred?.[type];
    return ids.includes(id) ? [id, ...ids.filter(other => other !== id)] : ids;
  };
  const bowls = first("bowl"), lids = first("hms");
  const bowl = bowls.find(id => lids.some(hms => compatiblePair(id, hms))) || bowls[0];
  const hms = lids.find(id => !bowl || compatiblePair(bowl, id));
  const charcoal = keepCurrentCoal(owner, preferred?.charcoal) ? preferred.charcoal : first("charcoal")[0];
  return { ...preferred, bowl, hms, charcoal };
}

// 旧セーブで手持ちだけでは組めない場合の貸し出しは、作り始めた一台に限る。
// 炭は在庫を使う場面と店から支給される場面があるので、工程側で確定する。
export function craftEquipment(owner, preferred = owner.equip) {
  const picked = currentEquipment(owner, preferred);
  const bowl = picked.bowl || "silicone_bowl";
  const hms = compatiblePair(bowl, picked.hms) ? picked.hms : "lotos_hagal";
  return { ...preferred, bowl, hms };
}

const COLORS = { silicone_bowl: ["blue", "red"], lotos_plus: ["red"], winkwink_hagal: ["amber"] };

export function equipmentSkins(owner, skins = owner.flags?._equipment_skins) {
  return Object.fromEntries(Object.entries(COLORS)
    .filter(([id, colors]) => owner.owned.includes(id) && colors.includes(skins?.[id]))
    .map(([id]) => [id, skins[id]]));
}

// 試着後、確定時点での所持と装着条件をもう一度見る。不成立なら一切書き込まない。
export function equipSet(owner, equip, skins) {
  const { bowl, hms, charcoal } = equip;
  if (!compatiblePair(bowl, hms) || !owner.owned.includes(bowl) || !owner.owned.includes(hms)) return false;
  if (!keepCurrentCoal(owner, charcoal) && !equipmentChoices(owner, "charcoal").some(item => item.id === charcoal)) return false;
  const chosen = equipmentSkins(owner, skins);
  owner.equip = { ...owner.equip, bowl, hms, charcoal };
  if (Object.keys(chosen).length) owner.flags._equipment_skins = chosen;
  else delete owner.flags._equipment_skins;
  return true;
}
