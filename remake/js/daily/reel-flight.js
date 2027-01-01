// フリーズ専用の短編。幅640の舞台を中心原点にして、街の上空 → 星のトンネル → 777 と切り替える。
const TAU = 2 * Math.PI;
const clamp = n => Math.max(0, Math.min(n, 1));
const ease = n => 1 - (1 - clamp(n)) ** 3;
// 横画面ではトングの先まで収まるように、舞台の高さも使って被写体の倍率を決める。
const subjectScale = h => Math.min(1, h / 825);

function shape(c, path, color, edge, width = 3) {
  c.fillStyle = color;
  c.fill(path);
  if (edge) {
    c.lineWidth = width;
    c.strokeStyle = edge;
    c.stroke(path);
  }
}
function circle(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function glow(c, x, y, r, color) {
  const fill = c.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, color);
  fill.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = fill;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// 通常のUIで先読みする2枚。フリーズ開始時にも確保して、起動音の間にデコードする。
let hero, sevens;
function image(src) {
  const art = new Image();
  art.src = new URL("../../" + src, import.meta.url).href;
  return art;
}
export function warmFlight() {
  hero ||= image("img/sprites/characters/pakki/chr_pakki_excited.webp");
  sevens ||= image("img/ui/pakki-slot/symbols-premium.webp");
}

function star(c, x, y, size, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - size);
  for (const [dx, dy] of [[1, -1], [4, 0], [1, 1], [0, 6], [-1, 1], [-4, 0], [-1, -1]]) {
    c.lineTo(x + dx * size / 6, y + dy * size / 6);
  }
  c.fill();
}

function mascot(c, t, x, y, scale, banking) {
  c.save();
  c.translate(x, y);
  c.rotate(banking);
  c.scale(scale, scale);
  glow(c, 0, 17, 228, "#ffb75cde");
  if (hero.naturalWidth) {
    // 立ち絵の足とマイクまで見せ、角炭の目を中心に加速する。
    c.drawImage(hero, -145, -238, 290, 388);
    star(c, -84, -41, 11 + 5 * Math.sin(14 * t), "#fff5a9");
    star(c, 45, 22, 7 + 4 * Math.cos(16 * t), "#ffffff");
  } else {
    star(c, 0, 0, 100, "#fffad7");
  }
  c.restore();
}

