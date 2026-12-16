import { autoWrap } from "../vn/text.js";

// Keep lane subtitles short enough to read between throws.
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
