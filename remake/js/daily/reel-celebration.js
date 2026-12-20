// 当選後の背景のみ。秒数と粒の番号から直接位置を求め、抽選乱数にもフレームレートにも依存しない。
const TAU = 2 * Math.PI;
const fract = n => n - Math.floor(n);
const phase = i => fract(i * .618033989);

function glow(ctx, x, y, r, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function star(ctx, x, y, size) {
  ctx.fillStyle = "#fffdeb";
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size * .72, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size * .72, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.fill();
}

// BIG。端から順に開く金の枝垂れ花火。放射方向には減速し、重力で先端から垂れる。
const BLOOMS = [
  [60, .29, -.15, 263], [568, .62, 0, 282], [473, .1, .24, 220],
  [130, .8, .53, 214], [580, .31, .86, 241], [233, .13, 1.21, 305],
  [24, .54, 1.44, 206], [536, .77, 1.65, 262],
];
function fireworks(ctx, h, time) {
  ctx.lineCap = "round";
  for (const [cx, row, start, radius] of BLOOMS) {
    const t = time - start;
    if (t < 0 || t > 1.36) continue;
    const cy = row * h;
    ctx.globalAlpha = Math.min(1, 1.36 - t);
    glow(ctx, cx, cy, radius, "#ff6a0c88");
    glow(ctx, cx, cy, 130 / (1 + 7 * t), "#ffdc9a");
    const s = 1 - Math.exp(-3.5 * t);
    for (let i = 0; i < 56; i++) {
      const a = (i + phase(i) * .6) * TAU / 56 + row;
      const r = radius * (.35 + .75 * phase(i * 7 + 5));
      const dx = r * Math.cos(a), dy = r * Math.sin(a);
      const x = cx + dx * s, y = cy + dy * s + 130 * t * t;
      const tail = Math.max(0, t - .2 - .17 * phase(i * 3));
      const back = 1 - Math.exp(-3.5 * tail);
      const mid = (t + tail) / 2;
      const control = 2 * (1 - Math.exp(-3.5 * mid)) - (back + s) / 2;
      ctx.globalAlpha = Math.min(1, (1.36 - t) * (1.2 + phase(i) * 2));
      ctx.beginPath();
      ctx.moveTo(cx + dx * back, cy + dy * back + 130 * tail * tail);
      ctx.quadraticCurveTo(cx + dx * control, cy + dy * control + 130 * tail * t, x, y);
      ctx.strokeStyle = "#ff892326";
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = i % 3 ? "#ffcd45ba" : "#ff804e";
      ctx.lineWidth = i % 3 ? 2 : 3.5;
      ctx.stroke();
      ctx.fillStyle = "#fff7b4";
      ctx.fillRect(x - 2, y - 2, 4.2, 4.2);
      if (i % 7 === 1) {
        glow(ctx, x, y, 21, "#ffac2e99");
        star(ctx, x, y, 12 + 6 * Math.sin(i + 10 * t));
      }
    }
  }
}

// REG。水面の光が広がるように三本ずつずらす。
function waves(ctx, h, time) {
  const colors = ["#398cff", "#00ffd5", "#8afaff"];
  for (let i = 0; i < 6; i++) {
    const color = colors[i % 3];
    const y = h * (.04 + .17 * i) + 70 * Math.sin(time * 2 + i);
    const fade = ctx.createLinearGradient(0, y - 140, 0, y + 190);
    fade.addColorStop(0, color + "00");
    fade.addColorStop(.55, color + "66");
    fade.addColorStop(1, color + "00");
    ctx.fillStyle = fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = .78 / (1 + k);
      ctx.beginPath();
      for (let x = 0; x <= 640; x += 8) {
        const a = x / 138 + i * 1.5 + time * 1.9 + k * .17;
        ctx.lineTo(x, y + 82 * Math.sin(a) + 20 * Math.cos(a * 2.2 - time) + k * 8);
      }
      ctx.stroke();
      if (k === 0) {
        ctx.lineTo(640, y + 190);
        ctx.lineTo(0, y + 190);
        ctx.fill();
      }
    }
  }
}

