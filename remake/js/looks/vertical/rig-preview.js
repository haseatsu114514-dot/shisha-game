// 高さ1000の正面原画に重ねる蒔絵。台の形、口金、ハガルの位置は変えない。
import { imgFileUrl } from "../../core/img-file.js";
import { fourShopInlay } from "./hose-preview.js";
import { surfaceColors } from "./tool-art.js";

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

export function rigGradients(id, skin) {
  // 乳白とスモーク、どちらにも同じ照明が映りこむ。
  const glass = skin?.finish === "黒"
    ? ["#1c1b20", "#635d5c", "#37353b", "#252328", "#100f14", "#39373c", "#837973", "#2c272c"]
    : ["#aa99a4", "#e7dedb", "#fffdf4", "#f1e9e6", "#d5cbd0", "#b3a7ad", "#fff5e6", "#b6a9aa"];
  const stops = [0, .08, .22, .42, .67, .85, .96, 1];
  return `<linearGradient id="${id}-glass">
      ${stops.map((offset, i) => `<stop offset="${offset}" stop-color="${glass[i]}"/>`).join("")}
    </linearGradient>
    <linearGradient id="${id}-gold">
      <stop stop-color="#836249"/><stop offset=".24" stop-color="#ffeac0"/>
      <stop offset=".44" stop-color="#bf8a58"/><stop offset=".7" stop-color="#efcb96"/>
      <stop offset="1" stop-color="#946b49"/>
    </linearGradient>`;
}

// 月食の輪郭をなぞる二つの弧。水入れのガイドに重ならないよう中心は (0,106)。
export function rigCrest(id, skin) {
  if (!skin?.moonlight) return "";
  return `<g transform="translate(0 106) rotate(-31)" fill="none" stroke="url(#${id}-gold)">
    <path d="M-4-40A40 40 0 0 0-4 40" stroke-width="7"/>
    <path d="M4-40A40 40 0 0 1 4 40M4-31A31 31 0 0 1 4 31" stroke-width="3"/>
    <path d="M0-52V-18M0 18V52" stroke="#c49a64" stroke-width="2.6"/>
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
    ${rigGradients(id, skin)}
  </defs>
  <g mask="url(#${id})">
    <g transform="translate(${width / 2} ${shaft}) scale(${half / 25} ${shape === "tabletop" ? .65 : 1})">
      <path fill="url(#${id}-glass)" d="M-25-68Q0-64 25-68V68Q0 72-25 68Z"/>
      <path fill="url(#${id}-gold)" d="M-25-73Q0-69 25-73V-64Q0-60-25-64Z M-25 64Q0 68 25 64V73Q0 77-25 73Z"/>
      <path d="M-25-55Q0-50 25-55 M-25 55Q0 60 25 55" stroke="#96704b" stroke-width="2" fill="none"/>
      ${fourShopInlay(skin, "rotate(90) scale(1.34)")}
    </g>
    <g transform="translate(${width / 2} ${neck}) scale(${radius / 140} ${(foot - neck) / 250})">
      <path d="M-78 0H78L148 139V257H-148V139Z" fill="url(#${id}-glass)" opacity="${skin.finish === "黒" ? .94 : .88}"/>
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
export function rigPreview(skin, hose) {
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
