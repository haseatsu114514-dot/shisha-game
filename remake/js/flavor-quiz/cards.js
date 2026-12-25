// 通販サイトの写真を含めず、ショップの植物画と診断用の原画から投稿用の一枚を作る。
import { loadImage } from "../core/share-image.js";

function star(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * .1, y, x + r * .74, y);
  ctx.quadraticCurveTo(x, y + r * .1, x, y + r);
  ctx.quadraticCurveTo(x - r * .1, y, x - r * .74, y);
  ctx.quadraticCurveTo(x, y - r * .1, x, y - r);
  ctx.fill();
}

// 追加原画は4列×4行。紅茶の持ち手まで入る余白で区切る。
function ingredientBox(index) {
  const x = [0, 325, 627, 940, 1254];
  const y = [0, 315, 627, 940, 1254];
  const col = index % 4;
  const row = Math.floor(index / 4);
  return [x[col], y[row], x[col + 1] - x[col], y[row + 1] - y[row]];
}

// ミックス診断の組み合わせ表示でも同じ植物画を使う。
export function ingredientSprite(flavor) {
  return flavor.crop
    ? { src: "img/shop/flavors.webp", box: flavor.crop, width: 1774 }
    : { src: "img/ui/flavor-quiz/ingredients.webp", box: ingredientBox(flavor.tile), width: 1254 };
}

export async function drawIngredient(ctx, flavor) {
  const { src, box } = ingredientSprite(flavor);
  const [image] = await Promise.all([
    loadImage(src),
    document.fonts.load('700 32px "Oracle Mincho"', flavor.name),
    document.fonts.ready,
  ]);
  const glow = ctx.createRadialGradient(180, 163, 5, 180, 163, 192);
  glow.addColorStop(0, flavor.color + "cc");
  glow.addColorStop(1, flavor.color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(-12, -30, 384, 384);
  ctx.save();
  ctx.translate(180, 162);
  ctx.lineWidth = .6;
  ctx.strokeStyle = "#ffefb986";
  ctx.beginPath();
  ctx.arc(0, 0, 97, 0, Math.PI * 2);
  for (let i = 0; i < 96; i++) {
    ctx.rotate(Math.PI / 48);
    ctx.moveTo(0, 54);
    ctx.lineTo(0, i % 4 ? 91 : 104);
  }
  ctx.stroke();
  ctx.restore();

  const [, , w, h] = box;
  const scale = Math.min(208 / w, 190 / h);
  ctx.save();
  ctx.shadowColor = "#0a071baa";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 15;
  ctx.drawImage(image, ...box, 180 - w * scale / 2, 162 - h * scale / 2, w * scale, h * scale);
  ctx.restore();
}

export async function resultImage(flavor, pace) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  ctx.scale(3, 3);
  ctx.fillStyle = "#091220";
  ctx.fillRect(0, 0, 360, 450);
  await drawIngredient(ctx, flavor);
  const gold = "#f6db9d";
  ctx.strokeStyle = "#f6db9d99";
  ctx.strokeRect(10, 10, 340, 430);
  ctx.stroke(new Path2D("M32 16H328Q328 32 344 32V418Q328 418 328 434H32Q32 418 16 418V32Q32 32 32 16Z"));
  ctx.fillStyle = gold;
  for (const x of [21, 339]) for (const y of [21, 429]) star(ctx, x, y, 7);
  for (const x of [59, 301]) {
    star(ctx, x, 87, 10);
    star(ctx, x, 246, 6);
    star(ctx, x, 160, 4);
  }
  ctx.textAlign = "center";
  const line = (text, y, font, color) => {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(text, 180, y, 306);
  };
  line("あなたをシーシャフレーバーに例えるなら", 47, '700 14px "Suien Gothic", sans-serif', gold);
  line(flavor.english, 284, "italic 18px Georgia, serif", gold);
  line(flavor.name, 322, '700 32px "Oracle Mincho", serif', "#fff3d8");
  line(flavor.title, 351, '700 16px "Suien Gothic", sans-serif', flavor.color);
  line(flavor.quip, 379, '700 13px "Suien Gothic", sans-serif', "#fff3d8");
  line(pace + "  ✦  #シーシャフレーバー診断  #水煙前線", 414, '700 12px "Suien Gothic", sans-serif', gold);
  return canvas;
}
