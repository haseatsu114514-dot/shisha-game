// 持ち物とくじで同じホースを表示。継ぎ手の先は標準ハンドル、マウスピースなし。
import { imgFileUrl } from "../../core/img-file.js";

export function hosePreview(skin) {
  const src = imgFileUrl(`hoses/${skin?.id ?? "standard"}.webp`);
  return `<svg viewBox="0 0 1050 420" aria-hidden="true">
    <image href="${src}" width="1050" height="420"/>
  </svg>`;
}
