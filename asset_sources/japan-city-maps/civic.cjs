/* Building coordinates are relative to the NW corner of the lot. */
function works(c, X, Y) {
  const { ink, col, grad } = c;
  const at =
    (fn) =>
    (x, y, ...args) =>
      fn(x + X, y + Y, ...args);
  const pts =
    (fn) =>
    (p, ...args) =>
      fn(
        p.map(([x, y, z = 0]) => [x + X, y + Y, z]),
        ...args,
      );
  const box = at(c.box),
    front = at(c.front),
    side = at(c.side),
    dot = at(c.dot),
    oval = at(c.oval),
    label = at(c.label),
    glow = at(c.glow);
  const poly = pts(c.poly),
    line = pts(c.line);
  const warm = col('#ffe5a2', '#ffcf71'),
    hot = col('#fff6d6', '#fffbb1');
  const ice = col('#d5f4f5', '#98e4ff'),
    rim = col('#edf4ee', '#96a5b5');
  const marble = '#e8d8bc',
    ledge = '#fff0d4',
    steel = '#48637c',
    edge = '#273e58';
  const glass = grad(col('#99d2e2', '#1f477c'), col('#347aa4', '#0b2047'));
  const darkGlass = grad(col('#4e8ba9', '#173468'), col('#214e71', '#0f1a39'));
  const amber = grad(col('#816248', '#a46033'), col('#ffde97', '#ffd26a'));
  const white = col('#ffffff', '#86d0fb');
  function glassWall(x, y, z, w, h, n, m, shadow = false, angle = false) {
    const rect = (a, b, u, v, ...args) =>
      angle ? side(x, y + a, z + b, u, v, ...args) : front(x + a, y, z + b, u, v, ...args);
    const point = (a, b) => (angle ? [x, y + a, z + b] : [x + a, y, z + b]);
    let dx = w / n,
      dz = h / m;
    rect(0, 0, w, h, shadow ? darkGlass : glass);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * dx,
          b = j * dz,
          on = (i * 53 + j * 11 + i * j * 2 + Math.round(x)) % 13 < 5;
        if (on) {
          rect(a + 0.7, b + 0.6, dx - 1.4, dz - 1.2, amber, 'none', 0, c.night ? 0.92 : 0.13);
          rect(a + dx * 0.2, b + dz * 0.74, dx * 0.6, 0.8, hot, 'none', 0, c.night ? 0.98 : 0.53);
        } else if ((i + 2 * j) % 5 === 1) rect(a, b, dx, dz, ice, 'none', 0, 0.17);
        rect(a, b, dx, dz * 0.23, edge, 'none', 0, 0.42);
        if ((i + 3 * j) % 5 === 2) {
          rect(a + 1, b + dz * 0.19, dx * 0.31, dz * 0.25, ink, 'none', 0, 0.4);
          rect(a + dx * 0.5, b + dz * 0.19, dx * 0.35, dz * 0.13, ink, 'none', 0, 0.4);
        }
      }
    // Reflected planes are kept inside the pane boundary.
    for (let i = 0; i < n - 1; i += 5) {
      const a = dx * i;
      poly(
        [point(a, 0), point(a + dx * 0.64, 0), point(a + dx * 1.9, h), point(a + dx * 1.26, h)],
        white,
        'none',
        0,
        c.night ? 0.09 : 0.32,
      );
      line([point(a + 0.87 * dx, 0), point(a + 2 * dx, h)], white, 0.8, 0.38);
    }
    for (let i = 0; i <= n; i++) {
      rect(i * dx - 0.47, 0, 0.94, h, steel, 'none');
      line([point(i * dx + 0.5, 0), point(i * dx + 0.5, h)], rim, 0.52, 0.87);
    }
    for (let j = 0; j <= m; j++) {
      line([point(0, j * dz), point(w, j * dz)], ink, 1);
      line([point(0, j * dz + 0.55), point(w, j * dz + 0.55)], ice, 0.5, 0.7);
    }
  }
  function door(x, y, w, h = 19, n = 4) {
    front(x, y, 0, w, h, amber);
    for (let i = 0; i < n; i++) {
      const l = (w / n) * i + x;
      front(l + 0.6, y, 1, w / n - 1.2, h - 3, col('#4e7a85', '#ffe195'), steel, 0.65, 0.65);
      front(l + 1, y, 3, w / n - 2, 1.85, ice, 'none', 0, 0.71);
      line(
        [
          [l + 1, y, 1],
          [l + 1, y, h - 3],
        ],
        hot,
        0.7,
        0.9,
      );
      if (i % 2 === 0)
        line(
          [
            [l + w / n - 1.6, y, 6],
            [l + w / n - 1.6, y, 11],
          ],
          rim,
          0.75,
        );
    }
    front(x, y, h - 1.8, w, 1.3, hot, 'none');
    if (c.night) glow(x + w / 2, y, h / 2, h * 1.25, warm, 0.25);
  }
  function canopy(x, y, z, w, d) {
    box(x, y, z, w, d, 2, steel, col('#97ccce', '#47709b'), steel, ink, 0.8);
    for (let a = x + 4; a < x + w; a += 8) {
      line(
        [
          [a, y, z + 2],
          [a, y + d, z + 2],
        ],
        rim,
        0.8,
      );
      line(
        [
          [a - 0.7, y, z + 2],
          [a - 0.7, y + d, z + 2],
        ],
        steel,
        0.7,
      );
    }
    line(
      [
        [x, y + d, z + 0.5],
        [x + w, y + d, z + 0.5],
      ],
      hot,
      1,
    );
  }
  function vent(x, y, z, w = 21, d = 14) {
    box(x + 1, y + 1, z, w, d, 2, edge, steel);
    box(x, y, z + 2, w, d, 6, '#bcc6c5', '#f2ede0', '#859aab', ink, 0.65);
    for (let l = 0; l < 2; l++) front(x + 1, y + d, z + 3.5 + l * 1.5, w - 2, 0.8, steel, 'none');
    for (let k = 0; k < 2; k++) {
      const a = x + w * (0.25 + k * 0.5),
        b = y + d * 0.5;
      oval(a, b, z + 8, 3.5, 2.3, steel, ink, 0.5);
      oval(a, b, z + 8, 1.2, 0.72, rim);
    }
  }
  function grid(x, y, z, w, d, step = 12, color = '#9196a0') {
    for (let i = step; i < w; i += step)
      line(
        [
          [x + i, y, z],
          [x + i, y + d, z],
        ],
        color,
        0.43,
        0.52,
      );
    for (let j = step; j < d; j += step)
      line(
        [
          [x, y + j, z],
          [x + w, y + j, z],
        ],
        color,
        0.43,
        0.52,
      );
  }
  function rail(x, y, z, w) {
    for (let i = 0; i <= w; i += 9)
      line(
        [
          [x + i, y, z],
          [x + i, y, z + 7],
        ],
        steel,
        0.8,
      );
    line(
      [
        [x, y, z + 4],
        [x + w, y, z + 4],
      ],
      steel,
      0.7,
    );
    line(
      [
        [x, y, z + 7],
        [x + w, y, z + 7],
      ],
      ink,
      1.55,
    );
    line(
      [
        [x, y, z + 7.35],
        [x + w, y, z + 7.35],
      ],
      rim,
      0.65,
    );
  }
  return {
    ink,
    col,
    grad,
    box,
    front,
    side,
    dot,
    oval,
    label,
    glow,
    poly,
    line,
    warm,
    hot,
    ice,
    rim,
    marble,
    ledge,
    steel,
    edge,
    glass,
    darkGlass,
    amber,
    white,
    glassWall,
    door,
    canopy,
    vent,
    grid,
    rail,
  };
}

