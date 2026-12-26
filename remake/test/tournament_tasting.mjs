import assert from "node:assert/strict";
import { formatForChapter } from "../js/craft/tournament-format.js";
import { judgeDeductionReason, judgeTastingNote } from "../js/craft/feedback.js";
import { judgeLiking } from "../js/craft/judge-liking.js";
import { ballotTastingComment } from "../js/craft/judge-ballot-comment.js";
import { allRecordedTemperaturesIdeal } from "../js/craft/temperature-records.js";
import { tastingAt, tastingScore } from "../js/craft/tasting.js";
import { beginCh1Votes, castCh1Votes, sakuraiMine } from "../js/craft/ch1-votes.js";
import { newState } from "../js/core/state.js";
import * as chapterTwo from "../js/chapters/ch2-tournament-state.js";
import * as chapterThree from "../js/chapters/ch3-tournament-state.js";
import { chapterFourQuality } from "../js/chapters/ch4-tournament-state.js";
import { improvementOf } from "../js/craft/advice.js";

const clone = value => JSON.parse(JSON.stringify(value));
const sum = values => Object.values(values).reduce((a, b) => a + b, 0);
const ideal = { score: 95, temp: .54, inZone: true, thermal: 95 };
const hot = { score: 42, temp: .8, inZone: false, over: true, thermal: 42 };
const cold = { score: 42, temp: .3, inZone: false, under: true, thermal: 42 };
const session = () => ({
  tastingVersion: 1, mode: "tournament", chapter: 1, pack: "normal",
  mix: { lemon: 10, mint: 2 }, mixInfo: { score: 85 }, holes: { skipped: true },
  heat: { score: 93 }, stats: { craftQuality: 82 }, servedQuality: 82, total: 90,
  pull: { ...ideal, tasting: { aroma: 87, taste: 55, smoke: 68, draw: 75, duration: 55,
    heatStability: 84, burnRisk: 16, craftQuality: 82 } },
  careHistory: [{ ...ideal }, { ...ideal }],
});
// 最終回は章で異なる。終了前の票では未来の温度・香りに触れない。
const endings = [];
for (const [chapter, count] of [[1, 1], [2, 2], [3, 3], [4, 3]]) {
  const sample = { ...session(), chapter, tournamentFormat: formatForChapter(chapter),
    waterResult: { drawFeel: "普通" }, careHistory: Array.from({ length: count }, () => ({ ...ideal })) };
  const end = count + 1;
  assert.equal(tastingAt(sample, end + 1), null);
  assert.equal(judgeTastingNote(sample, "sensu", end - 1), null);
  assert.deepEqual(judgeLiking("sensu", sample), { draw: 4, taste: 0 });
  assert.deepEqual(judgeLiking("dr_charcoal", sample), { draw: 0, taste: 7 / 3 }, "ミントとレモンの半分が、大好きな刺激系");
  assert.equal(allRecordedTemperaturesIdeal(sample), true);
  endings.push(tastingAt(sample, end).aroma);
  const durable = clone(sample);
  durable.pull.tasting.duration = 70;
  assert.equal(tastingAt(durable, end).aroma, 93, "持ちが十分なら規定量だけで優劣をつけない");
  const before = tastingAt(sample, end - 1);
  const complete = tastingScore(sample, end, 90);
  sample.careHistory[count - 1] = cold;
  assert(tastingScore(sample, end, 90) < complete);
  assert.deepEqual(tastingAt(sample, end - 1), before);
  assert.equal(allRecordedTemperaturesIdeal(sample), false);
  const note = judgeTastingNote(sample, "sensu");
  assert.equal(note.item, "care" + count);
  const noTasting = { tournamentFormat: sample.tournamentFormat, parts: { [note.item]: 60 } };
  assert.equal(judgeDeductionReason(noTasting).item, note.item);
  assert(judgeDeductionReason(noTasting, "sensu").text.startsWith("調整" + count));
  assert.equal(ballotTastingComment("sensu", chapter === 1 ? 3 : 4, sample), note.ballot);
  sample.careHistory.pop();
  assert.equal(tastingAt(sample, end), null);
  assert.equal(allRecordedTemperaturesIdeal(sample), false);
}
assert(endings.every((aroma, i) => i === 0 || endings[i - 1] > aroma), "longer cups require stronger retention");
const cs = session(), first = tastingAt(cs, 1);
assert.equal(tastingAt(cs, 0), null);
assert.equal(tastingAt(cs, 4), null);
// 一口の中身は、どの審査員も六つを同じ重さで見る。
const cup = ["aroma", "taste", "smoke", "draw", "duration", "heatStability"].reduce((n, key) => n + first[key], 0) / 6;
assert(Math.abs(tastingScore(cs, 1, 80) - (64 + cup * .2)) < 1e-8);
assert.equal(tastingScore(cs, 0, 80), 80);
assert.equal(tastingScore({ ...cs, tastingVersion: undefined }, 1, 80), 80);
assert.equal(tastingScore({ ...cs, careHistory: [] }, 3, 80), 80);
assert.equal(tastingAt({ ...cs, careHistory: [{ score: 50, inZone: false }] }, 2), null);
// 再挑戦は、工程の減点から上限までを審査の時だけ戻す。試喫の感想も実測値も変えない。
for (const [level, rate, cap] of [[1, .2, 2], [2, .3, 4]]) {
  const assisted = { ...clone(cs), retryAssist: true, retryAssistLevel: level };
  const saved = clone(assisted);
  for (const round of [1, 2, 3]) {
    assert.deepEqual(tastingAt(assisted, round), tastingAt(cs, round));
    for (const [common, relief] of [[0, 0], [60, cap], [95, 5 * rate], [100, 0]]) {
      const normal = tastingScore(cs, round, common);
      const easier = tastingScore(assisted, round, common);
      assert(Math.abs(easier - normal - relief * .8) < 1e-8);
      assert.equal(tastingScore({ ...assisted, failed: true }, round, common), normal);
    }
  }
  assert.equal(tastingScore(assisted, 0, 70), 70);
  assert.equal(tastingScore({ ...assisted, tastingVersion: undefined }, 3, 70), 70);
  assert.deepEqual(assisted, saved);
}
const flavor = session();
Object.assign(flavor.pull.tasting, { aroma: 40, taste: 25 });
assert(tastingScore(flavor, 1, 80) < tastingScore(cs, 1, 80));
Object.assign(flavor.pull.tasting, { aroma: 87, taste: 100 });
Object.assign(flavor.pull, { temp: .59, thermal: 77 });
assert.deepEqual(tastingAt(flavor, 1), first, "十分な濃さを超えても加点せず、適温内の上下も同格");

