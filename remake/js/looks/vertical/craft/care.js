// 調整での炭交換と、交換後の任意の試し吸い。吸う時は通常の吸い出し画面を使う。
import { el } from "../../../core/util.js";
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
    let panel, signature;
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
        const ask = textOf(choice.querySelector(".care-coals-ask"));
        if (question.textContent !== ask) question.textContent = ask;
        if (question.hidden !== !ask) question.hidden = !ask;
        const live = [...choice.querySelectorAll("button")];
        const buttons = live.map((b) => [b.dataset.test, textOf(b.querySelector(".btn-label")) || textOf(b), b.disabled, b.getAttribute("aria-pressed")]);
        const next = JSON.stringify(buttons);
        if (signature === next) return;
        signature = next;
        ctrl.dataset.optional = String(choice.dataset.test === "care-pull-choice");
        ctrl.replaceChildren(...buttons.map(([key, text, disabled, pressed]) => el("button", {
          type: "button", text, disabled, "aria-pressed": pressed, dataset: { key, test: `vt-${key}` },
        })));
      },
    };
  },
};
