// 吸い感の目盛りに添える「その吸い感が好きな審査員」の人の印（#6113 の13）。
// [軽い, 普通, 重い] の席の並びを使う。水煙VSは cs.drawWants で渡す。
// 本編は大会の本番だけ、審査席の顔ぶれから引く。店頭のタブレットと本戦の紹介で見せる好みと同じもので、セーブには書かない。
import { el } from "../../../core/util.js";
import { drawLabel } from "../../../craft/draw-feel.js";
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
  if (gauge.wants === wants) {
    if (gauge.vsWants) syncFeel(gauge);
    return;
  }
  gauge.vsWants = null;
  gauge.wants = wants;
  gauge.querySelector(".vtc-want-row")?.remove();
  gauge.querySelector(".vs-draw-key")?.remove();
  gauge.removeAttribute("aria-description");
  if (!wants) return;
  if (cs.practiceKind !== "versus") {
    gauge.append(el("span.vtc-want-row", wants.map(wantMarks)));
    return;
  }
  // VSは最大4人。水入れと同じ人の印に人数を添え、吸い感の3区間に揃える。
  const counts = wants.map(seats => seats.length);
  gauge.setAttribute("aria-description", "審査員の好み　" + counts.map((n, i) => DRAW_LEVELS[i] + n + "人").join("、"));
  const now = el("b"), next = el("b");
  const cells = counts.map((n, i) => el("span.vtc-wants", [
    DRAW_LEVELS[i], el("i"), el("b", String(n)),
  ]));
  gauge.append(
    el("span.vs-draw-key", [el("span", ["今", now]), el("span", ["予想", next])]),
    el("span.vtc-want-row.vs-draw-counts", cells),
  );
  gauge.vsWants = { now, next, cells };
  syncFeel(gauge);
}

// 目盛りは連続値。±0.5の境目はどちらも「普通」なので、輪の座標でなく判定から欄を選ぶ。
function syncFeel(gauge) {
  if (gauge.hidden) return;
  const { feel, forecast } = gauge.dataset;
  const row = gauge.vsWants;
  if (row.feel === feel && row.forecast === forecast) return;
  row.feel = feel;
  row.forecast = forecast;
  const predicted = forecast ? drawLabel(Number(forecast)) : "";
  row.now.textContent = feel;
  row.next.textContent = predicted;
  row.cells.forEach((cell, i) => cell.classList.toggle("on", DRAW_LEVELS[i] === (predicted || feel)));
}
