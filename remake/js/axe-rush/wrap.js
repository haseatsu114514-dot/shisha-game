import { autoWrap } from "../vn/text.js";

// The bubble has 24.34rem of text at 1.42rem. Leave about one glyph for
// font differences and pixel rounding. Its proportions stay fixed on resize.
const bubbleWidth = 16;
const speeches = new Map();

// Reuse the VN's punctuation, word and phrase boundaries. A line from the
// fixed dialogue catalogue often repeats through every phase of a throw.
export function wrapSpeech(text, width = bubbleWidth) {
  if (text.length <= width) return text;
  const key = width + ":" + text;
  if (!speeches.has(key)) speeches.set(key, autoWrap(text, width));
  return speeches.get(key);
}
