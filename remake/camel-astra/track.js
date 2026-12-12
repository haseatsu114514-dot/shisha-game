import { createCamel } from "./camel.js";
import { createCar } from "./car.js";
import { LENGTH, PERFECT, GOOD } from "./model.js";

const W = 390;
const tau = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mod = (x, n) => ((x % n) + n) % n;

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
  for (let i = 0; i < 32; i++) {
    const age = mod(i * 0.619 + meters * 0.154, 1);
    const dx = -age * 148 + (i % 6) * 15 - 35,
      dy = -age * (8 + (i % 8) * 6);
    c.fillStyle = i % 3 ? "#ffdfa0" : "#fff0ab";
    c.globalAlpha = power * (1 - age) * (i % 3 ? 0.42 : 0.75);
    if (i % 3) {
      c.beginPath();
      c.ellipse(dx, dy, age * 30 + 2, age * 16 + 1, 0, 0, tau);
      c.fill();
    } else c.fillRect(dx, dy, 2 + (i % 9), 1.6);
  }
  c.restore();
}

function marker(c, x, y, color, name) {
  x = clamp(x, 38, 352);
  c.save();
  c.translate(x, y);
  c.fillStyle = "#24172ef2";
  c.fill(new Path2D("M-35 -10H36L31 10H4L0 15L-4 10H-39Z"));
  c.fillStyle = color;
  c.fill(new Path2D("M-35 -10H-29L-33 10H-39Z"));
  c.fillStyle = "white";
  c.font = '700 12px "Suien Gothic", sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(name, 0, -0.5);
  c.restore();
}

