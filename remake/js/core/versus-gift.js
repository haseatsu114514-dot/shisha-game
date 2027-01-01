// 水煙VSの特典案内と、本編で手渡す内容を揃える。
import { loadProgress } from "../versus/rules.js";
import { VS_ALL_SKINS } from "./tool-skins.js";

// 本編からVSの記録は読むだけ。周回を始めた後も、過去のクリアは有効。
export function hasVersusClear() {
  return loadProgress(null)?.clears > 0;
}

export const VS_RIG_SKINS = Object.freeze(VS_ALL_SKINS.filter(skin => skin.tool === "rig"));
export const VS_RAMUNE = Object.freeze({ id: "sugoi_ramune", count: 2 });
