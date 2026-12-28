// 対戦に入ってから読み込む。タイトルの入場絵にはデータローダが不要。
import { el } from "../core/util.js";
import { faceFrame, makingUrl, portraitInfo } from "../core/data.js";
import { standingFrame } from "../core/standing-frames.js";
import { selectionPortrait } from "./guests.js";

// 博士の笑顔など、身を乗り出す表情は通常の顔枠から外れる。会話と同じ差分ごとの目の位置を使う。
export function expressionFrame(character, face) {
  const src = face && selectionPortrait(character, face);
  const frame = src && faceFrame(character, "new");
  if (!frame) return null;
  const info = portraitInfo(character, face, "latest");
  const pose = standingFrame(info, info?.src);
  return { src, eye: pose ? [pose.x, pose.y] : frame.eye, unit: frame.unit, side: frame.box[2] };
}

// 元絵は896×1200、基準寸法は顔の一辺。
export function expressionArt(character, face, cls) {
  const frame = expressionFrame(character, face);
  if (!frame) return null;
  const { src, eye: [x, y], side } = frame;
  return el("img.sv-cast" + cls, {
    alt: "", src, draggable: false, dataset: { character, face },
    style: { "--x": x * 100 / 896, "--y": y * 100 / 896, "--h": side * 100 / 896 },
  });
}

// 弾幕の心境欄。蒸らしに入った時だけ、自分の席の差分を先読みする。
// 無心では盤と同じ閉眼の絵を寄りで使う。専用絵がない場合は通常の顔を保つ。
export function mindPortraits(id, icon, poses) {
  const restless = { adam: "intense", dr_charcoal: "serious", naru: "serious" };
  const calm = id === "hajime" ? makingUrl("hajime_steam_wait.png") : null;
  const faces = {
    unsteady: expressionArt(id, restless[id] ?? "sad", ".vd-mood"),
    shaken: expressionArt(id, "surprise", ".vd-mood"),
    clear: calm ? el("img.vd-mood", { src: calm, alt: "", draggable: false, dataset: { character: id } }) : poses?.steam(true),
  };
  for (const [level, img] of Object.entries(faces)) {
    if (!img) continue;
    img.fetchPriority = "low";
    img.decode?.().then(() => { img.dataset.mood = level; }, () => {});
  }
  return [...Object.values(faces), el("img.vd-mind", { src: icon, alt: "", draggable: false })];
}