function skyline(c, h, t) {
  const sky = c.createLinearGradient(0, -h / 2, 0, h / 2);
  ["#0b0b32", "#2a2278", "#a33da1", "#ff866e"].forEach((color, i) => sky.addColorStop(i / 3, color));
  c.fillStyle = sky;
  c.fillRect(-320, -h / 2, 640, h);
  const fit = subjectScale(h);
  const moon = -h * .3 + t * 40, moonX = 100 + 38 * (1 - fit);
  glow(c, moonX, moon, 220 * fit, "#ffcd8399");
  c.save();
  c.translate(moonX, moon);
  c.scale(fit, fit);
  shape(c, new Path2D("M-34-85 A91 91 0 1 0 86 30 A84 84 0 0 1 -34-85Z"), "#ffebaf");
  c.restore();
  for (let i = 0; i < 115; i++) {
    const x = (i * 173) % 640 - 320, y = ((i * 237 + t * 55) % h) - h / 2;
    if (Math.hypot(x - moonX - 6, y - moon) < 104 * fit) continue;
    if (i % 8) circle(c, x, y, 1.7 + Math.sin(t * 5 + i), "#fffad1");
    else star(c, x, y, 8 + 4 * Math.sin(t * 8 + i), "#f9edff");
  }
  // 飛び立つ前の空を流れる星。
  for (let i = 0; i < 3; i++) {
    const x = 330 - (t - i * .2) * 940, y = -h * .48 + (320 - x) * .45 - i * 77;
    const trail = c.createLinearGradient(x, y, x + 192, y - 86);
    trail.addColorStop(0, "#ddfbff");
    trail.addColorStop(1, "#90cfff00");
    c.fillStyle = trail;
    c.beginPath();
    c.moveTo(x, y - 3);
    c.lineTo(x + 192, y - 86);
    c.lineTo(x, y + 3);
    c.fill();
    glow(c, x, y, 24, "#74c5ff");
    circle(c, x, y, 4, "#ffffff");
  }
  // 遠景と近景で異なる速度でカメラを上げる。
  for (let n = 0; n < 3; n++) {
    const w = 34 + n * 21;
    for (let i = 0; i * w < 655; i++) {
      const x = i * w - 335, y = h * (.13 + .12 * n) - (71 * i % 179) + t * t * (140 + n * 100);
      if (y > h / 2 + 70) continue;
      c.fillStyle = ["#602e8a", "#221545", "#100d26"][n];
      c.fillRect(x, y, w + 1, Math.max(0, h / 2 - y + 1));
      c.fillRect(x + 9, y - 15, w * .6, 16);
      if (!(i % 3)) {
        c.fillRect(x + 14, y - 70, 3, 62);
        circle(c, x + 15, y - 70, 3, "#ff5d69");
      }
      if (n === 1 && i === 2) {
        const post = 90 * (1 - fit);
        c.save();
        c.translate(x + 10, y - 32 - post);
        c.fillStyle = "#141739";
        c.fillRect(0, 16, 5, 10 + post);
        c.fillRect(-84, -17, 160, 35);
        c.font = '900 25px "Suien Gothic"';
        c.shadowColor = "#31d9fc";
        c.shadowBlur = 8;
        c.fillStyle = "#aafaff";
        c.fillText("C.STATION", -74, 10);
        c.restore();
      }
      for (let j = 0; j < 40; j++) {
        if ((j + i * 7) % 5 > 2) continue;
        c.fillStyle = ["#ffd993", "#75dcfb", "#ff89ac"][(i + j) % 3];
        c.fillRect(x + 5 + (j % 3) * w / 3, y + 4 + Math.floor(j / 3) * 15, w / 6, 7);
      }
    }
  }
  // 白熱する線を細く残し、街に散った火の粉を次のカットの星につなげる。
  const comet = p => [200 * Math.sin(p * 5 - 1) * (1 - p), h * (.54 - .60 * p)];
  for (let i = 44; i > 0; i--) {
    const [x, y] = comet(t - i / 85), f = 1 - i / 46;
    if (y > h / 2 + 60) continue;
    circle(c, x, y, 45 * f, "#ff832a73");
    circle(c, x, y, 23 * f, "#fff3bdbc");
    if (i % 3 === 0) star(c, x + 68 * Math.sin(i * 7), y, 14 * f, "#ffe570");
  }
  const [x, y] = comet(t);
  glow(c, x, y, 184, "#fff5c1");
  mascot(c, t, x, y, (.27 + t * .91) * fit, .33 * Math.cos(t * 5));
}

function winningSevens(c, t) {
  glow(c, 0, 0, 276, "#ffbd2799");
  for (let i = 0; i < 3; i++) {
    const p = ease((t - i * .125) * 5);
    if (!p) continue;
    c.save();
    c.translate((i - 1) * 202 * p, (1 - p) * -172);
    c.scale(p, p);
    if (sevens.naturalWidth) {
      // .sym-seven と同じ原画座標（1254角）。実ファイルの解像度に合わせる。
      const k = sevens.naturalWidth / 1254;
      c.drawImage(sevens, 73 * k, 241 * k, 508 * k, 287 * k, -103, -58, 206, 116);
    } else {
      shape(c, new Path2D("M-87-76H86V-41L17 88H-65L20-18H-87Z"), "#ff2031", "#ffdf50", 9);
    }
    star(c, 68, -46, 22 + 12 * Math.sin(t * 18 - i), "#fff");
    c.restore();
  }
}

