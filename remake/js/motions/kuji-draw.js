// 縦画面の福引き。タップ・ドラッグは胴の動きだけを変え、賞玉の順も数も受け取ったまま。
// 座標は画面の幅700。玉の当たり判定は抽選には使わず、賞玉だけ出口から受け皿まで時刻で動かす。
import { el, sleep } from "../core/util.js";
import { SE, createKujiAudio, warmKujiAudio, preloadBubbling, startBubbling } from "../core/audio.js";
import { reducedMotion, calmFlash } from "../core/transition-kit.js";
import { kujiBallUrl, lookOf } from "./kuji-art.js";
import { openingFor, playOpening } from "./kuji-opening.js";
import { opticalUrl, warmKujiOptics } from "./kuji-optics.js";
import { BALL, RANK_LIGHT } from "./garagara-stage.js";
import { createGlass } from "./kuji-glass.js";
import { glassPearl, drawPrizeGold } from "./kuji-tumble.js";
import { paintNight } from "./kuji-night.js";
import { createFx } from "./kuji-fx.js";

const TAU = 2 * Math.PI;
const clamp = x => Math.min(1, Math.max(0, x));
const smooth = x => x * x * (3 - 2 * x);
const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
const top = r => r === "S" || r === "LAST";
const RANKS = ["C", "B", "A", "S", "LAST"];
const PULL = 190,
  STOP = 1740,
  AUTO = 1400;
const EXIT = 250,
  CUP = 344;

// 指で予備回転した分を先頭に繋ぐ。減速しきる前に爪がかかり、軸が一度戻る。
function turn(t, pull) {
  if (t < 0) return pull;
  const wind = pull > .05 ? pull : -.46;
  if (t < PULL) return pull + (wind - pull) * ramp(t, 0, PULL);
  const k = clamp((t - PULL) / (STOP - PULL));
  if (t < STOP) return wind + (TAU * 2 - wind) * (k * k * (3 - 2 * k) * .84 + k * .16);
  const rest = t - STOP;
  return TAU * 2 + .098 * Math.sin(rest * .032) * Math.exp(-rest / 103);
}

// 握り玉をつかんだ時だけ指の角度を追う。離す・中断・長押しのいずれでも自走する。
function crankInput(button, start) {
  let pointer, previous, pull = 0;
  const point = e => {
    const rect = button.getBoundingClientRect();
    const k = Math.min(rect.width / 700, rect.height / 1170);
    return [(e.clientX - rect.left - rect.width / 2) / k, (e.clientY - rect.top - rect.height * .444) / k];
  };
  button.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    const [x, y] = point(e);
    if (Math.hypot(x - 127, y + 82) > 88) return;
    pointer = e.pointerId;
    button.setPointerCapture(pointer);
    previous = Math.atan2(y, x);
  };
  button.onpointermove = e => {
    if (e.pointerId !== pointer) return;
    const [x, y] = point(e);
    if (Math.hypot(x, y) < 50) return;
    const angle = Math.atan2(y, x), delta = angle - previous;
    pull = Math.min(Math.PI, Math.max(-.46, pull + Math.atan2(Math.sin(delta), Math.cos(delta))));
    previous = angle;
    if (pull >= Math.PI) start();
  };
  button.onlostpointercapture = () => {
    pointer = undefined;
    start();
  };
  return { get angle() { return pull; }, get held() { return pointer != null; } };
}

// 一つ前の玉を出し切ってから次の色に移る。上位賞は金具が開く直前に一拍止める。
function sequence(ranks) {
  const multi = ranks.length > 1;
  let time = STOP + 70;
  return ranks.map((rank, i) => {
    const start = time;
    const steps = multi && !top(rank) ? [rank] : RANKS.slice(0, RANKS.indexOf(rank) + 1);
    // 色送りは加速し、上位だけ最後の爪でいったん止める。音と絵は同じ時刻表を読む。
    const intervals = multi ? [116, 91, 72, 66, 58] : [210, 168, 133, 104, 86];
    let pop = start;
    const cues = steps.map((_, j) => {
      const cue = pop;
      pop += intervals[j];
      return cue;
    });
    if (top(rank)) pop += rank === "LAST" ? 455 : 335;
    else if (rank === "A") pop += 94;
    const land = pop + (top(rank) ? 420 : multi ? 156 : 340);
    time = land + (top(rank) ? 420 : rank === "A" ? 68 : 16);
    return { rank, i, start, steps, cues, pop, land };
  });
}

