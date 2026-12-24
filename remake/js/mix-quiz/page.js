import { $, $$, el } from "../core/util.js";
import { flavors, flavorSlug } from "../flavor-quiz/flavors.js";
import { ingredientSprite } from "../flavor-quiz/cards.js";
import { questions, recipeBook, recommend } from "./quiz.js";

const ingredients = Object.fromEntries(Object.values(flavors).map(f => [flavorSlug(f).replaceAll("-", "_"), f]));
// 注文にはゲーム内の架空の銘柄を付けず、香りの名前だけを使う。
Object.assign(ingredients, {
  earlgrey: { ...ingredients.bergamot_tea, name: "アールグレイ" },
  black_tea: { ...ingredients.bergamot_tea, name: "紅茶" },
  cassis: ingredients.blackcurrant,
  lime: { name: "ライム", tile: 14, color: "#bade66" },
  pomegranate: { name: "ザクロ", tile: 2, color: "#ff9399" },
  caramel: { name: "キャラメル", color: "#efb570" },
});

function artwork(ids) {
  const art = el("span.art", { "aria-hidden": "true" });
  for (const id of ids) {
    const item = ingredients[id];
    if (!item.crop && item.tile == null) continue;
    const { src, box: [x, y, w, h], width } = ingredientSprite(item);
    const image = el("img", { src, alt: "", draggable: "false", style: {
      left: -100 * x / w + "%", top: -100 * y / h + "%", width: 100 * width / w + "%",
    } });
    art.append(el("span", { style: { aspectRatio: w + " / " + h } }, image));
  }
  return art;
}

const intro = $("#lead").textContent;
const answers = [];
let recipes;
function show(id, focus) {
  for (const page of $$("main > section")) page.hidden = page.id !== id;
  window.scrollTo(0, 0);
  focus.focus({ preventScroll: true });
}

function ask() {
  const index = answers.length;
  const question = questions[index];
  $("#count").textContent = `Q${index + 1} / ${questions.length}`;
  $("#steps").replaceChildren(...questions.map((_, i) => el("span", {
    class: i < index ? "done" : i === index ? "current" : "",
  })));
  $("#ask").textContent = question.prompt;
  $("#back").hidden = !index;
  $("#lead").textContent = index ? answers.map(a => a.label).join("・") : intro;
  const options = $("#options");
  options.inert = false;
  options.replaceChildren(...question.choices.map(choice => {
    const art = choice.art.length ? choice.art : answers[0].art;
    const button = el("button.pick", { style: { "--tint": ingredients[art[0]].color } }, [
      artwork(art), el("span", [el("strong", choice.label), el("small", choice.hint)]),
    ]);
    button.onclick = () => {
      options.inert = true;
      $("#back").disabled = true;
      button.classList.add("picked");
      answers.push(choice);
      setTimeout(() => {
        $("#back").disabled = false;
        if (answers.length === questions.length) finish();
        else ask();
      }, 220);
    };
    return button;
  }));
  show("quiz", $("#ask"));
}

function finish() {
  const mixes = recommend(recipes, answers.map(a => a.value));
  $("#summary").textContent = answers.map(a => a.label).join("・");
  $("#mixes").replaceChildren(...mixes.map(mix => {
    const ids = mix.parts.map(([id]) => id);
    return el("button.pick", {
      style: { "--tint": ingredients[ids[0]].color },
      onclick: event => order(mix, event.currentTarget),
    }, [
      artwork(ids), el("span", [
        el("strong", mix.impression),
        el("span.parts", mix.parts.map(([id, percent]) =>
          el("span", [ingredients[id].name, el("b", percent + "%")]))),
      ]),
    ]);
  }));
  show("result", $("#result h2"));
}

function order({ impression, parts }, button) {
  $("#picture").replaceChildren(artwork(parts.map(([id]) => id)));
  $("#order h2").textContent = impression;
  $("#recipe").replaceChildren(...parts.map(([id, percent]) => el("div", {
    style: { "--tint": ingredients[id].color, "--amount": percent + "%" },
  }, [ingredients[id].name, el("b", percent + "%")])));
  const request = `${answers[1].order}、\n${answers[2].order}お願いします。`;
  $("#request").textContent = request;
  const text = parts.map(([id, percent]) => ingredients[id].name + " " + percent + "%").join("、");
  const memo = `配合の目安　${text}\n${request}`;
  $("#manual").hidden = true;
  $("#status").textContent = "";
  const copy = $("#copy");
  copy.onclick = async function copyOrder() {
    try {
      await navigator.clipboard.writeText(memo);
      if (copy.onclick !== copyOrder) return;
      $("#status").textContent = "注文メモをコピーしました。";
      $("#manual").hidden = true;
    } catch {
      if (copy.onclick !== copyOrder) return;
      $("#status").textContent = "下の文章を選択してコピーしてください。";
      $("#manual").value = memo;
      $("#manual").hidden = false;
      $("#manual").focus();
      $("#manual").select();
    }
  };
  $("#compare").onclick = () => {
    copy.onclick = null;
    show("result", button);
  };
  show("order", $("#order h2"));
}

$("#back").onclick = $("#change").onclick = () => {
  answers.pop();
  ask();
};
$("#again").onclick = () => {
  answers.length = 0;
  ask();
};

async function start() {
  $("#ask").textContent = "読み込み中…";
  $("#options").replaceChildren();
  try {
    const response = await fetch("../data/recipes.json", { cache: "no-cache", signal: AbortSignal.timeout?.(15000) });
    if (!response.ok) throw new Error(response.status);
    recipes = recipeBook((await response.json()).recipes, ingredients);
  } catch (error) {
    console.error(error);
    $("#ask").textContent = "レシピを読み込めませんでした";
    $("#options").append(el("button.primary", { onclick: start }, "もう一度読み込む"));
    return;
  }
  ask();
}

start();
