import { VOTE_SETTING_OPTIONS } from "../core/vote-style.js";
// タイトル画面。
import { parseCastSave } from "../core/legacy-cast-save.js";
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { DB, bgUrl } from "../core/data.js";
import { readGalleryProgress } from "../core/gallery-progress.js";
import { galleryEntries, galleryStats } from "../core/gallery-catalog.js";
import { layers, showScreen, setBg, smokeWipe, titleStartFade, modal, toast, withScenePreparation } from "../core/ui.js";
import { peekSave, peekLatestSaveEntry, newGame, wipeSave, config, saveConfig, readSlot, SAVE_SLOTS } from "../core/state.js";
import { difficultyForRun } from "../core/ngplus-difficulty.js";
import { playBgm, stopBgm, SE, applyVolumes } from "../core/audio.js";
import { clearLog } from "../vn/engine.js";
import { openGallery } from "./gallery.js";
import { openExtra, extraPlayedNow } from "./extra.js";
import { extraUnlocked } from "../core/extra-games.js";
import { loadWithRecovery, saveHeadline } from "./saves.js";
import { pickTitleArt, prepareTitleArt } from "./title-art.js";
import { createUiThemeSelect } from "../core/ui-theme.js";
import { normalizeCraftVersion } from "../core/craft-version.js";
import { refreshSideArea } from "../core/side-area.js";
import { comicLoadingRequired, setLoadingComicsMode } from "../core/loading.js";
import { fullscreenButton, saveTransferRow } from "./save-transfer.js";

async function loadFirstChapter() {
  try {
    return await withScenePreparation(import("../chapters/ch1.js"));
  } catch {
    toast("本編を読み込めませんでした。通信を確認して、もう一度お試しください。");
    return null;
  }
}

let titleRevision = 0;

/** 今遊んでいる版（公開時に index.html の meta へ書かれる。手元は dev）。自分のリンクが古い版か見分ける用 */
/**
 * 版の表示を続けて5回押すと、デバッグの道具（左下の DBG）を出し入れする（2026-11-13 オーナー「ホームに追加でiPhoneでプレイする時デバッグボタンが消えた」）。
 * ホーム画面に追加したアプリは manifest の start_url（?debug=1 なし）で開き、保存も Safari と別なので、URL では入れられない。
 * 出すときはその場で出し、消すときは読み直して消す。覚える場所は main.js と同じ localStorage の suien_debug。
 * リリース前に消す: remake/js/dev/ を消すときに、この関数と下の呼び出しも消す（README・debug-panel.js の注記）。
 */
const DEBUG_TAPS = 5;
function debugTapToggle(node) {
  if (!node?.addEventListener) return;
  let taps = 0, timer = 0;
  node.addEventListener("click", () => {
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
      import("../dev/debug-panel.js").then((m) => m.mountDebugPanel()).catch((e) => console.error(e));
    } else {
      toast("デバッグの道具を消します");
      setTimeout(() => location.reload(), 900);
    }
  });
}

function buildLabel() {
  const meta = globalThis.document?.querySelector?.('meta[name="suien-build"]');
  const build = meta?.content || "dev";
  const built = build === "dev" ? "" : meta.dataset.built;
  return built ? `ver. ${built} (${build})` : `ver. ${build}`;
}
// 直近に表示したキャラアート。メニューを閉じて再描画するだけのときは同じ絵を使い回し、
// 読込待ちや無駄な抽選切替を起こさない。新しい絵はブート/タイトル復帰（reload）でだけ選ぶ。
let currentArt = null;

// ---------------------------------------------------------------- NG+ 周回開始（Issue #1228 U10）
// 解放と引き継ぎパッケージの正本は周回メタ層（U2: core/cycle-meta.js）、
// 開始処理の正本は U3（core/cycle-start.js）。どちらの着地順にも依存しないよう
// 動的 import で接続し、未着・未解放の間は導線自体を出さない。
let cycleMetaSeen = null; // 直近に確認したメタ層。未確認・未解放は null
let cycleMetaSig = "none"; // 表示に効く部分（解放・パッケージ識別子）の署名

