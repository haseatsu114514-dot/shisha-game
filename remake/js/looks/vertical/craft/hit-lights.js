import { createCraftClock } from "../../../craft/clock.js";

// 連続で取る炭にも、一つの描画面を使う。工程を離れたら時計とフレームを解放する。
export function lightLayer(host, panel) {
  const canvas = document.createElement("canvas");
  canvas.className = "vtc-hit-light";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  const clock = createCraftClock(panel);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => calm.matches || document.body.classList.contains("reduce-shake");
  const effects = new Set();
  let raf = 0;
  function clear() {
    cancelAnimationFrame(raf);
    raf = 0;
    effects.clear();
    canvas.remove();
  }
  window.addEventListener("resize", clear);
  function frame() {
    raf = 0;
    if (!canvas.isConnected || still()) return clear();
    if (clock.paused) return;
    const now = clock.now();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const effect of effects) {
      const age = now - effect.start;
      if (age >= effect.duration) { effects.delete(effect); continue; }
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.scale(effect.scale, effect.scale);
      effect.paint(ctx, age);
      ctx.restore();
    }
    if (effects.size) raf = requestAnimationFrame(frame);
    else clear();
  }
  clock.onPauseChange(paused => {
    if (!paused && effects.size && !raf) raf = requestAnimationFrame(frame);
  });
  return {
    // width と originY は各絵の座標系。半円盤だけは回転中心が中央より下にある。
    show(anchor, width, duration, paint, originY) {
      if (!ctx || still() || clock.paused || !anchor?.isConnected) return false;
      const box = anchor.getBoundingClientRect();
      if (!box.width) return false;
      if (!canvas.isConnected) {
        host.append(canvas);
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(canvas.clientWidth * ratio);
        canvas.height = Math.round(canvas.clientHeight * ratio);
        ctx.scale(ratio, ratio);
      }
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width) { clear(); return false; }
      effects.add({ paint, duration, start: clock.now(),
        x: box.left - bounds.left + box.width / 2,
        y: box.top - bounds.top + (originY == null ? box.height / 2 : box.width * originY / width),
        scale: box.width / width });
      if (!raf) frame();
      return true;
    },
    dispose() {
      window.removeEventListener("resize", clear);
      clear();
      clock.dispose();
    },
  };
}

// 座標は半円盤・温度計・炭ごとのローカル寸法。描画は経過ミリ秒だけで決め、ゲームの乱数を消費しない。
const PI = Math.PI;
const prism = ["#ff7194", "#ffbd62", "#fff5a0", "#77ffcf", "#63e7ff", "#96a4ff", "#f49aff"];
const brass = ["#ff993e", "#ffe898", "#fffbe5", "#ffce63"];
const fire = ["#ff5b16", "#ffbc31", "#fff5b6", "#ff9020"];
const unit = t => Math.min(1, Math.max(t, 0));
const out = t => 1 - (1 - unit(t)) ** 3;
const phase = i => (i * .61803399) % 1;

function glow(c, x, y, size, color, alpha) {
  if (alpha <= 0) return;
  const fill = c.createRadialGradient(x, y, 0, x, y, size);
  fill.addColorStop(0, color);
  fill.addColorStop(.34, color + "70");
  fill.addColorStop(1, color + "00");
  c.globalAlpha = unit(alpha);
  c.fillStyle = fill;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}

// 盤の真ん中の星と同じ、先の細い四光。
function star(c, x, y, r, color, alpha, angle = 0, stretch = 1) {
  if (alpha <= 0 || r <= 0) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r * stretch, r);
  c.globalAlpha = unit(alpha);
  c.beginPath();
  c.moveTo(1, 0);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(.08, .08, 0, 1);
    c.rotate(PI / 2);
  }
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function arc(c, r, start, end, width, color, alpha) {
  if (alpha <= 0 || end <= start) return;
  c.globalAlpha = unit(alpha);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, start, end);
  c.stroke();
}

// 放射状の薄い金箔。火の粉は初速を上に寄せ、重力で弧を描きながら橙へ冷ます。
function sparks(c, ms, palette, count, reach, hot = false) {
  for (let i = 0; i < count; i++) {
    const p = (ms - (i % 5) * 17) / (315 + phase(i + 2) * 290);
    if (p < 0 || p >= 1) continue;
    const angle = i * 2.4;
    const speed = reach * (.45 + phase(7 * i + 1) * .62);
    const vx = Math.cos(angle) * speed;
    const vy = (Math.sin(angle) * (hot ? .72 : .93) - (hot ? .76 : .24)) * speed;
    const gravity = reach * (hot ? .87 : .46);
    const dist = 2 * p - p * p;
    const x = vx * dist, y = vy * dist + gravity * p * p;
    const rot = Math.atan2(vy * (1 - p) + gravity * p, vx * (1 - p));
    const alpha = unit((1 - p) * 2);
    const color = palette[i % palette.length];
    const r = reach * (.022 + .024 * phase(i * 11));
    glow(c, x, y, 3.7 * r, color, .58 * alpha);
    if (!hot && i % 3 === 0) {
      star(c, x, y, r * 2.4 * Math.sin(p * PI), "#fffef2", alpha, angle + p);
    } else {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.globalAlpha = alpha;
      c.fillStyle = hot && p > .55 ? "#ff8a2a" : color;
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(0, -.48 * r);
      c.lineTo(-r * (1 + (hot ? 11 : 7) * (1 - p) ** 4), 0);
      c.lineTo(0, .48 * r);
      c.fill();
      c.restore();
    }
  }
}

