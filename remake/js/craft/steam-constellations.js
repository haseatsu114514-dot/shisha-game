// 星座は片岸の単位円（y は進行方向）に描き、反対側へ映す。
// 丸い珠が輪郭を運び、一拍遅れて速い星が追いつく。形は盤の中ほどで完成する。
const TAU = Math.PI * 2;
const polar = (turn, r) => [r * Math.cos(TAU * turn), r * Math.sin(TAU * turn)];
const series = (n, point) => Array.from({ length: n }, (_, i) => point(i, i / n));
const mirror = points => points.flatMap(([x, y]) => [[x, y], [-x, y]]);
const arc = (n, r, start = 0, span = 1) => series(n, (_, t) => polar(start + span * t, r));
const rays = (n, lengths, twist = 0) => series(n, (_, t) =>
  lengths.map((r, i) => polar(t + twist * i, r))).flat();

const FIGURES = {
  drop: {
    side: "top",
    rim: series(12, (_, t) => {
      const [x, y] = polar(t, 1);
      return [x * (.65 - .27 * y), y];
    }),
    stars: [[0, -.38], [0, .12], [0, .57]],
  },
  sprout: {
    side: "bottom",
    rim: mirror([[.22, .1], [.51, .51], [.89, .69], [.79, .28], [.57, -.02]]),
    stars: [[0, -.89], [0, -.48], [0, -.1]],
  },
  pinwheel: { side: "vertical", rim: rays(4, [.55, .79, 1], .07), stars: arc(4, .32, 1 / 8) },
  lantern: {
    side: "bottom",
    rim: series(12, (_, t) => {
      const [x, y] = polar(t, .74);
      return [x, y * .88];
    }),
    stars: [[0, -.99], [0, -.27], [0, .17], [0, .99]],
  },
  kite: {
    side: "top",
    rim: [[0, 1], ...mirror([[.31, .68], [.62, .36], [.41, .02], [.2, -.32]])],
    stars: [[0, .37], [0, -.64], [.26, -.96]],
  },
  swallow: {
    side: "vertical",
    rim: mirror([[.24, .37], [.58, .61], [.94, .72], [.75, .28], [.46, .01], [.26, -.63]]),
    stars: [[0, .71], [0, .07], [0, -.31]],
  },
  shell: {
    side: "top",
    rim: series(14, (_, t) => polar(t * 1.28, .38 + .65 * t)),
    stars: [[0, 0], [-.46, .72], [-.84, .53]],
  },
  comet: {
    side: "vertical",
    rim: arc(8, .5).map(([x, y]) => [x, y + .45]),
    stars: [[0, .45], ...mirror([[.26, -.37], [.39, -.83]]), [0, -.68]],
  },
  arrowhead: {
    side: "bottom",
    rim: [[0, 1], ...mirror([[.23, .69], [.47, .38], [.72, .07], [.95, -.24], [.52, -.12]])],
    stars: [[0, .31], [0, -.1], [0, -.51], [0, -.92]],
  },
  snowflake: { side: "top", rim: rays(6, [.64, 1]), stars: arc(6, .37, 1 / 12) },
  vine: {
    side: "bottom",
    rim: series(9, (i) => [.44 * Math.sin(i * Math.PI / 4), i / 4 - 1]),
    stars: [[-.32, -.73], [.88, -.52], [.47, .08], [-.88, .52], [.32, .73]],
  },
  sunburst: { side: "vertical", rim: rays(8, [.62, 1]), stars: arc(4, .29, 1 / 16) },
  crescent: {
    side: "bottom",
    rim: arc(11, 1, .18, .704),
    stars: arc(7, .72, .28, .44 * 7 / 6).map(([x, y]) => [x + .32, y]),
  },
  hourglass: {
    side: "top",
    rim: mirror([[.24, -.4], [.49, -.74], [.24, .4], [.49, .74]]),
    stars: [[0, 0], ...[-1, 1].flatMap(s => [-.87, -.29, .29, .87].map(x => [x, s]))],
  },
  butterfly: {
    side: "vertical",
    rim: mirror([[.26, .42], [.55, .76], [.9, .78], [.83, .36], [.58, .02], [.74, -.37], [.48, -.71], [.24, -.45]]),
    stars: [[0, .26], [0, -.13], [0, -.77]],
  },
};

export function planConstellation(kind, width, hx, random) {
  if (!Object.hasOwn(FIGURES, kind)) return null;
  const { side } = FIGURES[kind];
  const halfGap = side === "vertical" ? 52 : 64;
  const radius = Math.min(72, width * .12);
  // 縦長の盤でも中央に立つだけで全図案を抜けられないよう、端側の余白に合わせて横幅を決める。
  const minRadiusX = 47;
  const margin = halfGap + 28 + 2 * minRadiusX;
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() - .5) * 96));
  const radiusX = Math.min(radius, minRadiusX + (Math.min(openingX, width - openingX) - margin) / 2);
  return { kind, constellation: true, side, openingX, halfGap, radius, radiusX };
}

export function constellationShots(plan, width, height, speed) {
  const { side, openingX, halfGap, radius } = plan;
  const { rim, stars } = FIGURES[plan.kind];
  const shots = [];
  const distance = height / 2 + radius + 16;
  const delay = distance / speed * (1 / .82 - 1 / .94);
  for (const points of [rim, stars]) {
    const accent = points === stars;
    for (const sign of [-1, 1]) {
      const dir = side === "bottom" || (side === "vertical" && sign > 0) ? -1 : 1;
      for (const [x, y] of points) {
        shots.push({ type: accent ? "spark" : "orb",
          x: openingX + sign * (halfGap + 16 + plan.radiusX * (1 + x)),
          y: height / 2 - dir * (distance - radius * y),
          angle: dir * Math.PI / 2, speed: speed * (accent ? .94 : .82), delay: accent ? delay : 0 });
      }
    }
  }
  return shots;
}
