'use strict';

// Street elevation of an arch. The curve is in the front plane, not in screen coordinates.
function arch(c, x, y, z, w, h, rise, fill, stroke = c.ink, sw = 0.8, n = 12) {
  const a = [
    [x, y, z],
    [x + w, y, z],
  ];
  for (let j = 0; j <= n; j++) {
    const t = (Math.PI * j) / n;
    a.push([x + 0.5 * w * (1 + Math.cos(t)), y, z + h - rise + rise * Math.sin(t)]);
  }
  c.poly(a, fill, stroke, sw);
}

function lamps(c, x, y, z, r = 1.8) {
  c.dot(x, y, z, r, c.col('#fff0cd', '#ffdf86'), c.ink, 0.6);
  if (c.night) c.glow(x, y, z, r * 7, '#ffbb56', 0.55);
}

// Tokyo brick voussoirs, or a concrete railway arcade. Min. bay width 32.
function bay(c, x, y, w, idx, tokyo) {
  const { box, poly, line, front, grad, col, night, ink, glow } = c;
  const frame = tokyo ? '#98513e' : '#abb2b7';
  const stone = tokyo ? '#d7895b' : '#d0d1cb';
  const lit = col('#ffd681', '#ffb147');
  const shop = tokyo || idx % 4 < 2;
  const mid = x + w * 0.5;
  front(x, y, 0, w, 39, frame, ink, 0.5);
  if (tokyo)
    for (let i = 0; i < 10; i++) {
      const z = 3.6 * i + 2.4;
      front(x, y, z, w, 0.38, '#622d32', 'none', 0, 0.76);
      for (let j = (i % 2) * 4 + 1; j < w; j += 8) front(x + j, y, z, 0.35, 3.6, '#632832', 'none', 0, 0.65);
    }
  front(x, y, 0, w, 3, '#686575', ink, 0.5);
  front(x, y, 21, w, 2, stone, ink, 0.45);
  const rises = tokyo ? 13 : 4;
  const z0 = 35 - rises;
  arch(c, x + 2, y, 0, w - 4, 35, rises, stone, ink, 0.7);
  if (tokyo) {
    const arcPoint = (t, r) => [mid + ((w - 4) * 0.5 - r) * Math.cos(t), y, z0 + (rises - r) * Math.sin(t)];
    for (let j = 0; j <= 16; j++) line([arcPoint((j * Math.PI) / 16, 0), arcPoint((j * Math.PI) / 16, 2.8)], '#713332', 0.65);
    front(mid - 1.6, y, 32, 3.2, 4, '#efd2a7', ink, 0.5);
  }
  arch(c, x + 5, y, 0, w - 10, 32, rises - 1, '#372b38', ink, 0.75);
  if (!shop) {
    front(x + 7, y, 0, w - 14, 21, '#586076');
    for (let i = 1; i <= 10; i++) front(x + 7, y, i * 1.8, w - 14, 0.5, '#8c909b', 'none');
    return;
  }
  const facade = [
    ['#7a2532', '#cb4631'],
    ['#262942', '#355470'],
    ['#814326', '#d89a52'],
    ['#54302d', '#9f302b'],
  ][idx % 4];
  const a = x + 7,
    b = w - 14;
  const pane = grad(col('#895847', '#b8572a'), col('#efbd77', '#ffda73'));
  front(a, y, 0, b, 20, '#482936');
  const n = Math.max(3, Math.round(b / 7));
  for (let j = 0; j < n; j++) {
    const l = a + (b * j) / n + 1;
    front(l, y, 2.4, b / n - 2, 15, pane, ink, 0.55);
    front(l, y, 8, b / n - 2, 0.85, '#6e4938', 'none');
    if (j !== 1) front(l, y, 2.5, b / n - 2, 3.8, '#653937', 'none');
  }
  if (tokyo && !(mid > 617 && mid < 697)) {
    for (let j = 0; j < 6; j++) front(a + 1 + (j * (b - 2)) / 6, y, 12, (b - 2) / 6 - 0.25, 6, facade[0], 'none');
    poly(
      [
        [a - 1, y, 22],
        [a + b + 1, y, 22],
        [a + b + 1, y + 5, 19],
        [a - 1, y + 5, 19],
      ],
      facade[1],
      ink,
      0.8,
    );
    front(a - 1, y + 5, 17.6, b + 2, 1.5, facade[0], ink, 0.45);
    for (const X of [a + 1.6, a + b - 1.6]) {
      line(
        [
          [X, y + 4, 19],
          [X, y + 4, 15],
        ],
        ink,
        0.9,
      );
      c.oval(X, y + 4, 13, 2.25, 3.55, col('#e64a2b', '#ff561e'), ink, 0.65);
      front(X - 1.5, y + 4, 12.5, 3, 0.8, '#ffd38f', 'none');
      if (night) glow(X, y + 4, 13, 11, '#ff5717', 0.45);
    }
    front(mid - 5, y, 23, 10, 3.4, '#674234', '#c9804d', 0.55);
  } else {
    if (tokyo) {
      for (let e = 0; e < 3; e++) {
        line(
          [
            [a + 6 + 11 * e, y, 4],
            [a + 12 + 11 * e, y, 4],
            [a + 14 + 11 * e, y, 12],
          ],
          ink,
          1.4,
        );
      }
    }
    front(a, y, 16, b, 5, col('#edf7f4', '#dddacc'), ink, 0.8);
    front(a, y, 20.2, b, 1.5, '#0aa59f', 'none');
    front(a, y, 19.2, b, 0.65, '#30649f', 'none');
  }
  if (night) glow(mid, y, 10, b * 0.8, '#ff9f4f', 0.32);
}

