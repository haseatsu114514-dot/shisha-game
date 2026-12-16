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
    el("div.loading-still", [image]),
    el("p.loading-flavor-maker", { text: item.maker }),
    el("h2.loading-flavor-name", { text: item.name }),
    el("p.loading-flavor-note", item.lines.map(text => el("span", { text }))),
  ]);
  return { item, content };
}

export function showFlavor(root, { content }) {
  root.classList.add("has-flavor");
  root.querySelector(".loading-card").replaceChildren(content);
  root.querySelector(".loading-proceed").insertAdjacentHTML("beforeend", `<svg class="loading-countdown" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6">
    <circle cx="16" cy="16" r="14" opacity=".18"/>
    <circle class="loading-time" cx="16" cy="16" r="14" pathLength="1" transform="rotate(-90 16 16)"/>
    <path d="M9 16h14m-6-6 6 6-6 6"/>
  </svg>`);
}
