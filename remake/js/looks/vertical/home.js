// 家シーシャの縦画面。夜の窓と金の灯りを、計量台と葉の棚に引き継ぐ。
// 配合の変更、選択の確定、消費と保存は本編の home-shisha.js が担当。縦の画面にはその夜の情報と操作を直接渡す。
import { portraitOnly, sourceVisible } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { DB, sceneBg } from "../../core/data.js";
import { state } from "../../core/state.js";
import { equippedSkin } from "../../core/tool-skins.js";
import { syncRainSound } from "../../core/ui.js";
import { renderSceneArt, HOME_SHISHA_BG } from "../../core/scene-art.js";
import { masteryLevel } from "../../core/flavor-mastery.js";
import { flavorColor, showMixAmount } from "../../craft/art.js";
import { mixPercents } from "../../craft/mix-ratio.js";
import { flavorPackageArt, flavorStock } from "../../daily/shop.js";
import { mixFamilies, recipeForMix, researchNotes } from "../../daily/home-research.js";
import { isSampleRecipe, recipeKindTag } from "../../core/recipe-book.js";
import { ownRecipeWithLeaves } from "../../core/own-recipes.js";
import { HOME_GRAMS as GRAMS } from "../../daily/home-shisha.js";
import { homeCharcoal, coalStock, HOME_SHISHA_COALS } from "../../core/coal-stock.js";
import { servingGear, ZOOM_LENS } from "./craft/serve-gear.js";
import { rigModelName } from "./craft/rig-model.js";
import { mountDeskMouthpiece } from "./craft/hose.js";
import { addHomeWindowRain, lightHomeRig } from "./home-light.js";
import { icon } from "./frame.js";

const MOON = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M24 22A12 12 0 0 1 11 3a12.5 12.5 0 1 0 13 19Z"/><path d="m20 3 1.4 5.5L26 10l-4.6 1.5L20 17l-1.4-5.5L14 10l4.6-1.5ZM27 14l.9 3 2.6 1-2.6 1-.9 3-.9-3-2.6-1 2.6-1Z"/></svg>';
const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
const gramsText = (mix) => Object.entries(mix || {}).filter(([, g]) => g > 0).map(([id, g]) => `${leafName(id)} ${g}g`).join("・");

/** 研究ノートの気づき（近い: 次は多め・控えめ、組み合わせだけ: 配分を変える）。ヒントを聞いた一台だけ（RCP03）。レシピの名前は出さない。 */
function noteHint(note) {
  if (note.level === "near" && note.short) return `次の一台は${leafName(note.short)}多め`;
  if (note.level === "near" && note.long) return `次の一台は${leafName(note.long)}控えめ`;
  return "次は配分を変えてみても面白そう";
}

/** 研究ノートには次に試したい配合の気づきを新しい順に3件まで。書き込みが無ければ null（空のノートは出さない）。 */
function notebookSection() {
  const notes = researchNotes(state).sort((a, b) => (Number(b.day) || 0) - (Number(a.day) || 0));
  if (!notes.length) return null;
  const list = el("ul.vth-notes", notes.slice(0, 3).map((note) => el("li", { dataset: { test: `vt-home-note-${note.id}`, level: note.level } }, [
    el("span.vth-note-mix", (Object.keys(note.mix || {})).map((id) => el("i", { style: { "--leaf": flavorColor(id) } }))),
    el("span.vth-note-text", [el("b", { text: gramsText(note.mix) }), el("small", { text: noteHint(note) })]),
  ])));
  return el("section.vth-research", { dataset: { test: "vt-home-research" } }, [
    el("div.vth-research-head", [el("b", { text: "研究ノート" })]),
    list,
  ]);
}

/** 葉を詰める段の頁の切れ端: 今の組み合わせがレシピ帳かノートにあれば、それを書く（無ければ null）。 */
function mixMemo(mix) {
  if (mixFamilies(mix).length < 2) return null;
  const own = ownRecipeWithLeaves(state, mix, DB.flavorById);
  if (own) return { kind: "book", text: `オリジナル「${own.name}」と同じ葉` };
  const recipe = recipeForMix(mix);
  if (!recipe) return null;
  if (state?.recipes?.[recipe.id] || isSampleRecipe(recipe)) return { kind: "book", text: `サンプル「${recipe.name}」と同じ葉` };
  const note = researchNotes(state).find((n) => n.id === recipe.id);
  return note ? { kind: "note", text: `前は ${gramsText(note.mix)}。${noteHint(note)}` } : null;
}

