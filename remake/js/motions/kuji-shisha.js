// ガラガラの左右に、提供時と同じ大会台・シリコンボウル・ロートスを組む。
// 台は演出専用。装備や抽選順には触れず、回転と同じ時計で水と煙を動かす。
import { rigProjection, servedArt } from "../craft/served-art.js";

const { width, center, size } = rigProjection("pro");
const ready = image => image.complete && image.naturalWidth;
let parts;
export function warmKujiShisha() {
  if (!parts || parts.some(image => image.complete && !image.naturalWidth)) {
    parts = ["served_pro", "silicone_bowl", "lotos_hagal"].map(key => {
      const image = new Image();
      image.decoding = "async";
      image.src = servedArt(key);
      return image;
    });
  }
  return parts;
}

// ボトルの底から上がる泡。大きな泡ほど早く水面で弾ける。
function bubbles(g, t, power) {
  g.save();
  g.globalAlpha *= power;
  g.fillStyle = "#42cfea82";
  g.strokeStyle = "#cbffff";
  g.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const radius = 5 + (i % 5) * 2.2;
    const k = (t / (735 - radius * 29) + i * .618) % 1;
    const x = (i % 2 ? -1 : 1) * (12 + k * (22 + i * 2)) + 7 * Math.sin(i + 9 * k);
    const y = 866 - 94 * k;
    const r = radius * Math.sin(Math.PI * k) ** .4;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}

// 排気弁から吹き出した煙がガラス胴に沿って上がる。逆側の台は左右反転。
function plume(g, t, power, color) {
  g.save();
  g.translate(-44, 492);
  // 揺れる筋に沿って煙のかたまりを上へ送り、広がるにつれて透かす。
  const alpha = g.globalAlpha * power;
  const cloud = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  cloud.addColorStop(0, "#ffffff");
  cloud.addColorStop(.5, color + "96");
  cloud.addColorStop(1, color + "00");
  g.fillStyle = cloud;
  for (let i = 0; i < 18; i++) {
    const k = (t / 1260 + i / 18) % 1;
    const x = -265 * Math.sqrt(k) - 65 * Math.sin(k * 9 - t * .004) * Math.sin(k * Math.PI);
    const radius = 46 + 144 * k + 24 * Math.sin(3 * i);
    g.save();
    g.translate(x, -735 * k);
    g.scale(radius, radius * .83);
    g.globalAlpha = alpha * .55 * Math.sin(k * Math.PI);
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  g.globalCompositeOperation = "lighter";
  const ink = g.createLinearGradient(0, 0, 0, -750);
  ink.addColorStop(0, "#ffffff");
  ink.addColorStop(.36, color);
  ink.addColorStop(1, color + "00");
  g.strokeStyle = ink;
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = t * .005 + i * .22;
    const x = 54 * Math.sin(a), y = 66 * Math.cos(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-55, -130, -290 + x, -90, -138 + x, -296);
    g.bezierCurveTo(-33 + y, -456, -235 + x, -523, -364 + y, -768);
    g.globalAlpha = alpha * (i ? .105 : .53);
    g.lineWidth = 5 + i * i * 1.5;
    g.stroke();
  }
  g.restore();
}

export function drawShisha(g, images, t, power, color, calm) {
  if (!images.every(ready)) return;
  const [rig, bowl, lid] = images;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(224 * side, 404);
    g.scale(side * .415, .415);
    g.translate(0, -976);
    g.fillStyle = "#01051999";
    g.beginPath();
    g.ellipse(0, 935, 155, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.drawImage(rig, -width / 2, 0, width, 1000);
    g.drawImage(bowl, -size / 2, center - size / 2, size, size);
    g.drawImage(lid, -size / 2, center - size / 2, size, size);
    // 吸い始めにヒーマネの隙間が赤くなり、排気弁から煙が立つ。
    if (!calm && power > 0) {
      const ember = g.createRadialGradient(0, 59, 0, 0, 59, 97);
      ember.addColorStop(0, "#fff3bc");
      ember.addColorStop(.33, "#ff692d");
      ember.addColorStop(1, "#f22a0000");
      g.save();
      g.globalAlpha = power * .86;
      g.globalCompositeOperation = "lighter";
      g.fillStyle = ember;
      g.fillRect(-97, -38, 194, 194);
      g.restore();
      bubbles(g, t, power);
      plume(g, t + side * 100, power, color);
    }
    g.restore();
  }
}
