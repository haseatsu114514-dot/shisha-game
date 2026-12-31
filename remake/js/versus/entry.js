// タイトルと選択画面は、作業台や会話のデータが届く前から操作できる。
import { installRotateGuard, isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { createPlayTimer, formatPlayTime } from "./timer.js";
import { createEarlyAudioUnlock } from "./audio-prime.js";
import { installPressFeel } from "../looks/vertical/press-feel.js";
import { installPhraseWrap } from "../core/phrase-wrap.js";
import { el } from "../core/util.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { characterCrest, graphicIntro } from "../vn/intro-graphic.js";
import { judgeEntries, openJudgeSheet } from "./judges.js";
import { judgesButton } from "./judges-button.js";
import { selectionPortrait } from "./guests.js";
import { castArt, castName } from "./cast.js";
import { victoryMark } from "./victory-mark.js";
import { FINAL, TRUE_FINAL, RIVALS, rivalsForRound, FLAVORS, freshProgress, loadProgress, canSelectFighter, level, levelGain,
  nextOpponent, completeMatch, awardCoins, isFinalBattle, storyBoss, lossCount, SSS_SCORE } from "./rules.js";
import { maybeTutorial, openGacha } from "./gacha.js";
import { VS_OFFICIAL_X_URL } from "./links.js";

installRotateGuard();
installPhraseWrap(); // 画面の文字を語の途中で折らない（#6356）
const root = document.getElementById("versus");
// 主操作と設定・データ用の書体を個別に切り替える。片方が遅くても操作を待たせない。
for (const [font, ready] of [
  ['700 20px "PixelMplus12"', "vs-pixel-ready"],
  ['400 20px "Suien Dot"', "vs-dot-ready"],
]) {
  document.fonts?.load(font, "対戦").then(faces => {
    if (faces.length) root.classList.add(ready);
  }).catch(() => {}); // 失敗時は従来の太字のまま。
}
let progress = loadProgress();
const timer = createPlayTimer(() => progress);
// 背景は縦の画面に映る中央だけを切り出した物を使う（元の横長の絵は、4分の3が画面の外だった。#6113 の9）。
const TALL_WALLS = new Set(["naru", "ageha", "minto"]);
const artId = id => id === TRUE_FINAL.id ? FINAL.id : id;
const art = id => {
  const poster = graphicIntro(artId(id), "vertical-poster");
  return TALL_WALLS.has(id) ? { ...poster, background: `img/ui/versus/wall-${id}.webp` } : poster;
};
// タイトルの裏で選択画面の絵をデコードする。表示時にもその要素を使い、再読込を避ける。
function preload(src, cls, fetchpriority = "auto") {
  const image = el("img." + cls, { fetchpriority, src, alt: "" });
  image.decode?.().catch(() => {}); // 未完了でも選択はでき、画像は届き次第表示する。
  return image;
}
function faceOf(id) {
  const owner = castArt(id, ".sv-portrait");
  owner.decode?.().catch(() => {});
  return el("span.sv-face", [
    preload(art(id).background, "sv-scene", "low"), preload(characterCrest(artId(id)), "sv-shop-seal"), owner,
  ]);
}
// すぐスタートされた場合も、選択画面から同じ絵を要求できる。タイトルの読込を待たせない。
const cards = new Map();
function cardFor(rival) {
  if (!cards.has(rival.id)) cards.set(rival.id, { face: faceOf(rival.id) });
  return cards.get(rival.id);
}
// 選択札を先に描き、対戦の準備で最初の操作を待たせない。
async function afterPaint() {
  await new Promise(requestAnimationFrame);
  // 選択札の読込中に対戦用のCSS・JSを一斉に展開しない。
  // 遅い回線で絵が届かないときも準備を進める。勝負を押した場合は prepare が即座に始まる。
  const faces = Array.from(root.querySelectorAll(".sv-face img"), img => img.decode?.());
  if (faces.length) await Promise.race([
    Promise.allSettled(faces), new Promise(resolve => setTimeout(resolve, 900)),
  ]);
  await new Promise(requestAnimationFrame);
}
// 報酬の箱が届くまでは、対戦札と同じ店の紋を押しておく。画像が来なくても紋と味の名は残る。
function rewardBox(slot, rival) {
  if (slot.box) return slot.box;
  const box = el("span.sv-box", { "aria-hidden": "true" }, [
    el("img", { src: characterCrest(rival.id), alt: "" }),
  ]);
  slot.box = box;
  // 一時的な失敗は記憶せず、別の店から戻った時だけ再試行する。
  const forget = () => { delete slot.box; };
  // 店と同じ台帳・表示寸法で読む。
  const pack = flavorPackageArt(rival.reward, 17.4, { unit: "cqw", fallback: () => el("span") });
  const image = pack.querySelector("img");
  if (image) {
    image.decoding = "sync";
    image.decode?.().catch(() => {});
    image.addEventListener("load", () => box.replaceChildren(pack), { once: true });
    image.addEventListener("error", forget, { once: true });
  } else forget();
  return box;
}
// 選択のたびに通信を始めず、店主の札と同じくデコード済みの要素を使い回す。
function judgeIcons(rival, entries) {
  const slot = cardFor(rival);
  return slot.guests ??= entries.map(({ portrait }) => {
    const image = preload(portrait, "sv-guest.pending", "low");
    image.addEventListener("load", () => image.classList.remove("pending"), { once: true });
    image.addEventListener("error", () => {
      if (slot.guests?.includes(image)) delete slot.guests;
    }, { once: true });
    return image;
  });
}
function warmDetails(rival) {
  if (navigator.connection?.saveData) return;
  judgeIcons(rival, judgeEntries(rival));
  if (rival.reward) rewardBox(cardFor(rival), rival);
}
const action = (label, onclick, cls = "sv-go") => el("button." + cls, { type: "button", text: label,
  onclick: () => { sound("confirm"); onclick(); } });
// 作業台の読込前から、本編の SE.uiCursor と同じ録音・標準音量で鳴らす。
const cursor = new Audio("../assets/audio/se/ui_cursor.wav");
cursor.volume = .22 * 3.75 * .7; // core/audio.js のゲイン × 録音補正 × 既定のSE音量
const sounds = new Map([["cursor", cursor]]);
function effectFor(name) {
  if (!sounds.has(name)) {
    const effect = new Audio("../assets/audio/se/versus/" + name + ".mp3");
    effect.volume = name === "enter" ? .62 : .35;
    sounds.set(name, effect);
  }
  return sounds.get(name);
}
effectFor("confirm");
function sound(name) {
  const effect = effectFor(name);
  effect.currentTime = 0;
  effect.play().catch(() => {}); // 消音や再生制限で選択を止めない。
}
// 曲は作業台と一緒に届く。まだなら、届いたときに今の画面の曲から始める。
// タイトルの最初のタップで iOS Safari の自動再生制限を同期的に解禁し、読込完了後に引き渡す。
const earlyAudio = createEarlyAudioUnlock();
let scene, bgm;
function music(name) {
  scene = name;
  bgm?.(name);
}
const title = root.querySelector(".sv-title");
// 先に台とロゴを描画。背景の二巡目に使う絵と選択札は同じファイルを使っている。
// 途中でタイトルを離れても、戻ったときには二巡目を再生できるようにしておく。
async function warmSelection() {
  const hero = title.querySelectorAll(".sv-rig img, .sv-title-mark img");
  await Promise.allSettled(Array.from(hero, image => image.decode?.()));
  // 一度描画を挟む。途中で押されたら cardFor が先に走り、選択画面から即座に読める。
  await new Promise(requestAnimationFrame);
  requestAnimationFrame(() => {
    title.classList.add("sv-gallery-ready");
    // 札の準備を先に行う。タイトル専用の写真が初めて映るのは3.7秒後。
    const initial = nextOpponent(progress);
    if (title.isConnected && initial) {
      RIVALS.forEach(cardFor);
      warmDetails(initial);
    }
    setTimeout(() => title.classList.add("sv-gallery-photos"), 1300);
  });
}
const sizes = root.querySelector(".sv-size");
const titleNotes = root.querySelector(".sv-title-notes");
const officialX = titleNotes?.querySelector(".sv-official-x");
if (officialX) officialX.href = VS_OFFICIAL_X_URL;
// GitHub Pages は静的配信のみ。対戦サーバーの有無は遊ぶ人にURLで指定させない。
const staticPages = location.hostname.endsWith(".github.io");
let invite;
async function roomsAvailable() {
  if (staticPages) return false;
  // 招待からは直接入る。接続が途切れても入力済みの合言葉で再試行できる。
  if (invite) return true;
  try {
    const response = await fetch("/api/versus/status", {
      mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    return response.ok && (await response.json())?.ok === true;
  } catch { return false; } // 対戦サーバーがなくてもCPU戦は遊べる。
}
const free = el("button.sv-free", { type: "button" }, [el("span", "対戦モード")]);
function syncInvite() {
  invite = staticPages ? null : /^#room=([a-z0-9]{6})$/i.exec(location.hash)?.[1];
  if (invite) free.dataset.invite = "1";
  else delete free.dataset.invite;
  free.lastElementChild.textContent = invite ? "招待を開く" : "対戦モード";
}
title.after(free);
const gachaBtn = el("button.sv-gacha-open", { type: "button" }, [el("span", "くじ")]);
free.after(gachaBtn);
gachaBtn.onclick = async () => {
  sound("confirm");
  progress = timer.atTitle();
  progress = await openGacha({ progress, sound, tutorial: !progress.gachaTutorial });
  await timer.save(progress);
};
// タイトルと対戦ボタンだけで上下移動。設定・本編にはキーを持ち越さない。
for (const button of [title, free]) {
  button.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (event.repeat) return;
    (button === title ? free : title).focus({ preventScroll: true });
    sound("cursor");
  });
}
function replaceInviteHash(hash = "") {
  try {
    history.replaceState(history.state, "", location.pathname + location.search + hash);
  } catch {
    // 履歴の書き換えが制限された場合も、ページを再読込せず末尾だけを替える。
    location.replace(hash || "#");
  }
}
function consumeInvite() {
  if (invite && location.hash.toLowerCase() === "#room=" + invite.toLowerCase()) replaceInviteHash();
  invite = null;
}
free.onclick = () => startFree();
async function startFree(challenge = false) {
  if (challenge) consumeInvite();
  else sound("confirm");
  window.removeEventListener("storage", resumeLabel);
  // 保存できなかった勝利も、タイトルに戻ったこの画面では有効。
  progress = timer.atTitle();
  const canSelect = id => canSelectFighter(progress, id);
  show(el("div.sv-wait", { role: "status", text: challenge ? "挑戦状を開いています…" : "対戦の準備中…" }));
  try {
    if (challenge) {
      const game = await prepare();
      await game.freeBattle({ show, sound, music, challenge, replaceInviteHash, canSelect });
    } else {
      const [{ playDuelMenu }, friends] = await Promise.all([import("./duel-menu.js"), roomsAvailable()]);
      await playDuelMenu({ show, sound, music, friends, invite, consumeInvite, canSelect, prepare: prepareFreeBattle });
    }
    if (challenge && location.hash.startsWith("#ghost=")) replaceInviteHash();
    returnToTitle(free);
  } catch (error) { failed(error); }
}
let cardAtTitle;
function returnToTitle(focusTarget = title) {
  // 選んだ絵柄と印刷済みの画像を、このタイトル滞在中だけ持つ。
  const sheet = root.querySelector(".sv-card");
  if (sheet?.querySelector("canvas")) cardAtTitle = { sheet, progress };
  // 要素と同じページを使い続け、全画面と表示設定、保存不可の端末での手元の記録を保つ。
  show(...[title, free, gachaBtn, sizes, titleNotes].filter(Boolean));
  syncInvite();
  resumeLabel();
  window.addEventListener("storage", resumeLabel);
  focusTarget.focus({ preventScroll: true });
}
function resumeLabel() {
  if (!title.isConnected || title.dataset.start === "pending") return;
  progress = timer.atTitle();
  const clear = progress.defeated.includes(TRUE_FINAL.id);
  const interrupted = progress.challenger && nextOpponent(progress);
  const resume = interrupted || progress.xp || progress.elapsedMs;
  const start = title.querySelector(".sv-start");
  start.textContent = "ストーリーモード";
  if (clear) {
    start.append(el("small", "記念カード"));
  } else if (resume) {
    const name = interrupted?.id === FINAL.id ? "博士" : interrupted?.id === TRUE_FINAL.id ? "ダークメカ" : interrupted?.name;
    const note = name ? name + "戦の前" : "つづき";
    start.append(el("small", note));
  }
  title.setAttribute("aria-label", "水煙VS（シーシャバーサス）　" + title.querySelector(".sv-catch").textContent + "　" + start.textContent);
}
resumeLabel();
window.addEventListener("storage", resumeLabel);
title.onclick = () => {
  window.removeEventListener("storage", resumeLabel);
  delete title.dataset.start;
  progress = timer.atTitle();
  sound("confirm");
  // タイトルで待っている間は対戦を読まない。選択画面と同時に作業台・曲の準備を始める。
  afterPaint().then(prepare).catch(() => {});
  const previous = cardAtTitle;
  cardAtTitle = null;
  if (previous?.progress === progress) {
    music("clear");
    show(previous.sheet);
    previous.sheet.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    return;
  }
  choose();
};
title.focus({ preventScroll: true });

// Xのアプリ内では上下のバーで見える高さが変わる。表示設定はこのページ内だけで使う。
const html = document.documentElement;
function resize() {
  const viewport = window.visualViewport;
  if (viewport && viewport.scale === 1) html.style.setProperty("--sv-visible", viewport.height + "px");
}
resize();
window.visualViewport?.addEventListener("resize", resize);
document.querySelector(".sv-sizing").addEventListener("click", event => {
  if (event.target.closest("[data-size], .sv-quick")) sound("cursor");
});
installPressFeel(root);

let chatterTimer;
function show(...nodes) {
  clearInterval(chatterTimer);
  root.replaceChildren(...nodes);
  // 対戦開始では選択・待機画面を片付けて、本編の舞台へ渡す。
  root.hidden = nodes.length === 0;
}

function card(rival, select) {
  const cleared = progress.defeated.includes(rival.id);
  const button = el("button.sv-rival", {
    type: "button", dataset: { rival: rival.id, cleared }, disabled: cleared,
    style: { "--seal": `url("${new URL(characterCrest(rival.id), document.baseURI)}")` },
    onclick: () => select(rival),
  }, [
    cardFor(rival).face,
    el("span.sv-label", [el("b", rival.name), el("small", rival.shop)]),
    cleared && el("strong.sv-cleared", { class: progress.defeated.at(-1) === rival.id ? "latest" : "", text: "撃破" }),
  ]);
  return button;
}

function finalCard() {
  const boss = progress.defeated.includes(FINAL.id) ? TRUE_FINAL : FINAL;
  return el("button.sv-final", {
    type: "button", dataset: { rival: boss.id }, "aria-label": boss.name + "に挑む", onclick: () => battle(boss),
  }, [
    cardFor(boss).face,
    el("span.sv-final-badge", "FINAL"),
    el("b", boss.name),
  ]);
}

function shownRival(rival) {
  if (!isFinalBattle(rival.id)) return rival;
  return { ...rival, judges: rival.judges.map(guest => ({
    ...guest, name: "？？？", alias: "？？？", comment: "勝負が始まると分かる", camp: "？？？",
  })) };
}

function choose(fresh = false) {
  if (!timer.sync()) return changedElsewhere();
  const rivals = rivalsForRound(progress.clears);
  let selected = nextOpponent(progress, rivals);
  if (!selected) return finish(fresh);
  music("select");
  effectFor("lock");
  if (!calm()) effectFor("impact");
  timer.start();
  const final = isFinalBattle(selected.id);
  if (final) cardFor(selected);
  const grid = el("div.sv-grid", rivals.map(rival => card(rival, select)));
  const open = rivals.filter(r => !progress.defeated.includes(r.id));
  const count = rivals.length - open.length;
  const tally = el("div.sv-tally", [
    el("span", "撃破"), el("b", String(count)), " / " + rivals.length,
    el("i", { "aria-hidden": "true" }, rivals.map(rival =>
      el(progress.defeated.includes(rival.id) ? "i.done" : "i"))),
  ]);
  const hint = el("div.sv-hint");
  const judgeStrip = el("div.sv-judge-strip", { role: "group", "aria-label": "審査員の好み" });
  const comment = el("button.sv-comment", { type: "button", onclick: nextComment });
  const judgePanel = el("div.sv-judge-panel", [judgeStrip, comment]);
  let seat = 0;
  let currentEntries = [];
  function showJudge(nextSeat) {
    if (!currentEntries.length) return;
    seat = ((nextSeat % currentEntries.length) + currentEntries.length) % currentEntries.length;
    const entry = currentEntries[seat];
    for (const chip of judgeStrip.children) {
      chip.setAttribute("aria-pressed", String(Number(chip.dataset.seat) === seat));
    }
    comment.dataset.seat = String(seat);
    comment.style.setProperty("--judge-color", entry.color);
    comment.replaceChildren(
      el("small", [el("b", { class: [...entry.role].length >= 8 ? "is-long" : [...entry.role].length >= 5 ? "is-mid" : "" }, entry.role)]),
      el("span.sv-next-judge", { "aria-hidden": "true", text: "次の審査員" }),
      el("span.sv-line", entry.comment),
    );
    comment.setAttribute("aria-label",
      entry.role + "（" + entry.preference + "）「" + entry.comment + "」 次の審査員の話を聞く");
  }
  const judges = judgesButton(async () => {
    clearInterval(chatterTimer);
    sound("cursor");
    await openJudgeSheet(shownRival(selected), { beginner: !count && !progress.clears }).closed;
    sound("confirm");
    judges.focus({ preventScroll: true });
  });
  function pickJudge(nextSeat) {
    // 手で読み始めたら、別の店に移るまで自動では送らない。
    clearInterval(chatterTimer);
    sound("cursor");
    showJudge(nextSeat);
  }
  function nextComment() {
    pickJudge(seat + 1);
  }
  const go = el("button.vt-a.hot", {
    type: "button", "aria-label": "勝負する", onclick: () => battle(selected),
  }, [el("span.vt-a-t", "勝負")]);
  const directions = ["up", "left", "right", "down"];
  const pad = el("div.vt-dpad", { role: "group", "aria-label": "十字キー" },
    directions.map((dir, i) => el("button.vt-dp.vt-dp-" + dir, {
      type: "button", "aria-label": ["上","左","右","下"][i], dataset: { dir },
      onclick: () => move(dir), html: '<svg class="vt-tri" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l8 13H4z" fill="currentColor"/></svg>',
    })));
  const player = el("div.sv-player", [
    el("span", [el("img", { src: "img/ui/face_icons/new/face_hajime.webp", alt: "はじめ" })]),
    el("b", "Lv." + level(progress.xp)),
  ]);
  function move(dir) {
    if (open.length < 2) return;
    // 横なら同じ行、縦なら同じ列へ。撃破済みなら残った相手へ巡回する。
    const i = rivals.indexOf(selected);
    const adjacent = rivals[i ^ (dir === "left" || dir === "right" ? 1 : 2)];
    const delta = dir === "up" || dir === "left" ? -1 : 1;
    select(open.includes(adjacent) ? adjacent : open[(open.indexOf(selected) + delta + open.length) % open.length]);
  }
  for (const key of pad.children) key.classList.add("live");
  // 最後の一人と博士戦では方向キーを省いて中央に寄せる。
  const controls = el("div.sv-pad", [open.length > 1 && pad, player, go]);
  function select(rival, audible = true) {
    if (audible && selected === rival) return nextComment();
    if (audible) sound("cursor");
    clearInterval(chatterTimer);
    selected = rival;
    menu.dataset.selected = rival.id;
    go.setAttribute("aria-label", rival.name + "と勝負する");
    for (const button of grid.children) button.setAttribute("aria-pressed", String(button.dataset.rival === rival.id));
    const view = shownRival(rival);
    currentEntries = judgeEntries(view);
    const icons = judgeIcons(rival, currentEntries);
    if (final) {
      hint.replaceChildren(
        el("p.sv-final-hint", rival.hint),
        el("div.sv-final-judges", [
          el("span.sv-judges-title", "審査員"),
          el("div.sv-judge-strip.is-final-judges", currentEntries.map((entry, i) =>
            el("div.sv-judge-chip.is-owner", { style: { "--judge-color": entry.color, "--taste": entry.taste } }, [
              el("span.sv-icon", [icons[i]]),
              el("b.sv-owner-name", entry.name),
              el("small.sv-judge-pref", entry.preference),
            ]))),
          judges,
        ]),
      );
      return;
    }
    const slot = cardFor(rival);
    judgeStrip.replaceChildren(...currentEntries.map((entry, i) => el("button.sv-judge-chip", {
      type: "button",
      dataset: { seat: String(i) },
      style: { "--judge-color": entry.color },
      "aria-pressed": "false",
      "aria-label": entry.role + " " + entry.preference,
      onclick: () => pickJudge(i),
    }, [
      el("span.sv-judge-who", [
        el("span.sv-icon", [icons[i]]),
        el("b.sv-judge-tag", { class: [...entry.role].length >= 8 ? "is-long" : [...entry.role].length >= 5 ? "is-mid" : "" }, entry.role),
      ]),
      // いちばん細い画面でだけ、「リラックス／大好き」と味の名前の後ろで折れる。
      el("strong.sv-judge-pref", entry.preference.split(/(?=大好き$)|(?<!大)(?=好き$)/).flatMap(part => [part, el("wbr")])),
    ])));
    showJudge(0);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      chatterTimer = setInterval(() => {
        if (!isInterrupted() && !judgePanel.contains(document.activeElement)) showJudge(seat + 1);
      }, 4500);
    }
    // 商品名だけでは味が分からない葉は、味のほうを添える。
    const [reward, taste] = FLAVORS[rival.reward].split(/[（）]/);
    hint.replaceChildren(judgePanel, el("div.sv-stakes", [
      el("strong.sv-reward", [
        rewardBox(slot, rival), el("span", [el("i", "勝利報酬"), taste ? taste + "味" : rival.name + "の得意な味"]),
        el("b", reward),
      ]), judges,
    ]));
  }
  const menu = el(final ? "section.sv-select.is-final" : "section.sv-select", [
    el("header", [el("h1", final ? "決勝戦" : "対戦相手を選べ"), tally]),
    el("div.sv-roster", [grid, final && finalCard()]), hint, controls,
  ]);
  menu.onkeydown = event => {
    const dir = event.key.replace("Arrow", "").toLowerCase();
    if (directions.includes(dir)) {
      event.preventDefault();
      move(dir);
      go.focus({ preventScroll: true });
    } else if (event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (!event.repeat) go.click();
    }
  };
  show(menu);
  select(selected, false);
  // 最初の札を優先し、まだ選べる店だけを先読みする。
  requestAnimationFrame(() => {
    if (menu.isConnected) open.filter(rival => rival !== selected).forEach(warmDetails);
  });
  go.focus({ preventScroll: true });
  // 新しい周の開店前だけ。札を先に並べ、読み終えると「勝負」にフォーカスが戻る。
  if (!progress.defeated.length && !progress.xp && !progress.challenger && progress.elapsedMs === 0) {
    const letter = document.querySelector(".sv-letter");
    letter.querySelector(".sv-letter-rivals").replaceChildren(...rivals.map(({ id, name }) =>
      el("span", [castArt(id), el("b", name)])));
    letter.onclose = () => sound("confirm");
    letter.showModal();
  }
}

