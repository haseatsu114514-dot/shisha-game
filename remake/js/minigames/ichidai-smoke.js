// 一台勝負の煙と火の粉。入力はすべて canvas 左上からの CSS px。
// アニメーションの寿命は実時間で測り、勝負の進行や乱数には触れない。
import { calmFlash } from "../core/transition-kit.js";

const TAU = 2 * Math.PI;
const clamp = n => Math.min(1, Math.max(0, n));
const ease = t => 1 - (1 - t) ** 3;

// ねじれた煙の断面を一度だけ作る。小さな濃淡が重なり合う輪郭を残す。
function smokeMask() {
  const sprite = document.createElement("canvas");
  const size = 96;
  sprite.width = sprite.height = size;
  const ctx = sprite.getContext("2d");
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = 2 * (i % size) / size - 1, y = 2 * Math.floor(i / size) / size - 1;
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x) + 3 * r + .2 * Math.sin(10 * y + 4 * x);
    const swirl = Math.sin(3 * a + 2.1 * Math.cos(8 * r + a));
    const grain = Math.sin(15 * x + 6 * swirl) * Math.sin(19 * y + 3 * a);
    const density = clamp(.65 - r + .24 * swirl + .09 * grain);
    image.data[4 * i + 3] = 255 * clamp(4 * (1 - r)) * (density + .16 * (1 - r));
  }
  ctx.putImageData(image, 0, 0);
  return sprite;
}

function glow(g, x, y, r, color, alpha) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, "transparent");
  g.globalAlpha = clamp(alpha);
  g.fillStyle = light;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// 両端が細くなる光の筋。中心線に沿った幅をひとつのパスにする。
function ribbon(g, points, width, color, alpha) {
  g.fillStyle = color;
  g.globalAlpha = clamp(alpha);
  g.beginPath();
  for (const side of [1, -1]) {
    for (let n = 0; n < points.length; n++) {
      const i = side === 1 ? n : points.length - 1 - n;
      const p = points[i], q = points[i + 1] || p, prev = points[i - 1] || p;
      const dx = q.x - prev.x, dy = q.y - prev.y;
      const k = width * side * Math.sin(Math.PI * i / (points.length - 1)) / (Math.hypot(dx, dy) || 1);
      g.lineTo(p.x - dy * k, p.y + dx * k);
    }
  }
  g.fill();
}

function glint(g, x, y, size, color, alpha) {
  g.fillStyle = color;
  g.globalAlpha = clamp(alpha);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? size * .2 : size;
    g.lineTo(x + r * .74 * Math.cos(i * TAU / 8), y + r * Math.sin(i * TAU / 8));
  }
  g.fill();
}

