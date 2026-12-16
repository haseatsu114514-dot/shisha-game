// 縦画面「煙の舞台」: 寝る前の家シーシャ（daily/home-shisha.js の小窓・#638）。
// 2026-12-03 オーナー「家シーシャパートの見た目が今簡易的すぎるので魅力的にしたい」（要望台帳 HSN01）。
// これまでは汎用のシート（sheet-mirror.js）に写していて、葉の一覧の行が折れて読みにくく、絵も台の切り抜きだけだった。
// 本編の小窓（#modal の .modal-box.home-shisha-dialog）の今の段を読み、縦の画面に組み直す:
//   上の絵 … 窓辺の卓上台かラグの上の自前の台（core/scene-art.js の HOME_SHISHA_BG。この後の会話の背景と同じ絵）
//   今夜の一服（setup）  … 台の名前・一言・使う物と、作り方の札（葉を選んで作る・レシピ帳から作る・今日は寝る）
//   葉を詰める（mix）    … 絵の上にボウルと12gの目盛り（1gごとに葉の色で埋まる）と配合の割合、下に葉の箱の棚（押すと1g）、
//                          選んだ葉の −／＋ と「これで吸う」「やめる」
//   レシピ帳（recipes）  … 作れるレシピの札（材料の色の点と割合の数・黄金比の印）
//   レシピの確認（confirm）… 目盛りにレシピどおりの配合を出し、使う葉と残り・体調の変わり方
// 押した操作は本編の小窓のボタンへ中継する（葉・体力の消費、判定、保存は本編のまま。ここは表示と中継だけ）。
// 見た目は css/look-vertical-home.css（look-vertical.css から読む）。
//
// 2026-12-04 オーナー「あとまだUIとかがCSSくさいから↑のコンセプト（リラックスと研究）でAPIとか挟んで見た目整えて」（HSN09）:
// 下を「夜の机の上の研究ノート」に描き直した。机の天板・ノートの頁・葉の缶を並べる棚板・クラフト紙と真鍮の札・真鍮のつまみ・
// 12gの目盛りを置く真鍮の盆は、画像生成 API で描いた部品（remake/img/ui/home-lab/・原画は asset_sources/home-lab-20261204/）。
// 今夜の一服の頁には研究ノート（近かった組み合わせの気づき・daily/home-research.js）と見つけたレシピの数を書き、
// 葉を詰める段では、今の組み合わせがノートやレシピ帳にあれば、前の配合と気づきを頁の切れ端に出す（レシピの名前は見つけるまで出さない）。
import { sourceVisible } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { DB, sceneBg } from "../../core/data.js";
import { state } from "../../core/state.js";
import { renderSceneArt, HOME_SHISHA_BG } from "../../core/scene-art.js";
import { masteryLevel } from "../../core/flavor-mastery.js";
import { flavorColor, showMixAmount } from "../../craft/art.js";
import { flavorPackageArt, flavorStock } from "../../daily/shop.js";
import { mixFamilies, recipeForMix, researchNotes } from "../../daily/home-research.js";
import { relayTap, textOf } from "./frame.js";

const GRAMS = 12; // 家シーシャの葉（daily/home-shisha.js の HOME_GRAMS）。本編の合計の表示から読み直す
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.6 14.9A8.2 8.2 0 1 1 9.1 4.4a6.6 6.6 0 0 0 10.5 10.5z" fill="currentColor"/></svg>';

const leafName = (id) => String(DB.flavorById?.[id]?.short_name || DB.flavorById?.[id]?.name || id).split(" ").pop();
const usable = (button) => !!button?.isConnected && !button.disabled;
const relay = (button) => { if (usable(button)) relayTap(button); };
const gramsText = (mix) => Object.entries(mix || {}).filter(([, g]) => g > 0).map(([id, g]) => `${leafName(id)} ${g}g`).join("・");

