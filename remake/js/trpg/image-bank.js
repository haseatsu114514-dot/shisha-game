import { el } from "../core/util.js";

/** 卓の素材の絵（trpg-theme.css の --tt-*）。CSS の背景は画面が出てから読み始めるので、本棚と卓が先に読んでおく。 */
export const TABLE_ART = ["ui/trpg/deep-teal-felt", "ui/home-lab/desk", "ui/trpg/slip-cream", "ui/home-lab/plate-kraft", "ui/dj/flame"]
  .map(name => new URL(`../../img/${name}.webp`, import.meta.url).href);

/**
 * 卓と本棚の絵の置き場。出番より先に裏で読み込み、届いた絵を閉じるまで手元に残す。
 * 届いた絵は切り替えた瞬間に描き（decoding: sync）、まだの絵は枠だけを先に見せずに、届いてから出す。
 */
export function createImageBank({ lanes = 3, saveData = () => globalThis.navigator?.connection?.saveData === true } = {}) {
  const held = new Map(); // url -> { image, done, loaded, decoded, drop }
  const wanted = new WeakMap(); // img 要素 -> 次に出したい絵
  let waiting = [], active = 0, closed = false;

  const ready = url => !!held.get(url)?.done;

  function hold(url) {
    let entry = held.get(url);
    if (entry) return entry;
    const image = new Image();
    entry = { image, done: false };
    held.set(url, entry);
    entry.loaded = new Promise(resolve => {
      image.onload = () => { entry.done = true; resolve(true); };
      // 途中でやめた絵は load も error も来ない。順番待ち（pump）が止まらないよう、やめる時もここを通す。
      entry.drop = () => { entry.done = false; if (held.get(url) === entry) held.delete(url); resolve(false); };
      image.onerror = entry.drop;
    });
    image.decoding = "async";
    image.fetchPriority = "low";
    image.src = url;
    return entry;
  }
  /** すぐ読み始め、描ける状態まで用意する。届いたら true、読めなければ false（次に頼まれた時に読み直す）。 */
  function load(url) {
    if (!url || closed || typeof Image !== "function") return Promise.resolve(false);
    const entry = hold(url);
    return entry.decoded ||= Promise.resolve(entry.image.decode?.()).then(() => { entry.done = true; return true; }, () => {
      entry.drop();
      return false;
    });
  }
  function pump() {
    while (active < lanes && waiting.length) {
      const url = waiting.shift();
      if (held.has(url)) continue;
      active++;
      hold(url).loaded.then(() => { active--; pump(); });
    }
  }
  /** 出番の順に、裏で少しずつ読む（展開は出番の直前まで待つ）。通信量を抑える設定の時は読まない。 */
  function warm(urls) {
    if (closed || saveData() || typeof Image !== "function") return;
    waiting.push(...urls.filter(url => url && !held.has(url)));
    pump();
  }

  /** 新しい絵の要素。まだ届いていない絵は data-arriving の間だけ隠す（CSS）。 */
  function picture(attrs, spec = "img") {
    const url = attrs.src, image = el(spec, { decoding: ready(url) ? "sync" : "async", ...attrs });
    if (ready(url) || typeof Image !== "function") return image;
    image.dataset.arriving = "true";
    const show = () => { delete image.dataset.arriving; };
    // 読みかけの絵はその到着を待つ。まだ頼んでいない絵は要素そのものが読み、届いたら手元にも残す（二度は読まない）。
    if (held.has(url)) load(url).then(show);
    else {
      image.addEventListener("load", () => load(url).then(show), { once: true });
      image.addEventListener("error", show, { once: true });
    }
    return image;
  }
  /** 表示中の要素の絵を替える。届くまでは今の絵のままにして、空白を挟まない。読めなければ今の絵を残し、次に頼まれた時に読み直す。 */
  function swap(image, url, apply = () => {}) {
    const change = () => {
      wanted.delete(image);
      image.setAttribute("decoding", ready(url) ? "sync" : "async");
      image.setAttribute("src", url);
      apply();
    };
    if (wanted.get(image) === url) return;
    if (!wanted.has(image) && image.getAttribute("src") === url) { apply(); return; }
    if (ready(url) || typeof Image !== "function") { change(); return; }
    wanted.set(image, url);
    load(url).then(arrived => {
      if (wanted.get(image) !== url) return;
      if (arrived) change(); else wanted.delete(image);
    });
  }
  /** 卓を片付けた時: 読みかけと順番待ちだけをやめる。届いた絵は残す。 */
  function rest() {
    waiting = [];
    for (const entry of [...held.values()]) if (!entry.done) { entry.image.removeAttribute?.("src"); entry.drop(); }
  }
  function close() {
    closed = true; waiting = [];
    for (const { image } of held.values()) image.removeAttribute?.("src");
    held.clear();
  }
  return { ready, load, warm, picture, swap, rest, close };
}
