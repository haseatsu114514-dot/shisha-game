// 第2・3章の順位集計。投票・quality・保存状態は呼び出し元が持つ。
// 総票 → quality → 指定の同点順（既定はID順）で順位を決め、入力の配列・票は変更しない。
import { voteTotals } from "./tournament-ballot.js";
import { baseVoteOf } from "./tournament-base-votes.js";
export function tournamentStandings(p, contestants, judges, tie = (a, b) => a.localeCompare(b)) {
  const points = Object.fromEntries(contestants.map(id => [id,
    baseVoteOf(p, id) + judges.reduce((sum, judge) => sum + (p.votes[judge]?.[id] || 0), 0)]));
  return [...contestants].sort((a, b) => points[b] - points[a]
    || (p.quality?.[b] || 0) - (p.quality?.[a] || 0) || tie(a, b))
    .map((id, index) => ({ id, rank: index + 1, points: points[id] }));
}

/**
 * 第1〜4章の優勝発表。単独首位なら全員、同率首位なら該当選手だけで回す。勝者は賞金・物語と同じ確定済みの1位。再採点も抽選も行わない。
 * 接戦表示は審査票の差を縮め、同票にも差をつける。審査票のある試合では元の同率首位を拾う。
 * 旧試合は記録された持ち点だけを見る。途中経過・未完・整合しない記録には使わない。
 */
export function tournamentRoulette(p, contestants) {
  const result = p?.result, rows = result?.rows;
  if (!Array.isArray(contestants) || contestants.length !== 4 || new Set(contestants).size !== 4
      || p?.voted !== 4 || result?.failure || p.failure || p.craft?.failed || !Array.isArray(rows) || rows.length !== contestants.length
      || !Number.isInteger(result.rank) || (typeof result.win === "boolean" && result.win !== (result.rank === 1))
      || rows.some((row, i) => row?.rank !== i + 1 || !Number.isInteger(row.points) || row.points < 0
        || (i > 0 && row.points > rows[i - 1].points))
      || !contestants.every(id => rows.some(row => row.id === id))
      || rows[result.rank - 1]?.id !== "hajime") return null;
  if (p.closeRace && (!p.judged || Object.values(p.judged).some(ballot =>
    contestants.some(id => !Number.isInteger(ballot?.[id]) || ballot[id] < 0)))) return null;
  const points = p.closeRace
    ? voteTotals(p.judged, Object.keys(p.judged), contestants, p.baseVotes || {})
    : Object.fromEntries(rows.map(row => [row.id, row.points]));
  const scores = Object.values(points);
  if (scores.some(score => !Number.isInteger(score) || score < 0)
      || scores.reduce((n, v) => n + v, 0) !== rows.reduce((n, row) => n + row.points, 0)) return null;
  const highest = Math.max(...scores);
  const finalists = contestants.filter(id => points[id] === highest);
  const winner = rows[0].id;
  if (highest <= 0 || !finalists.includes(winner)) return null;
  const runoff = finalists.length > 1;
  return { finalists: runoff ? finalists : [...contestants], winner, runoff };
}
