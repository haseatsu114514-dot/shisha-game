import { portraitOnly, stageParked } from "../core/portrait-mode.js";
import { completeRecipeNote, recipeGiftNote, recipeMeetNote, recipeNoteOrigin, sceneRecipeNote, sceneRecipeRead } from "../core/recipe-book.js";
import { notifyMastery } from "../core/mastery-notice.js";
import { learnFlavorStory } from "../core/flavor-mastery.js";
import { awardLoverSceneExp } from "../core/lover-rewards.js";
import { growthChoiceIndex } from "../core/growth-effects.js";
import { tournamentFinished } from "../core/story-context.js";
import { basicsExperienced } from "../craft/practice-history.js";
import { romanceIntent, createRomanceHesitation } from "../core/romance-hesitation.js";
// 会話エンジン。data/dialogue/*.json のスキーマをそのまま解釈する。
//   play(idOrDialogue, opts) → Promise（会話が終わると解決）
// 分岐（condition / choice）の行は「残りの行の前」に差し込む（旧版・Godot版と同じ挙動）。
import { createNameFit } from "./name-fit.js";
import { conversationCutinCue, conversationCutinAllowed, conversationCutinSrc, createConversationCutin } from "./conversation-cutin.js";
import { uiThemeFrame } from "../core/ui-theme.js";
import { el, sleep, fitOneLine, nextFrame } from "../core/util.js";
import { DB, displayName, portraitInfo, sceneBg, cgUrl, preload } from "../core/data.js";
import { portraitStillUrl } from "../looks/vertical/stills.js";
import { loadVnFonts } from "../core/vn-fonts.js";
import { state, markMet, STAT_EN, timeOfDay, config, currentAutoSaveSource } from "../core/state.js";
import { on } from "../core/bus.js";
import { applyStats, gainAffinity, addMoney, affinityLevel, earnSceneCompletion } from "../core/stats.js";
import { setBg, syncRainSound, layers, toast, flash, shake, modal, dropRetired, imageReady, withSceneLoading } from "../core/ui.js";
import { SE, playRainDrip, playSe, playBgm, preloadBgm, requestedBgm, duckBgm } from "../core/audio.js";
import { formatHtml, visibleLength, stripTags, pausePoints } from "./text.js";
import { playerInner } from "./inner.js";
import { dialoguePages } from "./layout.js";
import { createTypedHtml } from "./typed-html.js";
import { rememberRelationship, relationshipReflectionLines } from "../core/relationships.js";
import { recordRelationshipDigests } from "../core/relationship-digests.js";
import { needsIntro, playIntro, prefetchIntro, markIntroSeen, introSeenKey } from "./intro.js";
import { buyKeepsake } from "../core/keepsakes.js";
import { chekiShot, limeExchange, purikuraShot, sceneMoment, gazeCutin } from "../core/scene-motions.js";
import { showShishaDiagram, hideShishaDiagram } from "./shisha-diagram.js";
import { setCinemaScreen, cinemaSceneUrl, CINEMA_SCENES } from "../core/scene-art.js";
import { reducedMotion } from "../core/transition-kit.js";
import { vnBreath } from "./breath.js";
import { createPosterSwipe } from "./poster-swipe.js";

// 立ち絵を出さない話者（主人公は一人称視点）
const NO_PORTRAIT = new Set(["hajime", "hazime", "", "everyone", "customer", "shop_clerk", "old_man", "traveler"]);
// 主人公も台本が明示した立ち絵だけは出す。通常の発話では一人称視点を保つ。
const canShowPortrait = (speaker, explicit = false) => !NO_PORTRAIT.has(speaker || "") || (speaker === "hajime" && (explicit || running?.previewProtagonist));
// 会話の寄り。1280×720の参考プレビュー（本体約1085px、頭頂y52px）を
// 新版つむぎの身長倍率0.9で再現する。画像の余白・個々の身長は frame() で保つ。
// てつこ（猫）は人と同じ高さに引き伸ばさず、会話の枠の上に座っている大きさで出す（catLift＝下から持ち上げる割合）
const FRAMING = { target: 1.675, sink: 0.58, pakkiTarget: 0.94, pakkiSink: 0.08, catTarget: 0.34, catLift: 0.3 };

/** 章の台本側が差し込むフック（特定の会話の選択肢で状態を変える等） */
export const hooks = {
  onChoice: null,      // (dialogueId, choiceId, branchKey, nextId, choice, line) => void（dialogueId は jump 先を含む表示中の台本。choice=選んだ項目・line=選択肢の行）
  interpolate: null,   // (text) => text（{daysLeft} など）
  evalCondition: null, // (line) => boolean | undefined（未知の条件タイプ）
  contextChar: null,   // 「【好感度】が上がった」の宛先（いま会っている相手）
  onEnter: null,       // (dialogueId, dlg) => void … 会話に入った瞬間（jump 先も含む）。metadata.set_romance 等を拾う
  onCg: null,          // (cgId) => void … CG を見た（ギャラリーの解放）
  onLine: null,        // (dialogueId, line) => void … 台詞を1行出すたび（場面演出を台詞に合わせる用）
};

// エンジンが握りつぶしていた失敗の集約（#1362）。同じ内容は重複させず、記録と console.warn を1回だけにする。
// ゲームの進行は変えず、テスト・開発時に getVnWarnings() で検出できるようにするためのもの。
const vnWarnings = [];
export function getVnWarnings() { return vnWarnings.slice(); }
export function clearVnWarnings() { vnWarnings.length = 0; }
function warnVn(kind, detail) {
  const entry = { kind, detail: String(detail ?? "") };
  if (vnWarnings.some((w) => w.kind === entry.kind && w.detail === entry.detail)) return;
  vnWarnings.push(entry);
  console.warn(`[vn] ${kind}:`, entry.detail);
}

const log = [];
const LOG_LIMIT = 300;
const RELOAD_LOG_KEY = "suien_remake_reload_log";
let dom = null;
// 縦専用では #vn に表示部品を作らない。会話の進行と一緒に現在のページ・立ち絵等を保持し、
// 縦の会話画面が出ている間だけ更新を通知する。LOG・演出から戻った時も同じページを描ける。
export const dialogueView = () => dom?.view || null;
function setNext(visible) {
  if (dom.direct) {
    dom.view.next = visible;
    dom.view.changed?.();
  } else dom.next.classList.toggle("show", visible);
}
function clearPortraits() {
  if (dom.direct) dom.view.actors.clear();
  else dom.portraits.replaceChildren();
}
function hidePortraitCg() {
  if (dom.direct) dom.view.portraitCg = null;
  else delete dom.cg.dataset.portraitCg;
}
let nameFit = null;
let cutin = null; // 会話カットイン（はじめの顔の帯。#2990・2026-11-20 再設計 CCR）
let settingsReady = null;
let openVnConfig = null;
let running = null;     // 再生中の会話の状態
export const activeDialogueId = () => running?.currentId || "";
export const activeSpeaker = () => running?.speaker || "";
/** ページ分割に関係なく、再生中の台本の主列の行を指定する。 */
export const isActiveDialogueLine = (index) => !!running?.activeSeenKey && running.activeSeenKey === lineKey(running.currentId, "main", index);
let autoMode = false;
let skipMode = false;
let autoFxGap = 0;
let sequenceDepth = 0;
let sequenceMetBefore = null;
const SEEN_LINES_KEY = "suien_remake_seen_dialogue_lines";
const SEEN_LINES_LIMIT = 20000;
// 既読の保存は1行ごとには書かない（全件の JSON 化と同期書き込みが、既読が増えるほど1行送りを重くするため。#3500 C-1）。
// 最後の書き込みから10秒たつか、会話の終わり・タブを隠した時・ページを離れる時にまとめて書く。
// 強制終了で失うのは、最後の10秒ほどに初めて読んだ行の既読印だけ（既読SKIPの対象から漏れるだけで、進行は失わない）。
const SEEN_LINES_FLUSH_MS = 10000;
let seenLines;
let seenLinesDirty = false;
let seenLinesTimer = 0;
function readSeenLines() {
  if (seenLines) return seenLines;
  try { seenLines = new Set(JSON.parse(localStorage.getItem(SEEN_LINES_KEY) || "[]")); }
  catch { seenLines = new Set(); }
  trimSeenLines();
  return seenLines;
}
/** 保存と同じ上限（新しい方から2万件）を、手元の記録にも当てる。古い方から捨てる。 */
function trimSeenLines() {
  for (const key of seenLines) {
    if (seenLines.size <= SEEN_LINES_LIMIT) break;
    seenLines.delete(key);
  }
}
// 既読の記録を端末へ書くのは本編（index.html → main.js）だけ。会話UI・第2章などの試遊ページは本編の保存を変えない。
let seenLinePersistence = false;
export function enableSeenLinePersistence() {
  if (seenLinePersistence) return;
  seenLinePersistence = true;
  globalThis.addEventListener?.("pagehide", flushSeenLines);
  globalThis.document?.addEventListener?.("visibilitychange", () => { if (document.hidden) flushSeenLines(); });
}
/** 読んだ行の既読印を今すぐ保存する（ふだんは10秒ごと・会話の終わり・タブを隠した時にまとめて書く）。保存の中身を比べる検査からも呼ぶ。 */
export function flushSeenLines() {
  clearTimeout(seenLinesTimer);
  seenLinesTimer = 0;
  if (!seenLinesDirty || !seenLinePersistence) return;
  seenLinesDirty = false;
  try { localStorage.setItem(SEEN_LINES_KEY, JSON.stringify([...seenLines])); }
  catch { /* 端末の容量制限時も会話は続ける */ }
}
function markSeenLine(key) {
  if (!key || readSeenLines().has(key)) return;
  // デバッグ／検査用の仮台本は本編の既読として残さない（画風プレビューなどが進行を変えない）
  try {
    const id = JSON.parse(key)?.[0];
    if (typeof id === "string" && (id.startsWith("debug-") || id.startsWith("__"))) return;
  } catch { /* 通常の [id, branch, index] 以外の鍵はそのまま記録する */ }
  seenLines.add(key);
  if (seenLines.size > SEEN_LINES_LIMIT) trimSeenLines();
  if (!seenLinePersistence) return;
  seenLinesDirty = true;
  if (!seenLinesTimer) seenLinesTimer = setTimeout(flushSeenLines, SEEN_LINES_FLUSH_MS);
}
const lineKey = (id, branch, index) => id ? JSON.stringify([id, branch, index]) : null;
function queuedLines(id, lines, branch = "main") {
  // 縦版の表示命令を足しても、保存済みの既読印は同じ台詞を指す。
  let index = 0;
  return (lines || []).map(line => {
    if (line.portrait_only) return line;
    const key = lineKey(id, branch, index);
    index++;
    return { ...line, _seenKey: key };
  });
}
function insertBranch(r, key) {
  r.noteTaken?.(key);
  r.queue.unshift(...queuedLines(r.currentId, r.branches[key], key));
}

/** 一続きの会話（バイト開始→接客→終了）。SKIPは場面・一続きの会話をまたいで保持し、
 * プレイヤーが止めるまで解除しない（#3558 項目7・オーナー決定 2026-11-25）。選択肢は自分で選ぶ。 */
export async function dialogueSequence(run) {
  if (!sequenceDepth) sequenceMetBefore = { owner: state, met: affinityMetBefore() };
  sequenceDepth++;
  try { return await run(); }
  finally { if (--sequenceDepth === 0) { sequenceMetBefore = null; } }
}

export const vnTest = { turbo: false, choose: null }; // テスト用: 瞬時表示＋自動送り・選択肢の方針
/** 選択肢が出た直後、Enter/Space・縦画面の丸ボタンで選ばない時間（送りの連打で先頭を選ばないため。矢印で選び直した後は効かない） */
export const CHOICE_KEY_GUARD_MS = 450;