// Include the bridge deck and the side facing oncoming traffic separately.
function viaduct(c, y, tokyo, openings) {
  const { line, box, front, side, poly, ink, col } = c;
  const span = tokyo ? '#457978' : '#536e8b';
  const lip = tokyo ? '#91a79a' : '#8ca8c3';
  const edge = tokyo ? '#ad654f' : '#afb2b4';
  const frontY = y + 33;
  let index = 0,
    begin = -1700;
  for (const [a, b] of [...openings, [1700, 1700]]) {
    if (a > begin) {
      box(begin, y - 33, 0, a - begin, 66, 39, edge, '#535762', tokyo ? '#604043' : '#687082');
      const count = Math.max(1, Math.round((a - begin) / (tokyo ? 53 : 68)));
      const width = (a - begin) / count;
      for (let i = 0; i < count; i++) if (width >= 32) bay(c, begin + width * i, frontY, width, index++, tokyo);
      front(begin, frontY, 36.8, a - begin, 2.6, tokyo ? '#733635' : '#888f9d', ink, 0.55);
      front(begin, frontY, 38.5, a - begin, 1.4, tokyo ? '#e2b989' : '#c2c8cb', 'none');
      if (begin > -1700) {
        side(begin, y - 33, 0, 66, 36, '#4b525f');
        for (let i = 0; i <= 4; i++) side(begin, y - 32 + i * 15, 0, 2, 36, '#707784', ink, 0.55);
        front(begin, frontY, 0, 6, 38, edge, ink);
      }
      if (a < 1700) front(a - 6, frontY, 0, 6, 38, edge, ink);
    }
    if (b > a) {
      box(a, y - 33, 35, b - a, 66, 6, span, '#565b64', '#374952');
      front(a - 2, frontY, 35, b - a + 4, 9, span, ink, 1.1);
      const n = Math.ceil((b - a) / 10);
      for (let k = 0; k <= n; k++) front(a + ((b - a) * k) / n - 0.5, frontY, 35, 1.2, 9, lip, ink, 0.4);
      front(a - 2, frontY, 34, b - a + 4, 1.7, lip, ink, 0.6);
      for (let X = a + 14; X <= b - 10; X += 28) lamps(c, X, frontY - 6, 33, 1.1);
    }
    begin = Math.max(b, begin);
  }
  box(-1700, y - 33, 40, 3400, 66, 4, tokyo ? '#a99888' : '#88919e', '#68646b', '#515461');
  front(-1700, frontY, 42.8, 3400, 1.2, '#e6d9ba', 'none');
}

