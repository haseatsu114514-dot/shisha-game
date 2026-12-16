// 「てつこといっしょ」の専用テーマ「茶トラと段ボール」（#2717）の飾り。見た目は css/tetsuko-theme.css。
// 日常の紙×ラベンダーとは別の画面だと入った瞬間に分かるように、次の3つを足す（遊び・保存・確定には触らない）:
// - 全画面の外枠: 段ボールを切り抜いた窓から裏口をのぞく形（SVG。切り口の波の段も描く）
// - 題字と毛糸玉の札。路地に座るてつこは独立したボタン。
// - 入った時の演出: 閉じた箱のテープがはがれ、ふたが手前へ開き、真ん中の題が左上の札へ収まる（約1.2秒）
// 演出は操作を止めない（pointer-events なし・開いてすぐ触れる）。動きを減らす設定では演出を出さない。
// 基本画面は必要なUIだけ（ミニゲーム共通の方針）: 今日の様子は文で出さず、気分の小さなしるしだけ（文は「？」で読める）。
// DOM の部品は呼び出し側の el（core/util.js）で作る。top-level は DOM 非依存（Node のテストから import できる）。

import { PORTRAIT_WIDTH, drawWalk, walkCanvas } from "./tetsuko-walk.js";
import { hasUi, poseUrl } from "./tetsuko-art.js";

const W = 640, H = 1136;
/** 外枠の寸法（縦長の SVG 原寸）。窓は inset の位置で角を丸めて切り抜き、切り口の厚みの分だけ内側から裏口が見える。 */
export const FRAME = Object.freeze({ inset: 14, radius: 22, edge: 6 });
/** 演出の長さ。CSS の animation（1.2s）より少し長く、終わったら演出の層を外す。 */
export const INTRO_MS = 1400;
const INTRO_FALLBACK_MS = 4000;
const TAPE_SE_MS = 260;

// 角を丸めた長方形（inset i・半径 r）のパス
const rounded = (i, r) => `M${i + r} ${i}H${W - i - r}A${r} ${r} 0 0 1 ${W - i} ${i + r}V${H - i - r}A${r} ${r} 0 0 1 ${W - i - r} ${H - i}`
  + `H${i + r}A${r} ${r} 0 0 1 ${i} ${H - i - r}V${i + r}A${r} ${r} 0 0 1 ${i + r} ${i}Z`;

function frameSvg() {
  const { inset: i, radius: r, edge: e } = FRAME;
  const mid = i + e / 2;
  return `<svg class="tt-frame-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">`
    + `<defs><linearGradient id="tt-frame-kraft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dcab6d"/>`
    + `<stop offset=".55" stop-color="#c9955a"/><stop offset="1" stop-color="#b8824d"/></linearGradient>`
    + `<pattern id="tt-frame-fiber" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">`
    + `<path d="M0 4.5H9" stroke="#7a4c25" stroke-opacity=".13" stroke-width="1"/></pattern></defs>`
    // 段ボールの面（外の四角から、角を丸めた窓を抜く）
    + `<path fill-rule="evenodd" fill="url(#tt-frame-kraft)" d="M0 0H${W}V${H}H0Z${rounded(i, r)}"/>`
    + `<path fill-rule="evenodd" fill="url(#tt-frame-fiber)" d="M0 0H${W}V${H}H0Z${rounded(i, r)}"/>`
    + `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="#efcf98" stroke-opacity=".55" stroke-width="2"/>`
    // 切り口: 表と裏の紙（明るい線）と、間の波の段（点線）。いちばん内側に濃い線
    + `<path d="${rounded(mid, r - e / 2)}" fill="none" stroke="#ebca93" stroke-width="${e}"/>`
    + `<path d="${rounded(mid, r - e / 2)}" fill="none" stroke="#99672f" stroke-width="3.2" stroke-dasharray="2.4 2.2"/>`
    + `<path d="${rounded(i, r)}" fill="none" stroke="#7a4c25" stroke-width="1.5"/>`
    + `<path d="${rounded(i + e, r - e)}" fill="none" stroke="#4a2d17" stroke-width="2"/>`
    + `</svg>`;
}

/**
 * テーマの飾りを作る。返した nodes を画面（.tetsuko-time）の子に足し、attrs を画面の dataset に足す。
 * 画面を出した後に start(host)、閉じる時に stop() を呼ぶ。
 * @param {object} p
 * @param {Function} p.el core/util.js の el
 * @param {string} p.title 題（てつこといっしょ）
 * @param {string} p.roman 英字の題（TETSUKO TIME）
 * @param {boolean} [p.reduced] 動きを減らす設定（演出を出さない）
 * @param {object} [p.SE] 効果音（audio.js の SE。テープの音は pour。始まりの曲は画面の専用 BGM（段階と来客で替わる）に任せ、ジングルは重ねない）
 */
