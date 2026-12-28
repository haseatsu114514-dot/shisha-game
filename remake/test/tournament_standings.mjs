import assert from "node:assert/strict";
import * as ch2 from "../js/chapters/ch2-tournament-state.js";
import * as ch3 from "../js/chapters/ch3-tournament-state.js";
import { initialBaseVotes } from "../js/chapters/tournament-base-votes.js";
import { CH4_CONTESTANTS, chapterFourStandings, CH4_JUDGES } from "../js/chapters/ch4-tournament-state.js";
import { beginCh1Votes, castCh1Votes, CH1_CONTESTANTS } from "../js/craft/ch1-votes.js";
import { newState } from "../js/core/state.js";
import { tournamentRoulette, tournamentStandings } from "../js/chapters/tournament-standings.js";

const freeze = value => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
for (const chapter of [ch2, ch3]) {
  const ids = chapter.CONTESTANTS;
  const [a, b, c, d] = ids;
  const [j1, j2, j3] = chapter.JUDGES;
  // 総票はqualityに優先し、同票だけquality、両方同じなら出場順で決まる。
  const p = freeze({ votes: {
    [j1]: { [a]: 2, [b]: 1, [c]: 2, [d]: 1 },
    [j2]: { [a]: 1, [b]: 2, [c]: 0, [d]: 2 },
    [j3]: {},
  }, quality: { [a]: 80, [b]: 81, [c]: 100, [d]: 81 } });
  const before = JSON.stringify(p);
  const expected = [
    { id: b, rank: 1, points: 3 }, { id: d, rank: 2, points: 3 },
    { id: a, rank: 3, points: 3 }, { id: c, rank: 4, points: 2 },
  ];
  assert.deepEqual(chapter.standings(p), expected);
  assert.deepEqual(chapter.standings(JSON.parse(before)), expected, "JSON読戻しでも順位を保つ");
  assert.equal(JSON.stringify(p), before, "保存状態を改変しない");

  // 途中投票・欠落した審査員／選手・qualityなしは既存どおり0票として扱う。
  assert.deepEqual(chapter.standings(freeze({ votes: { [j1]: { [d]: 1 } } })), [
    { id: d, rank: 1, points: 1 },
    ...[a, b, c].map((id, i) => ({ id, rank: i + 2, points: 0 })),
  ]);
  for (const empty of [{ votes: {} }, { votes: { [j1]: null }, quality: {} },
    { votes: { [j1]: { [a]: null, [b]: false, [c]: 0 } }, quality: { [d]: null } }]) {
    assert.deepEqual(chapter.standings(freeze(empty)), ids.map((id, i) => ({ id, rank: i + 1, points: 0 })));
  }
  // votes全体の欠落は呼出側の契約違反。今回の抽出で黙って補完しない。
  assert.throws(() => chapter.standings({}), TypeError);
  assert.throws(() => chapter.standings({ votes: null }), TypeError);
  const rows = chapter.standings(p);
  rows[0].points = -1;
  rows.reverse();
  assert.deepEqual(chapter.standings(p), expected, "呼出しごとに独立した結果を返す");
}
assert.deepEqual(ch2.CONTESTANTS, ["hajime", "ageha", "kumicho", "kuraudo"]);
assert.deepEqual(ch3.CONTESTANTS, ["hajime", "ayatori", "steve", "volk"]);
const many = Array.from({ length: 31 }, (_, index) => `contestant_${index}`);
assert(tournamentStandings({ votes: {}, baseVotes: initialBaseVotes(many) }, many, []).every(row => row.points === 1),
  "出場者が審査員の30点を超えても基礎票で最低1票を保つ");
