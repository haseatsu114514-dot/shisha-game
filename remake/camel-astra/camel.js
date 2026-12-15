// 1完歩を12等分。接地中の2区間は砂と同じ速さで後ろへ滑らせ、
// 離地後は前脚を折りたたみ、後脚を蹴り伸ばしてから腹の下へ送る。
// 距離（m）を基準にするので加速しても位相が飛ばない。
const STRIDE = 8.8;
export const PIXELS_PER_METER = 36 / 0.65;
const REACH = (STRIDE * PIXELS_PER_METER) / 12;
const TAU = 2 * Math.PI;
const ink = "#421f31",
  gold = "#ffd368",
  light = "#fff2b5";

// 各点は足首の前後位置、地面からの持ち上げ量、下肢の折り具合、足裏の角度。
const frontPath = [
  [REACH, 0, 0.13, 0],
  [0, 0, 0.09, 0],
  [-REACH, 0, 0.1, 0],
  [-64, 16, 0.25, 0.8],
  [-62, 32, 0.69, 1.48],
  [-50, 43, 0.95, 1.9],
  [-28, 49, 0.97, 1.95],
  [-8, 47, 0.98, 1.8],
  [12, 39, 0.93, 1.4],
  [39, 34, 0.52, 0.78],
  [62, 29, 0.31, 0.12],
  [63, 13, 0.18, -0.15],
];
const hindPath = [
  [REACH, 0, 0.38, 0],
  [0, 0, 0.34, 0],
  [-REACH, 0, 0.24, 0],
  [-64, 16, 0.16, 0.72],
  [-73, 30, 0.14, 1.4],
  [-64, 36, 0.21, 1.61],
  [-41, 37, 0.31, 1.43],
  [-19, 34, 0.45, 1.1],
  [4, 30, 0.61, 0.78],
  [32, 29, 0.84, 0.4],
  [54, 26, 0.81, 0.1],
  [57, 10, 0.66, -0.05],
];

function interpolate(path, frame, part) {
  const i = Math.floor(frame),
    t = frame - i;
  const a = path[i][part],
    b = path[(i + 1) % 12][part];
  if (i < 2) return a + (b - a) * t;
  // 接地 / 離地の接線を接地中の直線に揃える。
  const start = i === 2 ? a - path[1][part] : (b - path[i - 1][part]) / 2;
  const end = i === 11 ? path[1][part] - b : (path[(i + 2) % 12][part] - a) / 2;
  return a + (b - a) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * start - t * end);
}

// 2本の骨が目標まで届くように、肘・膝の位置を余弦定理で解く。
// 伸びきる手前で緩く曲げを残し、向きが反転するのを防ぐ。
function joint(ax, ay, bx, by, first, second, side) {
  const x = bx - ax,
    y = by - ay,
    d = x * x + y * y;
  const along = (first * first - second * second + d) / (2 * d);
  const bend = (first * first) / d - along * along;
  const across = side * Math.sqrt(bend < 0.018 ? 0.018 * Math.exp(bend / 0.018 - 1) : bend);
  return [ax + along * x + across * y, ay + along * y - across * x];
}