function hall(c, x, y) {
  const {
    ink,
    col,
    grad,
    box,
    front,
    side,
    dot,
    label,
    glow,
    poly,
    line,
    warm,
    hot,
    ice,
    rim,
    marble,
    ledge,
    steel,
    edge,
    glass,
    darkGlass,
    amber,
    white,
    glassWall,
    door,
    canopy,
    vent,
    grid,
    rail,
  } = works(c, x, y);
  box(2, 4, 0, 356, 130, 1, '#9f9f9b', '#d8d3c5', '#b9b8b1');
  grid(2, 4, 1, 356, 130);
  box(10, 8, 1, 344, 107, 104, marble, '#b1babd', '#b5b5ae');
  // Left-hand service street and its recessed loading door.
  for (let z = 31; z < 105; z += 25) {
    glassWall(10, 14, z, 92, 17, 9, 1, true, true);
    side(10, 8, z + 17, 107, 1.7, steel, 'none');
    side(10, 8, z - 2, 107, 1.3, rim, 'none');
  }
  for (let a = 12; a <= 108; a += 24) box(8.8, a, 28, 1.25, 2.8, 76, marble, ledge, '#9fa6a9', ink, 0.5);
  side(10, 8, 1, 107, 26, '#697888');
  side(10, 23, 1, 40, 23, '#203145');
  side(10, 24, 4, 38, 18, '#a2a8a3');
  for (let j = 5; j < 22; j += 1.6) side(10, 24, j, 38, 0.65, steel, 'none');
  for (const a of [21, 63]) {
    side(10, a, 1, 3, 23, '#d29732');
    for (let i = 2; i < 22; i += 5)
      poly(
        [
          [10, a, i],
          [10, a + 3, i + 1.5],
          [10, a + 3, i + 4],
          [10, a, i + 2.5],
        ],
        ink,
        'none',
      );
    dot(9, a + 1, 24, 1.6, warm, edge);
  }
  box(1, 18, 25, 9, 50, 2, steel, '#9aaab8', steel);
  for (const a of [73, 84, 95]) {
    side(10, a, 3, 8, 12, edge);
    for (let j = 4; j < 14; j += 2) side(10, a, j, 8, 0.75, '#9da9af', 'none');
  }
  // Continuous podium facade. The hall entry and C.STATION share this structure.
  glassWall(14, 115, 3, 336, 48, 28, 3);
  for (let a = 10; a < 354; a += 43) box(a, 115, 1, 4, 3, 53, marble, ledge, '#a7a5a1', ink, 0.55);
  for (const a of [28, 128, 203, 298]) door(a, 115, 28);
  side(8, 6, 51, 112, 3, '#9baab4');
  front(8, 118, 51, 348, 3, ledge);
  front(10, 118, 51, 344, 1, ice, 'none');
  glassWall(15, 115, 56, 165, 43, 15, 2);
  for (let i = 0; i < 6; i++) {
    box(12 + i * 33, 115, 53, 3, 4, 49, marble, ledge, '#baa58d', steel, 0.5);
    line(
      [
        [12 + i * 33, 119, 54],
        [12 + i * 33, 119, 102],
      ],
      ledge,
      0.8,
    );
  }
  box(9, 6, 102, 346, 111, 4, marble, ledge, '#8498a7');
  grid(12, 9, 106, 173, 102, 14, steel);
  rail(12, 9, 106, 162);
  box(35, 24, 106, 61, 26, 14, '#b9c1c0', '#e0dbcf', '#98a3a5');
  front(37, 50, 108, 53, 9, '#657687');
  for (let i = 0; i < 5; i++) front(37, 50, 109 + i * 1.6, 53, 0.55, rim, 'none');
  for (const i of [107, 132, 157]) vent(i, 24, 106);
  for (const i of [110, 134, 158]) vent(i, 47, 106);
  box(24, 63, 106, 71, 29, 3, steel, glass);
  grid(24, 63, 109, 71, 29, 7, rim);
  rail(11, 114, 106, 171);
  // Front-facing clerestory under a ribbed barrel vault.
  const curve = (a, b, d) => [264 + Math.cos(a) * b, d, 104 + (Math.sin(a) * 31 * b) / 87];
  const n = 32;
  for (let i = 0; i < n; i++) {
    const t = (i * Math.PI) / n,
      u = ((i + 1) * Math.PI) / n;
    const paint = i < 9 ? '#f3eee0' : i < 14 ? '#dce2e2' : i < 21 ? '#b3c3ce' : i < 27 ? '#889eaf' : '#657f99';
    poly([curve(t, 87, 8), curve(u, 87, 8), curve(u, 87, 119), curve(t, 87, 119)], paint, paint, 0.52);
    line([curve(t, 87, 8), curve(t, 87, 119)], i % 3 ? rim : steel, 0.7, 0.67);
  }
  for (const d of [8, 33, 60, 87, 115]) {
    const arc = Array.from({ length: n + 1 }, (_, i) => curve((i * Math.PI) / n, 87, d));
    line(arc, steel, 1.65);
    line(arc, rim, 0.77);
  }
  glassWall(185, 117, 55, 158, 49, 14, 3);
  const arch = Array.from({ length: n + 1 }, (_, i) => curve((i * Math.PI) / n, 87, 119));
  poly(arch, grad(col('#5f9cc3', '#1d5193'), col('#94d3e4', '#428ec4')));
  for (let i = 1; i < 14; i++) line([[264, 119, 104], curve((i * Math.PI) / 14, 85, 119)], rim, 0.87);
  line(arch, ink, 5);
  line(arch, marble, 3.7);
  line(
    arch.map(([a, b, d]) => [a, b, d + 1]),
    rim,
    0.9,
  );
  line(
    [
      [177, 119, 104],
      [351, 119, 104],
    ],
    ledge,
    2,
  );
  for (let i = 0; i < 5; i++) {
    const a = 183 + 40 * i;
    box(a, 118, 52, 4.5, 4, 52, marble, ledge, '#ada798');
    front(a + 1, 122, 54, 1, 47, ledge, 'none');
  }
  // Independent glazed entrances under the upper hall.
  box(214, 115, 1, 101, 9, 46, '#6c837f', '#c0cacc', steel);
  glassWall(215, 124, 2, 99, 44, 11, 3);
  for (const a of [217, 243, 269, 295]) door(a, 124, 18, 20, 2);
  for (const a of [212, 314]) {
    box(a, 115, 1, 5, 12, 48, marble, ledge, '#988779');
    front(a + 0.8, 127, 5, 1.6, 37, hot, 'none');
  }
  canopy(210, 123, 23, 110, 11);
  for (const a of [217, 241, 265, 289, 313]) {
    box(a, 131, 1, 1.9, 2, 22, marble, ledge, steel);
    dot(a + 1, 133, 22, 1.15, hot);
    if (c.night) glow(a + 1, 133, 22, 8, hot, 0.3);
  }
  box(27, 114, 1, 127, 11, 44, marble, '#d2d7cf', '#8497a1');
  glassWall(28, 125, 2, 124, 42, 12, 2);
  for (const a of [32, 92]) {
    front(a, 125, 8, 49, 2, col('#18a8aa', '#15c8d1'), 'none');
    for (let i = 0; i < 4; i++) front(a + 4 + i * 11, 125, 11, 6, 5, warm, 'none', 0, 0.57);
  }
  door(68, 125, 32, 19);
  box(26, 124, 22, 130, 3, 14, col('#026970', '#005f75'), ice, steel);
  front(27, 127, 22, 128, 1, ice, 'none');
  label(88, 127, 25, 'C.STATION', 10, hot);
  canopy(57, 125, 19, 55, 10);
  for (let a = 58; a <= 111; a += 52) box(a, 132, 1, 2, 2, 18, marble, ledge, steel);
  for (let a = 164; a < 206; a += 9) front(a, 118, 7, 6, 12, amber);
  for (const a of [214, 312]) {
    line(
      [
        [a, 122, 51],
        [a, 122, 100],
      ],
      steel,
      1.25,
    );
    front(a, 123, 61, 7, 37, col('#994764', '#d5567a'), ink, 0.5);
    for (let i = 1; i < 5; i++)
      line(
        [
          [a + 1, 123, 61 + i * 6],
          [a + 6, 123, 65 + i * 6],
        ],
        hot,
        0.66,
      );
  }
}

