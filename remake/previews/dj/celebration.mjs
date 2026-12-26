// The booth's existing canvas sits above the dancers and below the score, controls and callouts.
// Cue the lights to the deck. Paper and sparks keep flying when the master deck changes.
const TAU = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
const gold = '#ffae2a';
const lightsByParty = {
  mirror: ['#ff3aa5', '#36cbff'],
  festival: ['#ff6337', '#ffcf3b'],
  rush: ['#00ffc6', '#5988ff'],
  after: ['#aa72ff', '#669bff'],
};
const paper = ['#fff8ad', '#56f4ff', '#ff63c5', '#ffe157', '#fff6dd'];
const strength = { fix: .26, GOOD: .38, PERFECT: .77, scratch: .66, combo8: .25, combo16: .45, combo24: .68, combo32: .85, A: .75, S: 1 };
const pieces = [];
let hit = 0, started = 0, rearRise = 0, cheerUntil = 0, cheering = false;

function jump(rise, handsUp = false) {
  const level = Math.round(rise * 2) / 2;
  if (level === rearRise && handsUp === cheering) return;
  const band = document.getElementById('band');
  if (handsUp !== cheering) {
    // A winning mix gets a cheer even if the room hasn't reached peak heat yet.
    band.classList.toggle('cheering', handsUp);
    cheering = handsUp;
  }
  rearRise = level;
  band.style.setProperty('--rear-rise', `${-level}%`);
}
export function resetCelebration() {
  hit = 0;
  cheerUntil = 0;
  pieces.length = 0;
  jump(0);
}

export function celebrate(kind, rank) {
  const power = kind === 'finish' ? ({ S: 1, A: .9, B: .4 }[rank] || 0) : strength[kind];
  if (!power) return;
  started = performance.now();
  hit = power;
  if (power >= .9) cheerUntil = started + 1500;
  const count = Math.round(92 * power);
  for (let i = 0; i < count; i++) {
    const spark = i % 3 === 0 || power < .4;
    pieces.push({
      side: i % 2 ? -1 : 1, spark, start: started + Math.random() * (spark ? 130 : 280),
      speed: 80 + Math.random() * (spark ? 305 : 620), rise: (spark ? 550 : 480) + Math.random() * 206 * power,
      spin: 4 + Math.random() * 9, size: 6 + Math.random() * 7, tint: paper[i % paper.length],
    });
  }
  // A final combo and a rank can land on the same beat.
  if (pieces.length > 128) pieces.splice(0, pieces.length - 128);
}

// Bake the soft spots and cones once. Avoid per-frame blurs and reading layout during play.
const fixtures = new Map();
function fixture(color) {
  if (fixtures.has(color)) return fixtures.get(color);
  const lamp = document.createElement('canvas'), cone = document.createElement('canvas');
  lamp.width = lamp.height = cone.width = cone.height = 128;
  const l = lamp.getContext('2d'), b = cone.getContext('2d');
  const glow = l.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fffde6'); glow.addColorStop(.08, color);
  glow.addColorStop(.36, color + '60'); glow.addColorStop(1, color + '00');
  l.fillStyle = glow; l.fillRect(0, 0, 128, 128);
  const fog = b.createLinearGradient(0, 0, 0, 128);
  fog.addColorStop(0, color); fog.addColorStop(.42, color + '82'); fog.addColorStop(1, color + '00');
  b.fillStyle = fog; b.globalAlpha = .12;
  for (let r = 16; r <= 64; r += 4) {
    b.beginPath(); b.moveTo(61, 0); b.lineTo(67, 0); b.lineTo(64 + r, 128); b.lineTo(64 - r, 128); b.fill();
  }
  const lights = { lamp, cone };
  fixtures.set(color, lights);
  return lights;
}
function glow(c, color, x, y, w, h, alpha) {
  c.globalAlpha = clamp(alpha);
  c.drawImage(fixture(color).lamp, x - w / 2, y - h / 2, w, h);
}

function spotlight(c, x, direction, color, level, spread) {
  const y = 84;
  c.save();
  c.transform(1, 0, direction, 1, x, y);
  c.globalAlpha = level;
  c.drawImage(fixture(color).cone, -spread, 0, spread * 2, 188);
  c.restore();
  glow(c, color, x, y, 110, 72, level);
  glow(c, color, x, y, 150, 7, level * .8);
}

function lasers(c, side, color, sweep, energy) {
  const x = 320 - side * 298, y = 158, n = 2 + Math.round(energy * 4);
  const beam = c.createLinearGradient(x, 0, x + side * 580, 0);
  beam.addColorStop(0, '#fff9db'); beam.addColorStop(.16, color); beam.addColorStop(1, color + '00');
  c.strokeStyle = beam; c.beginPath();
  for (let i = 0; i < n; i++) {
    c.moveTo(x, y);
    c.lineTo(x + side * 580, 111 + sweep * 55 + (i / (n - 1) - .5) * (164 + sweep * 36));
  }
  c.lineWidth = 6; c.globalAlpha = .12 * energy; c.stroke();
  c.lineWidth = 1.6; c.globalAlpha = .76 * energy; c.stroke();
  glow(c, color, x, y, 100, 72, energy);
}

