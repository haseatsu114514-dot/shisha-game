import { difference } from "./splits.js";
import { face, rivalName, scenery } from "./art.js";
import { toKmh } from "./race.js";
import { icon } from "./icons.js";
import { TIER_LABEL, TIERS } from "../../js/core/play-tiers.js";

export const levels = [...TIERS, "naru"];
export const label = level => TIER_LABEL[level] || "なる";
export const number = n => n.toLocaleString("en-US");
export function clock(t, detailed = false) {
  const scale = detailed ? 100 : 10;
  const ticks = Math.round(t * scale);
  return Math.floor(ticks / (60*scale)) + ":" + String(Math.floor(ticks / scale) % 60).padStart(2, "0")
    + "." + String(ticks % scale).padStart(detailed ? 2 : 1, "0");
}

export function marginText(duel, photo) {
  if (!photo) return duel.gap.toFixed(1) + "秒差";
  if (!photo.gap) return "同タイム";
  // 写真と順位表の両方で、百分の一秒にそろえた通過時刻同士を引く。
  const ticks = Math.abs(Math.round(photo.time*100) - Math.round(photo.rivalTime*100));
  return ticks ? (ticks/100).toFixed(2) + "秒差" : "0.01秒未満の差";
}

const btn = (id, text, cls = "") => `<button class="slab ${cls}" data-do="${id}"><span>${text}</span></button>`;
const start = (id, text) => btn(id, text + icon("right") + icon("right"), "primary");
const helpButton = () => btn("help", icon("book") + "遊び方");
export const soundButton = muted => `<button class="audio" aria-label="${muted ? "音を出す" : "消音"}" data-do="sound">${icon(muted ? "mute" : "sound")}</button>`;

// 選んだ段の案内と、ヌールにもう一度話しかけたときの滑り方のコツ。
const briefings = {
  easy: {
    intro: ["smile", "初級は岩が少ないよ。", "ハジメ、私より先にゴールできる？"],
    tip: ["normal", "岩を見てると、そっちに行っちゃうよ。", "ほら、通りたい隙間のほうを見て。"],
  },
  normal: {
    intro: ["normal", "中級は、岩の間を縫って滑るよ。", "そろそろ私も飛ばしていい？"],
    tip: ["smile", "水色の台で跳んで、輪が重なったら", "「着地」！　そこで私を抜けるかも。"],
    locked: ["smile", "まずは初級で私に勝ってみて。", "そしたら、岩の多い中級に行こう！"],
  },
  hard: {
    intro: ["serious", "上級は岩だらけだよ。", "私も一回転、決めていくからね！"],
    tip: ["blush", "金色の砂でブーストすると速いよ。", "……って、私が教えちゃダメか！"],
    locked: ["surprise", "もう上級に行きたいの？", "ふふっ、中級で私に勝ったらね。"],
  },
  naru: {
    intro: ["surprise", "次はなるが相手だよ。", "あの二回転、私も教わりたいな。"],
    tip: ["serious", "なるに追いつくなら、稲妻を狙って。", "加速中に取れば、ブーストが延びるよ！"],
  },
};

export function brief(screen, target, topic = "intro") {
  const [mood, first, second] = briefings[target][topic];
  const talk = screen.querySelector(".conversation");
  const portrait = talk.querySelector(".noor");
  // 表情は同じ img で差し替え、次の絵が届いてからリアクションを始める。
  const image = portrait.querySelector("img");
  image.onload = () => { portrait.dataset.expression = mood; };
  image.src = `img/sprites/character_variants/new/handdrawn/noor/chr_noor_${mood}.webp`;
  talk.querySelector(".line-text").innerHTML = `<span>${first}</span><span>${second}</span>`;
  talk.dataset.do = topic === "intro" ? "tip" : "intro";
  talk.querySelector("small").innerHTML = (topic === "intro" ? "コツを聞く" : "説明に戻る") + icon("right");
}