function aquarium(c, x, y) {
  const {
    ink,
    col,
    grad,
    box,
    front,
    side,
    dot,
    oval,
    glow,
    poly,
    line,
    warm,
    hot,
    ice,
    rim,
    marble,
    ledge,
    steel,
    edge,
    glass,
    darkGlass,
    amber,
    white,
    glassWall,
    door,
    canopy,
    vent,
    grid,
    rail,
  } = works(c, x, y);
  box(2, 5, 0, 207, 128, 1, '#abaeab', '#d5d8d2', '#b8bcb7');
  grid(3, 6, 1, 205, 126);
  // A department store with two retail floors beneath the aquarium.
  box(8, 9, 1, 195, 106, 84, '#e9e5d8', '#b9cad6', '#93a8b8');
  side(8, 10, 2, 104, 23, steel);
  for (let i = 0; i < 3; i++) {
    const z = 3 + i * 26;
    glassWall(8, 34, z, 74, 18, 6, 1, true, true);
    side(8, 10, z + 18, 104, 2, edge, 'none');
    side(8, 10, z + 20, 104, 1.8, rim, 'none');
  }
  for (let k = 0; k < 4; k++) vent(1, 15 + 24 * k, 0, 8, 14);
  for (let i = 0; i < 3; i++) {
    const z = 3 + i * 26;
    glassWall(11, 115, z, 189, 19, 18, 1);
    front(9, 115, z + 19, 193, 1.5, steel, 'none');
    front(9, 115, z + 21, 193, 1.1, rim, 'none');
  }
  for (const a of [8, 55, 102, 149, 198]) box(a, 115, 1, 4, 3, 80, '#ebe5dc', ledge, '#a7adb1');
  // Ground-floor tenants and the recessed main elevator lobby.
  for (const [a, accent] of [
    [13, '#a34835'],
    [60, '#af7851'],
    [155, '#417b78'],
  ]) {
    door(a + 10, 115, 20, 18, 2);
    poly(
      [
        [a, 115, 21],
        [a + 41, 115, 21],
        [a + 41, 124, 17],
        [a, 124, 17],
      ],
      accent,
    );
    front(a, 124, 15, 41, 2, accent);
    line(
      [
        [a, 124, 15],
        [a + 41, 124, 15],
      ],
      hot,
      0.8,
    );
  }
  box(105, 116, 1, 43, 5, 24, edge, steel);
  door(109, 121, 35, 20);
  canopy(103, 120, 22, 47, 13);
  for (const a of [105, 146]) box(a, 129, 1, 2.6, 2.6, 21, marble, ledge, steel);
  // Stepped upper gallery with open viewing windows at one end.
  side(4, 4, 79, 117, 6, steel);
  front(4, 121, 79, 203, 6, '#e5e1cf');
  front(5, 121, 79, 201, 1.5, ice, 'none');
  box(2, 3, 85, 207, 119, 50, '#62abd4', '#b0c2ce', '#5780a0');
  glassWall(2, 5, 86, 115, 47, 10, 3, true, true);
  glassWall(3, 122, 86, 205, 47, 16, 3);
  const cobalt = col('#07548b', '#043787'),
    pale = col('#72dada', '#23dce9');
  const sea = grad(col('#24b7ce', '#05aedd'), cobalt);
  front(52, 122, 87, 153, 45, sea);
  // An etched shoal, bubbles and a spotted whale shark made of sign shapes.
  for (let k = 0; k < 5; k++) {
    const w = [
      [53, 122, 87],
      [53, 122, 92 + k * 0.65],
    ];
    for (let j = 0; j < 14; j++) w.push([54 + j * 11.5, 122, 92 + Math.sin(j * 0.7 + k * 0.78) * 2.2 + k * 0.9]);
    w.push([204, 122, 87]);
    poly(w, ice, 'none', 0, 0.1);
  }
  for (const i of [0, 1, 2, 3, 4]) {
    const a = 57 + 30 * i;
    poly(
      [
        [a, 122, 132],
        [a + 10, 122, 132],
        [a + 19, 122, 92],
        [a + 15, 122, 92],
      ],
      white,
      'none',
      0,
      0.1,
    );
    for (let j = 0; j < 4; j++)
      dot(
        a + 3 + ((j * 7 + i * 3) % 18),
        122,
        94 + j * 8 + ((i + j) % 4),
        0.8 + ((i + j) % 3) * 0.38,
        'none',
        pale,
        0.62,
        0.86,
      );
  }
  const whiteFish = col('#edf9f4', '#b6f6ff');
  const fish = [
    [87, 111],
    [90, 115],
    [100, 117],
    [112, 118],
    [120, 117],
    [127, 126],
    [134, 117],
    [144, 115],
    [155, 111],
    [165, 110],
    [174, 123],
    [171, 109],
    [177, 100],
    [165, 106],
    [151, 105],
    [142, 102],
    [129, 101],
    [120, 94],
    [114, 94],
    [117, 101],
    [101, 102],
    [92, 105],
    [87, 108],
  ].map(([a, z]) => [a, 122, z]);
  poly(fish, whiteFish, cobalt, 0.8);
  poly(
    [
      [89, 122, 110],
      [95, 122, 115],
      [111, 122, 117],
      [132, 122, 115],
      [149, 122, 110],
      [158, 122, 108],
      [136, 122, 107],
      [112, 122, 108],
      [97, 122, 110],
    ],
    col('#2189aa', '#006bae'),
    'none',
  );
  for (let i = 0; i < 10; i++) {
    dot(98 + i * 4.8, 122, 113 - i * 0.37, 0.8, whiteFish);
    if (i < 8) dot(99 + i * 4.8, 122, 111 - i * 0.3, 0.65, whiteFish);
  }
  dot(94, 122, 109, 1, cobalt);
  line(
    [
      [88, 122, 108],
      [96, 122, 107],
      [100, 122, 107.6],
    ],
    cobalt,
    0.68,
  );
  for (const [a, b] of [
    [61, 111],
    [67, 120],
    [76, 115],
    [72, 101],
    [177, 97],
    [184, 103],
    [193, 100],
    [187, 117],
    [156, 121],
  ]) {
    poly(
      [
        [a - 3, 122, b],
        [a, 122, b + 1.8],
        [a + 3, 122, b + 0.2],
        [a + 5, 122, b + 2],
        [a + 5, 122, b - 2],
        [a + 3, 122, b - 0.2],
        [a, 122, b - 1.8],
      ],
      whiteFish,
      'none',
      0,
      0.87,
    );
  }
  for (const a of [3, 50, 205]) box(a, 122, 84, 3, 3, 51, '#d8eee7', rim, steel);
  for (const z of [85, 132]) front(3, 122, z, 205, 2, ice, 'none');
  box(0.5, 1, 135, 210, 124, 4, '#e5e9dc', '#becdd0', '#8b98a6');
  grid(3, 3, 139, 205, 120, 15, steel);
  rail(3, 3, 139, 198);
  for (const a of [12, 37, 62]) vent(a, 18, 139);
  box(104, 17, 139, 63, 27, 10, '#b4bab4', '#e3e2d4', '#94a0a8');
  for (let i = 0; i < 10; i++) front(111 + i * 5, 44, 141, 3.5, 6, steel, 'none');
  for (const a of [16, 107]) {
    box(a, 58, 139, 82, 40, 3, steel, darkGlass);
    grid(a, 58, 142, 82, 40, 10, ice);
    for (let i = 0; i < 4; i++)
      line(
        [
          [a, 58 + i * 10, 142],
          [a + 82, 58 + i * 10, 142],
        ],
        rim,
        0.85,
      );
  }
  rail(3, 122, 139, 198);
}

