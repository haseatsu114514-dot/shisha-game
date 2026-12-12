import { yen } from "../core/util.js";
import { CAT_MEALS, catMeal } from "./tetsuko-shop.js";
import { leaveVisitorFood } from "./tetsuko-visitors.js";

export function openPantry({ host, session, el, onClose }) {
  const existing = host.querySelector("dialog.tt-pantry[open]");
  if (existing) return existing;

  const record = session.yard.record;
  const stock = record.foodDay > session.day && catMeal(record.meal || "usual");
  const dialog = el("dialog.tt-pantry", { "aria-label": "猫のごはん", dataset: { test: "tetsuko-pantry" } });
  function finish(meal = null) {
    if (!dialog.open) return;
    dialog.close();
    dialog.remove();
    onClose(meal);
  }
  dialog.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape" && event.repeat) event.preventDefault();
  });
  dialog.addEventListener("cancel", event => { event.preventDefault(); finish(); });
  dialog.addEventListener("close", () => {
    if (dialog.parentNode) {
      dialog.remove();
      onClose(null);
    }
  });
  dialog.append(el("div.tt-pantry-head", [
    el("h2", "猫のごはん"),
    el("span", "所持金 " + yen(session.wallet.balance)),
  ]));
  const actions = el("div.tt-pantry-actions", [
    el("button", { type: "button", text: "もどる", dataset: { test: "tetsuko-pantry-close" }, onclick: () => finish() }),
  ]);
  let hint = "買うと知り合いに似た猫が必ず来るよ。";
  if (stock) {
    hint = stock.price ? "知り合いに似た猫が必ず来るよ。" : "どんな猫が来るかな？";
    dialog.append(el("strong.tt-pantry-stock", { dataset: { test: "tetsuko-pantry-stock" },
      text: stock.name + "　あと" + (record.servings ?? 1) + "回分" }));
  } else {
    let selected = catMeal("usual");
    const confirm = el("button", { type: "button", text: "小皿を置く", dataset: { test: "tetsuko-pantry-confirm" },
      onclick: () => {
        if (dialog.open && leaveVisitorFood(session, selected.id)) finish(selected);
      } });
    actions.append(confirm);
    dialog.append(el("div.tt-pantry-menu", CAT_MEALS.map(meal => {
      const short = session.wallet.balance < meal.price;
      return el("label", [
        el("input", { type: "radio", name: "tetsuko-food", value: meal.id, checked: meal === selected, disabled: short,
          dataset: { test: meal.price ? "tetsuko-food-" + meal.id : "tetsuko-leave-food" },
          onchange: () => {
            selected = meal;
            confirm.textContent = meal.price ? "買って置く" : "小皿を置く";
          } }),
        el("span", meal.name), el("small", meal.servings + "回分"),
        el("b", [meal.price ? yen(meal.price) : "無料", short && el("small", "残高不足")]),
      ]);
    })));
  }
  dialog.append(el("p", [
    "別の日にのぞくたび、1食ずつ。",
    el("br"),
    hint,
  ]), actions);
  host.append(dialog);
  dialog.showModal();
  return dialog;
}
