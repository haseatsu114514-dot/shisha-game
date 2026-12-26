// 半乾きの器を作業台に置いたまま、底を中空の抜き型で抜く。正面の縁は手元が見える高さにする。
import { paintFiredView } from './fired-view.mjs';

const WIDTH = 576;
const HEIGHT = 400;
const CENTER_X = 273;
const BASE_Y = 321;
export const PUNCH_START = 0.14;
export const PUNCH_COMPLETE = 0.90;
const CONTACT = 0.46;
const REVEAL = 0.70;
const SHAPES = {
  tsutsu: { rimY: 164, radius: 136, rimDepth: 72, floorY: 205, floorRadius: 87, floorDepth: 30, shoulderY: 262 },
  wan: { rimY: 175, radius: 151, rimDepth: 77, floorY: 213, floorRadius: 91, floorDepth: 34, shoulderY: 262 },
  hira: { rimY: 191, radius: 166, rimDepth: 80, floorY: 224, floorRadius: 102, floorDepth: 38, shoulderY: 262 },
};
const HOLE_LAYOUT = [[0, 0], [-0.44, -0.59], [0.44, -0.59], [0.44, 0.59], [-0.44, 0.59]];
const HOLE_X = 11;
const HOLE_Y = 5;
const ART_LAYOUT = {
  tsutsu: [255, 202, 91, 42],
  wan: [257, 204, 105, 45],
  hira: [255, 205, 119, 50],
};
const art = {};
export function prepareFinishing() {
  if (art.tool_refined) return;
  for (const name of [...Object.keys(ART_LAYOUT), 'tool_refined', 'hole', 'plug', 'kiln']) {
    const image = new Image();
    image.decoding = 'async';
    image.src = new URL(`../../img/ui/rokuro/finish_${name}.webp`, import.meta.url).href;
    art[name] = image;
  }
  art.blenderKiln = new Image();
  art.blenderKiln.decoding = 'async';
  art.blenderKiln.src = new URL('../../img/ui/rokuro/blender-kiln.webp', import.meta.url).href;
}

const cueTime = (index, phase) => PUNCH_START + (index + phase) / HOLE_LAYOUT.length * (PUNCH_COMPLETE - PUNCH_START);
export const FINISH_SOUND_CUES = [
  ...HOLE_LAYOUT.flatMap((_, i) => [
    { time: cueTime(i, CONTACT), name: 'punch', args: [i, i === HOLE_LAYOUT.length - 1] },
    { time: cueTime(i, REVEAL), name: 'unplug', args: [] },
  ]),
  { time: PUNCH_COMPLETE, name: 'finished', args: [] },
];
export const FINISH_STILLS = [0, ...HOLE_LAYOUT.map((_, i) => cueTime(i, REVEAL + 0.08)), 1];

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, t) => from + (to - from) * t;
const ready = image => image?.complete && image.naturalWidth > 0;
function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function fillPath(ctx, definition, color, edge) {
  const path = new Path2D(definition);
  ctx.fillStyle = color;
  ctx.fill(path);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.stroke(path);
  }
}

function paintWorkbench(ctx) {
  const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wall.addColorStop(0, '#27324c');
  wall.addColorStop(0.64, '#161d30');
  wall.addColorStop(0.65, '#373248');
  wall.addColorStop(1, '#271f30');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 布を敷いた長方形の作業台。丸い回転盤から移したことが伝わるよう、輪郭を見せる。
  fillPath(ctx, 'M 93 308 Q 97 303 116 303 H 468 Q 484 304 488 310 L 536 369 Q 540 379 525 379 H 48 Q 32 379 41 367 Z', '#171722');
  fillPath(ctx, 'M 94 302 Q 98 296 116 296 H 467 Q 481 296 486 304 L 534 361 Q 540 372 524 372 H 51 Q 34 372 42 361 Z', '#55576c', '#777a90');
  fillPath(ctx, 'M 98 306 Q 104 302 119 302 H 460 Q 474 302 479 308 L 521 357 Q 525 364 512 364 H 64 Q 51 364 56 357 Z', '#4a4c60');
  ellipse(ctx, CENTER_X + 13, 326, 107, 21, '#373746');
  ellipse(ctx, CENTER_X + 4, 326, 66, 11, '#292631');
}

