// 大会と店内の対戦。縦画面の枠・顔の位置・ボタン位置を共用する。
import { el } from "../core/util.js";
import { faceFrame } from "../core/data.js";
import { createTournamentAudio } from "./tournament-audio.js";

const artists = { uezono: "maezono", dr_charcoal: "dr_kemuri", sensu: "sui" };
export const names = {
  hajime: "はじめ", naru: "なる", adam: "アダム", minto: "みんと",
  uezono: "上園", dr_charcoal: "チャコール博士", sensu: "千須",
};
export const showArt = file => "img/ui/tournament-show/" + file;
export const img = (src, alt = "") => el("img", { src, alt, draggable: "false" });
export function face(id) {
  return img("img/ui/face_icons/new/face_" + (artists[id] || id) + ".webp");
}

export function portrait(id, expression = "normal") {
  const { eye: [x, y], unit } = faceFrame(id, "new");
  const who = artists[id] || id;
  const folder = id === "hajime" ? "" : "handdrawn/";
  const src = "img/sprites/character_variants/new/" + folder + who + "/chr_" + who + "_" + expression + ".webp";
  return el("div.ac-person", { style: { "--ratio": 896 / unit, "--x": -100 * x / 896 + "%", "--y": -100 * y / 1200 + "%" } }, [img(src, names[id])]);
}

export function shine() {
  return el("div.ac-glints", { "aria-hidden": "true" }, Array.from({ length: 14 }, (_, i) =>
    el("i", { style: { left: (i * 37 + 5) % 99 + "%", top: (i * 19 + 7) % 92 + "%", animationDelay: (-i * .53) + "s" } })));
}

// 開票音と合わせて数値をめくる。離脱・早送りでは、取り外した要素に次のフレームを予約しない。
export function countUp(stage, node, points, start = 0, digits = 0) {
  if (stage.reduced || start === points) return;
  const end = performance.now() + 440;
  const frame = () => {
    if (!node.isConnected) return;
    const t = Math.max(0, Math.min(1, (end - performance.now()) / 440));
    const label = (points + (start - points) * t ** 3).toFixed(digits);
    if (node.textContent !== label) node.textContent = label;
    if (t > 0) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function button(label, onClick, cls = "ac-next") {
  return el("button." + cls, { type: "button", onclick: onClick }, label);
}

export function link(label, params, cls = "ac-next") {
  return el("a." + cls, { href: "astra.html" + params }, label);
}

export function arena(kind) {
  const root = el("main.ac-stage", { dataset: { kind }, tabindex: "-1" });
  const sound = createTournamentAudio();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tasks = new Set();
  const cancel = () => { for (const id of tasks) clearTimeout(id); tasks.clear(); };
  const leave = () => { cancel(); sound.stop(); };
  function close() {
    window.removeEventListener("pagehide", leave);
    leave();
    root.remove();
  }
  function after(delay, fn) {
    const id = setTimeout(() => {
      tasks.delete(id);
      if (root.isConnected) fn();
    }, reduced ? 0 : delay);
    tasks.add(id);
  }
  function show(scene, ...nodes) {
    cancel();
    root.dataset.scene = scene;
    root.replaceChildren(...nodes);
    if (!root.isConnected) document.body.append(root);
    root.focus({ preventScroll: true });
  }
  window.addEventListener("pagehide", leave);
  return { root, sound, show, close, after, reduced };
}
