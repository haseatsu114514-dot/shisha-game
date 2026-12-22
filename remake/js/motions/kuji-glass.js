// 八角のガラガラ。軸が原点で、対辺410の内側は玉の物理計算と共通。
// 胴・台座・曲柄は別々に焼き、ガラスに映る光は回転させない。
import { createTumbler } from "./kuji-tumble.js";

const TAU = 2 * Math.PI;
const INK = "#151641", YELLOW = "#ffdc41", ORANGE = "#ff9632", LIGHT = "#fff8be";
// 店ごとのアクセント。発光部とその影、ガラスの奥の色。
const COLORS = {
  walnut: ["#42dfee", "#228bbf", "#4439c6"],
  steel: ["#7ebaff", "#405bea", "#18439e"],
  brass: ["#ff698f", "#c82769", "#792847"],
  marble: ["#a4ffdc", "#259e92", "#12628f"],
  lacquer: ["#e094ff", "#8a3be6", "#532594"],
};

function paint(g, path, fill, stroke, width = 1) {
  if (typeof path === "string") path = new Path2D(path);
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
function star(g, x, y, r, fill) {
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  paint(g, "M0 -1 Q.15 -.15 1 0 Q.15 .15 0 1 Q-.15 .15 -1 0 Q-.15 -.15 0 -1", fill);
  g.restore();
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
  g.lineCap = "round";
  draw(g);
  return (ctx, y = 0) => ctx.drawImage(canvas, -w / 2, y);
}

function pedestal(g, [neon, shade]) {
  // 低い台座の前面は、賞玉へ視線が集まるよう内向きの矢印にする。
  paint(g, "M-306 375 L-306 407 Q0 449 306 407 L306 375Z", "#29236c", INK, 9);
  paint(g, "M-276 340 Q0 322 276 340 L306 375 Q0 413 -306 375Z", YELLOW, INK, 8);
  paint(g, "M-274 347 Q0 327 274 347 L291 369 Q0 397 -291 369Z", ORANGE);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    for (const x of [169, 204, 239]) {
      g.save();
      g.translate(x, 414 - x * .065);
      paint(g, "M15 -9 L0 0 L15 7 H-2 L-17 0 L-2 -9Z", x === 169 ? LIGHT : neon);
      g.restore();
    }
    // 斜めの脚とブーツ。回転中も上端は胴の後ろに隠れる。
    paint(g, "M73 95 H159 L258 345 H182Z", YELLOW, INK, 9);
    paint(g, "M144 131 L178 157 L242 334 H212Z", ORANGE);
    paint(g, "M110 138 L143 154 L220 337 H196Z", INK);
    paint(g, "M153 220 L194 316", null, neon, 7);
    paint(g, "M184 319 H257 L276 352 L176 361Z", shade, INK, 7);
    paint(g, "M190 325 H251 L258 335 L187 340Z", neon);
    g.restore();
  }
  // 賞玉の受け皿。底の高さは y=370。
  paint(g, "M-146 354 Q-127 417 0 418 Q127 417 146 354Z", shade, INK, 8);
  paint(g, "M-131 366 Q-81 423 81 392 L127 360Z", neon);
  oval(g, 0, 353, 149, 24, LIGHT, INK, 7);
  oval(g, 0, 353, 135, 17, INK);
  oval(g, 0, 360, 104, 8, shade);
  oval(g, 0, 398, 25, 23, INK);
  star(g, 0, 398, 19, YELLOW);
}

function rim(g, [neon, shade]) {
  g.translate(0, 290);
  // 手前と奥の八角形をずらして厚みをつけ、各面を塗り分ける。
  g.save();
  g.translate(8, 13);
  paint(g, octagon(244), null, INK, 24);
  paint(g, octagon(250), null, shade, 6);
  g.restore();
  paint(g, octagon(230), null, INK, 56);
  paint(g, octagon(233), null, ORANGE, 35);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate(i * TAU / 8);
    const sun = i === 0 || i >= 6;
    const dim = i >= 2 && i <= 4;
    paint(g, "M-104 -249 H104 L90 -217 H-90Z", dim ? "#ffad33" : YELLOW);
    paint(g, "M-104 -249 H104 L100 -242 H-100Z", sun ? LIGHT : dim ? "#f77636" : "#ffec86");
    paint(g, "M-90 -217 H90 L94 -224 H-94Z", dim ? YELLOW : ORANGE);
    if (i !== 4) {
      paint(g, "M-43 -233 H43", null, INK, 15);
      paint(g, "M-39 -233 H39", null, neon, 6);
      for (const x of [-62, 62]) oval(g, x, -233, 4, 4, INK);
    }
    g.restore();
  }
  // 面の境目をまたぐ留め具は、全ての面を塗った後で描く。
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i + .5) * TAU / 8);
    oval(g, 0, -252, 13, 13, LIGHT, INK, 5);
    paint(g, "M-5 -247 L5 -257", null, INK, 5);
    g.restore();
  }
  paint(g, octagon(209), null, neon, 5);
  // 胴とともに回って、毎回真下で受け皿と合う出口。
  paint(g, "M-53 205 H53 L49 258 Q0 288 -49 258Z", shade, INK, 7);
  oval(g, 0, 251, 44, 19, INK, neon, 5);
}

