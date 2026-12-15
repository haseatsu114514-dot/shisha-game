import { viewOf, hatchet, drawHatchet } from "./hatchet.js";
import { RINGS, LINE, BLADE, BOARD, KILLS, CLUSTERS, closuresOf, canCall } from "../minigames/axe-model.js";
import { AXE_EQUIPMENT } from "../minigames/axe-equipment.js";

// Both canvases share the same square in portrait. One board unit = outer scoring radius.
const R = 134,
  ink = "#241820",
  cyan = "#47f7ff";
const point = (x, y) => [x * R, y * R];
function disk(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function line(c, x, y, u, v, color, width) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function path(c, data, color, stroke = null, width = 1) {
  const p = new Path2D(data);
  c.fillStyle = color;
  c.fill(p);
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}
function cross(c, x, y, r) {
  for (const d of [-1, 1]) {
    line(c, x - r, y - d * r, x + r, y + d * r, ink, 5);
    line(c, x - r, y - d * r, x + r, y + d * r, "#f5e2d8", 2);
  }
}

// First-person foreground. Anchor the knuckles to the projected mesh so
// the sleeve and hand rise with the handle, including on a cancelled swipe.
function drawHand(c, at) {
  c.save();
  c.translate(at.x, at.y);
  c.lineJoin = "round";
  const edge = "#2a151c";
  path(c, "M21 -21 Q42 -24 55 3 L110 55 56 107 14 45 Q-6 41 -14 29 L-23 7 -16 -17Z", "#ce6848", edge, 3);
  path(c, "M13 -19 Q42 -22 49 4 L74 29 48 52 26 37 39 35 15 19Z", "#ffb678");
  // Black sweatshirt and ribbed cuff.
  path(c, "M43 50 Q42 40 55 28 L72 15 88 22 96 18 210 80 210 166 78 166 58 86 47 77Z", "#191622", "#100d16", 4);
  path(c, "M69 20 L86 25 Q70 29 51 58 L48 51 Q50 34 69 20 M93 24 L175 64 106 49 77 66Z", "#443447");
  path(c, "M76 17 Q55 26 44 49 L43 43 Q51 24 70 14Z", "#ff9b61");
  path(c, "M-17 -30 Q-23 -35 -27 -26 L-25 -18 Q-29 -13 -25 -6 Q-29 0 -23 8 Q-24 16 -17 21 L-12 22 -13 12 -14 -11Z", "#ffbb83", edge, 2);
  path(c, "M41 12 Q30 14 18 5 L8 -10 -9 -16 Q-23 -18 -23 -30 Q-22 -37 -14 -36 L15 -33 Q28 -32 38 -19 L47 -7", "#ffbc87", edge, 2.6);
  path(c, "M-18 -25 L9 -17 27 1 38 9 Q22 7 12 -8 L-10 -16Z", "#b75843");
  path(c, "M-19 -31 Q-19 -35 -12 -34 L-3 -32 -4 -24 -15 -26Z", "#ffe3bd", "#984639", 1);
  path(c, "M3 -29 L15 -30 Q30 -29 37 -16 L23 -23Z", "#ffe6b2");
  c.restore();
}

// Wood grain and stamped numbers are painted only once per lane.
function timber(c, lane) {
  let seed = 73 + lane;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const w = BOARD.right * R,
    h = BOARD.bottom * R,
    plank = (2 * w) / 5;
  c.save();
  // Keep the exact scoring rectangle, but let the saw cuts and grain
  // continue past it instead of enclosing the target in a UI frame.
  c.clearRect(-195, -195, 390, 390);
  for (let i = 0; i < 5; i++) {
    const x = -w + i * plank;
    const top = -h - rand() * 5, bottom = h + rand() * 5;
    c.save();
    c.fillStyle = "#511b18";
    c.fillRect(x, top, plank, bottom - top + 5);
    c.beginPath();
    c.rect(x, top, plank, bottom - top);
    c.clip();
    const g = c.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, "#ffba65");
    g.addColorStop(0.22, i % 2 ? "#ffe3a0" : "#ffda90");
    g.addColorStop(0.77, i % 2 ? "#ffbd76" : "#ffcf89");
    g.addColorStop(1, "#cc6e4e");
    c.fillStyle = g;
    c.fillRect(x, top, plank, bottom - top);
    for (let j = 0; j < 52; j++) {
      const a = x + rand() * plank,
        b = rand() * 460 - 260;
      c.beginPath();
      c.moveTo(a, b);
      c.bezierCurveTo(a - 4, b + 40, a + 5, b + 80, a, b + 180);
      c.strokeStyle = j % 2 ? "#a148291b" : "#fff5bb49";
      c.lineWidth = 0.6 + rand() * 2.7;
      c.stroke();
    }
    line(c, x + 1, top, x + 1, bottom, "#621f1a87", 3);
    line(c, x + 3, top, x + 3, bottom, "#fff6c6aa", 1.5);
    line(c, x, top, x + plank, top, "#fff6c6", 4);
    for (const y of [top + 10, bottom - 10]) {
      disk(c, x + plank / 2, y + 1, 3, "#ffda9c");
      disk(c, x + plank / 2, y, 3, ink);
    }
    c.restore();
  }
  for (let i = 0; i < 1700; i++) {
    c.fillStyle = i % 2 ? "#71312125" : "#fff9d344";
    c.fillRect(Math.floor(rand() * 2 * w - w), Math.floor(rand() * 2 * h - h), rand() * 2, rand() * 8);
  }
  const shade = c.createRadialGradient(0, 0, 118, 0, 0, 214);
  shade.addColorStop(0, "#e15c2300");
  shade.addColorStop(1, "#760f2cc9");
  c.fillStyle = shade;
  c.fillRect(-w, -h, 2 * w, 2 * h);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) line(c, d * (90 + i * 8), -158, d * (85 + i * 8), -148, "#6b2d30", 4);
  }
  c.fillStyle = "#662f30";
  c.textAlign = "center";
  c.font = "italic 1000 15px Arial";
  c.fillText("L A N E   0 " + (lane + 1), 0, -148);
  for (const ring of RINGS.slice(2).reverse()) {
    disk(c, 0, 0, ring.radius * R, ring.score % 2 ? "#ff75372b" : "#fff8cf59", ink, 2 * LINE * R);
  }
  for (const d of [-1, 1]) {
    c.font = "italic 900 16px Arial";
    c.fillStyle = ink;
    for (let i = 2; i < 6; i++) c.fillText(RINGS[i].score, 0, (d * (RINGS[i].radius + RINGS[i - 1].radius) * R) / 2 + 5);
  }
  c.restore();
}

