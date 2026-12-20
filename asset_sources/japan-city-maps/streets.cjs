// Layout in street coordinates. All markings are constructed on the same plane as the curbs.
const { car, person, bike } = require('./life.cjs');
const { tree } = require('./scenery.cjs');
function streets(c, xs, ys, add, tokyo) {
  const { box, flat, poly, line, glow, dot, oval, col, ink, rand } = c;
  const asphalt = col('#657080', '#263454'),
    stripe = col('#fff9ec', '#c9d5e9'),
    curb = '#c8c9c7';
  flat(-1800, -1850, -1, 3600, 3800, asphalt, 'none');
  function crossing(x, y, dx, dy, w, h, num) {
    // dx,dy is walking direction. No perspective transformations after projection.
    const len = Math.hypot(dx, dy);
    const a = dx / len,
      b = dy / len;
    const p = (u, v) => [x + u * a + v * b, y + u * b - v * a, 0];
    const step = w / num;
    for (let i = 0; i < num; i++) {
      const u = -w / 2 + (i + 0.22) * step;
      poly([p(u, -h / 2), p(u + step * 0.56, -h / 2), p(u + step * 0.56, h / 2), p(u, h / 2)], stripe, 'none');
    }
  }
  function signal(x, y, dir) {
    add(x, y, () => {
      line(
        [
          [x, y],
          [x, y, 35],
        ],
        '#233646',
        2.6,
      );
      line(
        [
          [x + 0.4, y, 1],
          [x + 0.4, y, 35],
        ],
        '#98a7b3',
        0.9,
      );
      line(
        [
          [x, y, 34],
          [x + dir * 11, y, 34],
        ],
        '#304157',
        2,
      );
      box(x + dir * 11 - 4, y, 31, 10, 2, 5, '#31465b', '#92a2ab');
      for (let i = -1; i <= 1; i++) dot(x + dir * 11 + 1 + i * 3, y + 2.4, 33.6, 1.08, i === -1 ? '#4cebb1' : '#11182c');
    });
  }
  function lamp(x, y) {
    add(x, y, () => {
      oval(x, y, 0, 4, 2, '#172e49', 'none', 0, 0.45);
      line(
        [
          [x, y],
          [x, y, 36],
          [x - 3, y, 39],
          [x - 9, y, 39],
        ],
        ink,
        2.5,
      );
      line(
        [
          [x + 0.5, y],
          [x + 0.5, y, 36],
          [x - 3, y, 39],
          [x - 9, y, 39],
        ],
        '#bac9ce',
        1,
      );
      box(x - 11, y, 37, 8, 2, 2, col('#edf5f5', '#fffbd2'));
      if (c.night) {
        glow(x - 7, y, 38, 14, '#ffe2ac', 0.8);
        glow(x - 6, y, 0, 37, '#ffc26d', 0.47);
      }
    });
  }
  // Sidewalk paving, gutters and tactile paving.
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < ys.length - 1; j++) {
      const [left, l] = xs[i],
        [right, r] = xs[i + 1],
        [rear, b] = ys[j],
        [near, f] = ys[j + 1];
      const x = left + l / 2,
        y = rear + b / 2,
        w = right - r / 2 - x,
        d = near - f / 2 - y;
      const plaza = f >= 84;
      box(x, y, 0, w, d, 1.4, '#93989d', plaza ? '#d9cec0' : '#c8c4bc', '#97999b', '#414958', 1.1);
      const cut = '#a7a5a2';
      for (let a = 2; a < w; a += 13)
        line(
          [
            [x + a, y + 1, 1.5],
            [x + a, y + d - 1, 1.5],
          ],
          cut,
          0.55,
        );
      for (let a = 2; a < d; a += 13)
        line(
          [
            [x + 1, y + a, 1.5],
            [x + w - 1, y + a, 1.5],
          ],
          cut,
          0.55,
        );
      line(
        [
          [x + 2, y + 2, 1.5],
          [x + w - 2, y + 2, 1.5],
          [x + w - 2, y + d - 2, 1.5],
          [x + 2, y + d - 2, 1.5],
          [x + 2, y + 2, 1.5],
        ],
        '#f4e7d6',
        1.7,
      );
      if (l >= 65 || f >= 65)
        line(
          [
            [x + 9, y + 4, 1.5],
            [x + 9, y + d - 9, 1.5],
            [x + w - 6, y + d - 9, 1.5],
          ],
          '#dba559',
          2.4,
        );
      if (f > 60 || l > 60) signal(x + 4, y + d - 5, -1);
      if (r > 60 || b > 60) signal(x + w - 5, y + 5, 1);
      for (let a = 55; a < w - 22; a += 119) {
        lamp(x + a, y + d - 4);
        if (((f >= 68 && a > 75) || f >= 90) && !(tokyo && left === -407 && near === -434 && a < 235 && a > 92)) {
          const tx = x + a + 19,
            ty = y + d - 10;
          flat(tx - 8, ty - 6, 1.8, 16, 12, '#958b75', curb);
          add(tx, ty, () => tree(c, tx, ty, 0.9, tokyo ? 1 : 0));
        }
      }
      if (l > 62) for (let a = 70; a < d - 36; a += 138) lamp(x + 6, y + a);
      for (let k = 0; k < (w / 36) * (plaza ? 2 : 1); k++) {
        const sx = x + 14 + rand() * (w - 24),
          sy = y + d - 5 - rand() * (plaza ? 15 : 12);
        add(sx, sy, () => person(c, sx, sy, 0.82 + rand() * 0.24));
      }
      for (let k = 0; k < d / 57; k++) {
        const sx = x + 4 + rand() * 9,
          sy = y + 6 + rand() * (d - 16);
        add(sx, sy, () => person(c, sx, sy, 0.88));
      }
      if (w > 180 && rand() < 0.56) add(x + 28, y + d - 18, () => bike(c, x + 28, y + d - 18));
    }
  for (const [x, w] of xs)
    for (const [y, h] of ys) {
      const cx = w / 2,
        cy = h / 2;
      if (w < 60 && h < 60) continue;
      for (const s of [-1, 1]) {
        const wide = w >= 60 && h >= 60 ? 20 : 14;
        crossing(x, y + s * (cy + wide / 2 + 2), 1, 0, w - 4, wide, Math.floor((w - 4) / 7));
        crossing(x + s * (cx + wide / 2 + 2), y, 0, 1, h - 4, wide, Math.floor((h - 4) / 7));
        if (w > 40)
          line(
            [
              [x, y + s * (cy + wide + 9)],
              [x - s * (cx - 4), y + s * (cy + wide + 9)],
            ],
            stripe,
            2.6,
          );
        if (h > 40)
          line(
            [
              [x + s * (cx + wide + 9), y],
              [x + s * (cx + wide + 9), y + s * (cy - 4)],
            ],
            stripe,
            2.6,
          );
      }
    }
  function segment(a, b, road, vertical) {
    const [v, w] = road,
      [from, f] = a,
      [to, t] = b;
    const start = from + f / 2,
      end = to - t / 2;
    const mark1 = w >= 60 || f >= 60 ? 32 : 5,
      mark2 = w >= 60 || t >= 60 ? 32 : 5;
    const p = (along, across) => (vertical ? [v + across, along] : [along, v + across]);
    const paint = (i, j, off, clr, width) => line([p(i, off), p(j, off)], clr, width);
    const i = start + mark1,
      j = end - mark2;
    if (w >= 43) paint(i, j, 0, w >= 65 ? '#efa449' : stripe, 1.5);
    for (const s of [-1, 1]) {
      paint(i, j, s * (w / 2 - 4), stripe, 1.45);
      for (let k = i + 3; k < j - 9; k += 88) {
        paint(k, k + 7, s * (w / 2 - 1), '#313951', 2.7);
      }
      if (w >= 86) for (let k = i; k < j - 16; k += 30) paint(k, k + 15, (s * w) / 4, stripe, 1.65);
      if (w < 40 && s < 0) continue;
      const offset = (vertical ? s : -s) * (w < 40 ? 0 : w >= 86 ? (rand() < 0.5 ? 0.125 : 0.375) * w : w * 0.24);
      const length = j - i;
      if (length > 84 && rand() < (w < 40 ? 0.16 : w < 70 ? 0.51 : 0.92)) {
        const cnt = length > 223 && rand() < 0.48 ? 2 : 1;
        for (let k = 0; k < cnt; k++) {
          const kind = rand();
          const type =
            kind < 0.08 && w >= 86 && length / cnt > 87 ? 'bus' : kind < 0.2 ? 'truck' : kind < 0.36 ? 'taxi' : 'car';
          const [x, y] = p(i + ((k + 0.32 + 0.36 * rand()) * length) / cnt, offset);
          const dir = vertical ? (s > 0 ? 'S' : 'N') : s > 0 ? 'E' : 'W';
          add(x, y, () => car(c, x, y, dir, type));
        }
      }
    }
  }
  for (const road of xs) for (let j = 0; j < ys.length - 1; j++) segment(ys[j], ys[j + 1], road, true);
  for (const road of ys) for (let i = 0; i < xs.length - 1; i++) segment(xs[i], xs[i + 1], road, false);
}
module.exports = { streets };
