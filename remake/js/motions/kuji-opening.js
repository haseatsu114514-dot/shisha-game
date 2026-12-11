// 箱から引いた後、筐体を映す前の予告。賞の抽選・購入・保存は呼び出し元で完了している。
import { el } from "../core/util.js";
import { opticalImage, warmKujiOptics } from "./kuji-optics.js";

export function openingFor(ranks, roll = Math.random()) {
  if (ranks.includes("LAST")) return roll < 0.5 ? ["chance", "LAST"] : ["LAST"];
  if (ranks.includes("S")) {
    if (roll < 0.45) return ["chance", "S"];
    if (roll < 0.75) return ["S"];
    return roll < 0.9 ? ["chance"] : [];
  }
  if (ranks.includes("A")) {
    if (roll < 0.18) return ["A"];
    return roll < 0.82 ? ["chance"] : [];
  }
  return roll < (ranks.includes("B") ? 0.25 : 0.035) ? ["chance"] : [];
}

// 同じマクロレンズで撮った地板と象眼の差し替え。輪の投影はBlenderカメラから取得。
const WIDTH = 576,
  HEIGHT = 1080;
const center = [290.85, 508.15],
  axisX = [194.96, 76.14],
  axisY = [82.81, -179.25];
const CROP = [34, 272];
const inserts = { chance: "lens-ember", A: "lens-ember", S: "lens-spectrum", LAST: "lens-eclipse" };
const descriptions = {
  chance: "真鍮の輪に琥珀色の光が灯る",
  A: "琥珀色の輪を二つの光が追う",
  S: "七色の光が輪を一周する",
  LAST: "逆回りの虹が白銀に変わる"
};
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => n * n * (3 - 2 * n);
const TAU = Math.PI * 2;

function sweep(ctx, image, start, amount, reverse) {
  if (!image || amount <= 0) return;
  ctx.save();
  if (amount < 0.999) {
    // 画面に投影された楕円上を進め、分割面の反射と光の先端を同じ位置にする。
    const old = ctx.getTransform();
    ctx.transform(axisX[0], axisX[1], axisY[0], axisY[1], center[0], center[1]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 5, start, start + (reverse ? -1 : 1) * TAU * amount, reverse);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(old);
  }
  ctx.drawImage(image, ...CROP);
  ctx.restore();
}

function paint(ctx, canvas, phase, previous, t, whole, calm) {
  const base = opticalImage("lens-base");
  if (!base) return;
  const w = canvas.width,
    h = canvas.height,
    isWide = w > h;
  const fit = isWide ? h / HEIGHT : Math.max(w / WIDTH, h / HEIGHT);
  const zoom = calm ? 1 : 1.065 - 0.06 * ease(clamp(whole / 1950));
  const scale = fit * zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#110f10";
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(scale, 0, 0, scale, (w - WIDTH * scale) / 2, (h - HEIGHT * scale) / 2 + (calm ? 0 : 9 * (1 - zoom) * fit));
  ctx.drawImage(base, 0, 0);
  if (previous) {
    const under = opticalImage(inserts[previous]);
    if (under) ctx.drawImage(under, ...CROP);
  }
  const reverse = phase === "LAST",
    chance = phase === "chance";
  const start = reverse ? Math.PI * 0.2 : -Math.PI * 0.35;
  const amount = calm ? 1 : ease(clamp((t - 0.065) / 0.71));
  if (reverse) sweep(ctx, opticalImage("lens-spectrum"), start, Math.min(1, amount * 1.5), true);
  sweep(ctx, opticalImage(inserts[phase]), start, reverse ? ease(clamp((t - 0.25) / 0.54)) : amount, reverse);
  if (calm) return;
  const glint = opticalImage("optical-glint"),
    theta = start + (reverse ? -1 : 1) * TAU * amount;
  function rimGlint(theta, strength, size) {
    if (!glint || strength <= 0.01) return;
    const x = center[0] + axisX[0] * Math.cos(theta) + axisY[0] * Math.sin(theta);
    const y = center[1] + axisX[1] * Math.cos(theta) + axisY[1] * Math.sin(theta);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = strength;
    ctx.drawImage(glint, x - size / 2, y - size / 2, size, size);
    ctx.restore();
  }
  rimGlint(theta, Math.sin(Math.PI * clamp(t / 0.86)) * (chance ? 0.53 : 0.87), chance ? 83 : 135);
  if (phase === "A") {
    const echo = clamp((t - 0.32) / 0.55);
    rimGlint(start + TAU * ease(echo), 0.85 * Math.sin(Math.PI * echo), 100);
  }
  if (!chance && t > 0.59) {
    const flare = opticalImage("optical-caustic"),
      light = Math.sin(Math.PI * clamp((t - 0.59) / 0.41));
    if (flare) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = light * (phase === "A" ? 0.35 : 0.78);
      ctx.translate(center[0], center[1]);
      ctx.rotate(-0.32 + 0.14 * t);
      const size = 440 + 310 * ease(clamp((t - 0.59) / 0.41));
      ctx.drawImage(flare, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
}

export async function playOpening(host, phases, { sounds, calm, skipped }) {
  void warmKujiOptics();
  const canvas = el("canvas.kj-lens-film", { "aria-hidden": "true" });
  const screen = el("div.kj-opening", { role: "img", dataset: { calm: String(calm) } }, [canvas]);
  host.append(screen);
  const ctx = canvas.getContext("2d"),
    start = performance.now();
  const fit = () => {
    const rect = screen.getBoundingClientRect(),
      ratio = Math.min(1.6, 1056 / Math.max(1, rect.height));
    const w = Math.max(1, Math.round(rect.width * ratio)),
      h = Math.max(1, Math.round(rect.height * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(screen);
  try {
    for (let i = 0; i < phases.length; i++) {
      if (skipped()) break;
      const phase = phases[i],
        duration = calm ? 730 : phase === "chance" ? 980 : phase === "LAST" ? 1650 : 1440;
      screen.dataset.phase = phase;
      screen.setAttribute("aria-label", descriptions[phase]);
      const before = performance.now();
      if (phase === "chance") sounds.play("build", 1, 0.73);
      else sounds.play("rise", phase === "LAST" ? 0.73 : 1, 0.71);
      let chime = false,
        lastPaint = -100;
      await new Promise(resolve => {
        function tick(now) {
          if (skipped()) {
            resolve();
            return;
          }
          const t = clamp((now - before) / duration);
          if (ctx && (now - lastPaint >= 1000 / 36 || t === 1)) {
            paint(ctx, canvas, phase, phases[i - 1], t, now - start, calm);
            lastPaint = now;
          }
          if (!chime && t >= (calm ? 0.18 : 0.54)) {
            chime = true;
            if (phase === "chance") sounds.play("bell", 1.19, 0.28);
            else if (phase === "A") sounds.play("bell", 0.95, 0.78);
            else {
              sounds.play("prism", phase === "LAST" ? 0.86 : 1, 0.97);
              sounds.play("crash", 1.05, 0.39);
            }
          }
          const fadeIn = i === 0 ? clamp((now - start) / 95) : 1;
          const fadeOut = i === phases.length - 1 ? clamp(((1 - t) * duration) / 205) : 1;
          screen.style.opacity = String(Math.min(fadeIn, fadeOut));
          if (t >= 1) resolve();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }
  } finally {
    observer.disconnect();
    screen.remove();
  }
}
