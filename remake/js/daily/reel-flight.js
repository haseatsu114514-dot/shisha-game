// フリーズ専用の短編。幅640の舞台を中心原点にして、街の上空 → 星のトンネル → 777 と切り替える。
const TAU = 2 * Math.PI;
const clamp = n => Math.max(0, Math.min(n, 1));
const ease = n => 1 - (1 - clamp(n)) ** 3;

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

function mascot(c, t, x, y, scale, inFlight) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(.12 * Math.sin(t * 7));
  const ink = "#311235";
  const puff = new Path2D("M-86-9 Q-102-47-63-56 Q-70-80-33-90 C16-105 34-130 3-152 Q58-149 43-100 Q36-82 61-85 Q88-85 80-55 Q112-39 92-8 Q142 27 95 67 Q82 91 49 83 Q-4 110-49 83 Q-84 93-99 61 Q-134 23-86-9Z");
  shape(c, puff, "#d1b9ee", ink, 6);
  c.save();
  c.clip(puff);
  c.translate(-6, -14);
  shape(c, puff, "#fffdfc");
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    circle(c, 62, 42, 10, "#ff8da6");
    c.save();
    c.translate(35, 11);
    c.scale(.78, 1.18);
    circle(c, 0, 0, 16, ink);
    circle(c, -4, -7, 5, "#fff");
    circle(c, 6, 5, 2.5, "#fff");
    c.restore();
    shape(c, new Path2D("M0 94 Q61 51 49 112 Q43 126 0 102Z"), "#ee1531", ink, 4);
    c.translate(93, 62 + 7 * Math.sin(12 * t + side));
    c.rotate(inFlight ? -.4 : .6);
    shape(c, new Path2D("M-5-13C-24-30 0-48 10-36C30-45 46-15 28 0Q-8 22-17 3Q-25-15-5-13Z"), "#fff", ink, 4);
    c.restore();
  }
  circle(c, 0, 97, 13, ink);
  circle(c, 0, 97, 10, "#ff4c26");
  shape(c, new Path2D("M-17 34 Q0 30 17 34 Q0 78-17 34Z"), "#ff6161", ink, 4);
  c.restore();
}

function skyline(c, h, t) {
  const sky = c.createLinearGradient(0, -h / 2, 0, h / 2);
  ["#0b0b32", "#2a2278", "#a33da1", "#ff866e"].forEach((color, i) => sky.addColorStop(i / 3, color));
  c.fillStyle = sky;
  c.fillRect(-320, -h / 2, 640, h);
  const moon = -h * .25 + t * 40;
  glow(c, 100, moon, 220, "#ffcd8399");
  c.save();
  c.translate(100, moon);
  shape(c, new Path2D("M-34-85 A91 91 0 1 0 86 30 A84 84 0 0 1 -34-85Z"), "#ffebaf");
  c.restore();
  for (let i = 0; i < 115; i++) {
    const x = (i * 173) % 640 - 320, y = ((i * 237 + t * 55) % h) - h / 2;
    if (Math.hypot(x - 106, y - moon) > 104) circle(c, x, y, 1.7 + Math.sin(t * 5 + i), "#fffad1");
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
    for (let i = 0; i < 22; i++) {
      const x = i * w - 335, y = h * (.13 + .12 * n) - (71 * i % 179) + t * t * (140 + n * 100);
      c.fillStyle = ["#522571", "#221545", "#100d26"][n];
      c.fillRect(x, y, w + 1, Math.max(0, h / 2 - y + 1));
      c.fillRect(x + 9, y - 15, w * .6, 16);
      if (!(i % 3)) {
        c.fillRect(x + 14, y - 70, 3, 62);
        circle(c, x + 15, y - 70, 3, "#ff5d69");
      }
      for (let j = 0; j < 40; j++) {
        if ((j + i * 7) % 5 > 2) continue;
        c.fillStyle = ["#ffd993", "#75dcfb", "#ff89ac"][(i + j) % 3];
        c.fillRect(x + 5 + (j % 3) * w / 3, y + 4 + Math.floor(j / 3) * 15, w / 6, 7);
      }
    }
  }
  const comet = p => [135 * Math.sin(p * 5 - 1) * (1 - p), h * (.61 - .72 * p)];
  for (let i = 45; i > 0; i--) {
    const [x, y] = comet(t - i / 85);
    circle(c, x, y, 1 + (46 - i) * .84, i % 4 ? "#ffe57199" : "#fff9e0c9");
  }
  const [x, y] = comet(t);
  glow(c, x, y, 184, "#fff5c1");
  mascot(c, t, x, y, .25 + t * .69, false);
}

