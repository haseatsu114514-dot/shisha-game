const { drawing } = require('./drawing.cjs');
const { streets } = require('./streets.cjs');
const { building } = require('./shops.cjs');
const { car, person } = require('./life.cjs');
const { tree, park } = require('./scenery.cjs');
const { hall, sento, aquarium, towers } = require('./civic.cjs');
const { rail, station } = require('./rail.cjs');

function city(tokyo, night) {
  const c = drawing(night, tokyo ? 180 : 2346);
  const { flat, box, line, front, poly, ink, col, pt, rand, local, grad } = c;
  const pins = {},
    scene = [];
  const xs = tokyo
    ? [
        [-1560, 44],
        [-1130, 56],
        [-777, 68],
        [-407, 45],
        [474, 88],
        [826, 54],
        [1240, 74],
        [1620, 44],
      ]
    : [
        [-1480, 54],
        [-1060, 44],
        [-708, 70],
        [-365, 48],
        [325, 116],
        [817, 54],
        [1190, 66],
        [1560, 40],
      ];
  const ys = tokyo
    ? [
        [-1680, 50],
        [-1380, 68],
        [-1070, 38],
        [-434, 76],
        [-147, 44],
        [185, 52],
        [507, 70],
        [1035, 54],
        [1330, 44],
        [1680, 55],
      ]
    : [
        [-1650, 50],
        [-1250, 54],
        [-945, 38],
        [-375, 110],
        [-54, 46],
        [235, 43],
        [590, 68],
        [922, 48],
        [1240, 43],
        [1670, 60],
      ];
  // Back-to-front painter's order. Each object gets its own fixed lighting/detail seed.
  function add(x, y, fn, depth = y) {
    const [u, v] = pt(x, y);
    if (u < -620 || u > 2180 || v < -280 || v > 2070) return;
    scene.push({ depth, x, fn, seed: Math.round(67137 * x + 179 * y) });
  }
  function pin(id, ...p) {
    pins[id] = pt(...p).map((v) => Math.round(v / 8) / 2);
  }
  streets(c, xs, ys, add, tokyo);
  function cast(x, y, w, d, h) {
    const a = h * 0.52,
      b = h * 0.32;
    poly(
      [
        [x - a, y + b, 1.6],
        [x + w - a, y + b, 1.6],
        [x + w, y, 1.6],
        [x + w, y + d, 1.6],
        [x + w - a, y + d + b, 1.6],
        [x - a, y + d + b, 1.6],
      ],
      ink,
      'none',
      0,
      night ? 0.25 : 0.34,
    );
    flat(x - 4, y + 4, 1.6, w + 2, d + 3, ink, 'none', 0, 0.31);
  }
  function lot(x, y, w, d, f, kind) {
    const [u, v] = pt(x + w * 0.5, y + d * 0.5);
    if (u < -185 || u > 1785 || v < -135 || v > 1740 + 28 * f) return;
    cast(x, y, w, d, 28 * f);
    add(x, y, () => building(c, x, y, w, d, f, kind), y + d);
  }
  // Short runs of adjacent lots with occasional gaps for service alleys.
  function row(a, b, y, depth, low = 2, high = 4, style = '') {
    const len = b - a;
    if (len < 46) return;
    const count = Math.max(1, Math.round(len / (high >= 6 ? 120 : 84)));
    for (let i = 0; i < count; i++) {
      const end = i === count - 1 ? b : a + ((b - a) / (count - i)) * (0.85 + rand() * 0.26);
      const d = depth - 23 * rand(),
        f = low + Math.floor(rand() * (1 + high - low));
      const k = style || (f <= 2 && rand() < 0.32 ? 'wood' : '');
      lot(a, y - d, end - a - 4, d, f, k);
      a = end;
    }
  }
  function fill(a, b, start, end, high = 4) {
    const count = Math.max(1, Math.round((end - start) / 157));
    const step = (end - start) / count;
    for (let i = 0; i < count; i++) row(a, b, start + (i + 1) * step, Math.min(step - (count > 1 ? 26 : 0), 134), 2, high);
  }
  function anchor(x, y, w, d, h, fn) {
    cast(x, y, w, d, h);
    add(x, y, () => fn(c, x, y), y + d);
  }
  function crowds(x, y, w, d, n) {
    for (let i = 0; i < n; i++) {
      const a = x + w * rand(),
        b = y + d * rand();
      add(a, b, () => person(c, a, b, 0.82 + rand() * 0.27));
    }
  }
  function viaduct(y, brick, tx) {
    flat(-1650, y - 41, 2, 3300, 93, ink, 'none', 0, 0.38);
    const gaps = xs.map(([x, w]) => [x - w / 2 - 15, x + w / 2 + 15]);
    add(0, y, () => rail(c, y, brick, gaps, tx), y + 38);
  }
  function bus(x, y) {
    add(x, y, () => car(c, x, y, 'W', 'bus', '#eee6d5'));
    add(x, y + 18, () => {
      for (const a of [-27, 26]) box(x + a, y + 15, 1, 1.5, 2, 20, '#708196');
      box(x - 32, y + 12, 21, 64, 10, 1.3, '#36435c', '#a8c7d4');
      line(
        [
          [x - 36, y + 13, 2],
          [x - 36, y + 13, 22],
        ],
        ink,
        1.8,
      );
      c.dot(x - 36, y + 13, 21, 4, col('#fff6ce', '#ffdc7c'), ink);
    });
    crowds(x - 28, y + 20, 60, 10, 6);
  }

  function alley(x, y, w, d, curb = true) {
    flat(x, y, 1.55, w, d, col('#807f80', '#263449'), 'none');
    if (curb)
      for (const v of [y + 2, y + d - 2])
        line(
          [
            [x, v, 1.6],
            [x + w, v, 1.6],
          ],
          '#ddd4c4',
          1.6,
        );
  }
  function forecourt(x, y, w, d) {
    alley(x, y, w, d, false);
    const p = [
      [x, y + 15],
      [x + 15, y],
      [x + w - 15, y],
      [x + w, y + 15],
      [x + w, y + d - 15],
      [x + w - 15, y + d],
      [x + 15, y + d],
      [x, y + d - 15],
      [x, y + 15],
    ];
    line(p, '#f6eee1', 1.6);
    flat(x + 44, y + 40, 1.6, w - 88, d - 80, '#bdbeb9', '#eae7d9', 2);
    for (let k = 0; k < Math.trunc((w - 100) / 40); k++)
      line(
        [
          [x + 57 + k * 40, y + d - 23],
          [x + 75 + k * 40, y + d - 23],
        ],
        '#efede8',
        1.2,
      );
  }
  function plaza() {
    if (tokyo) {
      viaduct(-995, false, 414);
      if (night) for (const a of [-268, -127, 71, 172]) c.glow(a, -788, 0, 81, '#ffbc76', 0.62);
      anchor(-312, -908, 510, 104, 101, (ctx, x, y) => station(ctx, x, y, true));
      pin('station', -86, -802, 64);
      crowds(-303, -793, 480, 74, 47);
      for (let i = 0; i < 5; i++) {
        const x = -288 + i * 120;
        add(x, -701, () => tree(c, x, -701, 1.16, i % 2 ? 1 : 2));
      }
      row(228, 409, -736, 165, 4, 6);
      forecourt(69, -677, 344, 178);
      alley(352, -671, 78, 28);
      alley(373, -543, 57, 26);
      for (const x of [159, 351]) {
        add(x, -586, () => tree(c, x, -586, 1.24, 1));
      }
      for (let i = 0; i < 3; i++) {
        const x = 218 + 35 * i;
        add(x, -574, () => {
          for (let a = 0; a < 4; a++) box(x, -578 + a * 1.5, 3, 21, 1.5, 1, '#976541');
          for (const a of [3, 16]) box(x + a, -577, 1, 2, 5, 2, ink);
        });
      }
      crowds(164, -602, 168, 27, 9);
      if (night) c.glow(278, -623, 7, 63, '#ffbc70', 0.55);
      alley(-384, -669, 454, 46);
      alley(-245, -645, 47, 148, false);
      line(
        [
          [-243, -622],
          [-243, -490],
        ],
        '#d4dcd8',
        1.5,
      );
      bus(288, -649);
      pin('ch5_to_dubai', 285, -648, 26);
      for (let i = 0; i < 3; i++) add(125 + i * 62, -521, () => car(c, 125 + i * 62, -521, 'W', 'taxi'));
      lot(-145, -613, 98, 81, 3, 'shop');
      lot(-39, -619, 75, 81, 2, 'baker');
      add(-221, -592, () => car(c, -221, -592, 'S', 'truck'));
      pin('shop', -78, -538, 63);
      pin('home', -246, -595, 24);
      crowds(-168, -517, 207, 18, 8);
      row(-363, -267, -551, 95, 2, 3);
      viaduct(-287, true, 34);
      // Clear span under the arches east of the boulevard.
      pin('gym', 658, -254, 24);
      crowds(-688, -242, 244, 41, 20);
      crowds(-355, -242, 729, 40, 49);
      crowds(570, -240, 214, 41, 18);
    } else {
      viaduct(-852, false, -36);
      anchor(-292, -766, 510, 104, 98, (ctx, x, y) => station(ctx, x, y, false));
      pin('station', -62, -672, 56);
      crowds(-283, -649, 490, 105, 85);
      alley(-340, -495, 606, 39);
      for (let i = 0; i < 6; i++)
        line(
          [
            [-179 + i * 60, -487],
            [-153 + i * 60, -487],
          ],
          '#f1ecd5',
          1.5,
        );
      for (const a of [-125, 28, 169]) if (night) c.glow(a, -650, 12, 85, '#ffc974', 0.5);
      for (let i = 0; i < 4; i++) {
        const x = -267 + i * 129;
        add(x, -518, () => tree(c, x, -518, 1.15));
      }
      for (let i = 0; i < 3; i++) add(-112 + i * 70, -471, () => car(c, -112 + i * 70, -471, 'W', 'taxi'));
      anchor(411, -649, 360, 136, 130, hall);
      pin('ch2_c_station', 481, -523, 42);
      pin('ch2_tournament_hall', 694, -529, 77);
      crowds(433, -500, 315, 50, 29);
      anchor(426, -787, 345, 95, 185, towers);
      // A straight, glazed pedestrian deck with a clear lane underneath.
      add(87, -594, () => {
        for (let x of [135, 239, 397]) box(x, -617, 1.5, 6, 16, 34, '#aaa6a2');
        box(99, -624, 35, 311, 21, 4, '#bdc5ca', '#e5dbd2');
        for (let y of [-624, -603]) {
          front(99, y, 39, 311, 7, '#89c6dc', ink, 0.7, 0.66);
          for (let x = 99; x < 411; x += 13) front(x, y, 39, 1.3, 8, '#f3f8f4', ink, 0.4);
          line(
            [
              [99, y, 46],
              [410, y, 46],
            ],
            '#254465',
            1.4,
          );
        }
        for (let j = 0; j < 20; j++) box(99, -603 + j * 3, 37 - 1.82 * j, 20, 3, 1.82, '#898989', '#e6e0d5', null, ink, 0.45);
      });
      // Pedestrians walk diagonally through the scramble intersection.
      for (let j = 0; j < 17; j++) {
        const a = 271 + rand() * 108,
          b = -376 + (a - 325) * 0.81 + rand() * 19 - 9;
        add(a, b, () => person(c, a, b));
      }
    }
  }
  // The street grid is shared with the viaduct openings and determines every lot boundary.
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++) {
      const [left, l] = xs[i],
        [right, r] = xs[i + 1],
        [rear, b] = ys[j],
        [near, f] = ys[j + 1];
      let a = left + l / 2 + 21,
        z = right - r / 2 - 19,
        u = rear + b / 2 + 23,
        v = near - f / 2 - 27;
      const key = left + ',' + rear;
      local(
        () => {
          if (tokyo) {
            if (rear === -434) return;
            if (rear === -1070) {
              if (left === -407) return;
              u = -914;
            }
            switch (key) {
              case '-777,-147':
                lot(-690, -105, 166, 113, 2, 'mukai');
                pin('mukai', -685, 8, 74);
                pin('room', -522, 3, 79);
                alley(-743, 30, 313, 51);
                lot(-600, 95, 74, 40, 1, 'wood');
                lot(-519, -103, 62, 105, 2, 'wood');
                break;
              case '-407,-147':
                alley(-54, -124, 57, 283, false);
                row(a, -309, 104, 131, 2, 3);
                lot(-299, 12, 81, 100, 2, 'enmaku');
                pin('enmaku', -257, 112, 64);
                row(-208, -75, 108, 115, 2, 3);
                row(34, 403, 94, 126, 2, 4);
                break;
              case '-777,185':
                lot(-716, 289, 99, 113, 3, 'steve');
                pin('steve', -663, 402, 63);
                row(-610, z, 404, 107, 2, 3);
                break;
              case '-407,185':
                alley(-54, 209, 57, 262, false);
                row(a, -70, 411, 134, 2, 4);
                row(34, 132, 405, 112, 3, 3);
                lot(152, 268, 98, 97, 2, 'kiln');
                pin('kumogama', 201, 365, 96);
                row(292, z, 411, 132, 2, 4);
                break;
              case '-407,507':
                alley(-383, 715, 281, 49);
                lot(-335, 568, 103, 111, 3, 'volk');
                pin('volk', -285, 679, 62);
                row(-226, -117, 679, 115, 3, 3);
                row(a, -111, 959, 118, 2, 4);
                add(-77, 562, () => park(c, -77, 562, 480, 432), 974);
                pin('park', 29, 700, 21);
                pin('shrine', 283, 821, 49);
                crowds(-34, 644, 89, 46, 6);
                break;
              case '-777,507':
                alley(-743, 715, 314, 49);
                row(a, z, 701, 121, 2, 3);
                row(a, -625, 953, 110);
                lot(-610, 809, 98, 128, 3, 'club');
                pin('club', -562, 937, 72);
                row(-506, z, 938, 121, 2, 3);
                break;
              default:
                fill(a, z, u, v, near <= -434 ? 7 : 4);
            }
          } else {
            if (rear === -945) {
              if (left === -365 || left === 325) return;
              u = -775;
            }
            switch (key) {
              case '-365,-1250':
                row(a, -184, -1002, 133, 3, 5);
                lot(-176, -1109, 99, 115, 3, 'trpg');
                pin('trpg_bar', -130, -994, 48);
                anchor(13, -1143, 232, 130, 56, sento);
                pin('ch2_sento', 129, -1014, 22);
                break;
              case '-708,-375':
                anchor(-639, -290, 211, 134, 134, aquarium);
                pin('ch2_aquarium', -525, -168, 126);
                break;
              case '-365,-375':
                row(a, -57, -137, 128, 3, 5);
                lot(1, -259, 91, 125, 3, 'shop');
                pin('ch2_shop', 46, -134, 66);
                row(97, z, -136, 118, 3, 4);
                break;
              case '325,-375':
                row(a, 523, -131, 140, 3, 4);
                lot(540, -263, 94, 127, 3, 'ageha');
                pin('ch2_ageha', 586, -136, 56);
                row(649, z, -132, 128, 2, 3);
                break;
              case '325,-54':
                row(a, z, 173, 122, 3, 4);
                break;
              case '325,235':
                // Standalone small tobacco shop on the lane just off the main street.
                alley(383, 419, 407, 49);
                lot(421, 320, 94, 87, 1, 'kyou');
                pin('ch2_kumicho', 459, 407, 91);
                lot(395, 483, 70, 48, 1, 'wood');
                row(545, z, 402, 104, 2, 3);
                row(539, z, 534, 72, 2, 2);
                crowds(481, 429, 70, 25, 4);
                break;
              case '-708,235':
                alley(-672, 504, 283, 38);
                row(a, -587, 500, 126, 2, 3);
                lot(-571, 359, 106, 128, 3, 'cinema');
                pin('rojiura_cinema', -516, 487, 69);
                row(-458, z, 489, 136);
                break;
              case '-365,235':
                alley(-341, 504, 606, 38);
                row(a, -167, 477, 140, 2, 3);
                lot(-154, 369, 92, 110, 2, 'rei');
                pin('ch2_rei', -107, 479, 43);
                row(-36, z, 480, 115, 3, 4);
                break;
              case '-1060,590':
                lot(-967, 695, 148, 149, 3, 'lab');
                pin('ch5_lab', -902, 844, 74);
                break;
              default:
                fill(a, z, u, v, near <= -375 ? 7 : 4);
            }
          }
        },
        1254 + i + 613 * j,
      );
    }
  plaza();
  scene.sort((a, b) => a.depth - b.depth || b.x - a.x);
  for (const s of scene) local(s.fn, s.seed);

  if (!night) {
    // Warm reflected light over the sunlit facades, cooler at street level.
    c.raw('<rect width="1600" height="1600" fill="' + grad('#ffdfad', '#244a87') + '" opacity=".055"/>');
  }
  return { svg: c.svg(), pins };
}
module.exports = { city };