function heading(title) {
  const key = ["S", "A", "B", "C"].map(r => el("span", [el("i", { style: { backgroundColor: BALL[r] } }), r + "賞"]));
  return el("div.kj-night-title", [
    el("div.kj-brand", { "aria-hidden": "true", text: "Dr.fookah" }),
    el("div.kj-sign-title", { text: title || "シーシャくじ" }),
    el("div.kj-key", key),
  ]);
}

function glow(g, x, y, r, color, alpha) {
  if (alpha <= 0.005) return;
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, "#fffff6");
  grad.addColorStop(0.24, color);
  grad.addColorStop(1, color + "00");
  g.save();
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

// ガラスの後ろに差す光と、回転と同じ向きに巻く軌跡。
function light(g, h, y, angle, t, power, color, speed) {
  g.clearRect(0, 0, 700, h);
  g.save();
  g.translate(350, y);
  const grad = g.createRadialGradient(0, 0, 155, 0, 0, h * 0.8);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color + "00");
  g.fillStyle = grad;
  g.rotate(t * 0.00009 + angle * 0.07);
  for (let i = 0; i < 24; i++) {
    g.rotate(TAU / 24);
    g.globalAlpha = (0.032 + power * 0.20) * (i % 3 === 0 ? 1 : 0.55);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-85, -h);
    g.lineTo(42 + 70 * Math.sin(i * 5), -h);
    g.fill();
  }
  g.restore();
  if (!speed) return;
  g.save();
  g.translate(350, y);
  g.rotate(angle);
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i++) {
    g.rotate(TAU / 4);
    const r = 286 + 8 * i;
    for (let j = 1; j <= 12; j++) {
      g.beginPath();
      g.arc(0, 0, r, (j - 1) * 0.095, j * 0.095 + 0.01);
      g.strokeStyle = i % 2 ? color : "#c2fff9";
      g.globalAlpha = (speed * j) / 13;
      g.lineWidth = j * 0.32;
      g.stroke();
    }
    glow(g, r * Math.cos(1.14), r * Math.sin(1.14), 44, color, speed * 0.9);
  }
  g.restore();
}

function pearl(g, img, rank, x, y, r) {
  if (rank !== "LAST") {
    const unit = img.width / 112;
    g.drawImage(img, 12 * unit, 12 * unit, 88 * unit, 88 * unit, x - r, y - r, r * 2, r * 2);
  }
  else if (img.complete && img.naturalWidth) g.drawImage(img, x - r, y - r, 2 * r, 2 * r);
  else {
    g.fillStyle = BALL[rank];
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
}

function corona(g, y, r, t, color, lift, rare) {
  g.save();
  g.translate(350, y);
  g.rotate(t * .001);
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = lift;
  for (const radius of [1.16, 1.23, 1.64]) {
    g.beginPath();
    g.arc(0, 0, r * radius, 0, TAU);
    g.strokeStyle = color + (radius === 1.23 ? "c4" : "6e");
    g.lineWidth = 2;
    g.stroke();
  }
  for (let i = 0; i < 48; i++) {
    g.rotate(TAU / 48);
    const len = i % 6 ? 1.5 : rare ? 3.7 : 2.4;
    g.fillStyle = i % 6 ? color + "a0" : "#fff5d9";
    g.beginPath();
    g.moveTo(-2, r * 1.27);
    g.lineTo(0, r * len);
    g.lineTo(2, r * 1.27);
    g.fill();
    if (i % 6 === 0) glow(g, 0, r * 1.64, 38, color, lift);
  }
  g.restore();
}

// 水音に合わせて鉢の両端に泡が立つ。小さい泡ほど手前で消える。
function bubbles(g, t, power) {
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? -1 : 1;
    const u = (t / 860 + i * .618) % 1;
    const x = side * (74 + 224 * Math.sin(u * 1.45) + 29 * Math.sin(i + 8 * u));
    const y = CUP + 12 - (275 + (i % 7) * 46) * u;
    const r = (8 + (i % 5) * 3.6) * Math.sin(u * Math.PI) ** .5;
    g.globalAlpha = power * Math.sin(u * Math.PI);
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = "#aafffc35";
    g.strokeStyle = "#ffeec8aa";
    g.lineWidth = 2.4;
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * .66, 3.55, 4.42);
    g.strokeStyle = "#fff";
    g.lineWidth = r * .21;
    g.stroke();
  }
  g.restore();
}

