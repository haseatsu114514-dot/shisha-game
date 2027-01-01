// 工程の並びの印。形は共通の表（core/ui-icons.js）から、本編の工程（craft/progress.js の PHASES）ごとに選ぶ
import { UI_ICONS } from "../../../core/ui-icons.js";

export const STEP_ICONS = {
  water: UI_ICONS.drop, mix: UI_ICONS.leaf, pack: UI_ICONS.pack, holes: UI_ICONS.holes, heat: UI_ICONS.fire,
  steam: UI_ICONS.steam, pull: UI_ICONS.wind, serve: UI_ICONS.bell, care: UI_ICONS.adjust,
};
export const craftIcon = (paths, viewBox = "0 0 24 24") => `<svg class="vtc-ic" viewBox="${viewBox}" aria-hidden="true">${paths}</svg>`;