export function selectLevel(screen, state) {
  const { level, best } = state;
  brief(screen, level);
  for (const button of screen.querySelectorAll("[data-level]")) {
    button.setAttribute("aria-pressed", button.dataset.level === level);
  }
  const record = best[level];
  screen.querySelector(".record b").textContent = record ? record.rank + " " + number(record.score) : "—";
  screen.querySelector(".match strong").textContent = rivalName(level);
  screen.querySelector(".challenge").textContent = level === "naru" ? "なると勝負！" : label(level) + "で勝負！";
}

export function menu({ naru, muted, tiers, cleared, naruSlot, embedded }) {
  return `<h1 class="mark"><img src="previews/sandboard-astra/mark.svg" alt="DESERT RIDE"><small>サンドボード</small></h1>
  <div class="menu-tools">${soundButton(muted)}${embedded ? '<button class="audio" data-do="exit" aria-label="砂丘を下りる">×</button>' : ""}</div>
  <button class="conversation">
    <span class="dune-view"><span class="noor"><img alt=""></span></span>
    <span class="talk">
      <b>${icon("flag")}ヌール</b>
      <span class="line-text" aria-live="polite"></span>
      <small></small>
    </span>
  </button>
  <div class="pit">
    <div class="match">
      <i>VS</i><strong></strong>
      <span class="record">BEST <b></b></span>
    </div>
    <div class="levels" role="group" aria-label="難易度">${levels.filter(id => id !== "naru" || naruSlot).map(id => {
      const extra = id === "naru";
      const locked = extra ? !naru : !tiers.includes(id);
      return `<button data-do="${locked ? extra ? "locked" : "tier-lock" : id}" data-level="${extra && locked ? "extra" : id}" ${extra && locked ? "aria-label='隠しレース'" : locked ? `aria-label="${label(id)}（まだ選べません）"` : ""}>
        ${locked ? icon("lock") + (extra ? "???" : label(id)) : extra ? "EX" : label(id) + (cleared.includes(id) ? " ✓" : "")}
      </button>`;
    }).join("")}</div>
    ${start("race", '<b class="challenge"></b>')}
    <div class="pair">${btn("practice", icon("flag") + "練習")}${helpButton()}</div>
  </div>`;
}

export function panel(title, sub, body) {
  return `<div class="panel"><small>${sub}</small><h2>${title}</h2>${body}</div>`;
}
export function pause({ muted, reduced, embedded }) {
  return panel("一時停止", "PAUSED", `
    <div class="prefs">${soundButton(muted)}<button data-do="motion" aria-pressed="${reduced}">演出軽減　${reduced ? "ON" : "OFF"}</button></div>
    ${start("resume", "再開する")}${helpButton()}${btn("retry", "最初から")}${btn("home", "メニューへ")}${embedded ? btn("exit", "砂丘を下りる") : ""}`);
}
export function guide(locked, state, fromPause = false) {
  const hint = locked ? "誰が来るか、気になる？<br>私に勝ったら紹介するね！"
    : "私より先にゴールしてね！" + (state.embedded ? "" : "<br>中級か上級で勝てば次の相手だよ。");
  // 本編（embedded）では段と隠しレースの開き方を書かない（2026-12-19 オーナー「初級からやっていけばあくって分かる」）
  const condition = state.embedded ? "" : "中級か上級でヌールに勝つと隠しレースが開きます。";
  const lessons = `
    <p><b>左右で岩をよけよう</b>急坂で加速。カーブは内側へ。<br>岩すれすれで得点アップ！</p>
    <p><b>水色の台でジャンプ！</b>空中で左か右を長押しして回転！<br>「離す！」の後、白線が黄色に入ったら「着地」！</p>
    <p><b>25%からブーストで岩を砕こう</b>長押しで連続。深い砂で止まるよ。<br>転んだら黄色い輪が消える前に「復帰」！<br>25%未満でも残り全部で復帰できるよ。</p>
    <p><b>稲妻で25%補給</b>ブースト中なら最大0.75秒延長。<br>金色の砂でブーストすると最高速だよ！</p>
    `;
  return panel(locked ? "隠しレース" : "遊び方", locked ? "ヌールの秘密" : "ヌールのレッスン", `
    <div class="guide">
    <div><img src="${face("noor")}" alt="ヌール"><b>${hint}</b></div>
    ${locked ? (condition ? `<p>${condition}</p>` : "") : lessons}
    ${state.tierNotes?.hard ? "<p>上級の初クリアで経験値がもらえます。</p>" : ""}
    ${state.legacyBest ? `<p>旧コースの記録 ${number(state.legacyBest.score)}点 ／ ${state.legacyBest.rank}</p>` : ""}
    </div>${fromPause ? btn("back-to-pause", "一時停止に戻る", "primary") : btn("home", "戻る", "primary")}`);
}

