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
  double_apple: ingredients.two_apples,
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
  $("#quiz").dataset.scene = question.scene ?? "window";
  $("#quiz").classList.toggle("continuing", index > 0);
  $("#lead").textContent = question.lead ?? intro;
  const options = $("#options");
  options.inert = false;
  options.replaceChildren(...question.choices.map((choice, i) => {
    const button = el("button.pick");
    if (choice.art) {
      // ミントなしの絵は、直前に指定したベースの香りに合わせる。
      const art = choice.value === 0 ? answers.at(-2)?.art ?? choice.art : choice.art;
      button.style.setProperty("--tint", ingredients[art[0]].color);
      button.append(artwork(art), el("span", [el("strong", choice.label), el("small", choice.hint)]));
    } else if (choice.mood) {
      button.classList.add("scene-choice");
      button.append(el("span.letter", { "aria-hidden": "true" }, "ABCD"[i]), el("span", choice.label));
    } else {
      button.classList.add("auto");
      button.textContent = choice.label;
    }
    button.onclick = () => {
      if (options.inert) return;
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
  const { reading, mixes, summary, request } = recommend(recipes, answers);
  $("#result h2").textContent = reading.title;
  $("#evidence").textContent = reading.evidence.map(label => `「${label}」`).join("\n");
  $("#thought").textContent = reading.thought;
  $("#summary").textContent = summary.join("・");
  $("#mixes").replaceChildren(...mixes.map((mix, i) => {
    const ids = mix.parts.map(([id]) => id);
    return el("button.pick", {
      style: { "--tint": ingredients[ids[0]].color },
      onclick: event => order(mix, request, event.currentTarget),
    }, [
      artwork(ids), el("span", [
        el("span.tag", (i ? "" : "今夜の本命　") + mix.tag),
        el("strong", mix.impression),
        el("span.reason", mix.reason),
        el("span.parts", mix.parts.map(([id, percent]) =>
          el("span", [ingredients[id].name, el("b", percent + "%")]))),
      ]),
    ]);
  }));
  show("result", $("#result h2"));
}

function order({ impression, parts }, request, button) {
  $("#picture").replaceChildren(artwork(parts.map(([id]) => id)));
  $("#order h2").textContent = impression;
  $("#recipe").replaceChildren(...parts.map(([id, percent]) => el("div", {
    style: { "--tint": ingredients[id].color, "--amount": percent + "%" },
  }, [ingredients[id].name, el("b", percent + "%")])));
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
  const listPosition = window.scrollY;
  $("#compare").onclick = () => {
    copy.onclick = null;
    show("result", button);
    window.scrollTo(0, listPosition);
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