function buildDom() {
  // 設定のコードは会話の準備中に読み、タップ時は同じイベント内でモーダルを開く。
  // クリック後の遅延importで、本文を送るタップの上にモーダルを遅れて重ねない。
  settingsReady = import("../scenes/title.js").then(module => { openVnConfig = module.openConfig; });
  const host = layers.vn;
  const direct = portraitOnly();
  dom = direct ? { direct, view: { actors: new Map() } } : {
    effect: el("div.vn-effect"),
    cg: el("div.vn-cg"),
    portraits: el("div.vn-portraits"),
    cutin: el("div.vn-cutin-layer", { "aria-hidden": "true" }),
    name: el("div.vn-name"),
    text: el("div.vn-text", { "aria-live": "polite" }),
    inner: el("div.vn-inner", { hidden: true, "aria-live": "polite", "aria-label": "ひよりの本心（はじめには聞こえない）" }),
    next: el("div.vn-next", { text: "▼" }),
    choices: el("div.vn-choices"),
    log: el("div.vn-log"),
    direct,
  };
  if (!dom.direct) {
    dom.box = el("div.vn-box", [dom.name, dom.text, dom.inner, dom.next]);
    dom.controls = el("div.vn-controls");
    const ctl = (label, fn, test) => el("button.vn-ctl", { text: label, dataset: { test }, onclick: (e) => { e.stopPropagation(); fn(); } });
    dom.autoBtn = ctl("AUTO", () => setAuto(!autoMode), "vn-auto");
    dom.skipBtn = ctl("SKIP", () => setSkip(!skipMode), "vn-skip");
    dom.autoBtn.setAttribute("aria-pressed", "false");
    dom.skipBtn.setAttribute("aria-pressed", "false");
    dom.controls.append(ctl("LOG", openLog, "vn-log"), dom.autoBtn, dom.skipBtn, ctl("設定", openSettings, "vn-config"));
    host.replaceChildren(dom.effect, dom.cg, dom.portraits, dom.cutin, dom.box, dom.choices, dom.controls, dom.log);
    nameFit = createNameFit(dom.name);
  }
  cutin = createConversationCutin(dom.cutin, {
    sound: (name) => SE[name]?.(),
    present: direct ? parts => { dom.view.cutin = parts; dom.view.changed?.(); } : null,
  });
  if (!dom.direct) host.addEventListener("pointerup", (e) => {
    if (!running || logView || e.target.closest(".vn-ctl, .vn-choices, .vn-log")) return;
    if (performance.now() < running.openLockUntil) return;
    if (autoMode || skipMode) { setAuto(false); setSkip(false); }
    advance(e);
  });
  window.addEventListener("keydown", (e) => {
    if (!running || !layers.vn.classList.contains("active")) return;
    if (layers.modal.classList.contains("show")) return;
    if (logView) {
      if (e.key === "Escape") { e.preventDefault(); closeLog(); }
      return;
    }
    if (e.key === "Control") { setSkip(true); return; }
    if (running.waitingChoice) {
      const choices = dom.direct ? [] : [...dom.choices.querySelectorAll('.vn-choice:not([aria-disabled="true"])')];
      // 本文を送るつもりで連打した Enter/Space が、出たばかりの選択肢（先頭にフォーカス）を押さないように（#3556）。
      // 押しっぱなしの連続入力はいつでも、出た直後の短い間は、ほかの操作（矢印・SKIP など）をしていない限り受け付けない。
      const sendKey = e.key === "Enter" || e.key === " ";
      const onChoice = !!e.target?.closest?.(".vn-choice")
        || !e.target?.closest?.("button, a[href], input, select, textarea, [contenteditable]");
      if (sendKey && onChoice && (e.repeat
        || (!running.choiceNavigated && performance.now() - (running.choiceShownAt || 0) < CHOICE_KEY_GUARD_MS))) {
        e.preventDefault();
        running.choiceKeyHeld = e.key;
        return;
      }
      if (!sendKey || !onChoice) running.choiceNavigated = true;
      // ポスターの棚（layout "posters"）: ←→で送り、Enterで中央の作品に決める。
      if (running.posterSwipe) {
        const swipe = running.posterSwipe;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          swipe.move(e.key === "ArrowRight" ? 1 : -1); // 音と題名の札は onMove が更新する
          swipe.confirm?.focus();
        } else if (e.key === "Enter" && !e.target?.closest?.("button, a[href], input, select, textarea, [contenteditable]")) {
          e.preventDefault();
          if (dom.direct) swipe.pick();
          else swipe.confirm.click();
        }
        return;
      }
      if (running.replies) {
        // 矢印と決定は縦のカーソルへ渡す。番号キーは同じ選択肢を直接決定する。
        if (/^[1-3]$/.test(e.key) && !e.repeat && !e.target?.closest?.("input, select, textarea, [contenteditable]")) {
          e.preventDefault();
          running.replies[Number(e.key) - 1]?.choose();
        }
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const current = choices.indexOf(document.activeElement);
        choices[(current + (e.key === "ArrowDown" ? 1 : choices.length - 1)) % choices.length]?.focus();
      } else if (/^[1-3]$/.test(e.key) && !e.repeat && !e.target?.closest?.("input, select, textarea, [contenteditable]")) {
        const choice = dom.choices.querySelectorAll(".vn-choice")[Number(e.key) - 1];
        if (choice && choice.getAttribute("aria-disabled") !== "true") { e.preventDefault(); choice.click(); }
      } else if (e.key === "Enter" && !e.target?.closest?.("button, a[href], input, select, textarea, [contenteditable]")) {
        e.preventDefault(); (choices.includes(document.activeElement) ? document.activeElement : choices[0])?.click();
      }
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      // フォーカス中のボタン・入力欄はブラウザ本来のキー操作に任せる。
      if (e.target?.closest?.("button, a[href], input, select, textarea, [contenteditable]")) return;
      e.preventDefault(); advance();
    }
    if (e.key === "Control") setSkip(true);
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "Control") setSkip(false);
    // Space はキーを離したときにボタンが押される。受け付けなかった押下の続きなら、ここでも止める。
    if ((e.key === " " || e.key === "Enter") && running?.choiceKeyHeld) {
      if (running.choiceKeyHeld === e.key) e.preventDefault();
      running.choiceKeyHeld = null;
    }
  });
}

/**
 * 左右の余白の「次へ」（core/side-area.js・YHK）。会話の面を押した時と同じ送りをする。送れたら true。
 * 面を押せない間（用語・設定などのモーダル、LOG、会話を開いた直後の誤送り防止の間）は何もしない。
 */
export function tapAdvance() {
  if (!running || !dom || !layers.vn.classList.contains("active")) return false;
  if (layers.modal.classList.contains("show") || logView) return false;
  if (performance.now() < running.openLockUntil) return false;
  if (autoMode || skipMode) { setAuto(false); setSkip(false); }
  advance();
  return true;
}

// 縦のボタンは会話のコマンドを直接呼ぶ。AUTO と SKIP の状態はキー操作とも共有する。
export function dialogueControls() {
  if (!running || !dom?.direct) return null;
  return {
    "vn-log": { run: openLog },
    "vn-auto": { run: () => setAuto(!autoMode), on: autoMode },
    "vn-skip": { run: () => setSkip(!skipMode), on: skipMode },
    "vn-config": { run: openSettings },
  };
}

export const dialogueReplies = () => running?.waitingChoice ? running.replies : null;

function setAuto(v) {
  if (v) setSkip(false);
  autoMode = v;
  dom?.autoBtn?.classList.toggle("on", v);
  dom?.autoBtn?.setAttribute("aria-pressed", String(v));
  dom?.view?.changed?.();
  clearTimeout(autoTimer);
  if (v) kickAuto();
}
function setSkip(v) {
  if (v && running?.cancelOnSkip) return finish(true);
  if (v && config.skipSeenOnly && running?.activeSeenKey && !readSeenLines().has(running.activeSeenKey)) return;
  if (v) { cutin?.clear(); setAuto(false); }
  skipMode = v;
  document.body.classList.toggle("vn-skip", v);
  dom?.skipBtn?.classList.toggle("on", v);
  dom?.skipBtn?.setAttribute("aria-pressed", String(v));
  clearTimeout(autoTimer);
  if (v && running?.typing) completeTyping();
  if (v || autoMode) kickAuto();
}

// #4875: 登場カットインはスキップでも飛ばさない。出す前に SKIP を止めて通常の保持時間で見せ、
// 保持時間が過ぎたら自動で閉じて会話へ戻る（閉じた後に送りは自動では再開しない。再開はプレイヤーが SKIP を押し直す）。
function stopSkipForIntro() { if (skipMode) setSkip(false); }

let autoTimer = 0;
const AUTO_BASE_MS = 1050, AUTO_PER_CHAR_MS = 40;
// #4875: スキップの行送り間隔。旧 28ms の体感 0.8 倍速になるよう 28 / 0.8 = 35ms（オーナー指示 2026-12-05）。
const SKIP_DELAY_MS = 35;
// 会話の操作バーから開いた設定の表示中だけ自動送りを止める（他の画面のモーダルでは止めない）
let vnModalOpen = 0;
function kickAuto() {
  clearTimeout(autoTimer);
  if (!running || !running.ready) return;
  const layout = document.documentElement?.dataset;
  if (layout?.look === "vertical" && layout.rotateGuard === "true") return;
  if (logView || vnModalOpen) return;
  const fast = vnTest.turbo || skipMode;
  if (!fast && !autoMode) return;
  if (running.waitingChoice) {
    if (vnTest.turbo) autoTimer = setTimeout(() => autoChoose(), 10);
    return;
  }
  const autoFactor = ({ 1: 1.5, 2: 1, 3: 0.6 })[config.autoSpeed] || 1;
  // 文字を出し終えてから次の行へ進むまで。2026-11-13 オーナー「オート文字送りはもう少し全体的に早く」で
  // 1200ms＋1字45ms から 900ms＋1字34ms へ速めたが、2026-12-07 オーナー「AUTOは全体的に早い」で
  // 1050ms＋1字40ms へ少し戻した（30字の行で約2.25秒。速さの設定3段の比は同じ・AUT01）。
  const delay = vnTest.turbo ? 5 : skipMode ? SKIP_DELAY_MS : running.typing ? 200 : (AUTO_BASE_MS + visibleLength((running.fullHtml || "") + (running.fullInnerHtml || "")) * AUTO_PER_CHAR_MS) * autoFactor;
  autoTimer = setTimeout(() => {
    if (!running || logView || vnModalOpen) return;
    if (running.typing && !vnTest.turbo && !skipMode) return kickAuto();
    advance(undefined, false);
  }, delay);
}

// 回転案内中に AUTO・SKIP が次の台詞へ進まないよう、解除時に待ち時間を取り直す。
globalThis.document?.addEventListener?.("rotateguardchange", kickAuto);

// ---------------------------------------------------------------- 再生

/** 場面転換の演出は最後まで待つ。ロード画面の判定には素材の取得とデコードだけを使う。 */
function waitSceneAssets(task, owner = running, assets = task.assetsReady || task) {
  const signal = owner.assetWait.signal;
  // 場面準備の通知は1秒を超えた時だけ出す（2026-12-07 オーナー指摘: ゲーム開始直後に一瞬だけ出るのが気になる）
  const loaded = withSceneLoading(assets, "場面を準備しています…", { signal, test: "vn-loading", delayMs: 1000 });
  return Promise.all([task, loaded]).then(([value]) => value, error => {
    if (!signal.aborted || error !== signal.reason) throw error;
  });
}

/**
 * 会話を再生する。
 * @param idOrDlg dialogue_id か dialogue オブジェクト
 * @param opts.bg  背景の上書き（res:// パス可）
 * @param opts.onBackground 台本の bg 行で背景が切り替わった時に呼ぶ（引数は行の bg 参照）
 * @param opts.unscaledBgWait  背景画像の待ち時間はデバッグの倍速に連動させない
 * @param opts.signal 呼出し元が場面を破棄したとき、読了・末尾報酬なしで閉じる
 * @param opts.portraitCostume この会話の立ち絵だけに使う衣装指定（{ speaker, key }。何人かまとめる時は { speakers: [...], key }）
 * @param opts.cancelOnSkip SKIPを中断として扱い、呼出し元で次回の再読を可能にする
 * @param opts.fromLine 主列の開始位置（含む）。既読キーは元の行位置を保つ
 * @param opts.toLine 主列の終了位置（含まない）。分岐は通常どおり再生する
 * @param opts.growthScene 自分で選んだ固有場面。全編の正常完読を自由行動の経験値候補にする
 * @param opts.growthKey growthScene の経験値を数える場面 ID。巡回の回を章の台本に差し替えて読む時、引いた回の鍵で数える（#3097）
 * @param opts.previewProtagonist 比較プレビューでだけ主人公の立ち絵も表示する（本編は非表示）
 * 範囲指定でも各playの終了時に台本の報酬を処理する。報酬つき台本を分割する用途には使わない。
 */
function affinityMetBefore(known = [], before = state?.met) {
  const met = { ...before };
  // タイトル画面の検査・プレビューなどセーブの無い再生では保留も無い
  const flags = state?.flags || {};
  for (const key of Object.keys(flags)) if (key.startsWith("_affinity_first_meeting_pending_") && flags[key]) delete met[key.slice("_affinity_first_meeting_pending_".length)];
  for (const id of known) met[id] = true;
  return met;
}

