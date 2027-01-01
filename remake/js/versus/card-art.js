// 3枚とも撃破順・タイム・配合は共通。絵柄を替えても画像を再取得しない。
import { el } from "../core/util.js";
import { formatFlavorCardGrams } from "../craft/flavor-card.js";
import { loadImage } from "../core/share-image.js";
import { graphicIntro, headOf } from "../vn/intro-graphic.js";
import { generatedFlavorArt } from "../daily/shop-product-art.js";
import { FINAL, TRUE_FINAL, RIVALS, FLAVORS, isFinalBattle, level } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { epithet } from "./epithet.js";
import { selectionPortrait } from "./guests.js";
import { storyDifficulty } from "./story-difficulty.js";

export const DESIGNS = [
  { name: "激闘", base: "#6029be", type: "#fffef9", accent: "#ffe477", band: "#ff5483", paper: "#fff8ea", ink: "#211236" },
  { name: "夜煙", base: "#211236", type: "#fff5ff", accent: "#ffafe2", band: "#7425b7", paper: "#291442", ink: "#fff5ff" },
  { name: "喫茶", base: "#ffedcd", type: "#40211f", accent: "#a3222c", band: "#552227", paper: "#ffedcd", ink: "#422322" },
];
const COLORS = { naru: "#ffda54", ageha: "#ff75af", minto: "#77ffb4", adam: "#fc5b51",
  [FINAL.id]: "#81c8ff", [TRUE_FINAL.id]: "#be99ff" };

// 決勝の二人の顔は書き出し先に描かない。filter 非対応でも輪郭だけを合成する。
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

export async function prepareCard(defeated, rows, earned) {
  // 本文用のフォントは文字範囲ごとに別ファイル。称号の漢字と数字も最初の印刷に間に合わせる。
  const letters = ["水煙VS 全員撃破 勝利の一台 はじめ 0123456789g", earned, ...rows.map(row => row.name)].join(" ");
  // 本編と同じ商品の切り抜きを使う。5種以上の二段組では、箱の代わりに文字の幅を確保。
  const [boxes, portraits, rivals, logo, face] = await Promise.all([
    Promise.all((rows.length <= 4 ? rows : []).map(async row => {
      const id = Object.keys(FLAVORS).find(key => FLAVORS[key] === row.name);
      const art = generatedFlavorArt(id);
      if (!art) return null;
      const image = await loadImage(art.url, { timeoutMs: 4000 }).catch(() => null);
      return image && { image, box: art.box };
    })),

    Promise.all(defeated.map(async id => {
      try {
        const image = await loadImage(graphicIntro(isFinalBattle(id) ? FINAL.id : id, "vertical-poster").portrait, { timeoutMs: 4000 });
        return isFinalBattle(id) ? silhouette(image) : image;
      } catch { return null; }
    })),
    Promise.all(defeated.map(id => isFinalBattle(id) ? null :
      loadImage(selectionPortrait(id), { timeoutMs: 4000 }).catch(() => null))),
    loadImage("img/ui/versus/logo.svg", { timeoutMs: 4000 }).catch(() => null),
    loadImage("img/ui/face_icons/new/face_hajime.webp", { timeoutMs: 4000 }).catch(() => null),
    Promise.race([
      document.fonts?.load('900 52px "Suien Gothic"', letters).catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]),
  ]);
  return { portraits, rivals, boxes, logo, face };
}

// 全身絵の中の両目の中心と描画幅。札の上端の撃破順、下端の印の間に表情を収める。
const eyeLine = {
  naru: [.475, .145, 988], ageha: [.512, .281, 896],
  adam: [.472, .144, 1008], minto: [.465, .17, 938],
};

