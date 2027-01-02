// #5258 好感度イベントの添削: なるの試喫（味覚不調の間だけ）、クラウドの♥1の答え、ましろの四つ目の印、太陽の椅子の写真。
// node remake/test/bond_tensaku_5258.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dialogues = name => JSON.parse(readFileSync(new URL(`../../data/dialogue/${name}.json`, import.meta.url))).dialogues;
const scene = (name, id) => dialogues(name).find(row => row.dialogue_id === id);
const texts = lines => lines.map(line => line.text).filter(Boolean);
const source = path => readFileSync(new URL(`../js/${path}`, import.meta.url), "utf8");
// ch2-preparation.js は依存が多いので、純粋な関数だけを取り出して確かめる。
const pureFunction = (path, name) => {
  const text = source(path), start = text.indexOf(`export function ${name}(`);
  assert(start >= 0, name);
  let depth = 0, end = text.indexOf(") {", start) + 2; // 引数の既定値の {} を飛ばして本体から数える
  for (let i = end; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) { end = i + 1; break; }
  }
  return new Function(`return (${text.slice(start + 7, end)});`)();
};

// なる ♥2（ch1_naru_third）: 味覚不調の間だけ、味の言い当てを熱と炭の位置に替える。大会前後の判定・報酬は共通。
{
  const third = scene("ch1_naru", "ch1_naru_third");
  const gates = third.lines.filter(line => line.type === "condition" && line.condition_type === "taste_distant");
  assert.deepEqual(gates.map(line => [line.next_true, line.next_false]), [["distant_first", "taste_first"], ["distant_last", "taste_last"]]);
  assert.deepEqual(texts(third.branches.distant_first), ["（甘い ……その先が やっぱり遠い）", "……煙 軽いですね どうやって……"]);
  assert.deepEqual(texts(third.branches.distant_last), ["最後だけ 喉に熱が残りました", "炭の位置 最後に少し変えました？", "……そこ 見てたのか"]);
  assert(texts(third.branches.taste_first).includes("だが 全く喉に引っかかる感じがなく 上品な後味が残る"), "the current text stays outside the slump");
  assert(texts(third.branches.taste_last).includes("…………お前 それ気づくのか"));
  const main = texts(third.lines);
  const golden = main.findIndex(text => text.startsWith("チョコレートバニラの黄金比"));
  const frank = main.indexOf("客の『美味しい』は優しいからな 作る側の遠慮なしが聞きたいんだ");
  assert(third.lines.indexOf(gates[0]) < third.lines.findIndex(line => line.text === main[golden]), "first swap is before the golden ratio");
  assert(third.lines.indexOf(gates[1]) > third.lines.findIndex(line => line.text === main[frank]), "second swap is after the frank request");
  assert(third.lines.some(line => line.condition_type === "tournament_finished" && line.next_true === "trust_after"), "trust_before/after stays");
  assert(third.lines.some(line => line.type === "remember" && line.memory_id === "naru_together"));
  assert(!main.some(text => text.includes("【センス】")), "old stat cue removed");
  // 判定は既存の tasteDistant（第2章DAY5〜第3章の輪郭まで）。全章共通の条件フックに繋ぐ。
  assert.match(source("chapters/ch1.js"), /condition_type === "taste_distant"\) return tasteDistant\(\)/);
}