let ready;
function prepare() {
  const src = window.SUIEN_BUILD === "dev" ? "./game.js" : "../bundle/versus.js";
  return ready ??= Promise.all([import(src), withMinigameStyles(["versus", "versus-cup"], null, undefined, 25000)])
    .then(async ([game]) => {
      await game.init(earlyAudio.handoff());
      bgm = game.bgm;
      if (scene) bgm(scene);
      return game;
    });
}

let freeReady;
function prepareFreeBattle() {
  return freeReady ??= prepare().then(async game => {
    await game.prepareFreeBattle();
    return game;
  });
}

function failed(error) {
  console.error(error);
  show(el("section.sv-error", [el("p", "勝負を続けられませんでした 通信を確認してください"),
    action("読み直す", () => location.reload())]));
}

function changedElsewhere() {
  const reload = action("最新の記録を開く", () => location.reload());
  show(el("section.sv-error", [el("p", "別の画面で勝負が進みました"), reload]));
  reload.focus({ preventScroll: true });
}

// 店の紋 → 目元のカット → 立ち絵と名乗り。演出と並行して対戦を準備する。
const ENTRANCE_MS = 3050;
function entrance(rival) {
  const final = isFinalBattle(rival.id);
  const poster = art(rival.id);
  // 画面の縮小率にかかわらず、選んだ札の四辺から開く。
  const card = root.querySelector(final ? ".sv-final" : `.sv-rival[data-rival="${rival.id}"]`)?.getBoundingClientRect();
  const page = root.getBoundingClientRect();
  const from = card && [card.top - page.top, page.right - card.right, page.bottom - card.bottom, card.left - page.left];
  const crest = characterCrest(artId(rival.id));
  const boss = castArt(rival.id, ".sv-boss");
  const stage = el("button.sv-stage", {
    type: "button", dataset: { rival: rival.id },
    style: {
      "--scene": `url("${new URL(poster.background, document.baseURI)}")`,
      "--seal": `url("${new URL(crest, document.baseURI)}")`,
      "--from": from ? from.map((v, i) => Math.max(0, v) * 100 / (i % 2 ? page.width : page.height) + "%").join(" ") : "50% 0",
    },
    "aria-label": rival.shop + "　" + rival.title + "　" + rival.name + "　演出をとばす",
  }, [
    el("span.sv-rush"),
    el("img.sv-crest", { src: crest, alt: "" }),
    el("span.sv-tape", Array.from({ length: 8 }, () => el("i", rival.shop))),
    boss,
    el("span.sv-floor", [
      el("strong.sv-alias", rival.title),
      castName(rival.id, rival.name),
      el("small", rival.shop),
    ]),
    el("span.sv-no", [el("small", final ? "FINAL" : "STAGE"), el("b", final ? "BOSS" : "0" + (progress.defeated.length + 1))]),
    el("span.sv-eyes", [
      el("span.sv-gaze", [castArt(rival.id, ".sv-eyes-art")]),
      el("i", rival.shop),
    ]),
    el("span.sv-flash"),
  ]);
  // 札が広がりきるまでは、後ろに選択画面を残す。
  clearInterval(chatterTimer);
  const behind = [...root.children];
  root.append(stage);
  setTimeout(() => behind.forEach(node => node.remove()), 260);
  sound("lock");
  stage.focus({ preventScroll: true });
  return new Promise(resolve => {
    // スキップや画面切替の後に打音だけが残らないよう、着地の瞬間に鳴らす。
    function impact() {
      if (stage.isConnected && !isInterrupted()) sound("impact");
    }
    function finish() {
      clearTimeout(timer);
      boss.removeEventListener("animationstart", impact);
      stage.onclick = null;
      resolve();
    }
    boss.addEventListener("animationstart", impact, { once: true });
    const timer = setTimeout(finish, calm() ? 950 : ENTRANCE_MS);
    stage.onclick = finish;
  });
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// 幕を引いてから店の会話へ渡す。
async function curtain() {
  const stage = root.querySelector(".sv-stage");
  if (!stage || calm()) return;
  stage.classList.add("leave");
  await new Promise(resolve => setTimeout(resolve, 200));
}

async function battle(rival, retry = false) {
  try {
    if (timer.challenge(rival.id) === null) return changedElsewhere();
    const first = progress.xp === 0;
    root.querySelectorAll("button").forEach(button => { button.disabled = true; });
    const pending = prepare().then(async game => {
      if (!retry) await game.prepareIntro(rival, first);
      return game;
    });
    const opening = retry ? Promise.resolve() : entrance(rival);
    const wait = setTimeout(() => root.append(el("div.sv-wait", { role: "status", text: "勝負の準備中…" })), retry ? 180 : ENTRANCE_MS + 50);
    const [game] = await Promise.all([pending, opening]).finally(() => clearTimeout(wait));
    await curtain();
    root.hidden = true;
    const match = await game.fight(rival, progress, retry, sound, timer.setPaused);
    const prev = progress.xp;
    const finished = completeMatch(progress, rival, match.won, match.mix);
    const paid = awardCoins(finished, match);
    match.coins = paid.earned;
    const next = paid.progress;
    const saved = await timer.save(next);
    if (saved === null) return changedElsewhere();
    progress = next;
    // 開票中に準備する。絵を待って勝負を止めない。
    // 勝敗ははじめ視点。撃破後に見返すのは、相手が負けた姿。
    const still = match.won && preload(rival.id === TRUE_FINAL.id
      ? selectionPortrait(rival.id, "lose") : `img/ui/versus/victory/${rival.id}.webp`, "sv-victory-art");
    if (!match.failed) preload(rankUrl(match.grade), "sv-rank", "low");
    const lastShop = match.won && RIVALS.every(shop => progress.defeated.includes(shop.id)) && !isFinalBattle(rival.id);
    await game.announce(rival, { ...match, lastShop }, first, still);
    result(rival, match, prev, saved, game, still);
  } catch (error) { failed(error); }
}

function victoryTip(rival) {
  if (rival.id === TRUE_FINAL.id) return progress.elapsedMs == null
    ? "最後に勝利の一台を記念カードに！" : "最後にクリアタイム入りの記念カード！";
  if (rival.id === FINAL.id) return "博士に勝った！ 次は黒い試作と勝負！";
  if (RIVALS.every(shop => progress.defeated.includes(shop.id))) return "4店撃破！ 次は差出人と勝負！";
  return "次はどの店に この味を持ち込もう？";
}

// 吸い出しの針をどちらで止めるか、実際のダイヤルと同じ色と向きで示す。
function retryGuide(failure, { cause, action }) {
  const icon = failure === "leaf"
    ? el("img", { src: "img/ui/making/ui_mockup_flavor_leaf.webp", alt: "" })
    : el("span.sv-retry-dial", { "aria-hidden": "true" }, [el("i")]);
  return el("div.sv-retry", { dataset: { cause: failure } }, [
    icon, el("small", cause), el("p.sv-tip", action),
  ]);
}

function rematchNote(rival, { guest, cause, action }, game) {
  const src = guest ? game.ballotIcon(rival, guest) : "img/ui/face_icons/new/face_pakki.webp";
  return el("div.sv-rematch", [
    el("span.sv-icon", [el("img", { src, alt: "" })]),
    el("small", [el("b", "次の一台"), cause]),
    el("p.sv-tip", action),
  ]);
}

// 票を決めた三つ（出来・吸い感・味）を、審査員ごとに印で見せる。
const marksOf = ({ marks }) => marks.length > 0 && el("span.sv-marks", marks.map(([label, mark]) =>
  el("i", { dataset: { mark, label } }, [label, el("b", mark)])));

const rankUrl = grade => `img/ui/craft-rank/rank-${grade}.webp`;

// その場で確定した票を読み返す。見送りは誰の得票にも加えず、決選もやり直さない。
function scorePanel(rival, match, game, reviewing, focusVote) {
  const { ballots, playerVotes, rivalVotes, runoff, failed, score, grade } = match;
  const quality = !failed && el("span.sv-quality", [
    el("span", "一台の出来"),
    el("b", [
      Number(score.toFixed(1)) + "点",
      el("img", { src: rankUrl(grade), alt: "ランク " + grade }),
    ]),
    grade === "SS" && el("small", "SSSまであと" + Number((SSS_SCORE - score).toFixed(1)) + "点"),
  ]);
  // 得票欄は開票時と同じく、はじめが黄・相手がピンク。同票の決選結果は票数に加えない。
  const scoreName = rival.id === TRUE_FINAL.id ? "ダークメカ" : rival.name;
  const totals = () => el("span.sv-totals", { class: isFinalBattle(rival.id) ? "is-doctor" : "" }, [
    el("span", "はじめ"),
    el("b", [el("span", String(playerVotes)), " − ", el("span", String(rivalVotes))]),
    el("span", scoreName),
  ]);
  const held = ballots.length - playerVotes - rivalVotes;
  const decision = () => el("span.sv-runoff", [
    el("span", held ? "同票・見送り" + held + "票" : "同票"),
    el("b", "決選ルーレットで" + (match.won ? "はじめ" : scoreName) + "の勝ち"),
  ]);
  // 開票の顔札と同じ順に残す。黄は左、桃は右、見送りは横線。
  const seats = ballots.map(vote => {
    const src = game.ballotIcon(rival, vote);
    const pick = vote.winner === "hajime" ? "はじめ" : rival.name;
    const verdict = vote.winner ? pick + "に1票" : "見送り";
    const face = () => el("img", { src, alt: "", class: "sv-guest" });
    return { vote, face, verdict, pick: vote.winner || "hold" };
  });
  const panel = el("button.sv-score", {
    type: "button", "aria-haspopup": "dialog", onclick: openReport,
  }, [
    el("span.sv-score-top", [totals(), runoff && decision()]),
    el("span.sv-voters", seats.map(({ vote, face, verdict, pick }) =>
      el("span", { class: vote === focusVote ? "sv-echo" : "", dataset: { pick }, role: "img", "aria-label": vote.name + "　" + verdict }, [face()]))),
    quality,
    el("strong", match.won ? "投票を見る" : "投票の内訳"),
  ]);
  function openReport() {
    sound("cursor");
    const list = el("ol", seats.map(({ vote, face, verdict, pick }) =>
      el("li", { dataset: { pick } }, [
        el("span.sv-icon", [face()]),
        el("b", vote.alias ?? vote.name),
        el("strong", pick === FINAL.id ? "博士に1票" : pick === TRUE_FINAL.id ? "ダークメカに1票" : verdict),
        el("p", [vote.line, marksOf(vote)]),
      ])));
    // 全員が入らない高さだけ、読めていない最初の一票へ進むボタンを出す。
    const jump = action("", () => {
      const edge = list.getBoundingClientRect().bottom;
      const next = [...list.children].find(row => row.getBoundingClientRect().bottom > edge + 1);
      const distance = next && next.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (next) list.scrollTop += distance > 1 ? distance : list.clientHeight;
      else list.scrollTop = 0;
    }, "sv-more");
    function fit() {
      const clipped = list.scrollHeight > list.clientHeight + 1;
      jump.hidden = !clipped;
      list.tabIndex = clipped ? 0 : -1;
      const end = list.scrollHeight - list.clientHeight - list.scrollTop <= 1;
      if (jump.dataset.end === String(end)) return;
      jump.dataset.end = String(end);
      jump.textContent = end ? "先頭へ" : "続き";
    }
    const observer = typeof ResizeObserver !== "undefined" && new ResizeObserver(fit);
    const report = el("dialog.sv-report", { "aria-label": "投票の内訳", onclose: () => {
      if (observer) observer.disconnect();
      report.remove();
      panel.focus({ preventScroll: true });
      reviewing(false);
    } }, [
      el("header", [
        ...["hajime", rival.id].map(id => el("div.sv-report-face", [castArt(id)])),
        el("h2", "投票の内訳"), totals(),
      ]),
      runoff && decision(),
      list, el("div.sv-report-actions", [action("結果に戻る", () => report.close(), "sv-back"), jump]),
    ]);
    panel.parentElement.append(report);
    report.showModal();
    list.onscroll = fit;
    if (observer) {
      observer.observe(list);
      for (const row of list.children) observer.observe(row);
    }
    fit();
    reviewing(true);
  }
  return panel;
}

function result(rival, match, prev, saved, game, still) {
  const { won } = match;
  const lv = level(progress.xp);
  const up = level(prev) < lv;
  const winner = won ? "hajime" : rival.id;
  const clear = won && rival.id === TRUE_FINAL.id;
  // 最後の結果だけ、ボタンの下の線が尽きたらエンディングへ。見返した直後は改めて8秒取る。
  const bar = clear && el("i.sv-bonus-time", { "aria-hidden": "true" });
  let countdown, stopWatching;
  function reviewing(open) {
    if (!clear) return;
    countdown?.cancel();
    countdown = null;
    if (open) return;
    countdown = bar.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }],
      { duration: 8000, fill: "forwards" });
    countdown.onfinish = event => {
      if (event.target === countdown && screen.isConnected && !screen.inert && !isInterrupted()) proceed();
    };
    if (isInterrupted()) countdown.pause();
  }
  function visibility() {
    if (!countdown) return;
    if (isInterrupted()) countdown.pause();
    else if (countdown.playState === "paused") countdown.play();
  }
  function proceed() {
    stopWatching?.();
    countdown?.cancel();
    choose(clear);
  }
  const fill = xp => Math.min(1, xp / 800);
  const screen = el("section.sv-result", { class: clear ? "sv-all-clear" : match.perfect ? "sv-perfect" : "", dataset: { result: won ? "win" : "lose" } }, [
    el("div.sv-winner", { style: { "--scene": 'url("' + new URL(art(winner).background, document.baseURI) + '")' } }, [
      clear ? el("img", { src: "img/ui/conversation_cutin/hajime_resolve.webp", alt: "" })
        : won ? game.victoryPortrait(el("img", { src: art(winner).portrait, alt: "" }))
        : castArt(rival.id, "", rival.id === TRUE_FINAL.id ? "win" : undefined),
      el("span.sv-shop", [el("img", { src: characterCrest(artId(rival.id)), alt: "" }), rival.shop]),
      el("h1", [clear && match.perfect && el("small", "完全勝利"),
        won ? victoryMark(clear ? "全員撃破！" : match.perfect ? "完全勝利" : "勝利") : "敗北"]),
    ]),
    scorePanel(rival, match, game, reviewing, match.hint?.guest),
    won && rival.reward && el("div.sv-prize", [
      el("span.sv-prize-art", { "aria-hidden": "true" }, [
        el("img.sv-prize-seal", { src: characterCrest(rival.id), alt: "" }),
        el("i.sv-prize-smoke"), el("i.sv-prize-smoke"),
        game.flavorPackageArt(rival.reward, 19, { unit: "cqw",
          fallback: () => el("img.sv-prize-fallback", { src: characterCrest(rival.id), alt: "" }) }),
      ]),
      el("b.sv-prize-tag", { "aria-hidden": "true", text: "NEW FLAVOR" }),
      el("div", [
        el("small", rival.name + "の得意な味を獲得！"), el("strong", FLAVORS[rival.reward]),
        progress.defeated.length === 1 && el("small", "ONE PANの3種も解禁！"),
      ]),
    ]),
    clear && el("div.sv-time", [
      el("ol.sv-honors", { "aria-label": "撃破順" }, progress.defeated.map((id, i) =>
        el("li", { style: { "--i": i } }, [
          el("img", { src: characterCrest(artId(id)), alt: (storyBoss(id) ?? RIVALS.find(r => r.id === id))?.name ?? "" }),
        ]))),
      el("div", [el("small", "クリアタイム"), el("b", formatPlayTime(progress.elapsedMs))]),
    ]),
    el("div.sv-exp", { dataset: { up } }, [
      el("img", { src: "img/ui/face_icons/new/face_hajime.webp", alt: "はじめ" }),
      el("b", "経験値 ＋" + (progress.xp - prev)),
      el("span", [(up ? "Lv." + level(prev) + " → " : ""), el("b", "Lv." + lv + (lv === 9 ? " MAX" : ""))]),
      el("div.sv-meter", {
        role: "meter", "aria-label": "レベルの進み具合", "aria-valuetext": "レベル" + lv,
        "aria-valuemin": 1, "aria-valuemax": 9, "aria-valuenow": lv,
        style: { "--from": fill(prev), "--to": fill(progress.xp) },
      }, [el("i")]),
      el("small", up ? levelGain(progress.xp) : lv === 9 ? "はじめのレベルは最大だ" : "レベルアップまで 経験値あと" + (100 - progress.xp % 100)),
    ]),
    el("p.sv-tip.sv-coins", "コイン ＋" + (match.coins ?? 0) + "　所持 " + (progress.coins ?? 0)),
    !won && (match.failed ? retryGuide(match.failed, match.hint) : rematchNote(rival, match.hint, game)),
    won && el("p.sv-tip", victoryTip(rival)),
    !saved && el("small.sv-save-warning", { role: "alert", text: "この端末では進行を保存できません" }),
    el("footer", won ? [action(clear ? "エンディングへ" : "次の相手へ", proceed)] :
      [action("コンティニューへ", () => {
        root.hidden = true;
        game.continueMatch(rival, lossCount(progress), () => battle(rival, true), choose, match.hint);
      })]),
  ]);
  // 通常はここから任意で開く。短い会話で先に見た一枚も、同じ絵を使って見返せる。
  if (still) {
    const source = still.src;
    let attempt = 0, pending;
    const review = action("スチル", async () => {
      if (!still.naturalWidth) {
        still.src = source + "?retry=" + ++attempt;
        updateReview();
        reviewing(false);
        return;
      }
      reviewing(true);
      screen.inert = true;
      await showVictory(rival, still);
      screen.inert = false;
      review.focus({ preventScroll: true });
      reviewing(false);
    }, "sv-review");
    review.prepend(el("span", { "aria-hidden": "true",
      html: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6M10 7v6"/></svg>',
    }));
    function updateReview(timedOut = false) {
      clearTimeout(pending);
      const ready = still.naturalWidth > 0;
      review.disabled = !ready && !still.complete && !timedOut;
      const label = ready ? "見る" : review.disabled ? "読込中" : "再読込";
      review.setAttribute("aria-label", rival.name + "のスチルを" + label);
      if (ready) {
        delete review.dataset.notice;
        review.style.setProperty("--picture", 'url("' + still.src + '")');
      } else {
        review.dataset.notice = label;
        // 遅いだけなら元の写真も引き続き待つ。押すまでは通信を増やさない。
        if (review.disabled) pending = setTimeout(() => updateReview(true), 4000);
      }
    }
    // 開票・会話中に失敗した場合も、同じ写真の位置から読み直せる。
    still.onload = still.onerror = () => updateReview();
    updateReview();
    screen.querySelector(".sv-winner").append(review);
  }
  if (won && rival.reward) game.markNewFlavor(rival.reward);
  show(screen);
  if (won) music("win");
  const next = screen.querySelector(".sv-go");
  next.focus({ preventScroll: true });
  if (maybeTutorial(progress)) {
    void openGacha({ progress, sound, tutorial: true }).then(async nextProgress => {
      progress = nextProgress;
      await timer.save(progress);
    });
  }
  if (clear) {
    next.append(bar);
    reviewing(false);
    stopWatching = watchGameVisibility(visibility);
    // 撃破の表示後、おまけに進むまでの間に予告の依存も読んでおく。
    pendingTrailer = loadTrailer();
  }
}

