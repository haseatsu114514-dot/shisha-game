// 1コマ26の筐体寸法を基準に、銀耳の留め具・ランプ・3灯を同じ座標系に置く。
// 小筐体と拡大盤で共通。動かすのは reel-premiums.css のうち点灯した組だけ。
import { el } from "../core/util.js";

const sparkle = "M0 -8 Q1 -1 6 0 Q1 1 0 8 Q-1 1 -6 0 Q-1 -1 0 -8";
const curl = "M23 20 Q61 25 70 -2 C73 -14 59 -15 62 -5 C64 1 81 -7 71 -22 Q66 -31 79 -34";
const bothSides = art => art + '<g transform="scale(-1 1)">' + art + '</g>';
const ornaments = `<svg viewBox="-68 -25 136 150" fill="none" stroke-linejoin="round" stroke-linecap="round">
  <g class="rp-ice">
    <path pathLength="1" stroke="white" stroke-width="2" d="M18 0 C13 -11 10 -21 3 -7 L-5 -7 L-6 -19"/>
    <path fill="#efffff" d="${sparkle}" transform="translate(-6 -19)"/>
    <path fill="#efffff" d="${sparkle}" transform="translate(18 -1) scale(.6)"/>
  </g>
  <g class="rp-blink" stroke="#4e2202" stroke-width="1" fill="#ffed69">
    ${bothSides('<path d="M27 -15 L33 -29 L39 -25 L30 -13 Z M32 -9 L45 -18 L48 -12 L34 -6 Z"/>')}
  </g>
  <g class="rp-ring" stroke-width="1.4" stroke="#fffdbd">
    ${bothSides('<path pathLength="1" d="M38 122 C46 121 70 119 70 98 V55 Q70 35 30 12"/>')}
    <path pathLength="1" d="M0 122 C-20 130 -74 132 -74 93 Q-74 11 -33 0 A33 33 0 1 0 33 0 A33 33 0 0 0 -33 0"/>
    <circle r="32" stroke-width="2"/>
    ${[30, 90, 150, 210, 270, 330].map(a => `<path transform="rotate(${a}) translate(0 32)" fill="#fff" d="${sparkle}"/>`).join("")}
  </g>
  <g class="rp-rainbow">
    ${bothSides(["#ff6356","#ffdf52","#7bffb8","#52dafe","#c673ff"].map((color,i) =>
      `<path pathLength="1" d="${curl}" transform="translate(0 ${i * 1.4 - 2.8})" stroke="${color}" stroke-width="1.8"/>`).join(""))}
  </g>
  <g class="rp-reverse" stroke="#e4e5ff" stroke-width="3">
    ${bothSides(`<path pathLength="1" d="${curl}"/><path pathLength="1" d="M30 3 C49 -23 68 21 81 -4"/>`)}
  </g>
  <g class="rp-lock" transform="translate(-38 122)" stroke="#cffbff" stroke-width="2">
    <path fill="#1b1244" d="M-5 -2 V-7 A5 5 0 0 1 5 -7 V-2"/>
    <rect x="-8" y="-3" width="16" height="12" rx="2" fill="#271959"/>
    <path d="M0 2V5" stroke-width="3"/>
  </g>
</svg>`;

export function premiumArt() {
  return el("span.rw-premium", { "aria-hidden": "true", html: ornaments });
}
