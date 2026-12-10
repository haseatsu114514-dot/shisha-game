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
  const margin = halfGap + 80;
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() - .5) * 96));
  return { kind, constellation: mask, side: side === "both" ? "vertical" : side, openingX, halfGap };
}

export function constellationShots(plan, width, height, speed) {
  const rows = plan.constellation.split("/"), spacing = Math.min(14, width / 45), shots = [];
  for (const sign of [-1, 1]) {
    const up = plan.side === "bottom" || (plan.side === "vertical" && sign > 0);
    const edge = up ? height + 16 : -16;
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < rows[row].length; col++) {
        if (rows[row][col] !== "#") continue;
        shots.push({ type: (row + col) % 3 ? "orb" : "spark",
          x: plan.openingX + sign * (plan.halfGap + 18 + spacing * col),
          y: up ? edge + row * spacing : edge - (rows.length - 1 - row) * spacing,
          angle: up ? -Math.PI / 2 : Math.PI / 2, speed: speed * .86, delay: sign < 0 ? 0 : .18 });
      }
    }
  }
  return shots;
}