function cycleMetaSignature(meta) {
  if (!meta || meta.unlocked !== true) return "none";
  const pkg = meta.carryPackage;
  return `open|${pkg?.fromCycleId ?? ""}|${pkg?.fromCycle ?? ""}`;
}

async function loadCycleMeta(current, refresh) {
  try {
    const { readCycleMeta } = await import("../core/cycle-meta.js");
    const meta = readCycleMeta();
    cycleMetaSeen = meta;
    const sig = cycleMetaSignature(meta);
    if (sig !== cycleMetaSig) {
      cycleMetaSig = sig;
      if (current()) refresh();
    }
  } catch { /* メタ層が未着の間は導線を出さない */ }
}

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
  ["stats", "能力・経験値・授業", "引き継ぐと大会の相手も強くなります（第3・4章）。"],
  ["money", "所持金"],
  ["items", "所持品"],
  ["knowledge", "知識・記録"],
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
    const rows = CYCLE_GROUPS.map(([key, label, note]) => {
      const input = el("input", {
        type: "checkbox",
        dataset: { test: `cycle-group-${key}` },
        onchange: (e) => { groups[key] = e.target.checked; },
      });
      input.checked = true;
      const caption = note ? el("span", [label, el("small", [el("br"), note])]) : el("span", { text: label });
      return el("label.cfg-row", [caption, input]);
    });
    const choice = await modal({
      title: `${nextCycle}周目をはじめる`,
      body: el("div.cfg", [
        el("p", { text: "能力・経験値・授業と持ち物（好感度でもらった贈り物も）を引き継いで、出会いからもう一度はじめます。" }),
        el("p", { text: "好感度・恋愛や出会いの記録は引き継がれず、新しく始まります。" }),
        ...rows,
      ]),
      options: [
        { label: "はじめる", value: true, primary: true, test: "cycle-start" },
        { label: "やめる", value: false, test: "cycle-cancel" },
      ],
    });
    if (choice !== true) return { started: false, reason: "cancelled" };

    // §8.3: 周回開始でオートセーブを上書きする前に確認する（U9 と共有する文面）。
    const autoSlot = SAVE_SLOTS.find((s) => s.auto) ?? SAVE_SLOTS[0];
    const auto = readSlot(autoSlot.key);
    if (auto) {
      const ok = await modal({
        title: "周回開始",
        body: `現在のオートセーブ（${auto.cycle ?? 1}周目・第${auto.chapter ?? 1}章）は上書きされます。手動セーブ枠は残ります`,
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
    if (!freshPkg
      || freshMeta.carryPackage.fromCycleId !== meta.carryPackage.fromCycleId
      || freshMeta.carryPackage.at !== meta.carryPackage.at) {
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
let keysBound = false;
let titleLive = () => false; // いま出ているタイトルが操作を受け付けているか（showTitle が差し替える）
let refreshTitleSaves = () => {};

const liveItems = () => [...document.querySelectorAll("#screen > .title .title-menu > .title-item")];

// 押せない行と、まだ開いていない行（EXTRA の「？？？」・.is-locked）にはカーソルを乗せない（↑↓・Tab でも飛ばす）
const selectable = (node) => !!node && !node.disabled && !node.classList.contains("is-locked");

function setCursor(nodes, node, { focus = false, sound = false } = {}) {
  if (!selectable(node)) return;
  if (sound && !node.classList.contains("is-current")) SE.uiCursor?.();
  for (const n of nodes) n.classList.toggle("is-current", n === node);
  cursorTest = node.dataset.test;
  if (focus) node.focus?.({ preventScroll: true });
}

function bindTitleKeys() {
  if (keysBound || typeof document.addEventListener !== "function") return;
  keysBound = true;
  window.addEventListener("storage", (event) => {
    if (!titleLive() || (event.key !== null && !SAVE_SLOTS.some(slot => slot.key === event.key))) return;
    refreshTitleSaves();
  });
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
    // つづきからの行で → は「セーブを選ぶ」（行の右下の小さな押し所と同じ。EXT02）
    if (e.key === "ArrowRight" && !e.repeat && usable[at]?.dataset.test === "title-continue") {
      const sub = usable[at].querySelector('.ti-sub:not([aria-disabled="true"])');
      if (sub) { e.preventDefault(); setTimeout(() => { if (titleLive() && sub.isConnected && !document.querySelector("#modal.show")) sub.click(); }, 0); return; }
    }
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
    const stats = galleryStats(galleryEntries(DB.manifest, DB.gallery, readGalleryProgress(), seenIds));
    return stats.unlocked > 0 ? `GALLERY ${stats.rate}%` : "GALLERY";
  } catch { return "GALLERY"; }
}

export function showTitle(preparedArt = null) {
  const revision = ++titleRevision;
  let leaving = false;
  const current = () => !leaving && revision === titleRevision && document.body.dataset.screen === "title";
  const refresh = () => { if (current()) { keepCursor = true; showTitle(); } };
  titleLive = current;
  layers.hud.classList.remove("show");
  setBg(bgUrl("bg_title"), { instant: true });
  playBgm("title");
  let latest = peekLatestSaveEntry();
  const cyclePkg = startPackageFromMeta(cycleMetaSeen);
  const menu = el("nav.title-menu");
  const rows = []; // メニューの行（作った順）
  // 押した行は一瞬光らせる（.is-picked。確認や煙の幕が出る前から、押せたことが分かる）。
  // locked: まだ開いていない行（EXTRA の「？？？」）。カーソルは乗らない（押せない行と同じ）が、タップ・クリックすると開き方を短く知らせる
  // （押しても何も起きないと、壊れて見える）。
  const item = (en, ja, fn, test, disabled = false, note = "", { locked = false } = {}) => {
    const node = el(`button.title-item${locked ? ".is-locked" : ""}`, {
      disabled: disabled || null, dataset: { test }, ...(locked ? { "aria-disabled": "true", tabindex: "-1" } : {}),
      onclick: () => {
        if (!current()) return;
        setCursor(rows, node);
        if (locked) { SE.cancel?.(); toast("本編を進めると開きます"); return; }
        SE.uiDecide?.(); node.classList.add("is-picked"); fn();
      },
      onpointerenter: (e) => { if (e.pointerType !== "touch") setCursor(rows, node, { sound: !e.buttons }); },
      onfocus: () => setCursor(rows, node, { sound: node.matches(":focus-visible") }),
    }, [
      el("span.ti-en", { text: en }),
      el("span.ti-ja", { text: ja }),
      ...(note ? [el("span.ti-note", { text: note })] : []),
    ]);
    rows.push(node);
    return node;
  };
  const loadGame = async (initialSlot = null) => {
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
      // wipeSave() はオートセーブ（AUTOキー）だけを消し、newGame() も手動枠に触れない。
      // 何が消えるかを L121 の周回開始と同じ文面で明示する（#2444 item6）。
      const saved = peekSave();
      if (saved && !(await modal({
        title: "はじめから",
        body: `現在のオートセーブ（${saved.cycle ?? 1}周目・第${saved.chapter ?? 1}章）は上書きされます。手動セーブ枠は残ります。よろしいですか？`,
        options: [{ label: "はじめから遊ぶ", value: true, primary: true, test: "confirm-new" }, { label: "やめる", value: false, test: "cancel-new" }],
      }))) { refresh(); return; }
      if (!current()) return;
      const chapter = await loadFirstChapter();
      if (!chapter || !current()) return;
      if (saved && JSON.stringify(peekSave()) !== JSON.stringify(saved)) {
        toast("別のタブでオートセーブが更新されました。内容を確認してから、もう一度選んでください。", { kind: "warn" });
        refresh();
        return;
      }
      leaving = true;
      wipeSave();
      newGame();
      clearLog(); // 前の周・別セーブの会話LOGを持ち込まない（#1912）
      void titleStartFade(() => { stopBgm(0); chapter.startNewGame(); }); // 暗転の頂点で開始（ゲーム本体の完了は待たない）
    }, "title-new");
  const cycleItems = (cycleMetaSeen?.unlocked === true ? [item("NEXT CYCLE", cyclePkg ? `${cyclePkg.fromCycle + 1}周目をはじめる` : "次の周目をはじめる", async () => {
      const chapter = await loadFirstChapter();
      if (!chapter || !current()) return;
      const result = await openNextCycleOptions(cycleMetaSeen);
      if (!current()) return;
      if (!result.started) { refresh(); return; }
      leaving = true;
      // 周回開始では wipeSave()/newGame() を呼ばず、startNextCycle が作った state のまま opening へ。
      smokeWipe(() => { stopBgm(0); chapter.startNewGame(); }, { color: "dark", titleEntry: true });
    }, "title-next-cycle")] : []);
  // つづきからとロードは中身が重なるので、ロードは「つづきから」の行の右下の小さな押し所「セーブを選ぶ」にした（EXT02。
  // 空いた1行は EXTRA）。行の中の押し所なので、押した時は行（つづきから）へ伝えない。検査の目印 title-load は引き継ぐ。
  const continueItem = item("CONTINUE", "つづきから", () => { if (latest) void loadGame(latest); }, "title-continue", !latest, saveHeadline(latest?.data));
  const loadSub = el("span.ti-sub", { text: "セーブを選ぶ ▸", title: "セーブを選んでつづける（→キー）", "aria-hidden": "true", dataset: { test: "title-load" },
    onclick: (e) => {
      e?.stopPropagation?.(); e?.preventDefault?.();
      if (!current() || !latest || continueItem.disabled) return;
      SE.uiDecide?.(); setCursor(rows, continueItem); loadSub.classList.add("is-picked");
      void loadGame();
    } });
  const syncLoadSub = () => { loadSub.hidden = !latest; loadSub.toggleAttribute("disabled", !latest); loadSub.setAttribute("aria-disabled", String(!latest)); };
  syncLoadSub();
  continueItem.append(loadSub);
  const extraOpen = extraUnlocked(extraPlayedNow());
  // EXTRA（あそびば・EXT01）: 斧投げを初めて遊ぶまでは「？？？」（副題は「ひみつ」）で開かない。開くと、遊んだミニゲームの一覧
  const extraItem = item(extraOpen ? "EXTRA" : "？？？", extraOpen ? "あそびば" : "ひみつ", () => openExtra({ reopenTitle: () => showTitle() }).then(refresh),
    "title-extra", false, "", { locked: !extraOpen });
  menu.append(newItem, ...cycleItems, continueItem, extraItem,
    item(galleryLabel(), "ギャラリー", () => openGallery().then(refresh), "title-gallery"),
    item("CONFIG", "設定", () => openConfig().then(refresh), "title-config"),
  );

  // カーソルの初期位置。決定を押すだけで本編へ入れるよう、いちばん使う行に置く。
  const byTest = (test) => rows.find((n) => n.dataset.test === test && !n.disabled);
  const continueRow = continueItem;
  refreshTitleSaves = () => {
    latest = peekLatestSaveEntry();
    continueRow.disabled = !latest;
    syncLoadSub();
    const text = saveHeadline(latest?.data);
    const note = continueRow.querySelector(".ti-note");
    if (!text) note?.remove();
    else if (note) note.textContent = text;
    else continueRow.append(el("span.ti-note", { text }));
    if (!latest && continueRow.classList.contains("is-current")) setCursor(rows, rows[0]);
  };
  const remembered = keepCursor ? byTest(cursorTest) : null;
  keepCursor = false;
  setCursor(rows, remembered || byTest("title-continue") || byTest("title-new"));
  bindTitleKeys();

  const art = preparedArt || currentArt || pickTitleArt();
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
    globalThis.setTimeout?.(() => root.classList.add("is-ready"), 1350);
  }
  debugTapToggle(root.querySelector(".title-ver"));
  showScreen("title", root);
  const brand = root.querySelector(".title-brand");
  const fallback = el("strong.title-logo-fallback", { text: "水煙前線 — EN:CODE", hidden: true });
  brand.append(fallback);
  const logo = brand.querySelector("img");
  const fallbackLogo = () => { logo.hidden = true; fallback.hidden = false; };
  logo.addEventListener("error", fallbackLogo);
  if (logo.complete && !logo.naturalWidth) fallbackLogo();
  const requested = performance.now();
  const place = (loaded) => {
    // 幕の終了待ちでrootが未接続のときも、そのrootへ絵を準備する。
    currentArt = { character: loaded.character, file: loaded.file, url: loaded.url, ready: true };
    artNode.dataset.character = loaded.character;
    artNode.dataset.art = loaded.file;
    artNode.style.backgroundImage = `url("${loaded.url}")`;
    if (reused) artNode.classList.add("shown");
    artNode.classList.add("ready");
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
  };
  if (art.ready) place(art);
  else prepareTitleArt(art).then(place);
  // 周回メタ層を確認し、解放状態が変わっていたら導線の表示を更新する。
  loadCycleMeta(current, refresh);
}

export async function openConfig(opts = {}) {
  const persist = () => {
    if (document.body?.dataset?.screen !== "preview") saveConfig();
  };
  const row = (label, input) => el("label.cfg-row", [el("span", { text: label }), input]);
  const range = (key, min, max, step, test) =>
    el("input", {
      type: "range", min, max, step, value: config[key],
      dataset: { test },
      oninput: (e) => { config[key] = Number(e.target.value); applyVolumes(); persist(); opts.onChange?.(key, config[key]); },
    });
  // 段ボタン（#2857）。押せる部品を大きくするため <select> から置き換えた。保存キーと値は旧 <select> と同じ。
  // label で包むと文言のタップが先頭の段に当たるので、行は div にして段の組へ名前を付ける。
  const segRow = (label, test, choices, current, pick) => {
    const buttons = choices.map(([value, text]) => el("button.cfg-seg-btn", {
      type: "button", role: "radio", value, text, "aria-checked": String(value === current),
      onclick: () => {
        if (pick(value) === false) return;
        for (const b of buttons) b.setAttribute("aria-checked", String(b.value === value));
      },
    }));
    return el("div.cfg-row", [el("span", { text: label }), el("div.cfg-seg", { role: "radiogroup", "aria-label": label, dataset: { test } }, buttons)]);
  };
  const setConfig = (key, value) => { config[key] = value; persist(); opts.onChange?.(key, value); };
  const speed = segRow("文字の速さ", "cfg-text-speed", [["1", "おそい"], ["2", "ふつう"], ["3", "はやい"], ["4", "瞬間"]],
    String(config.textSpeed), (v) => setConfig("textSpeed", Number(v)));
  const autoSpeed = segRow("AUTOの速さ", "cfg-auto-speed", [["1", "おそい"], ["2", "ふつう"], ["3", "はやい"]],
    String(config.autoSpeed), (v) => setConfig("autoSpeed", Number(v)));
  const skipMode = segRow("SKIPの範囲", "cfg-skip-mode", [["seen", "既読"], ["all", "全部"]],
    config.skipSeenOnly ? "seen" : "all", (v) => setConfig("skipSeenOnly", v === "seen"));
  const loadingComics = document.body?.dataset?.screen === "preview" ? null :
    segRow("ロード画面の漫画", "cfg-loading-comics", [["always", "いつも"], ["wait", "待つ時だけ"]],
      comicLoadingRequired() ? "always" : "wait", setLoadingComicsMode);
  // #3795: 通常制作は桜井版。第1章大会の既存の切替だけ残し、次の試合から効かせる。
  const craftVersion = segRow("第1章大会の審査方式", "cfg-craft-version", VOTE_SETTING_OPTIONS,
    normalizeCraftVersion(config.craftVersion), (v) => setConfig("craftVersion", v));
  const portraits = segRow("会話の立ち絵", "cfg-portrait-style", [["classic", "旧"], ["new", "新"]],
    config.portraitStyle === "classic" ? "classic" : "new", (v) => setConfig("portraitStyle", v));
  const introArt = segRow("登場カットインの絵柄", "cfg-intro-art", [["classic", "旧"], ["graphic", "新"]],
    config.introArtStyle === "classic" ? "classic" : "graphic", (v) => setConfig("introArtStyle", v));
  // 立ち絵から登場カットインへの「変身」（2026-11-02 オーナー採用。グラフィック絵柄のときだけ効く）
  const introTransition = segRow("登場カットインへの変身", "cfg-intro-transition", [["none", "なし"], ["morph", "変身"]],
    config.introTransition === "none" ? "none" : "morph", (v) => setConfig("introTransition", v));
  // 左右の余白（横長のスマホでステージの外に余る所・YHK）。余白が無い画面では何も変わらない。
  const sideArea = segRow("左右の余白", "cfg-side-area", [["full", "帯とボタン"], ["plain", "ぼかしだけ"]],
    config.sideArea === "plain" ? "plain" : "full", (v) => { setConfig("sideArea", v); refreshSideArea(); });
  const reduceShake = el("input", {
    type: "checkbox", dataset: { test: "cfg-reduce-shake" },
    onchange: (e) => { config.reduceShake = e.target.checked; document.body.classList.toggle("reduce-shake", config.reduceShake); persist(); opts.onChange?.("reduceShake", config.reduceShake); },
  });
  reduceShake.checked = !!config.reduceShake;
  const blip = el("input", {
    type: "checkbox",
    dataset: { test: "cfg-voice-blip" },
    onchange: (e) => { config.voiceBlip = e.target.checked; persist(); opts.onChange?.("voiceBlip", config.voiceBlip); },
  });
  blip.checked = config.voiceBlip;
  const shortSeen = el("input", {
    type: "checkbox",
    dataset: { test: "cfg-short-seen" },
    onchange: (e) => {
      config.shortSeen = e.target.checked;
      config.fastDaily = e.target.checked;
      persist();
      opts.onChange?.("shortSeen", config.shortSeen);
      opts.onChange?.("fastDaily", config.fastDaily);
    },
  });
  // 既存端末の片方だけオンの値は開いただけでは変えず、操作時に両方へ反映する。
  shortSeen.checked = !!(config.shortSeen || config.fastDaily);
  const effectColors = el("input", {
    type: "checkbox", dataset: { test: "cfg-stat-effect-colors" },
    onchange: (e) => { config.statEffectColors = e.target.checked; persist(); opts.onChange?.("statEffectColors", config.statEffectColors); },
  });
  effectColors.checked = config.statEffectColors !== false;
  // ミュートは 🔇 のトグル（#2857）。保存キーは従来どおり config.mute。
  const mute = el("button.cfg-mute", {
    type: "button", dataset: { test: "cfg-mute" }, "aria-label": "ミュート", "aria-pressed": String(!!config.mute),
    text: config.mute ? "🔇" : "🔊",
    onclick: (e) => {
      config.mute = !config.mute; delete config.muted; applyVolumes(); persist();
      e.currentTarget.setAttribute("aria-pressed", String(config.mute));
      e.currentTarget.textContent = config.mute ? "🔇" : "🔊";
      opts.onChange?.("mute", config.mute);
    },
  });
  const fullscreen = fullscreenButton();
  const heading = (text) => el("h4.cfg-heading", { text });
  return modal({
    title: "設定",
    body: el("div.cfg", [
      heading("音"),
      row("ミュート（すべての音を消す）", mute),
      row("BGM 音量", range("bgmVolume", 0, 1, 0.05, "cfg-bgm-volume")),
      row("効果音 音量", range("seVolume", 0, 1, 0.05, "cfg-se-volume")),
      row("文字送りの声", blip),
      heading("文字と演出"),
      speed,
      autoSpeed,
      skipMode,
      loadingComics,
      introArt,
      introTransition,
      row("揺れ・閃光を減らす", reduceShake),
      row("演出を短く", shortSeen),
      heading("画面"),
      row("UIデザイン", createUiThemeSelect(config.uiTheme, value => { config.uiTheme = value; persist(); opts.onChange?.("uiTheme", value); })),
      portraits,
      sideArea,
      craftVersion,
      row("能力の効き目を色で表示", effectColors),
      ...(fullscreen ? [el("div.cfg-row", [el("span", { text: "全画面" }), fullscreen])] : []),
      heading("セーブ"),
      saveTransferRow(),
    ]),
    options: [{ label: "閉じる", value: true, primary: true, test: "cfg-close" }],
    className: "cfg-modal",
    confirmSe: "uiDecide",
  });
}

