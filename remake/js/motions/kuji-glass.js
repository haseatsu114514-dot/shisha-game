// 八角胴の対辺410は玉の物理計算と共通。木枠・金具と曲柄だけを回し、
// ガラスの映り込み・握り玉のハイライト・脚は光源に対して固定する。
import { createTumbler } from "./kuji-tumble.js";

const TAU = Math.PI * 2;
const EDGE = "#24111a", LIGHT = "#fff2bf";
const BRASS = ["#915026", "#ffda86", "#fff9d2", "#dda053", "#83401a", "#f7c165", "#ffedb7"];
// 店ごとの木地、七宝、反射色。
const FINISH = {
  walnut: ["#612f20", "#b96637", "#13645c", "#6afadf"],
  steel: ["#263756", "#93b2c9", "#253d80", "#7ce5ff"],
  brass: ["#521328", "#bd543a", "#095469", "#55fff5"],
  marble: ["#94735a", "#fff6d8", "#027672", "#afffe1"],
  lacquer: ["#0f0b26", "#443162", "#462070", "#ebaaff"],
};
function band(g, x, y, endX, endY, colors = BRASS) {
  const grad = g.createLinearGradient(x, y, endX, endY);
  colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
  return grad;
}
function shape(g, path, fill, stroke, size = 1) {
  if (typeof path === "string") path = new Path2D(path);
  if (fill) { g.fillStyle = fill; g.fill(path); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = size; g.stroke(path); }
}
function oval(g, x, y, rx, ry, ...inks) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, 0, 0, TAU);
  shape(g, path, ...inks);
}
function octagon(r) {
  const p = new Path2D(), radius = r / Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const t = TAU * (i + .5) / 8;
    p.lineTo(radius * Math.cos(t), radius * Math.sin(t));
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
  g.translate(w / 2, h / 2);
  g.lineJoin = g.lineCap = "round";
  draw(g);
  return ctx => ctx.drawImage(canvas, -w / 2, -h / 2);
}
function jewel(g, x, y, r, light, dark) {
  const stone = g.createRadialGradient(x - r * .3, y - r * .48, 0, x, y, r);
  [LIGHT, light, dark, "#0b091b", light].forEach((c, i) => stone.addColorStop([0, .35, .75, .9, 1][i], c));
  oval(g, x, y, r, r, stone, EDGE, 2);
  oval(g, x - .32*r, y - .45*r, .22*r, .12*r, "#fff");
}
function pedestal(g, [dark, wood, enamel, gem]) {
  const metal = band(g, -276, 0, 277, 0);
  // 前框、二本の支柱、トレーを重ねる。脚の先端は回転する胴の裏に隠す。
  shape(g, "M-299 367L-285 421H285L299 367Z", metal, EDGE, 6);
  shape(g, "M-293 373L-285 408H285L293 373Z", band(g, 0, 373, 0, 409, [dark, wood, dark, EDGE]));
  shape(g, "M-304 369L-261 327H261L304 369Z", band(g, 0, 329, 0, 370, [EDGE, wood, dark]), metal, 7);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    shape(g, "M76 106H151L254 343H178Z", band(g, 142, 247, 208, 218, [EDGE, dark, wood, dark, EDGE]), EDGE, 6);
    shape(g, "M95 135L187 339H242L149 135Z", null, metal, 5);
    shape(g, "M166 287L183 266L213 292L203 317Z", metal, EDGE, 2);
    shape(g, "M177 286L185 276L204 293L199 305Z", enamel);
    jewel(g, 191, 290, 7, gem, enamel);
    shape(g, "M175 323H254L270 353H170Z", band(g, 170, 0, 270, 0), EDGE, 4);
    shape(g, "M180 333H254L259 345H178Z", enamel);
    for (const x of [164, 205, 246]) {
      shape(g, 'M' + (x - 15) + ' 391l15 -9 15 9 -15 9Z', enamel, metal, 2);
      oval(g, x, 391, 3, 3, gem);
    }
    g.restore();
  }
  shape(g, "M-139 353Q-116 416 0 415Q116 416 139 353Z", band(g, -136, 0, 136, 0), EDGE, 5);
  shape(g, "M-117 370Q0 393 117 370Q61 432 -90 391Z", enamel);
  oval(g, 0, 354, 141, 26, metal, EDGE, 4);
  oval(g, 0, 354, 129, 19, band(g, 0, 335, 0, 375, ["#120b21", "#32192b", "#c17944"]), LIGHT, 2);
  oval(g, 0, 393, 22, 18, metal, EDGE, 3);
  jewel(g, 0, 393, 12, gem, enamel);
}
function rim(g, [dark, wood, enamel, gem]) {
  const gold = band(g, -180, -235, 166, 260);
  shape(g, octagon(231), null, EDGE, 58);
  shape(g, octagon(231), null, gold, 53);
  shape(g, octagon(232), null, band(g, 90, -242, -116, 242, [wood, dark, wood, dark, wood, dark]), 36);
  for (const r of [208, 218, 245, 255]) shape(g, octagon(r), null, r === 218 || r === 245 ? "#efbf72" : EDGE, 2);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate(i * TAU / 8);
    const trim = band(g, -95, 0, 101, 0);
    if (i !== 4) {
      shape(g, "M-82 -232Q-61 -251 -34 -232H34Q61 -251 82 -232Q61 -213 34 -232H-34Q-61 -213 -82 -232Z", dark, trim, 2);
      shape(g, "M-47 -232L-12 -238L0 -247L12 -238L47 -232L12 -226L0 -217L-12 -226Z", trim, EDGE, 2);
      shape(g, "M-23 -232L0 -242L23 -232L0 -222Z", enamel);
      jewel(g, 0, -232, 7, gem, enamel);
      for (const x of [-61, 61]) oval(g, x, -232, 4, 4, LIGHT);
    }
    g.rotate(TAU / 16);
    shape(g, "M-27 -269L0 -281L27 -269L16 -252L23 -234L0 -219L-23 -234L-16 -252Z", band(g, -24, 0, 24, 0), EDGE, 3);
    oval(g, 0, -251, 14, 14, dark, LIGHT, 1.8);
    oval(g, 0, -251, 9, 9, trim, "#ce9141", 2);
    shape(g, "M-4 -247L4 -255", null, EDGE, 3);
    g.restore();
  }
  // 筐体の真下で止まる排出口。下の縁まで、持ち上がるシャッターと同じ真鍮にする。
  shape(g, "M-56 203H56L50 258Q0 294 -50 258Z", band(g, -55, 0, 55, 0), EDGE, 4);
  oval(g, 0, 251, 43, 18, "#100a1b", "#814523", 5);
}
function glass(g) {
  const glass = g.createRadialGradient(0, 0, 100, 0, 0, 222);
  glass.addColorStop(0, "#031e3a00");
  glass.addColorStop(.87, "#0a0d2780");
  glass.addColorStop(1, "#6be9ffbb");
  g.fillStyle = glass;
  g.fillRect(-225, -225, 450, 450);
  shape(g, "M-225 33L-32 -226H54L-225 135Z M-220 144L79 -224H97L-220 168Z", "#afefff21");
  shape(g, "M-185 -76Q-109 -202 23 -186", null, "#e2fffeac", 5);
  shape(g, "M85 184Q167 142 187 44", null, "#ffecd581", 3);
  shape(g, "M-166 -69Q-124 -86 -96 -150Q-165 -127 -166 -69", "#fff9");
}
function crank(g) {
  shape(g, "M0 -32L150 -18V18L0 32Z", band(g, 0, -29, 0, 29), EDGE, 5);
  shape(g, "M24 -21L145 -11V11L24 21Z", band(g, 0, -19, 0, 19, [...BRASS].reverse()), "#822f15", 2);
  shape(g, "M51 0L83 -11L119 0L83 11Z", "#591f1b", LIGHT, 2);
  shape(g, "M70 0L83 -6L105 0L83 6Z", "#f6c464");
  oval(g, 152, 0, 36, 36, band(g, 142, -34, 180, 34), EDGE, 4);
}

