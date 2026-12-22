// ベンチの提供と自室で同じ完成品を合成する。原寸は asset_sources/blender-rigs/render.py を参照。
import { DB } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { coalShape, coalTypes } from "./coals.js";
import { equipmentBaseArt, mountedEquipmentArt, mountedHmsFit } from "./equipment-style.js";

export const servedArt = key => imgFileUrl(`ui/served/${key}.webp`);

const trayHeight = { pro: 52, tabletop: 30, stand_stainless: 56, stand_walnut: 53, c_station: 60 };

// 正面は高さ1000px、水平から10度の正射影。20cm角の部品の中心は受け皿の7cm上。
export function rigProjection(name) {
  const tray = trayHeight[name] || 51;
  const height = tray + 18.7, target = (tray + 12.7) / 2 - 1.55;
  const px = 1000 / height;
  const width = Math.round(Math.max(42 * px, 632));
  const center = 500 - (tray + 7 - target) * Math.cos(Math.PI / 18) * px;
  return { tray, height, width, center, size: 20 * px, px };
}

export function servedPart(type, equip) {
  const basic = type === "bowl" ? "silicone_bowl" : "lotos_hagal";
  const chosen = DB.equipById?.[equip?.[type]];
  const part = chosen?.type === type ? chosen : DB.equipById?.[basic] || { type, id: basic };
  return {
    id: part.id, name: part.name, shape: equipmentBaseArt(part),
    ...mountedEquipmentArt(part, DB.equipById?.[equip?.hms]),
    ...mountedHmsFit(type === "hms" ? equip?.bowl : null),
  };
}

/** 上が開いているリッドは、仕上げた時の炭の形と個数も見える。 */
export function servedLayout({ art, shape }, cs) {
  if (shape !== "tanukish_lid") return art;
  const coals = coalTypes(cs);
  const layout = coalShape(coals[0]) + coals.length;
  return layout === "flat3" ? art : `${art}-${layout}`;
}

/** 調整の炭替えで重ねる俯瞰の絵。open＝蓋を外した受け皿（リッド系は炭の無い筒）、closed＝戻した時の絵。 */
export function swapArt(name, cs) {
  const bowl = servedPart("bowl", cs?.equip), hms = servedPart("hms", cs?.equip);
  const sleeve = hms.shape === "tanukish_lid";
  return {
    bowl, hms, sleeve,
    tray: "tray_" + name,
    // シリコンはふだんアルミを見せないが、リッドを外している間は張ってある面が見える。
    base: `detail_${bowl.art}${sleeve && !bowl.art.endsWith("-deep") ? "-deep" : ""}`,
    open: `detail_${hms.art}-open`,
    closed: "detail_" + (sleeve ? servedLayout(hms, cs || {}) : hms.art + "-lid"),
  };
}