// 出口が開く一拍前に、鉢から賞色の煙が湧く。巻き上がる輪郭と白い縁を別々に描く。
function smoke(g, y, t, k, hue) {
  g.save();
  g.translate(350, y);
  const mist = g.createLinearGradient(0, 0, 0, -320);
  mist.addColorStop(0, hue + "00");
  mist.addColorStop(.23, hue);
  mist.addColorStop(.73, hue + "d0");
  mist.addColorStop(1, hue + "00");
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const phase = t * .006 + side;
    const x = 175 + 33 * Math.sin(phase), tip = 179 + 42 * Math.cos(phase);
    g.beginPath();
    g.moveTo(20, 5);
    g.bezierCurveTo(145, -18, 70, -104, x, -149);
    g.bezierCurveTo(x + 97, -196, tip - 102, -300, tip + 20, -348);
    g.bezierCurveTo(tip - 53, -290, x + 153, -208, x + 28, -127);
    g.bezierCurveTo(x - 58, -90, 174, 1, 20, 5);
    g.globalAlpha = k * .53;
    g.fillStyle = mist;
    g.fill();
    g.globalAlpha *= .78;
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(79, -8);
    g.bezierCurveTo(143, -39, 113, -81, x + 17, -136);
    g.stroke();
    g.restore();
  }
  g.restore();
}

// 連続では、鉢で弾んだ玉が下の列へ並ぶ。ラストワン込みで最大11玉。
function collection(g, drops, t, pics, y, shelf, scale) {
  const gap = Math.min(64, 604 / drops.length);
  for (const { i, rank, land } of drops) {
    const x = (i - (drops.length - 1) / 2) * gap;
    g.fillStyle = "#030a21cc";
    g.strokeStyle = "#d8b170";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(350 + x, shelf + 6, 24, 19, 0, 0, TAU);
    g.fill();
    g.stroke();
    if (t < land) continue;
    const rest = top(rank) ? 212 : rank === "A" ? 146 : 0;
    const k = ramp(t, land + rest, land + rest + 310);
    const dy = y + CUP * scale;
    const py = dy - (rest ? 22 * Math.sin(Math.PI * clamp((t - land) / rest)) : 0) + (shelf - dy) * k - 4 * k * (1 - k) * 72;
    const px = 350 + x * k;
    if (top(rank)) glow(g, px, py, 62, RANK_LIGHT[rank][0], 0.88);
    pearl(g, pics[rank], rank, px, py, 30 * scale * (1 - k) + 25 * k);
  }
}