/** 葉の箱の絵（店で採用済みの商品の絵）。絵の無い葉は、文字の札の代わりに葉の色の缶を描く。 */
function packageArt(id, size = 6.8) {
  return flavorPackageArt(id, size, { unit: "em", fallback: () => el("span.vth-tin", { "aria-hidden": "true", style: { "--leaf": flavorColor(id) } }, [el("b", { text: leafName(id).slice(0, 1) })]) });
}

/** 本編の小窓が出ている間だけ、その夜の情報と操作を受け取る。 */
function liveHome() {
  const box = document.querySelector("#modal.show > .modal-box.home-shisha-dialog");
  // 縦だけの時は横の部品を描かないので、見えているかでなく中身があるかで決める
  return box && (portraitOnly() || sourceVisible(box)) ? box.verticalSheet : null;
}

export const homeShishaOpen = () => !!liveHome()?.home;

function actionButtons(model) {
  return model.actions.map(({ test, label, primary, run }) => {
    const button = el("button.vth-action", { type: "button", text: label,
      dataset: { test: `vt-${test}` }, onclick: (event) => { event.stopPropagation(); run(); } });
    button.classList.toggle("primary", !!primary);
    return { test, label, primary, button };
  });
}

/** 配合とレシピ確認で共通の秤。大会と同じ器に葉を重ね、1gずつ下の目盛りに色を付ける。 */
function createDial() {
  const cells = Array.from({ length: GRAMS }, () => el("i.vth-tick.vth-cell"));
  const bar = el("div.vth-ring", { "aria-hidden": "true" }, cells);
  const base = el("img", { alt: "", draggable: "false" });
  const digits = el("b.vth-scale-digits", { "aria-hidden": "true" });
  const bowls = el("div.vth-bowls", { role: "img", dataset: { test: "vt-home-bowl" } });
  // 120px幅のハガルを秤の幅の半分に合わせる。底の位置は器を替えても同じ。
  const fit = new ResizeObserver(([entry]) => bowls.style.setProperty("--fit", entry.contentRect.width / 120));
  const count = el("b.vth-count");
  const unit = el("small", { text: `／${GRAMS}g` });
  const legend = el("div.vth-legend", { dataset: { test: "vt-home-legend" } });
  const root = el("div.vth-dial", { dataset: { test: "vt-home-dial" } }, [
    el("div.vth-dial-face", [el("div.vth-scale", [base, bowls, digits])]),
    el("div.vth-dial-info", [bar, el("div.vth-total", { dataset: { test: "vt-home-total" } }, [count, unit]), legend]),
  ]);
  let sig = "";
  function paint(entries) {
    if (!base.hasAttribute("src")) base.src = "previews/portrait-stage/img/ui-scale.webp";
    const bowl = state.equip?.bowl || "silicone_bowl";
    const next = bowl + JSON.stringify(entries);
    if (next === sig) return;
    sig = next;
    const order = entries.flatMap(([id, g]) => Array(g).fill(id));
    cells.forEach((cell, i) => {
      const id = order[i];
      cell.style.backgroundColor = id ? flavorColor(id) : "";
    });
    const total = order.length;
    digits.textContent = `${total.toFixed(1)}g`;
    count.textContent = String(total);
    root.dataset.full = String(total === GRAMS);
    const mix = Object.fromEntries(entries);
    showMixAmount(bowls, { equip: state.equip, mix }, total, GRAMS, 120);
    bowls.dataset.grams = String(total);
    bowls.setAttribute("aria-label", `${DB.equipById[bowl]?.name || "ハガル"}　葉${total}g`);
    const percents = mixPercents(mix);
    legend.replaceChildren(...entries.map(([id]) => el("span.vth-chip-leaf", { style: { "--leaf": flavorColor(id) } }, [
      el("i"), el("span", { text: leafName(id) }), el("b", { text: `${percents[id]}%` }),
    ])));
  }
  return { root, paint, enter: () => fit.observe(bowls), leave: () => fit.disconnect() };
}

