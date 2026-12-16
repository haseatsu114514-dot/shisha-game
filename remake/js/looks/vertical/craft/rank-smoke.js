// 会場の奥行きは残し、器の後ろだけに光を描く。描画は段が変わった時の一度だけ。
import { el } from "../../../core/util.js";

export function createRankLighting() {
  const light = el("canvas.vtc-rank-pattern", { width: 585, height: 750 });
  const wall = el("div.vtc-rank-light", { hidden: true, "aria-hidden": "true" }, [
    light, el("i.vtc-rank-haze"), el("i.vtc-rank-flare"),
  ]);
  function setGrade(grade) {
    if (wall.dataset.grade === grade) return;
    wall.dataset.grade = grade;
    const ctx = light.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.clearRect(0, 0, 390, 500);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    patterns[grade]?.(ctx);
    ctx.restore();
  }
  return { wall, setGrade };
}

// 曲線の両縁の間に細い筋を重ねる。交差するところに光が集まる。
function silk(ctx, color, edge, fold, strength = 1) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  const points = [];
  for (let i = 0; i <= 54; i++) {
    const t = (i / 54) ** 1.65;
    for (let j = 0; j < edge.length; j++) points[j] = edge[j] + (fold[j] - edge[j]) * t;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let j = 2; j < points.length; j += 6) {
      ctx.bezierCurveTo(points[j], points[j + 1], points[j + 2], points[j + 3], points[j + 4], points[j + 5]);
    }
    ctx.lineWidth = 1 + 4 * (1 - t);
    ctx.globalAlpha = strength * (.014 + .045 * Math.cos(i * .73) ** 6) * (1 - t);
    ctx.stroke();
  }
  ctx.restore();
}

function gradient(line, colors) {
  colors.forEach((color, i) => line.addColorStop(i / (colors.length - 1), color));
  return line;
}

// C：窓から射す細い銀色の斜光。
function windowLight(ctx) {
  ctx.translate(109, -30);
  ctx.rotate(-.55);
  const light = gradient(ctx.createLinearGradient(0, 0, 0, 494), ["#d6fbff78", "#9ed3ff32", "#598cd800"]);
  for (const [x, width] of [[-94, 12], [-73, 38], [-27, 5], [-4, 16], [18, 4]]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + width, 0);
    ctx.lineTo(x * 1.8 + width * 2, 494);
    ctx.lineTo(x * 1.8, 494);
    ctx.fillStyle = light;
    ctx.fill();
  }
}

// B：左右から青い波を巻き上げる。右の波頭を少し下げ、ランクの下に通す。
function wave(ctx) {
  ctx.save();
  ctx.translate(17, 16);
  drawCrest(ctx);
  ctx.restore();
  ctx.translate(364, 49);
  ctx.scale(-.84, .94);
  drawCrest(ctx);
}

function drawCrest(ctx) {
  const blue = gradient(ctx.createLinearGradient(5, 400, 110, 65), ["#3057c3", "#216afd", "#63cfff", "#6d9eff00"]);
  silk(ctx, blue, [-48,430, 154,240,-119,146,154,46],
    [70,540, -171,216,186,175,80,12], 1.55);
  silk(ctx, blue, [-72,324, 92,281,42,46,187,104, 228,123,126,164,99,65],
    [-3,366, 88,388,-22,31,190,96, 230,126,204,175,129,53], .83);
  silk(ctx, blue, [-90,273, 107,223,-36,126,98,89],
    [3,527, -73,313,-3,126,48,47], .7);
}

// A：左右の紫煙が内側へ巻き返す。
function incense(ctx) {
  for (const side of [1, -1]) {
    ctx.save();
    if (side < 0) { ctx.translate(390, -19); ctx.scale(-1, 1.13); }
    const purple = gradient(ctx.createLinearGradient(0, 426, 70, 47), ["#5a11cb00", "#8635fc", "#e088ff", "#9445ed35"]);
    silk(ctx, purple, [81,473, -88,321,158,247,54,179, -8,139,-3,84,120,52],
      [1,416, 135,287,-59,246,25,174, 101,114,22,121,157,61], 1.12);
    const wisp = gradient(ctx.createLinearGradient(70,127,100,247), ["#e387ff00", "#c481ff", "#7939fe99"]);
    silk(ctx, wisp, [-30,314, -6,197,166,173,76,114],
      [-18,394, 67,212,179,204,102,102], 1.09);
    silk(ctx, purple, [-24,332, 145,273,101,140,-21,128],
      [70,463, 175,188,48,132,-21,102], .61);
    ctx.restore();
  }
}

