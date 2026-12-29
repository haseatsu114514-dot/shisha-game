// 記念写真用。提供と同じ正射影の一台を、画面に挿入せずに透過画像へまとめる。
import { equippedRigId } from "../../core/home-rig-pick.js";
import { equippedHandleSkin, equippedSkin, rigAppearance, RIG_SKINS } from "../../core/tool-skins.js";
import { imageToDataUrl, loadImage, svgToDataUrl } from "../../core/share-image.js";
import { rigProjection, servedArt, servedLayout, servedPart } from "../../craft/served-art.js";
import { colorHose, finishRig, mountDeskMouthpiece } from "./craft/hose.js";

const SVG = "http://www.w3.org/2000/svg";
const SCALE = 2;

// SVGを画像として読むと外部参照が消える。欠けた部品のある写真は出力しない。
async function embed(image) {
  const url = image.getAttribute("href");
  image.setAttribute("href", imageToDataUrl(await loadImage(url)));
}

function canvas(width, height) {
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  return out;
}

// 縦は炭の先からホースの接地面まで。左右は台の軸が常に中央に来るよう同じ幅だけ詰める。
function crop(ctx) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  let margin = width, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue;
      margin = Math.min(margin, x, width - 1 - x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (bottom < top) throw new Error("Empty rig portrait");
  const pad = 2 * SCALE;
  const out = canvas(width - 2 * margin + 2 * pad, bottom - top + 1 + 2 * pad);
  out.getContext("2d").drawImage(ctx.canvas, pad - margin, pad - top);
  return out;
}

/** 現在の装備を撮る。支給台でも同じ標準外観・着せ替えを使う。 */
export async function rigPortrait(owner) {
  // 宵月は専用モデルを持たず、装備中の台の上に仕上げを重ねる。
  const skin = rigAppearance(owner);
  const model = skin.model ?? RIG_SKINS[equippedRigId(owner)].model;
  const { width, center, size, px } = rigProjection(model);
  const scene = document.createElementNS(SVG, "svg");
  function picture(key, x, y, w, h) {
    const image = document.createElementNS(SVG, "image");
    for (const [attr, value] of Object.entries({ href: servedArt(key), x, y, width: w, height: h })) {
      image.setAttribute(attr, value);
    }
    scene.append(image);
    return image;
  }

  const body = picture(`served_${model}`, 0, 0, width, 1000);
  finishRig(body, model, skin);
  colorHose(body, model, equippedSkin(owner, "hose"));
  mountDeskMouthpiece(body, model, equippedSkin(owner, "mouthpiece"), equippedHandleSkin(owner), { forExport: true });
  // 開放型リッドでは炭が台の原画の上にはみ出す。ハガルによる高さ・縮尺の違いも含める。
  let top = 0;
  for (const slot of ["bowl", "hms"]) {
    const part = servedPart(slot, owner.equip);
    const key = slot === "hms" ? servedLayout(part, owner) : part.art;
    const side = size * part.scale;
    const y = center - side / 2 - part.rise * Math.cos(Math.PI / 18) * px;
    const layer = picture(key, (width - side) / 2, y, side, side);
    if (part.filter) layer.style.filter = part.filter;
    top = Math.min(top, Math.floor(y));
  }
  scene.setAttribute("viewBox", `0 ${top} ${width} ${1000 - top}`);
  await Promise.all([...scene.querySelectorAll("image")].map(embed));
  const out = canvas(width * SCALE, (1000 - top) * SCALE);
  const ctx = out.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(await loadImage(svgToDataUrl(scene, out.width, out.height)), 0, 0);
  // 切り抜き後も撮影時の縮尺を保ち、卓上の小物を同じ縮尺で並べる。
  return { rig: crop(ctx), pixelsPerCm: px * SCALE };
}
