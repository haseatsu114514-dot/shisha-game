// アワードの絵（獲得の知らせ core/award-notice.js とギャラリー scenes/gallery.js で共通）。
// ふつうのアワードは一枚の絵。人ごとのアワード（charId あり）は、その人の顔アイコン（core/data.js の faceIconUrl。
// 縦画面は新しい立ち絵から作った顔）を丸く抜き、♥5 は金の輪、恋人はリボンの輪（img/ui/awards/frame-*.webp）を重ねる。
import { el } from "./util.js";
import { faceIconUrl } from "./data.js";
import { awardIcon } from "./awards-data.js";

/** cls は外側の要素のクラス（"award-notice-icon" など）。lazy はギャラリーの一覧用。 */
export function awardArt(award, cls, { lazy = false } = {}) {
  const load = lazy ? { loading: "lazy", decoding: "async" } : { decoding: "async" };
  if (!award.charId) return el(`img.${cls}`, { src: awardIcon(award.id), alt: "", ...load });
  let face = null;
  try { face = faceIconUrl(award.charId); } catch { face = null; }
  return el(`span.${cls}.award-face.award-face-${award.id.startsWith("lover_") ? "lover" : "bond"}`, { "aria-hidden": "true" }, [
    face ? el("img.award-face-img", { src: face, alt: "", ...load }) : null,
    el("img.award-face-frame", { src: awardIcon(award.id), alt: "", ...load }),
  ]);
}
