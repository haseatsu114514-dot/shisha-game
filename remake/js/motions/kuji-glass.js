// 八角のガラガラ。台座と回転胴の象眼は別々に焼き、ガラスに映る光は回転させない。
// 軸が原点。胴の内法は対辺410、排出口は真下の縁、中央の鉢が賞玉を受ける。
import { createTumbler } from "./kuji-tumble.js";

const TAU = 2 * Math.PI;
const GOLD = ["#733116", "#e6a440", "#fff9c7", "#e19a38", "#863e13", "#ffd775", "#fff6ad", "#955525"];
const DARK = "#0b122d",
  INK = "#281124",
  GILT = "#ffe49b";
const STONE = {
  walnut: ["#073944", "#10b6b5", "#8cfff1"],
  steel: ["#152366", "#5386ef", "#d1fbff"],
  brass: ["#5b102f", "#ca344d", "#ffba84"],
  marble: ["#107a87", "#bdf5df", "#ffffee"],
  lacquer: ["#241443", "#8546c8", "#f6b1ff"],
};

function stops(g, colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
const gold = (g, x, y, dx, dy) => stops(g.createLinearGradient(x, y, dx, dy), GOLD);
function paint(g, path, fill, stroke, width = 1) {
  if (fill) {
    g.fillStyle = fill;
    g.fill(path);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(path);
  }
}
function oval(g, x, y, rx, ry, ...inks) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, TAU);
  paint(g, p, ...inks);
}
function jewel(g, x, y, r, colors) {
  const fill = stops(g.createRadialGradient(x - r * 0.28, y - r * 0.52, 0, x, y, r), ["#fff", colors[2], colors[1], colors[0], DARK, colors[1]]);
  oval(g, x, y, r, r, fill, GILT, 1.4);
  oval(g, x - r * 0.32, y - r * 0.54, r * 0.23, r * 0.12, "#ffffffdd");
}
function octagon(a) {
  const p = new Path2D(),
    r = a / Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const t = (TAU * (i + 0.5)) / 8;
    p.lineTo(r * Math.cos(t), r * Math.sin(t));
  }
  p.closePath();
  return p;
}
const inside = octagon(205);
function plate(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  g.translate(w / 2, 0);
  g.lineJoin = "round";
  draw(g);
  return (ctx, y = 0) => ctx.drawImage(canvas, -w / 2, y);
}

// 弓なりの支柱と真鍮の脚。胴の下から左右にのぞき、鉢を挟む。
function pedestal(g, stone) {
  const metal = gold(g, -280, 0, 295, 20);
  const lip = gold(g, 0, 344, 0, 422);
  const plinth = new Path2D("M-280 344 Q0 307 280 344 L312 384 L312 404 Q255 432 0 431 Q-255 432 -312 404 L-312 384Z");
  paint(g, plinth, lip, INK, 4);
  paint(g, new Path2D("M-310 382 Q0 416 310 382 L310 393 Q0 431 -310 393Z"), stone[0], GILT, 2);
  paint(g, new Path2D("M-282 346 Q0 320 282 346 L305 375 Q0 406 -305 375Z"), DARK, metal, 6);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    const leg = new Path2D(
      "M65 30 Q166 194 192 327 L185 354 Q216 368 284 355 L269 319 Q232 270 242 156 Q245 95 286 92 Q315 90 303 128 Q296 145 275 131 Q306 178 308 219 Q307 251 282 266 Q280 185 226 193 L177 59Z"
    );
    paint(g, leg, metal, INK, 5);
    paint(g, leg, null, GILT, 2);
    paint(g, new Path2D("M144 159 Q191 240 208 326 L251 326 Q216 247 228 165Z"), stone[0], metal, 5);
    paint(g, new Path2D("M174 194 Q206 262 226 314 Q218 257 222 190Z"), stone[1], GILT, 2);
    for (const [y, w] of [
      [321, 34],
      [332, 39],
      [351, 52],
    ]) {
      const foot = new Path2D();
      foot.roundRect(232 - w, y, w * 2, 12, 5);
      paint(g, foot, gold(g, 232 - w, 0, 232 + w, 0), INK, 2);
    }
    jewel(g, 284, 110, 17, stone);
    jewel(g, 227, 273, 13, stone);
    for (let x = 152; x <= 272; x += 24) oval(g, x, 409 - x * 0.043, 4, 3, GILT, INK);
    g.restore();
  }
  // 蓮の花をかたどった受け皿。玉の下端は y=370。
  oval(g, 0, 412, 90, 17, metal, INK, 3);
  oval(g, 0, 403, 70, 12, stone[0], GILT, 3);
  const bowl = new Path2D("M-145 354 Q-120 413 0 408 Q120 413 145 354Z");
  paint(g, bowl, metal, INK, 5);
  for (let i = -3; i <= 3; i++) {
    const x = i * 36;
    const petal = new Path2D();
    petal.moveTo(x - 22, 360);
    petal.quadraticCurveTo(x - 15, 398 - i * i, x * 0.78, 405 - i * i * 1.8);
    petal.quadraticCurveTo(x + 19, 393 - i * i, x + 22, 360);
    paint(g, petal, stone[i % 2 ? 0 : 1], metal, 3);
  }
  oval(g, 0, 353, 150, 24, metal, INK, 3);
  oval(g, 0, 350, 140, 18, stops(g.createLinearGradient(0, 329, 0, 374), [INK, stone[0], stone[1]]), GILT, 2);
  jewel(g, 0, 390, 14, stone);
}