// 決選は審査の票を見て、確定順位の先頭を発表。接戦用に詰めた見せる票から逆算しない。
for (const closeRace of [true, false]) {
  for (const [scores, winner] of [[[67, 83, 100, 88, 86], "adam"], [[100, 73, 89, 100, 99], "hajime"]]) {
    const attempt = {}, p = beginCh1Votes(attempt, { closeRace });
    const [a, b, c, d, e] = scores;
    const craft = { holes: { score: a }, heat: { score: b }, stats: { craftQuality: c },
      careHistory: [{ score: d }, { score: e }], total: (a + b + c + d + e) / 5 };
    for (let round = 0; round < 4; round++) {
      assert.equal(tournamentRoulette(p, CH1_CONTESTANTS), null);
      castCh1Votes(attempt, round, craft);
    }
    const expected = { finalists: ["adam", "hajime"], winner, runoff: true };
    assert.equal(p.result.rows[0].points === p.result.rows[1].points, !closeRace);
    assert.deepEqual(tournamentRoulette(freeze(p), CH1_CONTESTANTS), expected);
    assert.deepEqual(tournamentRoulette(JSON.parse(JSON.stringify(p)), CH1_CONTESTANTS), expected);
    assert.equal(tournamentRoulette({ ...p, voted: 3 }, CH1_CONTESTANTS), null);
    assert.equal(tournamentRoulette({ ...p, result: { ...p.result, failure: "burnt" } }, CH1_CONTESTANTS), null);
    if (closeRace) assert.equal(tournamentRoulette({ ...p, judged: {} }, CH1_CONTESTANTS), null);
  }
}
// 新規試合・最後に全票を入れる方式。主人公の有無も、支払済み賞金も変えない。
// 第2章は、吸い感の好みで審査員の一番が分かれて決選になる（好みが付かない一台なら、三人とも同じ順に入れる）。
for (const [chapter, api, weatherSeed, total, waterResult, finalists, winner] of [
  [2, ch2, 1, 89.5, { drawFeel: "重い", resistance: 1 }, ["hajime", "kuraudo"], "hajime"],
  [3, ch3, 1, 89, null, ["hajime", "steve"], "steve"],
  [3, ch3, 24, 68, null, ["steve", "volk"], "volk"],
]) {
  const s = Object.assign(newState(), { chapter, weatherSeed, day: chapter === 2 ? 28 : 42, money: 8000 });
  const p = api.startAttempt(s, { careHistory: [{ score: total }, { score: total }], total, waterResult });
  p.step = 11;
  for (let i = 0; i < 4; i++) api.castVotes(p, i, total);
  api.recordResult(s, total);
  const saved = JSON.stringify(s);
  assert.deepEqual(tournamentRoulette(p, api.CONTESTANTS), { finalists, winner, runoff: true });
  const loaded = JSON.parse(saved), restored = api.tournamentProgress(loaded);
  assert.deepEqual(tournamentRoulette(restored, api.CONTESTANTS), { finalists, winner, runoff: true });
  assert.equal(api.recordResult(loaded, total).rows[0].id, winner);
  assert.equal(JSON.stringify(loaded), saved);
  assert.equal(JSON.stringify(s), saved);
}
// 旧方式の4人・3人同票も必ず1位に停止。2位以下の同票は全員を表示し、記録の不整合には出さない。
for (const points of [[3, 3, 3, 1], [3, 3, 3, 3], [4, 2, 2, 2], [0, 0, 0, 0]]) {
  const ids = CH4_CONTESTANTS, votes = Object.fromEntries(CH4_JUDGES.map(judge =>
    [judge, Object.fromEntries(ids.map((id, i) => [id, points[i]]))]));
  const p = { rulesVersion: 5, voted: 4, votes, quality: { master_hookah: 97, hajime: 95 } };
  const rows = chapterFourStandings(p), rank = rows.find(row => row.id === "hajime").rank;
  p.result = { rows, rank, win: rank === 1 };
  const expected = points[0] === 3 ? { finalists: ids.filter((id, i) => points[i] === 3), winner: "master_hookah", runoff: true }
    : points[0] === 4 ? { finalists: ids, winner: "hajime", runoff: false } : null;
  assert.deepEqual(tournamentRoulette(freeze(p), ids), expected);
  assert.equal(tournamentRoulette({ ...p, result: { ...p.result, win: rank !== 1 } }, ids), null);
}
console.log("tournament_standings: ok (chapters 1–4, tied and untied)");
