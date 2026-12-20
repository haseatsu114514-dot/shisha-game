import { portraitCover } from "../../core/portrait-cover.js";
import { stageParked, RICH_DIALOG_BODY } from "../../core/portrait-mode.js";
import { dialogueLog } from "../../vn/engine.js";
import { limeCoachView } from "../../daily/phone.js";
// 縦持ちの外枠に写せる状態かどうかの見分け。現行の DOM を読むだけで、何も書き換えない。
// 戻り値の kind:
//   "scene" … 対応済みの場面（name: "title" | "vn" | "map" | "menu"）。外枠に写す。
//   "cover" … 見るだけの覆い（場面転換・日付の札・章タイトル・詩・登場カットイン）。外枠のまま暗くして、
//             見えている文字と絵だけを写す（vertical/cover.js）。pressable は、覆いがステージ中央でタップを受ける状態かどうか。
//   "gap"   … 場面と場面のあいだの、何も出ていない短い間。外枠のまま少し待つ。
//   "none"  … 未対応（シーシャ作り・大会・ミニゲームなど）。現行の画面をそのまま見せる（新版の縦持ちは回転案内）。
// MENU・LIME・小窓（設定・セーブ／ロード・セーブの引っ越し・規則の紙・確認）・会話の LOG・店・
// LIME の初回の案内・章のクリアの画面は "scene"（name: "sheet"）として
// 下画面や縦長のシート（vertical/sheet.js）へ写す。
const byId = (id) => document.getElementById(id);

// 場面ごとに、現行ステージの一番上に来ていてよい層（#stage の直下の id）。
const EXPECTED_LAYERS = { vn: ["vn", "bg"], map: ["screen", "hud"], title: ["screen"], menu: ["screen", "hud"], dialog: ["modal"], sheet: ["modal"], log: ["vn"], shop: ["screen", "hud"], chapterError: ["screen", "hud"] };
// 場面ごとの確認点（ステージの幅・高さに対する割合）。HUD のボタンがある隅は避ける。
const PROBES = {
  vn: [[0.5, 0.42], [0.3, 0.5], [0.7, 0.5], [0.5, 0.86]],
  map: [[0.5, 0.5], [0.3, 0.74], [0.62, 0.34]],
  title: [[0.5, 0.5], [0.2, 0.62], [0.8, 0.4]],
  menu: [[0.5, 0.5], [0.3, 0.6], [0.7, 0.4]],
  dialog: [[0.5, 0.5]],
  sheet: [[0.5, 0.5]],
  log: [[0.5, 0.5]],
  shop: [[0.5, 0.5], [0.3, 0.6], [0.7, 0.4]],
  chapterError: [[0.5, 0.5], [0.3, 0.6], [0.7, 0.4]],
};
// 演出の層（#fx）にあっても場面を止めない、短い効果。その場のレベルアップの札（.lvup・SBD122）と火種の粒・光も、押せない飾り。
const FX_HARMLESS = ".flash, .stat-flight, .lvup, .gfx-fly, .gfx-ring, .gfx-spark";
// 演出の層にあって、自分で操作する画面（心得の盤・スロットの説明・LIME の案内・くじ）。現行の画面で見せる。
const FX_INTERACTIVE = ".gboard, .reel-intro, .lime-coach, .kuji-overlay";
const CONTROLS = "button, input, select, textarea, a[href]";
// 会話の層（#vn）に元からある部品。これ以外が足されている間は未対応として扱う。図解（.sd-diagram, #4583）は写せる。
// 香りの霞（.vn-scent）も、色と広がりだけの演出なので写せる（縦側の写しは talk.js の syncScent）。
const VN_PARTS = ".vn-effect, .vn-cg, .vn-portraits, .vn-cutin-layer, .vn-box, .vn-choices, .vn-controls, .vn-log, .sd-diagram, .vn-scent";

const NONE = Object.freeze({ kind: "none" }), GAP = Object.freeze({ kind: "gap" });

/** 画面の一番上の層（top layer）に開いた <dialog>（第3章の東京の地図など）。自分の作りで縦持ちにも並ぶので、そのまま見せる。 */
export function topDialog() {
  const modals = Array.from(document.querySelectorAll("dialog[open]")).filter(dialog => {
    try { return dialog.matches(":modal"); } catch { return true; }
  });
  // 重なった場合、中央を覆うダイアログ（またはその backdrop）が一番手前。
  if (modals.length > 1) {
    const front = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("dialog[open]");
    if (modals.includes(front)) return front;
  }
  return modals.at(-1) ?? null;
}
export const topDialogOpen = () => !!topDialog();

