import { el } from "../core/util.js";
import { drawLabel } from "./draw-feel.js";

// 棒の左端は軽い、右端は重い。中央の1/3が「普通」の範囲。
function position(value) {
  const distance = Math.min(4, Math.abs(value));
  const offset = distance <= .5 ? distance / .5 / 6 : 1 / 6 + (distance - .5) / 3.5 / 3;
  return `${50 + 100 * Math.sign(value) * offset}%`;
}

export function createDrawGauge() {
  return el("span.draw-feel-gauge", { hidden: true, role: "img" }, [
    el("small.draw-gauge-label", "吸い感"), el("b.draw-gauge-value"),
    el("span.draw-gauge-track", { "aria-hidden": "true" }, [
      el("i.draw-gauge-now"), el("i.draw-gauge-preview"),
    ]),
    el("span.draw-gauge-key", { "aria-hidden": "true" }, [
      el("span.draw-gauge-key-now", "現在"), el("span.draw-gauge-key-next", "予想"),
    ]),
  ]);
}

export function updateDrawGauge(gauge, current, forecast = null) {
  if (!gauge) return;
  const now = Number.isFinite(current) ? String(current) : "";
  const next = Number.isFinite(forecast) ? String(forecast) : "";
  if (gauge.dataset.current === now && gauge.dataset.forecast === next) return;
  gauge.dataset.current = now;
  gauge.dataset.forecast = next;
  const feel = now ? drawLabel(current) : "—";
  gauge.dataset.feel = feel;
  const value = gauge.querySelector(".draw-gauge-value");
  const predicted = next ? drawLabel(forecast) : "";
  value.textContent = feel;
  if (predicted && predicted !== feel) value.append(el("span.draw-gauge-result", { text: `→${predicted}` }));
  const change = next && now && forecast !== current && predicted === feel
    ? (forecast < current ? "（さらに軽く）" : "（さらに重く）") : "";
  gauge.setAttribute("aria-label", `現在の吸い感　${now ? feel : "未設定"}${predicted ? "。完成予想　" + predicted + change : ""}`);
  if (now) gauge.style.setProperty("--draw-now", position(current));
  if (next) gauge.style.setProperty("--draw-next", position(forecast));
}
