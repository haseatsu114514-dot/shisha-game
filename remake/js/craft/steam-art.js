// 精神世界の奥行き・弾の軌跡・消えた雑念の粒。ゲームと同じ時刻を描き、独立したRAFや乱数抽選は持たない。
import { el, clamp } from "../core/util.js";
import { smokeUrl } from "./smoke-art.js";
import { makingUrl } from "../core/data.js";
// 雑念ははじめ自身の内心。自主練でも、その場に他の人物がいる前提にしない。
const DODGE_WORDS = [
  "ちゃんと熱、入ってるかな", "時間が足りないかも", "少し急ぎすぎたかな",
  "失敗したらどうしよう", "うまく作れるかな", "詰め方、これでよかった？", "炭、熾きてたかな",
  "詰めすぎたか？", "灰、落ちないか", "穴、足りてたかな", "温度、大丈夫か",
  "香り、飛んでないか", "手が、汗ばむ", "時間ばかり気になる", "深呼吸、わすれてた",
  "熱、強すぎないかな", "煙、ちゃんと出るかな", "さっきの手順、大丈夫か", "吸い出しで崩したくない",
];

// 心の状態（#2519）ごとの精神世界の色と金の輪の揺れ。無心は澄み、動揺すると赤く大きく揺れる。
const MIND_WORLD = {
  clear: { halo: "#a8e6ff30", ring: [190, 225, 240], wobble: 1.2, pace: .45 },
  steady: { halo: "#9d8bba26", ring: [205, 185, 143], wobble: 3, pace: .7 },
  unsteady: { halo: "#e4bc7726", ring: [228, 188, 119], wobble: 5, pace: 1.3 },
  shaken: { halo: "#ef879533", ring: [239, 135, 149], wobble: 9, pace: 2.6 },
};

export const HEART_ART = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 24C9 20 2.5 15.5 2.5 9.5a6 6 0 0 1 11.5-2 6 6 0 0 1 11.5 2C25.5 15.5 19 20 14 24Z" fill="currentColor" stroke="#eefaff" stroke-width="1.6"/></svg>';
export const BULLET_ART = {
  crystal: '<svg viewBox="0 0 24 24"><path d="m12 1 9 10-9 12L3 11Z" fill="#bb83d9" stroke="#fff2ff" stroke-width="1.2"/><path d="m12 3 2 8-2 9-4-9Z" fill="#fbe7ff"/><path d="M4 11h16" fill="none" stroke="#e5b7f4"/></svg>',
  orb: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="var(--wave-orb,#b7a4e1)" fill-opacity=".7" stroke="#f9f2ff" stroke-width="1"/><circle cx="12" cy="12" r="6" fill="var(--wave-orb,#d3c5ee)"/><circle cx="11" cy="10" r="3.5" fill="#fff8e8"/><path d="M6 8a7 7 0 0 1 5-3" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"/></svg>',
  coal: '<svg viewBox="0 0 24 24"><path d="m12 1 10 7-2 12-11 3L1 13 4 4Z" fill="#53222c" stroke="#ffbe78" stroke-width="1.2"/><path d="m4 4 8 4 10 0-7 7 5 5M12 8l-3 15M1 13l8 2 6 0" fill="none" stroke="#ff915b" stroke-width="1.4"/><path d="m6 6 5 3-2 4-4-1Z" fill="#ffbf73" fill-opacity=".75"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#1c253e" stroke="#d5e4fb" stroke-width="1.2"/><circle cx="12" cy="12" r="8" fill="none" stroke="#8498bf" stroke-width=".7"/><path d="M12 4v2m8 6h-2m-6 8v-2m-8-6h2M12 7v5l4 2" fill="none" stroke="#e8f2ff" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="12" r="1.5" fill="#fff"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="m12 1 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="var(--wave-star,#b38456)" fill-opacity=".9" stroke="#fff2dd" stroke-width="1"/><path d="m12 4 1.5 6.5L20 12l-6.5 1.5L12 20l-1.5-6.5L4 12l6.5-1.5Z" fill="#fff1c8"/></svg>',
  smoke: '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="#8e76be" fill-opacity=".25" stroke="#c8b5e8" stroke-width="1"/><path d="M8 20C1 12 17 3 21 12c4 9-12 13-13 5-1-7 11-9 10-3s-7 7-8 3" fill="none" stroke="#ddd1f9" stroke-width="1.5"/><circle cx="14" cy="14" r="2" fill="#f0e4ff"/></svg>',
};

