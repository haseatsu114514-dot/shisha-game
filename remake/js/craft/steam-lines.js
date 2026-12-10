// 直線レーザーと、上下の辺から一定速で入る光の板。光る面と当たり判定は同じ矩形。
const LASERS = ["twinBeam", "relayBeam", "combBeam", "splitBeam", "latticeBeam"];
const CROSSBARS = ["gateBeam", "stairBeam", "harpBeam", "mirrorBeam", "irisBeam"];

// 一段が左右一対の光板。各数字は通路側から順に数えた発射拍、null は空ける区画。
// 上下から交互に入る段と、左右が逆方向から入る段を別の図案にする。
const PANELS = {
  splitGate:    { chapter: 1, side: "top",    ranks: [[0]] },
  staircase:    { chapter: 1, side: "top",    ranks: [[2, 1, 0]] },
  risingPosts:  { chapter: 2, side: "bottom", ranks: [[0, null, 0], [null, 3, null]], tall: true },
  brickwork:    { chapter: 2, side: "top",    ranks: [[0, 0], [3, 3, 3]] },
  arrowRanks:   { chapter: 3, side: "top",    ranks: [[0, 1, 2], [3, 4, 5]] },
  countersteps: { chapter: 3, side: "vertical", ranks: [[0, 1, 2], [4, 3, 2]] },
  twoGates:     { chapter: 4, side: "vertical", ranks: [[0], [3]] },
  battens:      { chapter: 4, side: "vertical", ranks: [[0, null, 0], [null, 3, null]], split: true, tall: true },
  portcullis:   { chapter: 5, side: "vertical", ranks: [[0, 0, 0], [2, 2], [4]] },
  diamondRanks: { chapter: 5, side: "vertical", ranks: [[2, 1, 0], [3, 4, 5]], split: true },
};

export const isLineWave = kind => LASERS.includes(kind) || CROSSBARS.includes(kind) || Object.hasOwn(PANELS, kind);

export function planLineWave(kind, width, hx, random) {
  if (!isLineWave(kind)) return null;
  const panel = PANELS[kind];
  const chapter = panel?.chapter ?? 1 + Math.max(LASERS.indexOf(kind), CROSSBARS.indexOf(kind));
  const halfGap = 66 - chapter * 4;
  const margin = halfGap + (panel ? width * .20 : 24);
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() * 2 - 1) * (halfGap + 38)));
  return { kind, line: panel ? "light-bar" : "laser", side: panel?.side ?? "vertical", chapter,
    halfGap, openingX, alternate: random() < .5, crossbars: CROSSBARS.includes(kind) };
}

const BAR_ROWS = [[.46], [.27,.50,.73], [.21,.35,.49,.63,.77], [.16,.37,.63,.84], [.12,.31,.50,.69,.88]];

function crossbarShots(plan, width, height) {
  const { chapter, openingX, halfGap, alternate } = plan, shots = [];
  const rows = BAR_ROWS[chapter - 1];
  for (const sign of [-1, 1]) for (const [i, row] of rows.entries()) {
    const edge = openingX + sign * (halfGap + (chapter === 3 && i % 2 ? 45 : 16));
    const w = sign < 0 ? edge : width - edge;
    if (w < 46) continue;
    const mirrored = (sign > 0 && chapter !== 3) !== alternate;
    const delay = (chapter === 5 ? Math.min(i, rows.length - 1 - i) : i) * .14
      + (sign > 0 && chapter <= 2 ? .18 : 0);
    shots.push({ type: "laser", x: sign < 0 ? w / 2 : width - w / 2,
      y: (mirrored ? 1 - row : row) * height, w, h: 7 + chapter, speed: 0, angle: 0, hold: .38 + .035 * chapter, delay });
  }
  return shots.sort((a,b) => a.delay - b.delay);
}

function laserShots(plan, width, height) {
  const { chapter, openingX, halfGap, alternate } = plan, shots = [];
  const thick = 7 + chapter, hold = .38 + .035 * chapter;
  const count = [1, 2, 3, 2, 2][chapter - 1];
  for (const sign of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = openingX + sign * (halfGap + 18 + i * 54);
      if (x < thick / 2 || x > width - thick / 2) continue;
      let delay = i * .18;
      if (chapter === 1 && alternate) delay = sign > 0 ? .24 : 0;
      if (chapter === 2) delay = (sign > 0) !== alternate ? .36 : 0;
      if (chapter === 3 && alternate) delay = (count - 1 - i) * .18;
      if (chapter === 5 && alternate) delay += .42;
      const heightPart = chapter === 4 ? height / 2 : height;
      for (let part = 0; part < (chapter === 4 ? 2 : 1); part++) {
        const top = (part === (sign < 0 ? 0 : 1)) !== alternate;
        const y = chapter === 4 ? (top ? .25 : .75) * height : height / 2;
        shots.push({ type: "laser", x, y, w: thick, h: heightPart, angle: 0, speed: 0, hold, delay: delay + part * .38 });
      }
    }
    if (chapter === 5) {
      // 横の桟は縦の通り道の手前で止まる。格子が点いても中央を通過できる。
      const edge = openingX + sign * (halfGap + 16);
      const w = sign < 0 ? edge : width - edge;
      if (w < 46) continue;
      for (const row of [.30, .70]) shots.push({ type: "laser", x: sign < 0 ? w / 2 : width - w / 2,
        y: row * height, w, h: thick, angle: 0, speed: 0, hold, delay: alternate ? 0 : .42 });
    }
  }
  return shots.sort((a, b) => a.delay - b.delay);
}

function panelShots(plan, width, height, speed) {
  const { kind, openingX, halfGap, alternate, side } = plan;
  const { ranks, split, tall } = PANELS[kind];
  const shots = [], h = tall ? 30 : 10 + plan.chapter;
  for (const [row, beats] of ranks.entries()) {
    for (const sign of [-1, 1]) {
      const innerEdge = openingX + sign * halfGap;
      const span = sign < 0 ? innerEdge : width - innerEdge;
      const pitch = span / beats.length;
      const fromTop = side === "vertical" ? (split ? sign < 0 : row % 2 === 0) !== alternate : side === "top";
      for (const [tile, beat] of beats.entries()) {
        if (beat == null) continue;
        const w = tall ? Math.min(24, pitch * .65) : pitch - 6;
        shots.push({ type: "light-bar", x: innerEdge + sign * pitch * (tile + .5),
          y: fromTop ? -h / 2 : height + h / 2, w, h, angle: fromTop ? Math.PI / 2 : -Math.PI / 2,
          speed: speed * .78, delay: beat * .16 + ((sign > 0) !== alternate ? .14 : 0) });
      }
    }
  }
  return shots.sort((a, b) => a.delay - b.delay);
}

export function lineWaveShots(plan, width, height, speed) {
  if (plan.crossbars) return crossbarShots(plan, width, height);
  return plan.line === "laser" ? laserShots(plan, width, height) : panelShots(plan, width, height, speed);
}
