// 全国大会の講評が調整履歴と前日方針に連動することを、実台本で確認する。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adjustmentLines, resultLines, defeatLines } from "../js/chapters/ch3-verdict.js";
import { DB } from "../js/core/data.js";
import { temperatureBands } from "../js/craft/temperature-model.js";

const data = JSON.parse(readFileSync(new URL("../../data/dialogue/ch3_main.json", import.meta.url), "utf8"));
const find = id => (data.dialogues || data).find(d => d.dialogue_id === id).lines;
const adj = find("ch3_national_adjustment"), res = find("ch3_national_result");
const text = lines => lines.map(l => l.text).join("\n");
const care = (coals, extra = {}) => ({ coals, ...extra });

// 履歴なし（旧セーブ）は正本のまま
assert.equal(adjustmentLines(adj, null), adj);
assert.equal(resultLines(res, { careHistory: [] }), res);

// 閉店後の初対面ごっこの間だけ名前を隠す。公園の記憶とダブルアップルの意味は三人が自分の名で話す。
{
  const eve = find("ch3_tournament_eve");
  const roleplay = eve.filter(line => line.hide_name);
  assert.deepEqual([...new Set(roleplay.map(line => line.speaker))].sort(), ["ayatori", "hajime", "mashiro"]);
  const at = fragment => eve.findIndex(line => line.text?.includes(fragment));
  const tea = at("僕のレモンケーキは"), grape = at("本当はグレープ"), tears = at("煙が、目にしみて");
  assert.ok(grape > 0 && grape < tea && tea < tears && tears < at("今度こそ、仲良く"));
  assert.ok(eve.slice(grape, tears + 1).every(line => !line.hide_name));
  assert.equal(eve[at("いらっしゃいませぇ")].hide_name, true);
  assert.equal(eve[at("今度こそ、仲良く")].hide_name, true);
  assert.ok(eve.slice(at("今度こそ、仲良く") + 1).every(line => !line.hide_name));
}

// ノートの予言をはじめだけに見せる。客には先入観を与えず、本人の言葉で聞く。
for (const coals of [0, 2]) {
  const lines = adjustmentLines(adj, { careHistory: [care(coals)] });
  const at = text => lines.findIndex(line => line.text === text);
  const prediction = at("逢縁はじめ「薄くないですか？」");
  const admission = at("……今日も、薄く感じます。だから、聞きます");
  const ask = at("今の一口、どうでした？");
  assert.ok(prediction > 0 && prediction < admission && admission < ask);
  assert.equal(lines[prediction].speaker, "");
  const hush = at("しーっ"), reveal = at("続き、僕が書いた");
  const laugh = lines.findIndex(line => line.speaker === "ayatori" && line.face === "wild");
  assert.ok(hush > 0 && hush < reveal && reveal < prediction && prediction < laugh && laugh < admission);
  assert.equal(lines[hush].face, "serious");
  assert.equal(lines[hush].duck, true);
  assert.equal(lines[laugh].text, "……あはっ");
  assert.equal(lines[at("なのに、君の台詞まで僕が作っちゃった！")].face, "wild");
  assert.equal(lines[admission + 1].face, "surprise");
  assert.equal(lines[ask - 1].cg_id, "cg_ch3_national_ask_customer");
  assert.equal(lines[ask + 1].speaker, "customer");
  assert.doesNotMatch(text(lines), /昨日、分からないって|熱いか、軽いか/);
}
// 客の返事がどの調整結果でも、CGは返事の直後に消える。
for (const craft of [null, ...[care(0), care(2), care(0, { over: true }), care(1, { under: true })]
  .map(entry => ({ careHistory: [entry] }))]) {
  const lines = adjustmentLines(adj, craft);
  const show = lines.findIndex(line => line.type === "show_cg" && line.cg_id === "cg_ch3_national_ask_customer");
  const answer = lines.findIndex((line, index) => index > show && line.speaker === "customer");
  assert(show > 0 && answer > show);
  assert.equal(lines[show - 1].text, "俺は綾取から目を外し、客へ向き直った。");
  assert.equal(lines[answer + 1].type, "hide_cg");
}
// 教訓の心の声は置かない（全体講評C3）
assert.doesNotMatch(text(adj), /待つって、手を抜くことじゃなかった/);

// 炭を替えなかった場合は手を伸ばしかけただけ。予言を見せる前に笑わない。
let t = text(adjustmentLines(adj, { careHistory: [care(0)] }));
assert.match(t, /黙ってればよかった/);
assert.match(t, /今の待ち時間/);
assert.match(t, /……うん。手が出かけた/);
assert.match(t, /軽いけど、嫌な軽さじゃない/);
assert.doesNotMatch(t, /動いた/);

// 炭を替えた: 待った前提の台詞が消え、替えた判断への反応になる
t = text(adjustmentLines(adj, { careHistory: [care(2)] }));
assert.doesNotMatch(t, /待つって|待たされた|待ち時間/);
assert.match(t, /炭を替え|炭替え/);
assert.match(t, /……うん。動いた/);
assert.doesNotMatch(t, /手が出かけた/);
assert.match(t, /僕に釣られたわけじゃない/);
assert.match(t, /最初より遠くなったかも/);
assert.doesNotMatch(t, /嫌な軽さじゃない/);

