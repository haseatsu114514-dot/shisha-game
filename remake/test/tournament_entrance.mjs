// #2031: 入場カットインの共有部品が第1〜4章の出場者と一致し、各章の大会から呼ばれる。
import assert from "node:assert/strict";
import fs from "node:fs";
import { characterCrest } from "../js/vn/intro-graphic.js";
import { CONTESTANTS as CH2 } from "../js/chapters/ch2-tournament-state.js";
import { CONTESTANTS as CH3 } from "../js/chapters/ch3-tournament-state.js";
import { CH4_CONTESTANTS as CH4 } from "../js/chapters/ch4-tournament-state.js";

const read = rel => fs.readFileSync(new URL(rel, import.meta.url), "utf8");
// 保存IDと原画のファイル名が違う人物も、初登場・対戦ともに同じ白紋を使う。
const marks = new Set();
const characters = JSON.parse(read("../../data/characters.json"));
for (const { id, intro_cutin } of characters) {
  if (!intro_cutin) continue;
  const path = characterCrest(id);
  assert.equal(path, `img/ui/character_intros/crests/${id}.svg`);
  const svg = read(`../${path}`);
  assert.match(svg, /<svg [^>]*fill="#fff"/, id);
  assert.doesNotMatch(svg, /(?:fill|stroke)="(?!#fff"|none")/, id);
  const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map(m => m[1]).join("");
  assert(paths && !marks.has(paths), `${id} の人物紋が空または他の人物と重複`);
  marks.add(paths);
}
assert.equal(characterCrest("unknown"), null);
const src = read("../js/chapters/tournament-entrance.js");
const block = src.slice(src.indexOf("ENTRANCE_CARDS"), src.indexOf("});"));
const idsOf = chapter => {
  const part = block.split(new RegExp(`\\n  ${chapter}: \\[`))[1].split("\n  ],")[0];
  return [...part.matchAll(/\{ id: "([a-z_]+)"/g)].map(m => m[1]);
};
const sorted = list => [...list].sort();
assert.deepEqual(idsOf(1), ["naru", "adam", "minto", "hajime"]);
const hajimeTitles = [...block.matchAll(/\{ id: "hajime", ring: "([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(hajimeTitles, ["tonariの新星", "橙須の新星", "A県を背負う職人", "日本を背負う職人"]);
for (const [chapter, roster] of [[2, CH2], [3, CH3], [4, CH4]]) {
  const ids = idsOf(chapter);
  assert.deepEqual(sorted(ids), sorted(roster), `第${chapter}章の入場カードが出場者と一致しない`);
  assert.equal(ids.at(-1), "hajime", `第${chapter}章は主人公が最後に入場する`);
}
assert.ok(!/ワイドハンガ/.test(src));
assert.match(read("../js/chapters/ch1.js"), /playEntrance\(1, \{ heroNote: CH1_EVE_NOTES\[state\.flags\._last_night\] \|\| null \}\)/);
// #2091: 前夜の4択それぞれに、はじめ自身を鼓舞する一言がある（台詞の長さ・句点の規則も守る）。
const eve = src.slice(src.indexOf("CH1_EVE_NOTES"), src.indexOf("});", src.indexOf("CH1_EVE_NOTES")));
const eveNotes = Object.fromEntries([...eve.matchAll(/\n  ([a-z_]+): "([^"]+)"/g)].map(m => [m[1], m[2]]));
assert.deepEqual(Object.keys(eveNotes).sort(), ["drill", "practice", "sleep_early", "talk_sumi"]);
for (const note of Object.values(eveNotes)) {
  assert.ok([...note].length <= 48, note);
  assert.ok(!note.endsWith("。"), note);
}
assert.equal(new Set(Object.values(eveNotes)).size, 4);
assert.ok(src.includes('el("div.ent-note", [el("small.ent-speaker", { text: "はじめ" }), el("span", { text: `（${me && heroNote ? heroNote : c.note}）` })])'));
assert.doesNotMatch(src, /スミ「|目の前の一人に届けてこい/);
const ch1 = JSON.parse(read("../../data/dialogue/ch1_tournament.json")).dialogues;
const opening = ch1.find(d => d.dialogue_id === "ch1_tournament_opening");
const mc = opening.lines.find(line => line.speaker === "pakki" && line.text.startsWith("MCは"));
assert.equal(mc?.text, "MCはこのオレ、ココタンが務めるぜッ！ ぷぷぷっ！");
assert.equal(mc.face, "normal", "名乗りでは自分を指さす");
assert.equal(characters.find(c => c.id === "pakki").intro_cutin.line, "ぷぷぷっ！／会場は満席御礼だぜッ！");
const reveal = ch1.find(d => d.dialogue_id === "ch1_tournament_reveal");
assert.equal(reveal.lines.filter(line => line.text).at(-1).text, "でも今は、この拍手と、あの小さな笑みだけで、胸がいっぱいだった。");
assert.match(read("../js/chapters/ch2-tournament.js"), /playEntrance\(2\)/);
assert.match(read("../js/chapters/ch3-tournament.js"), /playEntrance\(3\)/);
assert.match(read("../js/chapters/ch4.js"), /playEntrance\(4\)/);
console.log("tournament_entrance: ok");
