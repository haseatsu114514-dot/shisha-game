// 審査員データ。C.STATION の店頭タブレットと大会当日の「審査員データ」は、同じ一覧とカードを同じ順番で見せる。
// 好き度・技術のゲージは紹介用。吸い感と試喫の時点は大会の採点と共通。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";
import { characterArtStem, portraitAsset } from "./core/portrait-resolver.js";

import { DRAW_LEVELS, JUDGE_TASTING, TASTING_TIMES, TOURNAMENT_PANELS, UNANNOUNCED_SEAT, stationJudgeSeats } from "./core/judge-preferences.js";

// 水煙VSの一戦ぶん（versus/introduction.js）。親画面の枠が持つ。
const versus = window.frameElement?.judgePanel;
// face は立ち絵の表情。絵と顔の位置は本編の会話と同じ manifest から引く（portrait()）。
const judges = versus?.judges ?? {
  samechan: {
    name: "サメちゃん", role: "SHISHARK 店主", type: "余韻重視型", icon: "leave", face: "smile", accent: "#93e4ef",
    taste: { deep: "大好き", fresh: "苦手" },
    criteria: [["余韻", "leave", 3, "ホースを置いた後の余韻"], ["一口目の香り", "clean", 2]],
  },
  dr_charcoal: {
    name: "チャコール博士", role: "SMOKE LAB 研究者", type: "熱管理型", icon: "harsh", face: "normal", accent: "#a1e2a3",
    taste: null,
    criteria: [["熱の安定", "harsh", 3], ["熱の回復", "top", 3, "炭を動かした後の立て直し"]],
  },
  sensu: {
    name: "千翠 豪", role: "大会審査員長", type: "総合審査型", icon: "focus", face: "serious", accent: "#edd2a0",
    taste: null,
    criteria: [["吸い心地", "focus", 3, "力まずに吸い続けられるか"], ["煙の量", "thin", 1], ["味の持ち", "clock", 3, "最後まで味が残るか"]],
  },
  emil: {
    name: "エミル・ユルマズ", role: "トプハーネの元職人", type: "持続重視型", icon: "clock", face: "normal", accent: "#c6b8f9",
    taste: { sweet: "大好き", deep: "好き", fresh: "苦手" },
    criteria: [["香りの持ち", "clock", 3], ["再調整の香り", "top", 3, "二度目の調整後の香り"]],
  },
  uezono: {
    name: "上園 文太郎", role: "HOOKAH PRESS 編集長", type: "香味重視型", icon: "consult", face: "smile", accent: "#ffc195",
    taste: { fruit: "大好き", fresh: "好き" },
    criteria: [["一口目の香り", "clean", 3], ["味の輪郭", "focus", 2]],
  },
  da_silva: {
    name: "ダ・シルヴァ太陽", role: "FESTA 店主", type: "インパクト型", icon: "star", face: "smile", accent: "#f8b96c",
    taste: { fruit: "大好き" },
    criteria: [["一口目の印象", "star", 3, "一口目のインパクト"], ["火の安定", "harsh", 2]],
  },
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
  // 水煙VSの常連は、投票や会話と同じ影の絵。
  if (judges[id].image) return el("img.portrait.regular", { src: judges[id].image, alt: "", draggable: "false" });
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

function keyRow(label, options, selected, mark) {
  return el("div.key-row", { role: "img", "aria-label": `${label}、${selected ?? "不問"}` }, [
    el("span.key-label", label),
    selected ? el("span.choices", { "aria-hidden": true, style: { "--options": options.length } }, options.map(option =>
      el(option === selected ? "b.selected" : "span", option === selected ? [el("i", mark), option] : option)
    )) : el("span.choices.indifferent", { "aria-hidden": true }, [el("b", "不問"), el("small", "どれでも同じ")]),
  ]);
}

const wishRow = ([label, text]) => el("div.key-row", [
  el("span.key-label", label), el("span.choices.wish", [el("b", text)]),
]);

function panelHeading(title, legend) {
  return el("header.panel-heading", [el("h4", title), legend ? el("span.legend", legend) : null]);
}

// 属性の好き度と技術の重みは、同じ行の組み方（アイコン・名前・段のゲージ・値）で上下に並べる。
function gaugeRow({ icon, name, steps, value, total, label, valueText, style, dataset }) {
  return el("li.gauge-row", { style, dataset, title: label }, [
    glyph(icon, "row-icon"), el("span.row-name", name),
    el("span.steps", { role: "meter", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": steps,
      "aria-valuetext": valueText, style: { "--steps": total } }, Array.from({ length: total }, (_, n) => el(n < steps ? "i.on" : "i"))),
    el("b.row-value", { "aria-hidden": true, text: value }),
  ]);
}

function tastes(judge) {
  if (!judge.taste) return el("section.card-panel.tastes.unrestricted", [
    panelHeading("属性の好き度", "全属性不問"),
    el("ul.flavor-icons", { "aria-label": "全属性、不問" }, WISHES.map(({ id, label, color }) =>
      el("li", { style: { "--ink": color } }, [glyph(icons[id], "row-icon"), el("span", label)]))),
  ]);
  return el("section.card-panel.tastes", [
    panelHeading("属性の好き度", "4段階"),
    el("ul.gauge-rows", WISHES.map(({ id, label, color }) => {
      const affinity = judge.taste[id] ?? "ふつう";
      const steps = affinityScale.length - affinityScale.findIndex(entry => entry.label === affinity);
      const mark = affinityScale.find(entry => entry.label === affinity).mark;
      return gaugeRow({ icon: icons[id], name: label, steps, total: affinityScale.length, value: `${mark}${affinity}`,
        label: `${label}の好き度`, valueText: affinity, style: { "--ink": color }, dataset: { affinity } });
    })),
  ]);
}

function criteria(judge) {
  return el("section.card-panel.criteria", [
    panelHeading("技術の重み", "3段階"),
    el("ul.gauge-rows", judge.criteria.map(([label, icon, weight, detail = label]) => gaugeRow({
      icon, name: label, steps: weight, total: 3, value: `重み${weight}`, label: detail, valueText: `重み ${weight}／3`,
    }))),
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
    el("section.card-keys", { "aria-label": "試喫の好み" }, [
      el("div.key-row", [el("span.key-label", "吸い感の好み"), el("span.choices.pending", [el("b", "当日発表")])]),
      el("div.key-row", [el("span.key-label", "重視する時点"), el("span.choices.pending", [el("b", "当日発表")])]),
    ]),
    el("p.card-panel.guest-note", "ゲスト審査員の名前と審査の好みは、大会当日の開会で発表されます。"),
  ]);
  const judge = judges[id];
  const tuning = versus ? judge : JUDGE_TASTING[id];
  return el("article.judge-card", { style: { "--accent": judge.accent }, dataset: { judge: id } }, [
    el("header.card-hero", [
      portrait(id), seatLabel(index, total),
      el("div.nameplate", [el("span.specialty", [glyph(judge.icon), el("b", judge.type)]),
        el("h3.card-name", { tabindex: "-1", text: judge.name }), el("p.card-role", judge.role)]),
    ]),
    el("section.card-keys", { "aria-label": "試喫の好み" }, [
      keyRow("吸い感の好み", DRAW_LEVELS, tuning.draw, "♥"),
      versus ? judge.wish && wishRow(judge.wish) : keyRow("重視する時点", TASTING_TIMES, TASTING_TIMES[tuning.round - 1], "◆"),
    ]),
    // 待っている味が一つに決まっている人は、属性の一覧を出さない（「全属性不問」と読み違えないように）。
    !(judge.wish && !judge.taste) && tastes(judge), criteria(judge),
  ]);
}

const fact = (label, ...values) => el("span.lineup-fact", [el("small", label), ...values.map(value =>
  typeof value === "string" ? el("b", value) : value)]);

/** 水煙VSの1行。作業の途中でも開くので、票が動く好みはカードを開かずに全部読めるようにする。 */
function versusFacts({ draw, wish, taste, criteria }) {
  const likes = WISHES.filter(({ id }) => taste?.[id]).map(({ id, label, color }) =>
    el("b.lineup-taste", { style: { "--ink": color }, dataset: { affinity: taste[id] } }, [
      glyph(icons[id], "row-icon"), label, el("em", taste[id]),
    ]));
  return [
    fact("吸い感", draw ?? "不問"),
    fact(wish?.[0] ?? "属性の好み", ...wish ? [wish[1]] : likes.length ? [] : ["不問"], ...likes),
    fact("よく見る工程", criteria.map(([name]) => name).join("・")),
  ];
}

/** 一覧の1行。顔・氏名・肩書きと、すぐ読みたい項目だけを載せる。 */
function lineupRow(id, open) {
  const guest = id === UNANNOUNCED_SEAT;
  const judge = guest ? GUEST : judges[id];
  const tuning = guest || versus ? null : JUDGE_TASTING[id];
  return el("li", [el("button.lineup-row", { type: "button", onclick: open, "aria-label": `${judge.name}の詳細`,
    style: { "--accent": judge.accent }, dataset: { judge: id } }, [
    el("span.avatar", guest ? [el("span.guest-silhouette", { "aria-hidden": true, text: "?" })] : [portrait(id)]),
    el("span.lineup-identity", [el("b.lineup-name", judge.name), el("small.lineup-role", guest ? "大会当日に発表" : judge.role)]),
    el("span.chevron", { "aria-hidden": true, text: "›" }),
    el("span.lineup-facts", guest ? [fact("吸い感の好み", "当日発表"), fact("重視する時点", "当日発表")]
      : versus ? versusFacts(judge)
      : [fact("吸い感の好み", tuning.draw ?? "不問"), fact("重視する時点", TASTING_TIMES[tuning.round - 1])]),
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
  const seats = versus ? versus.seats : savedSeats?.length ? savedSeats : tablet ? stationJudgeSeats(chapter) : TOURNAMENT_PANELS[chapter].seats;
  const event = versus?.event ?? TOURNAMENT_PANELS[chapter].event;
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
    el("header.board-heading", [el("p.board-eyebrow", versus ? "この勝負の審査席" : tablet ? "今大会の審査席" : "本日の審査席"), el("h2", event)]),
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

  // 水煙VSは閉じても捨てずに使い回す（craft/judge-guide.js）。
  if (versus) window.frameElement.addEventListener("judgesopen", () => {
    listPosition = 0;
    returnFocus = null;
    backToList();
  });
  if (!spotlight) onProfileSwipe(detail, delta => showProfile(current + delta));
  detail.addEventListener("keydown", event => {
    if (spotlight || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    showProfile(current + (event.key === "ArrowLeft" ? -1 : 1));
  });

  const header = menu.closest("header");
  scene.style.setProperty("--venue", `url("${versus?.venue ?? `../img/backgrounds/${TOURNAMENT_VENUE_BG[chapter]}.webp`}")`);
  if (!tablet) {
    menu.closest(".broadcast").classList.add("venue");
    if (query.get("view") === "screen") header.querySelector("h1").textContent = "審査員紹介";
    menu.hidden = !!versus || !!savedSeats?.length;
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
if (versus) {
  // 閉じたまま先に読み込むので、見えるまで始まらない書体と背景もここで取る。全部入りの書体は、かなで引いて避ける。
  for (const family of ["Suien Gothic", "Suien Name"]) {
    document.fonts.load(`700 16px "${family}"`, "あ").catch(() => {});
    document.fonts.load(`700 16px "${family} VS"`, scene.textContent).catch(() => {});
  }
  new Image().src = versus.venue;
  window.frameElement.dispatchEvent(new Event("judgesready"));
}
