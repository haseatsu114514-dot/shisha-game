import { imgFileUrl } from "../core/img-file.js";
import { BOND_MOUTHPIECES, MOUTHPIECES, TOOL_SKINS } from "../core/tool-skins.js";

// 一台勝負の原画（612×714）。トングは指元・歯の付け根・先端、吸い口は唇・継ぎ目・外径。
// ホースは手の下の口金から画面端までの中心線。指と金具は原画をそのまま残す。
const poses = {
  naru: {
    color: "gold", diameter: 20,
    jaws: [[254,607,375,636,442,662], [259,638,352,676,417,693]],
    hold: [[359,244,378,272,21], "M479 462C513 543 524 623 504 704", [497,510,-17]],
    rest: [[384,290,400,318,21], "M496 520C521 581 523 643 511 704", [508,557,-15]],
  },
  ageha: {
    color: "peach", diameter: 21,
    jaws: [[262,600,379,640,432,661], [259,623,343,671,393,694]],
    hold: [[359,286,381,321,16], "M472 487C495 555 508 624 494 692", [484,528,-15]],
    rest: [[396,308,420,344,16], "M506 520C522 577 534 635 522 692", [515,554,-13]],
  },
  minto: {
    color: "mint", diameter: 20,
    jaws: [[243,629,322,648,387,666], [243,652,316,679,375,695]],
    hold: [[361,289,383,325,18], "M478 520C492 582 495 644 497 706", [485,557,-9]],
    rest: [[430,315,450,355,19], "M540 558C551 608 566 657 567 707", [547,588,-13]],
  },
  adam: {
    color: "ruby", diameter: 22,
    jaws: [[225,619,334,645,398,666], [223,638,308,676,377,694]],
    hold: [[361,233,382,266,19], "M487 462C517 543 529 624 535 705", [503,511,-16]],
    rest: [[399,242,419,277,20], "M518 478C546 554 556 629 562 705", [533,523,-16]],
  },
  dr_charcoal: {
    color: "aurora", diameter: 18,
    jaws: [[280,608,390,647,450,674], [284,633,365,671,423,700]],
    hold: [[361,245,379,276,18], "M467 450C498 528 521 605 521 683", [485,497,-19]],
    rest: [[394,260,413,294,18], "M500 485C516 551 524 617 528 683", [509,525,-11]],
  },
};

const degrees = (y, x) => Math.atan2(y, x) * 180 / Math.PI;

function tongsArt(skin, jaws) {
  const src = imgFileUrl(`tongs/jaws/${skin.id}.webp`);
  // 本編の片腕は512×128、柄の左端が24、歯先が488。原画の曲がりに合わせて二分する。
  function part(x, y, u, v, start, span, flip) {
    const angle = degrees(v - y, u - x);
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(1 ${flip})">
      <svg y="-26" width="${Math.hypot(u - x, v - y) + .5}" height="52"
           viewBox="${start} 0 ${span} 128" preserveAspectRatio="none" overflow="hidden">
        <image href="${src}" width="512" height="128"/>
      </svg></g>`;
  }
  return jaws.map(([x,y,m,n,u,v], i) => {
    const flip = i ? -1 : 1;
    // 原画の波歯の縁を残し、銀面に同じ色の反射を載せる。
    const blade = `<path d="M${m} ${n} L${u - 7} ${v - 2}" stroke="${skin.dark}" opacity=".66" stroke-width="14" stroke-linecap="round"/>`;
    return blade + part(x,y,m,n,24,300,flip) + part(m,n,u,v,324,164,flip);
  }).join("");
}

// 本編のホースの記章を小さな口金に合わせて描く。柚葉は本編同様、無地。
const marks = {
  gold: '<circle r="7"/><circle r="4" fill="#221d30"/><circle r="2.4" fill="#19aeff"/>',
  peach: '<path fill="#fff2ec" d="M0 1Q-9 1-8-8Q-1-7 0 0Q1-7 8-8Q9 1 0 1M0 1Q-10 0-6 8Q-1 8 0 1Q10 0 6 8Q1 8 0 1"/>',
  ruby: '<path d="M0-10L7 0 0 10-7 0Z"/><path fill="#ef164b" d="M0-7L4 0 0 7-4 0Z"/><path fill="#ffd0d8" d="M0-7L-4 0H0Z"/>',
  aurora: '<path d="M-5 10Q-6-2 6-10L2-3L6-4L1 2L5 1Z"/>',
};

function pullArt(skin, diameter, [[x,y,u,v,width], path, [cx,cy,angle]], src) {
  // side/rest は縦760px。差し込みゴムより上だけを見せ、銀のハンドルと手元は隠さない。
  const length = Math.hypot(u - x, v - y);
  const mark = marks[skin.id];
  const metal = skin.id === "aurora" ? skin.light : "#ffda76";
  return `<g transform="translate(${x} ${y}) rotate(${degrees(x - u, v - y)})">
    <svg x="${-width}" width="${width * 2}" height="${length + 1}" viewBox="0 46 288 346" preserveAspectRatio="none" overflow="hidden">
      <image href="${src}" width="288" height="760"/>
    </svg></g>
    <g fill="none" stroke-width="${diameter - 4}" opacity=".8">
      <path d="${path}" stroke="${skin.dark}"/>
      <path d="${path}" stroke="${skin.base}" stroke-width="${diameter - 9}"/>
      <path d="${path}" stroke="${skin.light}" stroke-width="4" opacity=".63" transform="translate(-1)"/>
      <path d="${path}" stroke="${skin.dark}" stroke-dasharray="1 5" opacity=".5"/>
    </g>
    ${mark ? `<g transform="translate(${cx} ${cy}) rotate(${angle}) scale(${diameter / 20})" fill="${metal}">
      <rect x="-9" y="-16" width="18" height="32" fill="${skin.id === "peach" ? skin.dark : "#211b30"}"/>
      <path d="M-9-16Q0-14 9-16V-12Q0-10-9-12ZM-9 11Q0 13 9 11V15Q0 17-9 15Z"/>
      ${mark}
    </g>` : ""}`;
}

export function rivalTools(id) {
  if (!Object.hasOwn(poses, id)) return null;
  const pose = poses[id];
  const skin = TOOL_SKINS[pose.color];
  const mouthpiece = BOND_MOUTHPIECES[id]?.[0] ?? MOUTHPIECES.cryo;
  function decorate(root, step) {
    if (!root.dataset.character && !root.querySelector("img.hold")) return;
    const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    layer.setAttribute("viewBox", "0 0 612 714");
    layer.setAttribute("preserveAspectRatio", "xMidYMax meet");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    if (step === "heat") {
      layer.dataset.skin = skin.id;
      layer.innerHTML = tongsArt(skin, pose.jaws);
    } else if (step === "pull") {
      layer.dataset.hoseSkin = skin.id;
      layer.dataset.mouthpieceSkin = mouthpiece.id;
      layer.innerHTML = `<g class="hold">${pullArt(skin, pose.diameter, pose.hold, mouthpiece.side)}</g>
        <g class="rest">${pullArt(skin, pose.diameter, pose.rest, mouthpiece.rest)}</g>`;
    } else return;
    root.append(layer);
  }
  return { tongs: skin, hose: skin, mouthpiece, decorate };
}
