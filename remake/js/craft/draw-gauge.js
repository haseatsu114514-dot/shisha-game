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
      el("i.draw-gauge-now"),
    ]),
  ]);
}

// 目盛りは今の重さだけを出す（VCP15。「重い→普通」の矢印や完成予想は出さない）。選んでいる配置・詰め方で
// どう変わるかは、その工程の札（穴の配置の「吸い感」、詰め方の「軽い・重い吸い心地」）で見る。
export function updateDrawGauge(gauge, current) {
  if (!gauge) return;
  const now = Number.isFinite(current) ? String(current) : "";
  if (gauge.dataset.current === now) return;
  gauge.dataset.current = now;
  const feel = now ? drawLabel(current) : "—";
  gauge.dataset.feel = feel;
  gauge.querySelector(".draw-gauge-value").textContent = feel;
  gauge.setAttribute("aria-label", `現在の吸い感　${now ? feel : "未設定"}`);
  if (now) gauge.style.setProperty("--draw-now", position(current));
}