// 星の輪が手前へ抜ける。奥ほど消失点の移動が大きく、トンネルがカーブする。
function flight(c, h, t) {
  const bend = 90 * Math.sin(t * 5) * clamp(1 - t);
  const sky = c.createRadialGradient(bend, 0, 0, 0, 0, h * .56);
  sky.addColorStop(0, "#ffefba"); sky.addColorStop(.24, "#c144bb");
  sky.addColorStop(.53, "#311388"); sky.addColorStop(1, "#070629");
  c.fillStyle = sky;
  c.fillRect(-320, -h / 2, 640, h);
  const spectrum = ["#ff7cb9", "#ffe788", "#7dffed", "#7dbdff", "#ddaaff", "#ffffff"];
  for (let i = 0; i < 96; i++) {
    const p = (t * (1.2 + i % 3 * .25) + i * .618) % 1;
    const r = 40 + p ** 3 * h * .66, angle = TAU * i / 96 + t * .45;
    const x = Math.sin(angle) * r + (1 - p) * bend, y = Math.cos(angle) * r;
    if (Math.abs(x) > 342 || Math.abs(y) > h / 2 + 20) continue;
    const color = spectrum[i % 6];
    if (i % 3 === 0) star(c, x, y, 6 + p * p * 23, color);
    else {
      c.strokeStyle = color;
      c.lineWidth = 1 + p * 4;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x * 1.38, y * 1.38);
      c.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = (t * .86 + i / 6) % 1, radius = 45 + p ** 3 * h * .57;
    c.lineWidth = 1 + p * p * 8;
    c.strokeStyle = spectrum[i] + "99";
    const spin = i + t * .39;
    for (let j = 0; j < 10; j++) {
      const a = spin + j * TAU / 10;
      c.beginPath();
      c.arc((1 - p) * bend, 0, radius, a, a + .46);
      c.stroke();
    }
  }
  if (t < 1.28) {
    const zoom = 1.18 + t * .4 + 2.5 * clamp((t - .95) / .33) ** 2;
    const fit = subjectScale(h);
    mascot(c, t, bend, -h * .06 + 100 * (1 - fit) + Math.sin(t * 6) * 44 * fit, zoom * fit, .24 * Math.sin(t * 6));
  } else winningSevens(c, t - 1.28);
}

export function startFlight(canvas) {
  warmFlight();
  const c = canvas.getContext("2d");
  if (!c || !canvas.clientWidth || !canvas.clientHeight) return () => {};
  const h = Math.round(640 * canvas.clientHeight / canvas.clientWidth);
  canvas.width = 640;
  canvas.height = h;
  c.translate(320, h / 2);
  c.lineJoin = "round";
  if (document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const still = () => {
      skyline(c, h, .85);
      c.save();
      c.translate(0, h * .34);
      const size = Math.min(.82, h / 630);
      c.scale(size, size);
      winningSevens(c, 1);
      c.restore();
    };
    still();
    for (const art of [hero, sevens]) if (!art.complete) art.addEventListener("load", still, { once: true });
    return () => { for (const art of [hero, sevens]) art.removeEventListener("load", still); };
  }
  const start = performance.now();
  let frame;
  function draw() {
    const t = (performance.now() - start) / 1000;
    if (t < 1.12) skyline(c, h, t / 1.12);
    else flight(c, h, t - 1.12);
    const white = Math.max(0, 1 - Math.abs(t - 1.12) * 8, 1 - Math.abs(t - 2.4) * 8, clamp((t - 3) / .2));
    if (white) {
      c.fillStyle = `rgba(255,248,222,${white * .68})`;
      c.fillRect(-320, -h / 2, 640, h);
    }
    if (t < 3.2 && canvas.isConnected) frame = requestAnimationFrame(draw);
  }
  draw();
  return () => cancelAnimationFrame(frame);
}
