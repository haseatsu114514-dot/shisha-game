// 本編と台詞エディタが使う、表示要素の実幅・書体による組版経路。
import { paginate } from "./text.js";
import { paginateInner } from "./inner.js";

let measurementContext = null;
export function paginateForBox(text, target, split = paginate, maxLines = 2, useCssWidth = false, metrics = null) {
  const options = { maxLines, keepWrapSpaces: true };
  measurementContext ||= (target?.ownerDocument || document).createElement("canvas").getContext("2d");
  if (!measurementContext) return split(text, options);
  const style = metrics || target.ownerDocument.defaultView.getComputedStyle(target);
  // 縦専用は本文要素を作らず組版値を直接渡す。旧画面では実測幅か CSS の指定幅を使う。
  const width = (metrics || useCssWidth) ? parseFloat(style.width) : target.clientWidth;
  if (!width) return split(text, options);
  const normal = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const emphasis = `${style.fontStyle} 700 ${style.fontSize} ${style.fontFamily}`;
  const tracking = parseFloat(style.letterSpacing) || 0;
  const gap = parseFloat(style.wordSpacing) || 0; // 区切りの空白に足す幅（css/base.css の --ja-gap）
  return split(text, {
    ...options,
    maxWidth: width - 4,
    measure(value) {
      measurementContext.font = normal;
      const regularWidth = measurementContext.measureText(value).width;
      measurementContext.font = emphasis;
      return Math.max(regularWidth, measurementContext.measureText(value).width) +
        Math.max(0, Array.from(value).length - 1) * tracking + (value.split(" ").length - 1) * gap;
    },
  });
}

/** has-inner等のクラスを適用してから呼ぶ。本心は最後の発言に併記し、続きでは発言を残す。 */
export function dialoguePages(text, inner, textTarget, innerTarget, { useCssWidth = false, metrics = null } = {}) {
  const pages = paginateForBox(text, textTarget, paginate, inner ? 1 : 2, useCssWidth, metrics)
    .map(value => ({ text: value, inner: "" }));
  if (inner) {
    if (innerTarget) innerTarget.hidden = false;
    const thoughts = paginateForBox(inner, innerTarget, paginateInner, 1, useCssWidth, metrics);
    const last = pages.at(-1);
    last.inner = thoughts[0];
    pages.push(...thoughts.slice(1).map(value => ({ text: last.text, inner: value, continuation: true })));
  }
  return pages;
}
