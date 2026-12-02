// 「／」は、幅が足りない時にだけ使う台詞の切れ目。かぎ括弧も隣の文節と一緒に運ぶ。
import { el } from "../../core/util.js";

export function introQuote(line) {
  const parts = `「${line ?? ""}」`.split(line?.includes("／") ? "／" : /(?<=、)/u);
  const quote = el("p.vt-cv-quote");
  // 短い一言は括弧まで一息で読み、長い台詞は指定した文節が各行に収まる大きさにする。
  const length = [...parts.join("")].length;
  if (length <= 13 || parts.length > 1) {
    const columns = length <= 13 ? length : Math.max(...parts.map(part => [...part].length));
    quote.style.setProperty("--quote-columns", columns);
  }
  for (const [i, part] of parts.entries()) {
    if (i) quote.append(/[！？♪]$/.test(parts[i - 1]) ? " " : el("wbr"));
    quote.append(el("span.vt-cv-phrase", { text: part }));
  }
  return quote;
}
