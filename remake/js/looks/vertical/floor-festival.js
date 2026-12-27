// 縦の店番のフィーバー。時計と開始・終了の判定は FloorScene のものを使う。
import { FLOOR_TICK_MS } from "../../daily/tonari-floor-model.js";

const SIDE = 430;
const FRAME_MS = 1000 / 24;
const TAU = Math.PI * 2;
const { sin, cos } = Math;
const clamp = (x) => Math.max(0, Math.min(1, x));
const pulse = (x) => .5 + .5 * sin(x);
const fraction = (x) => x - Math.floor(x);
// 粒の位置は番号から決める。営業の乱数を消費せず、コマを飛ばしても連続する。
const seed = (n) => fraction(sin(n * 143.5 + 77) * 1269.732);

export class FloorFestival {
  constructor(scene) {
    this.scene = scene;
    this.paint = { tonari, mukai, dubai }[scene.venue.id];
  }

  start() {
    // 店内の正方形と同じ座標。端末の画素比では拡大せず、トナリは天井だけを描く。
    const canvas = document.createElement("canvas");
    canvas.className = "fl-festival-light";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = SIDE;
    canvas.height = this.paint === tonari ? 160 : SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      this.paint = null; // Canvas が使えない環境では通常の帯と灯りを残す
      return;
    }
    const { refs, el, venue } = this.scene;
    refs.room.querySelector(".fl-floor").append(canvas);
    el.dataset.festival = venue.id;
    this.lights = new Lights(ctx);
    this.elapsed = 0;
    this.lastFrame = -Infinity;
    this.previous = null;
  }

  update(now) {
    const scene = this.scene;
    if (!scene || !this.paint) return;
    if (scene.dead || scene.s.done || !scene.s.feverLeft) {
      if (this.lights) this.stop();
      return;
    }
    if (scene.mode !== "live" || document.hidden || document.documentElement.dataset.rotateGuard === "true") {
      this.previous = null;
      return;
    }
    if (!this.lights) this.start();
    if (!this.lights) return;
    // 休止やバックグラウンドから戻ったとき、見えなかった分を早送りしない。
    this.elapsed += Math.min(100, Math.max(0, now - (this.previous ?? now)));
    this.previous = now;
    const day = scene.refs.room.dataset.dusk !== "true";
    const still = scene.reduce || scene.el.dataset.reducedMotion === "true";
    if (day === this.day && still === this.still && (still || this.elapsed - this.lastFrame < FRAME_MS)) return;
    this.day = day;
    this.still = still;
    this.lastFrame = this.elapsed;
    const { ctx } = this.lights;
    const { canvas } = ctx;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    this.paint(this.lights, still ? 2.85 : this.elapsed / 1000, day);
    ctx.restore();
    const left = scene.s.feverLeft * FLOOR_TICK_MS - scene.carry;
    const alpha = still ? .78 : clamp(this.elapsed / 240) * clamp(left / 480);
    if (alpha !== this.alpha) canvas.style.opacity = String(alpha);
    this.alpha = alpha;
  }

  stop() {
    this.lights.ctx.canvas.remove();
    delete this.scene.el.dataset.festival;
    this.lights = this.day = this.still = this.alpha = null;
  }

  destroy() {
    if (this.lights) this.stop();
    this.scene = null;
  }
}