/** 読み込み・起動の画面（自前の縦長の配置を持つ）。この間は「横向きにすると…」の一言も出さない。 */
export const isLoading = () => !!document.querySelector("#boot:not(.done), .loading-gate");

/** 場面内の素材待ち。表示の遅延中も作業台や舞台の aria-busy を見て判定する。 */
export function scenePreparation() {
  const preparation = portraitCover();
  if (preparation?.kind === "loading") return preparation;
  const notice = document.querySelector("#fx > .vn-loading, #stage > .vn-loading, #screen > .bench:not(.done) > .craft-loading");
  if (notice || document.querySelector('#stage[aria-busy="true"], #screen > .bench:not(.done)[aria-busy="true"]')) {
    // map: 地図を開く前の待ち（daily/map.js の chooseSpot）。覆いは前の背景を出さない（VMC03）
    return { kind: "loading", label: notice?.textContent.trim() || "", map: notice?.dataset.test === "map-loading" };
  }
  return null;
}

function layerOf(node, stage) {
  if (!stage.contains(node)) return "outside";
  for (let at = node; at && at !== stage; at = at.parentElement) if (at.parentElement === stage) return at.id || "unknown";
  return "stage";
}
/** ステージの (px, py)（割合）で一番上にある要素の層。own（自分の外枠）は除く。 */
function topLayer(stage, rect, px, py, own) {
  if (!rect) return null;
  const x = rect.left + rect.width * px, y = rect.top + rect.height * py;
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return null;
  // 回転案内（新版の縦持ちでは、外枠を出すまで全面を覆っている）も、自分の外枠と同じく確認から除く
  const hint = byId("rotate-hint");
  const top = document.elementsFromPoint(x, y).find((node) => !own.some((mine) => mine.contains(node)) && !hint?.contains(node));
  return top ? layerOf(top, stage) : null;
}

// MOKUMOKUパッキー（地図の上のスロット）が回っている・しゃべっている間は、現行の画面で見せる。
let reelSig = "", reelChangedAt = 0;
function reelBusy(map, now) {
  const widget = map.querySelector(".reel-widget");
  if (!widget) { reelSig = ""; return false; }
  const bubble = widget.querySelector(".rw-bubble");
  const sig = `${widget.className}|${[...widget.querySelectorAll(".rw-strip")].map((s) => s.className + s.style.transform).join("|")}|${bubble?.className}${bubble?.textContent}`;
  if (sig !== reelSig) {
    if (reelSig) reelChangedAt = now;
    reelSig = sig;
  }
  return !!widget.querySelector(".rw-strip.spinning, .rw-bubble.show") || now - reelChangedAt < 1500;
}

// ボタンが並ぶだけの画面（外枠の下画面に選択肢として写す）。中にこれ以外の物（順位表・図・入力欄など）があれば写さない。
// 第3〜5章の場面カード・大会の案内カード（main.ch2-contest）と、第2章の店頭カード（main.ch2-stop）。
const CARD_PARTS = ".ch2-contest-header, .ch2-contest-description, .ch2-contest-note, .ch2-contest-reason, .ch3-wayfinding, .ch2-contest-actions";
const STOP_PARTS = ".ch2-kicker, .store-logo, h1, p, .ch2-room-warning, .ch2-actions";
const simpleCard = (live) => {
  if (live.matches("main.ch2-contest")) {
    return !!live.querySelector(":scope > .ch2-contest-actions button") && [...live.children].every((node) => node.matches(CARD_PARTS));
  }
  if (live.matches("main.ch2-stop")) {
    const card = live.querySelector(":scope > .ch2-stop-card");
    return !!card && live.children.length === 1 && !!card.querySelector(":scope > .ch2-actions button")
      && [...card.children].every((node) => node.matches(STOP_PARTS));
  }
  return false;
};
/**
 * 確かめの小窓（core/ui.js の modal）のうち、文と選択肢のボタンだけのもの（第2章の朝の行き先・第4章のスークの屋台など）。
 * 本文に入力欄・ボタン・絵がある小窓（設定・保存の枠など）と、modal-box でない画面（LIME・MENU）はシートで出す。
 */
