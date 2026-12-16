// 通路の片側だけを定義し、同じ拍の左右を必ず一緒に出す。光線はすべて上端から。
// [通路の縁からの距離px, 発射拍, 下端に届くまでの時間の係数]
const LASERS = {
  gateBeam:    { chapter: 1, columns: [[22, 0, .42], [82, 1, .76]] },
  twinBeam:    { chapter: 1, columns: [[24, 2, .84], [104, 0, .84]] },
  stairBeam:   { chapter: 2, columns: [[20, 0, .74], [68, 1, .54], [116, 2, .34]] },
  relayBeam:   { chapter: 2, columns: [[20, 1, .48], [72, 0, .88], [124, 2, .48]] },
  harpBeam:    { chapter: 3, columns: [[20, 0, .36], [62, 1, .54], [104, 2, .72], [146, 3, .90]] },
  combBeam:    { chapter: 3, columns: [[22, 1, .92], [74, 0, .46], [126, 1, .92]] },
  mirrorBeam:  { chapter: 4, columns: [[18, 0, .84], [60, 2, .56], [102, 2, .56], [144, 0, .84]] },
  splitBeam:   { chapter: 4, columns: [[26, 0, .62], [110, 2, .96]] },
  irisBeam:    { chapter: 5, columns: [[22, 2, .38], [74, 1, .78], [126, 0, .38]] },
  latticeBeam: { chapter: 5, columns: [[20, 0, 1], [62, 2, .60], [104, 0, 1], [146, 2, .60]] },
};

// 光板も通路からの距離を固定する。端に寄ったときも一方だけを長く引き伸ばさない。
// [通路の縁からの距離px, 発射拍, 高さpx（個別指定時）]。移動する列の段差は発射拍で作る。
const PANELS = {
  splitGate:    { chapter: 1, w: 18, h: 18, gems: [[16, 0], [42, 1], [68, 2], [94, 1], [120, 0]] },
  staircase:    { chapter: 1, w: 24, h: 14, gems: [[18, 0], [50, 1], [82, 2], [114, 3]] },
  risingPosts:  { chapter: 2, w: 16, h: 20, gems: [[22, 0], [64, 1, 34], [106, 0]] },
  brickwork:    { chapter: 2, w: 28, h: 14, gems: [[20, 0], [60, 0], [100, 0], [40, 1], [80, 1], [60, 2]] },
  arrowRanks:   { chapter: 3, w: 20, h: 16, gems: [[20, 1], [54, 0], [88, 1], [20, 4], [54, 3], [88, 4]] },
  countersteps: { chapter: 3, w: 24, h: 14, gems: [[22, 0], [58, 1], [94, 2], [130, 3], [94, 4], [58, 5]] },
  twoGates:     { chapter: 4, w: 18, h: 20, gems: [[16, 0], [46, 1], [76, 2], [106, 3], [46, 3], [76, 4]] },
  battens:      { chapter: 4, w: 14, h: 18, gems: [[22, 0], [58, 1, 26], [94, 2, 34], [130, 3, 42]] },
  portcullis:   { chapter: 5, w: 18, h: 18, gems: [[16, 2], [46, 1], [76, 3], [106, 1], [136, 2], [76, 0]] },
  diamondRanks: { chapter: 5, w: 16, h: 16, gems: [[76, 0], [36, 1], [116, 1], [36, 2], [116, 2], [76, 4]] },
};

export const isLineWave = kind => Object.hasOwn(LASERS, kind) || Object.hasOwn(PANELS, kind);

export function planLineWave(kind, width, hx, random) {
  if (!isLineWave(kind)) return null;
  const panel = PANELS[kind];
  const { chapter, gems, columns } = panel ?? LASERS[kind];
  const halfGap = 66 - chapter * 4;
  // 左右の図形が欠けず、縦線と外縁との間にも避ける場所が残るようにする。
  const margin = halfGap + Math.max(...(gems ?? columns).map(([offset]) => offset)) + (panel ? 20 : 40);
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() * 2 - 1) * (halfGap + 38)));
  return { kind, line: panel ? "light-bar" : "laser", side: "top", chapter,
    halfGap, openingX, alternate: random() < .5 };
}

export function lineWaveShots(plan, width, height, speed) {
  const { kind, chapter, openingX, halfGap, alternate } = plan;
  const panel = PANELS[kind];
  const parts = panel ? panel.gems : LASERS[kind].columns;
  // 変奏は左右を一緒に反転し、いずれも最初の一対が0拍目に来る。
  const lastBeat = Math.max(...parts.map(part => part[1]));
  const shots = [];
  for (const [offset, beat, size] of parts) {
    const delay = (alternate ? lastBeat - beat : beat) * .16;
    const h = panel ? size ?? panel.h : height;
    // 長短の違いは到達するまでの時間で表す。総時間を保ち、最後の0.25秒で上端から光を切る。
    const shape = panel
      ? { type: "light-bar", y: -h / 2, w: panel.w, h, angle: Math.PI / 2, speed: speed * .78 }
      : { type: "laser", y: h / 2, w: 7 + chapter, h, angle: 0, speed: 0,
        grow: .22 + .26 * size, hold: .29 + .035 * chapter, drain: .25 };
    for (const sign of [-1, 1]) {
      const shot = { ...shape, x: openingX + sign * (halfGap + offset), delay };
      if (panel) shot.path = { sign, gate: (150 - offset) * .84 };
      shots.push(shot);
    }
  }
  return shots.sort((a, b) => a.delay - b.delay);
}