function train(c, x, y, green) {
  const { box, poly, line, front, side, grad, col, night, ink, oval, glow } = c;
  const stripe = green ? '#81b848' : '#07a2ae';
  const lip = green ? '#4d914d' : '#1c678d';
  const window = grad(col('#213650', '#a66941'), col('#548299', '#ffce72'));
  const silver = grad('#dadfdf', '#97a4af');
  const roof = grad('#bdc3c3', '#88929e');
  const lamp = col('#ffeebb', '#fff7c3');
  const w = 129,
    d = 22,
    z = 51;
  // A continuous undercarriage, then individual cars, from far to near.
  box(x, y - 8, 48, 657, 16, 8, '#323645', '#454d58', '#292c36');
  for (let i = 4; i >= 0; i--) {
    const a = x + i * 132,
      f = y + 11;
    box(a, y - 11, z, w, d, 23, silver, roof, '#798592', ink, 1.05);
    front(a, f, z + 2, w, 3, stripe, ink, 0.55);
    front(a, f, z + 1, w, 1.2, lip, 'none');
    front(a, f, z + 20, w, 1.7, stripe, 'none');
    for (let j = 0; j < 4; j++) {
      const k = a + 7 + 32 * j;
      front(k, f, z + 0.3, 10, 18.5, '#8c99a4', ink, 0.65);
      front(k, f, z + 2, 10, 3, stripe, 'none');
      front(k + 4.7, f, z, 0.7, 17.8, '#525963', 'none');
      for (let m = 0; m < 2; m++) front(k + 1 + m * 5, f, z + 7, 3, 9, window, ink, 0.65);
      if (j < 3) {
        front(k + 12, f, z + 6.5, 18, 10, window, ink, 1.25);
        front(k + 21, f, z + 6.5, 0.7, 10, '#25374c', 'none');
        line(
          [
            [k + 12.4, f, z + 14],
            [k + 29.2, f, z + 14],
          ],
          '#dce8de',
          0.65,
          0.66,
        );
        for (let m = 0; m < 3; m++) {
          if ((i * 3 + j + m) % 4 === 0) continue;
          const pos = k + 15.6 + m * 5.3;
          c.dot(pos, f, z + 10, 1.18, '#393b4c');
          c.oval(pos, f, z + 8, 1.6, 1.25, '#393b4c');
        }
      }
    }
    front(a + 1, f, z + 6, 4, 12, window);
    front(a + w - 14, f, z + 6, 10, 10, window);
    for (let k = 0; k < 2; k++) {
      const l = a + 22 + k * 54;
      box(l, y - 6, z + 23, 29, 12, 2.4, '#828b95', '#c5c8c7', '#6e7985', ink, 0.6);
      for (let j = 0; j < 2; j++) {
        const u = l + 7.5 + 14 * j;
        oval(u, y, z + 25.4, 4, 2.4, '#757b83', ink, 0.6);
        line(
          [
            [u - 3.6, y, z + 25.4],
            [u + 3.6, y, z + 25.4],
          ],
          '#cccfcf',
          0.7,
        );
      }
    }
    if (i === 0) {
      side(a, y - 10, z + 3, d - 2, 18, '#2a3547', ink);
      side(a, y - 9, z + 7, 18, 10, grad('#327386', '#263945'), ink, 0.55);
      side(a, y - 11, z + 2, d, 3, stripe);
      line(
        [
          [a, y - 8, z + 18],
          [a, y + 7, z + 18],
        ],
        lamp,
        1.4,
      );
      for (let m of [-7.5, 7.5]) {
        c.dot(a, y + m, z + 6, 1.25, lamp);
        if (night) glow(a, y + m, z + 6, 10, '#fff1b4', 0.48);
      }
    }
    if (i === 1 || i === 3) {
      const u = a + 18;
      line(
        [
          [u, y, 74],
          [u - 7, y, 78],
          [u + 3, y, 83],
        ],
        ink,
        1.25,
      );
      line(
        [
          [u + 3, y - 6, 83],
          [u + 3, y + 6, 83],
        ],
        ink,
        1.8,
      );
    }
  }
}

function rail(c, y, tokyo, openings = [], trainCenterX = 0) {
  const { line, box, front, side, poly, ink } = c;
  const gaps = openings
    .map(([a, b]) => [Math.max(-1700, a), Math.min(1700, b)])
    .filter(([a, b]) => a < b)
    .sort((a, b) => a[0] - b[0]);
  viaduct(c, y, tokyo, gaps);
  const post = '#8e9ba3',
    white = '#d9dcda';
  for (const dir of [-1, 1]) {
    const t = y + dir * 16;
    poly(
      [
        [-1700, t - 12, 44],
        [1700, t - 12, 44],
        [1700, t + 12, 44],
        [-1700, t + 12, 44],
      ],
      '#5e5550',
      'none',
    );
    for (let x = -1700; x < 1700; x += 7.6) {
      line(
        [
          [x, t - 10, 44],
          [x, t + 10, 44],
        ],
        '#322f34',
        2.7,
      );
      line(
        [
          [x - 0.4, t - 10, 44],
          [x - 0.4, t + 10, 44],
        ],
        '#937b68',
        1.45,
      );
    }
    for (let r of [-5.7, 5.7]) {
      line(
        [
          [-1700, t + r, 45],
          [1700, t + r, 45],
        ],
        ink,
        2.8,
      );
      line(
        [
          [-1700, t + r, 46],
          [1700, t + r, 46],
        ],
        '#dacfc1',
        1.3,
      );
    }
  }
  for (let k = -1690; k < 1700; k += 162) box(k, y - 32, 44, 2.7, 2.7, 48, post, white, '#687484');
  train(c, trainCenterX - 328.5, y + 16, tokyo);
  line(
    [
      [-1700, y + 32, 47.5],
      [1700, y + 32, 47.5],
    ],
    ink,
    1.2,
  );
  for (let k = -1700; k < 1700; k += 16)
    line(
      [
        [k, y + 32, 44],
        [k, y + 32, 47.5],
      ],
      ink,
      1.1,
    );
  for (let k = -1690; k < 1700; k += 162) {
    box(k, y + 29, 44, 2.7, 2.7, 49, post, white, '#687484');
    box(k - 1, y - 32, 90, 4, 64, 3, post, white, '#647185');
    for (let i = 0; i < 8; i++)
      line(
        [
          [k - 1, y - 31 + 7.7 * i, 90],
          [k - 1, y - 27.2 + 7.7 * i, 93],
          [k - 1, y - 23.3 + 7.7 * i, 90],
        ],
        ink,
        0.68,
      );
    for (let m of [-16, 16])
      line(
        [
          [k, y + m, 83],
          [k, y + m, 90],
        ],
        ink,
        1.7,
      );
    line(
      [
        [k, y + 30, 81],
        [k, y + 20, 90],
      ],
      ink,
      1.35,
    );
    box(k - 1, y + 28, 44, 5, 4, 6, '#69727a', white);
  }
  for (let m of [-16, 16]) {
    for (let z of [83, 88])
      line(
        [
          [-1700, y + m, z],
          [1700, y + m, z],
        ],
        ink,
        0.85,
        0.85,
      );
  }
}

