// 縦の舞台は一つだけ。工程を離れたら入力、音、描画をまとめて解除する。
import { el } from "../core/util.js";
import { config } from "../core/state.js";
import { SE, applyVolumes, unlockAudio, duckBgm } from "../core/audio.js";

const scene = document.querySelector("#scene");
const sheet = document.querySelector("dialog");
let controller, pauseClock, resumeClock;

export function sound(id) {
  ({ tap: SE.click, ok: SE.select, good: SE.twinkle, bad: SE.error })[id]?.();
}

export function soundSwitch() {
  const button = el("button.audio-switch", { "aria-label": "音の切替" });
  function sync() {
    button.setAttribute("aria-pressed", String(!config.mute));
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 32 32" stroke="currentColor" stroke-width="2" fill="none">
      <path d="M4 13h5l7-6v18l-7-6H4Z"/>${config.mute ? '<path d="m20 13 7 7m-7 0 7-7"/>' : '<path d="M20 11q5 5 0 10m4-14q9 9 0 18"/>'}</svg>`;
  }
  button.onclick = () => { config.mute = !config.mute; applyVolumes(); sound("tap"); sync(); };
  sync();
  return button;
}

export function initAudio() {
  for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => unlockAudio({ warm:false }));
  config.bgmVolume = .25;
}

export function modal(title, ...children) {
  if (!sheet.open) {
    pauseClock?.();
    scene.inert = true;
    duckBgm(.35);
    sheet.replaceChildren(el("h2#caption", title), ...children);
    sheet.showModal();
  }
}

export function closeModal() {
  sheet.close();
  scene.inert = false;
  resumeClock?.();
  duckBgm(1);
}
sheet.addEventListener("cancel", event => { event.preventDefault(); closeModal(); });

export function mount(id, header) {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const root = el("section.playfield");
  scene.dataset.step = id;
  scene.replaceChildren(...(header ? [header] : []), root);
  let frozen = null, start = performance.now(), last = 0, raf, tick;
  const now = () => ((frozen ?? performance.now()) - start) / 1000;
  function frame(paint) {
    tick = () => {
      if (signal.aborted) return;
      const t = now();
      paint(Math.min(.066, t - last), t);
      last = t;
      if (!signal.aborted && frozen === null) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  signal.addEventListener("abort", () => cancelAnimationFrame(raf));
  pauseClock = () => {
    frozen = performance.now();
    cancelAnimationFrame(raf);
    root.inert = true;
    root.dispatchEvent(new Event("pause"));
  };
  resumeClock = () => {
    start += performance.now() - frozen;
    frozen = null;
    root.inert = false;
    if (tick) raf = requestAnimationFrame(tick);
  };
  return { root, signal, now, sound, frame };
}

export function installPause(openMenu) {
  const pause = () => {
    if (!sheet.open && scene.querySelector(".pause")) openMenu();
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("keydown", e => {
    if (e.code === "Escape" && !sheet.open) { e.preventDefault(); pause(); }
  });
}

// 装飾は同じ極座標で描く。目盛りをDOMで1本ずつ動かさない。
export function dial() {
  const circle = el("div.dial", { "aria-hidden": "true" });
  circle.innerHTML = `<svg viewBox="-160 -160 320 320" fill="none" stroke="currentColor">
    <circle r="150" stroke-width=".7"/><circle r="142" stroke-width="5" stroke-dasharray=".85 6.12"/>
    <circle r="130" stroke-width=".55"/><circle r="115" stroke-dasharray="2 8" opacity=".5"/>
    ${Array.from({length:12}, (_, i) => `<g transform="rotate(${i*30})"><path d="M0 -157 3 -150 0 -143 -3 -150Z" fill="currentColor"/><path d="M0 -139V-124"/></g>`).join("")}
    <path d="M-150 0H150 M0 -150V150" stroke-width=".5" opacity=".5"/></svg>`;
  return circle;
}