export function smokeLayer(canvas) {
  const g = canvas.getContext("2d");
  const colors = new Map();
  let mask, frame, ended = false;
  const effects = [];

  function clear() {
    if (frame != null) cancelAnimationFrame(frame);
    frame = null;
    effects.length = 0;
    g?.clearRect(0, 0, canvas.width, canvas.height);
  }

  function destroy() {
    clear();
    ended = true;
    colors.clear();
    mask = null;
  }

  function tick(time) {
    frame = null;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || calmFlash()) return clear();
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1200000 / (w * h)));
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < effects.length;) {
      const { start, duration, draw } = effects[i];
      const age = time - start;
      if (age >= duration) { effects.splice(i, 1); continue; }
      if (age >= 0) {
        g.save();
        g.scale(dpr, dpr);
        g.globalCompositeOperation = "lighter";
        draw(age / duration, Math.max(.8, Math.min(1.3, w / 390)));
        g.restore();
      }
      i++;
    }
    if (effects.length) frame = requestAnimationFrame(tick);
  }

  function add(duration, draw, delay = 0) {
    if (ended || !g || calmFlash()) return;
    if (effects.length >= 10) effects.shift();
    effects.push({ start: performance.now() + delay, duration, draw });
    if (frame == null) frame = requestAnimationFrame(tick);
  }

  function puff(x, y, size, angle, color, alpha) {
    let img = colors.get(color);
    if (!img) {
      mask ||= smokeMask();
      img = document.createElement("canvas");
      img.width = img.height = mask.width;
      const ctx = img.getContext("2d");
      ctx.drawImage(mask, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, img.width, img.height);
      if (colors.size >= 6) colors.delete(colors.keys().next().value);
      colors.set(color, img);
    }
    g.save();
    g.globalAlpha = clamp(alpha);
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(img, -size, -.78 * size, size * 2, size * 1.56);
    g.restore();
  }

  // 着弾の光は短く、外へ飛ぶ炭の火の粉だけ少し長く残す。
  function impact(x, y, color, strength, delay) {
    const sparks = Array.from({ length: 24 }, (_, i) => {
      const a = (i + Math.random()) * TAU / 24;
      const r = 27 + Math.random() * 65;
      return { dx: r * Math.cos(a), dy: r * Math.sin(a), life: .48 + Math.random() * .52 };
    });
    add(620, (t, scale) => {
      g.translate(x, y);
      const s = scale * Math.min(2, Math.max(.25, strength));
      g.scale(s, s);
      const flash = clamp(1 - t * 3);
      glow(g, 0, 0, 44 + 36 * t, color, .83 * (1 - t) ** 2);
      glow(g, 0, 0, 24, "#fff9d1", flash);
      glint(g, 0, 0, flash * 48, "#ffffeb", flash);
      g.strokeStyle = color;
      g.lineWidth = 1.3;
      g.globalAlpha = .9 * clamp(1 - t * 2.1);
      g.beginPath();
      g.arc(0, 0, 8 + 54 * ease(clamp(t * 1.95)), 0, TAU);
      g.stroke();
      for (const [i, p] of sparks.entries()) {
        if (t >= p.life) continue;
        const u = t / p.life, k = ease(u), tail = .15 * (1 - u) ** 2;
        const px = p.dx * k, py = p.dy * k + 15 * u * u;
        const tint = i % 3 === 0 ? color : "#ffcd72";
        g.globalAlpha = 1 - u * u;
        g.strokeStyle = tint;
        g.lineWidth = i % 2 ? 1 : 1.8;
        g.beginPath();
        g.moveTo(px - p.dx * tail, py - p.dy * tail);
        g.lineTo(px, py + .9);
        g.stroke();
        if (i % 3) continue;
        glow(g, px, py, 7, tint, .57 * (1 - u));
        glint(g, px, py, 4.8 * Math.sin(Math.PI * u), "#fffce1", 1 - u * u);
      }
    }, delay);
  }

  function trail(x, y, tx, ty, color) {
    const dx = tx - x, dy = ty - y;
    const length = Math.hypot(dx, dy) || 1;
    const turn = (tx > x ? -1 : 1) * Math.min(length * .135, 48);
    // 煙の先端は380msで届き、残りの煙が後から追いつく。
    add(560, (t, scale) => {
      const head = clamp(t * 560 / 380), tail = clamp((t * 560 - 180) / 380);
      const fade = clamp((1 - t) * 3);
      const point = (u, wind) => {
        const d = (turn * (1 + .35 * Math.sin(TAU * u)) + wind * scale) * Math.sin(Math.PI * u);
        return { x: x + u * dx - d * dy / length, y: y + u * dy + d * dx / length };
      };
      for (const band of [-1, 0, 1]) {
        const path = Array.from({ length: 25 }, (_, i) => {
          const u = tail + (head - tail) * i / 24;
          const twist = Math.sin(15 * u - 6 * t + .7 * band);
          const p = point(u, band * (18 * twist + 4) * (1 - i / 32));
          if (!band && i % 2 === 0) {
            puff(p.x, p.y, scale * (45 - .98 * i), u * 8 - t * 6 + i, color, fade * (i + 2) * .016);
          }
          return p;
        });
        ribbon(g, path, scale * (band ? 2.7 : 5.2), color, fade * (band ? .38 : .7));
        ribbon(g, path, scale * (band ? .55 : 1.9), "#fffde6", fade * (band ? .42 : .94));
      }
      // 芯を追い越したり、後ろにこぼれたりする金の細粒。
      for (let i = 1; i < 11; i++) {
        const u = i * .09, k = (head - u) / .47;
        if (k <= 0 || k >= 1) continue;
        const p = point(u + .09 * k, (13 + 27 * k) * Math.sin(i * 4.5));
        const light = Math.sin(Math.PI * k);
        glint(g, p.x, p.y, (i % 3 === 0 ? 5 : 2.2) * light, "#ffe198", light);
      }
      const tip = point(head, 0);
      glow(g, tip.x, tip.y, scale * 29, color, fade);
      glint(g, tip.x, tip.y, scale * 16, "#fffdea", fade);
    });
    impact(tx, ty, color, 1, 380);
  }

  function haze(x, y, color) {
    add(1100, (t, scale) => {
      g.translate(x, y);
      g.scale(scale, scale);
      glow(g, 0, -6, 80, color, .38 * (1 - t) ** 2);
      for (const side of [-1, 1]) {
        const points = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24, age = t - u * .56;
          if (age < 0) break;
          const angle = age * 13 + side * 1.4 + .55 * Math.sin(t * 4.5);
          const drift = 14 * Math.sin(age * 9) + side * (9 + age * 34 + 13 * Math.cos(angle - .75));
          const px = drift * clamp(.32 + 4 * age);
          const py = 5 - 176 * age + 10 * Math.cos(angle) + side * 5;
          points.push({ x: px, y: py });
          if (i % 2) continue;
          const opacity = .21 * clamp(age * 10) * (1 - t * t);
          puff(px, py, 26 + 45 * age, side * (age * 4 + u * 5 + Math.sin(i * 2.4)), color, opacity);
        }
        if (points.length > 2) {
          ribbon(g, points, 5, color, .16 * (1 - t));
          ribbon(g, points, .85, "#fffbe6", .35 * (1 - t));
        }
      }
      for (let i = 0; i < 9; i++) {
        const age = (t - i * .04) * 1.55;
        if (age <= 0 || age >= 1) continue;
        const light = Math.sin(Math.PI * age);
        glint(g, Math.sin(i * 2.4 + age) * (23 + 37 * age), -age * (65 + 31 * Math.cos(i)),
          light * (i % 3 ? 2.2 : 4.4), "#ffe1a4", light * .9);
      }
    });
  }

  return { burst: (x, y, color, strength = 1) => impact(x, y, color, strength, 0), trail, haze, clear, destroy };
}
