// #5259 恋愛の添削: ひよりの告白の入り（直後／後日／記録なし）、栞への友情の返事、別の恋人がいる時の復縁の一拍、出発の朝の初デートの回想。
// node remake/test/romance_tensaku_5259.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const storage = new Map();
globalThis.localStorage ||= { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const { hiyoriConfessionTiming } = await import("../js/core/hiyori-route.js");
const { reunionHesitation } = await import("../js/core/romance-hesitation.js");

const dialogues = name => JSON.parse(readFileSync(new URL(`../../data/dialogue/${name}.json`, import.meta.url))).dialogues;
const scene = (name, id) => dialogues(name).find(row => row.dialogue_id === id);
const texts = lines => lines.map(line => line.text).filter(Boolean);
const source = path => readFileSync(new URL(`../js/${path}`, import.meta.url), "utf8");

// ひより: 締めくくりと同じ章・同じ日、今夜の同行者がひより → 現稿。日付だけでは「さっき」にしない。記録なしは約束を引用しない。
{
  const value = { day: 30, chapter: 2, finales: { hiyori: { day: 30, chapter: 2, route: "romance" } } };
  assert.equal(hiyoriConfessionTiming("hiyori", value), "now");
  assert.equal(hiyoriConfessionTiming(null, value), "later", "same day but she is not with him tonight");
  assert.equal(hiyoriConfessionTiming("hiyori", { ...value, day: 32 }), "later");
  assert.equal(hiyoriConfessionTiming("hiyori", { ...value, chapter: 5 }), "later", "carried over to chapter 5");
  assert.equal(hiyoriConfessionTiming("hiyori", { ...value, finales: { hiyori: { route: "romance" } } }), "unrecorded");
  assert.equal(hiyoriConfessionTiming("hiyori", { ...value, finales: {} }), "unrecorded");
  const confession = scene("confession", "confession_hiyori");
  const [gate] = confession.lines;
  assert.deepEqual([gate.condition_type, gate.timing, gate.next_true, gate.next_false], ["confession_timing", "later", "walk_later", "walk_other"]);
  const other = confession.branches.walk_other[0];
  assert.deepEqual([other.timing, other.next_true, other.next_false], ["unrecorded", "walk_unrecorded", "walk_now"]);
  assert.deepEqual(texts(confession.branches.walk_now), ["tonariを出て、帰り道。ひよりさんが歩幅を少し緩めた。",
    "ひよりさん。さっきの話の続き、いいですか", "……うん。実は私も、まだ帰りたくなかった……"]);
  assert.deepEqual(texts(confession.branches.walk_later), ["『少し歩けますか』と送ると、ひよりさんはいつもの通りで待っていてくれた。",
    "スミさんには聞かれたくないって言ってた話、今、いいですか", "……うん。あの日ね、信号が全部、赤ならいいのにって思ってた"]);
  assert.deepEqual(texts(confession.branches.walk_unrecorded).slice(1), ["ひよりさん、今日は俺から話してもいいですか", "……うん。もう少し、歩こうか"]);
  assert(!texts(confession.branches.walk_unrecorded).some(text => text.includes("さっき") || text.includes("スミさん")), "no quoted promise");
  assert.equal(confession.lines[1].text, "街灯の下で、ひよりさんが立ち止まった。遠くの信号を見る、いつもの儚い角度だった。");
  // 条件フックが無い再生（ギャラリー等）は現稿に落ちる（どちらの条件も false）
  const romance = source("daily/romance.js");
  assert.match(romance, /line\?\.condition_type === "confession_timing" \? line\.timing === timing : previousCondition\?\.\(line\)/);
  assert.match(romance, /hiyoriConfessionTiming\(companion\)/);
}

// 栞: 友情を選んだ時だけ、はじめが自分の言葉で答えてから「……そっか」。
{
  const confession = scene("confession", "confession_minto");
  const choice = confession.lines.find(line => line.type === "choice");
  assert.deepEqual(choice.choices.map(c => [c.text, c.next_id]), [
    ["「栞さんが好きです。俺と付き合ってください」と伝える", "confession_minto_accept"],
    ["「栞さんとは、これからも友達でいたい」と伝える", "confession_minto_reject"]]);
  const reject = scene("confession", "confession_minto_reject");
  assert.deepEqual(texts(reject.lines).slice(0, 3), ["話してくれてありがとう。知ってたけど、栞さんの口から聞けてよかった",
    "俺、栞さんとは、これからも友達でいたい", "……そっか。……うん。今、ちょっと、うまく笑えないけど"]);
  assert(texts(reject.lines).includes("栞さんは深呼吸して、俺の隣から半歩だけ離れた。"));
  assert.deepEqual(Object.keys(reject.branches), ["rival_before", "rival_after"]);
  const all = dialogues("confession").flatMap(row => [...row.lines, ...Object.values(row.branches || {}).flat()]);
  assert.equal(all.filter(line => line.next_id === "confession_minto_reject" || line.choices?.some(c => c.next_id === "confession_minto_reject")).length, 1,
    "the reject scene is reached only from the friendship choice");
}

// 復縁: ほかに交際相手がいる時だけ、全員を思い出してから二択。独身なら現稿（null）。
{
  assert.equal(reunionHesitation({ lovers: [] }, "tsumugi", "つむぎちゃん"), null);
  assert.equal(reunionHesitation({ lovers: ["tsumugi"] }, "tsumugi", "つむぎちゃん"), null, "the target is not another lover");
  const known = reunionHesitation({ lovers: ["minto"], flags: { _minto_name_known: true } }, "tsumugi", "つむぎちゃん");
  assert.deepEqual(texts(known.lines), ["（……栞さんの顔が浮かんだ）", "（つむぎちゃんに、今度はちゃんと向き合うって、俺、言えるのか）"]);
  assert.deepEqual(known.choices.map(c => [c.text, c.next]), [["今は、やめておく", "wait"], ["それでも、もう一度付き合ってほしいと伝える", "go"]]);
  assert.deepEqual(texts(known.go), ["（……付き合ってる人がいることは、言わないでおく）"]);
  const two = reunionHesitation({ lovers: ["minto", "rio"], flags: {} }, "tsumugi", "つむぎちゃん");
  assert.deepEqual(texts(two.lines).slice(0, 2), ["（……みんとさんの顔が浮かんだ）", "（……凛想さんの顔が浮かんだ）"], "everyone, by the names he knows");
  const strain = source("daily/lover-strain.js");
  assert.match(strain, /reunionHesitation\(state, id, name\(id\)\)/);
  assert.match(strain, /go: \[\.\.\.\(pause \? pause\.go : \[\]\), \{ type: "set_flag", flag: STRAIN_REUNION_FLAG \}\]/);
}

console.log("romance_tensaku_5259: PASS (hiyori timing, shiori friendship answer, reunion pause)");