export function play(idOrDlg, opts = {}) {
  if (!dom) buildDom();
  const dlg = typeof idOrDlg === "string" ? DB.dialogues[idOrDlg] : idOrDlg;
  if (opts.signal?.aborted) return Promise.resolve({ id: dlg?.dialogue_id || "", visited: [], cancelled: true });
  if (!dlg) {
    warnVn("dialogue-not-found", idOrDlg);
    return Promise.resolve();
  }
  if (!(dlg.lines || []).length) warnVn("dialogue-empty", dlg.dialogue_id || "");
  // 章側が保証する既知の相手。表示・台詞の分岐を変えず、面識欠損の修復を初対面報酬へ混ぜない。
  const affinityKnown = new Set(opts.affinityKnown || []);
  if (state) for (const id of affinityKnown) delete state.flags[`_affinity_first_meeting_pending_${id}`];
  return new Promise((resolve) => {
    running?.assetWait.abort();
    running = {
      assetWait: new AbortController(),
      owner: state,
      romanceWarningGuilt: opts.romanceWarningGuilt === true, // 夜の告白の旧警告goと同じ罪悪感。承認読了後だけ
      metAtStart: { ...state?.met },
      encountered: new Set(),
      affinityKnown,
      metBefore: affinityMetBefore(affinityKnown, sequenceMetBefore?.owner === state ? sequenceMetBefore.met : state?.met),
      firstAffinity: new Set(),
      id: dlg.dialogue_id || "", // 開始台本。finish() の報酬と play() の解決値はこの台本に属する（仕様・#1362）
      currentId: dlg.dialogue_id || "", // 表示中の台本。jumpTo で jump 先へ進む
      dlg,
      growthScene: opts.growthScene === true && opts.fromLine == null && opts.toLine == null && !!dlg.lines?.length,
      growthKey: typeof opts.growthKey === "string" && opts.growthKey ? opts.growthKey : null,
      queue: queuedLines(dlg.dialogue_id, dlg.lines).slice(opts.fromLine ?? 0, opts.toLine),
      branches: dlg.branches || {},
      resolve,
      portraitCostume: opts.portraitCostume,
      cancelOnSkip: !!opts.cancelOnSkip,
      onAdvanceInput: opts.onAdvanceInput,
      onBackground: opts.onBackground,
      cast: Array.isArray(opts.cast) ? opts.cast : null, // motion "gaze" に出す人（その場にいる恋人）
      previewProtagonist: opts.previewProtagonist === true,
      waitingChoice: false,
      typing: false,
      pages: null,
      pageIdx: 0,
      fullHtml: "",
      slots: {},
      speaker: "",
      openLockUntil: performance.now() + 320,
      visited: [dlg.dialogue_id || ""],
      // その台本で通った枝（branches のキー・条件や選択で飛んだ先の台本ID）。読んだ枝に合うダイジェストを選ぶ（#5332）。
      // 関数を切り出して試す検査の仮の running には無いので、呼ぶ側は noteTaken?.() で呼ぶ。
      taken: new Map(),
      noteTaken(key) {
        if (!this.currentId || !key) return;
        if (!this.taken.has(this.currentId)) this.taken.set(this.currentId, new Set());
        this.taken.get(this.currentId).add(key);
      },
      toEnd: opts.toLine == null, // 台本の最後まで読む再生か（途中で区切る再生はダイジェストを残さない）
      ready: false, // 背景・立ち絵の読み込み待ちの間は送らない
      context: sceneContext(dlg), // 公私の文脈（名前欄・ログの呼び名）。jump 先の metadata で切り替わる
      bgmBefore: requestedBgm(), // metadata.bgm で曲を替えた会話は、終わったらこの曲へ戻す
      sceneTrack: null,
      bgmOnSpeaker: null,
      pendingIntros: [], // 立ち絵と実際の発話を読んだ後に出す初登場カットイン
      spoken: new Set(),
    };
    autoFxGap = 0;
    hidePortraitCg();
    cutin?.clear();
    hideLog();
    clearPortraits();
    dropPosterShelf();
    setChoicePrompt("");
    if (dom.direct) {
      Object.assign(dom.view, { name: "", kind: "narration", page: null, diagram: null, scent: null, cg: null });
    } else {
      dom.choices.replaceChildren();
      dom.text.innerHTML = "";
      dom.inner.replaceChildren();
      dom.inner.hidden = true;
      dom.box.classList.remove("has-inner");
      dom.name.textContent = "";
      dom.name.classList.remove("show");
    }
    setNext(false);
    hideShishaDiagram(); // 前の場面やLOAD前の図解を残さない（#1128）
    layers.vn.classList.remove("sumi-lesson"); // 講座の鍵も残さない（#5954）
    setCinemaScreen(null); // 映画館のスクリーンは、screen 行が来るまで作品の代表の場面を流す（#4484・BGU18）
    const meta = dlg.metadata || {};
    const bg = opts.bg || meta.bg;
    const portraitsReady = firstPortraits(dlg);
    const bgReady = bg ? sceneSetBg(bg, portraitsReady, opts.unscaledBgWait) : Promise.resolve();
    if (!dom.direct) dom.effect.dataset.effect = meta.effect || "";
    // #2447 item10: metadata.lift_scene_props の場面だけ、背景の台（卓上・床）を本文ボックスの
    // 上辺まで持ち上げて、下半分が会話ウィンドウに隠れないようにする。既定の家の場面には付けない。
    document.body.classList.toggle("vn-lift-props", !!meta.lift_scene_props);
    // BGM の準備は並行して進めるだけにして、会話の開始は待たせない。
    // 再生は playBgm 側が準備完了を待って始めるので、曲は用意でき次第フェードインする。
    preloadBgm(meta.bgm || requestedBgm());
    if (hooks.onEnter) hooks.onEnter(dlg.dialogue_id || "", dlg);
    dropRetired(); // 選び終えた前の画面（マップ等）を会話の後ろに残さない
    // 会話の間は、まだ片付いていない画面（大会の作業台・結果表など）も後ろに見せない（会話が終われば戻る）
    document.body.classList.add("vn-open");
    const me = running;
    if (me.cancelOnSkip && skipMode) { setSkip(false); finish(true); return; }
    if (opts.signal) {
      const cancel = () => { if (running === me) finish(true); };
      me.removeAbort = () => opts.signal.removeEventListener("abort", cancel);
      opts.signal.addEventListener("abort", cancel, { once: true });
      if (opts.signal.aborted) { cancel(); return; }
    }
    // 画像の待ち時間は場面転換の幕で覆う。短い固定待ちで読み込みを打ち切らない。
    // 最初の行を出す前に名前欄と本文の明朝を待つ。失敗時は代替書体で続ける。
    const fontsReady = loadVnFonts().catch(() => []);
    const assetsReady = Promise.all([settingsReady, fontsReady, bgReady.assetsReady || bgReady, ...portraitsReady.map((u) => imageReady(u, 15000))]);
    prefetch(dlg);
    // アダム初回の会話を開いた時点で、会話中の寄り帯と初登場の素材を並行して準備する。
    // 会話の初行に必要な素材ではないため、assetsReady には加えない（#5012）。
    if (me.id === "ch1_adam_first" && !vnTest.turbo && !skipMode) {
      const cue = me.queue.map((line) => conversationCutinCue(me.id, line)).find(Boolean);
      if (cue) void imageReady(conversationCutinSrc(cue), null);
      if (!state?.flags?.[introSeenKey("adam")]) prefetchIntro("adam");
    }
    waitSceneAssets(bgReady, me, assetsReady).then(() => {
      if (running !== me) return;
      sceneBgm(meta);
      me.ready = true;
      layers.vn.classList.add("active");
      document.body.classList.add("in-vn");
      syncRainSound();
      next();
    });
  });
}

/** metadata.bgm: その会話の間だけ鳴らす曲（jump 先でも切り替わる。会話が終われば元の曲へ） */
function sceneBgm(meta) {
  if (!meta?.bgm) return;
  running.bgmOnSpeaker = meta.bgm_on_speaker ? { id: meta.bgm_on_speaker, key: meta.bgm } : null;
  if (running.bgmOnSpeaker) return;
  running.sceneTrack = meta.bgm;
  playBgm(meta.bgm);
}

function speakerBgm(id) {
  const cue = running?.bgmOnSpeaker;
  if (!cue || cue.id !== id) return;
  running.bgmOnSpeaker = null;
  running.sceneTrack = cue.key;
  playBgm(cue.key);
}

/** 仕事を離れた私的な場面か（metadata.private_scene）。名前欄の呼び名に使う */
const sceneContext = (dlg) => (dlg?.metadata?.private_scene ? "private" : null);

/** 連絡の種類は明示された現在の場面だけに表示し、公私の呼び名・声の区別は保つ。 */
function lineDisplayName(line, r) {
  // 初対面を演じる行だけ、名札とログの名前を伏せる。立ち絵や声には元の speaker を使う。
  const speaker = line.speaker && line.hide_name === true ? "???" : String(line.speaker || "");
  const name = speaker === "samechan" && line.voice === "korochan" ? "コロちゃん"
    : speaker ? displayName(speaker, state, { context: r.context }) : "";
  const scene = r.currentId && r.currentId !== r.id ? DB.dialogues[r.currentId] : r.dlg;
  return name && scene?.metadata?.contact_channel === "lime" ? `${name}（LIME）` : name;
}

/** 再生中の会話で衣装を指定された人物だけ切り替える。 */
function scenePortraitInfo(speaker, face) {
  const costume = running?.portraitCostume;
  const dressed = costume && (costume.speaker === speaker || (Array.isArray(costume.speakers) && costume.speakers.includes(speaker)));
  return portraitInfo(speaker, face, undefined, dressed ? costume.key : undefined);
}

/** 実際にこの行に出す立ち絵。無言の同席者と話者が別なら両方待つ。 */
function linePortraits(line) {
  return [...new Set([
    line.portrait !== false && canShowPortrait(line.speaker) ? scenePortraitInfo(line.speaker, line.face)?.src : null,
    line.portrait ? scenePortraitInfo(line.portrait, line.portrait_face || "normal")?.src : null,
  ].filter(Boolean))];
}

/** 最初の表示行に必要な絵だけを幕の内側で準備する。後続の表情は先読みへ任せる。 */
function firstPortraits(dlg) {
  for (const l of dlg?.lines || []) {
    if (!l.type) return linePortraits(l);
    // 分岐・別場面・演出を越えた行を、今の場面の開始条件にしない。
    if (["choice", "condition", "jump", "bg", "show_cg", "hide_cg", "motion", "reflection", "game_over"].includes(l.type)) break;
  }
  return [];
}

let lastSceneBgRef = null; // DBGで背景の絵柄を替えた時に、表示中の会話の背景を描き直す
/** 会話の背景（昼夜の差分・夜の色調補正つき） */
function sceneSetBg(ref, ready = [], unscaledBgWait = false) {
  lastSceneBgRef = ref;
  const { url, tint } = sceneBg(ref, timeOfDay());
  return url ? setBg(url, { tint, ready, unscaledBgWait }) : Promise.resolve();
}

const PREFETCH_FIRST = 16; // 会話の入口（開始・jump）で先に読む枚数
const PREFETCH_AHEAD = 16; // 送りに合わせて、この先の何行ぶんを先に読むか（#3500 C-8）
function sceneStill(id) {
  return globalThis.document?.documentElement?.dataset?.vt === "on" ? portraitStillUrl(id) : null;
}
function collectArt(lines, urls) {
  for (const l of lines || []) {
    if (!l.type) for (const url of linePortraits(l)) urls.add(url);
    if (l.type === "screen" && CINEMA_SCENES.includes(l.scene)) urls.add(cinemaSceneUrl(l.scene));
    if (l.type === "show_cg") {
      urls.add(sceneStill(l.cg_id) || (!l.portrait_only && cgUrl(l.cg_id)));
    }
  }
  return urls;
}
/** 同じ会話の中で一度頼んだ絵は頼み直さない（jump のたびの再発行もしない）。 */
function requestArt(urls, r = running) {
  const asked = r ? (r.prefetched ??= new Set()) : new Set();
  const fresh = [...urls].filter((u) => u && !asked.has(u));
  fresh.forEach((u) => asked.add(u));
  if (fresh.length) preload(fresh, 0);
}
function prefetch(dlg) {
  if (!dlg) return;
  const urls = collectArt((dlg.lines || []).slice(0, PREFETCH_AHEAD), new Set());
  requestArt([...urls].slice(0, PREFETCH_FIRST));
}
/** 入口の16枚より後ろの表情・CGも、読み進めるのに合わせて先の行のぶんを頼む（分岐は選ばれて差し込まれた時点で入る）。 */
function prefetchAhead(r) {
  requestArt(collectArt(r.queue.slice(0, PREFETCH_AHEAD), new Set()), r);
}

// 仕様（#1362）: 報酬（metadata / growth_stats）と解決値の id は開始台本（running.id / running.dlg）に属し、
// jump 先の台本へは差し替えない。表示中の台本 ID は running.currentId が持つ。
function dialogueAffinity(r, id, pts, remote = (r.currentId && r.currentId !== r.id ? DB.dialogues[r.currentId] : r.dlg)?.metadata?.contact_channel === "lime") {
  if (!id || !(pts > 0)) return;
  // 強制イベント（前夜祭など）では好感度を上げない（2026-11-06 オーナー決定）。
  if (r.dlg?.metadata?.forced_event) return;
  // 初対面の行・選択肢の報酬は読了まで保留。中断では♥1の保証も確定しない。
  if (!remote && !r.metBefore[id] && !(state.lovers || []).includes(id)) { r.firstAffinity.add(id); return; }
  // この signal は読了・中断・別会話への交代時に閉じる。
  gainAffinity(id, pts, { remote, dialogueEnd: r.assetWait.signal });
}

function completeDialogueAffinity(r) {
  if (!state || state !== r.owner) return;
  const meta = r.dlg.metadata || {};
  // 強制イベントでの出会いは、初対面の♥1も付けない。面識の保留はそのまま残し、次の通常の出会いで♥1にする。
  if (meta.forced_event) { r.firstAffinity.clear(); return; }
  if (meta.add_affinity) for (const [id, n] of Object.entries(meta.add_affinity)) dialogueAffinity(r, id, n * 6, meta.contact_channel === "lime");
  if (meta.contact_channel !== "lime") {
    for (const id of Object.keys(state.met || {})) if (state.met[id] && !r.metBefore[id] && id !== "hajime"
      && (!r.metAtStart[id] || r.encountered.has(id))) r.firstAffinity.add(id);
    for (const id of r.firstAffinity) gainAffinity(id, 1, { firstMeeting: true });
  }
}

// 軒下に入る行から、次の「一、二、三」まで。読んでいる人の操作を待たせない。
async function templeDrips(r) {
  const active = () => running === r && !skipMode && !vnTest.turbo && !document.hidden
    && r.currentId === "kannon_rain_drops" && (isActiveDialogueLine(1) || isActiveDialogueLine(2))
    && layers.weather?.dataset.place === "temple";
  for (let i = 0; i < 3 && active(); i++) {
    const ground = document.querySelector('.vt-shell[data-scene="vn"] .vt-bg .weather-ground[data-surface="steps"]');
    const drop = ground && !reducedMotion() ? el("i.weather-eave") : null;
    if (drop) ground.append(drop);
    await sleep(330);
    if (active()) playRainDrip();
    await sleep(590);
    drop?.remove();
  }
}

