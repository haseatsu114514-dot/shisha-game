// 審査員データ。C.STATION の店頭タブレットと大会当日の「審査員データ」は、同じ一覧とカードを同じ順番で見せる。
// 技術・吸い感・味の倍率と好みは、大会の採点と同じデータを使う（core/judge-preferences.js）。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";
import { characterArtStem, portraitAsset } from "./core/portrait-resolver.js";

import { DRAW_LEVELS, JUDGE_AXES, JUDGE_TASTING, TOURNAMENT_PANELS, UNANNOUNCED_SEAT,
  drawPosition, drawTarget, judgeWeights, preferenceLabel, stationJudgeSeats } from "./core/judge-preferences.js";

// face は立ち絵の表情。絵と顔の位置は本編の会話と同じ manifest から引く（portrait()）。
const judges = {
  samechan: { name: "サメちゃん", role: "SHISHARK 店主", face: "smile", accent: "#93e4ef" },
  dr_charcoal: { name: "チャコール博士", role: "SMOKE LAB 研究者", face: "normal", accent: "#a1e2a3" },
  sensu: { name: "千翠 豪", role: "大会審査員長", face: "serious", accent: "#edd2a0" },
  emil: { name: "エミル・ユルマズ", role: "トプハーネの元職人", face: "normal", accent: "#c6b8f9" },
  uezono: { name: "上園 文太郎", role: "HOOKAH PRESS 編集長", face: "smile", accent: "#ffc195" },
  da_silva: { name: "ダ・シルヴァ太陽", role: "FESTA 店主", face: "smile", accent: "#f8b96c" },
};
// 好き度は4段。上ほど好き。
const affinityScale = [
  { label: "大好き", mark: "♥" },
  { label: "好き", mark: "♥" },
  { label: "ふつう", mark: "" },
  { label: "苦手", mark: "▼" },
];
const icons = { fruit: "wishFruit", sweet: "wishSweet", fresh: "wishFresh", deep: "wishDeep" };
const GUEST = { name: "ゲスト審査員", role: "当日発表", accent: "#e7d4a5" };
const scene = document.querySelector("#scene");
const menu = document.querySelector("#tournament");
const query = new URLSearchParams(location.search);
const tablet = query.get("view") === "tablet";
const requested = query.get("chapter");
menu.value = Object.hasOwn(TOURNAMENT_PANELS, requested) ? requested : "2";
const savedSeats = query.get("seats")?.split(",").filter(id => Object.hasOwn(judges, id) || id === UNANNOUNCED_SEAT);
// 本戦の紹介（view=screen）で名前を呼ばれた人。カードだけを映し、一覧やページ送りは出さない。
const spotlight = query.get("view") === "screen" ? query.get("focus") : null;
// 立ち絵は会話と同じ画風（ゲーム内では親画面が今の設定を portrait で渡す。単独のプレビューは最新版）。
const portraitStyle = query.get("portrait") || "latest";
const manifest = fetch("data/manifest.json").then(response => response.json()).catch(() => ({}));

/**
 * 立ち絵（896×1200）を、顔アイコンと同じ顔の記録（manifest の faceFrames: 目の位置と顔の大きさ）で置く。
 * 一覧の顔枠もカードも、全員の目を同じ高さに、顔を同じ大きさにそろえる。記録が無ければ胸から上を真ん中に。
 */
function portrait(id) {
  const img = el("img.portrait", { alt: "", draggable: "false" });
  manifest.then(data => {
    const asset = portraitAsset(data, id, judges[id].face, portraitStyle);
    const { eye: [x, y] = [448, 200], unit = 118 } = data.faceFrames?.[asset?.style]?.[id] || {};
    const art = characterArtStem(id);
    img.style.setProperty("--eye-x", `${x / 8.96}%`);
    img.style.setProperty("--eye-y", `${y / 12}%`);
    img.style.setProperty("--portrait-scale", String(896 / unit));
    img.src = asset?.src ?? `img/sprites/characters/${art}/chr_${art}_${judges[id].face}.webp`;
  });
  return img;
}

function judgingStyle(id) {
  const weights = judgeWeights(id);
  return el("span.judging-style", [
    el("b", preferenceLabel(weights)),
    ...Object.entries(JUDGE_AXES).map(([key, label]) =>
      el("span", { class: weights[key] > 1 && "emphasis" }, label + "×" + weights[key].toFixed(1))),
  ]);
}

// 吸い感の三つの帯に合わせ、同じ「普通」でも好みが軽めか重めかを示す。
function drawMeter(id) {
  const target = drawPosition(drawTarget(id));
  return el("span.draw-meter", { role: "img", "aria-label": `軽い端から${Math.round(parseFloat(target))}％`,
    style: { "--target": target } });
}

function drawRow(id, selected) {
  return el("div.key-row", [
    el("span.key-label.draw-key", "吸い感の好み"),
    el("span", [
      el("span.choices", { role: "img", "aria-label": selected }, DRAW_LEVELS.map(level =>
        el(level === selected ? "b.selected" : "span", level === selected ? [el("i", "♥"), level] : level))),
      drawMeter(id),
    ]),
  ]);
}

