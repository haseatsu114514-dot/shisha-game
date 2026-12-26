// The drawings share the same scale and colors so the player can follow the clay across steps.
const WIDTH = 576;
const HEIGHT = 240;
const GOLD = '#f5ce79';
const PAPER = '#fff4df';
const WHEEL = '#596582';

function label(ctx, text, x, y, align = 'center') {
  ctx.font = '700 28px "Suien Gothic", "Noto Sans CJK JP", sans-serif';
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
  line(ctx, [[x, y], [toX, toY]], GOLD, 4.5);
  line(ctx, [
    [toX - Math.cos(angle - 0.58) * 12, toY - Math.sin(angle - 0.58) * 12],
    [toX, toY],
    [toX - Math.cos(angle + 0.58) * 12, toY - Math.sin(angle + 0.58) * 12],
  ], GOLD, 4.5);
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
  // 爪と関節。指の腹がどちらに向いているかを小さな図でも読めるように。
  ctx.beginPath();
  ctx.roundRect(length - width * 1.07, -width * 0.36, width * 0.78, width * 0.56, width * 0.23);
  ctx.fillStyle = '#ffdeca';
  ctx.fill();
  ctx.strokeStyle = '#bd806b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  line(ctx, [[length * 0.43, -width * 0.47], [length * 0.45, -width * 0.22]], '#a76c58', 2);
  ctx.restore();
}

// 金の点が接点。力を加える方向と、実際に動く指を同じ位置で見せる。
function contact(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = '#754226';
  ctx.lineWidth = 2;
  ctx.stroke();
}

const ease = p => {
  const t = Math.max(0, Math.min(1, p));
  return t * t * (3 - 2 * t);
};

// 挽き上げと形決めは、同じ断面の右の壁を使う。内外の指先・コテは斜面上の位置を共有する。
function wall(ctx, phunnel, height, spread, thickness, grip) {
  const rim = 128 - height, slope = spread / height;
  const inside = 367 + grip * spread, outside = inside + thickness;
  const inner = 367 + spread, outer = inner + thickness, y = 128 - grip * height;
  clay(ctx, `M ${576 - outer} ${rim} L ${209 - thickness} 128
    Q 196 145 222 152 Q 237 158 231 207 L 345 207 Q 339 158 354 152
    Q 380 145 ${367 + thickness} 128 L ${outer} ${rim}
    Q ${inner + thickness / 2} ${rim - 12} ${inner} ${rim} L 367 128 Q 365 136 342 136
    ${phunnel ? 'Q 315 136 312 75 Q 288 64 264 75 Q 261 136 234 136' : 'L 234 136'}
    Q 211 136 209 128 L ${576 - inner} ${rim}
    Q ${576 - inner - thickness / 2} ${rim - 12} ${576 - outer} ${rim} Z`);
  return { inside, outside, y, slope };
}

