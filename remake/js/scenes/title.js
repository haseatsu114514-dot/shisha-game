// タイトル画面。
import { portraitOnly } from "../core/portrait-mode.js";
import { parseCastSave } from "../core/legacy-cast-save.js";
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { DB, bgUrl } from "../core/data.js";
import { readGalleryProgress } from "../core/gallery-progress.js";
import { galleryEntries, galleryStats } from "../core/gallery-catalog.js";
import { layers, showScreen, setBg, smokeWipe, titleStartFade, modal, toast, withFirstChapterLoading } from "../core/ui.js";
import { peekPreviousSaveEntry, peekInterruptedSaveEntry, peekResumeSaveEntry, newGame, config, saveConfig, SAVE_SLOTS } from "../core/state.js";
import { CYCLE_META_KEY, readCycleMeta } from "../core/cycle-meta.js";
import { difficultyForRun } from "../core/ngplus-difficulty.js";
import { playBgm, stopBgm, SE, applyVolumes } from "../core/audio.js";
import { clearLog } from "../vn/engine.js";
import { openGallery } from "./gallery.js";
import { openExtra, extraPlayedNow } from "./extra.js";
import { extraUnlocked } from "../core/extra-games.js";
import { loadWithRecovery, saveHeadline } from "./saves.js";
import { pickTitleArt, prepareTitleArt } from "./title-art.js";
import { openTitleBonds, titleBondsNote } from "./title-bonds.js";
import { fullscreenAction, fullscreenButton, openSaveTransfer } from "./save-transfer.js";

async function loadFirstChapter() {
  try {
    return await withFirstChapterLoading(import("../chapters/ch1.js"));
  } catch {
    toast("本編を読み込めませんでした。通信を確認して、もう一度お試しください。");
    return null;
  }
}

let titleRevision = 0;

// タイトルを先に開く起動（main.js）が、残りの読み込みを待つ関数を入れる。そろわなければ false を返す。読み終えたら null に戻る（#6012）。
let titlePreparation = null;
export function setTitlePreparation(wait) { titlePreparation = wait; }

/** 今遊んでいる版（公開時に index.html の meta へ書かれる。手元は dev）。自分のリンクが古い版か見分ける用 */
/**
 * 版の表示を続けて5回押すと、デバッグの道具（左下の DBG）を出し入れする（2026-11-13 オーナー「ホームに追加でiPhoneでプレイする時デバッグボタンが消えた」）。
 * ホーム画面に追加したアプリは manifest の start_url（?debug=1 なし）で開き、保存も Safari と別なので、URL では入れられない。
 * 出すときはその場で出し、消すときは読み直して消す。覚える場所は main.js と同じ localStorage の suien_debug。
 * リリース前に消す: remake/js/dev/ を消すときに、この関数と下の呼び出しも消す（README・debug-panel.js の注記）。
 */
const DEBUG_TAPS = 5;
function createDebugTap() {
  let taps = 0, timer = 0;
  return () => {
    taps += 1;
    clearTimeout(timer);
    timer = setTimeout(() => { taps = 0; }, 1500);
    if (taps < DEBUG_TAPS) return;
    taps = 0;
    let on;
    try {
      on = localStorage.getItem("suien_debug") !== "1";
      localStorage.setItem("suien_debug", on ? "1" : "0");
    } catch { toast("この端末では切り替えられません"); return; }
    if (on) {
      toast("デバッグの道具を出しました（左下の DBG）");
      // 残りを読んでいる間は、読み終えた時に main.js の mountDebugTools が出す
      if (!titlePreparation) import("../dev/debug-panel.js").then((m) => m.mountDebugPanel()).catch((e) => console.error(e));
    } else {
      toast("デバッグの道具を消します");
      setTimeout(() => location.reload(), 900);
    }
  };
}

function buildLabel() {
  const meta = globalThis.document?.querySelector?.('meta[name="suien-build"]');
  const build = meta?.content || "dev";
  const built = build === "dev" ? "" : meta.dataset.built;
  return built ? `ver. ${built} (${build})` : `ver. ${build}`;
}
// 絵をタップした後も、メニューを閉じただけなら同じ一枚を残す。
let currentArt = null;

// ---------------------------------------------------------------- NG+ 周回開始（Issue #1228 U10）

/**
 * メタ層のパッケージを startNextCycle に渡す形へ展開する。
 * 外装（検証済みの fromCycle）が正本で、data の中に同名の値があっても採用しない。
 * 解放済みでも有効なパッケージがなければ null。
 */
export function startPackageFromMeta(meta) {
  const carried = meta?.unlocked === true ? meta.carryPackage : null;
  if (!carried || typeof carried !== "object") return null;
  const { fromCycle, data } = carried;
  if (!Number.isFinite(fromCycle) || fromCycle < 1) return null;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return { ...structuredClone(data), fromCycle };
}

