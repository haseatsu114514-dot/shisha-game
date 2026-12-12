// 縦の抽選器の上の三連窓。保存済みの賞を絵柄に置き換えるだけで、ここでは抽選しない。
// 時刻はガラガラから受け取る。コマ落ち・スロー・SKIPでも、別の時計や音の予約を残さない。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { kujiBallUrl } from "./kuji-art.js";

const gold = ["#fff4b0", "#fbbe40", "#fffbe0", "#ac4c04", "#ffb317", "#fff89a"];
const silver = ["#ffffff", "#95c3ff", "#ffffff", "#6357a0", "#a28dfa", "#f3feff"];
const strip = ["B", "S", "C", "A", "LAST", "C"];
const idle = [3, 1, 0]; // どの賞でも赤・金・青から回し始める
const callText = { A: "BIG WIN", S: "JACKPOT", LAST: "LAST ONE" };
const clamp = k => Math.min(1, Math.max(0, k));

function metal(ctx, colors, y = -60, end = 60) {
  const gradient = ctx.createLinearGradient(0, y, 0, end);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

// 各図柄の輪郭・彫り・ハイライトは最初に一度描き、回転中は切り出して使う。
function symbol(rank) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const c = canvas.getContext("2d");
  c.translate(80, 80);
  c.lineJoin = "round";
  const seven = rank === "S" || rank === "LAST";
  const art = new Path2D(seven
    ? "M-50 -61 Q-10 -50 41 -61 L59 -43 Q7 -1 7 54 L-44 62 Q-32 5 17 -30 L-24 -27 L-35 -10 L-61 -10 Z"
    : rank === "C"
      ? "M0 -62 L16 -20 L61 -17 L27 12 L38 56 L0 31 L-38 56 L-27 12 L-61 -17 L-16 -20 Z"
      : "M-64 -17 L-37 -48 L36 -48 L64 -17 L0 54 Z");
  const rim = metal(c, rank === "LAST" || rank === "C" ? silver : gold);
  for (const [color, width] of [["#120c22", 17], [rim, 13], ["#541542", 4]]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(art);
  }
  const palettes = {
    S: ["#ffffbd", "#ffb813", "#fff375", "#ff7900", "#e43b06", "#fff048"],
    LAST: ["#fff", "#aeffff", "#faf8ff", "#8a68ff", "#a14ce3", "#fff"],
    A: ["#fffbb3", "#ff596b", "#ff093d", "#9c002f", "#ff3451"],
    B: ["#fff", "#62edff", "#208bff", "#1822b6", "#53c6ff"],
    C: silver,
  };
  c.fillStyle = metal(c, palettes[rank]);
  c.fill(art);
  c.clip(art);
  if (seven) {
    c.fillStyle = "#fff8";
    c.fill(new Path2D("M-55 -58 Q-9 -47 42 -58 L-40 -46 L-59 -11 Z M44 -37 Q-3 6 3 50 L-12 34 Z"));
    c.fillStyle = "#76134555";
    c.fill(new Path2D("M-44 62 Q-29 7 23 -33 Q-14 2 -20 42 L8 54 Z"));
    c.fillStyle = "#fff";
    c.fill(new Path2D("M-21 -59 L-18 -47 L-6 -43 L-18 -40 L-21 -28 L-24 -40 L-36 -43 L-24 -47 Z"));
  } else if (rank === "C") {
    c.fillStyle = "#fff9";
    c.fill(new Path2D("M0 0 L0 -62 L-16 -20 Z M0 0 L61 -17 L16 -20 Z M0 0 L38 56 L27 12 Z M0 0 L-38 56 L0 31 Z M0 0 L-61 -17 L-27 12 Z"));
  } else {
    c.fillStyle = "#fff9";
    c.fill(new Path2D("M-64 -17 L-37 -48 L-22 -17 L0 -48 L22 -17 L36 -48 L64 -17 Z M-22 -17 L0 54 L-44 -17 Z"));
    c.fillStyle = "#31044966";
    c.fill(new Path2D("M22 -17 L0 54 L56 -17 Z M-37 -48 L0 -48 L-22 -17 Z"));
    c.fillStyle = "#fff6";
    c.fill(new Path2D("M-22 -17 L0 54 L22 -17 Z"));
  }
  return canvas;
}