const scenes = {
  center(ctx, phunnel, t) {
    const axis = WIDTH / 2;
    const cx = axis + 20 * Math.sin(5 * Math.PI * t) * (1 - t);
    const top = 96 - t * 28;
    const side = cx - 97 + t * 11;
    clay(ctx, `M ${side - 8} 207 L ${side} 138 Q ${side + 6} ${top} ${cx - 25} ${top}
      L ${cx + 25} ${top} Q ${cx * 2 - side - 6} ${top} ${cx * 2 - side} 138 L ${cx * 2 - side + 8} 207 Z`);
    ctx.save();
    ctx.setLineDash([5, 8]);
    line(ctx, [[axis, 15], [axis, 206]], '#f1daaeab', 2.5);
    ctx.restore();
    finger(ctx, side - 118, 164, side, 138, 36);
    finger(ctx, cx + 109, top - 36, cx, top, 34);
    contact(ctx, side, 138);
    contact(ctx, cx, top);
    arrow(ctx, 112, 100, 173, 100);
    arrow(ctx, 431, 71, 431, 129);
    label(ctx, '横から', 107, 65);
    label(ctx, '上から', 486, 38);
  },

  open(ctx, phunnel, t) {
    const floor = 82 + 76 * ease(t * 1.3);
    const gap = (phunnel ? 44 : 0) + 16 * ease((t - 0.42) / 0.58);
    const left = 288 - gap;
    const x = left - 28;
    clay(ctx, `M 185 207 Q 165 41 ${x} 70 Q ${x} ${floor} ${left} ${floor}
      ${phunnel ? `Q 265 ${floor} 265 74 Q 288 65 311 74 Q 311 ${floor} ${576 - left} ${floor}` : `L ${576 - left} ${floor}`}
      Q ${576 - x} ${floor} ${576 - x} 70 Q 411 41 391 207 Z`);
    finger(ctx, left - 3, 28, left, floor, 31);
    contact(ctx, left, floor);
    if (phunnel) {
      line(ctx, [[288, 74], [288, 37], [392, 37]], GOLD, 2.5);
      label(ctx, '中央を残す', 478, 37);
      label(ctx, '周りを押す', 96, 107);
    } else {
      label(ctx, '親指を沈める', 128, 49);
      label(ctx, '底を残す', 478, 183);
      line(ctx, [[337, 182], [406, 182]], GOLD, 3);
    }
    const arrowX = phunnel ? 196 : 220;
    arrow(ctx, arrowX, 81, arrowX, 136);
  },

  pull(ctx, phunnel, t) {
    const { inside, outside, y } = wall(ctx, phunnel, 65 + 26 * t, 11, 29 - 8 * t, 0.12 + 0.76 * t);
    pullGrip(ctx, inside, outside, y, 0.8);
    arrow(ctx, 524, 127, 524, 43);
    label(ctx, '内と外で', 96, 68);
    label(ctx, '壁を挟む', 96, 105);
    label(ctx, '一緒に上へ', 462, 178);
  },

  shape(ctx, phunnel, t) {
    const { inside, outside, y, slope } = wall(ctx, phunnel, 91 - 25 * t, 11 + 36 * t, 21, 0.57);
    finger(ctx, 330, 30, inside, y, 25);
    finger(ctx, 502, y + 17, outside + 19, y + 5, 28);
    ctx.save();
    ctx.translate(outside, y);
    ctx.rotate(Math.atan(slope));
    ctx.beginPath();
    ctx.roundRect(0, -36, 20, 72, 7);
    ctx.fillStyle = '#d8ac69';
    ctx.fill();
    ctx.strokeStyle = '#75562e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    contact(ctx, inside, y);
    contact(ctx, outside, y);
    arrow(ctx, 380, 23, 439, 23);
    label(ctx, '内から', 77, 71);
    label(ctx, '広げる', 77, 108);
    label(ctx, 'コテで整える', 461, 173);
  },

  cut(ctx, phunnel, t) {
    // 真上から。糸は盤に密着し、器の下を通る間はその部分だけが隠れる。
    const y = 35 + 168 * t;
    const disk = (r, fill, edge) => {
      ctx.beginPath();
      ctx.arc(288, 119, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    disk(111, '#253149', WHEEL);
    disk(95, '#334057', WHEEL);
    line(ctx, [[164, y], [412, y]], PAPER, 4);
    for (const x of [164, 412]) {
      line(ctx, [[x, y - 18], [x, y + 18]], '#d8ac69', 12);
      finger(ctx, x + (x < 288 ? -52 : 52), y + 17, x, y, 23);
    }
    disk(73, '#bb7454', '#e5ac86');
    disk(57, '#7c4132', '#e5ac86');
    if (phunnel) disk(22, '#bb7454', '#e5ac86');
    arrow(ctx, 52, 115, 52, 182);
    arrow(ctx, 524, 115, 524, 182);
    label(ctx, '糸を', 52, 49);
    label(ctx, '張る', 52, 82);
    label(ctx, '手前へ', 524, 82);
  },
};

export function drawGuide(canvas, key, family = 'straight', progress = 0.68) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.fillStyle = '#161e34';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (key !== 'cut') {
    ctx.fillStyle = '#263146';
    ctx.fillRect(49, 208, 478, 15);
    line(ctx, [[49, 208], [527, 208]], WHEEL, 3);
  }
  const paint = Object.hasOwn(scenes, key) ? scenes[key] : scenes.center;
  paint(ctx, family === 'phunnel', ease(progress));
  ctx.restore();
}

const SECTION_WIDTH = 254;
const SECTION_HEIGHT = 176;
const SECTION_PAPER = 'M 8 3 Q 97 0 245 3 L 250 8 L 253 165 L 246 173 Q 125 177 5 172 L 1 166 L 2 10 Z';
const SECTION_WALL = 'M 120 27 Q 127 20 145 26 L 151 31 C 149 65 148 100 149 125 Q 149 137 157 143 L 154 153 L 85 153 L 87 144 Q 104 138 109 115 C 115 91 116 57 120 27 Z';
// 断面では、壁に当たる人差し指だけを横から描く。各パスの原点が土との接点。
const INNER_PAD = {
  outline: 'M -57 -164 Q -52 -92 -38 -49 Q -36 -26 -32 -9 C -29 7 -23 16 -13 15 Q 0 14 0 0 Q 1 -11 -6 -28 Q -12 -50 -13 -74 L -15 -164 Z',
  shade: 'M -15 -164 L -13 -74 Q -12 -50 -6 -28 Q 1 -11 0 0 Q 0 13 -13 15 L -22 12 Q -5 10 -9 -6 Q -9 -18 -16 -29 L -22 -63 Z',
  light: 'M -40 -66 Q -36 -61 -36 -53 L -31 -27 Q -40 -39 -40 -66 Z',
  nail: 'M -30 -12 Q -23 -16 -21 -8 L -18 6 Q -20 10 -24 7 Q -29 2 -30 -12 Z',
  crease: 'M -7 -27 Q -15 -29 -19 -24 M -11 -55 L -23 -52',
};
// 外側は指先を手のひらに向けて折る。爪は接点より右下、第二関節の丸みを左端に。
const OUTER_KNUCKLE = {
  outline: 'M 112 -54 Q 60 -54 41 -42 L 11 -22 Q -1 -13 0 1 Q 1 14 16 19 L 44 30 Q 57 35 66 30 L 84 17 C 99 6 88 -15 74 -8 L 54 1 L 44 -4 Q 62 -22 112 -14 Z',
  shade: 'M 3 7 Q 6 15 16 19 L 44 30 Q 57 35 66 30 L 84 17 Q 94 9 89 0 Q 76 12 56 19 Q 45 19 21 6 Z M 42 -4 Q 62 -22 112 -14 L 112 -25 Q 72 -29 42 -4 Z',
  light: 'M 6 -9 Q 11 -24 28 -24 Q 12 -9 6 -9 Z M 52 -42 Q 66 -52 96 -49 L 71 -45 Z',
  nail: 'M 66 26 Q 61 19 66 16 L 84 6 Q 88 9 82 15 L 74 22 Z',
  crease: 'M 45 -4 L 33 -4 M 54 1 Q 51 6 52 11',
};

// 手と断面の輪郭は同じなので、初めに描く時だけパスを作る。
const sectionPaths = new Map();
function sectionPath(d) {
  if (!sectionPaths.has(d)) sectionPaths.set(d, new Path2D(d));
  return sectionPaths.get(d);
}

function pullGrip(ctx, inside, outside, y, scale) {
  for (const pose of [INNER_PAD, OUTER_KNUCKLE]) {
    const x = pose === INNER_PAD ? inside : outside;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = ctx.lineCap = 'round';
    const outline = sectionPath(pose.outline);
    ctx.fillStyle = '#f1b691';
    ctx.fill(outline);
    ctx.fillStyle = '#d18462';
    ctx.fill(sectionPath(pose.shade));
    ctx.fillStyle = '#ffdfc3';
    ctx.fill(sectionPath(pose.light));
    ctx.fill(sectionPath(pose.nail));
    ctx.strokeStyle = '#a15e48';
    ctx.lineWidth = 2.5;
    ctx.stroke(sectionPath(pose.crease));
    ctx.strokeStyle = '#693c31';
    ctx.lineWidth = 3;
    ctx.stroke(outline);
    ctx.scale(1.3, 1.3);
    contact(ctx, 0, 0);
    ctx.restore();
  }
}

/** 陶器の内外から壁を支える指を、断面の挿絵で同時に見せる。 */
export function drawPullSection(ctx, hand, art) {
  const handY = 101 - 57 * hand;
  const inside = 111 + 7 * hand;
  const outside = 149 + hand;
  ctx.save();
  ctx.translate(19, 126);
  const paper = sectionPath(SECTION_PAPER);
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

  const wall = sectionPath(SECTION_WALL);
  const clayWash = ctx.createLinearGradient(107, 27, 158, 143);
  clayWash.addColorStop(0, '#b76850');
  clayWash.addColorStop(0.38, '#a65541');
  clayWash.addColorStop(1, '#66362d');
  ctx.fillStyle = clayWash;
  ctx.fill(wall);
  if (art?.clay?.complete && art.clay.naturalWidth > 0) {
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
  const lip = sectionPath('M 120 27 Q 131 22 145 26 L 150 31 Q 136 32 120 27 Z');
  ctx.fillStyle = '#d78a66';
  ctx.fill(lip);
  ctx.beginPath();
  ctx.moveTo(120, 32);
  ctx.bezierCurveTo(116, 63, 115, 101, 108, 122);
  ctx.strokeStyle = '#e8a47b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  pullGrip(ctx, inside, outside, handY, 1);

  // 矢印は両手に共通。図が小さくても、上への一つの動きとして読める。
  const up = sectionPath('M 26 26 L 41 47 H 32 V 110 H 20 V 47 H 11 Z');
  ctx.fillStyle = '#633d48';
  ctx.fill(up);
  ctx.strokeStyle = '#f4d48b';
  ctx.lineWidth = 1.5;
  ctx.stroke(up);
  ctx.fillStyle = '#412c36';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 29px "Suien Gothic", "Noto Sans CJK JP", sans-serif';
  ctx.fillText('内側', 60, 153);
  ctx.fillText('外側', 197, 153);
  ctx.restore();
}
