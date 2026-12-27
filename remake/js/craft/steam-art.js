// 精神世界の奥行き・弾の軌跡・消えた雑念の粒。ゲームと同じ時刻を描き、独立したRAFや乱数抽選は持たない。
import { el, clamp } from "../core/util.js";
import { smokeUrl } from "./smoke-art.js";
import { makingUrl } from "../core/data.js";
const TAU = 2 * Math.PI;
// 心の状態（#2519）ごとの精神世界の色と金の輪。無心は澄み、動揺すると赤く大きく揺れる。
const ringStyles = rgb => Array.from({ length: 4 }, (_, i) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${.08 - i * .012})`);
const MIND_WORLD = {
  clear: { halo: "#a8e6ff30", rings: ringStyles([190, 225, 240]) },
  steady: { halo: "#9d8bba26", rings: ringStyles([205, 185, 143]) },
  unsteady: { halo: "#e4bc7726", rings: ringStyles([228, 188, 119]) },
  shaken: { halo: "#ef879533", rings: ringStyles([239, 135, 149]) },
};

const HEART_PATH = "M14 24C9 20 2.5 15.5 2.5 9.5a6 6 0 0 1 11.5-2 6 6 0 0 1 11.5 2C25.5 15.5 19 20 14 24Z";
export const HEART_ART = `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${HEART_PATH}" fill="currentColor" stroke="#eefaff" stroke-width="1.6"/></svg>`;
export const BULLET_ART = {
  crystal: '<svg viewBox="0 0 24 24"><path d="m12 1 9 10-9 12L3 11Z" fill="#bb83d9" stroke="#fff2ff" stroke-width="1.2"/><path d="m12 3 2 8-2 9-4-9Z" fill="#fbe7ff"/><path d="M4 11h16" fill="none" stroke="#e5b7f4"/></svg>',
  coal: '<svg viewBox="0 0 24 24"><path d="m12 1 10 7-2 12-11 3L1 13 4 4Z" fill="#53222c" stroke="#ffbe78" stroke-width="1.2"/><path d="m4 4 8 4 10 0-7 7 5 5M12 8l-3 15M1 13l8 2 6 0" fill="none" stroke="#ff915b" stroke-width="1.4"/><path d="m6 6 5 3-2 4-4-1Z" fill="#ffbf73" fill-opacity=".75"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#1c253e" stroke="#d5e4fb" stroke-width="1.2"/><circle cx="12" cy="12" r="8" fill="none" stroke="#8498bf" stroke-width=".7"/><path d="M12 4v2m8 6h-2m-6 8v-2m-8-6h2M12 7v5l4 2" fill="none" stroke="#e8f2ff" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="12" r="1.5" fill="#fff"/></svg>',
  smoke: '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="#8e76be" fill-opacity=".25" stroke="#c8b5e8" stroke-width="1"/><path d="M8 20C1 12 17 3 21 12c4 9-12 13-13 5-1-7 11-9 10-3s-7 7-8 3" fill="none" stroke="#ddd1f9" stroke-width="1.5"/><circle cx="14" cy="14" r="2" fill="#f0e4ff"/></svg>',
};

export function waveColors(stage) {
  return ({
    naru: ["#18baff", "#ff882f"], ageha: ["#ac80ff", "#62f5ed"],
    adam: ["#7278ff", "#ffb436"], minto: ["#00deb1", "#91caff"],
    dr_charcoal: ["#ff9618", "#00e5cc"],
    local: ["#18baff", "#ff882f"], prefectural: ["#ff386c", "#9ce839"],
    national: ["#605bff", "#ff39a9"], world: ["#ff9618", "#00e5cc"], exhibition: ["#a545ff", "#22d6ff"],
  })[stage] ?? ["#be99ff", "#ffbe7e"];
}

