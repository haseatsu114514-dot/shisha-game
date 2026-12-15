import { createCamel, PIXELS_PER_METER } from "./camel.js";
import { createCar } from "./car.js";
import { createConvoy } from "./convoy.js";
import { PERFECT, GOOD } from "./model.js";

const W = 390;
const PHOTO_LINE = 278;
export const HOME_STRETCH = 60;
// プレイヤーの時計・採点とは別に、ゴールカメラの再生時間だけを進める。
export const PHOTO = { threshold: 2.5, shutter: 0.94, reveal: 1.45, release: 2.92, end: 3.16 };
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

export function finishView(s, height, elapsed, reduced) {
  const lanes = finishLanes(s);
  const gap = Math.max(...lanes.map((r) => s.length - r.distance));
  const size = Math.min(2.4, height / lanes.length / 84, (PHOTO_LINE - 18) / (72 + gap * PIXELS_PER_METER));
  const progress = reduced ? 1 : clamp(elapsed / PHOTO.shutter, 0, 1);
  const scale = 0.8 + (size - 0.8) * smooth(progress);
  const after = reduced ? 0 : 0.006 * clamp((elapsed - PHOTO.release) / (PHOTO.end - PHOTO.release), 0, 1) ** 2;
  // 寄るほど速度を絞る。ズームで鼻先が後退しないよう、引きの距離を画面上の縮尺で割る。
  const delta = after - 0.125 * (1 - progress) ** 1.35 / scale;
  return {
    scale,
    t: s.photo.t + delta,
    crossed: progress === 1,
    lanes: lanes.map((r) => {
      const meters = r.distance + r.speed * delta;
      const nose = PHOTO_LINE + (meters - s.length) * PIXELS_PER_METER * scale;
      return { ...r, meters, nose };
    }),
  };
}

