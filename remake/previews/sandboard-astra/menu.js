import { face, rivalName, root } from "./art.js";
import { icon } from "./icons.js";
import { TIER_LABEL, TIERS } from "../../js/core/play-tiers.js";

export const levels = [...TIERS, "naru"];
export const label = level => TIER_LABEL[level] || "なる";
export const number = n => n.toLocaleString("en-US");
export function clock(t) {
  const ticks = Math.round(t * 10);
  return Math.floor(ticks / 600) + ":" + String(Math.floor(ticks / 10) % 60).padStart(2, "0") + "." + ticks % 10;
}

const btn = (id, text, cls = "") => `<button class="slab ${cls}" data-do="${id}"><span>${text}</span></button>`;
const start = (id, text) => btn(id, text + icon("right") + icon("right"), "primary");
const sound = muted => `<button class="audio" aria-label="${muted ? "音を出す" : "消音"}" data-do="sound">${icon(muted ? "mute" : "sound")}</button>`;

export function menu({ level, best, naru, muted }) {
  const who = level === "naru" ? "naru" : "noor";
  const record = best[level];
  return `<div class="poster">
    <div class="sky"></div><div class="sun"></div>
    <div class="streaks"></div>
    <img class="spray" src="${root}fx_wave.webp" alt="">
    <img class="guest" src="${root}spin_${who}_135.webp" alt="">
    <img class="hero" src="${root}spin_hajime_045.webp" alt="">
    <img class="wake" src="${root}fx_wake.webp" alt="">
    <div class="edition"><i></i> DUBAI <em>//</em> SAND DUNES</div>${sound(muted)}
    <h1><img src="previews/sandboard-astra/wordmark.svg" alt="DESERT RIDE"><span>サンドボード</span></h1>
  </div>
  <div class="pit">
    <div class="match"><img src="${face(who)}" alt="">
      <strong><i>VS</i> ${rivalName(who)}</strong>
      <span>BEST <b>${record ? record.rank + " " + number(record.score) : "—"}</b></span>
    </div>
    <div class="levels">${levels.map(id => `<button data-do="${id}" aria-pressed="${level === id}" ${id === "naru" && !naru ? "data-locked aria-label='なるの解放条件'" : ""}>${id === "naru" && !naru ? icon("lock") : ""}${label(id)}</button>`).join("")}</div>
    ${start("race", "レース開始")}
    <div class="pair">${btn("practice", icon("flag") + "練習")}${btn("help", icon("book") + "遊び方")}</div>
  </div>`;
}

export function panel(title, sub, body) {
  return `<div class="panel"><small>${sub}</small><h2>${title}</h2>${body}</div>`;
}
export function pause({ muted, reduced }) {
  return panel("一時停止", "PAUSED", `
    <div class="prefs">${sound(muted)}<button data-do="motion" aria-pressed="${reduced}">演出軽減　${reduced ? "ON" : "OFF"}</button></div>
    ${start("resume", "再開する")}${btn("retry", "最初から")}${btn("home", "レースをやめる")}`);
}
export function guide(locked) {
  return panel(locked ? "なると勝負" : "遊び方", "RIDER’S GUIDE", `
    <div class="guide">
    <div><img src="${face(locked ? "naru" : "noor")}" alt=""><b>ヌールより先にゴール！<br>中級か上級で勝つと、なるが登場。</b></div>
    <p><b>左右で岩をよける　← →</b>すれすれで抜けると得点アップ。カーブは内側へ切り込もう。金色の砂に乗ると加速！</p>
    <p><b>跳んで、回って、着地　Space</b>水色の台でジャンプ。空中で左右を押して回転し、着地前に離す。輪が重なったらもう一度押して着地！</p>
    <p><b>ブーストで岩を砕く　↓</b>ゲージが25%で発動。深い砂に入ると止まるよ。岩で転んだら残量が少なくても押して復帰！</p>
    </div>${btn("home", "戻る", "primary")}`);
}

export function results(r, record, unlocked, pinned) {
  const duel = r.race;
  const winner = duel?.won;
  const title = duel ? (winner ? "VICTORY" : "FINISH") : "練習完了";
  const stat = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
  const grid = `<div class="stats">${stat("最高コンボ", r.maxCombo)}${stat("最大回転", r.bestTrick + "°")}${stat("完璧な着地", r.perfect)}${stat("ブースト", r.boosts)}${stat("岩の粉砕", r.smashed)}${stat("転倒", r.falls)}</div>`;
  const player = [face("hajime"), "はじめ", r.time];
  const opponent = duel && [face(duel.who), rivalName(duel.who), duel.rivalTime];
  const vs = duel ? `<div class="outcome">
    <div class="total"><i>${r.rank}</i><div><small>${record ? "NEW BEST!" : "SCORE"}</small><strong>${number(r.score)}</strong></div></div>
    ${(winner ? [player, opponent] : [opponent, player]).map(([src, who, time], i) => `<div class="finisher"><b>${i + 1}</b><img src="${src}" alt="">${who}<strong>${clock(time)}</strong></div>`).join("")}
    </div>` : "";
  const note = unlocked ? "なるとの勝負が解放された！" : duel ? (winner ? duel.gap.toFixed(1) + "秒差で勝利！" : "あと " + duel.gap.toFixed(1) + " 秒！") :
    !r.perfect ? "着地は輪が重なる瞬間を狙おう！" : !r.tricks ? "大ジャンプの後に左右で回転！" : "次は本番でヌールと勝負！";
  return panel(title, duel ? (r.tier ? label(r.tier) : "VS なる") + "　/　" + r.courseName : "PRACTICE", `
    ${vs}${grid}<p class="note">${note}</p>
    ${duel ? start("retry", "もう一度") : start("race", "本番へ")}
    <div class="pair">${btn("home", "メニュー")}${duel ? (unlocked ? btn("challenge", "なると勝負") : btn("race", pinned ? "再レース" : "別コース")) : btn("retry", "再練習")}</div>`);
}
