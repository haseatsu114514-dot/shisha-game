import { yen } from "../core/util.js";
import { CAT_MEALS, catMeal } from "./tetsuko-shop.js";
import { leaveVisitorFood } from "./tetsuko-visitors.js";

export function openPantry({ host, session, el, onClose, treat = false }) {
  const existing = host.querySelector("dialog.tt-pantry[open]");
  if (existing) return existing;

  const title = treat ? "てつこのおやつ" : "猫のごはん";
  const id = treat ? "tetsuko-treat" : "tetsuko-pantry";
  const dialog = el("dialog.tt-pantry", { "aria-label": title, dataset: { test: treat ? "tetsuko-treat-menu" : id } });
  function finish(choice = null) {
    if (!dialog.open) return;
    dialog.close();
    dialog.remove();
    onClose(choice);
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
    el("h2", title),
    el("span", treat ? "1日1回" : "所持金 " + yen(session.wallet.balance)),
  ]));
  const actions = el("div.tt-pantry-actions", [
    el("button", { type: "button", text: "もどる", dataset: { test: id + "-close" }, onclick: () => finish() }),
  ]);
  if (treat) {
    dialog.append(el("div.tt-treat-menu", [["kibble", "カリカリ"], ["sasami", "ささみ"]].map(([kind, name]) =>
      el("button.tt-treat-choice", { type: "button", dataset: { test: id + "-" + kind, treat: kind }, onclick: () => finish(kind) }, [
        el("span.tt-treat-picture", { "aria-hidden": "true" }), el("span", name),
      ]))));
  } else {
    addVisitorMeals(dialog, actions, session, el, finish);
  }
  dialog.append(actions);
  host.append(dialog);
  dialog.showModal();
  return dialog;
}

function addVisitorMeals(dialog, actions, session, el, finish) {
  const record = session.yard.record;
  const stock = record.foodDay > session.day && catMeal(record.meal || "usual");
  dialog.dataset.meal = stock?.id || "usual";
  let hint = "買うと地元の誰かに似た猫が必ず来るよ。";
  if (stock) {
    hint = stock.price ? "地元の誰かに似た猫が必ず来るよ。" : "どんな猫が来るかな？";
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
            dialog.dataset.meal = meal.id;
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
  ]));
}
