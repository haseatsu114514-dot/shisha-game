// 光線と波頭。予告・描画・接触が同じ盤面座標と形を使う。
import { buildTideWing } from "./steam-tides.js";

const LASERS = ["twinBeam", "relayBeam", "combBeam", "splitBeam", "latticeBeam"];
const TIDES = ["tide", "springTide", "breakers", "undertow", "stormTide"];
const CROSSBARS = ["gateBeam", "stairBeam", "harpBeam", "mirrorBeam", "irisBeam"];
const SWELLS = ["ripplePair", "terraceTide", "sawTide", "braidTide", "echoTide"];

export const isLineWave = kind => LASERS.includes(kind) || TIDES.includes(kind) || CROSSBARS.includes(kind) || SWELLS.includes(kind);

export function planLineWave(kind, width, hx, random) {
  const bars = CROSSBARS.indexOf(kind), swell = SWELLS.indexOf(kind);
  const laser = Math.max(LASERS.indexOf(kind), bars), tide = Math.max(TIDES.indexOf(kind), swell);
  if (laser < 0 && tide < 0) return null;
  const chapter = 1 + Math.max(laser, tide);
  const halfGap = 66 - chapter * 4;
  const margin = halfGap + (laser >= 0 ? 24 : width * .20);
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() * 2 - 1) * (halfGap + 38)));
  const alternate = random() < .5;
  const fromBottom = chapter === 2 || (chapter >= 3 && alternate);
  const opposing = swell >= 0 ? chapter === 4 : chapter >= 4;
  const side = laser >= 0 || opposing ? "vertical" : fromBottom ? "bottom" : "top";
  return { kind, line: laser >= 0 ? "laser" : "tide", side, chapter, halfGap, openingX, alternate,
    crossbars: bars >= 0, swell: swell >= 0 };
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

function tideShots(plan, width, height, speed) {
  const { chapter, openingX, halfGap, alternate } = plan, shots = [];
  const count = plan.swell ? [2,2,2,2,3][chapter - 1] : [1,2,2,2,3][chapter - 1];
  const velocity = speed * .78;
  for (let row = 0; row < count; row++) {
    const fromTop = plan.side === "vertical" ? (row % 2 === 0) !== alternate : plan.side === "top";
    for (const left of [true, false]) {
      const w = left ? openingX - halfGap : width - openingX - halfGap;
      const wing = buildTideWing(plan, w, height, fromTop, left, row, velocity);
      shots.push({ type: "tide", wing, cells: wing.cells, x: left ? w / 2 : width - w / 2,
        y: fromTop ? -wing.h / 2 : height + wing.h / 2, w, h: wing.h,
        angle: fromTop ? Math.PI / 2 : -Math.PI / 2, speed: velocity, delay: row * (plan.swell ? .32 : .45) });
    }
  }
  return shots;
}

export function lineWaveShots(plan, width, height, speed) {
  if (plan.crossbars) return crossbarShots(plan, width, height);
  return plan.line === "laser" ? laserShots(plan, width, height) : tideShots(plan, width, height, speed);
}