// 並走車を基準に手前のレーンを追う。競り合いの間だけ2頭の中点へ寄せ、
// 奥行きも広げる。距離差が大きいときは先に行った側が画面の外へ出る。
export function createTrack(canvas, assets = (name) => new URL(name, import.meta.url)) {
  const c = canvas.getContext("2d", { alpha: false });
  const sky = new Image();
  sky.src = assets("sunset.webp");
  const runners = [0, 1, 2, 3].map(createCamel);
  // 脚、胴、鞍をまず不透明で合成。パーツの重なりだけが濃くなるのを防ぐ。
  // 半透明になる2頭には1枚の小さな描画面を使い回す。
  const layer = document.createElement("canvas");
  const shade = layer.getContext("2d");
  const car = createCar(assets);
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
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const scale = Math.min(2, (devicePixelRatio * rect.width) / W);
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
  resize();
  // 走路と同じレーン順のまま、１本の判定線で鼻先を比較する。
  function photoFinish(s, top, bottom, elapsed, reduced) {
    const { lanes, scale, t } = finishView(s, bottom - top, elapsed, reduced);
    const height = (bottom - top) / lanes.length;
    const decided = reduced || elapsed >= PHOTO.reveal;
    const line = PHOTO_LINE;
    c.save();
    c.fillStyle = "#221726";
    c.fillRect(0, bottom, W, h - bottom);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [i, r] of lanes.entries()) {
      const y = top + i * height;
      const cy = y + height * 0.5;
      const first = r.id === s.order[0];
      c.save();
      c.beginPath();
      c.rect(0, y, W, height);
      c.clip();
      // 瞬間の着差を読めるよう、判定線から奥に目盛りを振る。
      for (let j = 0; j < 28; j++) {
        const tick = j % 5 ? 4 : 10;
        c.fillStyle = "#54203473";
        c.fillRect(line - j * 10, y, 1, tick);
        c.fillRect(line - j * 10, y + height - tick, 1, tick);
      }
      runners[r.index](c, r.nose, cy, scale, r.meters, r.speed, t, false, 0, r.stamina, true);
      if (decided && !first) {
        c.fillStyle = "#20182f80";
        c.fillRect(0, y, W, height);
      }
      c.restore();
      const accent = decided && first ? "#ffda77" : "#edc4ab";
      c.fillStyle = accent;
      c.fillRect(0, y, W, 2);
      c.fillStyle = decided && first ? "#56202a" : "#20182f";
      c.fillRect(line, y + 2, W - line, height - 2);
      const x = (line + W) / 2;
      c.fillStyle = decided && first ? "#ffda77" : "#fff3e4";
      c.font = '900 19px "Suien Gothic", sans-serif';
      c.fillText(r.name, x, cy);
      if (r.index === 0) {
        c.fillStyle = "#d92134";
        c.fillRect(x - 31, cy + 17, 62, 21);
        c.fillStyle = "white";
        c.font = '700 14px "Suien Gothic", sans-serif';
        c.fillText("あなた", x, cy + 28);
      }
      if (decided) {
        c.fillStyle = first ? "#ffda77" : "#c4bfc9";
        c.font = '900 25px "Suien Gothic", sans-serif';
        c.fillText(first ? "1着" : "2着", x, cy - 31);
      }
      if (decided && first) {
        // 吹き出しの先が１着の鼻を指す。色だけに頼らず、上下どちらでも追えるようにする。
        c.beginPath();
        c.moveTo(line + 1, cy);
        c.lineTo(line + 14, cy - 10);
        c.lineTo(line + 14, cy + 10);
        c.fill();
      }
    }
    c.fillStyle = "#fff5bf";
    c.fillRect(line - 2, top, 4, bottom - top);
    c.fillStyle = "#b02132";
    c.fillRect(line - 1, top, 2, bottom - top);
    if (!reduced && decided && s.won) {
      // 先着の発表と同時に左右から紙吹雪。鼻先や名前には重ねない。
      const colors = ["#fff8d1", "#ffdf51", "#ff5052", "#66fbe9"];
      for (let i = 0; i < 64; i++) {
        const age = elapsed - PHOTO.reveal - (i % 7) * 0.064;
        const y = top * (1 - age * (2.5 + 0.5 * Math.sin(i * 13)) + 2.3 * age * age);
        if (y > top - 5) continue;
        const x = age * (60 + i * 4);
        c.fillStyle = colors[i % 4];
        c.fillRect(i % 2 ? W - x : x, y, 8 * Math.sin(i + age * 12), 5);
      }
    }
    if (!reduced && elapsed >= PHOTO.shutter && !decided) {
      c.globalAlpha = Math.max(0, 0.72 - (elapsed - PHOTO.shutter) * 4.5);
      c.fillStyle = "#fff6df";
      c.fillRect(0, top, W, bottom - top);
    }
    c.restore();
  }
  function draw(s, dt, voice, reduced, finishTime, intro) {
    if (!h) return;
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
    const stretch = reduced || s.done ? 0 : smooth(clamp(1 - (s.length - d) / HOME_STRETCH, 0, 1));
    const intensity = Math.max(focus, stretch);
    const surge = reduced ? 0 : clamp(1 - (s.t - burstAt) / 0.72, 0, 1);
    const clash = s.duel && !reduced ? smooth(clamp((1.5 - s.duel.end + s.t) / 1.5, 0, 1)) : 0;
    const mix = (from, to) => from + (to - from) * focus;
    const pair = focus ? (s.duel?.id ?? s.lastDuelId) : null;
    if (!s.done && s.t) lag += (clamp((s.speed - 18) * 2, -8, 14) - lag) * (1 - Math.exp(-dt * 5));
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
    const horizon = h * (s.done ? 0.225 : mix(0.273, 0.245));
    const road = h * (s.done ? 0.716 : mix(0.649, 0.66));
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
    c.fillRect(0, 0, W, h);
    const skyH = Math.max(234, h * 0.28) * mix(1, 1.12);
    if (sky.naturalWidth)
      c.drawImage(sky, 195 - skyH - (d / s.length - 0.5) * 64, horizon - skyH, skyH * 2, skyH + 2);
    band(c, trees, horizon - 104, 96, d * 3);
    c.fillStyle = "#874549";
    c.fillRect(0, horizon - 19, W, 20);
    c.fillStyle = "#f3a363";
    for (let x = -mod(d * 19, 86); x < W; x += 86) c.fillRect(x, horizon - 13, 42, 1.6);
    if (!s.done) convoy(c, s, horizon - 5, reduced);
    c.fillStyle = track;
    c.fillRect(0, horizon, W, road - horizon + 2);
    band(c, dirt, horizon, road - horizon, scroll);
    band(c, fence, horizon - 53, 66, scroll * 0.65);
    c.fillStyle = "#ffefb697";
    c.fillRect(0, horizon + 9, W, 1.5);
    if (s.done) {
      photoFinish(s, horizon, road, finishTime, reduced);
      return;
    }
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
      // 砂煙の上、足元の下に短い光跡。競り相手の追い込みと声の成功を色で区別。
      const strength = index === 0 ? surge : index === pairIndex + 1 ? clash : 0;
      if (strength > 0) {
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        for (let i = 0; i < 11; i++) {
          const age = mod(meters * 0.26 + i * 0.718, 1);
          c.globalAlpha = strength * (1 - age);
          c.fillStyle = i % 3 === 0 ? "#fffde1" : index === 0 ? "#ff6936" : "#88f7ea";
          const length = 55 + age * 100;
          const py = -8 - i * 8;
          c.beginPath();
          c.moveTo(-26 - age * 110, py);
          c.lineTo(-26 - age * 110 - length, py + 3);
          c.lineTo(-32 - age * 110, py + 4);
          c.fill();
        }
        c.restore();
      }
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
    function drawRival(i) {
      const r = s.rivals[i],
        lane = lanes[i],
        z = scale * lane.size;
      const x = nose + offset(r.distance - d) - 116 * z;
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
        (!!s.duel && i === pairIndex) || (s.final && r.speed > 21),
        i + 1,
        r.name,
      );
      c.restore();
    }
    if (!intro) {
      // 競り相手の上に半透明の胴体が重ならないよう、主役の2頭を最後に描く。
      for (let i = 0; i < s.rivals.length; i++) if (i !== pairIndex) drawRival(i);
      if (pairIndex >= 0) drawRival(pairIndex);
      run(runners[0], me, near, k, d, s.speed, s.boosting, 0, "ハビーバ");
    }
    c.save();
    c.translate(0, road);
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
  }
  return {
    resize,
    draw,
    burst(t) {
      burstAt = t;
    },
  };
}
