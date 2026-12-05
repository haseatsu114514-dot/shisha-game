// 審査員紹介の演出見本。好き度・技術のゲージは紹介用。吸い感と試喫の時点は大会の採点と共通。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";

import { DRAW_LEVELS, JUDGE_TASTING, TASTING_TIMES, TOURNAMENT_PANELS, UNANNOUNCED_SEAT, stationJudgeSeats } from "./core/judge-preferences.js";

const judges = {
  samechan: {
    name: "サメちゃん", role: "SHISHARK 店主", type: "余韻重視型", icon: "leave", art: "samechan", face: "smile", faceX: 51, faceY: 33, accent: "#93e4ef",
    taste: { deep: "大好き", fresh: "苦手" },
    criteria: [["余韻", "leave", 3, "ホースを置いた後の余韻"], ["一口目の香り", "clean", 2]],
  },
  dr_charcoal: {
    name: "チャコール博士", role: "SMOKE LAB 研究者", type: "熱管理型", icon: "harsh", art: "dr_kemuri", face: "normal", faceX: 45, faceY: 15, accent: "#a1e2a3",
    taste: null,
    criteria: [["熱の安定", "harsh", 3], ["熱の回復", "top", 3, "炭を動かした後の立て直し"]],
  },
  sensu: {
    name: "千須 豪", role: "大会審査員長", type: "総合審査型", icon: "focus", art: "sui", face: "serious", faceX: 45, faceY: 13, accent: "#edd2a0",
    taste: null,
    criteria: [["狙いの再現", "focus", 3, "狙いどおりの仕上がり"], ["煙の量", "thin", 2], ["提供速度", "clock", 1, "提供の速さ"]],
  },
  emil: {
    name: "エミル・ユルマズ", role: "トプハーネの元職人", type: "持続重視型", icon: "clock", art: "emil", face: "normal", faceX: 51, faceY: 9, accent: "#c6b8f9",
    taste: { sweet: "大好き", deep: "好き", fresh: "苦手" },
    criteria: [["香りの持ち", "clock", 3], ["再調整の香り", "top", 3, "二度目の調整後の香り"]],
  },
  uezono: {
    name: "上園 文太郎", role: "HOOKAH PRESS 編集長", type: "香味重視型", icon: "consult", art: "maezono", face: "smile", faceX: 45, faceY: 12, accent: "#ffc195",
    taste: { fruit: "大好き", fresh: "好き" },
    criteria: [["一口目の香り", "clean", 3], ["味の輪郭", "focus", 2]],
  },
  da_silva: {
    name: "ダ・シルヴァ太陽", role: "FESTA 店主", type: "インパクト型", icon: "star", art: "da_silva", face: "smile", faceX: 54, faceY: 10, accent: "#f8b96c",
    taste: { fruit: "大好き" },
    criteria: [["一口目の印象", "star", 3, "一口目のインパクト"], ["火の安定", "harsh", 2]],
  },
};
const affinityScale = [
  { label: "大好き", height: 88, mark: "♥" },
  { label: "好き", height: 63, mark: "♥" },
  { label: "ふつう", height: 38, mark: "●" },
  { label: "苦手", height: 13, mark: "▼" },
];
const icons = { fruit: "wishFruit", sweet: "wishSweet", fresh: "wishFresh", deep: "wishDeep" };
const scene = document.querySelector("#scene");
const menu = document.querySelector("#tournament");
const query = new URLSearchParams(location.search);
const tablet = query.get("view") === "tablet";
const requested = query.get("chapter");
menu.value = Object.hasOwn(TOURNAMENT_PANELS, requested) ? requested : "2";
const savedSeats = query.get("seats")?.split(",").filter(id => Object.hasOwn(judges, id) || (tablet && id === UNANNOUNCED_SEAT));
if (savedSeats?.length) menu.disabled = true;
let seat = 0;

function portrait(judge) {
  return el("img.portrait", { alt: "", draggable: "false", style: { "--face-x": `-${judge.faceX}%`, "--face-y": `-${judge.faceY}%` }, src: `img/sprites/characters/${judge.art}/chr_${judge.art}_${judge.face}.webp` });
}

