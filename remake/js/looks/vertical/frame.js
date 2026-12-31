import { addStoreView, storeView } from "./store-view.js";
import { addBackgroundDetail, backgroundDetail, tonariRoom } from "./background-details.js";
// 縦画面「煙の舞台」（C案）の外枠。土台は上画面6：下画面4（VPN09）。上画面＝絵（背景・立ち絵・地図・盤）と、その下端に重ねる
// テロップ・札・返事。下画面＝補助ボタンの段と輪の十字キー・丸ボタンで、どの場面でも同じ位置に置く（指を置いたまま遊べるように）。
// 見た目は css/look-vertical.css（下画面の高さは --ctrl-h。試作の会話画面と同じ・VPN16）。寸法は試作（remake/previews/portrait-stage/）と同じ比で、スマホの幅 39 を 1 単位（--u）として組む。
// 中身（どの絵・どの文・どのボタン）は場面ごとの部品（looks/vertical/*.js）が入れる。ここは置き場所と押した時の振り分けだけ。
import { RESOURCE_ICONS } from "../../core/resource-icons.js";
import { state } from "../../core/state.js";
import { currentCity } from "../../core/city-locations.js";
import { equippedSkin } from "../../core/tool-skins.js";
import { sourceVisible } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { dotVerticalFocus } from "../../core/dot-art.js";
import { addHomeWindowRain, frameHeldRig, lightHomeRig } from "./home-light.js";
import { installPressFeel } from "./press-feel.js";