function finish(cancelled = false) {
  const r = running;
  running = null;
  r.assetWait.abort();
  clearTimeout(autoTimer);
  stopTyping(r);
  r.removeAbort?.();
  flushSeenLines(); // 会話の終わりに、この会話で初めて読んだ行の既読印をまとめて保存する
  const meta = r.dlg.metadata || {};
  // metadata / growth_stats の報酬（会話の最後にまとめて付く）
  if (!cancelled && meta.add_stat) applyStats(meta.add_stat);
  if (!cancelled) completeDialogueAffinity(r);
  if (!cancelled && r.dlg.growth_stats) applyStats(r.dlg.growth_stats);
  if (!cancelled && meta.flavor_lesson) notifyMastery(learnFlavorStory(state, r.dlg, DB.flavorById));
  if (!cancelled && r.owner === state) for (const { recipe, note } of r.recipeNotes || []) {
    const addMemory = recipe.free_discovery && !sceneRecipeRead(state, recipe);
    if (completeRecipeNote(state, recipe, note)) {
      const action = recipe.scene_unlock === "memory" ? "思い出の" : "教わった";
      const met = recipeNoteOrigin(recipe, note);
      if (met || recipe.inspiration || recipe.occasion) {
        const where = recipe.inspiration ? `${recipe.inspiration}でひらめいた` : recipe.occasion;
        toast(`「${recipe.name}」をレシピ帳に追加`, {
          kind: "good", se: "page", ms: 3800, detail: met || `${where}　／　${recipe.impression}`,
        });
      } else toast(`📖 ${action}「${recipe.name}」をレシピ帳に書き加えた`, { kind: "good", se: "page" });
    } else if (addMemory) {
      toast(`📖 「${recipe.name}」に思い出を書き添えた`, { kind: "good", se: "page" });
    }
  }
  if (!cancelled) awardLoverSceneExp(r.id, r.owner);
  // 好感度イベントを最後まで読んだら、読んだ枝のダイジェストを残す（#5332）。中断・LOAD後の古い会話では残さない。
  if (!cancelled && r.toEnd && r.owner === state) recordRelationshipDigests(state, r.visited, r.taken);
  if (!cancelled && r.growthScene) earnSceneCompletion(r.growthKey || r.id, r.owner);
  layers.vn.classList.remove("active");
  hideLog();
  document.body.classList.remove("in-vn", "vn-open", "vn-lift-props");
  syncRainSound();
  hidePortraitCg();
  if (dom.direct) Object.assign(dom.view, { cg: null, diagram: null, scent: null });
  else {
    dom.cg.classList.remove("show");
    releaseCg();
  }
  clearPortraits();
  cutin?.clear();
  hideShishaDiagram(); // 会話終了（SKIP/キャンセル含む）で図解を片付ける（#1128）
  layers.vn.classList.remove("sumi-lesson"); // 講座の鍵も外す（#5954）
  dropPosterShelf(); // 縦画面の上の絵へ移したポスター棚も残さない
  setCinemaScreen(null, { redraw: false }); // 紙芝居の場面は会話の中だけ。次に映画館を描く時は代表の場面から
  if (!dom.direct) dom.effect.dataset.effect = "";
  layers.vn.classList.remove("sepia", "flashback");
  // SKIPは会話が終わっても解除しない（場面をまたいで保持する。#3558 項目7・オーナー決定 2026-11-25）
  releaseDuck(r);
  // LOAD や別場面が要求した曲を、終了した会話の復帰処理で上書きしない。
  if (r.sceneTrack && r.owner === state && requestedBgm() === r.sceneTrack) {
    playBgm(r.bgmBefore, { resumeFading: true });
  }
  r.resolve({ id: r.id, visited: r.visited, ...(cancelled ? { cancelled: true } : {}) });
}

function advance(event, manual = true) {
  if (!running || running.waitingChoice) return;
  // 章末のCGを閉じている間も、会話を送ろうとした入力として通知する。
  running.onAdvanceInput?.(event);
  if (!running.ready) return;
  if (manual && running.pages && !skipMode && !vnTest.turbo) SE.textAdvance();
  if (running.typing) return completeTyping();
  if (running.pages && running.pageIdx < running.pages.length - 1) {
    running.pageIdx++;
    renderPage();
    return;
  }
  next();
}

function next() {
  const r = running;
  if (!r) return;
  if (r.hesitation && !r.hesitation.model.current(state)) return finish(true);
  if (!skipMode && !vnTest.turbo) markSeenLine(r.activeSeenKey);
  r.activeSeenKey = null;
  cutin?.leave({ still: reducedMotion() });
  if (!skipMode && !vnTest.turbo) prefetchAhead(r);
  // BGMの息継ぎは、その行を読み終えて次へ進むところで戻す。すぐ次の台詞行も duck なら下げたまま渡す（戻して下げ直すと音量が波打つ）。
  if (!r.queue[0]?.duck || r.queue[0].type) releaseDuck(r);
  // 読み終えた行の合図を、次の行の画像待ち・制御行へ持ち越さない。
  setNext(false);
  r.pages = null;
  // 制御行はまとめて処理し、表示する台詞行に着いたら止まる
  for (;;) {
    const line = r.queue.shift();
    if (line === undefined) return introThenShow();
    const type = line.type || "";
    if (type === "romance_hesitation") { resumeRomanceHesitation(line.action); return; }
    if (type === "romance_memory") {
      clearPortraits(); r.slots = {};
      continue;
    }
    if (!type) return introThenShow(line);
    if (type === "choice") return introThenShow(line, showChoices);
    if (type === "game_over") return finish();
    if (type === "condition") { if (handleCondition(line)) return; continue; }
    if (type === "jump") { if (!line.next_id) warnVn("jump-missing-next-id", r.currentId || r.id); else if (jumpTo(line.next_id)) return; continue; }
    if (type === "set_flag") {
      const contact = /^_lime_contact_(.+)$/.exec(line.flag || "");
      const alreadyConnected = contact && (state.flags[line.flag] || state.contacts.includes(contact[1]));
      state.flags[line.flag] = true;
      const m = /^_met_(.+)$/.exec(line.flag || "");
      if (m) {
        markMet(m[1], { known: r.affinityKnown.has(m[1]) });
        if (needsIntro(m[1])) queueIntro({ id: m[1] });
      }
      if (contact && !alreadyConnected && !vnTest.turbo) {
        const id = contact[1];
        const key = `_lime_exchange_shown_${id}`;
        if (!state.flags[key]) {
          state.flags[key] = true;
          r.ready = false;
          limeExchange(id).then(() => { if (running === r) { r.ready = true; next(); } });
          return;
        }
      }
      continue;
    }
    if (type === "show_cg") {
      r.ready = false;
      const shown = line.portrait_only ? showPortraitCg(line.cg_id) : showCg(line.cg_id, line.effect);
      shown.then(() => { if (running === r) { r.ready = true; next(); } });
      return;
    }
    // 一度きりのモーショングラフィックス（core/scene-motions.js）。終わるまで次の行へ進まない
    if (type === "motion") {
      if (vnTest.turbo) continue;
      const run = { lime: () => limeExchange(line.char_id, line.context), purikura: () => purikuraShot(),
        c_station_judges: () => import("../craft/judge-guide.js")
          .then(({ showStationJudges }) => showStationJudges(r.owner, r.assetWait.signal))
          .catch(error => warnVn("c-station-judges", error.message)),
        // judge_card: 本戦の審査員紹介で、店頭と同じ審査員カードを会場の背景で映す。char_id なしは審査席の一覧
        judge_card: () => import("../craft/judge-guide.js")
          .then(({ showJudgeIntroduction }) => showJudgeIntroduction(r.owner, line.char_id, r.assetWait.signal))
          .catch(error => warnVn("judge-card", error.message)),
        dragon: () => sceneMoment("dragonSmoke"), // dragon: 第4章 前夜祭の龍の煙（#2688 A5）
        taste: () => sceneMoment("tasteFade"), // taste: 第2章 一口ぶんの煙から甘さの色だけが抜ける（#3965）
        // unveil: 第4章 四つ目の台に立つ男の影がほどけて本人の姿になる（#3965）。立ち絵は会話と同じ枠取りで渡す
        unveil: () => sceneMoment("shadowUnveil", unveilFigure(line.char_id, line.face)),
        // gaze: 修羅場で恋人たちの視線が刺さる。その場にいる恋人は呼び出し側が play の cast で渡す（無ければ会ったことのある恋人全員）。
        // "brief": true はプチ修羅場の短い版
        gaze: () => gazeCutin(r.cast || (state.lovers || []).filter((id) => state.met?.[id]), { brief: line.brief === true }) }[line.id];
      if (!run) continue;
      // 審査員紹介のカードは SKIP 中と、カード以外を見る自動テストでは出さない。
      if (line.id === "judge_card" && (skipMode || vnTest.skipJudgeCard)) continue;
      if (line.id === "lime") {
        const key = `_lime_exchange_shown_${line.char_id}_${line.context || "work"}`;
        if (state.flags[key]) continue;
        state.flags[key] = true;
      }
      r.ready = false;
      run().then(() => { if (running === r) { r.ready = true; next(); } });
      return;
    }
    if (type === "intro") {
      const id = line.char_id;
      const variant = line.variant || "";
      if (state.flags[introSeenKey(id, variant)]) continue;
      // はじめの指定紹介以外は、本人が立ち絵で話すまで予約しておく。
      if (id !== "hajime") { queueIntro({ id, variant, override: line.intro || {} }); continue; }
      if (vnTest.turbo) { markIntroSeen(id, variant); continue; }
      stopSkipForIntro();
      r.ready = false;
      playIntro(id, { variant, override: line.intro || {}, waitAssets: introAssetWait(r), isSkipping: () => skipMode })
        .then(() => { if (running === r) { r.ready = true; next(); } });
      return;
    }
    if (type === "hide_portrait") {
      if (dom.direct) { dom.view.actors.delete(line.char_id); dom.view.changed?.(); }
      else {
        dom.portraits.querySelector(`img[data-speaker="${line.char_id}"]`)?.remove();
        layoutPortraits();
      }
      delete r.slots[line.char_id];
      continue;
    }
    if (type === "buy_keepsake") {
      const branch = buyKeepsake(line.item_id) ? line.next_success : line.next_failure;
      if (branch && r.branches[branch]) insertBranch(r, branch);
      continue;
    }
    if (type === "hide_cg") {
      hidePortraitCg();
      if (dom.direct) {
        if (!line.portrait_only) dom.view.cg = null;
        dom.view.changed?.();
      }
      if (line.portrait_only) continue;
      r.ready = false;
      dom.cg?.classList.remove("show", "cg-focus-window", "cg-focus-sketch-cat", "cg-focus-sketch-blank");
      visualSettled(dom.cg).then(() => { releaseCg(); if (running === r) { r.ready = true; next(); } });
      return;
    }
    if (type === "apply") { applyLine(line); continue; }
    if (type === "note") { onNote(line); continue; }
    if (type === "remember") { rememberRelationship(line.memory_id); continue; }
    if (type === "reflection") { r.queue.unshift(...relationshipReflectionLines(line)); continue; }
    if (type === "bg") {
      if (!line.bg) continue;
      r.ready = false;
      waitSceneAssets(sceneSetBg(line.bg), r).then(() => {
        if (running !== r) return;
        r.onBackground?.(line.bg);
        r.ready = true;
        next();
      });
      return;
    }
    if (type === "sfx") { playSe(line.id); continue; }
    // 映画館の紙芝居（#4484・BGU18）: スクリーンにその場面の絵を映す（"off" で消す）。背景は替えない
    if (type === "screen") { setCinemaScreen(line.scene || null); continue; }
    // 一服の「間」（KMR11）: 口元から煙を吐き、煙が顔の前に広がるまで短く待ってから次の行へ（晴れると表情が変わっている）。
    // 早送り中は煙も間も出さない
    if (type === "fx" && line.id === "exhale") {
      const hold = dom.direct || skipMode || vnTest.turbo ? 0 : vnBreath(line, { host: layers.vn, portraits: dom.portraits });
      if (!hold) continue;
      r.ready = false;
      sleep(hold).then(() => { if (running === r) { r.ready = true; next(); } });
      return;
    }
    if (type === "fx") { runFx(line); continue; }
    // 未知の行タイプは黙って飛ばす（データ先行で書けるように）
  }
}

function jumpTo(id) {
  const target = DB.dialogues[id];
  if (!target) { warnVn("jump-target-missing", id); return; }
  // 表示中の台本として currentId を引き継ぐ。id / dlg は開始台本のまま（finish() の仕様・#1362）
  running.currentId = id;
  running.queue = queuedLines(id, target.lines);
  running.branches = target.branches || {};
  running.context = sceneContext(target);
  if (target.metadata?.clear_portraits) {
    clearPortraits();
    running.slots = {};
  }
  running.visited.push(id);
  // 場面移動でも BGM の準備完了は待たない（playBgm 側が完了後に鳴らす）。
  if (target.metadata?.bgm) preloadBgm(target.metadata.bgm);
  if (hooks.onEnter) hooks.onEnter(id, target);
  prefetch(target);
  if (target.metadata?.bg || target.metadata?.bgm) {
    const r = running;
    r.ready = false;
    const background = sceneSetBg(target.metadata.bg, firstPortraits(target));
    waitSceneAssets(background, r).then(() => { if (running === r) { sceneBgm(target.metadata); r.ready = true; next(); } });
    return true;
  }
  return false;
}

