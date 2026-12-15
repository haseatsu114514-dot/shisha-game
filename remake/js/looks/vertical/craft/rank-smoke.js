// 薄い煙のひだを重ね、光が集まる稜線を作る。作画は段が変わる時だけ。
// 左の煙 → 右の返し → 金の照り → 紫と金 → 玉虫色。道具の後ろを通し、中央は空ける。
const inks = {
  D: ["#8691ad"],
  C: ["#88bbeb"],
  B: ["#3879ff"],
  A: ["#a36aff", "#ca83ff"],
  S: ["#ffad38", "#ff742a"],
  SS: ["#af5aff", "#843aff", "#ffb13f"],
  SSS: ["#77baff", "#f679bc", "#ffbf5e"],
};

function curl(ctx, color, strength, reverse, high) {
  ctx.save();
  if (reverse) {
    ctx.translate(390, 450);
    ctx.scale(-1, -1);
  }
  if (high) {
    ctx.translate(-8, -31);
    ctx.rotate(.06);
  }
  const ink = ctx.createLinearGradient(0, 420, 130, 0);
  ink.addColorStop(0, color + "00");
  ink.addColorStop(.35, color);
  ink.addColorStop(.65, color + "65");
  ink.addColorStop(.86, color);
  ink.addColorStop(1, color + "00");
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.85;
  // 線ごとに制御点をずらす。うねりが折り返すところで密度が変わる。
  for (let i = 0; i < 50; i++) {
    const t = i / 50, s = Math.sin(t * Math.PI);
    const fold = 12 * Math.sin(14 * t + (reverse ? 1 : 0)) * s;
    ctx.globalAlpha = strength * (.024 + .155 * s * s);
    ctx.beginPath();
    ctx.moveTo(-20, 445 - t * 85);
    ctx.bezierCurveTo(80 + fold - t * 57, 380 - t * 211, 74 - t * 121, 248 + t * 124, 31 + fold - 33 * s, 188 + t * 71);
    ctx.bezierCurveTo(59 + t * 41 - fold, 116 + t * 149, 109 - t * 76, 217 - t * 70, 73 + fold - 56 * s, 114 - t * 18);
    ctx.bezierCurveTo(32 - t * 85, 5 + fold, 112 + 62 * s, 122 - t * 67, 220 + 149 * t, -40);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintRankSmoke(canvas, grade) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(canvas.width / 390, 0, 0, canvas.height / 450, 0, 0);
  ctx.clearRect(0, 0, 390, 450);
  ctx.globalCompositeOperation = "lighter";
  const [left, right, gold] = inks[grade];
  curl(ctx, left, grade === "D" ? .13 : grade === "C" ? .32 : .92, false, false);
  if (right) curl(ctx, right, .9, true, false);
  if (gold) {
    curl(ctx, gold, .7, false, true);
    curl(ctx, grade === "SSS" ? "#a26cff" : gold, .64, true, true);
  }
  if (grade[0] !== "S") return;
  // 炭の細い火の粉。操作対象や照準に見えないよう、両端に散らす。
  ctx.save();
  for (let i = 0; i < 15 * grade.length; i++) {
    const x = (i * 37.7) % 78, y = (i * 107.3) % 417 + 9;
    ctx.save();
    ctx.translate(i % 2 ? x : 390 - x, y);
    ctx.rotate(.46 * Math.sin(i));
    ctx.fillStyle = i % 3 ? "#ffc373" : "#fff1c4";
    ctx.globalAlpha = .32 + .52 * (Math.sin(i * 4) ** 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, .55 + (i % 3) * .16, i % 4 + 1, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