const CYCLE_GROUPS = [
  ["stats", "レベル・能力・習得スキル", "引き継ぐ強さに応じて、第1〜4章の大会の相手も強くなります。", "growth"],
  ["money", "所持金", "", "coin"],
  ["items", "所持品", "好感度でもらった贈り物も含みます。", "bag"],
  ["knowledge", "知識・記録", "", "book"],
];
let nextCycleStarting = false;

/**
 * 周回開始のオプション選択→オートセーブ上書き確認→開始までを行う。
 * 開始したら { started: true }、それ以外は理由つきで { started: false } を返す。
 * 画面遷移は呼び出し側（タイトル）が行う。周回開始では newGame() を呼ばない。
 */
export async function openNextCycleOptions(meta) {
  if (nextCycleStarting) return { started: false, reason: "busy" };
  nextCycleStarting = true;
  try {
    const pkg = startPackageFromMeta(meta);
    if (!pkg) {
      await modal({
        title: "周回開始",
        body: "保存情報を確認できないため、周回を開始できません。",
        options: [{ label: "閉じる", value: true, primary: true, test: "cycle-nopkg-close" }],
      });
      return { started: false, reason: "no-package" };
    }
    const nextCycle = pkg.fromCycle + 1;
    const groups = Object.fromEntries(CYCLE_GROUPS.map(([key]) => [key, true]));
    const lead = `${pkg.fromCycle}周目から引き継ぐものを選んでください。`;
    const notice = "好感度や恋愛、出会いの記録は引き継がれません。物語は最初から始まります。";
    const rows = () => CYCLE_GROUPS.map(([key, label, note]) => {
      const input = el("input", {
        type: "checkbox",
        dataset: { test: `cycle-group-${key}` },
        onchange: (e) => { groups[key] = e.target.checked; },
      });
      input.checked = groups[key];
      const caption = note ? el("span", [label, el("small.cycle-note", [el("br"), note])]) : el("span", { text: label });
      return el("label.cfg-row", [caption, input]);
    });
    // 縦だけの時は縦のシートがこの木を直接描き、横の小窓は作らない（#5702）。切り替えは横のチェックと同じ groups を読み書きする。
    // 見出しの箱・読み上げの名前は、今までの写し（横の行の文字をそのまま写していた）と同じにする
    const tree = { tag: "div", cls: "cfg cycle-options", children: [
      { tag: "h4", cls: "cfg-heading", text: `${pkg.fromCycle}周目から引き継ぐもの` },
      ...CYCLE_GROUPS.map(([key, label, note, icon]) => ({ tag: "label", cls: "cfg-row", row: true, children: [
        { tag: "div", icon, children: [label, note && { tag: "small", cls: "cycle-note", children: [{ tag: "br" }, note] }] },
        { label: label + (note || ""), check: { test: `cycle-group-${key}`, checked: () => groups[key], set: (on) => { groups[key] = on; } } },
      ] })),
      { tag: "p", cls: "cycle-note", text: notice },
    ] };
    const choice = await modal({
      title: `${nextCycle}周目をはじめる`,
      className: "cfg-modal",
      body: () => el("div.cfg.cycle-options", [
        el("p.cycle-lead", { text: lead }),
        ...rows(),
        el("p.cycle-note", { text: notice }),
      ]),
      verticalSheet: { tree },
      options: [
        { label: "はじめる", value: true, primary: true, test: "cycle-start" },
        { label: "やめる", value: false, test: "cycle-cancel", back: true },
      ],
    });
    if (choice !== true) return { started: false, reason: "cancelled" };

    // §8.3: 周回開始でオートセーブを上書きする前に確認する（U9 と共有する文面）。
    const existing = peekResumeSaveEntry();
    if (existing) {
      const ok = await modal({
        title: "周回開始",
        body: overwriteProgressText(existing),
        options: [
          { label: "上書きしてはじめる", value: true, primary: true, test: "cycle-overwrite" },
          { label: "やめる", value: false, test: "cycle-overwrite-cancel" },
        ],
      });
      if (ok !== true) return { started: false, reason: "cancelled" };
    }

    let metaModule, startNextCycle;
    try {
      metaModule = await import("../core/cycle-meta.js");
      ({ startNextCycle } = await import("../core/cycle-start.js"));
    } catch {
      await modal({
        title: "周回開始",
        body: "周回開始の準備ができていないため、開始できません。",
        options: [{ label: "閉じる", value: true, primary: true, test: "cycle-unavailable-close" }],
      });
      return { started: false, reason: "unavailable" };
    }
    // 開始直前にメタ層を読み直し、表示に使ったパッケージと同一か確かめる。
    const freshMeta = metaModule.readCycleMeta();
    const freshPkg = startPackageFromMeta(freshMeta);
    const currentSave = peekResumeSaveEntry();
    if (!freshPkg
      || JSON.stringify(freshMeta.carryPackage) !== JSON.stringify(meta.carryPackage)
      || currentSave?.key !== existing?.key || currentSave?.raw !== existing?.raw) {
      await modal({
        title: "周回開始",
        body: "保存情報が変わったため、周回を開始できません。タイトルからやり直してください。",
        options: [{ label: "閉じる", value: true, primary: true, test: "cycle-changed-close" }],
      });
      return { started: false, reason: "changed" };
    }
    // タイトルの有効性は呼び出し側の current() が担う（モーダル表示中は画面遷移しない）。
    startNextCycle(freshPkg, {
      groups: { ...groups },
      onCycleStarted: metaModule.recordCycleStarted,
      difficultyForRun,
    });
    return { started: true };
  } finally {
    nextCycleStarting = false;
  }
}

