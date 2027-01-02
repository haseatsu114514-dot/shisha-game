// 札と立ち絵に使うのは本編の場面。数字と装飾は卓の大きさに合わせて別に組む。
import { AF_MASTER_ART } from "../daily/shop-art-af-master.js";
import { CARDS, SUITS } from "./ichidai-cards.js";
import { uiIcon } from "../core/ui-icons.js";
const titles = {
  hajime: ["", 1.23, 38, -10],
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
export const art = id => id === "hajime" ? "img/ui/conversation_cutin/hajime_resolve.webp" :
  `img/ui/title_arts/title_art_${titles[id][0]}.webp`;
export const coverArt = "img/ui/title_arts/title_art_minto_01_cafe_welcome.webp";
export const label = { staff: "キャスト", blend: "ブレンド", trick: "技" };
export const stars = () => '<i class="flourish"></i>';
export const test = id => `data-test="ichi-${id}"`;
export const btn = (id, html, cls = "", attrs = "") =>
  `<button type="button" class="${cls}" ${test(id)} ${attrs}>${html}</button>`;

// 印は、ほかの画面と同じ共通の印（core/ui-icons.js）。席と札を飾る星だけは、この卓の飾りとして描く。
const marks = { muted: "mute", power: "fire", repeat: "again", 果実: "cherry", 清涼: "snow", 甘味: "cake" };
export const icon = name => name === "star"
  ? '<svg class="glyph g-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z"/></svg>'
  : uiIcon(marks[name] || name, `glyph g-${name}`);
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
  return `<span class="painting"><img src="${art(id)}" style="width:${scale * 100}%;left:${(1 - scale) * x}%;top:${-y}%" alt="" draggable="false"></span>`;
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
  const combo = c.kind === "trick" ? "技は基本2点 ペアは成立しません 1枚目に出すと相手の追熱を封じます（専属サメちゃんは突破）" :
    `${c.kind === "staff" ? "ブレンド" : "キャスト"}と組むと＋1点${names ? ` ${names}となら代わりに＋2点` : ""}`;
  return `<div class="info">
    <div class="traits">${suitMark(c.suit)} ・ ${label[c.kind]} ・ ${c.title}</div>
    <h3>${c.name}</h3>
    <p>適温 ${range(c)}　出した後の熱 ${shift(c.delta)}</p><p>${combo}</p>
    ${c.leaf && c.leaf !== id ? `<p>口火と専属りおの判定は「${CARDS[c.leaf].name}」と同じです</p>` : ""}
  </div>`;
}