/** 研究ノートの気づき（近い: 足す・控える、組み合わせだけ: まだ先がある）。レシピの名前は出さない。 */
function noteHint(note) {
  if (note.level === "near" && note.short) return `${leafName(note.short)}をもう少し足したら、化けそう`;
  if (note.level === "near" && note.long) return `${leafName(note.long)}を少し控えたら、化けそう`;
  return "この組み合わせには、まだ先がありそう";
}

/** 今夜の一服の頁: 研究ノート（新しい順に3件まで）と、見つけたレシピの数。 */
function notebookSection() {
  const notes = researchNotes(state).sort((a, b) => (Number(b.day) || 0) - (Number(a.day) || 0));
  const found = (DB.recipes || []).filter((r) => state?.recipes?.[r.id]).length;
  const list = notes.length
    ? el("ul.vth-notes", notes.slice(0, 3).map((note) => el("li", { dataset: { test: `vt-home-note-${note.id}`, level: note.level } }, [
      el("span.vth-note-mix", (Object.keys(note.mix || {})).map((id) => el("i", { style: { "--leaf": flavorColor(id) } }))),
      el("span.vth-note-text", [el("b", { text: gramsText(note.mix) }), el("small", { text: noteHint(note) })]),
    ])))
    : el("p.vth-notes-empty", { text: "まだ書きこみはない。気になる葉を、組み合わせてみよう" });
  return el("section.vth-research", { dataset: { test: "vt-home-research" } }, [
    el("div.vth-research-head", [el("b", { text: "研究ノート" }), el("small", { text: `見つけたレシピ ${found}`, dataset: { test: "vt-home-found" } })]),
    list,
  ]);
}

/** 葉を詰める段の頁の切れ端: 今の組み合わせがレシピ帳かノートにあれば、それを書く（無ければ null）。 */
function mixMemo(mix) {
  if (mixFamilies(mix).length < 2) return null;
  const recipe = recipeForMix(mix);
  if (!recipe) return null;
  if (state?.recipes?.[recipe.id]) return { kind: "book", text: `レシピ帳の「${recipe.name}」と同じ組み合わせ` };
  const note = researchNotes(state).find((n) => n.id === recipe.id);
  return note ? { kind: "note", text: `前は ${gramsText(note.mix)}。${noteHint(note)}` } : null;
}

/** 葉の箱の絵（店で採用済みの商品の絵）。絵の無い葉は、文字の札の代わりに葉の色の缶を描く。 */
function packageArt(id) {
  const art = flavorPackageArt(id, 54);
  if (!art.querySelector(".shop-type-mark")) return art;
  return el("span.vth-tin", { "aria-hidden": "true", style: { "--leaf": flavorColor(id) } }, [el("b", { text: leafName(id).slice(0, 1) })]);
}

/** 本編の寝る前の家シーシャの小窓（表示中）。無ければ null。 */
function liveBox() {
  const modal = document.getElementById("modal");
  if (!modal?.classList.contains("show")) return null;
  const box = modal.querySelector(":scope > .modal-box.home-shisha-dialog");
  return sourceVisible(box) ? box : null;
}

/** 小窓の今の段。 */
function modeOf(box) {
  if (!box) return "";
  if (box.querySelector(".home-shisha-setup")) return "setup";
  if (box.querySelector(".home-mix")) return "mix";
  if (box.querySelector('[data-test="home-recipe-confirm"]')) return "confirm";
  if (box.querySelector('[data-test="home-recipe-back"]')) return "recipes";
  return "";
}

/** 寝る前の家シーシャの小窓が出ていて、縦の画面で写せるか（vertical.js が見る）。 */
export const homeShishaOpen = () => !!modeOf(liveBox());