// Marunouchi station: brick wings, limestone bands, slate mansard, and two octagonal towers.
function marunouchi(c, x, y) {
  const { box, poly, line, front, side, grad, dot, oval, ink, col, night, glow } = c;
  const terra = col('#b85134', '#8a3b27'),
    red = col('#ad422c', '#64312d'),
    brickShade = col('#883630', '#3f2730');
  const pale = col('#f8dcb4', '#ffc580'),
    sand = col('#dfa877', '#b95c35'),
    dark = col('#9d6457', '#6a3831');
  const glass = grad(col('#304763', '#a65421'), col('#65869d', '#ffcb65'));
  const slate = grad('#8891a4', '#424e68');
  const blue = '#3a455c',
    strut = '#7e899c';
  const metal = col('#e0a758', '#e18839');
  const f = y + 84;
  function frenchWindow(a, v, z, w, h) {
    front(a - 1, v, z - 1, w + 2, h + 2, pale, 'none');
    front(a, v, z, w, h, glass, ink, 0.85);
    front(a + w / 2 - 0.28, v, z, 0.56, h, '#4e4751', 'none');
    front(a, v, z + h - 3, w, 0.6, '#4f4954', 'none');
    front(a - 1.4, v, z - 1.7, w + 2.8, 1.6, pale, ink, 0.45);
    front(a - 1.3, v, z + h + 1, w + 2.6, 1.1, pale, ink, 0.45);
    front(a + w / 2 - 1, v, z + h, 2, 2, pale, 'none');
  }
  function entrance(a, v, w, h) {
    arch(c, a - 2, v, 2, w + 4, h + 2, w * 0.49 + 1, pale, ink, 0.6);
    arch(c, a, v, 2, w, h, w * 0.49, glass, ink, 1.05);
    const z = h + 2 - w * 0.49;
    for (let i = 1; i < 6; i++) {
      const t = (i * Math.PI) / 6;
      line(
        [
          [a + w * 0.5, v, z],
          [a + 0.5 * w * (1 + Math.cos(t)), v, z + 0.49 * w * Math.sin(t)],
        ],
        ink,
        0.6,
      );
    }
    front(a, v, z - 1, w, 1, pale, ink, 0.5);
    for (let j = 1; j < 4; j++) front(a + (w * j) / 4 - 0.5, v, 2, 1, z - 3, '#46373a', 'none');
    front(a + w * 0.5 - 1.8, v, h + 1, 3.6, 4, pale, ink, 0.45);
    if (night) glow(a + w / 2, v, 10, 18, '#ff9944', 0.38);
  }
  function podium(a, v, w) {
    for (let j = 3; j > 0; j--)
      box(a - (j + 0.4), v, 3 - j, w + 2 * j + 0.8, j * 2.3, 1.35, '#a8978b', '#ded3bf', '#968679', ink, 0.45);
  }
  function bands(a, v, w) {
    for (let level of [3, 22, 40, 58]) {
      front(a, v, level - 1, w, 1, dark, 'none');
      front(a, v, level, w, 2, pale, ink, 0.4);
      front(a, v, level, w, 0.7, sand, 'none');
    }
    front(a, v, 56.5, w, 2, '#623734', 'none');
    front(a - 1, v, 59, w + 2, 2.5, pale, ink, 0.6);
  }
  function rows(a, v, w, count) {
    front(a, v, 0, w, 60, terra);
    for (let i = 0; i < 18; i++) front(a, v, 3.1 * i, w, 0.45, red, 'none', 0, 0.72);
    bands(a, v, w);
    for (let j = 0; j < count; j++) {
      const s = a + (w * j) / count,
        step = w / count,
        b = s + step / 2;
      front(s, v, 4, 2, 54, red, 'none');
      front(s, v, 4, 0.9, 54, sand, 'none');
      if (j % 3 === 0) for (let m = 0; m < 11; m++) front(s - 0.5, v, 5 + 4.9 * m, 2.4, 2, pale, 'none');
      frenchWindow(b - 4.5, v, 27, 9, 10.5);
      frenchWindow(b - 3.5, v, 45, 7, 8);
      front(b - 4.5, v, 6, 9, 14, glass, pale, 0.9);
      front(b - 0.4, v, 6, 0.8, 14, ink, 'none');
      front(b - 4.5, v, 16, 9, 0.75, ink, 'none');
      if (j % 2 === 1) lamps(c, s + 1, v, 14, 1.4);
    }
  }
  function mansard(a, v, w, d, h = 16) {
    const p = v - d;
    poly(
      [
        [a - 2, p, 62],
        [a + w + 2, p, 62],
        [a + w + 2, v, 62],
        [a - 2, v, 62],
      ],
      blue,
    );
    poly(
      [
        [a + 11, p + 12, 62 + h],
        [a + w - 11, p + 12, 62 + h],
        [a + w - 11, v - 15, 62 + h],
        [a + 11, v - 15, 62 + h],
      ],
      slate,
    );
    for (let j = 21; j < w - 12; j += 9)
      line(
        [
          [a + j, p + 12, 62 + h],
          [a + j, v - 15, 62 + h],
        ],
        '#626d84',
        0.5,
      );
    poly(
      [
        [a - 2, p, 62],
        [a + 11, p + 12, 62 + h],
        [a + 11, v - 15, 62 + h],
        [a - 2, v, 62],
      ],
      blue,
    );
    poly(
      [
        [a - 2, v, 62],
        [a + 11, v - 15, 62 + h],
        [a + w - 11, v - 15, 62 + h],
        [a + w + 2, v, 62],
      ],
      slate,
    );
    for (let j = 14; j < w - 12; j += 6)
      line(
        [
          [a + j, v, 62],
          [a + j, v - 15, 62 + h],
        ],
        blue,
        0.65,
      );
    line(
      [
        [a + 11, v - 15, 62 + h],
        [a + w - 11, v - 15, 62 + h],
      ],
      '#ccd2da',
      0.8,
    );
    line(
      [
        [a - 2, v, 62],
        [a + w + 2, v, 62],
      ],
      '#bec0bd',
      0.85,
    );
    for (let j = w - 21; j > 10; j -= 28) {
      const l = a + j;
      box(l - 3.6, v - 12, 63, 7.2, 10, 8, '#d0bba3', blue, '#637084', ink, 0.6);
      poly(
        [
          [l - 4.3, v - 2, 71],
          [l, v - 2, 74.8],
          [l + 4.3, v - 2, 71],
        ],
        '#e7c9a8',
        ink,
        0.7,
      );
      front(l - 2.4, v - 2, 65, 4.8, 5, glass, ink, 0.55);
      line(
        [
          [l, v - 2, 65],
          [l, v - 2, 70],
        ],
        pale,
        0.6,
      );
    }
  }
  function tower(cx) {
    const cy = y + 51;
    const polar = (i, r, z) => [cx + r * Math.cos(((i - 0.5) * Math.PI) / 4), cy + r * Math.sin(((i - 0.5) * Math.PI) / 4), z];
    const ring = (r, z) => Array.from({ length: 8 }, (_, i) => polar(i, r, z));
    const strip = (r0, z0, r1, z1, colors, width = 0.65) => {
      for (let i of [7, 6, 0, 5, 1, 4, 2, 3])
        poly(
          [polar(i, r0, z0), polar(i + 1, r0, z0), polar(i + 1, r1, z1), polar(i, r1, z1)],
          colors[i] || colors[0],
          ink,
          width,
        );
      poly(ring(r1, z1), colors[0], ink, 0.75);
    };
    strip(48, 0, 48, 62, [red, terra, terra, red, brickShade]);
    for (let i of [1, 2, 3, 4]) {
      const [u, v] = polar(i, 48, 0),
        [l, m] = polar(i + 1, 48, 0);
      const P = (t, z) => [u + (l - u) * t, v + (m - v) * t, z];
      const band = (s, w, h, d, fill, sw = 0.45) =>
        poly([P(s, h), P(s + w, h), P(s + w, h + d), P(s, h + d)], fill, sw ? ink : 'none', sw);
      for (let z of [0, 21, 41, 58]) band(0, 1, z, 2.6, i > 2 ? sand : pale);
      for (let j of [0, 0.94]) {
        band(j, 0.06, 2.6, 55, sand, 0);
        for (let k = 0; k < 14; k++) band(j, 0.06, 3 + k * 3.85, 1.5, pale, 0);
      }
      if (i === 2) continue;
      for (let j = 0; j < 3; j++) {
        const s = 0.13 + j * 0.29;
        for (let z of [5, 25, 45]) {
          band(s - 0.016, 0.21, z - 1, z === 45 ? 10.8 : 14, sand, 0);
          band(s, 0.17, z, z === 45 ? 9 : 12, glass, 0.7);
          band(s, 0.17, z + 6, 0.7, ink, 0);
          band(s - 0.03, 0.23, z - 1.4, 1.6, pale);
        }
      }
    }
    const v = cy + 48 * Math.cos(Math.PI / 8);
    front(cx - 18, v, 0, 36, 60, terra, 'none');
    bands(cx - 18, v, 36);
    for (let k of [-11, 0, 11]) {
      frenchWindow(cx + k - 3.5, v, 45, 7, 9);
      frenchWindow(cx + k - 3.5, v, 26, 7, 11);
    }
    entrance(cx - 9, v, 18, 19);
    podium(cx - 13, v, 26);
    strip(49, 61, 50, 64, [sand, pale, pale, sand, dark]);
    strip(50, 64, 40, 70, [blue, slate, strut, blue, '#35415b']);
    strip(40, 70, 40, 81, [brickShade, red, terra, red, brickShade]);
    for (let i = 1; i <= 4; i++) {
      for (let k = 1; k <= 3; k++) {
        const [u, v] = polar(i, 40, 0),
          [l, m] = polar(i + 1, 40, 0);
        const at = (s, z) => [u + (l - u) * s, v + (m - v) * s, z];
        poly([at(k / 4 - 0.08, 72), at(k / 4 + 0.08, 72), at(k / 4 + 0.08, 79), at(k / 4 - 0.08, 79)], glass, pale, 0.95);
      }
    }
    strip(40, 81, 42, 83, [sand, pale, pale, sand, dark]);
    const surface = ['#67768e', '#687992', '#57667e', '#424e68', '#38455d', '#36445b', '#57667e', '#67738a'];
    for (let [r0, z0, r1, z1] of [
      [42, 83, 35, 93],
      [35, 93, 22, 102],
      [22, 102, 9, 107],
    ]) {
      strip(r0, z0, r1, z1, surface, 0.43);
      for (let i = 1; i <= 5; i++) line([polar(i, r0, z0), polar(i, r1, z1)], metal, 1.3);
    }
    strip(10, 106, 8, 109, [metal]);
    strip(8, 109, 3, 114, [blue]);
    line(
      [
        [cx, cy, 114],
        [cx, cy, 122],
      ],
      ink,
      1.8,
    );
    dot(cx, cy, 119, 2, metal, ink);
  }
  tower(x + 462);
  box(x + 74, y + 8, 0, 362, 76, 61, red, slate, brickShade);
  rows(x + 74, f, 362, 22);
  mansard(x + 74, f, 362, 76);
  for (let i of [120, 390]) {
    const cx = x + i;
    front(cx - 18, f, 0, 36, 61, red);
    bands(cx - 18, f, 36);
    for (let k of [-10, 0, 10]) {
      frenchWindow(cx + k - 3.5, f, 45, 7, 8.5);
      frenchWindow(cx + k - 3.5, f, 26, 7, 11);
    }
    entrance(cx - 8, f, 16, 18);
    podium(cx - 12, f, 24);
    poly(
      [
        [cx - 20, f, 60],
        [cx, f, 77],
        [cx + 20, f, 60],
      ],
      terra,
      pale,
      1.8,
    );
    dot(cx, f, 66, 3.3, glass, pale, 1.5);
  }
  const cx = x + 255,
    v = y + 96;
  box(cx - 40, f, 0, 80, 12, 66, terra, slate, brickShade);
  const crown = [
    [cx - 42, v, 62],
    [cx - 31, v, 66],
    [cx - 16, v, 77],
    [cx - 10, v, 84],
    [cx, v, 88],
    [cx + 10, v, 84],
    [cx + 16, v, 77],
    [cx + 31, v, 66],
    [cx + 42, v, 62],
  ];
  const back = crown.map(([a, b, d]) => [a, b - 36, d + 1]);
  for (let i = 0; i < 8; i++) poly([back[i], back[i + 1], crown[i + 1], crown[i]], i > 3 ? slate : blue);
  poly(crown, terra, 'none');
  line(crown, ink, 4.5);
  line(crown, pale, 2.6);
  bands(cx - 40, v, 80);
  for (let i of [-35, -15, 15, 35]) {
    front(cx + i - 2.6, v, 0, 5.2, 59, pale, ink, 0.6);
    front(cx + i - 2.6, v, 0, 2, 59, sand, 'none');
    for (let z of [2, 19, 23, 39, 55]) front(cx + i - 3.5, v, z, 7, 2.2, pale, ink, 0.5);
  }
  for (let k of [-25, 25]) {
    frenchWindow(cx + k - 4, v, 26, 8, 12);
    frenchWindow(cx + k - 4, v, 45, 8, 9);
    entrance(cx + k - 5, v, 10, 17);
    lamps(c, cx + k, v, 20);
  }
  arch(c, cx - 12, v, 22, 24, 41, 11, pale, ink);
  arch(c, cx - 9, v, 24, 18, 36, 8, glass, ink);
  for (let i of [-6, 0, 6]) front(cx + i - 0.65, v, 24, 1.3, 28, pale, ink, 0.45);
  for (let z of [39, 50]) front(cx - 9, v, z, 18, 1.8, pale, ink, 0.45);
  dot(cx, v, 73, 8.4, brickShade, pale, 2.5);
  dot(cx, v, 73, 6.6, col('#fff0c8', '#ffdf80'), ink, 1.05);
  line(
    [
      [cx - 3, v, 75],
      [cx, v, 73],
      [cx + 3, v, 77],
    ],
    ink,
    1.4,
  );
  entrance(cx - 10, v, 20, 17);
  podium(cx - 35, v, 70);
  for (let i of [-38, -16, 16, 38]) box(cx + i - 1, v + 6, 2, 2, 2, 12, pale, sand, dark);
  box(cx - 42, v, 14, 84, 8, 2, '#395859', '#75918a', '#30454c');
  for (let i = -40; i < 42; i += 4)
    line(
      [
        [cx + i, v, 16],
        [cx + i, v + 8, 16],
      ],
      '#344653',
      0.65,
    );
  line(
    [
      [cx - 42, v + 8, 16],
      [cx + 42, v + 8, 16],
    ],
    metal,
    1.1,
  );
  tower(x + 48);
}