// ---------------------------------------------------------------- メニューのカーソル（選んでいる行）
// 目立たせる行はいつも1つ（.is-current）。開いた時はおすすめの行（セーブがあれば「つづきから」、無ければ
// 「はじめから」）に置き、マウスを乗せる・Tab・↑↓で動く。Enter／Space はその行を決定する。
// メニューを閉じて描き直した時は、直前に選んでいた行へ戻す（設定を閉じたら CONFIG のまま）。
let cursorTest = null;
let keepCursor = false;
let storageBound = false;
let keysBound = false;
let titleLive = () => false; // いま出ているタイトルが操作を受け付けているか（showTitle が差し替える）
let refreshTitleSaves = () => {};

const liveItems = () => [...document.querySelectorAll("#screen > .title .title-menu > .title-item")];

// 押せない行にはカーソルを乗せない（↑↓・Tab でも飛ばす）。
const selectable = (node) => !!node && !node.disabled;

function setCursor(nodes, node, { focus = false, sound = false } = {}) {
  if (!selectable(node)) return;
  if (sound && !node.classList.contains("is-current")) SE.uiCursor?.();
  for (const n of nodes) n.classList.toggle("is-current", n === node);
  cursorTest = node.dataset.test;
  if (focus) node.focus?.({ preventScroll: true });
}

function bindTitleStorage() {
  if (storageBound || typeof window.addEventListener !== "function") return;
  storageBound = true;
  window.addEventListener("storage", (event) => {
    if (!titleLive()) return;
    if (event.key !== null && event.key !== CYCLE_META_KEY && !SAVE_SLOTS.some(slot => slot.key === event.key)) return;
    refreshTitleSaves();
  });
}

