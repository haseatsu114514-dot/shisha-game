// ベンチの提供と自室で同じ完成品を合成する。原寸は asset_sources/blender-rigs/render.py を参照。
import { DB } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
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