function paintBowl(ctx, shape) {
  const { rimY, radius, rimDepth, floorY, floorRadius, floorDepth, shoulderY } = shape;
  const x = CENTER_X;
  const left = x - radius;
  const right = x + radius;
  const clay = ctx.createLinearGradient(left, 0, right, 0);
  clay.addColorStop(0, '#975a47');
  clay.addColorStop(0.3, '#c08463');
  clay.addColorStop(0.6, '#aa684e');
  clay.addColorStop(1, '#6c4039');
  fillPath(ctx, `M ${x - 48} ${shoulderY - 3}
    C ${x - 20} ${shoulderY + 22}, ${x - 33} ${BASE_Y - 21}, ${x - 62} ${BASE_Y - 5}
    Q ${x - 67} ${BASE_Y + 8}, ${x} ${BASE_Y + 10}
    Q ${x + 67} ${BASE_Y + 8}, ${x + 62} ${BASE_Y - 5}
    C ${x + 34} ${BASE_Y - 22}, ${x + 21} ${shoulderY + 22}, ${x + 48} ${shoulderY - 3} Z`, clay, '#6f443c');
  fillPath(ctx, `M ${left} ${rimY} H ${right}
    C ${right - 2} ${rimY + 47}, ${x + 81} ${shoulderY + 8}, ${x + 41} ${shoulderY + 13}
    Q ${x} ${shoulderY + 23}, ${x - 41} ${shoulderY + 13}
    C ${x - 81} ${shoulderY + 8}, ${left + 2} ${rimY + 47}, ${left} ${rimY} Z`, clay, '#845344');

  const rim = ctx.createLinearGradient(left, rimY - 30, right, rimY + 60);
  rim.addColorStop(0, '#daa68a');
  rim.addColorStop(0.55, '#bd886d');
  rim.addColorStop(1, '#97664e');
  ellipse(ctx, x, rimY, radius, rimDepth, rim);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, rimY, radius - 11, rimDepth - 7, 0, 0, Math.PI * 2);
  ctx.clip();
  const wall = ctx.createLinearGradient(0, rimY - rimDepth, 0, rimY + rimDepth);
  wall.addColorStop(0, '#5d3d39');
  wall.addColorStop(0.48, '#865644');
  wall.addColorStop(0.85, '#ba7b5e');
  wall.addColorStop(1, '#9c664e');
  ellipse(ctx, x, rimY, radius - 11, rimDepth - 7, wall);
  // 縁から底へ続く内側の曲面と、穴を開ける平らな面。
  ellipse(ctx, x, floorY - 4, floorRadius + 15, floorDepth + 9, '#855142');
  const floor = ctx.createLinearGradient(x - floorRadius, floorY - 26, x + floorRadius, floorY + 18);
  floor.addColorStop(0, '#a36d53');
  floor.addColorStop(0.53, '#c58b6b');
  floor.addColorStop(1, '#a06a52');
  ellipse(ctx, x, floorY, floorRadius, floorDepth, floor);
  ctx.restore();

  // 釉薬を掛ける前の、控えめな口縁の明暗。
  ctx.beginPath();
  ctx.ellipse(x, rimY, radius - 2, rimDepth - 1, 0, 0.99 * Math.PI, 1.78 * Math.PI);
  ctx.strokeStyle = '#e0ae91';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, rimY + 5, radius - 2, rimDepth - 1, 0, 0.13 * Math.PI, 0.82 * Math.PI);
  ctx.strokeStyle = 'rgba(93, 54, 47, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function paintHoles(ctx, sites, visibleHoles, marks) {
  sites.forEach(({ x, y }, index) => {
    if (index < visibleHoles) {
      ellipse(ctx, x, y, HOLE_X + 2, HOLE_Y + 2, '#a16451');
      ellipse(ctx, x, y, HOLE_X, HOLE_Y, '#231e27');
      ctx.beginPath();
      ctx.ellipse(x, y, HOLE_X + 1, HOLE_Y + 1, 0, 0.17 * Math.PI, 0.76 * Math.PI);
      ctx.strokeStyle = '#d9a083';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (marks > 0) {
      ctx.globalAlpha = marks;
      ellipse(ctx, x, y, 2.5, 1.6, '#644841');
      ctx.globalAlpha = 1;
    }
  });
}

