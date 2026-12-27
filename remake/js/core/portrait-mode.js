// 本編は古い URL から開いても縦専用。横の部品を使えるのは回帰テスト用のサーバーだけ。
// テスト側でも verticalOnly=1 なら本編と同じ経路を通す。
export function usePortraitRenderer() {
  return globalThis.navigator?.webdriver !== true || !document.documentElement.hasAttribute("data-source-stage-fixture")
    || new URLSearchParams(location.search).get("verticalOnly") === "1";
}

// 縦の外枠が描画を担当する間、ゲーム側の層は状態・操作の受け渡し専用。
// 舞台自体を縦に組む画面（大会・機材選び等）と外部ゲームには適用しない。
export const portraitOnly = () => typeof document !== "undefined" &&
  document.documentElement?.dataset?.vtOnly === "on";

export function stageParked() {
  if (!portraitOnly()) return false;
  const { vt, vtShell } = document.documentElement.dataset;
  return !vt || vtShell === "on";
}

// 描画しない層では getClientRects は常に空。hidden と個々の表示条件を読む。
export function sourceVisible(node) {
  if (!node) return false;
  if (!stageParked() || !node.closest("#stage")) return node.getClientRects().length > 0;
  if (!node.isConnected || node.closest("[hidden]")) return false;
  for (let at = node; at && at.id !== "stage"; at = at.parentElement) {
    if (getComputedStyle(at).display === "none") return false;
  }
  return true;
}

// 地図の看板や商品画像は CSS で指定した原寸で切り抜く。
// 計測用の隠し置き場（#vt-measure）は描画しないが、本文幅は実寸で読む。
export function sourceSize(node) {
  if (!stageParked() || node.closest?.("#vt-measure")) return { w: node.offsetWidth, h: node.offsetHeight };
  const style = getComputedStyle(node);
  return { w: Math.round(parseFloat(style.width)) || 0, h: Math.round(parseFloat(style.height)) || 0 };
}

// 本文幅を DOM の実寸で読む小窓。横の舞台（display:none）の中では clientWidth が 0 になる。
const MEASURE_ROOT = ".status-modal, .st-people, .pp-row, .recipe-detail, .recipe-detail-text";

// 縦の外枠が描画を担当する間、#viewport は display:none で横の舞台を止める。
// STATUS の人間関係やレシピ詳細だけを舞台の外へ出し、見えないまま幅を持たせる。
export function syncMeasurePark() {
  const modal = document.getElementById("modal");
  const stage = document.getElementById("stage");
  if (!modal || !stage) return;
  const park = portraitOnly() && stageParked() && document.documentElement.dataset.vtShell === "on"
    && modal.classList.contains("show") && !!modal.querySelector(MEASURE_ROOT);
  if (park) {
    let host = document.getElementById("vt-measure");
    if (!host) {
      host = document.createElement("div");
      host.id = "vt-measure";
      host.setAttribute("aria-hidden", "true");
      host.inert = true;
      document.body.append(host);
    }
    if (modal.parentElement !== host) host.append(modal);
    return;
  }
  if (modal.parentElement !== stage) stage.append(modal);
  document.getElementById("vt-measure")?.remove();
}

// 地図のピンと案内（駅の選択肢・配達メモ・解禁の一言）は、画面の所有者と一緒に破棄する。
const destinations = new WeakMap();
export function bindDestinations(owner, pins, panel) {
  destinations.set(owner, { pins, panel });
  owner.dataset.verticalMap = "";
}
export const mapDestinations = owner => destinations.get(owner)?.pins;
export const mapPanel = owner => destinations.get(owner)?.panel;

// 確かめの小窓（core/ui.js の modal）の本文のうち、縦の選択肢の画面に縮めず、シート（looks/vertical/sheet.js）で出す部品。
// 読み物（規則の紙・一覧・表・見出しのある文）・入力欄・ボタン・絵。これが無い小窓は、問いの文と返事の札だけで写す（looks/vertical/detect.js）。
// 店の商品の絵（.shop-product-art）は背景の絵で描く物（ハガルなど）もあるので、img が無くても絵として数える（#4801: 説明が絵なしの選択肢の画面になっていた）
// くじの案内（.kuji-detail）は look-vertical-kuji.css 用の読み物なので、選択肢の画面に縮めず縦の店シートで出す（#5471）。
export const RICH_DIALOG_BODY = "button, input, select, textarea, canvas, img, svg, video, iframe, [contenteditable], article, section, ul, ol, table, h1, h2, h3, h4, h5, h6, .shop-product-art, .kuji-detail";