// 客の感想は温度の結果に従う（聞いた直後の答えと、後の感想が食い違わない）
t = text(adjustmentLines(adj, { careHistory: [care(0, { over: true })] }));
assert.match(t, /まだ少し熱い/);
assert.match(t, /少し熱いです/);
assert.doesNotMatch(t, /熱くはないです/);
assert.match(text(adjustmentLines(adj, { careHistory: [care(1, { under: true })] })), /まだ少し薄い/);

// 炭の判断がどちらでも、甘さの話を認めた直後に綾取が本音を漏らす。
for (const coals of [0, 1]) {
  const lines = resultLines(res, { careHistory: [care(coals), care(0)] });
  const recap = lines.findIndex(line => line.id === "ch3_heat_recap");
  assert(recap >= 0);
  assert.equal(lines[recap + 1].text, "嘘だったら、無視できたのにね");
}

// 決着: 一度でも替えたら「炭は動かなかった」を言わない
for (const history of [[care(1), care(0)], [care(0), care(3)]]) {
  t = text(resultLines(res, { careHistory: history }));
  assert.doesNotMatch(t, /炭は動かなかった|客の一口を待てました/);
  assert.match(t, /炭を替えた/);
  assert.match(t, /俺が選べた/);
  assert.match(t, /「黙ってれば」のとこから/);
}
t = text(resultLines(res, { careHistory: [care(0), care(0)] }));
assert.match(t, /君の炭は動かなかった/);

// 助言と誘導を本人が明かしても、ノートを見せた理由は言い切らない。
assert.match(t, /「外す」って書くのを待って/);
assert.match(t, /「黙ってれば」のとこから/);
assert.match(text(find("ch3_enmaku_cleanup")), /鏡、右と[\s\S]*鏡のやつ[\s\S]*月曜の夜/);

// 決着後は予言が一字一句合っていたと聞いた時だけ、勝負の顔がもう一度出る。
const again = res.filter(line => line.speaker === "ayatori" && line.face === "wild");
assert.deepEqual(again.map(line => line.text), ["一字一句？"]);
assert.match(t, /悔しい[\s\S]*一字一句、あのとおりに[\s\S]*一字一句？[\s\S]*「黙ってれば」のとこから/);

// 台詞が改稿されても行IDで差し替え、前日方針ははじめの振り返りのすぐ後に挿入する。
{
  const revised = res.map(line => line.id ? { ...line, text: "改稿" } : line);
  const lines = resultLines(revised, { careHistory: [care(1)] }, "light");
  const at = lines.findIndex(line => line.text?.includes("俺が選べた"));
  assert(at >= 0);
  assert.match(lines[at + 1].text, /ゆっくり吸える軽さ/);
}

// 前日方針は決着の振り返りに返る（数値には影響しない）
for (const key of ["aroma", "light", "sweet"]) {
  const lines = resultLines(res, { careHistory: [care(0), care(0)] }, key);
  assert.equal(lines.length, res.length + 1);
}
assert.equal(resultLines(res, { careHistory: [care(0), care(0)] }, undefined).length, res.length);

// 「甘い余韻」は提供した一台の甘い印象で言い分ける（#3909。点・票は変えない）。提供の記録が無い旧セーブは今までの一行
{
  const flavors = JSON.parse(readFileSync(new URL("../../data/flavors.json", import.meta.url), "utf8")).flavors;
  DB.flavorById = Object.fromEntries(flavors.map(flavor => [flavor.id, flavor]));
  const served = (mix, at = .5) => {
    const cs = { mix, pullDone: true, careHistory: [care(0), care(0)] };
    const { ideal } = temperatureBands(cs);
    const width = ideal[1] - ideal[0];
    cs.pull = { temp: at === "cold" ? ideal[0] - width : ideal[0] + width * at };
    return cs;
  };
  const sweetLine = craft => resultLines(res, craft, "sweet").find(line => line.speaker === "hajime" && line.text.includes("甘い余韻"))?.text;
  assert.match(sweetLine({ careHistory: [care(0), care(0)] }), /最後の一口まで、そこを見て動けた/);
  assert.match(sweetLine(served({ chocolate: 12 })), /最後の一口まで、そこを見て動けた/);
  assert.match(sweetLine(served({ chocolate: 6, mint: 6 })), /甘さはあと一歩/);
  // チョコは課題の4gだけ、ミントが主役で高めに出す（甘い印象3.4）
  assert.match(sweetLine(served({ chocolate: 4, mint: 8 }, 1)), /狙ったところまで届かなかった/);
  assert.match(sweetLine(served({ chocolate: 12 }, "cold")), /熱が合わず/);
  // 甘さの判定は「甘い余韻」の方針だけ。ほかの方針の一行は配合で変えない
  for (const key of ["aroma", "light"]) {
    assert.equal(text(resultLines(res, served({ chocolate: 4, mint: 8 }), key)), text(resultLines(res, { careHistory: [care(0), care(0)] }, key)));
  }
  for (const craft of [served({ chocolate: 12 }), served({ chocolate: 4, mint: 8 }, 1), served({ chocolate: 12 }, "cold")]) {
    assert.equal(resultLines(res, craft, "sweet").length, res.length + 1);
  }
}

// 敗退: 一度も替えずに負けたら「待てた」ではなく「替えてもよかった」と振り返る
const def = find("ch3_national_defeat");
assert.equal(defeatLines(def, null), def);
assert.match(text(defeatLines(def, { careHistory: [care(0), care(0)] })), /替えてもよかった/);
assert.match(text(defeatLines(def, { careHistory: [care(1), care(0)] })), /待てた気がする/);
console.log("ch3_verdict ok");
