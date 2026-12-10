// 光線と波頭。予告・描画・接触が同じ盤面座標と形を使う。
const LASERS = ["twinBeam", "relayBeam", "combBeam", "splitBeam", "latticeBeam"];
const TIDES = ["tide", "springTide", "breakers", "undertow", "stormTide"];

export const isLineWave = kind => LASERS.includes(kind) || TIDES.includes(kind);

export function planLineWave(kind, width, hx, random) {
  const laser = LASERS.indexOf(kind), tide = TIDES.indexOf(kind);
  if (laser < 0 && tide < 0) return null;
  const chapter = 1 + Math.max(laser, tide);
  const halfGap = 66 - chapter * 4;
  const openingX = Math.max(halfGap + 24, Math.min(width - halfGap - 24, hx + (random() * 2 - 1) * (halfGap + 38)));
  const side = laser >= 0 || chapter >= 4 ? "vertical" : chapter === 2 ? "bottom" : "top";
  return { kind, line: laser >= 0 ? "laser" : "tide", side, chapter, halfGap, openingX };
}

function laserShots(plan, width, height) {
  const { chapter, openingX, halfGap } = plan, shots = [];
  const thick = 7 + chapter, hold = .38 + .035 * chapter;
  const count = [1, 2, 3, 2, 2][chapter - 1];
  for (const sign of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = openingX + sign * (halfGap + 18 + i * 54);
      if (x < thick / 2 || x > width - thick / 2) continue;
      const delay = chapter === 2 ? (sign > 0 ? .36 : 0) : i * .18;
      const heightPart = chapter === 4 ? height / 2 : height;
      for (let part = 0; part < (chapter === 4 ? 2 : 1); part++) {
        const top = part === (sign < 0 ? 0 : 1);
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
        y: row * height, w, h: thick, angle: 0, speed: 0, hold, delay: .42 });
    }
  }
  return shots.sort((a, b) => a.delay - b.delay);
}

function tideShots(plan, width, height, speed) {
  const { chapter, openingX, halfGap } = plan, shots = [];
  const count = [1, 2, 2, 2, 3][chapter - 1];
  const amplitude = 11 + 2 * chapter, thick = 8;
  const wavelength = [210, 170, 112, 195, 140][chapter - 1];
  for (let row = 0; row < count; row++) {
    const fromTop = chapter === 2 ? false : chapter >= 4 ? row % 2 === 0 : true;
    const h = 2 * amplitude + thick;
    for (const [left, right] of [[0, openingX - halfGap], [openingX + halfGap, width]]) {
      // 細い短冊がつながった一枚の波頭。同じ短冊を発光する輪郭と当たり判定に使う。
      const cells = [];
      for (let x = left; x < right; x += 5) {
        const phase = (x / wavelength + row * .27) * Math.PI * 2;
        const wave = chapter === 3 ? 2 * Math.abs(Math.sin(phase / 2)) - 1 : Math.sin(phase);
        cells.push({ x: x - left, y: amplitude * (1 + wave), w: Math.min(5, right - x), h: thick });
      }
      shots.push({ type: "tide", cells, x: (left + right) / 2, y: fromTop ? -h / 2 : height + h / 2,
        w: right - left, h, angle: fromTop ? Math.PI / 2 : -Math.PI / 2, speed: speed * .78, delay: row * .45 });
    }
  }
  return shots;
}

export function lineWaveShots(plan, width, height, speed) {
  return plan.line === "laser" ? laserShots(plan, width, height) : tideShots(plan, width, height, speed);
}
