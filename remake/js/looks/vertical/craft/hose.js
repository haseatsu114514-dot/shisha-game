// BlenderのHoseだけを同じ正射影で描いた陰影。金具・ハンドルやガラスの奥は元の絵を保つ。
import { rigProjection, servedArt } from "../../../craft/served-art.js";
import { surfaceColors } from "../tool-art.js";
import { fourShopInlay } from "../hose-preview.js";
import { rigFinish } from "../rig-preview.js";

let nextId = 0;
// 20px径のホースの正面。金属の帯は筒に沿って明暗をつけ、記章は中央に一つだけ刻む。
const INLAY = {
  lilac: `<path d="M3-10A9 9 0 1 0 7 4Q-5 6 3-10M4-7L6-3L9-2L6 0L4 4L3 0L0-2L3-3Z"/>`,
  azure: `<path d="M-12 6Q-7-3-2 0Q4 4 12-6V0Q6 9-1 5Q-5 2-12 10Z"/>
    <circle cy="-7" r="4.2" fill="#fff9f0"/>`,
  ruby: `<path d="M0-14L9 0L0 14L-9 0Z"/><path fill="#ef164b" d="M0-9L5 0L0 9L-5 0Z"/>
    <path fill="#ffd0d8" d="M0-9L-5 0H0Z"/>`,
  aurora: `<path fill="#aafff5" d="M-6 13Q-8-3 7-13L3-4L8-6L2 2L6 1Z"/>
    <path fill="#7744d6" d="M-6 13L3-5L-3 11Z"/>`,
  cyan: `<path d="M0-14C-27 18 27 18 0-14Z"/><ellipse cy="1" rx="5.6" ry="7.6" fill="#0ce6cc"/>
    <ellipse cy="2" rx="3.8" ry="5" fill="#181369"/>`,
  peach: `<path fill="#fff2ec" d="M0 2Q-12 2-10-11Q-2-9 0 0Q2-9 10-11Q12 2 0 2Z"/>
    <path fill="#ff94ae" d="M0 1Q-13-1-8 10Q-2 11 0 1Q13-1 8 10Q2 11 0 1Z"/>
    <ellipse rx="2" ry="6"/>`,
  lime: `<path d="M-10 12Q-3-2 10-9L-2 4L-7 12Z"/>
    <path fill="#bdff7d" d="M-5 5Q-11-3-4-10Q0-2-5 5M-3 4Q4-1 10 8Q1 9-3 4M1-2Q0-12 9-14Q10-7 1-2Z"/>`,
  gold: `<circle r="8"/><circle r="8.6" fill="none" stroke="#ffda76" stroke-width="4.5" stroke-dasharray="3.4 3.35"/>
    <circle r="5.6" fill="#221d30"/><circle r="3.3" fill="#19aeff"/>`,
  koei: `<path d="M-12-10H12V-6H-12ZM-12 6H12V10H-12Z"/>
    <path fill="#8c9cab" d="M-12-3H12V3H-12Z"/>`,
};

// 管の中ほどは口金より細い箔（asset_sources/hose-designs/foil.py）。透ける柄は元の陰影を残す。
const FOIL = {
  lilac: `<path fill="#fff2ff" d="M0-14Q1-2 10 0Q1 1 0 14Q-1 1-10 0Q-1-2 0-14Z
    M-4-26L-2-21L2-20L-2-18L-4-13L-5-18L-9-20L-5-21Z"/><circle cx="4" cy="19" r="2.6" fill="#fff"/>`,
  azure: `<path d="M-13-7C-4 3 4-17 13-7M-13 1C-4 11 4-9 13 1M-13 9C-4 19 4-1 13 9"
    stroke="#bdfcff" stroke-width="4" fill="none"/>`,
  aurora: `<path d="M-12-16L12-4M-12-6L12 6M-12 4L12 16" stroke="#e1fcff" stroke-width="4"/>`,
  peach: `<path fill="#fff2ec" d="M0-2C-13-17 13-17 0-2C11-15 17-2 2 1C18 10 1 17 0 3C-1 17-18 10-2 1C-17-2-11-15 0-2Z"/>
    <circle r="3" fill="#ffca69"/><path fill="#a13665" d="M-7-13Q-9-22 1-24Q1-16-7-13M7 13Q9 22-1 24Q-1 16 7 13"/>`,
  lime: `<path fill="#20482a" d="M-12-11H12V-2H-12ZM0-2Q-12 6-7 21Q1 15 0-2M0-2Q1 14 10 17Q11 7 0-2"/>
    <path fill="#ffe29a" d="M-12-8H12V-5H-12Z"/>`,
  gold: `<path fill="#221d30" d="M-12-11H12V11H-12Z"/><path fill="#ffda76" d="M-12-16H12V-13H-12ZM-12 13H12V16H-12Z"/>
    <circle r="8" fill="#ffda76"/><circle r="5.5" fill="#221d30"/><circle r="3" fill="#19aeff"/>`,
};

