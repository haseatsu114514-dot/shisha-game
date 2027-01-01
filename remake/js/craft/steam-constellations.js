// 星座は片岸の図案を開口部の両側へ映す。y は進行方向で、提灯と日輪だけが下から昇る。
// 丸い珠が輪郭を運び、一拍遅れて速い星が追いつく。形は盤の中ほどで完成する。
import { bloomPath } from "./steam-paths.js";

const TAU = Math.PI * 2;
const polar = (turn, r) => [r * Math.cos(TAU * turn), r * Math.sin(TAU * turn)];
const series = (n, point, closed = true) => Array.from({ length: n }, (_, i) => point(i / (closed ? n : n - 1)));
const mirror = points => points.flatMap(([x, y]) => [[x, y], [-x, y]]);
const ring = (n, r, start = 0) => series(n, t => polar(start + t, r));
const arc = (n, r, from, to) => series(n, t => polar(from + (to - from) * t, r), false);

// 螺旋は外周へ行くほど角度の刻みを小さくして、珠の間隔を揃える。
function spiral(t) {
  const r = Math.sqrt(.4 ** 2 + (1 - .4 ** 2) * t);
  return polar(2 * (r - .4), r);
}

// 水煙VS。左右の同じ図形を外周と芯に分け、中央を通る時に重ねる。
const FIGURES = {
  sugar: { rim: ring(12, 1), stars: ring(4, .48, .125) },
  ribbon: {
    rim: mirror([[.18, -.18], [.55, -.54], [.91, -.68], [.83, -.26],
      [.74, .12], [.86, .54], [.45, .4], [.18, .14]]),
    stars: [[0, -.6], [0, 0], [0, .6]],
  },
  apples: {
    rim: mirror([[.19, -.42], [.58, -.55], [.9, -.26], [.84, .22], [.61, .64], [.23, .83]]),
    stars: [[0, -.13], [.14, -.75], [.5, -.97], [0, .36]],
  },
  mint: {
    side: "bottom",
    rim: mirror([[.19, -.86], [.54, -.58], [.72, -.18], [.66, .28], [.4, .6], [.16, .82]]),
    stars: [[0, -.44], [0, 0], [0, .44]],
  },
  turbine: {
    rim: series(5, t => [polar(t, .54), polar(t + .045, .8), polar(t + .1, 1)]).flat(),
    stars: [[0, 0], ...ring(5, .36, .1)],
  },
  drop: {
    rim: [[0, -1], ...mirror([[.25, -.69], [.5, -.38], [.73, -.06], [.76, .32], [.59, .67], [.22, .88]])],
    stars: [[0, -.32], [0, .08], [0, .48]],
  },
  sprout: {
    rim: mirror([[.21, -.25], [.51, -.52], [.91, -.64], [.86, -.27], [.57, .02]]),
    stars: [[0, .08], [0, .5], [0, .92]],
  },
  pinwheel: {
    halfGap: 52,
    rim: series(4, t => [polar(t, .43), polar(t + .06, .76), polar(t + .12, 1)]).flat(),
    stars: [[0, 0], ...ring(4, .97, .20)],
  },
  lantern: {
    side: "bottom",
    rim: mirror([[.23, -.62], [.62, -.4], [.76, 0], [.62, .4], [.23, .62]]),
    stars: [[0, -1], [0, -.2], [0, .2], [0, 1]],
  },
  kite: {
    rim: [[0, -1], ...mirror([[.36, -.68], [.72, -.36], [.48, -.02], [.24, .32]])],
    stars: [[0, -.35], [0, .64], [.31, 1]],
  },
  swallow: {
    halfGap: 52,
    rim: mirror([[.24, .37], [.6, .59], [.99, .74], [.84, .32], [.54, .02], [.44, -.32], [.67, -.68]]),
    stars: [[0, .75], [0, .04], [0, -.36]],
  },
  shell: {
    rim: series(13, spiral, false),
    stars: [[-.03, 0], [-.40, .89], [-.92, .65]],
  },
  comet: {
    halfGap: 52,
    rim: [...ring(8, .51).map(([x, y]) => [x - .35, y + .48]),
      [-.74, -.22], [-.54, -.55], [-.25, -.89], [.4, .2], [.48, -.15], [.66, -.48], [.98, -.75]],
    stars: [[-.35, .48], [-.1, -.36], [.21, -.77]],
  },
  arrowhead: {
    rim: [[0, 1], ...mirror([[.32, .68], [.64, .36], [.96, .04], [.5, -.02], [.5, -.42], [.5, -.82]])],
    stars: [[0, .26], [0, -.15], [0, -.56], [0, -.97]],
  },
  snowflake: {
    rim: [[0, 0], ...series(6, t => [polar(t - .04, 1), polar(t + .04, 1)]).flat()],
    stars: ring(6, .55),
  },
  vine: {
    rim: [[0, 0], ...[-1, 1].flatMap(s => [[.4, .17], [.56, .52], [.4, .87], [0, 1]].map(([x, y]) => [s * x, s * y]))],
    stars: [[-.98, -.52], [.4, -.4], [.78, -.78], [.98, .52], [-.4, .4], [-.78, .78]],
  },
  sunburst: {
    side: "bottom", halfGap: 52,
    rim: series(4, t => [polar(t - .069, 1), polar(t + .069, 1)]).flat(),
    stars: [[0, 0], ...ring(8, .67)],
  },
  crescent: {
    rim: arc(10, 1, .18, .82),
    stars: arc(4, .69, .32, .68).map(([x, y]) => [x + .28, y]),
  },
  hourglass: {
    rim: mirror([[.3, -.35], [.6, -.68], [.3, .35], [.6, .68]]),
    stars: [[0, 0], ...[-1, 1].flatMap(s => [-.94, -.47, 0, .47, .94].map(x => [x, s]))],
  },
  butterfly: {
    halfGap: 52,
    rim: mirror([[.44, -.21], [.56, -.56], [.92, -.82], [1, -.44], [.91, -.07],
      [.50, .15], [.87, .43], [.78, .8], [.39, .94], [.43, .55]]),
    stars: [[0, -.48], [0, -.04], [0, .4]],
  },
};