function paintPunch(ctx, x, tipY, twist, plug, height) {
  const wrist = twist * 7;
  ctx.save();
  ctx.translate(x, tipY);

  // 軸を垂直に保ち、持ち手を握る指と手首だけが少しひねる。
  const skin = ctx.createLinearGradient(4, -75, 85, -134);
  skin.addColorStop(0, '#d2a08a');
  skin.addColorStop(1, '#af786c');
  fillPath(ctx, `M 12 -127 C 24 -139, 42 -136, 64 -137
    C 98 -139, 119 ${-146 + wrist}, 154 ${-163 + wrist}
    L 174 ${-130 + wrist}
    C 141 ${-111 + wrist}, 89 -102, 55 -101
    Q 34 -89, 17 -96 L 4 -107 Q 1 -121, 12 -127 Z`, skin, '#6e4c4b');
  const metal = ctx.createLinearGradient(-11, 0, 11, 0);
  metal.addColorStop(0, '#6c7786');
  metal.addColorStop(0.3 + twist * 0.11, '#e3e6e5');
  metal.addColorStop(1, '#667185');
  ctx.fillStyle = metal;
  ctx.fillRect(-HOLE_X, -101, HOLE_X * 2, 101);
  ellipse(ctx, 0, 0, HOLE_X, HOLE_Y, '#aab3ba');
  ellipse(ctx, 0, 0, HOLE_X - 2.3, HOLE_Y - 1.4, '#414858');
  if (plug > 0) {
    // 筒と同じ径の土片。持ち上げた直後に先端から見える。
    ctx.globalAlpha = plug;
    ctx.fillStyle = '#9e6350';
    ctx.fillRect(-HOLE_X + 2.5, 0, (HOLE_X - 2.5) * 2, 8);
    ellipse(ctx, 0, 8, HOLE_X - 2.5, 3.6, '#b77e60');
    ctx.globalAlpha = 1;
  }

  const grip = ctx.createLinearGradient(-17, 0, 17, 0);
  grip.addColorStop(0, '#5b3d35');
  grip.addColorStop(0.45 + twist * 0.16, '#a57552');
  grip.addColorStop(1, '#664237');
  ctx.beginPath();
  ctx.roundRect(-17, -149, 34, 58, 10);
  ctx.fillStyle = grip;
  ctx.fill();
  ctx.strokeStyle = '#50382f';
  ctx.lineWidth = 2;
  ctx.stroke();
  fillPath(ctx, `M 27 -128 C 16 -138, -3 -139, -12 -129
    Q -17 -121, -9 -118 L 12 -119 Q 17 -118, 20 -110
    C 9 -115, -11 -115, -15 -107 Q -18 -100, -8 -98
    L 14 -99 Q 29 -98, 36 -110 Z`, '#d2a08a', '#7e5751');

  if (height < 4 && Math.abs(twist) > 0.12) {
    // 糸引きや横滑りではなく、刃先を据えたまま小さく回す。
    ctx.beginPath();
    ctx.ellipse(0, -18, 27, 8, 0, 0.03 * Math.PI, 0.86 * Math.PI);
    ctx.strokeStyle = '#f3cf8b';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    fillPath(ctx, 'M -25 -15 L -15 -16 L -21 -8 Z', '#f3cf8b');
  }
  ctx.restore();
}

function paintSection(ctx, alpha) {
  ctx.save();
  ctx.translate(488, 232);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(-58, 0, 125, 130, 10);
  ctx.fillStyle = '#182034';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#7585a9';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 23px "Suien Gothic", "Noto Sans CJK JP", sans-serif';
  ctx.fillStyle = '#fff4df';
  ctx.fillText('断面', 4, 20);
  fillPath(ctx, `M -40 40 Q -37 63 -23 72 Q -14 80 -20 102 Q -21 109 -26 114
    H 26 Q 21 109 20 102 Q 14 80 23 72 Q 37 63 40 40
    H 33 Q 29 58 17 64 H -17 Q -29 58 -33 40 Z`, '#ad755e', '#e1ac90');
  fillPath(ctx, `M -18 115 Q -10 99 -14 85 Q -16 79 -21 73 H 21
    Q 16 79 14 85 Q 10 99 18 115 Z`, '#182034');
  ctx.fillStyle = '#182034';
  for (const site of [-12, 0, 12]) ctx.fillRect(site - 2.5, 63, 5, 13);
  // 断面に掛かる穴から、共通する脚の空洞へと空気が抜ける。
  fillPath(ctx, 'M -1 82 H 1 V 102 H 6 L 0 109 L -6 102 H -1 Z', '#f3cf8b');
  ctx.restore();
}