/*! Phosphor Icons — Gear Bold (256 × 256 → 24 × 24)
 * https://github.com/phosphor-icons/core/blob/2b75f3ad12b420c9504ef05df8d2564a28f8500e/assets/bold/gear-bold.svg
 * MIT License
 *
 * Copyright (c) 2023 Phosphor Icons
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const VN_GEAR = '<path class="f" transform="scale(.09375)" d="M128,76a52,52,0,1,0,52,52A52.06,52.06,0,0,0,128,76Zm0,80a28,28,0,1,1,28-28A28,28,0,0,1,128,156Zm92-27.21v-1.58l14-17.51a12,12,0,0,0,2.23-10.59A111.75,111.75,0,0,0,225,71.89,12,12,0,0,0,215.89,66L193.61,63.5l-1.11-1.11L190,40.1A12,12,0,0,0,184.11,31a111.67,111.67,0,0,0-27.23-11.27A12,12,0,0,0,146.3,22L128.79,36h-1.58L109.7,22a12,12,0,0,0-10.59-2.23A111.75,111.75,0,0,0,71.89,31.05,12,12,0,0,0,66,40.11L63.5,62.39,62.39,63.5,40.1,66A12,12,0,0,0,31,71.89,111.67,111.67,0,0,0,19.77,99.12,12,12,0,0,0,22,109.7l14,17.51v1.58L22,146.3a12,12,0,0,0-2.23,10.59,111.75,111.75,0,0,0,11.29,27.22A12,12,0,0,0,40.11,190l22.28,2.48,1.11,1.11L66,215.9A12,12,0,0,0,71.89,225a111.67,111.67,0,0,0,27.23,11.27A12,12,0,0,0,109.7,234l17.51-14h1.58l17.51,14a12,12,0,0,0,10.59,2.23A111.75,111.75,0,0,0,184.11,225a12,12,0,0,0,5.91-9.06l2.48-22.28,1.11-1.11L215.9,190a12,12,0,0,0,9.06-5.91,111.67,111.67,0,0,0,11.27-27.23A12,12,0,0,0,234,146.3Zm-24.12-4.89a70.1,70.1,0,0,1,0,8.2,12,12,0,0,0,2.61,8.22l12.84,16.05A86.47,86.47,0,0,1,207,166.86l-20.43,2.27a12,12,0,0,0-7.65,4,69,69,0,0,1-5.8,5.8,12,12,0,0,0-4,7.65L166.86,207a86.47,86.47,0,0,1-10.49,4.35l-16.05-12.85a12,12,0,0,0-7.5-2.62c-.24,0-.48,0-.72,0a70.1,70.1,0,0,1-8.2,0,12.06,12.06,0,0,0-8.22,2.6L99.63,211.33A86.47,86.47,0,0,1,89.14,207l-2.27-20.43a12,12,0,0,0-4-7.65,69,69,0,0,1-5.8-5.8,12,12,0,0,0-7.65-4L49,166.86a86.47,86.47,0,0,1-4.35-10.49l12.84-16.05a12,12,0,0,0,2.61-8.22,70.1,70.1,0,0,1,0-8.2,12,12,0,0,0-2.61-8.22L44.67,99.63A86.47,86.47,0,0,1,49,89.14l20.43-2.27a12,12,0,0,0,7.65-4,69,69,0,0,1,5.8-5.8,12,12,0,0,0,4-7.65L89.14,49a86.47,86.47,0,0,1,10.49-4.35l16.05,12.85a12.06,12.06,0,0,0,8.22,2.6,70.1,70.1,0,0,1,8.2,0,12,12,0,0,0,8.22-2.6l16.05-12.85A86.47,86.47,0,0,1,166.86,49l2.27,20.43a12,12,0,0,0,4,7.65,69,69,0,0,1,5.8,5.8,12,12,0,0,0,7.65,4L207,89.14a86.47,86.47,0,0,1,4.35,10.49l-12.84,16.05A12,12,0,0,0,195.88,123.9Z"/>';

// 文字の代わりに使う絵記号（24×24・線画。試作の ICONS と同じ形）
export const ICONS = {
  ...RESOURCE_ICONS,
  photo: '<path d="M3 4h18v17H3zM3 17l6-6 4 4 3-3 5 5"/><circle cx="15" cy="8.5" r="1.4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M4 10h16"/><rect x="8" y="13" width="3" height="3" rx=".5" class="f"/>',
  chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.5" cy="7" r="1.3" class="f"/><circle cx="4.5" cy="12" r="1.3" class="f"/><circle cx="4.5" cy="17" r="1.3" class="f"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 4 20 0M12 13v3"/>',
  bag: '<path d="M5 10a7 7 0 0 1 14 0v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><rect x="8" y="12" width="8" height="6" rx="1.5"/>',
  growth: '<path d="M12 14V9M5 15v-4h14v4"/><circle cx="12" cy="5.5" r="2.5"/><rect x="2.5" y="15" width="5" height="5" rx="1"/><rect x="9.5" y="15" width="5" height="5" rx="1"/><rect x="16.5" y="15" width="5" height="5" rx="1"/>',
  wide: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  near: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" class="f"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  note: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.6" cy="17.6" r="2.4" class="f"/><circle cx="16.6" cy="15.6" r="2.4" class="f"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" class="f"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  speed: '<path d="M4 6h12M4 11h8M4 16h10M4 20.5h5M16 12.5l4 4-4 4"/>',
  shake: '<rect x="8" y="4" width="8" height="16" rx="1.6"/><path d="M4.5 7.5v3l-2 1.5 2 1.5v3M19.5 7.5v3l2 1.5-2 1.5v3"/>',
  bang: '<path d="M12 4.5v9.5"/><circle cx="12" cy="18.7" r="1.4" class="f"/>',
  log: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4 4.5V9h4.5"/><path d="M12 8v4.5l3 2"/>',
  auto: '<path d="M8 5.5v13l11-6.5z" class="f"/>',
  skip: '<path d="M4 6v12l8-6zM13 6v12l8-6z" class="f"/>',
  book: '<path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5zM12 6.5v13"/>',
  vnGear: VN_GEAR,
  gear: '<circle cx="12" cy="12" r="3.3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  help: '<path d="M8.5 9a3.5 3.5 0 1 1 5.6 2.8c-1.2.9-2.1 1.6-2.1 3.2"/><circle cx="12" cy="19" r="1.3" class="f"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  think: '<path d="M7 15a4 4 0 0 1-.5-7.9 5 5 0 0 1 9.6-.9A4.2 4.2 0 0 1 17 15z"/><circle cx="8.5" cy="18.5" r="1.2"/><circle cx="5.5" cy="21" r=".8"/>',
  board: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  pin: '<path d="M12 21s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12z"/><circle cx="12" cy="9" r="2.3"/>',
  shisha: '<path d="M8 3h8l-1.5 4h-5L8 3zM12 7v6M9.5 13h5l2 5v1a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-1l2-5zM15 14h2.5a3.5 3.5 0 0 0 0-7h-1"/>',
  shop: '<path d="M5 8h14l1 13H4L5 8zM9 9V6a3 3 0 0 1 6 0v3"/>',
  flask: '<path d="M10 3h4M11 3v5.2L5.6 18a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3L13 8.2V3"/><path d="M8.2 15h7.6"/>',
  home: '<path d="M3 11l9-8 9 8M5.5 9v12H18.5V9M10 21v-7h4v7"/>',
  bed: '<path d="M3 6v14m18-3v3M3 17h18v-3a2 2 0 0 0-2-2h-8v5M3 14h8"/><rect x="4.5" y="10" width="5" height="4" rx="1.5"/>',
  game: '<path d="M8 7h8a4 4 0 0 1 4 3.2l1 5a2.4 2.4 0 0 1-4 2.2L14.7 15H9.3L7 17.4a2.4 2.4 0 0 1-4-2.2l1-5A4 4 0 0 1 8 7zM8 9.5V14M5.8 11.8h4.4"/><circle cx="16" cy="10.3" r="1" class="f"/><circle cx="18" cy="12.8" r="1" class="f"/>',
  record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 11a5.6 5.6 0 0 1 4.5-4.5M17.5 13a5.6 5.6 0 0 1-4.5 4.5"/>',
  train: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M9 18l-3 3M15 18l3 3"/><circle cx="9" cy="14.5" r="1" class="f"/><circle cx="15" cy="14.5" r="1" class="f"/>',
  truck: '<path d="M4 16H2V5h12v11H8m6-8h4l4 4v4h-2m-4 0h-2m0-4h8"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
  plane: '<path d="M10 5a2 2 0 0 1 4 0v4l7 5v3l-7-2v3l2 2v1l-4-1-4 1v-1l2-2v-3l-7 2v-3l7-5z"/>',
  cup: '<path d="M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8zM16 9h2a2.5 2.5 0 0 1 0 5h-2M3 21h16M8 3v2M12 3v2"/>',
  sandboard: '<path d="M2 17c3-4 6-4 9-1s6 4 11 3M4 5l13 7c2 1 3 1 5 0M8 7l1-2m4 5 1-2"/>',
  fish: '<path d="M2.5 12c3.6-6.4 9.4-6.4 13 0-3.6 6.4-9.4 6.4-13 0ZM15.5 12l5.5-4v8z"/><circle cx="7.5" cy="11" r="1" class="f"/>',
  hotBath: '<path d="M3 13h18v1a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 19l-1 2m13-2 1 2M7 10c-3-2 3-4 0-6m5 6c-3-2 3-4 0-6m5 6c-3-2 3-4 0-6"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 14v4m-4 3h8l-1-3H9z"/>',
  pottery: '<path d="M6 3h12M8 3v3c0 2-4 4-4 8a7 7 0 0 0 3 6h10a7 7 0 0 0 3-6c0-4-4-6-4-8V3M5 12h14"/>',
  dumbbell: '<path d="M7 12h10M3 9H1v6h2m18-6h2v6h-2"/><rect x="3" y="6" width="4" height="12" rx="1"/><rect x="17" y="6" width="4" height="12" rx="1"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/>',
  slot: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M9 6v12M15 6v12"/>',
  flame: '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>',
  dots: '<circle cx="5.5" cy="12" r="1.7" class="f"/><circle cx="12" cy="12" r="1.7" class="f"/><circle cx="18.5" cy="12" r="1.7" class="f"/>',
};
export const icon = (name) => `<svg class="vt-ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.dots}</svg>`;
const TRI = '<svg viewBox="0 0 24 24" aria-hidden="true" class="vt-tri"><path d="M12 5l8 13H4z" fill="currentColor"/></svg>';
// 丸ボタンの顔（試作の BTN と同じ。決める時は漢字の「決定」、送る時は下向きの山）
const FACES = {
  ok: { label: "決定", text: "決定" },
  go: { label: "行く", text: "決定" },
  next: { label: "次へ", svg: '<path d="M8.5 11.5l7.5 8 7.5-8"/>' },
  rest: { label: "選べない", svg: '<path d="M20.5 5.5a11 11 0 1 0 6 15.5 9 9 0 0 1-6-15.5z"/>' },
  close: { label: "閉じる", text: "閉じる" },
};

/** 外枠を作る。handlers: { dir(dir), a(), chip(id), tapPicture(), tapTelop() } は場面の振り分け（vertical.js）が受ける。 */
export function createFrame(handlers) {
  const amb = el("img.vt-amb", { alt: "", "aria-hidden": "true", draggable: "false" });
  const picture = el("div.vt-pic", { dataset: { test: "vt-picture" } });
  const veil = el("i.vt-veil", { "aria-hidden": "true" });
  const hud = el("div.vt-hud", { dataset: { test: "vt-hud" } });
  const telop = el("div.vt-telop", { dataset: { test: "vt-telop" } });
  const chips = el("div.vt-chips", { dataset: { test: "vt-chips" } });
  const dpad = el("div.vt-dpad.idle", { role: "group", "aria-label": "十字キー", dataset: { test: "vt-dpad" } });
  const buttonA = el("button.vt-a", { type: "button", dataset: { test: "vt-a" } });
  const ctrl = el("div.vt-ctrl", [chips, dpad, buttonA]);
  const body = el("div.vt-body", [telop, ctrl]);
  const over = el("div.vt-over", { hidden: true, dataset: { test: "vt-over" } });
  const notices = el("div.vt-notices", { role: "status", dataset: { test: "vt-notices" } });
  // 外枠が転換中に隠れても、専用通知の要素は外したり作り直したりしない。
  const affinityLayer = el("div.vt-affinity-layer", { "data-paused": true });
  const root = el("div.vt-shell", { hidden: true, lang: "ja", dataset: { test: "vt-shell", scene: "", kind: "" } },
    [amb, picture, veil, hud, body, over, notices]);
  // 押した手応え（指を置いた瞬間に沈み、軽いタップでも一拍残る）。作る場面のボタンも .vt-over の中なので同じに効く
  installPressFeel(root);

  // 十字キー: 4つの扇の形の押し場所。押せる向きだけ明るく、役割の絵記号を小さく添える
  const keys = {};
  for (const dir of ["up", "left", "right", "down"]) {
    keys[dir] = el(`button.vt-dp.vt-dp-${dir}`, { type: "button", dataset: { dir, test: `vt-dp-${dir}` }, "aria-label": dir });
    keys[dir].addEventListener("click", (event) => { event.stopPropagation(); if (keys[dir].classList.contains("live")) handlers.dir?.(dir); });
    dpad.append(keys[dir]);
  }
  buttonA.addEventListener("click", (event) => { event.stopPropagation(); if (!buttonA.disabled) handlers.a?.(); });
  chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".vt-chip");
    if (!chip || chip.disabled) return;
    event.stopPropagation();
    handlers.chip?.(chip.dataset.id);
  });
  picture.addEventListener("click", () => handlers.tapPicture?.());
  telop.addEventListener("click", (event) => {
    if (event.target.closest("button, a, input, select, textarea")) return;
    handlers.tapTelop?.();
  });

  let ambSrc = "", chipSigs = null, padSig = "", hudSig = "";
  const toastRows = new WeakMap();
  let previousNotices = [];

  /** 外枠全体の背景（ぼかした場の絵）。 */
  function setAmbient(url) {
    if (url === ambSrc) return;
    ambSrc = url || "";
    if (ambSrc) amb.src = ambSrc; else amb.removeAttribute("src");
    amb.hidden = !ambSrc;
  }

  /** 補助ボタンの段（案1「名前つきの段」）。items: [{ id, icon, label, name, badge, fire, on, disabled }]
   *  badge は右上の赤丸（LIME の未読・受け取れるアワードの数など）、fire は左上の火の印（MENU の未使用の火種の数）。 */
  function setChips(items, keepId) {
    const sigs = items.map((item) => JSON.stringify([item.id, item.icon, item.label, item.name || "", item.badge || "", item.fire || "", item.on ?? null, !!item.disabled]));
    const sameLength = sigs.length === chipSigs?.length;
    if (sameLength && sigs.every((sig, i) => sig === chipSigs[i])) return;
    const keepIndex = keepId == null ? -1 : items.findIndex((item) => item.id === keepId);
    const kept = chips.children[keepIndex];
    const chipHtml = (item) => `${icon(item.icon)}<span>${escapeHtml(item.label)}</span>${item.badge ? `<em>${escapeHtml(String(item.badge))}</em>` : ""}${item.fire ? `<em class="fire">${escapeHtml(String(item.fire))}</em>` : ""}`;
    // 地図の切替はラベルと絵だけが替わる。ボタン本体を残して軽いタップの沈みとキーボードのフォーカスを保つ。
    if (sameLength && keepIndex >= 0 && kept?.dataset.id === keepId && sigs.every((sig, i) => i === keepIndex || sig === chipSigs[i])) {
      const item = items[keepIndex];
      kept.disabled = !!item.disabled;
      kept.classList.toggle("on", !!item.on);
      kept.setAttribute("aria-label", item.name || item.label);
      if (item.on == null) kept.removeAttribute("aria-pressed"); else kept.setAttribute("aria-pressed", String(!!item.on));
      kept.innerHTML = chipHtml(item);
    } else {
      const focusId = chips.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      chips.replaceChildren(...items.map((item) => el(`button.vt-chip${item.on ? ".on" : ""}`, {
        type: "button", disabled: !!item.disabled, dataset: { id: item.id, test: `vt-chip-${item.id}` }, "aria-label": item.name || item.label,
        "aria-pressed": item.on == null ? null : String(!!item.on),
        html: chipHtml(item),
      })));
      if (focusId) [...chips.children].find(chip => chip.dataset.id === focusId)?.focus({ preventScroll: true });
    }
    chipSigs = sigs;
    root.dataset.chips = String(items.length);
  }

  /**
   * 十字キーと丸ボタン。dirs: 押せる向き（["up","down"] など）。marks: { up: ["wide","全体"] } 役割の絵記号と読み上げ名。
   * a: { face: "ok"|"go"|"next"|"rest"|"close", label, disabled, hot }。a が null なら丸ボタンを押せない形（薄く）にする（隠さない）。
   */
  function setPad({ dirs = [], marks = {}, a = null } = {}) {
    const sig = JSON.stringify([dirs, marks, a]);
    if (sig === padSig) return;
    padSig = sig;
    dpad.classList.toggle("idle", !dirs.length);
    for (const [dir, key] of Object.entries(keys)) {
      const live = dirs.includes(dir);
      key.classList.toggle("live", live);
      key.tabIndex = live ? 0 : -1;
      key.setAttribute("aria-hidden", String(!live));
      const mark = marks[dir];
      key.innerHTML = `${TRI}${mark ? icon(mark[0]) : ""}`;
      key.setAttribute("aria-label", mark?.[1] || { up: "上", down: "下", left: "左", right: "右" }[dir]);
    }
    // 丸ボタンは消さない（押せない時は薄く残す）。どの場面でも同じ所に指を置いておけるように（VPN09）
    const face = FACES[a?.face] || FACES.ok;
    buttonA.disabled = !a || !!a.disabled;
    buttonA.classList.toggle("idle", !a);
    buttonA.classList.toggle("hot", !!a?.hot);
    buttonA.setAttribute("aria-label", a?.label || face.label);
    buttonA.dataset.face = a ? (a.face || "ok") : ""; // キーボードの Esc は「閉じる」の時だけ丸ボタンを押す（vertical/keyboard.js）
    const label = a?.text || face.text;
    buttonA.innerHTML = !a ? ""
      : face.text
      ? `<span class="vt-a-t${[...label].length > 2 ? " small" : ""}" style="--letters: ${[...label].length}">${escapeHtml(label)}</span>`
      : `<span class="vt-a-t"><svg class="vt-glyph" viewBox="0 0 32 32" aria-hidden="true">${face.svg}</svg></span>`;
  }

  /**
   * 上の表示。kind "map": 左に章と日付、右に一列でレベル・体力・お金（試作 VPL16）。kind "place": 場所の名前だけ。"none": 出さない。
   * model: { place, sub, level, xp, stamina, track, health, money, effects }
   */
  function setHud(kind, model = {}) {
    const sig = JSON.stringify([kind, model]);
    if (sig === hudSig) return;
    hudSig = sig;
    root.dataset.hud = kind;
    if (kind === "none" || (!model.place && kind === "place")) { hud.replaceChildren(); return; }
    const where = el("div.vt-where", [el("b", { text: model.place || "" }), model.sub ? el("small", { text: model.sub, dataset: model.sub.length > 8 ? { long: "" } : {} }) : null]);
    if (kind !== "map") { hud.replaceChildren(where); return; }
    const stats = el("span.vt-pill", { dataset: { test: "vt-stats" } }, [
      model.level ? el("span.vt-lv", { "aria-label": `レベル${model.level}` }, [el("small", { text: "Lv" }), el("b", { text: String(model.level) })]) : null,
      model.level ? el("span.vt-bar.xp", { style: { "--v": `${Math.round((model.xp ?? 0) * 100)}%` } }, [el("i")]) : null,
      model.hasStamina ? el("i.vt-sep") : null,
      model.hasStamina ? el("span", { html: icon("heart"), class: "vt-heart" }) : null,
      model.hasStamina ? el("span.vt-bar.st", {
        style: { "--v": `${Math.round(model.stamina ?? 0)}%`, "--track": String(model.track ?? 1) }, dataset: { health: model.health || "" },
        role: "img", "aria-label": `体力 ${Math.round(model.stamina ?? 0)}%`,
      }, [el("i")]) : null,
      model.money ? el("i.vt-sep") : null,
      model.money ? el("span", { html: icon("coin"), class: "vt-coin" }) : null,
      model.money ? el("b.vt-money", { text: model.money }) : null,
    ]);
    const effects = model.effects?.length ? el("div.vt-map-effects", { role: "group", "aria-label": "効果中" },
      model.effects.map(({ id, label, image, remaining, show }) => el("button.vt-map-effect", {
        type: "button", "aria-label": label, dataset: { test: `vt-effect-${id}`, remaining }, onclick: show,
      }, [el("img", { src: image, alt: "" }), el("b", { text: String(remaining), "aria-hidden": "true" })]))
    ) : null;
    hud.replaceChildren(where, el("div.vt-stats", [stats, effects]));
  }

  /** 上に重ねる知らせ（トースト・報酬の札）。 */
  function setNotices(lines) {
    const list = lines.filter(Boolean).slice(-3);
    const rows = list.map(item => {
      if (typeof item === "string") return item;
      let row = toastRows.get(item);
      if (row) return row;
      if (item.receipt) {
        const { art, icon: mark, name, stamp } = item.receipt;
        row = el("div.vt-notice.vt-receipt", [
          art || mark ? el("i.vt-receipt-art", [art ? art() : el("span", { html: icon(mark) })]) : null,
          el("div", [name ? el("b", { text: name }) : null, el("span", { text: item.textContent })]),
          stamp ? el("strong.vt-done", { text: "達成" }) : null,
        ]);
      } else {
        const kind = item.classList.contains("good") ? "good" : item.classList.contains("warn") ? "warn" : "";
        const content = item.classList.contains("toast-summary")
          ? [...item.children].map(node => node.cloneNode(true))
          // 効果の目印（「魅」「察」）は元の札だけの飾り。文の頭に続けて読ませない
          : (item.querySelector(".toast-badge + span") || item).textContent.trim();
        row = el("div.vt-notice", { dataset: kind ? { kind } : {} }, [
          kind ? el("span.vt-notice-mark", { text: kind === "good" ? "✓" : "！", "aria-hidden": "true" }) : null,
          el("span.vt-notice-text", content),
        ]);
      }
      toastRows.set(item, row);
      return row;
    });
    if (rows.length === previousNotices.length && rows.every((row, i) => row === previousNotices[i])) return;
    previousNotices = rows;
    // 同時に届いた別の通知が消えても、残っている判子は押し直さない。
    const nodes = rows.map(row => typeof row === "string" ? el("div.vt-notice", { text: row }) : row);
    for (const child of [...notices.children]) if (!nodes.includes(child)) child.remove();
    nodes.forEach((node, i) => {
      if (notices.children[i] !== node) notices.insertBefore(node, notices.children[i] || null);
    });
  }

  /** 場面の色（名前の線・押せる所の光）。 */
  function setAccent(color) {
    if (root.style.getPropertyValue("--acc") !== color) root.style.setProperty("--acc", color || "#c3b0ff");
  }

  /** 場面の切り替えで、前の場面が残した物を片付ける。 */
  function reset() {
    // 各画面が保持する空の背景枠に、前の場面の画像や動画を残さない。
    const bg = picture.querySelector(":scope > .vt-bg[data-sig]");
    if (bg) {
      bg.replaceChildren();
      delete bg.dataset.sig;
    }
    picture.replaceChildren();
    telop.replaceChildren();
    over.replaceChildren();
    over.hidden = true;
    delete picture.dataset.kind;
    chipSigs = null;
    padSig = hudSig = "";
    setChips([]);
    setPad({});
    setHud("none");
  }

  return {
    root, picture, telop, over, hud, ctrl, chips, dpad, buttonA, affinityLayer,
    setAmbient, setChips, setPad, setHud, setNotices, setAccent, reset,
    mount() { document.body.append(root, affinityLayer); },
    unmount() { affinityLayer.remove(); root.remove(); },
  };
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

