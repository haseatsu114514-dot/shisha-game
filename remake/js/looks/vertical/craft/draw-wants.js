// 吸い感の目盛りに添える「その吸い感が好きな審査員」の人の印（#6113 の13）。
// [軽い, 普通, 重い] の席の並びを使う。水煙VSは cs.drawWants で渡す。
// 本編は大会の本番だけ、審査席の顔ぶれから引く。店頭のタブレットと本戦の紹介で見せる好みと同じもので、セーブには書かない。
import { el } from "../../../core/util.js";
import { state } from "../../../core/state.js";
import { DRAW_LEVELS, drawFans, tournamentSeats } from "../../../core/judge-preferences.js";

const panels = new WeakMap(); // 同じ一台の間は同じ並びを返し、目盛りを作り直さない

export function drawWantsOf(cs) {
  if (cs?.drawWants || cs?.mode !== "tournament" || cs.practiceKind) return cs?.drawWants;
  if (!panels.has(cs)) {
    const fans = drawFans(tournamentSeats(cs.chapter, state));
    panels.set(cs, fans.some(seats => seats.length) ? fans : undefined);
  }
  return panels.get(cs);
}

export const wantMarks = seats => el("span.vtc-wants", { "aria-hidden": "true" }, seats.map(() => el("i")));

/** 横の目盛り（詰め方・穴あけ）の下に、三つの区間とそろえて並べる。 */
export function syncWantRow(gauge, cs) {
  const wants = drawWantsOf(cs);
  if (gauge.wants === wants) return;
  gauge.wants = wants;
  gauge.querySelector(".vtc-want-row")?.remove();
  gauge.querySelector(".vs-draw-key")?.remove();
  gauge.removeAttribute("aria-description");
  if (!wants) return;
  if (cs.practiceKind !== "versus") {
    gauge.append(el("span.vtc-want-row", wants.map(wantMarks)));
    return;
  }
  // 博士戦では一つの区間に4人。印を人数分並べると隣の区間にかかるので、配合と同じく数字で示す。
  const counts = wants.map(seats => seats.length);
  gauge.setAttribute("aria-description", "審査員の好み　" + counts.map((n, i) => DRAW_LEVELS[i] + n + "人").join("、"));
  gauge.append(
    el("span.vs-draw-key", [el("span", "今"), el("span", "予想")]),
    el("span.vtc-want-row.vs-draw-counts", counts.map((n, i) =>
      el("span.vtc-wants", [DRAW_LEVELS[i], el("b", { text: String(n), class: n ? "" : "none" })]))),
  );
}
