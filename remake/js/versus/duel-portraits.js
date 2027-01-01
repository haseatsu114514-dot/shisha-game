// 対戦に入ってから読み込む。タイトルの入場絵にはデータローダが不要。
import { el } from "../core/util.js";
import { faceFrame, portraitInfo } from "../core/data.js";
import { standingFrame } from "../core/standing-frames.js";
import { duelPortrait, selectionPortrait } from "./guests.js";

// 博士の笑顔など、身を乗り出す表情は通常の顔枠から外れる。会話と同じ差分ごとの目の位置を使う。
export function expressionFrame(character, face, portrait = selectionPortrait) {
  const src = face && portrait(character, face);
  if (src && character === "kuraudo") return face === "serious"
    ? { src, eye: [493, 219], side: 285, width: 904, unit: 285 }
    : { src, eye: [370, 234], side: 400, width: 627, unit: 400 };
  const frame = src && faceFrame(character, "new");
  if (!frame) return null;
  const info = portraitInfo(character, face, "latest");
  const pose = standingFrame(info, info?.src);
  return { src, eye: pose ? [pose.x, pose.y] : frame.eye, unit: frame.unit, side: frame.box[2] };
}

// 基準寸法は顔の一辺。従来の立ち絵は幅896px。
export function expressionArt(character, face, cls) {
  const frame = expressionFrame(character, face, duelPortrait);
  if (!frame) return null;
  const { src, eye: [x, y], side, width = 896 } = frame;
  return el("img.sv-cast" + cls, {
    alt: "", src, draggable: false, dataset: { character, face },
    style: { "--x": x * 100 / width, "--y": y * 100 / width, "--h": side * 100 / width },
  });
}

// 弾幕の心境欄。蒸らしに入った時だけ、自分の席の差分を先読みする。
// 無心では盤と同じ閉眼の絵を寄りで使う。専用絵がない場合は通常の顔を保つ。
export function mindPortraits(id, icon, poses) {
  const restless = { sumi: "thinking", adam: "intense", dr_charcoal: "serious", naru: "serious" };
  const faces = {
    unsteady: expressionArt(id, restless[id] ?? "sad", ".vd-mood"),
    shaken: expressionArt(id, "surprise", ".vd-mood"),
    clear: poses?.steam(true),
  };
  for (const [level, img] of Object.entries(faces)) {
    if (!img) continue;
    img.fetchPriority = "low";
    img.decode?.().then(() => { img.dataset.mood = level; }, () => {});
  }
  return [...Object.values(faces), el("img.vd-mind", { src: icon, alt: "", draggable: false })];
}