/** 本編の画面の要素へタップを中継する（pointerdown → pointerup → click）。 */
export function relayTap(target) {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  const init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
  const pointer = (type) => (typeof PointerEvent === "function"
    ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: "touch", isPrimary: true }) : new MouseEvent(type, init));
  target.dispatchEvent(pointer("pointerdown"));
  target.dispatchEvent(pointer("pointerup"));
  target.dispatchEvent(new MouseEvent("click", init));
}

// 長押しの中継に使う指の番号（本物の指・マウスの番号とぶつからない数）
const HOLD_POINTER = 0x7654;
/**
 * 本編の要素へ長押しを中継する（押した時に pointerdown を送り、返す関数を呼ぶと pointerup を送る。click は送らない）。
 * 本編のボタンは押された指を自分へ捕まえる（setPointerCapture）ことがあるが、外枠の指は外枠のボタンが捕まえているので、
 * 送る間だけ捕まえる口を空にする（本物の指が見えない本編のボタンへ移ると、指の動きで「ボタンの外へ出た」と判断されて止まる）。
 */
export function relayPress(target) {
  if (!target) return () => {};
  const send = (type) => {
    const rect = target.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, button: 0, buttons: type === "pointerdown" ? 1 : 0 };
    const event = typeof PointerEvent === "function"
      ? new PointerEvent(type, { ...init, pointerId: HOLD_POINTER, pointerType: "touch", isPrimary: true }) : new MouseEvent(type, init);
    const own = Object.prototype.hasOwnProperty.call(target, "setPointerCapture");
    if (!own) target.setPointerCapture = () => {};
    try { target.dispatchEvent(event); } finally { if (!own) delete target.setPointerCapture; }
  };
  send("pointerdown");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    send("pointerup");
  };
}

