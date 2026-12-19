// 動的 import など、画面が無反応になりがちな待ちのための軽量ロード表示の土台。
// 既存の .vn-loading と同じ「500ms超で文言、完了/失敗で除去」パターンだけを、
// DOM に依存しない形で共有する。show / hide を注入するのでNodeで単体テストできる。

// 通信はデバッグの倍速にならない。time-warp.js が setTimeout を倍速版へ差し替えている間だけ、
// 差し替え前の時計を読み込みの期限に使う。通常時やテストの仮想時計では現在の setTimeout を使う。
let warpedSetTimeout = null;
let unwarpedSetTimeout = null;
export function registerTimeWarpTimeout(warped, original) {
  warpedSetTimeout = typeof warped === "function" && typeof original === "function" ? warped : null;
  unwarpedSetTimeout = warpedSetTimeout ? original : null;
}
export function setResourceTimeout(fn, ms, ...args) {
  if (warpedSetTimeout && globalThis.setTimeout === warpedSetTimeout) {
    return unwarpedSetTimeout(fn, ms, ...args);
  }
  return globalThis.setTimeout(fn, ms, ...args);
}

export const LOADING_NOTICE_DELAY_MS = 500;

/**
 * task を待つ間、delayMs を超えて未完了なら onShow() を一度だけ呼ぶ。
 * 解決・失敗のどちらでも、表示していれば onHide({ failed }) を呼んで必ず片付ける。
 * onHide が Promise を返したら、それを待ってから返す。
 * task の結果を返し、失敗はそのまま投げ直す（呼び出し側が復帰導線を出す）。
 * 速い読み込みではスピナーを一瞬も出さない（固定待ちは足さない）。
 */
export async function withLoadingNotice(task, { delayMs = LOADING_NOTICE_DELAY_MS, onShow, onHide } = {}) {
  let shown = false, failed = false;
  const timer = setTimeout(() => { shown = true; onShow?.(); }, delayMs);
  try {
    return await task;
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    clearTimeout(timer);
    if (shown) await onHide?.({ failed });
  }
}

/**
 * loader を同時に1回しか走らせない（連打・二重読込の防止）。
 * 実行中の再呼び出しは loader を呼ばず undefined を返し、
 * 終われば（成功・失敗とも）また呼べるので、そのまま再試行に使える。
 */
export function singleFlight(loader) {
  let running = false;
  return async (...args) => {
    if (running) return undefined;
    running = true;
    try {
      return await loader(...args);
    } finally {
      running = false;
    }
  };
}
