// 横持ちの案内が出ている間、制作の時計・音・自動送り・ミニゲームを止める。
// 表示条件は css/rotate-guard.css にまとめ、起動中も同じ判定を使う。
import { buildVersioned } from "./asset-version.js";

const EVENT = "rotateguardchange";
const LANDSCAPE = "(orientation: landscape) and (any-pointer: coarse)";
let installed = false, guarded = false;

export function rotateHintVisible() {
  const hint = document.getElementById("rotate-hint");
  return !!hint && getComputedStyle(hint).display !== "none";
}

function notify(doc) {
  if (!doc?.documentElement) return;
  const data = doc.documentElement.dataset;
  if (guarded) data.rotateGuard = "true";
  else delete data.rotateGuard;
  doc.dispatchEvent(new Event(EVENT));
}

// 埋め込みのゲームは自分の枠の縦横比ではなく、親画面の向きに従う。
// 読み込み直後にも同期し、ゲーム側で元から inert にした枠は解除しない。
const heldFrames = new WeakSet();
function syncFrame(frame) {
  if (guarded) {
    if (frame === document.activeElement) frame.blur();
    if (!frame.inert) {
      heldFrames.add(frame);
      frame.inert = true;
    }
  } else if (heldFrames.delete(frame)) {
    frame.inert = false;
  }
  notify(frame.contentDocument);
}

export function syncRotateGuard() {
  const next = rotateHintVisible();
  if (next === guarded) return;
  guarded = next;
  notify(document);
  document.querySelectorAll("iframe").forEach(syncFrame);
}

export const rotateGuarded = () => document.documentElement?.dataset?.rotateGuard === "true";

// iframe の大きさは端末の向きと一致しない。本編から子の文書にも渡される回転案内の状態を使う。
export const isInterrupted = () => document.hidden || rotateGuarded();

export function watchGameVisibility(onChange, options) {
  document.addEventListener("visibilitychange", onChange, options);
  document.addEventListener(EVENT, onChange, options);
  return () => {
    document.removeEventListener("visibilitychange", onChange, options);
    document.removeEventListener(EVENT, onChange, options);
  };
}

export function installRotateGuard() {
  if (installed) return;
  installed = true;
  window.addEventListener("resize", syncRotateGuard);
  window.addEventListener("orientationchange", syncRotateGuard);
  window.visualViewport?.addEventListener("resize", syncRotateGuard);
  const landscape = window.matchMedia(LANDSCAPE);
  landscape.addEventListener?.("change", syncRotateGuard);
  const hint = document.getElementById("rotate-hint");
  // 通信失敗で「もう一度読み込む」が出たときなど、回転を伴わない表示切替にも追随する。
  if (hint && window.ResizeObserver) new ResizeObserver(syncRotateGuard).observe(hint);
  document.addEventListener("lookchange", syncRotateGuard);
  document.addEventListener("load", event => {
    if (guarded && event.target instanceof HTMLIFrameElement) syncFrame(event.target);
  }, true);
  // 回転前からフォーカス／ドラッグしていた部品と、背後の dialog にも入力を通さない。
  const blockInput = event => {
    // resize より先に CSS が変わった直後の入力も遮る。
    if (!guarded && !(landscape.matches && rotateHintVisible())) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ["keydown", "keyup", "keypress", "beforeinput", "click", "dblclick", "contextmenu", "wheel",
    "pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup", "touchstart", "touchmove", "touchend", "cancel"]) {
    window.addEventListener(type, blockInput, { capture: true, passive: false });
  }
  syncRotateGuard();
}

/** 本編とは別の CSS を使うミニゲームを、単独で開いたときの入口。 */
export function installStandaloneRotateGuard() {
  if (installed || !document.body || window.frameElement?.ownerDocument.getElementById("rotate-hint")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = buildVersioned(new URL("../../css/rotate-guard.css", import.meta.url).href);
  const hint = document.createElement("div");
  hint.id = "rotate-hint";
  hint.setAttribute("role", "status");
  hint.textContent = "縦向きにしてください";
  // CSS が届くまでは、縦持ちの起動を誤って一時停止にしない。
  hint.hidden = !window.matchMedia(LANDSCAPE).matches;
  link.onload = () => { hint.hidden = false; syncRotateGuard(); };
  document.head.append(link);
  document.body.append(hint);
  installRotateGuard();
}
