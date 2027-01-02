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
  const lighting = animate && id === "lights";
  const opening = animate && openingFrames.has(id);
  // 手帳と氷は先頭画像の方が動画より重い。すぐ再生できるときは取得しない。
  const deferImage = opening && (id === "page" || id === "ice");
  let playing = false;
  const image = el("img.atelier-image", {
    alt: name, draggable: "false", fetchpriority: opening ? "low" : null,
    src: deferImage ? null : stillUrl(opening ? id + "-start" : background[id] || id),
    style: opening ? { objectPosition: "center" } : null,
    onload: lighting ? null : () => { root.dataset.ready = "yes"; },
    onerror: lighting ? null : () => { if (!playing) root.dataset.ready = "no"; },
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
  } else if (lighting) {
    lightRoom(root, image);
  } else if (id === "light") {
    root.append(el("img.atelier-haze", { src: stillUrl(id), alt: "", draggable: "false" }));
  }
  return root;
}

// 消灯から全点灯まで。すでに見せた店内より暗いコマには戻らない。
function lightRoom(root, image) {
  const steps = ["tonari-closed", "tonari-lit1", "tonari-lit2"].map(key =>
    el("img.atelier-step", { alt: "", src: stillUrl(key) }));
  const frames = [...steps, image];
  root.style.visibility = "hidden";
  root.append(...steps.slice().reverse());

  const loaded = new Set();
  let timer, started = false;
  const ready = frames.map((node, i) => node.decode().then(() => {
    loaded.add(node);
    if (started) return;
    // 先に明るい画像が届いたら、最初の点灯までの時間だけ消灯画像を待つ。
    if (i === 0) start();
    else timer ??= setTimeout(start, 250);
  }, () => node.remove()));

  async function start() {
    started = true;
    clearTimeout(timer);
    const first = frames.findIndex(node => loaded.has(node));
    frames.slice(0, first).forEach(node => node.remove());
    root.style.visibility = "";
    root.dataset.ready = "yes";
    await Promise.all(ready.slice(first));
    const visible = frames.slice(first).filter(node => loaded.has(node));
    // 読み込みに失敗した段を飛ばし、最後に使える店内を残す。
    for (const node of visible.slice(0, -1)) {
      node.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: 550, delay: 250 + frames.indexOf(node) * 470, fill: "forwards" });
    }
  }
}