export function dialLight(at, rainbow) {
  const a = (at - 1) * PI;
  const palette = rainbow ? prism : brass;
  const x = Math.cos(a) * 97, y = Math.sin(a) * 97;
  const color = rainbow ? "#9bf6ff" : "#ffbd43";
  return (c, ms) => {
    // 止めた目盛りから、左右へ縁の光がほどける。虹は色ごとに半径を少しずらす。
    const progress = out(ms / (rainbow ? 570 : 410));
    const fade = unit(1 - ms / (rainbow ? 850 : 650));
    const left = a - (a + PI) * progress, right = a - a * progress;
    arc(c, 98, left, right, 5, color, fade * .24);
    arc(c, 98, left, right, 1.3, "#fffbe2", fade);
    if (rainbow) {
      prism.forEach((ink, i) => {
        const delay = i * 10;
        const lead = out((ms - delay) / 490);
        const trail = out((ms - delay - 205) / 545);
        for (const end of [-PI, 0]) {
          const from = a + (end - a) * trail, to = a + (end - a) * lead;
          arc(c, 100 + i * .95 + progress * 2, Math.min(from, to), Math.max(from, to), 1.15, ink, fade);
        }
      });
    } else {
      const tail = out((ms - 160) / 445);
      for (const end of [-PI, 0]) {
        const from = a + (end - a) * tail, to = a + (end - a) * progress;
        const lo = Math.min(from, to), hi = Math.max(from, to);
        arc(c, 101, lo, hi, 4, "#ff9f1f", fade * .48);
        arc(c, 101, lo, hi, 1.3, "#ffe58d", fade);
        // 金の縁を走る光に合わせて、目盛りが一つずつきらめく。
        for (let i = 1; i < 12; i++) {
          const t = i / 12;
          const glint = unit(1 - Math.abs(progress - t - .14) * 5);
          const theta = a + (end - a) * t;
          star(c, Math.cos(theta) * 101, Math.sin(theta) * 101, 3.2 * glint, "#fff5be", fade, theta, 1.9);
        }
      }
    }
    for (const angle of [left, right]) {
      const px = Math.cos(angle) * 98, py = Math.sin(angle) * 98;
      glow(c, px, py, 10, color, fade);
      star(c, px, py, 7, "#fffcea", fade, angle);
    }
    // 針の芯から先端へ一筋。針先に残った光だけが散る。
    c.save();
    c.rotate(a);
    const pulse = c.createLinearGradient(0, 0, 97, 0);
    pulse.addColorStop(0, color + "00");
    pulse.addColorStop(.7, color);
    pulse.addColorStop(1, "#ffffff");
    c.globalAlpha = unit(1 - ms / 400);
    c.fillStyle = pulse;
    c.fillRect(9, -1.25, 88, 2.5);
    c.restore();
    c.translate(x, y);
    glow(c, 0, 0, rainbow ? 35 : 26, color, .94 * fade);
    const rays = out(ms / 80) * unit(1 - ms / 455);
    star(c, 0, 0, 16 * rays, color, .9, -.13, 2.4);
    star(c, 0, 0, 12 * rays, "#fffffa", 1, -.13, 2.5);
    star(c, 0, 0, 9 * rays, "#fffffa", .9, .65);
    sparks(c, ms, palette, rainbow ? 29 : 20, rainbow ? 46 : 39);
    if (rainbow) sparks(c, ms - 150, prism, 12, 55);
  };
}

export function meterLight(rainbow) {
  const colors = rainbow ? prism : brass;
  return (c, ms) => {
    const p = out(ms / 615), fade = unit(1 - ms / 605);
    const hue = rainbow ? "#8afffc" : "#ffd266";
    glow(c, 0, 0, 40, hue, .6 * fade);
    star(c, -23, 0, 12 * fade, "#ffffdf", 1, 0, 2.5);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < colors.length; i++) {
        const y = sign * (p * (rainbow ? 65 : 47) - i * 4);
        const x = -18 + Math.sin(y * .12) * 7;
        glow(c, x, y, 8, colors[i], fade);
        star(c, x, y, (i ? 3 : 7) * fade, "#fffdea", fade);
      }
    }
  };
}

export function coalLight(streak) {
  const size = 1 + .09 * Math.min(3, streak - 1);
  return (c, ms) => {
    // トングの歯が閉じる直前に白熱。炭を持ち上げる頃にはコンロに薄い輪だけが残る。
    const flash = unit(1 - ms / 310), p = out(ms / 450);
    c.scale(size, size);
    glow(c, 0, -5, 83, "#ff7416", .87 * flash);
    c.save();
    c.translate(0, 12);
    c.scale(1, .5);
    const r = 26 + 65 * p;
    arc(c, r, 0, 2 * PI, 9, "#ff7411", .4 * flash);
    arc(c, r, 0, 2 * PI, 2.8, "#fff5a3", unit(1 - ms / 380));
    arc(c, r * .82, .55, 2.7, 1.9, "#fffdfa", flash);
    c.restore();
    const shine = unit(1 - Math.abs(ms - 130) / 145);
    for (const dir of [-1, 1]) {
      const x = 21 * dir, y = -9 - 14 * dir;
      glow(c, x, y, 34, "#ffae26", shine);
      star(c, x, y, shine * 20, "#fffcea", 1, -.58, 2.8);
    }
    sparks(c, ms, fire, 19 + 4 * streak, 93, true);
  };
}
