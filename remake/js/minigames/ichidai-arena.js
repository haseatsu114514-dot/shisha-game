// 一台勝負。対戦の状態は卓の中だけに持ち、本編のデータへ書き込まない。
import { initSideArea } from "../core/side-area.js";
import { calmFlash } from "../core/transition-kit.js";
import { DB } from "../core/data.js";
import { preloadBgm, playBgm, stopBgm, unlockAudio } from "../core/audio.js";
import { CARDS, COMMON, LEADERS } from "./ichidai-cards.js";
import { art, card, btn, face, icon, back, coverArt, stars, detail } from "./ichidai-artwork.js";
import { soundDesk } from "./ichidai-sound.js";
import { smokeLayer } from "./ichidai-smoke.js";
import { guidebook } from "./ichidai-guidebook.js";
import { openTable } from "./ichidai-tabletop.js";

initSideArea({ stage: document.getElementById("stage"), standalone: true });
const root = document.getElementById("ichidai-app");
root.id = "blend";
root.innerHTML = '<div class="scene"></div><canvas class="mist"></canvas><dialog></dialog>';
const scene = root.querySelector(".scene"), panel = root.querySelector("dialog");
const desk = soundDesk(), smoke = smokeLayer(root.querySelector("canvas"));
const query = new URLSearchParams(location.search);
const setup = { hero: "hajime", foe: "adam", level: 1 };
const levels = ["入門", "標準", "強敵"];
const ids = Object.keys(LEADERS);
for (const key of ["hero", "foe"]) if (ids.includes(query.get(key))) setup[key] = query.get(key);
if (setup.hero === setup.foe) setup.foe = ids.find(id => id !== setup.hero);
if (/^[0-2]$/.test(query.get("level"))) setup.level = +query.get("level");
if (query.has("seed") && Number.isFinite(+query.get("seed"))) setup.seed = +query.get("seed");
let table, resume, muted = false, hints = true, music = false;
try { muted = Boolean(JSON.parse(localStorage.getItem("suien_remake_config"))?.mute); } catch { /* 保存不可でも遊べる */ }
desk.mute(muted);
DB.manifest.bgm = ["bgm_judging.bgm"];
function unlock() {
  if (muted) return;
  desk.unlock();
  if (music) return;
  music = true;
  unlockAudio({ warm: false });
  playBgm("bgm_judging");
}
void preloadBgm("bgm_judging");
root.addEventListener("pointerdown", unlock, { passive: true });
root.addEventListener("keydown", unlock);
function silence() {
  muted = !muted;
  desk.mute(muted);
  if (muted) { music = false; stopBgm(.14); } else unlock();
  for (const b of root.querySelectorAll('[data-test="ichi-audio"]')) {
    b.innerHTML = icon(muted ? "muted" : "sound");
    b.setAttribute("aria-label", muted ? "音を出す" : "消音する");
  }
}
const audioKey = () => btn("audio", icon(muted ? "muted" : "sound"), "coin", `aria-label="${muted ? "音を出す" : "消音する"}"`);
function close() {
  if (!panel.open) return;
  panel.close();
  panel.innerHTML = "";
  const after = resume;
  resume = null;
  after?.();
}
function modal(title, content, after) {
  panel.setAttribute("aria-label", title);
  panel.innerHTML = `<div class="panel-head"><h2>${title}</h2>${btn("close", icon("close"), "coin", 'aria-label="閉じる"')}</div>
    <div class="panel-body">${content}</div>`;
  resume = after;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
panel.addEventListener("cancel", e => { e.preventDefault(); close(); });
panel.addEventListener("click", e => {
  const r = panel.getBoundingClientRect();
  if (e.target === panel && (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom)) close();
});
function home() {
  table?.destroy();
  table = null;
  smoke.clear();
  const hero = LEADERS[setup.hero], foe = LEADERS[setup.foe];
  const fan = ["adam", "minto", "ageha"];
  scene.innerHTML = `<section class="front">
    <div class="cover"><img src="${coverArt}" alt="" draggable="false"></div>
    <div class="dust"></div>
    <header class="front-top"><b>水煙前線 <small>− EN:CODE −</small></b>${audioKey()}</header>
    <div class="showcase" aria-hidden="true">${fan.map(id => `<div>${card(id)}</div>`).join("")}</div>
    <div class="mast"><h1>一台勝負</h1><div>${stars()} ICHIDAI SHOBU ${stars()}</div></div>
    <div class="front-foot">
      ${btn("duelists", `${face(hero.id)} ${hero.name} <i>VS</i> ${foe.name} ${face(foe.id)} ${icon("next")}`, "pairing")}
      ${btn("menu-quick", `${icon("star")}対戦開始${icon("star")}`, "royal go")}
      <nav>${btn("decks", icon("cards") + "デッキ選択", "secondary")}${btn("help", icon("book") + "遊び方", "secondary")}</nav>
    </div>
  </section>`;
  if (!calmFlash()) smoke.haze(root.clientWidth * .25, root.clientHeight * .46, "#6fffe2");
}
function deckTab(id) {
  const lead = LEADERS[id], deck = [...COMMON, ...lead.extras].sort((a, b) => CARDS[a].cost - CARDS[b].cost);
  return `<div class="deck-hero" style="--pic:url('../${art(id)}')">
    ${face(id)}<div><small>${lead.title}</small><h3>${lead.name}</h3>${lead.style}</div>
    </div><div class="skill-copy"><b>${icon("crown")} ${lead.skill}</b>　${lead.text}</div>
    <div class="collection-label">デッキ <strong>20枚</strong><small>札をタップで詳細</small></div>
    <div class="collection">${[...new Set(deck)].map(key => {
      const n = deck.filter(v => v === key).length;
      return btn("read-" + key, card(key) + (n === 1 ? "" : `<b>×${n}</b>`), "", `aria-label="${CARDS[key].name}"`);
    }).join("")}</div>`;
}
let draft;
function editor(side = "hero") {
  const { hero, foe, level } = draft;
  const buttons = ids.map(id => btn("set-" + id, `${face(id)}<span>${LEADERS[id].name}</span>`, "choice", `aria-pressed="${draft[side] === id}"`));
  modal("対戦設定", `<div class="tabs">
    ${btn("side-hero", "自分　" + LEADERS[hero].name, "", `aria-pressed="${side === "hero"}"`)}
    ${btn("side-foe", "相手　" + LEADERS[foe].name, "", `aria-pressed="${side === "foe"}"`)}</div>
    <div class="choices">${buttons.join("")}</div>
    <div class="grade">CPU ${levels.map((v, i) => btn("level-" + i, v, "", `aria-pressed="${level === i}"`)).join("")}</div>
    ${deckTab(draft[side])}
    <div class="apply">${btn("apply", "この組み合わせに決定", "royal")}</div>`);
  panel.dataset.side = side;
}
let returnScroll = 0;
function configure(name) {
  const [act, id] = name.split("-");
  const side = panel.dataset.side;
  if (act === "side") editor(id);
  else if (act === "level") { draft.level = Number(id); editor(side); }
  else if (act === "set") {
    if (draft[side] !== id) {
      const other = side === "hero" ? "foe" : "hero";
      if (draft[other] === id) draft[other] = draft[side];
      draft[side] = id;
    }
    editor(side);
  } else if (act === "read") {
    returnScroll = panel.querySelector(".panel-body").scrollTop;
    modal("カード詳細", `<div class="library-card">${card(id)}</div>${detail(id)}
      ${btn("return", "デッキに戻る", "secondary broad") }`, () => {
      editor(side);
      panel.querySelector(".panel-body").scrollTop = returnScroll;
    });
  } else if (act === "return") close();
  else if (act === "apply") { Object.assign(setup, draft); close(); home(); }
}
function start() {
  close();
  table?.destroy();
  smoke.clear();
  table = openTable({ setup: { ...setup }, root, scene, panel, smoke, desk, modal, close, showHints: () => hints });
}
function pause() {
  const status = () => `<p class="duel-title">${LEADERS[setup.hero].name}　VS　${LEADERS[setup.foe].name}　・　${levels[setup.level]}</p>
    <div class="sound-row">${btn("hints", "操作ガイド　" + (hints ? "オン" : "オフ"), "secondary")}${audioKey()}</div>
    ${btn("close", "対戦に戻る", "royal broad")}
    ${btn("resign", "対戦をやめる", "plain broad") }`;
  modal("対戦メニュー", status());
}
root.addEventListener("click", event => {
  const b = event.target.closest("button[data-test]");
  if (event.target.closest("button[data-guide]")) desk.play("tap");
  if (!b || b.disabled || event.defaultPrevented) return;
  const name = b.dataset.test.slice(5);
  if (name === "audio") { silence(); return; }
  if (!b.closest(".duel")) desk.play("tap");
  if (name === "close") close();
  else if (name === "help") {
    modal("遊び方", '<div class="guide-content"></div>');
    guidebook(panel.querySelector(".guide-content"));
  } else if (name === "menu-quick" || name === "replay") start();
  else if (name === "decks" || name === "duelists") {
    draft = { ...setup };
    editor(name === "duelists" ? "foe" : "hero");
  } else if (name === "pause") pause();
  else if (name === "hints") { hints = !hints; table?.refresh(); pause(); }
  else if (name === "resign" || name === "home") { close(); home(); }
  else if (table) table.click(name);
  else configure(name);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !panel.open && table) {
    e.preventDefault();
    if (!table.cancel()) pause();
  }
});
home();
