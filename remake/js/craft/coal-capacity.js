// 台に載る炭の数。キューブは25mm角で、口の浅いHMD（内径6.3cm前後）には3個でいっぱい（オーナー 2026-12-23）。
// 立てて置くフラット（25×15mm）と、口の広いリッドは4個載る。寸法の計算は docs/shisha_reference.md。
import { DB } from "../core/data.js";
import { coalCount, coalShape, coalTypes } from "./coals.js";
import { equipmentBaseArt } from "./equipment-style.js";

export const isDeepLid = cs => equipmentBaseArt(DB.equipById?.[cs.equip?.hms]) === "tanukish_lid";
/** 調整で蓋をつけるか選べるHMDか。ロートス系・アマバースト系は蓋が外れる。リッド系は器ごと蓋なので選ばない（オーナー 2026-12-23）。 */
export const hasCareLid = cs => !isDeepLid(cs);
export const coalCapacity = cs => coalShape(coalTypes(cs, 1)[0]) === "flat" || isDeepLid(cs) ? 4 : 3;
/** 調整で一度に替えられる数。いま載っている数より少なくはしない。 */
export const careCoalLimit = cs => Math.max(coalCount(cs), coalCapacity(cs));
