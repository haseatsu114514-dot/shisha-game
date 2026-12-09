import { el } from "../core/util.js";
import { drawLabel } from "./draw-feel.js";

// 棒の左端は軽い、右端は重い。中央の1/3が「普通」の範囲。
function position(value) {
  const distance = Math.min(4, Math.abs(value));
  const offset = distance <= .5 ? distance / .5 / 6 : 1 / 6 + (distance - .5) / 3.5 / 3;
  return `${50 + 100 * Math.sign(value) * offset}%`;
}

// 吸い感のマーク（丸の中を空気が通る）。文字の「吸い感」の代わりに置き、横に「現在：重い」と今の重さを書く
// （VCP16。2026-12-09 オーナー「吸い感のマーク＋現在：重い とかにする」）。読み上げは aria-label の「現在の吸い感　重い」。
const DRAW_MARK = '<svg class="draw-gauge-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.5"/>'
  + '<path d="M5.5 10h7a2.3 2.3 0 1 0-2.3-2.3M5.5 14h9.5a2.3 2.3 0 1 1-2.3 2.3"/></svg>';

export function createDrawGauge() {
  return el("span.draw-feel-gauge", { hidden: true, role: "img" }, [
    el("span.draw-gauge-label", { html: DRAW_MARK }), el("b.draw-gauge-value"),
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
  gauge.querySelector(".draw-gauge-value").replaceChildren(el("span.draw-gauge-prefix", "現在："), feel);
  gauge.setAttribute("aria-label", `現在の吸い感　${now ? feel : "未設定"}`);
  if (now) gauge.style.setProperty("--draw-now", position(current));
}