// クラウド ♥1→♥2: 「俺に、ですか？」への返事を♥1の実回答で三つに。誘いは最後の一度だけ。
{
  const hook = source("chapters/ch1.js");
  assert.match(hook, /dialogueId === "ch2_kuraudo_second" && choiceId === "ch2_kuraudo_moonflower"/);
  const second = scene("ch2_rei", "ch2_kuraudo_second");
  const choice = second.lines.find(line => line.type === "choice" && line.id === "ch2_kuraudo_moonflower");
  assert.deepEqual(choice.choices.map(c => c.next), ["moon_scene", "moon_listen"]);
  const revisit = scene("ch2_preparation", "remake_ch2_kuraudo_revisit");
  const at = revisit.lines.findIndex(line => line.text === "俺に ですか？");
  const reply = revisit.lines[at + 1];
  assert.deepEqual([reply.id, reply.speaker, reply.text], ["kuraudo_revisit_reply", "kuraudo", "……キミに聴かせたくて 選んだ"], "no record: the script text");
  // 段階会話は台詞の行だけ（ch2-preparation.js の検査）。条件の行を置かず、返事の一行だけを差し替える。
  assert(revisit.lines.every(line => !line.type && typeof line.text === "string" && typeof line.face === "string"), "stage scenes stay plain lines");
  const kuraudoRevisitScript = pureFunction("chapters/ch2-preparation.js", "kuraudoRevisitScript");
  const replyFor = flags => kuraudoRevisitScript(revisit, flags).lines[at + 1].text;
  assert.equal(replyFor({ _kuraudo_moonflower_scene: true }), "……夜の景色が浮かんだって言ったろ 今度は 明け方");
  assert.equal(replyFor({ _kuraudo_moonflower_listen: true }), "……「サビ以外も」って これ 一曲目の出だしがいい");
  assert.equal(replyFor({}), "……キミに聴かせたくて 選んだ");
  assert.equal(kuraudoRevisitScript(revisit, {}), revisit, "no record: the loaded script as is");
  assert.equal(revisit.lines[at + 1].text, "……キミに聴かせたくて 選んだ", "the loaded script is never modified");
  assert.match(source("chapters/ch2-preparation.js"), /scene === "remake_ch2_kuraudo_revisit" \? kuraudoRevisitScript\(dialogue, state\.flags\)/);
  const all = JSON.stringify(revisit);
  for (const gone of ["かける夜に 来て", "かける夜は キミに聴いてほしかった", "前に ほかの話も聞きたいって言ってたから"]) assert(!all.includes(gone), gone);
  for (const kept of ["……この人たち 音を減らして 間を広げてる", "……そう それ", "……今度 店で流す その夜に来たら 感想を聞かせて"])
    assert(texts(revisit.lines).includes(kept), kept);
  assert(!/恋|好きだ/.test([reply.text, ...texts(Object.values(revisit.branches).flat())].join("")), "no romance in the replies");
}

// ましろ: 友人の後日談一本目（贈り物を受け取った回だけ）の終わりに二行。
{
  const after = scene("bond_after", "bond_after_mashiro_1");
  assert.deepEqual(texts(after.lines).slice(-3), ["うん ……ムカイさんには 二番目にあげよっか",
    "マウスピースのケースに 三つの傷 隣に 俺の手で一つ足した", "……ふふ 四つ目 ちょっと大きいねぇ"]);
  assert.match(source("core/bond-after.js"), /\{ id: "bond_after_mashiro_1", requiresGift: true \}/);
}

// 太陽 ♥3（ch5_taiyo_bond_5）: 二卓を任される前に椅子の写真。頼まれた記録（連絡先の交換）が無い旧保存は別の一言。
{
  const courtyard = scene("taiyo_bond", "ch5_taiyo_bond_5");
  const gate = courtyard.lines.findIndex(line => line.type === "condition" && line.flag === "_lime_contact_da_silva");
  const tables = courtyard.lines.findIndex(line => line.text === "卓 二つ こっちは 俺のにぎやかな卓 そっちが お前のだ");
  assert(gate > 0 && tables === gate + 3, "the photo comes right before the two tables");
  assert.deepEqual(texts(courtyard.lines.slice(gate + 1, gate + 3)), ["tonariの写真を送った 隣にいる太陽が 自分の画面で一脚ずつ拡大する",
    "おっ こいつだけ横向きだ 俺 ここがいい！"]);
  assert.equal(courtyard.branches.chair_asked[0].text, "そうだ 言ってた椅子 これです");
  assert.equal(courtyard.branches.chair_unasked[0].text, "うちの店 こんなふうに並べてます");
  // 椅子を頼まれる場面は、連絡先を交換する二か所だけ（どちらも _lime_contact_da_silva を立てる）
  for (const [id, branch] of [["ch4_festa_bond_2", null], ["ch5_taiyo_bond_4", "exchange_contact"]]) {
    const row = scene("taiyo_bond", id), lines = branch ? row.branches[branch] : row.lines;
    assert(lines.some(line => line.type === "set_flag" && line.flag === "_lime_contact_da_silva"), id);
    assert(texts(lines).some(text => text.includes("椅子") && text.includes("並べ方 見たい")), id);
  }
  assert(texts(courtyard.lines).includes("次 俺が休むとき その卓 空けといてくれよ"));
}

console.log("bond_tensaku_5258: PASS (naru slump swap, kuraudo answers, mashiro mark, taiyo chair photo)");
