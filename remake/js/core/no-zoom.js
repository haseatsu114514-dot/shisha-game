// ダブルタップとピンチによるブラウザ標準のページ拡大を止める（#2826・#5383）。
// オーナー決定（2026-12-14）: 漫画ビューアを含め例外は設けず、画面全体でブラウザ標準のピンチズームを止める。
// touch-action だけでは iOS Safari にダブルタップ拡大やピンチ拡大が残るため、
// 「連続タップの2回目」と WebKit の gesturestart / gesturechange を JS で止める（縦スクロール・1回のタップは触らない）。
// 入れるのは iOS / iPadOS の WebKit だけ（#2852 の double-tap-guard と同じ線引き）。
// Android の Chrome などは touch-action: manipulation でダブルタップ拡大が止まるので割り込まない。
// 全環境で touchend に割り込むと、本物の click が自前の click（isTrusted=false）に置き換わり、
// LIME のタッチ入力のような速い連打の素通しが壊れる。検査では { force: true } で判定だけを確かめる。
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 40;
const NATIVE_INPUT = "input, textarea, select, [contenteditable=''], [contenteditable='true']";
const installedDocs = new WeakSet();

export function needsNoZoom(win) {
  return Boolean(win && "ongesturestart" in win && (win.navigator?.maxTouchPoints || 0) > 0);
}

export function installNoZoom(doc = document, { force = false, signal } = {}) {
  const win = doc.defaultView;
  if (signal?.aborted) return false;
  if (win ? win.__suienNoZoom : installedDocs.has(doc)) return false;
  if (!force && !needsNoZoom(win)) return false;
  if (win) win.__suienNoZoom = true;
  else installedDocs.add(doc);
  const options = signal ? { passive: false, signal } : { passive: false };
  const gestureOptions = signal ? { passive: false, capture: true, signal } : { passive: false, capture: true };
  if (signal) {
    signal.addEventListener("abort", () => {
      if (win) delete win.__suienNoZoom;
      else installedDocs.delete(doc);
    }, { once: true });
  }
  let last = null;
  // 2回目の touchend を止めると合成 click も消えるため、連打入力を落とさないよう click だけ自前で送り直す。
  doc.addEventListener("touchend", event => {
    const touch = event.changedTouches?.[0];
    if (!touch || event.touches.length || event.target?.closest?.(NATIVE_INPUT)) return;
    const now = event.timeStamp;
    const near = last && now - last.time < DOUBLE_TAP_MS
      && Math.hypot(touch.clientX - last.x, touch.clientY - last.y) < DOUBLE_TAP_PX;
    last = near ? null : { time: now, x: touch.clientX, y: touch.clientY };
    if (!near || !event.cancelable) return;
    event.preventDefault();
    const target = doc.elementFromPoint(touch.clientX, touch.clientY) || event.target;
    target.dispatchEvent(new MouseEvent("click", {
      bubbles: true, cancelable: true, view: doc.defaultView, detail: 1,
      clientX: touch.clientX, clientY: touch.clientY, screenX: touch.screenX, screenY: touch.screenY,
    }));
  }, options);
  doc.addEventListener("dblclick", event => {
    if (!event.target?.closest?.(NATIVE_INPUT)) event.preventDefault();
  }, options);
  // iOS / iPadOS Safari のネイティブピンチズームを画面全体で止める（#5383）。
  // Pointer / Touch イベント自体は止めないため、盤やプリクラの自前操作には干渉しない。
  const preventPinch = event => {
    last = null;
    if (event.cancelable !== false) event.preventDefault();
  };
  for (const type of ["gesturestart", "gesturechange"]) {
    doc.addEventListener(type, preventPinch, gestureOptions);
  }
  return true;
}
