// Blenderで撮影した光学部品、賞玉と箔。くじのタブからだけ読み、同じ画像は共有する。
import { el } from "../core/util.js";

const root = new URL("../../img/ui/kuji/", import.meta.url);
export const opticalUrl = name => new URL(name + ".webp", root).href;
const pictures = new Map();

function request(name) {
  const cached = pictures.get(name);
  if (cached && (!cached.failedAt || performance.now() - cached.failedAt < 15000)) return cached;
  if (typeof Image !== "function") return null;
  const image = new Image();
  image.decoding = "async";
  const item = { image, ready: null, failedAt: 0 };
  item.ready = new Promise(resolve => {
    image.onload = () => {
      (image.decode?.() ?? Promise.resolve()).catch(() => {}).then(resolve);
    };
    image.onerror = () => {
      item.failedAt = performance.now();
      resolve();
    };
  });
  pictures.set(name, item);
  image.src = opticalUrl(name);
  return item;
}
export const opticalImage = name => {
  const image = request(name)?.image;
  return image?.complete && image.naturalWidth ? image : null;
};
export function warmKujiOptics() {
  if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  return Promise.all(
    [
      "lens-base",
      "lens-ember",
      "lens-spectrum",
      "lens-eclipse",
      "foil-studio",
      "optical-glint",
      "optical-caustic",
      "axle",
      "pearl-gold",
      "pearl-noir",
      "stock-gold",
      "stock-silver",
      "award-window"
    ].map(name => request(name)?.ready)
  );
}

// 玉が受け皿で止まってから、大写しにして賞札へ渡す。縦の金玉は胴の中と同じ絵。
export function showPrizePearl(host, rank, position, view, calm, illustration) {
  const name = rank === "LAST" ? "pearl-noir" : "pearl-gold";
  if (!host.isConnected || calm || (!illustration && !opticalImage(name))) return;
  const bg = el("img.kj-pearl-caustic", { src: opticalUrl("optical-caustic"), alt: "" });
  const pearl = illustration || el("img.kj-pearl-product", { src: opticalUrl(name), alt: "" });
  const glint = el("img.kj-pearl-glint", { src: opticalUrl("optical-glint"), alt: "" });
  const shot = el("div.kj-pearl-shot", { "aria-hidden": "true", dataset: { rank } }, [bg, pearl, glint]);
  host.append(shot);
  const w = view?.w ?? host.clientWidth,
    h = view?.h ?? host.clientHeight;
  const x = position[0] - (view?.x ?? 0) - w * 0.5,
    y = position[1] - (view?.y ?? 0) - h * 0.48;
  shot
    .animate([{ opacity: 0 }, { opacity: 1, offset: 0.17 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], {
      // 縦の抽選器は札と交差して消えるまで大玉を保ち、元の鉢を一瞬映さない。
      duration: view ? 1250 : 910,
      fill: "both"
    })
    .finished.then(
      () => shot.remove(),
      () => shot.remove()
    );
  pearl.animate(
    [
      { transform: `translate(-50%,-50%) translate(${x}px,${y}px) scale(.14) rotate(-16deg)` },
      { transform: "translate(-50%,-50%) scale(.98) rotate(-3deg)", offset: 0.56 },
      { transform: "translate(-50%,-50%) scale(1.07) rotate(2deg)" }
    ],
    { duration: 830, easing: "cubic-bezier(.18,.7,.24,1)", fill: "both" }
  );
  glint.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.64 }, { opacity: 0 }], { duration: 780, fill: "both" });
}