// S：金色の逆光。光の束は奥の一点から放射状に伸びる。
function sunrise(ctx) {
  ctx.translate(195, 193);
  const gold = gradient(ctx.createRadialGradient(0,0,0,0,0,280), ["#ffcd5200", "#ffda68cd", "#ffbd476d", "#ff620000"]);
  ctx.fillStyle = gold;
  for (let i = 0; i < 61; i++) {
    ctx.rotate(2.4);
    ctx.globalAlpha = .16 + .26 * Math.sin(i * 31) ** 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(320, -1);
    ctx.lineTo(320, 2 + 37 * Math.cos(i * 23) ** 8);
    ctx.fill();
  }
}

// SS：金と菫色の光が器の上で一度交差し、左右に流れる。
function cross(ctx) {
  ctx.translate(0, 23);
  const gold = gradient(ctx.createLinearGradient(0, 0, 375, 0), ["#ff9c2c", "#ffe896", "#ffab28"]);
  const light = gradient(ctx.createRadialGradient(189, 103, 0, 189, 103, 66), ["#ffd889b0", "#ff994921", "#aa5b0800"]);
  ctx.fillStyle = light;
  ctx.fillRect(122, 36, 134, 134);
  silk(ctx, "#9850ff", [-78,16, 76,122,464,99,397,337],
    [-80,-87, 41,163,612,11,356,498], 1.48);
  silk(ctx, gold, [424,49, 218,170,-81,62,-19,374],
    [393,-58, 290,202,-134,59,55,432], 1.19);
  silk(ctx, "#ffc367", [397,97, 239,146,-39,96,-27,331],
    [500,33, 155,169,-25,46,8,371], .65);
  silk(ctx, "#d071ff", [-20,98, 106,140,352,82,391,282],
    [-26,27, 105,166,361,74,419,286], .71);
}

// SSS：オーロラのひだと乳白色の光輪。ここだけに虹色を使う。
function aurora(ctx) {
  const colors = ["#56ffc9", "#35bfff", "#7458ff", "#ff64ce", "#ff9247", "#fff0b1"];
  const spectrum = gradient(ctx.createLinearGradient(0, 0, 390, 0), colors);
  // 光の筋の長さを揃えず、下端は奥の店内へ溶け込ませる。
  ctx.strokeStyle = spectrum;
  ctx.lineWidth = 3.2;
  for (let x = -24; x < 472; x += 2) {
    const y = 330 + 52 * Math.sin(x * .019) + 20 * Math.cos(x * .036);
    ctx.globalAlpha = .23 + .29 * Math.sin(x * .029) ** 2 + .19 * Math.sin(x * 13) ** 8;
    ctx.beginPath();
    ctx.moveTo(x - 77, -10);
    ctx.quadraticCurveTo(x - 34, y * .7, x, y);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-in";
  ctx.globalAlpha = 1;
  ctx.fillStyle = gradient(ctx.createLinearGradient(0,0,0,235), ["#0006", "#000b", "#000a", "#0002", "#0000"]);
  ctx.fillRect(0,0,390,500);
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(195, 260);
  const ring = gradient(ctx.createLinearGradient(-177, 30, 160, -64), colors);
  for (const [radius, width, opacity] of [[159,35,.073],[160,17,.11],[160,8,.19],[160,3,.42],[160,1.4,1],[167,.72,.68]]) {
    ctx.strokeStyle = width <= 2 ? "#fff5d3" : ring;
    ctx.lineWidth = width;
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  silk(ctx, ring, [-225,-137, -92,-5,57,-297,224,-91],
    [-230,-120, -107,78,97,-278,234,-19], 1.32);
  silk(ctx, ring, [-215,-40, -56,-303,51,12,218,-147],
    [-197,72, -37,-288,119,31,246,-237], .66);
}

const patterns = { C: windowLight, B: wave, A: incense, S: sunrise, SS: cross, SSS: aurora };