export function createHomeScene(frame) {
  const room = el("div.vth-room", { dataset: { test: "vt-home-room" } });
  const chip = el("div.vth-chip", { html: MOON }, [el("b")]);
  const dial = createDial();
  const gearName = el("span.vth-gear-name");
  const lens = el("span.vth-lens", { html: ZOOM_LENS });
  const inspect = el("button.vth-inspect", {
    type: "button", dataset: { test: "vt-home-inspect" }, "aria-pressed": "false",
    onclick: () => frameRig(inspect.getAttribute("aria-pressed") !== "true"),
  }, [lens, gearName]);
  const caption = el("div.vth-caption");
  const pic = el("div.vth-pic", { dataset: { test: "vt-home-pic" } }, [room, dial.root, chip, inspect, caption]);
  const panel = el("div.vth-panel", { dataset: { test: "vt-home-panel" } });
  const root = el("div.vth", { dataset: { test: "vt-home" } }, [pic, el("div.vth-body", [panel])]);

  let model = null, mode = "", roomSig = "", view = null, gear, detail;

  // 大会と同じく、台を押すと皿を斜め上から見る。読み込み中は正面の寄りを表示。
  function frameRig(zoomed) {
    const rig = room.querySelector("svg[data-home-rig]");
    inspect.hidden = !rig || mode !== "setup";
    if (!rig) return;
    inspect.setAttribute("aria-pressed", String(zoomed));
    inspect.setAttribute("aria-label", zoomed ? "台の全体を見る" : `機材を拡大　${gear.label}`);
    if (zoomed) gear.inspect(detail);
    const { x, y, width, height } = rig;
    const cx = x.baseVal.value + width.baseVal.value / 2;
    const cy = y.baseVal.value + height.baseVal.value / 2;
    // 背の高い台は高さ、ホースの広い卓上台は幅でも収める。
    const h = height.baseVal.value / (zoomed ? .93 : .65);
    const w = width.baseVal.value / (zoomed ? .99 : .69);
    const art = rig.ownerSVGElement;
    art.setAttribute("preserveAspectRatio", "xMidYMid meet");
    art.setAttribute("viewBox", `${cx - w / 2} ${cy - (zoomed ? .49 : .46) * h} ${w} ${h}`);
  }

  function paintRoom() {
    const url = sceneBg(HOME_SHISHA_BG, "night").url || "";
    const hose = equippedSkin(state, "hose");
    const tip = equippedSkin(state, "mouthpiece");
    const sig = [url, hose?.id, tip?.id, state?.equip?.rig, state?.equip?.bowl, state?.equip?.hms, state?.equip?.charcoal, ...(state?.owned || [])].join("|");
    if (sig === roomSig) return;
    roomSig = sig;
    renderSceneArt(room, url);
    const rig = room.querySelector("svg[data-home-rig]");
    if (rig) {
      lightHomeRig(rig, false, hose);
      addHomeWindowRain(rig.ownerSVGElement);
      const name = rigModelName({ mode: "home", equip: { rig: rig.dataset.homeRig } });
      mountDeskMouthpiece(rig.querySelector("image[data-held]"), name, tip);
      gear = servingGear(name, { equip: state.equip });
      gearName.textContent = gear.label;
      // 切替前の画像が遅れて届いても今の装備に重ねない。
      detail = el("span.vth-detail", { dataset: { hms: gear.hms.shape } });
      inspect.replaceChildren(detail, lens, gearName);
    }
    frameRig(false);
  }

  function setupView() {
    const { home } = model;
    const name = el("b.vth-rig", { text: home.name, dataset: { test: "vt-home-rig" } });
    const notes = notebookSection();
    const book = notes && el("details.vth-book", [
      el("summary", { html: icon("book") + "研究ノート", dataset: { test: "vt-home-notebook" } }), notes,
    ]);
    if (book) {
      book.onclick = event => { if (event.target === book) book.open = false; };
      book.onkeydown = event => { if (event.key === "Escape") book.open = false; };
    }
    caption.replaceChildren(...[name, book].filter(Boolean));

    const coal = homeCharcoal();
    const cost = el("div.vth-cost", { "aria-label": home.cost }, [
      el("span", `葉 ${GRAMS}g`),
      el("span", [`${DB.equipById[coal]?.name || "フラット炭"}${HOME_SHISHA_COALS}個`, el("small", `（残${coalStock(coal)}）`)]),
      el("span", "体力消費"),
    ]);
    const rain = home.rain && el("p.vth-rain", { dataset: { test: "vt-home-rain" },
      text: "雨で熱が入りにくい。適温に仕上げると熟練度アップ", title: home.rain });
    const labels = {
      "home-shisha-mix": ["葉を選んで吸う"],
      "home-shisha-craft": ["一から作る", "shisha"],
      "home-shisha-recipe": ["レシピ帳", "book"],
      "home-shisha-skip": ["今日は寝る", "bed"],
    };
    const actions = actionButtons(model);
    for (const { test, label, button } of actions) {
      if (test === "home-shisha-skip") button.classList.add("vth-quiet");
      const [text, mark] = labels[test] || [label];
      button.textContent = text;
      if (mark) button.insertAdjacentHTML("afterbegin", icon(mark));
    }
    panel.replaceChildren(el("div.vth-page", { dataset: { test: "vt-home-page" } }, [cost, rain]),
      el("div.vth-actions", actions.map((a) => a.button)));
    return {};
  }

  /** 葉を詰める段。葉の箱の棚と、選んだ葉の −／＋。 */
  function mixView() {
    const { ids, mix, change } = model.home;
    const rows = ids.map((id) => {
      const badge = el("b.vth-leaf-g");
      const stock = el("small.vth-leaf-stock");
      const level = masteryLevel(state, id, DB.flavorById);
      const stars = el("small.vth-leaf-stars", { text: `★${level}`, title: `熟練度${level}${level === 5 ? "（最大）" : ""}` });
      stars.classList.toggle("vt-mastered", level === 5);
      const tile = el("button.vth-leaf", { type: "button", "aria-pressed": "false",
        style: { "--leaf": flavorColor(id) }, dataset: { test: `vt-home-leaf-${id}` } },
      [packageArt(id), el("span.vth-leaf-name", { text: leafName(id) }), stock, stars, badge]);
      return { id, tile, badge, stock, stars, grams: 0 };
    });
    // 葉が少ないうちは絵（目盛り）を大きく、多ければ棚を広くしてスクロールする
    const size = rows.length <= 4 ? "large" : rows.length <= 8 ? "medium" : "compact";
    root.dataset.shelf = size;
    const shelf = el("div.vth-shelf", { dataset: { test: "vt-home-shelf", size } }, rows.map((r) => r.tile));
    const selName = el("b");
    const amount = el("b.vth-sel-g", { dataset: { test: "vt-home-amount" } });
    const minus = el("button.vth-step", { type: "button", text: "−", "aria-label": "1g減らす", dataset: { test: "vt-home-minus" } });
    const plus = el("button.vth-step", { type: "button", text: "＋", "aria-label": "1g足す", dataset: { test: "vt-home-plus" } });
    const selected = el("div.vth-selected", [el("span.vth-sel-name", [selName]), minus, amount, plus]);
    const actions = actionButtons(model);
    const ok = actions.find((a) => a.test === "home-mix-ok");
    const rest = actions.filter((a) => a !== ok);
    if (ok) ok.button.classList.add("vth-ok");
    for (const a of rest) a.button.classList.add("vth-quiet");
    const memo = el("p.vth-hint", { dataset: { test: "vt-home-memo" }, "aria-live": "polite" });
    panel.replaceChildren(shelf, memo,
      el("div.vth-mix-footer", [selected, el("div.vth-mix-go", [ok?.button, ...rest.map((a) => a.button)])]));
    let chosen = null;
    function updateSelected() {
      if (!chosen) return;
      amount.textContent = `${chosen.grams}g`;
      minus.disabled = !chosen.grams;
      plus.disabled = chosen.grams >= flavorStock(chosen.id) || dial.root.dataset.full === "true";
    }
    const select = (item) => {
      if (!item || chosen === item) return;
      chosen?.tile.setAttribute("aria-pressed", "false");
      chosen = item;
      const flavor = DB.flavorById[item.id];
      selName.textContent = flavor?.short_name || flavor?.name || leafName(item.id);
      selName.title = flavor?.name || selName.textContent;
      updateSelected();
      selected.style.setProperty("--leaf", flavorColor(item.id));
      item.tile.setAttribute("aria-pressed", "true");
      item.tile.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    };
    function adjust(event, item, delta) {
      event.stopPropagation();
      if (!item) return;
      select(item);
      change(item.id, delta);
      view.sync();
    }
    for (const item of rows) item.tile.onclick = (event) => adjust(event, item, 1);
    minus.onclick = (event) => adjust(event, chosen, -1);
    plus.onclick = (event) => adjust(event, chosen, 1);
    select(rows.find(r => mix[r.id]) || rows[0]);
    return {
      dial: true,
      sync() {
        for (const r of rows) {
          r.grams = mix[r.id] || 0;
          r.badge.textContent = r.grams ? `${r.grams}g` : "";
          r.tile.classList.toggle("in", r.grams > 0);
          r.stock.textContent = `残り${flavorStock(r.id) - r.grams}g`;
          r.tile.setAttribute("aria-label", `${leafName(r.id)}を1g足す、${r.stock.textContent}、${r.stars.title}`);
        }
        const entries = rows.filter((r) => r.grams > 0).map((r) => [r.id, r.grams]);
        dial.paint(entries);
        updateSelected();
        const remaining = GRAMS - entries.reduce((sum, [, g]) => sum + g, 0);
        ok.button.disabled = remaining !== 0;
        ok.button.textContent = remaining ? `あと${remaining}g` : "この配合で決定";
        const found = mixMemo(Object.fromEntries(entries));
        if (memo.textContent !== (found?.text || "")) memo.textContent = found?.text || "";
        if (found) memo.dataset.kind = found.kind; else delete memo.dataset.kind;
      },
    };
  }

  /** レシピ帳: 作れるレシピの札。 */
  function recipesView() {
    const actions = actionButtons(model);
    const back = actions.find((a) => a.test === "home-recipe-back");
    const cards = actions.filter((a) => a !== back).map(({ test, label, button }) => {
      const recipe = model.home.entries.find(r => `home-recipe-${r.id}` === test);
      button.classList.add("vth-recipe");
      const mix = recipe.mix;
      button.replaceChildren(...[el("b", [label, recipe.trial ? null : el(`small.vth-recipe-kind${recipe.own ? ".own" : ""}`, { text: recipeKindTag(recipe.own) })]), el("span.vth-recipe-leaves", Object.entries(mix || {}).map(([id, grams]) =>
        el("span.vth-chip-leaf", { style: { "--leaf": flavorColor(id) } }, [el("i"), el("span", { text: recipe.trial || recipe.own ? DB.flavorById[id].short_name || DB.flavorById[id].name : leafName(id) }), el("b", `${grams}g`)]))),
      recipe?.golden ? el("small.vth-golden", { text: "黄金比" }) : null].filter(Boolean));
      return button;
    });
    if (back) back.button.classList.add("vth-quiet");
    panel.replaceChildren(el("div.vth-page.vth-page-list", [
      el("div.vth-recipes", { dataset: { test: "vt-home-recipes" } }, cards)]), el("div.vth-actions", [back?.button]));
    return {};
  }

  /** レシピの確認: 目盛りにレシピの配合、使う葉と残り・体調。 */
  function confirmView() {
    const { name, stock, conditionText } = model.home;
    const actions = actionButtons(model);
    for (const a of actions) if (!a.primary) a.button.classList.add("vth-quiet");
    panel.replaceChildren(
      el("div.vth-page", [
        el("div.vth-head", [el("b", { text: name }), el("p", `炭 ${coalStock(homeCharcoal())} → ${coalStock(homeCharcoal()) - HOME_SHISHA_COALS}個`)]),
        el("ul.vth-uses", stock.map(({ id, g, before, label }) => el("li", {
          "aria-label": label, dataset: { flavor: id }, style: { "--leaf": flavorColor(id) },
        }, [
          packageArt(id, 5.2), el("span", leafName(id)), el("b", g + "g"), el("small", `残り${before - g}g`),
        ]))),
        el("p.vth-note", { text: conditionText.replace(/^体力を使う。/, "") })]),
      el("div.vth-actions", actions.map((a) => a.button)));
    dial.paint(stock.map(({ id, g }) => [id, g]));
    return { dial: true };
  }

  function mount() {
    view = mode === "setup" ? setupView() : mode === "mix" ? mixView() : mode === "recipes" ? recipesView() : mode === "confirm" ? confirmView() : null;
    root.dataset.mode = mode;
    chip.lastElementChild.textContent = mode === "mix" ? "配合" : mode === "recipes" ? "レシピ帳" : mode === "confirm" ? "配合の確認" : "家シーシャ";
    frameRig(false);
    if (mode !== "mix") delete root.dataset.shelf;
    dial.root.hidden = !view?.dial;
    if (!view) panel.replaceChildren();
  }

  function sync() {
    const next = liveHome();
    if (next !== model) {
      model = next; mode = model?.home.mode || "";
      mount();
    }
    if (!model) return;
    paintRoom();
    view?.sync?.();
  }

  return {
    name: "home",
    layout: "full", // 下画面（十字キーと丸ボタン）を出さず、葉の棚と札を画面いっぱいに置く
    enter() {
      frame.over.append(root);
      dial.enter();
      frame.over.hidden = false;
      frame.setHud("none");
      frame.setAccent("#ffc978");
      model = null; mode = ""; roomSig = "";
      sync();
      syncRainSound();
    },
    leave() {
      dial.leave(); model = null; mode = ""; view = null; panel.replaceChildren(); caption.replaceChildren(); delete root.dataset.shelf;
      syncRainSound();
    },
    sync,
    dir() {}, a() {}, chip() {}, tap() {},
  };
}
