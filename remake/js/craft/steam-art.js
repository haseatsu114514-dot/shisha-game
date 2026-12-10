// 精神世界の奥行き・弾の軌跡・消えた雑念の粒。ゲームと同じ時刻を描き、独立したRAFや乱数抽選は持たない。
import { el, clamp } from "../core/util.js";
import { smokeUrl } from "./smoke-art.js";
import { makingUrl } from "../core/data.js";
import { SWEEP_LANES, RAIN_LANES, waveDriftOffset } from "./steam-patterns.js";

// 心の状態（#2519）ごとの精神世界の色と金の輪の揺れ。無心は澄み、動揺すると赤く大きく揺れる。
const MIND_WORLD = {
  clear: { halo: "#a8e6ff30", ring: [190, 225, 240], wobble: 1.2, pace: .45 },
  steady: { halo: "#9d8bba26", ring: [205, 185, 143], wobble: 3, pace: .7 },
  unsteady: { halo: "#e4bc7726", ring: [228, 188, 119], wobble: 5, pace: 1.3 },
  shaken: { halo: "#ef879533", ring: [239, 135, 149], wobble: 9, pace: 2.6 },
};

export const HEART_ART = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 24C9 20 2.5 15.5 2.5 9.5a6 6 0 0 1 11.5-2 6 6 0 0 1 11.5 2C25.5 15.5 19 20 14 24Z" fill="currentColor" stroke="#eefaff" stroke-width="1.6"/></svg>';
export const BULLET_ART = {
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

function drawWaveWarning(ctx, warning, width, height) {
  const { side, gap, otherGap, slope = 0, shots } = warning;
  const vertical = side === "top" || side === "bottom" || side === "vertical";
  if (side !== "point") {
    const lane = vertical ? width / RAIN_LANES : height / SWEEP_LANES;
    const inset = Math.max(...shots.map(shot => Math.abs(shot.drift ?? 0)));
    // 挟み撃ちは左右に共通する隙間だけを示す。
    const lo = warning.openingX != null ? warning.openingX - warning.halfGap : (Math.max(gap, otherGap ?? gap) - 1) * lane + inset;
    const hi = warning.openingX != null ? warning.openingX + warning.halfGap : (Math.min(gap, otherGap ?? gap) + 2) * lane - inset;
    const shift = slope * height / 2;
    const [ax, ay, bx, by, cx, cy, dx, dy] = vertical
      ? [lo - shift, 0, lo + shift, height, hi + shift, height, hi - shift, 0]
      : [0, lo, width, lo, width, hi, 0, hi];
    ctx.fillStyle = "#89ece429"; ctx.strokeStyle = "#a6f1e2ac"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy); ctx.fill();
    ctx.setLineDash([5, 9]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.moveTo(cx, cy); ctx.lineTo(dx, dy); ctx.stroke();
  }
  if (side === "point") {
    const { x, y, angle } = warning, reach = Math.hypot(width, height);
    // 全段に共通する切れ目の内側を照らす。射出口のすぐ近くは帯に含めない。
    ctx.setLineDash([]); ctx.fillStyle = "#89ece429";
    ctx.beginPath(); ctx.arc(x, y, reach, angle - .12, angle + .12);
    ctx.arc(x, y, 110, angle + .12, angle - .12, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffe0b0b8"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
  }
  if (warning.line) {
    // 初弾が点いた後も、未発射の光線と波頭だけを予告し続ける。
    for (let i = warning.launched; i < shots.length; i++) {
      const shot = shots[i];
      ctx.strokeStyle = shot.delay ? "#d9bcffce" : "#ffdc9adb";
      ctx.setLineDash([7, 5]); ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (shot.type === "laser") {
        if (shot.w < shot.h) {
          ctx.moveTo(shot.x, shot.y - shot.h / 2); ctx.lineTo(shot.x, shot.y + shot.h / 2);
        } else {
          ctx.moveTo(shot.x - shot.w / 2, shot.y); ctx.lineTo(shot.x + shot.w / 2, shot.y);
        }
      } else {
        const left = shot.x - shot.w / 2;
        const top = shot.y - shot.h / 2 + Math.sin(shot.angle) * shot.speed * .6;
        for (const cell of shot.cells) ctx.lineTo(left + cell.x, top + cell.y + cell.h / 2);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    return;
  }
  if (warning.openingX != null) {
    // 輪・花はすべて縦の平行線になるため、入ってくる辺に実際の並びを点で映す。
    for (const shot of shots) {
      const y = shot.y + Math.sin(shot.angle) * shot.speed * (1.1 - shot.delay);
      ctx.fillStyle = shot.type === "orb" ? "#ffce87bb" : "#deaffbcc";
      ctx.beginPath(); ctx.arc(shot.x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setLineDash([]);
    return;
  }
  // 実際に発射する弾と同じ進路。後発の弾は色と線の間隔を変える。
  for (const shot of shots) {
    const forwardX = Math.cos(shot.angle), forwardY = Math.sin(shot.angle);
    const traceTime = side === "point" ? .47 : .76;
    ctx.strokeStyle = shot.delay ? "#deaffba3" : "#ffce879e"; ctx.lineWidth = 1.35;
    ctx.setLineDash(shot.delay ? [3, 6] : [8, 5]);
    ctx.beginPath(); ctx.moveTo(shot.x, shot.y);
    for (let i = 1; i <= 8; i++) {
      const age = traceTime * i / 8, forward = age * shot.speed;
      const drift = shot.drift ? waveDriftOffset(shot.drift, age) : 0;
      ctx.lineTo(shot.x + forwardX * forward - forwardY * drift,
        shot.y + forwardY * forward + forwardX * drift);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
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
  const forecast = el("canvas.dodge-forecast", { "aria-hidden": "true" });
  forecast.width = canvas.width; forecast.height = canvas.height;
  const forecastCtx = forecast.getContext("2d");
  forecastCtx?.setTransform(scale, 0, 0, scale, 0, 0);
  let drawnWarning = null, drawnShots = 0;
  const mist = ["left", "right"].map((key) => el(`i.dodge-mist.${key}`, {
    style: { "--mist": `url("${smokeUrl(key)}")` }, "aria-hidden": "true",
  }));
  const painting = el("div.dodge-world-art", { style: { backgroundImage: `url("${makingUrl("steam_mind_world.png")}")` }, dataset: { test: "steam-world-art" } });
  // 弾幕の間、目を閉じたはじめが背景にうっすら浮かぶ（オーナー指定の見せ方）。
  const hajimeBg = el("div.dodge-hajime-bg", { "aria-hidden": "true", dataset: { test: "steam-hajime-bg" } },
    [el("img", { src: makingUrl("hajime_steam_wait.png"), alt: "", draggable: false })]);
  const root = el("div.dodge-world-layers", { "aria-hidden": "true" }, [painting, hajimeBg, canvas, forecast, ...mist]);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  // 専用の固定シード。背景の粒で、弾や気候のMath.randomの順序を変えない。
  let seed = 314159;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const motes = Array.from({ length: 52 }, () => ({ x: random() * width, y: random() * height, r: .5 + random() * 1.3, p: random() * 6.28 }));
  let lastDraw = -Infinity, burst = null;
  const draw = (time, hx, hy, bullets = [], warning = null, level = "steady", graze = null, lightEffects = false) => {
    if (forecastCtx && (warning !== drawnWarning || (warning && warning.launched !== drawnShots))) {
      forecastCtx.clearRect(0, 0, width, height);
      if (warning) drawWaveWarning(forecastCtx, warning, width, height);
      drawnWarning = warning; drawnShots = warning?.launched ?? 0;
    }
    if (!ctx || time - lastDraw < (lightEffects ? .05 : .032)) return;
    lastDraw = time;
    canvas.dataset.frame = time.toFixed(2);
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
    for (const b of bullets) {
      if (b.word || b.type === "laser" || b.type === "tide") continue;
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
    if (!forecastCtx && warning) drawWaveWarning(ctx, warning, width, height);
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
      if (p === 1) { burst.echoes.forEach(n => n.remove()); burst = null; }
    }
  };
  draw(0, width / 2, height / 2, [], null, initialLevel);
  return { root, draw, dissolve(time, cleared, { echoWords = true } = {}) {
    burst?.echoes.forEach(n => n.remove());
    const echoes = cleared.filter(b => echoWords && b.word).map(b => el("span.dodge-thought-echo", {
      text: b.node.textContent, style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
    }));
    root.append(...echoes);
    burst = { time, echoes, particles: cleared.flatMap((b, i) => Array.from({ length: 5 }, (_, j) => ({
      x: b.x + b.w / 2, y: b.y + b.h / 2, angle: (i * 1.7 + j) * 2.4,
    }))) };
    lastDraw = -Infinity;
  } };
}