// Gold glints drift above the dancers at peak heat. Their positions stay fixed in reduced motion.
function glints(c, beat, amount) {
  c.fillStyle = '#fff5aa';
  for (let i = 1; i <= 22; i++) {
    const phase = (i * .618 + beat / 4) % 1;
    const size = amount * (3 + i % 6) * Math.sin(phase * Math.PI) ** 2;
    if (size < .8) continue;
    const x = 16 + (i * 163) % 608 + 6 * Math.sin(beat + i);
    const y = 320 - 166 * phase;
    c.globalAlpha = Math.min(.95, size * .22);
    c.beginPath(); c.moveTo(x, y - size); c.lineTo(x + 1, y - 1);
    c.lineTo(x + size, y); c.lineTo(x + 1, y + 1);
    c.lineTo(x, y + size); c.lineTo(x - 1, y + 1);
    c.lineTo(x - size, y); c.lineTo(x - 1, y - 1); c.fill();
  }
}

// A pair of side cannons. Sparks fall fast. Paper loses speed, tumbles and drifts over the dancers.
function spray(c, now) {
  let alive = 0;
  for (const p of pieces) {
    const t = (now - p.start) / 1000;
    const g = p.spark ? 1060 : 402;
    const y = 309 - p.rise * t + g * t * t;
    if (y > 340 && t > 0) continue;
    pieces[alive++] = p;
    if (t < 0 || y < 36) continue;
    const angle = t * p.spin;
    const x = 320 + p.side * (282 - p.speed * t / (1 + t) - (p.spark ? 0 : 11 * Math.sin(angle)));
    c.globalAlpha = clamp((y - 36) / 50) * clamp((340 - y) / 60);
    if (p.spark) {
      c.strokeStyle = '#ffdf79'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + p.side * p.speed * .025, y + (p.rise - 2 * g * t) * .027); c.stroke();
      glow(c, gold, x, y, 17, 14, c.globalAlpha * .75);
    } else {
      const dx = .5 * p.size * Math.cos(angle), dy = .5 * p.size * Math.sin(angle);
      c.strokeStyle = p.tint; c.lineWidth = 1 + 4 * Math.abs(Math.cos(angle * 1.7));
      c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke();
    }
  }
  pieces.length = alive;
}

/** Use the game's render loop and reduced-motion flag. Local pools of light replace full-screen flashes. */
export function drawCelebration(c, width, height, beat, floor, still, held, combo = 0, flash = 0, party = 'mirror', mix = null) {
  if (still) {
    resetCelebration();
    beat = flash = combo = 0;
    floor = Math.round(floor * 100) / 100; // Only change the lighting when the displayed heat changes.
  }
  const now = performance.now();
  const burst = hit * clamp(1 - (now - started) / 1400);
  const heat = clamp((floor - .5) * 2), streak = clamp(combo / 28);
  const energy = clamp(heat * .94 + streak * .42 + burst);
  const gilded = floor >= .95 || now < cheerUntil;
  const pulse = still ? 0 : .5 + .5 * Math.cos(beat * TAU);
  const sweep = Math.sin(beat * TAU / 16);
  const level = held ? .08 : clamp(.07 + floor * .17 + energy * (.34 + pulse * .16) + burst * .45 + flash * .35);
  // The distant row takes off a fraction of a beat after the front row. Never move the controls.
  const bounce = Math.abs(Math.sin((beat - .13) * Math.PI));
  jump(still ? 0 : held ? -2 : bounce * (.6 + heat * 5 + burst * 7), now < cheerUntil);

  c.save();
  c.scale(width / 640, height / 384);
  c.globalCompositeOperation = 'lighter';
  const [left, right] = lightsByParty[party] || lightsByParty.mirror;
  for (const side of [-1, 1]) {
    const accent = side < 0 ? right : left;
    const color = gilded ? gold : accent;
    spotlight(c, 320 - side * 261, side * (.8 + .74 * sweep), color, level, 88 + 80 * energy);
    spotlight(c, 320 - side * 103, side * (.48 - .82 * sweep), side < 0 ? left : right, level * .82, 72 + 56 * energy);
    if (energy > .1 && !held) lasers(c, side, color, Math.sin(beat * TAU / 8 + side * .35), energy);
    if (gilded || burst > 0) {
      const x = 320 - side * 300;
      glow(c, color, x, 254, 270, 214, level * (gilded ? .64 : burst * .6));
      glow(c, gold, x, 304, 138, 105, held ? 0 : burst);
    }
  }
  // While the fader is in the guide, the two centre beams meet above
  // the crowd at the player's position. Never move them during a hold.
  if (!still && !held && mix != null) {
    const x = 100 + 440 * mix;
    spotlight(c, 240, (x - 240) / 118, left, .63 * (1 - mix), 64);
    spotlight(c, 400, (x - 400) / 118, right, .63 * mix, 64);
    glow(c, gilded ? gold : '#fff2cf', x, 202, 134, 66, .16 + pulse * .12);
  }
  if (gilded || burst > .25) spotlight(c, 320, sweep * .9, gold, level * .83, 130);
  if (gilded && !held) glints(c, beat, 1 + burst * .4);
  if (pieces.length && !held) spray(c, now);
  c.restore();
}
