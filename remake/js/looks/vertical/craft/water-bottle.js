// water.py と同じ 540×800 座標。half はボトルの中心から内壁までの幅と高さ [半径, y]。
// 口金の穴から順に胴、内底をなぞる。透明なガラスの厚みと台座を水の外に残す。
import { CUSTOM_STANDS } from "../../../core/rules.js";
import { rigCrest, rigGradients } from "../rig-preview.js";
const profiles = {
  pro: {
    // 銀台は肉厚の底と黒い飾り帯の上で水が止まる。
    mouth: 63, radius: 80, top: 237, visibleBase: 630,
    half: [[52,72], [52,186], [55,229], [57,252], [61,271], [69,289], [80,307], [102,332],
      [119,353], [130,370], [137,388], [141,408], [143,432], [145,477], [147,502], [151,522],
      [156,537], [163,552], [171,566], [179,576], [187,588], [191,596], [177,604], [136,618],
      [81,628], [30,632]],
  },
  tabletop: {
    // しずく形の青瓶。ひねり溝の内側をたどり、底は高台の上で丸く閉じる。
    mouth: 360, radius: 93, top: 401,
    half: [[56,370], [56,405], [68,411], [75,416], [77,430], [85,443], [98,456],
      [113,470], [131,488], [148,510], [157,526], [166,550], [168,570], [163,595],
      [156,610], [146,620], [134,630], [121,638], [109,644], [93,648], [67,652],
      [45,654], [27,655]],
  },
  stand_stainless: {
    mouth: 76, radius: 97, top: 240,
    half: [[59,87], [59,130], [68,150], [74,201], [100,255], [200,362], [230,418],
      [235,483], [232,527], [207,572], [161,608], [148,631], [131,645], [107,652], [79,657], [36,661]],
  },
  stand_walnut: {
    mouth: 112, radius: 95, top: 296,
    half: [[58,123], [58,165], [77,190], [77,246], [95,340], [120,388],
      [157,433], [205,482], [227,520], [240,553], [235,576], [214,607], [184,630], [136,650], [44,661]],
  },
  stand_custom: {
    mouth: 168, radius: 89, top: 296,
    half: [[55,178], [55,219], [70,252], [73,281], [87,330], [105,360], [139,397], [182,426],
      [214,456], [229,482], [239,529], [235,553], [221,574], [184,606], [172,630], [156,643], [106,655], [42,661]],
  },
};

export function waterBottle(model) {
  // 特注台の限定色と台スキンは同じ内壁・口金を使う。
  const profile = profiles[model?.startsWith("stand_custom_") ? "stand_custom" : model];
  if (!profile) return null;
  const { half, mouth, radius, top, visibleBase = 655 } = profile;
  const left = half.map(([r, y]) => `${270 - r} ${y}`);
  const right = half.map(([r, y]) => `${270 + r} ${y}`).reverse();
  // 内壁は口の下端から。水が届く内側の縁と、流れ落ちる口金の外端を区別する。
  return {
    inner: "M" + [...left, ...right].join(" L") + "Z",
    half, top, base: half.at(-1)[1], visibleBase, rim: half[0][1], spill: [270 + radius, mouth],
    pivot: [270, (mouth + half.at(-1)[1]) / 2],
  };
}

// 月食の円弧は口金と上の目安線の間に収める。水面と判定線はこの上に描く。
export function waterBottleFinish(id, { half, visibleBase }, skin, guide) {
  if (!skin) return "";
  const collar = half[1][1]; // 口金の下端
  // 原寸の高さ110に上下20ずつ空け、卓上台でも縦横比を保つ。
  const scale = Math.min(.92, (guide - collar - 40) / 110);
  const center = guide - 20 - 55 * scale;
  return `<defs>${rigGradients(id, skin)}</defs>
  <g class="vtc-w-skin" data-skin="${skin.id}">
    <g transform="translate(270 ${collar})">
      <path d="M-240 0Q0 18 240 0V540H-240Z" fill="url(#${id}-glass)" opacity=".66"/>
      <path d="M-89 4Q0 16 89 4" stroke="url(#${id}-gold)" stroke-width="3" fill="none"/>
    </g>
    <g transform="translate(270 ${center}) scale(${scale}) translate(0 -106)">
      ${rigCrest(id, skin)}
    </g>
    <g transform="translate(270 ${visibleBase})" fill="none" stroke="url(#${id}-gold)">
      <path stroke-width="4" d="M-245-62Q0 4 245-62"/>
      <path stroke-width="1.6" d="M-245-74Q0-8 245-74"/>
    </g>
  </g>`;
}
