// 縦画面の写し取り（textOf）: 本編本文の <br> 区切りが、縦表示で前後連結せず読み分けられること（#5665）。
import assert from "node:assert/strict";
import { textOf } from "../js/looks/vertical/frame.js";

// 実 DOM の代わりに、textOf が使う最小の形（nodeType／tagName／childNodes／textContent）で組み立てる。
const text = (value) => ({ nodeType: 3, textContent: value });
const br = () => ({ nodeType: 1, tagName: "BR", childNodes: [], textContent: "" });
const div = (children, textContent) => ({ nodeType: 1, tagName: "DIV", childNodes: children, textContent });
const span = (children, textContent) => ({ nodeType: 1, tagName: "SPAN", childNodes: children, textContent });

// 閉店後の試作カード（ch5-daily.js）: 「試したこと」と「スミさんの返答」は <br> 区切り。
const card = div(
  [text("試したこと: 炭を一つ減らして、温度を抑える"), br(), text("スミさんの返答: 柔らかいが、最初の三口が薄い。")],
  "試したこと: 炭を一つ減らして、温度を抑えるスミさんの返答: 柔らかいが、最初の三口が薄い。",
);
assert.equal(textOf(card), "試したこと: 炭を一つ減らして、温度を抑える スミさんの返答: 柔らかいが、最初の三口が薄い。");

// 入れ子の要素・前後の空白・改行文字は従来どおり1つの空白へ畳む。
assert.equal(textOf(div([span([text("  a\n b  ")], "  a\n b  ")], "  a\n b  ")), "a b");
assert.equal(textOf(div([text("寝ると自動でセーブします。"), br(), span([text("前のセーブ")], "前のセーブ")])),
  "寝ると自動でセーブします。前のセーブ");
assert.equal(textOf(null), "");
assert.equal(textOf(div([], "")), "");

console.log("text_of_br: OK");
