import { setResourceTimeout } from "../core/module-loading.js";
// 本編ではゲームごとのスタイルを元のカスケード位置で読み込む。
// 単体の試遊ページは HTML で同じスタイルを読み込み済み。
import { buildVersioned } from "../core/asset-version.js";
import { verticalPortraits } from "../core/portrait-resolver.js";

const pending = new WeakMap();
const portraitStyles = new Map();

function portraitStyle(name) {
  if (!portraitStyles.has(name)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    // 場面が切り替わるまでは、画像や共通背景にこのスタイルを掛けない。
    link.media = "not all";
    link.href = buildVersioned(new URL(`../../previews/portrait-stage/frame/${name}.css`, import.meta.url).href);
    const ready = new Promise(resolve => {
      link.onload = resolve;
      link.onerror = () => { portraitStyles.delete(name); link.remove(); resolve(); };
    });
    portraitStyles.set(name, { link, ready });
    document.head.append(link);
  }
  return portraitStyles.get(name);
}

export function preparePortraitMinigameStyles(name) {
  if (verticalPortraits()) return portraitStyle(name).ready;
}

// 単体の試遊から本編の機材選びやTRPGを読み込まずに、同じ縦配置を使う。
export function activatePortraitMinigameStyles(name, stage) {
  if (name !== "camel" && name !== "desert") return null;
  const { link, ready } = portraitStyle(name);
  link.media = "all";
  void ready.then(() => { if (link.isConnected && link.media === "all") window.dispatchEvent(new Event("resize")); });
  let resize;
  if (name === "camel") {
    resize = new ResizeObserver(() => {
      const height = stage.clientHeight;
      const z = Math.max(.92, Math.min(1.2, (height - 430) / 720));
      stage.style.setProperty("--z", String(z));
    });
    resize.observe(stage);
  }
  return () => {
    link.media = "not all";
    resize?.disconnect();
    stage.style.removeProperty("--z");
  };
}

// 挿入前の link を監視する。template を使わない Shadow DOM も同じ期限で待てるようにする。
export function waitForMinigameLinks(name, links, timeoutMs = 0) {
  let deadline;
  const loaded = Promise.all(links.map(link => new Promise((resolve, reject) => {
    link.onload = resolve;
    link.onerror = () => reject(new Error("ゲームのスタイルを読み込めませんでした: " + link.href));
  })));
  return timeoutMs ? Promise.race([loaded, new Promise((_, reject) => {
    deadline = setResourceTimeout(() => reject(new Error("ゲームのスタイルの読み込みがタイムアウトしました: " + name)), timeoutMs);
  })]).finally(() => clearTimeout(deadline)) : loaded;
}

export function withMinigameStyles(name, signal = null, start = () => {}, timeoutMs = 0) {
  // 一つの場面の上書きが共通CSSを挟む場合も、それぞれ元の位置に展開する。
  if (Array.isArray(name)) {
    const loading = name.map(part => withMinigameStyles(part, signal, undefined, timeoutMs)).filter(Boolean);
    return loading.length ? Promise.all(loading).then(() => start()) : start();
  }
  const template = globalThis.document?.getElementById?.("styles-" + name);
  if (!template || signal?.aborted) return start();
  let ready = pending.get(template);
  if (!ready) {
    const fragment = template.content.cloneNode(true);
    const links = [...fragment.querySelectorAll("link")];
    // 回線が切れたまま load/error が来なくても、次は失敗した template だけ張り直せるようにする。
    const request = waitForMinigameLinks(name, links, timeoutMs);
    ready = request.then(() => template.remove(), error => {
      for (const link of links) link.remove();
      pending.delete(template);
      throw error;
    });
    pending.set(template, ready);
    template.before(fragment);
  }
  if (!signal) return ready.then(start);
  // 読み込み中に離れたら、通信を共有する別の入口は待たせたまま、この呼び出しだけ中断結果を返す。
  let onAbort;
  const cancelled = new Promise(resolve => { onAbort = resolve; });
  signal.addEventListener("abort", onAbort, { once: true });
  return Promise.race([ready, cancelled])
    .finally(() => signal.removeEventListener("abort", onAbort))
    .then(start);
}
