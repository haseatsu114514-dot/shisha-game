// 縦の会話・手帳・演出で使う場面の素材だけを読み込む。
import { el } from "./util.js";
import { imgFileUrl } from "./img-file.js";

const stillUrl = id => imgFileUrl("atelier/" + id + ".webp");
const clipUrl = id => new URL("../../media/atelier/" + id + ".mp4", import.meta.url).href;
const clips = new Set(["sign", "phone", "ice", "train", "page", "receipt-roll", "vote"]);
// 静止画が動画の終盤を描くカットは、再生待ちだけ先頭コマを中央に置く。
const openingFrames = new Set(["train", "receipt-roll", "phone", "sign", "page", "ice"]);
export const motionOK = () => !document.body.classList.contains("reduce-shake")
  && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function renderObject(id, name = "", { autoplay = true } = {}) {
  const root = el("span.atelier-shot", { dataset: { object: id } });
  const background = { light: "tonari-lamp", lights: "tonari-night" };
  const animate = motionOK();
  const opening = animate && openingFrames.has(id);
  // 手帳と氷は先頭画像の方が動画より重い。すぐ再生できるときは取得しない。
  const deferImage = opening && (id === "page" || id === "ice");
  let playing = false;
  const image = el("img.atelier-image", {
    alt: name, draggable: "false", fetchpriority: opening ? "low" : null,
    src: deferImage ? null : stillUrl(opening ? id + "-start" : background[id] || id),
    style: opening ? { objectPosition: "center" } : null,
    onload: () => { root.dataset.ready = "yes"; },
    onerror: () => { if (!playing) root.dataset.ready = "no"; },
  });
  root.append(image);
  if (!animate) return root;
  if (clips.has(id)) {
    const film = el("video.atelier-film", { playsinline: true, "aria-hidden": "true", preload: "auto" });
    const pending = deferImage ? setTimeout(() => {
      if (root.isConnected) image.src = stillUrl(id + "-start");
    }, 150) : null;
    film.muted = true;
    film.defaultMuted = true;
    film.onplaying = () => {
      clearTimeout(pending);
      playing = true;
      film.style.opacity = "1";
      root.dataset.ready = "yes";
    };
    function fallback() {
      if (!film.parentNode) return;
      clearTimeout(pending);
      playing = false;
      film.remove();
      if (opening) {
        image.removeAttribute("fetchpriority");
        image.style.objectPosition = "";
        image.src = stillUrl(id);
      }
    }
    film.onerror = fallback;
    film.src = clipUrl(id);
    root.append(film);
    if (autoplay) film.play().catch(fallback);
  } else if (id === "lights") {
    const steps = ["tonari-lit2", "tonari-lit1", "tonari-closed"].map(key =>
      el("img.atelier-step", { alt: "", src: stillUrl(key) }));
    root.append(...steps);
    Promise.all([image, ...steps].map(n => n.decode())).then(() => {
      steps.reverse().forEach((node, i) => node.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 550, delay: 250 + i * 470, fill: "forwards" }));
    }).catch(() => steps.forEach(node => node.remove()));
  } else if (id === "light") {
    root.append(el("img.atelier-haze", { src: stillUrl(id), alt: "", draggable: "false" }));
  }
  return root;
}
