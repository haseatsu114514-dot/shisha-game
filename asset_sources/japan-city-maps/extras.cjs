'use strict';

const { bike } = require('./life.cjs');

// Street furniture is kept between the storefront and the pedestrian lane.
// All dimensions use the same projection as the buildings. Leave the right
// hand doorway unobstructed when the frontage allows it.
function extras(c, x, y, w, kind) {
  if (w < 31) return;
  const { box, flat, front, poly, line, oval, dot, glow, grad, col, ink, night } = c;
  const start = x + 4,
    right = x + w - 4;
  const paper = col('#fff7d7', '#ffdf8e');
  const red = col('#d5402c', '#ff5427');
  const steel = col('#b2c0cc', '#7178a0');
  const ground = 1.55;
  function shadow(a, b, width, depth) {
    flat(a, b, ground, width, depth, ink, 'none', 0, 0.31);
  }
  function machine(a, blue) {
    const b = y + 3,
      f = b + 6.6,
      body = blue ? '#245bb0' : '#ce312c';
    const gloss = blue ? '#61aae1' : '#ff9263';
    const lit = col('#ebfcff', '#a7efff');
    shadow(a - 1, b + 1, 10.7, 8);
    box(a, b, ground, 9.8, 6.6, 15.7, body, gloss, null, ink, 0.65);
    front(a + 0.35, f, ground, 9.1, 1, ink, 'none');
    front(a + 1.4, f, 3.5, 6.9, 2.25, ink, steel, 0.45);
    front(a + 1.8, f, 4.8, 6, 0.43, steel, 'none');
    front(a + 6.7, f, 6.3, 2.6, 2.8, ink, 'none');
    dot(a + 8, f, 8.2, 0.53, paper);
    front(a + 0.55, f, 9.7, 8.7, 6.6, lit, ink, 0.43);
    const drinks = [red, '#ffce48', '#388f77', '#2b64ae', '#ac3925'];
    for (let j = 0; j < 3; j++) {
      const z = 10 + j * 2.1;
      front(a + 0.55, f, z, 8.7, 0.49, blue ? '#427aca' : '#d95a39', 'none');
      for (let i = 0; i < 6; i++) {
        const u = a + 0.97 + 1.37 * i;
        front(u, f, z + 0.52, 0.95, 1.17, drinks[(i + j + (blue ? 2 : 0)) % 5], 'none');
        front(u + 0.26, f, z + 1.67, 0.43, 0.35, ink, 'none');
      }
    }
    if (night) glow(a + 4.9, f, 12.4, 9, lit, 0.32);
  }
  // Wooden menu stand and illuminated upright lightbox. Painted food art
  // stays readable without trying to fit words into a six-pixel display.
  function menu(a, b, tall) {
    const ochre = col('#efad49', '#ffb944');
    const leaves = col('#528653', '#669841');
    const board = tall ? '#3b465a' : '#784532';
    const h = tall ? 13 : 10;
    shadow(a - 1, b - 3, 9, 4.3);
    if (tall) {
      box(a - 1, b - 3, ground, 9, 4, 1.2, ink, steel);
      box(a, b - 2.7, 2.7, 7, 2.7, h, board, steel, ink, ink, 0.6);
    } else {
      for (const u of [a + 0.45, a + 6.55]) {
        line(
          [
            [u, b - 4, ground],
            [u, b, 2.7 + h],
            [u, b, ground],
          ],
          ink,
          1.3,
        );
        line(
          [
            [u, b - 4, ground],
            [u, b, 2.7 + h],
            [u, b, ground],
          ],
          '#b7784e',
          0.65,
        );
      }
      front(a, b, 2.9, 7, h, board, ink, 0.62);
    }
    front(a + 0.65, b, 3.55, 5.7, h - 1.38, tall ? paper : '#253639', 'none');
    const mid = a + 3.5;
    if (tall) {
      front(a + 0.7, b, 13.1, 5.6, 1.88, red, 'none');
      oval(mid, b, 10, 2.4, 2.28, '#a36034');
      oval(mid + 0.12, b, 10.12, 2, 1.8, '#fff6cf');
      dot(mid - 0.48, b, 10, 0.96, ochre);
      dot(mid + 1, b, 10.4, 0.63, leaves);
      front(a + 1.2, b, 5, 4.6, 1.7, ochre, 'none');
      if (night) glow(mid, b, 10, 8, paper, 0.29);
    } else {
      poly(
        [
          [mid - 2.5, b, 9.2],
          [mid + 2.5, b, 9.2],
          [mid + 1, b, 7],
          [mid - 1, b, 7],
        ],
        red,
        paper,
        0.28,
      );
      oval(mid, b, 9.2, 2.46, 0.9, ochre, paper, 0.44);
      dot(mid - 0.78, b, 9.33, 0.55, paper);
      dot(mid + 0.65, b, 9.5, 0.61, leaves);
      line(
        [
          [mid - 1.8, b, 5.25],
          [mid + 1.8, b, 5.25],
        ],
        paper,
        0.75,
      );
    }
  }
  function lanterns() {
    const b = y + 9.55,
      count = Math.min(6, Math.max(2, Math.floor((w * 0.54) / 5)));
    const end = start + 2.5 + (count - 1) * 5;
    line(
      [
        [start, b, 16.6],
        [end + 2.5, b, 16.6],
      ],
      ink,
      0.95,
    );
    for (let i = 0; i < count; i++) {
      const a = start + 2.5 + i * 5;
      const warm = i % 3 !== 1;
      const shade = warm ? grad(col('#fa5b30', '#ff7b40'), col('#ad2b23', '#fc4126')) : paper;
      oval(a, b, 13.45, 2, 2.86, shade, ink, 0.51);
      for (const z of [10.55, 16.15]) oval(a, b, z, 1.08, 0.49, ink);
      for (const z of [12.3, 14.6])
        line(
          [
            [a - 1.57, b, z + 0.28],
            [a + 1.57, b, z - 0.28],
          ],
          ink,
          0.31,
          0.7,
        );
      dot(a + 0.6, b, 14, 0.41, paper);
      if (night) glow(a, b, 13.1, 6, warm ? red : paper, 0.49);
    }
  }
  function crate(a, b, z, fill) {
    box(a, b, z, 5.65, 4.8, 4, fill, null, null, ink, 0.49);
    front(a + 0.15, b + 4.8, z + 3.33, 5.38, 0.52, '#ffd895', 'none');
    front(a + 1.6, b + 4.8, z + 2.16, 2.55, 0.72, ink, 'none');
    for (let i = 0; i < 3; i++) front(a + 0.67 + 1.8 * i, b + 4.8, z + 0.55, 0.72, 1.15, ink, 'none', 0, 0.67);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) oval(a + 1.04 + 1.75 * i, b + 1.16 + 2.25 * j, z + 4, 0.62, 0.4, ink);
  }
  function keg(a, b) {
    oval(a, b, ground, 2.85, 1.73, ink, 'none', 0, 0.35);
    const metal = grad('#7b8996', '#e6edef', true);
    oval(a, b, 2.85, 2.18, 1.17, metal, ink, 0.53);
    front(a - 2.18, b, 2.85, 4.36, 5.55, metal, 'none');
    for (const u of [-2.18, 2.18])
      line(
        [
          [a + u, b, 2.85 - u * 0.18],
          [a + u, b, 8.4 - u * 0.18],
        ],
        ink,
        0.56,
      );
    for (const z of [3.5, 6.4])
      line(
        [
          [a - 2, b, z + 0.4],
          [a, b, z],
          [a + 2, b, z + 0.4],
        ],
        ink,
        0.51,
      );
    oval(a, b, 8.4, 2.18, 1.14, steel, ink, 0.51);
    oval(a, b, 8.45, 0.74, 0.49, ink);
  }
  if (kind === 'vending') {
    machine(start + 10.6, true);
    machine(start, false);
  } else if (kind === 'ramen') {
    lanterns();
    menu(Math.min(start + 16, x + w * 0.37), y + 13.6, false);
  } else if (kind === 'boxes') {
    shadow(start, y + 4, 14.5, 7.7);
    for (const u of [1.6, 12.4]) dot(start + u, y + 10, 2.58, 1, ink);
    box(start, y + 3, 3.5, 14, 7, 1.05, '#526c9e', steel, null, ink, 0.49);
    const a = start + 0.36;
    crate(a + 6.8, y + 4, 4.56, '#be3b27');
    crate(a + 6.8, y + 4, 8.56, '#be3b27');
    crate(a + 0.7, y + 4, 4.56, '#d8a345');
    line(
      [
        [a, y + 3, 4.4],
        [a, y + 3, 11],
        [a, y + 9.8, 11],
        [a, y + 9.8, 4.4],
      ],
      ink,
      1.55,
    );
    line(
      [
        [a, y + 3, 4.4],
        [a, y + 3, 11],
        [a, y + 9.8, 11],
        [a, y + 9.8, 4.4],
      ],
      steel,
      0.74,
    );
    keg(start + 17.5, y + 5.7);
    keg(start + 20, y + 10.5);
  } else if (kind === 'bikes') {
    const span = Math.min(46, right - start);
    shadow(start, y + 6, span, 1.2);
    line(
      [
        [start, y + 5, ground],
        [start, y + 5, 7.9],
        [start + span, y + 5, 7.9],
        [start + span, y + 5, ground],
      ],
      ink,
      1.34,
    );
    line(
      [
        [start, y + 5, ground],
        [start, y + 5, 7.9],
        [start + span, y + 5, 7.9],
        [start + span, y + 5, ground],
      ],
      steel,
      0.55,
    );
    for (let i = 0; i < 3; i++) bike(c, start + 7.7 + i * (span - 15.4) * 0.5, y + 7 + i * 3.2);
  } else if (kind === 'sign') {
    menu(start + 12, y + 9.5, true);
    menu(start + 1, y + 13.5, false);
  }
}
module.exports = { extras };
