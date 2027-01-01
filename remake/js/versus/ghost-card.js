// ゴースト挑戦状のカード画像（1080×1080）。受諾画面のポスターと同じ意匠で、
// 顔・名前・ひとことを替えるたびに描き直す。配合は載せない（公開設定と無関係に伏せる）。
import { loadImage } from "../core/share-image.js";
import { duelFaceUrl } from "./duel-face.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { cardPortrait } from "./ghost-portraits.js";

const W = 1080;
const INK = "#150c32";
const GOLD = "#ffdb5d";
const PINK = "#bf246b";

// 顔絵は選手選択の立ち絵を本命に、無ければ紹介絵、最後に顔アイコンへ倒す。
async function loadPortrait(icon, face) {
  const urls = [cardPortrait(icon, face), graphicIntro(icon, "vertical-poster")?.portrait, duelFaceUrl(icon)];
  for (const url of urls) {
    if (!url) continue;
    const image = await loadImage(url, { timeoutMs: 4000 }).catch(() => null);
    if (image) return image;
  }
  throw new Error("挑戦状の選手画像を読み込めませんでした");
}

export async function drawGhostCard({ name, icon, face, quote, headline, format }, isCurrent) {
  const [portrait, logo] = await Promise.all([
    loadPortrait(icon, face),
    loadImage("img/ui/versus/logo.svg", { timeoutMs: 4000 }).catch(() => null),
    Promise.race([
      document.fonts?.load('900 64px "Suien Gothic"', headline + quote + name + format).catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]),
  ]);
  // 連打中に読み込みが前後しても、破棄する札のために1080角の領域を確保しない。
  if (!isCurrent()) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const text = (s, x, y, size, color, align = "center", max = W - 80) => {
    let fitted = size;
    ctx.font = '900 ' + fitted + 'px "Suien Gothic", sans-serif';
    while (fitted > 28 && ctx.measureText(s).width > max) {
      fitted -= 4;
      ctx.font = '900 ' + fitted + 'px "Suien Gothic", sans-serif';
    }
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    return fitted;
  };
  const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  // 夜景の地に集中線。受諾ポスター（.vg-burst）の放射をそのまま写す。
  const ground = ctx.createLinearGradient(0, 0, 0, W);
  ground.addColorStop(0, "#53207b");
  ground.addColorStop(.55, "#2c145d");
  ground.addColorStop(1, INK);
  rect(0, 0, W, W, ground);
  ctx.save();
  ctx.translate(W / 2, 420);
  for (let i = 0; i < 36; i++) {
    ctx.rotate(Math.PI / 18);
    if (i % 2) continue;
    ctx.fillStyle = "rgba(255,242,220,.10)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 900, -.045, .045);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 網点
  ctx.fillStyle = "rgba(20,10,40,.35)";
  for (let y = 12; y < W; y += 26) for (let x = 12; x < W; x += 26) {
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  // 上の帯
  rect(0, 0, W, 92, "#170d34");
  rect(0, 92, W, 5, GOLD);
  if (logo) ctx.drawImage(logo, 48, 3, 157, 86);
  else text("水煙VS", 48, 66, 54, "#fff", "left", 300);
  text("ゴーストからの挑戦状", W - 48, 66, 50, GOLD, "right", 560);

  // 顔。頭が帯に被らないよう、上端を帯の下に置いて下端を見出しの裏へ逃がす。
  {
    // 全身絵は上半身を大きく。顔が主役になるよう上側だけを切り取る。
    const cropH = portrait.naturalHeight * .58;
    const height = 612;
    const width = Math.min(780, height * portrait.naturalWidth / cropH);
    const drawnH = width * cropH / portrait.naturalWidth;
    ctx.save();
    ctx.shadowColor = "rgba(255,243,196,.85)";
    ctx.shadowOffsetX = -6;
    ctx.shadowBlur = 0;
    ctx.drawImage(portrait, 0, 0, portrait.naturalWidth, cropH,
      W / 2 - width / 2, 100, width, drawnH);
    ctx.restore();
  }

  // 見出しは受諾ポスターと同じ傾き・黄文字・墨の縁取り。
  ctx.save();
  ctx.translate(W / 2, 700);
  ctx.rotate(-.07);
  ctx.lineJoin = "round";
  const line = (s, y, size, color) => {
    let fitted = size;
    ctx.font = '900 ' + fitted + 'px "Suien Title", "Suien Gothic", sans-serif';
    while (fitted > 40 && ctx.measureText(s).width > W - 90) {
      fitted -= 6;
      ctx.font = '900 ' + fitted + 'px "Suien Title", "Suien Gothic", sans-serif';
    }
    ctx.textAlign = "center";
    ctx.strokeStyle = "#100914";
    ctx.lineWidth = fitted * .22;
    ctx.strokeText(s, 0, y);
    ctx.fillStyle = color;
    ctx.fillText(s, 0, y);
  };
  const [first, second] = headline.split("を");
  line(first + "を", 0, 96, "#fff");
  line(second, 138, 150, "#ffe26b");
  ctx.restore();

  // 名前札とひとこと
  const plateY = 896;
  ctx.font = '900 52px "Suien Gothic", sans-serif';
  const nameWidth = Math.min(ctx.measureText(name).width + 72, W - 120);
  ctx.save();
  ctx.translate(W / 2, plateY);
  ctx.transform(1, 0, -.18, 1, 0, 0);
  rect(-nameWidth / 2, -46, nameWidth, 66, GOLD);
  ctx.restore();
  text(name, W / 2, plateY + 6, 52, INK, "center", W - 190);
  text(quote, W / 2, plateY + 86, 56, "#fff", "center", W - 90);

  // 下の帯。形式とタグだけ。挑戦URLは投稿文側が持つ。
  rect(0, W - 76, W, 76, "#170d34");
  rect(0, W - 81, W, 5, GOLD);
  text(format, 48, W - 24, 44, "#fff", "left", 520);
  text("#水煙VS", W - 48, W - 24, 48, GOLD, "right", 360);
  return canvas;
}