// 1 枚の透明な面に集約。光のぼかしは同じ色なら同じグラデーションを拡縮して使う。
class Lights {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.lineCap = ctx.lineJoin = "round";
    this.glows = new Map();
  }

  night(color, alpha) {
    const c = this.ctx;
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.fillRect(0, 0, SIDE, SIDE);
    c.globalCompositeOperation = "screen";
  }

  glow(x, y, rx, ry, color, alpha) {
    const c = this.ctx;
    if (!this.glows.has(color)) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(.42, color + "8c");
      g.addColorStop(1, color + "00");
      this.glows.set(color, g);
    }
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.globalAlpha = alpha;
    c.fillStyle = this.glows.get(color);
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  path(points) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  }

  line(points, color, width, alpha = 1) {
    this.path(points);
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke();
  }

  neon(points, color, width, alpha = 1) {
    this.line(points, color, width * 9, .09 * alpha);
    this.line(points, color, width * 4, .21 * alpha);
    this.line(points, color, width * 1.65, .95 * alpha);
    this.line(points, "#fffefe", width * .55, .91 * alpha);
  }

  cone(x, y, end, reach, width, color, alpha, neck = 2) {
    const c = this.ctx;
    const g = c.createLinearGradient(0, y, 0, y + reach);
    g.addColorStop(0, color);
    g.addColorStop(.64, color + "60");
    g.addColorStop(1, color + "00");
    this.path([x - neck, y, x + neck, y, end + width, y + reach, end - width, y + reach]);
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fill();
  }

  star(x, y, r, color, alpha, ratio = 1.36) {
    const h = r * ratio;
    this.path([x, y - h, x + .17*r, y - .18*h, x + .93*r, y, x + .17*r, y + .18*h,
      x, y + h, x - .17*r, y + .18*h, x - .93*r, y, x - .17*r, y - .18*h]);
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fill();
  }

  gleam(x, y, r, color, alpha) {
    this.glow(x, y, r * 3, r * 3, color, .33 * alpha);
    this.star(x, y, r, "#ffffee", alpha);
    this.line([x - r * 2.3, y, x + r * 2.3, y], color, .6, .65 * alpha);
  }

  dot(x, y, r, h, color, alpha) {
    const c = this.ctx;
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, 0, 0, TAU);
    c.fill();
  }

  sparkles(t, count, colors, speed) {
    for (let i = 0; i < count; i++) {
      const f = fraction(t * .26 * speed + seed(i));
      const x = 14 + seed(i + 420) * 402 + sin(f * 5 + i) * 15;
      const y = 45 + 365 * (1 - f);
      const r = .5 + 3.7 * pulse(i * 9 + 4 * t) ** 4;
      const color = colors[i % colors.length], alpha = sin(f * Math.PI);
      if (r > 1.7) this.star(x, y, r, color, alpha);
      else this.dot(x, y, r, r, color, alpha * .85);
    }
  }
}

// トナリの昼夜の原画（1024 四方）で測ったガラスの中心と半径。ランプの絵は増やさない。
const NIGHT_LAMPS = [
  [15,119,31,16], [85,78,43,25], [181,117,36,25], [243,96,21,15], [288,133,23,15],
  [433,54,34,24], [508,113,35,27], [574,81,27,21], [705,107,21,15], [776,78,35,26],
  [889,142,37,21], [950,70,34,20], [1015,121,28,16],
];
const DAY_LAMPS = [
  [15,117,32,16], [86,76,45,25], [182,116,38,25], [248,94,21,15], [290,131,24,15],
  [433,52,35,24], [511,111,37,28], [577,79,29,21], [710,105,23,16], [787,76,38,26],
  [895,139,39,21], [966,68,38,20], [1020,120,31,16],
];
const AMBER = "#ff8b19", RED = "#ff4421", BLUE = "#339aff";
const GLASS = [BLUE, RED, AMBER, AMBER, BLUE, BLUE, RED, BLUE, "#ffb617", RED, AMBER, RED, AMBER];

function tonari(light, t, day) {
  light.ctx.scale(SIDE / 1024, SIDE / 1024);
  light.ctx.globalCompositeOperation = "screen";
  const lamps = day ? DAY_LAMPS : NIGHT_LAMPS;
  const together = Math.exp(-((t - 1.43) ** 2) * 10);
  lamps.forEach(([x, y, rx, ry], i) => {
    const color = GLASS[i], core = color === BLUE ? "#c7f6ff" : "#ffe383";
    const first = Math.exp(-((t - .34 - Math.abs(i - 6) * .073) ** 2) * 28);
    const shimmer = pulse(4.44 * t - i * .94) ** 2.3;
    const strength = clamp(.16 + .65 * shimmer + .92 * first + .86 * together);
    const reach = .78 + .38 * strength;
    light.glow(x, y, rx * 4.3 * reach, ry * 6.2 * reach, color, .12 + .41 * strength);
    light.glow(x, y, rx * 2.1, ry * 2.35, color, .18 + .47 * strength);
    light.glow(x, y, rx * 1.16, ry * 1.22, core, .22 + .48 * strength);
    light.glow(x, y, rx * .65, ry * .8, "#fffbe3", .26 + .61 * strength);
    light.cone(x, y + ry * .6, x, ry * 7.6, rx * 2.65, color, .08 + .25 * strength, rx * .69);
    if (strength > .48) {
      const shine = (strength - .48) / .52;
      light.glow(x, y, rx * (2.2 + 1.3 * shine), 2.3, core, .78 * shine);
      light.star(x, y, rx * .48, "#fffce4", shine * .79, 1.62);
    }
  });
}

