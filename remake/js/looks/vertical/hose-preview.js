// 持ち物とくじで同じホースを表示。継ぎ手の先は標準ハンドル、マウスピースなし。
import { imgFileUrl } from "../../core/img-file.js";
import { toolImage, toolTint } from "./tool-art.js";

export function hosePreview(skin) {
  const tint = toolTint(skin);
  const model = skin && !tint ? skin.id : "standard";
  return toolImage(imgFileUrl(`hoses/${model}.webp`), 1050, 420, tint);
}
