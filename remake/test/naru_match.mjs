import assert from "node:assert/strict";
import fs from "node:fs";
import { DB } from "../js/core/data.js";
import { temperatureBands } from "../js/craft/temperature-model.js";
import { judgeNaruMatch, legacyMidPreparation, naruDuelDone, naruDuelOpen, naruDuelResultLines, naruDuelReviewLines,
  naruMatchReviewLines, NARU_MATCH_BASELINE, NARU_MATCH_DRAW_MARGIN } from "../js/chapters/naru-match.js";

// #1089 DAY7 なる戦: 実制作の値となるの基準点で勝ち／負け／引き分けが決まり、講評の内容が変わること。
DB.flavorById = { lemon: { short_name: "AH レモン", heat_tolerance: 1 } };
const dialogues = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/remake_ch1.json", import.meta.url))).dialogues;
const review = dialogues.find(d => d.dialogue_id === "remake_naru_match_review");
const scene = id => dialogues.find(d => d.dialogue_id === id);
assert(review);

const base = { chapter: 1, mix: { lemon: 10 }, pack: "normal" };
const b = temperatureBands(base);
const run = (score, { heat = score, temp = b.center } = {}) => judgeNaruMatch(
  { ...base, holes: { score }, heat: { score: heat }, pull: { temp }, careHistory: [{ score }, { score }] },
  { craftQuality: score });

const { total } = NARU_MATCH_BASELINE;
assert.equal(run(total + NARU_MATCH_DRAW_MARGIN).result, "win");
assert.equal(run(total + NARU_MATCH_DRAW_MARGIN - 1).result, "draw");
assert.equal(run(total).result, "draw");
assert.equal(run(total - NARU_MATCH_DRAW_MARGIN + 1).result, "draw");
assert.equal(run(total - NARU_MATCH_DRAW_MARGIN).result, "lose");
assert.equal(run(95).score, 95);

// 熱の軸はなるの熱の基準点と比べる。総合と別に動く。
assert.equal(run(90, { heat: NARU_MATCH_BASELINE.heat }).heat, "hajime");
assert.equal(run(90, { heat: NARU_MATCH_BASELINE.heat - 1 }).heat, "naru");
// 提供時の温度は共有の良好帯で読む。
assert.equal(run(80).served, "ideal");
assert.equal(run(80, { temp: b.ideal[1] + 0.03 }).served, "hot");
assert.equal(run(80, { temp: b.ideal[0] - 0.03 }).served, "cold");
assert.equal(judgeNaruMatch({ ...base, holes: { score: 80 }, heat: { score: 80 }, careHistory: [] }, { craftQuality: 80 }).served, "unknown");
// 提供前の失敗は負け。講評へは進む。
assert.deepEqual(judgeNaruMatch({ failed: "burnt" }), { result: "lose", score: 0, heat: "failed", served: "unknown", failed: true });

// 結果ごとに講評が変わり、どの組み合わせでも分岐が実在する。
const text = match => naruMatchReviewLines(review, match).map(l => l.text).filter(Boolean).join("\n");
const seen = new Set();
for (const result of ["win", "draw", "lose"]) for (const heat of ["hajime", "naru"]) for (const served of ["ideal", "hot", "cold", "unknown"]) {
  const match = { result, heat, served, failed: false };
  for (const key of [`heat_${heat}`, `served_${served}`, `result_${result}`, `naru_${result}`]) assert(Array.isArray(review.branches[key]), key);
  seen.add(text(match));
}
assert.equal(seen.size, 3 * 2 * 3 + 3 * 2, "勝敗・熱・提供の違いが講評に出る（unknown は提供の行なし）");
// レシピどおりでも加点が無いことは、勝敗にかかわらずスミさんが大会の前に言う（RCP04）
assert([...seen].every(lines => /レシピどおりでも、点は変わらん/.test(lines)));
for (const reason of ["burnt", "cold", "leaf"]) {
  const match = judgeNaruMatch({ failed: reason });
  assert.equal(match.result, "lose");
  const failed = text(match);
  assert.match(failed, /最後まで仕上げて/);
  assert.match(failed, /一台を最後まで保つ/);
  assert.match(failed, /今日の一台は、なるだ/);
  assert.doesNotMatch(failed, /焦がした|炭と葉の距離|出した時/);
}
// #2515 の保存済み failed:true にも、理由を決めつけない共通講評を使う。
assert.equal(text({ result: "lose", score: 0, heat: "failed", served: "unknown", failed: true }), text(judgeNaruMatch({ failed: "cold" })));
assert.match(text({ result: "win", heat: "hajime", served: "ideal" }), /今日の一台は、はじめだ/);
assert.match(text({ result: "draw", heat: "naru", served: "hot" }), /引き分け/);
// なるが店を出てからスミさんが締める。報酬は従来のDAY7と同じ洞察+2の一度だけ。
for (const result of ["win", "draw", "lose"]) {
  const lines = naruMatchReviewLines(review, { result, heat: "naru", served: "ideal" });
  const left = lines.findIndex(l => /店を出ていった/.test(l.text || ""));
  assert(left > 0);
  assert(lines.slice(left + 1).every(l => l.speaker !== "naru"), "退店後になるは話さない");
  assert(lines.slice(left + 1).some(l => l.speaker === "sumi"));
  assert.deepEqual(lines.filter(l => l.type === "apply").map(l => l.stats), [{ insight: 2 }]);
}

