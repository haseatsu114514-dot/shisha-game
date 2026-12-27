// 対戦に入ってから読み込む。タイトルの入場絵にはデータローダが不要。
import { el } from "../core/util.js";
import { faceFrame, makingUrl, portraitInfo } from "../core/data.js";

// 表情差分は目の高さをそろえて配置。原画は896×1200、基準寸法は顔の一辺。
export function expressionArt(character, face, cls) {
  const info = face && portraitInfo(character, face);
  const frame = info && faceFrame(character, info.style);
  if (!frame) return null;
  const [x, y] = frame.eye;
  // 博士の驚きと高笑いは、眼鏡ひとつぶん身を乗り出す。
  const eyeX = character === "dr_charcoal" && ["evil", "surprise"].includes(face) ? x - 43 : x;
  return el("img.sv-cast" + cls, {
    alt: "", src: info.src, draggable: false, dataset: { character, face },
    style: { "--x": eyeX * 100 / 896, "--y": y * 100 / 896, "--h": frame.box[2] * 100 / 896 },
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
