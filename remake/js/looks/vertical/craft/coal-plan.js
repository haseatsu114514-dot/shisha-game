// 炭焼きと同じ人物・コンロの上で候補を試し、決定だけを本編のボタンへ中継する。
// 数のボタンは調整（care.js）と同じ丸い数字にそろえ、選んだ数で何が変わるか（本編の CONFIG_EFFECTS.place）をスミさんが言う。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { sessionAtBench } from "../../../craft/session.js";
import { coalShape } from "../../../craft/coals.js";
import { STOVE_ZOOM_SPOTS } from "../../../craft/heat_view.js";
import { heatScene } from "./heat.js";

// 選んだ数のときのスミさんの一言（4個は火力が出やすいが焦げやすい＝リスキー。煙も増える。craft/score.js の CONFIG_EFFECTS.place.four。オーナー 2026-12-11）
const COUNT_SAY = { 3: "3個は無難だ", 4: "4個は火力は出やすいがリスキーだ" };

function coalPlan({ relay }) {
  const { pic, ctrl, stove } = heatScene();
  ctrl.classList.add("vtc-coal-plan");
  const choices = el("div.vtc-coal-choices", { role: "group", "aria-label": "焼く炭の数" });
  let selected, first, charcoal, count = 3;
  const confirm = el("button", { type: "button", text: "焼く", disabled: true,
    dataset: { test: "vt-coal-confirm" }, onclick: () => { if (selected?.isConnected && !selected.disabled) relay(selected); } });
  const actions = el("div.vtc-coal-actions", [choices, confirm]);
  ctrl.append(actions);
  function select(button, buttons) {
    selected = button;
    button.parentElement.dataset.preview = button.dataset.test;
    confirm.disabled = button.disabled;
    for (const [i, choice] of [...choices.children].entries()) choice.setAttribute("aria-pressed", String(buttons[i] === button));
    const value = button.dataset.test.slice(4);
    count = value === "four" ? 4 : 3;
    const shape = coalShape(charcoal);
    const pieces = STOVE_ZOOM_SPOTS[count].map(([x, y]) => el("span.vtc-coal", { "aria-hidden": "true",
      style: { left: x * 100 + "%", top: y * 100 + "%" } }, [el("i.vtc-c-seat"), el("img.vtc-c-cold", {
        src: imgFileUrl("ui/making/heat_" + shape + "_cold.webp"), alt: "", draggable: "false" })]));
    stove.replaceChildren(stove.firstElementChild, ...pieces);
  }

  return {
    pic, ctrl, spots: { stove, choices },
    coach: () => COUNT_SAY[count],
    sync(panel, bench) {
      const buttons = [...panel.querySelectorAll(".opt-grid > button")];
      if (!buttons.length || buttons[0] === first) return;
      first = buttons[0];
      charcoal = sessionAtBench(bench)?.equip?.charcoal;
      choices.replaceChildren(...buttons.map(button => {
        const value = button.dataset.test.slice(4);
        const n = value === "four" ? 4 : 3;
        return el("button", { type: "button", disabled: button.disabled, "aria-label": `${n}個`, dataset: { test: "vt-coal-" + value },
          onclick: () => select(button, buttons) }, [el("b", { text: String(n) }), el("small", { text: "個" })]);
      }));
      const previous = first.parentElement.dataset.preview || "opt-" + charcoal;
      select(buttons.find(button => button.dataset.test === previous) || first, buttons);
    },
  };
}

export const coalCountView = {
  id: "coal-count", step: "place", match: () => true,
  create: coalPlan,
};