// 盤の縁で発射口を知らせる。各弾と同じ時刻・向きから作る。
// 同じ位置から続く列は一つの印にまとめ、最後の拍を放ったら消す。
export function waveEmitters(wave, width, height) {
  const points = [];
  for (const [index, shot] of wave.shots.entries()) {
    let { x, y } = shot;
    if (shot.type === "laser") {
      y = 0;
    } else if (wave.radius) {
      // 輪や星座は、左右の図形それぞれの中心で知らせる。
      x = wave.openingX + Math.sign(x - wave.openingX) * (wave.halfGap + 16 + (wave.radiusX ?? wave.radius));
    } else if (wave.slope) {
      // 上下の辺との交点が盤外なら、そこから左右の辺まで同じ傾きで進める。
      const edgeY = clamp(y, 0, height);
      x += wave.slope * (edgeY - y);
      y = edgeY + (clamp(x, 0, width) - x) / wave.slope;
      if (y < 0 || y > height) continue;
    }
    x = clamp(x, 7, width - 7);
    y = clamp(y, 7, height - 7);
    const point = points.find(p => Math.abs(p.x - x) < 10 && Math.abs(p.y - y) < 10);
    if (point) point.last = index;
    else points.push({ x, y, last: index });
  }
  return points;
}

// 予告は白い芯の先から下端まで。通過後に破線を残さない。
function drawBeamGuide(ctx, shot, height, remaining, reduced, tip = 0) {
  const { x } = shot;
  const y = height - 5;
  if (tip >= y - 5) return;
  const charge = reduced ? .6 : clamp(1 - remaining / .55, 0, 1);
  ctx.save();
  ctx.strokeStyle = "#ffd89c";
  ctx.globalAlpha = .44 + .38 * charge;
  ctx.lineWidth = 1.6;
  // 芯が進んでも残りの破線が上下にちらつかないよう、目盛りの位置を固定する。
  const start = Math.max(8, tip);
  ctx.setLineDash([5, 9]);
  ctx.lineDashOffset = start - 8;
  ctx.beginPath(); ctx.moveTo(x, start); ctx.lineTo(x, y - 5); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.closePath();
  ctx.stroke();
  if (remaining > 0) {
    ctx.beginPath(); ctx.arc(x, 7, 9 + 12 * (1 - charge), 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

// 盤面の時計と同じ目盛りを発射口に集める。予告中は輪郭だけを描き、実弾の白い芯と区別。
function drawDial(ctx, x, y, charge, direction, color) {
  const radius = 16 + (1 - charge) * 28;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction * charge * 1.8);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "#ffe8bb";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    ctx.moveTo(radius + 3, 0);
    ctx.lineTo(radius + (i % 4 ? 6 : 12), 0);
    ctx.rotate(TAU / 24);
  }
  ctx.stroke();
  ctx.restore();
}

function drawEmitters(ctx, wave, width, height, time, reduced, color) {
  const points = wave.emitters ??= waveEmitters(wave, width, height);
  if (wave.showGap && !wave.launched) {
    // 予告中だけ、入口の両端に内向きの印。弾と間違えないよう線で描く。
    const y = wave.side === "bottom" ? height - 32 : 32;
    ctx.save();
    ctx.strokeStyle = "#bffaff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const sign of [-1, 1]) {
      const x = wave.openingX + sign * wave.halfGap;
      ctx.moveTo(x + sign * 12, y - 10);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sign * 12, y + 10);
    }
    ctx.stroke();
    ctx.restore();
  }
  const beam = wave.line === "laser";
  if (wave.radius || wave.side === "point") {
    const charge = reduced ? .5 : clamp(1 - (wave.due - time) / .9, 0, 1);
    for (const point of points) {
      if (point.last >= wave.launched) drawDial(ctx, point.x, point.y, charge, point.x < width / 2 ? -1 : 1, color);
    }
  }
  if (beam) {
    for (let i = wave.launched; i < wave.shots.length; i++) {
      const shot = wave.shots[i];
      drawBeamGuide(ctx, shot, height, wave.due + shot.delay - time, reduced);
    }
  }
  const pulse = reduced ? .5 : (1 + Math.cos((wave.due - time) * 9)) / 2;
  const radius = (beam ? 8 : 6) + pulse * 2;
  ctx.fillStyle = beam ? "#ff8b5688" : color + "88";
  ctx.beginPath();
  for (const { x, y, last } of points) {
    if (last < wave.launched) continue;
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = beam ? "#fff5ca" : "#fff0ce";
  ctx.beginPath();
  for (const { x, y, last } of points) {
    if (last < wave.launched) continue;
    if (beam) {
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.closePath();
    } else {
      ctx.moveTo(x + 2.5, y);
      ctx.arc(x, y, 2.5, 0, TAU);
    }
  }
  ctx.fill();
}

