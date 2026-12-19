// #5648: チュートリアルの案内文が実際の操作・縦画面の表示位置と食い違わないこと。
// - 仕入れガイド: 縦では Dr.fookah が最初から選択済みで1タップでも入店できるため、タップ回数を固定しない。
// - 心得の盤: 縦では効果カードは下に出るため、「右」を前提にした文言を使わない。
// 対象モジュールは依存が重いため、案内文そのものをソースで照合する（文言の回帰検査）。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

const board = read("../js/daily/growth-board-tutorial.js");
assert.match(board, /"このマスで伸びる力は、効果に表示される。"/);
assert.match(board, /title: "効果のパネル"/);
assert.match(board, /"マスを選ぶと、効果が表示される。"/);
assert.doesNotMatch(board, /右に出る|右のパネル|右に効果が表示される/);

const calendar = read("../js/daily/calendar.js");
assert.match(calendar, /Dr\.fookahでレモンを仕入れる。ピンを選んで「行く」。/);
assert.doesNotMatch(calendar, /看板を2回タップ/);

console.log("tutorial_guide_text: OK");