function paintToolArt(ctx, x, y, twist, floor) {
  const image = art.tool_refined;
  const height = 324;
  const width = height * image.naturalWidth / image.naturalHeight;
  ctx.save();
  // 刃が土に入ったぶんだけ、底面より下の先端を隠す。
  if (y > floor) {
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, floor + 0.5);
    ctx.clip();
  }
  ctx.translate(x, y);
  ctx.rotate(0.025 * twist);
  ctx.drawImage(image, -width * 0.125, -height * 0.995, width, height);
  ctx.restore();
}

function paintFinishingArt(ctx, image, form, time, index, phase, reduced, night) {
  const [cx, cy, rx, ry] = form;
  const fadeIn = ease(time / PUNCH_START);
  const showTool = time >= PUNCH_START && time < PUNCH_COMPLETE;
  const zoom = reduced ? 1 : 1 + fadeIn * 0.025 + ease((time - PUNCH_COMPLETE) / 0.10) * 0.019;
  const siteAt = i => [cx + HOLE_LAYOUT[i][0] * rx, cy + HOLE_LAYOUT[i][1] * ry];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  ctx.drawImage(image, -4, -2, WIDTH + 8, HEIGHT + 4);
  const marks = ease((time - 0.045) / 0.065);
  for (let i = 0; i < HOLE_LAYOUT.length; i++) {
    const [x, y] = siteAt(i);
    const open = i < index ? 1 : i === index ? ease((phase - REVEAL) / 0.08) : 0;
    if (open < 1 && marks) ellipse(ctx, x, y, 1.3, 0.9, `rgba(75, 42, 28, ${0.52 * marks * (1 - open)})`);
    if (open > 0) {
      ctx.globalAlpha = open;
      ellipse(ctx, x, y + 0.4, 6.9, 3.6, '#251b1b');
      ctx.drawImage(art.hole, x - 8, y - 4.85, 16, 9.7);
      ctx.globalAlpha = 1;
    }
  }

  if (showTool) {
    const [toX, toY] = siteAt(index);
    const approach = ease(phase / 0.22);
    const down = ease((phase - 0.22) / (CONTACT - 0.22));
    const up = ease((phase - 0.62) / 0.24);
    const exit = ease((phase - 0.83) / 0.17);
    const press = Math.sin(Math.PI * clamp((phase - CONTACT) / 0.23));
    const x = toX + (1 - approach) * 59 + exit * 46;
    const y = toY - 49 * (1 - down + up) - (1 - approach) * (toY - 33) - exit * (toY - 30) + press * 6;
    if (approach > 0.9) {
      const opacity = 0.22 * down * (1 - up);
      ellipse(ctx, toX + 4, toY + 2, 9, 4, `rgba(42, 25, 23, ${opacity})`);
    }
    if (phase >= REVEAL && y < toY - 5) {
      const length = 5 + 6 * ease((phase - REVEAL) / 0.11);
      ctx.drawImage(art.plug, x - 4.5, y - 2, 9, length);
    }
    paintToolArt(ctx, x, y, press, toY);
  }
  if (night) {
    ctx.fillStyle = 'rgba(27, 26, 52, 0.27)';
    ctx.fillRect(-10, -12, WIDTH + 20, HEIGHT + 24);
  }
  ctx.restore();
  if (time > PUNCH_COMPLETE) paintSection(ctx, reduced ? 1 : ease((time - PUNCH_COMPLETE) / 0.08));
}

// 火の回った窯から、手に取れる温度まで冷ました器に切り替える。
export const KILN_REVEAL = 0.55;

