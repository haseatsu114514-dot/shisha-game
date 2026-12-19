// くじの演出の粒子（火花・きらめき・紙吹雪・光の輪・ほこり）。1枚の canvas に描き、光るものは加算で重ねる。
// 座標はステージ（1280×720）の単位。ワイドステージでは canvas が左右の余白まで広がるので、原点を余白のぶんずらす。
// 動きを減らす設定では作らない（呼び出し側が createFx を呼ばない）。
import { el } from "../core/util.js";
import { opticalImage } from "./kuji-optics.js";

const TAU = Math.PI * 2;
const MAX = 460; // 粒の上限（スマホでも重くならない数）
// きらめきの絵（黒地・加算で重ねる。remake/img/ui/kuji/sparkle.webp）。最初の粒までに読み込めていなければ、コードで描いた十字を出す
const SPARKLE = typeof Image === "function" ? Object.assign(new Image(), { decoding: "async", src: new URL("../../img/ui/kuji/sparkle.webp", import.meta.url).href }) : {};
const SCALE = 0.5; // canvas の解像度（ステージの半分。光の粒はにじんだ絵なので荒さは見えず、塗る画素が1/4で済む）
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOf = (list) => list[Math.floor(Math.random() * list.length)];

// 光の粒の元絵（色ごとに1枚）。白い芯のまわりに色のにじみ
const sprites = new Map();
function glow(color) {
  let s = sprites.get(color);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = s.height = 64;
  const g = s.getContext("2d");
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.18, color);
  fill.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 0.95;
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  sprites.set(color, s);
  return s;
}

/**
 * host に粒子の層を足す。返り値の burst / ring / star / confetti / motes で粒を出し、destroy で片付ける。
 * 時間は自分で進める（requestAnimationFrame）。slow(k) で全体の時間の進みを変えられる（当たりの一瞬の溜め）。
 */