export function printCard(canvas, rows, progress, { portraits, rivals, boxes, logo, face }, design) {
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

  const gradient = (x, y, w, h, ...tones) => {
    const fill = ctx.createLinearGradient(x, y, x + w, y + h);
    tones.forEach((tone, i) => fill.addColorStop(i / (tones.length - 1), tone));
    return fill;
  };
  const star = (x, y, r, color) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i - 2.5) * Math.PI / 5, length = i % 2 ? r * .48 : r;
      ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  rect(0, 0, 1080, 1080, base);
  ctx.save();
  if (cafe) {
    for (let x = 0; x < 1080; x += 48) rect(x, 0, 24, 185, "#b3642b0c");
  } else if (neon) {
    rect(0, 0, 1080, 185, gradient(0, 0, 0, 185, base, "#581c75", base));
    for (let y = 0; y < 185; y += 15) rect(0, y, 1080, 2, "#f99bff22");
  } else {
    rect(0, 0, 1080, 185, gradient(0, 0, 1080, 0, "#a367ff", base, "#381771"));
    ctx.transform(1, 0, -.48, 1, 0, 0);
    for (let x = 0; x < 1280; x += 40) rect(x, 0, 17, 185, "#e8c6ff16");
  }
  ctx.restore();
  // 上枠の下端（y=18）と撃破順の写真（y=181）の間に、読みの帯から下線まで収める。
  if (logo) ctx.drawImage(logo, 39, 16, 304, 166);
  else {
    text("シーシャバーサス", 186, 54, 36, accent, "center", 310);
    text("水煙VS", 186, 145, 98, type, "center", 315);
  }
  ctx.save();
  if (!cafe) ctx.transform(1, 0, -.095, 1, 15, 0);
  if (neon) {
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#ff4aad";
  }
  for (let i = 0; i < defeated.length; i++) star(674 - i * 44, 49, 20, accent);
  text(cafe ? "全 員 撃 破" : "ALL CLEAR!", 999, 65, 46, type, "right");
  const earned = epithet(progress);
  if (!cafe) text(earned, 722, 155, 72, "#220e39", "center", 644);
  text(earned, 718, 148, 72, accent, "center", 644);
  ctx.restore();

  // 旧記録の五枠と現在の六枠を同じ幅に収める。決勝の二枠は画像がなくても匿名にする。
  const slot = 1080 / defeated.length;
  const scale = Math.min(1, slot / 216);
  defeated.forEach((id, i) => {
    const x = i * slot, center = x + slot / 2;
    const secret = isFinalBattle(id);
    ctx.save();
    ctx.beginPath();
    if (cafe) ctx.ellipse(center, 337, 100 * scale, 143, 0, 0, 2 * Math.PI);
    else {
      const slant = neon ? 0 : 33 * scale;
      const last = i === defeated.length - 1;
      ctx.moveTo(i ? x + slant + 4 : 0, 181);
      ctx.lineTo(last ? 1080 : x + slot - 4 + slant, 181);
      ctx.lineTo(last ? 1080 : x + slot - 4 - slant, 543);
      ctx.lineTo(i ? x - slant + 4 : 0, 543);
      ctx.closePath();
    }
    ctx.clip();
    const tone = COLORS[id] ?? accent;
    rect(0, 178, 1080, 370, gradient(0, 180, 0, 362, tone, tone, base));
    if (!cafe && !neon) {
      ctx.fillStyle = "#ffffff40";
      ctx.beginPath();
      for (let y = 200; y < 525; y += 22) {
        for (let dx = -44; dx < 252; dx += 22) {
          ctx.moveTo(x + dx + 4, y);
          ctx.arc(x + dx, y, 4, 0, 2 * Math.PI);
        }
      }
      ctx.fill();
    }
    if (neon) for (let y = 183; y < 540; y += 8) rect(0, y, 1080, 3, "#220d3855");
    if (!secret && !neon && rivals[i]) {
      const [cx, cy, width] = eyeLine[id];
      const w = width * scale * (cafe ? .81 : 1);
      const h = w * rivals[i].naturalHeight / rivals[i].naturalWidth;
      ctx.drawImage(rivals[i], center - cx * w, (cafe ? 331 : 316) - cy * h, w, h);
    } else if (portraits[i]) {
      // 影は大きいまま、店主は枠幅に合わせて縮小する。
      const image = portraits[i], [headX, headY, height] = headOf(id);
      const width = secret ? (cafe ? 400 : 454) : 100 * scale * (cafe ? 142 : 185) / height;
      if (secret && neon) {
        ctx.shadowColor = "#fea5ff";
        ctx.shadowBlur = 14;
      }
      const left = secret ? center + 20 - width / 2 : center + 6 - width * headX / 100;
      const top = secret ? (cafe ? 212 : 189) : 318 - width * headY / 100;
      ctx.drawImage(image, left, top, width, width * image.height / image.width);
    } else if (!secret) {
      text(RIVALS.find(r => r.id === id)?.name ?? "？？？", center, 360, 46, "#211236", "center", 185 * scale);
    }
    if (secret) {
      ctx.shadowBlur = 0;
      text("？？？", center, 366, 70, portraits[i] ? "#ffe477" : "#211236", "center", 168 * scale);
    }
    ctx.restore();
    ctx.save();
    // クリアした順番を写真の隅に焼き込む。
    const serial = x + (cafe ? 58 : !i ? 54 : neon ? 42 : 68) * scale;
    ctx.translate(serial, 225);
    ctx.fillStyle = "#211236";
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, 2 * Math.PI);
    ctx.fill();
    text("0" + (i + 1), 0, 13, 34, "#ffe477", "center");
    ctx.restore();
    ctx.save();
    ctx.translate(center - (neon || cafe || i === 0 ? 0 : 18 * scale), 479);
    ctx.scale(scale, scale);
    ctx.rotate(i % 2 ? -.115 : -.155);
    rect(-84, -41, 173, 95, "#200d31");
    rect(-84, -46, 168, 92, gradient(0, -46, 0, 92, "#ee2d46", "#a60626"));
    outline(-78, -41, 156, 82, "#fff6de", 4);
    outline(-72, -35, 144, 70, "#fff6de", 2);
    text("撃破", 0, 20, 56, "#fff6de", "center");
    ctx.restore();
  });

  // 黒い帯の手前に店主の顔と決勝記録。カードだけを投稿しても遊んだ時間が残る。
  rect(0, 544, 1080, 152, cafe ? band : "#1d102f");
  ctx.save();
  if (!cafe) ctx.transform(1, 0, -.36, 1, 260, 0);
  rect(-120, 548, 593, 144, accent);
  rect(-120, 548, 579, 144, band);
  ctx.restore();
  const label = neon || cafe ? "#fffef9" : ink;
  if (face) {
    ctx.fillStyle = cafe ? paper : accent;
    ctx.beginPath();
    ctx.arc(104, 620, 59, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.drawImage(face, 46, 562, 116, 116);
    ctx.restore();
  }
  text("勝利の一台", 176, 611, 52, label);
  text("はじめ  Lv." + level(xp), 177, 665, 42, label);
  const gold = cafe ? "#ffdf90" : accent;
  text(progress.difficulty ? storyDifficulty(progress.difficulty).label : "旧記録", 548, 608, 37, "#fff8ec");
  text("TIME", 549, 656, 37, gold);
  const time = formatPlayTime(elapsedMs);
  const timeSize = time.length > 6 || elapsedMs == null ? 79 : 104;
  text(time, 1035, 620 + timeSize * .37, timeSize, gold, "right", 348);

  rect(0, 696, 1080, 384, paper);
  const split = rows.length > 4;
  const perColumn = split ? Math.ceil(rows.length / 2) : rows.length;
  const w = split ? 464 : 977;
  const withArt = boxes.some(Boolean);
  // 2行になる味名の分だけ行高を多く取り、6種の配合でも読みやすくする。
  const longIndex = split ? rows.findIndex(row => row.name.includes("（")) : -1;
  const tallRow = longIndex < 0 ? -1 : longIndex % perColumn;
  const extra = tallRow < 0 ? 0 : 36;
  const height = (354 - extra) / perColumn;
  for (let i = 0; i < rows.length; i++) {
    const x = i < perColumn ? 52 : 562;
    const line = i % perColumn;
    const step = line === tallRow ? height + extra : height;
    const y = 706 + line * height + (line > tallRow ? extra : 0) + step / 2;
    const { name, grams } = rows[i];
    const note = name.indexOf("（");
    const icon = Math.min(220, step * .89);
    const gap = withArt ? icon * .97 + 15 : 0;
    if (boxes[i]) {
      const { image, box } = boxes[i];
      const width = icon * box[2] / box[3];
      ctx.save();
      ctx.translate(x + gap / 2 - 9, y);
      ctx.rotate(i % 2 ? .055 : -.085);
      ctx.drawImage(image, ...box, -width / 2, -icon / 2, width, icon);
      ctx.restore();
    }
    // 12gの配合を棒の長さに。5種以上のときは名前とグラム数優先。
    const rule = cafe ? "#dbb68a" : neon ? "#604679" : "#dfcde9";
    const bar = cafe ? "#a3222c" : neon ? accent : base;
    if (!split) {
      const bottom = y + step * .41;
      // はかりの目盛りに合わせ、棒を一グラムずつ区切る。
      const gram = (w - gap) / 12;
      for (let n = 0; n < 12; n++) rect(x + gap + gram * n, bottom, gram - 4, 11, n < grams ? bar : rule);
    } else rect(x, y + step * .46, w, 2, rule);
    const left = x + gap;
    const width = w - gap - (split ? 90 : 178);
    if (note > 0 && (split || rows.length === 1)) {
      const size = split ? 45 : 70;
      text(name.slice(0, note), left, y - 3, size, ink, "left", width);
      text(name.slice(note), left, y + size - 3, size, ink, "left", width);
    } else {
      const size = Math.min(split ? 50 : 84, step * .63);
      text(name, left, y + size * (split ? .34 : .27), size, ink, "left", width);
    }
    const digits = split ? 50 : Math.min(78, step * .67);
    text(formatFlavorCardGrams(grams), x + w, y + digits * (split ? .34 : .27), digits, ink, "right");
  }
  if (neon || cafe) {
    outline(6, 6, 1068, 1068, accent, 6);
    outline(17, 17, 1046, 1046, accent, 2);
  }
}
