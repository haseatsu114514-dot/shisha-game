import { createCamel, PIXELS_PER_METER, raceBib } from "./camel.js";
import { createCar } from "./car.js";
import { createConvoy } from "./convoy.js";
import { laurels, confetti } from "./celebration.js";
import { PERFECT, GOOD, attackProgress } from "./model.js";

const W = 390;
const PHOTO_LINE = 278;
export const HOME_STRETCH = 60;
// プレイヤーの時計・採点とは別に、ゴールカメラの再生時間だけを進める。
export const PHOTO = { threshold: 2.5, replayThreshold: 5, skipDuration: 1.2, shutter: 1.72, reveal: 2.06, end: 3.54 };
const LAP_START = PHOTO.end - 1.08;
const LAP_WIPE = 0.2;
const tau = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mod = (x, n) => ((x % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);

// 鼻先の差は接戦時に大きく、6mを超えたら圧縮して4頭を長く画角に収める。
function offset(meters) {
  const near = clamp(meters, -6, 6);
  return near * 11 + (meters - near) * 6.5;
}

function tile(width, height, paint) {
  const sheet = document.createElement("canvas");
  sheet.width = width * 2;
  sheet.height = height * 2;
  const c = sheet.getContext("2d");
  c.scale(2, 2);
  let seed = 2341;
  paint(c, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  return sheet;
}

function palms(c, random) {
  for (let j = 0; j < 23; j++) {
    const size = 0.22 + random() * 0.65;
    c.save();
    c.translate(45 + random() * 825, 110);
    c.scale(size, size);
    c.fillStyle = j < 15 ? "#9b4541" : "#562d43";
    c.fill(new Path2D("M0 0Q3 -23 0 -58L3 -58Q10 -25 7 0Z"));
    c.translate(0, -56);
    for (let i = 0; i < 11; i++) {
      c.save();
      c.scale(i % 2 ? 1 : -1, 1);
      c.rotate(random() * 1.9 - 1.45);
      c.fill(new Path2D("M0 0Q23 -15 35 13L28 7L24 8L22 4L20 6L18 2L16 4L14 1L13 3Q7 -1 0 0"));
      c.restore();
    }
    c.restore();
  }
  c.fillStyle = "#642b3a";
  for (let i = 0; i < 900; i += 3) c.fillRect(i, 105 - random() * 7, 5, 13);
}

function sand(c, random) {
  for (let i = 0; i < 950; i++) {
    const y = random();
    c.fillStyle = ["#9a301929", "#fff4ac55", "#f57c3344"][i % 3];
    c.fillRect(random() * 480, 300 * y, random() ** 4 * 50 + 1, random() * 1.6 + 0.4);
  }
}

function rail(c) {
  for (let i = 0; i < 6; i++) {
    const x = i * 75;
    c.fillStyle = "#702d3b";
    c.fillRect(x, 44, 6, 28);
    c.fillStyle = "#fff2bc";
    c.fillRect(x, 44, 3, 24);
  }
  c.fillStyle = "#863041";
  c.fillRect(0, 46, 450, 5);
  c.fillStyle = "#ffe5a5";
  c.fillRect(0, 45, 450, 3);
  c.fillStyle = "#ffc26b";
  c.fillRect(0, 56, 450, 2);
  c.translate(245, 0);
  c.fillStyle = "#753045";
  c.fillRect(0, 4, 2, 46);
  c.fillStyle = "#ec3133";
  c.fill(new Path2D("M0 5Q-24 3 -40 12L-29 13L-35 22L0 17Z"));
  c.fillStyle = "#ffdc7b";
  c.fill(new Path2D("M-10 6L-5 11L-11 17L-17 12Z"));
}

function band(c, sheet, y, height, offset, width = sheet.width / 2) {
  for (let x = -mod(offset, width); x < W; x += width) c.drawImage(sheet, x, y, width + 0.45, height);
}

function dust(c, x, y, meters, power) {
  c.save();
  c.translate(x, y);
  const opacity = c.globalAlpha;
  for (let i = 0; i < 32; i++) {
    const age = mod(i * 0.619 + meters * 0.154, 1);
    const dx = -age * 148 + (i % 6) * 15 - 35,
      dy = -age * (8 + (i % 8) * 6);
    c.fillStyle = i % 3 ? "#ffdfa0" : "#fff0ab";
    c.globalAlpha = opacity * power * (1 - age) * (i % 3 ? 0.42 : 0.75);
    if (i % 3) {
      c.beginPath();
      c.ellipse(dx, dy, age * 30 + 2, age * 16 + 1, 0, 0, tau);
      c.fill();
    } else c.fillRect(dx, dy, 2 + (i % 9), 1.6);
  }
  c.restore();
}

// 後ろ脚から巻き上がる砂をゼッケンの色で縁取る。名札の下に収まる高さで描き、
// 声掛けの輪と区別するため光の粒はゼッケンと同じ菱形にする。
function createWake(index) {
  const { cloth, edge } = raceBib(index);
  const light = index ? edge : "#ffd04b";
  const sheet = tile(256, 96, (c) => {
    c.translate(256, 92);
    const wind = c.createLinearGradient(-250, 0, -10, 0);
    wind.addColorStop(0, cloth + "00");
    wind.addColorStop(0.42, cloth + "e6");
    wind.addColorStop(0.84, light);
    wind.addColorStop(1, light + "00");
    c.fillStyle = wind;
    c.fill(new Path2D("M-256 -83Q-164 -25 -21 -9L-75 -8L0 0Q-148 5 -246 -35L-172 -24Z"));
    c.fillStyle = light;
    c.fill(new Path2D("M-222 -70Q-124 -23 -46 -13Q-152 -31 -222 -70M-216 -22L-66 -2Q-175 -6 -216 -22"));
    c.fillStyle = "#fff9dc";
    c.fill(new Path2D("M-206 -47Q-116 -12 -17 -6Q-129 -6 -206 -47M-160 -51L-61 -21Q-125 -35 -160 -51"));
  });
  return (c, x, y, scale, meters, strength) => {
    c.save();
    c.translate(x, y);
    // 仕掛けた瞬間に足元から伸ばし、走った距離に合わせて尾をなびかせる。
    const reach = 0.65 + 0.35 * strength;
    c.scale(scale * reach, scale * reach * (1 + Math.sin(meters * 0.7) * 0.09));
    c.globalAlpha = strength;
    c.drawImage(sheet, -256, -92, 256, 96);
    for (let i = 0; i < 12; i++) {
      const age = mod(meters * 0.145 + i * 0.618, 1);
      const x = -42 - age * 192;
      const y = -8 - age * (18 + (i % 5) * 18);
      const size = (1.5 + i % 4) * (1 - age * 0.5);
      c.fillStyle = i % 2 ? light : "#fff9dc";
      c.globalAlpha = strength * Math.min(1, (1 - age) * 3);
      c.beginPath();
      c.moveTo(x + size, y);
      c.lineTo(x, y - size);
      c.lineTo(x - size * 3, y);
      c.lineTo(x, y + size);
      c.fill();
    }
    c.restore();
  };
}

function createMarker(color) {
  const plate = tile(76, 24, (c) => {
    c.translate(38, 12);
    const rim = new Path2D("M-36 0L-28 -10H29L36 0L29 10H-28Z");
    c.fillStyle = "#062832";
    c.fill(rim);
    c.strokeStyle = "#914636";
    c.lineWidth = 2.8;
    c.stroke(rim);
    c.strokeStyle = "#ffcf8a";
    c.lineWidth = 1.2;
    c.stroke(rim);
    c.fillStyle = color;
    c.fill(new Path2D("M-33 0L-28 -7L-24 0L-28 7Z"));
    c.fillStyle = "#fffad78f";
    c.fill(new Path2D("M-33 0L-28 -7L-28 0Z"));
  });
  return (c, x, y, name) => {
    c.save();
    c.translate(clamp(x, 38, 352), y);
    c.drawImage(plate, -38, -12, 76, 24);
    c.fillStyle = "white";
    c.font = '700 12px "Suien Gothic", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(name, 2, -0.5);
    c.restore();
  };
}

function timing(c, x, y, delta, lead, scale) {
  const hit = Math.abs(delta) <= PERFECT;
  const radius = 23 + (delta / lead) * 32;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = hit ? "#fff59980" : "#160e3440";
  c.beginPath();
  c.arc(0, 0, 23, 0, tau);
  c.fill();
  for (const r of [23, radius]) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.lineWidth = 6;
    c.strokeStyle = "#421837c0";
    c.stroke();
    c.lineWidth = 3.8;
    c.strokeStyle = hit ? "#fffca0" : r === 23 ? "#fff" : delta <= GOOD ? "#ffde49" : "#43ffed";
    c.stroke();
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(tau / 4);
    c.fillStyle = "white";
    c.fillRect(-1, 26, 2, 6);
  }
  c.restore();
}

// 全頭を同じ方向に拡大し、走路の順番を保つ。遠くの相手に寄る時でも
// 間にいるラクダの縮尺は下げず、主役の輪郭が読めるように透明度を変える。
export function duelLanes(s, pairIndex, focus) {
  const mix = (a, b) => a + (b - a) * focus;
  // 相手が手前のレーンにいるほど、奥を走る2頭に余白を空ける。
  const depth = 2 - pairIndex;
  const lanes = s.rivals.map((r, i) => {
    const paired = i === pairIndex;
    const near = smooth(clamp((14 - Math.abs(r.distance - s.distance)) / 6, 0, 1));
    const normal = 0.393 + i * 0.021;
    return {
      foot: mix(0.35 + 0.081 * i, 0.368 + 0.052 * i + depth * (0.024 + 0.005 * i)),
      size: mix(normal, paired ? 0.755 : normal * 1.4),
      opacity: paired ? 1 : mix(1, 0.3 * near),
    };
  });
  lanes.push({ foot: mix(0.617, 0.634), size: mix(0.572, 0.86), opacity: 1 });
  return lanes;
}

// 先頭の通過時の距離差を共通の縮尺で描く。接戦では２頭の顔を収め、大差なら先頭だけに寄る。
export function finishLanes(s) {
  const [winner, second] = s.order;
  return s.photo.lanes.filter((r) => r.id === winner || (r.id === second && s.length - r.distance < PHOTO.threshold));
}

// 写真判定リプレイを流すのは、自分の着順を決めた相手との着差が接戦の範囲の時だけ（#5470）。
// 着差はゴール速度（約21〜24m/s）で約0.21〜0.24秒差にあたる 5m。大差の時は通常の画面のまま結果へ進む。
export function closeFinish(s) {
  return Number.isFinite(s?.margin) && Math.abs(s.margin) <= PHOTO.replayThreshold;
}

// リプレイを流す条件は接戦に限らない: 自分が1着なら独走でも、最後のひと伸びをスローで見せる（#5558）。
// 写真判定そのものの対象（closeFinish）は変えず、見せ方だけを広げる。
export function slowFinish(s) {
  return closeFinish(s) || !!s?.won;
}

// 接戦の最後の数十cmを引き延ばす。先頭が線に触れる瞬間だけが計時の基準。
// その後は２頭とカメラを共通の距離だけ進め、通過後の追い越しを見せない。
export function finishView(s, height, elapsed, reduced) {
  const lanes = finishLanes(s);
  const first = lanes.find((r) => r.id === s.order[0]);
  const gap = Math.max(...lanes.map((r) => s.length - r.distance));
  // 着差と顔の長さを合わせて収める。鼻先から耳まで約58px。
  const size = Math.min(3.85, height / lanes.length / 72, (PHOTO_LINE - 32) / (58 + gap * PIXELS_PER_METER));
  const age = reduced ? 0 : elapsed - PHOTO.shutter;
  const left = clamp(-age / PHOTO.shutter, 0, 1);
  const scale = size * (1 - 0.23 * left);
  // 線の手前で減速。先着の顔を0.4秒追ってから、一気に右端を抜ける。
  const run = clamp((age - 0.4) / 0.69, 0, 1);
  const pan = 178 * smooth(run);
  const travel = -94 * (0.65 * left + 0.35 * left ** 3) + 64 * Math.max(0, age) + 1340 * run ** 2;
  const delta = (travel + pan) / (PIXELS_PER_METER * scale);
  const line = PHOTO_LINE - pan;
  return {
    scale,
    line,
    t: s.photo.t + delta / first.speed,
    crossed: age >= 0,
    lanes: lanes.map((r) => {
      const meters = r.distance + delta;
      const nose = line + (meters - s.length) * PIXELS_PER_METER * scale;
      return { ...r, meters, nose };
    }),
  };
}

function finishPost(c, line, horizon, h, time) {
  // 白い芯の左端が計時位置。通過後はカメラが追い、線が左へ流れる。
  const beam = c.createLinearGradient(line - 28, 0, line + 36, 0);
  ["#ffda4100", "#ffbf285c", "#fff262f0", "#ffb11d8c", "#ffe32100"].forEach((v, i) => beam.addColorStop(i / 4, v));
  c.fillStyle = beam;
  c.fillRect(line - 28, horizon - 36, 64, h);
  c.fillStyle = "#fffde4";
  c.fillRect(line, horizon - 36, 8, h);
  c.fillStyle = "#fff4b0";
  c.fillRect(line + 16, horizon - 36, 1, h);
  c.fillRect(line + 12, horizon - 36, 1, h);
  if (time > 0) {
    // 線に沿った光の粒が、鼻先が近づくほど速く立ち昇る。
    c.fillStyle = "#fffad2";
    for (let i = 0; i < 30; i++) {
      const offset = mod(0.618 * i - time * time * (0.1 + (i % 5) * 0.024), 1);
      const x = line + 4 + Math.sin(i * 13 + time) * (i % 24);
      const y = horizon + (h - horizon) * offset;
      c.fillRect(x, y, i % 3 + 1, 2 + (i % 6) * time);
    }
  }
  c.save();
  c.translate(line + 4, horizon - 36);
  c.transform(1, 0, -0.21, 1, 0, 0);
  c.fillStyle = "#fff3c9";
  c.fillRect(-65, -15, 130, 30);
  c.fillStyle = "#33132b";
  c.fillRect(-63, -13, 126, 26);
  c.fillStyle = "#ffdc7b";
  for (const side of [-56, 40]) {
    for (let i = 0; i < 8; i++) c.fillRect(side + (i % 2) * 8 + ((i >> 1) % 2) * 4, -8 + (i >> 1) * 4, 4, 4);
  }
  c.fillStyle = "#fffdf1";
  c.font = "900 17px Arial, sans-serif";
  c.textAlign = "center";
  c.fillText("FINISH", 0, 6);
  c.restore();
}

function finishTrails(c, lanes, centers, winner, age) {
  // 先着の走り抜けたあとを引く光。２着側には細い風だけを残す。
  for (const [i, r] of lanes.entries()) {
    const first = i === winner;
    const edge = Math.min(r.nose - 32, W + 160);
    const fade = clamp((r.nose - PHOTO_LINE) / 96, 0, 1) * clamp((1.62 - age) * 1.6, 0, 1);
    const trail = c.createLinearGradient(0, centers[i] - 80, 0, centers[i] + 80);
    trail.addColorStop(0, "#ffab0000");
    trail.addColorStop(0.5, "#ffed83");
    trail.addColorStop(1, "#ffab0000");
    c.globalAlpha = first ? fade : fade * 0.35;
    c.globalCompositeOperation = "lighter";
    c.fillStyle = trail;
    c.fillRect(0, centers[i] - 80, edge, 160);
    c.fillStyle = "#fffde0";
    for (let j = 0; j < 14; j++) {
      const x = edge - mod(j * 83 + (age + PHOTO.shutter) * 730, W);
      c.fillRect(x, centers[i] + Math.sin(j * 4) * (j * 5), -170, j % 3 + 1);
    }
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
}

function finishMarker(c, r, y, first) {
  const color = ["#cb1936", "#006b73", "#1448ae", "#80219c"][r.index];
  const width = r.index === 0 ? 157 : 104;
  c.save();
  c.translate(18 + Math.max(0, r.nose - PHOTO_LINE - 36), y);
  c.transform(1, 0, -0.24, 1, 0, 0);
  c.fillStyle = "#2b0a27a8";
  c.fillRect(-2, -13, width + 4, 34);
  c.fillStyle = first ? "#fff5bd" : "#fff1dc";
  c.fillRect(-2, -17, width + 4, 34);
  c.fillStyle = color;
  c.fillRect(0, -15, width, 30);
  c.fillStyle = first ? "#ffd45e" : "#190f29e8";
  c.fillRect(9, -15, 86, 30);
  c.transform(1, 0, 0.24, 1, 0, 0);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = '900 18px "Suien Gothic", sans-serif';
  c.fillStyle = first ? "#481729" : "#fff9e5";
  c.fillText(r.name, 52, 0);
  if (r.index === 0) {
    c.font = '900 15px "Suien Gothic", sans-serif';
    c.fillStyle = "white";
    c.fillText("あなた", 125, 0);
  }
  if (first) {
    c.font = 'italic 900 27px "Suien Gothic", sans-serif';
    c.lineWidth = 5;
    c.strokeStyle = "#441531";
    c.strokeText("1着", width + 35, -1);
    c.fillStyle = "#fff58d";
    c.fillText("1着", width + 35, -1);
  }
  c.restore();
}

// 先着の鼻先を発光源にして、線を割る瞬間にだけ光を散らす。
function finishBurst(c, x, y, age) {
  if (age < 0 || age > 1.3) return;
  c.save();
  c.translate(x, y);
  const light = Math.max(0, 1 - age / 0.48);
  const radius = 36 + 340 * (1 - light);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, "white");
  glow.addColorStop(0.2, "#fff494ed");
  glow.addColorStop(0.46, "#ffa00091");
  glow.addColorStop(1, "#ff770000");
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = light;
  c.fillStyle = glow;
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  c.scale(2.2, 1);
  for (let i = 0; i < 42; i++) {
    c.rotate(2.4);
    c.fillStyle = i % 3 ? "#ffb52472" : "#fffad4";
    const w = light * (i % 7 + 1);
    c.beginPath();
    c.moveTo(0, -w);
    c.lineTo(radius * (0.56 + Math.sin(i * 5) * 0.46), 0);
    c.lineTo(0, w);
    c.fill();
  }
  c.restore();
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 90; i++) {
    const d = age * (120 + (i * 157) % 720);
    const dx = d * Math.cos(2.4 * i) * 1.5;
    const dy = d * Math.sin(2.4 * i) + 180 * age * age;
    c.save();
    c.translate(dx, dy);
    c.rotate(i + age * 6);
    c.globalAlpha = clamp(1.3 - age, 0, 1);
    c.fillStyle = ["#fffacf", "#ffcc2e", "#ff8a22"][i % 3];
    const w = (1 + i % 7) * (0.5 + Math.abs(Math.sin(7 * age + i)));
    c.beginPath();
    c.moveTo(-w, 0);
    c.lineTo(0, -w * 0.6);
    c.lineTo(w * 1.7, 0);
    c.lineTo(0, w * 0.6);
    c.fill();
    c.restore();
  }
  c.restore();
}