function sento(c, x, y) {
  const {
    ink,
    col,
    grad,
    box,
    front,
    side,
    dot,
    oval,
    label,
    glow,
    poly,
    line,
    warm,
    hot,
    ice,
    rim,
    marble,
    ledge,
    steel,
    edge,
    amber,
    grid,
  } = works(c, x, y);
  const wood = '#895134',
    oak = '#c4874d',
    dark = '#493a39',
    plaster = '#f0dcb4',
    tile = '#434f64',
    sky = '#7d8fa3';
  function tiled(x1, y1, w, d, eave, rise) {
    const x2 = x1 + w,
      y2 = y1 + d,
      h = eave + rise,
      mid = (y1 + y2) / 2,
      hip = Math.min(d * 0.32, w * 0.24);
    const a = [x1, y1, eave],
      b = [x2, y1, eave],
      u = [x1 + hip, mid, h],
      v = [x2 - hip, mid, h],
      p = [x1, y2, eave],
      q = [x2, y2, eave];
    box(x1, y1, eave - 2, w, d, 2, dark, tile, edge);
    poly([b, q, v], sky);
    poly([a, b, v, u], sky);
    poly([a, p, u], tile);
    poly([p, q, v, u], '#566783');
    const mix = (A, B, t) => A.map((n, i) => n + (B[i] - n) * t);
    for (let f = 0; f < 1; f += 0.105) line([mix(p, u, f), mix(q, v, f)], edge, 0.57, 0.8);
    for (let f = 0; f < 1; f += 0.1) line([mix(a, u, f), mix(p, u, f)], edge, 0.62, 0.9);
    for (let i = 1; i < w / 3; i++) {
      const f = (i * 3) / w;
      line([mix(p, q, f), mix(u, v, f)], sky, 0.6);
      line([mix(p, q, f), mix(u, v, f)], ice, 0.36, 0.25);
      dot(x1 + 3 * i, y2, eave, 0.8, sky, ink, 0.44);
    }
    for (let i = 2; i < d; i += 3) line([mix(a, p, i / d), u], sky, 0.52, 0.6);
    for (const path of [
      [a, u],
      [b, v],
      [p, u, v, q],
    ]) {
      line(path, ink, 3.3);
      line(path, sky, 2);
      line(path, rim, 0.59, 0.57);
    }
  }
  function lamp(x, y, z) {
    line(
      [
        [x, y, z + 4],
        [x, y, z + 7],
      ],
      wood,
      0.9,
    );
    oval(x, y, z, 2.65, 4.6, col('#f3a051', '#ff963d'), dark, 0.8);
    line(
      [
        [x - 1.7, y, z + 4],
        [x + 1.7, y, z + 4],
      ],
      dark,
      1.4,
    );
    line(
      [
        [x - 1.7, y, z - 4],
        [x + 1.7, y, z - 4],
      ],
      dark,
      1.4,
    );
    line(
      [
        [x - 0.7, y, z - 3],
        [x - 0.7, y, z + 3],
      ],
      hot,
      1,
    );
    if (c.night) glow(x, y, z, 12, warm, 0.55);
  }
  function screens(x, y, z, w, h, n) {
    front(x, y, z, w, h, amber, dark);
    front(x, y, z + 1, w, h - 2, warm, 'none', 0, c.night ? 0.51 : 0.3);
    for (let j = 0; j <= n; j++) front(x + (j * w) / n, y, z, 1, h, wood, 'none');
    for (let j = 1; j <= 4; j++)
      line(
        [
          [x, y, z + (j * h) / 5],
          [x + w, y, z + (j * h) / 5],
        ],
        dark,
        0.5,
      );
  }
  box(1, 2, 0, 230, 127, 1, '#88877d', '#c6bba1', '#999790');
  grid(1, 2, 1, 230, 127, 9);
  // Screened outdoor bath, deep in the back court.
  box(145, 4, 1, 83, 4, 20, wood, oak, dark);
  box(224, 7, 1, 4, 81, 20, wood, oak, dark);
  for (let i = 149; i < 227; i += 3)
    line(
      [
        [i, 8, 2],
        [i, 8, 21],
      ],
      dark,
      0.6,
    );
  for (let i = 8; i < 86; i += 3)
    line(
      [
        [224, i, 2],
        [224, i, 21],
      ],
      dark,
      0.6,
    );
  for (const z of [6, 16, 21])
    line(
      [
        [145, 8, z],
        [224, 8, z],
        [224, 86, z],
      ],
      dark,
      1.65,
    );
  oval(186, 46, 2, 36, 22, '#837663', dark);
  oval(186, 46, 2, 31, 18, grad(col('#53878b', '#295679'), col('#a1d2be', '#5cb0be')), dark);
  for (let k = 0; k < 23; k++) {
    const f = (2 * Math.PI * k) / 23;
    oval(
      186 + 34 * Math.cos(f),
      46 + 32 * Math.sin(f),
      4,
      4.5 + (k % 3),
      2.8 + (k % 2),
      ['#8e8c7a', '#ada690', '#797669'][k % 3],
      dark,
      0.6,
    );
  }
  for (let i = 0; i < 5; i++)
    line(
      [
        [166 + i * 7, 42 + (i % 2) * 8, 2.4],
        [170 + i * 7, 41 + (i % 2) * 8, 2.4],
      ],
      ice,
      0.75,
    );
  // Old service wing and the tapered brick flue.
  box(9, 7, 1, 47, 91, 35, '#cdaf87', '#ab9881', '#997858');
  const brick = grad('#74493b', '#cc8863', true);
  poly(
    [
      [16, 31, 36],
      [33, 31, 36],
      [29, 31, 119],
      [20, 31, 119],
    ],
    brick,
  );
  for (let i = 0; i <= 21; i++) {
    const z = 38 + i * 3.8,
      w = 8.25 - i * 0.18;
    line(
      [
        [24.5 - w, 31, z],
        [24.5, 31, z - 1.2],
        [24.5 + w, 31, z],
      ],
      '#694739',
      0.53,
    );
  }
  for (const z of [57, 81, 106, 117]) {
    const w = 8.5 - (z - 36) * 0.046;
    line(
      [
        [24.5 - w, 31, z],
        [24.5, 31, z - 1.25],
        [24.5 + w, 31, z],
      ],
      steel,
      1.75,
    );
  }
  oval(24.5, 31, 119, 5.3, 2.2, dark, oak, 1.4);
  for (let a = 58; a < 99; a += 9) side(9, a, 12, 6, 16, amber);
  box(37, 9, 1, 119, 94, 44, plaster, wood, '#b49a7a');
  box(36, 8, 27, 121, 96, 3, wood, dark, dark);
  screens(41, 103, 31, 111, 10, 24);
  tiled(31, 3, 131, 106, 46, 22);
  box(150, 77, 1, 76, 36, 24, plaster, dark, wood);
  screens(155, 113, 6, 68, 15, 14);
  tiled(146, 72, 85, 47, 26, 11);
  box(6, 92, 1, 152, 27, 24, plaster, wood, wood);
  for (const i of [11, 40, 124]) screens(i, 119, 5, 25, 15, 7);
  for (const i of [6, 37, 67, 122, 153]) box(i, 119, 1, 3.2, 2, 23, wood, oak, dark);
  tiled(3, 88, 159, 35, 25, 10);
  // Central porch and indigo bath curtains.
  box(70, 111, 1, 47, 12, 22, wood, oak, dark);
  screens(73, 123, 2, 41, 17, 7);
  for (const i of [70, 115]) box(i, 117, 1, 3, 10, 24, wood, oak, dark);
  for (let i = 0; i < 4; i++) front(75 + i * 9.5, 125, 9 + (i % 2) * 0.5, 9, 10, col('#233f69', '#233a73'), dark, 0.48);
  for (let k = 0; k < 4; k++) front(75 + k * 9.5, 125, 16.8, 9, 0.7, rim, 'none');
  for (const a of [68, 120]) lamp(a, 126, 16);
  poly(
    [
      [67, 129, 24],
      [94, 129, 39],
      [121, 129, 24],
    ],
    plaster,
    dark,
    1.2,
  );
  for (let i = -2; i <= 2; i++) front(93 + i * 6, 129, 24, 2, 13 - Math.abs(i) * 3.3, wood, 'none');
  poly(
    [
      [66, 112, 24],
      [94, 112, 39],
      [94, 129, 39],
      [66, 129, 24],
    ],
    tile,
  );
  line(
    [
      [66, 129, 24],
      [94, 129, 39],
      [122, 129, 24],
    ],
    ink,
    4,
  );
  line(
    [
      [66, 129, 24],
      [94, 129, 39],
      [122, 129, 24],
    ],
    sky,
    2.1,
  );
  front(69, 129, 22, 50, 2.5, wood, dark);
  dot(94, 129, 30, 8, wood, dark, 0.85);
  label(94, 129, 26.3, 'ゆ', 10.7, hot);
  for (let k = 0; k < 3; k++) {
    const a = 90 + 4 * k;
    line(
      [
        [a, 125, 10],
        [a + 0.7, 125, 11.5],
        [a - 0.4, 125, 13.5],
        [a + 0.2, 125, 15],
      ],
      rim,
      0.95,
    );
  }
  if (c.night) glow(94, 126, 15, 18, warm, 0.44);
}
module.exports = { hall, aquarium, sento };

