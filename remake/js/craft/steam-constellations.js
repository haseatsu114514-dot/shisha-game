// 星を置くマスだけを列挙した5列の図案。片側の形を反転して両岸に並べる。
const FIGURES = {
  drop:      ["top",    "..#../.#.#./#...#/#...#/.###."],
  sprout:    ["bottom", "#...#/##.##/.#.#./..#../..#.."],
  pinwheel:  ["both",   ".##.#/..#.#/#####/#.#../#.##."],
  lantern:   ["bottom", "..#../.###./#...#/.###./..#.."],
  kite:      ["top",    "..#../.#.#./#...#/.#.#./..#../...#."],
  swallow:   ["both",   "#...#/.#.#./..#../.###./#...#"],
  shell:     ["top",    ".###./#.#.#/#...#/.#.#./..#.."],
  comet:     ["both",   "...##/..#.#/.#.#./###../##..."],
  arrowhead: ["bottom", "..#../.###./#.#.#/..#../..#.."],
  snowflake: ["top",    "#.#.#/.###./#####/.###./#.#.#"],
  vine:      ["bottom", "...##/..#../.##../..#../##..."],
  sunburst:  ["both",   "..#../#.#.#/.###./##.##/.###./#.#.#/..#.."],
  crescent:  ["bottom", "..###/.#.../#..../#..../.#.../..###"],
  hourglass: ["top",    "#####/.#.#./..#../.#.#./#####"],
  butterfly: ["both",   "##.##/#.#.#/.###./#.#.#/.#.#."],
};

export function planConstellation(kind, width, hx, random) {
  if (!Object.hasOwn(FIGURES, kind)) return null;
  const [side, mask] = FIGURES[kind];
  const halfGap = side === "both" ? 52 : 64;
  // 縦画面でも隣の珠の芯が重ならず、外端の珠まで盤内に収める。
  const spacing = Math.min(24, width * .04);
  const margin = halfGap + 30 + 4 * spacing;
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() - .5) * 96));
  return { kind, constellation: mask, side: side === "both" ? "vertical" : side, openingX, halfGap, spacing };
}

export function constellationShots(plan, width, height, speed) {
  const rows = plan.constellation.split("/"), spacing = plan.spacing, shots = [];
  for (const sign of [-1, 1]) {
    const up = plan.side === "bottom" || (plan.side === "vertical" && sign > 0);
    const edge = up ? height + 16 : -16;
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < rows[row].length; col++) {
        if (rows[row][col] !== "#") continue;
        shots.push({ type: col === 2 || row === 0 ? "spark" : "orb",
          x: plan.openingX + sign * (plan.halfGap + 30 + spacing * col),
          y: up ? edge + row * spacing : edge - (rows.length - 1 - row) * spacing,
          angle: up ? -Math.PI / 2 : Math.PI / 2, speed: speed * .86, drift: (up ? 1 : -1) * sign * 9, delay: 0 });
      }
    }
  }
  return shots;
}
