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
export const FLIGHT_MS = 216;
const JOIN_MS = 72;

// Key poses of the fist, placed in widths of the playfield. A climbing finger
// draws the axe back over the shoulder. Letting go chops it down past the
// target, and the empty hand follows through. Bare points only bend the path.
const BESIDE = { x: .82, y: .67 };
const COCKED = { x: .83, y: .76, tilt: 33, scale: 1.26 };
const OVER = { x: .77, y: .48 };
const LET_GO = { x: .645, y: .86, tilt: -15, scale: .94 };
const PAST = { x: .49, y: 1.33 };
const THROUGH = { x: .18, y: 2.45, tilt: -58, scale: 1.14 };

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
    const canvas = root.querySelector(".board canvas");
    this.surface = canvas;
    this.hand = root.querySelector(".hand");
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
    // Leave room for the rotating handle at the corners. In the wide shot
    // cover the whole lane so a miss can continue past the edge of the board.
    // The head clears the top of the board during an overhand release.
    const margin = wide ? .45 : .06;
    const span = wide ? 2 : 1 + 2 * margin;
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
    delete this.hand.dataset.held;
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

  // The arm lifts as soon as a finger lands, then draws back over the shoulder
  // as the finger climbs. Without a finger it comes back down. The aim never
  // moves.
  hold(shot, progress = null) {
    this.frame(true);
    if (!progress) {
      // The resting fist sits lower in the full lane than in the lesson.
      // Locate it once in playfield coordinates, before any arm transforms.
      const hand = this.hand, width = hand.parentElement.clientWidth;
      const size = hand.offsetWidth / gripPose.size;
      this.rest = {
        x: (hand.offsetLeft + size * gripPose.x) / width,
        y: (hand.offsetTop + size * gripPose.y) / width,
        tilt: 0,
        scale: 1,
      };
      this.unit = size / width;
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
    return arc(this.rest, BESIDE, COCKED, draw);
  }

  stroke(ms) {
    if (ms > SWING_MS) return arc(LET_GO, PAST, THROUGH, 1 - (1 - Math.min(1, (ms - SWING_MS) / FLIGHT_MS)) ** 2);
    // The heavy head lags behind the fist, then whips over.
    const t = ms / SWING_MS;
    const down = arc(COCKED, OVER, LET_GO, t ** 1.7, t ** 2.7);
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
      const field = this.hand.parentElement.getBoundingClientRect(), board = this.surface.getBoundingClientRect();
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
    const progress = shot.called ? (t < 0.45 ? t * 1.38 : 0.621 + ((t - 0.45) * 0.379) / 0.55) : t;
    if (!this.camera) {
      // Sample the exact release pose even if a frame skipped past it.
      if (!this.opponent) this.swing(SWING_MS);
      this.camera = this.opponent ? rivalCamera(this.rival, this.surface) : handCamera(this.hand, this.surface);
      if (!this.opponent) this.hand.dataset.released = "true";
    }
    if (!this.opponent) {
      this.swing(SWING_MS + ms);
      this.sweep(SWING_MS + ms);
    }
    const at = (p) => viewOf(shot, R, p, 0, this.opponent, this.camera);
    const project = at(progress);
    // Trace the moving highlights in perspective, fading before impact.
    if (progress < .9) {
      const c = this.fx;
      const trail = Array.from({ length: 6 }, (_, i) => at(Math.max(0, progress - (6 - i) * .014)));
      trail.push(project);
      c.save();
      c.lineCap = "round";
      for (const point of [[0, -13, 0], [0, 99, -42]]) {
        let end = trail[0](point);
        for (let i = 1; i < trail.length; i++) {
          const start = end;
          end = trail[i](point);
          const fade = i / 6;
          c.globalAlpha = fade * fade * Math.min(.74, (.9 - progress) * 4);
          line(c, start.x, start.y, end.x, end.y, "#ff9039", 7 * fade);
          line(c, start.x, start.y, end.x, end.y, "#fff1b4", 2 * fade);
        }
      }
      c.restore();
    }
    drawHatchet(this.fx, this.mesh, project, Math.max(0, 1 - (1 - progress) * 4));
  }

  impact(shot, ms) {
    this.frame(shot.score < 5);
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