// 短冊を一つのSVGパスにする。同じ輪郭の中に細い白波が走る。
export function tideArt({ cells, w, h }) {
  const path = (inset) => cells.map(c => `M${c.x} ${(c.y + inset).toFixed(2)}h${c.w}v${c.h - inset * 2}h-${c.w}Z`).join("");
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path fill="var(--wave-orb,#86d6c5)" d="${path(0)}"/><path fill="#f4ffff" d="${path(3)}"/></svg>`;
}

// 発射口にだけ小さな光を置く。光線・通り道・弾道の長さは描かない。
function drawEmitters(ctx, wave, width, height, time, reduced) {
  const pulse = reduced ? .5 : (1 + Math.cos((wave.due - time) * 9)) / 2;
  const glow = (x, y) => {
    ctx.fillStyle = "#c6a3f766";
    ctx.beginPath(); ctx.arc(x, y, 6 + pulse * 3, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = "#fff0ce";
    ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 2 * Math.PI); ctx.fill();
  };
  if (wave.line === "laser") {
    for (let i = wave.launched; i < wave.shots.length; i++) {
      const { x, y, w, h } = wave.shots[i];
      if (w > h) glow(x < width / 2 ? 5 : width - 5, y);
      else glow(x, y <= height / 2 ? 5 : height - 5);
    }
  } else {
    const next = wave.shots[wave.launched];
    if (!next) return;
    glow(clamp(next.x, 5, width - 5), clamp(next.y, 5, height - 5));
    if (wave.opening) {
      const other = wave.shots[wave.launched + 1];
      if (other) glow(clamp(other.x, 5, width - 5), clamp(other.y, 5, height - 5));
    }
  }
}

function trailImage(length, thickness, color, scale) {
  const image = el("canvas");
  image.width = Math.ceil(length * scale); image.height = Math.ceil(4 * scale);
  const ctx = image.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createLinearGradient(0, 0, image.width, 0);
  gradient.addColorStop(0, "#dcd4b600"); gradient.addColorStop(1, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, (image.height - thickness * scale) / 2, image.width, thickness * scale);
  return image;
}

export function buildSteamWorld(width, height, initialLevel = "steady") {
  const canvas = el("canvas.dodge-world", { "aria-hidden": "true", dataset: { test: "steam-world" } });
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  const straightTrail = trailImage(28, 1.3, "#e5d4ad70", scale);
  const curvedTrail = trailImage(38, 2, "#d5a9ffa0", scale);
  const thought = el("span.dodge-thought", { hidden: true, "aria-hidden": "true" });
  const mist = ["left", "right"].map((key) => el(`i.dodge-mist.${key}`, {
    style: { "--mist": `url("${smokeUrl(key)}")` }, "aria-hidden": "true",
  }));
  const painting = el("div.dodge-world-art", { style: { backgroundImage: `url("${makingUrl("steam_mind_world.png")}")` }, dataset: { test: "steam-world-art" } });
  // 弾幕の間、目を閉じたはじめが背景にうっすら浮かぶ（オーナー指定の見せ方）。
  const hajimeBg = el("div.dodge-hajime-bg", { "aria-hidden": "true", dataset: { test: "steam-hajime-bg" } },
    [el("img", { src: makingUrl("hajime_steam_wait.png"), alt: "", draggable: false })]);
  const root = el("div.dodge-world-layers", { "aria-hidden": "true" }, [painting, hajimeBg, thought, canvas, ...mist]);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  // 専用の固定シード。背景の粒で、弾や気候のMath.randomの順序を変えない。
  let seed = 314159;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const motes = Array.from({ length: 52 }, () => ({ x: random() * width, y: random() * height, r: .5 + random() * 1.3, p: random() * 6.28 }));
  let lastDraw = -Infinity, burst = null;
  let nextThought = 2.5, thoughtAt = -Infinity;
  let phrase = Date.now() % DODGE_WORDS.length;
  const draw = (time, hx, hy, bullets = null, warning = null, level = "steady", graze = null, lightEffects = false) => {
    if (!ctx || time - lastDraw < (lightEffects ? .05 : .032)) return;
    lastDraw = time;
    canvas.dataset.frame = time.toFixed(2);
    if (bullets && time >= nextThought) {
      thoughtAt = time; nextThought = time + 5 + random() * 2.5;
      phrase = (phrase + 1 + Math.floor(random() * (DODGE_WORDS.length - 1))) % DODGE_WORDS.length;
      thought.textContent = DODGE_WORDS[phrase];
      thought.style.top = `${18 + random() * 55}%`;
      thought.style.left = `${42 + random() * 16}%`;
    }
    const age = time - thoughtAt;
    const showThought = !!bullets && age < 1.9;
    if (thought.hidden === showThought) thought.hidden = !showThought;
    if (showThought) thought.style.opacity = String(.22 * Math.sin(Math.PI * age / 1.9));

    const t = reduced ? 0 : time, cx = width * .5, cy = height * .55;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, width * .3, height);
    bg.addColorStop(0, "#17112847"); bg.addColorStop(.6, "#16192b30"); bg.addColorStop(1, "#0e0c1c44");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
    const mind = MIND_WORLD[level] || MIND_WORLD.steady;
    const halo = ctx.createRadialGradient(cx, cy, 6, cx, cy, width * .48);
    halo.addColorStop(0, mind.halo); halo.addColorStop(.38, "#77668816"); halo.addColorStop(1, "#16122400");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, width, height);
    // 奥へ溶ける、細い金の円。判定を持つ弾よりずっと暗く描く。
    for (let i = 0; i < 4; i++) {
      const r = 65 + i * 32 + Math.sin(t * mind.pace + i) * mind.wobble;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.6, r * .6, -.18 + i * .08, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${mind.ring.join(",")},${.08 - i * .012})`; ctx.lineWidth = .8; ctx.stroke();
    }
    const horizon = ctx.createLinearGradient(0, 0, width, 0);
    horizon.addColorStop(0, "#d6c49b00"); horizon.addColorStop(.5, "#cbb79828"); horizon.addColorStop(1, "#d6c49b00");
    ctx.fillStyle = horizon; ctx.fillRect(0, height * .75, width, .7);
    for (const m of motes) {
      const y = (m.y - t * (2 + m.r) % height + height) % height;
      ctx.globalAlpha = .18 + .17 * Math.sin(t * .65 + m.p);
      ctx.fillStyle = "#dcd0ae"; ctx.beginPath(); ctx.arc(m.x + Math.sin(t * .2 + m.p) * 7, y, m.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 弾の芯と当たり判定はDOM。軌跡だけを奥のCanvasへ描く。
    for (const b of bullets || []) {
      if (b.type === "laser" || b.type === "tide") continue;
      const x = b.x + b.w / 2, y = b.y + b.h / 2;
      const vx = b.trailX ?? b.vx, vy = b.trailY ?? b.vy;
      const trail = b.drift ? curvedTrail : straightTrail;
      if (!trail) continue;
      const unit = scale / Math.hypot(vx, vy), cos = vx * unit, sin = vy * unit;
      ctx.setTransform(cos, sin, -sin, cos, x * scale, y * scale);
      const length = b.drift ? 38 : 28;
      ctx.drawImage(trail, -length, -2, length, 4);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (warning) drawEmitters(ctx, warning, width, height, time, reduced);
    if (graze && time - graze.time < .3) {
      const progress = (time - graze.time) / .3;
      const radius = 16 + (reduced ? 0 : progress * 11);
      const { angle } = graze;
      ctx.save();
      ctx.globalAlpha = reduced ? .8 : 1 - progress;
      ctx.strokeStyle = "#a5fff2"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx, hy, radius, angle - .83, angle + .83); ctx.stroke();
      ctx.fillStyle = "#f2fffa";
      for (let i = -1; i <= 1; i++) {
        const direction = angle + i * .42, distance = radius + 4 + (i === 0 ? 4 : 0);
        ctx.beginPath();
        ctx.arc(hx + Math.cos(direction) * distance, hy + Math.sin(direction) * distance, i === 0 ? 2 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (burst) {
      const p = clamp((time - burst.time) / .85, 0, 1);
      for (const particle of burst.particles) {
        ctx.globalAlpha = (1 - p) * .85;
        ctx.fillStyle = "#e4ffe9";
        const spread = reduced ? 0 : p * 35;
        ctx.beginPath(); ctx.arc(particle.x + Math.cos(particle.angle) * spread, particle.y + Math.sin(particle.angle) * spread, (1 - p) * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (p === 1) burst = null;
    }
  };
  draw(0, width / 2, height / 2, null, null, initialLevel);
  return { root, draw, dissolve(time, cleared) {
    burst = { time, particles: cleared.flatMap((b, i) => Array.from({ length: 5 }, (_, j) => ({
      x: b.x + b.w / 2, y: b.y + b.h / 2, angle: (i * 1.7 + j) * 2.4,
    }))) };
    lastDraw = -Infinity;
  } };
}
