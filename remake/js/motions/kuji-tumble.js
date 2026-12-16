// 抽選器のガラス越しに見える飾り玉。抽選結果・残り個数とは独立で、ゲームの乱数は使わない。
const R = 22, WALL = 205 - R, HZ = 210;
const GLASS = [
  ["#ffffff", "#f1f3ff", "#adbcdc", "#34406a", "#ffe6c2"], // 真珠
  ["#b8fcff", "#53b9ff", "#1052e5", "#090846", "#5ed9ff"], // 青
  ["#ffcc9a", "#ff5262", "#e2093e", "#52042f", "#ff9c4b"], // 紅
  ["#fffca2", "#ffda44", "#ef840a", "#7b2302", "#fff98a"], // 金
  ["#ffd9ff", "#e481ff", "#8330db", "#26054f", "#ff95ff"], // 紫
  ["#e8ffdc", "#69ffeb", "#009faf", "#002344", "#96ffbf"], // 翡翠
];

// 面光源の映り込みと、玉の反対側に集まった光。色ごとに初回だけ描いて共用する。
function pearl([white, light, color, shade, rim]) {
  const image = document.createElement("canvas");
  image.width = image.height = 112;
  const c = image.getContext("2d");
  c.translate(56, 56);
  c.scale(44, 44);
  function oval(x, y, w, h, tilt, fill) {
    c.beginPath();
    c.ellipse(x, y, w, h, tilt, 0, 2 * Math.PI);
    c.fillStyle = fill;
    c.fill();
  }
  const shadow = c.createRadialGradient(.04, .1, .8, .04, .1, 1.16);
  shadow.addColorStop(0, "#030522cc");
  shadow.addColorStop(1, "#03052200");
  oval(.04, .1, 1.16, 1.16, 0, shadow);
  const g = c.createRadialGradient(-.36, -.5, .04, 0, 0, 1);
  for (const [k, ink] of [[0, white], [.26, light], [.54, color], [.83, shade], [.92, color], [.975, rim], [1, shade]]) g.addColorStop(k, ink);
  oval(0, 0, 1, 1, 0, g);
  c.clip();
  const glow = c.createRadialGradient(.32, .71, 0, .32, .71, .68);
  glow.addColorStop(0, rim);
  glow.addColorStop(1, rim + "00");
  oval(0, 0, 1, 1, 0, glow);
  oval(-.1, -.47, .74, .41, -.24, "#ffffff24");
  oval(-.39, -.55, .33, .135, -.6, "#fff");
  oval(.02, -.73, .078, .065, 0, "#fff");
  oval(.64, -.42, .065, .215, -.58, "#fff9");
  oval(.36, .71, .21, .046, -.48, "#fffd");
  return image;
}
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
