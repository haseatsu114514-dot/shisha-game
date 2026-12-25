// 吸い感の目盛りに添える「その吸い感が好きな審査員」の人の印（#6113 の13）。
// [軽い, 普通, 重い] の席の並びを使う。水煙VSは cs.drawWants で渡し、"loyal"（店主びいきの常連）の印を薄くする。
// 本編は大会の本番だけ、審査席の顔ぶれから引く。店頭のタブレットと本戦の紹介で見せる好みと同じもので、セーブには書かない。
import { el } from "../../../core/util.js";
import { state } from "../../../core/state.js";
import { drawFans, tournamentSeats } from "../../../core/judge-preferences.js";

const panels = new WeakMap(); // 同じ一台の間は同じ並びを返し、目盛りを作り直さない

export function drawWantsOf(cs) {
  if (cs?.drawWants || cs?.mode !== "tournament" || cs.practiceKind) return cs?.drawWants;
  if (!panels.has(cs)) {
    const fans = drawFans(tournamentSeats(cs.chapter, state));
    panels.set(cs, fans.some(seats => seats.length) ? fans : undefined);
  }
  return panels.get(cs);
}

export const wantMarks = seats => el("span.vtc-wants", { "aria-hidden": "true" }, seats.map(seat => el("i", { dataset: { seat } })));

/** 横の目盛り（詰め方・穴あけ）の下に、三つの区間とそろえて並べる。 */
export function syncWantRow(gauge, wants) {
  if (gauge.wants === wants) return;
  gauge.wants = wants;
  gauge.querySelector(".vtc-want-row")?.remove();
  if (wants) gauge.append(el("span.vtc-want-row", wants.map(wantMarks)));
}
