// 縦の会話で、立ち絵の「体の中心」（頭〜胴の軸）を測る。
// 目録の ax は足元の重心で、髪や羽・小物が左右に出ると見た目の中心とずれる（2026-11-29 オーナー「やや左寄りに立ってるように見えるからセンタリングを」）。
// 不透明画素のうち、見える高さの 8〜32%（頭）と 32〜55%（胴）の帯で質量の中央値を取り、頭側を少し重く平均する。
// 箱の中心や全身の外接枠は使わない。測った値は画像ごとに覚え、横画面の足元 ax は変えない。
const cache = new WeakMap(); // img → { src, ax }

// 横の帯（y0〜y1行）の、不透明画素の質量の中央。
function median(data, w, y0, y1) {
  const mass = new Float64Array(w);
  let total = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a >= 24) { mass[x] += a; total += a; }
    }
  }
  if (total <= 0) return null;
  let acc = 0;
  for (let x = 0; x < w; x++) {
    acc += mass[x];
    if (acc >= total / 2) return (x + 0.5) / w;
  }
  return 0.5;
}

export function bodyAxisFromData(data, w, h) {
  let top = h, bot = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] >= 24) {
      if (y < top) top = y;
      if (y > bot) bot = y;
    }
  }
  if (bot <= top) return 0.5;
  const vis = bot - top + 1;
  const head = median(data, w, top + Math.floor(vis * 0.08), top + Math.floor(vis * 0.32));
  const torso = median(data, w, top + Math.floor(vis * 0.32), top + Math.floor(vis * 0.55));
  if (head != null && torso != null) return 0.55 * head + 0.45 * torso;
  return head ?? torso ?? 0.5;
}

function measure(img, fallback, axisOf) {
  if (!img?.naturalWidth) return fallback;
  const src = img.currentSrc || img.src || "";
  const hit = cache.get(img);
  if (hit && hit.src === src) return hit.ax;
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const ax = axisOf(ctx.getImageData(0, 0, w, h).data, w, h) ?? fallback;
    cache.set(img, { src, ax });
    return ax;
  } catch {
    return fallback;
  }
}

/** 読み込み済みの <img> から体の中心（画像幅に対する 0..1）を返す。取れなければ fallback（目録の ax）。 */
export const bodyAxis = (img, fallback = 0.5) => measure(img, fallback, bodyAxisFromData);

/**
 * 頭の中心。上体を傾けた絵や長い髪の絵は、体の中心で置くと顔が横へ外れる（水煙VS・2026-12-26 オーナー「センタリングできてないのいるかも」）。
 * 髪のてっぺんから目の少し下まで、肩や胸が入らない帯だけを見る。frame は manifest の faceFrames（原画 896×1200 での目の位置と顔の大きさ）。
 */
export const headAxis = (img, frame, fallback = 0.5) => frame ? measure(img, fallback, (data, w, h) => {
  const scale = h / 1200, end = Math.round((frame.eye[1] + frame.unit * .35) * scale);
  let start = 0;
  while (start < end && !data.subarray(start * w * 4, (start + 1) * w * 4).some((a, i) => i % 4 === 3 && a >= 24)) start++;
  return median(data, w, start + Math.round(frame.unit * .15 * scale), end);
}) : bodyAxis(img, fallback);