// 先端の星が下端まで抜けた後、柱を保つ間に一度だけ根元から下へ光を通す。
function drawBeamPulse(ctx, b, age, color) {
  const phase = (age - b.beam.grow) / b.beam.hold;
  if (phase < 0 || phase >= 1) return;
  const x = b.beam.x;
  const y = b.h * phase;
  const span = 12 + 14 * Math.sin(Math.PI * phase);
  ctx.fillStyle = color + "99";
  ctx.beginPath();
  ctx.moveTo(x - span, y); ctx.lineTo(x, Math.max(0, y - 7));
  ctx.lineTo(x + span, y); ctx.lineTo(x, Math.min(b.h, y + 7)); ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, span * .72, 4, 0, 0, TAU); ctx.stroke();
}

function trailImage(scale, color) {
  const image = el("canvas");
  image.width = Math.ceil(48 * scale); image.height = Math.ceil(8 * scale);
  const ctx = image.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createLinearGradient(0, 0, image.width, 0);
  gradient.addColorStop(0, color + "00");
  gradient.addColorStop(.65, color + "9a");
  gradient.addColorStop(1, "#fff5dddc");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(0, image.height / 2); ctx.lineTo(image.width, 0); ctx.lineTo(image.width, image.height);
  ctx.fill();
  return image;
}

// VS のかすりだけ、60ms おきの実際の位置に心の外形を残す。白い芯は本体だけ。
function drawGrazeTrail(ctx, history, heart, color, fade) {
  const head = history[0];
  let index = 1, lastX = head.x, lastY = head.y;
  for (let i = 1; i <= 3; i++) {
    const at = head.time - i * .06;
    while (index < history.length && history[index].time > at) index++;
    const a = history[index], b = history[index - 1];
    if (!a || a.time === -Infinity || b.time - a.time > .15) break;
    const t = (at - a.time) / (b.time - a.time);
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    if (Math.hypot(x - lastX, y - lastY) < 6) continue;
    lastX = x; lastY = y;
    ctx.save();
    ctx.translate(x, y);
    const size = 1.22 - i * .15;
    ctx.scale(size, size);
    ctx.translate(-14, -14);
    ctx.globalAlpha = fade * (.62 - i * .15);
    ctx.fillStyle = color;
    ctx.fill(heart);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.stroke(heart);
    ctx.restore();
  }
}

