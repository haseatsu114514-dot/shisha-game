// 札と立ち絵に使うのは本編の場面。数字と装飾は卓の大きさに合わせて別に組む。
import { AF_MASTER_ART } from "../daily/shop-art-af-master.js";
import { CARDS, SUITS } from "./ichidai-cards.js";
const titles = {
  hajime: ["", 1.75, 35, 11],
  minto: ["minto_05_mint_cloud", 1.53, 84, 7],
  adam: ["adam_02_twin_apple_throne", 1.43, 51, 3],
  naru: ["naru_01_bakery_morning", 1.2, 62, 0],
  ageha: ["ageha_01_professional_taste", 1.32, 75, 0],
  rio: ["rio_06_rainy_neon", 1.22, 55, 0],
  tsumugi: ["tsumugi_06_window_drawing", 1.2, 45, 3],
  hiyori: ["hiyori_01_twilight_walk", 1.48, 58, 0],
  sumi: ["sumi_02_coal_tending", 1.29, 68, 0],
  mashiro: ["mashiro_01_heavy_smoke", 1.47, 32, 9],
  samechan: ["samechan_05_rainy_splash", 1.38, 56, 0],
};
// 技だけは専用の横3コマ。ブレンドは本編の店と同じ商品画像。
const trickX = { ice_hose: ".73%", buyout: "50%", add_coal: "99.27%", residual_heat: "99.27%" };
export const palette = ["#ff8563", "#68ffea", "#ffa6e4"];
export const colors = id => palette[SUITS.indexOf(CARDS[id].suit)];
export const art = id => id === "hajime" ? "img/cgs/portrait/cg_ch1_tournament_battle.webp" :
  `img/ui/title_arts/title_art_${titles[id][0]}.webp`;
export const coverArt = "img/ui/title_arts/title_art_minto_01_cafe_welcome.webp";
export const label = { staff: "キャスト", blend: "ブレンド", trick: "技" };
export const stars = () => '<i class="flourish"></i>';
export const test = id => `data-test="ichi-${id}"`;
export const btn = (id, html, cls = "", attrs = "") =>
  `<button type="button" class="${cls}" ${test(id)} ${attrs}>${html}</button>`;

const paths = {
  cards: "M7 5 4 6 1 19l5 1M11 3 7 2 5 13M13 3l10 3-4 16-10-3zM16 9l-2 3 1 3 2-2z",
  book: "M12 6Q8 2 2 5v15q6-3 10 0 4-3 10 0V5q-6-3-10 1v14M5 9h3m-3 4h3m8-4h3m-3 4h3",
  person: "M2 21q1-7 10-7t10 7M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
  sound: "M3 9h4l6-5v16l-6-5H3zM17 8q4 4 0 8M20 5q6 7 0 14",
  muted: "M3 9h4l6-5v16l-6-5H3zM17 9l6 6m-6 0 6-6",
  close: "M5 5l14 14M5 19 19 5", back: "M15 5 8 12l7 7", next: "M9 5l7 7-7 7",
  menu: "M3 6h18M3 12h18M3 18h18", pause: "M9 5v14m6-14v14",
  heart: "M12 21C9 18 1 13 1 8 1 2 8 1 12 6c4-5 11-4 11 2 0 5-8 10-11 13Z",
  power: "M5 20c-7-8 11-5 6-17 9 9-9 11-6 17M11 21c-1-6 8-6 7-13 6 9-8 9-7 13",
  hp: "M12 2 3 5v6q0 7 9 11 9-4 9-11V5zM12 6v11",
  coal: "M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 5l10 5",
  果実: "M12 8Q2 4 3 13t9 8q8 1 9-8T12 8M12 8q0-5-4-6M13 6q2-5 7-4-1 5-7 4",
  清涼: "M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4M18 19l-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2",
  甘味: "M12 2q6 5 2 8 4-4 8 2-4 6-8 2 4 4-2 8-6-4-2-8-4 4-8-2 4-6 8-2-4-4 2-8z",
  star: "M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z",
  crown: "M4 16 2 5l6 5 4-7 4 7 6-5-2 11H4M5 20h14",
  log: "M4 7v-5M4 7h5M4 7a9 9 0 1 1-1 9M12 7v6l4 2",
  repeat: "M4 7h14l-4-4m4 4-4 4M20 17H6l4-4m-4 4 4 4",
};
export const icon = name => `<svg class="glyph g-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const suitMark = suit => `<span class="suit" style="--tone:${palette[SUITS.indexOf(suit)]}">${icon(suit)}${suit}</span>`;
export function painting(id) {
  const c = CARDS[id];
  if (c.kind === "blend") {
    const { url } = AF_MASTER_ART[c.leaf];
    return `<span class="painting carton"><img src="${url}" data-product-art="${c.leaf}"
      alt="${c.name}の箱" draggable="false"></span>`;
  }
  if (c.kind === "trick") {
    return `<span class="painting note" style="background-position-x:${trickX[id]}"></span>`;
  }
  const [, scale, x, y] = titles[id];
  return `<span class="painting"><img src="${art(id)}" style="width:${scale * 100}%;left:${(1 - scale) * x}%;top:-${y}%" alt="" draggable="false"></span>`;
}
export const face = id => `<i class="portrait portrait-${id}"><img draggable="false" alt="" src="${art(id)}"></i>`;
export const back = '<span class="engraved-back"><i>✧</i></span>';
export const shift = n => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "±0";
export const range = c => c.lo + "〜" + c.hi;
export function card(id) {
  const c = CARDS[id];
  const tone = c.delta > 0 ? "warmer" : c.delta < 0 ? "cooler" : "steady";
  return `<span class="jewel rank-${c.kind}" data-art="${id}" style="--tone:${colors(id)}">
    <span class="print">${painting(id)}<i class="foil"></i><i class="corners"></i>
      <b class="cname ${c.name.length > 5 ? "long" : ""}">${c.name}</b></span>
    <b class="band">${range(c)}</b><i class="crest">${icon(c.suit)}</i>
    <span class="measure ${tone}">熱 ${shift(c.delta)}</span>
  </span>`;
}
export function detail(id) {
  const c = CARDS[id];
  const mates = Object.values(CARDS).filter(b => b.id === c.partner || b.partner === id);
  const names = mates.map(b => `「${b.name}」`).join("か");
  const combo = c.kind === "trick" ? "技は基本2点。ペアは成立しません。1枚目に出すと相手の追熱を封じます（専属サメちゃんは突破）。" :
    `${c.kind === "staff" ? "ブレンド" : "キャスト"}と組むと＋1点。${names ? names + "となら代わりに＋2点。" : ""}`;
  return `<div class="info">
    <div class="traits">${suitMark(c.suit)} ・ ${label[c.kind]} ・ ${c.title}</div>
    <h3>${c.name}</h3>
    <p>適温 ${range(c)}　出した後の熱 ${shift(c.delta)}</p><p>${combo}</p>
    ${c.leaf && c.leaf !== id ? `<p>口火と専属りおの判定は「${CARDS[c.leaf].name}」と同じです。</p>` : ""}
  </div>`;
}
