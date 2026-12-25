// 吸い感の目盛りに添える「その吸い感が好きな審査員」の人の印（#6113 の13）。
// 一台ごとの cs.drawWants = [軽い, 普通, 重い] の席の並びを受け取る。"loyal" は店主びいきの常連で、印を薄くする。渡さない一台では何も出さない。
import { el } from "../../../core/util.js";

export const wantMarks = seats => el("span.vtc-wants", { "aria-hidden": "true" }, seats.map(seat => el("i", { dataset: { seat } })));

/** 横の目盛り（詰め方・穴あけ）の下に、三つの区間とそろえて並べる。 */
export function syncWantRow(gauge, wants) {
  if (gauge.wants === wants) return;
  gauge.wants = wants;
  gauge.querySelector(".vtc-want-row")?.remove();
  if (wants) gauge.append(el("span.vtc-want-row", wants.map(wantMarks)));
}
