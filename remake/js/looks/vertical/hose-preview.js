// 持ち物とくじで同じホースを表示。継ぎ手の先は標準ハンドル、マウスピースなし。
import { imgFileUrl } from "../../core/img-file.js";
import { toolImage, toolTint } from "./tool-art.js";
// 4店を表す刻み。軸・ホース・トングで帯の太さと向きを変える。
export function fourShopInlay(skin, transform) {
  if (!skin?.moonlight) return "";
  return `<g transform="${transform}" fill="none" stroke="${skin.finish === "黒" ? "#efcd90" : "#a67b4f"}">
    <path d="M-13 5-9-5M-6 5-2-5M1 5 5-5M8 5 12-5" stroke-width="2.7"/>
  </g>`;
}

// 卓上の陰影と吸い出しの立ち絵で、同じ色の暗部・中間色・ハイライトを使う。
export function surfaceColors(skin) {
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = [skin.dark, skin.base, skin.light].map(hex => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    return `<feFunc${channel} type="table" tableValues="${values.join(" ")}"/>`;
  });
  return `<feComponentTransfer>${channels.join("")}</feComponentTransfer>`;
}

// 持ち物と景品の色見本。1本のシリコンホースを巻き、手前にハンドルを寝かせる。
// 水煙VS「月あかり」のホースには淡金と4店の刻みを載せる。
let hoseSerial = 0;
function moonlightHosePreview(skin) {
  const id = "hose-metal-" + ++hoseSerial;
  const { light, base, dark } = skin || { light: "#888093", base: "#443c50", dark: "#181425" };
  const pearl = skin?.moonlight;
  const black = skin?.finish === "黒";
  const tube = "M23 30C48 3 113 -2 120 14C126 32 31 54 27 33C24 18 108 -2 124 15Q130 24 101 31";
  return `<svg viewBox="0 0 134 55" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-gold" x2="0" y2="1">
        <stop stop-color="#896448"/><stop offset=".15" stop-color="#e2bf94"/>
        <stop offset=".32" stop-color="#fff9df"/><stop offset=".63" stop-color="#c59a6b"/>
        <stop offset=".87" stop-color="#90705d"/><stop offset="1" stop-color="#f5e6d1"/>
      </linearGradient>
      ${pearl ? `<linearGradient id="${id}-gold" x2="0" y2="1">
        <stop stop-color="#896448"/><stop offset=".15" stop-color="#e2bf94"/>
        <stop offset=".32" stop-color="#fff9df"/><stop offset=".63" stop-color="#c59a6b"/>
        <stop offset=".87" stop-color="#90705d"/><stop offset="1" stop-color="#f5e6d1"/>
      </linearGradient>` : ""}
    </defs>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${tube}" stroke="${pearl ? "#544449" : "#19102e"}" stroke-width="${pearl ? 9 : 10}"/>
      <path d="${tube}" stroke="${dark}" stroke-width="8"/>
      <path d="${tube}" stroke="${base}" stroke-width="6" transform="translate(0 -1)"/>
      <path d="${tube}" stroke="${light}" stroke-width="1.6" transform="translate(0 -2.4)"/>
    </g>
    <g stroke="${pearl ? "#554242" : "#211734"}" stroke-width="${pearl ? .8 : 1.2}" fill="url(#${id}${pearl ? "-gold" : ""})">
      <path transform="translate(24 29) rotate(-40)" d="M0 -5V5L-16 3V-3Z"/>
      <g transform="translate(101 31) rotate(-13)">
        <path d="M1 -5V5L-69 4L-74 3H-92V-3H-74L-69 -4Z"/>
        ${pearl ? `<rect x="-64" y="-4.8" width="55" height="9.6" rx="1.2" fill="${black ? "#27262a" : "#ede6dd"}" stroke="#bb905d"/>
        <path d="M-63-3H-10" stroke="${black ? "#47444a" : "#fffef8"}" stroke-width="2"/>
        <path d="M-67-4V4M-6-5V5" stroke="${black ? "#edd4a0" : "#4e4041"}" stroke-width="1.7"/>
        ${fourShopInlay(skin, "translate(-37 0) scale(.72)")}` : `<path d="M-64 -5H-10V5H-64Z" fill="#342e43"/>
        <path d="M-61 -2H-12" stroke="#776d87" stroke-width="2"/>
        <path d="M-67 -4V4M-6 -5V5" stroke-width="3" stroke="#e5e2ef"/>`}
      </g>
    </g>
  </svg>`;
}

export function hosePreview(skin) {
  if (skin?.moonlight) return moonlightHosePreview(skin);
  const tint = toolTint(skin);
  const model = skin && !tint ? skin.id : "standard";
  return toolImage(imgFileUrl(`hoses/${model}.webp`), 1050, 420, tint);
}