function rim(g, stone) {
  g.translate(0, 285);
  const edge = gold(g, -160, -220, 145, 248);
  paint(g, octagon(233), null, INK, 46);
  paint(g, octagon(229), null, edge, 48);
  paint(g, octagon(228), null, DARK, 36);
  paint(g, octagon(228), null, stone[0], 31);
  paint(g, octagon(243), null, GILT, 2);
  paint(g, octagon(212), null, GILT, 2);
  paint(g, octagon(205), null, "#fff5c9", 2);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((TAU * i) / 8);
    const relief = gold(g, -84, 0, 82, 0);
    // 七宝の帯に唐草の金線。角には石留め、辺の中央には菱形を置く。
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      paint(g, new Path2D("M0 -228 Q24 -255 56 -226 Q70 -214 79 -235 Q51 -229 42 -219 Q28 -211 12 -228"), null, relief, 3);
      oval(g, 65, -235, 3, 3, GILT);
      g.restore();
    }
    paint(g, new Path2D("M-22 -228 L0 -243 L22 -228 L0 -213Z"), relief, INK, 2);
    jewel(g, 0, -228, 9, stone);
    g.rotate(Math.PI / 8);
    paint(g, new Path2D("M-24 -262 L0 -276 L24 -262 L18 -241 L0 -211 L-18 -241Z"), relief, INK, 2);
    oval(g, 0, -248, 19, 20, INK, GILT, 2);
    jewel(g, 0, -248, 15, stone);
    g.restore();
  }
  // 胴とともに回って、毎回真下で受け皿と合う出口。
  paint(g, new Path2D("M-55 206 Q0 184 55 206 L47 261 Q0 278 -47 261Z"), gold(g, -56, 0, 58, 0), INK, 4);
  oval(g, 0, 249, 44, 21, INK, GILT, 3);
  oval(g, 0, 251, 36, 15, DARK, "#b15e23", 4);
  for (const x of [-39, 39]) jewel(g, x, 215, 7, stone);
}

// 球面の反射は空間側に固定し、吸い込みの色だけを強める。
function glass(g) {
  g.translate(0, 230);
  const depth = stops(g.createRadialGradient(-15, -30, 80, 0, 0, 227), ["#7afffa00", "#91edff08", "#48cfea50", "#0b1e4ba6", "#74f3feae"]);
  g.fillStyle = depth;
  g.fillRect(-225, -225, 450, 450);
  const streak = stops(g.createLinearGradient(-120, -195, -70, 120), ["#feffff88", "#9ff5ff13", "#aafaff00"]);
  paint(g, new Path2D("M-219 -39 L5 -223 L82 -223 L-219 42 Z M-213 55 L87 -212 L103 -212 L-215 75Z"), streak);
  paint(g, new Path2D("M-182 -76 Q-165 -147 -74 -185 Q-140 -141 -182 -76 M122 -148 Q168 -123 186 -64 Q165 -113 122 -148"), "#d7fcffc0");
  paint(g, new Path2D("M-190 49 Q-178 137 -49 192 Q-148 152 -190 49 M152 117 Q181 89 190 31 Q184 94 152 117"), "#fff8");
}