/** 小窓の下のボタン（本編の .modal-actions）を、縦の札にする。primary は本編の主ボタン。 */
function actionButtons(box, { skip = () => false } = {}) {
  return [...box.querySelectorAll(":scope > .modal-actions > button")].filter((live) => !skip(live)).map((live) => {
    const test = live.dataset.test || "";
    const button = el("button.vth-action", { type: "button", text: textOf(live),
      dataset: { test: `vt-${test}` }, onclick: (event) => { event.stopPropagation(); relay(live); } });
    button.classList.toggle("primary", live.classList.contains("primary"));
    return { live, button };
  });
}

/**
 * 12gの目盛り（時計の文字盤のように12の札が輪になって並ぶ）と真ん中のボウル。mix は { 葉: g }。
 * 札は葉の並びの順に、1gずつ葉の色で埋める。ボウルの葉は量で増える（縦の作る場面の配合と同じ絵）。
 */
function createDial() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("vth-ring");
  const cells = [];
  const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`; };
  for (let i = 0; i < GRAMS; i++) {
    const from = i * 30 + 2.6, to = (i + 1) * 30 - 2.6, ro = 96, ri = 78;
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", `M${at(from, ro)}A${ro} ${ro} 0 0 1 ${at(to, ro)}L${at(to, ri)}A${ri} ${ri} 0 0 0 ${at(from, ri)}Z`);
    path.classList.add("vth-cell");
    svg.append(path);
    cells.push(path);
  }
  const bowls = el("div.vth-bowls", { "aria-hidden": "true" });
  const count = el("b.vth-count");
  const unit = el("small", { text: `／${GRAMS}g` });
  const legend = el("div.vth-legend", { dataset: { test: "vt-home-legend" } });
  const root = el("div.vth-dial", { dataset: { test: "vt-home-dial" } }, [
    el("div.vth-dial-face", [el("i.vth-tray", { "aria-hidden": "true" }), svg, bowls]),
    el("div.vth-dial-info", [el("div.vth-total", { dataset: { test: "vt-home-total" } }, [count, unit]), legend]),
  ]);
  let sig = "";
  function paint(entries) {
    const id = state?.equip?.bowl || "silicone_bowl";
    const next = JSON.stringify([id, entries]);
    if (next === sig) return;
    sig = next;
    const order = entries.flatMap(([id, g]) => Array(g).fill(id));
    cells.forEach((cell, i) => {
      const id = order[i];
      cell.classList.toggle("on", !!id);
      cell.style.fill = id ? flavorColor(id) : "";
    });
    const total = order.length;
    count.textContent = String(total);
    root.dataset.full = String(total === GRAMS);
    showMixAmount(bowls, state, total, GRAMS, 100);
    legend.replaceChildren(...entries.map(([id, g]) => el("span.vth-chip-leaf", { style: { "--leaf": flavorColor(id) } }, [
      el("i"), el("span", { text: leafName(id) }), el("b", { text: `${Math.round(g * 100 / (total || 1))}%` }),
    ])));
  }
  return { root, paint };
}

export function createHomeScene(frame) {
  const room = el("div.vth-room", { dataset: { test: "vt-home-room" } });
  const glow = el("i.vth-glow", { "aria-hidden": "true" });
  const chip = el("div.vth-chip", { html: `${MOON}<b>寝る前の一服</b>` });
  const dial = createDial();
  const inspect = el("button.vth-inspect", {
    type: "button", dataset: { test: "vt-home-inspect" }, "aria-label": "台を拡大", "aria-pressed": "false",
    html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/><path d="M10 7v6"/></svg>',
    onclick: () => frameRig(inspect.getAttribute("aria-pressed") !== "true"),
  });
  const pic = el("div.vth-pic", { dataset: { test: "vt-home-pic" } }, [room, glow, dial.root, chip, inspect]);
  const panel = el("div.vth-panel", { dataset: { test: "vt-home-panel" } });
  const root = el("div.vth", { dataset: { test: "vt-home" } }, [pic, el("div.vth-body", [panel])]);

  let box = null, mode = "", roomSig = "", view = null;

  // 絵全体をタップできる。背景と台を同じ倍率で寄せ、足元やホースの位置を保つ。
  function frameRig(zoomed) {
    const rig = room.querySelector("svg[data-home-rig]");
    inspect.hidden = !rig || mode !== "setup";
    if (!rig) return;
    inspect.setAttribute("aria-pressed", String(zoomed));
    const { x, y, width, height } = rig;
    const cx = x.baseVal.value + width.baseVal.value / 2;
    const cy = y.baseVal.value + height.baseVal.value / 2;
    // ノートが絵の下端に重なる分だけ中心を上げる。小さい画面でも手前の吸い口を隠さない。
    const fraction = zoomed ? .82 : rig.dataset.homeRig === "home_rig_set" ? .45 : .56;
    const h = height.baseVal.value / fraction;
    rig.ownerSVGElement.setAttribute("viewBox", `${cx - 400} ${cy - (zoomed ? .43 : .46) * h} 800 ${h}`);
  }

  function paintRoom() {
    const url = sceneBg(HOME_SHISHA_BG, "night").url || "";
    const sig = [url, state?.equip?.rig, state?.equip?.bowl, state?.equip?.hms, ...(state?.owned || [])].join("|");
    if (sig === roomSig) return;
    roomSig = sig;
    renderSceneArt(room, url);
    frameRig(false);
  }

  /** 今夜の一服: 台の名前と一言、作り方の札。 */
  function setupView() {
    const live = box.querySelector(".home-shisha-setup");
    const name = el("b.vth-rig", { text: textOf(live.querySelector("b")), dataset: { test: "vt-home-rig" } });
    const lead = el("p.vth-lead", { text: textOf(live.querySelector("p")) });
    const note = el("p.vth-note", { text: textOf(live.querySelector("small")) });
    // 雨の夜の注記（RNY02。本編の .home-shisha-rain）: 湿気で熱が入りにくいが、作りパートで適温に仕上げると熟練度が多めに育つ
    const rainLive = live.querySelector(".home-shisha-rain");
    const rain = rainLive ? el("p.vth-note.vth-rain", { text: textOf(rainLive), dataset: { test: "vt-home-rain" } }) : null;
    const actions = actionButtons(box);
    for (const a of actions) if (a.live.dataset.test === "home-shisha-skip") a.button.classList.add("vth-quiet");
    panel.replaceChildren(el("div.vth-page", { dataset: { test: "vt-home-page" } }, [name, lead, note, rain, notebookSection()].filter(Boolean)),
      el("div.vth-actions", actions.map((a) => a.button)));
    return { sync() { for (const a of actions) a.button.disabled = !usable(a.live); } };
  }

  /** 葉を詰める: 葉の箱の棚・選んだ葉の −／＋・これで吸う。 */
  function mixView() {
    const rows = [...box.querySelectorAll(".home-mix-row")].map((row) => {
      const id = row.dataset.flavor;
      const plus = row.querySelector(`[data-test="home-plus-${id}"]`), minus = row.querySelector(`[data-test="home-minus-${id}"]`);
      const badge = el("b.vth-leaf-g");
      const stock = el("small.vth-leaf-stock");
      const stars = el("small.vth-leaf-stars");
      // 棚板の上に缶、棚の縁に値札のような紙の札（名前・残り・熟練度）。入れた量は缶の肩の真鍮の札
      const tile = el("button.vth-leaf", { type: "button", "aria-label": `${leafName(id)}を1g足す`, "aria-pressed": "false",
        style: { "--leaf": flavorColor(id) }, dataset: { test: `vt-home-leaf-${id}` } },
      [el("span.vth-pack", [packageArt(id)]), el("i.vth-board", { "aria-hidden": "true" }),
        el("span.vth-tag", [el("span.vth-leaf-name", { text: leafName(id) }), stock, stars]), badge]);
      return { id, row, plus, minus, tile, badge, stock, stars, grams: 0 };
    });
    // 葉が少ないうちは絵（目盛り）を大きく、多ければ棚を広くしてスクロールする
    const size = rows.length <= 4 ? "large" : rows.length <= 8 ? "medium" : "compact";
    root.dataset.shelf = size;
    const shelf = el("div.vth-shelf", { dataset: { test: "vt-home-shelf", size } }, rows.map((r) => r.tile));
    const selName = el("b"), selInfo = el("small");
    const amount = el("b.vth-sel-g", { dataset: { test: "vt-home-amount" } });
    const minus = el("button.vth-step", { type: "button", text: "−", "aria-label": "1g減らす", dataset: { test: "vt-home-minus" } });
    const plus = el("button.vth-step", { type: "button", text: "＋", "aria-label": "1g足す", dataset: { test: "vt-home-plus" } });
    const selected = el("div.vth-selected", [el("span.vth-sel-name", [selName, selInfo]), minus, amount, plus]);
    const actions = actionButtons(box);
    const ok = actions.find((a) => a.live.dataset.test === "home-mix-ok");
    const rest = actions.filter((a) => a !== ok);
    if (ok) ok.button.classList.add("vth-ok");
    for (const a of rest) a.button.classList.add("vth-quiet");
    const hintText = textOf(box.querySelector(".home-mix > p"));
    const memo = el("p.vth-hint", { dataset: { test: "vt-home-memo" }, text: hintText });
    panel.replaceChildren(memo, shelf,
      el("div.vth-mix-footer", [selected, el("div.vth-mix-go", [ok?.button, ...rest.map((a) => a.button)])]));
    let chosen = null;
    const select = (item) => {
      if (!item || chosen === item) return;
      chosen?.tile.setAttribute("aria-pressed", "false");
      chosen = item;
      item.tile.setAttribute("aria-pressed", "true");
      item.tile.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    };
    for (const item of rows) item.tile.onclick = (event) => { event.stopPropagation(); select(item); relay(item.plus); };
    minus.onclick = (event) => { event.stopPropagation(); relay(chosen?.minus); };
    plus.onclick = (event) => { event.stopPropagation(); relay(chosen?.plus); };
    select(rows[0]);
    return {
      dial: true,
      sync() {
        for (const r of rows) {
          r.grams = parseInt(r.row.querySelector(".home-mix-g")?.textContent, 10) || 0;
          r.badge.textContent = r.grams ? `${r.grams}g` : "";
          r.tile.classList.toggle("in", r.grams > 0);
          r.stock.textContent = `残り${flavorStock(r.id)}g`;
          const level = masteryLevel(state, r.id, DB.flavorById);
          r.stars.textContent = "★".repeat(level) + "☆".repeat(5 - level);
          r.stars.classList.toggle("vt-mastered", level === 5);
          r.stars.setAttribute("aria-label", `熟練度${level}${level === 5 ? "（最大）" : ""}`);
        }
        if (chosen) {
          selName.textContent = leafName(chosen.id);
          const level = masteryLevel(state, chosen.id, DB.flavorById);
          selInfo.textContent = `残り${flavorStock(chosen.id)}g・熟練度${"★".repeat(level)}${"☆".repeat(5 - level)}`;
          amount.textContent = `${chosen.grams}g`;
          minus.disabled = !usable(chosen.minus) || !chosen.grams;
          plus.disabled = !usable(chosen.plus);
        }
        for (const a of actions) a.button.disabled = !usable(a.live);
        const entries = rows.filter((r) => r.grams > 0).map((r) => [r.id, r.grams]);
        dial.paint(entries);
        const found = mixMemo(Object.fromEntries(entries));
        memo.textContent = found?.text || hintText;
        if (found) memo.dataset.kind = found.kind; else delete memo.dataset.kind;
      },
    };
  }

  /** レシピ帳: 作れるレシピの札。 */
  function recipesView() {
    const actions = actionButtons(box);
    const back = actions.find((a) => a.live.dataset.test === "home-recipe-back");
    const cards = actions.filter((a) => a !== back).map(({ live, button }) => {
      const recipe = (DB.recipes || []).find((r) => `home-recipe-${r.id}` === live.dataset.test);
      button.classList.add("vth-recipe");
      const weights = recipe?.golden || recipe?.ratio || {};
      button.replaceChildren(...[el("b", { text: textOf(live) }), el("span.vth-recipe-leaves", (recipe?.flavors || []).map((id) =>
        el("span.vth-chip-leaf", { style: { "--leaf": flavorColor(id) } }, [el("i"), el("span", { text: leafName(id) }),
          weights[id] ? el("b", { text: String(weights[id]) }) : null].filter(Boolean)))),
      recipe?.golden ? el("small.vth-golden", { text: "黄金比" }) : null].filter(Boolean));
      return button;
    });
    if (back) back.button.classList.add("vth-quiet");
    panel.replaceChildren(el("div.vth-page.vth-page-list", [
      el("div.vth-head", [el("b", { text: "レシピ帳から作る" }), el("p", { text: textOf(box.querySelector(".modal-body")) })]),
      el("div.vth-recipes", { dataset: { test: "vt-home-recipes" } }, cards)]), el("div.vth-actions", [back?.button]));
    return { sync() { for (const a of actions) a.button.disabled = !usable(a.live); } };
  }

  /** レシピの確認: 目盛りにレシピの配合、使う葉と残り・体調。 */
  function confirmView() {
    const live = box.querySelector('[data-test="home-recipe-confirm"]');
    const leaves = [...live.querySelectorAll("li[data-flavor]")];
    const mix = leaves.map((li) => [li.dataset.flavor, Number(li.dataset.grams) || 0]).filter(([, g]) => g > 0);
    const title = textOf(box.querySelector(":scope > h3")).replace(/^家シーシャ：/, "");
    const actions = actionButtons(box);
    for (const a of actions) if (!a.live.classList.contains("primary")) a.button.classList.add("vth-quiet");
    panel.replaceChildren(
      el("div.vth-page", [
        el("div.vth-head", [el("b", { text: title }), el("p", { text: textOf(live.querySelector("p")) })]),
        el("ul.vth-uses", leaves.map((li) => el("li", { style: { "--leaf": flavorColor(li.dataset.flavor) } }, [el("i"), el("span", { text: textOf(li) })]))),
        el("p.vth-note", { text: textOf(live.querySelector('[data-test="home-recipe-condition"]')) })]),
      el("div.vth-actions", actions.map((a) => a.button)));
    return { dial: true, sync() { for (const a of actions) a.button.disabled = !usable(a.live); dial.paint(mix); } };
  }

  function mount() {
    view = mode === "setup" ? setupView() : mode === "mix" ? mixView() : mode === "recipes" ? recipesView() : mode === "confirm" ? confirmView() : null;
    root.dataset.mode = mode;
    frameRig(false);
    if (mode !== "mix") delete root.dataset.shelf;
    dial.root.hidden = !view?.dial;
    if (!view) panel.replaceChildren();
  }

  function sync() {
    const next = liveBox();
    const nextMode = modeOf(next);
    if (next !== box || nextMode !== mode) {
      box = next; mode = nextMode;
      mount();
    }
    if (!box) return;
    paintRoom();
    view?.sync();
  }

  return {
    name: "home",
    layout: "full", // 下画面（十字キーと丸ボタン）を出さず、葉の棚と札を画面いっぱいに置く
    enter() {
      frame.over.append(root);
      frame.over.hidden = false;
      frame.setHud("none");
      frame.setAccent("#ffc978");
      box = null; mode = ""; roomSig = "";
      sync();
    },
    leave() { box = null; mode = ""; view = null; panel.replaceChildren(); delete root.dataset.shelf; },
    sync,
    dir() {}, a() {}, chip() {}, tap() {},
  };
}
