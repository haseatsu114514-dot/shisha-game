// 選手の名乗りが終わったら、本番会場にその大会の紋を打ち出す。
import { el } from "../core/util.js";
import { svg } from "../core/transition-kit.js";
import { TOURNAMENT_PANELS } from "../core/judge-preferences.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";

const EVENTS = {
  1: { mark: "crown", city: "橙須", stage: "地元大会", color: "#ff9921", light: "#fff07f", sky: "#ff4053" },
  2: { mark: "cloud", city: "柚ヶ谷", stage: "県大会", color: "#ff3486", light: "#ffbdfb", sky: "#4de7ff" },
  3: { mark: "tokyo", city: "東京", stage: "全国大会", color: "#2090ff", light: "#7effff", sky: "#ff204f" },
  4: { mark: "grand", city: "ドバイ", stage: "世界大会", color: "#eda332", light: "#fff7a6", sky: "#2de5c3" },
};

// 大会名用の角を切り落としたレタリング。64×88、カウンターは偶奇塗り。
const LETTER = {
  A: "M0 88V19L16 0H48L64 19V88H43V60H21V88ZM21 41H43V21H21Z",
  C: "M0 15L15 0H64V21H22V67H64V88H15L0 73Z",
  D: "M0 0H47L64 17V71L47 88H0ZM22 20V68H42V20Z",
  E: "M0 0H64V20H22V34H57V53H22V68H64V88H0Z",
  G: "M0 15L15 0H64V20H22V68H44V53H32V35H64V75L51 88H14L0 74Z",
  H: "M0 0H22V33H42V0H64V88H42V54H22V88H0Z",
  I: "M0 0H64V19H44V69H64V88H0V69H20V19H0Z",
  K: "M0 0H22V34L42 0H66L40 42L67 88H41L22 53V88H0Z",
  L: "M0 0H22V67H64V88H0Z",
  M: "M0 0H21L32 32L44 0H64V88H44V42L32 73L20 42V88H0Z",
  N: "M0 0H20L44 45V0H64V88H44L20 43V88H0Z",
  O: "M0 15L15 0H49L64 15V73L49 88H15L0 73ZM22 20V68H42V20Z",
  P: "M0 0H50L64 14V46L50 60H22V88H0ZM22 19V40H43V19Z",
  R: "M0 0H50L64 14V44L52 56L66 88H42L29 58H22V88H0ZM22 19V39H43V19Z",
  S: "M0 14L14 0H64V20H22V34H50L64 48V74L50 88H0V68H42V54H14L0 40Z",
  T: "M0 0H64V21H43V88H21V21H0Z",
  U: "M0 0H22V68H42V0H64V73L49 88H15L0 73Z",
  W: "M0 0H20V48L32 17L44 48V0H64V88H44L32 59L20 88H0Z",
  Y: "M-2 0H21L32 32L44 0H66L43 54V88H21V54Z",
  Z: "M0 0H64V18L27 68H64V88H0V70L37 20H0Z",
  ":": "M0 16H19V35H0ZM0 53H19V72H0Z",
};

// 金属の反射は一行ごとにつなぎ、外周と影を字面の後ろにまとめて刷る。
function lettering(word, row, chapter) {
  const id = `vs-event-${chapter}-${row}`;
  const width = word.length * 72 - 8 - (word.endsWith(":") ? 45 : 0);
  const glyphs = [...word].map((char, i) => svg("path", { d: LETTER[char], transform: `translate(${72 * i})` }));
  const use = (stroke, size, fill, y) => svg("use", {
    href: "#" + id, y, stroke, "stroke-width": size, fill, "stroke-linejoin": "round",
  });
  const metal = row === 1 || (chapter !== 1 && row === 0);
  const values = metal ? ["white", "var(--shine)", "var(--ink)", "var(--shine)"]
    : ["white", "#fff", "#b3b3dd", "white"];
  return svg("svg", { class: "vs-letter", "aria-hidden": true, preserveAspectRatio: "none", viewBox: `0 0 ${width} 88` }, [
    svg("defs", {}, [
      svg("g", { id, "fill-rule": "evenodd" }, glyphs),
      svg("linearGradient", { id: id + "-face", x2: 0, y2: 1 }, values.map((color, i) =>
        svg("stop", { offset: [0, .46, .5, 1][i], "stop-color": color }))),
    ]),
    use("#0b061b", 15, "#0b061b", 6), use("var(--ink)", 8, "var(--ink)", 5),
    use("#100922", 9, "#100922", 0), use("white", 1.2, `url(#${id}-face)`, 0),
  ]);
}

export function tournamentTitle(chapter) {
  const { mark, city, stage, color, light, sky } = EVENTS[chapter];
  const event = TOURNAMENT_PANELS[chapter].event;
  const venue = `img/backgrounds/${TOURNAMENT_VENUE_BG[chapter]}.webp`;
  const crest = `img/ui/tournament-show/${mark}.svg`;
  const card = el("div.vs-event", {
    dataset: { cup: mark }, style: { "--ink": color, "--shine": light, "--sky": sky },
  }, [
    el("div.vs-arena", { style: { backgroundImage: `url("${venue}")` } }),
    el("div.vs-lights"), el("div.vs-dust"),
    el("div.vs-trophy", [
      el("img.vs-crest", { src: crest, alt: "", draggable: "false", onerror: e => e.currentTarget.remove() }),
      el("div.vs-lettering", { role: "img", "aria-label": event },
        event.split(" ").map((word, i) => lettering(word, i, chapter))),
      el("div.vs-venue", [city, el("i"), stage]),
    ]),
  ]);
  return { card, urls: [venue, crest] };
}
