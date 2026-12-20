// 選んだ行き先の札の中で、一度だけ実演。ゲームや保存は起動せず、描画部品だけを借りる。
import { el, clamp } from "../../core/util.js";
import { prepareImage } from "../../core/loading-prefetch.js";
import { imgFileUrl } from "../../core/img-file.js";
import { config } from "../../core/state.js";

const axe = `
  <defs>
    <linearGradient id="mp-lane"><stop stop-color="#22132b"/><stop offset=".47" stop-color="#82412c"/><stop offset=".7" stop-color="#f39d4e"/><stop offset="1" stop-color="#431c28"/></linearGradient>
    <radialGradient id="mp-wood"><stop stop-color="#fff4b6"/><stop offset=".8" stop-color="#e6a263"/><stop offset="1" stop-color="#9f452c"/></radialGradient>
    <linearGradient id="mp-steel" x2=".3" y2="1"><stop stop-color="#f3edff"/><stop offset=".38" stop-color="#8693ae"/><stop offset=".42" stop-color="#354262"/><stop offset=".9" stop-color="#7788a2"/><stop offset="1" stop-color="#dfdff9"/></linearGradient>
  </defs>
  <rect width="144" height="64" fill="url(#mp-lane)"/>
  <path stroke="#170f23" stroke-width="2" d="M0 11H144M0 53H144"/>
  <path stroke="#ffb65c" stroke-width="2" d="M0 9H144M0 55H144"/>
  <path fill="#47212b" stroke="#1c0d19" stroke-width="2" d="M60-2h75v68H60z"/>
  <path fill="url(#mp-wood)" d="M63-2h69v68H63z"/>
  <path stroke="#ac633c" opacity=".6" fill="none" d="M72 0q-6 20 0 41l-2 23M84 0l2 34-4 30M123 0q-6 31 1 57M97 0v64M67 0v64M129 0v64"/>
  <g transform="translate(98,31)" stroke="#3d2223" stroke-width="1.7" fill="none">
    <circle r="29"/><circle r="23"/><circle r="17"/><circle r="11" fill="#fff3c9"/>
    <circle r="6.5" fill="#ec3723"/><circle cx="-25" cy="-19" r="3" fill="#5dfdff"/><circle cx="25" cy="-19" r="3" fill="#5dfdff"/>
  </g>
  <path class="map-streak" fill="#ffe389" d="M-4 18l73 8-52-1zM18 37l63-9-48 12zM32 4l32 11-17-3z"/>
  <g class="map-axe">
    <g class="map-grip" stroke-linejoin="round" stroke="#211629" stroke-width="2.5">
      <path fill="#ea883d" d="M26 54Q49 48 75 19L81 27Q53 55 29 62Z"/>
      <path fill="#442642" d="M24 54Q34 52 51 41L56 50Q39 60 28 62Z"/>
      <path stroke="#b3725b" stroke-width="1.8" d="M32 53l5 6M38 50l5 7M44 47l5 7M49 44l5 7"/>
      <path stroke="#ffdf7e" d="M26 54l3 7M52 41l5 9"/>
      <path fill="url(#mp-steel)" d="M59 15L69 5L84 18L98 18Q102 33 88 44L77 32L74 25Z"/>
      <path fill="#f7ffff" stroke-width="1" d="M95 19L99 18Q102 34 88 44L84 39Q94 33 95 19Z"/>
      <path stroke="#ffc872" stroke-width="2" d="M63 15l6-6 7 6"/>
      <path stroke="#293450" stroke-width="3" d="M72 23l7-7"/>
    </g>
  </g>
  <g class="map-hit" fill="#fff6a6">
    <circle cx="98" cy="31" r="21" stroke="#ffde68" stroke-width="2" fill="none"/>
    <path d="M98 23l4-20 2 20 19-16-15 20 32 1-30 6 21 20-28-15-2 23-6-25-18 10 14-15-20-8 21 1-5-19Z"/>
  </g>
  ${[[34,-16],[19,-30],[-18,-28],[37,9],[-28,19],[20,26],[-40,-17],[29,18]].map(([x,y],i) =>
    `<path class="map-chip" style="--x:${x}px;--y:${y}px" fill="${i%2 ? "#ffc350" : "#ffe695"}" stroke="#993f16" stroke-width=".7" d="M97 33l-2-7 5 3 1 4z"/>`).join("")}
  <path class="map-shine" fill="white" d="M95 14l2 9 8 2-8 2-2 9-2-9-8-2 8-2z"/>`;

const dj = `
  <defs>
    <linearGradient id="mp-vinyl" x2="1" y2="1"><stop stop-color="#6d63c5"/><stop offset=".33" stop-color="#12122c"/><stop offset=".5" stop-color="#383375"/><stop offset=".7" stop-color="#07071d"/><stop offset="1" stop-color="#80549d"/></linearGradient>
    <linearGradient id="mp-deck"><stop stop-color="#25fff8"/><stop offset=".5" stop-color="#f4ff6d"/><stop offset="1" stop-color="#ff48b4"/></linearGradient>
  </defs>
  <rect width="144" height="64" fill="#151329"/>
  <path fill="#302345" stroke="#635282" d="M0 0H73V64H0Z"/>
  <path fill="none" stroke="#f6ff5a" stroke-width="2.5" d="M4 6h9M4 11h5M4 57h10"/>
  <g transform="translate(37 32)">
    <circle r="30" fill="url(#mp-deck)"/><circle r="28" fill="#0d0924" stroke="#121026" stroke-width="2"/>
    <circle r="27" fill="url(#mp-vinyl)" stroke="#f9eaff" stroke-dasharray="1 3"/>
    <g class="map-record">
      <path d="M-25 0H0L-20-15Q-24-11-25 0M25 0H0L20 15Q24 11 25 0" fill="#8bcaff" opacity=".32"/>
      <circle r="21" stroke="#090219" stroke-width="6" stroke-dasharray="1 2" fill="none" opacity=".5"/>
      <circle r="12" fill="#eeff64"/><path d="M-12 0A12 12 0 0 1 12 0Z" fill="#fa3494"/>
      <path fill="#161326" d="M-6 6L2-10V-3H7L-1 10V3Z"/>
      <path stroke="#fff" stroke-width="3" d="M0-25v8"/>
      <circle r="2.5" fill="#131933" stroke="white"/>
    </g>
  </g>
  <g class="map-needle">
    <path fill="none" stroke="#100729" stroke-width="6" d="M67 8L65 31L54 41"/>
    <path fill="none" stroke="#e9f6ff" stroke-width="3" d="M67 8L65 31L54 41"/>
    <path stroke="#ff46bf" stroke-width="5" d="M59 36L53 42"/>
    <circle cx="67" cy="8" r="5" fill="#1b1231" stroke="#e1ebf6" stroke-width="2"/>
  </g>
  <rect x="78" y="5" width="60" height="41" rx="4" fill="#07071c" stroke="#624881"/>
  ${[16,24,32,22,12,19,28,35,22,15].map((h,i) =>
    `<rect class="map-meter" x="${81+5.5*i}" y="${43-h}" width="4.2" height="${h}" fill="${i<4?"#24f2ff":i<7?"#ecff5f":"#ff4fae"}" style="--level:${i%2 ? .72 : .35}"/>`).join("")}
  <path d="M79 11h58M79 16h58M79 21h58M79 26h58M79 31h58M79 36h58M79 41h58" stroke="#100a2d" stroke-width="1.3"/>
  <path stroke="#9580cc" stroke-width="2" d="M80 55h55"/>
  <path stroke="#494069" stroke-width="6" stroke-dasharray="1 4" d="M80 55h55"/>
  <g class="map-fader"><rect x="101" y="49" width="12" height="12" rx="2" fill="#faf6eb"/><path d="M107 50v10" stroke="#292447" stroke-width="2"/></g>`;

const dice = `
  <defs><radialGradient id="mp-felt"><stop stop-color="#397774"/><stop offset="1" stop-color="#0c353c"/></radialGradient></defs>
  <rect width="144" height="64" fill="url(#mp-felt)"/>
  <g fill="none" stroke="#ffce73" opacity=".49">
    <path d="M0 5H144M0 59H144"/>
    <circle cx="98" cy="32" r="36"/><circle cx="98" cy="32" r="39" stroke-dasharray="2 5" stroke-width="3"/>
    <path d="M98-4L130 50H66ZM98 68L66 14H130Z"/>
  </g>
  <g transform="translate(31 34) rotate(-18)">
    <rect x="-18" y="-24" width="36" height="49" rx="3" fill="#67254a" stroke="#f5ca85" stroke-width="2"/>
    <rect x="-14" y="-20" width="28" height="41" fill="none" stroke="#e69162"/>
  </g>
  <g transform="translate(50 32) rotate(9)" stroke="#ffe19c">
    <rect x="-18" y="-24" width="36" height="49" rx="3" fill="#34235a" stroke-width="2"/>
    <rect x="-14" y="-20" width="28" height="41" rx="2" fill="none"/>
    <circle r="11" fill="#742f67"/><path fill="#ffdc78" d="M0-15L3-3L11 0L3 3L0 15L-3 3L-11 0L-3-3Z"/>
    <path d="M-10-17v4M-12-15h4M10 17v-4M12 15H8"/>
  </g>`;

const camel = `
  <rect width="144" height="64" fill="#ffa653"/>
  <image class="map-sunset" href="camel-astra/sunset.webp" x="-15" y="-31" width="171" height="85.5"/>
  <path fill="#fa974a" d="M0 43Q32 55 83 45T144 47V64H0Z"/>
  <path fill="#ffd17a" d="M0 51H144V64H0Z"/>`;

const sandboard = `
  <defs><linearGradient id="mp-sky" x2="0" y2="1"><stop stop-color="#00a3c7"/><stop offset=".52" stop-color="#ffe9ad"/></linearGradient></defs>
  <rect width="144" height="64" fill="url(#mp-sky)"/>
  <circle cx="115" cy="19" r="12" fill="#ffffce"/>
  <path fill="#fff3cb" d="M0 15l22-3 27 2 38-2-47 6zM100 23l44-7v5z"/>
  <path fill="#ca633a" d="M0 21L48 34Q85 19 103 29L144 20V64H0Z"/>
  <path fill="#feaa44" d="M0 25Q29 26 64 35Q101 24 144 23V64H0Z"/>
  <path fill="#ffe69a" d="M0 28Q44 26 91 42Q122 52 144 47V64H0Z"/>
  <path fill="#ffa649" d="M0 28Q68 35 96 49Q112 55 144 54V64H0Z"/>
  <path stroke="#fff2b0" stroke-width="1.5" d="M6 57l29-2m74 4l31-1M21 60l27-1"/>
  <path stroke="#612648" stroke-width="2" d="M14 35L19 11M128 40L132 25"/>
  <path fill="#f42454" d="M18 12L31 18L17 20ZM132 25L143 31H131Z"/>`;

function oval(c, x, y, w, h, color) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}

// ゲーム内の正二十面体。接地で高さと角速度を落とし、最後の一転がりで面を立てる。
async function rollDie() {
  const { createD20, restPose, pose } = await import("../../trpg/dice3d.js");
  const sheet = el("canvas");
  const die = createD20(sheet);
  die.resize(60, 2);
  const rest = restPose(17);
  // 画面の右へ転がる軸をダイスの座標に戻す。手前の面が次々に入れ替わる。
  const axis = rest[2].map((z, i) => .6 * z - .8 * rest[1][i]);
  return (c, t) => {
    const roll = 1 - (1 - t) ** 2;
    const x = 18 + 80 * roll;
    const air = t < .55 ? 9 * Math.sin(Math.PI * t / .55) :
      t < .85 ? 3 * Math.sin(Math.PI * (t - .55) / .3) : 0;
    const size = 38 + roll * 20;
    oval(c, x, 56, 22 - air * .5, 4, "#04192ab8");
    die.draw(pose(rest, axis, 11 * (1 - roll)), { fast: t < .85 });
    c.drawImage(sheet, x - size / 2, 59 - size * .94 - air, size, size);
    if (t > .85 && t < 1) {
      const s = 9 * Math.sin((t - .85) * Math.PI / .15);
      oval(c, 114, 16, 1, s, "#ffffeb");
      oval(c, 114, 16, s, 1, "#ffffeb");
    }
  };
}

// 蹄・板から後方へ飛ばす。画面の乱数やゲーム進行は使わない。
function spray(c, x, y, time, direction, height) {
  for (let i = 0; i < 28; i++) {
    const u = (time + i * .37) % 1;
    const dx = (22 + i % 5 * 5) * u;
    const dy = (i % 7 + 1) * height * u * (1 - u);
    const r = (i % 3 ? .7 : 2.4) * (1 - u * .6);
    oval(c, x + dx * direction, y - dy, 1.7 * r, r, i % 2 ? "#fff6c6" : "#ffd56d");
  }
}

async function raceCamels() {
  const { createCamel, PIXELS_PER_METER } = await import("../../../camel-astra/camel.js");
  const run = createCamel(), rival = createCamel(2);
  return (c, t) => {
    const seconds = t * 2.5;
    const distance = 42 * t + 9 * t * t;
    const track = distance * PIXELS_PER_METER * .27;
    const x = 47 + 40 * t * t;
    c.fillStyle = "#782c45";
    for (let i = -(track * .52 % 32); i < 145; i += 32) c.fillRect(i, 39, 2, 11);
    c.fillRect(0, 41, 144, 2);
    c.fillStyle = "#ffefc1";
    c.fillRect(0, 40, 144, 1);
    for (let i = -(track % 56); i < 145; i += 56) {
      c.fillRect(i, 54, 16, 1);
      c.fillRect(i + 26, 61, 29, 1);
    }
    rival(c, 104 - 70 * t, 48, .183, 39 * t, 15, seconds, false, 0);
    oval(c, x, 58, 26, 3, "#a4463d88");
    spray(c, x - 17, 57, 9 * t, -1, 7);
    run(c, x, 58, .27, distance, 18, seconds, t > .48, 0);
  };
}

async function carveDune() {
  const [{ drawRider }, ride] = await Promise.all([
    import("../../../previews/sandboard-astra/rider.js"),
    prepareImage(imgFileUrl("ui/sandboard_astra/ride.webp")),
  ]);
  return (c, t) => {
    // 切り返しの前後で、板が沈む姿勢を一度挟む。軸は本編と同じ板の中央。
    const turn = Math.cos(2.7 * Math.PI * t);
    const x = 74 + Math.sin(2.7 * Math.PI * t) * 27;
    const y = 47 + 6 * t + 3 * Math.abs(turn);
    const edge = x - turn * 13;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - 51 * turn, y - 5, 74 + 58 * Math.sin(2.7 * Math.PI * (t - .23)), y + 30);
    c.strokeStyle = "#ca5428";
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = "#ffefaf";
    c.lineWidth = 3;
    c.stroke();
    spray(c, edge, y + 2, 8 * t, -turn, 13 * Math.abs(turn));
    c.save();
    c.translate(x, y);
    c.scale(.43, .43);
    drawRider(c, { ride }, "hajime", { vx: turn, speed: 32 });
    c.restore();
  };
}

const scenes = { axe, dj, dice, camel, sandboard };
const painters = { dice: rollDie, camel: raceCamels, sandboard: carveDune };

async function runPreview(host, activity) {
  const draw = await painters[activity]();
  if (!host.isConnected) return;
  const canvas = el("canvas", { width: 288, height: 128 });
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  host.append(canvas);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = activity === "dice" ? 1600 : 2500;
  const start = performance.now();
  let last = -Infinity;
  function frame(now) {
    if (!host.isConnected) return;
    const t = motion.matches || config.reduceShake ? 1 : clamp((now - start) / duration, 0, 1);
    if (t === 1 || now - last >= 1000 / 30 - 1) {
      c.clearRect(0, 0, 144, 64);
      draw(c, t);
      last = now;
    }
    if (t < 1) requestAnimationFrame(frame);
  }
  frame(start);
}

export function playPreview(activity) {
  const host = el("span.vt-play-preview", {
    "aria-hidden": "true", dataset: { activity, still: String(!!config.reduceShake) },
    html: `<svg viewBox="0 0 144 64">${scenes[activity]}</svg>`,
  });
  // 本編の描画部品は選んだ時だけ読む。読めなければ札の背景と行き先を残す。
  if (painters[activity]) runPreview(host, activity).catch(() => host.remove());
  return host;
}