function simpleDialog(modal) {
  const box = modal.querySelector(":scope > .modal-box");
  if (!box || modal.children.length !== 2 || !modal.querySelector(":scope > .modal-backdrop")) return false;
  // 引き継ぎは、タイトルから開いても設定と同じシートに表示する。
  if (box.classList.contains("xfer-box")) return false;
  const body = box.querySelector(":scope > .modal-body"), actions = box.querySelectorAll(":scope > .modal-actions > button");
  if (!actions.length || actions.length > 6) return false;
  // 読み物・入力欄・絵のある本文は選択肢の画面に縮めず、シート（vertical/sheet.js）で出す（部品の一覧は core/portrait-mode.js）。
  if (body && body.querySelector(RICH_DIALOG_BODY)) return false;
  return [...box.children].every((node) => node.matches("h3, .modal-body, .modal-actions"));
}

// シートに写せない部品（描画・動画・ドラッグの操作・自由入力の欄など）。これがある小窓は回転案内のまま。
// 複数行の入力欄（セーブの引っ越しの文字列）と、隠したファイル選び（ボタンから開く）は写せる。
const SHEET_BLOCKERS = "canvas, video, iframe, [contenteditable], [draggable='true'], input:not([type='range']):not([type='checkbox']):not([type='file'])";
/**
 * #modal に出ている物のうち、シート（vertical/sheet.js）に写せる種類。写せなければ ""。
 *   "menu": 全画面 MENU（daily/menu.js の .dmenu。チェキの拡大を含む）
 *   "lime": LIME（daily/phone.js の .phone-overlay）
 *   "modal": core/ui.js の modal とセーブ／ロードの枠（.modal-box。設定・規則の紙・確認の問いなど）。
 *            設定の上に重ねるセーブの引っ越し（.xfer-layer）は、一番上の小窓を写す
 */
function sheetKind(modal) {
  const kids = [...modal.children];
  if (modal.querySelector(":scope > .dmenu")) return kids.every((node) => node.matches(".dmenu, .keepsake-viewer")) ? "menu" : "";
  if (kids.length === 1 && kids[0].matches(".phone-overlay")) return kids[0].querySelector(SHEET_BLOCKERS) ? "" : "lime";
  const box = [...modal.querySelectorAll(":scope > .xfer-layer > .modal-box")].pop() || modal.querySelector(":scope > .modal-box");
  if (!box || !modal.querySelector(":scope > .modal-backdrop") || !kids.every((node) => node.matches(".modal-backdrop, .modal-box, .xfer-layer"))) return "";
  if (modal.querySelectorAll(":scope > .modal-box").length !== 1) return "";
  return box.querySelector(SHEET_BLOCKERS) ? "" : "modal";
}

/** 覆いの下の画面が、外枠に写せる種類か（会話・地図・タイトル・ボタンの画面・何も無い間）。 */
function knownBase() {
  const body = document.body;
  if (body.classList.contains("in-vn") || body.classList.contains("vn-open")) return true;
  const live = byId("screen")?.querySelector(":scope > :not(.done)");
  if (!live || !live.childElementCount && !live.textContent.trim()) return true;
  return live.matches(".map, .title, .sub-menu, section.shop-paper, .end-screen") || simpleCard(live);
}

/**
 * いまの状態。own は自分の外枠の要素（重なりの確認から除く）。
 * 第2〜5章の地図の案内の箱のボタン、場面カード、確かめの小窓も写せる場面として扱う（新版の縦持ち。LK13）。
 */
