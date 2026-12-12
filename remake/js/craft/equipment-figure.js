// Blenderの正投影。原点は512px四方の (228.32, 256)。取っ手の長さによらず差し口を揃える。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { compatiblePair } from "../core/equipment.js";
import { equipmentFinish } from "./equipment-style.js";

const variants = {
  silicone_bowl: { blue: "silicone_plus_blue", red: "silicone_plus_red" },
  lotos_plus: { red: "lotos_plus_red" },
  winkwink_hagal: { amber: "winkwink_amber" },
};
const file = stem => imgFileUrl(`equipment-coordinated/${stem}.webp`);
const straight = id => id?.startsWith("suyaki_") || id?.startsWith("rokuro_");
const stemOf = (id, skins) => variants[id]?.[skins[id]] || (straight(id) ? "suyaki_hagal" : id);
const glaze = id => straight(id) ? equipmentFinish(DB.equipById[id]) : null;

// 80beatの口径に合わせたHMDは専用レンダー。アルミの厚みも含めて設置高さを変える。
// ここでのアルミは外観のみ。制作の穴あけ工程の有無は holes_logic が決める。
function layers(equip, skins) {
  if (!equip || !compatiblePair(equip.bowl, equip.hms)) return null;
  const { bowl, hms } = equip;
  const foil = ["tanukish_lid", "amaburst_hms", "winkwink_hagal"].includes(hms);
  const y = bowl === "silicone_bowl" ? -49.721 : straight(bowl) ? -17.372 : 6.054;
  return {
    bowl: file(stemOf(bowl, skins) + (foil ? "_foil" : "")),
    head: file(stemOf(hms, skins) + (bowl === "hagal_80beat" ? "_slim" : "")),
    offset: y - (foil ? 1.079 : 0),
  };
}

export function equipmentImages(equip, skins = {}) {
  const pair = layers(equip, skins);
  return pair ? [pair.bowl, pair.head] : [];
}

export function equipmentFigure(equip, skins = {}) {
  const pair = layers(equip, skins);
  if (!pair) return null;
  const layer = (src, top, filter) => el("img", { src, alt: "", draggable: "false", style: {
    position: "absolute", width: "100%", height: "100%", maxWidth: "none", left: "0", top: `${top / 512 * 100}%`, filter,
  } });
  return el("span.equipment-figure", {
    "aria-hidden": "true", style: { position: "relative", display: "block", aspectRatio: "1" },
  }, [layer(pair.bowl, 0, glaze(equip.bowl)), layer(pair.head, pair.offset)]);
}

// 単品のアイコンだけは余白を切る。貰った素焼きと自作の器には既存の仕上げ色を使う。
export function equipmentIcon(item, skins = {}) {
  const { id, type } = item;
  const [cx, cy, edge] = type === "bowl"
    ? id === "silicone_bowl" ? [228, 316, 310] : straight(id) ? [228, 334, 270] : [228, 346, 248]
    : id === "amaburst_hms" ? [264, 226, 288] : id === "tanukish_lid" || id === "winkwink_hagal"
      ? [274, 178, 346] : [255, 216, 290];
  return el("span.eq-icon", { "aria-hidden": "true" }, [el("img", {
    src: file(stemOf(id, skins)), alt: "", draggable: "false",
    style: { width: `${51200 / edge}%`, height: `${51200 / edge}%`, left: `${50 - cx * 100 / edge}%`, top: `${50 - cy * 100 / edge}%`, filter: glaze(id) },
  })]);
}