function paint(c, history, game, called, sudden) {
  const closed = closuresOf(history, history.length, game.rules.throws, game.division);
  const outer = RINGS[1].radius * R,
    inner = RINGS[0].radius * R;
  for (const cut of history) {
    if (!cut.stuck || cut.half !== Number(history.length >= 5)) continue;
    const [x, y] = point(cut.landing.x, cut.landing.y);
    line(c, x, y - 14, x - 1, y + 14, "#78233188", 2);
  }
  for (const t of CLUSTERS) {
    const [x, y] = point(t.x, t.y);
    const shut = closed.cluster.has(t.id);
    disk(c, x, y, outer, shut || closed.five.has(t.id) ? "#705367" : "#fff7ce", ink, 2 * LINE * R);
    disk(c, x, y, inner, shut || closed.bull.has(t.id) ? ink : "#fa1839");
    if (shut || closed.bull.has(t.id)) cross(c, x, y, shut ? 8 : 3);
    else if (closed.five.has(t.id)) disk(c, x, y, outer - 4, null, "#c49a9a", 1);
  }
  for (const k of KILLS) {
    const [x, y] = point(k.x, k.y),
      selected = called === k.id;
    const open = sudden ? selected : canCall(k.id, history, game.rules.throws);
    disk(c, x, y, k.outer * R + 3, ink, "#fff7df", 1.5);
    disk(c, x, y, k.outer * R, open ? "#116df8" : "#6e5b71");
    disk(c, x, y, k.inner * R, open ? cyan : "#b9aeba");
    if (!open) cross(c, x, y, 6);
    else {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      for (const d of [-1, 1])
        for (const e of [-1, 1]) {
          line(c, d * 6, e * 11, d * 11, e * 11, ink, 3);
          line(c, d * 11, e * 6, d * 11, e * 11, ink, 3);
          line(c, d * 6, e * 11, d * 11, e * 11, cyan, 1.5);
          line(c, d * 11, e * 6, d * 11, e * 11, cyan, 1.5);
        }
      c.restore();
      if (selected) {
        disk(c, x, y, 19, null, ink, 5);
        disk(c, x, y, 19, null, cyan, 3);
        for (const d of [-1, 1]) line(c, x + d * 19, y, x + d * 26, y, ink, 3);
      }
    }
  }
}