export function detectState(own = [], vertical = document.documentElement.dataset.vt === "on") {
  const body = document.body, stage = byId("stage");
  if (!stage) return GAP;
  // デバッグのミニゲーム試遊（dev/minigame-launcher.js）が開いている間は、外枠に写さず現行の画面をそのまま見せる。
  // 試遊の受け皿は #stage の中に出るため、タイトル等の場面判定が勝つと舞台が止まったまま受け皿が見えなくなる（#5371）。
  if (document.querySelector('[data-test="debug-minigame-host"]')) return NONE;
  const modal = byId("modal");
  const rect = stageParked() ? null : stage.getBoundingClientRect();
  if (rect && (!rect.width || !rect.height)) return GAP;
  if (vertical && stage.querySelector("dialog.judge-ballot[open]")) return { kind: "scene", name: "tournament" };
  // 東京の地図など最前面の dialog は親ごと縦で表示する。投票・結果の専用配置は維持する。
  if (!rect && topDialogOpen() && !stage.querySelector("dialog.review[open]")) return NONE;
  if (modal?.classList.contains("show")) {
    // 演出の層の操作する画面（心得の盤など）が上に出ていれば、そちらを現行の画面で見せる
    if (byId("fx")?.querySelector(FX_INTERACTIVE)) return NONE;
    if (vertical && modal.querySelector(":scope > .ts-splash") && !topDialogOpen()) return { kind: "scene", name: "tournamentResult" };
    const layer = topLayer(stage, rect, 0.5, 0.5, own);
    if (layer && !EXPECTED_LAYERS.dialog.includes(layer)) return NONE;
    if (vertical && modal.querySelector(':scope > .ts-contest-modal .ch4-standings') && !topDialogOpen()) {
      return { kind: "scene", name: "tournament" };
    }
    // 文と選択肢だけの小窓は、下画面の選択肢に（上画面はその場の絵のまま）
    if (modal.lastElementChild?.dataset.verticalActions === "dialog" || simpleDialog(modal)) return { kind: "scene", name: "menu", variant: "dialog" };
    const kind = sheetKind(modal);
    return kind ? { kind: "scene", name: "sheet", variant: kind } : NONE;
  }

  // 演出の層の、ボタンで閉じるだけの画面（LIME の初回の案内）はシートで写す
  const fxSheet = byId("fx")?.querySelector(":scope > .lime-coach");
  if ((fxSheet || limeCoachView()) && !byId("fx").querySelector(":scope > :is(.gboard, .reel-intro, .kuji-overlay)")) {
    return { kind: "scene", name: "sheet", variant: "coach" };
  }

  // 覆い: 演出の層に何か出ている・煙や暗転で覆っている
  const cover = vertical && portraitCover();
  if (cover) return { kind: "cover", pressable: cover.kind === "beat", base: true };
  const overlays = [...(byId("fx")?.children || [])].filter((node) => !node.matches(FX_HARMLESS));
  if (vertical) {
    const screen = byId("screen");
    const active = !body.classList.contains("in-vn") && overlays.every(node => node.matches(".ts-sting"));
    const table = screen?.querySelector(":scope > .result-table:not(.done)");
    const dialog = topDialogOpen();
    if ((!dialog && overlays.some(node => node.matches(".ts-splash"))) ||
        (active && table && (!dialog || table.querySelector("dialog.review[open]")))) {
      return { kind: "scene", name: "tournamentResult" };
    }
    const show = overlays.some(node => node.matches(".ts-eyecatch, .round-cut, .entrance, .standings.tournament-board, .sui-cut.ts-final"));
    const board = screen?.querySelector(":scope > :is(.count-screen.ts-count, .ch2-contest:has(> .ch2-contest-board)):not(.done)");
    const exhibition = screen?.querySelector(':scope > :is([data-test="ch5-second-cup"], [data-test="ch5-match"]:has(> .tournament-result-details)):not(.done)');
    if (!dialog && (show || (active && (board || exhibition)))) return { kind: "scene", name: "tournament" };
  }
  if (overlays.some((node) => node.matches(FX_INTERACTIVE) || node.querySelector(CONTROLS))) return NONE;
  const wipe = byId("wipe");
  if (overlays.length || (wipe && !own.includes(wipe) && (wipe.classList.contains("black") || wipe.classList.contains("cover")))) {
    const layer = topLayer(stage, rect, 0.5, 0.5, own);
    // base: 覆いの下が写せる場面（会話・地図・タイトル・ボタンの画面・空き）か。新版の縦持ちは、回転案内から外枠へ戻すかをこれで決める
    return { kind: "cover", pressable: !rect ? overlays.length > 0 : layer === "fx" || layer === "wipe" || layer === "unknown", base: knownBase() };
  }

  const vn = byId("vn"), screen = byId("screen");
  const inVn = body.classList.contains("in-vn"), vnOpen = body.classList.contains("vn-open");
  let scene = null, variant = "";
  if (inVn && vn?.classList.contains("active")) {
    if (vn.classList.contains("intro-morph-dialog-hidden")) return { kind: "cover", pressable: false };
    if (dialogueLog() || vn.querySelector(".vn-log.show")) {
      const layer = topLayer(stage, rect, 0.5, 0.5, own);
      return !layer || EXPECTED_LAYERS.log.includes(layer) ? { kind: "scene", name: "sheet", variant: "log" } : NONE;
    }
    for (const child of vn.children) if (!child.matches(VN_PARTS) && !(vertical && child.matches(".ts-live"))) return NONE;
    scene = "vn";
  } else if (inVn || vnOpen) {
    return GAP; // 会話の素材待ちの間
  } else {
    const live = screen?.querySelector(":scope > :not(.done)");
    // 縦専用タイトルには判定用の横メニューも、重なりを調べる横の描画面もない。
    if (vertical && body.dataset.screen === "title" && live?.hasAttribute("data-vertical-title")) {
      return { kind: "scene", name: "title" };
    }
    if (vertical && live?.verticalShop) return { kind: "scene", name: "sheet", variant: "shop" };
    if (vertical && live?.verticalActions) return { kind: "scene", name: "menu", variant: live.dataset.verticalActions === "sub" ? "" : live.dataset.verticalActions };
    // 縦だけの時の「続きを読み込めませんでした」は、元の部品が無いので中身（verticalEnd）から縦のシートに描く（#5702）
    if (vertical && live?.matches(".end-screen") && live.verticalEnd) return { kind: "scene", name: "sheet", variant: "end" };
    // 縦の地図はピンも案内もデータで受け取る。空の枠だけでも表示できる。
    if (!live || !live.childElementCount && !live.textContent.trim() && !live.hasAttribute("data-vertical-map")) return GAP;
    if (body.dataset.screen === "map" && live.matches(".map")) {
      // 案内の箱のボタン（駅の行き先・第2章の配達メモなど）は、一覧に写す（vertical/map.js）
      if (live.dataset.revealing === "true" || reelBusy(live, performance.now())) return NONE;
      if (!live.hasAttribute("data-vertical-map") && !live.querySelector(".map-pins > .spot-pin")) return NONE; // ピンの無い作りの地図は写さない
      scene = "map";
    } else if (body.dataset.screen === "title" && live.matches(".title") && live.querySelector(".title-menu")) {
      scene = "title";
    } else if (live.matches(".sub-menu") && live.querySelector(".sub-choices .big-choice")) {
      scene = "menu"; // tonari の行動選びなど、ボタンが並ぶだけの画面（daily/tonari.js の .sub-menu）
    } else if (simpleCard(live)) {
      scene = "menu"; variant = live.matches("main.ch2-stop") ? "stop" : "card";
    } else if (live.matches("main.ch2-error")) {
      // 章の読み込み失敗画面（chapters/ch2.js）。カードだけを写し替えると大きさ・位置が変わるので、
      // 元の 1280×720 の構図全体をそのまま縦で見せる（vertical.js の native 場面 chapterError）。
      scene = "chapterError";
    } else if (live.matches("section.shop-paper") && !live.querySelector(SHEET_BLOCKERS)) {
      scene = "sheet"; variant = "shop"; // 店（daily/shop.js の入口と1階の売り場）はシートで写す
    } else if (live.matches(".end-screen") && !live.querySelector(SHEET_BLOCKERS)) {
      scene = "sheet"; variant = "end"; // 章のクリア・続きを読めなかった時の画面（文とボタン。成長のグラフは絵で写す）
    }
  }
  // 作業台が最初の工程の素材を待つ間も縦の幕でつなぐ。
  if (!scene && screen?.querySelector(':scope > .bench[aria-busy="true"]:not(.done) .bench-panel:empty')) return GAP;
  if (!scene) return NONE;

  // 安全網: ステージの数点で一番上の要素を取り、その場面で想定する層でなければ未対応とする。
  const probe = variant === "shop" || variant === "end" ? "shop" : scene;
  if (rect) for (const [px, py] of PROBES[probe]) {
    const layer = topLayer(stage, rect, px, py, own);
    // 更新通知など、舞台の外にある要素がタイトルに重なっても縦のメニューを維持する。
    if (scene === "title" && layer === "outside") continue;
    if (layer && !EXPECTED_LAYERS[probe].includes(layer)) return NONE;
  }
  return { kind: "scene", name: scene, variant };
}