export function createFx(host, { className = "kj-fx", view = null } = {}) {
  const canvas = el("canvas", { class: className, "aria-hidden": "true" });
  host.append(canvas);
  const ctx = canvas.getContext("2d");
  let parts = [], raf = 0, prev = 0, rate = 1, alive = true, blank = true;
  let ambient = null, rain = null;
  let left = 0, top = 0, width = 1280, height = 720;
  const wake = () => { if (alive && !raf) { prev = 0; raf = requestAnimationFrame(frame); } };

  function fit() {
    width = view?.w || host.clientWidth || 1280;
    height = view?.h || host.clientHeight || 720;
    left = view?.x ?? (1280 - width) / 2;
    top = view?.y ?? 0;
    const cw = Math.max(1, Math.round(width * SCALE)), ch = Math.max(1, Math.round(height * SCALE));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  }
  const add = (p) => { if (alive && parts.length < MAX) { parts.push(p); wake(); } };

  function draw(p) {
    const k = p.age / p.life; // 0→1
    const fade = p.fadeIn ? Math.min(1, k / p.fadeIn) * (1 - k) ** (p.ease || 1) : (1 - k) ** (p.ease || 1);
    const x = p.x;
    if (p.kind === "spark" || p.kind === "mote") {
      const size = p.size * (p.kind === "mote" ? 1 : 0.5 + 0.5 * (1 - k));
      const tw = p.kind === "mote" ? 0.55 + 0.45 * Math.sin(p.age * p.tw + p.ph) : 1;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, fade * p.alpha * tw);
      ctx.drawImage(glow(p.color), x - size / 2, p.y - size / 2, size, size);
    } else if (p.kind === "star") {
      // 十字のきらめき: ふくらんで消える。描いた絵（黒地の十字・#3228）を加算で重ね、読み込めていなければコードで描く
      const s = p.size * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 0.8;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, p.alpha * (1 - k * 0.4));
      if (SPARKLE.complete && SPARKLE.naturalWidth) {
        // 絵の十字の縦の腕は、切り出し（512px）の中心から220px → 腕の長さ s に合わせる
        const size = s * (512 / 220);
        ctx.save();
        ctx.translate(x, p.y);
        ctx.rotate(p.rot + p.age * p.spin);
        ctx.drawImage(SPARKLE, -size / 2, -size / 2, size, size);
        ctx.restore();
        ctx.globalAlpha = Math.max(0, p.alpha * (1 - k) * 0.8);
        ctx.drawImage(glow(p.color), x - s, p.y - s, s * 2, s * 2);
        return;
      }
      ctx.save();
      ctx.translate(x, p.y);
      ctx.rotate(p.rot + p.age * p.spin);
      ctx.fillStyle = p.color;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.09, -s * 0.09, s * 0.62, 0);
        ctx.quadraticCurveTo(s * 0.09, s * 0.09, 0, s); ctx.quadraticCurveTo(-s * 0.09, s * 0.09, -s * 0.62, 0);
        ctx.quadraticCurveTo(-s * 0.09, -s * 0.09, 0, -s);
        ctx.fill();
        ctx.rotate(Math.PI / 2);
      }
      ctx.restore();
      ctx.globalAlpha = Math.max(0, p.alpha * (1 - k) * 0.8);
      ctx.drawImage(glow(p.color), x - s, p.y - s, s * 2, s * 2);
    } else if (p.kind === "ring") {
      const r = p.r0 + (p.r1 - p.r0) * (1 - (1 - k) ** 3);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, (1 - k) * p.alpha);
      ctx.strokeStyle = p.color;
      // 細い線ではなく、にじんだ光の帯にする（外側へ行くほど太く薄く）
      for (const [w, a] of [[p.width * 3.2, 0.16], [p.width * 1.7, 0.3], [p.width * 0.7, 1]]) {
        ctx.globalAlpha = Math.max(0, (1 - k) * p.alpha * a);
        ctx.lineWidth = Math.max(0.5, w * (1 - k * 0.6));
        ctx.beginPath();
        ctx.ellipse(x, p.y, r, r * (p.flat || 1), 0, 0, TAU);
        ctx.stroke();
      }
    } else if (p.kind === "streak") {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, fade * p.alpha);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, p.y);
      ctx.lineTo(x - p.vx * p.len, p.y - p.vy * p.len);
      ctx.stroke();
    } else if (p.kind === "confetti") {
      const angle = p.age * p.flip + p.ph;
      const turn = ((angle % Math.PI) + Math.PI) % Math.PI;
      const sheet = opticalImage("foil-studio");
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = Math.min(1, p.age * 8, (p.life - p.age) * 2.2) * p.alpha;
      ctx.translate(x, p.y);
      ctx.rotate(p.rot + p.age * p.spin + .30 * Math.sin(angle * .65));
      if (sheet) {
        // 各列は同じ立体を30度ずつ回して撮影した面。裏の色、折り目と稜線の反射が向きに追従する。
        const col = Math.round(turn * 6 / Math.PI) % 6;
        ctx.drawImage(sheet, col * 96, p.stock * 96, 96, 96, -p.size/2, -p.size/2, p.size, p.size);
      } else {
        // 読み込み中も同じ折れ形と二つの面を持つ。
        const w = p.size * .22 * (.14 + .86 * Math.abs(Math.cos(angle))), h = p.size * .36;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.moveTo(-w,-h); ctx.quadraticCurveTo(.4*w,-.5*h,0,h); ctx.lineTo(-.6*w,.84*h); ctx.fill();
        ctx.fillStyle = p.back; ctx.beginPath(); ctx.moveTo(-w,-h); ctx.lineTo(.58*w,-.8*h);
        ctx.quadraticCurveTo(1.1*w,h*.2,0,h); ctx.quadraticCurveTo(.4*w,-.5*h,-w,-h); ctx.fill();
      }
      ctx.restore();
    }
  }

  function throwFoil(x, y, vx, vy, silver, depth = Math.random()) {
    const stock = Math.random() < .13 ? 4 : (silver ? 2 : 0) + Math.floor(Math.random()*2);
    add({ kind: "confetti", x, y, vx, vy, stock, g: height * (.18 + .18*depth), drag: .56 + .3*(1-depth),
      sway: 25 + 64*depth, size: 20 + 52*depth*depth, alpha: .59 + .41*depth,
      color: silver ? "#cbd6ed" : "#f2c777", back: silver ? "#655674" : "#9d6238",
      life: rnd(3.8,5.2), age: 0, rot: rnd(0,TAU), spin: rnd(-2.1,2.1), flip: rnd(1.65,3.8), ph: rnd(0,TAU) });
  }

  function frame(now) {
    if (!alive) return;
    // 紙吹雪の画像・描画面が使えなくても、賞札の操作は止めない。
    if (!ctx || !canvas.isConnected) { destroy(); return; }
    try { render(now); }
    catch (error) {
      destroy();
      console.warn("くじの粒子を省略しました", error);
    }
  }

  function destroy() {
    alive = false;
    cancelAnimationFrame(raf);
    canvas.remove();
    canvas.width = 0;
    parts = [];
    ambient = rain = null;
  }

  function render(now) {
    const dt = Math.min(0.05, (now - (prev || now)) / 1000) * rate;
    prev = now;
    fit();
    if (ambient) {
      ambient.acc += dt * ambient.rate;
      while (ambient.acc >= 1) {
        ambient.acc -= 1;
        add({ kind: "mote", x: rnd(left - 20, left + width + 20), y: top + rnd(0.08, 0.92) * height, vx: rnd(-8, 8), vy: rnd(-14, -4), g: 0, drag: 0,
          size: rnd(5, 13), color: pickOf(ambient.colors), alpha: rnd(0.25, 0.6), life: rnd(2.4, 4.6), age: 0, fadeIn: 0.25, tw: rnd(2, 5), ph: rnd(0, TAU) });
      }
    }
    if (rain) {
      rain.left -= dt;
      rain.acc += dt * rain.rate;
      while (rain.acc >= 1) {
        rain.acc -= 1;
        const depth = Math.random();
        throwFoil(rnd(left-35,left+width+35), top-23, rnd(-45,45), height*(.12 + .10*depth), rain.silver, depth);
      }
      if (rain.left <= 0) rain = null;
    }
    // 粒と生成元が無いあいだは描かず、rAF も止める（何も変わらない canvas を毎フレーム回さない）
    if (!parts.length && !ambient && !rain) {
      if (!blank) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); blank = true; }
      raf = 0;
      return;
    }
    if (!parts.length) {
      if (!blank) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); blank = true; }
      raf = requestAnimationFrame(frame);
      return;
    }
    blank = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sx = canvas.width / width, sy = canvas.height / height;
    ctx.setTransform(sx, 0, 0, sy, -left * sx, -top * sy); // 以降はステージの座標で描く
    let n = 0;
    for (const p of parts) {
      p.age += dt;
      if (p.age >= p.life) continue;
      if (p.age < 0) { parts[n++] = p; continue; } // 出番待ち（stars の delay）
      if (p.kind !== "ring") {
        const drag = Math.max(0, 1 - (p.drag || 0) * dt);
        p.vx *= drag; p.vy = p.vy * drag + (p.g || 0) * dt;
        p.x += (p.vx + (p.sway ? Math.sin(p.age * 2.2 + p.ph) * p.sway : 0)) * dt;
        p.y += p.vy * dt;
      }
      draw(p);
      parts[n++] = p;
    }
    parts.length = n;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (!parts.length && !ambient && !rain) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
  }

  return {
    canvas,
    /** 中心から粒を飛ばす。angle±spread（ラジアン）の向きへ speed[min,max]（px/秒） */
    burst(x, y, { n = 18, colors = ["#fff"], kind = "spark", speed = [80, 320], angle = -Math.PI / 2, spread = Math.PI, gravity = 260, drag = 1.6, life = [0.4, 0.9], size = [10, 22], alpha = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        const a = angle + rnd(-spread, spread), v = rnd(speed[0], speed[1]);
        if (kind === "confetti") {
          throwFoil(x, y, Math.cos(a) * v, Math.sin(a) * v, false);
          continue;
        }
        add({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, drag, size: rnd(size[0], size[1]), color: pickOf(colors), alpha,
          life: rnd(life[0], life[1]), age: 0, ease: 1.4, len: 0.035, rot: rnd(0, TAU), spin: rnd(-4, 4), flip: rnd(6, 12), ph: rnd(0, TAU) });
      }
    },
    /** 十字のきらめきを範囲（中心 x,y・半径 rx,ry）に散らす */
    stars(x, y, { n = 6, colors = ["#fff"], rx = 60, ry = 60, size = [10, 26], life = [0.45, 0.9], delay = 0.5 } = {}) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, TAU), d = Math.sqrt(Math.random());
        add({ kind: "star", x: x + Math.cos(a) * rx * d, y: y + Math.sin(a) * ry * d, vx: 0, vy: -6, g: 0, drag: 0, size: rnd(size[0], size[1]), color: pickOf(colors), alpha: 1,
          life: rnd(life[0], life[1]), age: -rnd(0, delay), rot: rnd(-0.3, 0.3), spin: rnd(-0.6, 0.6) });
      }
    },
    /** 広がる光の輪（flat で楕円にして床の上の輪にする） */
    ring(x, y, { color = "#fff", r0 = 8, r1 = 140, width = 8, life = 0.5, alpha = 0.9, flat = 1 } = {}) {
      add({ kind: "ring", x, y, r0, r1, width, color, alpha, life, age: 0, flat });
    },
    /** 灯りの中を漂うほこり（colors を渡すと出し続け、null で止める） */
    motes(colors, perSecond = 9) { ambient = colors ? { colors, rate: perSecond, acc: 0 } : null; if (ambient) wake(); },
    /** 上から降る紙吹雪（seconds のあいだ） */
    confetti({ seconds = 2.4, perSecond = 30, silver = false } = {}) {
      if (!alive || !ctx) return;
      fit();
      // 左右から一度だけ立ち上がる箔と、その後ゆっくり手前を横切る紙片。
      for (const side of [-1, 1]) {
        const x = left + width*(side < 0 ? .02 : .98);
        for (let i=0; i<12; i++) throwFoil(x, top+height*rnd(.66,.84), -side*width*rnd(.18,.56), -height*rnd(.27,.78), silver);
      }
      rain = { silver, rate: perSecond, acc: 0, left: seconds };
      wake();
    },
    slow(k = 1) { rate = k; },
    clear() { parts = []; ambient = rain = null; },
    destroy,
  };
}
