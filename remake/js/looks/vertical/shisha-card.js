// マイシーシャのコーデカード。座標は保存する 1080×1350 の原画に合わせる。
import { TOOL_SKINS } from "../../core/tool-skins.js";

// 見本と同じ台・ホース・トング・マウスピースを揃えると、そのコーデ名と配色を提案する。
// 装備やくじのシリーズ判定には使わない。番号は撮影時に変更できる。
const looks = [
  ["shitsuya", "koei", "ruby", "bond_tsumugi_a", "黒焔", ["#271f26", "#d83241", "#d19973"]],
  ["peach", "peach", "peach", "papillon", "花霞", ["#f794b4", "#f6d39e", "#b35359"]],
  ["gold", "koei", "gold", "eclipse", "金環", ["#efad53", "#28617a", "#22212a"], "mica"],
  ["azure", "ruby", "ruby", "bond_samechan_a", "サメ王", ["#70b0fc", "#f54962", "#ffd784"]],
  ["steel", "koei", "azure", "snowbloom", "氷点", ["#a1dffa", "#2965a4", "#282f3c"]],
  ["shell", "mint", "peach", "bond_ageha_a", "グミ増し", ["#fa7298", "#3bd8af", "#b092ff"]],
  ["cyan", "koei", "cyan", "peacock", "翡翠", ["#38d7c4", "#14434d", "#f8c774"], "verdigris"],
  ["lilac", "lilac", "lilac", "mirage", "月影", ["#dbbafa", "#9261cf", "#d6dfed"]],
];
const finishes = {
  mica: "#d5b587", steel: "#cae2ef", walnut: "#a76640", verdigris: "#40948b",
  shell: "#f4a8cd", copper: "#dc7336", gilt: "#ccb1d7", shitsuya: "#443e51",
};

export function cardStyle(rig, hose, tongs, tip) {
  // 台の仕上げは外観にひもづく素材、シリーズは共通の色IDで照合する。
  const finish = rig.finish === true ? rig.backdrop.material : rig.id;
  const index = looks.findIndex(([r, h, t, m]) =>
    r === finish && h === hose?.id && t === tongs?.id && m === tip?.id);
  if (index >= 0) {
    const [, , , , title, colors, backdrop] = looks[index];
    return { title, number: String(index + 1).padStart(2, "0"), colors, backdrop };
  }
  const metal = rig.base ?? TOOL_SKINS[rig.id]?.base ?? finishes[finish] ?? rig.backdrop.accent;
  const tube = hose?.base ?? "#29282e";
  const jaws = tongs?.base ?? "#c7cbd4";
  return {
    title: rig.name, number: "01",
    colors: [
      metal,
      hose && metal === tube ? hose.light : tube,
      tongs && (jaws === metal || jaws === tube) ? tongs.dark : jaws,
    ],
  };
}

// 文字の色は装備に依存させず、選んだ紙・布・金属の明るさで切り替える。
const inks = {
  lacquer: ["#fff7f1", "#ffb99c"], paper: ["#6f263f", "#a04555"],
  mica: ["#fff5df", "#ffd284"], indigo: ["#fffaf2", "#bce6ff"],
  steel: ["#102f49", "#244162"], shell: ["#72254e", "#883554"],
  verdigris: ["#fff9eb", "#ffdb9a"], silk: ["#fff8fd", "#ffdda2"],
};
const serif = '"Noto Serif CJK JP", "Hiragino Mincho ProN", "Yu Mincho", "Suien Name", serif';
const sans = 'Arial, "Liberation Sans", sans-serif';
const gothic = '"Suien Gothic", "Noto Sans CJK JP", sans-serif';
export const TIP_WINDOW = { x: 217, y: 674, radius: 148 };

export function cardFonts(title, name) {
  return Promise.all([
    document.fonts?.load('700 100px ' + serif, title),
    document.fonts?.load('700 40px ' + gothic, name),
  ]).catch(() => {}); // 端末の代替書体でも撮影できる。
}

function lettering(ctx, text, x, y, width, font, ink, spacing = 0) {
  ctx.font = font;
  ctx.fillStyle = ink;
  ctx.letterSpacing = spacing + "px";
  ctx.fillText(text, x, y, width);
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
}

