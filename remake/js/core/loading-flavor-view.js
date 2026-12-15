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

// トングの奥側 → 角炭の三面と割れ目 → 手前の爪。進捗で割れ目から赤くなる。
const TONGS = `<svg class="loading-coal" viewBox="0 0 108 62" aria-hidden="true">
  <path fill="#827891" stroke="#dfd7f6" stroke-width="1.3" d="M8 19C-1 12 5 3 14 5L76 15Q84 16 88 20L100 29L95 33L80 23L13 10Q6 9 10 15Z"/>
  <path fill="#fff8ee" d="M12 5L76 15L83 18L15 7Z"/>
  <path fill="#120e19" d="M60 29L77 19L99 26L95 48L78 57L57 49Z"/>
  <g class="coal-heat">
    <path fill="#ff531e" d="M60 29L77 19L99 26L95 48L78 57L57 49Z"/>
    <path fill="#ffb543" d="M60 29L77 19L99 26L81 36Z"/>
    <path fill="#ff8326" d="M81 36L99 26L95 48L78 57Z"/>
  </g>
  <path fill="#b6a9b0" d="M62 29L76 20L86 23L79 25L74 30ZM77 31L82 26L89 24L96 26L81 34Z"/>
  <path fill="#504150" d="M61 31L74 35L70 39L69 45L59 47ZM71 45L72 40L76 36L80 37L77 53L70 50ZM82 37L90 32L88 42L81 48ZM91 34L97 29L94 46L82 53L82 50L90 43Z"/>
  <path fill="#3d3043" d="M66 28L73 23L72 27L77 26L73 29ZM85 29L91 26L88 30L81 32Z"/>
  <path fill="#937f87" d="M62 33L68 35L64 38ZM74 42L78 38L76 47ZM85 38L89 34L85 43ZM91 43L95 37L93 44Z"/>
  <path fill="#90879e" stroke="#eee8fa" stroke-width="1" d="M6 17Q2 11 7 7Q6 12 13 15L57 39L64 39L66 42L70 41L72 45L77 45L76 51L59 49Q54 48 51 45Z"/>
  <path fill="#fff" d="M9 14L57 39L52 40L14 19Z"/>
  <path stroke="#4e425f" stroke-width="2" d="M16 20L47 38M55 43L62 45"/>
  <g class="coal-sparks" fill="#ffb451"><circle cx="72" cy="13" r="1.35"/><circle cx="91" cy="14" r="1.7"/><circle cx="82" cy="7" r="1"/></g>
</svg>`;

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
  root.querySelector(".loading-gauge").insertAdjacentHTML("afterbegin", TONGS);
  root.querySelector(".loading-status span").textContent = "炭を起こしています";
  root.querySelector(".loading-proceed").insertAdjacentHTML("beforeend", `<svg class="loading-countdown" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2">
    <circle cx="16" cy="16" r="14" opacity=".18"/>
    <circle class="loading-time" cx="16" cy="16" r="14" pathLength="1" transform="rotate(-90 16 16)"/>
    <path d="M9 16h14m-6-6 6 6-6 6"/>
  </svg>`);
}