export function tetsukoTheme({ el, title, roman, reduced = false, SE = {} }) {
  // 題の札。ロゴの絵（tk_logo）が届いていれば、CSS が絵を出して字を見えなくする（字は残る）。
  // タイトルの札は、絵の時は読み上げで題を読む（role="img"）。ロゴは二重出現・重なりを防ぐため1つだけ置く。
  const logo = el("div.tt-logo", hasUi("tk_logo") ? { role: "img", "aria-label": title } : { "aria-hidden": "true" }, [
    el("i.tt-logo-ear.l"), el("i.tt-logo-ear.r"), el("i.tt-logo-paw"),
    el("b.tt-logo-title", { text: title }), el("small.tt-logo-roman", { text: roman }),
  ]);
  const frame = el("div.tt-frame", { "aria-hidden": "true", html: frameSvg() });
  const flapL = reduced ? null : el("i.tt-intro-flap.l");
  const intro = reduced ? null : el("div.tt-intro", { "aria-hidden": "true", dataset: { test: "tetsuko-intro" } }, [
    flapL, el("i.tt-intro-flap.r"), el("i.tt-intro-tape"),
  ]);
  let timers = [], host = null, ended = !intro, onIntroEnd;

  // 演出を外す（終わった時・閉じた時・LOAD で差し替わった時）。2回呼んでもよい。
  function end() {
    if (ended) return;
    ended = true;
    if (host) host.dataset.intro = "";
    intro?.remove();
    const callback = onIntroEnd;
    onIntroEnd = null;
    callback?.();
  }
  return {
    nodes: [logo, frame, intro].filter(Boolean),
    attrs: { intro: intro ? "1" : "" },
    start(screen, onComplete) {
      host = screen;
      if (ended) { onComplete?.(); return; }
      onIntroEnd = onComplete;
      // 箱の音は演出が実際に始まってから（幕の後ろで待たされた時に先に鳴らない）。
      flapL.addEventListener("animationstart", () => {
        timers.push(setTimeout(() => SE.pour?.(), TAPE_SE_MS), setTimeout(end, INTRO_MS));
      }, { once: true });
      flapL.addEventListener("animationend", end, { once: true });
      timers.push(setTimeout(end, INTRO_FALLBACK_MS));
    },
    stop() {
      timers.forEach(clearTimeout);
      timers = [];
      onIntroEnd = null;
      end();
    },
  };
}

// タイトルの散歩は訪問中の猫や抽選とは独立。呼ばれた時だけ鳴く。
export function titleCat({ el, portrait, reduced, meow }) {
  const image = (src, part) => el("img", { src, alt: "", draggable: "false", dataset: { part } });
  const poses = new Map();
  const face = image(portrait, "sit"), walk = walkCanvas(el);
  if (!reduced) for (const name of ["groom", "yawn"]) {
    const src = poseUrl(name);
    if (src) poses.set(name, image(src, name));
  }
  const ready = name => poses.get(name)?.naturalWidth > 0;
  const cat = el("button.tt-title-cat", {
    type: "button", "aria-label": "てつこを呼ぶ", dataset: { test: "tetsuko-title-cat", side: "center" },
    onclick(event) {
      const box = cat.getBoundingClientRect();
      const offset = event.clientX - box.left - box.width / 2;
      const left = event.detail && Math.abs(offset) > box.width * .12 ? offset < 0 : cat.dataset.side === "right";
      call(left ? .35 : .65);
    },
    onkeydown(event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      if (!event.repeat) call(event.key === "ArrowLeft" ? .35 : .65);
    },
  }, [el("span.tt-title-sit", [face]), walk, ...poses.values()]);

  let timer, frame, active = false, rest = "", x = .56, depth = 28;
  function wait(ms) {
    clearTimeout(timer);
    if (active && !document.hidden) timer = setTimeout(stroll, ms);
  }
  function halt() {
    cancelAnimationFrame(frame);
    delete cat.dataset.walking;
    walk.hidden = true;
  }
  function move(target, bottom, pause) {
    halt();
    delete cat.dataset.rest;
    const start = performance.now(), from = x, base = depth, dx = target - x;
    const duration = 460 + Math.abs(dx) * 3100;
    const distance = Math.abs(dx) * cat.parentElement.clientWidth * PORTRAIT_WIDTH / cat.offsetWidth;
    cat.dataset.side = dx < 0 ? "left" : "right";
    function step(now) {
      if (!cat.isConnected) { halt(); return; }
      const t = reduced || distance < 2 ? 1 : Math.max(0, Math.min(1, (now - start) / duration));
      const progress = t * .55 + t * t * (3 - 2 * t) * .45;
      x = from + dx * progress;
      depth = base + (bottom - base) * progress;
      cat.style.left = x * 100 + "%";
      cat.style.bottom = depth + "%";
      if (t < 1) {
        cat.toggleAttribute("data-walking", drawWalk(walk, face, distance, progress));
        frame = requestAnimationFrame(step);
      } else {
        halt();
        if (active && ready(rest)) cat.dataset.rest = rest;
        wait(pause);
      }
    }
    clearTimeout(timer);
    step(start);
  }
  function stroll() {
    if (!cat.isConnected || document.hidden) return;
    // 足が石段やメニューに掛からず、歩くしっぽも切れない石畳の範囲。
    const span = .095 + Math.random() * .205;
    const target = x < .5 ? Math.min(.65, x + span) : Math.max(.35, x - span);
    // ひとしきり毛づくろいやあくびをした次は、おすわりして待つ。
    rest = rest ? "" : Math.random() < .5 ? "groom" : "yawn";
    move(target, 27 + Math.random() * 2, rest ? 1650 : 1750 + Math.random() * 1650);
  }
  function call(x) {
    rest = "";
    move(Math.max(.35, Math.min(.65, x)), 28, 3600);
    meow();
  }
  const resume = () => wait(1850);
  return {
    node: cat, call,
    start() {
      if (reduced || active) return;
      active = true;
      document.addEventListener("visibilitychange", resume);
      resume();
    },
    stop() {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      halt();
      delete cat.dataset.rest;
    },
  };
}