function mukai(light, t) {
  const teal = "#00ffde", pink = "#ff2cba", blue = "#3881ff";
  const hues = [pink, teal, blue];
  light.night("#10042c", .46);
  // 奥の壁に向かう照明と、左右のイコライザー。
  hues.forEach((color, i) => {
    const x = 51 + 164 * i, end = x + sin(t * 1.65 + 2.1 * i) * 115;
    light.glow(x, 51, 75, 68, color, .76);
    light.cone(x, 51, end, 266, 76, color, .56);
    for (let j = -1; j <= 1; j++) light.cone(x, 51, end + j * 28, 274, 3.5, color, .46);
    light.gleam(x, 54, 7, color, 1);
    light.glow(end, 273, 104, 34, color, .35);
  });
  for (const x of [77, 268]) {
    const color = x === 77 ? teal : pink;
    light.neon([x, 124, x, 58, x + 84, 58, x + 84, 124], color, 1.2, .82);
    for (let i = 0; i < 20; i++) {
      const h = (.2 + .8 * pulse(t * 5.6 + i * .64 + x) ** 1.8) * 30;
      const left = x + 5 + i * 3.9;
      light.line([left, 120, left, 120 - h], i % 5 ? color : "#ffffff", 1.55, .87);
    }
  }
  for (const [x, width, color] of [[35, 100, teal], [164, 102, pink], [294, 100, teal]]) {
    light.neon([x, 181, x + width, 181], color, 1.2);
    light.glow(x + width / 2, 189, 66, 12, color, .59);
  }
  // 床のグリッドと波形。
  for (let i = -8; i <= 8; i++) light.line([215 + i * 30, 201, 215 + i * 91, 407], i % 2 ? teal : blue, .96, .41);
  for (let i = 0; i < 10; i++) {
    const f = fraction((i + t * 1.42) / 10), y = 201 + 204 * f * f;
    light.line([0, y, SIDE, y], f > .8 ? pink : teal, .55 + 1.55 * f, .21 + .38 * f);
  }
  hues.forEach((color, k) => {
    const points = [];
    for (let x = 0; x <= SIDE; x += 5) {
      const a = (x - 215) / 62, amp = Math.exp(-a * a * .32) * (18 + 8 * sin(t * 3.5));
      points.push(x, 291 + k * 2 + amp * sin(a * 2.5 + t * 3.2 + k * .66) * cos(a * 1.3 - t * 2));
    }
    light.neon(points, color, 1.26, .93);
    const z = fraction(t * .42 + k / 3);
    light.gleam(27 + 374 * z, 291 + sin(z * 12) * 8, 5, color, 1);
  });
  light.glow(215, 289, 93, 37, blue, .37);
  const c = light.ctx;
  c.save();
  c.translate(215, 91);
  c.transform(1, 0, -.12, 1, 0, 0);
  c.font = '900 22px "PS Gothic", sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.globalAlpha = 1;
  c.shadowColor = c.strokeStyle = pink;
  c.shadowBlur = 12;
  c.lineWidth = 1.8;
  c.strokeText("mukai", 0, 0);
  c.fillStyle = "#ffe8fc";
  c.fillText("mukai", 0, 0);
  c.restore();
  light.neon([180, 112, 249, 107], teal, 1.4);
  light.sparkles(t, 44, [pink, teal, "#ccdfff"], 1.6);
}

const GOLD = "#ffbc3a", SAND = "#ffe49d", WATER = "#31d7ff";