function bindTitleKeys() {
  if (keysBound || typeof document.addEventListener !== "function") return;
  keysBound = true;
  document.addEventListener("keydown", (e) => {
    if (!titleLive() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    // 確認・設定などの小窓や会話を開いている間は、そちらの操作（タイトルの上に重なる画面へ行くはずのキーを奪わない）
    if (document.querySelector("#modal.show") || document.body.classList.contains("vn-open")) return;
    const entering = document.querySelector("#screen > .title.enter:not(.is-ready)");
    if (entering && ["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      entering.classList.add("is-ready");
      return;
    }
    const nodes = liveItems();
    const usable = nodes.filter(selectable);
    if (!usable.length) return;
    // 上に何か（起動の幕・煙の幕・DS風の外枠・回転の案内など）が掛かっていて行を押せない時は、キーでも動かさない。
    const probe = usable[0].getBoundingClientRect();
    if (!usable[0].contains(document.elementFromPoint(probe.left + probe.width / 2, probe.top + probe.height / 2))) return;
    if (e.key === "Tab") { nodes[0].closest(".title")?.setAttribute("data-nav", "key"); return; }
    const at = usable.findIndex((n) => n.classList.contains("is-current"));
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const edge = { Home: 0, End: usable.length - 1 }[e.key];
    if (step || edge != null) {
      e.preventDefault();
      const next = usable[edge ?? (at < 0 ? 0 : (at + step + usable.length) % usable.length)];
      nodes[0].closest(".title")?.setAttribute("data-nav", "key");
      setCursor(nodes, next, { focus: true, sound: true });
    } else if ((e.key === "Enter" || e.key === " ") && !e.repeat && at >= 0) {
      // ボタンにフォーカスがある時はブラウザが押してくれる。どこにも無い時だけ代わりに押す。
      const active = document.activeElement;
      if (active && active !== document.body && active.matches?.("button, a, input, select, textarea")) return;
      e.preventDefault();
      // 押すのはこのキーの処理が済んでから。その場で押すと、開いた小窓が同じキーを受け取ってすぐ閉じる。
      const row = usable[at];
      setTimeout(() => { if (titleLive() && row.isConnected && !document.querySelector("#modal.show")) row.click(); }, 0);
    }
  });
}

function galleryLabel() {
  try {
    const value = parseCastSave(localStorage.getItem("suien_remake_gallery") || "[]");
    const seenIds = new Set(Array.isArray(value) ? value.filter(id => typeof id === "string") : []);
    const stats = galleryStats(galleryEntries(DB.manifest, readGalleryProgress(), seenIds));
    return stats.unlocked > 0 ? `GALLERY ${stats.rate}%` : "GALLERY";
  } catch { return "GALLERY"; }
}

function overwriteProgressText(entry) {
  const progress = entry.data ? `（${entry.data.cycle ?? 1}周目・第${entry.data.chapter ?? 1}章）` : "";
  return `現在の進行${progress}が新しいオートセーブに置き換わります。`;
}

// #5186: showScreen の差し替えに合わせて、縦タイトルのデータも入れ替える。
// 小窓・端末回転の間は残し、別の画面に移った後は古い操作や絵を参照しない。
const verticalTitles = new WeakMap();
export function getVerticalTitle() {
  return verticalTitles.get(layers.screen.firstElementChild);
}

export function showTitle(preparedArt = null) {
  const direct = portraitOnly() || document.documentElement?.dataset.look === "vertical"
    && new URLSearchParams(location.search).get("verticalTitle") === "1";
  const revision = ++titleRevision;
  let leaving = false;
  const current = () => !leaving && revision === titleRevision && document.body.dataset.screen === "title";
  const refresh = () => { if (current()) { keepCursor = true; showTitle(); } };
  titleLive = current;
  layers.hud.classList.remove("show");
  // 共通の静止背景はギャラリーの角や場面転換で見える（紫タイル廃止・B案）。タイトル専用の絵はタイトル画面の中だけに閉じ、
  // 裏の共通背景には暗色＋紋様を使う。
  setBg(null, { instant: true, common: true });
  playBgm("title");
  const item = (en, ja, run, test, disabled = false, note = "") => ({ en, ja, run, test, disabled, note });
  const loadGame = async (initialSlot) => {
    if (!current()) return;
    let chapter;
    const loaded = await loadWithRecovery({ initialSlot, beforeLoad: async () => {
      chapter ??= await loadFirstChapter();
      return !!chapter && current();
    } });
    if (!loaded) { refresh(); return; }
    if (!current()) return;
    leaving = true;
    smokeWipe(() => { stopBgm(0); chapter.resumeGame(); }, { color: "dark", titleEntry: true });
  };

  // 行は表示の順に作る（rows の順＝カーソルの戻り先。先頭は NEW GAME）
  const newItem = item("NEW GAME", "はじめから", async () => {
      const saved = peekResumeSaveEntry();
      if (saved && !(await modal({
        title: "はじめから",
        body: overwriteProgressText(saved),
        options: [{ label: "はじめから遊ぶ", value: true, primary: true, test: "confirm-new" }, { label: "やめる", value: false, test: "cancel-new" }],
      }))) { refresh(); return; }
      if (!current()) return;
      leaving = true;
      // 章の読み込みは暗転の中で待つ（読み込みの間、タイトルが残って見えないように。#4804）
      void titleStartFade(async () => {
        const chapter = await loadFirstChapter();
        if (!chapter) { leaving = false; refresh(); return; }
        const now = peekResumeSaveEntry();
        if (now?.key !== saved?.key || now?.raw !== saved?.raw) {
          toast("別のタブでオートセーブが更新されました。内容を確認して、選び直してください。", { kind: "warn" });
          leaving = false;
          refresh();
          return;
        }
        newGame(saved?.autoRaw ?? null);
        clearLog(); // 前の周・別セーブの会話LOGを持ち込まない（#1912）
        stopBgm(0);
        chapter.startNewGame(); // 開始後の本編の完了は待たない
      });
    }, "title-new");
  // スタッフロール後に残る引き継ぎ用の記録と、物語を再開するセーブを区別する。
  // 選択中に別タブで保存されても、表示したデータを基準に読み込み・上書き前の照合を行う。
  let continueSource;
  const continueItem = item("CONTINUE", "つづきから", chooseSave, "title-continue");
  function updateContinue() {
    const latest = peekResumeSaveEntry();
    const meta = readCycleMeta();
    const pkg = startPackageFromMeta(meta);
    const headline = saveHeadline(latest?.data);
    continueItem.disabled = !latest && !pkg;
    continueItem.note = [headline, pkg && `${pkg.fromCycle + 1}周目へ`].filter(Boolean).join(" ／ ");
    continueSource = { latest, meta, pkg, headline };
  }
  async function chooseSave() {
    const { latest, meta, pkg, headline } = continueSource;
    const interrupted = peekInterruptedSaveEntry();
    if (interrupted && interrupted.autoRaw === latest?.autoRaw) {
      const resume = await modal({
        title: "中断したところから続けますか？",
        body: saveHeadline(interrupted.data),
        options: [
          { label: "中断したところから", value: "continue", primary: true, test: "resume-interrupted" },
          { label: "前のセーブから選ぶ", value: "saved", test: "resume-saved" },
          { label: "戻る", value: null },
        ],
      });
      if (!resume || !current()) return;
      if (resume === "continue") return loadGame(interrupted);
    }
    if (!pkg) return latest && loadGame(latest);
    // クリア後のデータだけなら、そのまま引き継ぐ項目を選ぶ。
    if (latest) {
      const choice = await modal({
        title: "つづきから",
        options: [
          { label: latest.key === SAVE_SLOTS[0].key ? "オートセーブ" : "セーブデータ",
            sub: headline ? `${headline}から再開` : "保存したところから再開", value: "resume", primary: true, test: "continue-resume" },
          { label: "クリア後のデータ", sub: `${pkg.fromCycle}周目から引き継いで${pkg.fromCycle + 1}周目へ`,
            value: "cleared", test: "continue-cleared" },
          { label: "戻る", value: "cancel", test: "continue-cancel" },
        ],
      });
      if (!current()) return;
      if (choice === "resume") return loadGame(latest);
      if (choice !== "cleared") { refresh(); return; }
    }
    const chapter = await loadFirstChapter();
    // 読み込み中に設定や DATA を開いた場合は、その操作を優先する。
    if (!chapter || !current() || layers.modal.classList.contains("show")) return;
    const result = await openNextCycleOptions(meta);
    if (!current() || result.reason === "busy") return;
    if (!result.started) { refresh(); return; }
    leaving = true;
    clearLog();
    // startNextCycle が作った state のまま opening へ。
    smokeWipe(() => { stopBgm(0); chapter.startNewGame(); }, { color: "dark", titleEntry: true });
  }
  updateContinue();
  // 交流の記録（#5332）。再開するセーブに読み終えた好感度イベントがあるときだけ、CONTINUE の下に出す。
  const bondsNote = titleBondsNote(continueSource.latest?.data);
  const bondsItems = bondsNote ? [item("BONDS", "交流の記録",
    () => openTitleBonds(continueSource.latest?.data, { headline: continueSource.headline }).then(refresh), "title-bonds", false, bondsNote)] : [];
  const galleryItem = item(galleryLabel(), "ギャラリー", () => openGallery().then(refresh), "title-gallery");
  let dataButton;
  const onlineAction = () => import("./cloud-save.js").then(cloud => cloud.titleCloudSaveAction()).catch(() => undefined);
  let connection = onlineAction();
  const dataItem = item("DATA", "引き継ぎ&バックアップ", async () => {
    // 接続設定の取得が遅い場合も、端末の引き継ぎは先に使える。
    let timeout;
    const openOnline = await Promise.race([
      connection,
      new Promise(resolve => { timeout = setTimeout(() => resolve(undefined), 700); }),
    ]);
    clearTimeout(timeout);
    if (!current() || layers.modal.classList.contains("show")) return;
    const previous = peekPreviousSaveEntry();
    await openSaveTransfer({
      retryAction: openOnline === undefined && (() => {
        connection = onlineAction();
        return dataItem.run();
      }),
      onlineAction: openOnline && (() => openOnline(dataButton)),
      recoveryAction: openOnline?.cards && (action => openOnline(dataButton, action)),
      previousAction: previous && (async () => {
        if (!await modal({
          title: "置き換える前の記録に戻す",
          body: saveHeadline(previous.data) + "　" + new Date(previous.data.savedAt).toLocaleString("ja-JP"),
          options: [{ label: "ここから再開", value: true, dismiss: false, test: "resume-previous" }, { label: "戻る", value: false, primary: true }],
        })) return;
        await loadGame(previous);
      }),
    });
  }, "title-save-transfer");
  // EXTRA（あそびば・EXT01）は初めて斧投げを遊んだあと、タイトルに出る。
  const extraItems = extraUnlocked(extraPlayedNow())
    ? [item("EXTRA", "あそびば", () => openExtra({ reopenTitle: () => showTitle() }).then(refresh), "title-extra")]
    : [];
  const items = [newItem, continueItem, ...bondsItems, ...extraItems,
    galleryItem,
    dataItem,
    item("CONFIG", "設定", () => openConfig().then(refresh), "title-config"),
  ];
  const art = preparedArt || currentArt || pickTitleArt();
  let artRequest = 0;
  bindTitleStorage();
  if (direct) {
    // #screen には場面の寿命を表す印だけ置く。横タイトルのボタン・キー処理・登場演出は作らない。
    const owner = el("div", { hidden: true, dataset: { verticalTitle: "" } });
    let changingArt = false, waiting = false;
    const renderArt = loaded => {
      model.artUrl = loaded.url;
      model.canChangeArt = loaded.canChange;
      model.revision++;
    };
    const model = {
      items, revision: 0, version: buildLabel(), tapVersion: createDebugTap(),
      logo: imgFileUrl("ui/ui_title_logo_rich.webp"), artUrl: "",
      async nextArt() {
        if (!model.canChangeArt || changingArt || !current() || layers.modal.classList.contains("show")) return;
        changingArt = true;
        try {
          await displayArt(renderArt, pickTitleArt());
        } finally {
          changingArt = false;
        }
      },
      async choose(row) {
        if (waiting || !current() || row.disabled || layers.modal.classList.contains("show")) return;
        SE.uiDecide?.();
        if (titlePreparation) {
          waiting = true;
          try { if (!await titlePreparation()) return; } finally { waiting = false; }
          if (!current() || row.disabled || layers.modal.classList.contains("show")) return;
        }
        row.run();
      },
    };
    // クラウド処理の間は DATA を無効にする。小窓で縦ボタンが外れてもタイトル自体は有効。
    dataButton = {
      get isConnected() { return owner.isConnected && current(); },
      set disabled(value) { dataItem.disabled = value; model.revision++; },
    };
    refreshTitleSaves = () => {
      updateContinue();
      // 面識が変わったら行と絵のURLを同時に更新する。直後に開く確認画面にも同じ絵を渡す。
      currentArt = pickTitleArt(currentArt);
      if (!currentArt.ready) renderArt(currentArt);
      displayArt(renderArt, currentArt);
    };
    verticalTitles.set(owner, model);
    showScreen("title", owner);
    displayArt(renderArt);
    return;
  }

  const menu = el("nav.title-menu");
  const rows = []; // メニューの行（作った順）
  // 押した行は一瞬光らせる（.is-picked。確認や煙の幕が出る前から、押せたことが分かる）。
  for (const { en, ja, run, test, disabled, note } of items) {
    const node = el("button.title-item", {
      disabled: disabled || null, dataset: { test },
      onclick: () => {
        if (!current()) return;
        setCursor(rows, node);
        SE.uiDecide?.(); node.classList.add("is-picked"); run();
      },
      onpointerenter: (e) => { if (e.pointerType !== "touch") setCursor(rows, node, { sound: !e.buttons }); },
      onfocus: () => setCursor(rows, node, { sound: node.matches(":focus-visible") }),
    }, [
      el("span.ti-en", { text: en }),
      el("span.ti-ja", { text: ja }),
      ...(note ? [el("span.ti-note", { text: note })] : []),
    ]);
    rows.push(node);
    menu.append(node);
  }

  // カーソルの初期位置。決定を押すだけで本編へ入れるよう、いちばん使う行に置く。
  const byTest = (test) => rows.find((n) => n.dataset.test === test && !n.disabled);
  dataButton = byTest("title-save-transfer");
  const continueRow = rows.find(row => row.dataset.test === "title-continue");
  refreshTitleSaves = () => {
    updateContinue();
    continueRow.disabled = continueItem.disabled;
    const text = continueItem.note;
    const note = continueRow.querySelector(".ti-note");
    if (!text) note?.remove();
    else if (note) note.textContent = text;
    else continueRow.append(el("span.ti-note", { text }));
    if (continueRow.disabled && continueRow.classList.contains("is-current")) setCursor(rows, rows[0]);
  };
  const remembered = keepCursor ? byTest(cursorTest) : null;
  keepCursor = false;
  setCursor(rows, remembered || byTest("title-continue") || byTest("title-new"));
  bindTitleKeys();

  // メニューを閉じただけの再描画（同じ絵の使い回し）は、フェードを繰り返さずそのまま置く。
  const reused = art === currentArt && document.body.dataset.screen === "title";
  const artNode = el("div.title-art", { "aria-hidden": "true", dataset: { character: art.character } });
  // 背景は title が自分で描く（.title-bg）。シーシャの台をメニューと人物の絵の間に見せるため、左へ寄せて置く。
  // 共通の背景層（#bg）は、DS風の上画面が読むのでそのまま残す（通常の表示では、この絵の下に隠れる）。
  const root = el("div.title", { onpointermove: () => root.removeAttribute?.("data-nav") }, [
    el("div.title-bg", { "aria-hidden": "true", style: { backgroundImage: `url("${bgUrl("bg_title")}")` } }, [el("i.title-ember")]),
    artNode,
    el("div.title-smoke", [el("i"), el("i"), el("i")]),
    el("div.title-left", [
      el("div.title-brand", [
        el("div.title-logo-smoke", { "aria-hidden": "true" }, [el("i"), el("i"), el("i"), el("i")]),
        el("img.title-logo", { src: imgFileUrl("ui/ui_title_logo_rich.webp"), alt: "水煙前線 -EN:CODE-" }),
      ]),
      menu,
    ]),
    el("div.title-ver", { text: buildLabel() }),
  ]);
  if (!reused && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("enter"); // 閉じたメニューの再描画では登場演出を繰り返さない。
    let skipClick = false;
    root.addEventListener("pointerdown", () => {
      if (root.classList.contains("is-ready")) return;
      root.classList.add("is-ready");
      skipClick = true;
      globalThis.setTimeout?.(() => { skipClick = false; }, 500);
    });
    root.addEventListener("click", (event) => {
      if (!skipClick) return;
      skipClick = false;
      event.preventDefault(); event.stopPropagation();
    }, true);
    globalThis.setTimeout?.(() => root.classList.add("is-ready"), 1650); // 行の登場（0.85s + 段差 + 0.34s）が終わるまで待つ
  }
  root.querySelector(".title-ver")?.addEventListener("click", createDebugTap());
  showScreen("title", root);
  const brand = root.querySelector(".title-brand");
  const fallback = el("strong.title-logo-fallback", { text: "水煙前線 — EN:CODE", hidden: true });
  brand.append(fallback);
  const logo = brand.querySelector("img");
  const fallbackLogo = () => { logo.hidden = true; fallback.hidden = false; };
  logo.addEventListener("error", fallbackLogo);
  if (logo.complete && !logo.naturalWidth) fallbackLogo();
  const requested = performance.now();
  displayArt(loaded => {
    artNode.dataset.character = loaded.character;
    artNode.dataset.art = loaded.file;
    artNode.style.backgroundImage = `url("${loaded.url}")`;
    if (reused) artNode.classList.add("shown");
    artNode.classList.add("ready");
    root.classList.add("art-in"); // 絵が置けてからメニューの登場を始める（タイトルより先にUIが出ないように。#4804）
    // 「読込待ち」と「アニメ時間」を分けて計測し、window.__titleArtTiming で参照できるようにする。
    const loadWaitMs = Math.round(performance.now() - requested);
    const timing = { character: loaded.character, file: loaded.file, loadWaitMs, animMs: null };
    window.__titleArtTiming = timing;
    artNode.addEventListener("animationstart", (e) => {
      if (e.animationName === "title-art-in") timing._animStart = performance.now();
    });
    artNode.addEventListener("animationend", (e) => {
      if (e.animationName === "title-art-in" && timing._animStart != null) timing.animMs = Math.round(performance.now() - timing._animStart);
    });
  });

  async function displayArt(render, selected = art) {
    const request = ++artRequest;
    const place = loaded => {
      // 幕の終了待ちで未接続の場合も準備し、後から開いたタイトルには適用しない。
      if (revision !== titleRevision || request !== artRequest) return;
      currentArt = loaded;
      loaded.onDisplay?.();
      render(loaded);
      loaded.fallbackOnFailure?.then(backup => { if (backup && current()) place(backup); });
    };
    place(selected.ready ? selected : await prepareTitleArt(selected));
  }
}

export async function openConfig(opts = {}) {
  const persist = () => {
    if (document.body?.dataset?.screen !== "preview") saveConfig();
  };
  const setConfig = (key, value) => { config[key] = value; persist(); opts.onChange?.(key, value); };
  const setVolume = (key, value) => { config[key] = value; applyVolumes({ overrideBgmFade: key === "bgmVolume" }); persist(); opts.onChange?.(key, config[key]); };
  const toggleMute = () => { config.mute = !config.mute; delete config.muted; applyVolumes({ overrideBgmFade: true }); persist(); opts.onChange?.("mute", config.mute); };
  const muteLabel = () => config.mute ? "ミュート ON" : "ミュート OFF";
  const setReduceShake = (on) => { config.reduceShake = on; document.body.classList.toggle("reduce-shake", config.reduceShake); persist(); opts.onChange?.("reduceShake", config.reduceShake); };
  const setShortSeen = (on) => {
    config.shortSeen = on;
    config.fastDaily = on;
    persist();
    opts.onChange?.("shortSeen", config.shortSeen);
    opts.onChange?.("fastDaily", config.fastDaily);
  };
  // 段ボタンの選び方（#2857）。保存キーと値は旧 <select> と同じ。
  const SPEEDS = [["1", "おそい"], ["2", "ふつう"], ["3", "はやい"]];
  const segs = [
    { icon: "speed", label: "文字の速さ", test: "cfg-text-speed", choices: SPEEDS, current: () => String(config.textSpeed), pick: (v) => setConfig("textSpeed", Number(v)) },
    { icon: "auto", label: "自動送り", test: "cfg-auto-speed", choices: SPEEDS, current: () => String(config.autoSpeed), pick: (v) => setConfig("autoSpeed", Number(v)) },
    { icon: "skip", label: "会話スキップ", test: "cfg-skip-mode", choices: [["seen", "読んだ文だけ"], ["all", "すべて"]],
      current: () => config.skipSeenOnly ? "seen" : "all", pick: (v) => setConfig("skipSeenOnly", v === "seen") },
  ];
  const options = [{ label: opts.closeLabel || "閉じる", value: true, primary: true, test: "cfg-close" }];
  // 縦だけの時は横の設定の部品を作らず、中身（見出し・行・今の値・押した時）を縦のシート（looks/vertical/sheet-mirror.js）へ渡す（#5702）
  if (portraitOnly()) {
    const full = fullscreenAction();
    const range = (key, test) => ({ test, min: 0, max: 1, step: 0.05, value: () => config[key], set: (v) => setVolume(key, v) });
    // 小窓は重ねて出せないので、設定を一度閉じて「使用素材」を開き、戻ったら設定を開き直す。
    const leave = new AbortController();
    let credits = null;
    const openCredits = async () => { credits = await import("./credits.js"); leave.abort(); };
    const result = await modal({
      title: "設定", signal: leave.signal,
      verticalSheet: { form: "cfg", items: [
        { heading: "音", action: { tag: "button", cls: "cfg-mute", test: "cfg-mute", label: "ミュート", text: muteLabel, pressed: () => !!config.mute, run: toggleMute } },
        { icon: "note", label: "BGM", name: "BGM 音量", range: range("bgmVolume", "cfg-bgm-volume") },
        { icon: "sound", label: "効果音", name: "効果音 音量", range: range("seVolume", "cfg-se-volume") },
        { heading: "文字と演出" },
        ...segs.map((seg) => ({ icon: seg.icon, label: seg.label, seg })),
        { icon: "shake", label: "揺れ・閃光を減らす", check: { test: "cfg-reduce-shake", checked: () => !!config.reduceShake, set: setReduceShake } },
        { icon: "film", label: "一度見た演出を短く", check: { test: "cfg-short-seen", checked: () => !!(config.shortSeen || config.fastDaily), set: setShortSeen } },
        ...(full ? [{ heading: "画面", action: { tag: "button", cls: "btn small xfer-btn", test: full.test, text: full.label, run: full.run } }] : []),
        { heading: "クレジット", action: { tag: "button", cls: "btn small xfer-btn", test: "cfg-credits", text: "使用素材", run: openCredits } },
      ] },
      options, className: "cfg-modal", confirmSe: "uiDecide",
    });
    if (!credits) return result;
    await credits.openCredits();
    return openConfig(opts);
  }
  const row = (label, input) => el("label.cfg-row", [el("span", { text: label }), input]);
  const range = (key, min, max, step, test) =>
    el("input", {
      type: "range", min, max, step, value: config[key],
      dataset: { test },
      oninput: (e) => setVolume(key, Number(e.target.value)),
    });
  // 段ボタン（#2857）。押せる部品を大きくするため <select> から置き換えた。
  // label で包むと文言のタップが先頭の段に当たるので、行は div にして段の組へ名前を付ける。
  const segRow = ({ label, test, choices, current, pick }) => {
    const now = current();
    const buttons = choices.map(([value, text]) => el("button.cfg-seg-btn", {
      type: "button", role: "radio", value, text, "aria-checked": String(value === now),
      onclick: () => {
        if (pick(value) === false) return;
        for (const b of buttons) b.setAttribute("aria-checked", String(b.value === value));
      },
    }));
    return el("div.cfg-row", [el("span", { text: label }), el("div.cfg-seg", { role: "radiogroup", "aria-label": label, dataset: { test } }, buttons)]);
  };
  const reduceShake = el("input", {
    type: "checkbox", dataset: { test: "cfg-reduce-shake" },
    onchange: (e) => setReduceShake(e.target.checked),
  });
  reduceShake.checked = !!config.reduceShake;
  const shortSeen = el("input", {
    type: "checkbox",
    dataset: { test: "cfg-short-seen" },
    onchange: (e) => setShortSeen(e.target.checked),
  });
  // 既存端末の片方だけオンの値は開いただけでは変えず、操作時に両方へ反映する。
  shortSeen.checked = !!(config.shortSeen || config.fastDaily);
  const mute = el("button.cfg-mute", {
    type: "button", dataset: { test: "cfg-mute" }, "aria-label": "ミュート", "aria-pressed": String(!!config.mute),
    text: muteLabel(),
    onclick: (e) => {
      toggleMute();
      e.currentTarget.setAttribute("aria-pressed", String(config.mute));
      e.currentTarget.textContent = muteLabel();
    },
  });
  const fullscreen = fullscreenButton();
  const heading = (text, action) => el("h4.cfg-heading", [el("span", { text }), action]);
  // よく触る順（音 → 文字と演出 → 画面）。セーブの書き出し／読み込み・引き継ぎコードはタイトルの DATA だけに置く（#4871 オーナー決定 2026-12-06）
  return modal({
    title: "設定",
    body: el("div.cfg", [
      heading("音", mute),
      row("BGM 音量", range("bgmVolume", 0, 1, 0.05, "cfg-bgm-volume")),
      row("効果音 音量", range("seVolume", 0, 1, 0.05, "cfg-se-volume")),
      heading("文字と演出"),
      ...segs.map(segRow),
      row("揺れ・閃光を減らす", reduceShake),
      row("一度見た演出を短く", shortSeen),
      ...(fullscreen ? [heading("画面", fullscreen)] : []),
    ]),
    options,
    className: "cfg-modal",
    confirmSe: "uiDecide",
  });
}

