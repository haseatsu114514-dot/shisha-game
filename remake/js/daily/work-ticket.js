// 地図で店番を選んだ時だけ、営業で使う店内・基本給・歩合を読み込む。
import { el, yen } from "../core/util.js";
import { state, timeOfDay } from "../core/state.js";
import { bgUrl } from "../core/data.js";
import { growthFloorPerks } from "../core/growth-effects.js";
import { FLOOR_VENUES, floorVenueBasePay, floorVenueCommissionPercent } from "./floor-venues.js";

export function workTicket({ venue, slots, fresh }, forecast = "", warning = null) {
  const shop = FLOOR_VENUES[venue];
  const time = timeOfDay();
  const room = bgUrl(shop.bg[time], time);
  const hours = slots > 1 ? `昼〜夜（${slots}コマ）` : `${time === "day" ? "昼" : "夜"}（${slots}行動）`;
  const base = yen(floorVenueBasePay(venue, state.chapter));
  const rate = floorVenueCommissionPercent(venue, growthFloorPerks(state)?.commission);
  const bonus = `＋ 売上の${rate}% ＋ 手当`;
  const note = [fresh && "新しい話", forecast].filter(Boolean).join("　");
  const notice = warning ? [warning.title, warning.reason, warning.effect].join("\n") : "";
  const verticalCard = el("div.vt-work-ticket", { dataset: { card: "work", venue } }, [
    el("div.vt-work-room", { "aria-hidden": "true",
      style: room ? { "--room": `url("${new URL(room, document.baseURI).href}")` } : {} }),
    el("div.vt-work-slip", [
      el("div.vt-work-head", [el("b", { text: shop.name }), "勤務票"]),
      el("dl.vt-work-lines", [
        el("dt", "店番"), el("dd", hours),
      ]),
      el("div.vt-work-pay", ["基本給", el("strong", base)]),
      el("div.vt-work-bonus", bonus),
      note ? el("div.vt-work-forecast", note) : null,
      warning ? el("div.vt-work-exp", [
        el("strong", warning.title), warning.reason, el("br"), warning.effect,
      ]) : null,
    ]),
  ]);
  return { title: `${shop.name}で店番`, body: `${hours}・基本給${base}${bonus}　${note} ${notice}`, verticalCard };
}