function glass(g) {
  g.translate(0, 230);
  // 色面を重ねて、玉が動いても窓の位置は変えない。
  paint(g, "M-225 27 L-23 -223 H52 L-225 114Z M-220 144 L79 -224 H97 L-220 168Z", "#acffff38");
  paint(g, "M-171 -89 L-83 -177 H-39", null, "#dbfaff", 10);
  paint(g, "M103 188 L202 81 V-60 Q201 105 69 186Z", "#56ffff66");
  star(g, -123, -75, 18, "#ffffffdd");
  star(g, -104, -92, 7, "#ffffffdd");
}

function crank(g) {
  g.translate(0, 50);
  paint(g, "M0 -29 L153 -22 V22 L0 29Z", ORANGE, INK, 8);
  paint(g, "M12 -24 L149 -18 V10 L12 14Z", YELLOW);
  paint(g, "M45 -22 L147 -17 V-11 L45 -14Z", LIGHT);
  paint(g, "M75 -5 l-5 11 M90 -5 l-5 11 M105 -5 l-5 11", null, INK, 6);
  oval(g, 152, 0, 28, 28, LIGHT, INK, 6);
}
function grip(g) {
  g.translate(0, 50);
  oval(g, 0, 0, 35, 35, "#cc2352", INK, 8);
  oval(g, -4, -7, 29, 26, "#ff4576");
  paint(g, "M-24 -12 Q-18 -24 -7 -24", null, "#fff8da", 8);
  oval(g, 4, -23, 3, 3, "#fff");
  paint(g, "M8 26 Q18 24 25 11", null, "#ffad87", 4);
}

export function createGlass(look) {
  const palette = COLORS[look];
  const [neon, , blue] = palette;
  const tumble = createTumbler();
  const foot = plate(650, 440, g => pedestal(g, palette));
  const frame = plate(580, 580, g => rim(g, palette));
  const pane = plate(460, 460, g => {
    const depth = g.createRadialGradient(25, 275, 40, 0, 230, 215);
    depth.addColorStop(0, blue);
    depth.addColorStop(1, "#1b1951");
    g.fillStyle = depth;
    g.fillRect(-230, 0, 460, 460);
  });
  const reflection = plate(460, 460, glass);
  const arm = plate(410, 100, crank);
  const handle = plate(100, 100, grip);
  const hub = plate(150, 150, g => {
    g.translate(0, 75);
    oval(g, 0, 5, 55, 55, INK, INK, 7);
    oval(g, 0, 0, 53, 53, neon, INK, 7);
    oval(g, 0, 0, 41, 41, INK);
    star(g, 0, 0, 36, YELLOW);
    star(g, 0, 0, 17, "#fff");
  });
  return (g, angle, dt, gate) => {
    foot(g);
    g.save();
    g.rotate(angle);
    g.clip(inside);
    g.rotate(-angle);
    pane(g, -230);
    tumble(g, angle, dt);
    reflection(g, -230);
    g.restore();
    g.save();
    g.rotate(angle);
    frame(g, -290);
    g.translate(0, -gate * 26);
    const flap = new Path2D();
    flap.roundRect(-40, 201, 80, 38, 8);
    paint(g, flap, YELLOW, INK, 6);
    paint(g, "M-19 211 L0 219 L19 211 V221 L0 231 L-19 221Z", INK);
    g.restore();
    const armAngle = angle - 0.52;
    const x = Math.cos(armAngle) * 152,
      y = Math.sin(armAngle) * 152;
    g.save();
    g.translate(0, 11);
    g.rotate(armAngle);
    paint(g, "M0 -24 L148 -24 V22 L0 25Z", "#07042588");
    g.restore();
    g.save();
    g.rotate(armAngle);
    arm(g, -50);
    g.restore();
    hub(g, -75);
    g.save();
    g.translate(x - 7, y + 6);
    handle(g, -50);
    g.restore();
  };
}
