import { createSound } from "./sound.js";
import { Play, tiles } from "./play.js";
import { DIVISIONS, KILLS, canCall, killState } from "../../js/minigames/axe-model.js";
import { AXE_EQUIPMENT, axeEffect } from "../../js/minigames/axe-equipment.js";
import { COMPANIONS } from "../../js/minigames/axe-companions.js";
import { adamUnlocked, recordAdamUnlock } from "../../js/minigames/axe-secret-boss.js";
import { killPlaces } from "../../js/minigames/axe-presentation.js";
import { icon, portrait, titles, help } from "./ui.js";

const game = document.querySelector("#game");
const sound = createSound();
let muted = false;
function home() {
  game.innerHTML = `<section class="screen home">
    <div class="topbar">
      <div class="brand"><b>AXE</b> THROWING BAR</div>
      <button class="square" data-action="sound" aria-label="サウンド">${icon(muted ? "mute" : "sound")}</button>
    </div>
    <div class="cover">
      <img class="hero" src="${portrait("hiyori", "axe_throw")}" alt="ひより">
      <h1 class="logo"><img src="logo.svg" alt="AXE RUSH"><span>斧投げ</span></h1>
    </div>
    <div class="menu">
      <button class="playbtn primary" data-mode="league">${icon("trophy")}<span>10投チャレンジ<small>SCORE ATTACK</small></span>${icon("arrow")}</button>
      <div class="pair">
        <button class="playbtn" data-mode="practice">${icon("target")}<span>3投練習<small>PRACTICE</small></span></button>
        <button class="playbtn" data-mode="versus">${icon("swords")}<span>対戦<small>VERSUS</small></span></button>
      </div>
      <button class="lesson" data-mode="lesson"><img src="${portrait("maki")}" alt="">マキの1投レッスン${icon("arrow")}</button>
    </div>
  </section>`;
}
let play,
  options,
  busy = false;
home();
const memory = new Map();
const storage = {
  getItem(k) {
    try {
      return memory.get(k) ?? localStorage.getItem("axe-night:" + k);
    } catch {
      return memory.get(k);
    }
  },
  setItem(k, v) {
    memory.set(k, v);
    try {
      localStorage.setItem("axe-night:" + k, v);
    } catch {}
  },
};
const modal = document.createElement("dialog");
document.body.append(modal);
function close() {
  modal.close();
  play?.pause(false);
  if (play) document.activeElement?.blur();
}
function sheet(title, content, footer = "", dismiss = true) {
  play?.pause(true);
  modal.innerHTML = `<header><h2>${title}</h2>${dismiss ? `<button class="square" aria-label="閉じる" data-action="close">${icon("close")}</button>` : ""}</header>
    <div class="body">${content}</div>${footer ? `<footer>${footer}</footer>` : ""}`;
  modal.setAttribute("aria-label", title);
  modal.dataset.dismiss = dismiss;
  if (!modal.open) modal.showModal();
}
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  if (modal.dataset.dismiss === "true") close();
});

function setup() {
  const { mode, opponent, gearId } = options;
  const vs = mode === "versus";
  const group = (label, key, items) =>
    `<h3>${label}</h3><div class="group">${Object.entries(items)
      .map(
        ([value, text]) =>
          `<button data-key="${key}" data-value="${value}" aria-pressed="${String(options[key]) === value}">${text}</button>`
      )
      .join("")}</div>`;
  const who = vs
    ? adamUnlocked(storage)
      ? { hiyori: "ひより", adam: "アダム" }
      : { hiyori: "ひより" }
    : { hiyori: "ひより", shark: "サメちゃん" };
  sheet(
    titles[mode],
    `
    ${group(vs ? "対戦相手" : "応援", "opponent", who)}
    ${vs ? (opponent === "adam" ? "<p>裏ボス戦</p>" : group("強さ", "difficulty", { easy: "やさしい", normal: "ふつう", hard: "むずかしい" })) : ""}
    ${vs ? group("本数", "bestOf", { 1: "1ゲーム", 3: "2本先取" }) : ""}
    ${mode === "practice" ? "" : group("部門", "division", Object.fromEntries(Object.entries(DIVISIONS).map(([k, v]) => [k, v.name]))) + `<p>${DIVISIONS[options.division].note}</p>`}
    <h3>斧を選ぶ</h3>
    <select aria-label="斧を選ぶ">${Object.values(AXE_EQUIPMENT)
      .map((g) => `<option value="${g.id}" ${gearId === g.id ? "selected" : ""}>${g.short || g.name}</option>`)
      .join("")}</select>
    <p id="gear">${axeEffect(AXE_EQUIPMENT[gearId])}</p>`,
    `<button class="square" data-action="help" aria-label="遊び方">${icon("help")}</button><button class="playbtn primary" data-action="start">${icon("play")}始める</button>`
  );
}
modal.addEventListener("change", (e) => {
  options.gearId = e.target.value;
  modal.querySelector("#gear").textContent = axeEffect(AXE_EQUIPMENT[options.gearId]);
});

