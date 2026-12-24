// 3枚とも、顔・撃破順・タイム・配合は共通。絵柄を替えても画像を再取得しない。
import { el } from "../core/util.js";
import { formatFlavorCardGrams } from "../craft/flavor-card.js";
import { loadImage } from "../core/share-image.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { generatedFlavorArt } from "../daily/shop-product-art.js";
import { FINAL, RIVALS, FLAVORS, level } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { epithet } from "./epithet.js";

export const DESIGNS = [
  { name: "激闘", base: "#6032b5", type: "#fffef9", accent: "#ffe477", band: "#ff578a", paper: "#fffef9", ink: "#211236" },
  { name: "夜煙", base: "#211236", type: "#fff5ff", accent: "#ffafe2", band: "#6128ac", paper: "#2c1248", ink: "#fff5ff" },
  { name: "喫茶", base: "#ffedcd", type: "#40211f", accent: "#a3222c", band: "#552227", paper: "#ffedcd", ink: "#422322" },
];
const COLORS = { naru: "#ffda54", ageha: "#ff75af", minto: "#77ffb4", adam: "#fc5b51", dr_charcoal: "#81c8ff" };

// 最後の相手の顔は書き出し先に描かない。filter 非対応でも輪郭だけを合成する。
function silhouette(portrait) {
  const shadow = el("canvas", { width: 454, height: 454 });
  const ctx = shadow.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(portrait, 0, 0, 454, 454);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#190c2a";
  ctx.fillRect(0, 0, 454, 454);
  return shadow;
}

export async function prepareCard(defeated, rows) {
  // 本編と同じ商品の切り抜きを使う。5種以上の二段組では、箱の代わりに文字の幅を確保。
  const [boxes, portraits] = await Promise.all([
    Promise.all((rows.length <= 4 ? rows : []).map(async row => {
      const id = Object.keys(FLAVORS).find(key => FLAVORS[key] === row.name);
      const art = generatedFlavorArt(id);
      if (!art) return null;
      const image = await loadImage(art.url, { timeoutMs: 4000 }).catch(() => null);
      return image && { image, box: art.box };
    })),

    Promise.all(defeated.map(async id => {
      try {
        const image = await loadImage(graphicIntro(id, "vertical-poster").portrait, { timeoutMs: 4000 });
        return id === FINAL.id ? silhouette(image) : image;
      } catch { return null; }
    })),
    Promise.race([
      document.fonts?.load('900 52px "Suien Gothic"', "水煙VS").catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]),
  ]);
  return { portraits, boxes };
}