function paint(width, height, draw, density = 2) {
  const sheet = document.createElement("canvas");
  sheet.width = width * density;
  sheet.height = height * density;
  const c = sheet.getContext("2d");
  c.scale(density, density);
  c.lineJoin = c.lineCap = "round";
  const path = (d, color, stroke, w = 1.8) => {
    const p = new Path2D(d);
    if (color) {
      c.fillStyle = color;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  draw(path, c);
  return sheet;
}

// 毛色とゼッケンを揃えて奥のレーンでも見分けやすくする。
const coats = [
  ["#f1a34c", "#ffdc85", "#c26432", "#883e30", "#d92134", "#ff6146", "#811331"],
  ["#b3623b", "#ef9a52", "#803f3b", "#542b39", "#057585", "#52ffe5", "#073956"],
  ["#ffe0aa", "#fff5d9", "#cd9464", "#b07351", "#2852c6", "#6fbcff", "#192672"],
  ["#975137", "#ce7545", "#773230", "#4d2230", "#8223a4", "#ea82ff", "#4f1465"],
];

// 走路と着順表で同じゼッケンを使う。index は着順にかかわらず固定。
export function raceBib(index) {
  const [, , , , cloth, edge, fold] = coats[index];
  return { number: Number(index) + 1, cloth, edge, fold };
}

// 鞍に固定された部分は胴と一緒に焼き込む。声掛けの輪の中心は (108, 23)。
function jockey(p, cloth, edge, fold) {
  const steel = "#405063";
  // 鞍の締め具、無線機と短いアンテナ
  p("M86 36L94 30H122L132 39L122 42H91Z", steel, ink, 2.6);
  p("M90 37H126L123 40H93Z", gold);
  p("M95 37L97 40M119 37L118 40", null, ink, 2.4);
  p("M92 24L85 5", null, ink, 2.5);
  p("M84 4L85 7", null, ink, 4.6);
  p("M84 4L85 7", null, gold, 2.6);
  p("M86 21L98 17L103 33L91 36Z", steel, ink, 2);
  p("M88 22L95 20M90 26L95 24", null, light, 1.5);
  // 勝負服をかぶせた本体と前向きのスピーカー
  p("M95 33L98 20Q100 15 109 14L119 17L126 34Q111 39 95 33Z", cloth, ink, 2.5);
  p("M105 21L114 19L122 24L109 24Z", edge);
  p("M108 25L119 34L110 35L105 30Z", fold);
  p("M105 17L118 33M116 18L109 32", null, light, 2.8);
  p("M111 24L115 26L113 29L110 27Z", gold, fold, 1.2);
  p("M119 23L128 20L130 31L121 29Z", steel, ink);
  p("M127 22L128 29", null, light, 1.6);
  // 丸いヘルメット。小さくなっても明るい天頂と暗いバイザーを残す。
  p("M102 11Q104 1 114 2Q124 2 124 13L119 19L106 18Z", "#172535", ink, 2.5);
  p("M101 12Q102 1 113 2Q121 2 124 9L129 11L116 12L111 15Z", cloth, ink, 2);
  p("M104 9Q107 2 115 4Q110 5 109 9Z", edge);
  p("M107 6L110 4", null, light, 1.6);
  p("M114 3Q119 5 120 9L116 10Q116 6 112 3Z", light);
  p("M103 11L122 9L128 11L115 11L110 14Z", gold);
  p("M115 13L122 12L118 16L116 16Z", "#9ff8ff");
  p("M106 12L111 12L112 17L107 18Z", steel, ink, 1.5);
}

export function createCamel(index = 0) {
  const [fur, sun, mid, shade] = coats[index];
  const { number, cloth, edge, fold } = raceBib(index);
  const body = paint(184, 130, (p, c) => {
    p(
      "M53 78 C53 56 70 54 83 52 Q104 19 119 33 Q132 40 145 57 C181 61 171 101 158 108 Q153 113 146 110 Q120 119 93 110 L79 104 Q51 103 53 78Z",
      fur,
      ink,
      3,
    );
    p("M58 69 Q63 58 86 55 L93 71 Q69 63 58 69 M136 83 L145 61 L161 65 Q153 66 150 79Z", sun);
    p("M67 86 Q91 102 135 94 L153 78 L160 103 Q138 118 97 109Z", mid);
    p("M85 98 Q116 113 145 101 Q136 117 98 109Z", shade);
    p("M123 66 Q123 94 131 111 L138 110 L130 67Z", fold, ink);
    p("M144 59 L160 65 L151 94 L144 88Z", fold, ink);
    p("M61 60 Q77 56 88 42 Q111 19 126 37 L145 60 L139 90 Q103 93 71 83Z", cloth, ink, 3);
    p("M63 61 Q83 55 94 42 L83 64 L124 38 L141 57 Q119 48 86 72Z", edge);
    p("M64 63 L82 81 L90 49 L92 79 L139 65 L138 88 Q100 90 72 82Z", fold);
    p("M66 62 L73 80 Q103 88 136 87 L141 60 M70 61 L76 75 Q102 82 133 82 L137 59", null, gold, 2.3);
    for (let i = 0; i < 8; i++) {
      const x = 76 + i * 8,
        y = 82 + 7 * Math.sin(i * 0.25);
      p("M" + x + " " + y + "l-3 6 5 1Z", gold, fold, 1);
    }
    p("M83 60 L99 45 L121 45 L128 73 L103 81 L89 76Z", cloth);
    p("M86 61 L105 44 L127 62 L107 81Z", light, ink, 2);
    c.font = "italic 900 26px sans-serif";
    c.textAlign = "center";
    c.fillStyle = ink;
    c.fillText(String(number), 106, 72);
    jockey(p, cloth, edge, fold);
  });
  const arm = paint(34, 18, (p) => {
    // 肩の回転軸 (25, 9) から先だけを独立して動かす。
    p("M4 6L21 5L24 12L7 12Z", "#687c92", ink, 2);
    p("M6 7H19", null, light, 1.6);
    p("M3 4L8 4L9 13L4 14Z", gold, ink);
    p("M25 2A7 7 0 1 1 24.99 2Z", cloth, ink, 2);
    p("M19 10Q25 15 31 10Q25 20 19 10Z", fold);
    p("M21 7Q24 2 29 6", null, edge, 2);
    p("M25 6A3 3 0 1 1 24.99 6Z", gold, ink, 1.6);
  });
  function drawNeck(p, fresh) {
    p(
      "M6 68 Q24 70 37 52 C44 43 48 29 59 21 L55 9 Q64 6 67 16 Q79 10 88 18 L103 20 Q114 23 111 33 Q109 39 91 37 Q83 44 74 40 C70 52 66 75 48 90 Q31 104 6 96",
      fur,
      ink,
      3,
    );
    p("M4 87 C36 95 60 65 68 36 L89 34 L85 40 L73 39 C66 74 44 104 6 95Z", mid);
    p("M9 72 Q36 74 56 36 Q50 71 29 81Z M60 26 L60 19 Q78 10 89 21 L105 23 L109 27 Q82 19 60 26Z", sun);
    p("M47 90 Q63 69 71 39 L83 40 L73 41 Q66 78 47 90Z M58 12 L64 18 L61 20Z", shade);
    p("M88 23 Q108 20 110 28 L108 34 L91 36 L84 31Z", sun);
    if (fresh) {
      p("M98 26 Q102 22 106 27 L102 28Z M97 32 Q104 33 112 30 L110 33Z M68 23 Q75 20 81 24 Q74 35 68 23", ink);
      p("M73 24 L75 24", null, "white", 1.7);
    }
    p("M62 19 Q64 36 73 43 M68 34 L93 32 M92 20 L96 37", null, ink, 5.8);
    p("M62 19 Q64 36 73 43 M68 34 L93 32 M92 20 L96 37", null, cloth, 3.8);
    p("M65 34 L69 30 L73 34 L69 38Z M94 30 L97 32 L94 35 L91 32Z", gold, shade, 1);
    p("M9 64 Q28 86 24 99", null, fold, 7);
    p("M9 64 Q28 86 24 99", null, edge, 4);
    p("M14 75 L22 73 M18 85 L25 83 M21 94 L27 92", null, gold, 3);
    p("M63 23 Q50 18 43 37 L48 35 L36 48 L47 43 L42 53 L55 39Z", shade);
    p("M62 22 Q54 19 43 35", null, sun, 2);
  }
  const neck = paint(120, 126, (p) => drawNeck(p, true));
  const panting = paint(120, 126, (p) => drawNeck(p, false));
  // ゴールの寄りでだけ高解像度の顔を使う。疲労で首が下がっても線を見据える。
  let closeUp;
  function finishFace(p) {
    drawNeck(p, false);
    p("M67 21 Q76 27 82 22 C80 32 70 32 67 21Z", "#fffcdf", ink, 1.6);
    p("M74 24 Q80 25 81 23 C80 31 74 30 74 24Z", ink);
    p("M77 25L78 25", null, "white", 1.4);
    p("M66 17L78 21L81 19", null, ink, 2.2);
    p("M97 26 Q103 21 107 27 Q102 29 97 26Z", ink);
    p("M96 31 Q103 34 111 30 L109 34 Q101 37 96 31Z", ink);
    p("M99 32L108 32", null, "#fffbec", 1.2);
  }
  const jaw = paint(19, 18, (p) => {
    p("M1 3L17 1Q13 5 16 11Q15 17 8 16L2 11Z", fur, ink, 2);
    p("M1 3Q9 5 17 1L16 11L6 12Z", ink);
    p("M5 10Q10 7 15 11L10 13Z", "#f88474");
  });
  const sweat = paint(16, 22, (p) => {
    p("M8 1C7 5 2 9 2 14A6 6 0 0 0 14 14C14 10 10 6 8 1Z", "#61e5ff", "#163866", 2.2);
    p("M3 14Q9 19 13 11Q14 19 8 19Q4 19 3 14Z", "#168bd8");
    p("M6 10L5 13", null, "#fff", 2.6);
  });
  const puff = paint(25, 18, (p) => {
    p("M1 2Q15 0 23 9Q14 4 1 6Z M2 9Q14 10 16 17Q10 12 1 13Z", "#fff6da", "#9d4938", 1.2);
  });

  // 顔と首にだけ疲れを反映する。息を吐くと口が開き、まぶたが重くなる。
  function expression(c, tired, breath) {
    const lid = tired * (0.8 + breath * 0.2);
    const air = tired * (0.5 + breath * 0.5);
    c.save();
    c.translate(-6, -82);
    c.fillStyle = c.strokeStyle = ink;
    c.beginPath();
    c.moveTo(68, 23 + 3 * lid);
    c.quadraticCurveTo(75, 20 + 9 * lid, 81, 24 + lid);
    c.quadraticCurveTo(74, 35 - 5 * lid, 68, 23 + 3 * lid);
    c.fill();
    c.lineWidth = 2.3 * lid;
    c.stroke();
    c.beginPath();
    c.moveTo(68, 21);
    c.quadraticCurveTo(74, 22, 79, 18);
    c.lineWidth = 2.4 * tired;
    c.stroke();
    if (lid < 0.8) {
      c.beginPath();
      c.moveTo(73, 24 + 4 * lid);
      c.lineTo(75, 24 + 4 * lid);
      c.strokeStyle = "white";
      c.lineWidth = 1.7 * (1 - lid);
      c.stroke();
    }
    c.beginPath();
    c.ellipse(102, 26, 4 + air, 1.5 + air, 0.22, 0, TAU);
    c.fill();
    c.drawImage(jaw, 95, 30, 19, 4 + 12 * air);
    const opacity = c.globalAlpha;
    if (tired > 0.5) {
      c.globalAlpha = opacity * (2 * tired - 1) * breath;
      c.drawImage(puff, 114 + 6 * breath, 30, 25, 18);
    }
    c.restore();
  }

  function perspire(c, tired, t, atNose) {
    c.save();
    c.translate(-6, -82);
    const opacity = c.globalAlpha;
    // 一粒は首を伝い、残りは走る向きと逆に飛ぶ。遠景の透明度を引き継ぐ。
    const trail = (t * 0.92 + index * 0.39) % 1;
    c.globalAlpha = opacity * Math.min(1, 2 * tired, 10 * trail, 10 * (1 - trail));
    const size = atNose ? 0.54 : 1;
    c.drawImage(sweat, 46 - 13 * trail, 39 + 18 * trail, 14 * size, 19 * size);
    for (let i = 0; i < 2; i++) {
      const age = (t * 1.5 + index * 0.28 + i * 0.5) % 1;
      const amount = Math.max(0, 2 * tired - i * 0.95);
      if (!amount) continue;
      c.save();
      c.globalAlpha = opacity * Math.min(1, amount) * Math.sin(age * Math.PI);
      c.translate(49 - 41 * age, 20 - 50 * age * (1 - age) + i * 14);
      c.rotate(2.15 - 1.25 * age);
      c.scale(size, size);
      c.drawImage(sweat, -7, -10, 14, 20);
      c.restore();
    }
    c.restore();
  }

  function leg(c, phase, front, near, rise, pitch, motion) {
    const path = front ? frontPath : hindPath;
    const frame = (phase - Math.floor(phase)) * 12;
    const anchor = front ? 151 : 69;
    const x = anchor + (near ? 1 : -2);
    const y = (front ? 83 : 80) + rise + (anchor - 110) * pitch;
    const ankleX =
      anchor + (front ? 0 : -2) + (near ? 7 : -10) * (1 - motion) + motion * interpolate(path, frame, 0);
    const ankleY = 174 - motion * interpolate(path, frame, 1);
    const fold = (front ? 0.05 : 0.32) * (1 - motion) + interpolate(path, frame, 2) * motion;
    const angle = motion * interpolate(path, frame, 3);
    const side = front ? -1 : 1;
    const upper = front ? 18 + motion * 8 : 25 + motion * 4;
    const reach = Math.hypot(ankleX - x, ankleY - y);
    const lower = 77 - Math.max(0, upper + 77 - reach) * fold;
    const [elbowX, elbowY] = joint(x, y, ankleX, ankleY, upper, lower, side);
    const [kneeX, kneeY] = joint(elbowX, elbowY, ankleX, ankleY, 40, 37, -side);

    // 足裏は蹴り出しで爪先から離れ、着地直前に水平へ。
    c.save();
    c.translate(ankleX, ankleY);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-3, 0);
    c.quadraticCurveTo(-3, 6, 0, 9);
    c.bezierCurveTo(0, 14, 2, 14, 13, 13);
    c.quadraticCurveTo(21, 11, 10, 7);
    c.lineTo(3, -1);
    c.closePath();
    c.fillStyle = near ? mid : shade;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 2.6;
    c.stroke();
    c.beginPath();
    c.moveTo(2, 12);
    c.lineTo(14, 11);
    c.lineWidth = 3;
    c.stroke();
    c.restore();

    function link(ax, ay, bx, by, base, tip) {
      const dx = bx - ax,
        dy = by - ay,
        len = Math.hypot(dx, dy);
      const nx = dy / len,
        ny = -dx / len;
      const mx = (ax + bx) / 2,
        my = (ay + by) / 2;
      c.beginPath();
      c.moveTo(ax - nx * base, ay - ny * base);
      c.quadraticCurveTo(mx - nx * (base - 0.8), my - ny * (base - 0.8), bx - nx * tip, by - ny * tip);
      c.quadraticCurveTo(bx - ny * tip * 1.7, by + nx * tip * 1.7, bx + nx * tip, by + ny * tip);
      c.quadraticCurveTo(mx + nx * tip, my + ny * tip, ax + nx * base, ay + ny * base);
      c.quadraticCurveTo(ax + ny * base * 1.7, ay - nx * base * 1.7, ax - nx * base, ay - ny * base);
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = near ? mid : shade;
      c.fill();
      if (near) {
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(bx, by);
        c.quadraticCurveTo(mx + nx * tip, my + ny * tip, ax + nx * base, ay + ny * base);
        c.fillStyle = fur;
        c.fill();
      }
    }
    link(kneeX, kneeY, ankleX, ankleY, 4, 3);
    link(elbowX, elbowY, kneeX, kneeY, 6.6, 4.5);
    link(x, y, elbowX, elbowY, front ? 10 : 13, 7);
    // 関節で線が分かれないように毛並みを重ねる。
    c.beginPath();
    c.arc(kneeX, kneeY, 4.7, 0, TAU);
    c.moveTo(elbowX + 7.1, elbowY);
    c.arc(elbowX, elbowY, 7.1, 0, TAU);
    c.fillStyle = near ? mid : shade;
    c.fill();
    if (near) {
      c.beginPath();
      c.arc(x, y, front ? 10.5 : 13.5, 0, TAU);
      c.fillStyle = fur;
      c.fill();
      c.beginPath();
      c.moveTo(elbowX + 5, elbowY);
      c.quadraticCurveTo((x + elbowX) * 0.5 + 6, (y + elbowY) * 0.5, x + 8, y);
      c.lineTo(x + 1, y);
      c.lineTo(elbowX + 1, elbowY);
      c.fillStyle = fur;
      c.fill();
      c.beginPath();
      c.arc(x, y, front ? 9 : 12, -1.7, -0.5);
      c.moveTo(kneeX + 2, kneeY);
      c.lineTo(kneeX + 2 + (ankleX - kneeX) * 0.64, kneeY + (ankleY - kneeY) * 0.64);
      c.strokeStyle = sun;
      c.lineWidth = 1.5;
      c.stroke();
    }
  }

  return (c, x, ground, scale, meters, speed, t, boost, voice, stamina = 100, atNose = false) => {
    const phase = meters / STRIDE + index * 0.28;
    const motion = Math.min(1, speed / 13);
    const a = phase * TAU;
    const rise =
      motion * (3.3 * Math.cos(2 * a - 1.32) + 2.4 * Math.cos(a - 2.01)) +
      (1 - motion) * Math.sin(t * 3 + index) * 1.1;
    const pitch = 0.076 * motion * Math.sin(a - 2.14);
    const spent = Math.min(1, Math.max(0, (80 - stamina) / 75));
    const tired = spent * spent * (3 - 2 * spent);
    const breath = tired ? 0.5 + 0.5 * Math.sin(11 * t + 2 * index) : 0;
    const lift = -pitch + 0.065 * motion * Math.sin(a + 0.9) + (boost ? 0.055 : 0) - voice * 0.09;
    const nod = lift + tired * (0.18 + 0.1 * breath);
    // 首を下げた分だけ引き、着差を示す鼻先 (106, -51) の水平位置を保つ。
    const cos = Math.cos(nod),
      sin = Math.sin(nod);
    let reach = 1;
    if (tired) {
      // 胴の傾き pitch で縦の変位も画面上の横位置に影響する。
      const noseX = 106 * Math.cos(lift + pitch) + 51 * Math.sin(lift + pitch);
      const loweredY = 106 * sin - 51 * cos;
      reach = (noseX + loweredY * Math.sin(pitch)) / ((106 * cos + 51 * sin) * Math.cos(pitch));
    }
    c.save();
    c.translate(x, ground);
    c.scale(scale, scale);
    // 写真判定では足元の代わりに鼻先を固定。首振りや疲労で着差が逆転して見えないようにする。
    if (atNose) {
      // アップでは輪郭線の先端まで含める。
      const dx = 30 + reach * (107 * cos + 54 * sin);
      const dy = -3 + 107 * sin - 54 * cos;
      c.translate(
        18 - dx * Math.cos(pitch) + dy * Math.sin(pitch),
        103 - rise - dx * Math.sin(pitch) - dy * Math.cos(pitch),
      );
    }
    c.translate(-128, -188);
    c.lineCap = c.lineJoin = "round";
    // 蹴り出しを後脚から前脚へ、左右で少しずつずらす。
    leg(c, phase + 0.885, false, false, rise, pitch, motion);
    leg(c, phase + 0.465, true, false, rise, pitch, motion);
    c.save();
    c.translate(110, 85 + rise);
    c.rotate(pitch);
    c.translate(-110, -85);
    const swish = 9 * Math.sin(a - 0.5) * motion;
    const tail = 85 + swish + (1 - motion) * 13;
    c.beginPath();
    c.moveTo(58, 66);
    c.bezierCurveTo(40, 60, 34, 86 + swish, 7, tail);
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = mid;
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.moveTo(12, tail);
    c.quadraticCurveTo(3, tail - 7, -6, tail + 2);
    c.quadraticCurveTo(6, tail + 6, 12, tail);
    c.fillStyle = shade;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.5;
    c.stroke();
    c.drawImage(body, 0, 0, 184, 130);
    c.save();
    c.translate(140, 82);
    if (tired) c.scale(reach, 1);
    c.rotate(nod);
    if (atNose) closeUp ??= paint(120, 126, finishFace, 6);
    c.drawImage(atNose ? closeUp : tired ? panting : neck, -6, -82, 120, 126);
    if (tired) {
      if (!atNose) expression(c, tired, breath);
      perspire(c, tired, t, atNose);
    }
    c.beginPath();
    c.moveTo(63, -48);
    // 首を振っても手綱の根元は騎手の固定具 (120, 36) から離さない。
    c.quadraticCurveTo(
      26,
      -35 + 9 * Math.sin(t * 12),
      (-20 / reach) * cos - 46 * sin,
      (20 / reach) * sin - 46 * cos,
    );
    c.strokeStyle = fold;
    c.lineWidth = 2;
    c.stroke();
    // 鼻革に結んだ房が、走るほど後ろへなびく。
    const flutter = Math.sin(19 * t) * 4;
    const end = 52 - motion * 22;
    c.beginPath();
    c.moveTo(63, -47);
    c.quadraticCurveTo(55, -38, end, -34 + flutter);
    c.strokeStyle = cloth;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.moveTo(end, -34 + flutter);
    c.lineTo(end - 11, -29 + flutter);
    c.lineTo(end - 8, -39 + flutter);
    c.closePath();
    c.fillStyle = cloth;
    c.fill();
    c.beginPath();
    c.arc(end, -34 + flutter, 2, 0, TAU);
    c.fillStyle = gold;
    c.fill();
    c.restore();
    // 加速時はサーボが往復し、しなる先端だけが腕より遅れてついてくる。
    const stroke = t * 17 + index;
    const angle = 0.12 + (boost ? 0.67 * Math.sin(stroke) : 0.07 * motion * Math.sin(a - 0.6));
    const tip = boost ? 22 * Math.sin(stroke - 1.1) : 3 * motion * Math.sin(a - 1.4) - 11;
    c.save();
    c.translate(103, 26);
    const gripX = -20 * Math.cos(angle);
    const gripY = -20 * Math.sin(angle);
    c.beginPath();
    c.moveTo(gripX, gripY);
    c.quadraticCurveTo(1.9 * gripX, 1.9 * gripY, -64 + tip * tip * 0.02, -tip);
    c.lineWidth = 3;
    c.strokeStyle = ink;
    c.stroke();
    c.lineWidth = 1.4;
    c.strokeStyle = boost ? light : gold;
    c.stroke();
    c.rotate(angle);
    c.drawImage(arm, -25, -9, 34, 18);
    c.restore();
    if (voice > 0) {
      c.globalAlpha *= voice;
      c.beginPath();
      for (let i = 0; i < 2; i++) {
        const radius = 7 + 7 * i + (1 - voice) * 12;
        c.moveTo(129 + radius * Math.cos(0.6), 25 - radius * Math.sin(0.6));
        c.arc(129, 25, radius, -0.6, 0.6);
      }
      c.strokeStyle = fold;
      c.lineWidth = 4.5;
      c.stroke();
      c.strokeStyle = light;
      c.lineWidth = 2.5;
      c.stroke();
    }
    c.restore();
    leg(c, phase, false, true, rise, pitch, motion);
    leg(c, phase + 0.58, true, true, rise, pitch, motion);
    c.restore();
  };
}