// Yuzugaya: vault in blue safety glass, double escalator, two platform entrances.
function yuzugaya(c, x, y) {
  const { box, poly, line, front, side, grad, dot, oval, ink, col, night, glow } = c;
  const light = col('#e7ebf0', '#a9b4da'),
    clad = col('#dad8ca', '#8093c4');
  const blue = '#54728c',
    dark = '#2d4158',
    framing = col('#405771', '#233350');
  const pane = grad(col('#2b557f', '#111d51'), col('#82c6dd', '#2e61bb'));
  const pane2 = grad(col('#699fbd', '#173376'), col('#b9e1e5', '#2c68bc'));
  const entrance = grad(col('#4e6670', '#b55133'), col('#f8df99', '#ffdd80'));
  const colorBand = col('#029b9a', '#06cfcc');
  const f = y + 70,
    cx = x + 255;
  function passages(a, yy, z, w, n) {
    const b = w / n;
    for (let j = 0; j < n; j++) {
      const v = a + j * b;
      front(v, yy, z, b, 20, entrance, ink, 1);
      line(
        [
          [v + b / 2, yy, z],
          [v + b / 2, yy, z + 19],
        ],
        framing,
        1.2,
      );
      front(v, yy, z + 13, b, 1, framing, 'none');
      front(v, yy, z + 6, b, 0.7, light, 'none');
      if (j % 2 === 0 && night) glow(v + b / 2, yy, z + 10, 20, '#ffcb5d', 0.34);
    }
  }
  function wing(a) {
    const p = y + 62;
    box(a, y + 4, 0, 138, 58, 78, clad, '#c2c4c4', '#788497');
    for (let j = 0; j < 7; j++) side(a, y + 8 + 7 * j, 33, 5.5, 33, blue, ink, 0.65);
    for (let j = 0; j < 3; j++) side(a, y + 5, 32 + j * 17, 56, 2, '#536271', ink, 0.6);
    for (let j = 0; j < 11; j++) {
      const v = a + 3 + 12 * j;
      for (let i = 0; i < 3; i++) {
        const z = 28 + i * 15;
        front(v, p, z, 11, 14, (j + i) % 4 === 0 ? pane2 : pane, ink, 0.65);
        front(v, p, z + 3, 11, 1, '#38415b', 'none');
      }
      front(v, p, 73, 11, 3, '#80929e', 'none');
    }
    for (let i = 0; i < 3; i++) front(a, p, 27 + 15 * i, 138, 1.4, light, framing, 0.5);
    passages(a + 5, p, 1, 128, 9);
    for (let z of [21, 23]) front(a, p, z, 138, 2, z === 21 ? colorBand : framing, 'none');
    box(a - 1, p, 17, 140, 9, 2, blue, light, dark);
    for (let j = 0; j <= 6; j++) {
      const v = a + j * 22 + 1;
      box(v, p + 5, 0, 3.2, 3.2, 17, clad, light, blue);
    }
    box(a + 7, y + 10, 78, 84, 38, 3, blue, '#a3b6bf', blue);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 3; i++)
        c.flat(a + 9 + j * 13.4, y + 12 + i * 11.5, 81, 12.6, 10.4, i === 1 ? '#365b82' : blue, ink, 0.5);
    for (let j = 0; j < 3; j++) {
      const b = a + 100,
        d = y + 9 + j * 14;
      box(b, d, 78, 24, 12, 6, '#91a0ac', '#e4e7e8', '#6b7785');
      for (let g of [6, 18]) oval(b + g, d + 5.5, 84, 3.8, 2.4, '#526779', ink, 0.6);
    }
    for (let j = 0; j < 3; j++) box(a + 8 + 41 * j, p, 0, 6, 3, 75, clad, light, blue);
    front(a, p, 76, 138, 1.5, light, 'none');
  }
  wing(x + 372);
  wing(x);
  const r = 121;
  const P = (j, v) => [cx - r * Math.cos((Math.PI * j) / 28), v, 54 + 53 * Math.sin((Math.PI * j) / 28)];
  const roofTint = [
    '#467699',
    '#4e86a8',
    '#689bbc',
    '#83b4cf',
    '#9dd1e8',
    '#bbe4f4',
    '#b8e4f1',
    '#90c9e1',
    '#87bdd5',
    '#71b0ce',
    '#639fbf',
    '#5e96bf',
    '#5787b3',
    '#4c7dae',
  ];
  const back = y + 3;
  side(cx - r, back, 0, f - back, 54, blue);
  for (let j = 27; j >= 0; j--) {
    poly([P(j, back), P(j + 1, back), P(j + 1, f), P(j, f)], roofTint[Math.floor(j / 2)], framing, 0.65);
    if (j % 5 === 1) line([P(j + 0.2, back), P(j + 0.2, f)], light, 0.65);
    for (let k = 1; k < 7; k++)
      line([P(j, back + 9.5 * k), P(j + 1, back + 9.5 * k)], k % 3 === 0 ? light : framing, k % 3 === 0 ? 1.8 : 0.75);
  }
  arch(c, cx - r, f, 0, r * 2, 107, 53, pane, ink, 1.2, 28);
  for (let j = -11; j < 11; j++) {
    const dz = (i) => 54 + 53 * Math.sqrt(Math.max(0, 1 - (i * i) / 121));
    const dx = cx + j * 11;
    poly(
      [
        [dx, f, 24],
        [dx + 11, f, 24],
        [dx + 11, f, dz(j + 1)],
        [dx, f, dz(j)],
      ],
      j % 4 === 0 ? pane2 : pane,
      framing,
      0.75,
    );
    line(
      [
        [dx + 1, f, 28],
        [dx + 1, f, dz(j) - 0.4],
      ],
      light,
      0.65,
    );
  }
  for (let z of [41, 54, 66, 78, 90, 101]) {
    const extent = r * Math.sqrt(1 - Math.max(0, z - 54) ** 2 / 53 ** 2);
    line(
      [
        [cx - extent, f, z],
        [cx + extent, f, z],
      ],
      framing,
      1.8,
    );
    line(
      [
        [cx - extent, f, z + 0.8],
        [cx + extent, f, z + 0.8],
      ],
      light,
      0.75,
    );
  }
  const curve = Array.from({ length: 29 }, (_, i) => P(i, f));
  line(curve, framing, 6);
  line(curve, light, 3.2);
  const inset = curve.map(([a, v, z]) => [cx + (a - cx) * 0.92, v, 54 + (z - 54) * 0.87]);
  line(inset, light, 1.5);
  for (let j = 0; j < 28; j++) line([inset[j], curve[j + 1]], light, 0.9);
  for (let d of [-1, 1]) {
    box(cx + 118 * d - 3, f, 0, 6, 6, 55, light, '#eaf0e9', '#87969d');
    box(cx + 105 * d - 2, f, 0, 4, 4, 54, clad, '#dfe2df', '#707d92');
  }
  front(cx - 106, f, 0, 212, 33, framing);
  passages(cx - 105, f, 11, 210, 15);
  front(cx - 102, f, 33, 204, 5, light, ink, 0.8);
  front(cx - 102, f, 35, 204, 3, colorBand, 'none');
  for (let i = 0; i < 16; i++) {
    const a = cx - 106 + i * 14;
    poly(
      [
        [a, f, 34],
        [a + 14, f, 34],
        [a + 14, f + 9, 31],
        [a, f + 9, 31],
      ],
      i % 3 === 0 ? '#97cdd6' : '#b5e3e2',
      framing,
      0.75,
    );
  }
  front(cx - 106, f + 9, 29, 224, 2.5, light, framing, 0.65);
  for (let d of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(cx + d * (36 + 32 * i) - 1.5, f + 6, 11, 3, 3, 18, light, light, blue);
  }
  box(cx - 113, f, 0, 226, 12, 11, '#998f80', clad);
  for (let i = 0; i < 10; i++)
    box(cx - 112, f + 12 + i * 2.15, 0, 224, 2.15, 11 - i, '#887e74', '#dedcd0', '#a6a5a0', framing, 0.45);
  for (let dx of [-52, 0, 52]) {
    front(cx + dx - 13, f + 12, 10.8, 26, 1, dark, 'none');
    for (let j = 0; j < 12; j++) {
      const v = f + 12 + j * 1.8;
      box(cx + dx - 13, v, 0, 26, 1.8, 11 - j * 0.9, framing, '#98a4b0', blue, ink, 0.45);
    }
    for (let j of [-13, 0, 13]) {
      const v = cx + dx + j;
      poly(
        [
          [v, f + 10, 11],
          [v, f + 33.5, 0],
          [v, f + 33.5, 6],
          [v, f + 10, 17],
        ],
        '#7194ab',
        ink,
        0.75,
      );
      line(
        [
          [v, f + 10, 17],
          [v, f + 33.5, 6],
        ],
        framing,
        1.8,
      );
    }
  }
  for (let j of [-102, -75, 75, 102]) {
    const v = cx + j;
    line(
      [
        [v, f + 14, 10],
        [v, f + 14, 17],
        [v, f + 32, 7],
        [v, f + 32, 1],
      ],
      framing,
      1.3,
    );
    line(
      [
        [v, f + 14, 17],
        [v, f + 32, 7],
      ],
      light,
      0.7,
    );
  }
  // Central station clock on the glass truss.
  dot(cx, f, 66, 12.5, framing, light, 1.2);
  dot(cx, f, 66, 10.2, col('#fff7db', '#fff5b7'), ink, 0.85);
  for (let j = 0; j < 12; j++) dot(cx + 8 * Math.cos((j * Math.PI) / 6), f, 66 + 8 * Math.sin((j * Math.PI) / 6), 0.75, ink);
  line(
    [
      [cx - 4, f, 69],
      [cx, f, 66],
      [cx + 3, f, 72],
    ],
    ink,
    1.65,
  );
}
function station(c, x, y, tokyo) {
  if (tokyo) marunouchi(c, x, y);
  else yuzugaya(c, x, y);
}
module.exports = { station, rail };
