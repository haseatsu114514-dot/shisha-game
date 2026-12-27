import { drawOsuTrain } from "./osu-train.js";
// 橙須 / 1254 正方形の作画座標。秒を単位に、車両・観覧車・灯りを別々に駆動。

const tau = 2 * Math.PI,
  { sin, cos } = Math;
function gradient(c, x, y, a, b, ...stops) {
  const g = c.createLinearGradient(x, y, a, b);
  stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v));
  return g;
}
function line(c, ps, s, w = 1) {
  c.beginPath();
  ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = w;
  c.strokeStyle = s;
  c.stroke();
}
function oval(c, x, y, a, b, f, s = null, d = 1) {
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, tau);
  if (f) {
    c.fillStyle = f;
    c.fill();
  }
  if (s) {
    c.lineWidth = d;
    c.strokeStyle = s;
    c.stroke();
  }
}
function glow(c, x, y, a, b, color, opacity = 1) {
  c.save();
  c.translate(x, y);
  c.scale(a, b);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.globalAlpha *= opacity;
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function glint(c, x, y, r, k = 1) {
  if (r < 0.18) return;
  c.save();
  c.translate(x, y);
  c.rotate(-0.18);
  c.scale(r, r);
  glow(c, 0, 0, 1.8, 1.8, "#fff8c8", 0.57 * k);
  c.globalAlpha *= k;
  c.beginPath();
  c.moveTo(0, -1.25);
  for (let j = 0; j < 4; j++) {
    c.quadraticCurveTo(0.07, -0.06, 1.25, 0);
    c.rotate(Math.PI * 0.5);
  }
  c.fillStyle = "#fffefa";
  c.fill();
  c.restore();
}
// アーケードに面する外壁を基準にした平行投影。
// u は窓の横枠、d は壁から伸びる軸、h は軸の中心から上への距離。
const WHEEL_TURN = 900,
  CAR_COUNT = 18,
  RADIUS = 65.5;
const AXLE = 13.4,
  BACK = AXLE - 5.2,
  FRONT = AXLE + 5.2;
const XU = 0.72,
  YU = -0.461,
  Z = 0.747;
const at = (u, d, h) => [812 + XU * u + 0.694 * d, 365.5 + YU * u + 0.454 * d - Z * h];
const point = (p, f = 1, d = AXLE) => at(RADIUS * f * cos(p), d, -RADIUS * f * sin(p));
const angle = (t, i) => tau * ((t % WHEEL_TURN) / WHEEL_TURN + i / CAR_COUNT);
const osuWheelPin = (t, i) => point(angle(t, i));

function passengerCar(c, x, y, n) {
  c.save();
  c.translate(x, y);
  const rim = "#11223c",
    edge = n ? "#ffce6d" : "#f8d593";
  // 車体は上の吊り軸で回転し、常に鉛直に下がる。
  line(
    c,
    [
      [-2.3, 4],
      [0, 0],
      [2.3, 4],
    ],
    rim,
    1.9,
  );
  line(
    c,
    [
      [-2.3, 4],
      [0, 0],
      [2.3, 4],
    ],
    edge,
    0.72,
  );
  oval(c, 0, 0, 1.22, 1.22, edge, rim, 0.63);
  const box = (x, y, w, h, r, f, s = null, l = 0.68) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = f;
    c.fill();
    if (s) {
      c.lineWidth = l;
      c.strokeStyle = s;
      c.stroke();
    }
  };
  const enamel = gradient(c, -4, 4, 3, 11, n ? "#45daff" : "#75d4fd", "#1373be", "#173870");
  const glass = gradient(
    c,
    0,
    4,
    0,
    9,
    ...(n ? ["#ffae36", "#fffabb", "#ffcb56"] : ["#ceeaff", "#5277a6", "#173555"]),
  );
  box(-5.4, 3.4, 10.8, 8.2, 3, enamel, rim, 0.89);
  box(-4.8, 4.6, 9.6, 4.83, 1.3, glass, rim, 0.56);
  for (const u of [-2.73, 1.69])
    line(
      c,
      [
        [u, 4.5],
        [u, 9.3],
      ],
      n ? "#885348" : "#d6eff6",
      0.76,
    );
  line(
    c,
    [
      [-4, 9.7],
      [3.6, 9.7],
    ],
    edge,
    0.73,
  );
  oval(c, 0, 3.95, 5.1, 1.52, enamel, rim, 0.56);
  oval(c, -1.2, 3.48, 2.59, 0.56, "#e4faff");
  if (n) glow(c, 0, 7, 7.4, 5.4, "#ffc260", 0.23);
  c.restore();
}
const osuWheel = (c, t, n) => {
  const cycle = WHEEL_TURN / CAR_COUNT,
    wt = ((t % cycle) / cycle) * tau;
  const step = tau / CAR_COUNT;
  const ink = "#18243e",
    edge = n ? "#ffcd64" : "#ecaf4a",
    metal = n ? "#ffeab9" : "#fff8db";
  const navy = n ? "#124880" : "#235482",
    blue = n ? "#60ebff" : "#55b6db";
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  function poly(ps, color, s = ink, w = 0.85) {
    line(c, [...ps, ps[0]], s, w);
    c.fillStyle = color;
    c.fill();
  }
  function deck(u1, u2, d1, d2, h, color, s = ink, w = 0.85) {
    poly([at(u1, d1, h), at(u2, d1, h), at(u2, d2, h), at(u1, d2, h)], color, s, w);
  }
  function facade(u1, u2, d, b, h, color) {
    poly([at(u1, d, b), at(u2, d, b), at(u2, d, h), at(u1, d, h)], color);
  }
  function brace(a, b, w = 4) {
    line(c, [a, b], ink, w + 1.7);
    line(c, [a, b], navy, w + 0.2);
    line(
      c,
      [
        [a[0] - 0.5, a[1]],
        [b[0] - 0.5, b[1]],
      ],
      metal,
      w * 0.59,
    );
  }
  const phase = i => angle(t % cycle, i);
  // ゴンドラの床面を館内から続く乗降デッキに合わせる。
  const floor = -RADIUS - 11.9 / Z;
  const glass = n ? "#ffa446" : "#387fac",
    dark = n ? "#101735" : "#19385d";
  const floorLight = n ? "#fff7a1" : "#ecfbff";
  // 壁面に落ちる輪の影。ガラスの上端とアーケードの間に収める。
  function ring(f, d, s, w) {
    c.save();
    c.translate(...at(0, d, 0));
    c.transform(XU, YU, 0, Z, 0, 0);
    oval(c, 0, 0, f * RADIUS, f * RADIUS, null, s, w);
    c.restore();
  }
  c.save();
  c.beginPath();
  c.moveTo(...at(-71, 0, -113));
  c.lineTo(...at(71, 0, -113));
  c.lineTo(...at(71, 0, -4));
  c.lineTo(...at(-71, 0, -4));
  c.fillStyle = "#09163939";
  c.fill();
  c.clip();
  c.translate(3, 5);
  for (const [w, a] of [
    [18, "25"],
    [10, "28"],
    [5, "44"],
  ])
    ring(0.91, 0, "#0c183a" + a, w);
  for (let k = 0; k < CAR_COUNT; k++) {
    const a = phase(k);
    line(c, [at(0, 0, 0), point(a, 0.92, 0)], "#07173140", 1.45);
  }
  c.restore();
  // 立面の柱と梁。外壁から張り出す軸受を上下の梁に固定。
  const jamb = 23;
  facade(-jamb, jamb, 0, -75, 28, dark);
  poly([at(-jamb, 0, 28), at(-jamb, -12, 28), at(jamb, -12, 28), at(jamb, 0, 28)], n ? "#364b78" : "#dae5eb");
  poly([at(-jamb, 0, 28), at(-jamb, -12, 28), at(-jamb, -12, -4), at(-jamb, 0, -4)], navy);
  for (let j = 0; j < 4; j++) {
    const bottom = 4 - j * 22;
    facade(
      -20,
      20,
      0.2,
      bottom,
      bottom + 20,
      gradient(
        c,
        ...at(0, 0, bottom + 20),
        ...at(0, 0, bottom),
        ...(n ? ["#163976", "#487bc6", "#25416e"] : ["#164276", "#80c5e8", "#174881"]),
      ),
    );
    for (let u of [-10, 0, 10]) line(c, [at(u, 0.4, bottom), at(u, 0.4, bottom + 20)], "#bbedfe88", 0.52);
  }
  for (const sign of [-1, 1]) {
    const base = sign * jamb;
    brace(at(base, 0.8, -63), at(base, 0.8, 28), 3.7);
    for (const h of [18, -36]) {
      const foot = at(base, 1, h);
      facade(base - 4, base + 4, 1, h - 4, h + 4, navy);
      brace(foot, at(0, 6, 0), 4);
      oval(c, ...foot, 1.6, 1.6, edge, ink, 0.55);
    }
  }
  for (const sign of [-1, 1]) {
    const u = sign * 48;
    // 横梁の端を既存のガラス壁の大柱に留める。
    brace(at(u, 0, -5), at(u, 0, -61), 2.3);
    for (const h of [-7, -49]) {
      brace(at(u, 0, h), at(sign * jamb, 1, h), 2.4);
      brace(at(u, 0, h), at(sign * jamb, 1, h + 13), 1.5);
      oval(c, ...at(u, 0.6, h), 1.3, 1.3, edge, navy, 0.5);
    }
  }
  line(c, [at(-jamb, 1, 27), at(jamb, 1, 27)], metal, 1.65);
  // 通路・両開き扉は壁面と同一平面。手前に張り出す床を階下の方杖で支える。
  for (const sign of [-1, 1]) {
    const u = sign * 24;
    brace(at(u, 0.5, floor - 23), at(u, 21, floor - 3), 2.5);
    brace(at(u, 1, floor - 3), at(u, 21, floor - 3), 2);
    const door = sign * 14;
    facade(door - 10, door + 10, 0, floor, floor + 19, dark);
    facade(door - 8.4, door + 8.4, 0.5, floor + 1, floor + 17, glass);
    for (const off of [-7, 7]) facade(door + off - 1.2, door + off + 1.2, 0.8, floor + 5, floor + 16, floorLight);
    line(c, [at(door, 1, floor + 1), at(door, 1, floor + 17)], ink, 1);
    line(c, [at(door - 9, 1, floor + 18), at(door + 9, 1, floor + 18)], floorLight, 1.4);
  }
  deck(-33, 33, 0, 23, floor, n ? "#995e40" : "#acb9ce");
  poly([at(-33, 0, floor), at(-33, 23, floor), at(-33, 23, floor - 4), at(-33, 0, floor - 4)], navy);
  facade(-33, 33, 23, floor - 4, floor, navy);
  for (let d of [5, 21]) line(c, [at(-32, d, floor), at(32, d, floor)], edge, 1.1);
  line(c, [at(-33, 23, floor - 2), at(33, 23, floor - 2)], edge, 1.45);
  for (let u = -30; u < 33; u += 5) {
    line(c, [at(u, 1, floor), at(u, 22, floor)], "#12244766", 0.42);
  }
  line(c, [at(-32, 7, floor), at(32, 7, floor)], metal, 0.58);
  line(c, [at(-32, 19, floor), at(32, 19, floor)], metal, 0.58);
  for (let i = 0; i < CAR_COUNT; i++) {
    const a = phase(i),
      u = RADIUS * cos(a);
    if (sin(a) < 0 || Math.abs(u) >= 33) continue;
    c.save();
    c.globalAlpha *= Math.min(1, (33 - Math.abs(u)) / 8);
    c.translate(...at(u, AXLE, floor));
    c.rotate(-0.52);
    glow(c, 0, 0, 10, 4, "#10152d", 0.85);
    if (n) glow(c, 0, 1, 7, 4, "#ffca41", 0.48);
    c.restore();
  }
  // 壁側と表側の軸受の間にスポークを挟む。
  function bearing(from, to) {
    for (let d = from; d < to; d++) {
      c.save();
      c.translate(...at(0, d, 0));
      c.transform(XU, YU, 0, Z, 0, 0);
      const r = d > 4 && d < 9 ? 6 : 9.6;
      oval(c, 0, 0, r, r, d === 4 || d === 18 ? edge : navy, d === 0 || d === 9 ? ink : navy, 0.61);
      c.restore();
    }
  }
  bearing(0, 13);
  // 後輪と前輪を横桁と筋交いで結ぶ。

  for (const [d, s, w] of [
    [BACK, ink, 4.7],
    [BACK, blue, 2.65],
  ])
    ring(0.908, d, s, w);
  for (let i = 0; i < CAR_COUNT; i++) {
    const a = phase(i);
    line(c, [point(a, 0.91, BACK), point(a + step, 0.91, FRONT)], navy, 1.6);
    line(c, [point(a, 0.91, BACK), point(a + step, 0.91, FRONT)], metal, 0.72);
    line(c, [point(a, 0.91, BACK), point(a, 0.91, FRONT)], ink, 1.8);
    line(c, [point(a, 0.15), point(a, 0.897)], ink, 1.85);
    line(c, [point(a, 0.15), point(a, 0.897)], metal, 1.03);
    line(c, [point(a, 0.3), point(a + step, 0.9)], blue, 0.65);
  }
  ring(0.36, AXLE, navy, 2.28);
  ring(0.36, AXLE, metal, 1.1);
  ring(0.908, FRONT, ink, 5.4);
  ring(0.908, FRONT, navy, 4.2);
  ring(0.937, FRONT, blue, 1.05);
  ring(0.879, FRONT, metal, 0.81);
  for (let i = 0; i < 72; i++) {
    const a = phase(i / 4),
      [x, y] = point(a, 0.91, FRONT);
    oval(c, x, y, 0.58, 0.63, n ? "#fffbc1" : "#ffdf77");
    if (n) glow(c, x, y, 2.3, 2.3, "#4effff", 0.39 + 0.22 * cos(a * 3 - wt));
  }
  bearing(13, 21);
  // キャビン両側で軸を持ち、中央から吊る。
  const carriers = Array.from({ length: CAR_COUNT }, (_, i) => i).sort((a, b) => cos(phase(a)) - cos(phase(b)));
  for (const i of carriers) {
    const a = phase(i),
      pin = osuWheelPin(t % cycle, i);
    const joint = [point(a, 0.91, BACK), point(a, 1, BACK), point(a, 1, FRONT), point(a, 0.91, FRONT)];
    line(c, joint, ink, 2.15);
    line(c, joint, edge, 1.01);
    passengerCar(c, ...pin, n);
  }

  const [cx, cy] = at(0, FRONT + 2, 0);
  c.save();
  c.translate(cx, cy);
  c.transform(XU, YU, 0, Z, 0, 0);
  oval(c, 0, 0, 10.7, 10.7, edge, ink, 1.2);
  oval(c, 0, 0, 8.6, 8.6, navy, metal, 0.95);
  const star = Array.from({ length: 16 }, (_, i) => [
    sin((i * tau) / 16) * (i % 2 ? 2.8 : 7.7),
    cos((i * tau) / 16) * (i % 2 ? 2.8 : 7.7),
  ]);
  poly(star, edge, metal, 0.39);
  oval(c, 0, 0, 1.83, 1.83, metal);
  c.restore();
  // ゴンドラが通る側面を空け、デッキの手前だけにガラスの柵を立てる。
  facade(-33, 33, 23, floor, floor + 5.8, "#4783aa73");
  for (let u = -33; u <= 33; u += 5.5) line(c, [at(u, 23, floor), at(u, 23, floor + 5.8)], ink, 0.86);
  line(c, [at(-33, 23, floor + 6), at(33, 23, floor + 6)], metal, 1.1);
  for (let u of [-31, -16, 0, 16, 31]) {
    const [x, y] = at(u, 23, floor - 1.9);
    oval(c, x, y, 0.9, 0.9, floorLight);
    if (n) glow(c, x, y, 3.8, 3.8, "#ffc254", 0.7);
  }
  if (n) glow(c, cx, cy, 15, 14, "#ffa334", 0.28 + 0.05 * sin(wt * 2));
  c.restore();
};
const osuAmbient = (c, t, n) => {
  const a = ((t % 50) / 50) * tau;
  c.save();
  c.globalCompositeOperation = "screen";
  // The tower beacon, lamps on the temple and reflections in the road
  if (n) {
    const red = Math.pow(0.5 + 0.5 * cos(25 * a), 5);
    glow(c, 1100.5, 100, 21, 19, "#ff2326", red * 0.57);
    oval(c, 1100.5, 100, 0.9 + red, 0.9 + red, "#fff8d5");
    glow(c, 1101, 373, 46, 23, "#ffab26", 0.18 + 0.05 * sin(3 * a));
    for (const [i, [x, y]] of [
      [393, 586],
      [400, 596],
      [415, 606],
      [455, 624],
      [468, 632],
      [479, 640],
      [490, 646],
      [502, 647],
      [516, 639],
      [528, 631],
      [541, 623],
      [552, 616],
      [562, 609],
      [572, 604],
    ].entries()) {
      const k = 0.42 + 0.11 * cos(a * 7 - i * 0.49) + 0.07 * sin(a * 3 + i * 0.1);
      glow(c, x, y, 12, 14, "#ff6721", k * 0.8);
      glow(c, x, y + 7, 9, 20, "#ffb327", k * 0.46);
    }
    for (const [x, y] of [
      [372, 472],
      [325, 485],
      [1018, 571],
      [604, 203],
      [1129, 503],
      [966, 611],
      [879, 863],
      [909, 842],
      [521, 1067],
      [105, 860],
      [147, 806],
      [155, 752],
      [955, 631],
      [199, 192],
      [90, 250],
      [300, 112],
    ]) {
      const k = Math.pow(0.5 + 0.5 * sin(3 * a + x * 0.042), 2);
      glow(c, x, y, 8, 31, "#ff9318", 0.14 * k);
      glow(c, x, y, 3, 12, "#fff684", k * 0.27);
    }
    for (const [x, y] of [
      [1102, 592],
      [34, 109],
      [893, 1016],
      [604, 967],
      [430, 923],
      [311, 999],
      [545, 852],
    ]) {
      glow(c, x, y, 47, 34, x === 34 || x === 1102 ? "#00cfff" : "#ff8629", 0.11 + 0.045 * sin(a * 3 + y * 0.03));
    }
  }
  // Reflected light moving along the curved glass and its four entrance bays.
  for (const [i, [dir, slope, end]] of [
    [-1, 0.613, 154],
    [1, -0.613, 255],
    [-1, -0.613, 275],
    [1, 0.613, 278],
  ].entries()) {
    const p = (a / tau + 0.249 * i + 0.07) % 1;
    const d = (44 + (end - 44) * p) * dir;
    const k = Math.pow(sin(Math.PI * p), 2);
    const x = 625.72 + d,
      y = 593.15 + d * slope;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan(slope));
    glow(c, 0, 0, 34, 9, n ? "#ffdda3" : "#cbffff", 0.24 * k);
    glow(c, 0, -2, 16, 2.3, n ? "#fff3b4" : "#ffffff", 0.35 * k);
    c.restore();
    glint(c, x, y - 2, k * (n ? 1.55 : 2.25));
    if (n && i > 1) {
      glow(c, x + dir * -16, y + 26, 37, 16, "#ff9e29", k * 0.23);
    }
  }
  for (const [i, [x, y]] of [
    [409, 538],
    [495, 641],
    [623, 652],
    [543, 574],
    [344, 787],
    [903, 776],
    [625, 580],
    [1095, 398],
    [871, 1024],
    [474, 473],
    [444, 134],
    [586, 915],
    [1081, 570],
    [374, 523],
    [310, 971],
    [33, 52],
    [746, 370],
  ].entries()) {
    const k = Math.pow(0.5 + 0.5 * sin(a * (2 + (i % 3)) + i * 8.1), 12);
    glint(c, x, y, (n ? 2.65 : 3.05) * k);
  }
  // a faint moving highlight on the glazed oval pavilion
  c.save();
  c.translate(1100, 591);
  c.rotate(-0.5);
  c.beginPath();
  c.ellipse(0, 0, 77, 26, 0, 0, tau);
  c.clip();
  const phase = ((a / tau) * 2 + 0.46) % 1;
  c.translate(-98 + 196 * phase, 0);
  c.rotate(0.74);
  glow(c, 0, 0, 17, 79, "#ccfbff", 0.26);
  glow(c, 6, 0, 2.7, 69, "#fffef7", 0.31);
  c.restore();
  c.restore();
  // Breezes carry petals from the trees, with a separate period for each grove.
  c.save();
  for (const [j, [cx, cy, N]] of [
    [383, 506, 7],
    [349, 605, 5],
    [917, 876, 4],
    [765, 982, 3],
    [491, 798, 4],
  ].entries()) {
    if (j >= 3 && !n) continue;
    for (let i = 0; i < N; i++) {
      const k = i * 13.04 + j * 7;
      const p = ((a * (5 + (i % 3))) / tau + 0.381966 * i + 0.24 * j) % 1;
      const h = 50 + 32 * (sin(k * 43) + 1) * 0.5;
      const x = cx + 23 * sin(22 * k) - p * 25 + 7 * cos(tau * p + k) + 2.5 * sin(2 * tau * p - k);
      const y = cy + p * h + 7 * sin(5 * k);
      c.save();
      c.globalAlpha = 0.83 * Math.min(1, 6 * p, 4 - 4 * p) * (0.52 + 0.48 * cos(a * 2 + j));
      c.translate(x, y);
      c.rotate(p * tau * 1.4 + k);
      c.scale(0.55 + 0.46 * cos(k) ** 2, 0.35 + 0.75 * Math.abs(sin(p * 13 - k)));
      oval(c, 0.15, 0.36, 2.5, 1.35, n ? "#df467d" : "#df7396");
      oval(c, 0, 0, 2.48, 1.18, i % 3 ? "#fff4f9" : "#ffb9d3");
      c.restore();
    }
  }
  c.restore();
};
export const paintTown = (c, t, n) => {
  drawOsuTrain(c, t, n);
  osuWheel(c, t, n);
  osuAmbient(c, t, n);
};
