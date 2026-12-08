// 調整での炭交換と、交換後の任意の試し吸い。吸う時は通常の吸い出し画面を使う。
import { el } from "../../../core/util.js";
import { setAttr, setData, setFlag } from "../../../core/dom-write.js";
import { textOf } from "../frame.js";

export const careView = {
  id: "care",
  step: "care",
  intro: true,
  match: (panel) => !!panel.querySelector(".care-coals"),
  create({ relay }) {
    const info = el("p"), question = el("p");
    const pic = el("div.vtc-care-pic", [info, question]);
    const ctrl = el("div.vtc-care-controls");
    const legend = el("div.vtc-care-legend", { hidden: true });
    let panel, sourceLegend = null;
    let mirrored = [];
    function activate(event) {
      const key = event.target.closest("button")?.dataset.key;
      const live = key && panel?.querySelector(`[data-test="${key}"]`);
      if (!live || live.disabled || live.closest("[inert]")) return;
      relay(live);
    }
    ctrl.addEventListener("click", activate);
    return {
      pic, ctrl,
      coach: (bench) => textOf(bench.querySelector(".bench-title")),
      thermo: () => ({ node: panel.querySelector(".pull-care .thermo"), mode: "live" }),
      sync(livePanel) {
        panel = livePanel;
        const choice = panel.querySelector(".care-coals");
        if (!choice) return;
        const message = textOf(choice.querySelector(".care-coals-lead"));
        if (info.textContent !== message) info.textContent = message;
        const ask = textOf(choice.querySelector(".care-coals-question") || choice.querySelector(".care-coals-ask"));
        if (question.textContent !== ask) question.textContent = ask;
        if (question.hidden !== !ask) question.hidden = !ask;
        const nextLegend = choice.querySelector(".care-coal-legend");
        if (sourceLegend !== nextLegend) {
          sourceLegend = nextLegend;
          legend.hidden = !sourceLegend;
          legend.replaceChildren(...(sourceLegend ? [sourceLegend.cloneNode(true)] : []));
        }
        const live = [...choice.querySelectorAll("button")];
        if (mirrored.length !== live.length || live.some((b, i) => b !== mirrored[i].source)) {
          ctrl.dataset.optional = String(choice.dataset.test === "care-pull-choice");
          const swaps = el("div.vtc-care-swap-buttons");
          const buttons = [];
          mirrored = live.map(source => {
            const key = source.dataset.test;
            const forecast = source.querySelector(".care-coal-forecast");
            const scale = forecast?.cloneNode(true);
            const label = source.querySelector(".btn-label");
            const button = el("button", {
              type: "button", dataset: { key, test: `vt-${key}` },
            }, [scale ? label.cloneNode(true) : textOf(label) || textOf(source), scale]);
            if (scale) swaps.append(button);
            else buttons.push(button);
            return { source, button, forecast, scale };
          });
          if (swaps.childElementCount) buttons.push(legend, swaps);
          ctrl.replaceChildren(...buttons);
        }
        for (const { source, button, forecast, scale } of mirrored) {
          setFlag(button, "disabled", source.disabled);
          const pressed = source.getAttribute("aria-pressed");
          if (pressed != null) setAttr(button, "aria-pressed", pressed);
          if (!scale) continue;
          setAttr(button, "aria-label", source.getAttribute("aria-label"));
          setData(scale, "burns", forecast.dataset.burns);
          const end = forecast.style.getPropertyValue("--care-end");
          if (end !== scale.style.getPropertyValue("--care-end")) scale.style.setProperty("--care-end", end);
        }
      },
    };
  },
};
