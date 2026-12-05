// 審査員紹介の演出見本。技術の重みと属性の目安は企画案。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";

const judges = {
  samechan: {
    name: "サメちゃん", role: "SHISHARK 店主", type: "余韻重視型", icon: "leave", art: "samechan", face: "smile", cropTop: 22, accent: "#93e4ef",
    taste: { deep: "accent" }, criteria: [["余韻", "leave", 3, "ホースを置いた後の余韻"], ["一口目の香り", "clean", 2]],
  },
  dr_charcoal: {
    name: "チャコール博士", role: "SMOKE LAB 研究者", type: "熱管理型", icon: "harsh", art: "dr_kemuri", face: "normal", cropTop: 7, accent: "#a1e2a3",
    taste: {}, criteria: [["熱の安定", "harsh", 3], ["熱の回復", "top", 3, "炭を動かした後の立て直し"]],
  },
  sensu: {
    name: "千須 豪", role: "大会審査員長", type: "総合審査型", icon: "focus", art: "sui", face: "serious", cropTop: 5, accent: "#edd2a0",
    taste: {}, criteria: [["狙いの再現", "focus", 3, "狙いどおりの仕上がり"], ["吸い心地", "thin", 2], ["提供速度", "clock", 1, "提供の速さ"]],
  },
  emil: {
    name: "エミル・ユルマズ", role: "トプハーネの元職人", type: "持続重視型", icon: "clock", art: "emil", face: "normal", cropTop: 1, accent: "#c6b8f9",
    taste: { sweet: "accent", deep: "accent" }, criteria: [["香りの持ち", "clock", 3], ["再調整の香り", "top", 3, "二度目の調整後の香り"]],
  },
  uezono: {
    name: "上園 文太郎", role: "HOOKAH PRESS 編集長", type: "香味重視型", icon: "consult", art: "maezono", face: "smile", cropTop: 4, accent: "#ffc195",
    taste: { fruit: "main", fresh: "accent" }, criteria: [["一口目の香り", "clean", 3], ["味の輪郭", "focus", 2]],
  },
  da_silva: {
    name: "ダ・シルヴァ太陽", role: "FESTA 店主", type: "インパクト型", icon: "star", art: "da_silva", face: "smile", cropTop: 2, accent: "#f8b96c",
    taste: { fruit: "main" }, criteria: [["一口目の印象", "star", 3, "一口目のインパクト"], ["火の安定", "harsh", 2]],
  },
};
const tournaments = {
  2: { event: "HAZE: OPEN CLOUD", seats: ["samechan", "dr_charcoal", "sensu"] },
  3: { event: "HAZE: NATIONAL TOKYO", seats: ["emil", "dr_charcoal", "sensu", "uezono"] },
  4: { event: "HAZE: GRAND SMOKE", seats: ["da_silva", "emil", "sensu", "dr_charcoal"] },
};
const blendRoles = { main: "主役", accent: "アクセント" };
const icons = { fruit: "wishFruit", sweet: "wishSweet", fresh: "wishFresh", deep: "wishDeep" };
const scene = document.querySelector("#scene");
const menu = document.querySelector("#tournament");
const requested = new URLSearchParams(location.search).get("chapter");
menu.value = Object.hasOwn(tournaments, requested) ? requested : "2";
let seat = 0;

function portrait(judge) {
  return el("img.portrait", { alt: "", style: { "--head": `-${judge.cropTop}%` }, src: `img/sprites/characters/${judge.art}/chr_${judge.art}_${judge.face}.webp` });
}

function tastes(judge) {
  const unrestricted = Object.keys(judge.taste).length === 0;
  const flavors = WISHES.map(({ id, label, color }) => {
    const target = judge.taste[id];
    const description = target ? `${label}を${blendRoles[target]}にすると好み` : `${label}は不問`;
    return el("li.flavor", { dataset: { target: target ?? "any" }, style: { "--ink": color } }, [
      el("span.meter", { role: "img", "aria-label": description, title: description }, [
        el("span.track", { "aria-hidden": true }, target ? [el("i.fill"), el("b.marker", "♥")] : [el("b.dash", "—")]),
      ]),
      el("span.emblem", [glyph(icons[id])]), el("span.flavor-name", label),
    ]);
  });
  const legend = unrestricted ? el("span.legend", "全属性不問") : el("span.legend", [
    el("b.heart", { "aria-hidden": true, text: "♥" }), " 好み", el("b", { "aria-hidden": true, text: "—" }), " 不問",
  ]);
  return el(unrestricted ? "section.tastes.unrestricted" : "section.tastes", [
    el("header.panel-heading", [el("h3", "好む配合"), legend]),
    el("div.chart", [
      unrestricted ? null : el("div.axis", { "aria-hidden": true }, [el("span.high", "主役"), el("span.low", "アクセント")]),
      el("ul.flavors", flavors),
    ]),
  ]);
}

function criteria(judge) {
  return el("section.criteria", [el("h3", "技術の重み"), el("ul", judge.criteria.map(([label, icon, weight, detail = label]) =>
    el("li", { title: detail }, [
      glyph(icon, "skill-icon"), el("span.skill-name", label),
      el("span.weight", { role: "meter", "aria-label": detail, "aria-valuemin": 0, "aria-valuemax": 3,
        "aria-valuenow": weight, "aria-valuetext": `重み ${weight}／3` }, [1, 2, 3].map(n => el(n <= weight ? "i.on" : "i"))),
    ])
  ))]);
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
  const { seats, event } = tournaments[menu.value];
  const judge = judges[seats[seat]];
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
      el("div.sheet", [tastes(judge), criteria(judge), el("nav.actions", { "aria-label": "審査員の切り替え" }, [
        previous, button(seat === seats.length - 1 ? "審査席一覧" : "次へ　›", seat + 1, "next", seat === seats.length - 1 ? "審査席一覧" : "次の審査員"),
      ])]),
    ]));
  } else {
    scene.replaceChildren(overview(seats));
  }
  if (focus) scene.querySelector("h2").focus();
}

menu.addEventListener("change", () => turn(0));
render();
