// このページの ES モジュールだけに装着する。本編の登録表・状態・操作の中継先は共通のまま。
import { mixView } from "../../js/looks/vertical/craft/mix.js";
import { waterView } from "../../js/looks/vertical/craft/water.js";
import { packView } from "../../js/looks/vertical/craft/pack.js";
import { holesView } from "../../js/looks/vertical/craft/holes.js";
import { heatView } from "../../js/looks/vertical/craft/heat.js";
import { timerView } from "../../js/looks/vertical/craft/timer.js";
import { pullView } from "../../js/looks/vertical/craft/pull.js";
import { mix } from "./mix.js";
import { draw, waterGuide } from "./draw.js";
import { timing, heatGuide } from "./timing.js";
import { timer } from "./timer.js";
import { pull } from "./pull.js";
import { hits } from "./hits.js";

function decorate(definition, ...parts) {
  const create = definition.create;
  definition.create = kit => {
    const view = create(kit);
    for (const part of parts) part(view, { ...kit, id: definition.id });
    return view;
  };
}

// 同じ助言の間は顔を押した時の開閉を優先。注意・交換手順や成功の台詞はすぐ読めるようにする。
function coach(view, { id, cs }) {
  const line = view.coach;
  let previous;
  view.coach = bench => {
    const text = line(bench);
    if (text !== previous) {
      previous = text;
      const quiet = cs.mode !== "tutorial" && (
        (id === "mix" && !/交換|不足|足りな/.test(text)) ||
        (id === "pack" && !cs.orderDraw) ||
        (id === "timer" && !cs.environment?.rainy && !bench.querySelector("[data-steve]")?.dataset.steve) ||
        (id === "holes" && !cs.orderDraw)
      );
      const face = view.ctrl.closest(".vtc")?.querySelector(".vtc-coach");
      face?.classList.toggle("quiet", quiet);
    }
    return text;
  };
}

export function installProposal() {
  const guide = waterView.tutorial;
  waterView.tutorial = input => waterGuide(guide(input));
  heatView.tutorial = heatGuide;
  decorate(mixView, mix, coach);
  decorate(waterView, draw);
  decorate(packView, draw, coach);
  decorate(holesView, draw, timing, coach);
  decorate(heatView, hits);
  decorate(timerView, timer, coach);
  decorate(pullView, pull, hits);

  document.addEventListener("toggle", ({ target }) => {
    if (!target.matches(".vt-gear-compare[open]")) return;
    for (const stat of target.querySelectorAll(".vt-gear-stats span")) {
      stat.classList.toggle("changed", stat.textContent.includes("→"));
    }
  }, true);
}