function flight(c, h, t, seven) {
  const sky = c.createRadialGradient(0, 0, 0, 0, 0, h * .6);
  sky.addColorStop(0, "#fff3be"); sky.addColorStop(.26, "#b939ba");
  sky.addColorStop(.54, "#40148a"); sky.addColorStop(1, "#08082a");
  c.fillStyle = sky;
  c.fillRect(-320, -h / 2, 640, h);
  c.save();
  c.rotate(t * .4);
  for (let i = 0; i < 96; i++) {
    c.rotate(TAU / 96);
    const progress = (t * (1.2 + i % 3 * .25) + i * .618) % 1;
    const r = 40 + progress ** 3 * h * .66;
    c.fillStyle = ["#ffe788", "#92f9ff", "#ff8bc9", "#ffffff"][i % 4];
    c.fillRect(0, r, 1 + progress * 4, r * .38);
  }
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.36 + i / 3) % 1;
    c.lineWidth = 1 + p * p * 8;
    c.strokeStyle = ["#ffe296aa", "#72ffffaa", "#ffafffaa"][i];
    c.beginPath();
    c.arc(0, 0, 50 + p ** 3 * 760, 0, TAU);
    c.stroke();
  }
  c.restore();
  if (t < 1.28) {
    const zoom = .96 + t * .4 + 3.6 * clamp((t - .95) / .33) ** 2;
    mascot(c, t, 82 * Math.sin(5 * t) * (1 - t), -56 + Math.sin(t * 9) * 31, zoom, true);
    return;
  }
  glow(c, 0, 0, 450, "#ffcd33");
  for (let i = 0; i < 3; i++) {
    const p = ease((t - 1.28 - i * .13) * 4.5);
    if (!p) continue;
    c.save();
    c.translate((i - 1) * 204 * p, (i - 1) * -44 * p);
    c.scale(p, p);
    shape(c, seven, "#ff2031", "#37051d", 24);
    shape(c, seven, "#ff2031", "#ffdf50", 15);
    shape(c, seven, "#f21b29", "#750017", 6);
    shape(c, new Path2D("M-75-62H70L49-40H-75Z"), "#ff8c7a");
    shape(c, new Path2D("M-30 78 17 8 66-36 10 78Z"), "#a40023");
    c.restore();
  }
}

export function startFlight(canvas) {
  const c = canvas.getContext("2d");
  if (!c || !canvas.clientWidth || !canvas.clientHeight) return () => {};
  const h = Math.round(640 * canvas.clientHeight / canvas.clientWidth);
  canvas.width = 640;
  canvas.height = h;
  c.translate(320, h / 2);
  c.lineJoin = "round";
  const seven = new Path2D("M-87-76H86V-41L17 88H-65L20-18H-87Z");
  const soften = document.body.classList.contains("reduce-shake");
  const start = performance.now();
  let frame;
  function draw() {
    const t = (performance.now() - start) / 1000;
    if (t < 1.12) skyline(c, h, t / 1.12);
    else flight(c, h, t - 1.12, seven);
    const white = Math.max(0, 1 - Math.abs(t - 1.12) * 8, 1 - Math.abs(t - 2.4) * 8, clamp((t - 3) / .2));
    if (white && !soften) {
      c.fillStyle = `rgba(255,248,222,${white})`;
      c.fillRect(-320, -h / 2, 640, h);
    }
    if (t < 3.2 && canvas.isConnected) frame = requestAnimationFrame(draw);
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) skyline(c, h, .73);
  else draw();
  return () => cancelAnimationFrame(frame);
}
