// Facades face the near street, with left-hand returns facing the side lanes.
function building(c, x, y, w, d, floors, kind = '') {
  const { box, flat, front, side, raw, pt, poly, line, label, col, ink, rand, oval, dot, shade, grad, glow, night } = c;
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const F = y + d,
    H = 28 * floors,
    L = x + w,
    M = x + w / 2;
  const old = ['mukai', 'kiln', 'wood', 'baker'].includes(kind);
  const style = Math.abs(Math.round(x * 31 + y * 7)) % 10;
  const glass = kind === 'tower' || kind === 'lab' || (!kind && style === 1),
    nightShop = ['rei', 'club', 'volk', 'enmaku'].includes(kind);
  const plaster = pick([
    '#e9dace',
    '#e4d9bb',
    '#cec6c2',
    '#eeeae1',
    '#c4cdd4',
    '#adb9be',
    '#e6ba97',
    '#d1c1ae',
    '#d2a594',
    '#f1e5d1',
    '#c0bcb3',
    '#fff3e1',
    '#eae2cd',
    '#dccab9',
    '#ad7564',
  ]);
  const base =
    kind === 'ageha'
      ? '#eac1bc'
      : kind === 'mukai'
        ? '#b8a896'
        : kind === 'kiln'
          ? '#e0c4a0'
          : old
            ? '#93614b'
            : nightShop
              ? '#51596a'
              : glass
                ? '#b9cfdd'
                : plaster;
  const roof = pick(['#afb8bf', '#dadbd3', '#bab4ab', '#c3c5ca', '#c3bfb6']);
  const paint =
    {
      kyou: '#3e7884',
      ageha: '#f990b4',
      rei: '#292637',
      cinema: '#972f36',
      trpg: '#5da685',
      mukai: '#71503e',
      shop: '#196954',
      steve: '#8d4b37',
      club: '#372756',
      volk: '#444a4e',
      kiln: '#8b5541',
      baker: '#ffc534',
      lab: '#97cdd3',
    }[kind] ||
    pick([
      '#287d82',
      '#bf4237',
      '#314568',
      '#dba642',
      '#963e36',
      '#43785a',
      '#3b779d',
      '#717480',
      '#e89160',
      '#95654c',
      '#f4e4c7',
    ]);
  const cream = col('#fff0cd', '#ffe4a0'),
    paper = col('#fbf7ed', '#ffeca8'),
    gold = col('#e1af4e', '#ffd55c');
  const glassA = grad(col('#456580', '#15233d'), col('#b1cad2', '#386098'));
  const glassB = grad(col('#22659c', '#132644'), col('#87c8e3', '#2c6da1'));
  const glassC = grad(col('#9c6647', '#b96127'), col('#ffe5ac', '#fff4ac'));
  const store = nightShop ? grad(col('#191d30', '#271635'), col('#624864', '#ae6288')) : glassC;
  const stripe = rand() < 0.28,
    polished = rand() < 0.36,
    brick = (style === 0 || style === 5) && !glass && !old;
  const depth = shade(base, 0.51);
  box(x, y, 1.5, w, d, H, grad(shade(base, 1.12), shade(base, 0.76)), roof, grad(shade(base, 0.77), depth, true), ink, 1.4);
  // Party wall and rear service access.
  const cols = Math.max(2, Math.round(w / (glass ? 15 : old ? 22 : 14 + style * 1.65)));
  const step = (w - 8) / cols,
    nc = Math.max(2, Math.floor(d / 24));

  if (brick) for (let k = 1; k < H / 3; k++) front(x, F, 3 * k, w, 0.58, ink, 'none', 0, 0.31);
  for (let j = 0; j < floors; j++) {
    const z = j * 28;
    if (!old) {
      side(x, F - d, z + 25, d, 2, shade(base, 0.8), ink, 0.35);
      front(x, F, z + 25, w, 2.7, shade(base, 1.12), ink, 0.45);
    }
    for (let k = 0; k < nc; k++) {
      const wy = y + 6 + (k * (d - 8)) / nc;
      if (!glass && j === 0 && k === 0) {
        side(x, wy, 2, 11, 19, '#455672');
        side(x, wy + 1, 3, 9, 17, '#8597a1');
        continue;
      }
      if (!glass && k % 3 === 0) continue;
      const ww = glass ? (d - 9) / nc - 1 : 11;
      side(x, wy, z + 8, ww, glass ? 17 : 12, rand() < 0.16 ? glassC : glassA);
      line(
        [
          [x, wy + ww / 2, z + 8],
          [x, wy + ww / 2, z + 20],
        ],
        '#243445',
        1.3,
      );
      side(x, wy, z + 7, ww, 1.2, '#aaaaac', 'none');
    }
    if (j === 0) continue;
    const wh = glass ? 22 : old ? 12 : polished ? 19 : style === 3 ? 11 : 15;
    for (let k = 0; k < cols; k++) {
      const a = x + 4 + k * step,
        gap = glass ? 1.2 : old ? 2 : polished ? 2.5 : style === 3 ? 10 : 7;
      const f = a + gap / 2,
        u = step - gap,
        b = z + 24 - wh;
      const pane = rand() < (night ? 0.35 : 0.14) ? glassC : glass ? glassB : glassA;
      front(f - 1, F, b - 1, u + 2, wh + 2, shade(base, 0.65), ink, 0.42);
      front(f, F, b, u, wh, pane, ink, 0.7);
      line(
        [
          [f, F, b + wh - 1],
          [f + u, F, b + wh - 1],
        ],
        '#f7ede4',
        0.8,
      );
      const count = old ? 4 : 2;
      for (let v = 1; v < count; v++)
        line(
          [
            [f + (u * v) / count, F, b],
            [f + (u * v) / count, F, b + wh],
          ],
          ink,
          0.9,
        );
      if (!old) {
        front(f, F, b + wh * 0.68, u, 0.8, '#57667a', 'none');
        poly(
          [
            [f, F, b],
            [f + u * 0.55, F, b + wh],
            [f + u, F, b + wh],
            [f + u * 0.35, F, b],
          ],
          '#fff5de',
          'none',
          0,
          0.15,
        );
        if (rand() < 0.22) front(f + 1, F, b + wh * 0.4, u - 2, wh * 0.59, plaster, 'none', 0, 0.67);
      }
      if (!polished && !old && !glass) box(f - 1, F, b - 2, u + 2, 1.7, 1.5, base, null, null, ink, 0.4);
    }
    if (old || (!glass && !nightShop && (style === 4 || style === 8 || (style === 6 && j % 2 === 1)))) {
      const a = x + 4,
        q = w - 8;
      front(a, F, z - 4, q, 6, ink, 'none', 0, 0.35);
      box(a, F, z + 1, q, 5, 2, depth, base, depth, ink, 0.65);
      front(a, F + 5, z + 3, q, 7, style === 4 ? '#7ca4b7' : depth, ink, 0.7, 0.87);
      line(
        [
          [a, F, z + 11],
          [a, F + 5, z + 11],
          [a + q, F + 5, z + 11],
        ],
        ink,
        1.4,
      );
      for (let k = 2; k < q; k += 5)
        line(
          [
            [a + k, F + 5, z + 3],
            [a + k, F + 5, z + 11],
          ],
          '#d3cfc8',
          0.75,
        );
    }
  }
  // Utility pipes and condensers, intentionally kept off the shop signs.
  if (!glass) {
    const py = F - 5;
    line(
      [
        [x, py, 2],
        [x, py, H - 7],
        [x, py - 7, H - 7],
        [x, py - 7, H],
      ],
      ink,
      2.5,
    );
    line(
      [
        [x, py, 2],
        [x, py, H - 7],
        [x, py - 7, H - 7],
        [x, py - 7, H],
      ],
      '#cad2d8',
      1.2,
    );
    if ((!old && kind !== 'kyou') || kind === 'mukai') {
      box(x - 4, F - 19, 3, 4, 11, 8, '#c1bcb4', '#e0ded2', '#b0b7ba');
      side(x - 4, F - 17, 4, 7, 6, '#4c5767', ink, 0.5);
      for (let i = 0; i < 3; i++) side(x - 4, F - 17, 5 + 1.5 * i, 7, 0.6, '#a5a9af', 'none');
    }
  }
  // Tile roofs or flat roofs with parapets, access huts and services.
  if (old) {
    const rr = pick(['#536179', '#445878', '#63535b', '#4e5663', '#736863', '#4d6381']);
    const h = Math.min(21, d * 0.23),
      v = y + d * 0.45,
      l = x - 3,
      r = L + 3;
    poly(
      [
        [l, y - 4, H],
        [l, v, H + h],
        [l, F + 4, H],
      ],
      shade(base, 0.75),
      ink,
    );
    poly(
      [
        [l, y - 4, H],
        [r, y - 4, H],
        [r, v, H + h],
        [l, v, H + h],
      ],
      shade(rr, 0.72),
      ink,
      1.5,
    );
    poly(
      [
        [l, v, H + h],
        [r, v, H + h],
        [r, F + 4, H],
        [l, F + 4, H],
      ],
      grad(rr, shade(rr, 1.4)),
      ink,
      1.4,
    );
    for (let a = l + 1; a < r; a += 3.2) {
      line(
        [
          [a, y - 4, H],
          [a, v, H + h],
          [a, F + 4, H],
        ],
        ink,
        0.65,
        0.75,
      );
      line(
        [
          [a + 0.9, v, H + h],
          [a + 0.9, F + 4, H],
        ],
        '#d4d9d9',
        0.56,
        0.67,
      );
    }
    for (let k = 1; k < 7; k++)
      line(
        [
          [l, v + ((F + 4 - v) * k) / 7, H + h * (1 - k / 7)],
          [r, v + ((F + 4 - v) * k) / 7, H + h * (1 - k / 7)],
        ],
        ink,
        0.6,
        0.68,
      );
    box(l - 1, v - 2, H + h - 1, r - l + 2, 4, 3, rr, shade(rr, 1.6), null, ink, 1);
    box(l, F + 3, H - 1, r - l, 1.8, 2, rr);
    front(x, F, H - 5, w, 4, '#332b39', 'none', 0, 0.65);
  } else {
    const h = H + 2;
    box(x - 1, y - 1, h - 1, w + 2, d + 2, 3, shade(base, 0.91), roof, depth, ink, 1);
    flat(x + 2, y + 2, h + 2, w - 4, d - 4, grad(shade(roof, 0.86), roof), ink, 0.7);
    for (let a = x + 12; a < L - 6; a += 18)
      line(
        [
          [a, y + 3, h + 2],
          [a, F - 3, h + 2],
        ],
        '#748194',
        0.5,
        0.56,
      );
    for (let b = y + 18; b < F - 4; b += 21)
      line(
        [
          [x + 2, b, h + 2],
          [L - 2, b, h + 2],
        ],
        ink,
        0.5,
        0.26,
      );
    line(
      [
        [x, y, h + 3],
        [x, F, h + 3],
        [L, F, h + 3],
      ],
      '#fff9ef',
      1.6,
    );
    const ox = style % 2 ? L - 26 : x + 10,
      oy = y + 7;
    if (style !== 6 && style !== 8) {
      flat(ox - 10, oy + 4, h + 2, 27, 23, ink, 'none', 0, 0.25);
      box(ox, oy, h + 2, 19, 19, 14, base, '#c6c5bb');
      front(ox + 4, oy + 19, h + 3, 6, 10, '#747882');

      if (style === 4 || style === 2) {
        box(ox + 2, oy + 3, h + 16, 15, 15, 4, '#526173');
        box(ox, oy + 1, h + 20, 19, 19, 14, '#e3dbc1', '#f3efda', '#928f82');
        for (let j = 0; j < 3; j++) {
          front(ox + 4 + j * 5, oy + 20, h + 20, 1, 14, '#746755', 'none');
          side(ox, oy + 5 + j * 5, h + 20, 1, 14, '#675b50', 'none');
        }
        front(ox, oy + 20, h + 26, 19, 1, '#615b51', 'none');
      }
    }
    if (style === 1 || style === 3 || style === 9) {
      flat(x + 7, y + 9, h + 3, w - 39, 24, '#36617e', ink);
      line(
        [
          [x + 7, y + 21, h + 3],
          [L - 32, y + 21, h + 3],
        ],
        '#a3c3d9',
        0.65,
      );
      for (let a = x + 9; a < L - 32; a += 9)
        line(
          [
            [a, y + 9, h + 3],
            [a, y + 33, h + 3],
          ],
          '#a3c3d9',
          0.6,
        );
    }
    if (style === 6 || style === 3 || style === 5 || style === 8) {
      for (let i = 0; i < 3; i++)
        line(
          [
            [x, y, h + 3 + i * 4],
            [x, F, h + 3 + i * 4],
            [L, F, h + 3 + i * 4],
          ],
          ink,
          0.86,
        );
      for (let a = x; a <= L; a += 9)
        line(
          [
            [a, F, h + 3],
            [a, F, h + 12],
          ],
          ink,
          0.77,
        );
      for (let a = y; a < F; a += 10)
        line(
          [
            [x, a, h + 3],
            [x, a, h + 12],
          ],
          ink,
          0.77,
        );
    }
    const units = Math.min(style % 4, Math.max(1, Math.floor((w - 18) / 17)));
    for (let k = 0; k < units; k++) {
      const a = style % 2 ? x + 8 + k * 16 : L - 19 - k * 16,
        b = F - 24;
      flat(a - 4, b + 2, h + 2, 15, 12, ink, 'none', 0, 0.42);
      box(a, b, h + 2, 12, 11, 7, '#e6e0d6', '#f0eee7', '#adaca9', ink, 0.55);
      oval(a + 5.8, b + 5.5, h + 9, 3.7, 2.5, '#535e71', ink, 0.44);
      for (let r = 0; r < 3; r++) front(a + 2, b + 11, h + 4 + 1.4 * r, 8, 0.6, '#5b6376', 'none');
    }
    if (style !== 6 && style !== 8 && rand() < 0.41) {
      line(
        [
          [ox + 10, oy + 10, h + 15],
          [ox + 10, oy + 10, h + 34],
        ],
        ink,
        1.1,
      );
      for (let k = 0; k < 3; k++)
        line(
          [
            [ox + 4, oy + 10, h + 27 + k * 3],
            [ox + 15, oy + 10, h + 27 + k * 3],
          ],
          ink,
          0.7,
        );
    }
  }
  // Ground floor.
  const trim = old ? '#543831' : shade(base, 0.7);
  front(x, F, 2, w, 25, trim);
  for (let i = 0; i < 2; i++) box(x + i * (w - 3), F, 1.5, 3, 1.6, 26, shade(base, 0.93));
  const entrance = x + w * 0.61,
    span = w * 0.29;
  front(x + 5, F, 4, w - 10, 18, store);
  for (let xx = x + 6; xx < L - 6; xx += 8) {
    line(
      [
        [xx, F, 4],
        [xx, F, 22],
      ],
      trim,
      1.6,
    );
    if (!nightShop) front(xx + 1, F, 6, 4, rand() * 6 + 1, '#985032', 'none', 0, 0.55);
  }
  box(entrance - 2, F, 1.6, span + 4, 5, 1.4, '#9d9695', '#dedbd5');
  front(entrance, F, 3, span, 19, kind === 'volk' ? '#727887' : kind === 'ageha' ? '#ec88ab' : trim);
  if (kind !== 'volk') {
    front(entrance + 2, F, 5, span - 4, 15, store);
    front(entrance + span / 2, F, 5, 1.4, 15, ink, 'none');
  }
  dot(entrance + span * 0.32, F, 11, 1, paper, ink);

  if (kind || style !== 7) front(x + 1, F, 20, w - 2, 8, paint);
  if (!kind) {
    const neon = pick([
      col('#ca9753', '#ffe592'),
      col('#f4eddb', '#faebcd'),
      col('#f5d59a', '#ffb060'),
      col('#eaeadd', '#97f4ff'),
    ]);
    if (style === 1 || style === 2 || style === 6) {
      box(x + 3, F, 21, w - 7, 3, 7, paint, base);
      front(x + 6, F + 3, 25, w - 13, 1.2, neon, 'none');
      front(x + 6, F + 3, 23, w * 0.43, 0.75, neon, 'none');
    }
    if (style === 5 || style === 0) {
      for (let a = x + 5; a < L - 3; a += 4) front(a, F, 2, 1.3, 18, '#4b342e', 'none');
    }
    if (style === 4 || style === 3 || style === 6) {
      // Exterior escape stair flights.
      const q = F - 28;
      for (let j = 0; j < floors - 1; j++) {
        const hz = j * 28 + 2;
        const start = j % 2 ? q - 36 : q,
          end = j % 2 ? q : q - 36;
        box(x - 7, end - 5, hz + 27, 7, 10, 1.6, '#747983', '#b4b8ba');
        for (let k = 0; k < 12; k++) {
          const a = start + ((end - start) * k) / 12;
          box(x - 7, a, hz + (k * 28) / 12, 7, 2.8, 1.5, '#79828a', '#dedacc', null, ink, 0.5);
          if (k % 3 === 0)
            line(
              [
                [x - 7, a, hz + (k * 28) / 12],
                [x - 7, a, hz + 8 + (k * 28) / 12],
              ],
              ink,
              0.85,
            );
        }
        for (let t of [0, 9])
          line(
            [
              [x - 7, start, hz + t],
              [x - 7, end, hz + t + 28],
            ],
            ink,
            1.1,
          );
      }
    }
  }
  const valance = (a, b, tone, striped) => {
    poly(
      [
        [a, F, 23],
        [b, F, 23],
        [b, F + 9, 19],
        [a, F + 9, 19],
      ],
      shade(tone, 1.16),
      ink,
      0.9,
    );
    front(a, F + 9, 16, b - a, 3, tone, ink, 0.6);
    if (striped)
      for (let u = a + 1; u < b - 4; u += 8) {
        poly(
          [
            [u, F, 23],
            [u + 3.7, F, 23],
            [u + 3.7, F + 9, 19],
            [u, F + 9, 19],
          ],
          '#f8e6cf',
          'none',
        );
        front(u, F + 9, 16, 3.7, 3, '#f2dcc4', 'none');
      }
    line(
      [
        [a, F + 9, 19],
        [b, F + 9, 19],
      ],
      '#fff3cf',
      0.6,
    );
  };
  if ((!kind && (style === 0 || style === 5 || style === 9)) || ['shop', 'baker', 'ageha', 'trpg', 'wood'].includes(kind))
    valance(x + 3, L - 3, paint, kind === 'ageha' || kind === 'trpg' || (!kind && stripe));
  if (night) {
    glow(M, F + 6, 10, 38, nightShop ? '#e083ad' : '#ffc46b', 0.4);
    glow(M, F + 17, 1, 31, '#ffb44b', 0.23);
  }
  if (!kind && rand() < 0.53) {
    const xx = x + 3;
    box(xx, F + 2, 20, 4, 8, 26, paint, paint, paint);
    for (let k = 0; k < 4; k++) side(xx, F + 3, 23 + k * 5, 6, 3.4, paper, ink, 0.32);
  }
  function pot(a, b, z = 0) {
    box(a - 2.5, b - 2, z + 1.6, 5, 5, 4, '#a85733', '#87553c');
    for (let k = 0; k < 5; k++) dot(a + Math.sin(k * 4) * 2, b, z + 7 + k * 0.86, 2.6, k % 2 ? '#758a44' : '#476a44', ink, 0.42);
  }

  if (!kind && w > 52 && rand() < 0.76)
    require('./extras.cjs').extras(c, x, F, w, pick(['vending', 'bikes', 'sign', 'boxes', 'ramen']));
  if (kind === 'kyou') {
    // 雑居ビル。路地に面した1階の別店舗と、2階の外廊下に上がる共用階段。
    valance(x + 3, L - 6, paint, true);
    front(x + 3, F, 21, w - 6, 6, '#e1cfb0');
    for (const [i, tone] of ['#a85240', '#6d899a', '#d4a65e'].entries())
      box(L - 10, F + 1, 57 + i * 13, 10, 5, 11, tone, shade(tone, 1.15));

    // 折り返す外階段。奥で2つの階段をつなぎ、上段は手前の外廊下につながる。
    const stairX = x - 13;
    const half = F - 26;
    box(x - 26, half - 12, 14, 26, 12, 1.5, '#7b8289', '#cec5b9');
    for (let i = 0; i < 8; i++) {
      box(stairX, half + 3.25 * i, 15.5 + 1.75 * i, 13, 3.25, 1.75, '#868687', '#d2cabb', '#82858c', ink, 0.5);
      box(x - 26, half + 3.25 * i, 13.75 - 1.75 * i, 13, 3.25, 1.75, '#686a74', '#dbd1c3', '#7e838a', ink, 0.5);
    }
    for (const [a, h] of [[stairX, 14], [x - 26, -14]]) {
      for (let k = 0; k <= 4; k++) {
        const u = half + 6.5 * k, z = 15.5 + h * k / 4;
        line([[a, u, z], [a, u, z + 9]], ink, 1);
      }
      line([[a, half, 24.5], [a, F, 24.5 + h]], ink, 1.8);
    }
    line([[x - 26, half, 24.5], [x - 26, half - 12, 24.5], [x, half - 12, 24.5]], ink, 1.5);

    // 外廊下の隣室と、侠煙堂の重い鉄扉。表札は扉脇に小さく付ける。
    box(stairX, F, 27, w + 13, 14, 2.5, '#858682', '#bcb9af');
    front(x, F, 29, w, 25, '#c0a888');
    front(L - 23, F, 29, 16, 21, '#707885');
    dot(L - 20, F, 37, 1.1, paper);
    const door = x + 34;
    const steel = col('#17191d', '#090e18'), chrome = col('#c4c5c3', '#a9bfdc');
    front(door - 2, F, 29.5, 24, 22.5, steel);
    front(door, F, 30, 20, 20, grad(col('#363a40', '#1a2332'), steel), '#080a0e', 0.7);
    front(door, F, 30, 5, 20, steel, '#080a0e', 0.7);
    front(door + 7, F, 38, 4, 1.2, chrome, steel, 0.4);
    dot(door + 12, F, 44, 0.7, chrome);
    front(door - 21, F, 32, 8, 15, steel, gold, 0.65);
    for (const [i, ch] of [...'侠煙堂'].entries()) label(door - 17, F, 42.3 - i * 4.4, ch, 4.5, gold);
    // 表札の右に通話器、上に外階段の方を向いた防犯カメラ。
    front(door - 10, F, 36, 4.5, 7, '#777e86');
    front(door - 9, F, 40, 2.5, 2, steel, 'none');
    dot(door - 7.75, F, 37.8, 0.85, chrome);
    box(door - 11, F, 49, 2, 5, 3, '#595d63');
    box(door - 18, F + 4, 52, 7, 3, 3, '#949aa3', chrome);
    dot(door - 18, F + 6, 53.5, 1.25, steel);
    if (night) glow(door - 6, F, 53, 20, '#dceaff', 0.24);
    pot(x + 63, F + 4, 28);
    for (let a = stairX; a <= L; a += 8) front(a, F + 14, 29, 1, 8, '#5a6266', ink, 0.3);
    line([[stairX, F, 39], [stairX, F + 14, 37], [L, F + 14, 37], [L, F, 37]], ink, 1.6);
  } else if (kind === 'mukai') {
    box(x - 1, F, 22, w + 2, 6, 2, '#484853', '#728193');
    front(x + 5, F, 23, 31, 7, paper);
    label(x + 20, F, 24, 'mukai', 6, '#482c24');
    side(x, y + 7, 2, 21, 22, '#526c80');
    side(x, y + 8, 3, 19, 20, '#7b94a5');
    for (let j = 0; j < 3; j++) box(x - 7, y + 30, 3 + j * 1.6, 5, 24, 1.3, '#975236', '#cf8c50');
    for (let j = 0; j < 2; j++) box(x - 6, y + 31 + j * 20, 1, 2, 2, 4, ink);
  } else if (kind === 'ageha') {
    for (let a of [x + 2, L - 5]) front(a, F, 2, 3, 26, col('#ea5492', '#ff53b0'));
    if (night) glow(M, F + 9, 19, 51, '#ff55ac', 0.72);
    front(x + 5, F, 4, 17, 16, '#f587b2');
    front(x + 7, F, 9, 13, 9, '#ffb7de');
    front(x + 9, F, 10, 9, 6, col('#5b5c97', '#dcc0ff'));
    for (let a = x + 6; a < L - 4; a += 6) dot(a, F, 24, 1.6, paper);
  } else if (kind === 'rei') {
    const a = x + 8;
    front(a, F, 3, 18, 22, '#100e19', '#ae9ea0');
    front(a + 2, F, 5, 14, 18, '#a92538');
    poly(
      [
        [a + 3, F, 6],
        [a + 5, F, 16],
        [a + 13, F, 21],
        [a + 11, F, 11],
      ],
      ink,
    );
    line(
      [
        [a + 3, F, 5],
        [a + 12, F, 20],
      ],
      '#b8b4bd',
      0.8,
    );
    pot(L - 6, F + 7);
  } else if (kind === 'cinema') {
    box(x, F, 19, w, 10, 14, '#c52629', '#8b3738');
    front(x + 2, F + 10, 21, w - 4, 10, paper);
    label(M, F + 10, 23, 'CINEMA', 8, '#75353b');
    for (let a = x + 2; a < L; a += 4.5) for (let z of [20, 32]) dot(a, F + 10, z, 1.15, gold);
    for (let a = x + 7; a < entrance - 9; a += 12) front(a, F, 5, 10, 12, pick(['#324d93', '#d84943', '#e1a440']), cream);
  } else if (kind === 'volk') {
    front(entrance - 8, F, 12, 5, 6, ink);
    dot(entrance - 5, F, 15, 1.3, paper);
    front(entrance - 2, F, 23, span + 3, 4, '#bbc7d0');
  } else if (kind === 'steve') {
    for (let a = x + 11; a < entrance - 4; a += 10) {
      dot(a, F, 13, 4.3, paper, ink, 1);
      line(
        [
          [a - 1, F, 16],
          [a, F, 13],
          [a + 2, F, 12],
        ],
        ink,
        1,
      );
    }
  } else if (kind === 'club') {
    front(x + 5, F, 2, w - 10, 20, '#160f21');
    const purple = col('#765798', '#c88bff');
    for (let i = 0; i < 8; i++) {
      const z = 1.8;
      flat(M - 13, F + i * 3, z, 26, 3, shade('#a186be', 0.23 + i * 0.11), ink, 0.55);
      line(
        [
          [M - 13, F + i * 3 + 2.5, z],
          [M + 13, F + i * 3 + 2.5, z],
        ],
        '#dabfca',
        0.65,
      );
      for (let side of [-13, 13])
        if (i % 3 === 0)
          line(
            [
              [M + side, F + i * 3, z],
              [M + side, F + i * 3, z + 7],
            ],
            ink,
            1.6,
          );
    }
    for (let side of [-13, 13])
      line(
        [
          [M + side, F, 5],
          [M + side, F + 23, 10],
        ],
        ink,
        2,
      );
    line(
      [
        [M - 11, F, 3],
        [M - 11, F, 18],
        [M + 11, F, 18],
        [M + 11, F, 3],
      ],
      purple,
      2,
    );
    glow(M, F + 1, 7, 23, '#a246fe', 0.5);
    front(M - 11, F, 21, 22, 6, ink);
    for (let a = M - 9; a < M + 9; a += 4)
      line(
        [
          [a, F, 24],
          [a + 2, F, 24],
        ],
        '#ff8857',
        1.4,
      );
  } else if (kind === 'kiln') {
    box(x + 4, F, 2, w * 0.5, 6, 6, '#723f2a', '#cb9c6d');
    for (let a = x + 7; a < M; a += 8) {
      const tone = pick(['#ba6542', '#f4dcc0', '#8f4431']);
      dot(a, F + 4, 10, 3, tone, ink, 0.6);
      oval(a, F + 4, 12, 3, 1.4, '#874a29', tone, 1);
    }
    for (let i = 0; i < 8; i++) flat(x + 10 + rand() * (w - 20), F + 10 + rand() * 6, 1.6, 3, 3, '#b06846', 'none');
  } else if (kind === 'enmaku') {
    front(M, F, 21, 23, 6, '#e1d1a7');
    box(x + 9, F + 7, 1.6, 10, 4, 13, '#1c3e40', '#b08960', ink, '#935534', 1.4);
    for (let i = 0; i < 3; i++) front(x + 11, F + 11, 10 - i * 2, 6 - i, 0.58, paper, 'none');
  }
}
module.exports = { building };
