import { el } from "../../core/util.js";
import { introQuoteParts, plainLine } from "../../vn/intro-art.js";

export function introQuote(raw = "") {
  const text = `「${plainLine(raw)}」`;
  const length = [...text].length;
  const parts = length <= 14 ? [text] : introQuoteParts(raw);
  const quote = el("p.vt-cv-quote");

  // 短い台詞は一行。長い台詞は文節の長い方に字の大きさを揃える。
  if (length <= 14 || parts.length > 1) {
    quote.style.setProperty("--quote-columns", Math.max(...parts.map(part => [...part].length)));
    quote.replaceChildren(...parts.map(part => el("span.vt-cv-phrase", { text: part })));
  } else {
    quote.textContent = text;
  }
  return quote;
}
