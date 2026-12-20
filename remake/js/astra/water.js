// 試遊版の水入れ。水面の反射は本編と共通、こちらでは水音を同期する。
import { waterView } from "../looks/vertical/craft/water.js";

let installed = false;
export function installWater(onFlow) {
  if (installed) return;
  installed = true;
  const create = waterView.create;
  waterView.create = kit => create({ ...kit, reflections: true, onFlow });
}