const fast = session(), slow = session();
fast.pack = "fluffy";
slow.pack = "firm";
slow.pull.tasting.duration += 10;
assert(tastingAt(fast, 1).aroma > tastingAt(slow, 1).aroma);
assert(tastingAt(fast, 3).aroma < tastingAt(slow, 3).aroma);
assert(tastingAt(fast, 3).faded && !tastingAt(slow, 3).faded);
assert.match(improvementOf(fast), /均等に詰め/);
assert(tastingScore(slow, 3, 85) > tastingScore(fast, 3, 85));

const restored = clone(cs);
restored.careHistory[0] = hot;
const hotCup = tastingAt(restored, 2);
assert(hotCup.draw < first.draw);
assert(tastingAt(restored, 3).recovered);
assert(tastingAt(restored, 3).heatStability > hotCup.heatStability);
assert(tastingScore(restored, 3, 80) > tastingScore(restored, 2, 80));
restored.careHistory[1] = cold;
restored.stats.aroma = 0;
assert(tastingAt(restored, 3).smoke < hotCup.smoke);
assert.deepEqual(tastingAt(restored, 2), hotCup);
assert.deepEqual(tastingAt(restored, 1), first, "調整で最初の香りを上書きしない");
assert.deepEqual(tastingAt({ ...restored, careHistory: [{ ...hot, score: 30, extraPulls: 2 }] }, 2),
  hotCup, "熱の判定に吸いすぎの減点を重ねない");
assert.equal(sakuraiMine(cs, 1), Math.round(100 * tastingScore(cs, 1, (5 * 82 + 3 * 95) / 8)) / 100);
assert(chapterFourQuality(cs, 3) > chapterFourQuality(restored, 3));
for (const style of ["classic", "sakurai"]) {
  const attempt = {};
  beginCh1Votes(attempt, { style });
  for (let r = 0; r < 3; r++) assert(castCh1Votes(attempt, r, cs));
  const loaded = clone(attempt);
  assert(castCh1Votes(loaded, 3, clone(cs)));
  assert(castCh1Votes(attempt, 3, cs));
  assert(!castCh1Votes(loaded, 3, cs));
  assert.deepEqual(loaded, attempt);
  const { votes, lastPoint, result } = loaded.voteAttempt;
  for (const row of Object.values(votes)) assert.equal(sum(row), 10);
  assert.equal(lastPoint, "hajime");
  assert.equal(result.rows.reduce((n, row) => n + row.points, 0), 34);
}
// 同じ工程点・対戦相手でも試喫が実際の投票に効く。途中保存で試喫順や票は変えない。
for (const [chapter, rules] of [[2, chapterTwo], [3, chapterThree]]) {
  const state = Object.assign(newState(), { chapter, weatherSeed: 1 });
  const start = rules.startAttempt(state, { ...session(), chapter });
  assert.equal(start.finalOnly, true);
  function pointsFor(value, finalOnly) {
    const p = clone(start);
    if (!finalOnly) {
      delete p.finalOnly;
      p.comparisonBallot = true;
    }
    Object.assign(p.craft.pull.tasting, { aroma: value, smoke: value, draw: value,
      duration: value, heatStability: value, burnRisk: 100 - value });
    for (let r = 0; r < 3; r++) assert(rules.castVotes(p, r, 85));
    if (finalOnly) {
      assert.deepEqual(p.roundVotes, [null, null, null]);
      for (const row of Object.values(p.votes)) assert.equal(sum(row), 0);
      assert.deepEqual(p.judged, p.votes);
    }
    const restored = clone(p);
    // 最終投票だけの試合では本番同様に完成品の総合点を使う。途中投票の旧方式は従来の固定点でも比較する。
    const performance = finalOnly ? p.craft.total : 85;
    assert(rules.castVotes(restored, 3, performance));
    assert(rules.castVotes(p, 3, performance));
    assert.deepEqual(restored.tastingPlan, p.tastingPlan);
    assert.deepEqual(restored.judged, p.judged);
    assert.deepEqual(restored.votes, p.votes);
    if (finalOnly) {
      for (const row of Object.values(p.judged)) assert.deepEqual(Object.values(row).sort(), [1, 2, 3, 4]);
    }
    for (const row of Object.values(p.votes)) assert.equal(sum(row), 10);
    return Object.values(p.judged).reduce((n, row) => n + row.hajime, 0);
  }
  for (const finalOnly of [true, false]) {
    assert(pointsFor(85, finalOnly) > pointsFor(20, finalOnly), `第${chapter}章 finalOnly=${finalOnly}`);
  }
}
console.log("PASS: tasting, shared scores, heat recovery, flavor evolution, saved ballots and vote budgets");
