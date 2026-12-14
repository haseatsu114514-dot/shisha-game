// 光線は盤の縁から伸ばし、左右で同じ譜面を折り返す。距離はすべて通路の縁が基準。
// rows は [盤の上からの高さの比率, 通路までの余白px, 拍]。
// columns は [通路からの距離px, 盤に対する長さの比率（負は下から）, 拍]。
const LASERS = {
  gateBeam:    { chapter: 1, rows: [[.36, 54, 0], [.64, 16, 1]] },
  stairBeam:   { chapter: 2, rows: [[.26, 80, 0], [.50, 48, 1], [.74, 16, 2]] },
  harpBeam:    { chapter: 3, rows: [[.16, 16, 0], [.33, 72, 1], [.50, 16, 1], [.67, 72, 2], [.84, 16, 2]] },
  mirrorBeam:  { chapter: 4, rows: [[.17, 64, 0], [.36, 16, 1], [.64, 16, 1], [.83, 64, 0]] },
  irisBeam:    { chapter: 5, rows: [[.12, 16, 0], [.31, 48, 1], [.50, 90, 2], [.69, 48, 1], [.88, 16, 0]] },

  twinBeam:    { chapter: 1, columns: [[24, .84, 0]], relay: true },
  relayBeam:   { chapter: 2, columns: [[18, .74, 1], [84, -.74, 0]], relay: true },
  combBeam:    { chapter: 3, columns: [[20, .65, 2], [68, .96, 1], [116, .65, 0]] },
  splitBeam:   { chapter: 4, columns: [[22, .58, 0], [88, -.58, 0], [22, -.25, 2], [88, .25, 2]] },
  latticeBeam: { chapter: 5, columns: [[24, 1, 2], [102, 1, 0]], rows: [[.28, 18, 1], [.72, 18, 1]] },
};

// 光板は一段ごとに通路側から [発射拍, 幅の比, 高さpx] を並べる。
// 上下から入る場合は、段ごとに向きを交替するか、左右の岸で進行方向を反転する。
const PANELS = {
  splitGate:    { chapter: 1, side: "top",    ranks: [[[1, 1, 20], [0, 3, 11]]] },
  staircase:    { chapter: 1, side: "top",    ranks: [[[2, 4, 11], [1, 3, 14], [0, 2, 17]]] },
  risingPosts:  { chapter: 2, side: "bottom", ranks: [[[0, 1, 26], [2, 1, 44], [0, 1, 26]]], posts: true },
  brickwork:    { chapter: 2, side: "top",    ranks: [[[0, 1, 12], [0, 2, 12], [0, 1, 12]], [[3, 1, 15], [3, 1, 15]]] },
  arrowRanks:   { chapter: 3, side: "top",    ranks: [[[0, 2, 18], [1, 3, 13], [2, 4, 10]], [[3, 2, 18], [4, 3, 13], [5, 4, 10]]] },
  countersteps: { chapter: 3, side: "vertical", ranks: [[[0, 4, 12], [1, 3, 12], [2, 2, 12]], [[3, 2, 12], [2, 3, 12], [1, 4, 12]]] },
  twoGates:     { chapter: 4, side: "vertical", ranks: [[[0, 1, 18], [1, 2, 12]], [[4, 2, 12], [3, 1, 18]]] },
  battens:      { chapter: 4, side: "vertical", ranks: [[[2, 1, 24], [1, 1, 36], [0, 1, 48]]], posts: true, split: true },
  portcullis:   { chapter: 5, side: "vertical", ranks: [[[0, 1, 13], [1, 1, 20], [0, 1, 13]], [[3, 1, 14], [3, 1, 14]], [[5, 1, 15]]] },
  diamondRanks: { chapter: 5, side: "vertical", ranks: [[[1, 1, 15], [0, 2, 15], [1, 1, 15]], [[3, 1, 15], [4, 2, 15], [3, 1, 15]]], split: true },
};

export const isLineWave = kind => Object.hasOwn(LASERS, kind) || Object.hasOwn(PANELS, kind);

export function planLineWave(kind, width, hx, random) {
  if (!isLineWave(kind)) return null;
  const panel = PANELS[kind];
  const { chapter, rows = [], columns = [] } = panel ?? LASERS[kind];
  const halfGap = 66 - chapter * 4;
  // 端へ寄っても片翼を欠かさない。短い方の横桟も46px以上、外の縦線と盤の縁の間も40px以上。
  const margin = halfGap + (panel ? width * .20
    : Math.max(...rows.map(([, inset]) => inset + 46), ...columns.map(([offset]) => offset + 40)));
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() * 2 - 1) * (halfGap + 38)));
  return { kind, line: panel ? "light-bar" : "laser", side: panel?.side ?? "vertical", chapter,
    halfGap, openingX, alternate: random() < .5 };
}

function laserShots(plan, width, height) {
  const { chapter, openingX, halfGap, alternate } = plan, shots = [];
  const { rows = [], columns = [], relay = false } = LASERS[plan.kind];
  const thick = 7 + chapter, hold = .38 + .035 * chapter;
  const lastBeat = Math.max(...rows.map(row => row[2]), ...columns.map(col => col[2]));
  for (const sign of [-1, 1]) {
    const edge = openingX + sign * halfGap;
    // 交互灯と双光柱は片岸ずつ上下逆向きに。それ以外は両岸同時で拍順を反転する。
    const second = relay && ((sign > 0) !== alternate);
    const beam = (x, y, w, h, beat) => {
      const delay = (alternate && !relay ? lastBeat - beat : beat) * .16 + (second ? .24 : 0);
      shots.push({ type: "laser", x, y, w, h, angle: 0, speed: 0, hold, delay });
    };
    for (const [row, inset, beat] of rows) {
      const w = (sign < 0 ? edge : width - edge) - inset;
      beam(sign < 0 ? w / 2 : width - w / 2, row * height, w, thick, beat);
    }
    for (const [offset, length, beat] of columns) {
      const h = height * Math.abs(length);
      const top = (length > 0) !== second;
      beam(edge + sign * offset, top ? h / 2 : height - h / 2, thick, h, beat);
    }
  }
  return shots;
}

function panelShots(plan, width, height, speed) {
  const { kind, openingX, halfGap, alternate, side } = plan;
  const { ranks, split, posts } = PANELS[kind];
  const shots = [];
  for (const [row, tiles] of ranks.entries()) {
    const units = tiles.reduce((sum, [, weight]) => sum + weight, 0);
    for (const sign of [-1, 1]) {
      const edge = openingX + sign * halfGap;
      const unit = (sign < 0 ? edge : width - edge) / units;
      const fromTop = side === "vertical" ? (split ? sign < 0 : row % 2 === 0) !== alternate : side === "top";
      let cursor = edge;
      for (const [beat, weight, h] of tiles) {
        const pitch = unit * weight;
        const w = posts ? Math.min(24, pitch * .65) : pitch - 6;
        shots.push({ type: "light-bar", x: cursor + sign * pitch / 2,
          y: fromTop ? -h / 2 : height + h / 2, w, h, angle: fromTop ? Math.PI / 2 : -Math.PI / 2,
          speed: speed * .78, delay: beat * .16 + ((sign > 0) !== alternate ? .14 : 0) });
        cursor += sign * pitch;
      }
    }
  }
  return shots;
}

export function lineWaveShots(plan, width, height, speed) {
  const shots = plan.line === "laser" ? laserShots(plan, width, height) : panelShots(plan, width, height, speed);
  return shots.sort((a, b) => a.delay - b.delay);
}