let icons;
export function createReels({ title = "シーシャくじ", calm, sounds }) {
  const canvas = el("canvas", { width: 620, height: 228 });
  const panel = el("div.kj-marquee", { "aria-hidden": "true" }, [
    el("b.kj-sign-title", { text: title }), canvas,
    el("div.kj-key", ["S", "A", "B", "C"].map(rank => el("span", [
      el("img", { src: kujiBallUrl(rank), alt: "" }), rank + "賞",
    ]))),
  ]);
  const call = el("div.kj-call", { "aria-hidden": "true" });
  const c = canvas.getContext("2d");
  icons ??= Object.fromEntries([...new Set(strip)].map(rank => [rank, symbol(rank)]));
  const brass = metal(c, gold, 8, 220);
  const shade = metal(c, ["#03000d", "#05001222", "#fff1", "#08011600", "#03000d"], 32, 196);
  const bulb = c.createRadialGradient(0, 0, 1, 0, 0, 19);
  ["#fff", "#fff598", "#ffad2080", "#ff5e0000"].forEach((color, i) => bulb.addColorStop(i / 3, color));

  function plate(x, y, w, h, radius, fill, line, weight) {
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = weight;
    c.strokeStyle = line;
    c.stroke();
  }
  let locked = 0, chime = 0, settled = false;
  // 3つの停止音を上昇させ、最後の打音にだけ低音を重ねる。
  function latch(count, rank) {
    panel.dataset.stops = String(count);
    if (count === 3) panel.dataset.hit = rank;
    SE.reelStop();
    SE.kujiNote([0, 3, 5][count - 1]);
    if (count >= 2 && callText[rank]) {
      const word = count === 2 ? "REACH" : callText[rank];
      call.dataset.color = count === 2 ? "reach" : rank;
      call.replaceChildren(el("b", { text: word }));
    }
    if (count === 2 && (rank === "S" || rank === "LAST")) sounds.play("build", 1.35, .47);
    if (count === 3 && rank !== "C" && rank !== "B") SE.kujiImpact();
  }

  function draw(t, start, stops, rank, color) {
    if (settled) return;
    const count = stops.filter(at => t >= at).length;
    if (count > locked) {
      locked = count;
      latch(count, rank);
    }
    // 揃った瞬間から反射光が3窓を渡る。通過する窓に音を合わせる。
    if (locked === 3 && callText[rank]) {
      const step = Math.min(3, Math.floor((t - stops[2]) / 110));
      if (step > chime) {
        chime = step;
        SE.kujiNote(rank === "LAST" ? 11 - step : 5 + step);
      }
    }
    settled = t > stops[2] + 550;
    paint(t, start, stops, rank, color);
  }

  function paint(t, start, stops, rank, color) {
    c.clearRect(0, 0, 620, 228);
    plate(10, 10, 600, 208, 38, "#2b1124", brass, 8);
    plate(18, 18, 584, 192, 30, "#140a1c", "#f7b268", 1.5);
    for (let i = 0; i < 3; i++) {
      const x = 130 + i * 180;
      const stopped = i < locked, dt = stopped ? t - stops[i] : 0;
      let pos = idle[i];
      if (t > start && (!calm || stopped)) {
        // 止め際の240msで減速し、必ず窓の中心で爪に掛かる。減光設定では静止画を順に差し替える。
        const left = Math.max(0, stops[i] - t);
        const travel = left < 240 ? left * left / 480 : left - 120;
        const target = strip.indexOf(rank);
        const duration = stops[i] - start - 120;
        const turns = Math.max(1, Math.round((duration / (85 + i * 8) + target - idle[i]) / strip.length));
        const cells = turns * strip.length + idle[i] - target;
        const bounce = calm ? 0 : 0.16 * Math.sin(dt / 23) * Math.exp(-dt / 67);
        pos = target + cells * travel / duration + bounce;
      }
      c.save();
      plate(x - 86, 32, 172, 164, 13, "#1c1234", stopped ? color : brass, 4);
      c.clip();
      if (stopped) {
        const wash = c.createRadialGradient(x, 114, 6, x, 114, 116);
        wash.addColorStop(0, color); wash.addColorStop(1, "#110a1e");
        c.globalAlpha = calm ? .27 : .35 + .6 * Math.exp(-dt / 200);
        c.fillStyle = wash; c.fillRect(x - 86, 32, 172, 164);
        c.globalAlpha = 1;
      }
      for (let j = Math.floor(pos) - 1; j <= Math.floor(pos) + 1; j++) {
        const d = pos - j;
        if (Math.abs(d) > 1.1) continue;
        const h = 160 * (1 - .32 * d * d);
        c.drawImage(icons[strip[(j + strip.length) % strip.length]], x - 80, 114 + d * 146 - h / 2, 160, h);
      }
      c.fillStyle = shade; c.fillRect(x - 86, 32, 172, 164);
      if (locked === 3 && !calm) {
        c.translate((t - stops[2]) * 1.55 - 60, 0);
        c.fillStyle = "#fff7";
        c.fill(new Path2D("M0 0 H48 L-58 228 H-106 Z M60 0 H70 L-36 228 H-46 Z"));
      }
      c.restore();
    }
    // 上下の電球を逆方向に走らせ、揃った時だけ全部を点灯。
    for (let j = 0; j < 40; j++) {
      c.save();
      c.translate(53 + (j < 20 ? j : 39 - j) * 27, j < 20 ? 20 : 208);
      const sweep = (j - t / 88) * Math.PI / 4;
      c.globalAlpha = calm ? .58 : locked === 3 ? .97 : .22 + .78 * clamp(Math.cos(sweep));
      c.fillStyle = bulb; c.fillRect(-19, -19, 38, 38);
      c.restore();
    }
    c.fillStyle = locked === 3 ? color : brass;
    c.fill(new Path2D("M15 91 L43 114 L15 137 Z M605 91 L577 114 L605 137 Z"));
  }
  // 予告の幕が透け始める前に、奥の窓を初期位置で描いておく。
  paint(0, 0);
  return { panel, call, draw };
}
