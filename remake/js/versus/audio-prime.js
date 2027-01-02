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
  let title = null; // { src, volume } タイトル曲。対戦側の読込を待たずに鳴らす
  let titleFade = 0;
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

  // タイトル曲を今の要素で鳴らす。自動再生が許される環境（再訪・PWA・デスクトップ等）では
  // 開いた瞬間に鳴り、ブロックされる環境では最初の操作で再試行する。要素は引き渡し後も
  // 同じ物を使うため、対戦側が読み込まれても曲は頭に戻らない（core/audio.js が引き継ぐ）。
  function attemptTitle(fromGesture = false) {
    if (released || !title || !(title.volume > 0)) return;
    if (document.hidden || document.documentElement?.dataset?.rotateGuard === "true") return;
    // データセーバーでは操作前の先読みをしない。最初の操作で取得を始める。
    if (!fromGesture && !unlocked && navigator.connection?.saveData) return;
    const el = ensureElement();
    if (!el) return;
    const currentSrc = el.getAttribute?.("src") ?? el.src ?? "";
    if (currentSrc !== title.src && !currentSrc.endsWith("/" + title.src.split("/").pop())) {
      el.playsInline = true;
      el.setAttribute?.("playsinline", "");
      el.preload = "auto";
      el.loop = true;
      el.muted = false;
      el.volume = 0;
      el.src = title.src;
    }
    if (!el.paused) return;
    const fade = ++titleFade;
    const from = el.volume;
    const t0 = performance.now();
    const step = () => {
      if (fade !== titleFade || released) return;
      const k = Math.min(1, (performance.now() - t0) / 1200);
      el.volume = Math.max(0, Math.min(1, from + (title.volume - from) * k));
      if (k < 1) requestAnimationFrame(step);
    };
    try {
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => { unlocked = true; step(); }, () => { /* 自動再生制限。次の操作で再試行 */ });
      } else {
        unlocked = true;
        step();
      }
    } catch { /* 制限環境では次の操作で再試行 */ }
  }

  const onTouchOrPointer = () => {
    if (released) return;
    unlocked = true;
    unlockContext();
    attemptTitle(true);
  };
  const onMediaGesture = () => {
    if (released) return;
    unlocked = true;
    unlockContext();
    // タイトル曲が入っている要素は primeElement が上書きしない。そのまま再生を再試行する。
    primeElement(ensureElement());
    attemptTitle(true);
  };
  // スクロールやホイールでも試す（解禁として認められない環境では何も起きないだけ）。
  const onAnyInput = () => attemptTitle(true);
  const onVisibility = () => {
    if (released || !title) return;
    if (document.hidden || document.documentElement?.dataset?.rotateGuard === "true") {
      titleFade++;
      element?.pause?.();
    } else attemptTitle();
  };

  for (const type of ["touchstart", "pointerdown"]) {
    addEventListener(type, onTouchOrPointer, { capture: true, passive: true });
  }
  for (const type of ["touchend", "click", "keydown"]) {
    addEventListener(type, onMediaGesture, { capture: true, passive: true });
  }
  for (const type of ["wheel", "touchmove", "scroll"]) {
    addEventListener(type, onAnyInput, { capture: true, passive: true });
  }
  document.addEventListener?.("visibilitychange", onVisibility);
  document.addEventListener?.("rotateguardchange", onVisibility);

  return {
    /** タイトル画面を開いた時点で再生を試みる。volume は音楽設定（なし=0 なら鳴らさない）。 */
    playTitle(src, volume) {
      if (released) return;
      title = { src, volume };
      if (!(volume > 0)) {
        titleFade++;
        element?.pause?.();
        return;
      }
      attemptTitle();
    },
    /** game.init 時に呼び出し、事前解禁したリソースを引き渡して早期リスナを外す。 */
    handoff() {
      if (!released) {
        released = true;
        titleFade++;
        for (const type of ["touchstart", "pointerdown"]) removeEventListener(type, onTouchOrPointer, { capture: true });
        for (const type of ["touchend", "click", "keydown"]) removeEventListener(type, onMediaGesture, { capture: true });
        for (const type of ["wheel", "touchmove", "scroll"]) removeEventListener(type, onAnyInput, { capture: true });
        document.removeEventListener?.("visibilitychange", onVisibility);
        document.removeEventListener?.("rotateguardchange", onVisibility);
      }
      return { context, element: ensureElement(), unlocked, primeElement };
    },
  };
}