function timing(c, x, y, delta, lead) {
  const hit = Math.abs(delta) <= PERFECT;
  const radius = 23 + (delta / lead) * 32;
  c.save();
  c.translate(x, y);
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

// 並走車を基準に手前のレーンを追う。競り合いの間だけ2頭の中点へ寄せ、
// 奥行きも広げる。距離差が大きいときは先に行った側が画面の外へ出る。
export function createTrack(canvas) {
  const c = canvas.getContext("2d", { alpha: false });
  const sky = new Image();
  sky.src = new URL("./sunset.webp", import.meta.url);
  const camel = createCamel(false),
    rival = createCamel(true),
    car = createCar();
  const trees = tile(900, 110, palms),
    fence = tile(450, 72, rail),
    dirt = tile(480, 300, sand);
  let h,
    zoom = 0,
    lag = 0,
    asphalt,
    track;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const scale = Math.min(2, (devicePixelRatio * rect.width) / W);
    h = (W * rect.height) / rect.width;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(h * scale);
    c.setTransform(canvas.width / W, 0, 0, canvas.height / h, 0, 0);
    track = c.createLinearGradient(0, h * 0.23, 0, h * 0.68);
    ["#ff9947", "#ffdb85", "#ffb451", "#db6c39", "#993d32"].forEach((v, i) => track.addColorStop(i / 4, v));
    asphalt = c.createLinearGradient(0, 0, 0, h * 0.18);
    ["#964333", "#633140", "#412035", "#201c32"].forEach((v, i) => asphalt.addColorStop(i / 3, v));
  }
  resize();
  function draw(s, dt, voice, reduced, finishTime) {
    if (!h) return;
    const d = s.distance;
    if (!s.t) {
      zoom = 0;
      lag = 0;
    }
    zoom = clamp(zoom + dt * (s.duel ? 1 / 0.65 : -1 / 0.55), 0, 1);
    const focus = zoom * zoom * (3 - 2 * zoom);
    if (!s.done && s.t) lag += (clamp((s.speed - 18) * 2, -8, 14) - lag) * (1 - Math.exp(-dt * 5));
    const scale = (1 + 0.29 * focus) * Math.min(1, h / 820);
    const gap = d - s.rivalDistance;
    const offset = clamp(gap, -8, 8) * 11 + (gap - clamp(gap, -8, 8)) * 17;
    const me = 194 + clamp(offset * 0.51, -66, 52) + lag;
    // 同距離なら奥の小さなラクダの鼻先も手前と揃える。
    const other = me - offset + 116 * (0.81 - 0.67) * scale;
    const far = h * (0.439 - 0.023 * focus),
      near = h * (0.603 + 0.023 * focus);
    const horizon = h * (0.31 - 0.058 * focus);
    const road = h * (0.647 + 0.013 * focus);
    const carX = 166 + Math.sin(s.t * 1.3) * 16 - lag * 1.4,
      carY = h * 0.757;
    const scroll = d * 36;
    // 景色は奥から順に異なる速度で動く。画面は縦の実寸から毎回構成する。
    c.fillStyle = "#e9824d";
    c.fillRect(0, 0, W, h);
    const skyH = h * 0.33;
    if (sky.naturalWidth)
      c.drawImage(sky, 195 - skyH - (d / LENGTH - 0.5) * 64, horizon - skyH, skyH * 2, skyH + 2);
    band(c, trees, horizon - 97, 100, d * 3);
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
    for (let x = -mod(scroll, 113); x < W; x += 113) c.fillRect(x, far + 16, 65, 2);
    c.restore();
    const finish = me + 116 * 0.81 * scale + (LENGTH - d) * 11;
    if (finish < W + 24) {
      c.fillStyle = "#fffcde";
      c.fillRect(finish - 5, horizon, 10, road - horizon);
      for (let y = horizon, i = 0; y < road; y += 5, i++) {
        c.fillStyle = "#382132";
        c.fillRect(finish - 5 + (i % 2) * 5, y, 5, 5);
      }
      c.fillStyle = "#b02132";
      c.fillRect(finish - 3, horizon - 65, 6, 66);
      c.fillRect(finish - 50, horizon - 65, 52, 18);
      c.font = "bold 11px sans-serif";
      c.fillStyle = "white";
      c.fillText("FINISH", finish - 45, horizon - 52);
    }

    function run(draw, x, y, k, meters, speed, boost, player) {
      c.fillStyle = "#8e362c7a";
      c.beginPath();
      c.ellipse(x - 24, y, 112 * k, 7 * k, 0, 0, tau);
      c.fill();
      if (!reduced) dust(c, x - 66 * k, y, meters, Math.min(1, speed / 18) * (boost ? 1.2 : 0.8));
      draw(c, x, y, k, meters, speed, s.t, boost, player ? voice : 0);
      if (!s.done && x > -36 && x < W + 36)
        marker(
          c,
          x - Math.max(87, 106 * k),
          y - 127 * k,
          player ? "#ff5448" : "#29e7d0",
          player ? "ハビーバ" : "カマル",
        );
    }
    run(rival, other, far, 0.67 * scale, s.rivalDistance, s.rivalSpeed, s.final || !!s.duel, false);
    run(camel, me, near, 0.81 * scale, d, s.speed, s.boosting, true);
    c.save();
    c.translate(0, road);
    c.fillStyle = asphalt;
    c.fillRect(0, 0, W, h - road);
    c.fillStyle = "#ffd384";
    c.fillRect(0, 1, W, 3);
    c.fillStyle = "#e1965c";
    for (let x = -mod(scroll * 1.31, 128); x < W; x += 128) c.fillRect(x, h * 0.092, 77, 4);
    c.globalAlpha = 0.28;
    band(c, dirt, 0, 140, scroll * 1.31, 850);
    c.restore();
    car(c, carX, carY, Math.min(228, h * (0.258 - 0.041 * focus)), d, s.boosting, voice > 0);
    const cue = s.cue;
    if (cue && s.t >= cue.at - cue.lead) timing(c, me - 16 * scale, near - 134 * scale, cue.at - s.t, cue.lead);
    if (voice > 0) {
      c.save();
      c.globalAlpha = voice;
      c.strokeStyle = "#fffdd8";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(me - 16 * scale, near - 134 * scale, 22 + 38 * (1 - voice), 0, tau);
      c.stroke();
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
    if (s.done && !reduced) {
      c.save();
      c.globalAlpha = Math.max(0, 0.75 - finishTime * 3);
      c.fillStyle = "#fff5db";
      c.fillRect(0, 0, W, h);
      if (s.won) {
        c.globalAlpha = 1;
        const colors = ["#fff8d1", "#ffea34", "#ef3543", "#2ffeda"];
        for (let i = 0; i < 68; i++) {
          const fall = finishTime * (0.63 + 0.36 * Math.sin(i * 13)) - 0.25;
          const x = mod(i * 167 + 21 * Math.sin(i + fall * 9), W);
          c.fillStyle = colors[i % 4];
          c.fillRect(x, fall * h, 8 * Math.sin(i + fall * 12), 5);
        }
      }
      c.restore();
    }
  }
  return { resize, draw };
}
