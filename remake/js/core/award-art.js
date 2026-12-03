// アワードの絵（獲得の知らせ core/award-notice.js とギャラリー scenes/gallery.js で共通）。
// どのアワードも、等級の色の豪華な外枠（AWARD_TIERS の frame。ブロンズ・シルバー・ゴールド・プラチナ）を絵に重ねる
// （2026-12-03 オーナー「アワードのランクがゴールドとかあるけど枠をつけたいその色の　豪華な」）。
// 中の絵: ふつうのアワードは一枚の絵。人ごとのアワード（charId あり）は、その人の顔アイコン（core/data.js の faceIconUrl。
// 縦画面は新しい立ち絵から作った顔）を丸く抜き、♥5 の金の輪（img/ui/awards/frame-bond.webp）を重ねる。
// secret（隠しアワード・まだ会っていない人）は中の絵を「？」にし、等級の枠だけ見せる。
import { el } from "./util.js";
import { faceIconUrl } from "./data.js";
import { AWARD_TIERS, awardIcon } from "./awards-data.js";

/** cls は外側の要素のクラス（"award-notice-icon" など）。lazy はギャラリーの一覧用。 */
export function awardArt(award, cls, { lazy = false, secret = false } = {}) {
  const load = lazy ? { loading: "lazy", decoding: "async" } : { decoding: "async" };
  let inner;
  if (secret) inner = el("span.award-art-inner.award-art-secret", { text: "？" });
  else if (!award.charId) inner = el("img.award-art-inner", { src: awardIcon(award.id), alt: "", ...load });
  else {
    let face = null;
    try { face = faceIconUrl(award.charId); } catch { face = null; }
    inner = el("span.award-art-inner.award-face", [
      face ? el("img.award-face-img", { src: face, alt: "", ...load }) : null,
      el("img.award-face-frame", { src: awardIcon(award.id), alt: "", ...load }),
    ]);
  }
  const frame = AWARD_TIERS[award.tier]?.frame;
  return el(`span.${cls}.award-art.tier-${award.tier}${secret ? ".is-secret" : ""}`, { "aria-hidden": "true" }, [
    inner, frame ? el("img.award-tierframe", { src: frame, alt: "", ...load }) : null,
  ]);
}
