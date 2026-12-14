import { el } from "./util.js";
import { LOADING_FLAVORS } from "./loading-flavors.js";

// ゲーム側の乱数・セーブ・漫画の読了記録を使わず、一巡するまで同じ箱を出さない。
let remaining = [], previous;
function pickFlavor(bootId) {
  if (!remaining.length) remaining = [...LOADING_FLAVORS];
  const choices = remaining.filter(item => item !== previous);
  const index = crypto.getRandomValues(new Uint32Array(1))[0] % choices.length;
  const item = LOADING_FLAVORS.find(item => item.id === bootId) || choices[index] || remaining[0];
  remaining = remaining.filter(candidate => candidate !== item);
  previous = item;
  return item;
}

// 起動中の #boot と本編で同じ組版を使う。通信中も解説を読めるよう、画像の領域は先に確保する。
export function showFlavor(gate, bootId) {
  const item = pickFlavor(bootId);
  const card = gate.querySelector(".loading-card");
  card.dataset.flavor = item.id;
  const image = el("img.loading-flavor-art", { alt: "", decoding: "async", fetchpriority: "high" });
  image.onerror = () => { image.hidden = true; };
  // 店頭と同じ512pxタイルの実測範囲を使い、背の低い缶や袋も飾り罫の中心に置く。
  const [, top, width, height] = item.box;
  const scale = Math.min(352 / width, 408 / height);
  image.style.transform = `scale(${scale}) translateY(${(256 - top - height / 2) / 512 * 100}%)`;
  image.src = item.src;
  const number = String(LOADING_FLAVORS.indexOf(item) + 1).padStart(2, "0");
  card.replaceChildren(
    el("div.loading-flavor-index", { text: `FLAVOR  NOTE   /   ${number}` }),
    el("div.loading-flavor-display", [image]),
    el("p.loading-flavor-maker", { text: item.maker }),
    el("h2.loading-flavor-name", { text: item.name }),
    el("div.loading-flavor-rule", { "aria-hidden": "true" }),
    el("p.loading-flavor-lead", { text: item.lead }),
    el("p.loading-flavor-note", { text: item.note }),
  );
}

export function setupFlavorGate(gate) {
  gate.classList.add("is-flavor");
  const gauge = gate.querySelector(".loading-gauge");
  gauge.append(el("div.loading-tongs", [el("div.loading-coal")]));
  const fire = el("div.loading-fire");
  gauge.before(fire);
  fire.append(gate.querySelector(".loading-status"), gauge);
  gate.querySelector(".loading-proceed").after(el("p.loading-countdown", { "aria-hidden": "true" }));
}