export function printCard(canvas, rows, progress, { portraits, boxes }, design) {
  const { defeated, xp, elapsedMs } = progress;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const { base, type, accent, band, paper, ink } = DESIGNS[design];
  const cafe = design === 2, neon = design === 1;
  const text = (s, x, y, size, color, align = "left", max = 1080) => {
    ctx.font = '900 ' + size + 'px "Suien Gothic", sans-serif';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y, max);
  };
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const outline = (x, y, w, h, color, weight) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.strokeRect(x, y, w, h);
  };

  rect(0, 0, 1080, 1080, base);
  ctx.save();
  if (neon) {
    for (let y = 0; y < 180; y += 30) rect(0, y, 1080, 2, "#713084");
  } else if (!cafe) {
    ctx.transform(1, 0, -.52, 1, 0, 0);
    for (let x = 435; x < 1200; x += 25) rect(x, 0, 7, 180, "#8456e9");
  }
  ctx.restore();
  ctx.save();
  if (!cafe) ctx.transform(1, 0, -.14, 1, 15, 0);
  // 漢字と英字で幅が異なるので、読みをそれぞれの中央に揃える。
  text("シーシャ", 146, 56, 40, accent, "center", 172);
  text("バーサス", 330, 56, 40, accent, "center", 163);
  text("水煙", 146, 152, 102, type, "center", 208);
  text("VS", 330, 152, 112, type, "center", 150);
  if (neon) {
    ctx.shadowBlur = 22;
    ctx.shadowColor = "#ff4aad";
  }
  text(cafe ? "全 員 撃 破" : "ALL CLEAR!", 1040, 61, 43, type, "right");
  const earned = epithet(progress);
  if (!cafe) text(earned, 1044, 153, 74, neon ? "#a11aa8" : ink, "right", 592);
  text(earned, 1039, 147, 74, accent, "right", 592);
  ctx.restore();

  // 五人を左から撃破順に。絵が届かなかったときも最後の名前は伏せる。
  defeated.forEach((id, i) => {
    const x = i * 216;
    const secret = id === FINAL.id;
    ctx.save();
    ctx.beginPath();
    if (cafe) ctx.ellipse(x + 108, 337, 100, 143, 0, 0, 2 * Math.PI);
    else {
      const slant = neon ? 0 : 33;
      ctx.moveTo(i ? x + slant + 4 : 0, 181);
      ctx.lineTo(i === 4 ? 1080 : x + 212 + slant, 181);
      ctx.lineTo(i === 4 ? 1080 : x + 212 - slant, 543);
      ctx.lineTo(i ? x - slant + 4 : 0, 543);
      ctx.closePath();
    }
    ctx.clip();
    const tone = COLORS[id];
    rect(0, 178, 1080, 370, tone);
    if (neon) for (let y = 183; y < 540; y += 8) rect(0, y, 1080, 3, "#220d3855");
    const size = cafe ? 400 : secret ? 454 : 524;
    if (portraits[i]) ctx.drawImage(portraits[i], x + (secret ? 128 : 120) - size / 2, cafe ? 212 : 189, size, size);
    if (secret) text("？？？", x + 110, 376, 70, portraits[i] ? "#ffe477" : "#211236", "center", 168);
    else if (!portraits[i]) text(RIVALS.find(r => r.id === id).name, x + 108, 360, 46, "#211236", "center", 185);
    ctx.restore();
    ctx.save();
    ctx.translate(x + (neon || cafe || i === 0 ? 108 : 90), 479);
    ctx.rotate(i % 2 ? -.115 : -.185);
    rect(-84, -46, 168, 92, "#af0b25");
    outline(-78, -41, 156, 82, "#fff6de", 4);
    outline(-72, -35, 144, 70, "#fff6de", 2);
    text("撃破", 0, 20, 56, "#fff6de", "center");
    ctx.restore();
  });

  rect(0, 546, 1080, 146, band);
  if (!neon && !cafe) {
    ctx.save();
    ctx.transform(1, 0, -.45, 1, 0, 546);
    rect(467, 0, 720, 146, accent);
    rect(482, 0, 720, 146, ink);
    ctx.restore();
  }
  const label = neon || cafe ? "#fffef9" : ink;
  text("勝利の一台", 50, 611, 55, label);
  text("はじめ  Lv." + level(xp), 51, 668, 43, label);
  text("CLEAR TIME", 1030, 596, 42, cafe ? "#ffdf90" : type, "right");
  text(formatPlayTime(elapsedMs), 1032, 672, 85, cafe ? "#fff6df" : accent, "right", 545);

  rect(0, 692, 1080, 388, paper);
  const split = rows.length > 4;
  const perColumn = split ? Math.ceil(rows.length / 2) : rows.length;
  const w = split ? 466 : 970;
  // 2行になる味名の分だけ行高を多く取り、10種の配合でも読みやすくする。
  const longIndex = split ? rows.findIndex(row => row.name.includes("（")) : -1;
  const tallRow = longIndex < 0 ? -1 : longIndex % perColumn;
  const extra = tallRow < 0 ? 0 : 36;
  const height = (354 - extra) / perColumn;
  for (let i = 0; i < rows.length; i++) {
    const x = i < perColumn ? 52 : 562;
    const line = i % perColumn;
    const step = line === tallRow ? height + extra : height;
    const y = 708 + line * height + (line > tallRow ? extra : 0) + step / 2;
    const { name, grams } = rows[i];
    const note = name.indexOf("（");
    rect(x, y + step * .45, w, 3, cafe ? "#b69a81" : neon ? "#805898" : "#d4c3ea");
    const icon = step * .78;
    const gap = boxes.length ? icon * .9 + 15 : 0;
    if (boxes[i]) {
      const { image, box } = boxes[i];
      const width = icon * box[2] / box[3];
      ctx.drawImage(image, ...box, x + (gap - width) / 2 - 6, y - icon / 2, width, icon);
    }
    const left = x + gap;
    const width = w - gap - (split ? 90 : 178);
    if (note > 0 && (split || rows.length === 1)) {
      const size = split ? 45 : 70;
      text(name.slice(0, note), left, y - 3, size, ink, "left", width);
      text(name.slice(note), left, y + size - 3, size, ink, "left", width);
    } else {
      const size = Math.min(split ? 50 : 88, step * .72);
      text(name, left, y + size * .34, size, ink, "left", width);
    }
    const digits = split ? 50 : Math.min(76, step * .6);
    text(formatFlavorCardGrams(grams), x + w, y + digits * .34, digits, ink, "right");
  }
  if (neon || cafe) {
    outline(6, 6, 1068, 1068, accent, 6);
    outline(17, 17, 1046, 1046, accent, 2);
  }
}
