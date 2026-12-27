// ボドゲカフェのマイダイス。棚には次の価格だけを出し、購入前に全段階を見比べる。
import { el, yen } from "../core/util.js";
import { DICE_SETS, buyGear, diceTier, gearStatus } from "../core/hobby-gear.js";
import { spendableMoney } from "../core/travel-budget.js";
import { openShelfPanel } from "./shelf-help.js";

export function diceShop(root, state, { isCurrent, onBought }) {
  if (state.chapter < DICE_SETS[0].chapterMin) return null;
  const tier = diceTier(state), next = DICE_SETS[tier];
  const trigger = el("button.gear-offer", {
    type: "button", dataset: { test: "trpg-dice-open" }, "aria-haspopup": "dialog",
    onclick: open,
  }, [
    el("span.gear-offer-name", { text: "マイダイス" }),
    el("span.trpg-dice-level", { text: tier ? `装備中　${tier} / 3` : "全3段階",
      dataset: tier ? { test: "gear-owned-gear_dice" } : {} }),
    el("span.gear-offer-price", { text: next ? yen(next.price) : "最高級" }),
  ]);
  return trigger;

  function open() {
    if (!isCurrent()) return;
    const money = spendableMoney(state);
    const panel = openShelfPanel(root, { title: "マイダイス", test: "trpg-dice-shop", content: [
      el("p.trpg-dice-wallet", { text: "使えるお金　" + yen(money) + (state.money > money ? "（帰りの運賃を除く）" : "") }),
      el("ol.trpg-dice-sets", DICE_SETS.map(item => {
        const active = item.diceTier === tier;
        return el("li", { dataset: { current: String(active), next: String(item === next) } }, [
          el("b", { text: item.diceTier + "　" + item.material }),
          el("strong", { text: yen(item.price) }),
          el("small", { text: "盛り上がり " + item.diceTier + " から開始" }),
          el("i", { text: active ? "装備中" : item === next ? "次の段階" : item.diceTier < tier ? "購入済み" : "" }),
        ]);
      })),
      el("p.trpg-dice-note", { text: "順に買い替えると、次の卓から効果が上がります。出る目は変わりません。" }),
      el("p.trpg-dice-note", { text: "盛り上がりが3・6・10に届くと勢いが付き、次の判定に＋4。水晶は最初から勢いが1つ付きます。" }),
    ] });
    if (!panel || !next) return;
    const ok = gearStatus(state, next.id).ok;
    panel.setActions([el("button.trpg-button.trpg-dice-buy", {
      type: "button", disabled: !ok, dataset: { test: "gear-buy-" + next.id },
      text: ok ? yen(next.price) + (tier ? "で買い替える" : "で買う") : "あと" + yen(next.price - money),
      onclick: event => {
        if (!event.currentTarget.isConnected || !isCurrent() || !buyGear(state, next.id)) return;
        onBought(next);
      },
    })]);
  }
}
