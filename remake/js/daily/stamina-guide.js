import { on } from "../core/bus.js";
import { conditionForRatio } from "../core/condition.js";
import { ownedRamune, RAMUNE } from "../core/ramune.js";
import { save, state } from "../core/state.js";
import { addStamina, maxStamina, staminaRatio } from "../core/stats.js";
import { modal, toast } from "../core/ui.js";
import { el } from "../core/util.js";

const redGauge = () => conditionForRatio(staminaRatio({ forCondition: true })).health === "red";

export function needsLowStaminaPrompt() {
  return redGauge() && (!state.flags._stamina_red_tutorial_done
    || !state.flags._ramune_offer_seen && ownedRamune(state).length > 0);
}

export function ramuneRow({ id, name, image, effect }, count, create = el) {
  return create("div.ramune-item", { dataset: { test: `ramune-item-${id}` } }, [
    create("img.ramune-art", { src: image, alt: "" }),
    create("div.ramune-details", [
      create("b", { text: `${name} ×${count}` }),
      create("small", { text: effect }),
    ]),
  ]);
}

/** 日常マップの表示後に呼ぶ。初回の説明を読んだ後、所持しているラムネだけ選べる。 */
export async function showLowStamina() {
  if (!needsLowStaminaPrompt()) return;
  const owner = state;
  const controller = new AbortController();
  const off = on("state-replaced", () => controller.abort());
  const { signal } = controller;
  try {
    if (!owner.flags._stamina_red_tutorial_done) {
      const read = await modal({
        title: "体力が赤になった",
        body: "外出や仕事で体力を使い、家で休んだり眠ったりすると回復します。"
          + "<br>赤になると制作のタイミングがシビアになります。無理を続けると、翌朝に風邪で寝込むこともあります。",
        options: [{ label: "わかった", value: true, test: "stamina-tutorial-ok" }],
        signal,
      });
      if (!read || state !== owner) return;
      owner.flags._stamina_red_tutorial_done = true;
      save({ quiet: true });
    }
    const items = ownedRamune(owner);
    if (owner.flags._ramune_offer_seen || !items.length || !redGauge()) return;
    const choice = await modal({
      title: items.length === 1 ? `${items[0].name}を使いますか？` : "どのラムネを使いますか？",
      body: el("div.ramune-list", items.map(item => ramuneRow(item, owner.ramuneStock[item.id]))),
      options: [
        ...items.map(({ id, recovery }, index) => ({
          label: items.length === 1 ? "使う" : recovery === 1 ? "全回復する" : "半分回復する",
          value: id, primary: index === 0, test: `use-${id}`,
        })),
        { label: "今は使わない", value: false, test: "ramune-skip" },
      ],
      signal,
    });
    if (signal.aborted || state !== owner) return;
    owner.flags._ramune_offer_seen = true;
    if (choice && owner.ramuneStock[choice] > 0 && redGauge()) {
      const item = RAMUNE[choice];
      if (--owner.ramuneStock[choice] === 0) delete owner.ramuneStock[choice];
      addStamina(maxStamina() * item.recovery);
      toast(`${item.name}を食べた。${item.recovery === 1 ? "体力が全回復した" : "体力が回復した"}`);
    }
    save({ quiet: true });
  } finally {
    off();
  }
}
