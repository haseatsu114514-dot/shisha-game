import { el, yen } from "./util.js";
import { storeLogo } from "./store-logos.js";
import { RESOURCE_ICONS } from "./resource-icons.js";

export function participationTicket(venue, label, { fee = 0, action = "なし", usesStamina = false } = {}) {
  const item = (icon, name, value) => el("div", [
    el("dt", [el("span", { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${RESOURCE_ICONS[icon]}</svg>` }), name]),
    el("dd", { text: value }),
  ]);
  return el("div.participation-ticket", [
    el("div.participation-ticket-head", [storeLogo(venue, { width: 54, height: 28 }), el("b", { text: label })]),
    el("dl", [item("coin", "料金", fee ? yen(fee) : "無料"), item("calendar", "行動", action), item("heart", "体力", usesStamina ? "消費あり" : "消費なし")]),
  ]);
}
