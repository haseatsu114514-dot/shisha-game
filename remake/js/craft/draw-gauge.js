import { el } from "../core/util.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";

// 3つの好みのうち、現在の吸い感だけを灯す。器具選びでまだ水量が無い間は空の目盛り。
export function createDrawGauge() {
  return el("span.draw-feel-gauge", { hidden: true, role: "img" }, [
    el("small.draw-gauge-label", "吸い感"), el("b.draw-gauge-value"),
    el("span.draw-gauge-track", { "aria-hidden": "true" }, DRAW_LEVELS.map(() => el("i"))),
  ]);
}

export function updateDrawGauge(gauge, feel) {
  if (!gauge) return;
  const value = feel ?? "";
  if (gauge.dataset.feel === value) return;
  gauge.dataset.feel = value;
  gauge.setAttribute("aria-label", `吸い感　${value || "未設定"}`);
  gauge.querySelector(".draw-gauge-value").textContent = value || "—";
  const marks = gauge.querySelector(".draw-gauge-track").children;
  DRAW_LEVELS.forEach((level, index) => marks[index].classList.toggle("on", level === value));
}
