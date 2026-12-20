'use strict';

// Vehicle coordinates (u, v, z): u runs towards the nose, +v towards the
// visible flank. Rear/front lights and the kerb-side doors follow the heading.
function car(c, x, y, dir = 'E', type = 'car', color) {
  const { poly, line, grad, ink, col, glow, rand, night } = c;
  const bus = type === 'bus',
    truck = type === 'truck',
    taxi = type === 'taxi';
  const across = dir === 'E' || dir === 'W';
  const s = dir === 'E' || dir === 'S' ? 1 : -1;
  const nose = dir === 'W' || dir === 'S' ? 1 : -1;
  const left = dir === 'W' || dir === 'N';
  const l = bus ? 38 : truck ? 21 : taxi ? 18 : 16,
    w = bus ? 9 : truck ? 8 : 7;
  const point = (u, v, z = 0) => (across ? [x + s * u, y + v, z] : [x - v, y + s * u, z]);
  const points = (arr) => arr.map((p) => point(...p));
  const face = (arr, fill, stroke = ink, sw = 0.65, opacity = 1) => poly(points(arr), fill, stroke, sw, opacity);
  const edge = (arr, stroke = ink, sw = 0.6, opacity = 1) => line(points(arr), stroke, sw, opacity);
  const side = (a, b, z, h, fill, stroke = 'none', sw = 0.45) =>
    face(
      [
        [a, w, z],
        [b, w, z],
        [b, w, z + h],
        [a, w, z + h],
      ],
      fill,
      stroke,
      sw,
    );
  const end = (a, b, z, h, fill, stroke = 'none', sw = 0.45) =>
    face(
      [
        [nose * l, a, z],
        [nose * l, b, z],
        [nose * l, b, z + h],
        [nose * l, a, z + h],
      ],
      fill,
      stroke,
      sw,
    );
  const top = (a, b, r, z, fill, stroke = ink, sw = 0.55) =>
    face(
      [
        [a, -r, z],
        [b, -r, z],
        [b, r, z],
        [a, r, z],
      ],
      fill,
      stroke,
      sw,
    );
  const rim = (a, b, r, z, h, fill) => {
    sideWall(a, b, r, z, h, fill);
    const u = nose === 1 ? b : a;
    face(
      [
        [u, -r, z],
        [u, r, z],
        [u, r, z + h],
        [u, -r, z + h],
      ],
      fill,
    );
    top(a, b, r, z + h, fill);
  };
  function sideWall(a, b, r, z, h, fill) {
    face(
      [
        [a, r, z],
        [b, r, z],
        [b, r, z + h],
        [a, r, z + h],
      ],
      fill,
    );
  }
  const choose = (list) => list[Math.floor(rand() * list.length)];
  const paint =
    color ||
    (bus
      ? '#f4f1df'
      : truck
        ? '#eff1ec'
        : taxi
          ? choose(['#314353', '#263851', '#f7ba42'])
          : choose([
              '#f0f2eb',
              '#7999b8',
              '#c4d0d2',
              '#d84f40',
              '#f7f4ed',
              '#455873',
              '#dbded6',
              '#2a79b4',
              '#fafaf7',
              '#d9c6a4',
            ]));
  const stripe = bus ? choose(['#2c979b', '#c74739', '#2772a7']) : truck ? '#5594ab' : '#f2b340';
  const shade = col('#26314a', '#080d21'),
    light = col('#fffbdc', '#fff8bc');
  const window = grad(col('#224669', '#122646'), col('#77accc', '#41678d'));
  const lamp = col('#fffcee', '#fff6c1'),
    brake = col('#d52f28', '#ff463b');
  const panel = col('#182b45', '#09101e');
  const glass = bus && night ? grad(col('#4d7792', '#807060'), col('#b7cdce', '#ffe39a')) : window;
  const low = bus ? 3 : truck ? 2.8 : 2;
  const hood = bus ? 11 : truck ? 9 : 6.1;
  const shadow = [
    [-l + 1, -w],
    [l - 1, -w],
    [l + 1, -w + 2],
    [l + 1, w - 1],
    [l - 1, w + 1],
    [-l + 1, w + 1],
    [-l - 1, w - 1],
    [-l - 1, -w + 2],
  ];
  face(shadow, shade, 'none', 0, 0.47);
  face(
    shadow.map(([a, b]) => [a + (across ? -s : s) * 1.7, b + (across ? 1 : -1) * 2]),
    shade,
    'none',
    0,
    0.24,
  );
  if (night) {
    for (const v of [-w + 2, w - 2]) {
      face(
        [
          [l, v - 1],
          [l + 13, v - 3],
          [l + 13, v + 3],
          [l, v + 1],
        ],
        light,
        'none',
        0,
        0.13,
      );
      glow(...point(l + 5, v), 6, light, 0.2);
    }
  }
  side(-l, l, low, hood - low, paint, ink, 0.7);
  end(-w, w, low, hood - low, paint, ink, 0.7);
  top(-l, l, w, hood, paint);
  side(-l, l, low, 1.2, panel);
  end(-w, w, low, 1.1, panel);
  edge(
    [
      [-l, w, hood],
      [l, w, hood],
    ],
    light,
    0.65,
    0.84,
  );
  if (bus) {
    // Coach windows with destination panel and double folding door.
    side(-l, l, hood, 11.4, paint, ink, 0.7);
    end(-w, w, hood, 11.4, paint, ink, 0.7);
    side(-l, l, 9.3, 2.5, stripe);
    side(-l, l, 6.2, 1, stripe);
    side(-l + 1, l - 1, 12, 9, panel);
    for (let i = 0; i < 9; i++) {
      const a = -l + 1.8 + i * 8.15;
      side(a, a + 7.1, 12.8, 7.5, glass);
      edge(
        [
          [a + 0.2, w, 18.3],
          [a + 6.9, w, 18.3],
        ],
        panel,
        0.5,
      );
      edge(
        [
          [a + 1.5, w, 13],
          [a + 0.3, w, 16],
        ],
        light,
        0.65,
        0.4,
      );
    }
    if (left) {
      side(26.5, 34, 4, 17, panel);
      for (let u of [27.3, 30.6]) side(u, u + 2.6, 6, 13, glass);
      side(26.5, 34, 4, 0.7, light);
    }
    for (let u of [-11, -2, 7]) {
      side(u, u + 8, 4, 3.6, paint, ink, 0.4);
      edge(
        [
          [u + 3, w, 6.8],
          [u + 5, w, 6.8],
        ],
        ink,
        0.7,
      );
    }
    side(-35, -29, 5, 3.4, panel);
    end(-w + 1, w - 1, 10, 10.6, panel);
    end(-w + 1.6, w - 1.6, 10.7, 7.4, window);
    end(-4, 4, 18.9, 1.1, col('#eab357', '#ffcf5d'));
    end(-w, w, 7.4, 1.8, stripe);
    top(-l, l, w, 22.4, paint);
    top(-l + 1, l - 1, w - 1, 22.5, '#e3ebea', 'none');
    rim(-12, 14, 5, 22.5, 1.6, '#e3e7e3');
    for (let u of [-5, 7]) {
      const ring = Array.from({ length: 12 }, (_, j) => [
        u + 3 * Math.cos((j * Math.PI) / 6),
        3 * Math.sin((j * Math.PI) / 6),
        24.2,
      ]);
      face(ring, '#8092a0', ink, 0.4);
    }
    edge(
      [
        [l - 2, w, 16],
        [l + 1, w + 1, 16],
        [l + 1, w + 1, 13.5],
      ],
      panel,
      1.2,
    );
  } else if (truck) {
    const white = '#edf0e9';
    rim(-l, 6, w, hood, 13, white);
    side(-l + 0.5, 5.5, 7, 15, '#d4e0e1', ink, 0.6);
    for (let a = -19; a <= 5; a += 2.4)
      edge(
        [
          [a, w, 8],
          [a, w, 21],
        ],
        white,
        0.65,
      );
    side(-l, 6, 8.5, 2.4, stripe);
    side(-l, 6, 11.6, 0.7, stripe);
    if (nose === -1) {
      end(-w, w, 6, 16, '#a5bac6', ink);
      for (const a of [-7, 0.5]) {
        end(a, a + 6.5, 7, 13.8, '#d7e0e1', ink);
        end(a + 3, a + 3.6, 7.8, 12, '#627882');
      }
    }
    // Forward-control cab.
    face(
      [
        [7, w, hood],
        [l, w, hood],
        [l - 2, w - 1, 16],
        [7, w - 1, 16],
      ],
      paint,
    );
    face(
      [
        [8, w, hood + 0.3],
        [l - 1, w, hood + 0.3],
        [l - 3, w - 1, 15.1],
        [8, w - 1, 15.1],
      ],
      window,
    );
    if (nose === 1) {
      face(
        [
          [l, -w, hood],
          [l, w, hood],
          [l - 2, w - 1, 16],
          [l - 2, -w + 1, 16],
        ],
        paint,
      );
      face(
        [
          [l, -w + 1, hood + 0.4],
          [l, w - 1, hood + 0.4],
          [l - 2, w - 2, 15.5],
          [l - 2, -w + 2, 15.5],
        ],
        window,
      );
    }
    top(7, l - 2, w - 1, 16, paint);
    side(8, 10, 7.3, 0.8, panel);
    edge(
      [
        [15, w, 9.6],
        [17, w - 1, 15],
      ],
      ink,
      1,
    );
  } else {
    // Passenger cabin narrows towards the roof. The near windscreen always
    // overlaps the far side and leaves both bonnet and boot visible.
    const rear = -l + 4.5,
      front = l - 7,
      a = rear + 4,
      b = front - 4.6,
      h = 11.6;
    face(
      [
        [rear, w, hood],
        [front, w, hood],
        [b, w - 1, h],
        [a, w - 1, h],
      ],
      paint,
    );
    face(
      [
        [rear + 1.5, w, hood + 0.5],
        [front - 1.2, w, hood + 0.5],
        [b - 0.2, w - 1, h - 0.5],
        [a + 0.3, w - 1, h - 0.5],
      ],
      window,
      ink,
      0.45,
    );
    edge(
      [
        [-2, w, hood + 0.5],
        [-2, w - 1, h - 0.5],
      ],
      ink,
      1,
    );
    edge(
      [
        [-1, w - 1, h - 0.8],
        [1.6, w - 1, h - 0.8],
      ],
      light,
      0.57,
      0.8,
    );
    const base = nose === 1 ? front : rear,
      roof = nose === 1 ? b : a;
    face(
      [
        [base, -w, hood],
        [base, w, hood],
        [roof, w - 1, h],
        [roof, -w + 1, h],
      ],
      paint,
    );
    face(
      [
        [base, -w + 1, hood + 0.2],
        [base, w - 1, hood + 0.2],
        [roof, w - 2, h - 0.4],
        [roof, -w + 2, h - 0.4],
      ],
      window,
      ink,
      0.55,
    );
    edge(
      [
        [base, -w + 1, hood + 0.6],
        [roof, -w + 3, h - 0.6],
      ],
      light,
      0.9,
      0.68,
    );
    top(a, b, w - 1, h, paint);
    edge(
      [
        [a, w - 1, h],
        [b, w - 1, h],
      ],
      light,
      0.65,
      0.9,
    );
    edge(
      [
        [-2, w, 3.3],
        [-2, w, hood],
      ],
      ink,
      0.45,
    );
    for (const u of [rear + 3, 0.2]) side(u, u + 1.8, 4.7, 0.6, panel);
    if (taxi) {
      side(-l, l, 4, 0.85, stripe);
      rim(-3, 0.5, 2.2, h, 1.3, col('#f5d177', '#fff385'));
      edge(
        [
          [-2.5, 2.2, h + 0.6],
          [-0.2, 2.2, h + 0.6],
        ],
        '#d66a33',
        0.7,
      );
      if (night) glow(...point(-1, 0, h + 1), 3.2, lamp, 0.55);
    }
    edge(
      [
        [front - 1, w, hood + 0.7],
        [front - 1, w + 1.6, hood + 1.5],
      ],
      panel,
      1.4,
    );
  }
  // Dark near end of the vehicle, recessed grille and number plate.
  const z = low + 1.5;
  face(
    [
      [nose * l, -w, low],
      [nose * l, w, low],
      [nose * l, w, hood],
      [nose * l, -w, hood],
    ],
    shade,
    'none',
    0,
    0.17,
  );
  const fascia = (a, b, t, h, fill) =>
    face(
      [
        [nose * l, a, t],
        [nose * l, b, t],
        [nose * l, b, t + h],
        [nose * l, a, t + h],
      ],
      fill,
      'none',
    );
  fascia(-w + 0.1, w - 0.1, low + 0.6, bus ? 3.5 : truck ? 4 : 3, paint);
  fascia(-w + 0.1, w - 0.1, low + 0.7, 0.7, '#93a0a6');
  fascia(-3, 3, z, truck ? 2.5 : 1.9, panel);
  fascia(-1.6, 1.6, z, 1.05, taxi || bus ? '#327366' : '#fff5cd');
  for (let v of [-w + 2, w - 2]) {
    const color = nose === 1 ? lamp : brake;
    end(v - 1.25, v + 1.25, z + 0.45, 1.25, color, panel, 0.38);
    if (night) glow(...point(nose * l, v, z + 0.9), 3.6, color, 0.55);
  }
  const r = bus ? 3.1 : truck ? 2.8 : 2.2;
  for (const u of [-l * 0.61, l * 0.63]) {
    const disc = (rad, fill, stroke = 'none') =>
      face(
        Array.from({ length: 16 }, (_, i) => [u + rad * Math.cos((i * Math.PI) / 8), w, r + rad * Math.sin((i * Math.PI) / 8)]),
        fill,
        stroke,
        0.45,
      );
    disc(r + 0.28, panel, ink);
    disc(r * 0.58, '#bbced7');
    disc(r * 0.26, '#435970');
  }
}