function showGlaze(ctx, t, piece, hot, atlas, reduced) {
  const heat = 1 - ease((t - 0.06) / 0.58);
  const size = lerp(278, 338, ease(t / 0.84));
  const x = (WIDTH - size) / 2, y = (HEIGHT - size) / 2;
  const cx = WIDTH / 2, cy = HEIGHT / 2;

  // 透明な面に器を先に描き、縁を渡る反射だけを釉薬の上に重ねる。
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  if (atlas) paintFiredView(ctx, atlas, 0, heat, x, y, size);
  else if (ready(piece)) {
    ctx.drawImage(piece, x, y, size, size);
    if (ready(hot)) {
      ctx.globalAlpha = heat;
      ctx.drawImage(hot, x, y, size, size);
      ctx.globalAlpha = 1;
    }
  }
  if (!reduced) {
    const line = x + size * (1.8 * ease((t - 0.22) / 0.68) - 0.4);
    const shine = ctx.createLinearGradient(line, cy, line + 90, cy + 35);
    shine.addColorStop(0, '#fff6cf00');
    shine.addColorStop(0.44, '#fff5d61f');
    shine.addColorStop(0.53, '#fff6db54');
    shine.addColorStop(0.61, '#fffbed24');
    shine.addColorStop(1, '#fff6cf00');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = shine;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalCompositeOperation = 'destination-over';
  const floor = y + size * 0.94;
  ctx.save();
  ctx.translate(cx, floor);
  ctx.scale(1, 0.15);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 138);
  shade.addColorStop(0, '#030710');
  shade.addColorStop(0.52, '#080913bf');
  shade.addColorStop(1, '#08091300');
  ellipse(ctx, 0, 0, 138, 138, shade);
  ctx.restore();

  // 金の円相と光の粉。絵や文字にかからないよう、すべて器の後ろに置く。
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = ['#ffd692b8', '#ffc27056', '#ffdb9145'][i];
    ctx.beginPath();
    ctx.arc(cx - 2 * i, cy - 11, 157 + i * 6 + t * 9, -0.55 + i * 2.1, 3.84 + i * 2.1);
    ctx.stroke();
  }
  for (let i = 0; i < 36; i++) {
    const k = (i * 0.618 + t * (0.11 + i % 4 * 0.05)) % 1;
    const px = 60 + (i * 137) % 456, py = (1 - k) * HEIGHT;
    const r = (i % 4 + 1) * 0.54;
    ctx.globalAlpha = Math.sin(Math.PI * k) * 0.8;
    ellipse(ctx, px, py, r, r, '#ffe3a5');
  }
  ctx.globalAlpha = 1;
  const back = ctx.createRadialGradient(cx, cy - 25, 36, cx, cy, 270);
  back.addColorStop(0, '#fff0bd');
  back.addColorStop(0.48, '#b8c8cd');
  back.addColorStop(0.68, '#486382');
  back.addColorStop(1, '#182030');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(255, 174, 84, ${0.35 * heat})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function drawKiln(canvas, progress, piece, reduced = false, firedAtlas = null, hot = null) {
  const ctx = canvas.getContext('2d');
  const glow = reduced ? 0.82 : ease(progress / 0.43);
  ctx.save();
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  if (progress >= KILN_REVEAL) {
    showGlaze(ctx, (progress - KILN_REVEAL) / (1 - KILN_REVEAL), piece, hot, firedAtlas, reduced);
    ctx.restore();
    return;
  }
  const zoom = reduced ? 1 : 1 + 0.46 * ease(progress / KILN_REVEAL);
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-WIDTH / 2, -HEIGHT / 2 - (zoom - 1) * 50);
  ctx.fillStyle = '#43221a';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // 窯の外枠を切って炉床に寄る。両方の背景で棚の中央を同じ高さに合わせる。
  const arch = ready(art.blenderKiln);
  const kiln = arch ? art.blenderKiln : art.kiln;
  if (ready(kiln)) {
    const height = arch ? 600 : HEIGHT;
    const width = height * kiln.naturalWidth / kiln.naturalHeight;
    ctx.drawImage(kiln, (WIDTH - width) / 2, arch ? -176 : 0, width, height);
  }
  if (firedAtlas || ready(piece)) {
    // ハガルは奥の耐火れんが約2段分。回転見本・静止画ともに脚の下端は画像の高さの95%。
    const size = 112, floor = 300;
    const x = (WIDTH - size) / 2, y = floor - size * 0.95;
    const radius = size * 0.42;
    ctx.save();
    ctx.translate(WIDTH / 2, floor - size * 0.03);
    ctx.scale(1, 0.23);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    shadow.addColorStop(0, 'rgba(24, 9, 7, .95)');
    shadow.addColorStop(0.5, 'rgba(35, 13, 8, .6)');
    shadow.addColorStop(1, 'rgba(37, 14, 8, 0)');
    ellipse(ctx, 0, 0, radius, radius, shadow);
    ctx.restore();
    ctx.save();
    if (firedAtlas) {
      ctx.filter = `sepia(0.36) saturate(${1 + glow * 0.40}) brightness(${0.59 + glow * 0.42})`;
      paintFiredView(ctx, firedAtlas, 0, 0.28 + glow * 0.72, x, y, size);
    } else {
      ctx.filter = `sepia(${0.70 + glow * 0.22}) saturate(${1 + glow * 0.45}) brightness(${0.7 + glow * 0.36})`;
      ctx.drawImage(piece, x, y, size, size);
    }
    ctx.restore();
  }
  const heat = ctx.createRadialGradient(287, 232, 12, 287, 232, 341);
  heat.addColorStop(0, `rgba(244, 144, 64, ${glow * 0.19})`);
  heat.addColorStop(1, 'rgba(38, 13, 15, .46)');
  ctx.fillStyle = heat;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (!reduced) {
    for (let i = 0; i < 24; i++) {
      const life = (progress * (0.65 + (i % 5) * 0.12) + i * 0.618) % 1;
      const x = 81 + (i * 107) % 416 + Math.sin(i + life * 6) * (5 + 13 * life);
      const y = 342 - (107 + (i * 83) % 175) * life;
      ctx.globalAlpha = glow * Math.sin(life * Math.PI) * (0.27 + (i % 3) * 0.16);
      ellipse(ctx, x, y, 0.7 + (i % 4) * 0.3, 1 + (i % 4) * 0.45, i % 4 ? '#ff9b46' : '#fff3bb');
    }
    ctx.globalAlpha = 1;
  }
  const light = ctx.createRadialGradient(288, 295, 42, 288, 295, 230);
  light.addColorStop(0, '#ffb13900');
  light.addColorStop(0.67, '#ff7827');
  light.addColorStop(1, '#ff541400');
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = glow * 0.50;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(19, 9, 15, ${0.38 * (1 - glow)})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = `rgba(255, 170, 68, ${0.35 * ease((progress - 0.47) / 0.08)})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

export function drawFinishing(canvas, progress, shape, { reduced = false, night = false } = {}) {
  const ctx = canvas.getContext('2d');
  const form = Object.hasOwn(SHAPES, shape) ? SHAPES[shape] : SHAPES.wan;
  const sites = HOLE_LAYOUT.map(([u, v]) => ({
    x: CENTER_X + u * form.floorRadius,
    y: form.floorY + v * form.floorDepth,
  }));
  const time = clamp(progress);
  const cycle = clamp((time - PUNCH_START) / (PUNCH_COMPLETE - PUNCH_START)) * sites.length;
  const index = Math.min(sites.length - 1, Math.floor(cycle));
  const phase = cycle - index;
  const visibleHoles = index + Number(phase >= REVEAL);
  const showTool = time >= PUNCH_START && time < PUNCH_COMPLETE;

  ctx.save();
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  const artwork = art[shape] ?? art.wan;
  if ([artwork, art.tool_refined, art.hole, art.plug].every(ready)) {
    paintFinishingArt(ctx, artwork, ART_LAYOUT[shape] ?? ART_LAYOUT.wan, time, index, phase, reduced, night);
    ctx.restore();
    return;
  }
  paintWorkbench(ctx);
  paintBowl(ctx, form);
  paintHoles(ctx, sites, visibleHoles, ease((time - 0.08) / 0.05));

  if (showTool) {
    const site = sites[index];
    const previous = sites[index - 1] ?? { x: WIDTH + 25, y: site.y };
    const align = ease(phase / 0.23);
    const x = lerp(previous.x, site.x, align);
    const y = lerp(previous.y, site.y, align);
    const lower = ease((phase - 0.23) / 0.30);
    const lift = ease((phase - 0.67) / 0.29);
    const height = 58 * (1 - lower + lift);
    const twist = Math.sin(Math.PI * clamp((phase - 0.51) / 0.19));
    const plug = phase > REVEAL ? ease((phase - REVEAL) / 0.05) : 0;
    const exit = index === sites.length - 1 ? ease((phase - 0.91) / 0.09) : 0;
    if (align > 0.95 && height < 28) {
      ellipse(ctx, x + 2, y + 1, 13, 6, `rgba(61, 39, 39, ${0.23 * (1 - height / 28)})`);
    }
    paintPunch(ctx, x + exit * 38, y - height - exit * 53, twist, plug, height);
  }
  if (time > PUNCH_COMPLETE) paintSection(ctx, ease((time - PUNCH_COMPLETE) / 0.06));
  ctx.restore();
}
