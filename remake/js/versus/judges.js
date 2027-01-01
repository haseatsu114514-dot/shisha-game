// 審査員データ。対戦相手を選ぶ画面・機材を選ぶ画面・作りパート（一時停止つき）の、どこから開いても同じ一枚を見せる。
// 技術・吸い感・味の倍率と、吸い感と四つの味の好き度。対戦で専用採点があるときだけ追加条件を添える。
// 審査員を横に並べ、同じ味を全員ぶん見比べられるようにする。何人いてもスクロールなしで収める。
import { el } from "../core/util.js";
import { DRAW_LEVELS, JUDGE_AXES, drawPosition, drawTarget, judgeWeights, preferenceLabel } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";
import { judgePortrait } from "./guests.js";
import { FINAL, shortFlavor, favoriteTaste, likingOf, popularity, preference } from "./rules.js";

/** 選択画面の顔札とひとこと。好みはいちばん好きな味だけを「フルーティ大好き」の形で出し、博士戦は「甘い派・刺激派」で分ける。 */
export function judgeEntries(rival) {
  return rival.judges.map(guest => {
    const taste = favoriteTaste(guest);
    return {
      id: guest.id, role: guest.code ? guest.alias : undefined, name: guest.name, comment: guest.comment,
      preference: guest.camp ?? GENRES[taste].label + guest.taste[taste], taste: GENRES[taste].color,
      color: guest.color, portrait: judgePortrait(guest),
    };
  });
}

export function feelMark(feel, target) {
  const position = Number.isFinite(target) && drawPosition(target);
  const props = position ? { role: "img", "aria-label": `軽い端から${Math.round(parseFloat(position))}％` } : { "aria-hidden": true };
  return el("span.sv-steps", props, [
    ...DRAW_LEVELS.map(level => el(level === feel ? "i.on" : "i")),
    position && el("span.sv-draw-target", { style: { left: position } }),
  ]);
}

// 配合のタブと審査員表は同じ集計で示す。隠し好物や勝敗予測は含めない。
// 合計が同じ0でも全員ふつうと、好き嫌いの分かれる系統は区別する。
function demand(judges, id) {
  const score = popularity(judges, id);
  if (score >= 3) return ["hot", "大人気"];
  if (score > 0) return ["liked", "人気"];
  if (score < 0) return ["low", "苦手"];
  return judges.some(guest => preference(guest, id) < 0) ? ["mixed", "賛否"] : ["even", "ふつう"];
}

