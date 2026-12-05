// 審査員紹介の演出見本。星と属性の目安は企画案。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";

const judges = {
  samechan: {
    name: "サメちゃん", role: "SHISHARK 店主", art: "samechan", face: "smile", cropTop: 22, accent: "#93e4ef",
    taste: { deep: 1 }, criteria: [["ホースを置いた後の余韻", 3], ["一口目の香り", 2]],
  },
  dr_charcoal: {
    name: "チャコール博士", role: "SMOKE LAB 研究者", art: "dr_kemuri", face: "normal", cropTop: 7, accent: "#a1e2a3",
    taste: {}, criteria: [["熱の安定", 3], ["炭を動かした後の立て直し", 3]],
  },
  sensu: {
    name: "千須 豪", role: "大会審査員長", art: "sui", face: "serious", cropTop: 5, accent: "#edd2a0",
    taste: {}, criteria: [["狙いどおりの仕上がり", 3], ["吸い心地", 2], ["提供の速さ", 1]],
  },
  emil: {
    name: "エミル・ユルマズ", role: "トプハーネの元職人", art: "emil", face: "normal", cropTop: 1, accent: "#c6b8f9",
    taste: { sweet: 1, deep: 1 }, criteria: [["香りの持ち", 3], ["二度目の調整後の香り", 3]],
  },
  uezono: {
    name: "上園 文太郎", role: "HOOKAH PRESS 編集長", art: "maezono", face: "smile", cropTop: 4, accent: "#ffc195",
    taste: { fruit: 3, fresh: 1 }, criteria: [["一口目の香り", 3], ["味の輪郭", 2]],
  },
  da_silva: {
    name: "ダ・シルヴァ太陽", role: "FESTA 店主", art: "da_silva", face: "smile", cropTop: 2, accent: "#f8b96c",
    taste: { fruit: 3 }, criteria: [["一口目のインパクト", 3], ["火の安定", 2]],
  },
};
const tournaments = {
  2: { event: "HAZE: OPEN CLOUD", seats: ["samechan", "dr_charcoal", "sensu"] },
  3: { event: "HAZE: NATIONAL TOKYO", seats: ["emil", "dr_charcoal", "sensu", "uezono"] },
  4: { event: "HAZE: GRAND SMOKE", seats: ["da_silva", "emil", "sensu", "dr_charcoal"] },
};
const tasteLabels = ["不問", "少し", "中くらい", "主役"];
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
  return el("section.tastes", [el("h3", "好みの配合"), el("ul.flavors", WISHES.map(({ id, label, color }) => {
    const level = judge.taste[id] ?? 0;
    const bars = Array.from({ length: 3 }, (_, i) => el(i < level ? "i.on" : "i"));
    return el("li.flavor", { style: { "--ink": color } }, [
      glyph(icons[id]), el("span.flavor-name", label),
      el("span.gauge", { "aria-hidden": true }, bars), el("b", tasteLabels[level]),
    ]);
  }))]);
}

function criteria(judge) {
  return el("section.criteria", [el("h3", "技術の重み"), el("ul", judge.criteria.map(([label, weight]) =>
    el("li", [el("span", label), el("span.stars", { "aria-label": `重み ${weight}／3` }, [
      el("b", { "aria-hidden": true, text: "★".repeat(weight) }),
      el("i", { "aria-hidden": true, text: "☆".repeat(3 - weight) }),
    ])])
  ))]);
}

function turn(next) {
  seat = next;
  render(true);
}

function button(label, next, className) {
  return el("button." + className, { type: "button", text: label, onclick: () => turn(next) });
}

function overview(seats) {
  return el("article.overview", [
    el("h2", { tabindex: "-1", text: "審査席" }),
    el("ul.lineup", seats.map((id, i) => {
      const judge = judges[id];
      return el("li", [el("button.lineup-row", { type: "button", onclick: () => turn(i), style: { "--accent": judge.accent } }, [
        el("span.avatar", [portrait(judge)]), el("span", [el("b", judge.name), el("small", judge.criteria[0][0])]),
        el("span.chevron", { "aria-hidden": true, text: "›" }),
      ])]);
    })),
    button("紹介をもう一度見る", 0, "next"),
  ]);
}

function render(focus = false) {
  const { seats, event } = tournaments[menu.value];
  const judge = judges[seats[seat]];
  scene.style.setProperty("--venue", `url("../img/backgrounds/${TOURNAMENT_VENUE_BG[menu.value]}.webp")`);
  scene.style.setProperty("--accent", judge?.accent ?? "#d3d4f2");
  if (judge) {
    const previous = button("戻る", seat - 1, "previous");
    previous.disabled = seat === 0;
    scene.replaceChildren(el("article.profile", [
      el("div.stage", [
        el("div.event", [el("span", event), el("span", `${seat + 1} / ${seats.length}`)]),
        portrait(judge),
        el("div.nameplate", [el("p", judge.role), el("h2", { tabindex: "-1", text: judge.name })]),
      ]),
      el("div.sheet", [tastes(judge), criteria(judge), el("nav.actions", { "aria-label": "審査員の切り替え" }, [
        previous, button(seat === seats.length - 1 ? "審査席を一覧で見る　›" : "次の審査員　›", seat + 1, "next"),
      ])]),
    ]));
  } else {
    scene.replaceChildren(overview(seats));
  }
  if (focus) scene.querySelector("h2").focus();
}

menu.addEventListener("change", () => turn(0));
render();
