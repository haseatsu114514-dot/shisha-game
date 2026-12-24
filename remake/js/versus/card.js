// 博士に勝った配合と、実際に撃破した順番を一枚にする。本編の紙のカードは6行までなので、10種類入る別の版面を使う。
import { el } from "../core/util.js";
import { buildFlavorCardData, formatFlavorCardGrams } from "../craft/flavor-card.js";
import { buildShareText, exportFilename, IMAGE_DOWNLOAD_STARTED, loadImage, saveCanvasImage,
  shareCanvasImage, SHARE_GAME_URL } from "../core/share-image.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { FINAL, RIVALS, FLAVORS, level } from "./rules.js";

const INK = "#091728";
const PAPER = "#fff8e4";
const GOLD = "#ffdb54";
const COLORS = { naru: GOLD, ageha: "#ff6daa", minto: "#69f2b7", adam: "#fc5b51", dr_charcoal: "#81c8ff" };

// 最後の相手の色・顔は書き出し先に描かない。filter 非対応のブラウザでも輪郭だけを合成する。
function silhouette(portrait, size) {
  const shadow = el("canvas", { width: size, height: size });
  const ink = shadow.getContext("2d");
  if (!ink) return null;
  ink.drawImage(portrait, 0, 0, size, size);
  ink.globalCompositeOperation = "source-in";
  ink.fillStyle = "#070e20";
  ink.fillRect(0, 0, size, size);
  return shadow;
}

async function printCard(canvas, rows, { defeated, xp }) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  // クリア後の再訪ではタイトル用のフォントしか読み込んでいないことがある。
  const [portraits] = await Promise.all([
    Promise.all(defeated.map(id => loadImage(graphicIntro(id, "vertical-poster").portrait, { timeoutMs: 4000 }).catch(() => null))),
    Promise.race([
      document.fonts?.load('900 52px "Suien Gothic"', "水煙VS").catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]),
  ]);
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

  rect(0, 0, 1080, 1080, PAPER);
  rect(0, 0, 1080, 560, INK);
  ctx.save();
  ctx.transform(1, 0, -.15, 1, 22, 0);
  text("シ ー シ ャ", 55, 53, 38, GOLD);
  text("水煙VS", 42, 154, 109, PAPER);
  text("ALL CLEAR!", 1040, 137, 92, GOLD, "right");
  ctx.restore();

  // 回線が切れて立ち絵が取れなくても、最後の相手は伏せたままにする。
  defeated.forEach((id, i) => {
    const x = i * 216;
    const secret = id === FINAL.id;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(i ? x + 34 : 0, 190);
    ctx.lineTo(i === 4 ? 1080 : x + 242, 190);
    ctx.lineTo(i === 4 ? 1080 : x + 178, 565);
    ctx.lineTo(i ? x - 30 : 0, 565);
    ctx.clip();
    rect(0, 190, 1080, 380, COLORS[id]);
    if (secret) {
      const shadow = portraits[i] && silhouette(portraits[i], 454);
      if (shadow) ctx.drawImage(shadow, x - 107, 198);
      text("？？？", x + 116, 385, 68, shadow ? GOLD : INK, "center", 164);
    } else if (portraits[i]) {
      ctx.drawImage(portraits[i], x - 150, 198, 540, 540);
    } else {
      const rival = RIVALS.find(r => r.id === id);
      text(rival.name, x + 108, 385, 48, INK, "center", 177);
    }
    ctx.restore();

    // 選択画面と同じ朱印を、店主の顔を隠さない位置に押す。
    ctx.save();
    ctx.translate(x + (secret ? 99 : 90), 490);
    ctx.rotate(i % 2 ? -.13 : -.19);
    rect(-83, -46, 166, 92, "#af0b25");
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 4;
    ctx.strokeRect(-78, -41, 156, 82);
    ctx.lineWidth = 2;
    ctx.strokeRect(-72, -35, 144, 70);
    text("撃破", 0, 20, 56, PAPER, "center");
    ctx.restore();
  });
  rect(0, 556, 1080, 112, "#c41638");
  text("勝利の一台", 52, 631, 56, PAPER);
  text("はじめ  Lv." + level(xp), 1028, 630, 50, PAPER, "right");

  const split = rows.length > 4;
  const width = split ? 460 : 970;
  const perColumn = Math.max(4, Math.ceil(rows.length / 2));
  const lineHeight = 376 / Math.min(perColumn, rows.length);
  for (let i = 0; i < rows.length; i++) {
    const x = i < perColumn ? 55 : 565;
    const y = 702 + ((i % perColumn) + .5) * lineHeight;
    const row = rows[i];
    rect(x, y + lineHeight / 2 - 27, width, 3, "#c3b9a6");
    const note = row.name.indexOf("（");
    if (split && note > 0) {
      text(row.name.slice(0, note), x, y - 29, 45, INK, "left", width - 100);
      text(row.name.slice(note), x, y + 9, 42, INK, "left", width - 100);
    } else text(row.name, x, y, 52, INK, "left", width - 100);
    text(formatFlavorCardGrams(row.grams), x + width, y, 50, INK, "right");
  }
}

export async function showCard(progress, onRestart) {
  const flavors = Object.fromEntries(Object.entries(FLAVORS).map(([id, name]) => [id, { name }]));
  const { rows } = buildFlavorCardData({ mix: progress.mix, flavors });
  const summary = rows.map(r => r.name + formatFlavorCardGrams(r.grams)).join("、");
  const canvas = el("canvas", { width: 1080, height: 1080, role: "img", "aria-label": "全員撃破　勝利の一台　" + summary });
  const status = el("p", { role: "status", text: "左から、撃破した順に並んでいます" });
  const section = el("section.sv-card", [el("h1", "記念フレーバーカード")]);
  const restart = el("button.sv-card-reset", { type: "button", text: "最初から遊ぶ", onclick: onRestart });
  try {
    if (!rows.length) throw new Error("No mix");
    await printCard(canvas, rows, progress);
  } catch {
    // 画像を作れない端末でも、次の周回に進める。
    section.append(el("p", summary || "配合の記録がありません"), restart);
    return section;
  }

  const save = el("button.sv-back", { type: "button", text: "画像を保存" });
  const share = el("button.sv-go", { type: "button", text: "カードをXに投稿" });
  const text = buildShareText({
    lead: "4人の店主と「？？？」を撃破！ 私の一台は" + summary + "。",
    hashtag: "#水煙VS", url: new URL("versus.html", SHARE_GAME_URL).href,
  });
  async function exportCard(post) {
    share.disabled = save.disabled = true;
    try {
      const options = { filename: exportFilename("suien-vs"), text };
      const result = post ? await shareCanvasImage(canvas, options) : await saveCanvasImage(canvas, options);
      if (result.method === "download") status.textContent = IMAGE_DOWNLOAD_STARTED;
      if (result.method === "fallback") {
        status.textContent = "保存した画像を投稿に添付してください";
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "投稿画面を開く",
        }));
      }
    } catch {
      status.textContent = "画像を書き出せませんでした。もう一度お試しください";
    } finally {
      share.disabled = save.disabled = false;
    }
  }
  save.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  section.append(canvas, status, save, share, restart);
  return section;
}
