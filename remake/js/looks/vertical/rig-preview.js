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
  return `<linearGradient id="${id}-glass">
      <stop stop-color="#211138"/><stop offset=".18" stop-color="#a779ff"/>
      <stop offset=".34" stop-color="#6737b0"/><stop offset=".61" stop-color="#32154d"/>
      <stop offset=".86" stop-color="#7837cc"/><stop offset="1" stop-color="#e9b8ff"/>
    </linearGradient>
    <linearGradient id="${id}-gold">
      <stop stop-color="#914519"/><stop offset=".22" stop-color="#fff4ae"/>
      <stop offset=".41" stop-color="#ed9f3c"/><stop offset=".65" stop-color="#fff9c3"/>
      <stop offset="1" stop-color="#cb7527"/>
    </linearGradient>`;
}

// 台の正面と水入れ用の拡大図に共通の、四色の石と稲妻。
export function rigCrest(id, skin) {
  return `<g fill="none" stroke="url(#${id}-gold)" stroke-linejoin="round">
    <path stroke-width="9" d="M-129 54Q-79 97 0 161Q79 97 129 54"/>
    <path stroke-width="3.2" d="M-120 80 0 184 120 80"/>
  </g>
  <path d="M-29 136 0 101 29 136 0 171Z" fill="#23143b" stroke="#ffdd82" stroke-width="5"/>
  <path fill="#fff4bf" d="M9 110-14 139-2 137-7 160 15 129 4 131Z"/>
  ${fourShopInlay(skin, "translate(0 69) scale(1.82 2.2)")}`;
}

// 利用中のボトルの透過部分には描かない。金の縁と四色の石は手前に置く。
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
      <path fill="url(#${id}-gold)" d="M-25-73Q0-69 25-73V-64Q0-60-25-64Z M-25 64Q0 68 25 64V73Q0 77-25 73Z
        M11-56 -14 6 -1 3 -9 55 16-9 3-5Z"/>
      <path d="M-23-52Q0-47 23-52 M-23 52Q0 57 23 52" stroke="#ffdf94" stroke-width="3" fill="none"/>
    </g>
    <g transform="translate(${width / 2} ${neck}) scale(${radius / 140} ${(foot - neck) / 250})">
      <path d="M-78 0H78L148 139V257H-148V139Z" fill="url(#${id}-glass)" opacity=".76"/>
      <g fill="none" stroke="url(#${id}-gold)">
        <path stroke-width="9" d="M-152 212Q0 248 152 212"/>
        <path stroke-width="3.2" d="M-147 201Q0 231 147 201 M-80 17Q0 33 80 17"/>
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