/** 本編の背景の層（#bg の .bg-img）のうち、いちばん上に見えているもの。 */
export function liveBackground() {
  const layers = [...document.querySelectorAll("#bg > .bg-img")].filter((node) => (parseFloat(getComputedStyle(node).opacity) || 0) > 0.01);
  return layers.at(-1) || null;
}

// 縦画面の切り抜き位置。原画の中央から外れた見せ場に合わせる。
const SCENE_FOCUS = {
  "bg_ch2_kumicho_landing.png": 68, // 侠煙堂の表札・防犯カメラと右の鉄扉
  "bg_ch2_rei_entry.png": 60, // クラウドの店の赤い幕を中央に、両脇のギターまで
};

// 原画の中央を切ると外窓が画面の外になる店・部屋。雨の日だけ窓側を少し広く見せる。
// 画面側が指定する構図（制作中の台など）は常に優先し、別の画風には適用しない。
const RAIN_WINDOW_FOCUS = {
  yuzugaya_aquarium: 34, yuzugaya_c_station: 65, yuzugaya_shop: 24, yuzugaya_sento: 18,
  ageha_cafe: 14, axe_lounge: 13, ch3_saku_video: 73, doctor_lab: 35, kumogama_studio: 81,
  longlong_shop: 62, ramen_counter: 18, shisha9000: 27, smoke_lab: 26, smoke_lab_duel: 26,
  steve_shop: 84, volk_shop: 22,
};

