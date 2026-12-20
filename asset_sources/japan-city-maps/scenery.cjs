'use strict';
// Pruned street trees, autumn park and the Benten hall seen from the viaduct.
function brush(x, y) {
  let seed = Math.round(x * 193 + y * 1103 + 67329) >>> 0;
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const TAU = Math.PI * 2;
const foliage = [
  ['#294f42', '#42683d', '#699344', '#96b84c', '#c2d968'],
  ['#6e4428', '#9c6223', '#d88721', '#f6b51a', '#ffdc50'],
  ['#653632', '#953d2c', '#c04921', '#ed7524', '#fdac3a'],
  ['#2a5248', '#356a55', '#4b8961', '#78a664', '#acc673'],
];
function tree(c, x, y, s = 1, palette = 0) {
  const { oval, line, dot, grad, ink } = c,
    rnd = brush(x, y),
    [shade, dark, mid, bright, lit] = foliage[palette];
  oval(x - 5 * s, y - 3 * s, 0.3, 15 * s, 8 * s, ink, 'none', 0, 0.19);
  oval(x - 1 * s, y, 0.3, 4.8 * s, 2.6 * s, ink, 'none', 0, 0.36);
  const branch = (a, b, n) => {
    const q = (p) => [x + p[0] * s, y, p[1] * s];
    line([q(a), q(b)], '#493b3b', n * s);
    line([q([a[0] + n * 0.24, a[1]]), q([b[0] + n * 0.24, b[1]])], '#94704a', n * s * 0.32);
  };
  branch([0, 0], [0.6, 12], 2.85);
  branch([0.6, 12], [-1.5, 24], 2.25);
  for (const sign of [-1, 1]) {
    branch([0.3, 10], [6 * sign, 18], 1.65);
    branch([6 * sign, 18], [8 * sign, 23], 1.2);
    branch([6 * sign, 18], [4 * sign, 25], 0.95);
  }
  const leaves = grad(bright, dark);
  for (const [dx, z, r, k] of [
    [0, 24, 10, 0],
    [-8, 23, 6, 0],
    [8, 23, 6, 0],
    [-8, 28, 7, 1],
    [8, 29, 7, 1],
    [0, 28, 8, 1],
    [-4, 34, 6, 1],
    [4, 34, 5, 2],
    [0, 37, 5, 2],
  ]) {
    const xx = x + (dx + rnd() * 2 - 1) * s,
      h = (z + rnd() * 2 - 1) * s,
      rad = r * s;
    oval(xx, y, h, rad, rad * 0.85, k ? leaves : dark, shade, 0.55 * s);
    for (let j = 0; j < 11; j++) {
      const a = (j / 11) * TAU + 0.12 * rnd(),
        rr = rad * (0.6 + 0.28 * rnd()),
        u = Math.cos(a),
        v = Math.sin(a);
      const color = v + 0.4 * u < -0.1 ? (k ? dark : shade) : k === 0 ? mid : k === 2 || v + 0.4 * u > 0.56 ? bright : mid;
      dot(xx + u * rr, y, h + v * rr * 0.83, (0.8 + rnd() * 1.55) * s, color, 'none', 0, 0.92);
      if (k && v + 0.4 * u > 0.12)
        oval(xx + (u * rr + 0.25 * s), y, h + v * rr * 0.83 + 1 * s, (0.5 + rnd() * 1.2) * s, 0.7 * s, lit, 'none', 0, 0.79);
    }
  }
}
function bench(c, x, y) {
  const { ink, line, box, front, oval } = c;
  oval(x + 1, y, 0, 12, 3.5, ink, 'none', 0, 0.23);
  for (const dx of [-8, 8]) {
    line(
      [
        [x + dx, y + 3, 0],
        [x + dx, y + 2, 4],
        [x + dx, y - 2, 4],
        [x + dx, y - 3, 0],
      ],
      ink,
      1.35,
    );
    line(
      [
        [x + dx, y - 2, 3],
        [x + dx, y - 3, 10],
      ],
      ink,
      1.35,
    );
  }
  for (let j = 0; j < 3; j++) box(x - 10, y - 2 + j * 1.85, 4, 20, 1.7, 0.7, '#81492d', '#d28b43', '#714034', ink, 0.4);
  for (let j = 0; j < 2; j++) front(x - 10, y - 2, 6.4 + j * 2, 20, 1.8, '#ad5428', ink, 0.48);
  line(
    [
      [x - 10, y - 2, 10],
      [x + 10, y - 2, 10],
    ],
    '#eaa95b',
    0.78,
  );
}
function postLamp(c, x, y) {
  const { night, ink, box, dot, oval, line, col, glow } = c;
  const flame = col('#ffdc90', '#ffda69');
  if (night) oval(x, y, 0.2, 19, 10, '#ffbd61', 'none', 0, 0.21);
  box(x - 2, y - 2, 0, 4, 4, 2, '#807a76', '#d7caaf');
  line(
    [
      [x, y, 2],
      [x, y, 28],
    ],
    ink,
    1.6,
  );
  line(
    [
      [x, y, 2],
      [x, y, 8],
    ],
    ink,
    3.1,
  );
  dot(x, y, 26, 3, ink);
  box(x - 2.3, y - 2.3, 26, 4.6, 4.6, 5, flame, flame, flame, ink, 0.85);
  dot(x, y, 31.7, 1.95, ink);
  oval(x, y, 31, 4.35, 1.6, '#364057', ink, 0.52);
  dot(x, y, 34, 1, ink);
  if (night) glow(x, y, 28, 14, '#ffac32', 0.65);
}
function stoneLamp(c, x, y) {
  const { box, line, dot, poly, ink, col, night, glow } = c;
  const grey = '#9b9585',
    cream = '#efe0bb',
    shade = '#6a645e',
    light = col('#b79a62', '#ffed9b');
  box(x - 4, y - 4, 0, 8, 8, 2, grey, cream, shade);
  box(x - 2, y - 2, 2, 4, 4, 7, grey, cream, shade);
  box(x - 4, y - 4, 9, 8, 8, 1.5, grey, cream, shade);
  box(x - 2.75, y - 2.75, 10.5, 5.5, 5.5, 5, col('#b6a378', '#ffbd3d'), light, shade);
  dot(x, y + 3, 13, 1.65, light, ink, 0.5);
  const a = [x - 5, y + 5, 15],
    b = [x + 5, y + 5, 15],
    m = [x, y, 19],
    h = [x - 5, y - 5, 15];
  poly([a, b, m], grey, ink, 0.65);
  poly([a, h, m], shade, ink, 0.65);
  line([b, m, h], cream, 0.64);
  dot(x, y, 19.8, 1.5, grey, ink, 0.5);
  if (night) glow(x, y, 13, 14, '#ffb63a', 0.57);
}
function fountain(c, x, y) {
  const { poly, line, ink, grad, col, night, glow, dot, oval } = c;
  function ring(r, z, fill, edge, sw = 0.7, dx = 0, dy = 0) {
    const pts = Array.from({ length: 64 }, (_, i) => [
      x + dx + r * Math.cos((i * TAU) / 64),
      y + dy + r * Math.sin((i * TAU) / 64),
      z,
    ]);
    poly(pts, fill, edge, sw);
  }
  const rnd = brush(x, y);
  const spray = col('#fcffff', '#c8feff'),
    gleam = col('#aee8ef', '#63deff');
  ring(52, 0, '#ab9580', '#a18c79');
  ring(49, 0.6, '#d0b99b', '#e9d9bd');
  ring(44, 1, grad('#96979b', '#726b66'), ink);
  ring(44, 4, '#eee2ca', '#554d47');
  ring(39, 4, '#776855', '#cfb593');
  ring(38, 3.2, grad(col('#36819b', '#185578'), col('#84d3cf', '#418fba')), '#736b67');
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28;
    line(
      [39.5, 43.8].map((t) => [x + t * Math.cos(a), y + t * Math.sin(a), 4.1]),
      '#9f978b',
      0.65,
    );
  }
  for (let i = 0; i < 72; i++) {
    const a = rnd() * TAU,
      r = rnd() * 36;
    oval(x + r * Math.cos(a), y + r * Math.sin(a), 3.4, 1 + rnd() * 3.2, 0.55, spray, 'none', 0, 0.2 + 0.45 * rnd());
  }
  ring(13, 3, grad('#857a73', '#c7b398'), '#645f57');
  ring(13, 7, '#f2e4cb', '#696b72');
  ring(10, 7, gleam, '#839591');
  if (night) glow(x, y, 8, 41, '#73edff', 0.4);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const q = Array.from({ length: 14 }, (_, j) => {
      const t = j / 13,
        r = 7 + t * 21;
      return [x + r * Math.cos(a), y + r * Math.sin(a), 7 + 42 * t * (1 - t) - 3 * t];
    });
    line(q, gleam, 2.2, 0.72);
    line(q, spray, 0.85, 0.93);
    const [u, v] = q[13];
    oval(u, v, 4, 4, 2, gleam, spray, 0.6, 0.72);
    for (let b = 0; b < 4; b++) dot(u + rnd() * 6 - 3, v, 5 + rnd() * 2, 0.54, spray);
  }
  for (let i = 0; i < 9; i++) {
    const j = i - 4;
    line(
      [
        [x + j * 0.45, y, 7],
        [x + j * 0.63, y, 23],
        [x + j, y, 34 - j * j * 0.54],
        [x + j * 1.5, y, 35 - j * j * 0.55],
        [x + j * 2, y, 30 - j * j * 0.71],
      ],
      j % 2 ? spray : gleam,
      1.6,
      0.85,
    );
    dot(x + j * 2, y, 33 - j * j * 0.51 + rnd() * 5, 0.95, spray);
  }
}
// The hall is a small wooden structure on piles in the pond. The west bridge
// meets the open section in the deck rail, beside the two stone lanterns.
function benten(c, x, y, shore) {
  const { ink, line, grad, poly, front, side, flat, night, col, box, oval, dot, glow } = c;
  const beam = '#724133',
    lacquer = '#953f25',
    sun = '#de9961',
    wood = '#985831',
    shade = '#452e2b',
    brass = '#edba6d';
  const sy = y + 27,
    X = x - 47,
    Y = y - 41;
  const rnd = brush(x, y);
  for (let i = 0; i < 80; i++) {
    const xx = x - 42 + rnd() * 74,
      yy = y + 44 + rnd() * 32;
    oval(xx, yy, 0.1, rnd() * 8 + 0.5, 0.7, col('#775638', '#fa8c47'), 'none', 0, rnd() * 0.44);
  }
  flat(X - 3, Y - 3, 0, 98, 89, ink, 'none', 0, 0.56);
  flat(shore - 3, sy - 12, 0, X - shore + 4, 25, ink, 'none', 0, 0.46);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++) {
      box(X + 1 + i * 43, Y + 1 + j * 20, 0, 4, 4, 8, beam, wood, shade);
    }
  box(X, Y, 6, 94, 86, 3, wood, '#c18c5e', beam);
  for (let j = 1; j < 23; j++)
    line(
      [
        [X, Y + 3.8 * j, 9],
        [X + 94, Y + 3.8 * j, 9],
      ],
      beam,
      0.5,
      0.75,
    );
  function rail(x0, y0, x1, y1, steps) {
    for (const z of [13, 17]) {
      const a = [
        [x0, y0, z],
        [x1, y1, z],
      ];
      line(a, shade, 2.7);
      line(a, wood, 1.8);
      line(
        a.map(([u, v, w]) => [u, v, w + 0.45]),
        sun,
        0.55,
      );
    }
    for (let i = 0; i <= steps; i++)
      box(x0 + ((x1 - x0) * i) / steps - 1, y0 + ((y1 - y0) * i) / steps - 1, 9, 2, 2, 10, wood, brass, beam, ink, 0.56);
  }
  rail(X, Y, X + 94, Y, 6);
  rail(X + 94, Y, X + 94, Y + 86, 6);
  box(x - 30, y - 30, 9, 60, 45, 29, grad(shade, wood), '#63504a', grad('#3f2928', '#78432f'));
  for (let i = 0; i < 16; i++)
    line(
      [
        [x - 30 + i * 4, y + 15, 9],
        [x - 30 + i * 4, y + 15, 37],
      ],
      '#c3864e',
      0.53,
    );
  for (let i = 0; i < 12; i++)
    line(
      [
        [x - 30, y - 29 + i * 3.9, 9],
        [x - 30, y - 29 + i * 3.9, 37],
      ],
      '#3a2d2c',
      0.55,
    );
  for (const xx of [-30, -18, 0, 18, 30]) box(x + xx - 1.5, y + 14, 9, 3, 3, 29, beam, shade, shade, ink, 0.5);
  for (const xx of [-16, 1]) {
    const shoji = grad(col('#51362a', '#ce662c'), col('#855034', '#ffdc7a'));
    front(x + xx, y + 16.5, 16, 15, 14, shoji, beam, 0.8);
    for (let k = 0; k < 5; k++)
      line(
        [
          [x + xx + 3 * k, y + 16.6, 16],
          [x + xx + 3 * k, y + 16.6, 30],
        ],
        shade,
        0.76,
      );
    for (let k = 0; k < 4; k++)
      line(
        [
          [x + xx, y + 16.6, 16 + 3.5 * k],
          [x + xx + 15, y + 16.6, 16 + 3.5 * k],
        ],
        shade,
        0.78,
      );
    if (night) glow(x + xx + 7.5, y + 17, 23, 23, '#ff9025', 0.38);
  }
  for (const z of [10, 31, 35]) {
    front(x - 32, y + 17, z, 64, 2.5, wood, shade, 0.6);
    side(x - 32, y - 30, z, 47, 2.5, beam, shade, 0.6);
  }
  box(x - 36, y - 34, 37, 72, 55, 3, lacquer, shade, beam);
  for (let i = 0; i < 14; i++) box(x - 33 + 5 * i, y + 20, 36, 1.7, 2, 3, sun, wood, beam, shade, 0.32);
  for (const dx of [-25, 25]) {
    line(
      [
        [x + dx, y + 21, 38],
        [x + dx, y + 21, 32],
      ],
      shade,
      1,
    );
    oval(x + dx, y + 21, 29, 2.8, 4, col('#d53b23', '#f3561a'), shade, 0.7);
    line(
      [
        [x + dx - 1, y + 21, 31],
        [x + dx - 1, y + 21, 27],
      ],
      '#ffa957',
      0.9,
    );
    dot(x + dx, y + 21, 24.5, 0.9, shade);
    if (night) glow(x + dx, y + 21, 29, 12, '#ff8131', 0.52);
  }
  // Swept hipped eaves. The ridge is perpendicular to the entrance.
  const curve = (t) => 39.8 + 4.2 * Math.pow(Math.abs(t), 4);
  const lip = (u, v, h) => [x + u, y + v, h];
  const edge = Array.from({ length: 29 }, (_, i) => lip((i - 14) * 3, 27, curve((i - 14) / 14)));
  const end = Array.from({ length: 23 }, (_, i) => lip(-42, -39 + i * 3, curve((i - 11) / 11)));
  const right = Array.from({ length: 23 }, (_, i) => lip(42, -39 + i * 3, curve((i - 11) / 11)));
  const upper = lip(0, -28, 66),
    lower = lip(0, 15, 66),
    lft = lip(-24, 15, 48),
    rgt = lip(24, 15, 48);
  for (const row of [edge, end]) {
    line(
      row.map(([u, v, z]) => [u, v, z - 1.4]),
      shade,
      4.2,
    );
    line(
      row.map(([u, v, z]) => [u, v, z - 1.5]),
      wood,
      2.1,
    );
  }
  poly([...right, rgt, lower, upper], grad('#b6bbbe', '#566783'), ink, 0.87);
  for (let i = 1; i < 22; i++) {
    const t = i / 22;
    const p = [right[i], lip(24, -34 + t * 56, 51.5), lip(0, -28 + t * 43, 66)];
    line(p, '#454e65', 1.2);
    line(
      p.map(([u, v, h]) => [u, v, h + 0.6]),
      '#c5c5bc',
      0.58,
    );
  }
  line([right[0], upper], ink, 2);
  line([right[0], upper], '#b5b6ae', 0.9);
  poly([...end, lft, lower, upper], grad('#838a99', '#3c455b'), ink, 0.87);
  for (let i = 1; i < 22; i++) {
    const t = i / 22;
    const p = [end[i], lip(-24, -34 + t * 56, 51.5), lip(0, -28 + t * 43, 66)];
    line(p, '#353949', 1.25);
    line(
      p.map(([u, v, h]) => [u, v, h + 0.8]),
      '#949398',
      0.54,
    );
  }
  poly([lft, lower, rgt], '#f8dfb4', beam, 2);
  line([lip(0, 15, 48), lower], wood, 2.75);
  line([lft, lower, rgt], shade, 6);
  line([lft, lower, rgt], lacquer, 3.2);
  poly([...edge, rgt, lft], grad('#90969f', '#434e67'), ink, 1.35);
  for (let i = 0; i <= 28; i++) {
    const q = [edge[i], lip((i - 14) * 1.72, 15, 48)];
    line(q, '#303f51', 1.4);
    line(
      q.map(([u, v, h]) => [u, v, h + 0.75]),
      '#a1a4a3',
      0.6,
    );
    dot(...edge[i], 0.86, '#adb6bc', ink, 0.45);
  }
  for (const side of [
    [end[0], upper],
    [edge[0], lft, lower],
    [edge.at(-1), rgt, lower],
    [upper, lower],
  ]) {
    line(side, ink, 3.7);
    line(side, '#5c6778', 2.65);
    line(
      side.map(([u, v, h]) => [u, v, h + 0.8]),
      '#afb1b1',
      0.72,
    );
  }
  dot(...lower, 2.3, '#6d7584', ink, 0.84);
  box(x - 7, y + 25, 9, 14, 7, 7, '#af682c', '#da9856', '#854126');
  for (let i = 1; i < 7; i++)
    line(
      [
        [x - 7 + 2 * i, y + 26, 16],
        [x - 7 + 2 * i, y + 30, 16],
      ],
      beam,
      0.7,
    );
  rail(X, Y, X, sy - 10, 4);
  rail(X, sy + 10, X, Y + 86, 1);
  rail(X, Y + 86, X + 94, Y + 86, 6);
  const steps = Math.ceil((X - shore) / 15);
  for (let i = 1; i < steps; i++) box(shore + (i * (X - shore)) / steps - 1.6, sy + 5, 0, 3.2, 4, 8, beam, wood, shade);
  box(shore - 1, sy - 10, 6, X - shore + 1, 20, 3, wood, '#c69164', beam);
  for (let xx = shore + 2; xx < X; xx += 3.4)
    line(
      [
        [xx, sy - 10, 9],
        [xx, sy + 10, 9],
      ],
      beam,
      0.57,
    );
  rail(shore, sy - 10, X, sy - 10, steps);
  rail(shore, sy + 10, X, sy + 10, steps);
  for (let i = 0; i < 3; i++) box(shore - 10 + 3.4 * i, sy - 10, 0, 3.4, 20, 3 * (i + 1), wood, sun, beam, ink, 0.56);
  stoneLamp(c, shore - 7, sy - 16);
  stoneLamp(c, shore - 7, sy + 16);
}
function park(c, x, y, w, d) {
  const { ink, poly, flat, box, line, oval, dot, grad, col, night, glow } = c;
  const rnd = brush(x, y);
  const X = (f) => x + w * f,
    Y = (f) => y + d * f;
  const shore = X(0.485),
    sx = X(0.75),
    sy = Y(0.6),
    far = X(0.93),
    top = Y(0.15),
    bottom = Y(0.84);
  flat(x, y, 0, w, d, grad('#d1c3ac', '#f3dcb7'), '#887e78', 1);
  const nx = Math.round(w / 16),
    ny = Math.round(d / 15);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      flat(X(i / nx), Y(j / ny), 0, w / nx, d / ny, rnd() < 0.34 ? '#ae9477' : '#ffebce', '#957d72', 0.64, 0.18);
    }
  }
  const p = (u, v) => [X(u), Y(v), 0];
  const bank = [
    p(0.485, 0.28),
    p(0.6, 0.15),
    p(0.82, 0.15),
    p(0.93, 0.27),
    p(0.93, 0.73),
    p(0.82, 0.84),
    p(0.57, 0.84),
    p(0.485, 0.75),
  ];
  poly(bank, 'none', '#897c6a', 12);
  poly(bank, 'none', '#dcc8a4', 9);
  poly(bank, grad(col('#285664', '#0a263f'), col('#5faea7', '#19527a')), ink, 1.3);
  const under = bank.map(([u, v]) => [u, v, -5]);
  for (let i = 0; i < 4; i++) {
    const a = bank[i],
      b = bank[i + 1],
      h = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10);
    poly([a, b, under[i + 1], under[i]], '#8c7f72', ink, 0.67);
    line([a, b], '#e4d0a5', 1.8);
    for (let k = 0; k < h; k++) {
      const u = a[0] + ((b[0] - a[0]) * k) / h,
        v = a[1] + ((b[1] - a[1]) * k) / h;
      line(
        [
          [u, v, 0],
          [u, v, -5],
        ],
        '#655a58',
        0.79,
      );
    }
  }
  for (let j = 0; j < 740; j++) {
    const xx = shore + 11 + rnd() * (far - shore - 22),
      yy = top + 20 + rnd() * (bottom - top - 34),
      t = (xx - shore) / (far - shore),
      v = (yy - top) / (bottom - top);
    if (t + v < 0.31 || t + v > 1.71 || t - v > 0.68 || v - t > 0.75) continue;
    const r = rnd(),
      warm = (v < 0.32 || t > 0.78 || v > 0.82) && rnd() < 0.58;
    const color = warm ? col('#ffc24a', '#fea438') : r < 0.66 ? col('#153f4a', '#081d35') : col('#bef7f4', '#76bebf');
    oval(xx, yy, 0.01, 0.5 + rnd() * 7, 0.32 + rnd() * 0.65, color, 'none', 0, 0.18 + r * 0.55);
  }
  const shrub = (u, v, W, D, palette) => {
    const green = ['#4f6835', '#8fa13c', '#b3c048'];
    box(u, v, 0, W, D, 3, '#806e5b', '#ceb997', '#948772', ink, 0.74);
    flat(u + 1, v + 1, 3, W - 2, D - 2, '#63573b', 'none');
    const nn = Math.ceil((W - 9) / 10);
    for (let i = 0; i <= nn; i++) {
      const ww = u + 4 + ((W - 8) * i) / nn,
        zz = 7 + rnd() * 2;
      oval(ww, v + D / 2, zz, 6, 4.7, green[0], '#365c3c', 0.7);
      oval(ww, v + D / 2, zz + 1.5, 5.7, 3.4, palette ? '#967024' : green[1]);
      for (let k = 0; k < 7; k++)
        dot(ww - 4 + rnd() * 8, v + D / 2, zz + rnd() * 4, 0.55 + rnd() * 0.8, palette ? '#d39b33' : green[2]);
    }
  };
  function fence(a, b, n, rail = false) {
    const point = (t, z) => [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n, z];
    for (let i = 0; i < n; i++) {
      if (rail) {
        for (let j = 1; j < 5; j++) line([point(i + j / 5, 0), point(i + j / 5, 13)], ink, 0.6);
        for (const z of [2, 11]) line([point(i, z), point(i + 1, z)], ink, 1);
      } else line([point(i, 7), point(i + 0.5, 5.8), point(i + 1, 7)], '#674c39', 0.83);
    }
    for (let i = 0; i <= n; i++) {
      line([point(i, 0), point(i, rail ? 15 : 8)], rail ? ink : '#483930', rail ? 1.8 : 2.4);
      dot(...point(i, rail ? 15 : 8), rail ? 1.4 : 1, '#d1b07d', ink, 0.4);
    }
  }
  fence(p(0.02, 0.015), p(0.34, 0.015), 10, true);
  fence(p(0.44, 0.015), p(0.99, 0.015), 15, true);
  fence(p(0.99, 0.015), p(0.99, 0.97), 25, true);
  for (const u of [0.34, 0.44]) box(X(u) - 3, Y(0.015) - 3, 0, 6, 6, 19, '#b6a78d', '#e6d9ba', '#8f8371');
  for (const [u, v, m] of [
    [0.02, 0.065, 0.28],
    [0.46, 0.065, 0.19],
    [0.69, 0.065, 0.25],
    [0.02, 0.61, 0.2],
    [0.08, 0.82, 0.21],
    [0.52, 0.92, 0.18],
    [0.76, 0.92, 0.2],
  ])
    shrub(X(u), Y(v), m * w, 13, v > 0.7);
  for (const [u, v, s, pal] of [
    [0.84, 0.086, 1.22, 2],
    [0.72, 0.08, 1.3, 1],
    [0.61, 0.07, 1.4, 0],
    [0.5, 0.07, 1.28, 2],
    [0.25, 0.07, 1.38, 1],
    [0.1, 0.064, 1.43, 2],
    [0.955, 0.38, 1.2, 1],
    [0.954, 0.58, 1.13, 2],
  ])
    tree(c, X(u), Y(v), s, pal);
  for (const u of [0.16, 0.59, 0.8]) postLamp(c, X(u), Y(0.117));
  for (const [u, v] of [
    [0.18, 0.14],
    [0.3, 0.14],
    [0.13, 0.49],
    [0.26, 0.49],
    [0.39, 0.3],
    [0.32, 0.61],
    [0.19, 0.73],
    [0.53, 0.89],
    [0.91, 0.88],
  ])
    bench(c, X(u), Y(v));
  fountain(c, X(0.22), Y(0.32));
  postLamp(c, X(0.08), Y(0.47));
  postLamp(c, X(0.335), Y(0.45));
  for (const [u, v, s, pal] of [
    [0.042, 0.28, 1.22, 1],
    [0.051, 0.54, 1.15, 2],
    [0.18, 0.61, 1.37, 1],
    [0.068, 0.676, 1.6, 0],
    [0.119, 0.83, 1.48, 2],
    [0.242, 0.829, 1.24, 1],
  ])
    tree(c, X(u), Y(v), s, pal);
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
  ])
    fence(bank[a], bank[b], Math.ceil(Math.hypot(bank[a][0] - bank[b][0], bank[a][1] - bank[b][1]) / 20));
  fence(bank[0], [shore, sy + 3], Math.ceil((sy + 3 - bank[0][1]) / 20));
  benten(c, sx, sy, shore);
  fence(bank[5], bank[6], 7);
  fence(bank[6], bank[7], 3);
  if (bank[7][1] > sy + 48) fence([shore, sy + 48], bank[7], 1);
  postLamp(c, X(0.43), Y(0.53));
  postLamp(c, X(0.44), Y(0.85));
  postLamp(c, X(0.73), Y(0.945));
  for (const [u, v, s, pal] of [
    [0.865, 0.922, 1.27, 1],
    [0.606, 0.935, 1.19, 2],
    [0.47, 0.954, 1.2, 1],
  ])
    tree(c, X(u), Y(v), s, pal);
  for (let j = 0; j < 140; j++) {
    const xx = x + rnd() * 0.43 * w,
      yy = y + rnd() * d;
    if (xx > X(0.105) && yy < Y(0.505)) continue;
    oval(xx, yy, 0.2, rnd() * 0.8 + 0.5, 0.6, rnd() < 0.6 ? '#e4972d' : '#bd5119', 'none', 0, 0.75);
  }
}
module.exports = { tree, park };