// #5938: はじめがKEMURIYAへ挑みに行く流れ。ここから上の講評は、旧版を読み始めた保存だけが読む。
{
  const sendoff = scene("remake_naru_duel_sendoff"), open = scene("remake_naru_duel_open");
  assert(sendoff.lines.every(l => l.speaker !== "naru"), "なるを店へ呼ばない");
  assert(sendoff.lines.some(l => l.speaker === "sumi" && /力試し/.test(l.text)));
  // 掛け合いは面識の有無で分かれ、初対面なら面識を記録する。どちらでも、はじめから申し込む。
  assert(open.branches.new.some(l => l.type === "set_flag" && l.flag === "_met_naru"));
  assert(open.lines.some(l => l.type === "condition" && l.flag === "_met_naru"));
  assert(open.lines.some(l => l.speaker === "hajime" && /勝負してください/.test(l.text)));

  const result = scene("remake_naru_duel_result"), after = scene("remake_naru_duel_review");
  for (const [match, key] of [[{ result: "win" }, "win"], [{ result: "lose" }, "lose"], [{ result: "lose", failed: true }, "failed"]]) {
    const lines = naruDuelResultLines(result, match);
    assert(lines.length && lines === result.branches[key]);
  }
  const report = match => naruDuelReviewLines(after, match);
  const said = new Set();
  for (const outcome of ["win", "lose"]) for (const heat of ["hajime", "naru"]) for (const served of ["ideal", "hot", "cold", "unknown"]) {
    for (const key of [`result_${outcome}`, `heat_${heat}`, `served_${served}`]) assert(Array.isArray(after.branches[key]), key);
    const lines = report({ result: outcome, heat, served });
    assert(lines.every(l => l.speaker !== "naru"), "講評はtonariでスミさんと二人");
    assert(lines.some(l => /ほかの店の連中とも.*勝負の約束/.test(l.text || "")), "ほかの店主とも約束できると伝える");
    assert.deepEqual(lines.filter(l => l.type === "apply").map(l => l.stats), [{ insight: 2 }]);
    said.add(lines.map(l => l.text).join());
  }
  assert.equal(said.size, 2 * 2 * 4);
  const failed = report(judgeNaruMatch({ failed: "burnt" })).map(l => l.text).join("\n");
  assert.match(failed, /最後まで仕上げて/);
  assert.doesNotMatch(failed, /熱はどうだった|出した時/);
}

// 「VS」を出す間・終えた印・旧版の途中保存の見分け。
{
  const save = (mid, chapter = 1) => ({ chapter, flags: { _ch1_mid: mid } });
  assert.equal(naruDuelOpen(save(undefined)), false);
  assert.equal(naruDuelOpen(save({ duel: true })), false, "スミさんに背中を押される前");
  assert.equal(naruDuelOpen(save({ duel: true, sendoffRead: true })), true);
  assert.equal(naruDuelOpen(save({ duel: true, sendoffRead: true, inviteRead: true })), true, "制作の途中で閉じた保存");
  assert.equal(naruDuelOpen(save({ duel: true, sendoffRead: true, practiceDone: true })), false);
  assert.equal(naruDuelOpen(save({ duel: true, sendoffRead: true }, 2)), false);
  assert.equal(naruDuelDone(save({ duel: true, practiceDone: true })), false);
  assert.equal(naruDuelDone(save({ duel: true, practiceDone: true, feedbackRead: true }, 5)), true);
  for (const mid of [{ introRead: true }, { naruMatch: true, inviteRead: true }, { naruMatch: true, practiceDone: true }, { feedbackRead: true }])
    assert.equal(legacyMidPreparation(mid), true);
  for (const mid of [undefined, {}, { naruMatch: true }, { naruMatch: true, duel: true, inviteRead: true, practiceDone: true }])
    assert.equal(legacyMidPreparation(mid), false);
}
console.log("naru_match: ok");