// 金具の上には描かない。卓上では Blender の透過ホースそのもの、手元では原画の輪郭で切り抜く。
function inlay(id, skin, placements, scale = 1, portrait = false) {
  const mark = INLAY[skin.id];
  if (!mark || !placements) return "";
  const warm = ["ruby", "cyan", "koei", "peach", "lime", "gold"].includes(skin.id);
  const metal = warm ? ["#794627", "#fff0ad", "#da8a35"] : ["#455578", "#ffffff", "#a2cdfa"];
  const enamel = ["ruby", "koei", "gold"].includes(skin.id) ? "#13111c" : skin.dark;
  const clip = portrait ? `clip-path="url(#${id}-clip)"` : `mask="url(#${id}-alpha)"`;
  return `<defs>
    ${portrait ? "" : `<mask id="${id}-alpha" mask-type="alpha"><use href="#${id}-tube"/></mask>`}
    <linearGradient id="${id}-trim" gradientUnits="userSpaceOnUse" x1="-10" x2="10">
      <stop stop-color="${metal[0]}"/><stop offset=".32" stop-color="${metal[1]}"/>
      <stop offset=".76" stop-color="${metal[2]}"/><stop offset="1" stop-color="${metal[0]}"/>
    </linearGradient>
    <g id="${id}-band" fill="url(#${id}-trim)">
      <rect x="-13" y="-23" width="26" height="46" fill="${enamel}"/>
      <rect x="-13" y="-23" width="26" height="46" opacity=".18"/>
      <path d="M-13-23Q0-20 13-23V-16Q0-13-13-16ZM-13 16Q0 19 13 16V23Q0 26-13 23Z"/>
      ${mark}
    </g>
    ${skin.id === "aurora" ? `<linearGradient id="${id}-iris" x2="0" y2="1">
      <stop stop-color="#d960ff"/><stop offset=".36" stop-color="#605aff"/>
      <stop offset=".68" stop-color="#01ffe0"/><stop offset="1" stop-color="#ea85ff"/>
    </linearGradient>` : ""}
    </defs>
    <g ${clip}>
      ${skin.id === "aurora" ? `<rect y="${portrait ? 630 : 440}" width="100%" height="570" fill="url(#${id}-iris)" opacity=".57"/>` : ""}
      ${placements.map(([x, y, angle], i) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
        ${i === 1 && FOIL[skin.id] ? FOIL[skin.id] : `<use href="#${id}-band"/>`}</g>`).join("")}
    </g>`;
}

// hose_masks.py の高さ1000pxの正面図で、右ポート、垂れ下がる弧、手前の継ぎ手の順。手持ちの図では継ぎ手が画面外。
const DESK_BANDS = {
  pro: [[447,460,-92], [560,645,1], [153,954,-87]],
  tabletop: [[623,542,-108], [785,657,2], [192,937,-88]],
  stand_stainless: [[441,554,-108], [552,663,1], [161,956,-87]],
  stand_walnut: [[447,549,-108], [561,663,2], [155,954,-87]],
  stand_custom: [[451,550,-108], [567,662,2], [151,953,-87]],
};
const PORTRAIT_BANDS = {
  hold: [[627,690,-21], [668,854,-11], [699,1040,-11]],
  rest: [[703,718,-20], [739,882,-9], [752,1060,0]],
};
function rigLayer(body, width) {
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("viewBox", `0 0 ${width} 1000`);
  if (body.ownerSVGElement) {
    // 自宅はSVG内の座標。viewBoxが台の上下の余白を切り取る前の原寸で重ねる。
    layer.setAttribute("width", width);
    layer.setAttribute("height", 1000);
  } else {
    layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  }
  return layer;
}

export function finishRig(body, model, skin) {
  if (!skin?.moonlight || !body || model === "tabletop") return;
  const { width } = rigProjection(model);
  const layer = rigLayer(body, width);
  layer.dataset.rigSkin = skin.id;
  layer.innerHTML = rigFinish(model, body.src || body.getAttribute("href"), skin);
  body.after(layer);
}

// 吸い口の付け根では他のハンドルスキンと重なるため、右側のホースの曲がりに沿わせる。
const band = {
  pro: "translate(560 639) scale(1.46) rotate(91)",
  tabletop: "translate(785 645) scale(2.1) rotate(91)",
  stand_custom: "translate(565 647) scale(1.5) rotate(90)",
  stand_stainless: "translate(550 647) scale(1.42) rotate(90)",
  stand_walnut: "translate(560 647) scale(1.48) rotate(90)",
};

export function colorHose(body, model, skin, held = false) {
  if (!skin || !body) return;
  // 特注台は限定色もポート・ガラス・ホースが同形。卓上と手持ちで手前の曲がり方だけが異なる。
  const shape = model.startsWith("stand_custom_") ? "stand_custom" : model;
  const url = servedArt(`hose_${held ? "held" : "served"}_${shape}`);
  const { width, px } = rigProjection(shape);
  const bands = DESK_BANDS[shape];
  const id = `hose-color-${++nextId}`;
  const layer = rigLayer(body, width);
  layer.dataset.hoseSkin = skin.id;
  layer.innerHTML = `
    <defs><filter id="${id}" color-interpolation-filters="sRGB">
      ${surfaceColors(skin)}
    </filter></defs>
    <image id="${id}-tube" width="${width}" height="1000" filter="url(#${id})" href="${url}"/>
    ${inlay(id, skin, held ? bands?.slice(0, 2) : bands, 1.66 * px / 20)}
    ${fourShopInlay(skin, band[shape])}`;
  body.after(layer);
}

// 卓上は全台とも hose.py の同じハンドル。10°俯瞰の正射影で、銀軸にかぶせるゴム下端を基点にする。
export function mountDeskMouthpiece(body, model, skin, handleSkin = null, { forExport = false } = {}) {
  if ((!skin && !handleSkin?.desk) || !body) return;
  const { width, tray, px } = rigProjection(model);
  const tilt = Math.PI / 18;
  const along = (14.1 - .18) / Math.hypot(1, .19);
  const x = width / 2 + (along - 9) * px;
  const y = 500 + ((tray / 2 + 3.8) * Math.cos(tilt) + (16.3 + .19 * along) * Math.sin(tilt)) * px;
  const layer = rigLayer(body, width);
  const place = href => {
    // rest は原寸100px/cmで手前に傾けた絵。端点は render-preview.json の connection。
    const img = document.createElementNS(layer.namespaceURI, "image");
    img.setAttribute("width", "288");
    img.setAttribute("height", "760");
    img.setAttribute("transform", `translate(${x} ${y}) rotate(91.89) scale(${px / 100}) translate(-144 -707.83)`);
    img.setAttribute("href", href);
    return img;
  };
  if (skin) {
    layer.dataset.mouthpieceSkin = skin.id;
    const tip = place(skin.rest);
    const clipOriginal = () => {
      // 細い意匠の隙間から旧い吸い口がのぞかないよう、読み込めた時だけ元絵の右下を隠す。
      if (!forExport && !layer.parentNode) return;
      const left = (x + 1.5 * px) / width * 100;
      const top = (y - .8 * px) / 10;
      body.style.clipPath = `polygon(0 0,100% 0,100% ${top}%,${left}% ${top}%,${left}% 100%,0 100%) fill-box`;
    };
    // 写真は全素材の読込成功後にだけ書き出す。画面外のSVGのloadイベントには依存しない。
    if (forExport) clipOriginal();
    else tip.addEventListener("load", clipOriginal, { once: true });
    layer.append(tip);
  }
  // ハンドルスキンはグリップ帯だけのレイヤーを同じ変形で重ねる（マウスピース未装着でも出す）。
  if (handleSkin?.desk) layer.append(place(handleSkin.desk));
  body.after(layer);
}

// craft-pull-hajime と -exhale の原寸座標。銀の継ぎ手の下から黒い輪郭の内側を通す。
const PORTRAIT_TUBE = {
  hold: "M599 647 Q602 637 614 638 L618 646 C642 699 657 752 668 805 C682 870 690 935 702 1000 C713 1067 728 1133 734 1200 H714 C707 1133 693 1067 682 1000 C671 935 662 870 648 805 C637 752 623 699 599 647Z",
  rest: "M674 675 Q677 666 690 666 L694 674 C719 733 734 791 744 850 C755 913 760 977 762 1040 C763 1093 761 1147 761 1200 H741 C742 1147 743 1093 742 1040 C740 977 735 913 724 850 C713 791 699 733 674 675Z",
};

export function portraitHose(image, pose, skin) {
  if (!skin) return null;
  const id = `hose-color-${++nextId}`;
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.setAttribute("viewBox", "0 0 798 1200");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.hoseSkin = skin.id;
  // 黒いゴムの明暗を広げてから色を付ける。フィルタをホース周辺に限り、原画の照りを残す。
  layer.innerHTML = `
    <defs>
      <clipPath id="${id}-clip"><path d="${PORTRAIT_TUBE[pose]}"/></clipPath>
      <filter id="${id}" filterUnits="userSpaceOnUse" x="590" y="630" width="180" height="570" color-interpolation-filters="sRGB">
        <feColorMatrix values="3.4 0 0 0 -.36  3.4 0 0 0 -.36  3.4 0 0 0 -.36  0 0 0 1 0"/>
        ${surfaceColors(skin)}
      </filter>
    </defs>
    <image width="798" height="1200" clip-path="url(#${id}-clip)" filter="url(#${id})"/>
    ${inlay(id, skin, PORTRAIT_BANDS[pose], 1, true)}
    ${fourShopInlay(skin, pose === "hold" ? "translate(640 731) rotate(74) scale(1.65)" : "translate(716 761) rotate(75) scale(1.65)")}`;
  layer.querySelector("image").setAttribute("href", image.src);
  return layer;
}
