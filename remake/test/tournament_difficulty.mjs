// 第1〜4章の通常の難易度と、再挑戦で選べるイージー。操作と対戦相手の乱数列をそろえる。
// ここでは短い回帰検査を行う。調整時の勝率は同じ条件で1,000回以上測る。
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const measure = fileURLToPath(new URL("../tools/balance/measure.mjs", import.meta.url));
function simulate(chapter, level, votes = "classic") {
  const id = "C" + chapter;
  const data = execFileSync(process.execPath, [measure, "--chapter", String(chapter), "--profile", id,
    "--votes", votes, "--craft-ranks", "--n", "150", "--seed", "1", "--assist", String(level)]);
  const { rows } = JSON.parse(data);
  assert.deepEqual(rows.map(r => r.id), [id, id, id]);
  const rate = operation => {
    const r = rows.find(row => row.operation === operation);
    return r.wins / r.n;
  };
  assert.equal(rate("perfect"), 1, `第${chapter}章で正確に操作した台が勝ち切れない`);
  if (level === 1) {
    const mid = rows.find(row => row.operation === "mid");
    assert.equal(mid.winMargins.within3, mid.wins, `第${chapter}章の勝利時に2位との表示差が3点を超えた`);
    assert(mid.lossMargins.median <= 3, `第${chapter}章の敗北時に首位との差が広すぎる`);
  }
  return rate("mid");
}

let previous = 1;
let previousEasy = 1;
for (const [chapter, target, easyTarget] of [[1, .6, .8], [2, .5, .75], [3, .4, .7], [4, .3, .6]]) {
  const normal = simulate(chapter, 0);
  const easy = simulate(chapter, 1);
  assert(Math.abs(normal - target) < .08, `第${chapter}章の勝率 ${normal} が目標 ${target} から離れすぎている`);
  assert(normal < previous, `第${chapter}章で前の大会より勝率が下がらない`);
  // イージーでも章を追って手応えが増す。第4章の目安は従来の下限65%から約60%に変更。
  assert(easy > normal + .1 && easy < previousEasy, `第${chapter}章のイージーの段階が不適切 ${easy}`);
  assert(Math.abs(easy - easyTarget) < .07, `第${chapter}章のイージー勝率 ${easy} が目安から離れすぎている`);
  previousEasy = easy;
  previous = normal;
}
assert(Math.abs(simulate(1, 0, "sakurai") - .6) < .08);
assert(Math.abs(simulate(1, 1, "sakurai") - .8) < .07);
console.log("PASS: normal and easy progression, both Chapter 1 styles, close wins and losses");

// 本編の各大会直前の標準レベル（level-progression.mjs）。過去の比較用プロフィールとは別に習得済みの効果を通す。
let previousLevelRate = 1;
for (const [chapter, level, target] of [[1, 10, .65], [2, 21, .55], [3, 30, .45], [4, 41, .4], [5, 55, .6]]) {
  const data = execFileSync(process.execPath, [measure, "--chapter", String(chapter), "--levels", String(level),
    "--craft-ranks", "--n", "150", "--seed", "1"]);
  const { rows } = JSON.parse(data);
  const rate = operation => {
    const row = rows.find(r => r.operation === operation && r.id === "Lv" + level);
    return row.wins / row.n;
  };
  const normal = rate("mid");
  assert(Math.abs(normal - target) < .1, `第${chapter}章 Lv.${level} の勝率 ${normal}`);
  assert.equal(rate("perfect"), 1);
  assert(rate("poor") < .2, "ミスを重ねても自動で勝てる状態にしない");
  if (chapter < 5) assert(normal < previousLevelRate, "大会の手応えを章ごとに上げる");
  previousLevelRate = normal;
}
console.log("PASS: level skills at all four tournaments and the exhibition");