function tastes(taste) {
  return el("section.card-panel.tastes", [
    el("header.panel-heading", [el("h4", "味の好み")]),
    el("ul.gauge-rows", WISHES.map(({ id, label, color }) => {
      const affinity = taste[id] ?? "ふつう";
      const rank = affinityScale.findIndex(entry => entry.label === affinity), steps = affinityScale.length - rank;
      return el("li.gauge-row", { style: { "--ink": color }, dataset: { affinity } }, [
        glyph(icons[id], "row-icon"), el("span.row-name", label),
        el("span.steps", { role: "meter", "aria-label": `${label}の好き度`, "aria-valuemin": 0, "aria-valuemax": affinityScale.length,
          "aria-valuenow": steps, "aria-valuetext": affinity }, affinityScale.map((_, n) => el(n < steps ? "i.on" : "i"))),
        el("b.row-value", { "aria-hidden": true, text: affinityScale[rank].mark + affinity }),
      ]);
    })),
  ]);
}

function seatLabel(index, total) {
  return el("span.card-seat", { text: `審査席 ${index + 1} / ${total}` });
}

/** 審査員1人分の公式カード。店頭の詳細と大会当日の審査員データで同じものを使う。 */
function judgeCard(id, index, total) {
  if (id === UNANNOUNCED_SEAT) return el("article.judge-card.guest-card", { style: { "--accent": GUEST.accent }, dataset: { judge: id } }, [
    el("header.card-hero", [
      el("span.guest-silhouette", { "aria-hidden": true, text: "?" }), seatLabel(index, total),
      el("div.nameplate", [el("span.specialty", [el("b", "ゲスト枠")]),
        el("h3.card-name", { tabindex: "-1", text: GUEST.name }), el("p.card-role", GUEST.role)]),
    ]),
    el("section.card-keys", { "aria-label": "審査の好み" }, ["採点基準", "吸い感の好み", "味の好み"].map(label =>
      el("div.key-row", [el("span.key-label", label), el("span.choices.pending", [el("b", "当日発表")])]))),
    el("p.card-panel.guest-note", "ゲスト審査員の名前と審査の好みは、大会当日の開会で発表されます。"),
  ]);
  const judge = judges[id], { draw, taste } = JUDGE_TASTING[id];
  return el("article.judge-card", { style: { "--accent": judge.accent }, dataset: { judge: id } }, [
    el("header.card-hero", [
      portrait(id), seatLabel(index, total),
      el("div.nameplate", [el("h3.card-name", { tabindex: "-1", text: judge.name }), el("p.card-role", judge.role)]),
    ]),
    el("section.card-keys", [
      el("div.key-row.scoring", [el("span.key-label", "採点基準"), judgingStyle(id)]),
      drawRow(id, draw),
    ]), tastes(taste),
  ]);
}

const fact = (label, ...values) => el("span.lineup-fact", [el("small", label), ...values.map(value => typeof value === "string" ? el("b", value) : value)]);
/** 一覧の1行。顔・氏名・肩書きと、採点基準・吸い感・味の好み。書いていない味は「ふつう」。 */
function lineupRow(id, open) {
  const guest = id === UNANNOUNCED_SEAT;
  const judge = guest ? GUEST : judges[id];
  const { draw, taste } = guest ? {} : JUDGE_TASTING[id];
  const style = !guest && judgingStyle(id);
  if (style) style.id = `weight-${id}`;
  return el("li", [el("button.lineup-row", { type: "button", onclick: open, "aria-label": `${judge.name}の詳細`, "aria-describedby": style?.id,
    style: { "--accent": judge.accent }, dataset: { judge: id } }, [
    el("span.avatar", guest ? [el("span.guest-silhouette", { "aria-hidden": true, text: "?" })] : [portrait(id)]),
    el("span.lineup-identity", [el("b.lineup-name", judge.name), el("small.lineup-role", guest ? "大会当日に発表" : judge.role)]),
    el("span.chevron", { "aria-hidden": true, text: "›" }),
    style,
    el("span.lineup-facts", [fact("吸い感", draw ?? GUEST.role, !guest && drawMeter(id)), fact("味の好み", ...taste ? Object.entries(taste).map(([wish, affinity]) => {
      const { label, color } = WISHES.find(entry => entry.id === wish);
      return el("b.lineup-taste", { style: { "--ink": color }, dataset: { affinity } }, [glyph(icons[wish], "row-icon"), label, el("em", affinity)]);
    }) : [GUEST.role])]),
  ])]);
}

function onProfileSwipe(panel, turn) {
  let start;
  panel.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.pointerType === "mouse" || event.target.closest("button")) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    panel.setPointerCapture(event.pointerId);
  });
  panel.addEventListener("pointercancel", () => { start = null; });
  panel.addEventListener("pointerup", event => {
    if (event.pointerId !== start?.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.25) turn(dx < 0 ? 1 : -1);
  });
}