// 並走車を基準に手前のレーンを追う。競り合いの間だけ2頭の中点へ寄せ、
// 奥行きも広げる。距離差が大きいときは先に行った側が画面の外へ出る。
export function createTrack(canvas, assets = (name) => new URL(name, import.meta.url)) {
  const c = canvas.getContext("2d", { alpha: false });
  const sky = new Image();
  sky.src = assets("sunset.webp");
  const stand = new Image();
  let podium;
  stand.onload = () => { podium = null; };
  stand.src = assets("grandstand.svg");
  const runners = [0, 1, 2, 3].map(createCamel);
  const wakes = [0, 1, 2, 3].map(createWake);
  // 脚、胴、鞍をまず不透明で合成。パーツの重なりだけが濃くなるのを防ぐ。
  // 半透明になる2頭には1枚の小さな描画面を使い回す。
  const layer = document.createElement("canvas");
  const shade = layer.getContext("2d");
  const suv = new Image();
  suv.src = assets("suv.webp");
  const car = createCar(suv);
  const convoy = createConvoy();
  const markers = ["#ff5448", "#37e6cd", "#669eff", "#d488ff"].map(createMarker);
  const trees = tile(900, 110, palms),
    fence = tile(450, 72, rail),
    dirt = tile(480, 300, sand);
  let h,
    zoom = 0,
    lag = 0,
    lastDistance = 0,
    sandOffset = 0,
    burstAt = -1,
    asphalt,
    track,
    vignette;
  let introFrame = null;
  // 高密度画面でコマ落ちが続く時だけ、走路の描画倍率を下げる。操作盤には影響しない。
  // ゲームの倍速に左右されない実時間で判定し、走行中は倍率を行き来させない。
  const reducedScale = 1.5;
  let maxScale = 2,
    samples = 0,
    late = 0;
  function sampleFrame(ms) {
    if (canvas.width <= W * reducedScale) return;
    if (ms > 25) late++;
    if (++samples < 45) return;
    if (late >= 10) {
      maxScale = reducedScale;
      resize();
    }
    samples = late = 0;
  }
  function start() {
    maxScale = 2;
    samples = late = 0;
    resize();
  }
  function resize() {
    introFrame = null;
    podium = null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const scale = Math.min(maxScale, (devicePixelRatio * rect.width) / W);
    h = (W * rect.height) / rect.width;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(h * scale);
    c.setTransform(canvas.width / W, 0, 0, canvas.height / h, 0, 0);
    const density = Math.min(1.5, scale);
    layer.width = Math.ceil(W * density);
    layer.height = Math.ceil(190 * density);
    shade.setTransform(layer.width / W, 0, 0, layer.height / 190, 0, 0);
    vignette = c.createRadialGradient(W / 2, h * 0.445, 56, W / 2, h * 0.445, 250);
    vignette.addColorStop(0, "#ffca6d10");
    vignette.addColorStop(0.57, "#a548281e");
    vignette.addColorStop(1, "#350d336e");
    track = c.createLinearGradient(0, h * 0.23, 0, h * 0.68);
    ["#ff9947", "#ffdb85", "#ffb451", "#db6c39", "#993d32"].forEach((v, i) => track.addColorStop(i / 4, v));
    asphalt = c.createLinearGradient(0, 0, 0, h * 0.18);
    ["#964333", "#633140", "#412035", "#201c32"].forEach((v, i) => asphalt.addColorStop(i / 3, v));
  }
  canvas.addEventListener("contextrestored", resize);
  resize();
  function victory(s, age) {
    const center = h * 0.4;
    const scale = Math.min(1, h / 665);
    const size = 1.1;
    const horizon = center + 16 * scale;
    const travel = age * 7;
    // 拡大した鞍が右へ抜ける方向に光を走らせ、スタンド前の全身像へ切り替える。
    c.save();
    if (age < LAP_WIPE) {
      const edge = (W + 180) * smooth(age / LAP_WIPE);
      c.beginPath();
      c.moveTo(-180, 0);
      c.lineTo(edge, 0);
      c.lineTo(edge - 180, h);
      c.lineTo(-180, h);
      c.closePath();
      c.strokeStyle = "#ffce4c9c";
      c.lineWidth = 34;
      c.stroke();
      c.strokeStyle = "#fffdc3";
      c.lineWidth = 10;
      c.stroke();
      c.clip();
    }
    // 動かない背景は実際の解像度で一度だけ描く。切り替え中もSVGと金細工を毎回合成しない。
    if (!podium) {
      podium = document.createElement("canvas");
      podium.width = canvas.width;
      podium.height = canvas.height;
      const bg = podium.getContext("2d", { alpha: false });
      bg.setTransform(c.getTransform());
      const dusk = bg.createLinearGradient(0, 0, 0, Math.max(1, horizon - 240));
      dusk.addColorStop(0, "#30183b");
      dusk.addColorStop(1, "#593457");
      bg.fillStyle = dusk;
      bg.fillRect(0, 0, W, h);
      if (stand.naturalWidth) bg.drawImage(stand, 0, horizon - 240, W, 240);
      bg.fillStyle = track;
      bg.fillRect(0, horizon, W, h);
      bg.fillStyle = vignette;
      bg.fillRect(0, 0, W, h);
      bg.translate(W / 2, center);
      bg.scale(scale, scale);
      laurels(bg);
    }
    c.drawImage(podium, 0, 0, W, h);
    c.globalAlpha = 0.48;
    band(c, dirt, horizon, h - horizon, travel * PIXELS_PER_METER * scale * size);
    c.globalAlpha = 1;
    c.translate(W / 2, center);
    c.scale(scale, scale);
    confetti(c, age);
    c.fillStyle = "#80203d80";
    c.beginPath();
    c.ellipse(0, 100, 125, 9, 0, 0, tau);
    c.fill();
    dust(c, -62, 100, travel, 1);
    runners[0](c, 0, 100, size, s.length + travel, s.speed, s.photo.t + travel / s.speed, false, 0);
    c.restore();
  }
  function photoFinish(s, elapsed, reduced) {
    // 写真判定と着順表示を終えた勝利時だけ、残りの再生時間をウイニングランに使う。
    const lap = !reduced && s.won ? elapsed - LAP_START : 0;
    if (lap >= LAP_WIPE) return victory(s, lap);
    const { lanes, scale, t, line, crossed } = finishView(s, h * 0.68, elapsed, reduced);
    const age = reduced ? 0 : elapsed - PHOTO.shutter;
    const time = reduced ? 0 : elapsed;
    const pan = PHOTO_LINE - line;
    const scroll = time * 32 + pan;
    const horizon = h * 0.16;
    const centers = lanes.map((r, i) => {
      const base = lanes.length === 1 ? 0.47 : 0.35 + 0.29 * i;
      return h * base + 3 * scale * Math.sin(time * 2.6 + r.index * 2);
    });
    const winner = lanes.findIndex((r) => r.id === s.order[0]);
    const y = centers[winner];
    c.save();
    const kick = Math.max(0, 1 - age * 4);
    if (crossed && !reduced) c.translate(0, 5 * kick * Math.sin(age * 60));
    // 斜光の射す同じ砂地に２頭を重ね、空と柵はゆっくり奥へ流す。
    c.fillStyle = "#fa7239";
    c.fillRect(0, -6, W, h + 12);
    if (sky.naturalWidth) c.drawImage(sky, -137 - scroll * 0.05, horizon - 240, 550, 242);
    band(c, trees, horizon - 83, 80, 120 + scroll * 0.26);
    band(c, fence, horizon - 56, 68, scroll * 0.7);
    const sand = c.createLinearGradient(0, horizon, 0, h);
    ["#ffdb79", "#f9651e", "#ff9b32", "#da4323", "#6a1933"].forEach((v, i) => sand.addColorStop(i / 4, v));
    c.fillStyle = sand;
    c.fillRect(0, horizon, W, h);
    band(c, dirt, horizon, h - horizon, scroll, 710);
    for (let i = 0; i < 92; i++) {
      const x = mod(i * 199 - scroll * (1 + (i % 7) * 0.62), W + 230) - 230;
      const py = horizon + (h - horizon) * mod(i * 0.618, 1);
      c.fillStyle = ["#ffe3808c", "#c340237a", "#fffaafbc"][i % 3];
      c.fillRect(x, py, 14 + (i * 29) % 112 + pan * 0.46, 1 + (i % 4) * 0.6);
    }
    c.fillStyle = vignette;
    c.fillRect(0, 0, W, h);
    finishPost(c, line, horizon, h, time);
    for (const [i, r] of lanes.entries()) {
      if (r.nose > W + scale * 270) continue;
      const cy = centers[i];
      runners[r.index](c, r.nose, cy, scale, r.meters, r.speed, t, false, 0, r.stamina, true);
      if (i === 0 && lanes.length === 2) {
        // 奥の脚が手前の顔の横に割り込まないよう、舞い上がった砂を間に挟む。
        const haze = c.createRadialGradient(0, h * 0.81, 42, 0, h * 0.81, h * 0.39);
        haze.addColorStop(0, "#df6023fc");
        haze.addColorStop(0.57, "#ffad42c4");
        haze.addColorStop(1, "#ffda7600");
        c.fillStyle = haze;
        c.fillRect(0, h * 0.42, W, h * 0.58);
      }
    }
    if (crossed && lanes.length === 2) {
      // 逆光で先着だけを縁取る。ごく僅差でも光の中心がどちらか分かるようにする。
      const contrast = c.createLinearGradient(0, y, 0, centers[1 - winner]);
      contrast.addColorStop(0, "#ffcf7300");
      contrast.addColorStop(0.53, "#47244124");
      contrast.addColorStop(1, "#1d174681");
      c.fillStyle = contrast;
      c.globalAlpha = reduced ? 1 : clamp(age * 18, 0, 1) * clamp(1.5 - age, 0, 1);
      c.fillRect(0, 0, W, h);
      c.globalAlpha = 1;
    }
    if (!reduced && crossed) {
      finishTrails(c, lanes, centers, winner, age);
      finishBurst(c, line, y, age);
    }
    for (const [i, r] of lanes.entries()) {
      finishMarker(c, r, centers[i] - Math.max(h * 0.16, 36 * scale + 18), crossed && i === winner);
    }
    c.restore();
    if (lap > 0) victory(s, lap);
  }
  function draw(s, dt, voice, reduced, finishTime, intro) {
    if (!h) return;
    // カットイン中は数える数字だけが DOM 上で変わる。停止中の走路を毎フレーム塗り直さず、
    // 遅れて届く空・車とリサイズは反映する。ラクダが現れるフレームからは通常どおり描く。
    const still = intro && !s.t;
    if (still && introFrame?.race === s && introFrame.reduced === reduced) return;
    introFrame = null;
    if (s.done && slowFinish(s)) return photoFinish(s, finishTime, reduced);
    const d = s.distance;
    if (!s.t) {
      zoom = 0;
      lag = 0;
      lastDistance = 0;
      sandOffset = 0;
      burstAt = -1;
    }
    zoom = clamp(zoom + dt * (s.duel ? 1 / 0.65 : -1 / 0.55), 0, 1);
    const focus = smooth(zoom);
    // 最後の直線は４頭をまとめて少しずつ拡大する。競り合いの寄りとは重ねない。
    const stretch = reduced ? 0 : smooth(clamp(1 - (s.length - d) / HOME_STRETCH, 0, 1));
    const intensity = Math.max(focus, stretch);
    const surge = reduced ? 0 : clamp(1 - (s.t - burstAt) / 0.72, 0, 1);
    const attack = attackProgress(s);
    const clash = reduced || attack === null ? 0 : smooth(Math.min(1, attack * 7, (1 - attack) * 7));
    const mix = (from, to) => from + (to - from) * focus;
    const pair = focus ? (s.duel?.id ?? s.lastDuelId) : null;
    if (s.t) lag += (clamp((s.speed - 18) * 2, -8, 14) - lag) * (1 - Math.exp(-dt * 5));
    const scale = Math.min(1, h / 822) * (1 + 0.14 * stretch * (1 - focus));
    const pack = s.rivals.reduce((sum, r) => sum + clamp(d - r.distance, -8, 8), 0) / 3;
    const pairIndex = s.rivals.findIndex((r) => r.id === pair);
    const opponent = s.rivals[pairIndex];
    // 集団の速度に合わせて追走し、競り合う2頭に寄る。
    const lanes = duelLanes(s, pairIndex, focus);
    const k = lanes[3].size * scale;
    const gap = mix(pack, opponent ? d - opponent.distance : pack);
    const center = 181 + clamp(gap * 6, -51, 46) + lag;
    // 拡大で鼻先が切れるなら全員を同じ量だけパンする。前後差を作るのは走行距離だけ。
    let lead = 0;
    for (let i = 0; i < 3; i++) lead = Math.max(lead, offset(s.rivals[i].distance - d) * lanes[i].opacity);
    const overflow = Math.max(0, center + 116 * k + lead - (W - 10));
    const me = center - focus * overflow;
    const near = h * lanes[3].foot;
    const horizon = h * mix(0.273, 0.245);
    const road = h * mix(0.649, 0.66);
    const carX = 165 + Math.sin(s.t * 1.3) * 16 - lag * 1.4,
      carY = h * 0.752;
    const carW = Math.min(244, h * 0.29);
    // 砂はズーム中も手前の足裏と同じ距離だけ流す。車道は車の縮尺のまま。
    sandOffset += (d - lastDistance) * PIXELS_PER_METER * k;
    lastDistance = d;
    const scroll = sandOffset - me + 181;
    const roadScroll = d * 47;
    // 景色は奥から順に異なる速度で動く。画面は縦の実寸から毎回構成する。
    c.fillStyle = "#e9824d";
    c.fillRect(0, 0, W, horizon + 2);
    const skyH = Math.max(234, h * 0.28) * mix(1, 1.12);
    if (sky.naturalWidth)
      c.drawImage(sky, 195 - skyH - (d / s.length - 0.5) * 64, horizon - skyH, skyH * 2, skyH + 2);
    band(c, trees, horizon - 104, 96, d * 3);
    c.fillStyle = "#874549";
    c.fillRect(0, horizon - 19, W, 20);
    c.fillStyle = "#f3a363";
    for (let x = -mod(d * 19, 86); x < W; x += 86) c.fillRect(x, horizon - 13, 42, 1.6);
    convoy(c, s, horizon - 5, reduced);
    c.fillStyle = track;
    c.fillRect(0, horizon, W, road - horizon + 2);
    band(c, dirt, horizon, road - horizon, scroll);
    band(c, fence, horizon - 53, 66, scroll * 0.65);
    c.fillStyle = "#ffefb697";
    c.fillRect(0, horizon + 9, W, 1.5);
    // 走路の白線と最終ライン
    c.save();
    c.globalAlpha = 0.4;
    c.fillStyle = "#fff5bf";
    for (let lane = 0; lane < 3; lane++) {
      const lineY = h * (lanes[lane].foot + 0.01);
      c.globalAlpha = 0.34 * lanes[lane].opacity;
      for (let x = -mod(scroll, 113); x < W; x += 113) c.fillRect(x, lineY, 65, 1.6);
    }
    c.restore();
    const finish = me + 116 * k + offset(s.length - d);
    if (finish < W + 24) {
      c.fillStyle = "#fffcde";
      c.fillRect(finish - 5, horizon, 10, road - horizon);
      for (let y = horizon, i = 0; y < road; y += 5, i++) {
        c.fillStyle = "#382132";
        c.fillRect(finish - 5 + (i % 2) * 5, y, 5, 5);
      }
      const flagY = Math.max(horizon - 65, h * 0.213);
      c.fillStyle = "#b02132";
      c.fillRect(finish - 3, flagY, 6, horizon - flagY + 1);
      c.fillRect(finish - 50, flagY, 52, 18);
      c.font = "bold 11px sans-serif";
      c.fillStyle = "white";
      c.fillText("FINISH", finish - 45, flagY + 13);
    }

    if (intensity) {
      c.save();
      c.globalAlpha = intensity;
      c.fillStyle = vignette;
      c.fillRect(0, horizon, W, road - horizon);
      c.restore();
    }
    const ringX = me - 20 * k,
      ringY = near - 165 * k;
    function run(draw, x, y, k, meters, speed, boost, index, name) {
      c.fillStyle = "#8e362c7a";
      c.beginPath();
      c.ellipse(x - 24 * k, y, 112 * k, 7 * k, 0, 0, tau);
      c.fill();
      if (!reduced && speed) {
        c.save();
        c.translate(x - 66 * k, y);
        c.scale(k, k);
        dust(c, 0, 0, meters, Math.min(1, speed / 18) * (boost ? 1.2 : 0.8));
        c.restore();
      }
      if (index === 0 && surge) wakes[0](c, x, y, k, meters, surge);
      const stamina = index === 0 ? s.stamina : s.rivals[index - 1].stamina;
      if (c.globalAlpha < 1) {
        shade.clearRect(0, 0, W, 190);
        draw(shade, x, 170, k, meters, speed, s.t, boost, 0, stamina);
        c.drawImage(layer, 0, y - 170, W, 190);
      } else {
        draw(c, x, y, k, meters, speed, s.t, boost, index === 0 ? voice : 0, stamina);
      }
      // 画面の左端では名札が胴体を隠す前に鼻先の右へ回す。
      const behind = x - (40 + 69 * k);
      const ahead = x + 40 + 118 * k;
      let labelY = y - 117 * k;
      let labelX = behind >= 25 ? behind : ahead;
      // 半透明の名札は画面の端に寄せ、声掛けの輪や競り相手の顔から離す。
      if (index > 0 && index !== pairIndex + 1 && focus) {
        labelX = mix(labelX, behind >= 25 ? 47 : W - 47);
        if (index - 1 < pairIndex) labelY -= focus * 10 * scale;
        c.globalAlpha = Math.min(1, c.globalAlpha * (1 + 0.52 * focus));
      }
      markers[index](c, labelX, labelY, name);
    }
    const nose = me + 116 * k;
    const rivalX = (r, z) => nose + offset(r.distance - d) - 116 * z;
    function drawRival(i) {
      const r = s.rivals[i],
        lane = lanes[i],
        z = scale * lane.size;
      const x = rivalX(r, z);
      if (!lane.opacity || x < -120 || x > W + 120) return;
      c.save();
      c.globalAlpha = lane.opacity;
      run(
        runners[i + 1],
        x,
        lane.foot * h,
        z,
        r.distance,
        r.speed,
        s.duel && i === pairIndex ? attack !== null : s.final && r.speed > 21,
        i + 1,
        r.name,
      );
      c.restore();
    }
    if (!intro) {
      // 競り相手の光跡は、奥を走る2頭の名札を覆わないよう先に敷く。
      if (opponent && clash) {
        const lane = lanes[pairIndex], z = scale * lane.size;
        wakes[pairIndex + 1](c, rivalX(opponent, z), lane.foot * h, z, opponent.distance, clash);
      }
      // 競り相手の上に半透明の胴体が重ならないよう、主役の2頭を最後に描く。
      for (let i = 0; i < s.rivals.length; i++) if (i !== pairIndex) drawRival(i);
      if (pairIndex >= 0) drawRival(pairIndex);
      run(runners[0], me, near, k, d, s.speed, s.boosting, 0, "ハビーバ");
    }
    c.save();
    c.translate(0, road);
    // 走行中は不透明な操作盤（.dashboard、高さ24%）の下に車道を描かない。
    // ゴールで操作盤を隠したら、接戦リプレイを省く場合も下端まで描く。
    if (!s.done) {
      c.beginPath();
      c.rect(0, 0, W, h * 0.76 - road + 2);
      c.clip();
    }
    c.fillStyle = asphalt;
    c.fillRect(0, 0, W, h - road);
    c.fillStyle = "#ffd384";
    c.fillRect(0, 1, W, 3);
    c.fillStyle = "#e1965c";
    for (let x = -mod(roadScroll, 128); x < W; x += 128) c.fillRect(x, h * 0.092, 77, 4);
    c.globalAlpha = 0.28;
    band(c, dirt, 0, 140, roadScroll, 850);
    c.restore();
    car(c, carX, carY, carW, d, s.boosting, voice > 0);
    const cue = s.cue;
    if (cue && s.t >= cue.at - cue.lead) timing(c, ringX, ringY, cue.at - s.t, cue.lead, mix(0.78, 0.88));
    if (voice > 0) {
      c.save();
      c.globalAlpha = voice;
      c.strokeStyle = "#fffdd8";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(ringX, ringY, 22 + 38 * (1 - voice), 0, tau);
      c.stroke();
      if (surge) {
        // 超加速の最初の一拍だけ、声の輪が金色に弾ける。
        c.translate(ringX, ringY);
        c.rotate(0.35 * (1 - voice));
        const start = 26 + 46 * (1 - voice);
        c.fillStyle = "#ffe474";
        for (let i = 0; i < 12; i++) {
          c.rotate(tau / 12);
          c.beginPath();
          c.moveTo(start, -3 * voice);
          c.lineTo(start + (i % 2 ? 21 : 39) * voice, 0);
          c.lineTo(start, 3 * voice);
          c.fill();
        }
      }
      c.restore();
    }
    if (!reduced && intensity) {
      // 集中線は両端だけに出し、ラクダ・合図・名札は塞がない。
      c.save();
      for (let i = 0; i < 26; i++) {
        const age = mod(d * 0.14 + i * 0.47, 1);
        const edge = i % 2 ? W : 0;
        const y = h * (0.28 + mod(i * 0.618, 0.36));
        const dx = (i % 2 ? -1 : 1) * (1 - age) * (48 + clash * 30 + surge * 47);
        c.globalAlpha = intensity * (0.22 + clash * 0.18 + surge * 0.42) * age;
        c.fillStyle = i % 3 ? "#fff5b0" : "#ae3935";
        c.beginPath();
        c.moveTo(edge, y);
        c.lineTo(edge + dx, y + ((near * 0.78 - y) * Math.abs(dx)) / 235);
        c.lineTo(edge, y + 3 + age * 7);
        c.fill();
      }
      c.restore();
    }
    if (!reduced && (s.boosting || focus)) {
      c.fillStyle = "#fff7c57a";
      for (let i = 0; i < 18; i++) {
        const side = i % 2;
        const x = side * W - mod(scroll * 2 + i * 293, 85) - (side ? 0 : 20);
        c.fillRect(x, h * (0.22 + mod(i * 0.618, 0.5)), 66, (i % 3) + 1);
      }
    }
    if (still && sky.complete && suv.complete) introFrame = { race: s, reduced };
  }
  // ライバル紹介は本走と同じ歩幅、砂、ゼッケンを使って横から撮る。
  // 専用のカメラなので本走のズームや追走位置は動かさない。
  function preview(ctx, index, meters, speed, t, attack) {
    const height = ctx.canvas.height / 2;
    const z = Math.min(1.18, height / 240);
    const scroll = meters * PIXELS_PER_METER * z;
    const horizon = height * 0.61, ground = height * 0.89;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = "#d86742";
    ctx.fillRect(0, 0, W, height);
    const skyWidth = Math.max(W, horizon * 2);
    if (sky.naturalWidth) ctx.drawImage(sky, (W - skyWidth) / 2, horizon - skyWidth / 2, skyWidth, skyWidth / 2);
    band(ctx, trees, horizon - 64, 69, scroll * 0.025);
    const sand = ctx.createLinearGradient(0, horizon, 0, height);
    sand.addColorStop(0, "#ffdc8d");
    sand.addColorStop(1, "#c6643d");
    ctx.fillStyle = sand;
    ctx.fillRect(0, horizon, W, height - horizon);
    band(ctx, dirt, horizon, height - horizon, scroll);
    band(ctx, fence, horizon - 49, 63, scroll * 0.45);
    ctx.fillStyle = "#6f2e367d";
    ctx.beginPath();
    ctx.ellipse(182, ground, 110 * z, 7 * z, 0, 0, tau);
    ctx.fill();
    const power = attack === null ? 0 : smooth(Math.min(1, attack * 7, (1 - attack) * 7));
    if (power) wakes[index](ctx, 193, ground, z, meters, power);
    dust(ctx, 193 - 72 * z, ground, meters, 1);
    runners[index](ctx, 193, ground, z, meters, speed, t, power > 0, 0);
  }
  return {
    preview,
    start,
    sampleFrame,
    resize,
    draw,
    burst(t) {
      burstAt = t;
    },
  };
}