function tastes(judge, id) {
  const flavors = WISHES.map(({ id, label, color }) => {
    const affinity = judge.taste && (judge.taste[id] ?? "ふつう");
    const level = affinityScale.find(entry => entry.label === affinity);
    const description = `${label}の好き度、${affinity ?? "不問"}`;
    return el("li.flavor", { dataset: { affinity: affinity ?? "不問" }, style: { "--ink": color, "--level": `${level?.height ?? 0}%` } }, [
      el("span.meter", { role: "img", "aria-label": description, title: description }, [
        el("span.track", { "aria-hidden": true }, level ? [el("i.fill"), el("b.marker", level.mark)] : [el("b.dash", "—")]),
      ]),
      el("span.emblem", [glyph(icons[id])]), el("span.flavor-name", label),
    ]);
  });
  return el(judge.taste ? "section.tastes" : "section.tastes.unrestricted", [
    el("header.panel-heading", [el("h3", "属性の好き度"), judge.taste ? null : el("span.legend", "全属性不問")]),
    el("div.chart", [
      judge.taste ? el("div.axis", { "aria-hidden": true }, affinityScale.map(({ label, height }) =>
        el("span", { style: { bottom: `${height}%` }, text: label }))) : null,
      el("ul.flavors", flavors),
    ]),
    choiceStrip("吸い感の好み", DRAW_LEVELS, JUDGE_TASTING[id].draw, "♥"),
  ]);
}

function choiceStrip(label, options, selected, mark) {
  return el("div.choice-strip", { role: "img", "aria-label": `${label}、${selected ?? "不問"}` }, [
    el("span.strip-label", label),
    selected ? el("span.choices", { "aria-hidden": true }, options.map(option =>
      el(option === selected ? "b.selected" : "span", option === selected ? [el("i", mark), option] : option)
    )) : el("span.indifferent", "— 不問"),
  ]);
}

function skillWeights(judge) {
  return el("ul", judge.criteria.map(([label, icon, weight, detail = label]) =>
    el("li", { title: detail }, [
      glyph(icon, "skill-icon"), el("span.skill-name", label),
      el("span.weight", { role: "meter", "aria-label": detail, "aria-valuemin": 0, "aria-valuemax": 3,
        "aria-valuenow": weight, "aria-valuetext": `重み ${weight}／3` }, [1, 2, 3].map(n => el(n <= weight ? "i.on" : "i"))),
    ])
  ));
}

function criteria(judge, id) {
  return el("section.criteria", [el("h3", "技術の重み"), skillWeights(judge),
    choiceStrip("重視する時点", TASTING_TIMES, TASTING_TIMES[JUDGE_TASTING[id].round - 1], "◆")]);
}

function tabletCard(id, open) {
  if (id === UNANNOUNCED_SEAT) return el("li.tablet-card.tablet-unannounced", [
    el("h3", "ゲスト審査員"), el("strong", "当日発表"),
  ]);
  const judge = judges[id];
  const tuning = JUDGE_TASTING[id];
  const name = [el("span.avatar", [portrait(judge)]), el(open ? "span.tablet-identity" : "div.tablet-identity", [
    el(open ? "strong" : "h3", { tabindex: open ? null : "-1", text: judge.name }), el("span.tablet-role", judge.role),
  ])];
  const heading = open
    ? el("button.tablet-judge.tablet-profile-link", { type: "button", "aria-label": `${judge.name}の詳細`, onclick: open }, [
      ...name, el("span.tablet-chevron", { "aria-hidden": true, text: "›" }),
    ]) : el("header.tablet-judge", name);
  const preferences = judge.taste ? el("ul", WISHES.map(({ id, label, color }) => el("li", { style: { "--ink": color } }, [
    el("span", label), el("b", judge.taste[id] ?? "ふつう"),
  ]))) : el("p", "全属性不問");
  return el(open ? "li.tablet-card" : "article.tablet-card", { style: { "--accent": judge.accent } }, [
    heading,
    el("dl.tablet-tasting", [
      el("div", [el("dt", "吸い感の好み"), el("dd", tuning.draw ?? "不問")]),
      el("div", [el("dt", "重視する時点"), el("dd", TASTING_TIMES[tuning.round - 1])]),
    ]),
    el("section.tablet-flavors", [el("h4", "属性の好き度"), preferences]),
    el("section.criteria", [el("h4", "技術の重み"), skillWeights(judge)]),
  ]);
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

function renderTablet() {
  const chapter = Number(menu.value);
  const seats = savedSeats?.length ? savedSeats : stationJudgeSeats(chapter);
  const publicSeats = seats.filter(id => id !== UNANNOUNCED_SEAT);
  const detail = el("section.tablet-detail", { hidden: true, "aria-label": "審査員の詳細" });
  let current = -1;
  let listPosition = 0;
  let returnFocus;
  const lineup = el("ul.tablet-lineup", { "aria-label": "今回の審査席" }, seats.map(id => tabletCard(id, event => {
    listPosition = window.scrollY;
    returnFocus = event.currentTarget;
    showProfile(publicSeats.indexOf(id));
  })));
  const judgesPanel = el("section#tablet-judges", [lineup, detail]);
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

  function backToList() {
    current = -1;
    detail.hidden = true;
    lineup.hidden = false;
    window.scrollTo(0, listPosition);
    returnFocus?.focus({ preventScroll: true });
  }

  function showProfile(index) {
    if (index < 0 || index >= publicSeats.length) return;
    const profile = tabletCard(publicSeats[index]);
    if (current >= 0) profile.classList.add(index > current ? "from-next" : "from-previous");
    current = index;
    const change = (label, delta) => el("button", { type: "button", text: label,
      disabled: !publicSeats[index + delta], onclick: () => showProfile(index + delta) });
    detail.replaceChildren(
      el("button.tablet-back", { type: "button", text: "‹ 審査員一覧", onclick: backToList }),
      profile,
      el("nav.tablet-page-controls", { "aria-label": "審査員の切り替え" }, [
        change("‹ 前の審査員", -1), el("span", `${index + 1} / ${publicSeats.length}`), change("次の審査員 ›", 1),
      ]),
    );
    lineup.hidden = true;
    detail.hidden = false;
    window.scrollTo(0, 0);
    profile.querySelector("h3").focus({ preventScroll: true });
  }

  onProfileSwipe(detail, delta => showProfile(current + delta));
  detail.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showProfile(current + (event.key === "ArrowLeft" ? -1 : 1));
  });
  menu.closest(".broadcast").classList.add("station-tablet");
  menu.hidden = true;
  const header = menu.closest("header");
  header.querySelector("h1").textContent = "C.STATION";
  header.append(el("nav.tablet-tabs", { "aria-label": "店頭タブレット" }, [judgesTab, rulesTab]));
  scene.replaceChildren(el("section.tablet-panel", [
    el("header.tablet-heading", [el("h2", TOURNAMENT_PANELS[chapter].event)]),
    judgesPanel, rulesPanel,
  ]));
  // ゲーム内では親画面から現在のセーブに合う規則が入る。単独プレビューでは標準の規則を使う。
  if (window === window.parent) import("./scenes/rule-sheet.js").then(({ ruleSheetPanel }) => {
    rulesPanel.replaceChildren(ruleSheetPanel(chapter, { guestAnnounced: !seats.includes(UNANNOUNCED_SEAT) }));
  }).catch(() => { loading.textContent = "競技規則を読み込めませんでした"; });
}

