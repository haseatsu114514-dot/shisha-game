import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { characterArtStem } from "../core/portrait-resolver.js";
import { selectionPortrait } from "./guests.js";

// 対戦中の選手だけ、選択札と同じ表情のドット絵から切り出した顔を使う。
// 単体ページでは manifest 前でも、絵のファイル名（洞吹は saku）で顔を出す。
export const duelFaceUrl = id => selectionPortrait(id)
  ? imgFileUrl(`ui/versus/faces/${id === "dark_mecha" ? "dr_charcoal" : id}.webp`)
  : (faceIconUrl(id) ?? imgFileUrl(`ui/face_icons/new/face_${characterArtStem(id)}.webp`));