// The score is already final. Draw a short ink burst behind the axe, then
// let the hot fragments arc downwards. No additional canvas or idle timer.
const star = new Path2D("M0 -12L2 -2L9 0L2 2L0 12L-2 2L-9 0L-2 -2Z");
const spark = new Path2D("M-1 -3L22 0L0 3L-7 1Z");
const glints = {
  4: { count: 8, reach: 0.42, hue: "#ffb641", edge: "#ab480b" },
  5: { count: 17, reach: 0.72, hue: "#ffce18", edge: "#9f3c06" },
  6: { count: 28, reach: 0.88, hue: "#ff4120", edge: "#96210a" },
  kill: { count: 38, reach: 1, hue: cyan, edge: "#084fb9" },
};

// Each cut tapers towards its tail. Two staggered waves echo the painted
// target on a bull. Draw them on the existing effects surface behind the axe.
function wave(c, t, radius, color, arcs) {
  if (t < 0 || t >= 1) return;
  const r = 16 + radius * (1 - (1 - t) ** 2);
  c.save();
  c.globalAlpha = Math.min(1, (1 - t) * 2);
  c.rotate(t * 1.9);
  const step = 2 * Math.PI / arcs;
  for (let i = 0; i < arcs; i++) {
    c.beginPath();
    c.arc(0, 0, r, 0, step * 0.84);
    c.arc(0, 0, r - (1 - t) * 12, step * 0.84, step * 0.61, true);
    c.quadraticCurveTo(r * 0.65, r * 0.46, r, 0);
    c.fillStyle = color;
    c.fill();
    c.rotate(step);
  }
  c.restore();
}

