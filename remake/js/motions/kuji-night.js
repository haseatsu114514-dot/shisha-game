// ガラスの抽選器の奥に見える夜景。横幅700の座標で、初回と縦横比が変わった時だけ描く。
export function paintNight(ctx, h) {
  ctx.save();
  // 画面の高さを変えても窓の明かりや星の配置が飛ばないようにする。
  let seed = 251;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const grad = (g, colors) => {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  };
  const across = (a, b, ...colors) => grad(ctx.createLinearGradient(a, 0, b, 0), colors);
  const down = (a, b, ...colors) => grad(ctx.createLinearGradient(0, a, 0, b), colors);
  function box(x, y, w, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, height);
  }
  function line(path, fill, stroke, width = 1) {
    const p = new Path2D(path);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(p); }
  }
  function oval(x, y, rx, ry, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function glow(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = grad(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), [color + "dd", color + "66", color + "18", color + "00"]);
    box(-1, -1, 2, 2, g);
    ctx.restore();
  }

  // 宵の空と星。抽選器の向こうにだけ、青緑の光を置く。
  const floor = Math.min(h * .8, h * .444 + 296);
  box(0, 0, 700, h, down(0, floor, "#030523", "#08123f", "#122d64", "#187f9e", "#a05a70"));
  glow(345, floor * .62, 540, floor * .72, "#09b5ce");
  ctx.save();
  ctx.translate(350, floor * .53);
  ctx.rotate(-.46);
  ctx.globalAlpha = .28;
  for (let i = 0; i < 30; i++) {
    glow(rand() * 1000 - 500, rand() * 145 - 80, 48 + rand() * 140, rand() * 52, "#8297ff");
  }
  ctx.restore();
  for (let i = 0; i < 530; i++) {
    const x = rand() * 700, y = rand() * floor, r = .28 + rand() ** 3 * 1.7;
    const color = i % 3 ? "#b5f9ffb8" : "#ffe299ce";
    if (i % 15 === 0) {
      glow(x, y, 16, 16, i % 2 ? "#59d7ff" : "#ffc683");
      oval(x, y, 1, 9, color);
      oval(x, y, 6, .8, color);
    }
    oval(x, y, r, r, color);
  }

  // 灯りがともった街の屋根。遠景から順に重ね、窓を少しずつ大きく。
  for (let layer = 0; layer < 3; layer++) {
    const wall = ["#23507a", "#162953", "#0a112f"][layer], light = ["#e1bc8a", "#ffbe66", "#fff3b2"][layer];
    for (let x = -20; x < 740;) {
      const w = 22 + 12 * layer + 32 * rand(), y = floor - (290 - layer * 109) * (.35 + rand());
      const tower = rand() < .16, r = tower ? 10 : w * .47;
      ctx.save();
      ctx.translate(x, y);
      box(-w / 2, 0, w + 4, floor - y, down(0, 164, wall, "#0d284b"));
      if (tower) box(-8, -88, 16, 90, wall);
      ctx.translate(0, tower ? -86 : 0);
      ctx.save();
      ctx.scale(r, r);
      line("M-1 0 Q-1 -.42 -.62 -.63 Q0 -.95 0 -1.28 Q0 -.95 .62 -.63 Q1 -.42 1 0Z",
        across(-1, 1, wall, "#4d6384", wall, wall), "#ffcf8c9a", .035);
      box(-.025, -1.55, .05, .55, light);
      ctx.restore();
      box(-r - 2, 0, 2 * r + 4, 2, "#d39d7066");
      for (let j = -1; j <= 1; j++) {
        if (rand() < .37) continue;
        const a = j * r * .55, b = 8 + layer * 3;
        box(a - 1 - layer, b, 2 + 2 * layer, b * .74, light);
        glow(a, b * 1.3, b, b * 1.6, "#ffb258");
      }
      ctx.restore();
      x += w * .72;
    }
    const mist = ["#3573a7", "#274770", "#17254a"][layer];
    box(0, floor - 510, 700, 510, down(floor - 500, floor, mist + "00", mist + (layer === 2 ? "2e" : "bf")));
  }

  // 青い石の床に対岸の灯が映り込む。金の見切りと、手前に向かって広がる目地。
  box(0, floor - 22, 700, h, down(floor - 22, h, "#143652", "#101b3d", "#04051c"));
  for (const x of [33, 125, 251, 330, 503, 619, 667]) {
    const length = 45 + rand() * 180;
    glow(x, floor, 26, length, "#fa9d51");
    for (let i = 0; i < 52; i++) box(x - 15 + rand() * 20, floor + length * rand() ** 2, rand() * 19, 1.5, "#ffd59238");
  }
  const gold = across(0, 700, "#5a3e38", "#ffdb94", "#cf8638", "#844727", "#fff1bb", "#765141");
  box(0, floor - 18, 700, 4, gold);
  for (let i = -5; i <= 5; i++) line(`M${350 + i * 85} ${floor} L${350 + i * 345} ${h}`, null, "#93bfff1f", 2);
  glow(350, floor + 80, 430, 270, "#0e80a6");
  glow(350, floor + 112, 462, 115, "#060c24");
  for (let i = 0; i < 156; i++) {
    const x = rand() * 700, y = floor + (h - floor) * rand(), r = .3 + rand() ** 4 * 5;
    oval(x, y, r, r, i % 3 ? "#b5f9ff40" : "#f7c87165");
  }

  // 尖頭アーチの縁に金の透かし細工を重ねる。
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(side === 1 ? 0 : 700, 0);
    ctx.scale(side, Math.min(1, h / 1460));
    const arch = "M-25 530 Q55 437 24 325 Q88 280 94 207 Q166 198 193 121 Q289 113 350 41";
    const border = down(0, 420, "#9d704e", "#ffdb85", "#634025", "#f4b559", "#ffdf91", "#522b1d");
    line(arch + "V-2H-25Z", across(0, 342, "#080a27", "#17254a", "#061630"));
    line(arch, null, border, 18);
    line(arch, null, "#432121", 12);
    line(arch, null, border, 5);
    for (const [x, y] of [[24, 325], [94, 207], [193, 121], [350, 41]]) {
      ctx.save();
      ctx.translate(x, y);
      line("M0 -25L13 0L0 25L-13 0Z", border, "#4b2a19", 2);
      line("M0 -15L7 0L0 15L-7 0Z", down(-15, 15, "#b5fff3", "#0098ab", "#052a54"));
      ctx.restore();
    }
    ctx.translate(-13, -22);
    line(arch, null, "#d399468f", 2);
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 5 - row; i++) {
        ctx.save();
        ctx.translate(38 + i * 45, 46 + row * 45);
        for (let j = 0; j < 2; j++) {
          line("M-15 -15H15V15H-15Z", null, "#df9f544f", 2);
          ctx.rotate(Math.PI / 4);
        }
        oval(0, 0, 3, 3, "#70dcd898");
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 左右で異なる高さの吊り灯。ガラス、透かし彫りの笠、真鍮の鎖。
  function lantern(x, y, scale, teal) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const brass = across(-38, 38, "#411a10", "#eca546", "#fffbb3", "#935322", "#ffe292", "#713920", "#ffcf68");
    const flame = teal ? "#4cffe4" : "#ff9c38";
    glow(0, 0, 170, 230, flame);
    for (let i = -106; i > -y / scale - 14; i -= 14) {
      line(`M0 ${i}q-6 -6 0 -16q6 10 0 16Z`, "#221827", "#e9ad52", 1.8);
    }
    const glass = grad(ctx.createRadialGradient(0, 0, 0, 0, 0, 55), ["#fff", "#fffdce", flame, teal ? "#007779" : "#bf4319"]);
    line("M-29 -44L-37 0L-29 44H29L37 0L29 -44Z", glass, brass, 5);
    line("M-17 -44L-24 0L-17 44M17 -44L24 0L17 44", null, "#a35f33", 2);
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.scale(1, d);
      line("M-33 43Q-34 58 -14 69L0 98L14 69Q34 58 33 43Z", brass, "#5e351c", 2);
      for (let j = -2; j <= 2; j++) oval(j * 10, 56, 2.8, 6, "#382125");
      for (const [w, top] of [[40, 39], [18, 68], [9, 84]]) {
        box(-w, top, w * 2, 8, brass);
        box(-w, top, w * 2, 2, "#ffe695");
      }
      oval(0, 99, 6, 9, flame);
      ctx.restore();
    }
    glow(0, 0, 85, 105, flame);
    line("M-18 -40L19 0L-18 40M18 -40L-19 0L18 40", null, "#84351b7a", 2);
    line("M0 -35Q3 -3 19 0Q3 3 0 35Q-3 3 -19 0Q-3 -3 0 -35", "#ffffe0");
    ctx.restore();
  }
  lantern(56, h * .244, 1.03, false);
  lantern(646, h * .193, .89, true);
  ctx.restore();
}
