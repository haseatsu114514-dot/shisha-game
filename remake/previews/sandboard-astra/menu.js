import { face, rivalName, scenery } from "./art.js";
import { toKmh } from "./race.js";
import { icon } from "./icons.js";
import { TIER_LABEL, TIERS, tierLockNote } from "../../js/core/play-tiers.js";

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

export function menu({ level, best, naru, muted, tiers, cleared, naruSlot, embedded }) {
  const record = best[level];
  return `<h1 class="poster">
    <img src="${scenery}key.webp" alt="" fetchpriority="high">
    <span class="mark"><img src="previews/sandboard-astra/mark.svg" alt="DESERT RIDE"><small>サンドボード</small></span>
    <i></i><i></i><i></i>
  </h1>
  <div class="pit">
    <div class="match">
      <strong><i>VS</i> ${level === "naru" ? "？？？" : "ヌール"}</strong>
      <span>BEST <b>${record ? record.rank + " " + number(record.score) : "—"}</b></span>
      ${sound(muted)}${embedded ? '<button class="audio" data-do="exit" aria-label="砂丘を下りる">✕</button>' : ""}
    </div>
    <div class="levels">${levels.filter(id => id !== "naru" || naruSlot).map(id => {
      const extra = id === "naru";
      const locked = extra ? !naru : !tiers.includes(id);
      return `<button data-do="${locked ? extra ? "locked" : "tier-lock" : id}" data-level="${id === "naru" && locked ? "extra" : id}" aria-pressed="${level === id}" ${extra && locked ? "aria-label='隠しレースの解放条件'" : locked ? `aria-label="${label(id)} ${tierLockNote(id)}"` : ""}>
        ${locked ? icon("lock") + (extra ? "???" : label(id)) : extra ? "EX" : label(id) + (cleared.includes(id) ? " ✓" : "")}
      </button>`;
    }).join("")}</div>
    ${start("race", "レース開始")}
    <div class="pair">${btn("practice", icon("flag") + "練習")}${btn("help", icon("book") + "遊び方")}</div>
  </div>`;
}

export function panel(title, sub, body) {
  return `<div class="panel"><small>${sub}</small><h2>${title}</h2>${body}</div>`;
}
export function pause({ muted, reduced, embedded }) {
  return panel("一時停止", "PAUSED", `
    <div class="prefs">${sound(muted)}<button data-do="motion" aria-pressed="${reduced}">演出軽減　${reduced ? "ON" : "OFF"}</button></div>
    ${start("resume", "再開する")}${btn("retry", "最初から")}${btn("home", "メニューへ")}${embedded ? btn("exit", "砂丘を下りる") : ""}`);
}
export function guide(locked, state) {
  return panel(locked ? "隠しレース" : "遊び方", "RIDER’S GUIDE", `
    <div class="guide">
    <div><img src="${face("noor")}" alt=""><b>ヌールより先にゴール！<br>${state.embedded ? "中級・上級は、ひとつ下の段で勝つと開きます。" : "中級か上級で勝てば次の相手へ！"}</b></div>
    <p><b>左右で岩をよける　← →</b>急な坂ほど速くなるよ。岩すれすれで得点アップ！ カーブは内側へ。</p>
    <p><b>跳んで、回って、着地　Space</b>水色の台でジャンプ。空中で左右を押して回転し、早めに離そう。「着地」を押すとすぐ降りるよ。輪が重なれば完璧！</p>
    <p><b>ブーストで岩を砕く　↓</b>25%から発動、長押しで連続使用・深い砂で停止。岩で転んだ直後は押し直して復帰！ 25%以上で通常の立て直し、25%未満でも残量があれば全部使って立て直せるよ（0%は不可）。</p>
    <p><b>稲妻と金色の砂を狙う</b>稲妻で25%補給。ブースト中は最大0.75秒延長。金色の砂でブーストを使うと最高速に！</p>
    ${locked && state.embedded ? "<p>上級でヌールに勝つと隠しレースが開きます。</p>" : ""}
    ${state.tierNotes?.hard ? "<p>上級の初クリアで火種がもらえます。</p>" : ""}
    ${state.legacyBest ? `<p>旧コースの記録 ${number(state.legacyBest.score)}点 ／ ${state.legacyBest.rank}</p>` : ""}
    </div>${btn("home", "戻る", "primary")}`);
}

export function results(r, record, unlocked, pinned, stats, state, awardNote) {
  const duel = r.race;
  const winner = duel?.won;
  const title = duel ? (winner ? "VICTORY" : "FINISH") : "練習完了";
  const stat = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
  const grid = `<div class="stats">${stat("最高速度", Math.round(toKmh(stats.topSpeed))+" km/h")}${stat("稲妻", stats.bolts)}${stat("最高コンボ", r.maxCombo)}${stat("最大回転", r.bestTrick + "°")}${stat("完璧な着地", r.perfect)}${stat("ブースト", r.boosts)}${stat("岩の粉砕", r.smashed)}${stat("転倒", r.falls)}</div>`;
  const player = [face("hajime"), "はじめ", r.time];
  const opponent = duel && [face(duel.who), rivalName(duel.who), duel.rivalTime];
  const vs = duel ? `<div class="outcome">
    <div class="total"><i>${r.rank}</i><div><small>${record ? "NEW BEST!" : "SCORE"}</small><strong>${number(r.score)}</strong></div></div>
    ${(winner ? [player, opponent] : [opponent, player]).map(([src, who, time], i) => `<div class="finisher"><b>${i + 1}</b><img src="${src}" alt="">${who}<strong>${clock(time)}</strong></div>`).join("")}
    </div>` : "";
  const note = unlocked ? "なるとの勝負が解放された！" : duel ? (winner ? duel.gap.toFixed(1) + "秒差で勝利！" : "あと " + duel.gap.toFixed(1) + " 秒！") :
    !r.perfect ? "着地は輪が重なる瞬間を狙おう！" : !r.tricks ? "大ジャンプの後に左右で回転！" : "次は本番でヌールと勝負！";
  const progress = awardNote ? `<p class="note">${escapeText(awardNote)}</p>` : "";
  const secondary = state.embedded ? btn("exit", "砂丘を下りる")
    : duel ? (unlocked ? btn("challenge", "なると勝負") : btn("race", pinned ? "再レース" : "別コース")) : btn("retry", "再練習");
  return panel(title, duel ? (r.tier ? label(r.tier) : "VS なる") + "　/　" + r.courseName : "PRACTICE", `
    ${vs}${grid}<p class="note">${note}</p>${progress}
    ${duel ? start("retry", "もう一度") : start("race", "本番へ")}
    <div class="pair">${btn("home", "メニュー")}${secondary}</div>`);
}

const escapeText = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