// フリーズ。光のカーテンは流れの速さと奥行きの違う三層。
function aurora(ctx, h, time) {
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(0, h * (.23 + i * .33));
    ctx.transform(1, -.25, -.15, 1, 0, 0);
    const light = ctx.createLinearGradient(0, 0, 640, 0);
    light.addColorStop(0, "#ff45d7");
    light.addColorStop(.3, "#9362ff");
    light.addColorStop(.65, "#28eeff");
    light.addColorStop(1, "#4cffa9");
    ctx.strokeStyle = light;
    for (let k = 0; k < 18; k++) {
      ctx.globalAlpha = .6 * (1 - k / 18) ** 3;
      ctx.lineWidth = 4 + k * 2;
      ctx.beginPath();
      for (let x = -80; x <= 740; x += 10) {
        const a = x / 110 + i * 3 + time * (1 + i * .5) + k / 40;
        ctx.lineTo(x, 148 * Math.sin(a) + 39 * Math.sin(a * 2.5 + time) - k * (6 + k));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function crystals(ctx, h, time, freeze) {
  for (let i = 0; i < (freeze ? 66 : 28); i++) {
    const depth = phase(i * 9 + 6);
    const size = 8 + 33 * depth ** 3;
    const t = fract(i * .293 + time * (.13 + .14 * depth));
    const x = 640 * phase(i) + 48 * Math.cos(i + time * 2);
    const y = (1 - t) * (h + 200) - 100;
    const hue = freeze ? (125 + 280 * phase(i * 7) + time * 49) % 360 : 182 + 25 * depth;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(freeze ? i + time * 1.1 : .24 * Math.sin(i + time * 2));
    ctx.scale(size * (.4 + .6 * Math.abs(Math.cos(i + time * 3))), size);
    const tip = freeze ? -2.2 : -1.35;
    ctx.globalAlpha = .6 + depth * .4;
    ctx.beginPath();
    ctx.moveTo(0, tip);
    ctx.lineTo(.87, 0);
    ctx.lineTo(0, 1.35);
    ctx.lineTo(-.87, 0);
    ctx.closePath();
    ctx.lineWidth = 1.5 / size;
    ctx.strokeStyle = "#c4ffff";
    ctx.fillStyle = `hsl(${hue} 98% 54% / .45)`;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, tip);
    ctx.lineTo(-.87, 0);
    ctx.lineTo(0, .24);
    ctx.lineTo(.87, 0);
    ctx.lineTo(0, 1.35);
    ctx.fillStyle = `hsl(${freeze ? hue + 65 : hue} 100% 84%)`;
    ctx.fill();
    ctx.restore();
    if (i % 4 === 0) star(ctx, x, y, 8 + depth * 14);
  }
}

function meteors(ctx, h, time) {
  for (let i = 0; i < 15; i++) {
    const t = fract(i * .27 + time * (.55 + .37 * phase(i)));
    const x = 880 - 1160 * t, y = h * (phase(i * 3) - .3) + 860 * t;
    const trail = ctx.createLinearGradient(x, y, x + 240, y - 178);
    trail.addColorStop(0, "#ffffff");
    trail.addColorStop(.2, i % 2 ? "#ffbaf7" : "#74fdff");
    trail.addColorStop(1, i % 2 ? "#ffbaf700" : "#74fdff00");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 4);
    ctx.lineTo(x + 240, y - 178);
    ctx.lineTo(x + 3, y + 4);
    ctx.fill();
    star(ctx, x, y, 19);
  }
}

export function startCelebration(cut, bonus) {
  const canvas = document.createElement("canvas");
  canvas.className = "rc-celebration";
  canvas.setAttribute("aria-hidden", "true");
  // 花火などの座標は幅640のまま、描画面だけを表示先の実画素数に合わせる。
  const h = Math.min(1600, cut.clientHeight || 1280);
  canvas.width = Math.min(640, Math.ceil(cut.getBoundingClientRect().width * devicePixelRatio) || 640);
  canvas.height = Math.round(h * canvas.width / 640);
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  ctx.scale(canvas.width / 640, canvas.height / h);
  cut.append(canvas);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  let frame;
  function paint(now) {
    if (!canvas.isConnected) return;
    const time = still ? .72 : (now - start) / 1000;
    ctx.clearRect(0, 0, 640, h);
    ctx.globalCompositeOperation = "lighter";
    if (bonus === "big") fireworks(ctx, h, time);
    else {
      const freeze = bonus === "freeze";
      if (freeze) aurora(ctx, h, time);
      else waves(ctx, h, time);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      crystals(ctx, h, time, freeze);
      if (freeze) meteors(ctx, h, time);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 110; i++) {
      const x = 640 * phase(i * i + 53);
      const y = h * fract(i * .089 - time * (.06 + .1 * phase(i * 3)));
      const size = 2 + 12 * phase(i * 5) * (.5 + .5 * Math.sin(i + 5 * time));
      if (size > 7) glow(ctx, x, y, size * 2.5, bonus === "big" ? "#ff982780" : "#79ceff80");
      star(ctx, x, y, size);
    }
    if (!still) frame = requestAnimationFrame(paint);
  }
  paint(start);
  return () => { cancelAnimationFrame(frame); canvas.remove(); };
}