// The very small figures are designed in the picture plane so the tiny faces,
// hems, shopping bags and collar highlights read at full-map scale.
function person(c, x, y, size = 1) {
  const { rand, col, ink, oval, poly, line } = c;
  const choose = (colors) => colors[Math.floor(rand() * colors.length)];
  const k = size * (0.91 + rand() * 0.18),
    d = rand() > 0.5 ? 1 : -1;
  const point = (a, z) => [x + d * a * k, y, (z - 0.18 * d * a) * k];
  const spot = (a, z, w, h, fill, stroke = 'none', sw = 0.4) => oval(...point(a, z), w * k, h * k, fill, stroke, sw * k);
  const mark = (a, z, b, t, fill, sw) => line([point(a, z), point(b, t)], fill, sw * k);
  const shape = (arr, fill, sw = 0.45) =>
    poly(
      arr.map((p) => point(...p)),
      fill,
      ink,
      sw * k,
    );
  const dress = rand() < 0.32,
    suit = !dress && rand() < 0.45,
    back = rand() < 0.36,
    bag = rand() < 0.5;
  const stride = rand() * 1.3 + 0.65;
  const hair = choose(['#3a2f36', '#3d3342', '#543938', '#222639', '#342b34']);
  const top = suit
    ? '#38465a'
    : choose(['#faf3dc', '#ba4d43', '#618cae', '#2b6674', '#fff2db', '#eeab4c', '#9ba1b5', '#564858', '#b5d7d3', '#d58f8b']);
  const legs = choose(['#3c4960', '#24304a', '#474054']);
  const skin = col('#f1bd8d', '#c58e88');
  oval(x - 0.55 * k, y + 0.65 * k, 0, 3.45 * k, 1.17 * k, col('#263950', '#0a1429'), 'none', 0, 0.47);
  for (const t of [-1, 1]) {
    const end = t * stride;
    mark(t * 0.7, 5.4, end, t < 0 ? 0.85 : 0.52, ink, 1.45);
    mark(t * 0.7, 5.5, end, t < 0 ? 1.35 : 0.95, dress ? skin : legs, 0.9);
    mark(end, t < 0 ? 0.9 : 0.5, end + 0.75, t < 0 ? 0.91 : 0.51, ink, 1);
  }
  if (dress)
    shape(
      [
        [-1.3, 7],
        [-2.25, 3.8],
        [2.1, 3.6],
        [1.1, 7],
      ],
      legs,
    );
  if (back) spot(-0.6, 9.9, 1.75, 2.4, hair);
  shape(
    [
      [-1.7, 9.4],
      [0, 10.3],
      [1.7, 9.2],
      [1.45, 5.5],
      [-1.45, 5.3],
    ],
    top,
  );
  if (!back) {
    shape(
      [
        [-0.5, 9.8],
        [0.6, 8.2],
        [1.23, 9.5],
      ],
      '#fff1de',
      0.22,
    );
    if (suit) mark(0.62, 8.65, 0.88, 6.9, '#b94a42', 0.53);
  }
  mark(-1.3, 9, -2, 6, ink, 1.38);
  mark(-1.3, 9, -2, 6.3, top, 0.86);
  if (bag) {
    mark(-2, 6.3, -2.4, 5.35, hair, 0.75);
    shape(
      [
        [-3.48, 5.4],
        [-1.48, 5.65],
        [-1.36, 3.3],
        [-3.4, 3.13],
      ],
      suit ? '#5b3e33' : '#dda159',
    );
  }
  spot(-2, 6, 0.48, 0.52, skin);
  spot(0, 11.5, 1.65, 2, hair, ink);
  if (!back) spot(0.73, 11.12, 1.11, 1.36, skin);
  spot(-0.32, 12.35, 1.66, 1.35, hair);
  if (dress) spot(-1.26, 10.86, 0.85, 1.94, hair);
  mark(-0.8, 13, 0.08, 13.2, '#8c7364', 0.41);
}

