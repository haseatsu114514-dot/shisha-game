// 蒸らしの被弾は既存の蒸らしスコアにだけ反映する。ここでは盤面上の危険だけを追加する。
export const RUNAWAY_TUNING = Object.freeze({ minHeat: .045, maxHeat: .09, leafDamage: 1 });
export const runawayDesign = () => {
  const value = new URLSearchParams(globalThis.location?.search || "").get("runawayDesign");
  return ["a", "b", "c", "d", "e", "f"].includes(value) ? value : "a";
};

/** 虹を除き、良い色（白金→緑）の外側（虹から遠い側）から順に変える（2026-12-07 オーナー決定）。 */
export function chooseRunawayCells(hits, count, rainbow, platinum = [], green = []) {
  const n = Math.min(count, Math.max(0, Math.floor(Number(hits) || 0)));
  if (!n) return [];
  const middle = rainbow ? (rainbow[0] + rainbow[1]) * count / 2 : count / 2;
  const isRainbow = i => !!rainbow && (i + .5) / count >= rainbow[0] && (i + .5) / count < rainbow[1];
  const isPlatinum = i => platinum.some(([from, to]) => (i + .5) / count >= from && (i + .5) / count < to);
  const isGreen = i => green.some(([from, to]) => (i + .5) / count >= from && (i + .5) / count < to);
  const tier = i => isPlatinum(i) ? 0 : isGreen(i) ? 1 : 2;
  return Array.from({ length: count }, (_, i) => i).filter(i => !isRainbow(i))
    .sort((a, b) => tier(a) - tier(b)
      || Math.abs(b + .5 - middle) - Math.abs(a + .5 - middle) || a - b).slice(0, n);
}

/** 左右の温度変化は固定値の通常吸引を使わず、毎回独立して抽選する。 */
export function runawayHeat(at, roll = Math.random()) {
  const magnitude = RUNAWAY_TUNING.minHeat + Math.max(0, Math.min(1, roll))
    * (RUNAWAY_TUNING.maxHeat - RUNAWAY_TUNING.minHeat);
  return at >= .5 ? magnitude : -magnitude;
}

const HAZARD_DEFS = `<defs><pattern id="runaway-hazard" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f5c518"/><rect width="5" height="10" fill="#141414"/></pattern></defs>`;

export function runawaySectors(cells, count, sector, point, radius, design = "a") {
  const symbol = design === "b" ? "✕" : design === "c" ? "⚡" : design === "f" ? "⚠" : design === "d" || design === "e" ? "" : "!";
  const body = cells.map((i, order) => {
    const from = i / count, to = (i + 1) / count;
    const [x, y] = point((from + to) / 2, radius);
    return `<g class="pull-runaway-cell" data-cell="${i}" style="--runaway-order:${order}">
      <path class="runaway-fill" d="${sector(from, to)}"/>
      <path class="runaway-border" d="${sector(from, to)}"/>
      <text class="runaway-symbol" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${symbol}</text>
    </g>`;
  }).join("");
  return design === "d" ? HAZARD_DEFS + body : body;
}
