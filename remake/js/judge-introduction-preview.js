// 審査員紹介の演出見本。技術の重みと属性の目安は企画案。試合やセーブを起動しない。
import { el } from "./core/util.js";
import { WISHES } from "./daily/tonari-floor-data.js";
import { glyph } from "./daily/tonari-floor-art.js";
import { TOURNAMENT_VENUE_BG } from "./core/tournament-venues.js";

const judges = {
  samechan: {
    name: "サメちゃん", role: "SHISHARK 店主", type: "余韻重視型", icon: "leave", art: "samechan", face: "smile", cropTop: 22, accent: "#93e4ef",
    taste: { deep: "accent" }, criteria: [["ホースを置いた後の余韻", 3], ["一口目の香り", 2]],
  },
  dr_charcoal: {
    name: "チャコール博士", role: "SMOKE LAB 研究者", type: "熱管理型", icon: "harsh", art: "dr_kemuri", face: "normal", cropTop: 7, accent: "#a1e2a3",
    taste: {}, criteria: [["熱の安定", 3], ["炭を動かした後の立て直し", 3]],
  },
  sensu: {
    name: "千須 豪", role: "大会審査員長", type: "総合審査型", icon: "focus", art: "sui", face: "serious", cropTop: 5, accent: "#edd2a0",
    taste: {}, criteria: [["狙いどおりの仕上がり", 3], ["吸い心地", 2], ["提供の速さ", 1]],
  },
  emil: {
    name: "エミル・ユルマズ", role: "トプハーネの元職人", type: "持続重視型", icon: "clock", art: "emil", face: "normal", cropTop: 1, accent: "#c6b8f9",
    taste: { sweet: "accent", deep: "accent" }, criteria: [["香りの持ち", 3], ["二度目の調整後の香り", 3]],
  },
  uezono: {
    name: "上園 文太郎", role: "HOOKAH PRESS 編集長", type: "香味重視型", icon: "consult", art: "maezono", face: "smile", cropTop: 4, accent: "#ffc195",
    taste: { fruit: "main", fresh: "accent" }, criteria: [["一口目の香り", 3], ["味の輪郭", 2]],
  },
  da_silva: {
    name: "ダ・シルヴァ太陽", role: "FESTA 店主", type: "インパクト型", icon: "star", art: "da_silva", face: "smile", cropTop: 2, accent: "#f8b96c",
    taste: { fruit: "main" }, criteria: [["一口目のインパクト", 3], ["火の安定", 2]],
  },
};
const tournaments = {
  2: { event: "HAZE: OPEN CLOUD", seats: ["samechan", "dr_charcoal", "sensu"] },
  3: { event: "HAZE: NATIONAL TOKYO", seats: ["emil", "dr_charcoal", "sensu", "uezono"] },
  4: { event: "HAZE: GRAND SMOKE", seats: ["da_silva", "emil", "sensu", "dr_charcoal"] },
};
const blendRoles = { main: "主役に", accent: "アクセントに" };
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
  const favored = WISHES.filter(({ id }) => judge.taste[id]);
  const advice = Object.entries(blendRoles).flatMap(([role, phrase]) => {
    const names = favored.filter(({ id }) => judge.taste[id] === role).map(({ label }) => label);
    return names.length ? [names.join("と") + "を" + phrase] : [];
  });
  const flavors = WISHES.map(({ id, label, color }) => {
    const liked = Boolean(judge.taste[id]);
    return el(liked ? "li.flavor.liked" : "li.flavor", { style: { "--ink": color } }, [
      el("span.emblem", [glyph(icons[id])]), el("span.flavor-name", label),
      el("b.affinity", liked ? "好み" : "不問"),
    ]);
  });
  return el("section.tastes", [
    el("h3", "属性の好み"), el("ul.flavors", flavors),
    el("p.blend", [el("b", advice.length ? "好む配合" : "配合の評価"),
      el("span", advice.length ? advice.join("、") : "4属性は採点対象外")]),
  ]);
}

function criteria(judge) {
  return el("section.criteria", [el("h3", "重視する技術"), el("ul", judge.criteria.map(([label, weight]) =>
    el("li", [el("span", label), el("span.weight", { role: "img", "aria-label": `重み ${weight}／3` }, [
      el("span.segments", { "aria-hidden": true }, [1, 2, 3].map(n => el(n <= weight ? "i.on" : "i"))),
      el("b", { "aria-hidden": true, text: String(weight) }), el("small", { "aria-hidden": true, text: "/3" }),
    ])])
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

function button(label, next, className) {
  return el("button." + className, { type: "button", text: label, onclick: () => turn(next) });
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
    const previous = button("戻る", seat - 1, "previous");
    previous.disabled = seat === 0;
    scene.replaceChildren(el("article.profile", [
      el("div.stage", [
        el("div.event", [el("span", event), el("span", `審査席 ${seat + 1} / ${seats.length}`)]),
        portrait(judge), roster(seats),
        el("div.nameplate", [el("div.specialty", [glyph(judge.icon), el("div", [el("span", "審査タイプ"), el("b", judge.type)])]),
          el("h2", { tabindex: "-1", text: judge.name }), el("p", judge.role)]),
      ]),
      el("div.sheet", [criteria(judge), tastes(judge), el("nav.actions", { "aria-label": "審査員の切り替え" }, [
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
