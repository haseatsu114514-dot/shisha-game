// 水煙VSのおまけと本編のアワードで、表示と受け取りの内容を揃える。
import { VS_ALL_SKINS } from "./tool-skins.js";

export const VS_PHRASE = "しょうりのいっぷく";
export const VS_RIG_SKINS = Object.freeze(VS_ALL_SKINS.filter(skin => skin.tool === "rig"));
export const VS_RAMUNE = Object.freeze({ id: "sugoi_ramune", count: 2 });