function handleCondition(line) {
  const kind = line.condition_type || "stat";
  let ok;
  if (kind === "stat") {
    const key = STAT_EN[line.stat] || line.stat;
    ok = (state.stats[key] || 0) >= Number(line.threshold || 0);
  } else if (kind === "tournament_finished") {
    ok = tournamentFinished(state, line.tournament_chapter);
  } else if (kind === "craft_basics_experienced") {
    ok = basicsExperienced();
  } else if (kind === "money") {
    ok = state.money >= Number(line.threshold || 0);
  } else if (kind === "flag") {
    ok = !!state.flags[line.flag];
  } else if (kind === "flag_count") {
    ok = (Number(state.flags[line.flag]) || 0) >= Number(line.threshold === 0 ? 0 : (line.threshold || 1)); // 数値0だけ既定1に化かさない（文字列 "0" と結果をそろえる。#1362）
  } else if (kind === "met") {
    ok = !!state.met[line.char_id];
  } else if (kind === "contact") {
    // 連絡先を交換済みか。spots.js の hasContact と同じ判定を、保存値を書き換えずに読むだけ（旧セーブ互換）。
    // threshold は LIME_EXCHANGE と同じ「固有会話の消化数」。
    const id = line.char_id;
    ok = (state.contacts || []).includes(id) || !!state.flags[`_lime_contact_${id}`]
      || (!!line.threshold && (state.story?.[id] || 0) >= Number(line.threshold));
  } else if (kind === "affinity") {
    ok = affinityLevel(line.char_id) >= Number(line.threshold || 0);
  } else {
    const v = hooks.evalCondition ? hooks.evalCondition(line) : undefined;
    if (v === undefined) { warnVn("condition-unknown", kind); ok = false; }
    else ok = !!v;
  }
  const key = String((ok ? line.next_true : line.next_false) || "");
  // 単独で条件関数を使うデータ検証では currentId が無い。実再生時だけ既読キーを付ける。
  if (key && running.branches[key]) {
    running.noteTaken?.(key);
    running.queue.unshift(...(running.currentId ? queuedLines(running.currentId, running.branches[key], key) : running.branches[key]));
  } else if (key && DB.dialogues[key]) { running.noteTaken?.(key); return jumpTo(key); }
  else if (key) warnVn("branch-unresolved", key);
}

function applyLine(line) {
  if (line.stats) applyStats(line.stats);
  if (line.money) addMoney(line.money);
  if (line.affinity) for (const [id, n] of Object.entries(line.affinity)) dialogueAffinity(running, id, n * 6);
}

function onNote(line) {
  // レシピのメモは通った行だけを読了まで預かる。中断・LOADでは何も付けない。
  const note = line.note_id;
  const recipe = note && DB.recipes.find(r => recipeGiftNote(r) === note || sceneRecipeNote(r) === note || recipeMeetNote(r) === note || r.memo_after?.note === note);
  if (recipe) {
    (running.recipeNotes ||= []).push({ recipe, note });
    return;
  }
  state.flags[`_note_${line.note_id}`] = true;
  toast(`📝 メモした ──「${line.label || "話の要点"}」`, { kind: "good", se: "page" });
}

function runFx(line) {
  const id = line.id;
  // 早送りでは一瞬の装飾を積まない。セピア等の場面状態と解除は通常どおり適用する。
  if ((skipMode || vnTest.turbo) && ["shake", "flash", "imp", "gold", "cutin", "scent"].includes(id)) return;
  autoFxGap = 6;
  if (id === "shake") { shake(); SE.hit(); }
  else if (id === "flash" || id === "imp") flash(id === "imp" ? "gold" : "white");
  // 金の閃光＋決めの音。旧名 cutin は登場カットインと紛らわしいので gold に改めた（#2688 F8。古い台本の cutin も同じ動き）
  else if (id === "gold" || id === "cutin") { flash("gold"); SE.just(); }
  else if (id === "sepia") layers.vn.classList.add("sepia");
  else if (id === "sepia_off") layers.vn.classList.remove("sepia");
  else if (id === "flashback") layers.vn.classList.add("flashback");
  else if (id === "flashback_off") layers.vn.classList.remove("flashback");
  else if (id === "scent") scent(line.color || "#e8c27a", line.color2 || line.color || "#b8743a");
  else if (dom.direct) return; // 以降は横の一枚絵専用の寄り引き
  // #1076: 完成CGの窓辺へ短く視線を寄せる／全景へ戻す。SKIP中・低減モーションではカメラを動かさない。
  else if (id === "cg_focus_window") { if (!skipMode && !reducedMotion()) dom.cg.classList.add("cg-focus-window"); }
  else if (id === "cg_focus_reset") dom.cg.classList.remove("cg-focus-window");
  // #1076 DAY3: 下描きCGの回答部分（猫の顔／未着色の右側）へ一度だけ短く寄せる。SKIP中・低減モーションでは全景のまま。
  else if (id === "cg_focus_sketch_cat") { if (!skipMode && !reducedMotion()) { dom.cg.classList.remove("cg-focus-sketch-blank"); dom.cg.classList.add("cg-focus-sketch-cat"); } }
  else if (id === "cg_focus_sketch_blank") { if (!skipMode && !reducedMotion()) { dom.cg.classList.remove("cg-focus-sketch-cat"); dom.cg.classList.add("cg-focus-sketch-blank"); } }
  else if (id === "cg_focus_sketch_reset") dom.cg.classList.remove("cg-focus-sketch-cat", "cg-focus-sketch-blank");
}

function scent(c1, c2) {
  if (dom.direct) {
    const puff = dom.view.scent = { c1, c2 };
    dom.view.changed?.();
    setTimeout(() => {
      if (dom.view.scent === puff) { dom.view.scent = null; dom.view.changed?.(); }
    }, 4200);
    return;
  }
  const puff = el("div.vn-scent", { style: { "--c1": c1, "--c2": c2 } });
  layers.vn.append(puff);
  setTimeout(() => puff.remove(), 4200);
}

// 縦の外枠だけが使う絵。横では読み込まず、回転した時のために表示区間の ID だけを持つ。
async function showPortraitCg(id) {
  const r = running;
  const target = portraitStillUrl(id);
  if (!target) return; // 未登録・画像未着地の縦スチルは黙って飛ばす（立ち絵・表情を維持）
  const url = document.documentElement.dataset.vt === "on" ? target : null;
  if (url && !await waitSceneAssets(imageReady(url, 15000), r)) return;
  if (running !== r) return;
  if (dom.direct) { dom.view.portraitCg = { id, url: target, tall: true }; dom.view.changed?.(); }
  else dom.cg.dataset.portraitCg = id;
}

async function showCg(id, effect = "") {
  hidePortraitCg();
  const r = running;
  // 縦の一枚絵は横版の取得を待たない。縦版が読めない時だけ横版を使う。
  const portrait = sceneStill(id);
  let url = portrait || cgUrl(id);
  if (!url) return;
  if (!await waitSceneAssets(imageReady(url, 15000), r)) {
    if (running !== r || !portrait) return;
    url = cgUrl(id);
    if (!url || !await waitSceneAssets(imageReady(url, 15000), r)) return;
  }
  if (running !== r) return;
  // effect:"cheki": シャッター→フラッシュ→フィルムが出てきて現像されたところで、同じ位置にCGを置く
  const place = (instant) => {
    if (running !== r) return;
    if (dom.direct) {
      dom.view.cg = { id, url, tall: url === portrait };
      dom.view.changed?.();
      return;
    }
    if (portrait && url !== portrait) dom.cg.dataset.wideFallback = id;
    else delete dom.cg.dataset.wideFallback;
    dom.cg.dataset.cg = id;
    dom.cg.style.backgroundImage = `url("${url}")`;
    if (instant) dom.cg.style.transition = "none";
    dom.cg.classList.add("show");
    if (instant) { void dom.cg.offsetWidth; dom.cg.style.transition = ""; }
  };
  if (effect === "cheki" && !vnTest.turbo) await chekiShot(url, () => place(true));
  if (running !== r) return;
  if (dom.direct ? dom.view.cg?.id !== id : !dom.cg.classList.contains("show") || dom.cg.dataset.cg !== id) place(false);
  if (!vnTest.turbo) await visualSettled(dom.cg);
  if (running !== r) return;
  if (hooks.onCg) hooks.onCg(id);
}

/**
 * 退場し終えたCGの絵を手放す（#3500 C-12）。消えた後も background-image が残ると、会話が終わっても
 * 最後のCGのデコード済みの絵を抱えたままになりうるため。退場の途中で外すとフェードが切れるので、動きが終わってから外す。
 * その間に次のCGが出ていれば（show が付いていれば）触らない。
 */
function releaseCg() {
  const cg = dom.cg;
  if (!cg || cg.classList.contains("show")) return;
  visualSettled(cg).then(() => { if (!cg.classList.contains("show")) cg.style.backgroundImage = ""; }, () => {});
}

/** CSSの表示・退場が終わるまで待つ。SKIPでも途中の透明な絵を次の行で消さない。
 * 終わらない動き（infinite）は待たない。入場の transition が環境で片付かないときも、
 * 本文を出さずに止めたままにしない（上限を超えたら次へ進む）。 */