/** 一覧 → カード → 一覧。店頭は「大会規則」のタブを足し、大会当日は会場の背景で見せる。 */
function renderBoard() {
  const chapter = Number(menu.value);
  const seats = savedSeats?.length ? savedSeats : tablet ? stationJudgeSeats(chapter) : TOURNAMENT_PANELS[chapter].seats;
  const event = TOURNAMENT_PANELS[chapter].event;
  const detail = el("section.board-detail", { hidden: true, "aria-label": "審査員の詳細" });
  let current = -1;
  let listPosition = 0;
  let returnFocus;
  const lineup = el("ul.lineup", { "aria-label": "今回の審査席" }, seats.map((id, index) => lineupRow(id, event => {
    listPosition = window.scrollY;
    returnFocus = event.currentTarget;
    showProfile(index);
  })));
  const listView = el("div.board-list", [
    el("header.board-heading", [el("p.board-eyebrow", tablet ? "今大会の審査席" : "本日の審査席"), el("h2", event)]),
    lineup,
  ]);
  const judgesPanel = el("section#board-judges", [listView, detail]);

  function backToList() {
    current = -1;
    detail.hidden = true;
    listView.hidden = false;
    window.scrollTo(0, listPosition);
    returnFocus?.focus({ preventScroll: true });
  }

  function showProfile(index) {
    if (index < 0 || index >= seats.length) return;
    const profile = judgeCard(seats[index], index, seats.length);
    if (current >= 0 && index !== current) profile.classList.add(index > current ? "from-next" : "from-previous");
    current = index;
    const change = (label, delta, className) => el(`button.${className}`, { type: "button", text: label,
      disabled: !seats[index + delta], onclick: () => showProfile(index + delta) });
    if (spotlight) {
      detail.replaceChildren(profile);
      listView.hidden = true;
      detail.hidden = false;
      return;
    }
    detail.replaceChildren(
      el("button.board-back", { type: "button", text: "‹ 審査員一覧", onclick: backToList }),
      profile,
      el("nav.page-controls", { "aria-label": "審査員の切り替え" }, [
        change("‹ 前へ", -1, "previous"), el("span.page-count", `${index + 1} / ${seats.length}`), change("次へ ›", 1, "next"),
      ]),
    );
    listView.hidden = true;
    detail.hidden = false;
    window.scrollTo(0, 0);
    profile.querySelector("h3").focus({ preventScroll: true });
  }

  if (!spotlight) onProfileSwipe(detail, delta => showProfile(current + delta));
  detail.addEventListener("keydown", event => {
    if (spotlight || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    showProfile(current + (event.key === "ArrowLeft" ? -1 : 1));
  });

  const header = menu.closest("header");
  scene.style.setProperty("--venue", `url("../img/backgrounds/${TOURNAMENT_VENUE_BG[chapter]}.webp")`);
  if (!tablet) {
    menu.closest(".broadcast").classList.add("venue");
    if (query.get("view") === "screen") header.querySelector("h1").textContent = "審査員紹介";
    menu.hidden = !!savedSeats?.length;
    scene.replaceChildren(judgesPanel);
    if (seats.includes(spotlight)) showProfile(seats.indexOf(spotlight));
    return;
  }
  const loading = el("p.tablet-rule-status", { role: "status", text: "競技規則を読み込んでいます…" });
  const rulesPanel = el("div#tablet-rules", { hidden: true }, [loading]);
  const judgesTab = el("button", { type: "button", text: "審査員", "aria-controls": judgesPanel.id, "aria-pressed": "true", onclick: () => openTab(false) });
  const rulesTab = el("button", { type: "button", text: "大会規則", "aria-controls": rulesPanel.id, "aria-pressed": "false", onclick: () => openTab(true) });
  function openTab(rules) {
    judgesPanel.hidden = rules;
    rulesPanel.hidden = !rules;
    judgesTab.setAttribute("aria-pressed", String(!rules));
    rulesTab.setAttribute("aria-pressed", String(rules));
    window.scrollTo(0, 0);
  }
  menu.closest(".broadcast").classList.add("station-tablet");
  menu.hidden = true;
  header.querySelector("h1").textContent = "C.STATION";
  header.append(el("nav.tablet-tabs", { "aria-label": "店頭タブレット" }, [judgesTab, rulesTab]));
  scene.replaceChildren(judgesPanel, rulesPanel);
  // ゲーム内では親画面から現在のセーブに合う規則が入る。単独プレビューでは標準の規則を使う。
  if (window === window.parent) import("./scenes/rule-sheet.js").then(({ ruleSheetPanel }) => {
    rulesPanel.replaceChildren(ruleSheetPanel(chapter, { guestAnnounced: !seats.includes(UNANNOUNCED_SEAT) }));
  }).catch(() => { loading.textContent = "競技規則を読み込めませんでした"; });
}

if (!tablet) menu.addEventListener("change", renderBoard);
renderBoard();
