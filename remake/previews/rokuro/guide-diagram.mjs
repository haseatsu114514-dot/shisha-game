// The drawings share the same scale and colors so the player can follow the clay across steps.
const WIDTH = 576;
const HEIGHT = 240;
const GOLD = '#f5ce79';
const PAPER = '#fff4df';
const WHEEL = '#596582';

function label(ctx, text, x, y, align = 'center') {
  ctx.font = '700 26px "Suien Gothic", "Noto Sans CJK JP", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAPER;
  ctx.fillText(text, x, y);
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function arrow(ctx, x, y, toX, toY) {
  const angle = Math.atan2(toY - y, toX - x);
  line(ctx, [[x, y], [toX, toY]], GOLD, 3.5);
  line(ctx, [
    [toX - Math.cos(angle - 0.58) * 12, toY - Math.sin(angle - 0.58) * 12],
    [toX, toY],
    [toX - Math.cos(angle + 0.58) * 12, toY - Math.sin(angle + 0.58) * 12],
  ], GOLD, 3.5);
}

function clay(ctx, outline) {
  const fill = ctx.createLinearGradient(0, 55, 0, 206);
  fill.addColorStop(0, '#c38062');
  fill.addColorStop(1, '#8a4939');
  const path = new Path2D(outline);
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.strokeStyle = '#e5ac86';
  ctx.lineWidth = 3;
  ctx.stroke(path);
}

// A round fingertip ends on the clay. The outline continues back toward the hand and wrist.
function finger(ctx, fromX, fromY, tipX, tipY, width = 21) {
  const dx = tipX - fromX;
  const dy = tipY - fromY;
  const length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(fromX, fromY);
  ctx.rotate(Math.atan2(dy, dx));
  const path = new Path2D();
  path.moveTo(-11, -width * 0.74);
  path.quadraticCurveTo(12, -width * 0.4, length - width / 2, -width / 2);
  path.arc(length - width / 2, 0, width / 2, -Math.PI / 2, Math.PI / 2);
  path.quadraticCurveTo(12, width * 0.44, -11, width * 0.74);
  path.closePath();
  ctx.fillStyle = '#e1b39e';
  ctx.fill(path);
  ctx.strokeStyle = '#784e4b';
  ctx.lineWidth = 2.5;
  ctx.stroke(path);
  ctx.restore();
}

const STEMMED_CUP = `M 174 62 C 173 109 198 150 247 165
  C 265 171 267 185 240 207 L 336 207
  C 309 185 311 171 329 165 C 378 150 403 109 402 62
  Q 392 53 382 62 C 379 114 348 140 310 144
  L 266 144 C 228 140 197 114 194 62 Q 184 53 174 62 Z`;

const scenes = {
  center(ctx) {
    ctx.save();
    ctx.setLineDash([5, 8]);
    line(ctx, [[288, 19], [288, 206]], '#828ca6', 2.5);
    ctx.restore();
    clay(ctx, `M 201 207 C 206 161 224 89 261 70
      Q 288 54 315 70 C 352 89 370 161 375 207 Z`);
    finger(ctx, 104, 172, 221, 144, 29);
    finger(ctx, 391, 37, 287, 65, 25);
    arrow(ctx, 152, 124, 213, 124);
    arrow(ctx, 298, 77, 298, 110);
    label(ctx, '横から支える', 116, 82);
    label(ctx, '上を支える', 481, 35);
  },

  open(ctx) {
    clay(ctx, `M 191 207 C 184 162 178 114 193 86
      C 208 70 224 68 241 73 C 239 100 246 134 264 151
      Q 288 171 313 151 C 331 133 338 100 335 73
      C 352 68 368 70 383 86 C 398 114 392 162 385 207 Z`);
    finger(ctx, 242, 38, 280, 132, 30);
    finger(ctx, 468, 157, 390, 145, 25);
    arrow(ctx, 320, 33, 320, 103);
    arrow(ctx, 284, 145, 324, 145);
    line(ctx, [[387, 184], [416, 184]], GOLD, 2.5);
    label(ctx, '親指を沈める', 114, 48);
    label(ctx, '底を残す', 485, 183);
  },

  pull(ctx) {
    clay(ctx, STEMMED_CUP);
    finger(ctx, 262, 96, 366, 117);
    finger(ctx, 493, 107, 385, 117);
    arrow(ctx, 337, 133, 337, 76);
    arrow(ctx, 420, 132, 420, 75);
    label(ctx, '中の指', 272, 65);
    label(ctx, '外の指', 479, 70);
    label(ctx, '一緒に上へ', 474, 166);
  },

  shape(ctx) {
    clay(ctx, `M 144 67 C 154 117 196 156 247 167
      C 264 172 265 187 240 207 L 336 207
      C 311 187 312 172 329 167 C 380 156 422 117 432 67
      Q 423 57 410 65 C 392 108 352 141 308 145
      L 268 145 C 225 141 184 108 166 65 Q 153 57 144 67 Z`);
    finger(ctx, 292, 84, 389, 98);
    finger(ctx, 500, 128, 416, 111, 26);
    ctx.save();
    ctx.translate(426, 105);
    ctx.rotate(0.58);
    ctx.beginPath();
    ctx.roundRect(-8, -31, 16, 62, 7);
    ctx.fillStyle = '#d8ac69';
    ctx.fill();
    ctx.strokeStyle = '#75562e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    arrow(ctx, 296, 54, 379, 54);
    label(ctx, '中から支える', 201, 34);
    label(ctx, 'コテで整える', 470, 165);
  },

  cut(ctx) {
    clay(ctx, STEMMED_CUP);
    line(ctx, [[109, 205], [468, 205]], PAPER, 4);
    line(ctx, [[109, 191], [109, 218]], '#d8ac69', 9);
    line(ctx, [[468, 191], [468, 218]], '#d8ac69', 9);
    finger(ctx, 45, 172, 109, 200, 22);
    finger(ctx, 529, 172, 469, 200, 22);
    arrow(ctx, 371, 177, 444, 177);
    label(ctx, '底に沿わせる', 119, 107);
    label(ctx, '水平に引く', 478, 144);
  },
};

export function drawGuide(canvas, key) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.fillStyle = '#161e34';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#263146';
  ctx.fillRect(49, 208, 478, 15);
  line(ctx, [[49, 208], [527, 208]], WHEEL, 3);
  const paint = Object.hasOwn(scenes, key) ? scenes[key] : scenes.center;
  paint(ctx);
  ctx.restore();
}

