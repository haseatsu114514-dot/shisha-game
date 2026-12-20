// 王煙楼「龍の煙」。320×180の煙と同じ時計・同じ一枚の上で、尾から目へ火を渡す。
import { clamp } from "../../../core/util.js";

function glow(ctx, x, y, radius, opacity) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, "#fffbd2");
  light.addColorStop(.28, "#ffce60");
  light.addColorStop(.62, "#ff952a93");
  light.addColorStop(1, "#ff722000");
  ctx.globalAlpha = opacity;
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// ひと呼吸だけ細く光る。長い光は目の傾きに沿わせる。
function glint(ctx, x, y, size, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.22);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = "#fffbe2";
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(-size * .1, -1);
  ctx.lineTo(0, -size * .54);
  ctx.lineTo(size * .1, -1);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * .1, 1);
  ctx.lineTo(0, size * .54);
  ctx.lineTo(-size * .1, 1);
  ctx.fill();
  ctx.restore();
}

export function dragonLight(breaths, { chime, endPose }) {
  const spine = breaths.filter(b => b.spine);
  // 本体の放出点を少し遅れてたどる。煙の経路を別に持たない。
  function trace(t) {
    const segment = spine.find(b => t < b.delay + b.dur) || spine.at(-1);
    const point = {};
    segment.move(point, clamp((t - segment.delay) / segment.dur, 0, 1));
    return { x: point.x * 320, y: point.y * 180 };
  }
  const sparks = Array.from({ length: 25 }, (_, i) => {
    const t = .14 + i * .048;
    return { ...trace(t), start: t + .56, drift: Math.cos(i * 2.4) * 24, rise: 13 + i * 13 % 29 };
  });
  let lit = false, ended = false;
  return (ctx, time) => {
    if (time < .56 || ended) return;
    if (time >= 3.4) { ended = true; endPose(); return; }
    ctx.save();
    // 煙のあるところだけを金に染める。細い尾から首へ光の幅を広げる。
    const t = time - .56;
    if (t < 1.94) {
      ctx.globalCompositeOperation = "source-atop";
      for (let i = 3; i >= 0; i--) {
        const u = t - i * .12;
        if (u <= 0 || u > 1.58) continue;
        const { x, y } = trace(u);
        glow(ctx, x, y - 2, 19 + 12 * u, (.96 - i * .15) * Math.min(1, (1.58 - u) * 4));
      }
    }
    // 舞い上がる火の粉と、角・ひげに残る金の照り。
    ctx.globalCompositeOperation = "lighter";
    for (const spark of sparks) {
      const age = (time - spark.start) / 1.32;
      if (age <= 0 || age >= 1) continue;
      const x = spark.x + spark.drift * age, y = spark.y - spark.rise * age;
      const intensity = Math.sin(age * Math.PI);
      glow(ctx, x, y, 3.6, intensity * .55);
      ctx.globalAlpha = intensity;
      ctx.fillStyle = "#ffcf58";
      ctx.fillRect(x - .7, y - 1, 1.4, 2);
    }
    if (time >= 1.84 && time < 3.04) {
      if (!lit) { lit = true; chime(); }
      const pulse = Math.max(0, 1 - Math.abs(time - 2.05) / .31);
      const fade = Math.min(1, (3.04 - time) * 2);
      const eyeY = 54 - (time - 1.84) * 3;
      glow(ctx, 86, eyeY, 26, .43 * pulse);
      glow(ctx, 86, eyeY, 7, fade);
      glint(ctx, 86, eyeY, 4 + pulse * 19, fade);
      glow(ctx, 62, 28, 22, pulse * .36);
      glow(ctx, 117, 56, 17, pulse * .28);
    }
    ctx.restore();
  };
}
