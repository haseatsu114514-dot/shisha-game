// 抽選器のガラス越しに見える飾り玉。抽選結果・残り個数とは独立で、ゲームの乱数は使わない。
const R = 22, WALL = 205 - R, HZ = 210;
const GLASS = [
  ["#f2fcff", "#8fa4e0", "#dfefff"], // 真珠
  ["#3aa4ff", "#264dd3", "#65edff"], // 青
  ["#ff4576", "#b81362", "#ffbb88"], // 紅
  ["#ffdc41", "#f98027", "#fff7aa"], // 金
  ["#ca74ff", "#7135cf", "#ffabfd"], // 紫
  ["#42f3df", "#0085b4", "#99ffed"], // 翡翠
];

// 反射色と映り込みを重ね、転がっても光源は画面左上に固定する。
function paintPearl(image, [color, shadow, rim], scale) {
  image.width = image.height = 112 * scale;
  const c = image.getContext("2d");
  c.save();
  c.scale(scale, scale);
  c.translate(56, 56);
  function oval(x, y, w, h, tilt, fill) {
    c.beginPath();
    c.ellipse(x, y, w, h, tilt, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
  }
  const glass = c.createRadialGradient(-12, -19, 2, 0, 0, 44);
  ["#fffceb", color, shadow, "#211226", rim].forEach((ink, i) =>
    glass.addColorStop([0, .37, .78, .94, 1][i], ink));
  oval(0, 0, 44, 44, 0, glass);
  c.clip();
  oval(-8, -19, 31, 15, -.37, "#ffffff27");
  oval(-19, -21, 11, 6, -.64, "#fff");
  oval(2, -30, 4, 4, 0, "#fff");
  oval(12, 30, 13, 4, -.4, rim);
  oval(27, 18, 3, 3, 0, "#ffffea");
  c.restore();
  return image;
}
const pearl = colors => paintPearl(document.createElement("canvas"), colors, 1);
// 当選カットの大玉は小さい画像を拡大せず、同じ絵を5倍で描き直す。
export const drawPrizeGold = canvas => paintPearl(canvas, GLASS[3], 5);
let art;
// 胴の中と外で同じ反射を使う。黒地に銀輪のラストワンだけは専用の絵。
export function glassPearl(rank) {
  art ??= GLASS.map(pearl);
  return art[{ C: 0, B: 1, A: 2, S: 3 }[rank]];
}

export function createTumbler() {
  art ??= GLASS.map(pearl);
  const balls = [];
  const rows = ["1205", "40314", "20503214", "310520312", "405043"];
  for (const [row, colors] of rows.entries()) {
    for (let i = 0; i < colors.length; i++) {
      const x = (i * 2 - colors.length + 1) * R;
      balls.push({ x, y: 178 - 43 * row, vx: 0, vy: 0, image: art[colors[i]] });
    }
  }

  function step(angle, omega, dt) {
    const air = 1 - 1.25 * dt;
    for (const a of balls) {
      a.vx *= air;
      a.vy = a.vy * air + 4250 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
    }
    for (let i = 0; i < 3; i++) resolve(angle, omega);
  }

  function resolve(angle, omega) {
    // 同じ質量の玉どうし。小さな衝突は跳ね返さず、山に積もった後の震えを抑える。
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = 0; j < i; j++) {
        const b = balls[j], x = b.x - a.x, y = b.y - a.y, d2 = x * x + y * y;
        if (d2 >= 4 * R * R || !d2) continue;
        const d = Math.sqrt(d2), nx = x / d, ny = y / d, move = R - d / 2;
        a.x -= nx * move; a.y -= ny * move;
        b.x += nx * move; b.y += ny * move;
        const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (v <= 0) continue;
        const impulse = v * (v < 90 ? .5 : .8);
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
      }
    }
    // 八角胴の内壁は接点ごとに異なる速さで動く。角が玉をすくい、摩擦で回転方向に送る。
    for (let side = 0; side < 8; side++) {
      const th = angle + side * Math.PI / 4, nx = Math.cos(th), ny = Math.sin(th);
      for (const a of balls) {
        const depth = a.x * nx + a.y * ny - WALL;
        if (depth <= 0) continue;
        a.x -= nx * depth; a.y -= ny * depth;
        const v = (a.vx + omega * a.y) * nx + (a.vy - omega * a.x) * ny;
        if (v <= 0) continue;
        const impulse = v * (v < 90 ? 1 : 1.55);
        const slip = -a.vx * ny + a.vy * nx - omega * WALL;
        const drag = Math.max(-impulse * .14, Math.min(impulse * .14, slip * .12));
        a.vx -= impulse * nx - drag * ny;
        a.vy -= impulse * ny + drag * nx;
      }
    }
  }

  let prev;
  return (ctx, angle, dt = 0) => {
    if (prev == null) {
      for (let i = 0; i < 80; i++) step(angle, 0, 1 / HZ);
      prev = angle;
    }
    // コマ落ち時も壁を突き抜けないよう、角度を補間しながら小刻みに進める。
    const time = Math.min(dt, 75) / 1000, steps = Math.ceil(time * HZ);
    const delta = angle - prev, omega = time > 0 ? Math.max(-16, Math.min(16, delta / time)) : 0;
    for (let i = 1; i <= steps; i++) step(prev + delta * i / steps, omega, time / steps);
    prev = angle;
    for (const a of balls) ctx.drawImage(a.image, a.x - 28, a.y - 28, 56, 56);
  };
}
