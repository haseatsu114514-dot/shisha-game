import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { COMPANIONS } from "../../js/minigames/axe-companions.js";
import { textWidth } from "../../js/vn/text.js";
import { wrapSpeech } from "../../js/axe-rush/wrap.js";

function dialogue(name) {
  const url = new URL(`../../../data/dialogue/axe_${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

const versus = dialogue("versus").axe_versus;
const lesson = dialogue("tutorial").dialogues.flatMap(d => d.lines);
const solo = [COMPANIONS.hiyori, COMPANIONS.shark].flatMap(c => {
  const { faces, summary, ...other } = c;
  return [...Object.values(other).filter(Array.isArray).flat(), ...Object.values(summary)];
});
const speeches = [...solo, ...[...versus.lines, ...versus.adam.lines, ...lesson].map(l => l.text)];

test("keep short Japanese words, hesitations and numbers together in the speech bubble", () => {
  for (const word of ["小さな", "小さい", "……こほん", "キルショット", "1投"]) {
    const examples = speeches.filter(s => s.includes(word));
    assert.ok(examples.length, word);
    for (const text of examples) assert.ok(wrapSpeech(text).includes(word), text);
  }
  const call = COMPANIONS.hiyori.call[0];
  assert.match(call, /^キルショット\n[^\n]+$/);
  assert.equal(wrapSpeech(call), call); // 技の名前のあとだけで折れ、残りは1行に収まる
});

test("solo, match and lesson dialogue fits the bubble and result quote without truncation", () => {
  for (const width of [16, 19]) {
    for (const text of speeches) {
      const wrapped = wrapSpeech(text, width);
      const lines = wrapped.split("\n");
      assert.equal(wrapped.replaceAll(/\s/g, ""), text.replaceAll(/\s/g, ""));
      assert.ok(lines.length <= 3, wrapped);
      for (const line of lines) {
        assert.ok(textWidth(line) <= width, wrapped);
        assert.doesNotMatch(line, /^[、。！？ぁぃぅぇぉっゃゅょんー〜）」]/);
      }
    }
  }
});