function fireworks(light, t, x, j) {
  // 夜空はアーチの内側だけ。花火の軌道を窓枠で切る。
  const c = light.ctx;
  c.save();
  c.beginPath();
  c.rect(x - 38, 46, 76, 82);
  c.clip();
  light.glow(x, 113, 50, 64, WATER, .62);
  for (let k = 0; k < 2; k++) {
    const f = fraction(t * .53 + j * .34 + k * .55);
    const cx = x + (k ? 13 : -10), cy = 76 + 10 * sin(j * 5 + k);
    const color = k ? WATER : SAND;
    for (let i = 0; i < 18; i++) {
      const angle = i * TAU / 18 + j, r = (23 + 14 * seed(i + 5 * j)) * (1 - (1 - f) ** 3);
      const a = cx + cos(angle) * r, b = cy + sin(angle) * r + 19 * f * f;
      light.line([a, b, a - cos(angle) * (5 - 4 * f), b - sin(angle) * (5 - 4 * f) - f * 5], color, .96, (1 - f) * .99);
    }
    light.glow(cx, cy, 22, 22, color, (1 - f) ** 3);
  }
  for (let i = 0; i < 13; i++) light.star(x - 35 + i * 5.7, 100 + 16 * seed(i + 11 * j), 1.65, GOLD, .2 + .8 * pulse(t * 5 + i));
  c.restore();
}

function fountain(light, t) {
  light.glow(214, 318, 140, 29, WATER, .4);
  const c = light.ctx;
  c.globalAlpha = .76;
  c.lineWidth = 1.05;
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = i % 2 ? SAND : GOLD;
    c.beginPath();
    c.ellipse(215, 316, 65 + 15 * i, 11 + 4 * i, 0, 0, TAU);
    c.stroke();
  }
  for (let j = 0; j < 15; j++) {
    const n = (j - 7) / 7;
    const top = 26 + 76 * (1 - Math.abs(n) * .73) * (.75 + .25 * sin(2.7 * t + j * .5));
    const points = [];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16;
      points.push(215 + 54 * n + 55 * n * f, 316 - 4 * top * f * (1 - f) + 3 * sin(n * 2.6));
    }
    light.line(points, j % 3 ? GOLD : WATER, 1.3, .56);
    for (let k = 0; k < 7; k++) {
      const f = fraction(seed(11 * j + k) + t * .61);
      const x = 215 + 54 * n + 55 * n * f + sin(k + j) * 2.2;
      const y = 316 - 4 * top * f * (1 - f) + 4 * sin(k * 5);
      if (k % 5) light.dot(x, y, 1.3, 1.8, SAND, .9);
      else light.gleam(x, y, 2 + seed(j * 3) * 2, SAND, .86);
    }
  }
}

function dubai(light, t, day) {
  light.night("#132243", day ? .48 : .29);
  [102, 215, 329].forEach((x, j) => {
    fireworks(light, t, x, j);
    for (const direction of [-1, 1]) {
      const points = [];
      for (let i = 0; i <= 16; i++) {
        const angle = i / 16 * Math.PI / 2;
        points.push(x + direction * (1 - cos(angle)) * 40, 75 - sin(angle) * 26);
      }
      points.push(x + direction * 40, 129);
      light.neon(points, GOLD, 1.1, .91);
    }
    light.neon([x - 40, 73, x + 40, 73], SAND, 1, .8);
    light.glow(x, 130, 65, 21, GOLD, .52);
    light.cone(x, 120, x + (x - 215) * .6, 239, 105, WATER, .16);
    for (let k = 0; k < 15; k++) {
      const y = 178 + fraction(seed(j * 42 + k) + t * .13) * 202;
      const left = x + (seed(k + j * 18) - .5) * 68;
      light.line([left, y, left + 6 + 16 * seed(k), y], k % 2 ? SAND : WATER, 1.5, .55 * pulse(t * 3 + k));
    }
  });
  for (const x of [33, 159, 271, 398]) {
    light.glow(x, 93, 18, 73, GOLD, .66);
    light.neon([x - 5, 44, x - 5, 132], GOLD, 1.05, .98);
    light.gleam(x, 62 + 62 * fraction(.52 * t + x), 6, SAND, .8);
  }
  fountain(light, t);
  light.sparkles(t, 64, [GOLD, SAND, "#ffdd80", "#fff8dc"], .85);
}
