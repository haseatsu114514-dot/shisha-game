import { viewOf, hatchet, drawHatchet, handCamera, gripPose, inHand } from "./hatchet.js";
import { drawHands, rivalCamera } from "./arms.js";
import { RINGS, LINE, BLADE, BOARD, KILLS, CLUSTERS, closuresOf, canCall } from "../minigames/axe-model.js";
import { AXE_EQUIPMENT } from "../minigames/axe-equipment.js";

// Both canvases share the same square in portrait. One board unit = outer scoring radius.
const R = 134,
  ink = "#241820",
  cyan = "#47f7ff";
export const houseMesh = hatchet(AXE_EQUIPMENT.house, R * BLADE.halfLength);
// How far the arm lifts as the finger lands, and how fast it gets there.
const RAISED = .62, LIFT_MS = 28;
// From letting go to the axe leaving the hand. The last part is the fast one.
export const SWING_MS = 152;
export const DRIVE_MS = 120;
export const FLIGHT_MS = 380;
const JOIN_MS = 72, FOLLOW_MS = 240;

// Key poses of the fist, placed in widths of the playfield. A climbing finger
// draws the axe back over the shoulder. Letting go chops it down in front of
// the target, and the empty hand follows through. Bare points bend the path.
const PATH = {
  beside: { x: .82, y: .67 },
  cocked: { x: .8, y: .76, tilt: 30, scale: 1.15 },
  over: { x: .77, y: .48 },
  letGo: { x: .645, y: .81, tilt: -15, scale: .94 },
  past: { x: .49, y: 1.33 },
  through: { x: .18, y: 2.45, tilt: -58, scale: 1.14 },
};

const mix = (a, b, t) => a + (b - a) * t;
const arc = (a, via, b, t, turn = t) => ({
  x: mix(mix(a.x, via.x, t), mix(via.x, b.x, t), t),
  y: mix(mix(a.y, via.y, t), mix(via.y, b.y, t), t),
  tilt: mix(a.tilt, b.tilt, turn),
  scale: mix(a.scale, b.scale, t),
});
const midway = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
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

// Use the actual back wall behind the game for the lit wood under the rings.
let venue;
export function loadVenue() {
  if (!venue || (venue.complete && !venue.naturalWidth)) {
    venue = new Image();
    venue.src = new URL("../../axe-rush/lane.webp", import.meta.url);
  }
  return venue;
}

function timber(c, lane) {
  const w = BOARD.right * R, h = BOARD.bottom * R;
  c.save();
  c.clearRect(-195, -195, 390, 390);
  c.fillStyle = "#3c2013";
  c.fillRect(-w, -h, 2 * w, 2 * h + 5);
  c.save();
  if (lane) c.scale(-1, 1);
  c.drawImage(venue, 279, 477, 329, 340, -w, -h, 2 * w, 2 * h);
  c.restore();
  const shade = c.createRadialGradient(-5, -38, 44, 0, 0, 239);
  shade.addColorStop(0, "#fff1bd8c");
  shade.addColorStop(.62, "#ffdc9460");
  shade.addColorStop(1, "#30120da8");
  c.fillStyle = shade;
  c.fillRect(-w, -h, 2 * w, 2 * h);
  for (const x of [-w + 10, w - 10]) {
    for (const y of [-h + 10, h - 10]) {
      disk(c, x, y, 3.3, "#33231b", "#ffc88d", 1);
      line(c, x - 1, y + 1, x + 1, y - 1, "#927b69", 1.5);
    }
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) line(c, d * (90 + i * 8), -158, d * (85 + i * 8), -148, "#4f2c20", 4);
  }
  c.fillStyle = "#392115";
  c.textAlign = "center";
  c.font = "italic 1000 15px Arial";
  c.fillText("L A N E   0 2", 0, -148);
  for (const ring of RINGS.slice(2).reverse()) {
    disk(c, 0, 0, ring.radius * R, ring.score % 2 ? "#b3561610" : "#fff1bf38", ink, 2 * LINE * R);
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
  // Keep the declared blue in the light after the brief announcement.
  // Paint only the wood, so the moving guides and the blade stay bright.
  const target = called && KILLS.find(k => k.id === called);
  if (target) {
    const [x, y] = point(target.x, target.y);
    const focus = c.createRadialGradient(x, y, 20, x, y, 106);
    focus.addColorStop(0, "#12365a00");
    focus.addColorStop(.36, "#11254237");
    focus.addColorStop(1, "#0d17315c");
    c.fillStyle = focus;
    c.fillRect(BOARD.left * R, BOARD.top * R, 2 * BOARD.right * R, 2 * BOARD.bottom * R);
  }
}