async function visualSettled(node, ms = 800) {
  await nextFrame();
  if (!node) return; // 縦専用では横の一枚絵もそのアニメーションも無い
  const animations = node.getAnimations().filter((animation) => {
    const iterations = animation.effect?.getTiming?.()?.iterations;
    return iterations !== Infinity && animation.playState !== "idle";
  });
  if (!animations.length) return;
  let timer;
  await Promise.race([
    Promise.all(animations.map((animation) => animation.finished.catch(() => {}))),
    new Promise((resolve) => { timer = setTimeout(resolve, ms); }),
  ]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------- 台詞行

function queueIntro(cue) {
  if (!running.pendingIntros.some((pending) => pending.id === cue.id && (pending.variant || "") === (cue.variant || ""))) {
    running.pendingIntros.push(cue);
    // 紹介の絵と書体を今から取り始める。本人の行を読んでいる間に届けば、送った後に待たない（#2444 観察4）
    if (!vnTest.turbo) prefetchIntro(cue.id, cue);
  }
}

/** 紹介の絵・書体の待ちにも、ほかの素材の待ちと同じ読み込みの表示を添える（▼は送った時点で消えている。#2444 観察4） */
const introAssetWait = (r) => (ready) => waitSceneAssets(ready, r);

// 読み進めた時点で、本人の立ち絵と発話を見た紹介だけを出す。
function introThenShow(line, show = showLine) {
  const r = running;
  // 回想は面識・紹介・相手の発話を発生させない。
  if (line?._romanceTransient) return show(line);
  const due = r.pendingIntros.filter(({ id, variant }) => r.spoken.has(id) && !state.flags[introSeenKey(id, variant || "")]);
  r.pendingIntros = r.pendingIntros.filter((cue) => !due.includes(cue));
  if (!due.length) return line ? show(line) : finish();
  if (vnTest.turbo) {
    due.forEach(({ id, variant }) => markIntroSeen(id, variant || ""));
    return line ? show(line) : finish();
  }
  stopSkipForIntro();
  r.ready = false;
  (async () => {
    for (const { id, variant, override } of due) {
      await playIntro(id, { variant, override, onAppear: () => speakerBgm(id), waitAssets: introAssetWait(r), isSkipping: () => skipMode });
    }
    if (running !== r) return;
    r.ready = true;
    if (line) show(line); else finish();
  })();
}

/** 図解の表示・段階・片付け（#1128）と、講座中の立ち絵の鍵（#5954）を一緒に切り替える。
 * "show" の回はボード自体の滑りも省く（still）。鍵 .sumi-lesson は #vn と、縦画面の写しが
 * 自分の絵の場所へ付け直すための元として使う。 */
function applyDiagram(step) {
  const still = reducedMotion() || skipMode || vnTest.turbo || step === "show";
  if (step === "hide") {
    layers.vn.classList.remove("sumi-lesson");
    if (dom.direct) dom.view.diagram = null;
    else hideShishaDiagram();
    return;
  }
  layers.vn.classList.add("sumi-lesson");
  if (dom.direct) dom.view.diagram = { step, still };
  else showShishaDiagram(step, { still });
}

async function showLine(line) {
  const r = running;
  if (!r) return;
  r.ready = false;
  clearTimeout(autoTimer);
  const images = linePortraits(line);
  const cutinCue = line._romanceTransient || skipMode || vnTest.turbo ? null : conversationCutinCue(r.currentId || r.id, line);
  const cutinSrc = cutinCue ? conversationCutinSrc(cutinCue) : null;
  // アダム初回の寄り帯は先読み済みが基本。通信が遅い時も、補助演出だけで本文を長く止めない。
  const optionalCutin = cutinSrc && cutinCue.dialogue === "ch1_adam_first";
  const optionalCutinReady = optionalCutin ? imageReady(cutinSrc, 250) : null;
  if (cutinSrc && !optionalCutin) images.push(cutinSrc);
  // 選択したUIの書体で折り返す。初回だけ代替フォントでページを決めない。
  // look-vertical.css と同じ組版（字 32px・字間 0.03em・有効幅 544px）。実寸への丸めで改行を変えない。
  const root = dom.direct && getComputedStyle(document.documentElement);
  const metrics = root && { width: 548, fontStyle: "normal", fontFamily: root.getPropertyValue("--font"),
    fontSize: "32px", fontWeight: root.getPropertyValue("--vt-dialogue-weight"), letterSpacing: 32 * 0.03 };
  const types = dom.direct ? [metrics] : [getComputedStyle(dom.text), getComputedStyle(dom.name)];
  const fontReady = Promise.all(types.map((type, i) => {
    const font = `${type.fontStyle} ${type.fontWeight} ${type.fontSize} ${type.fontFamily}`;
    const sample = i === 0 ? String(line.text || "あ") : "あ";
    if (document.fonts.check?.(font, sample)) return;
    // 書体待ちが止まると本文が出ない。先読み（vn-fonts.js）と同じ上限で、届き次第差し替える。
    let timer;
    return Promise.race([
      document.fonts.load(font, sample).catch(() => []),
      new Promise((resolve) => { timer = setTimeout(resolve, 4000, []); }),
    ]).finally(() => clearTimeout(timer));
  }));
  // 先読み16枚の外にある表情も、実際に使う行でデコードを待つ。
  const frameReady = !dom.direct && imageReady(uiThemeFrame(document.documentElement.dataset.uiTheme), 15000, { keep:true });
  await waitSceneAssets(Promise.all([fontReady, frameReady, optionalCutinReady, ...images.map((url) => imageReady(url, 15000))]), r);
  if (running !== r) return;
  if (line._romanceTransient && !r.hesitation?.model.current(state)) return finish(true);
  // 読んでいる間に直後の台詞の立ち絵をデコードし、表示時と同じ準備を共有する。
  const nextLine = r.queue[0];
  if (!vnTest.turbo && !skipMode && nextLine && !nextLine.type) {
    for (const url of linePortraits(nextLine)) void imageReady(url, 15000);
  }
  linesRead++;
  if (!line._romanceTransient && hooks.onLine) hooks.onLine(r.currentId || r.id, line);
  const speaker = String(line.speaker || "");
  const face = String(line.face || "");
  r.speaker = speaker;
  const scene = r.currentId && r.currentId !== r.id ? DB.dialogues[r.currentId] : r.dlg;
  if (speaker && speaker !== "hajime" && scene?.metadata?.contact_channel !== "lime") r.encountered.add(speaker);
  const name = lineDisplayName(line, r);
  // スミさんの講座（#5954）: 図解の "show" は立ち絵の入場より先に出す（ボード先行）。
  // diagram を使う台本は講座（ch1_sumi_basics・remake_tutorial_intro）だけなので、表示状態に鍵を掛ける。
  const lessonShow = line.diagram === "show";
  if (lessonShow) applyDiagram(line.diagram);
  // A line can retain its speaker/voice while using a dedicated cut instead of a portrait.
  const entrances = [updatePortraits(line.portrait === false ? "" : speaker, face)];
  // 無言の常連も会釈だけで場面に参加できる。名乗り・好感度の処理は発話と独立。
  if (line.portrait) {
    entrances.push(updatePortraits(line.portrait, line.portrait_face || "normal", true));
  }
  if (!vnTest.turbo) await Promise.all(entrances);
  if (running !== r) return;
  r.ready = true;
  if (!line._romanceTransient) speakerBgm(speaker);
  // 行付き演出（"fx":"shake" 等）／自動の軽演出（驚き・叫び）
  if (line.fx) runFx({ id: line.fx });
  else autoFx(line);
  // BGMの息継ぎ（#2828 採用29）: duck の行だけ今の曲を約 −6dB へ落とす。SKIP中・高速送りでは省く。
  if (line.duck && !skipMode && !vnTest.turbo) { r.ducked = true; duckBgm(DUCK_LEVEL, DUCK_IN_MS); }
  else releaseDuck(r);
  r.beat = beatMs(line.beat);
  // シーシャの仕組み解説の図解（#1128）。段階は絶対指定なのでSKIP・連打・LOADでも重ならない。
  // "show" は入場前に先行表示済み（#5954）なので、ここでは二重に出さない。
  if (line.diagram && !lessonShow) applyDiagram(line.diagram);
  let text = String(line.text || "");
  if (hooks.interpolate) text = hooks.interpolate(text);
  const cue = parseCue(text);
  if (!dom.direct) dom.box.classList.toggle("reward", !!cue);
  if (cue) {
    applyCue(cue);
    const clauses = text.slice(2).split("。").filter(Boolean).flatMap((clause) => {
      if (!/【(技術|センス|根性|魅力|洞察)】/.test(clause) || !clause.includes("上がった")) return [clause];
      if (clause.includes("【好感度】")) {
        const word = CUE_AMOUNT.find(([w]) => clause.includes(w))?.[0] || "上がった";
        return [`【好感度】が${word}`];
      }
      return [];
    });
    text = clauses.length ? `……${clauses.join("。")}。` : "";
    if (!text) return next();
  }
  // 未読に到達した時点でSKIPを止める。最後まで送った行だけを既読にする。
  r.activeSeenKey = line._seenKey;
  if (r.currentId === "kannon_rain_drops" && isActiveDialogueLine(1)) void templeDrips(r);
  if (skipMode && config.skipSeenOnly && !readSeenLines().has(r.activeSeenKey)) setSkip(false);
  let inner = playerInner(line);
  if (inner && hooks.interpolate) inner = hooks.interpolate(inner);
  log.push({ name, text: stripTags(text), ...(inner ? { inner: stripTags(inner) } : {}) });
  if (log.length > LOG_LIMIT) log.shift();
  // 入場待ちの間は前の名札と本文をそろえて残す。以降はawaitを挟まず一緒に切り替える。
  const thought = speaker === "hajime" && /^（/.test(line.text || "");
  if (dom.direct) {
    dom.view.name = speaker ? name : "";
    dom.view.kind = cue ? "reward" : thought ? "thought" : !speaker ? "narration" : "say";
  } else {
    if (speaker) {
      dom.name.textContent = name;
      dom.name.style.setProperty("--vn-name-length", String([...name].length));
      dom.name.title = name;
      dom.name.classList.add("show");
      nameFit?.fit();
    } else {
      dom.name.classList.remove("show");
    }
    dom.box.classList.toggle("narration", !speaker);
    dom.box.classList.toggle("thought", thought);
    dom.box.classList.toggle("has-inner", !!inner);
  }
  // 心の声の薄墨（#2828 採用7）: 「（」で始まる行は誰の行でも薄墨・少し小さく出し、文字送りの音を鳴らさない。
  r.innerVoice = /^（/.test(stripTags(text));
  r.pages = dialoguePages(text, inner, dom.text, dom.inner, { useCssWidth: stageParked(), metrics });
  r.pageIdx = 0;
  if (!NO_PORTRAIT.has(speaker) && Object.hasOwn(r.slots, speaker)) {
    r.spoken.add(speaker);
    if (needsIntro(speaker)) queueIntro({ id: speaker });
  }
  if (line.intro_on_portrait && line.portrait && Object.hasOwn(r.slots, line.portrait)) {
    markMet(line.portrait);
    r.spoken.add(line.portrait);
    if (needsIntro(line.portrait)) queueIntro({ id: line.portrait });
  }
  renderPage();
  // 文字送りを始めてから出す（相手の行の型は、文字送りが終わるまで待つ）
  if (cutinSrc && (!optionalCutin || imageReady.isReady(cutinSrc))) showCutin(r, cutinCue, cutinSrc);
}

/** 帯の中に敷く、今の背景の絵（CSS の background-image の値）。取れない時は空 */
function cutinBackdrop() {
  const top = [...(document.getElementById("bg")?.children || [])].filter((n) => n.classList.contains("bg-img")).at(-1);
  const image = top ? getComputedStyle(top).backgroundImage : "";
  return image && image !== "none" ? image : "";
}

/** 会話カットイン（#2990・2026-11-20 再設計 CCR）。台本で決めた行だけ、出せる条件（1会話1回・相手の立ち絵の枚数）を満たす時に出す */
function showCutin(r, cue, src) {
  const shown = Object.keys(r.slots);
  const ok = conversationCutinAllowed(cue, {
    shown: r.cutinShown, skip: skipMode, turbo: vnTest.turbo,
    cg: dom.direct ? !!(dom.view.portraitCg || dom.view.cg) : dom.cg.classList.contains("show") || (!!dom.cg.dataset.portraitCg && document.documentElement.dataset.vt === "on"),
    log: !!logView, choices: !!r.waitingChoice,
    intro: r.pendingIntros.some(({ id, variant }) => r.spoken.has(id) && !state.flags[introSeenKey(id, variant || "")]),
    protagonistVisible: shown.includes("hajime"),
    portraits: shown.length, portraitSpeakers: shown,
  });
  if (!ok) return;
  r.cutinShown = true;
  cutin?.show(cue, src, { still: reducedMotion(), bg: cutinBackdrop(), typing: !!r.typing });
}

// 報酬キュー: 「……【技術】と【センス】が少し上がった。」の規定フレーズを読んで加算する
// （1〜2=少し／3〜4=無印／5〜7=かなり／8〜=大きく）。台詞側の書式は CLAUDE.md が正本
const CUE_AMOUNT = [["大きく上がった", 8], ["かなり上がった", 6], ["少し上がった", 2], ["上がった", 3]];
const CUE_STAT = { 技術: "technique", センス: "sense", 根性: "guts", 魅力: "charm", 洞察: "insight" };
function parseCue(text) {
  if (!text.startsWith("……") || !text.includes("上がった")) return null;
  const gains = {};
  for (const clause of text.slice(2).split("。")) {
    const names = [...clause.matchAll(/【(技術|センス|根性|魅力|洞察|好感度)】/g)].map((m) => m[1]);
    const amt = (CUE_AMOUNT.find(([w]) => clause.includes(w)) || [null, 0])[1];
    for (const n of names) if (amt) gains[n] = (gains[n] || 0) + amt;
  }
  return Object.keys(gains).length ? gains : null;
}
function applyCue(gains) {
  for (const [ja, amt] of Object.entries(gains)) {
    if (CUE_STAT[ja]) applyStats({ [CUE_STAT[ja]]: amt });
    else if (ja === "好感度" && hooks.contextChar) dialogueAffinity(running, hooks.contextChar, amt * 3);
  }
}

function autoFx(line) {
  if (skipMode || vnTest.turbo) return;
  if (autoFxGap > 0) { autoFxGap--; return; }
  const t = String(line.text || "");
  let id = null;
  if (/[！!][！!]|[！!][？?]|[？?][！!]/.test(t)) id = "shake-soft";
  else if (line.face === "surprise" || /[…—][！!]/.test(t)) id = "imp";
  if (!id) return;
  autoFxGap = 6;
  if (id === "imp") flash("gold");
  else shake(document.getElementById("stage"), 300);
}

// 会話演出（#2828。#2732 の選別で採用）。どれも台本の印がある行だけで動き、SKIP・高速送り・瞬間表示では省く。
const PAUSE_MS = 400;                                  // [pause] で止まる長さ
const DUCK_LEVEL = 0.5, DUCK_IN_MS = 150, DUCK_OUT_MS = 400; // duck: 約 −6dB へ0.15秒で落とし、0.4秒で戻す
/** beat: true は0.5秒。数値（ms）は0.3〜0.8秒に収める */
function beatMs(beat) {
  if (beat === true) return 500;
  const ms = Number(beat);
  return Number.isFinite(ms) && ms > 0 ? Math.min(800, Math.max(300, ms)) : 0;
}
function releaseDuck(r) {
  if (!r?.ducked) return;
  r.ducked = false;
  duckBgm(1, DUCK_OUT_MS);
}

function renderPage() {
  const r = running;
  const page = r.pages[r.pageIdx];
  const raw = page.text;
  r.fullHtml = r.innerVoice ? `<span class="tx-voice">${formatHtml(raw)}</span>` : formatHtml(raw);
  if (!dom.direct) dom.text.dataset.pageLines = raw.includes("\n") ? "2" : "1";
  r.fullInnerHtml = page.inner ? formatHtml(page.inner) : "";
  r.spokenLength = visibleLength(r.fullHtml);
  const total = r.spokenLength + visibleLength(r.fullInnerHtml);
  r.totalLength = total;
  // 文中ポーズ（#2828 採用3）: [pause] の位置で文字送りを止める。続きのページは発言を出し終えた所から始まる。
  r.pauses = page.continuation ? [] : pausePoints(raw).filter((at) => at > 0 && at < r.spokenLength);
  stopTyping(r);
  setNext(false);
  const speed = vnTest.turbo ? 4 : config.textSpeed;
  if (speed >= 4 || skipMode) {
    r.typing = false;
    r.shown = total;
    finalizeRender(total);
    setNext(true);
    kickAuto();
    return;
  }
  // 重要行（[imp]）は一拍の「溜め」を置いてから出す。beat の行（#2828 採用1）は台詞欄を空けたまま長めに溜める。
  const hold = r.pageIdx === 0 ? Math.max(raw.includes("[imp]") ? 380 : 0, r.beat || 0) : 0;
  r.typing = true;
  r.shown = page.continuation ? r.spokenLength : 0;
  renderTyped(r.shown);
  if (hold) r.typeTimer = setTimeout(() => startTypingInterval(r), hold);
  else startTypingInterval(r);
  kickAuto();
}

// 文字送りは描画のフレームに合わせて進める（#3500 C-22）。速度1〜3は従来どおり「46／26／12ms ごとに step 文字」で、
// その送りの回数を経過時間から数え、そのフレームまでに来た送りをまとめて当てて、描画は1フレームに1回にする。
// 1秒あたりの文字数・[pause] の位置と長さ（0.4秒）・送り音の間隔は従来と同じ。負荷で間隔が乱れても文字数が時間に追いつく。
const nextTypeFrame = (fn) => typeof requestAnimationFrame === "function" ? requestAnimationFrame(fn) : setTimeout(fn, 16);
const cancelTypeFrame = (id) => typeof cancelAnimationFrame === "function" ? cancelAnimationFrame(id) : clearTimeout(id);
function stopTyping(r) {
  if (!r) return;
  clearInterval(r.typeTimer);
  clearTimeout(r.typeTimer);
  if (r.typeFrame) cancelTypeFrame(r.typeFrame);
  r.typeFrame = 0;
}

function startTypingInterval(r = running) {
  if (!r || !r.typing) return;
  stopTyping(r);
  const speed = vnTest.turbo ? 4 : config.textSpeed;
  if (speed >= 4 || skipMode) {
    completeTyping();
    return;
  }
  const interval = { 1: 46, 2: 26, 3: 12 }[speed] || 26;
  const total = r.totalLength ?? (r.spokenLength + visibleLength(r.fullInnerHtml));
  const step = Math.max(1, Math.round(total / 90));
  const started = performance.now();
  let ticks = 0;
  const frame = () => {
    r.typeFrame = 0;
    if (running !== r || !r.typing) return;
    // フレームの時刻ではなく今の時刻で数える（重い時はフレームが遅れて呼ばれるため）
    const due = Math.floor((performance.now() - started) / interval);
    const before = r.shown;
    let pause, blip = false;
    while (ticks < due) {
      ticks++;
      const from = r.shown || 0;
      pause = r.pauses?.find((at) => at > from && at <= from + step);
      r.shown = pause ?? from + step;
      if (r.shown <= r.spokenLength && r.shown % 3 < step && !r.innerVoice) blip = true;
      if (r.shown >= total || pause !== undefined) break;
    }
    if (r.shown !== before) renderTyped(r.shown);
    if (blip) SE.blip(r.speaker);
    if (r.shown >= total) return completeTyping();
    // ▼は出さずに一拍止まり、続きを送る。止まっている間のクリックは本文を最後まで出す（typing のまま）。
    if (pause !== undefined) {
      r.typeTimer = setTimeout(() => startTypingInterval(r), PAUSE_MS);
      return;
    }
    r.typeFrame = nextTypeFrame(frame);
  };
  r.typeFrame = nextTypeFrame(frame);
}

// 本文・心の声は、前回の続きから増えた文字だけを足す（#3500 C-21。作られる DOM は sliceHtml を innerHTML に入れた時と同じ）。
const typedWriters = new WeakMap();
function typedInto(node) {
  let write = typedWriters.get(node);
  if (!write) typedWriters.set(node, write = createTypedHtml(node));
  return write;
}

function renderTyped(shown) {
  const r = running;
  const spoken = Math.min(shown, r.spokenLength);
  const innerShown = Math.max(0, shown - r.spokenLength);
  if (dom.direct) {
    dom.view.page = { text: r.fullHtml, inner: r.fullInnerHtml, spoken, innerShown, complete: !r.typing };
    dom.view.typed?.();
    return;
  }
  typedInto(dom.text)(r.fullHtml, spoken);
  const hideInner = !r.fullInnerHtml || innerShown === 0;
  if (dom.inner.hidden !== hideInner) dom.inner.hidden = hideInner;
  typedInto(dom.inner)(r.fullInnerHtml, innerShown);
}

// 保険（2026-11-24「会話の二行目だけ表示されることがある」調査）: Chromium では通常送り・
// スキップ加速とも DOM は常に正しく組み上がるため、残る本命は iOS Safari の再描画漏れ。
// 増分で組み上げた DOM を書き手ごと捨てて全文を一度で描き直し、確定描画を強制する。
// 台詞の出切り（completeTyping）と、スキップ・速度4の即時表示（renderPage）の両方から使う。
function finalizeRender(total) {
  renderTyped(total);
  if (dom.direct) return; // 縦の本文は complete で全文を描き直す
  typedWriters.delete(dom.text);
  typedWriters.delete(dom.inner);
  renderTyped(total);
}

function completeTyping() {
  const r = running;
  if (!r) return;
  stopTyping(r);
  r.typing = false;
  const total = r.totalLength ?? (r.spokenLength + visibleLength(r.fullInnerHtml));
  r.shown = total;
  finalizeRender(total);
  setNext(true);
  // 相手の行の会話カットインは、台詞が出切ってから出す
  cutin?.reveal();
  kickAuto();
}

// ---------------------------------------------------------------- 立ち絵

function updatePortraits(speaker, face, explicit = false) {
  const r = running;
  let entrance = Promise.resolve();
  const info = speaker && canShowPortrait(speaker, explicit) ? scenePortraitInfo(speaker, face) : null;
  if (info) {
    if (!Object.hasOwn(r.slots, speaker)) {
      const used = Object.values(r.slots);
      let slot = [0, 1].find((s) => !used.includes(s));
      if (slot === undefined) {
        const oldest = Object.keys(r.slots)[0];
        slot = r.slots[oldest];
        delete r.slots[oldest];
        if (dom.direct) dom.view.actors.delete(oldest);
        else dom.portraits.querySelector(`img[data-speaker="${oldest}"]`)?.remove();
      }
      r.slots[speaker] = slot;
    }
    if (dom.direct) {
      dom.view.actors.set(speaker, {
        face: face || "normal", src: info.src,
        failed() {
          if (running !== r || dom.view.actors.get(speaker) !== this) return;
          delete r.slots[speaker];
          dom.view.actors.delete(speaker);
          dom.view.changed?.();
        },
      });
      return entrance;
    }
    let img = dom.portraits.querySelector(`img[data-speaker="${speaker}"]`);
    if (!img) {
      const slot = r.slots[speaker];
      img = el(skipMode || vnTest.turbo ? "img.portrait" : "img.portrait.enter", { alt: "", dataset: { speaker, slot: String(slot) }, draggable: "false" });
      img.onerror = () => { img.remove(); delete r.slots[speaker]; layoutPortraits(); };
      dom.portraits.append(img);
      // SKIP中は入場のためのフレーム待ちとアニメーションを作らず、名前・本文と一緒に出す。
      if (!dom.direct && !skipMode && !vnTest.turbo) entrance = (async () => {
        await nextFrame(); await nextFrame();
        if (running !== r || !img.isConnected) return;
        img.classList.remove("enter");
        await visualSettled(img);
      })();
    }
    img.dataset.face = face || "normal";
    if (img.getAttribute("src") !== info.src) img.src = info.src;
    frame(img, info);
  }
  if (dom.direct) return entrance;
  for (const img of dom.portraits.querySelectorAll("img")) img.classList.toggle("active", img.dataset.speaker === speaker);
  layoutPortraits();
  return entrance;
}

/** 演出（motions/moments.js の shadowUnveil）へ渡す、会話と同じ大きさ・足元の立ち絵。絵が無ければ null（演出は何もしない） */
function unveilFigure(charId, face = "normal") {
  const info = charId ? scenePortraitInfo(charId, face) : null;
  if (!info) return null;
  const img = el("img", { src: info.src, alt: "", draggable: "false" });
  frame(img, info);
  return img;
}

/** 透過余白の差を補正し、本体の高さ・足元位置をキャラ間でそろえる */
function frame(img, p) {
  const pakki = p.folder === "pakki", cat = p.folder === "tetsuko";
  const target = (cat ? FRAMING.catTarget : pakki ? FRAMING.pakkiTarget : FRAMING.target) * p.scale;
  const sink = cat ? -FRAMING.catLift : pakki ? FRAMING.pakkiSink : FRAMING.sink;
  const hPct = Math.min(target / p.h, 2.4) * 100;             // 画像の高さ（ステージ高さ比 %）
  // 頭の上へ出る小物（ひよりの斧など・manifest の topOverhang）の分は空けない。人物の頭で天井を合わせ、小物は上で切れてよい
  // （2026-12-02 オーナー「余白は含めないカットもしていい」。ひよりだけ頭が約70px低く見えていた・#3759）。
  const contentTop = p.h * hPct - sink * 100;
  const extra = Math.max(0, contentTop - 97);                // 頭が見切れないように沈める
  img.style.height = `${hPct}%`;
  img.style.bottom = `${-(p.b * hPct + sink * 100 + extra)}%`;
  img.style.setProperty("--ax", `${-(p.ax * 100)}%`);
  // 同時に出る人の足元の高さをそろえるための記録（shareCeilingSink）。人だけが対象で、パッキー・てつこは独自の置き方のまま
  portraitFrames.set(img, { base: p.b * hPct + sink * 100, extra, shared: !cat && !pakki });
  if (img.parentElement) shareCeilingSink(img.parentElement);
}

/**
 * 同時に出る人どうしの身長差を、設定の身長に近いまま画面に出す。
 * 天井で頭が切れないための沈み込み（frame() の extra）は、背の高い人ほど大きい。人ごとに別々に沈めると、
 * 背の高い人の頭が全員同じ高さに揃って身長差が消える（スミさん182cmとつむぎが並ぶと、つむぎも天井に張り付く高さに見える）。
 * そこで背の高い人の沈み込みとの差だけ、低い人も下げる（足元の高さが共通になる）。
 * ただし下げすぎると会話の箱に体が隠れて頭しか見えなくなるので、下げる量は SHARED_SINK_MAX（画面高さの%）まで。
 * 1人だけのときは今までと同じ。
 */
const SHARED_SINK_MAX = 20;
const portraitFrames = new WeakMap(); // img → { base, extra, shared }（frame() が書く）
function shareCeilingSink(host) {
  const shared = [...host.querySelectorAll("img")].map((img) => [img, portraitFrames.get(img)]).filter(([, f]) => f?.shared);
  const common = Math.max(0, ...shared.map(([, f]) => f.extra));
  for (const [img, f] of shared) img.style.bottom = `${-(f.base + f.extra + Math.min(common - f.extra, SHARED_SINK_MAX))}%`;
}

function layoutPortraits() {
  const imgs = [...dom.portraits.querySelectorAll("img")];
  dom.portraits.dataset.count = String(imgs.length);
  shareCeilingSink(dom.portraits);
  let tsumugi = "";
  for (const img of imgs) {
    const pos = imgs.length <= 1 ? "center" : img.dataset.slot === "0" ? "left" : "right";
    img.dataset.pos = pos;
    if (img.dataset.speaker === "tsumugi") tsumugi = pos;
  }
  // つむぎの後ろの演出の位置（css/vn.css の --aura-x）
  if (tsumugi) dom.portraits.dataset.tsumugi = tsumugi;
  else delete dom.portraits.dataset.tsumugi;
}

// ---------------------------------------------------------------- 選択肢

/**
 * 選択肢の見出し行（#4562 / #4589）: 何に対しての選択かを示す（形は「〇〇について聞かれている」の1行。問いかけや直前台詞の引用は付けない）。
 * 台詞データの選択ブロックの prompt。折らずに1行のまま出す。
 * 縦画面は looks/vertical/talk.js が、選んでいる間だけテロップの直前の台詞と名前に替えて出す（画面を上へ押し上げない。直前の台詞は LOG で読める）。
 * 横画面は .vn-choices[data-prompt]::before（css/vn.css）。::before にするのは、選択肢の数で位置を変える :nth-child の規則を崩さないため。
 * 選んだ後は .vn-choices ごと隠れるので消さない（次の選択で上書きする）。
 */
function setChoicePrompt(text) {
  const prompt = String(text || "").trim();
  if (dom.direct) { dom.view.prompt = prompt; return; }
  if (prompt) dom.choices.dataset.prompt = prompt;
  else delete dom.choices.dataset.prompt;
  dom.choices.role = prompt ? "group" : null;
  dom.choices.ariaLabel = prompt || null;
}

function showChoices(line) {
  const r = running;
  r.waitingChoice = true;
  r.choiceLine = line;
  dropPosterShelf();
  if (line.layout === "posters" && line.choices?.length) return showPosterChoices(line);
  const growthHint = growthChoiceIndex(state, r.currentId || r.id, line, DB.choiceHints, r.growthScene);
  const replies = (line.choices || []).map((c, i) => {
    const shortfall = c.condition_type === "money" ? Number(c.threshold || 0) - state.money : 0;
    return {
      html: formatHtml(c.text || "……"), hint: i === growthHint, disabled: shortfall > 0,
      reason: shortfall > 0 ? `所持金不足（あと${shortfall.toLocaleString("ja-JP")}円）` : "",
      choose: () => { if (running === r && shortfall <= 0) pickChoice(line, c); },
    };
  });
  setChoicePrompt(hooks.interpolate && line.prompt ? hooks.interpolate(String(line.prompt)) : line.prompt);
  r.choiceShownAt = performance.now();
  r.choiceNavigated = false;
  if (dom.direct) {
    r.replies = replies;
    dom.view.changed?.();
    kickAuto();
    return;
  }
  const reasons = [];
  let focused, highlighted;
  const moveSound = (button) => {
    if (running !== r || !r.waitingChoice || r.choiceLine !== line
      || !button.isConnected || layers.modal.classList.contains("show") || logView) return;
    highlighted = button;
    SE.uiCursor?.();
  };
  const buttons = (line.choices || []).map((c, i) => {
    const { disabled, html, choose, reason } = replies[i];
    const hint = replies[i].hint ? "会話の気配" : null;
    const reasonId = `vn-choice-money-reason-${i}`;
    const button = el(`button.vn-choice${i === growthHint ? ".growth-hint" : ""}`, {
      html,
      "aria-label": disabled ? `${c.text || "……"}${hint ? `（${hint}）` : ""}` : hint ? `${c.text}（${hint}）` : null,
      "aria-describedby": disabled ? reasonId : null,
      "aria-disabled": disabled ? "true" : null,
      style: { animationDelay: `${i * 45}ms` },
      dataset: { test: `choice-${i}` },
      onfocus: () => {
        if (disabled || focused === button) return;
        focused = button;
        if (button.matches(":focus-visible")) moveSound(button);
      },
      onpointerenter: (e) => {
        if (!disabled && highlighted !== button && e.pointerType !== "touch" && !e.buttons) moveSound(button);
      },
      onclick: (e) => { e.stopPropagation(); choose(); },
    });
    reasons.push(disabled ? el("span.vn-choice-reason", { id: reasonId, text: reason }) : null);
    return button;
  });
  focused = highlighted = buttons.find((button) => button.getAttribute("aria-disabled") !== "true");
  dom.choices.replaceChildren(...buttons);
  dom.choices.classList.add("show");
  focused?.focus();
  // 選択肢は1行（GUI22）。文言は全角26字以内で書く。差し込みで長くなったときだけ字を縮める
  buttons.forEach((b, i) => {
    // 本文だけ従来の下限で測り、補足によって本文の字が縮まないようにする。
    fitOneLine(b, 18);
    if (reasons[i]) b.append(reasons[i]);
  });
  kickAuto();
}

// 縦画面では棚が上の絵へ移る（looks/vertical/talk.js）。決めた・場面が替わったら、どこにあっても外す。
let liveShelf = null;
function dropPosterShelf() {
  liveShelf?.remove();
  liveShelf = null;
  if (running) running.posterSwipe = null;
  if (dom.direct) dom.view.shelf = null;
  else dom.choices.classList.remove("posters");
  layers.vn.classList.remove("posters-choosing");
}

// 映画館のポスターを横に送って1本選ぶ（core/cinema-discovery.js）。題名とコピーは絵にあるので重ねない。
function showPosterChoices(line) {
  const r = running;
  const swipe = createPosterSwipe({
    direct: dom.direct, choices: line.choices,
    onPick: (c) => pickChoice(line, c),
    onMove: () => {
      if (running !== r || !r.waitingChoice || r.choiceLine !== line) return;
      SE.uiCursor?.();
    },
  });
  r.posterSwipe = swipe;
  liveShelf = swipe.root;
  if (dom.direct) {
    dom.view.shelf = swipe.root;
    dom.view.prompt = "";
    r.replies = [{ html: "決定", hint: false, choose: swipe.pick }];
    dom.view.changed?.();
  } else {
    dom.choices.replaceChildren(swipe.root, swipe.confirm);
    dom.choices.classList.add("show", "posters");
  }
  r.choiceShownAt = performance.now();
  r.choiceNavigated = false;
  // 選ぶ間は会話欄と操作札を隠し、ポスターを大きく映す（css/vn/poster-swipe.css）。
  layers.vn.classList.add("posters-choosing");
  swipe.confirm?.focus();
  kickAuto();
}

function autoChoose() {
  const r = running;
  if (!r || !r.waitingChoice) return;
  if (r.posterSwipe) {
    const titles = (r.choiceLine?.choices || []).map(c => c.text || "");
    const idx = vnTest.choose ? vnTest.choose(r.id, titles) : 0;
    const c = r.choiceLine.choices[Math.max(0, Math.min(titles.length - 1, idx | 0))];
    if (c) pickChoice(r.choiceLine, c);
    return;
  }
  if (r.replies) {
    const idx = vnTest.choose?.(r.id, r.choiceLine.choices.map(c => c.text || "")) || 0;
    r.replies[Math.max(0, Math.min(r.replies.length - 1, idx | 0))]?.choose();
    return;
  }
  const btns = [...dom.choices.querySelectorAll(".vn-choice")];
  const idx = vnTest.choose ? vnTest.choose(r.id, btns.map((b) => b.textContent)) : 0;
  btns[Math.max(0, Math.min(btns.length - 1, idx | 0))]?.click();
}

function pickChoice(line, c) {
  const r = running;
  // 取り外したボタンの二度押しも、LOAD前の選択も適用しない。
  if (!r || !r.waitingChoice || r.choiceLine !== line || !line.choices?.includes(c)) return;
  if (r.owner !== state) return finish(true);
  SE.uiDecide?.();
  r.waitingChoice = false;
  r.replies = null;
  if (r.posterSwipe) dropPosterShelf();
  if (dom.direct) dom.view.changed?.();
  else {
    dom.choices.classList.remove("show");
    dom.choices.replaceChildren();
  }
  if (line._romanceTransient) return resumeRomanceHesitation(c.action);
  const model = createRomanceHesitation(state, romanceIntent(state, r.currentId || r.id, line, c, DB.dialogues));
  if (model) {
    setAuto(false); setSkip(false);
    r.hesitation = {
      model, line, choice: c, queue: r.queue,
      slots: { ...r.slots },
      ...(dom.direct ? {
        actors: new Map(dom.view.actors), name: dom.view.name, kind: dom.view.kind, page: dom.view.page, speaker: r.speaker,
      } : {
        portraits: [...dom.portraits.childNodes],
        boxClass: dom.box.className,
        display: [dom.name, dom.text, dom.inner, dom.next].map(node => ({
          node, html: node.innerHTML, className: node.className, style: node.style.cssText, title: node.title,
        })),
      }),
    };
    // 元の立ち絵は退避したまま保ち、回想中のactive/表情更新を当てない。
    if (dom.direct) dom.view.actors.clear();
    else dom.portraits.replaceChildren();
    r.slots = {};
    return showRomanceHesitation();
  }
  applyChoice(line, c);
}

// 同じ running の中に一時的な行だけを差し込む。play() をネストせず、保存も会話フックも呼ばない。
function showRomanceHesitation() {
  const r = running;
  const view = r.hesitation.model.view();
  const transient = line => ({ ...line, _romanceTransient: true });
  r.queue = [
    ...view.lines.map(transient),
    ...(view.memories || []).flatMap(memory => [
      { type: "romance_memory" },
      transient({ ...memory.line, ...(memory.portrait ? { portrait: memory.portrait.id, portrait_face: memory.portrait.face } : {}) }),
    ]),
    transient({ type: "choice", prompt: view.prompt, choices: view.choices }),
  ];
  next();
}

function restoreRomanceHesitation() {
  const r = running, saved = r.hesitation;
  r.queue = saved.queue;
  r.slots = saved.slots;
  if (dom.direct) {
    r.speaker = saved.speaker;
    Object.assign(dom.view, { actors: saved.actors, name: saved.name, kind: saved.kind, page: saved.page });
    refreshPortraits();
    r.hesitation = null;
    return saved;
  }
  dom.portraits.replaceChildren(...saved.portraits);
  refreshPortraits(); // 回想中に画風を変えていたら、元の相手も現在の設定へ合わせる。
  layoutPortraits();
  dom.box.className = saved.boxClass;
  for (const { node, html, className, style, title } of saved.display) {
    node.innerHTML = html; node.className = className; node.style.cssText = style; node.title = title;
  }
  r.hesitation = null;
  return saved;
}

function resumeRomanceHesitation(action) {
  const r = running, saved = r?.hesitation;
  if (!saved) return;
  if (r.owner !== state || !saved.model.current(state)) return finish(true);
  if (action === "apply") {
    restoreRomanceHesitation();
    if (saved.model.kind === "commit" && r.romanceWarningGuilt && !r.romanceWarningGuiltPaid) {
      state.guilt = (state.guilt || 0) + 1;
      r.romanceWarningGuiltPaid = true;
    }
    return applyChoice(saved.line, saved.choice);
  }
  const result = saved.model.choose(action, state);
  if (result.status === "pending") return showRomanceHesitation();
  if (result.status === "accepted") {
    r.queue = [...result.apology.map(line => ({ ...line, _romanceTransient: true })), { type: "romance_hesitation", action: "apply" }];
    return next();
  }
  restoreRomanceHesitation();
  showChoices(saved.line);
}

function applyChoice(line, c) {
  const r = running;
  const key = String(c.next || "");
  let waitForScene = false;
  if (key && r.branches[key]) insertBranch(r, key);
  else if (c.next_id) { r.noteTaken?.(String(c.next_id)); waitForScene = jumpTo(String(c.next_id)); }
  else if (key) warnVn("branch-unresolved", key);
  log.push({ name: "▶", text: stripTags(c.text || "") });
  if (hooks.onChoice) hooks.onChoice(r.currentId || r.id, String(line.id || ""), key, String(c.next_id || ""), c, line);
  if (!waitForScene) next();
}

// ---------------------------------------------------------------- ログ

// 開いている LOG。縦だけの時は、縦の外枠がこの中身（rows）を描き、閉じる時に close を呼ぶ。開くたびに作り直す
let logView = null;

/** 縦だけの時の LOG（開いていなければ null）。rows: 古い順の最後の120行 { name, text, inner }。 */
export const dialogueLog = () => dom?.direct ? logView : null;

function hideLog() {
  logView = null;
  dom.log?.classList.remove("show");
}

function closeLog() {
  hideLog();
  dom.controls?.querySelector('[data-test="vn-log"]')?.focus();
  kickAuto();
}

function openLog() {
  cutin?.clear();
  SE.select();
  clearTimeout(autoTimer);
  logView = { rows: log.slice(-120), close: closeLog };
  if (dom.direct) return;
  const list = el("div.log-list", logView.rows.map((l) => el("div.log-row", [
    l.name ? el("b.log-speaker", { text: l.name }) : null,
    el("span", { text: l.text }),
    l.inner ? el("div.log-inner", { text: l.inner, "aria-label": "ひよりの本心（はじめには聞こえない）" }) : null,
  ])));
  dom.log.replaceChildren(
    el("div.log-head", [el("span", { text: "会話ログ" }), el("button.btn.small", { text: "閉じる", onclick: (e) => { e.stopPropagation(); closeLog(); } })]),
    list,
  );
  dom.log.classList.add("show");
  dom.log.querySelector(".log-head button")?.focus();
  requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
}

async function openSettings() {
  SE.select();
  clearTimeout(autoTimer);
  if (running?.typing) {
    stopTyping(running);
  }
  vnModalOpen++;
  try {
    await openVnConfig({
      onChange(key) {
        if (key === "portraitStyle") refreshPortraits();
        if (key === "uiTheme") nameFit?.fit();
        if (key === "textSpeed" && running?.typing && config.textSpeed >= 4) completeTyping();
      },
    });
  } finally { vnModalOpen--; }
  if (document.activeElement?.closest?.(".vn-controls")) document.activeElement.blur();
  if (running?.typing) startTypingInterval(running);
  kickAuto();
}

/** 設定とDBG共通。会話の進行・LOG・人物の並びは変えず、表示中の画風だけ更新する。 */
function refreshPortraits() {
  if (!running) return;
  if (dom.direct) {
    for (const [speaker, actor] of dom.view.actors) {
      const info = scenePortraitInfo(speaker, actor.face);
      if (info) actor.src = info.src;
    }
    dom.view.changed?.();
    return;
  }
  for (const image of dom.portraits.querySelectorAll("img")) {
    const info = scenePortraitInfo(image.dataset.speaker, image.dataset.face);
    if (!info) continue;
    image.src = info.src;
    frame(image, info);
  }
}

export const isPlaying = () => !!running;
export { refreshPortraits };

/** DBG（#4447 ドット絵）: 会話中なら今の背景を設定どおりの絵で描き直す。会話の外は次の場面から反映 */
export function refreshSceneBg() {
  if (!running || !lastSceneBgRef) return;
  const { url, tint } = sceneBg(lastSceneBgRef, timeOfDay());
  if (url) setBg(url, { tint, instant: true });
}
export const backlog = () => log;
/** 起動してから表示した台詞の数。前後の差で「この来店で読んだ長さ」を見る（daily/recipe-encounters.js）。保存しない。 */
let linesRead = 0;
export const readLineCount = () => linesRead;
export function clearLog() { log.length = 0; }

/** ページをまたぐ再開でも、同じセーブにだけ会話LOGを引き継ぐ（#1912）。 */
export function enableLogReload() {
  let loadedSource = null;
  window.addEventListener("pagehide", () => {
    const autoSource = currentAutoSaveSource();
    if ((!autoSource && !loadedSource) || !log.length) return;
    try {
      sessionStorage.setItem(RELOAD_LOG_KEY, JSON.stringify({
        autoSource, loadedSource: loadedSource === autoSource ? null : loadedSource, lines: log.slice(-LOG_LIMIT),
      }));
    }
    catch { /* 一時保存に失敗しても再開を妨げない。 */ }
  });
  on("state-replaced", ({ sourceRaw, previousAutoRaw, autoResume }) => {
    const sameSave = sourceRaw && (sourceRaw === previousAutoRaw || sourceRaw === loadedSource);
    let previous;
    try {
      const raw = sessionStorage.getItem(RELOAD_LOG_KEY);
      sessionStorage.removeItem(RELOAD_LOG_KEY);
      previous = JSON.parse(raw);
    } catch { /* 一時データが読めない場合は、新しいLOGを使う。 */ }
    if (!sameSave || !autoResume) loadedSource = sourceRaw;
    if (sameSave) return;
    clearLog();
    if (!sourceRaw || !previous || !Array.isArray(previous.lines)) return;
    if (sourceRaw !== previous.autoSource && sourceRaw !== previous.loadedSource) return;
    // ゲーム内LOADは手動枠をAUTOに書き継ぎ、ページ再読込からAUTOで起動する。
    if (autoResume && sourceRaw === previous.autoSource) loadedSource = previous.loadedSource ?? sourceRaw;
    log.push(...previous.lines.slice(-LOG_LIMIT));
  });
}



