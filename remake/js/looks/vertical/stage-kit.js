// 縦画面「煙の舞台」の部品で共通に使う小物: 文字のエスケープ・改行・絵記号（24×24）。
// 試作（remake/previews/portrait-stage/app.mjs）と本編の縦画面の店番（floor.js・floor-scene.js）が同じものを使う（2026-12-02 #4639 で試作から移した）。
import { UI_ICONS } from "../../core/ui-icons.js";

export const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const plain = (text) => String(text).split("\n").map(esc).join("<br>");

// 文字の代わりに使う絵記号（24×24）。操作と状態は core/ui-icons.js の印、工程の印だけここに足す
export const ICONS = {
  ...UI_ICONS,
  work: UI_ICONS.briefcase, clock0: UI_ICONS.clock, // 試作の画面で使う名前
  thermo: '<path d="M10 14.500v-9a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v8"/>',
  bell: '<path d="M3.500 18h17M5.500 18a6.500 6.500 0 0 1 13 0M12 9v2.500"/><circle cx="12" cy="7.600" r="1.300"/>',
  cool: '<path d="M6 6l6 6 6-6M6 13l6 6 6-6"/>',
  heat: '<path d="M6 11l6-6 6 6M6 18l6-6 6 6"/>',
  pack: '<path d="M5 8h14l-1.500 5.500a4 4 0 0 1-3.900 3h-3.200a4 4 0 0 1-3.900-3zM9 20h6M12 16.500V20"/>',
  holes: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="7.300" r="1.100" class="f"/><circle cx="16.300" cy="10.500" r="1.100" class="f"/><circle cx="14.700" cy="15.700" r="1.100" class="f"/><circle cx="9.300" cy="15.700" r="1.100" class="f"/><circle cx="7.700" cy="10.500" r="1.100" class="f"/>',
  mix: '<path d="M5 19.500C5 11 11 5 19.500 4.500 19.500 13 13 19.500 5 19.500z"/><path d="M5 19.500l8.500-8.500"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.700" class="f"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>',
  coal: '<path d="M12 3.500c1 3.500 5 5.200 5 9.700a5 5 0 0 1-10 0c0-2 1-3.300 2-4.600.300 1.600 1 2.500 2 2.900-.300-2.900.200-5.400 1-8z"/>',
  water: '<path d="M12 3.500c3 4 6 7 6 10.500a6 6 0 0 1-12 0c0-3.500 3-6.500 6-10.500z"/>',
  steam: '<path d="M7 20c-2-2.500 2-4.500 0-7s2-4.500 0-7M12 20c-2-2.500 2-4.500 0-7s2-4.500 0-7M17 20c-2-2.500 2-4.500 0-7s2-4.500 0-7"/>',
  pull: '<path d="M3 9.500h10a3 3 0 1 0-3-3M3 14.500h14a3 3 0 1 1-3 3"/>',
};
ICONS.care = ICONS.bell;
export const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
