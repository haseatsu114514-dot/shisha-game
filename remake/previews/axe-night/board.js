import { RINGS, LINE, BLADE, BOARD, KILLS, CLUSTERS, closuresOf, canCall } from "../../js/minigames/axe-model.js";
import { AXE_EQUIPMENT } from "../../js/minigames/axe-equipment.js";

// Both canvases share the same square in portrait. One board unit = outer scoring radius.
const R = 134,
  ink = "#271529",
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

// Wood grain and stamped numbers are painted only once per lane.
function timber(c, lane) {
  let seed = 73 + lane;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const w = BOARD.right * R,
    h = BOARD.bottom * R,
    plank = (2 * w) / 5;
  c.save();
  c.fillStyle = ink;
  c.fillRect(-w - 6, -h - 6, 2 * w + 12, 2 * h + 15);
  c.fillStyle = "#7f3640";
  c.fillRect(-w - 3, -h - 3, 2 * w + 6, 2 * h + 8);
  c.beginPath();
  c.rect(-w, -h, 2 * w, 2 * h);
  c.clip();
  for (let i = 0; i < 5; i++) {
    const x = -w + i * plank;
    const g = c.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, "#ffba65");
    g.addColorStop(0.22, i % 2 ? "#ffe3a0" : "#ffda90");
    g.addColorStop(0.77, i % 2 ? "#ffbd76" : "#ffcf89");
    g.addColorStop(1, "#cc6e4e");
    c.fillStyle = g;
    c.fillRect(x, -h, plank, 2 * h);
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
    line(c, x + 1, -h, x + 1, h, "#773f344d", 3);
    line(c, x + 3, -h, x + 3, h, "#fff6c6aa", 1.5);
    line(c, x, -h, x, h, "#541f30ad", 1.2);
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
    for (const e of [-1, 1]) {
      c.save();
      c.scale(d, e);
      c.translate(-w, -h);
      path(c, "M0 0H58L43 15H15V43L0 58Z", "#512743", ink, 3);
      path(c, "M1 1H54L49 6H6V45L1 50Z", "#aa7080");
      disk(c, 9, 9, 5, "#d3a38d", ink, 2);
      line(c, 7, 11, 11, 7, ink, 2);
      c.restore();
    }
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

function drawAxe(c, gear) {
  path(c, "M32 -8L42 -8Q40 47 52 96L39 100Q28 45 32 -8Z", gear.handle, ink, 3);
  path(c, "M33 7H36Q35 41 42 74L38 67Z", "#ffd581");
  path(c, "M33 55L46 52L53 96L38 101Z", gear.grip, ink, 3);
  for (let i = 0; i < 5; i++) line(c, 35 + i * 1.1, 62 + i * 7, 47 + i * 1.1, 58 + i * 7, "#ecd2b276", 2);
  path(c, "M0 -14Q20 -6 49 -8V7L28 9Q16 12 1 19Q-4 1 0 -14Z", gear.head || "#5c526f", ink, 3);
  path(c, "M1 -12L14 -8Q9 0 14 12L1 17Q-2 0 1 -12Z", gear.blade || "#ffe6d5");
  path(c, "M2 -12L46 -7L23 -4L6 -5L0 10Z", "white");
  path(c, "M1 17L25 3L45 1V6L29 7Z", "#372846");
  line(c, 32, -5, 32, 6, "#baa6cf", 2);
  line(c, 42, 86, 50, 84, "#ffb32e", 4);
}

export class Board {
  constructor(root) {
    const canvas = root.querySelector("canvas");
    this.surface = canvas;
    this.base = canvas.getContext("2d");
    this.fx = canvas.nextElementSibling.getContext("2d");
    this.wood = document.createElement("canvas");
    this.axe = document.createElement("canvas");
    const scale = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.base, this.fx, this.wood.getContext("2d")]) {
      c.canvas.width = c.canvas.height = Math.round(390 * scale);
      c.translate(c.canvas.width / 2, c.canvas.height / 2);
      c.scale(scale, scale);
    }
    this.axe.width = 140;
    this.axe.height = 246;
    const a = this.axe.getContext("2d");
    a.scale(2, 2);
    a.translate(8, 18);
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  draw(history, game, called, sudden) {
    const lane = Number(history.length >= 5);
    if (this.lane !== lane) {
      timber(this.wood.getContext("2d"), lane);
      this.lane = lane;
    }
    if (this.gear !== game.gearId) {
      this.gear = game.gearId;
      const c = this.axe.getContext("2d");
      c.clearRect(-8, -18, 70, 123);
      drawAxe(c, AXE_EQUIPMENT[this.gear]);
    }
    this.base.drawImage(this.wood, -195, -195, 390, 390);
    paint(this.base, history, game, called, sudden);
    this.clear();
  }
  clear() {
    this.fx.clearRect(-196, -196, 392, 392);
  }
  tappedKill(x, y) {
    const box = this.surface.getBoundingClientRect();
    return KILLS.find(
      (k) => Math.hypot(((x - box.left) * 390) / box.width - 195 - k.x * R, ((y - box.top) * 390) / box.height - 195 - k.y * R) < 24
    );
  }
  aim(phase, aim, marker, target, focused) {
    const c = this.fx;
    this.clear();
    const [x, y] = point(aim.x, aim.y);
    const color = focused ? cyan : "#ffdc16";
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
    line(c, u, v - r, u, v + r, focused ? cyan : "white", 3.5);
    for (const d of [-1, 1]) {
      line(c, u + d * 6, v, u + d * 13, v, ink, 5);
      line(c, u + d * 6, v, u + d * 13, v, color, 2.6);
    }
  }

  flight(shot, t) {
    const c = this.fx;
    this.clear();
    const [x, y] = point(shot.landing.x, shot.landing.y);
    if (this.reduced) return;
    c.save();
    const u = 1 - t;
    c.translate(x * t + u * 92 - 80 * t * u, y * t + u * 195 - 370 * t * u);
    c.scale(1 + u * 1.6, 1 + u * 1.6);
    c.rotate((-u * shot.rotation * Math.PI) / 180);
    for (let j = 2; j >= 1; j--) {
      c.save();
      c.rotate(-j * 0.32);
      c.globalAlpha = 0.18 / j;
      c.drawImage(this.axe, -8, -18, 70, 123);
      c.restore();
    }
    c.drawImage(this.axe, -8, -18, 70, 123);
    c.restore();
  }

  impact(shot, ms) {
    const c = this.fx;
    this.clear();
    const [x, y] = point(shot.landing.x, shot.landing.y);
    const t = this.reduced ? 1 : Math.min(ms / 560, 1);
    const color = shot.called ? cyan : shot.score === 6 ? "#ff3454" : "#ffd351";
    c.save();
    c.translate(x, y);
    if (t < 1) {
      c.globalAlpha = 1 - t;
      disk(c, 0, 0, 16 + 82 * t, null, color, (1 - t) * 9);
      disk(c, 0, 0, 10 + 64 * t, null, "white", 3);
      for (let j = 0; j < 26; j++) {
        const a = 2.4 * j,
          d = 12 + t * (50 + ((j * 37) % 97));
        const dx = Math.cos(a),
          dy = Math.sin(a),
          v = t * t * 90;
        line(c, dx * d, dy * d + v, dx * (d + 11), dy * (d + 11) + v, ["#fff", "#ad5639", color][j % 3], 2 + (j % 4));
      }
      c.globalAlpha = 1;
    }
    if (shot.stuck || t < 1) {
      if (!shot.stuck) {
        c.translate(0, t * t * 430);
        c.rotate(t * 5);
      } else {
        if (x > 60) c.scale(-1, 1);
        c.rotate(0.14 * Math.sin(ms * 0.065) * (1 - t) ** 3);
        line(c, 0, -17, 0, 19, ink, 6);
      }
      c.drawImage(this.axe, -8, -18, 70, 123);
    }
    c.restore();
  }
}