function palette(ctx, colors, accent) {
  ctx.save();
  ctx.translate(TIP_WINDOW.x, 361);
  ctx.fillStyle = accent;
  ctx.fillRect(-119, -1, 42, 2);
  ctx.fillRect(77, -1, 42, 2);
  ctx.strokeStyle = "#ffffff99";
  ctx.lineWidth = 1.5;
  colors.forEach((color, i) => {
    circle(ctx, (i - 1) * 42, 0, 13);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

// 卓上の小物は台と同じ縮尺。左の小窓だけを拡大する。
function closeUp(ctx, sample, isTip, accent) {
  const { x, y, radius } = TIP_WINDOW;
  ctx.save();
  ctx.translate(x, y);
  circle(ctx, 0, 0, radius - 1);
  ctx.strokeStyle = accent + "a6";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -172);
  ctx.bezierCurveTo(2, -154, 5, -151, 22, -148);
  ctx.bezierCurveTo(5, -145, 2, -142, 0, -124);
  ctx.bezierCurveTo(-2, -142, -5, -145, -22, -148);
  ctx.bezierCurveTo(-5, -151, -2, -154, 0, -172);
  ctx.fill();
  circle(ctx, 0, 0, radius - 11);
  const glow = ctx.createRadialGradient(-27, -52, 0, -27, -52, 220);
  glow.addColorStop(0, "#fffcf0e0");
  glow.addColorStop(.83, "#f7f8ff40");
  glow.addColorStop(1, "#ffffff55");
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = "#ffffffaa";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.shadowColor = "#10081f55";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 10;
  if (isTip) {
    ctx.drawImage(sample, -87, -150, 174, 174 * sample.height / sample.width);
  } else {
    ctx.rotate(-Math.PI / 5);
    ctx.drawImage(sample, -134, -48, 268, 96);
  }
  ctx.restore();
}

function brand(ctx, logo, light, ink) {
  if (!logo) {
    lettering(ctx, "水煙前線", 917, 116, 211, "700 50px " + serif, ink);
    return;
  }
  // source-in はロゴだけに適用し、背景の透過や色を変えない。
  const stamp = document.createElement("canvas");
  stamp.width = 211;
  stamp.height = Math.round(211 * logo.height / logo.width);
  const g = stamp.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(logo, 0, 0, stamp.width, stamp.height);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = light ? "#000000cf" : "#ffffff";
  g.fillRect(0, 0, stamp.width, stamp.height);
  ctx.drawImage(stamp, 811, 59);
}

export function drawCard(ctx, { logo, sample }, kit, theme, design) {
  const { title, number, colors } = design;
  const { light } = theme;
  const [ink, accent] = inks[theme.material] ?? (light ? ["#312538", "#5d3844"] : ["#fffaf8", theme.accent]);
  ctx.save();
  ctx.translate(light ? 120 : 140, light ? 370 : 365);
  ctx.scale(light ? 435 : 490, light ? 846 : 835);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, .95);
  shade.addColorStop(0, light ? "#fff9ed8c" : "#0908167d");
  shade.addColorStop(1, "transparent");
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  palette(ctx, colors, accent);
  closeUp(ctx, sample, !!kit.mouthpiece, accent);
  ctx.save();
  ctx.textAlign = "center";
  if (!light) {
    ctx.shadowColor = "#0c09165e";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
  }
  brand(ctx, logo, light, ink);
  lettering(ctx, number, 98, 119, 85, 'italic 70px "Nimbus Roman", "Times New Roman", serif', ink);
  ctx.fillRect(155, 98, 47, 2);
  lettering(ctx, "MY SHISHA", 316, 110, 210, "600 27px " + sans, ink, 4.6);
  const length = Array.from(title).length;
  const size = length < 3 ? 100 : length === 3 ? 88 : 78;
  const spacing = length < 3 ? 9 : length === 3 ? 3 : 0;
  ctx.font = "700 " + size + "px " + serif;
  ctx.letterSpacing = spacing + "px";
  const fit = Math.min(1, 348 / ctx.measureText(title).width);
  lettering(ctx, title, 217, 256 + 36 * fit, 348, "700 " + size * fit + "px " + serif, ink, spacing);
  lettering(ctx, kit.mouthpiece ? "MOUTHPIECE" : "TONGS", 217, 875, 320, "700 23px " + sans, accent, 4.1);
  lettering(ctx, kit.sampleName, 217, 933, 352, "700 40px " + gothic, ink, 1.8);
  ctx.restore();
}