function flare(c, x, y, t, score) {
  const { count, reach, hue, edge } = score >= 7 ? glints.kill : glints[score];
  c.save();
  c.translate(x, y);
  const speed = 1 - (1 - t) ** 3;
  const flash = Math.max(0, 1 - t * 2.35);
  if (score === 5) wave(c, t * 1.4, 86, "#ffdc38", 5);
  if (score === 6) {
    wave(c, t * 1.25, 125, "#e22a12", 6);
    wave(c, (t - 0.13) * 1.3, 97, "#fff6a7", 6);
  }
  if (flash && score >= 5) {
    c.save();
    c.scale(reach, reach);
    c.globalAlpha = flash * 0.67;
    disk(c, 0, 0, 34 + speed * 70, "#fff9c3");
    disk(c, 0, 0, 44 + speed * 92, null, hue, 9);
    c.beginPath();
    for (let i = 0; i < 48; i++) {
      const angle = (i * Math.PI) / 24;
      const r = i % 2 ? 35 + speed * 32 : 88 + speed * (38 + ((i * 49) % 94));
      c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    c.closePath();
    c.fillStyle = hue;
    c.fill();
    c.strokeStyle = edge;
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  c.globalAlpha = Math.min(1, (1 - t) * 3.5);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    const distance = 15 + reach * speed * (45 + ((i * 47) % 155));
    const glint = i % 3 === 0;
    c.save();
    c.translate(Math.cos(angle) * distance, Math.sin(angle) * distance + t * (128 * t - 55));
    c.rotate(glint ? angle + t * 3 : angle);
    const k = (0.5 + (i % 4) * 0.26) * (score === 4 ? 0.6 : 1);
    c.scale(k * (glint ? 1 : 2.8 - t * 2.65), k);
    c.fillStyle = glint ? "#fffbe3" : i % 2 ? hue : "#ffcc30";
    c.strokeStyle = i % 2 || glint ? edge : "#862608";
    c.lineWidth = 1.45;
    c.fill(glint ? star : spark);
    c.stroke(glint ? star : spark);
    c.restore();
  }
  c.restore();
}

export class Board {
  constructor(root) {
    const canvas = root.querySelector("canvas");
    this.surface = canvas;
    this.base = canvas.getContext("2d");
    this.fx = canvas.nextElementSibling.getContext("2d");
    this.wood = document.createElement("canvas");
    const scale = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.base, this.fx, this.wood.getContext("2d")]) {
      // Extend only the effects layer down to the thrower (180% in CSS).
      c.canvas.width = Math.round(390 * scale);
      c.canvas.height = Math.round((c === this.fx ? 702 : 390) * scale);
      c.translate(c.canvas.width / 2, c.canvas.width / 2);
      c.scale(scale, scale);
    }
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  draw(history, game, called, sudden) {
    const lane = Number(history.length >= 5);
    if (this.lane !== lane) {
      timber(this.wood.getContext("2d"), lane);
      this.lane = lane;
    }
    this.opponent = game.actor === "opponent";
    this.lift = 0;
    const gearId = this.opponent ? "house" : game.gearId;
    if (this.gear !== gearId) {
      this.gear = gearId;
      this.mesh = hatchet(AXE_EQUIPMENT[gearId], R * BLADE.halfLength);
    }
    this.base.clearRect(-195, -195, 390, 390);
    this.base.drawImage(this.wood, -195, -195, 390, 390);
    paint(this.base, history, game, called, sudden);
    this.clear();
  }
  clear() {
    this.fx.clearRect(-196, -196, 392, 704);
  }
  position({ x, y }) {
    return { left: 50 + (x * R * 100) / 390, top: 50 + (y * R * 100) / 390 };
  }
  tappedKill(x, y) {
    const box = this.surface.getBoundingClientRect();
    return KILLS.find(
      (k) =>
        Math.hypot(((x - box.left) * 390) / box.width - 195 - k.x * R, ((y - box.top) * 390) / box.height - 195 - k.y * R) < 24
    );
  }
  aim(phase, aim, marker, target) {
    const c = this.fx;
    // The held pose below the board stays still while the guides sweep.
    if (phase === "power") this.clear();
    else c.clearRect(-196, -196, 392, 392);
    const [x, y] = point(aim.x, aim.y);
    const color = "#ffdc16";
    if (phase === "x" || phase === "y") {
      const horizontal = phase === "x";
      c.save();
      if (!horizontal) c.transform(0, 1, 1, 0, 0, 0);
      const pos = horizontal ? x : y,
        goal = (horizontal ? target.x : target.y) * R;
      for (const d of [-1, 1]) {
        c.save();
        c.scale(1, d);
        c.translate(goal, 0);
        path(c, "M-9 -172H9L0 -159Z", color, ink, 2);
        c.restore();
      }
      line(c, pos, -157, pos, 157, ink, 5);
      line(c, pos, -157, pos, 157, Math.abs(pos - goal) < 6 ? "#29ff99" : "white", 2.6);
      c.restore();
      if (!horizontal) {
        c.setLineDash([5, 5]);
        line(c, x, -159, x, 159, ink, 3);
        line(c, x, -159, x, 159, color, 1.6);
        c.setLineDash([]);
      }
    }
    const [u, v] = point(marker.x, marker.y);
    const r = BLADE.halfLength * R;
    line(c, u, v - r, u, v + r, ink, 7);
    line(c, u, v - r, u, v + r, "white", 3.5);
    for (const d of [-1, 1]) {
      line(c, u + d * 6, v, u + d * 13, v, ink, 5);
      line(c, u + d * 6, v, u + d * 13, v, color, 2.6);
    }
  }

  // At travel zero the same mesh sits in the foreground. Only its
  // presentation follows the finger, never the locked landing point.
  hold(shot, progress) {
    this.lift = Math.min(1, progress * 3);
    if (shot) this.aim("power", shot.aim, shot.aim);
    const project = viewOf(shot, R, 0, 0, this.lift);
    drawHatchet(this.fx, this.mesh, project, 0);
    drawHand(this.fx, project([0, 68, -37]));
  }

  flight(shot, t) {
    this.clear();
    if (this.reduced) return;
    const progress = shot.called ? (t < 0.45 ? t * 1.38 : 0.621 + ((t - 0.45) * 0.379) / 0.55) : t;
    drawHatchet(this.fx, this.mesh, viewOf(shot, R, progress, 0, this.lift, this.opponent), Math.max(0, 1 - (1 - progress) * 4));
  }

  impact(shot, ms) {
    const c = this.fx;
    this.clear();
    const [x, y] = point(shot.landing.x, shot.landing.y);
    const t = this.reduced ? 1 : Math.min(1, ms / 520);
    const h = R * BLADE.halfLength;
    const accent = shot.called ? cyan : shot.score === 6 ? "#f14222" : "#ffd462";
    c.save();
    c.translate(x, y);
    if (shot.stuck) {
      // Contact stays on the scoring line while the handle settles.
      c.save();
      c.scale(0.44, 1);
      disk(c, 0, 0, h + 3, "#31120550");
      c.restore();
      line(c, -1, -h - 2, 0, h + 2, "#511909", 4);
      line(c, -2, -h, -2, h, "#ffecb1", 1.35);
      for (const d of [-1, 1]) {
        line(c, 0, d * h, -4, d * (h + 5), "#612e16", 1.6);
        line(c, -4, d * (h + 5), -5, d * (h + 10), "#773f21", 0.9);
      }
      if (t < 0.6 && shot.score) {
        c.globalAlpha = 1 - t / 0.6;
        disk(c, 0, 0, 12 + 124 * t, null, accent, 4 - 4 * t);
        disk(c, 0, 0, 22 + 132 * t, null, "#fff7dd", 1.2);
      }
    }
    c.restore();
    if (t < 1 && shot.score >= 4) flare(c, x, y, t, shot.score);
    if (shot.stuck || t < 1) {
      drawHatchet(c, this.mesh, viewOf(shot, R, 1, this.reduced ? 1200 : ms), shot.stuck ? 1 : 1 - t);
    }
    if (shot.stuck && t < 1) {
      c.save();
      c.translate(x, y);
      c.globalAlpha = (1 - t) ** 1.4;
      for (let j = 0; j < 22; j++) {
        const a = 2.4 * j,
          d = t * (70 + ((j * 43) % 100));
        c.save();
        c.translate(Math.cos(a) * d, Math.sin(a) * d + 104 * t * t - 39 * t);
        c.rotate(a + 8 * t);
        c.scale(0.38 + (j % 4) * 0.28, 0.52 + (j % 3) * 0.24);
        path(c, "M-6 0L-1 -2L7 1L-2 3Z", ["#c87b32", "#ffc263", "#ffebae"][j % 3], "#612c0d", 1);
        c.restore();
      }
      c.restore();
    }
  }
}
