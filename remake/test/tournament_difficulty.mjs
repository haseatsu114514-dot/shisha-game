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
  return rate("mid");
}

let previous = 1;
for (const [chapter, target] of [[1, .6], [2, .5], [3, .4], [4, .3]]) {
  const normal = simulate(chapter, 0);
  const easy = simulate(chapter, 1);
  assert(Math.abs(normal - target) < .08, `第${chapter}章の勝率 ${normal} が目標 ${target} から離れすぎている`);
  assert(normal < previous, `第${chapter}章で前の大会より勝率が下がらない`);
  assert(easy > normal + .1 && easy >= .65, `第${chapter}章でイージーの効果が薄い ${easy}`);
  previous = normal;
}
assert(Math.abs(simulate(1, 0, "sakurai") - .6) < .08);
console.log("PASS: normal tournament progression, both Chapter 1 styles and optional easier retries");
