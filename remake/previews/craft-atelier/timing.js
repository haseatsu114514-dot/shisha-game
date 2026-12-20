// 炭が出る前の見本だけ、灰の写真からコンロ上の一個に切り替える。
// 本番中に「？」を開いた時は、そのままの焼け具合で説明する。
import { heatView } from "../../js/looks/vertical/craft/heat.js";

const originalGuide = heatView.tutorial;
export function heatGuide(guide) {
  return originalGuide(guide).map(step => step.target === "coal"
    ? { target: "coal", say: "白く光った瞬間に、その炭を取るぞ" }
    : step);
}

// 位置と長さの判定がそろうまで表示も読み上げも待つ。
// 本編の長押しを監視するため、タッチとキーで同じ合図になる。
export function timing(view, { id }) {
  if (id !== "holes") return;
  const { poke } = view.spots;
  const judges = view.ctrl.querySelector(".vtc-judges");
  // 何も押していなくても針が通過すると「押し遅れ」になる。
  // 一刺し目までは、本編が最初に用意した押し方・離し方を同じ場所に残す。
  const hint = judges.cloneNode(true);
  hint.removeAttribute("data-test");
  hint.removeAttribute("aria-live");
  judges.after(hint);
  judges.hidden = true;
  judges.setAttribute("aria-atomic", "true");
  const observer = new MutationObserver(changes => {
    const busy = String(poke.matches(".pressing, .live-press"));
    if (judges.hidden && (busy === "true" || changes.some(change => change.oldValue?.includes("pressing")))) {
      hint.remove();
      judges.hidden = false;
    }
    if (judges.getAttribute("aria-busy") !== busy) judges.setAttribute("aria-busy", busy);
  });
  observer.observe(poke, { attributeFilter: ["class"], attributeOldValue: true });
  const leave = view.leave;
  view.leave = () => { observer.disconnect(); leave(); };
}
