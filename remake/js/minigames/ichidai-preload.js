// 試遊専用。本編のデータベースやセーブには書き込まない。
import { imgFileUrl } from "../core/img-file.js";
import { standingFrame } from "../core/standing-frames.js";
import { portraitAsset } from "../core/portrait-resolver.js";
import { artUrl, faceUrl } from "./ichidai-art.js";
import { loadIchidaiLines } from "./ichidai-lines.js";

const manifest = fetch(new URL("../../data/manifest.json", import.meta.url))
  .then((r) => r.ok ? r.json() : null).catch(() => null);

export function portrait(id, mood = "normal") {
  const image = new Image();
  image.alt = "";
  image.draggable = false;
  image.className = "ichi-portrait";
  manifest.then((data) => {
    const p = data && portraitAsset(data, id, mood);
    const frame = p && data.faceFrames?.[p.style]?.[p.folder];
    const measured = standingFrame(p, p?.src);
    const eye = measured ? [measured.x, measured.y] : frame?.eye;
    if (eye) {
      image.style.setProperty("--eye-x", eye[0] / 896 * 100 + "%");
      image.style.setProperty("--eye-y", eye[1] / 1200 * 100 + "%");
    }
    image.onerror = () => {
      image.onerror = null;
      image.classList.add("is-icon");
      image.src = faceUrl(id);
    };
    if (p) image.src = p.src;
    else image.onerror();
  });
  return image;
}

// VS中に先に必要な分だけ読み始める。通信待ちで入力を止めない。
export function prepareIchidaiArt(game, people) {
  const urls = [imgFileUrl("ui/ichidai/back/deck.webp"), ...people.map((p) => faceUrl(p.id)),
    ...game.seats[0].hand.map((id) => artUrl("card", id))];
  for (const url of urls.filter(Boolean)) new Image().src = url;
  return loadIchidaiLines();
}
