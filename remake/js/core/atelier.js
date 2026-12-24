// 縦画面の背景・手帳・ギャラリー共通。鑑賞時以外は使う場面の素材だけ読む。
import { el } from "./util.js";
import { imgFileUrl } from "./img-file.js";

export const stillUrl = id => imgFileUrl("atelier/" + id + ".webp");
export const clipUrl = id => new URL("../../media/atelier/" + id + ".mp4", import.meta.url).href;
const clips = new Set(["sign", "phone", "ice", "train", "page", "receipt-roll", "vote"]);
export const motionOK = () => !document.body.classList.contains("reduce-shake")
  && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function renderObject(id, name = "", { replay = false } = {}) {
  const root = el("span.atelier-shot", { dataset: { object: id } });
  const moving = replay || motionOK();
  const haze = { light: "tonari-lamp", swirl: "ice", floor: "tonari-night", lights: "tonari-night" };
  const image = el("img.atelier-image", {
    alt: name, draggable: "false", src: stillUrl(haze[id] || id),
    onload: () => { root.dataset.ready = "yes"; },
    onerror: () => { root.dataset.ready = "no"; },
  });
  root.append(image);
  if (!moving) return root;
  if (clips.has(id)) {
    const film = el("video.atelier-film", { playsinline: true, "aria-hidden": "true", preload: "auto" });
    film.muted = true;
    film.defaultMuted = true;
    film.onplaying = () => { film.style.opacity = "1"; root.dataset.ready = "yes"; };
    film.src = clipUrl(id);
    root.append(film);
    film.play().catch(() => film.remove());
  } else if (id === "lights") {
    const steps = ["tonari-lit2", "tonari-lit1", "tonari-closed"].map(key =>
      el("img.atelier-step", { alt: "", src: stillUrl(key) }));
    root.append(...steps);
    Promise.all([image, ...steps].map(n => n.decode())).then(() => {
      steps.reverse().forEach((node, i) => node.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 550, delay: 250 + i * 470, fill: "forwards" }));
    }).catch(() => steps.forEach(node => node.remove()));
  } else if (haze[id]) {
    root.append(el("img.atelier-haze", { src: stillUrl(id), alt: "", draggable: "false" }));
  }
  return root;
}
