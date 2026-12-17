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

const nightSigns = {
  chance: "三日月を囲む琥珀の星",
  A: "三日月を囲む紅玉の星",
  S: "虹色の星が三日月を巡る",
  LAST: "虹色の星を追って月食が始まる"
};

// 天球儀の中心と、下の抽選器の軸を重ねる。二段予告でも回転と収束は一続き。
function paintOrbit(ctx, canvas, phase, t, whole, final, calm) {
  const lunar = phase === "LAST", rainbow = lunar || phase === "S";
  const sweep = calm ? .84 : ease(clamp(t / .72));
  const eclipse = lunar ? ease(clamp((sweep - .58) / .42)) : 0;
  const shrink = final && !calm ? ease(clamp((t - .7) / .28)) : 0;
  const angle = calm ? 0 : whole / 1120, scale = canvas.width / 700;
  const flame = phase === "A" ? "#ff2543" : "#ffab26";
  const color = rainbow ? "#349bff" : flame;
  const grad = (g, ...colors) => {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  };
  function arc(r, ink, width, start = 0, end = TAU) {
    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function halo(x, y, size, hue) {
    ctx.fillStyle = grad(ctx.createRadialGradient(x, y, 0, x, y, size), hue + "fa", hue + "63", hue + "14", hue + "00");
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }
  const spark = new Path2D("M0 -1Q.08 -.09 .8 0Q.08 .09 0 1Q-.08 .09 -.8 0Q-.08 -.09 0 -1");
  function star(x, y, size, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = ink;
    ctx.fill(spark);
    ctx.restore();
  }
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * .444);
  const h = canvas.height / scale;
  ctx.fillStyle = grad(ctx.createRadialGradient(0, 0, 40, 0, 0, 650), color, "#132957", "#090a30", "#020317");
  ctx.fillRect(-350, -h * .444, 700, h);
  ctx.save();
  ctx.rotate(angle * .28);
  const haze = rainbow && opticalImage("optical-caustic");
  if (haze) {
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(haze, -640, -640, 1280, 1280);
  } else {
    ctx.globalAlpha = .42;
    const ring = grad(ctx.createRadialGradient(0, 0, 322, 0, 0, 565), flame + "00", flame + "68", flame + "2a", flame, flame + "00");
    arc(444, ring, 244);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 270; i++) {
    const a = i * 2.4, r = (214 + (i * 373) % 678) * (1 - shrink);
    star(Math.cos(a) * r, Math.sin(a) * r, (i % 6 + 1) * (1.3 + Math.sin(angle * 6 + i)), i % 3 ? "#fff7be" : "#b1ecff");
  }
  ctx.restore();
  // 星雲と空を一緒に透かし、光学素材の四隅を残さずに抽選器へつなぐ。
  if (shrink > 0) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = shrink;
    ctx.fillRect(-350, -h * .444, 700, h);
    ctx.globalCompositeOperation = "source-over";
  }

  // 金の目盛と透かし彫り。内側の輪は外周と逆に回る。
  ctx.globalAlpha = 1;
  const zoom = (1 - shrink * .92) * (calm ? 1 : 1.1 - .13 * ease(clamp(whole / 640)));
  ctx.scale(zoom, zoom);
  const metal = grad(ctx.createLinearGradient(-125, -212, 132, 224), "#ad6228", "#ffe485", "#fdfbd6", "#b56520", "#fff4b8", "#ffb03e", "#763625");
  const leaf = new Path2D("M-33 -251Q0 -317 33 -251Q0 -280 -33 -251Z M-8 -294L0 -320L8 -294L0 -284Z");
  ctx.save();
  ctx.rotate(angle * .57);
  ctx.fillStyle = "#11133dcc";
  ctx.strokeStyle = metal;
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    ctx.fill(leaf);
    ctx.stroke(leaf);
    ctx.rotate(TAU / 24);
  }
  arc(251, metal, 5);
  arc(239, "#142248", 18);
  ctx.setLineDash([2, 10.46]);
  arc(238, metal, 11);
  ctx.setLineDash([]);
  arc(227, metal, 3);
  ctx.restore();
  const jewels = rainbow ? ["#ff5869", "#ffb331", "#fff26b", "#55ffb8", "#33d9ff", "#6467ff", "#e678ff"] : [flame];
  ctx.save();
  ctx.rotate((lunar ? 1 : -1) * (angle + sweep * 1.2));
  for (let i = 0; i < 14; i++) {
    const hue = jewels[i % jewels.length];
    const a = i * TAU / 14, x = 202 * Math.cos(a), y = 202 * Math.sin(a);
    arc(202, hue + "79", 20, a - .38, a);
    arc(202, hue, 6, a - .415, a);
    halo(x, y, 55, hue);
    star(x, y, 20 + 18 * sweep, "#fffced");
  }
  ctx.restore();
  arc(176, metal, 3);
  arc(167, "#fffacaac", 2);

  // 三日月の内側から星が点火。最後の一玉だけは影が差し、銀の光冠に変わる。
  ctx.save();
  ctx.rotate(Math.sin(angle * 2) * .16);
  const moon = new Path2D("M47 -119A129 129 0 1 0 120 45A105 105 0 1 1 47 -119Z");
  ctx.fillStyle = metal;
  ctx.strokeStyle = "#fffbc7";
  ctx.lineWidth = 3;
  ctx.fill(moon);
  ctx.stroke(moon);
  ctx.restore();
  halo(30, -18, 124, color);
  star(30, -18, 52 + 42 * sweep, "#ffda80");
  star(30, -18, 40 + 30 * sweep, "#ffffff");
  if (eclipse) {
    ctx.globalAlpha = clamp(eclipse * 3);
    ctx.translate(130 * (1 - eclipse), -92 * (1 - eclipse));
    halo(0, 0, 209, "#bbaaff");
    arc(130, "#efeaff", 5);
    ctx.fillStyle = grad(ctx.createRadialGradient(0, 0, 11, 0, 0, 130), "#030216", "#080625", "#241747", "#8679cc");
    ctx.fill();
    star(91, -91, 71 * eclipse, "#fff");
  }
  ctx.restore();
}