// 枠つきは全体、枠なしは個人。左上と右下の2個を1枚のSVGに収め、狭い列でも組を分けて見せる。
const heart = '<path d="M12 21C8 17.7 1.4 13.3 1.4 7.8C1.4 2.1 8.6 .2 12 5.3C15.4 .2 22.6 2.1 22.6 7.8C22.6 13.3 16 17.7 12 21Z"/>';
const shine = '<path class="shine" d="M5 8q.2-2 2.4-2.4"/>';
const crack = '<path class="crack" d="M8.8 20.3C5 16.5.3 12.7.3 7.4C.3 2 6.8.6 9.4 4.5L5.7 10.7L9.6 12.4ZM16.3 6C18.7 2 23.8 4.5 23.8 9.2C23.8 15 17.9 19.1 13 22.7L16.2 14L13 12Z"/>';
const frame = '<path class="frame" d="M5 1H45L41 19H1Z" stroke-width="1.45" stroke-linejoin="round"/>';
const place = (shape, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${shape}</g>`;
const personal = {
  favorite: place(heart + shine, 0, -1, .91) + place(heart + shine, 22.2, 7, .91),
  liked: heart + shine, low: crack, even: '<path class="dash" d="M5 10h14v4H5z"/>',
};
const overall = {
  hot: place(heart, 7, .5, .58) + place(heart, 24.4, 5.45, .58),
  liked: place(heart, 14.7, 2, .69),
  // 賛否だけは横並び。斜め2個の強い好みと区別する。
  mixed: place(heart, 6.9, 2.9, .625) + place(crack, 23.4, 1.9, .695),
  low: place(crack, 15.1, 2, .65), even: '<path class="dash" d="M17 8.5h12v3H17z"/>',
};
const svg = (size, body) => `<svg viewBox="0 0 ${size}" aria-hidden="true">${body}</svg>`;

// 制作中は金の星を最上位の印にする。対戦前に開く審査員表は元の印を保つ。
const star = '<path class="sv-star" fill="#ffda59" d="M12 1l3.3 7 7.6 1-5.6 5.4 1.4 7.6-6.7-3.6L5.3 22l1.4-7.6L1.1 9l7.6-1z"/>';
function tasteIcon(status, label, working) {
  if (working && status === "favorite") return el("span.sv-demand", {
    role: "img", "aria-label": label, html: svg("24 24", star),
  });
  const html = svg(status === "favorite" ? "44 30" : "24 24", personal[status]);
  return el("span.sv-demand", { role: "img", "aria-label": label, dataset: { status }, html });
}

function overallIcon(status, label) {
  return el("span.sv-demand.sv-overall", {
    role: "img", "aria-label": label, dataset: { status }, html: svg("46 20", frame + overall[status]),
  });
}

function tasteScope(group) {
  const people = group
    ? '<circle cx="8" cy="5.6" r="4.4"/><circle cx="17.7" cy="6.5" r="3.6"/><path d="M0 18v-1a8 7 0 0 1 16 0v1zm17.8 0c.3-3.1-1-5.6-3.3-7.4A6.9 6.9 0 0 1 24 17v1Z"/>'
    : '<circle cx="12" cy="5.6" r="4.4"/><path d="M4 18v-1a8 7 0 0 1 16 0v1Z"/>';
  return el("span.sv-taste-scope", { html: svg("24 20", people) }, group ? "全体" : "個人");
}

function tasteKey(working) {
  if (working) {
    return el("div.sv-work-key", [["favorite", "大好き"], ["liked", "好き"], ["even", "ふつう"], ["low", "苦手"]]
      .map(([status, label]) => el("span", [tasteIcon(status, label, true), el("span", { "aria-hidden": true }, label)])));
  }
  return el("div.sv-taste-key", {
    role: "img", "aria-label": "枠つきは全体の人気度、枠なしは個人の好み。ハート1つは人気または好き、斜め2つは大人気または大好き。横線はふつう、割れたハートは苦手、2種類のハートの横並びは賛否。",
  }, [
    tasteScope(true),
    el("span.sv-taste-order", [overallIcon("hot", "大人気"), "＞", overallIcon("liked", "人気")]),
    el("span", [overallIcon("mixed", "賛否"), "賛否"]),
    el("span.sv-taste-common", [tasteIcon("even", "ふつう"), "ふつう"]),
    tasteScope(false),
    el("span", [tasteIcon("favorite", "大好き"), "大好き"]),
    el("span", [tasteIcon("liked", "好き"), "好き"]),
    el("span.sv-taste-common", [tasteIcon("low", "苦手"), "苦手"]),
  ]);
}

// 作業中はタブと表に同じ印を使う。賛否は旧「大好き」の2連ハートと区別する。
function workPopularity(status, label) {
  const mark = status === "hot" ? star : personal[status];
  const badge = el("span.sv-demand.sv-overall", { dataset: { status }, role: "img", "aria-label": label,
    html: mark ? svg("24 24", mark) : "" });
  if (!mark) badge.append(label);
  return badge;
}

export function markGenreTabs(judges, tabs) {
  const hot = [], liked = [];
  const details = new Map();
  for (const tab of tabs.children) {
    const id = tab.dataset.genre;
    if (!id) continue;
    const [status, label] = demand(judges, id);
    const name = GENRES[id].label;
    if (status === "hot") hot.push(name);
    if (status === "liked") liked.push(name);
    // タブは重みつきの合計。下の「♥○人」は好き・大好きの人数だけを数える。
    const votes = judges.map(guest => preference(guest, id));
    const fans = votes.filter(n => n > 0).length;
    const dislikes = votes.filter(n => n < 0).length;
    const title = status === "mixed" ? "賛否両論" : name;
    const counts = fans || dislikes ? `好き${fans}人・苦手${dislikes}人` : "全員ふつう";
    details.set(id, title + "　" + counts);
    tab.setAttribute("aria-label", name + "で絞り込む、審査員の人気度は" + label + "、" + counts);
    const badge = workPopularity(status, label);
    badge.setAttribute("aria-hidden", "true");
    tab.append(badge);
  }

  // 0gの案内だけを使い、前回の配合の呼び出しや計量中の内訳を残す。
  const list = tabs.parentElement.querySelector(".vtc-mix-list");
  const empty = list.querySelector(":scope > span");
  const favorites = hot.length ? hot : liked;
  const level = hot.length ? "大人気" : "人気";
  const balance = judges.some(guest => guest.id === "balance");
  if (balance) list.parentElement.classList.add("sv-half");
  const overview = balance ? "半分先生の注文"
    : favorites.length > 2 ? level + "の味から選んでみよう"
    : favorites.length ? favorites.join("・") + "が" + level
    : "審査員の好みをチェック";
  const hint = el("b");
  empty.replaceChildren(hint);
  if (balance) empty.append("果物2種を6gずつ・吸い感は普通");
  function explain() {
    const detail = details.get(tabs.querySelector('[aria-pressed="true"]')?.dataset.genre);
    hint.textContent = detail || overview;
  }
  queueMicrotask(explain); // 棚が選択中の味を復元した後に読む。
  tabs.addEventListener("click", explain);
  list.addEventListener("click", explain); // 内訳から別系統の葉を選ぶと絞り込みが外れる。
}

// 表の左端も配合のタブと同じく、味の名前の下に全員分の反応を置く。
function tasteHeading(judges, id, working) {
  const { label, color, icon } = GENRES[id];
  return [
    el("span.sv-demand-line", [
      el("i", { style: { "--taste": color }, html: `<svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>` }),
      label,
    ]),
    (working ? workPopularity : overallIcon)(...demand(judges, id)),
  ];
}

function judgeTable(judges, genre, working) {
  const row = (label, cells, props = {}) => el("tr", props, [el("th", { scope: "row" }, label), ...cells]);
  const axes = Object.entries(JUDGE_AXES);
  const weights = judges.map(guest => guest.id === "balance" ? null : judgeWeights(guest));
  // 制作中は等倍の項目を繰り返さず、重みのある項目に倍率を直接添える。
  const priority = w => {
    if (!w) return el("td", "特別");
    const boosted = axes.filter(([key]) => w[key] !== 1);
    return el("td", boosted.length ? boosted.map(([key, name]) =>
      el("span", [name, el("b", "×" + w[key].toFixed(1))])) : "標準");
  };
  return el("table", { class: working && "sv-work-table" }, [
    el("thead", [el("tr", [el("td", tasteScope(true)), ...judges.map(guest => el("th", { scope: "col", style: { "--judge-color": guest.color } }, [
      el("span.sv-judge-face", [el("img", { src: judgePortrait(guest), alt: "", class: guest.portrait ? "guest-art" : guest.code ? "shadow" : "" })]),
      el("b", { class: [...(guest.alias ?? guest.name)].length >= 8 ? "is-long" : [...(guest.alias ?? guest.name)].length >= 5 ? "is-mid" : "" }, guest.alias ?? guest.name),
      !working && guest.camp && el("small", guest.camp),
    ]))])]),
    el("tbody", [
      working ? row("重視", weights.map(priority), { class: "sv-weight sv-priority" })
        : row("採点基準", weights.map(w => {
          const label = w ? preferenceLabel(w) : "特別採点";
          return el("td", label.endsWith("重視") ? [label.slice(0, -2), el("wbr"), "重視"] : label);
        }), { class: "sv-weight sv-priority" }),
      ...(working ? [] : axes.map(([key, label], i) => row(label, weights.map(w => {
        if (!w) return i === 0 && el("td", { rowspan: axes.length }, "技術1割");
        return el("td", { class: w[key] > 1 && "emphasis" }, "×" + w[key].toFixed(1));
      }), { class: "sv-weight" }))),
      row(working ? "吸い感" : ["吸い感", el("br"), el("span.sv-draw-key", "好み")], judges.map(guest => el("td", [
        el("b", working ? guest.feel : "♥" + guest.feel), feelMark(guest.feel, guest.id === "balance" ? null : drawTarget(guest)),
      ])), { class: "sv-feel" }),
      ...Object.keys(GENRES).map(id => row(tasteHeading(judges, id, working), judges.map(guest => {
        const level = likingOf(guest, id), score = preference(guest, id);
        const status = score > 1 ? "favorite" : score > 0 ? "liked" : score < 0 ? "low" : "even";
        return el("td", { dataset: { level } }, [tasteIcon(status, level, working)]);
      }), id === genre ? { "aria-current": "true" } : {})),
    ]),
  ]);
}

// 「閉じる」の真下に「勝負」や作業台のボタンがある。閉じた位置の連打だけを短く受け止める。
function guardRepeatTap(event) {
  if (!event.detail) return; // キーボードで閉じた時
  const guard = new AbortController();
  const stop = next => {
    if (next.type === "click" && !next.detail) return;
    // 重い画面でイベントの処理が遅れても、押した時刻で判定する。
    if (next.timeStamp - event.timeStamp > 240) return;
    if (Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) > 18) return;
    if (next.target.closest?.("dialog[open]")) return;
    next.preventDefault();
    next.stopPropagation();
  };
  // 作業中は押した瞬間に動く操作もある。
  for (const type of ["pointerdown", "click"]) window.addEventListener(type, stop, { capture: true, signal: guard.signal });
  setTimeout(() => guard.abort(), 1000);
}

// duel-panel.js の計算順に、配合点、加点、合計への減点を示す。
function balanceHint(guest) {
  const split = (mix, points) => el("div", [mix, el("strong", points + "点")]);
  return el("section.sv-balance-hint", [
    el("h3", [guest.alias + "の激辛採点", el("small", "この1票だけ・100点満点")]),
    el("div.sv-balance-splits", [
      el("span", "配合"), split("2種を6gずつ", 60), split("7gと5g", 18), split("それ以外", 0),
    ]),
    el("div.sv-balance-extra", [
      el("span", "加点"),
      el("div", [
        "フルーティの割合で", el("b", "最大20点"), "（2系統は半分）", el("br"),
        "吸い感「" + guest.feel + "」で", el("b", "10点"), "＋技術点（出来）の", el("b", "1割"),
      ]),
    ]),
    el("div.sv-balance-extra.sv-balance-penalty", [
      el("span", "減点"),
      el("div", [
        "フルーティ以外は", el("b", "1gにつき−" + guest.penaltyPerGram + "%"), el("br"),
        "吸い感が「" + guest.feel + "」以外なら", el("b", "さらに半減"),
      ]),
    ]),
  ]);
}

// 作業台では狙う配合と吸い感を先に見せ、計算の内訳は同じ札で開く。
function balanceGuide(guest) {
  return el("details.sv-work-guide", [
    el("summary.sv-judge-more", [
      el("b", guest.alias), el("span", ["フルーティ2種を6gずつ", el("br"), "吸い感は「" + guest.feel + "」"]),
    ]),
    balanceHint(guest),
  ]);
}

// 初勝利までの任意の作例。常連の隠し好物は参照せず、最初の棚から一例だけ挙げる。
const firstLeaf = { naru: "chocolate", ageha: "peach", adam: "lemon", minto: "lemon" };
function judgeTip(rival, beginner) {
  const tip = "味と吸い感の好みが同じ二人を探そう";
  const leaf = firstLeaf[rival.id];
  if (!beginner || !leaf) return el("p.sv-judge-tip", tip);
  const [a, , c] = rival.judges;
  const example = shortFlavor(leaf) + "で「" + a.feel + "」を狙おう";
  const prompt = el("span", tip);
  const label = el("b", "最初の一台の例を見る");
  const button = el("button.sv-judge-example", {
    type: "button", "aria-expanded": "false",
    onclick() {
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open));
      prompt.textContent = open ? a.alias + "と" + c.alias + "は" + GENRES[favoriteTaste(a)].name + "が好き" : tip;
      label.textContent = open ? example : "最初の一台の例を見る";
    },
  }, [prompt, label]);
  return button;
}

/** 審査員データの札を開く。closed は閉じるまで待つ約束、working は作業中（作業台を止めている）。 */
export function openJudgeSheet(rival, { working = false, maker, genre, beginner = false } = {}) {
  return judgeDialog(rival.shop + "の審査員データ", [
    el("header", [
      el("h2", "審査員データ"),
      working ? el("b", "一時停止中") : el("span", rival.id === FINAL.id || rival.id === "dark_mecha" ? "FINAL　" + rival.shop : rival.shop),
    ]),
    rival.seat === "balance" && (working ? balanceGuide(rival.judges[1]) : balanceHint(rival.judges[1])),
    (!working || beginner) && rival.id !== FINAL.id && rival.id !== "dark_mecha" && rival.seat !== "balance" && judgeTip(rival, beginner),
    judgeTable(rival.judges, genre, working),
    tasteKey(working),
    maker,
  ], working);
}

export function openBalanceSheet(guest, table, matches) {
  const title = matches ? "採点内訳" : "採点合計";
  return judgeDialog("半分先生の" + title, [
    el("header", [el("h2", title), el("span", "半分先生")]),
    matches && balanceHint(guest),
    table,
    el("div.sv-dr-rounding", matches ? "各項目は概算 合計は端数を含めて四捨五入"
      : "この端末の計算と異なるため 対戦で確定した合計だけを表示しています"),
  ]);
}

// アプリの上下バーや安全域で、同じ画面高でも札に使える高さが違う。
// 通常の余白で収まらないときだけ詰め、まだ足りなければ顔を席名の横に置く。
function fitJudgeTable(dialog) {
  const viewport = window.visualViewport ?? window;
  const fit = () => {
    if (!dialog.open) return;
    delete dialog.dataset.fit;
    if (dialog.scrollHeight <= dialog.clientHeight) return;
    dialog.dataset.fit = "tight";
    if (dialog.scrollHeight > dialog.clientHeight) dialog.dataset.fit = "short";
  };
  fit();
  if (document.fonts.status === "loading") document.fonts.ready.then(fit);
  viewport.addEventListener("resize", fit);
  dialog.addEventListener("close", () => viewport.removeEventListener("resize", fit), { once: true });
}

export function judgeDialog(label, content, working = false) {
  const close = el("button.sv-judges-close", { type: "button", text: working ? "作業に戻る" : "閉じる" });
  const dialog = el("dialog.sv-judges-sheet", { "aria-label": label }, [el("div", [
    ...content,
    el("footer", [close]),
  ])]);
  // 札の外を押しても閉じる。中を押した分は通さない。
  dialog.addEventListener("click", event => {
    if (event.target !== dialog && !close.contains(event.target)) return;
    guardRepeatTap(event);
    dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    event.stopPropagation(); // 作業台や選択画面のキー操作へ渡さない
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  });
  const closed = new Promise(resolve => dialog.addEventListener("close", () => {
    dialog.remove();
    resolve();
  }, { once: true }));
  document.body.append(dialog);
  dialog.showModal();
  if (dialog.querySelector(".sv-weight")) fitJudgeTable(dialog);
  close.focus({ preventScroll: true });
  return { closed, close: () => dialog.close() };
}