function roster(seats) {
  return el("nav.roster", { "aria-label": "審査席から選ぶ" }, seats.map((id, i) => {
    const person = judges[id];
    return el("button.seat", {
      type: "button", "aria-label": person.name + "のデータ", "aria-current": i === seat ? "true" : null,
      title: person.name, style: { "--edge": person.accent }, onclick: () => turn(i),
    }, [el("span", [portrait(person)])]);
  }));
}

function turn(next) {
  seat = next;
  render(true);
}

function button(label, next, className, accessibleLabel = label) {
  return el("button." + className, { type: "button", text: label, "aria-label": accessibleLabel, onclick: () => turn(next) });
}

function overview(seats) {
  return el("article.overview", [
    el("h2", { tabindex: "-1", text: "審査席" }),
    el("ul.lineup", seats.map((id, i) => {
      const judge = judges[id];
      return el("li", [el("button.lineup-row", { type: "button", onclick: () => turn(i), style: { "--accent": judge.accent } }, [
        el("span.avatar", [portrait(judge)]), el("span", [el("b", judge.name), el("small", judge.type)]),
        el("span.chevron", { "aria-hidden": true, text: "›" }),
      ])]);
    })),
    button("最初の審査員へ", 0, "next"),
  ]);
}

function render(focus = false) {
  const tournament = TOURNAMENT_PANELS[menu.value];
  const seats = savedSeats?.length ? savedSeats : tournament.seats;
  const event = tournament.event;
  const id = seats[seat];
  const judge = judges[id];
  scene.style.setProperty("--venue", `url("../img/backgrounds/${TOURNAMENT_VENUE_BG[menu.value]}.webp")`);
  scene.style.setProperty("--accent", judge?.accent ?? "#d3d4f2");
  if (judge) {
    const previous = button("‹", seat - 1, "previous", "前の審査員");
    previous.disabled = seat === 0;
    scene.replaceChildren(el("article.profile", [
      el("div.stage", [
        el("div.event", [el("span", event), el("span", `${seat + 1} / ${seats.length}`)]),
        portrait(judge), roster(seats),
        el("div.nameplate", [el("div.specialty", [glyph(judge.icon), el("b", judge.type)]),
          el("h2", { tabindex: "-1", text: judge.name }), el("p", judge.role)]),
      ]),
      el("div.sheet", [tastes(judge, id), criteria(judge, id), el("nav.actions", { "aria-label": "審査員の切り替え" }, [
        previous, button(seat === seats.length - 1 ? "審査席一覧" : "次へ　›", seat + 1, "next", seat === seats.length - 1 ? "審査席一覧" : "次の審査員"),
      ])]),
    ]));
  } else {
    scene.replaceChildren(overview(seats));
  }
  if (focus) scene.querySelector("h2").focus();
}

if (tablet) renderTablet();
else {
  menu.addEventListener("change", () => turn(0));
  render();
}