export function createGlass(look) {
  const palette = FINISH[look], [, , enamel, gem] = palette;
  const tumble = createTumbler();
  const foot = plate(640, 336, g => { g.translate(0, -266); pedestal(g, palette); });
  // 影の厚みは画面の下方向で固定し、回転中にも側面を見せる。
  const edge = plate(580, 580, g => {
    shape(g, octagon(239), null, EDGE, 43);
    shape(g, octagon(239), null, band(g, -242, -96, 239, 96, [EDGE, palette[0], EDGE, palette[1], EDGE]), 36);
    shape(g, octagon(254), null, "#d08d51", 2);
  });
  const frame = plate(580, 580, g => rim(g, palette));
  const pane = plate(460, 460, g => {
    const depth = g.createRadialGradient(20, 87, 36, 0, 0, 212);
    depth.addColorStop(0, enamel);
    depth.addColorStop(.83, "#101a36");
    depth.addColorStop(1, "#040617");
    g.fillStyle = depth;
    g.fillRect(-230, -230, 460, 460);
    for (const r of [128, 136, 188]) oval(g, 0, 0, r, r, null, "#edc27c6b", 2);
    for (let i = 0; i < 32; i++) {
      g.rotate(TAU / 32);
      shape(g, "M0 -141V-180", null, "#a2fcff20", 2);
      oval(g, 0, -177, i % 4 ? 2 : 4, i % 4 ? 2 : 4, "#ffdb9faf");
    }
  });
  const reflection = plate(460, 460, glass);
  const arm = plate(410, 100, crank);
  const handle = plate(100, 100, g => {
    oval(g, 0, 0, 44, 44, band(g, -20, -44, 28, 38), EDGE, 4);
    jewel(g, 0, 0, 38, "#fc3547", "#9d0327");
    shape(g, "M-24 -11Q-20 -22 -10 -25", null, "#fff", 5);
    shape(g, "M2 30Q22 28 30 3", null, "#ffad60", 3);
  });
  const hub = plate(150, 150, g => {
    const metal = band(g, -28, -59, 22, 59);
    oval(g, 0, 0, 58, 58, metal, EDGE, 4);
    oval(g, 0, 0, 48, 48, "#15142b", EDGE, 3);
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8);
      shape(g, "M-14 -27L0 -51L14 -27Z", metal);
      shape(g, "M-10 -28L0 -45V-28Z", LIGHT);
    }
    oval(g, 0, 0, 33, 33, metal, EDGE, 3);
    jewel(g, 0, 0, 26, gem, enamel);
  });
  const shutter = plate(94, 48, g => {
    shape(g, "M-42 -20H42V9L0 20L-42 9Z", band(g, -42, 0, 42, 0), EDGE, 3);
    shape(g, "M-22 -11L0 -2L22 -11V-1L0 10L-22 -1Z", enamel);
  });
  return (g, angle, dt, gate) => {
    g.save();
    g.translate(0, 266);
    foot(g);
    g.translate(0, -251);
    g.rotate(angle);
    edge(g);
    g.restore();
    g.save();
    g.rotate(angle);
    g.clip(inside);
    g.rotate(-angle);
    pane(g);
    tumble(g, angle, dt);
    reflection(g);
    g.restore();
    g.save();
    g.rotate(angle);
    frame(g);
    g.translate(0, 220 - gate * 26);
    shutter(g);
    g.restore();
    const armAngle = angle - .52;
    g.save();
    g.rotate(armAngle);
    arm(g);
    g.restore();
    hub(g);
    g.save();
    g.translate(Math.cos(armAngle) * 152 - 5, Math.sin(armAngle) * 152 - 6);
    handle(g);
    g.restore();
  };
}
