// 高さ1000の正面原画に重ねる蒔絵。台の形、口金、ハガルの位置は変えない。
import { imgFileUrl } from "../../core/img-file.js";
import { VS_HOSE } from "../../core/versus-gift.js";
import { fourShopInlay, surfaceColors } from "./hose-preview.js";

let serial = 0;
// 軸の中央と太さ、ボトルの最大半径・上端・底の高さ。特注台の絵違いは同じ輪郭。
const profiles = {
  pro:             [394, 14,  96, 667, 914],
  stand_custom:    [403, 28, 151, 651, 942],
  stand_stainless: [397, 17, 130, 653, 912],
  stand_walnut:    [394, 22, 131, 659, 915],
  tabletop:        [466, 21, 138, 684, 875],
  c_station:       [393, 19, 108, 652, 913],
};

export function rigGradients(id) {
  // すりガラスに店内の暖色と薄紫の映り込みを残す。
  return `<linearGradient id="${id}-glass">
      <stop stop-color="#aa99a4"/><stop offset=".08" stop-color="#e7dedb"/>
      <stop offset=".22" stop-color="#fffdf4"/><stop offset=".42" stop-color="#f1e9e6"/>
      <stop offset=".67" stop-color="#d5cbd0"/><stop offset=".85" stop-color="#b3a7ad"/>
      <stop offset=".96" stop-color="#fff5e6"/><stop offset="1" stop-color="#b6a9aa"/>
    </linearGradient>
    <linearGradient id="${id}-gold">
      <stop stop-color="#836249"/><stop offset=".24" stop-color="#ffeac0"/>
      <stop offset=".44" stop-color="#bf8a58"/><stop offset=".7" stop-color="#efcb96"/>
      <stop offset="1" stop-color="#946b49"/>
    </linearGradient>`;
}

// 三日月のそばに4店の星。水入れでも同じ高さの範囲に収める。
export function rigCrest(id, skin) {
  if (!skin?.moonlight) return "";
  return `<g fill="url(#${id}-gold)" stroke="#9a6e4c" stroke-width="1.5">
    <path d="M-1 63A45 45 0 1 0 42 127A39 39 0 1 1-1 63Z"/>
    <path d="M17 73Q19 90 33 91Q19 93 17 109Q15 93 1 91Q15 90 17 73Z"/>
    <circle cx="39" cy="67" r="3.6"/><circle cx="44" cy="104" r="2.8"/>
    <circle cx="-4" cy="112" r="2.4"/>
  </g>`;
}

// ボトルと軸に沿わせて原画の透明部分を抜く。ホースの色は別に選べる。
export function rigFinish(model, href, skin) {
  if (!skin) return "";
  const shape = model.startsWith("stand_custom_") ? "stand_custom" : model;
  if (!Object.hasOwn(profiles, shape)) return "";
  const [shaft, half, radius, neck, foot] = profiles[shape];
  const width = shape === "tabletop" ? 862 : 632;
  const id = "vt-engraving-" + ++serial;
  return `<defs>
    <mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="1000" style="mask-type:alpha">
      <image href="${href}" width="${width}" height="1000"/>
    </mask>
    ${rigGradients(id)}
  </defs>
  <g mask="url(#${id})">
    <g transform="translate(${width / 2} ${shaft}) scale(${half / 25} ${shape === "tabletop" ? .65 : 1})">
      <path fill="url(#${id}-glass)" d="M-25-68Q0-64 25-68V68Q0 72-25 68Z"/>
      <path fill="url(#${id}-gold)" d="M-25-73Q0-69 25-73V-64Q0-60-25-64Z M-25 64Q0 68 25 64V73Q0 77-25 73Z"/>
      <path d="M-25-55Q0-50 25-55 M-25 55Q0 60 25 55" stroke="#96704b" stroke-width="2" fill="none"/>
      ${fourShopInlay(skin, "rotate(90) scale(1.34)")}
    </g>
    <g transform="translate(${width / 2} ${neck}) scale(${radius / 140} ${(foot - neck) / 250})">
      <path d="M-78 0H78L148 139V257H-148V139Z" fill="url(#${id}-glass)" opacity=".88"/>
      <g fill="none" stroke="url(#${id}-gold)">
        <path stroke-width="5" d="M-152 212Q0 248 152 212"/>
        <path stroke-width="1.7" d="M-147 203Q0 238 147 203 M-80 17Q0 33 80 17"/>
        <path stroke-width="5" d="M-80 5Q0 21 80 5"/>
      </g>
      ${rigCrest(id, skin)}
    </g>
  </g>`;
}

// 水煙VSのタイトルと同じ器・蓋を特注台に載せる。受取画面と持ち物で共用する。
export function rigPreview(skin, hose = skin ? VS_HOSE : null) {
  const url = name => imgFileUrl("ui/served/" + name + ".webp");
  const body = url("served_stand_custom");
  const id = "vt-hose-" + ++serial;
  return `<svg viewBox="0 -14 632 1000" aria-hidden="true">
    <image href="${body}" width="632" height="1000"/>
    ${rigFinish("stand_custom", body, skin)}
    ${hose ? `<defs><filter id="${id}" color-interpolation-filters="sRGB">${surfaceColors(hose)}</filter></defs>
      <image width="632" height="1000" href="${url("hose_served_stand_custom")}" filter="url(#${id})"/>
      ${fourShopInlay(hose, "translate(565 647) scale(1.5) rotate(90)")}` : ""}
    <image href="${url("hagal_80beat-deep")}" x="172.5" y="-34" width="287" height="287"/>
    <image href="${url("tanukish_lid")}" x="195" y="-34" width="242" height="242"/>
  </svg>`;
}
