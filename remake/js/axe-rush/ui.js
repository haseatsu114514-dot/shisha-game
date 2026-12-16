import { houseMesh } from "./board.js";
import { drawSwing } from "./arms.js";
import { drawHatchet, inHand } from "./hatchet.js";
import { COMPANIONS } from "../minigames/axe-companions.js";

// Maki is a rival in AXE RUSH, never a spectator in solo practice.
export const CAST = {
  ...COMPANIONS,
  maki: { name: "マキ", faces: ["normal", "smile", "excited"] },
};

const paths = {
  sound: "M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 6Q25 12 19 18",
  mute: "M3 9H7L12 5V19L7 15H3Z M16 10L21 15M21 10L16 15",
  help: "M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1M22 12A10 10 0 1 1 2 12A10 10 0 0 1 22 12",
  arrow: "M8 5L15 12L8 19",
  pause: "M8 5V19M16 5V19",
  close: "M5 5L19 19M19 5L5 19",
  target: "M20.5 12a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M12 1v6M12 17v6M1 12h6M17 12h6M12 12h.1",
  focus: "M9 3H4V8M15 3H20V8M9 21H4V16M15 21H20V16M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0",
  redo: "M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10",
  up: "M6 14L12 8L18 14 M6 20L12 14L18 20 M6 8L12 2L18 8",
  across: "M3 12H21M8 7L3 12L8 17M16 7L21 12L16 17",
  along: "M12 3V21M7 8L12 3L17 8M7 16L12 21L17 16",
  play: "M7 4L20 12L7 20Z",
  diamond: "M12 2L22 12L12 22L2 12ZM12 9L15 12L12 15L9 12Z",
};
export function icon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${id === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${id === "pause" ? 5 : 2.3}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;
}

const images = new URL("../../img/", import.meta.url).href;
export const portrait = (id, face) => {
  if (id === "maki" && !face) return images + "ui/face_icons/new/face_maki.webp";
  const key = id === "shark" ? "samechan" : id;
  return images + `sprites/character_variants/new/${key}/chr_${key}_${face}.webp`;
};

// Crop a bust directly from the 896×1200 story portraits. Coordinates for
// Maki are after mirroring, so that the two speakers look towards each other.
const castArt = {
  hajime: {
    crop: [251, 53, 441], ready: "serious", watch: "normal", cheer: "excited", surprise: "surprise", sad: "sad",
  },
  maki: {
    crop: [208, 42, 451], watch: "normal", cheer: "smile", surprise: "surprise",
    windup: "excited", throw: "excited", windupCrop: [91, 16, 545], throwCrop: [0, 3, 630],
  },
  hiyori: {
    crop: [266, 123, 444], watch: "axe_normal", cheer: "axe_laugh", surprise: "surprise",
    windup: "axe_shout", throw: "axe_throw", windupCrop: [155, 80, 515], throwCrop: [143, 97, 624],
  },
  adam: {
    crop: [207, 43, 450], watch: "intense", cheer: "smile", surprise: "surprise",
    windup: "normal", throw: "normal", windupCrop: [55, 11, 545], throwCrop: [0, 10, 632],
  },
};

export function drawCover(canvas) {
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  c.translate(78, 215);
  c.rotate(.48);
  c.scale(1.03, 1.03);
  drawHatchet(c, houseMesh, inHand, 0);
}

export function setPose(frame, pose) {
  const { id } = frame.dataset, art = castArt[id];
  const crop = art[pose + "Crop"] || art.crop;
  const [x, y, size] = crop;
  const img = frame.querySelector("img");
  const src = portrait(id, art[pose]);
  if (img.src !== src) {
    // Never show a prop or a detached arm while waiting for the portrait.
    img.onload = () => frame.style.removeProperty("visibility");
    img.src = src;
    if (!img.complete) frame.style.visibility = "hidden";
    if (pose === "watch" && art.windup && !frame.dataset.warmed) {
      frame.dataset.warmed = "true";
      for (const face of new Set([art.windup, art.throw])) {
        const next = new Image();
        next.src = portrait(id, face);
      }
    }
  }
  img.style.width = 100 * 896 / size + "%";
  img.style.left = -100 * x / size + "%";
  img.style.top = -100 * y / size + "%";
  frame.dataset.pose = pose;
  const canvas = frame.querySelector("canvas");
  if (!canvas) return;
  canvas.hidden = pose !== "windup" && (pose !== "throw" || id === "hiyori");
  if (!canvas.hidden) drawSwing(canvas, id, pose, crop, houseMesh);
}