// Use the same closures and wood as the original turn, before the cut was made.
// The caller centres the 390-unit square and adds markers in board units.
export function drawReviewBoard(c, session, index) {
  const shot = session.shots[index];
  timber(c, shot.half);
  paint(c, session.shots.slice(0, index), session, shot.called, false);
  c.scale(R, R);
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

// Slow the whole throw around the half turn, then carry the steel through
// the last stretch faster. Time stays monotone and both endpoints are fixed.
function killTravel(t) {
  const turn = 2 * Math.PI;
  return t - .28 * t * (1 - t) + .58 * Math.sin(turn * t) / turn;
}

// The rays converge on the actual bite, even when only one end of the
// blade clips the blue. All motion comes from the throw clock (also on pause).
function killFocus(c, x, y, t, strength) {
  c.save();
  c.globalAlpha = strength;
  const shade = c.createRadialGradient(x, y, 10, 0, 0, 396);
  shade.addColorStop(0, "#1033a844");
  shade.addColorStop(.38, "#091954a6");
  shade.addColorStop(.72, "#070d32cc");
  shade.addColorStop(1, "#080e3400");
  disk(c, 0, 0, 396, shade);
  c.translate(x, y);
  for (let i = 0; i < 34; i++) {
    c.rotate(2.4);
    const start = 66 + (i * 67 % 128) + 98 * (1 - t);
    const length = 62 + (i * 41 % 148);
    const w = i % 3 ? 1.5 : 4;
    c.beginPath();
    c.moveTo(start, 0);
    c.lineTo(start + length, -w);
    c.lineTo(start + length * .76, 0);
    c.lineTo(start + length, w);
    c.fillStyle = i % 3 ? "#7beaff9c" : "#348bffab";
    c.fill();
    if (!(i % 3)) line(c, start + 22, 4, start + length * .87, 8, "#dcffffb5", 1);
  }
  c.restore();
}

// Trace the projected steel and the fast-moving butt of the handle separately.
// Each stripe narrows to a point at the oldest sample of the same 3D swing.
function killTrail(c, at, progress) {
  const span = Math.min(.26, progress);
  const steps = 16;
  const sweep = Array.from({ length: steps + 1 }, (_, i) => at(progress - span * (1 - i / steps)));
  c.save();
  c.globalAlpha = Math.min(1, progress * 9, (1 - progress) * 8);
  function stripe(y, z, width, color) {
    c.beginPath();
    for (const project of sweep) {
      const p = project([0, y, z]);
      c.lineTo(p.x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const p = sweep[i]([0, y - width * i / steps, z]);
      c.lineTo(p.x, p.y);
    }
    c.fillStyle = color;
    c.fill();
  }
  stripe(106, -39, 58, "#1645e7ae");
  stripe(106, -39, 26, "#00cbff");
  stripe(104, -39, 8, "#deffff");
  stripe(116, -39, 3, cyan);
  stripe(13, 0, 28, "#00dfffaa");
  stripe(-12, 0, 3, "#eeffff");
  // Flecks leave the outside of the sweep and drift away as the blade turns.
  for (let i = 0; i < 12; i++) {
    const age = (progress * 3 + i * .618) % 1;
    const p = at(progress - age * span)([0, 106 + (12 + i * 3) * age, -39]);
    const size = (.2 + i % 4 * .1) * Math.sin(Math.PI * age);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(age * 4);
    c.scale(size, size * 1.8);
    c.fillStyle = i % 3 ? "#b8ffff" : "#ffdf66";
    c.fill(star);
    c.restore();
  }
  const head = sweep[steps]([0, 0, -22]);
  const light = c.createRadialGradient(head.x, head.y, 7, head.x, head.y, 82);
  light.addColorStop(0, "#f4ffff");
  light.addColorStop(.32, "#15eeffdf");
  light.addColorStop(1, "#125eff00");
  disk(c, head.x, head.y, 82, light);
  c.restore();
}

function bladeGlint(c, p, size) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(-.24);
  c.scale(size * 1.8, size);
  c.fillStyle = "#03caff";
  c.fill(star);
  c.scale(.89, .64);
  c.fillStyle = "#fff";
  c.fill(star);
  c.restore();
}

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
    c.globalAlpha = flash * .44;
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
    const distance = 28 + reach * speed * (45 + ((i * 47) % 155));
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

const split = new Path2D("M-3 -2L-9 7L-6 6L-13 18L-2 6L-5 7L2 -2Z");
const chip = new Path2D("M-10 0L-4 -3L5 -2L11 1L2 3Z");
const facet = new Path2D("M-10 0L-4 -3L5 -2L1 0Z");

// A lip of loose shavings covers the sunken steel. A second, smaller spray
// follows the grip hitting the floor. Both settle into the same bedding.
function bedding(c, x, y, ms, handle = false) {
  if (ms < 0) return;
  c.save();
  c.translate(x, y);
  if (handle) c.scale(.72, .58);
  for (let i = 0; i < (handle ? 7 : 24); i++) {
    const side = i % 2 ? -1 : 1;
    const loose = i >= (handle ? 3 : 10);
    const duration = 200 + i * 53 % 230;
    const t = loose ? Math.min(1, ms / duration) : 0;
    const lift = duration ** 2 * .0015 * t * (1 - t);
    const dx = side * (i % 10 * 2.8 + t * (30 + i * 29 % 63));
    const dy = (i * 7 % 9) - 3 + t * (i * 19 % 35 - 18);
    c.save();
    c.translate(dx, dy);
    c.scale(.5 + i % 4 * .14, .42 + i % 3 * .15);
    c.fillStyle = "#2a1008a0";
    c.fill(chip);
    c.restore();
    c.save();
    c.translate(dx, dy - lift - 1);
    c.rotate(side * (i * 2.4 + t * (5 + i % 4)));
    c.scale(.5 + i % 4 * .15, (.5 + i % 3 * .2) * (.45 + .55 * Math.abs(Math.cos(i + t * 11))));
    c.fillStyle = i % 3 ? "#9a5b2c" : "#cd914c";
    c.fill(chip);
    c.strokeStyle = "#4b230e";
    c.lineWidth = 1.2;
    c.stroke(chip);
    c.fillStyle = i % 2 ? "#ffdf99" : "#f1bd79";
    c.fill(facet);
    c.restore();
  }
  c.restore();
}

// The fibres split on contact, even while the blade is held still. Long
// splinters tumble out to either side, then fall faster than the fine dust.
function splinters(c, ms) {
  const t = ms / 520;
  if (t >= 1) return;
  c.save();
  if (ms < 110) {
    const flash = 1 - ms / 110;
    const glow = c.createRadialGradient(0, 0, 6, 0, 0, 88 - 30 * flash);
    glow.addColorStop(0, "#fffdce");
    glow.addColorStop(.32, "#ffb43bcd");
    glow.addColorStop(.76, "#45140066");
    glow.addColorStop(1, "#35100000");
    c.globalAlpha = flash;
    disk(c, 0, 0, 90, glow);
  }
  const spread = 1 - (1 - t) ** 3;
  for (let i = 0; i < 28; i++) {
    const side = i % 2 ? -1 : 1;
    const angle = ((i * 17) % 29 - 17) * .09;
    const distance = 12 + i % 6 * 4 + spread * (52 + (i * 47) % 126);
    c.save();
    c.translate(side * Math.cos(angle) * distance, Math.sin(angle) * distance + (i < 12 ? 295 : 160) * t * t);
    c.rotate(side * (angle + t * (5 + i % 7)));
    c.globalAlpha = (1 - t) ** 1.4;
    if (i < 12) {
      const size = .64 + (i % 5) * .16;
      c.scale(size, size * (.38 + .62 * Math.abs(Math.cos(i + 12 * t))));
      c.fillStyle = i % 3 ? "#ae5522" : "#e8943d";
      c.fill(chip);
      c.strokeStyle = "#4b1d09";
      c.lineWidth = 1.5;
      c.stroke(chip);
      c.fillStyle = "#ffebad";
      c.fill(facet);
    } else {
      c.fillStyle = i % 3 ? "#fff2be" : "#6d2d0e";
      c.fillRect(-2, -1, 4 + (i % 4) + Math.max(0, 17 - ms * .18), 2);
    }
    c.restore();
  }
  c.restore();
}

export class Board {
  constructor(root) {
    const canvas = root.querySelector(".board canvas");
    this.surface = canvas;
    this.hand = root.querySelector(".hand");
    this.playfield = this.hand.parentElement;
    this.hand.style.transformOrigin = `${100 * gripPose.x / gripPose.size}% ${100 * gripPose.y / gripPose.size}%`;
    this.rival = root.querySelector(".cut canvas");
    this.base = canvas.getContext("2d");
    this.fx = canvas.nextElementSibling.getContext("2d");
    this.wood = document.createElement("canvas");
    const scale = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.base, this.fx, this.wood.getContext("2d")]) {
      // The effects canvas extends below the target to include the thrower.
      c.canvas.width = Math.round(390 * scale);
      c.canvas.height = Math.round((c === this.fx ? 702 : 390) * scale);
      c.translate(c.canvas.width / 2, c.canvas.width / 2);
      c.scale(scale, scale);
    }
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  frame(wide) {
    if (wide === this.wide) return;
    this.wide = wide;
    // Cover the lane at either distance, with room above for the rotating
    // handle. The close shot fills 34/39 of the screen with the target.
    const margin = wide ? .45 : .34;
    const span = wide ? 2 : 1.16;
    const scale = this.fx.canvas.width / (390 * span);
    Object.assign(this.fx.canvas.style, { width: span * 100 + "%", top: -margin * 100 + "%" });
    this.fx.setTransform(scale, 0, 0, scale, this.fx.canvas.width / 2, 390 * (.5 + margin) * scale);
  }

  draw(history, game, called, sudden) {
    const lane = Number(history.length >= 5);
    if (this.lane !== lane) {
      timber(this.wood.getContext("2d"), lane);
      this.lane = lane;
    }
    this.opponent = game.actor === "opponent";
    this.frame(this.opponent || game.tutorial);
    this.camera = null;
    this.stopRaising();
    this.drawn = 0;
    delete this.hand.dataset.released;
    this.hand.removeAttribute("data-held");
    this.hand.style.removeProperty("transform");
    if (this.gear !== game.gearId) {
      this.gear = game.gearId;
      this.equipped = this.gear === "house" ? houseMesh : hatchet(AXE_EQUIPMENT[this.gear], R * BLADE.halfLength);
      drawHands(this.hand, this.equipped);
    }
    this.mesh = this.opponent ? houseMesh : this.equipped;
    this.base.clearRect(-195, -195, 390, 390);
    this.base.drawImage(this.wood, -195, -195, 390, 390);
    paint(this.base, history, game, called, sudden);
    this.clear();
  }
  clear() {
    this.fx.save();
    this.fx.resetTransform();
    this.fx.clearRect(0, 0, this.fx.canvas.width, this.fx.canvas.height);
    this.fx.restore();
  }
  position({ x, y }) {
    return { left: 50 + (x * R * 100) / 390, top: 50 + (y * R * 100) / 390 };
  }
  /** Where the lit wood ends inside the square canvas, as clip-path insets. */
  edge() {
    const { left, top } = this.position({ x: BOARD.right, y: BOARD.bottom });
    return `${100 - top}% ${100 - left}%`;
  }
  tappedKill(x, y) {
    const box = this.surface.getBoundingClientRect();
    // Keep a finger-sized tap area even with the lanes in view.
    const unit = box.width / 390;
    return KILLS.find(
      (k) => Math.hypot(x - box.left - (195 + k.x * R) * unit, y - box.top - (195 + k.y * R) * unit) < Math.max(22, 24 * unit)
    );
  }
  aim(phase, aim, marker, target) {
    const c = this.fx;
    this.clear();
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

  // An open hand waits at the handle. The arm lifts as soon as a finger lands,
  // then draws back over the shoulder as the finger climbs. Without a finger it
  // comes back down. The aim never moves.
  hold(shot, progress = null) {
    if (!progress) {
      // The resting fist sits lower in the full lane than in the lesson.
      // Locate it once in playfield coordinates, before any arm transforms.
      const hand = this.hand, width = this.playfield.clientWidth;
      const size = hand.offsetWidth / gripPose.size;
      this.rest = {
        x: (hand.offsetLeft + size * gripPose.x) / width,
        y: (hand.offsetTop + size * gripPose.y) / width,
        tilt: 0,
        scale: 1,
      };
      this.unit = size / width;
      // A longer axe swings lower, so its head stays clear of the score.
      const drop = 198 * this.unit - .363;
      this.path = Object.fromEntries(Object.entries(PATH).map(([name, pose]) => [name, { ...pose, y: pose.y + drop }]));
      this.field = null;
      this.aim("power", shot.aim, shot.aim);
    }
    this.goal = progress === null ? 0 : this.reduced ? .12 : mix(RAISED, 1, Math.min(1, progress * 2.5));
    if (this.reduced) this.drawn = this.goal;
    if (!this.raising) this.raise();
  }

  // Spring toward the goal, which can keep moving. The fingers close in the
  // same frame as the touch, and the weight of the axe follows them up.
  raise() {
    let last = performance.now(), speed = 0;
    const step = (now) => {
      const time = Math.max(0, now - last) / LIFT_MS, fade = Math.exp(-time);
      last = Math.max(last, now);
      const gap = this.drawn - this.goal, pull = speed + gap;
      this.drawn = this.goal + (gap + pull * time) * fade;
      speed = (speed - pull * time) * fade;
      const there = Math.abs(this.drawn - this.goal) + Math.abs(speed) < .002;
      if (there) this.drawn = this.goal;
      this.hand.toggleAttribute("data-held", this.drawn > 0);
      this.place(this.lifted(this.drawn));
      this.raising = there ? 0 : requestAnimationFrame(step);
    };
    step(last + 16);
  }
  stopRaising() {
    cancelAnimationFrame(this.raising);
    this.raising = 0;
  }

  lifted(draw) {
    return arc(this.rest, this.path.beside, this.path.cocked, draw);
  }

  stroke(ms) {
    const { cocked, over, letGo, past, through } = this.path;
    if (ms > SWING_MS) return arc(letGo, past, through, 1 - (1 - Math.min(1, (ms - SWING_MS) / FOLLOW_MS)) ** 2);
    // The heavy head lags behind the fist, then whips over.
    const t = ms / SWING_MS;
    const down = arc(cocked, over, letGo, t ** 1.7, t ** 2.7);
    if (ms >= JOIN_MS) return down;
    // A quick flick lets go while the arm is still rising. Join from there.
    const from = this.lifted(this.drawn);
    return arc(from, midway(from, down), down, Math.sin((ms / JOIN_MS) * Math.PI / 2));
  }

  // A percentage here is one of the hand's own size.
  place({ x, y, tilt, scale }) {
    const k = 100 / (gripPose.size * this.unit);
    this.hand.style.transform =
      `translate(${(x - this.rest.x) * k}%, ${(y - this.rest.y) * k}%) rotate(${tilt}deg) scale(${scale})`;
  }

  swing(ms, shot) {
    this.stopRaising();
    this.hand.toggleAttribute("data-held", true);
    this.place(this.stroke(ms));
    if (!shot) return;
    this.aim("power", shot.aim, shot.aim);
    this.sweep(ms);
  }

  // The blade leaves a crescent behind it, thin at the tail. The tail catches
  // up once the axe has left the hand.
  sweep(ms) {
    const from = Math.max(JOIN_MS, ms - 72), to = Math.min(ms, SWING_MS), steps = 14;
    if (from >= to) return;
    if (!this.field) {
      const field = this.playfield.getBoundingClientRect(), board = this.surface.getBoundingClientRect();
      this.field = new DOMMatrix().translate(-195, -195).scale(390 / board.width)
        .translate(field.left - board.left, field.top - board.top).scale(field.width);
    }
    const edge = [], back = [];
    for (let i = 0; i <= steps; i++) {
      const { x, y, tilt, scale } = this.stroke(mix(from, to, i / steps));
      const fist = this.field.translate(x, y).rotate(tilt + gripPose.angle * 180 / Math.PI).scale(scale * this.unit);
      edge.push(fist.transformPoint(inHand([0, -13, 0])));
      back.push(fist.transformPoint(inHand([0, 13, 0])));
    }
    const c = this.fx, tail = edge[0], tip = edge[steps];
    const crescent = (width, color, alpha) => {
      const glow = c.createLinearGradient(tail.x, tail.y, tip.x, tip.y);
      glow.addColorStop(0, color + "00");
      glow.addColorStop(1, color + alpha);
      c.fillStyle = glow;
      c.beginPath();
      for (const p of edge) c.lineTo(p.x, p.y);
      for (let i = steps; i > 0; i--) {
        const t = width * (i / steps) ** 1.5;
        c.lineTo(mix(edge[i].x, back[i].x, t), mix(edge[i].y, back[i].y, t));
      }
      c.fill();
    };
    crescent(1, "#ff9039", "a8");
    crescent(.3, "#fff1b4", "f0");
  }

  flight(shot, t, ms) {
    this.clear();
    if (this.reduced) return;
    const kill = shot.outcome === "killshot";
    const progress = kill ? killTravel(t)
      : this.opponent && shot.called ? (t < 0.45 ? t * 1.38 : 0.621 + ((t - 0.45) * 0.379) / 0.55) : t;
    if (!this.camera) {
      // Sample the exact release pose even if a frame skipped past it.
      if (!this.opponent) this.swing(SWING_MS);
      this.camera = this.opponent ? rivalCamera(this.rival, this.surface) : handCamera(this.hand, this.surface);
      if (!this.opponent) this.hand.dataset.released = "true";
    }
    if (!this.opponent) {
      // The arm finishes its stroke well before the axe reaches the board.
      this.swing(SWING_MS + ms);
      this.sweep(SWING_MS + ms);
    }
    const at = (p) => viewOf(shot, R, p, 0, this.opponent, this.camera);
    const project = at(progress);
    // Sweep the grip and cutting edge through the last fraction of a turn.
    // The smear follows the projected mesh and contracts as the axe recedes.
    if (kill) {
      killFocus(this.fx, ...point(shot.landing.x, shot.landing.y), progress, Math.min(1, t * 5));
      killTrail(this.fx, at, progress);
    } else if (progress < .98) {
      const c = this.fx;
      const span = this.opponent ? .014 : .013;
      const trail = Array.from({ length: 6 }, (_, i) => at(Math.max(0, progress - (6 - i) * span)));
      trail.push(project);
      c.save();
      c.lineCap = "round";
      for (const [a, b, color] of [
        [[0, 39, -38], [0, 103, -39], "#271726"],
        [[0, -13, 0], [0, 13, 0], "#fff4d4"],
      ]) {
        c.fillStyle = color;
        let left = trail[0](a), right = trail[0](b);
        for (let i = 1; i < trail.length; i++) {
          const start = right;
          c.beginPath();
          c.moveTo(left.x, left.y);
          c.lineTo(right.x, right.y);
          left = trail[i](a);
          right = trail[i](b);
          c.lineTo(right.x, right.y);
          c.lineTo(left.x, left.y);
          const fade = (i / 6) ** 2 * Math.min(1, (.98 - progress) * 8);
          c.globalAlpha = .34 * fade;
          c.fill();
          c.globalAlpha = .65 * fade;
          line(c, start.x, start.y, right.x, right.y, "#ffdf9d", 2.5);
        }
      }
      c.restore();
    }
    if (shot.dropReason === "short") {
      this.onFloor(shot, project, progress, 0);
      return;
    }
    const shadow = this.opponent ? 1 - (1 - progress) * 4 : 1 - (1 - progress) * 1.85;
    drawHatchet(this.fx, this.mesh, project, Math.max(0, shadow));
    if (kill) bladeGlint(this.fx, project([0, -13, 0]), 1.8 * Math.sin(Math.PI * progress));
  }

  onFloor(shot, project, progress, ms) {
    const c = this.fx;
    const ground = viewOf(shot, R, 1, 600);
    const head = ground([0, 0, -51]), end = ground([0, 101, -39]);
    const lip = head.y - 5;
    const shade = Math.max(0, 1 - 3 * (1 - progress));
    c.save();
    c.globalAlpha = shade * .56;
    c.lineCap = "round";
    line(c, head.x, lip, end.x, end.y + 6, "#1b0c06", 12);
    c.fillStyle = "#170a05";
    c.beginPath();
    c.ellipse(head.x, lip, 39, 8, -.08, 0, 2 * Math.PI);
    c.fill();
    c.restore();
    c.save();
    if (shade > 0) {
      c.beginPath();
      c.rect(-390, -390, 780, 390 + lip);
      c.clip();
    }
    drawHatchet(c, this.mesh, project, 0);
    c.restore();
    if (progress === 1) {
      bedding(c, head.x, lip, ms);
      bedding(c, end.x, end.y + 6, ms - 105, true);
    }
  }

  impact(shot, elapsed, hold) {
    if (shot.dropReason === "short") {
      const ms = this.reduced ? 600 : elapsed;
      this.clear();
      this.onFloor(shot, viewOf(shot, R, 1, ms), 1, ms);
      return;
    }
    // Keep the same resolution on a planted axe. Only a miss needs the
    // extra space below the lane, and only the opponent cuts to a close-up.
    if (this.opponent || !shot.stuck) this.frame(shot.score < 5);
    const c = this.fx;
    this.clear();
    const [x, y] = point(shot.landing.x, shot.landing.y);
    const ms = this.reduced ? 1200 : Math.max(0, elapsed - hold);
    const t = Math.min(1, ms / 520);
    const h = R * BLADE.halfLength;
    const accent = shot.called ? cyan : shot.score === 6 ? "#f14222" : "#ffd462";
    if (shot.outcome === "killshot" && !this.reduced && elapsed < 190) {
      // Carry the cyan sweep through hitstop until the wood burst takes over.
      const fade = 1 - elapsed / 190;
      killFocus(c, x, y, 1, fade);
      c.save();
      c.translate(x, y);
      wave(c, 1 - fade, 93, cyan, 4);
      c.restore();
      bladeGlint(c, { x, y }, fade * 6);
    }
    if (t > 0 && t < 1 && shot.score >= 4) flare(c, x, y, t, shot.score);
    if (shot.stuck) {
      c.save();
      c.translate(x, y);
      if (!this.reduced) splinters(c, elapsed);
      // Contact stays on the scoring line while the handle settles.
      c.save();
      c.scale(0.44, 1);
      disk(c, 0, 0, h + 3, "#31120550");
      c.restore();
      line(c, -1, -h - 2, 0, h + 2, "#511909", 4);
      line(c, -2, -h, -2, h, "#ffecb1", 1.35);
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, d);
        c.translate(0, h);
        c.fillStyle = "#50200e";
        c.fill(split);
        line(c, -5, 4, -13, 16, "#ffe9a8", 1);
        line(c, -6, 9, -4, 14, "#612e16", 1.3);
        c.restore();
      }
      if (t > 0 && t < 0.6 && shot.score) {
        c.globalAlpha = 1 - t / 0.6;
        disk(c, 0, 0, 12 + 124 * t, null, accent, 4 - 4 * t);
        disk(c, 0, 0, 22 + 132 * t, null, "#fff7dd", 1.2);
      }
      c.restore();
    }
    if (shot.stuck || t < 1) {
      drawHatchet(c, this.mesh, viewOf(shot, R, 1, ms), shot.stuck ? 1 : 1 - t);
    }
  }
}
