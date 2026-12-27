(() => {
const {drawOsuTrain,osuTrainPosition}=(()=>{
// 橙須の高架線。単位は背景原画のピクセル。呼び出し側で表示倍率を設定する。

// 時間は秒。全車両で同じ走行距離を使い、ブレーキと起動の前後で加速度を連続にする。
const SPEED = 52.6,
  LENGTH = 82.7,
  PITCH = 85.1,
  START = 465,
  STOP = 70.5;
const ARRIVE = 15,
  DEPART = 35,
  ACCEL = 16,
  RAMP = 0.12;
function travel(u) {
  // 台形の加速度曲線を2回積分した距離。最終速度1、最終距離1/2。
  const r = RAMP;
  if (u < r) return (u * u * u) / (6 * r * (1 - r));
  if (u > 1 - r) return u - 0.5 + travel(1 - u);
  return (u * u * 0.5 - r * u * 0.5 + (r * r) / 6) / (1 - r);
}
const osuTrainPeriod = night => (night ? 600 : 300);
const osuTrainPosition = (t, night = false) => {
  const run = osuTrainPeriod(night);
  const time = t - run * Math.floor(t / run + 0.5);
  if (time <= 0) return START - SPEED * time;
  if (time < ARRIVE) return STOP + SPEED * ARRIVE * travel(1 - time / ARRIVE);
  if (time <= DEPART) return STOP;
  if (time < DEPART + ACCEL) return STOP - SPEED * ACCEL * travel((time - DEPART) / ACCEL);
  return STOP - SPEED * (time - DEPART - ACCEL / 2);
};
const TRACK = { slope: 0.615, far: 323.1, near: 347.3, gauge: 9.8, poles: [89.32, 194.77, 299.2] };
const SLOPE = TRACK.slope;
const stock = [[], []];
// 台車の見えている側の車輪下端を、奥側線路の手前のレールに固定。
const truck = { lateral: 7, drop: 1.9, axle: 1.7, radius: 2.55 };
const bodyY = TRACK.gauge / 2 - (truck.drop + truck.axle + truck.radius + truck.lateral * SLOPE);
const rail = x => TRACK.far - SLOPE * x;

function gradient(c, x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function glow(c, x, y, w, h, inner, outer) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, inner);
  g.addColorStop(0.38, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function polygon(c, points, color, stroke, width = 0.5) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

// 1両ずつ高解像度で保持。編成全体を直線の線路に沿って平行移動する。
function carriage(night, index) {
  const lead = index === 0,
    last = index === 3,
    bitmap = document.createElement("canvas");
  const scale = 4;
  bitmap.width = 135 * scale;
  bitmap.height = 114 * scale;
  const c = bitmap.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 24 * scale, 91 * scale);
  c.lineJoin = "round";
  c.lineCap = "round";
  const outline = night ? "#160e25" : "#572231";
  const livery = night ? "#c5140d" : "#dc241b";
  const shadow = night ? "#080718" : "#291a25";
  const rect = (x, y, w, h, f) => {
    c.fillStyle = f;
    c.fillRect(x, y, w, h);
  };
  function box(x, y, w, h, r, f, s, width = 0.5) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (f) {
      c.fillStyle = f;
      c.fill();
    }
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function dot(x, y, r, f) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = f;
    c.fill();
  }
  const grad = (y, h, ...colors) => gradient(c, 0, y, 0, y + h, ...colors);
  // 台車はレール頭頂に合わせて描く。奥の車輪は台枠で一部隠れる。
  c.save();
  c.transform(1, -SLOPE, 0, 1, truck.lateral, truck.drop);
  const edge = night ? "#8d7d86" : "#a9aab0",
    under = night ? "#161527" : "#25212b";
  box(-3, -6.2, LENGTH + 5, 6.45, 0.8, under, shadow, 0.55);
  rect(-2, -1.3, LENGTH + 3, 0.95, night ? "#3f3a54" : "#4f4c55");
  for (const a of [6, LENGTH - 18]) {
    for (const dx of [1.5, 10.5]) {
      dot(a + dx, truck.axle, truck.radius, "#110f1a");
      dot(a + dx, truck.axle, 1.94, night ? "#514456" : "#736e70");
      dot(a + dx, truck.axle, 1.43, under);
      dot(a + dx, truck.axle, 0.75, edge);
      rect(a + dx - 0.89, truck.axle + 1.39, 1.65, 0.4, edge);
    }
    box(a - 1, -0.65, 14, 2.35, 0.7, night ? "#211d32" : "#322f38", "#130f1c", 0.4);
    rect(a - 0.25, -0.39, 12.35, 0.41, edge);
    for (const x of [2, 8]) {
      rect(a + x, -0.81, 2.3, 2.98, "#151622");
      for (let j = 0; j < 3; j++) rect(a + x, -0.69 + j * 0.92, 2.12, 0.38, edge);
    }
  }
  for (let k = 0; k < 3; k++) {
    const x = 24 + k * 10.2;
    box(x, -1.45, 9.55, 3.75, 0.38, night ? "#221c2a" : "#484249", shadow, 0.46);
    rect(x + 0.14, 1.02, 9, 0.44, "#140e1b");
    for (let j = 0; j < 4; j++) rect(x + 1 + j * 1.8, -0.35, 0.59, 1.15, "#7c726b");
  }
  if (!last) rect(LENGTH - 1, -4, 6, 4, shadow);
  c.restore();
  // 側面の赤い裾、クリーム色の窓帯、客扉と戸袋。
  c.save();
  c.transform(1, -SLOPE, 0, 0.913, 8.2, -18.7);
  if (!last) {
    rect(LENGTH - 2, 1, 5.8, 19, shadow);
    rect(LENGTH + 0.5, 3, 0.7, 15, night ? "#482637" : "#844249");
  }
  box(
    -0.38,
    -0.35,
    LENGTH + 0.38,
    21.2,
    1.05,
    night
      ? grad(0, 21, "#81111c", "#ec250d", "#d61408", "#9f0c0e")
      : grad(0, 21, "#9c1520", "#ec3120", "#c11915", "#a50f13"),
    outline,
    0.85,
  );
  rect(
    0.15,
    2.6,
    LENGTH - 1.2,
    11.82,
    night ? grad(2.6, 12, "#ff9e24", "#fff699", "#ffc564") : grad(2.6, 12, "#c9c4b9", "#fffbea", "#e1e3dc"),
  );
  rect(-0.1, 14.36, LENGTH - 0.35, 0.64, night ? "#ff4e0c" : "#f95b32");
  rect(0.4, 19.15, LENGTH - 1, 0.54, night ? "#68111d" : "#941420");
  rect(0.7, 1.04, LENGTH - 2, 0.4, night ? "#fc4321" : "#f15532");
  const doors = [14.1, 60.1];
  for (const x of doors) {
    box(x - 0.6, 1.9, 7.8, 17.8, 0.44, night ? "#8b220e" : "#b9b1ae", outline, 0.46);
    rect(x, 2.75, 6.7, 11.9, night ? "#ffc549" : "#e1e0d9");
    rect(x, 14.52, 6.7, 4.6, livery);
    rect(x + 3.08, 3, 0.43, 16, night ? "#b53315" : "#706471");
    rect(x, 18.65, 6.7, 0.4, night ? "#ff6516" : "#ce8073");
  }
  function glass(x, w, id, small = false, cab = false) {
    const y = small ? 4.16 : 3.78,
      h = small ? 7.8 : 8.52;
    const warm = night && !cab;
    const f = warm
      ? grad(y, h, "#ffbf37", "#ffffde", "#fff68c")
      : night
        ? grad(y, h, "#398597", "#b5e1c2", "#538c9d")
        : (id + 3 * index) % 7 === 3
          ? grad(y, h, "#706c72", "#ffdf97", "#edba6c")
          : grad(y, h, "#193355", "#316ca2", "#244366");
    box(x, y, w, h, 0.48, f, warm ? "#ee6d0e" : "#352a38", 0.52);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    if (!small && !cab) {
      // 窓越しの座席や乗客のシルエット、上方の写り込み。
      const px = x + w * (0.34 + 0.24 * ((id + index) % 2));
      if ((id + index * 2) % 3 !== 0) {
        const ink = night ? "#e4882658" : "#10254d98";
        dot(px, y + 5.3, 1.05, ink);
        box(px - 1.65, y + 6.3, 3.3, 3.25, 1, ink);
      }
      rect(x, y + h - 1.1, w, 1.2, night ? "#ffad394d" : "#e1cc9c4f");
      rect(x + 0.4, y + 0.46, w - 1.2, 0.62, night ? "#fffed5" : "#b3d7ff99");
    }
    polygon(c, [x + 0.4, y, x + w * 0.63, y, x + w * 0.2, y + h, x - 2, y + h], warm ? "#ffffe884" : "#cceaff39");
    c.restore();
  }
  glass(1.1, 6, 0, false, lead);
  glass(8.3, 4.2, 1);
  [22.9, 32.1, 41.35, 50.55].forEach((x, i) => glass(x, 8.1, i + 2));
  glass(68.35, 6.28, 6);
  glass(75.87, 5.23, 7, false, last);
  for (const x of doors) {
    glass(x + 0.45, 2.31, 8, true);
    glass(x + 3.98, 2.28, 9, true);
  }
  if (night) {
    c.globalCompositeOperation = "screen";
    for (const x of [10, 31, 52, 73]) glow(c, x, 8.8, 23, 10, "#ffb34164", "#ff8c192a");
  }
  c.restore();

  // 屋根の丸み、点検蓋、冷房機とその影。
  const roof = (z = 0) => c.transform(1, -SLOPE, 0.82, 0.41, -8.2, -26.9 - z);
  c.save();
  roof();
  if (!last) rect(LENGTH - 1, 2, 5, 16, outline);
  box(
    0,
    0,
    LENGTH,
    20,
    1.28,
    night ? grad(0, 20, "#871021", "#e63620", "#bd1310") : grad(0, 20, "#e93c16", "#ff6329", "#ef2d0e"),
    outline,
    0.78,
  );
  rect(1.1, 0.6, LENGTH - 2, 0.74, night ? "#ff462b" : "#ffb57d");
  const start = lead ? 5 : 2,
    finish = last ? LENGTH - 5 : LENGTH - 2;
  box(
    start,
    2,
    finish - start,
    16,
    0.72,
    night ? grad(2, 16, "#605f8c", "#aab3dd", "#5575a0") : grad(2, 16, "#f2ddd3", "#fffdf1", "#e7e1df"),
    night ? "#593643" : "#bd4c35",
    0.57,
  );
  rect(start + 0.3, 2.58, finish - start - 0.9, 1, night ? "#96c9ef" : "#fffdf4");
  for (const x of [33.4, 48.8]) {
    rect(x, 2.32, 0.75, 15.25, night ? "#465586" : "#c4b4b1");
    rect(x + 0.74, 2.32, 0.47, 15.25, night ? "#a5b4dd" : "#fff");
  }
  rect(44.3, 6, 2.7, 6, night ? "#47426c" : "#a1a1af");
  rect(44.7, 5.3, 1.6, 6, night ? "#8689b6" : "#fef1ea");
  for (const a of [12.7, 53.9]) {
    box(a + 0.5, 6.25, 17.25, 11.7, 0.7, night ? "#222046bb" : "#79637564");
    box(a, 4.4, 16.6, 11.15, 0.68, night ? "#282749" : "#75788b", night ? "#251f40" : "#876963", 0.5);
    c.save();
    c.translate(2.05, -2.05);
    box(
      a,
      4.4,
      16.6,
      11.15,
      0.77,
      night ? grad(4, 12, "#7b87bf", "#a8bae7", "#6c79ac") : grad(4, 12, "#fffaf3", "#ffffff", "#d8d9e3"),
      night ? "#342e57" : "#a69390",
      0.46,
    );
    for (let k = 0; k < 5; k++) rect(a + 2.5 + k * 2.15, 7.8, 0.56, 5.45, night ? "#37396065" : "#89757542");
    rect(a + 0.8, 5, 14.7, 0.74, night ? "#c3ddff" : "#ffffef");
    c.restore();
  }
  c.restore();

  // 前面。運転席の窓だけは夜も客室より落ち着いた色にする。
  c.save();
  c.transform(0.82, 0.41, 0, 0.913, -8.2, -26.9);
  box(1, 15, 18, 8.4, 1.9, shadow);
  if (lead) {
    polygon(c, [1, 20, 19, 20, 18.2, 24, 15.6, 25.5, 4, 25.5, 1, 24], night ? "#2a2133" : "#56535b", shadow, 0.62);
    rect(2, 21.6, 15.2, 0.92, night ? "#7c6653" : "#aaa4a0");
    box(7.2, 22.2, 5.6, 3.2, 0.6, "#211921", shadow, 0.6);
    rect(8, 22.3, 4.2, 0.69, "#918988");
  }
  rect(6.4, 21.6, 7.2, 1.64, night ? "#202032" : "#575365");
  if (lead) {
    box(
      -0.26,
      -0.3,
      20.48,
      21.58,
      1.75,
      night
        ? grad(0, 21, "#ff4721", "#e4160b", "#fe2609", "#ad0605")
        : grad(0, 21, "#ff752f", "#fa3f1e", "#fd351a", "#df1e10"),
      outline,
      0.8,
    );
    box(0.2, 3.7, 19.66, 10.52, 0.62, night ? "#ffeb99" : "#fffcec");
    box(
      0.7,
      3.49,
      18.78,
      8.54,
      0.68,
      night ? grad(3, 9, "#907f43", "#ffffac", "#e9df80") : grad(3, 9, "#18304f", "#5285ad", "#859dbb"),
      night ? "#462219" : "#4d2431",
      0.65,
    );
    rect(9.61, 3.4, 0.92, 8.75, night ? "#884924" : "#354766");
    polygon(c, [2, 4.4, 6.5, 4.4, 4, 11.3, 1.15, 11.3], night ? "#fffdfaa9" : "#d8f7ff55");
    rect(11.2, 4.4, 7.1, 0.55, night ? "#ffebaf" : "#b3d6e89d");
    rect(1.86, 0.78, 14.4, 0.6, night ? "#ff9274" : "#ffe9bb");
    rect(7.8, 1.75, 4.58, 0.77, night ? "#ffc064" : "#ffd4ab");
    rect(1, 14.38, 18, 0.65, night ? "#ff871e" : "#fb7249");
    for (const x of [3.32, 16.6]) {
      dot(x, 16.65, 1.35, night ? "#a01c14" : "#c12718");
      dot(x, 16.66, 1.03, "#fff8ca");
      if (night) glow(c, x, 16.6, 6.4, 5, "#fffdeae6", "#ffbb48ae");
    }
  } else {
    box(0, 0, 20, 21.08, 1.1, night ? "#441626" : "#6d2431", shadow, 0.82);
    rect(3, 2, 14, 18, shadow);
  }
  c.restore();
  // 背景原画の筆のにじみに合わせ、スプライトだけを初回に処理する。
  if (!("filter" in c)) return bitmap;
  const toned = document.createElement("canvas");
  toned.width = bitmap.width;
  toned.height = bitmap.height;
  const soft = toned.getContext("2d");
  soft.filter = "blur(.65px)";
  soft.drawImage(bitmap, 0, 0);
  soft.filter = "none";
  soft.globalAlpha = 0.55;
  soft.drawImage(bitmap, 0, 0);
  return toned;
}

// 前景の駅上屋、テラス、オフィス屋上、3本の架線柱。既存画像には描き足さない。
function clipTrack(c, night) {
  c.beginPath();
  c.moveTo(-1, -1);
  c.lineTo(603, -1);
  c.lineTo(514, 54);
  c.lineTo(513, 72);
  c.lineTo(467, night ? 50.2 : 49.3);
  c.lineTo(412.6, night ? 80.5 : 79.6);
  c.lineTo(412.6, night ? 102 : 100.5);
  c.lineTo(403, night ? 99.1 : 97.6);
  c.quadraticCurveTo(393, night ? 102 : 100, 389.5, night ? 105 : 104);
  c.lineTo(385, night ? 106.5 : 105.9);
  c.lineTo(378, 107);
  c.lineTo(374, 106.5);
  c.lineTo(372, 108.4);
  c.lineTo(369, 108);
  c.lineTo(367, 109.1);
  c.lineTo(365, 108.2);
  c.lineTo(363, 110.7);
  c.lineTo(344, 120.5);
  c.lineTo(343.7, 131);
  c.lineTo(331, 136);
  c.lineTo(286, night ? 160 : 161.5);
  c.lineTo(237, night ? 186 : 187.4);
  c.lineTo(193, 211.6);
  c.lineTo(146, night ? 240 : 242);
  c.quadraticCurveTo(139, night ? 243 : 244.8, 139.5, 249);
  c.lineTo(139.5, 273);
  c.lineTo(-1, 361);
  c.closePath();
  c.clip();
  for (const [x, y, w] of [
    [89.32, 220.3, 2.05],
    [194.77, 155.2, 2.2],
    [299.2, 81.6, 2.1],
  ]) {
    c.beginPath();
    c.rect(-1, -1, 606, 375);
    c.roundRect(x - w, y - 3.1, 2 * w, 80, 2);
    c.clip("evenodd");
  }
}

function lights(c, x, y, m) {
  c.save();
  c.translate(x, y);
  c.transform(1, -m, 0, 1, 0, 0);
  c.globalCompositeOperation = "screen";
  glow(c, -22, -1, 45, 14.5, "#ffdb86ad", "#ffab534c");
  for (const off of [-TRACK.gauge / 2, TRACK.gauge / 2]) {
    glow(c, -20, off, 37, 5, "#ffe7b4a5", "#ffc66352");
    glow(c, -18, off, 28, 0.85, "#fff4cc9e", "#ffbe6769");
  }
  c.restore();
}
function drawOsuTrain(ctx, t, night = false) {
  const x = osuTrainPosition(t, night);
  if (x > 643 || x < -369) return;
  const front = rail(x),
    cars = stock[+!!night];
  ctx.save();
  clipTrack(ctx, night);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (let i = 3; i >= 0; i--) {
    const u = x + i * PITCH,
      v = rail(u),
      m = SLOPE;
    if (u < -116 || u > 643) continue;
    ctx.save();
    ctx.translate(u, v);
    ctx.transform(1, -m, 0, 1, 0, 0);
    // 軌道面の接触影。車体の真下、車輪の直下、手前の細い投影を分離。
    const shadow = night ? "#09091a" : "#261624";
    const shade = gradient(
      ctx,
      0,
      -9,
      0,
      11,
      shadow + "16",
      shadow + "78",
      shadow + "ba",
      shadow + "80",
      shadow + "00",
    );
    polygon(ctx, [-7, -9, 76, -9, 94, 8, 94, 11, 14, 11], shade);
    polygon(ctx, [-7, -8, 75, -8, 91, 6, 8, 6], night ? "#0b071a83" : "#26131c78");
    ctx.fillStyle = night ? "#beaba480" : "#eadaba8f";
    ctx.fillRect(5, TRACK.gauge / 2 - 0.16, 85, 0.67);
    for (const a of [6, LENGTH - 18]) {
      glow(ctx, a + 13, 4.75, 13.3, 1.72, "#080512ed", "#0b07168e");
      for (const dx of [1.5, 10.5]) {
        const axle = truck.lateral + a + dx;
        glow(ctx, axle, TRACK.gauge / 2, 4.3, 1.25, "#04030bff", "#0c0911db");
      }
    }
    if (night) {
      ctx.globalCompositeOperation = "screen";
      for (const d of [15, 44, 73]) glow(ctx, d, 10, 17, 4, "#fea63538", "#ee53181c");
    }
    ctx.restore();
    if (i === 0 && night) lights(ctx, x, front, m);
    ctx.save();
    ctx.translate(u, v + bodyY);
    if (!cars[i]) cars[i] = carriage(night, i);
    ctx.drawImage(cars[i], -24, -91, 135, 114);
    ctx.restore();
  }
  ctx.restore();
}
return {drawOsuTrain,osuTrainPosition};})();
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
// 壁面の観覧車。u は回転面内の水平方向、d は軸方向、h は乗降口からの高さ。
// 全部品で同じ投影を使い、ビル側の取付梁に回転軸を固定する。
const WHEEL_TURN = 900,
  CAR_COUNT = 18,
  RADIUS = 56,
  HUB = 75;
const at = (u, d, h) => [833 + 0.90 * u + 0.4 * d, 473 - 0.46 * u + 0.24 * d - 0.95 * h];
const point = (p, f = 1, d = 0) => at(RADIUS * f * cos(p), d, HUB - RADIUS * f * sin(p));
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
  // 背面の梁を外壁の柱に固定し、乗降口をアーケードより奥に置く。
  for (const u of [-27, 18]) {
    facade(u - 2, u + 2, -14, 24, 96, navy);
    for (const h of [27, 94]) brace(at(u, -14, h), at(0, -9, HUB), 3);
  }
  facade(-19, 13, -12, 5, 20, ink);
  facade(-17, 11, -11, 6, 18, n ? "#ffc671" : "#9dcad9");
  for (const u of [-10, -3, 4]) line(c, [at(u, -11, 6), at(u, -11, 18)], navy, 1);
  deck(-20, 14, -14, 6, 5, metal);
  facade(-20, 14, 6, 3, 5, navy);
  // 前後の輪をピンと交差材で接続
  function ring(f, d, s, w) {
    c.save();
    c.translate(...at(0, d, HUB));
    c.transform(0.90, -0.46, 0, 0.95, 0, 0);
    oval(c, 0, 0, f * RADIUS, f * RADIUS, null, s, w);
    c.restore();
  }
  const phase = i => angle(t % cycle, i);
  for (const [d, s, w] of [
    [-5.8, ink, 4.7],
    [-5.8, blue, 2.65],
  ])
    ring(0.908, d, s, w);
  for (let i = 0; i < CAR_COUNT; i++) {
    const a = phase(i);
    line(c, [point(a, 0.91, -5.8), point(a + step, 0.91, 5.8)], navy, 1.6);
    line(c, [point(a, 0.91, -5.8), point(a + step, 0.91, 5.8)], metal, 0.72);
    line(c, [point(a, 0.91, -5.8), point(a, 0.91, 5.8)], ink, 1.8);
    line(c, [point(a, 0.15, 0), point(a, 0.897, 0)], ink, 1.85);
    line(c, [point(a, 0.15, 0), point(a, 0.897, 0)], metal, 1.03);
    line(c, [point(a, 0.3, 0), point(a + step, 0.9, 0)], blue, 0.65);
  }
  ring(0.36, 0, navy, 2.28);
  ring(0.36, 0, metal, 1.1);
  ring(0.908, 5.8, ink, 5.4);
  ring(0.908, 5.8, navy, 4.2);
  ring(0.937, 5.8, blue, 1.05);
  ring(0.879, 5.8, metal, 0.81);
  for (let i = 0; i < 72; i++) {
    const a = phase(i / 4),
      [x, y] = point(a, 0.91, 5.8);
    oval(c, x, y, 0.58, 0.63, n ? "#fffbc1" : "#ffdf77");
    if (n) glow(c, x, y, 2.3, 2.3, "#4effff", 0.39 + 0.22 * cos(a * 3 - wt));
  }
  // 壁面の梁に固定した軸と、スポークを束ねる円筒ハブ。
  for (let d = -9; d < 10; d += 1) {
    c.save();
    c.translate(...at(0, d, HUB));
    c.transform(0.90, -0.46, 0, 0.95, 0, 0);
    const collar = Math.abs(d) <= 2;
    const radius = collar ? 9.2 : 6.35;
    oval(c, 0, 0, radius, radius, d === -2 || d === 2 ? edge : navy, collar ? ink : navy, 0.45);
    c.restore();
  }
  // キャビン両側で軸を持ち、中央から吊る。
  const carriers = Array.from({ length: CAR_COUNT }, (_, i) => i).sort((a, b) => cos(phase(a)) - cos(phase(b)));
  for (const i of carriers) {
    const a = phase(i),
      pin = osuWheelPin(t % cycle, i);
    const joint = [point(a, 0.91, -5.8), point(a, 1, -5.8), point(a, 1, 5.8), point(a, 0.91, 5.8)];
    line(c, joint, ink, 2.15);
    line(c, joint, edge, 1.01);
    passengerCar(c, ...pin, n);
  }

  const [cx, cy] = at(0, 10, HUB);
  c.save();
  c.translate(cx, cy);
  c.transform(0.90, -0.46, 0, 0.95, 0, 0);
  oval(c, 0, 0, 9.2, 9.2, edge, ink, 1.2);
  oval(c, 0, 0, 7.35, 7.35, navy, metal, 0.95);
  const star = Array.from({ length: 16 }, (_, i) => [
    sin((i * tau) / 16) * (i % 2 ? 2.45 : 6.5),
    cos((i * tau) / 16) * (i % 2 ? 2.45 : 6.5),
  ]);
  poly(star, edge, metal, 0.39);
  oval(c, 0, 0, 1.83, 1.83, metal);
  c.restore();
  if (n) glow(c, cx, cy, 15, 14, "#ffa334", 0.28 + 0.05 * sin(wt * 2));
  c.restore();
};
// #6303 の試着用。電車と壁面観覧車を独立した小さな描画面に限定する。
function attach(image) {
  const host = image.parentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (x,y,w,h) => {
    const c=document.createElement("canvas");
    c.width=w;
    c.height=h;
    c.setAttribute("aria-hidden","true");
    c.style.cssText=`position:absolute;pointer-events:none;left:${x/12.54}%;top:${y/12.54}%;width:${w/12.54}%;height:${h/12.54}%`;
    image.after(c);
    const ctx=c.getContext("2d");
    ctx.translate(-x,-y);
    return ctx;
  };
  const rail=make(0,0,640,370), wheel=make(750,310,170,183);
  const start=performance.now();
  let id, railTime=-1, wheelTime=-1;
  function frame(now) {
    if(!host.isConnected) return stop();
    const still=reduced.matches;
    const night=image.src.includes("_night.");
    const time=still ? 20 : (now-start)/1000;
    const position=osuTrainPosition(time,night);
    const value=Math.max(-370,Math.min(644,position));
    if(value!==railTime) {
      rail.clearRect(0,0,640,370);
      drawOsuTrain(rail,time,night);
      railTime=value;
    }
    if(wheelTime<0 || Math.abs(time-wheelTime)>=.24) {
      wheel.clearRect(750,310,170,183);
      osuWheel(wheel,time,night);
      wheelTime=time;
    }
    if(!still) id=requestAnimationFrame(frame);
  }
  function refresh() {
    cancelAnimationFrame(id);
    wheelTime=railTime=-1;
    if(!document.hidden && image.naturalWidth) frame(performance.now());
  }
  function stop() {
    cancelAnimationFrame(id);
    reduced.removeEventListener("change",refresh);
    document.removeEventListener("visibilitychange",refresh);
    image.removeEventListener("load",refresh);
    wheel.canvas.remove();
    rail.canvas.remove();
  }
  reduced.addEventListener("change",refresh);
  document.addEventListener("visibilitychange",refresh);
  image.addEventListener("load",refresh);
  refresh();
  return stop;
}
window.detachOsuTrial=attach(document.querySelector(".vt-map-img"));
})();