export function buildSteamWorld(width, height, initialLevel = "steady", stage, craftPortrait) {
  const canvas = el("canvas.dodge-world", { "aria-hidden": "true", dataset: { test: "steam-world" } });
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  const [orb, spark] = waveColors(stage);
  const trails = { orb: trailImage(scale, orb), spark: trailImage(scale, spark),
    crystal: trailImage(scale, "#ffcb76") };
  const sky = el("canvas.dodge-world-sky", { "aria-hidden": "true" });
  sky.width = canvas.width; sky.height = canvas.height;
  const skyCtx = sky.getContext("2d");
  const mist = ["left", "right"].map((key) => el(`i.dodge-mist.${key}`, {
    style: { "--mist": `url("${smokeUrl(key)}")` }, "aria-hidden": "true",
  }));
  const painting = el("div.dodge-world-art", { style: { backgroundImage: `url("${makingUrl("steam_mind_world.png")}")` }, dataset: { test: "steam-world-art" } });
  // 弾幕の間、目を閉じたはじめが背景にうっすら浮かぶ（オーナー指定の見せ方）。
  const hajimeBg = el("div.dodge-hajime-bg", { "aria-hidden": "true", dataset: { test: "steam-hajime-bg" }, style: { willChange: "opacity" } },
    [craftPortrait ? el("div.vd-steam-player", [craftPortrait.cloneNode(false)]) :
      el("img", { src: makingUrl("hajime_steam_wait.png"), alt: "", draggable: false })]);
  const root = el("div.dodge-world-layers", { "aria-hidden": "true" }, [painting, hajimeBg, sky, canvas, ...mist]);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const heartHistory = Array.from({ length: 7 }, () => ({ time: -Infinity, x: 0, y: 0 }));
  let trailHeart, grazeStar;
  // 専用の固定シード。背景の粒で、弾や気候のMath.randomの順序を変えない。
  let seed = 314159;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const motes = Array.from({ length: 52 }, () => {
    const x = random() * width, y = random() * height, r = .5 + random() * 1.3, p = random() * 6.28;
    return { x, y, r, alpha: .17 + .12 * Math.sin(p) };
  });
  let skyBg = null;
  if (skyCtx) {
    skyBg = skyCtx.createLinearGradient(0, 0, width * .3, height);
    skyBg.addColorStop(0, "#17112847"); skyBg.addColorStop(.6, "#16192b30"); skyBg.addColorStop(1, "#0e0c1c44");
  }
  const bursts = [];
  let lastDraw = -Infinity, lastFrame = "", hasContent = false;
  let skyLevel = "";
  function paintSky(level) {
    if (!skyCtx || skyLevel === level) return;
    skyLevel = level;
    const cx = width * .5, cy = height * .55, mind = MIND_WORLD[level] || MIND_WORLD.steady;
    skyCtx.setTransform(scale, 0, 0, scale, 0, 0);
    skyCtx.clearRect(0, 0, width, height);
    skyCtx.fillStyle = skyBg; skyCtx.fillRect(0, 0, width, height);
    const halo = skyCtx.createRadialGradient(cx, cy, 6, cx, cy, width * .48);
    halo.addColorStop(0, mind.halo); halo.addColorStop(.38, "#77668816"); halo.addColorStop(1, "#16122400");
    skyCtx.fillStyle = halo; skyCtx.fillRect(0, 0, width, height);
    skyCtx.lineWidth = .8;
    for (let i = 0; i < 4; i++) {
      const r = 65 + i * 32;
      skyCtx.beginPath(); skyCtx.ellipse(cx, cy, r * 1.6, r * .6, -.18 + i * .08, 0, TAU);
      skyCtx.strokeStyle = mind.rings[i]; skyCtx.stroke();
    }
    skyCtx.fillStyle = "#dcd0ae";
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      skyCtx.globalAlpha = m.alpha;
      skyCtx.beginPath(); skyCtx.arc(m.x, m.y, m.r, 0, TAU); skyCtx.fill();
    }
    skyCtx.globalAlpha = 1;
  }
  const draw = (time, hx, hy, bullets = null, warning = null, level = "steady", graze = null, lightEffects = false, speedFactor = 1) => {
    if (!ctx || time - lastDraw < (lightEffects ? .05 : .032)) return;
    paintSky(level);
    lastDraw = time;
    const frame = time.toFixed(2);
    if (frame !== lastFrame) { lastFrame = frame; canvas.dataset.frame = frame; }
    while (bursts.length && time - bursts[0].time >= .45) bursts.shift();
    const hasGraze = !!(graze && time - graze.time < .3);
    const hasWarning = !!(warning && warning.launched < warning.shots.length);
    // 直前のフレームは一度だけ消す。芯はDOMで動かし、速度に応じた尾を奥に描く。
    if (hasContent) ctx.clearRect(0, 0, width, height);
    hasContent = !!(hasWarning || hasGraze || bursts.length);
    const canTrail = !reduced && !lightEffects && typeof Path2D !== "undefined";
    if (canTrail) {
      const sample = heartHistory.pop();
      sample.time = time; sample.x = hx; sample.y = hy;
      heartHistory.unshift(sample);
    }
    if (bullets?.length) {
      const maxX = width + 30, maxY = height + 30;
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        if (b.beam) {
          const age = time - b.born;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          if (age < b.beam.grow) drawBeamGuide(ctx, b.beam, height, 0, reduced, b.h);
          if (!reduced && !lightEffects) drawBeamPulse(ctx, b, age, spark);
          hasContent = true;
          continue;
        }
        const trail = trails[b.type] ?? trails.orb;
        if (!trail || b.ux === undefined || reduced || (b.flight && lightEffects)) continue;
        const x = b.x + b.w * .5, y = b.y + b.h * .5;
        if (x < -30 || x > maxX || y < -30 || y > maxY) continue;
        const body = b.flight ?? b;
        const length = 9 + (body.currentSpeed ?? b.speed) * speedFactor * (b.path?.star ? .28 : .14);
        const half = b.type === "orb" ? 4 : 6;
        ctx.setTransform(b.ux * scale, b.uy * scale, -b.uy * scale, b.ux * scale, x * scale, y * scale);
        ctx.drawImage(trail, -length, -half, length, half * 2);
        hasContent = true;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    if (hasWarning) drawEmitters(ctx, warning, width, height, time, reduced, orb);
    if (hasGraze) {
      const progress = (time - graze.time) / .3;
      const radius = 16 + (reduced ? 0 : progress * 11);
      const { angle, chain } = graze;
      const color = chain >= 2 ? "#ffcf64" : "#7bf5ff";
      if (chain && canTrail) {
        trailHeart ??= new Path2D(HEART_PATH);
        drawGrazeTrail(ctx, heartHistory, trailHeart, color, 1 - progress);
      }
      ctx.save();
      ctx.globalAlpha = reduced ? .8 : 1 - progress;
      ctx.strokeStyle = chain ? color : "#a5fff2"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx, hy, radius, angle - .83, angle + .83); ctx.stroke();
      ctx.fillStyle = "#f2fffa";
      for (let i = -1; i <= 1; i++) {
        const direction = angle + i * .42, distance = radius + 4 + (i === 0 ? 4 : 0);
        ctx.beginPath();
        ctx.arc(hx + Math.cos(direction) * distance, hy + Math.sin(direction) * distance, i === 0 ? 2 : 1.2, 0, TAU);
        ctx.fill();
      }
      if (chain && canTrail) {
        grazeStar ??= new Path2D("M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10Z");
        ctx.translate(hx + Math.cos(angle) * (radius + 8), hy + Math.sin(angle) * (radius + 8));
        ctx.lineJoin = "round";
        ctx.stroke(grazeStar);
        ctx.fill(grazeStar);
      }
      ctx.restore();
    }
    for (const burst of bursts) {
      const p = clamp((time - burst.time) / .45, 0, 1), fade = 1 - p;
      const spread = reduced ? 0 : 1 - fade * fade * fade;
      const { data, refresh } = burst;
      const stride = lightEffects ? 8 : 4;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 1 + 1.6 * fade;
      ctx.strokeStyle = refresh ? "#99ffed" : "#ffde99";
      ctx.fillStyle = "#fffce4";
      // 一度の操作で消した全弾の破片を一つのパスにまとめる。
      ctx.beginPath();
      for (let i = 0; i < data.length; i += stride) {
        const dx = data[i + 2], dy = data[i + 3];
        const x = data[i] + dx * spread, y = data[i + 1] + dy * spread;
        ctx.moveTo(x, y);
        ctx.lineTo(x - dx * spread * fade * .58, y - dy * spread * fade * .58);
      }
      ctx.stroke();
      ctx.beginPath();
      const r = 2.6 * fade;
      for (let i = 0; i < data.length; i += stride) {
        const x = data[i] + data[i + 2] * spread, y = data[i + 1] + data[i + 3] * spread;
        ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.6); ctx.lineTo(x - r, y);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };
  draw(0, width / 2, height / 2, null, null, initialLevel);
  return { root, draw, dissolve(time, cleared, hx, hy, action) {
    if (!cleared.length) return;
    const refresh = action === "refresh";
    const data = [];
    for (const b of cleared) {
      const cx = b.x + b.w * .5, cy = b.beam ? clamp(hy, b.y, b.y + b.h) : b.y + b.h * .5;
      if (cx < 0 || cx > width || cy < 0 || cy > height) continue;
      // 波紋はハートから外へ、斬撃は切断面の左右へ散らす。
      const base = refresh ? Math.atan2(cy - hy, cx - hx) : -.35;
      for (let j = 0; j < (reduced ? 1 : 4); j++) {
        const angle = base + (refresh ? (j - 1.5) * .76 : (j % 2) * Math.PI + (j > 1 ? .9 : 0));
        const length = j === 1 || j === 2 ? 46 : 26;
        data.push(cx, cy, Math.cos(angle) * length, Math.sin(angle) * length);
      }
      if (data.length >= 4 * 4 * 36) break;
    }
    if (bursts.length === 2) bursts.shift();
    bursts.push({ time, data, refresh });
    lastDraw = -Infinity;
  } };
}