export function planConstellation(kind, width, hx, random, gapScale = 1) {
  if (!Object.hasOwn(FIGURES, kind)) return null;
  const { side = "top", halfGap: baseGap = 64 } = FIGURES[kind];
  const halfGap = baseGap * gapScale;
  const radius = Math.min(72, width * .12);
  // 縦長の盤でも中央に立つだけで全図案を抜けられないよう、端側の余白に合わせて横幅を決める。
  const minRadiusX = 47;
  const margin = halfGap + 28 + 2 * minRadiusX;
  const openingX = Math.max(margin, Math.min(width - margin, hx + (random() - .5) * 96));
  const radiusX = Math.min(radius, minRadiusX + (Math.min(openingX, width - openingX) - margin) / 2);
  return { kind, constellation: true, side, openingX, halfGap, radius, radiusX };
}

export function constellationShots(plan, width, height, speed) {
  const { side, openingX, halfGap, radius, radiusX } = plan;
  const { rim, stars } = FIGURES[plan.kind];
  const shots = [];
  const dir = side === "bottom" ? -1 : 1;
  const distance = height / 2 + radius + 16;
  const delay = distance / speed * (1 / .82 - 1 / .94);
  for (const points of [rim, stars]) {
    const accent = points === stars;
    for (const sign of [-1, 1]) {
      for (const [x, y] of points) {
        shots.push({ type: accent ? "spark" : "orb",
          x: openingX + sign * (halfGap + 16 + radiusX * (1 + x)),
          y: height / 2 - dir * (distance - radius * y),
          path: bloomPath(plan, sign, x, y, accent),
          angle: dir * Math.PI / 2, speed: speed * (accent ? .94 : .82), delay: accent ? delay : 0 });
      }
    }
  }
  return shots;
}