/** 背景の層を、縦の絵の場所へ写す（絵を覆う大きさに置き直す。店の台を重ねた SVG もそのまま写す）。
 * focusX を渡さない時は、ドット絵・雨天の外窓・背景固有の位置の順に使い、無ければ中央。 */
export function mirrorBackground(host, scene = {}, node = liveBackground()) {
  const { focusX: askedX = null, focusY = 40, dialogueId = "" } = scene;
  // 冒頭の2場面は背景画像ではなく、手元・煙・店内を重ねた舞台。
  if (node?.matches(".cold-open, .tonari-opening")) {
    const kind = node.matches(".cold-open") ? "cold-open" : "tonari-opening";
    if (host.dataset.sig !== kind) {
      const copy = node.cloneNode(true);
      copy.removeAttribute("data-test");
      copy.classList.remove("bg-img");
      copy.classList.add("vt-opening");
      host.replaceChildren(copy);
      if (kind === "tonari-opening") host.append(tonariRoom("tonari-dusk"));
      host.dataset.sig = kind;
    }
    const copy = host.firstElementChild;
    const shot = node.dataset.portraitShot || node.dataset.shot;
    if (copy.dataset.shot !== shot) copy.dataset.shot = shot;
    // コールドオープンの録画のカットは、後から src が入る（scenes/coldopen.js）
    const arts = node.querySelectorAll("img");
    copy.querySelectorAll("img").forEach((img, i) => { if (!img.src && arts[i]?.src) img.src = arts[i].src; });
    copy.classList.toggle("out", node.classList.contains("out"));
    copy.style.setProperty("--opening-scale", Math.max(host.clientWidth / 1280, host.clientHeight / 720));
    return "";
  }
  const cs = node ? getComputedStyle(node) : null;
  const art = node?.querySelector(":scope > svg.scene-art");
  const kemuriya = node?.dataset.sceneBg === "kemurikusa.png" && (dialogueId === "ch1_naru_first" || dialogueId === "ch1_naru_promise");
  // 共通の静止背景と地図の下地は絵ではない。紋様の data URI を絵として写さず、共通の暗色として写す（紫タイル廃止）。
  const plain = node?.classList.contains("common") ? "common" : node?.classList.contains("map-fallback") ? "map-fallback" : "";
  const url = plain ? "" : cssUrl(cs?.backgroundImage);
  // SVG で重ねた絵（台・映画館のスクリーン）は、いちばん下の背景の絵の URL で切り抜き位置を決める
  const baseUrl = url || art?.querySelector("image")?.getAttribute("href") || "";
  const black = !node || node.classList.contains("black");
  const holdingHose = dialogueId === "home_shisha_night";
  const hose = holdingHose && equippedSkin(state, "hose");
  const finish = holdingHose && equippedSkin(state, "rig");
  // 縦専用では #viewport ごと非表示なので、背景と一緒に雨も写す。暗転・旧背景には重ねない。
  const weather = !black && !plain && node?.matches("#bg > .bg-img:last-child")
    ? document.getElementById("weather") : null;
  const showRain = weather?.childElementCount && !weather.hidden
    && !(weather.dataset.mode === "indoor" && /\/(?:dot|photo2?)\//.test(baseUrl));
  const windowFocus = showRain && weather.dataset.mode === "indoor"
    ? RAIN_WINDOW_FOCUS[node.dataset.sceneBg?.replace(/^bg_/, "").replace(/(?:_day|_night)?\.png$/, "")] : null;
  const sceneFocus = SCENE_FOCUS[node?.dataset.sceneBg] ?? 50;
  const detail = backgroundDetail(node?.dataset.sceneBg, baseUrl, scene, state);
  // 食事と計器が主題の時は雨の日もカウンターと壁の中央を見せる。
  const centered = /^(noodles|cloth-|dials-)/.test(detail);
  const focusX = askedX ?? dotVerticalFocus(baseUrl) ?? (centered ? sceneFocus : windowFocus ?? sceneFocus);
  const artX = kemuriya && !/\/backgrounds\/dot\//.test(url) ? 79 : focusX;
  // 切り抜き位置を SVG の viewBox で決める時は、絵の場所の大きさが変わったら置き直す
  const boxSig = art && (holdingHose || focusX !== 50) ? `${host.clientWidth}x${host.clientHeight}:${hose?.id || ""}:${finish?.id || ""}` : "";
  const rainSig = showRain ? weather.dataset.view + weather.dataset.sky : "";
  const screenSig = art?.querySelector("g.cinema-screen")?.dataset.scene || ""; // 映画館の紙芝居の場面が替わったら写し直す
  // 店内は空の色に合わせた縦の原画。元の背景も読み込み中・失敗時に残す。
  const room = /^bg_tonari_inside(?:_overcast)?(?:_(day|night))?\.(?:png|webp)$/.exec(node?.dataset.sceneBg || "");
  const time = room?.[1] || (state?.slot ? "night" : "day");
  const interior = room && !art && !black && !/\/(dot|photo2?)\//.test(url)
    ? "tonari-" + (showRain && time === "day" ? "rain" : time) : "";
  const store = !black && !plain && storeView(node?.dataset.sceneBg, baseUrl, {
    // 丼・計器のときも窓側には雨用の絵を使い、カメラは小物の中央に保つ。
    rain: windowFocus != null && (artX === windowFocus || centered), kemuriya, time,
  });
  const sig = `${store}|${detail}|${interior}|${baseUrl}|${art ? art.outerHTML.length : 0}|${node?.dataset.homeRigs || ""}|${cs?.filter || ""}|${black}|${plain}|${focusX},${focusY}|${kemuriya},${holdingHose}|${boxSig}|${screenSig}|${rainSig}`;
  if (host.dataset.sig === sig) return url;
  host.dataset.sig = sig;
  const layer = el("div.vt-bgimg");
  layer.classList.toggle("kemuriya", kemuriya);
  layer.classList.toggle("common", plain === "common");
  layer.classList.toggle("map-fallback", plain === "map-fallback");
  if (url) {
    layer.style.backgroundImage = `url("${url}")`;
    // ドット絵の背景は縦の構図を中央に描いてあるので、ケムリヤの右寄せ（79%）は元の絵のときだけ
    layer.style.backgroundPosition = `${artX}% ${focusY}%`;
  }
  if (art) {
    const copy = art.cloneNode(true);
    copy.setAttribute("preserveAspectRatio", "xMidYMid slice");
    // 手に持った吸い口が卓上にも残らないよう、会話に写す台だけを手持ち版にする。
    const body = holdingHose && copy.querySelector("image[data-held]");
    if (body) {
      body.setAttribute("href", body.dataset.held);
      const rig = body.ownerSVGElement;
      lightHomeRig(rig, true, hose, finish);
      if (host.clientHeight && host.clientWidth) frameHeldRig(rig, host, hose);
    } else if (focusX !== 50) {
      // 背景の絵と同じ所を切り抜く（CSS の background-position と同じ計算を viewBox で行う）
      const box = host.getBoundingClientRect();
      const width = box.width && box.height ? Math.min(1280, 720 * box.width / box.height) : 1280;
      copy.setAttribute("viewBox", `${((1280 - width) * focusX / 100).toFixed(1)} 0 ${width.toFixed(1)} 720`);
    }
    copy.removeAttribute("width"); copy.removeAttribute("height");
    layer.append(copy);
  }
  if (cs?.filter && cs.filter !== "none") layer.style.filter = cs.filter;
  if (black) layer.classList.add("black");
  if (store && interior) {
    // 冒頭の夕景とは別の構図。立ち絵へのピント移動は光も含めて一緒に行う。
    const roomArt = el("div.atelier-shot", {
      "aria-hidden": "true", dataset: { object: interior, ready: "yes" },
    });
    addStoreView(roomArt, store, artX, focusY);
    addBackgroundDetail(roomArt, "lights", artX, focusY, "tonari-mosaic");
    layer.append(roomArt);
  } else if (store) addStoreView(layer, store, artX, focusY);
  else if (interior) layer.append(tonariRoom(interior));
  if (detail) addBackgroundDetail(layer, detail, artX, focusY, node.dataset.sceneBg);
  host.replaceChildren(layer);
  if (showRain && art && node.dataset.sceneBg === "bg_home_shisha_night.png") {
    addHomeWindowRain(layer.querySelector("svg.scene-art"));
  } else if (showRain) {
    const rain = weather.cloneNode(true);
    rain.removeAttribute("id");
    rain.classList.add("vt-weather");
    // 縦の店内画と外窓の大きな2店だけ、既存の雨粒の一部をガラスに沿って流す。
    if (interior || /^(?:bg_cafe_(?:overcast_)?(?:day|night)|bg_mukai_shop)\.png$/.test(node.dataset.sceneBg)) {
      rain.classList.add("dripping-glass");
    }
    // 窓は原画の座標。背景と同じ切り抜き位置で、画面外にある窓も枠ごと隠す。
    if (weather.dataset.mode === "indoor" || rain.querySelector(".weather-ground")) {
      rain.style.setProperty("--glass-x", `${focusX}%`);
      rain.style.setProperty("--glass-y", `${art ? 50 : focusY}%`);
    }
    if (interior && !store && weather.dataset.mode === "indoor") {
      // 縦の店内では右の2枚の窓だけに水滴を重ねる。画像と同じ位置で切り抜く。
      rain.dataset.format = "portrait";
      rain.style.setProperty("--glass-x", "50%");
      rain.style.setProperty("--glass-y", "34%");
      rain.querySelectorAll(".weather-sheet.window").forEach((pane, i) => {
        if (i > 1) pane.remove();
        else Object.assign(pane.style, { left: i ? "91%" : "80%", top: "31%", width: "9%", height: "20%" });
      });
    }
    // 路面の反射は読み込み済みの背景を使う。夜は看板、昼は空の色を拾う。
    if (rain.querySelector('[data-surface="road"]')) rain.style.setProperty("--wet-art", layer.style.backgroundImage);
    host.append(rain);
  }
  return url;
}

// 会話・行動選びの上の表示に出す場所の名前（試作 VPL12: 会話は場所の名前だけ）。背景の絵の名前から決める（第1章の場所）。
const PLACES = [
  [/bg_tonari/, "tonari"], [/peppermint/, "PEPPERMINT"], [/kemurikusa/, "KEMURIYA"], [/(^|\/)eden|bg_eden_shop/, "EDEN"],
  [/bg_shop|fookah_showroom/, "Dr.fookah"], [/bg_cafe/, "喫茶こはく"], [/bg_kannon/, "観音堂"], [/bg_choizap/, "サクッとジム"],
  [/bg_c_station/, "C.STATION"], [/bg_home/, "家"], [/bg_tournament_stage/, "大会の会場"], [/bg_street|bg_toosu_park/, "橙須"],
  [/bg_rojiura_cinema/, "路地裏シネマ"], [/bg_axe_lane/, "斧投げ"], [/bg_smoke_lab/, "Dr.fookah 2階"],
];
export function placeOf(url) {
  const name = String(url || "").split("/").pop() || "";
  // 街角の絵は、柚ヶ谷や東京の場面でも使う。橙須にいない時は地名を出さない
  if (/^bg_street/.test(name) && currentCity(state).id !== "sakae") return "";
  return PLACES.find(([pattern]) => pattern.test(name) || pattern.test(url))?.[1] || "";
}

export const cssUrl = (value) => {
  const m = /url\((['"]?)(.*?)\1\)/.exec(value || "");
  return m ? new URL(m[2], document.baseURI).href : "";
};

export { inlineText as textOf } from "../../core/util.js";
export const shown = sourceVisible;