// 同じURLの import 失敗を記憶するブラウザでも、次に押した時は再取得する。
let trailerAttempts = 0, pendingTrailer, readyTrailer;
async function loadTrailer() {
  if (readyTrailer) return readyTrailer;
  try {
    const src = trailerAttempts ? "./trailer.js?retry=" + trailerAttempts : "./trailer.js";
    readyTrailer = (await import(src)).trailer;
    return readyTrailer;
  } catch { return null; }
}

// 全員に勝った夜の話。読み込めなくても、その先の予告・カード・ロールへは必ず進む。
async function drama(leap) {
  const slow = setTimeout(() => root.append(el("div.sv-wait", { role: "status", text: "エンディングを準備中…" })), 180);
  try {
    const game = await prepare().finally(() => clearTimeout(slow));
    music("afterglow");
    const told = game.ending(progress, leap);
    root.hidden = true;
    await told;
  } catch (error) { console.error(error); }
}

// 勝った直後は、ドラマ → 予告と特典 → 記念カード。スタッフロールは最後に置き、カードから開く。
// 途中で流すと、そこで閉じられて予告・特典・共有を見てもらえない（2026-12-26 オーナー）。タイトルからの再訪は、すぐカードを開く。
async function finish(fresh) {
  const wait = el("div.sv-wait", { role: "status", text: "勝利の一台をカードに印刷中…" });
  show(wait);
  if (!fresh) music("clear");
  const printing = printSheet(fresh); // ドラマの裏で刷っておく
  try {
    if (fresh) {
      printing.catch(() => {}); // 失敗は、ドラマを見終わってから知らせる
      await drama("おまけへ");
      show(wait);
      music("clear");
    }
    const { sheet, playTrailer } = await printing;
    if (fresh) {
      wait.textContent = "おまけを準備中…";
      await playTrailer(pendingTrailer);
    } else show(sheet);
  } catch (error) { failed(error); }
}