async function dialogue({ mode, tutorial, opponent }) {
  if (!tutorial && mode !== "versus") return null;
  const file = tutorial ? "axe_tutorial" : "axe_versus";
  const data = await (await fetch(`../../../data/dialogue/${file}.json`)).json();
  const lines = tutorial
    ? data.dialogues.flatMap((d) => d.lines)
    : (opponent === "adam" ? data.axe_versus.adam : data.axe_versus).lines;
  return Object.fromEntries(lines.map((l) => [l.id, l.text]));
}
async function start() {
  busy = true;
  play?.destroy();
  play = null;
  modal.close();
  game.inert = true;
  try {
    const lines = await dialogue(options);
    sound.play("start");
    play = new Play(game, options, { sound, lines, finish });
    if (document.hidden) pause();
  } catch (error) {
    console.error(error);
    home();
    sheet("読み込めませんでした", "<p>接続を確かめて、もう一度お試しください。</p>");
  } finally {
    game.inert = false;
    busy = false;
  }
}
function goals(s) {
  if (!s.challenges.length) return "";
  return (
    "<h3>チャレンジ</h3>" +
    s.challenges
      .map(
        (g) =>
          `<p class="goal ${g.state}"><span>${g.label}</span><b>${g.state === "done" ? "達成" : g.state === "failed" ? "―" : g.value + "/" + g.goal}</b></p>`
      )
      .join("")
  );
}
function pause() {
  const s = play.session;
  sheet(
    "一時停止",
    `<p>${titles[s.tutorial ? "lesson" : s.mode]} ・ ${DIVISIONS[s.division].name} ・ ${AXE_EQUIPMENT[s.gearId].short || "店の斧"}</p>
    ${s.match ? `<h3>あなた</h3><div class="slots">${tiles(s.shots, 10)}</div><h3>${COMPANIONS[s.opponent].name}</h3><div class="slots">${tiles(s.match.opponent, 10)}</div>` : ""}
    ${goals(s)}
    <div class="group utility"><button data-action="help">遊び方</button><button data-action="sound">音 ${muted ? "OFF" : "ON"}</button></div>
    <button class="back" data-action="leave">ゲームをやめる</button>`,
    '<button class="playbtn primary" data-action="close">再開</button>'
  );
}
function call() {
  const s = play.session,
    n = s.rules.throws,
    state = killState(s.shots, n);
  sheet(
    "キルショット",
    `<p>残り ${state.remaining} 回　中心 <b>8点</b> ・ 外側 <b>7点</b></p>
    <p>宣言した青以外は0点。成功した高さは左右とも閉じます。${state.mustRow ? "追加分は直前と反対の高さ限定。" : ""}</p>
    <div class="pair choices">${KILLS.map((k) => `<button class="playbtn" data-kill="${k.id}" ${canCall(k.id, s.shots, n) ? "" : "disabled"}>${icon("diamond")}${killPlaces[k.id]}</button>`).join("")}</div>`,
    '<button class="playbtn" data-kill="">宣言しない</button>'
  );
}
function finish(result) {
  const { title, match, series, stats, total, maximum, rank, tutorial, completed } = result;
  const unlock = !adamUnlocked(storage) && recordAdamUnlock(result, storage);
  const gameResult = series?.games.at(-1);
  const victory = series?.winner || gameResult?.winner;
  const heading = tutorial ? "レッスン完了" : match ? (victory === "player" ? "勝利！" : "敗北") : "リザルト";
  const line = play.speak("summary");
  const key = [options.mode, options.division, options.gearId].join("/");
  const best = Number(storage.getItem(key)) || 0;
  if (!match && !tutorial && total > best) storage.setItem(key, String(total));
  sound.play((match ? victory === "player" : rank !== "D") ? "win" : "lose");
  sheet(
    heading,
    `<div class="results">
    ${
      match
        ? `<h3>あなた　${match.playerTotal} – ${match.opponentTotal}　${COMPANIONS[options.opponent].name}</h3>
      ${match.suddenDeath ? `<p>サドンデス　${match.suddenDeath.rounds} 組目で決着</p>` : ""}
      ${series.bestOf === 3 ? `<p>ゲーム数　${series.wins.player} – ${series.wins.opponent}</p>` : ""}`
        : ""
    }
    ${
      completed
        ? `<div class="rank"><strong>${rank}</strong><span>${total}<small> / ${maximum} PT</small></span></div>
      <b>${title || "マキの1投レッスン"}</b>${!match && !tutorial ? `<p>${total > best ? "自己ベスト更新！" : "ベスト " + best + "点"}</p>` : ""}`
        : ""
    }
    ${unlock ? "<h3>アダムとの対戦を解放！</h3>" : ""}
    <div class="slots">${tiles(play.session.shots, play.session.rules.throws)}</div>
    ${match ? `<div class="slots">${tiles(match.opponent, 10)}</div>` : ""}
    <p>ブル ${stats.bulls}　キル ${stats.killshots}　平均 ${stats.average} 点</p>
    <p class="quote"></p></div>${goals(play.session)}`,
    completed
      ? '<button class="playbtn" data-action="home">タイトル</button><button class="playbtn primary" data-action="start">もう一度</button>'
      : '<button class="playbtn primary" data-action="next">次のゲーム</button>',
    false
  );
  modal.querySelector(".quote").textContent = line?.text || "";
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || busy) return;
  const { mode, action, key, value, kill } = btn.dataset;
  if (!mode && !action && !key && kill === undefined) return;
  if (action === "sound") {
    muted = !muted;
    sound.mute(muted);
  }
  sound.unlock();
  sound.play("tap");
  if (mode) {
    options = {
      mode,
      opponent: "hiyori",
      division: mode === "practice" ? "rec" : "am",
      bestOf: 1,
      difficulty: "normal",
      gearId: "house",
    };
    if (mode === "lesson") {
      options = { mode: "practice", tutorial: true };
      start();
    } else setup();
  } else if (key) {
    options[key] = key === "bestOf" ? Number(value) : value;
    if (key === "opponent") options.difficulty = value === "adam" ? "secret" : "normal";
    setup();
    modal.querySelector(`[data-key="${key}"][aria-pressed=true]`).focus({ preventScroll: true });
  } else if (kill !== undefined) {
    close();
    play.declare(kill || null);
  } else
    switch (action) {
      case "close":
        close();
        break;
      case "start":
        start();
        break;
      case "sound":
        if (play) btn.textContent = muted ? "音 OFF" : "音 ON";
        else btn.innerHTML = icon(muted ? "mute" : "sound");
        break;
      case "help":
        sheet("遊び方", help, '<button class="playbtn" data-action="back">戻る</button>', false);
        break;
      case "back":
        play ? pause() : setup();
        break;
      case "focus":
        play.focus();
        break;
      case "reset":
        play.reset();
        break;
      case "call":
        call();
        break;
      case "pause":
        pause();
        break;
      case "leave":
        sheet(
          "ゲームをやめますか？",
          "<p>途中の記録は残りません。</p>",
          '<button class="playbtn" data-action="home">やめる</button><button class="playbtn primary" data-action="close">続ける</button>'
        );
        break;
      case "home": {
        const result = play.session.result();
        play.destroy();
        play = null;
        modal.close();
        if (window.parent !== window && location.origin !== "null") {
          window.parent.postMessage({ type: "axe-night-result", result }, location.origin);
        }
        home();
        break;
      }
      case "next":
        play.session.nextGame();
        play.turn();
        close();
        break;
    }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.repeat) return;
  if (modal.open && modal.querySelector("[data-action=back]")) {
    e.preventDefault();
    play ? pause() : setup();
  } else if (play && !modal.open) {
    e.preventDefault();
    pause();
  }
});
document.addEventListener("visibilitychange", () => {
  sound.pause(document.hidden);
  if (document.hidden && play && !modal.open) pause();
});
window.addEventListener("blur", () => {
  if (play && !modal.open) pause();
});
