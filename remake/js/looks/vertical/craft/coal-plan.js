// 炭焼きと同じ人物・コンロの上で候補を試し、決定した個数だけを本編へ渡す。
// 数のボタンは調整（care.js）と同じ丸い数字にそろえ、選んだ数で何が変わるか（本編の CONFIG_EFFECTS.place）をスミさんが言う。
import { el } from "../../../core/util.js";
import { sessionAtBench } from "../../../craft/session.js";
import { STOVE_ZOOM_SPOTS } from "../../../craft/heat_view.js";
import { coalLayers, heatScene } from "./heat.js";

// 選んだ数のときのスミさんの一言（4個は火力が出やすいが焦げやすい＝リスキー。煙も増える。craft/score.js の CONFIG_EFFECTS.place.four。オーナー 2026-12-11）
const COUNT_SAY = { 3: "3個は無難だ", 4: "4個は火力は出やすいがリスキーだ" };
// 浅いHMDにキューブ炭（craft/coal-capacity.js）
const FULL_SAY = "キューブは3個でいっぱいだ";

function coalPlan({ cs } = {}) {
  const { pic, ctrl, stove } = heatScene(cs);
  ctrl.classList.add("vtc-coal-plan");
  const choices = el("div.vtc-coal-choices", { role: "group", "aria-label": "焼く炭の数" });
  let panel, step, charcoal, count = 3;
  const confirm = el("button.vtc-cta", { type: "button", text: "焼く", disabled: true,
    dataset: { test: "vt-coal-confirm" }, onclick: () => {
      if (step && panel.isConnected && panel.craftStep === step && !panel.closest("[inert]")) step.select(step.preview);
    } });
  const actions = el("div.vtc-coal-actions", [choices, confirm]);
  ctrl.append(actions);
  function select(option) {
    const { value } = option;
    step.preview = value;
    confirm.disabled = !!option.disabled;
    for (const [i, choice] of [...choices.children].entries()) choice.setAttribute("aria-pressed", String(step.options[i] === option));
    count = value === "four" ? 4 : 3;
    const pieces = STOVE_ZOOM_SPOTS[count].map(([x, y]) => el("span.vtc-coal", { "aria-hidden": "true",
      style: { left: x * 100 + "%", top: y * 100 + "%" } }, coalLayers(charcoal)));
    stove.replaceChildren(stove.firstElementChild, ...pieces);
  }

  return {
    pic, ctrl, spots: { stove, choices },
    coach: () => cs?.mode === "home" ? "家では3個で決まりだ。「焼く」を押せ" : step?.options.some(option => option.disabled) ? FULL_SAY : step?.options.length === 1 ? "今回は3個だ。「焼く」を押せ" : COUNT_SAY[count],
    sync(livePanel, bench) {
      panel = livePanel;
      if (!panel.craftStep || panel.craftStep === step) return;
      step = panel.craftStep;
      charcoal = sessionAtBench(bench)?.equip?.charcoal;
      choices.replaceChildren(...step.options.map(option => {
        const n = option.value === "four" ? 4 : 3;
        return el("button", { type: "button", disabled: !!option.disabled, "aria-label": `${n}個`, dataset: { test: "vt-coal-" + option.value },
          onclick: () => select(option) }, [el("b", { text: String(n) }), el("small", { text: "個" })]);
      }));
      select(step.options.find(option => option.value === (step.preview || charcoal)) || step.options[0]);
    },
  };
}

export const coalCountView = {
  id: "coal-count", step: "place", match: () => true,
  create: coalPlan,
};