export async function glassDraw(host, ranks, { view, look: wanted, title, onHandoff }) {
  const look = lookOf(wanted),
    multi = ranks.length > 1;
  const calm = calmFlash(),
    still = reducedMotion();
  const drops = sequence(ranks);
  const last = drops.at(-1);
  const phases = still ? [] : openingFor(ranks);
  const sounds = createKujiAudio();
  warmKujiAudio();
  if (!still) preloadBubbling();
  let stopWater;
  if (!calm && ranks.some(top)) void warmKujiOptics();
  const pics = Object.fromEntries([...new Set(ranks)].map(r => [r, glassPearl(r) || el("img", { src: kujiBallUrl(r) })]));
  const noir = !multi && !calm && ranks[0] === "LAST"
    ? el("img.kj-pearl-product", { src: opticalUrl("pearl-noir"), alt: "" }) : null;
  if (!multi && ranks[0] === "S") {
    pics.S = el("canvas");
    drawPrizeGold(pics.S);
  }
  const machine = createGlass(look);
  const night = el("canvas.kj-night"),
    rays = el("canvas.kj-light"),
    glass = el("canvas.kj-glass");
  const ctx = glass.getContext("2d"),
    beams = rays.getContext("2d");
  const axle = el("i.kj-axle-inlay", { "aria-hidden": "true" });
  const sign = heading(title);
  const tally = multi ? el("div.kj-tally", { text: "0 / " + drops.length }) : null;
  const screen = el("div.kj-night-stage", [night, rays, glass, axle, sign, tally]);
  let skipped = false,
    pushed = false;
  const spin = el(
    "button.kj-crank",
    {
      type: "button",
      hidden: true,
      dataset: { test: "kuji-crank" },
      onclick: e => {
        e.stopPropagation();
        pushed = true;
      },
    },
    [el("span", { text: "ハンドルを回す" })]
  );
  const grip = crankInput(spin, () => { pushed = true; });
  const skip = el("button.kj-skip", {
    type: "button",
    text: "結果へ",
    "aria-label": "演出をとばす",
    dataset: { test: "kuji-skip" },
    onclick: e => {
      e.stopPropagation();
      skipped = true;
      SE.click();
    },
  });
  const node = el("div.mo-garagara.kj-night-draw", { dataset: { motion: "garagara", mode: multi ? "multi" : "single", look, phase: "start" } }, [
    screen,
    ...(still ? [] : [spin, skip]),
  ]);
  host.append(node);
  if (!still) skip.focus({ preventScroll: true });
  const fx = calm ? null : createFx(node, { view });
  const stopped = () => skipped || !node.isConnected;
  let h = 0,
    oldTime = 0,
    count = 0,
    best = -1,
    lastTick = -1,
    change = -1,
    shot = false,
    pull = 0;
  const fit = () => {
    if (h === Math.round(view.h)) return;
    h = Math.round(view.h);
    // 舞台の座標は幅700のまま。毎コマ塗る面だけ実際の表示画素数までに抑える。
    // 細い輪郭のある抽選器と、背後で回る光の解像度を分ける。
    const pixels = Math.round(screen.getBoundingClientRect().width * window.devicePixelRatio) || 700;
    for (const [surface, width] of [[glass, Math.min(700, pixels)], [rays, Math.min(350, pixels)]]) {
      surface.width = width;
      surface.height = Math.ceil(h * width / 700);
      surface.getContext("2d").setTransform(width / 700, 0, 0, surface.height / h, 0, 0);
    }
    night.width = 700;
    night.height = h;
    paintNight(night.getContext("2d"), h);
    node.style.setProperty("--kj-scale", Math.min(1, h / 1170));
  };
  const at = y => [view.x + 350, view.y + y];

  // 角を通る度の音と、玉が鉢に着いた音はビデオのフレーム数に依存させない。
  function spinSound(t, angle, power, y) {
    if (t < PULL || t >= STOP) return;
    const tick = Math.floor((angle + 0.46) / (Math.PI / 2));
    if (tick === lastTick) return;
    lastTick = tick;
    sounds.play("rattle", 0.8 + 0.55 * power, 0.55 + 0.24 * power);
    if (calm) return;
    const a = angle - 0.52;
    fx.burst(view.x + 350 + 260 * Math.cos(a), view.y + y + 260 * Math.sin(a), {
      kind: "streak",
      n: 8,
      colors: ["#fff9da", "#fcb445", "#8fffff"],
      speed: [200, 650],
      angle: a + Math.PI / 2,
      spread: 0.5,
      size: [1.5, 4],
      gravity: 130,
      life: [0.2, 0.55],
    });
  }

  function arrive(drop, cy) {
    const { rank, i } = drop;
    node.dataset.count = String(++count);
    if (tally) tally.textContent = count + " / " + drops.length;
    if (RANKS.indexOf(rank) > best) {
      best = RANKS.indexOf(rank);
      node.dataset.hit = rank;
    }
    const colors = RANK_LIGHT[rank],
      rare = top(rank);
    const pos = at(cy);
    sounds.play("lock", 1.18 + 0.035 * i, multi ? 0.53 : 0.84);
    SE.kujiNote(multi ? i : best + 3);
    if (rare) {
      SE.kujiImpact();
      sounds.play("crash", rank === "S" ? 1.06 : 0.78, 0.85);
      sounds.play("bell", rank === "S" ? 1.14 : 0.88, 0.92);
    } else if (rank === "A") sounds.play("bell", 1.2, 0.69);
    if (calm) return;
    fx.ring(...pos, { r1: rare ? 530 : 210, flat: 0.36, color: colors[1], width: 8, life: 0.57 });
    fx.burst(...pos, {
      n: rare ? 52 : rank === "A" ? 14 : 5,
      colors,
      kind: "streak",
      speed: [220, rare ? 1800 : 580],
      drag: 0.8,
      life: [0.29, 0.67],
      gravity: 160,
      size: [2, 5],
    });
    if (rare) fx.confetti({ seconds: 1.4, perSecond: 42, silver: rank === "LAST" });
  }

  // 同じカメラ変換で、回転軸・出口・玉・受け皿・火花の原点を合わせる。
  function draw(t, dt) {
    fit();
    const since = t - last.land;
    const active = drops.find(d => t < d.land) || last;
    const { rank, start, steps, cues, pop, land } = active;
    const spinK = clamp((t - PULL) / (STOP - PULL));
    const power = 4 * spinK * (1 - spinK);
    // 上位賞は逆に少し巻き、爪が外れると同時に戻す。
    const wind = calm || !top(rank) ? 0 : ramp(t, pop - 350, pop - 95) * (1 - ramp(t, pop - 35, pop + 80));
    const angle = turn(t, pull) - .115 * wind;
    const scale = Math.min(1, h / 1170);
    const close = calm ? 0 : ramp(t, STOP - 320, STOP + 250);
    const zoom = scale * (1 - .032 * wind + 0.045 * power + close * (multi ? 0.13 : 0.52));
    const impact = clamp((t - land) / 220);
    const settle = calm ? 0 : (top(rank) ? 14 : 6) * Math.sin(impact * Math.PI * 2) * (1 - impact);
    const offset = (-close * (multi ? 86 : 293) + settle) * scale;
    const y = h * 0.444 + offset;
    // 寄りの間も足と影の位置をそろえる。
    night.style.transform = `translateY(${offset}px) scale(${zoom / scale})`;
    const cy = y + CUP * zoom;
    const idx = cues.findLastIndex(cue => t >= cue);
    const step = steps[Math.max(0, idx)];
    const color = idx < 0 ? "#85eadf" : RANK_LIGHT[step][0];
    const gate = ramp(t, pop - 83, pop + 25) * (1 - ramp(t, pop + 60, land));
    const pressure = ramp(t, start - 65, pop) * (1 - ramp(t, pop, land));
    const pulse = ramp(t, land - 40, land + 80) * (1 - ramp(t, land + 80, land + 650));
    const focus = Math.max(pressure, pulse);
    const phase = t < 0 ? "ready" : t < STOP ? "spin" : "drop";
    if (node.dataset.phase !== phase) node.dataset.phase = phase;
    if (!still) {
      spinSound(t, angle, power, y);
      if (oldTime < STOP && t >= STOP) {
        stopWater?.();
        stopWater = null;
        sounds.play("lock", 0.78, 0.77);
      }
      if (idx >= 0 && change !== cues[idx]) {
        change = cues[idx];
        if (!multi || top(rank) || rank === "A") SE.kujiNote(1 + 2 * idx);
        if (top(step)) sounds.play("prism", rank === "LAST" ? 0.82 : 1, 0.74);
        if (top(step) || step === "A") axle.classList.add("on");
        if (!calm) fx.ring(...at(y + EXIT * zoom), { color, r1: 135 + idx * 49, life: 0.59, width: 4 });
      }
      while (count < drops.length && t >= drops[count].land) arrive(drops[count], cy);
    }
    oldTime = t;
    light(beams, h, y, angle, t, calm ? 0.15 : Math.max(power, focus), color, calm ? 0 : power);
    ctx.clearRect(0, 0, 700, h);
    ctx.save();
    ctx.translate(350, y);
    ctx.scale(zoom, zoom);
    // 景品の札に移るときは、本体といっしょに足元の影も消す。
    ctx.fillStyle = "#070514a8";
    ctx.beginPath();
    ctx.ellipse(0, 419, 314, 48, 0, 0, TAU);
    ctx.fill();
    machine(ctx, angle, dt, gate);
    if (!calm && power) bubbles(ctx, t, power);
    ctx.restore();
    sign.style.opacity = String(1 - close);
    axle.style.transform = `translate(-50%,-50%) translateY(${y}px) scale(${zoom}) rotate(${angle}rad)`;
    if (!calm) {
      if (focus > 0) smoke(ctx, cy + 20, t, focus, color);
      glow(ctx, 350, y + EXIT * zoom, zoom * 140, color, pressure * 0.82);
      glow(ctx, 350, cy, zoom * 240, color, pulse * 0.85);
    }
    if (wind) {
      ctx.fillStyle = `rgba(6,8,33,${wind * .63})`;
      ctx.fillRect(0, 0, 700, h);
      glow(ctx, 350, y + EXIT * zoom, 64 * zoom, color, wind);
    }
    if (t >= pop && (t < land || !multi)) {
      const k = clamp((t - pop) / (land - pop));
      const bounce = Math.max(0, t - land);
      const dy = EXIT + (CUP - EXIT) * k * k - 28 * Math.abs(Math.sin(bounce * 0.018)) * Math.exp(-bounce / 140);
      const lift = calm || multi ? 0 : ramp(bounce, 160, top(rank) ? 825 : 605);
      const py = y + dy * zoom - lift * (cy - h * .463);
      const r = (18 + 12 * ramp(k, 0, .42)) * zoom + (top(rank) ? 106 : 64) * lift;
      // 着地した一玉をそのまま前景に運び、光の環が開く位置で景品へ渡す。
      if (!calm) {
        if (lift > 0) {
          ctx.fillStyle = `rgba(6,5,22,${.83 * lift})`;
          ctx.fillRect(0, 0, 700, h);
          corona(ctx, py, r, t, color, lift, top(rank));
        }
        glow(ctx, 350, py, r * 2.35, color, .68);
      }
      // 黒銀玉も落下から大写しまで同じ軌道をたどる。撮影素材が届くまでは通常の玉で続ける。
      if (noir?.complete && noir.naturalWidth) {
        if (!noir.isConnected) node.append(el("div.kj-pearl-shot", { "aria-hidden": "true", dataset: { rank } }, [noir]));
        // 448px角の透過画像のうち玉の半径は約182px。
        noir.style.transform = `translate(-50%,-50%) translateY(${py}px) scale(${r / 182}) rotate(${-16 * (1 - lift)}deg)`;
      } else pearl(ctx, pics[rank], rank, 350, py, r);
      if (!shot && top(rank) && bounce >= 245 && !calm) {
        shot = true;
        SE.kujiRare();
      }
    }
    if (multi && t >= 0) {
      tally.style.opacity = String(close);
      collection(ctx, drops, t, pics, y, h * 0.722 + 153 * scale, zoom);
    }
    if (since >= 0 && !still) node.style.opacity = String(1 - ramp(since, hold, hold + 235));
  }

  const hold = multi ? (top(last.rank) ? 760 : 530) : top(last.rank) ? 1070 : 823;
  try {
    draw(still ? last.land + 500 : -1, 0);
    if (still) {
      if (ranks.some(top)) sounds.play("bell");
      await sleep(750);
      return;
    }
    if (phases.length) await playOpening(node, phases, { sounds, calm, skipped: stopped });
    if (!stopped()) {
      spin.hidden = false;
      spin.focus({ preventScroll: true });
      const ready = performance.now();
      let started,
        prev = ready;
      await new Promise((resolve, reject) => {
        function frame(now) {
          try {
            if (stopped()) {
              resolve();
              return;
            }
            if (!started && (pushed || now - ready >= (grip.held ? 2900 : AUTO))) {
              pull = grip.angle;
              started = now - (pull > .05 ? PULL : 0);
              skip.focus({ preventScroll: true });
              spin.remove();
              stopWater = startBubbling({ gain: .78 });
              sounds.play("build", 1.06, 0.73);
              sounds.play("lock", 1.2, 0.58);
              if (!calm) fx.ring(...at(h * 0.444), { color: "#89f9ff", r0: 50, r1: 380, width: 5, life: 0.68 });
            }
            const t = started ? now - started : -1;
            // 待っている間は、静止した金具や玉の衝突を計算し直さない。
            if (started || pull !== grip.angle || h !== Math.round(view.h)) {
              if (!started) pull = grip.angle;
              draw(t, now - prev);
            }
            prev = now;
            if (t >= last.land + hold) handoff();
            if (t >= last.land + hold + 235) resolve();
            else requestAnimationFrame(frame);
          } catch (error) {
            reject(error);
          }
        }
        requestAnimationFrame(frame);
      });
    }
    if (skipped) handoff();
  } finally {
    stopWater?.({ tail: false });
    sounds.stop();
    fx?.destroy();
    node.remove();
    // S→ラストワンの連続時に、前の抽選器の全面3枚を次の回まで保持しない。
    for (const canvas of [glass, night, rays]) canvas.width = 0;
  }

  function handoff() {
    // 札と重なるフェード中、消えかけの「結果へ」に Tab が戻らないようにする。
    if (node.isConnected && onHandoff) {
      node.inert = true;
      onHandoff();
    }
    onHandoff = null;
  }
}
