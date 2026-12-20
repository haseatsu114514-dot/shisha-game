// 水量は水入れの実測位置、詰めと配置は本編の吸い感の現在値・完成予想をそのまま使う。
import { el } from "../../js/core/util.js";
import { DRAW_LEVELS } from "../../js/core/judge-preferences.js";
import { WATER_LESSON_LINES } from "../../js/craft/bench-ui.js";

export function waterGuide(steps) {
  return steps.map(step => step.say === WATER_LESSON_LINES[1]
    ? { ...step, say: "黄色い点線の間が上の目盛りだ。左から軽い・普通・重いの順だ" }
    : step);
}

export function draw(view, { cs, id }) {
  const { sync, leave } = view;
  const labels = el("span.atelier-feel-bands", { "aria-hidden": "true" }, DRAW_LEVELS.map(level =>
    el("span", { text: level, class: level === cs?.orderDraw ? "ordered" : "" })));
  let gauge;
  view.sync = (panel, bench) => {
    sync(panel, bench);
    // 配置が決まったら目盛りを本来の小さな表示に戻し、針先のための空間を空ける。
    const selecting = id !== "holes" || view.ctrl.dataset.phase === "choose";
    if (selecting && !gauge) {
      gauge = view.spots.suction || view.pic.closest(".vtc")?.querySelector(":scope > .draw-feel-gauge");
      if (!gauge) return;
      gauge.classList.add("atelier-feel");
      gauge.append(labels);
    } else if (!selecting && gauge) reset();
  };
  function reset() {
    labels.remove();
    gauge?.classList.remove("atelier-feel");
    gauge = null;
  }
  view.leave = () => {
    reset();
    leave?.();
  };
}
