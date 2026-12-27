import { houseMesh } from "./board.js";
import { drawBack } from "./arms.js";
import { drawHatchet, inProfile } from "./hatchet.js";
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
  practice: "M5 21V3l15 5-15 5",
  arrow: "M8 5L15 12L8 19",
  pause: "M8 5V19M16 5V19",
  close: "M5 5L19 19M19 5L5 19",
  target: "M20.5 12a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M12 1v6M12 17v6M1 12h6M17 12h6M12 12h.1",
  focus: "M9 3H4V8M15 3H20V8M9 21H4V16M15 21H20V16M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0",
  redo: "M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10",
  across: "M3 12H21M8 7L3 12L8 17M16 7L21 12L16 17",
  along: "M12 3V21M7 8L12 3L17 8M7 16L12 21L17 16",
  play: "M7 4L20 12L7 20Z",
  diamond: "M12 2L22 12L12 22L2 12ZM12 9L15 12L12 15L9 12Z",
};
export function icon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${id === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${id === "pause" ? 5 : 2.3}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;
}

// 投げる段階で上へ弾く○（斧マーク）と、その上の道筋・指の見本。
export const puck = `<i class="puck"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path transform="rotate(24 12 12)" d="M10.4 2.7H16.6V8.9H14.3V22.4Q13 23.2 11.7 22.4V8.9H10.9Q8.4 9.7 5.6 12.6Q2.8 7 5 .9Q7.4 2.8 10.4 2.7Z"/></svg></i>`;
const chevron = '<svg viewBox="0 0 24 14"><path d="M3 11.5L12 3L21 11.5"/></svg>';
const swipeGuide = `<span class="gesture" aria-hidden="true">
        <span class="way">${chevron.repeat(3)}</span>
        <i class="fling">${puck}</i>
        <i class="finger"><svg viewBox="0 0 48 64"><path d="M17 9a5.5 5.5 0 0 1 11 0V29.5a4.6 4.6 0 0 1 8.4 1.6a4.4 4.4 0 0 1 7.6 3.2V46Q44 61 30 61Q20.5 61 16 53L6.6 40.5a5 5 0 0 1 7.7-6.3L17 37.2Z"/><path d="M28 30V38M36.4 32V39"/></svg></i>
      </span>`;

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
    windupCrop: [91, 16, 545],
  },
  hiyori: {
    crop: [266, 123, 444], watch: "axe_normal", cheer: "axe_laugh", surprise: "surprise",
    windupCrop: [62, 80, 515],
  },
  adam: {
    crop: [207, 43, 450], watch: "intense", cheer: "smile", surprise: "surprise",
    windupCrop: [55, 11, 545],
  },
};

export function drawCover(canvas) {
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  c.translate(78, 215);
  c.rotate(.48);
  c.scale(1.03, 1.03);
  drawHatchet(c, houseMesh, inProfile, 0);
}

export function setPose(frame, pose) {
  const { id } = frame.dataset, art = castArt[id];
  const img = frame.querySelector("img"), canvas = frame.querySelector("canvas");
  const back = frame.classList.contains("cut") && (pose === "windup" || pose === "throw");
  frame.dataset.pose = pose;
  frame.dataset.view = back ? "back" : "front";
  img.hidden = back;
  if (back) {
    frame.style.removeProperty("visibility");
    canvas.hidden = false;
    drawBack(canvas, id, pose);
    return;
  }
  // The lineup art has the axe drawn in the raised hand.
  const ready = pose === "windup";
  const [x, y, size] = ready ? art.windupCrop : art.crop;
  const src = ready ? new URL("../../axe-rush/" + id + "-ready.webp", import.meta.url).href : portrait(id, art[pose]);
  if (img.src !== src) {
    // Never show a prop or a detached arm while waiting for the portrait.
    img.onload = () => frame.style.removeProperty("visibility");
    img.src = src;
    if (!img.complete) frame.style.visibility = "hidden";
  }
  img.style.width = 100 * 896 / size + "%";
  img.style.left = -100 * x / size + "%";
  img.style.top = -100 * y / size + "%";
  if (canvas) canvas.hidden = true;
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
      ${match ? '<div class="rival"></div><div class="margin" hidden></div>' : '<div class="slots"></div>'}
      <button class="square" data-action="pause" aria-label="一時停止">${icon("pause")}</button>
    </header>
    <div class="lane">
      <button class="board" aria-label="的をタップして操作"><canvas></canvas><canvas></canvas>
        <span class="rail" aria-hidden="true"><i class="band"></i><i class="needle"></i></span></button>
      <div class="burst" hidden></div>
    </div>
    <div class="hand" aria-hidden="true">
      <canvas class="reach" width="720" height="720"></canvas>
      <canvas class="grip" width="1080" height="1080"></canvas>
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
        <button data-action="help" aria-label="遊び方">${icon("help")}<span>遊び方</span></button>
        <button data-action="reset">${icon("redo")}構え直す</button>
      </div>
      ${swipeGuide}
      <span class="swipe-cue"></span>
      <div class="advice" aria-live="polite"></div>
      <button class="action"></button>
    </div>
  </section>`;
}
export const titles = { practice: "3投練習", league: "10投チャレンジ", versus: "対戦", lesson: "マキの1投レッスン" };
export const help = `
  <h3>横 → 縦 → 投げる</h3>
  <p>白い線が狙いに重なったら、横・縦の順にタップ。黄色い三角が目安、白い縦棒が予測位置です。</p>
  <p>的か画面下から上へスワイプ。短くゆっくり動かすと手前に落ちて0点です。丸いボタンが水色に光り「離して投げる」が出たら的まで届きます。</p>
  <p>「自由練習」では本番と同じ力加減で何度でも試せます。記録は残りません。</p>
  <p>「構え直す」は投数を使いません。マイ斧なら針の動きが遅くなります。</p>
  <h3>得点と難しさ</h3>
  <p>外から1・2・3・4点。白は5点、赤（ブル）は6点。刃が触れた中で最も高い点を獲得。黒線は外側の点、板の外や落下は0点です。</p>
  <p>初級は何度当てても同じ点。中級は同じ円で、使用済みの赤は白の点に、使用済みの白は下のリングの点に下がります。赤も白も使った円は、どちらに当てても下のリングの点です。上級は赤か白に当てると、その円の赤も白も次から0点。10投では後半の5投で点が戻ります。</p>
  <h3>キルショット（青）で7・8点</h3>
  <p>構える前に青を1つ選びます。変更は「構え直す」から。選んだ青の中心は8点、外側は7点、ほかは0点。宣言なしなら通常の点です。</p>
  <p>青を狙う投げは、針が少し速くなります。</p>
  <p>宣言は2回。外しても1回使います。当てた段は左右とも終了まで閉鎖。最終投以外で落下すると、直前の宣言と反対の段に限り1回増えます。</p>
  <h3>対戦</h3>
  <p>あなたが先攻で交互に10投。同点なら左上から時計回りに同じ青を狙うサドンデス。3組目以降は両者が外しても青に近い方が勝ち。落下は距離判定で不利になります。2本先取ではゲームを2つ取れば勝利。</p>`;
