// 水煙VSの会話で、立ち絵の顔を画面の真ん中に置くための、頭の中心。
// 上体を傾けた絵や長い髪の絵は、体の中心（looks/vertical/body-axis.js。本編はこちら）で置くと顔が横へ外れる
// （2026-12-26 オーナー「センタリングできてないのいるかも」）。
import { bodyAxis } from "../looks/vertical/body-axis.js";

/**
 * 読み込み済みの <img> の頭の中心（画像幅に対する 0..1）。髪のてっぺんから目の少し下まで、肩や胸が入らない帯で、不透明な画素の左右の釣り合う所。
 * frame は manifest の faceFrames（高さ1200の原画での、目の位置と顔の大きさ）。無い絵は体の中心を返す。
 */
export function headAxis(img, frame, fallback = 0.5) {
  if (!frame) return bodyAxis(img, fallback);
  const w = img.naturalWidth, scale = img.naturalHeight / 1200;
  const h = Math.round((frame.eye[1] + frame.unit * .35) * scale) + 1;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    const solid = pixel => data[pixel * 4 + 3] >= 24;
    let hair = 0;
    while (hair < w * h && !solid(hair)) hair++;
    const mass = new Float64Array(w);
    let total = 0;
    for (let i = (Math.floor(hair / w) + Math.round(frame.unit * .15 * scale)) * w; i < w * h; i++) {
      if (!solid(i)) continue;
      mass[i % w] += data[i * 4 + 3];
      total += data[i * 4 + 3];
    }
    if (!total) return fallback;
    let x = 0, left = mass[0];
    while (left < total / 2) left += mass[++x];
    return (x + .5) / w;
  } catch {
    return fallback;
  }
}