export function results(r, record, unlocked, pinned, stats, state, awardNote, delta, reply, photo) {
  const duel = r.race;
  const winner = duel?.won;
  const title = duel ? (winner ? "VICTORY" : "FINISH") : "練習完了";
  const stat = (label, value) => `<div><span>${label}</span><b>${value}</b></div>`;
  const grid = `<div class="stats">${stat("最高速度", Math.round(toKmh(stats.topSpeed))+" km/h")}${stat("稲妻", stats.bolts)}${stat("最高コンボ", r.maxCombo)}${stat("最大回転", r.bestTrick + "°")}${stat("完璧な着地", r.perfect)}${stat("ブースト", r.boosts)}${stat("岩の粉砕", r.smashed)}${stat("転倒", r.falls)}</div>`;
  const player = [face("hajime"), "はじめ", photo?.time ?? r.time];
  const opponent = duel && [face(duel.who), rivalName(duel.who), photo?.rivalTime ?? duel.rivalTime];
  const vs = duel ? `<div class="outcome">
    <div class="total"><i>${r.rank}</i><div><small>${record ? "NEW BEST!" : "SCORE"}</small><strong>${number(r.score)}</strong></div></div>
    ${(winner ? [player, opponent] : [opponent, player]).map(([src, who, time], i) => `<div class="finisher"><b>${i + 1}</b><img src="${src}" alt="">${who}<strong>${clock(time, !!photo)}</strong></div>`).join("")}
    </div>` : "";
  let feedback;
  if (duel) {
    const [mood, line] = reply;
    const margin = photo ? marginText(duel, photo) + (winner ? "で勝利！" : " 惜しい！")
      : winner ? duel.gap.toFixed(1) + "秒差で勝利！" : "あと " + duel.gap.toFixed(1) + " 秒！";
    feedback = `<div class="verdict"><b>${margin}</b>${delta === null ? "" : `<span class="${delta < 0 ? "faster" : ""}">${difference(delta)}</span>`}</div>
      <div class="reply" data-mood="${mood}"><img src="${scenery}shout_${duel.who}.webp" alt="${rivalName(duel.who)}"><p>${line}</p></div>
      ${unlocked ? '<p class="note">なるとの勝負が解放された！</p>' : ""}`;
  } else {
    const tip = !r.perfect ? "着地は輪が重なる瞬間を狙おう！" : !r.tricks ? "大ジャンプ中、左か右を長押しで回転！" : "次は本番でヌールと勝負！";
    feedback = `<p class="note">${tip}</p>`;
  }
  const progress = awardNote ? `<p class="note">${escapeText(awardNote)}</p>` : "";
  const secondary = state.embedded ? btn("exit", "砂丘を下りる")
    : duel ? (unlocked ? btn("challenge", "なると勝負") : btn("race", pinned ? "再レース" : "別コース")) : btn("retry", "再練習");
  return panel(title, duel ? (r.tier ? label(r.tier) : "VS なる") + "　/　" + r.courseName : "PRACTICE", `
    ${vs}${feedback}${grid}${progress}
    ${duel ? start("retry", "もう一度") : start("race", "本番へ")}
    <div class="pair">${btn("home", "メニュー")}${secondary}</div>`);
}

const escapeText = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
