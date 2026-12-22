import { el } from "../core/util.js";
import { bustFrameStyle } from "./face-crops.js";

/** 変身の札の裏に載せる役の姿。4枚が一度に並ぶので、頭の大きさと位置は全員同じにする（両脇の髪は、札の端で切れてよい）。 */
export const incarnationStyle = face => bustFrameStyle(face, { faceFrac: 0.275, eyeFrac: 0.46, forImg: true, boxAspect: 0 });

export function incarnationPortrait(url, frame, picture = attrs => el("img", attrs)) {
  return el("span.trpg-costume", { dataset: { shape: "bust" } }, picture({ alt: "", src: url, style: incarnationStyle(frame.face) }));
}