// 曲柄の角度は胴と共通。手前の赤い握りは回転中心から浮いて見えるよう影と芯をずらす。
function crank(g, stone) {
  const path = new Path2D("M-14 -28 C33 -20 103 -12 142 -25 L154 21 C93 13 48 18 -16 34Z");
  g.translate(0, 50);
  paint(g, path, gold(g, 0, -24, 0, 31), INK, 6);
  paint(g, path, null, GILT, 2);
  paint(g, new Path2D("M8 -12 L140 -6 L127 5 L7 14Z"), stone[0], GILT, 2);
  for (const x of [60, 80, 100]) oval(g, x, 1, 4, 4, GILT, INK);
  oval(g, 152, 0, 31, 31, gold(g, 120, -26, 186, 33), INK, 3);
}

export function createGlass(look) {
  const stone = STONE[look];
  const tumble = createTumbler();
  const foot = plate(650, 440, g => pedestal(g, stone));
  const frame = plate(570, 570, g => rim(g, stone));
  const reflection = plate(460, 460, glass);
  const arm = plate(410, 100, g => crank(g, stone));
  const hub = plate(150, 150, g => {
    g.translate(0, 75);
    const metal = gold(g, -50, -53, 57, 53);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      paint(g, new Path2D("M-26 -33 Q-20 -52 0 -70 Q20 -52 26 -33Z"), stone[0], metal, 4);
      oval(g, 0, -55, 3, 3, GILT);
    }
    oval(g, 0, 0, 51, 51, metal, INK, 4);
    oval(g, 0, 0, 42, 42, DARK, GILT, 2);
    jewel(g, 0, 0, 36, stone);
  });
  return (g, angle, dt, gate) => {
    foot(g);
    g.save();
    g.rotate(angle);
    g.translate(7, -12);
    paint(g, octagon(255), DARK, INK, 5);
    paint(g, octagon(250), stone[0], gold(g, -220, -230, 242, 40), 5);
    g.restore();
    g.save();
    g.rotate(angle);
    g.clip(inside);
    g.rotate(-angle);
    g.fillStyle = stops(g.createRadialGradient(0, 46, 12, 0, 0, 235), [stone[1], stone[0], DARK, "#030a1a"]);
    g.fillRect(-230, -230, 460, 460);
    g.save();
    g.rotate(angle);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      paint(g, new Path2D("M-79 -204 L0 -134 L79 -204 L0 -75Z"), "#7cffe522", "#f5f7e255", 2);
    }
    g.restore();
    tumble(g, angle, dt);
    reflection(g, -230);
    g.restore();
    g.save();
    g.rotate(angle);
    frame(g, -285);
    // 銅製のシャッターは、玉と同じタイミングで引き上げる。
    g.save();
    g.translate(0, -gate * 26);
    const flap = new Path2D();
    flap.roundRect(-37, 207, 74, 36, 10);
    paint(g, flap, gold(g, -37, 0, 35, 0), INK, 2);
    oval(g, 0, 225, 17, 13, stone[0], INK, 2);
    paint(g, new Path2D("M-12 221 L0 225 L12 221 L0 234Z"), GILT);
    g.restore();
    g.restore();
    const armAngle = angle - 0.52;
    const x = Math.cos(armAngle) * 152,
      y = Math.sin(armAngle) * 152;
    g.save();
    g.translate(0, 11);
    g.rotate(armAngle);
    g.globalAlpha = 0.48;
    paint(g, new Path2D("M0 -24 L168 -29 L168 28 L0 25Z"), "#020417");
    g.restore();
    g.save();
    g.rotate(armAngle);
    arm(g, -50);
    g.restore();
    hub(g, -75);
    oval(g, x - 4, y + 5, 26, 26, INK, GILT, 4);
    oval(g, x - 10, y + 11, 32, 32, gold(g, x - 35, y - 17, x + 26, y + 40), INK, 3);
    jewel(g, x - 11, y + 11, 28, ["#7d0624", "#ed1834", "#ff9865"]);
  };
}