// Skyline seen from the ticket gates: a round and a rectangular glass tower.
function towers(c, x, y) {
  const {
    ink,
    col,
    grad,
    box,
    front,
    side,
    dot,
    poly,
    line,
    glow,
    warm,
    hot,
    ice,
    rim,
    marble,
    ledge,
    steel,
    edge,
    glass,
    darkGlass,
    glassWall,
    door,
    canopy,
    vent,
    grid,
    rail,
  } = works(c, x, y);
  const silver = col('#d6e8ea', '#6e95bd'),
    pearl = col('#f8efda', '#8fadcd');
  const cyan = col('#2284a3', '#235494'),
    vivid = col('#27bdbb', '#3de2ee');
  const deep = col('#195584', '#0c244c'),
    blue = col('#3d8cb4', '#183671');
  const signal = col('#bd3446', '#ff383f');
  box(2, 3, 0, 341, 91, 2, marble, '#b0b4b6', steel);
  box(8, 5, 2, 327, 79, 55, marble, '#b4c0c3', steel);
  glassWall(8, 6, 4, 77, 50, 7, 2, true, true);
  glassWall(10, 84, 4, 325, 50, 27, 2);
  for (let a = 9; a < 335; a += 36) box(a, 84, 2, 3, 3, 55, silver, rim, steel);
  door(141, 85, 48);
  canopy(138, 85, 21, 53, 9);
  rail(9, 83, 57, 324);
  // A slim lower annex supports the projecting cylindrical curtain wall.
  box(269, 7, 57, 70, 68, 67, marble, '#ced2cd', steel);
  glassWall(271, 75, 59, 66, 61, 7, 3);
  for (const a of [279, 305]) vent(a, 28, 124);
  box(128, 18, 57, 71, 60, 58, steel, '#b5c3ca', edge);
  glassWall(129, 78, 58, 69, 53, 7, 2, true);
  vent(149, 25, 115);
  // Only the camera-facing half of the ellipse is drawn. The start tangent
  // follows the projection so its narrow outer bays fold exactly at the rim.
  function drum(cx, cy, rx, ry, z0, z1, bays, floors) {
    const t0 = Math.atan((0.36 * ry) / rx),
      step = Math.PI / bays,
      h = (z1 - z0) / floors;
    const point = (i, z) => [cx + rx * Math.cos(t0 + i * step), cy + ry * Math.sin(t0 + i * step), z];
    const arc = (z, count = bays) => Array.from({ length: count + 1 }, (_, i) => point(i, z));
    for (let i = 0; i < bays; i++) {
      const band = i / bays;
      const tone =
        band < 0.1 ? blue : band < 0.25 ? cyan : band < 0.36 ? silver : band < 0.51 ? ice : band < 0.67 ? blue : deep;
      const panel = (a, b, paint, opacity = 1) =>
        poly([point(i, a), point(i + 1, a), point(i + 1, b), point(i, b)], paint, 'none', 0, opacity);
      panel(z0, z1, tone);
      panel(z0, z1, glass, 0.49);
      for (let j = 0; j < floors; j++) {
        const z = z0 + h * j;
        if ((i * 3 + j * 7 + i * j) % 17 < 5) panel(z + 1.1, z + h * 0.77, warm, c.night ? 0.93 : 0.18);
        if ((i * 17 + j * 2) % 11 < 3) panel(z + 1, z + h * 0.24, ink, 0.31);
        panel(z + h * 0.78, z + h - 0.35, deep, 0.7);
      }
    }
    for (let i = 0; i <= bays; i++) {
      line([point(i, z0), point(i, z1)], ink, i % 4 ? 0.55 : 1.55);
      if (i % 4 === 0) line([point(i, z0), point(i, z1)], silver, 0.8);
    }
    for (let j = 0; j <= floors; j++) {
      const z = z0 + h * j;
      line(arc(z), ink, 1.3);
      line(arc(z + 0.58), silver, 0.65);
      if (j > 0 && j % 3 === 0) {
        line(arc(z), steel, 3.4);
        line(arc(z + 1), pearl, 1.9);
      }
    }
    poly(arc(z1, bays * 2), '#9caeb8', ink, 1.2);
    line(arc(z1 - 2), pearl, 2.5);
    line(arc(z1 - 0.7), silver, 0.8);
  }
  drum(248, 48, 77, 44, 57, 130, 25, 3);
  drum(245, 47, 68, 39, 130, 204, 23, 3);
  drum(193, 66, 23, 22, 57, 150, 11, 4);
  // Shadow lines and air-handling plant behind the round roof parapet.
  for (let i = 0; i < 3; i++) vent(206 + i * 25, 36, 204);
  box(226, 58, 204, 36, 10, 4, silver, '#c5cecb', steel);
  for (let i = 0; i < 6; i++) front(229 + i * 5, 68, 205, 3, 2, steel, 'none');
  for (const a of [189, 298]) {
    line(
      [
        [a, 45, 204],
        [a, 45, 211],
      ],
      steel,
      1,
    );
    dot(a, 45, 211, 1.55, signal);
    if (c.night) glow(a, 45, 211, 6, signal, 0.68);
  }
  // The rectangular tower steps back above the city screen.
  box(7, 9, 57, 141, 77, 108, steel, '#aec8cd', edge);
  glassWall(7, 11, 59, 74, 104, 7, 5, true, true);
  glassWall(9, 86, 59, 137, 104, 15, 5);
  for (let i = 0; i <= 4; i++) {
    box(6 + 35 * i, 86, 57, 3, 3, 108, silver, pearl, steel);
    side(7, 11 + i * 18, 58, 1.5, 106, steel, 'none');
  }
  box(5, 8, 164, 146, 81, 4, silver, '#c0d5d8', steel);
  box(16, 16, 168, 118, 61, 68, steel, '#d0d5ce', deep);
  glassWall(16, 17, 169, 59, 65, 6, 3, true, true);
  glassWall(17, 77, 169, 115, 65, 12, 3);
  for (let i = 0; i <= 6; i++) front(16 + i * 19.3, 77, 168, 1.45, 68, pearl, steel, 0.52);
  for (let i = 0; i < 3; i++) {
    front(16, 77, 170 + i * 21.7, 118, 2.3, deep, 'none', 0, 0.79);
    side(16, 16, 170 + i * 21.7, 61, 2.3, edge, 'none', 0, 0.79);
  }
  box(14, 15, 235, 121, 64, 3, steel, '#bfced0', edge);
  line(
    [
      [14, 15, 238],
      [14, 79, 238],
      [135, 79, 238],
    ],
    pearl,
    1.7,
  );
  grid(16, 18, 238, 115, 57, 14, steel);
  for (const a of [23, 48, 73]) vent(a, 38, 238);
  box(102, 31, 238, 20, 30, 7, '#7e97a9', '#cbd5d6', steel);
  rail(17, 77, 238, 117);
  for (const a of [17, 132]) {
    dot(a, 77, 244, 1.7, signal);
    if (c.night) glow(a, 77, 244, 6, signal, 0.7);
  }
  // Yuzugaya's citrus billboard. All artwork lives on the same facade plane.
  box(13, 87, 90, 122, 6, 69, edge, steel, ink);
  const pink = col('#ea436a', '#ff427e'),
    lemon = col('#ffd83d', '#ffd837'),
    light = col('#fff7bc', '#fffdda');
  front(15, 93, 92, 118, 65, grad(col('#6b42bc', '#673eff'), pink, true), ice, 0.8);
  poly(
    [
      [15, 93, 92],
      [15, 93, 105],
      [71, 93, 157],
      [103, 93, 157],
      [42, 93, 92],
    ],
    vivid,
    'none',
  );
  poly(
    [
      [57, 93, 92],
      [121, 93, 157],
      [133, 93, 157],
      [133, 93, 139],
      [86, 93, 92],
    ],
    lemon,
    'none',
    0,
    0.53,
  );
  function ring(a, b, r, start = 0, end = 2 * Math.PI) {
    return Array.from({ length: 41 }, (_, i) => {
      const t = start + ((end - start) * i) / 40;
      return [a + r * Math.cos(t), 93, b + r * Math.sin(t)];
    });
  }
  poly(ring(75, 122, 23), lemon, light, 1.8);
  poly(
    [
      [68, 93, 142],
      [66, 93, 148],
      [60, 93, 152],
      [47, 93, 151],
      [54, 93, 145],
      [61, 93, 143],
    ],
    '#277d70',
    light,
    0.95,
  );
  poly(ring(75, 122, 19), light, 'none');
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    poly(
      [[75 + 3 * Math.cos(a + 0.39), 93, 122 + 3 * Math.sin(a + 0.39)], ...ring(75, 122, 17, a + 0.065, a + 0.72)],
      i % 2 ? lemon : col('#ffb530', '#ffa61d'),
      'none',
    );
  }
  for (const [a, b, r] of [
    [37, 137, 4],
    [28, 109, 3],
    [110, 145, 3.6],
    [117, 104, 5],
    [46, 111, 2],
    [108, 116, 2],
  ]) {
    poly(
      [
        [a - r, 93, b],
        [a - 1, 93, b + 0.9],
        [a, 93, b + r * 1.38],
        [a + 1, 93, b + 0.9],
        [a + r, 93, b],
        [a + 1, 93, b - 0.9],
        [a, 93, b - r * 1.38],
        [a - 1, 93, b - 0.9],
      ],
      light,
      'none',
    );
  }
  if (c.night) glow(80, 93, 121, 84, pink, 0.18);
}
module.exports.towers = towers;