async function printSheet(fresh) {
  // ロールだけが届かない時は、ボタンを出さずにカードを使ってもらう。
  const [{ showCard }, credits] = await Promise.all([import("./card.js"), import("./staff-roll.js").catch(() => null)]);
  const sheet = await showCard(progress, async allowUnsaved => {
    const next = freshProgress(progress.clears);
    if (allowUnsaved) timer.playWithoutSaving();
    else {
      const saved = await timer.save(next);
      if (saved === null) return changedElsewhere();
      if (!saved) return false;
    }
    progress = next;
    choose();
  }, sound, () => returnToTitle(), playTrailer, credits && playEnding);
  const back = button => {
    show(sheet);
    button.focus({ preventScroll: true });
  };
  const replay = sheet.querySelector(".sv-replay-promo");
  const original = [...replay.childNodes];
  const backToCard = () => back(replay);
  async function playTrailer(request = loadTrailer()) {
    sheet.inert = true;
    replay.replaceChildren("おまけ", el("small", "読込中…"));
    // 遅れて届いた予告は次のタップで使う。カードを見ている途中で切り替えない。
    let timeout;
    const trailer = await Promise.race([request, new Promise(resolve => {
      timeout = setTimeout(resolve, trailerAttempts ? 12000 : 4000);
    })]);
    clearTimeout(timeout);
    sheet.inert = false;
    if (!trailer) {
      trailerAttempts++;
      replay.replaceChildren("おまけ", el("small", "再読込"));
      return backToCard();
    }
    replay.replaceChildren(...original);
    const reel = trailer(backToCard, sound, sheet.querySelector("canvas"), progress.elapsedMs != null);
    show(reel);
    reel.querySelector(".sv-film-next").focus({ preventScroll: true });
  }
  // 勝った直後の一度目は、見たばかりのドラマを挟まずロールだけ。その後は、ドラマから通して見返せる。
  const ending = sheet.querySelector(".sv-card-ending");
  let unseen = fresh;
  if (ending && fresh) {
    ending.lastChild.textContent = "スタッフロール";
    ending.dataset.new = "";
  }
  async function playEnding() {
    sheet.inert = true;
    if (!unseen) await drama("スタッフロールへ");
    sheet.inert = false;
    unseen = false;
    ending.lastChild.textContent = "エンディング";
    ending.removeAttribute("data-new");
    music("clear");
    const roll = credits.staffRoll(progress, () => back(ending), sound);
    show(roll);
    roll.querySelector(".sv-film-skip").focus({ preventScroll: true });
  }
  return { sheet, playTrailer };
}

async function showVictory(rival, still) {
  const screen = el("button.sv-victory", {
    type: "button", dataset: { rival: rival.id }, "aria-label": rival.name + "を撃破　結果へ",
    onkeydown(event) {
      if (event.repeat && event.key === "Enter") event.preventDefault();
      if (!event.repeat && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "z") this.click();
    },
  }, [
    still, el("strong.sv-cleared", [el("span", rival.id === TRUE_FINAL.id ? "ダークメカ" : rival.name), "撃破"]), el("small", "結果へ"),
  ]);
  root.append(screen);
  screen.focus({ preventScroll: true });
  await new Promise(resolve => { screen.onclick = resolve; });
  screen.remove();
  sound("confirm");
}

// タイトルからの起動だけを担当。起動後の貼り直しは挑戦状側で扱う。
function openTitleLink() {
  if (!title.isConnected) return;
  syncInvite();
  if (!location.hash.startsWith("#ghost=")) return;
  delete title.dataset.start;
  void startFree(true);
}
window.addEventListener("hashchange", openTitleLink);
openTitleLink();
if (title.dataset.start === "pending") title.click();
warmSelection();