export async function playOpening(host, phases, { sounds, calm, skipped }) {
  void warmKujiOptics();
  const night = host.classList.contains("kj-night-draw");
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
      const phase = phases[i];
      const duration = night ? (calm ? 540 : phase === "chance" ? 700 : 1150)
        : calm ? 730 : phase === "chance" ? 980 : phase === "LAST" ? 1650 : 1440;
      screen.dataset.phase = phase;
      screen.setAttribute("aria-label", (night ? nightSigns : descriptions)[phase]);
      const before = performance.now();
      if (phase === "chance") sounds.play("build", 1, 0.73);
      else sounds.play("rise", phase === "LAST" ? 0.73 : 1, 0.71);
      let chime = false,
        lastPaint = -100;
      const finished = await new Promise(resolve => {
        // rAF 内の例外は外の Promise に伝わらない。画像や描画面を失ったときは
        // 予告だけを打ち切り、確定済みの玉と札へ進める（SKIP も待たせない）。
        function tick(now) {
          try { frame(now); }
          catch (error) {
            console.warn("くじの予告を省略しました", error);
            resolve(false);
          }
        }
        function frame(now) {
          if (skipped()) {
            resolve(false);
            return;
          }
          const t = clamp((now - before) / duration);
          if (ctx && (now - lastPaint >= 1000 / 36 || t === 1)) {
            if (night) paintOrbit(ctx, canvas, phase, t, now - start, i === phases.length - 1, calm);
            else paint(ctx, canvas, phase, phases[i - 1], t, now - start, calm);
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
          const fadeOut = i === phases.length - 1 ? clamp(((1 - t) * duration) / (night && !calm ? 85 : 205)) : 1;
          screen.style.opacity = String(Math.min(fadeIn, fadeOut));
          if (t >= 1) resolve(true);
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      if (!finished) break;
    }
  } finally {
    observer.disconnect();
    screen.remove();
    canvas.width = 0;
  }
}