function bike(c, x, y) {
  const { line, poly, oval, ink, col } = c;
  const p = (a, z) => [x + a, y, z];
  const draw = (arr, stroke = ink, w = 0.75) =>
    line(
      arr.map((a) => p(...a)),
      stroke,
      w,
    );
  oval(x - 0.45, y + 0.5, 0, 7.6, 1.1, col('#3a485d', '#0e142a'), 'none', 0, 0.3);
  for (const u of [-4.5, 4.5]) {
    const ring = Array.from({ length: 20 }, (_, i) =>
      p(u + 2.67 * Math.cos((i * Math.PI) / 10), 2.8 + 2.67 * Math.sin((i * Math.PI) / 10)),
    );
    poly(ring, 'none', ink, 0.94);
    poly(ring, 'none', '#cad2cf', 0.27);
    for (let j = 0; j < 10; j += 2) line([ring[j], ring[j + 10]], '#65778b', 0.27);
  }
  const frame = [
    [-4.5, 2.8],
    [-0.6, 2.45],
    [3, 5.45],
    [-1.44, 5.62],
    [-4.5, 2.8],
  ];
  draw(frame, ink, 1.05);
  draw(frame, '#cc8357', 0.53);
  draw([
    [-0.6, 2.45],
    [-1.9, 7.5],
    [-3, 7.5],
    [-1.3, 7.5],
  ]);
  draw([
    [4.5, 2.8],
    [2.55, 8.2],
    [1.45, 8.45],
  ]);
  draw(
    [
      [3.35, 5.1],
      [5.96, 5.6],
      [6.43, 7.36],
      [3.24, 7.1],
      [3.35, 5.1],
    ],
    '#485c74',
    0.6,
  );
}
module.exports = { car, person, bike };