export const rivalPose = (id, pose, role) =>
  `<span class="pose ${role}" data-id="${id}" data-pose="${pose}">
    <img alt="${role === "cut" ? CAST[id].name : ""}">
    ${role === "avatar" ? "" : '<canvas class="swing" width="720" height="720" aria-hidden="true" hidden></canvas>'}
  </span>`;

export function playScreen(match, opponent) {
  return `<section class="ar-screen play">
    <header class="hud">
      <button class="square exit" data-action="quit" data-test="axe-cancel" aria-label="戻る">${icon("arrow")}</button><div class="total"></div>
      <div class="round"></div>
      ${match ? '<div class="rival"></div>' : '<div class="slots"></div>'}
      <button class="square" data-action="pause" aria-label="一時停止">${icon("pause")}</button>
    </header>
    <div class="lane">
      <button class="board" aria-label="的をタップして操作"><canvas></canvas><canvas></canvas>
        <span class="rail" aria-hidden="true"><i class="band"></i><i class="needle"></i></span>
        <span class="gesture" aria-hidden="true">${icon("up")}<i></i></span></button>
      <div class="burst" hidden></div>
    </div>
    <div class="hand" aria-hidden="true">
      <canvas class="grip" width="720" height="720"></canvas>
      <canvas class="release" width="720" height="720"></canvas>
    </div>
    <div class="dialogue">
      <span class="hajime pose" data-id="hajime"><img alt="はじめ"></span>
      ${match ? rivalPose(opponent, "watch", "cut") : '<div class="cut"><img alt=""></div>'}
      <div class="bubble"><b></b><p></p></div>
    </div>
    <div class="console">
      <div class="tools">
        <button data-action="call" class="call"></button>
        <button data-action="help">${icon("help")}遊び方</button>
        <button data-action="reset">${icon("redo")}構え直す</button>
      </div>
      <span class="swipe-cue"></span>
      <div class="advice" aria-live="polite"></div>
      <button class="action"></button>
    </div>
  </section>`;
}
export const titles = { practice: "3投練習", league: "10投チャレンジ", versus: "対戦", lesson: "マキの1投レッスン" };
export const help = `
  <h3>横 → 縦 → 投げる</h3>
  <p>構えたら、白い線が狙いに重なる瞬間に横・縦の順でタップ。黄色の三角は狙いの目安。白い縦棒が着地点の予測です。</p>
  <p>照準が決まったら、的か画面下の合図から上にスワイプして離します。速さや待ち時間で当たる場所は変わりません。PCではスペースキーでも投げられます。</p>
  <p>「構え直す」で投数を使わずに狙い直せます。マイ斧を使うと横と縦の針がゆっくり動きます。</p>
  <h3>得点と部門</h3>
  <p>外から1・2・3・4点。5か所の白い円は5点、赤は6点。縦4インチの刃が触れた中で最も高い点になります。黒線は外側の点。板の外や落下は0点。</p>
  <p>レクは赤も白も開いたまま。アマは当てた色が閉じ、閉じた赤は5点、閉じた白は下のリング点。プロは円全体が閉じ、再び触れると0点。10投では5投後にレーンを替え、赤と白を開き直します。</p>
  <h3>青を宣言して7・8点</h3>
  <p>構える前に青を1つ選択（構えた後は変更不可。変える時は「構え直す」）。宣言した青の中心は8点、外側は7点、それ以外はすべて0点。宣言なしなら通常のリングで採点します。</p>
  <p>宣言は2回。外れても消費し、成功した高さは左右ともゲーム終了まで閉鎖。最終投以外で落下すると1回追加されます。追加分は直前の宣言と反対の高さ限定です。</p>
  <h3>対戦</h3>
  <p>あなたが先攻で交互に10投。同点なら左上から時計回りに同じ青を狙うサドンデス。3組目以降は両者が外しても青に近い方が勝ち。落下は距離判定で不利になります。2本先取ではゲームを2つ取れば勝利。</p>`;
