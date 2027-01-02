// タイトルと選択画面は、作業台や会話のデータが届く前から操作できる。
import { installRotateGuard, isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { createPlayTimer, formatPlayTime } from "./timer.js";
import { chooseDifficulty } from "./difficulty-menu.js";
import { needsDifficulty, storyDifficulty } from "./story-difficulty.js";
import { createEarlyAudioUnlock } from "./audio-prime.js";
import { installPressFeel } from "../looks/vertical/press-feel.js";
import { installPhraseWrap } from "../core/phrase-wrap.js";
import { el } from "../core/util.js";
import { uiIcon } from "../core/ui-icons.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { characterCrest, graphicIntro } from "../vn/intro-graphic.js";
import { judgeEntries, openJudgeSheet } from "./judges.js";
import { judgesButton } from "./judges-button.js";
import { castArt, castName } from "./cast.js";
import { victoryMark } from "./victory-mark.js";
import { FINAL, TRUE_FINAL, RIVALS, rivalsForRound, FLAVORS, nextRound, loadProgress, canSelectFighter,
  nextOpponent, completeMatch, isFirstMatch, isFinalBattle, storyBoss, lossCount } from "./rules.js";
import { maybeTutorial, openGacha } from "./gacha.js";
import { coinIcon, coinReward } from "./coins.js";
import { VS_OFFICIAL_X_URL } from "./links.js";
import { canSaveHere, showSaveGuide } from "./save-guide.js";
import { roomInvite } from "./room-version.js";
import { roomOrigin, roomStatus } from "./room-api.js";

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
  // タイトルで先読みした顔も、そのまま選択画面で再利用される。
  judgeIcons(rival, judgeEntries(shownRival(rival)));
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
// 対戦側の読込前でも音楽設定（なし／小さめ／ふつう）に合わせる。versus/bgm.js の復元と同じ読み方。
function titleVolume() {
  try {
    const saved = JSON.parse(localStorage.getItem("suien_remake_config") ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return 0;
    if (saved.bgmVolume !== undefined
      && !(Number.isFinite(saved.bgmVolume) && saved.bgmVolume >= 0 && saved.bgmVolume <= 1)) return 0;
    if (saved.mute || saved.muted || history.state?.vsBgmSilent) return 0;
    return saved.bgmVolume ?? .5;
  } catch { return 0; }
}
function music(name) {
  scene = name;
  if (bgm) bgm(name);
  // 対戦側がまだなら、タイトル曲だけ先に鳴らす（開いた瞬間の自動再生を試み、
  // ブロックされたら最初の操作で鳴り始める）。準備完了後は同じ要素を引き継ぐ。
  else if (name === "title") earlyAudio.playTitle("../assets/audio/bgm/bgm_vs_title.mp3", titleVolume());
}
music("title");
for (const type of ["pointerdown", "keydown"]) {
  addEventListener(type, () => { if (title.isConnected) prepare().catch(() => {}); },
    { capture: true, passive: true });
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
showSaveGuide(titleNotes?.querySelector(".sv-env-note"));
const officialX = titleNotes?.querySelector(".sv-official-x");
if (officialX) officialX.href = VS_OFFICIAL_X_URL;
let invite;
async function roomsAvailable() {
  if (roomOrigin === null) return false;
  // 公式版は友達と遊ぶ時だけ通信する。招待時も合言葉を残し、接続失敗後に再試行できる。
  // 対戦サーバーがなくてもCPU戦は遊べる。
  return !!(roomOrigin || invite || await roomStatus());
}
const free = el("button.sv-free", { type: "button" }, [el("span", "対戦モード")]);
function syncInvite() {
  const direct = titleNotes?.querySelector(".sv-direct");
  if (direct) direct.hash = location.hash;
  invite = roomOrigin === null ? null : roomInvite()?.[1];
  if (invite) free.dataset.invite = "1";
  else delete free.dataset.invite;
  free.lastElementChild.textContent = invite ? "招待を開く" : "対戦モード";
}
title.after(free);
const balance = el("b.sv-balance");
const gachaBtn = el("button.sv-gacha-open", { type: "button" }, [el("span", "カードガチャ"), coinIcon(), balance]);
free.after(gachaBtn);
async function drawCards(tutorial = false) {
  const atTitle = title.isConnected;
  if (atTitle) {
    window.removeEventListener("storage", resumeLabel);
    progress = timer.atTitle();
  }
  try {
    await openGacha({ progress, tutorial, save: async next => {
      const saved = await timer.save(next);
      if (saved) progress = next;
      return saved;
    } });
  } finally {
    if (atTitle && title.isConnected) {
      resumeLabel();
      window.addEventListener("storage", resumeLabel);
    }
  }
}
gachaBtn.onclick = () => { sound("confirm"); void drawCards(); };
// タイトルの3つのボタン間で上下移動。設定・本編にはキーを持ち越さない。
const titleButtons = [title, free, gachaBtn];
for (const button of titleButtons) {
  button.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (event.repeat) return;
    const step = event.key === "ArrowDown" ? 1 : -1;
    titleButtons.at((titleButtons.indexOf(button) + step) % titleButtons.length).focus({ preventScroll: true });
    sound("cursor");
  });
}
function replaceInviteHash(hash = "") {
  const url = new URL(location.href);
  url.hash = hash;
  try {
    history.replaceState(history.state, "", url.href);
  } catch {
    // 履歴の書き換えが制限された場合も、ページを再読込せず末尾だけを替える。
    location.replace(url.href);
  }
}
function consumeInvite() {
  if (invite && roomInvite()?.[1].toLowerCase() === invite.toLowerCase()) replaceInviteHash();
  invite = null;
}
free.onclick = () => startFree();
async function startFree(challenge = false, done = () => returnToTitle(free)) {
  if (challenge) consumeInvite();
  else sound("confirm");
  window.removeEventListener("storage", resumeLabel);
  // 保存できなかった勝利も、タイトルに戻ったこの画面では有効。
  progress = timer.atTitle();
  const canSelect = id => canSelectFighter(progress, id);
  async function rewardDuel(game) {
    const paid = await timer.rewardDuel(game);
    progress = paid.progress;
    return { earned: paid.earned, total: progress.coins };
  }
  show(el("div.sv-wait", { role: "status", text: challenge ? "挑戦状を開いています…" : "対戦の準備中…" }));
  try {
    if (challenge) {
      const game = await prepare();
      await game.freeBattle({ show, sound, music, challenge, replaceInviteHash, canSelect, rewardDuel });
    } else {
      const [{ playDuelMenu }, friends] = await Promise.all([import("./duel-menu.js"), roomsAvailable()]);
      const action = await playDuelMenu({ show, sound, music, friends, invite, consumeInvite, canSelect, rewardDuel, prepare: prepareFreeBattle });
      if (action === "challenge") return startFree(true, done);
    }
    if (challenge && location.hash.startsWith("#ghost=")) replaceInviteHash();
    done();
  } catch (error) { failed(error); }
}
let cardAtTitle;
function returnToTitle(focusTarget = title) {
  timer.stop();
  music(null);
  // 選んだ絵柄と印刷済みの画像を、このタイトル滞在中だけ持つ。
  const sheet = root.querySelector(".sv-card");
  if (sheet?.querySelector("canvas")) cardAtTitle = { sheet, progress };
  // 要素と同じページを使い続け、全画面と表示設定、保存不可の端末での手元の記録を保つ。
  show(...[title, free, gachaBtn, sizes, titleNotes].filter(Boolean));
  music("title"); // 前の画面の曲をタイトルへ漏らさない（#6429）
  syncInvite();
  resumeLabel();
  window.addEventListener("storage", resumeLabel);
  focusTarget.focus({ preventScroll: true });
}
function resumeLabel() {
  if (!title.isConnected || title.dataset.start === "pending") return;
  progress = timer.atTitle();
  balance.textContent = progress.coins + "枚";
  gachaBtn.firstElementChild.textContent = progress.pendingGacha ? "ガチャ結果" : "カードガチャ";
  const clear = progress.defeated.includes(TRUE_FINAL.id);
  const interrupted = progress.challenger && nextOpponent(progress);
  const resume = !needsDifficulty(progress);
  const start = title.querySelector(".sv-start");
  start.textContent = "ストーリーモード";
  if (clear) {
    start.append(el("small", "記念カード"));
  } else if (resume) {
    const name = interrupted?.id === FINAL.id ? "博士" : interrupted?.id === TRUE_FINAL.id ? "ダークメカ" : interrupted?.name;
    const note = name ? name + "戦の前" : "つづき";
    start.append(el("small", note + "・" + storyDifficulty(progress.difficulty).label));
  }
  title.setAttribute("aria-label", "水煙VS（シーシャバーサス）　" + title.querySelector(".sv-catch").textContent + "　" + start.textContent);
}
resumeLabel();
window.addEventListener("storage", resumeLabel);
title.onclick = async () => {
  if (root.querySelector(".sv-difficulty")) return;
  window.removeEventListener("storage", resumeLabel);
  delete title.dataset.start;
  progress = timer.atTitle();
  sound("confirm");
  if (needsDifficulty(progress)) {
    const difficulty = await chooseDifficulty(root, sound);
    if (!difficulty) return returnToTitle();
    const next = { ...progress, difficulty };
    if (await timer.save(next) === null) return changedElsewhere();
    progress = next;
  }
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
  // 選択札と審査員データで同じ匿名の顔を使う。対戦開始後は元の審査員を表示する。
  return { ...rival, judges: rival.judges.map(guest => ({
    ...guest, name: "？？？", alias: "？？？", comment: "勝負が始まると分かる", camp: null,
    portrait: "img/ui/versus/judge-unknown.svg", color: "#c6aeff",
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
    // 名前はすぐ上の選択中の札で分かる。欄を2行に収め、そのぶん4人の札を高く取る。
    comment.replaceChildren(el("span.sv-line", { class: [...entry.comment].length > 40 ? "is-long" : "" }, entry.comment));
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
      onclick: () => move(dir), html: uiIcon("tri", "vt-tri"),
    })));
  const player = el("div.sv-player", [
    el("span", [el("img", { src: "img/ui/face_icons/new/face_hajime.webp", alt: "" })]),
    el("b", "はじめ"),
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
            el("div.sv-judge-chip.is-owner", { style: { "--judge-color": entry.color } }, [
              el("span.sv-icon", [icons[i]]),
              el("b.sv-owner-name", entry.name),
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
  const home = action("タイトルへ", () => returnToTitle(), "sv-story-back");
  const menu = el(final ? "section.sv-select.is-final" : "section.sv-select", [
    el("header", [home, el("h1", selected.id === TRUE_FINAL.id ? "最終決戦" : final ? "決勝戦" : "相手を選べ"),
      el("span.sv-course-tag", storyDifficulty(progress.difficulty).label), tally]),
    el("div.sv-roster", [grid, final && finalCard()]), hint, controls,
  ]);
  menu.onkeydown = event => {
    if (event.key === "Escape" && !event.repeat) return home.click();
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
  if (isFirstMatch(progress) && !progress.challenger && progress.elapsedMs === 0) {
    const letter = document.querySelector(".sv-letter");
    letter.querySelector(".sv-letter-rivals").replaceChildren(...rivals.map(({ id, name }) =>
      el("span", [castArt(id), el("b", name)])));
    letter.returnValue = ""; // 周回で同じダイアログを再利用する。Esc では先に進めない。
    letter.onclose = () => {
      sound("confirm");
      if (letter.returnValue !== "select") returnToTitle();
    };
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
    const first = isFirstMatch(progress);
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
    if (!match) return choose(); // 勝負前の選び直しは勝敗・コインに数えない。
    const finished = completeMatch(progress, rival, match.won, match.mix);
    match.coins = finished.coins - progress.coins;
    const saved = await timer.save(finished);
    if (saved === null) return changedElsewhere();
    progress = finished;
    // 開票中に準備する。絵を待って勝負を止めない。
    if (!match.failed) preload(rankUrl(match.grade), "sv-rank", "low");
    const lastShop = match.won && RIVALS.every(shop => progress.defeated.includes(shop.id)) && !isFinalBattle(rival.id);
    await game.announce(rival, { ...match, lastShop }, first);
    result(rival, match, saved, game);
  } catch (error) { failed(error); }
}

function victoryTip(rival) {
  if (rival.id === TRUE_FINAL.id) return progress.elapsedMs == null
    ? "最後に勝利の一台を記念カードに！" : "最後にクリアタイム入りの記念カード！";
  if (rival.id === FINAL.id) return "博士に勝った！ ……奥で 何か動いてる？";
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
      Math.round(score * 10) / 10 + "点",
      el("img", {
        src: rankUrl(grade), alt: "ランク " + grade,
        onerror: event => event.currentTarget.replaceWith(el("i", { text: grade, "aria-label": "ランク " + grade })),
      }),
    ]),
    match.sssHint && el("small", match.sssHint),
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

function result(rival, match, saved, game) {
  const { won } = match;
  const winner = won ? "hajime" : rival.id;
  const reward = won && rival.reward && game.shopReward(progress, rival);
  const clear = won && rival.id === TRUE_FINAL.id;
  // 最後の結果だけ、ボタンの下の線が尽きたらエンディングへ。投票を閉じた後は改めて8秒取る。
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
  const screen = el("section.sv-result", { class: clear ? "sv-all-clear" : match.perfect ? "sv-perfect" : "", dataset: { result: won ? "win" : "lose" } }, [
    el("div.sv-winner", { style: { "--scene": 'url("' + new URL(art(winner).background, document.baseURI) + '")' } }, [
      won ? game.victoryPortrait(el("img", { src: art(winner).portrait, alt: "はじめ" }))
        : castArt(rival.id, "", rival.id === TRUE_FINAL.id ? "win" : undefined),
      el("span.sv-shop", [el("img", { src: characterCrest(artId(rival.id)), alt: "" }), rival.shop]),
      el("h1", [clear && match.perfect && el("small", "完全勝利"),
        won ? victoryMark(clear ? "全員撃破！" : match.perfect ? "完全勝利" : "勝利") : "敗北"]),
    ]),
    scorePanel(rival, match, game, reviewing, match.hint?.guest),
    reward && el("div.sv-prize", [
      el("span.sv-prize-art", { "aria-hidden": "true" }, [
        el("img.sv-prize-seal", { src: characterCrest(rival.id), alt: "" }),
        el("i.sv-prize-smoke"), el("i.sv-prize-smoke"),
        game.flavorPackageArt(rival.reward, 19, { unit: "cqw",
          fallback: () => el("img.sv-prize-fallback", { src: characterCrest(rival.id), alt: "" }) }),
      ]),
      el("b.sv-prize-tag", { "aria-hidden": "true", text: reward.owned ? "IN STOCK" : "NEW FLAVOR" }),
      el("div", [
        el("small", reward.caption),
        el("strong", FLAVORS[rival.reward]),
        reward.bonus && el("small", reward.bonus),
      ]),
    ]),
    clear && el("div.sv-time", [
      el("ol.sv-honors", { "aria-label": "撃破順" }, progress.defeated.map((id, i) =>
        el("li", { style: { "--i": i } }, [
          el("img", { src: characterCrest(artId(id)), alt: (storyBoss(id) ?? RIVALS.find(r => r.id === id))?.name ?? "" }),
        ]))),
      el("div", [el("small", "クリアタイム"), el("b", formatPlayTime(progress.elapsedMs))]),
    ]),
    el("div.sv-story-record", [
      el("span.sv-course-tag", storyDifficulty(progress.difficulty).label),
      el("span", "この周の戦績"),
      el("b", progress.defeated.length + "勝 " + lossCount(progress) + "敗"),
    ]),
    match.coins > 0 && coinReward({ earned: match.coins, total: progress.coins }),
    !won && (match.failed ? retryGuide(match.failed, match.hint) : rematchNote(rival, match.hint, game)),
    won && el("p.sv-tip", victoryTip(rival)),
    !saved && el("small.sv-save-warning", { role: "alert", text: "この端末では進行を保存できません" }),
    // 負けた時は一度押すだけで再戦。スミさんのひとことと相手の選び直しは、いつものCONTINUE画面に残す。
    el("footer", won ? [
      !clear && action("タイトルへ", () => returnToTitle(), "sv-back"),
      action(clear ? "エンディングへ" : "次の相手へ", proceed),
    ] : [
      action("もう一回", () => battle(rival, true)),
      action("コンティニューへ", () => {
        root.hidden = true;
        game.continueMatch(rival, lossCount(progress), () => battle(rival, true), choose, match.hint);
      }, "sv-back"),
      action("タイトルへ", () => returnToTitle(), "sv-back"),
    ]),
  ]);
  if (clear) {
    // 専用絵が届くまでは通常の勝利ポーズを残す。読み込みに失敗しても空席にしない。
    const stage = screen.querySelector(".sv-winner");
    const portrait = new Image();
    portrait.alt = "";
    portrait.onload = () => stage.querySelector(":scope > img")?.replaceWith(portrait);
    portrait.src = "img/ui/conversation_cutin/hajime_resolve.webp";
  }
  if (reward && !reward.owned) game.markNewFlavor(rival.reward);
  show(screen);
  if (won) music("win");
  const next = screen.querySelector(".sv-go");
  next.focus({ preventScroll: true });
  // 直前の会話を送る連打で、結果を見ないまま再戦を始めない。
  if (!won) {
    next.inert = true;
    setTimeout(() => { next.inert = false; next.focus({ preventScroll: true }); }, 450);
  }
  // 初回ガチャが閉じてから、まだ決勝結果にいる場合だけ8秒を数え始める。
  if (saved && maybeTutorial(progress) && canSaveHere()) drawCards(true).then(startCountdown).catch(failed);
  else startCountdown();
  function startCountdown() {
    if (!clear || !screen.isConnected) return;
    next.append(bar);
    reviewing(false);
    stopWatching = watchGameVisibility(visibility);
  }
}

// 同じURLの import 失敗を記憶するブラウザでも、次に押した時は再取得する。
let trailerAttempts = 0, readyTrailer;
async function loadTrailer() {
  if (readyTrailer) return readyTrailer;
  try {
    const src = trailerAttempts ? "./trailer.js?retry=" + trailerAttempts : "./trailer.js";
    readyTrailer = await import(src);
    return readyTrailer;
  } catch { return null; }
}

// 全員に勝った夜の話。読み込めなくても、その先のカードやロールへ進む。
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

// 予告や特典の読込を待たず、勝った直後はドラマから、再訪時は直接カードを開く。
async function finish(fresh) {
  const wait = el("div.sv-wait", { role: "status", text: "勝利の一台をカードに印刷中…" });
  show(wait);
  if (!fresh) music("clear");
  const printing = printSheet();
  try {
    if (fresh) {
      printing.catch(() => {}); // 失敗はドラマを見終わってから知らせる
      await drama("記念カードへ");
      show(wait);
      music("clear");
    }
    const sheet = await printing;
    show(sheet);
    sheet.querySelector(".sv-card-more").focus({ preventScroll: true });
  } catch (error) { failed(error); }
}

async function printSheet() {
  // ロールだけ届かないときも、カードや次の遊びは使える。
  const [{ showCard }, credits] = await Promise.all([import("./card.js"), import("./staff-roll.js").catch(() => null)]);
  const sheet = await showCard(progress, {
    sound, onTitle: () => returnToTitle(), current: () => progress,
    onRestart: restart, onExtra: playExtra, onEnding: playEnding, hasCredits: !!credits,
    onGacha: () => timer.sync() ? drawCards() : changedElsewhere(),
    onDuel: button => {
      if (!timer.sync()) return changedElsewhere();
      const round = progress.clears;
      return startFree(false, () => {
        // 対戦報酬は別タブの進行を取り込む場合がある。前の周のカードから新しい周を消させない。
        if (progress.clears !== round || !progress.defeated.includes(TRUE_FINAL.id) || !timer.sync()) return changedElsewhere();
        music("clear");
        back(button);
      });
    },
  });
  async function restart(allowUnsaved, difficulty) {
    const next = { ...nextRound(progress), difficulty };
    if (allowUnsaved) timer.playWithoutSaving();
    else {
      const saved = await timer.save(next);
      if (saved === null) return changedElsewhere();
      if (!saved) return false;
    }
    progress = next;
    choose();
  }
  function back(button) {
    show(sheet);
    button.focus({ preventScroll: true });
  }
  const extraLabels = new WeakMap();
  async function playExtra(button, gift) {
    sheet.inert = true;
    if (!extraLabels.has(button)) extraLabels.set(button, [...button.childNodes]);
    button.replaceChildren("読込中…");
    let timeout;
    // 遅れて届いた予告は次のタップで使う。カードを見ている途中で切り替えない。
    const extra = await Promise.race([loadTrailer(), new Promise(resolve => {
      timeout = setTimeout(resolve, trailerAttempts ? 12000 : 4000);
    })]);
    clearTimeout(timeout);
    sheet.inert = false;
    if (!extra) {
      trailerAttempts++;
      button.replaceChildren(gift ? "特典を再読込" : "予告を再読込");
      return back(button);
    }
    button.replaceChildren(...extraLabels.get(button));
    const done = () => back(button);
    const reel = gift ? extra.reward(done, sound, progress) : extra.trailer(done, sound);
    show(reel);
    reel.querySelector(".sv-film-next").focus({ preventScroll: true });
  }
  async function playEnding(button, replay) {
    if (replay) {
      sheet.inert = true;
      await drama(credits ? "スタッフロールへ" : "メニューへ");
      sheet.inert = false;
    }
    music("clear");
    if (!credits) return back(button);
    const roll = credits.staffRoll(progress, () => back(button), sound);
    show(roll);
    roll.querySelector(".sv-film-skip").focus({ preventScroll: true });
  }
  return sheet;
}

// タイトルからの起動だけを担当。起動後の貼り直しは挑戦状側で扱う。
function openTitleLink() {
  if (!title.isConnected) return;
  // 旧試作の挑戦状も受取画面へ。以降の貼り直しや戻る操作は通常の経路に揃える。
  if (location.hash.startsWith("#g8-")) history.replaceState(history.state, "", "#ghost=" + location.hash.slice(1));
  syncInvite();
  if (!location.hash.startsWith("#ghost=")) return;
  delete title.dataset.start;
  void startFree(true);
}
window.addEventListener("hashchange", openTitleLink);
openTitleLink();
if (title.dataset.start === "pending") title.click();
warmSelection();
