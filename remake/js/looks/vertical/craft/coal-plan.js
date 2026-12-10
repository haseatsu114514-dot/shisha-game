// 炭焼きと同じ人物・コンロの上で候補を試し、決定だけを本編のボタンへ中継する。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { sessionAtBench } from "../../../craft/session.js";
import { coalShape } from "../../../craft/coals.js";
import { STOVE_ZOOM_SPOTS } from "../../../craft/heat_view.js";
import { heatScene } from "./heat.js";

function coalPlan({ relay }, choosingShape) {
  const { pic, ctrl, stove } = heatScene();
  ctrl.classList.add("vtc-coal-plan");
  const choices = el("div.vtc-coal-choices", { role: "group", "aria-label": choosingShape ? "使う炭" : "焼く炭の数" });
  let selected, first, charcoal;
  const confirm = el("button", { type: "button", text: choosingShape ? "決定" : "焼く", disabled: true,
    dataset: { test: "vt-coal-confirm" }, onclick: () => { if (selected?.isConnected && !selected.disabled) relay(selected); } });
  const actions = el("div.vtc-coal-actions", [choices, confirm]);
  ctrl.append(actions);
  const compare = choosingShape ? el("button.vtc-coal-compare", { type: "button", text: "性能を比べる", hidden: true }) : null;
  if (compare) ctrl.append(compare);

  function select(button, buttons) {
    selected = button;
    button.parentElement.dataset.preview = button.dataset.test;
    confirm.disabled = button.disabled;
    for (const [i, choice] of [...choices.children].entries()) choice.setAttribute("aria-pressed", String(buttons[i] === button));
    const value = button.dataset.test.slice(4);
    const count = choosingShape ? 1 : value === "four" ? 4 : 3;
    const shape = coalShape(choosingShape ? value : charcoal);
    const pieces = STOVE_ZOOM_SPOTS[count].map(([x, y]) => el("span.vtc-coal", { "aria-hidden": "true",
      style: { left: x * 100 + "%", top: y * 100 + "%" } }, [el("i.vtc-c-seat"), el("img.vtc-c-cold", {
        src: imgFileUrl("ui/making/heat_" + shape + "_cold.webp"), alt: "", draggable: "false" })]));
    stove.replaceChildren(stove.firstElementChild, ...pieces);
  }

  return {
    pic, ctrl, spots: { stove, choices },
    coach: () => choosingShape ? "どっちの炭を使う？" : "いくつ焼く？",
    sync(panel, bench) {
      const buttons = [...panel.querySelectorAll(".opt-grid > button")];
      if (!buttons.length || buttons[0] === first) return;
      first = buttons[0];
      charcoal = sessionAtBench(bench)?.equip?.charcoal;
      choices.replaceChildren(...buttons.map(button => {
        const value = button.dataset.test.slice(4);
        const label = choosingShape ? button.querySelector("b").textContent : (value === "four" ? "4個" : "3個");
        const icon = choosingShape ? el("img", { src: imgFileUrl("ui/making/heat_" + coalShape(value) + "_cold.webp"), alt: "" }) : null;
        return el("button", { type: "button", disabled: button.disabled, dataset: { test: "vt-coal-" + value },
          onclick: () => select(button, buttons) }, [icon, label]);
      }));
      if (compare) {
        const source = panel.querySelector('[data-test="setup-compare"]');
        compare.hidden = !source;
        compare.onclick = () => relay(source);
      }
      const previous = first.parentElement.dataset.preview || "opt-" + charcoal;
      select(buttons.find(button => button.dataset.test === previous) || first, buttons);
    },
  };
}

export const coalShapeView = {
  id: "coal-shape", step: "setup", match: panel => panel.dataset.equipmentType === "charcoal",
  create: kit => coalPlan(kit, true),
};
export const coalCountView = {
  id: "coal-count", step: "place", match: () => true,
  create: kit => coalPlan(kit, false),
};
