import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { selectionPortrait } from "./guests.js";

// 対戦中の選手だけ、選択札と同じ表情のドット絵から切り出した顔を使う。
export const duelFaceUrl = id => selectionPortrait(id)
  ? imgFileUrl(`ui/versus/faces/${id}.webp`)
  : faceIconUrl(id);
