// ゲームのデータやセーブを待たず、起動直後から本編と同じ一品を出す。
import { LOADING_FLAVORS } from "./loading-flavors.js";
import { imgFileUrl } from "./img-file.js";
import { prepareImage } from "./loading-prefetch.js";
import { el } from "./util.js";

const SHOWN = "suien_remake_loading_flavors_shown";
let sessionHistory, nextFlavor;
function history() {
  if (sessionHistory) return sessionHistory;
  try {
    const ids = JSON.parse(localStorage.getItem(SHOWN));
    if (Array.isArray(ids)) return ids.filter(id => typeof id === "string");
  } catch { /* 保存できないときは、この起動中だけで一巡する。 */ }
  return [];
}

export function recordFlavor({ id }) {
  const ids = history();
  if (ids.at(-1) === id) return;
  sessionHistory = [...ids.filter(old => old !== id), id].slice(-LOADING_FLAVORS.length);
  try { localStorage.setItem(SHOWN, JSON.stringify(sessionHistory)); sessionHistory = null; } catch { /* 記録は任意 */ }
}

export function selectFlavor(flavors = LOADING_FLAVORS) {
  if (flavors.length < 2) return flavors[0];
  const ids = history();
  const unseen = flavors.filter(item => !ids.includes(item.id));
  // 一巡したら最後に見てから最も間の空いたものから出す。
  if (!unseen.length) return flavors.reduce((a, b) => ids.indexOf(a.id) < ids.indexOf(b.id) ? a : b);
  return unseen.find(item => item.id === nextFlavor)
    ?? unseen[crypto.getRandomValues(new Uint32Array(1))[0] % unseen.length];
}

export function warmNextFlavor() {
  const item = selectFlavor();
  nextFlavor = item.id;
  const img = new Image();
  img.fetchPriority = "low";
  img.src = imgFileUrl(item.src);
}

export async function prepareFlavor(flavors = LOADING_FLAVORS, options) {
  const item = selectFlavor(flavors);
  if (!item) return null;
  const image = await prepareImage(imgFileUrl(item.src), options);
  image.className = "loading-package";
  image.alt = ""; // 同じ名前を見出しでもう一度読ませない。
  const content = el("article.loading-flavor", { "aria-label": "フレーバー解説" }, [
    el("div.loading-still", { "data-shape": item.shape }, [image]),
    el("p.loading-flavor-maker", { text: item.maker }),
    el("h2.loading-flavor-name", { text: item.name }),
    el("p.loading-flavor-note", item.lines.map(text => el("span", { text }))),
  ]);
  return { item, content };
}

// 起動画面、本編、退場時のフェードで同じ時刻の明るさを引き継ぐ。
export function addCityLights(root) {
  if (root.querySelector(".loading-city-lights")) return;
  const lights = el("div.loading-city-lights", { "aria-hidden": "true" });
  const frameTime = document.timeline?.currentTime ?? performance.now();
  lights.style.setProperty("--city-phase", `-${frameTime}ms`);
  root.prepend(lights);
}

export function showFlavor(root, { content }) {
  root.classList.add("has-flavor");
  addCityLights(root);
  root.querySelector(".loading-card").replaceChildren(content);
}
