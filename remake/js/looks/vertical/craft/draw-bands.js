// 水入れ、詰め方、穴あけで共用する横目盛り。針で刺す間も現在と完成予想を同じ位置で比べる。
import { el } from "../../../core/util.js";
import { DRAW_LEVELS } from "../../../core/judge-preferences.js";

export function syncDrawBands(gauge, show, order) {
  const goal = DRAW_LEVELS.includes(order) ? order : "";
  if (!show && !gauge.classList.contains("vtc-draw-wide")) return;
  if (show && gauge.dataset.drawOrder === goal) return;
  gauge.classList.toggle("vtc-draw-wide", show);
  gauge.querySelector(".vtc-draw-bands")?.remove();
  if (!show) {
    delete gauge.dataset.drawOrder;
    return;
  }
  gauge.dataset.drawOrder = goal;
  gauge.append(el("span.vtc-draw-bands", { "aria-hidden": "true" }, DRAW_LEVELS.map(level =>
    el("span.vtc-suction-name", { text: level, class: level === goal ? "vtc-suction-goal" : "" }))));
}
