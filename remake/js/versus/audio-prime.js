// 水煙VSの iOS Safari 向け音声解禁ヘルパ（entry.js / bgm.js 共用・依存ゼロ）。
// 本番バンドルでは entry.js と bundle/versus.js が別ファイルになるため、モジュール状態は持たない。

let cachedSilentWav = null;

/** 44.1kHz 16-bit モノラル無音 WAV（約23ms）の data URI。muted=false で鳴らして要素の自動再生制限を解く。 */
export function silentWavUri() {
  if (cachedSilentWav) return cachedSilentWav;
  const samples = 1024;
  const bytes = samples * 2;
  const buf = new ArrayBuffer(44 + bytes);
  const view = new DataView(buf);
  const str = (at, s) => { for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i)); };
  str(0, "RIFF"); view.setUint32(4, 36 + bytes, true); str(8, "WAVE");
  str(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 44100, true); view.setUint32(28, 44100 * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, "data"); view.setUint32(40, bytes, true);
  const arr = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  cachedSilentWav = "data:audio/wav;base64," + btoa(bin);
  return cachedSilentWav;
}

/** ユーザージェスチャ内で AudioContext を同期的に resume し、1サンプル無音で WebAudio 出力を解禁する。 */
export function primeAudioContext(ctx) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended" || ctx.state === "interrupted") {
      if (typeof ctx.createBuffer === "function" && typeof ctx.createBufferSource === "function") {
        const source = ctx.createBufferSource();
        source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
        source.connect(ctx.destination);
        source.start(0);
      }
      ctx.resume?.().catch?.(() => {});
    }
  } catch { /* 制限環境では無視 */ }
}

/**
 * ユーザージェスチャ内で HTMLAudioElement を無音 WAV で1回鳴らし、iOS Safari の要素ごとの再生制限を解く。
 * すでに実曲の src が入っている要素は上書きしない。
 */
export function createElementPrimer() {
  let primed = false;
  return function primeElement(el) {
    if (!el || primed) return false;
    const uri = silentWavUri();
    const currentSrc = el.getAttribute?.("src") ?? el.src ?? "";
    if (currentSrc && currentSrc !== uri) return false;
    if (currentSrc !== uri) {
      el.playsInline = true;
      el.setAttribute?.("playsinline", "");
      el.preload = "auto";
      el.loop = false;
      el.muted = false;
      el.volume = 1;
      el.src = uri;
    } else if (!el.paused) {
      return true;
    }
    try {
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          primed = true;
          if ((el.getAttribute?.("src") ?? el.src) === uri) el.pause();
        }, () => { /* ジェスチャとして認められなかった場合は次回再試行 */ });
      } else {
        primed = true;
      }
      return true;
    } catch {
      return false;
    }
  };
}

/**
 * game.js / versus.js の読込完了前（タイトル画面の最初のタップ等）から
 * AudioContext と BGM 用 Audio 要素をジェスチャ内で同期解禁し、準備完了後に引き渡す。
 */
export function createEarlyAudioUnlock() {
  let context = null;
  let element = null;
  let unlocked = false;
  let released = false;
  const primeElement = createElementPrimer();

  function ensureElement() {
    if (!element && typeof Audio === "function") {
      element = new Audio();
      element.playsInline = true;
      element.setAttribute?.("playsinline", "");
      element.preload = "auto";
    }
    return element;
  }

  function unlockContext() {
    if (!context) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) try { context = new AC(); } catch { /* AudioContext 非対応 */ }
    }
    primeAudioContext(context);
  }

  const onTouchOrPointer = () => {
    if (released) return;
    unlocked = true;
    unlockContext();
  };
  const onMediaGesture = () => {
    if (released) return;
    unlocked = true;
    unlockContext();
    primeElement(ensureElement());
  };

  for (const type of ["touchstart", "pointerdown"]) {
    addEventListener(type, onTouchOrPointer, { capture: true, passive: true });
  }
  for (const type of ["touchend", "click", "keydown"]) {
    addEventListener(type, onMediaGesture, { capture: true, passive: true });
  }

  return {
    /** game.init 時に呼び出し、事前解禁したリソースを引き渡して早期リスナを外す。 */
    handoff() {
      if (!released) {
        released = true;
        for (const type of ["touchstart", "pointerdown"]) removeEventListener(type, onTouchOrPointer, { capture: true });
        for (const type of ["touchend", "click", "keydown"]) removeEventListener(type, onMediaGesture, { capture: true });
      }
      return { context, element: ensureElement(), unlocked, primeElement };
    },
  };
}
