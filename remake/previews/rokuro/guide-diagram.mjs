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

// 雲窯の器は差し込み筒が下まで続く。中央の突起はファンネルを挽くときに残す。
function cupSection(phunnel, wide = false) {
  const shoulder = wide ? 144 : 174;
  const inner = shoulder + 21;
  return `M ${shoulder} 64 Q ${shoulder} 117 231 158 Q 240 164 233 207
    L 343 207 Q 336 164 345 158 Q ${WIDTH - shoulder} 117 ${WIDTH - shoulder} 64
    Q ${WIDTH - shoulder - 10} 54 ${WIDTH - inner} 64 Q ${WIDTH - inner} 125 323 138
    ${phunnel ? 'Q 311 136 308 79 Q 288 72 268 79 Q 265 136 253 138' : 'L 253 138'}
    Q ${inner} 125 ${inner} 64 Q ${shoulder + 10} 54 ${shoulder} 64 Z`;
}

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

  open(ctx, phunnel) {
    if (phunnel) {
      clay(ctx, `M 191 207 Q 167 52 214 73 Q 222 154 245 154
        Q 264 154 266 78 Q 288 67 310 78 Q 312 154 331 154
        Q 354 154 362 73 Q 409 52 385 207 Z`);
      finger(ctx, 214, 24, 243, 126, 29);
      arrow(ctx, 333, 34, 333, 116);
      line(ctx, [[309, 79], [397, 43]], GOLD, 2.5);
      label(ctx, '中央を残す', 474, 43);
      label(ctx, '周りを押す', 98, 110);
      return;
    }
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

  pull(ctx, phunnel) {
    clay(ctx, cupSection(phunnel));
    finger(ctx, phunnel ? 322 : 262, phunnel ? 43 : 96, 358, 110);
    finger(ctx, 493, 107, 385, 117);
    arrow(ctx, 337, 133, 337, 76);
    arrow(ctx, 420, 132, 420, 75);
    label(ctx, '中の指', 272, 65);
    label(ctx, '外の指', 479, 70);
    label(ctx, '一緒に上へ', 474, 166);
  },

  shape(ctx, phunnel) {
    clay(ctx, cupSection(phunnel, true));
    finger(ctx, phunnel ? 330 : 292, 84, 389, 98);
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

  cut(ctx, phunnel) {
    clay(ctx, cupSection(phunnel));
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

export function drawGuide(canvas, key, family = 'straight') {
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
  paint(ctx, family === 'phunnel');
  ctx.restore();
}

const SECTION_WIDTH = 254;
const SECTION_HEIGHT = 176;
const SECTION_PAPER = 'M 8 3 Q 97 0 245 3 L 250 8 L 253 165 L 246 173 Q 125 177 5 172 L 1 166 L 2 10 Z';
const SECTION_WALL = 'M 120 27 Q 127 20 145 26 L 151 31 C 149 65 148 100 149 125 Q 149 137 157 143 L 154 153 L 85 153 L 87 144 Q 104 138 109 115 C 115 91 116 57 120 27 Z';
const SECTION_SPRITES = {
  thumb: { x: 0.996, y: 0.059, end: 0.58, width: 81 },
  outside: { x: 0.002, y: 0.259, end: 0.62, width: 81 },
  side: { x: 0.998, y: 0.311, end: 1, width: 85 },
};
const hasArt = image => image?.complete && image.naturalWidth > 0;

/** 壁との接点に指先を置く。内側の手首は口へ、外側の手首は下へ向ける。 */
function sectionHand(ctx, x, y, inside, art) {
  const kind = inside ? 'thumb' : 'outside';
  const useSide = !hasArt(art[kind]);
  const image = useSide ? art.hand_side : art[kind];
  if (!hasArt(image)) {
    finger(ctx, x + (inside ? -67 : 67), y - (inside ? 31 : 4), x, y, 26);
    return;
  }
  const sprite = SECTION_SPRITES[useSide ? 'side' : kind];
  const height = sprite.width * image.naturalHeight / image.naturalWidth;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(useSide && !inside ? -1 : 1, inside ? -1 : 1);
  ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight * sprite.end,
    -sprite.x * sprite.width, -sprite.y * height, sprite.width, height * sprite.end);
  ctx.restore();
}

/** 陶器の内外から壁を支える指を、断面の挿絵で同時に見せる。 */
export function drawPullSection(ctx, hand, art) {
  const handY = 125 - 71 * hand;
  const inside = 108 + 9 * hand;
  const outside = 149 + hand;
  ctx.save();
  ctx.translate(19, 126);
  const paper = new Path2D(SECTION_PAPER);
  const wash = ctx.createLinearGradient(0, 0, SECTION_WIDTH, SECTION_HEIGHT);
  wash.addColorStop(0, '#f7e6c5');
  wash.addColorStop(0.55, '#ebc99b');
  wash.addColorStop(1, '#d6aa7e');
  ctx.fillStyle = 'rgba(27, 20, 23, .55)';
  ctx.save();
  ctx.translate(2, 4);
  ctx.fill(paper);
  ctx.restore();
  ctx.fillStyle = wash;
  ctx.fill(paper);
  ctx.clip(paper);

  const wall = new Path2D(SECTION_WALL);
  const clayWash = ctx.createLinearGradient(107, 27, 158, 143);
  clayWash.addColorStop(0, '#b76850');
  clayWash.addColorStop(0.38, '#a65541');
  clayWash.addColorStop(1, '#66362d');
  ctx.fillStyle = clayWash;
  ctx.fill(wall);
  if (hasArt(art.clay)) {
    ctx.save();
    ctx.clip(wall);
    ctx.globalAlpha = 0.23;
    ctx.drawImage(art.clay, 85, 23, 74, 131);
    ctx.restore();
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#703d35';
  ctx.stroke(wall);
  const lip = new Path2D('M 120 27 Q 131 22 145 26 L 150 31 Q 136 32 120 27 Z');
  ctx.fillStyle = '#d78a66';
  ctx.fill(lip);
  ctx.beginPath();
  ctx.moveTo(120, 32);
  ctx.bezierCurveTo(116, 63, 115, 101, 108, 122);
  ctx.strokeStyle = '#e8a47b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(5, 5, SECTION_WIDTH - 10, 132);
  ctx.clip();
  sectionHand(ctx, inside, handY, true, art);
  sectionHand(ctx, outside, handY, false, art);
  ctx.restore();

  // 矢印は両手に共通。図が小さくても、上への一つの動きとして読める。
  const up = new Path2D('M 230 26 L 242 44 H 235 V 94 H 225 V 44 H 218 Z');
  ctx.fillStyle = '#633d48';
  ctx.fill(up);
  ctx.strokeStyle = '#f4d48b';
  ctx.lineWidth = 1.5;
  ctx.stroke(up);
  ctx.fillStyle = '#412c36';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 27px "Suien Gothic", "Noto Sans CJK JP", sans-serif';
  ctx.fillText('内側', 60, 153);
  ctx.fillText('外側', 197, 153);
  ctx.restore();
}