/** 器の右側の壁を横から切って見た図。内と外の指が壁を挟んで一緒に上がる。 */
export function drawPullSection(ctx, hand) {
  const handY = 96 - 42 * hand;
  const inside = 100 + 9 * hand;
  const outside = 132 - 9 * hand;
  ctx.save();
  ctx.translate(20, 135);
  ctx.beginPath();
  ctx.roundRect(0, 0, 232, 144, 14);
  ctx.fillStyle = '#151729ee';
  ctx.fill();
  ctx.strokeStyle = '#908c99';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e7';
  ctx.font = '700 24px "Suien Gothic", sans-serif';
  ctx.fillText('壁の断面', 116, 30);
  ctx.fillText('内の指', 54, 130);
  ctx.fillText('外の指', 178, 130);
  ctx.fillStyle = '#bc7953';
  ctx.beginPath();
  ctx.moveTo(111, 42);
  ctx.lineTo(121, 42);
  ctx.lineTo(134, 106);
  ctx.lineTo(98, 106);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6c6a5';
  ctx.beginPath();
  ctx.roundRect(inside - 32, handY - 10, 32, 16, [6, 8, 8, 6]);
  ctx.roundRect(outside, handY - 6, 32, 16, [8, 6, 6, 8]);
  ctx.fill();
  ctx.strokeStyle = '#e5e6ef';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  for (const x of [48, 184]) {
    ctx.beginPath();
    ctx.moveTo(x, 93);
    ctx.lineTo(x, 55);
    ctx.moveTo(x - 7, 63);
    ctx.lineTo(x, 55);
    ctx.lineTo(x + 7, 63);
    ctx.stroke();
  }
  ctx.restore();
}
