// 試遊の一台だけで完結する第1章の大会。ストーリーの進行やセーブには触れない。
import { CH1_CONTESTANTS, CH1_JUDGES, CH1_RIVALS, CH1_WEIGHTS, beginCh1Votes, castCh1Votes,
  ch1Parts, ch1BeforeLastStandings } from "../craft/ch1-votes.js";
import { drawRivalForm, rivalScores, voteTotals } from "../chapters/tournament-ballot.js";
import { computeShisha } from "../craft/score.js";
import { drawMatchBonus } from "../craft/draw-feel.js";
import { JUDGE_VIEWS, judgeDeductionReason, judgeComment, feedbackLine, commentaryLine, evaluationOf } from "../craft/feedback.js";
import { ballotFlavorComment, ballotTemperatureComment, ballotRankComment, ballotDrawComment } from "../craft/judge-ballot-comment.js";
import { tournamentResultReason } from "../craft/tournament-result-reason.js";

export { CH1_CONTESTANTS, CH1_JUDGES };

const LABELS = ["準備", "提供", "調整1回目", "調整2回目"];
const PARTS = [["holes", "穴あけ"], ["heat", "炭焼き"], ["shisha", "完成品"], ["care1", "調整1"], ["care2", "調整2"]];
const sum = values => values.reduce((a, b) => a + b, 0);

// 中間発表は本編と同じく同点同順位。最終回は最後の1点の前後とも本編が決めた同点判定を使う。
function board(votes, base, previous = [], standings = null) {
  const totals = voteTotals(votes, CH1_JUDGES, CH1_CONTESTANTS, base);
  const rows = standings ?? CH1_CONTESTANTS.map(id => ({
    id, points: totals[id], rank: 1 + CH1_CONTESTANTS.filter(other => totals[other] > totals[id]).length,
  })).sort((a, b) => b.points - a.points);
  return rows.map(row => ({
    ...row,
    delta: row.points - (previous.find(item => item.id === row.id)?.points ?? base[row.id]),
    votes: Object.fromEntries(CH1_JUDGES.map(judge => [judge, votes[judge][row.id]])),
  }));
}

// 自由配合への講評は最初の一度だけ。提供と調整の温度は本編と同じ順番の審査員が話す。
function comment(id, round, craft, points) {
  if (round === 1) {
    if (id === "sensu") return "……準備だけでは、票は入れん。";
    if (id === "uezono") return ballotFlavorComment(id, craft.mix) || feedbackLine(id, "default", evaluationOf(craft.heat.score));
    return feedbackLine(id, "heat", evaluationOf(craft.heat.score));
  }
  const result = round === 2 ? craft.pull : craft.careHistory[round - 3];
  const evaluation = evaluationOf(result?.score);
  if (CH1_JUDGES[round % CH1_JUDGES.length] === id) {
    const temperature = ballotTemperatureComment(id, round, craft);
    if (temperature) return temperature;
  }
  if (round === 4 && id === "sensu") return ballotRankComment(id, craft.rank) || judgeComment(craft);
  const draw = ballotDrawComment(id, round, craft, [{ id: "hajime", points: points.hajime }]);
  if (draw) return draw;
  if (round === 4 && id === "uezono") return judgeComment(craft);
  if (round === 2 && id === "dr_charcoal" && Number.isFinite(craft.parts.holes)) {
    return feedbackLine(id, "holes", evaluationOf(craft.parts.holes));
  }
  if (round === 3 && id === "dr_charcoal") return commentaryLine(id, "care", !!result?.inZone);
  return feedbackLine(id, round === 2 ? "pull" : "care", evaluation);
}

// 既定の審査方式は各人の評価点を保存しない。講評用に本編の配点で再現し、票は必ず確定した記録から読む。
function review(id, round, craft, progress, votes) {
  const weights = CH1_WEIGHTS[id], limit = round + 1;
  const breakdown = PARTS.slice(0, limit).map(([key, label], i) => ({
    id: key, label, weight: weights[i], score: craft.parts[key],
  })).filter(row => Number.isFinite(row.score));
  const drawBonus = drawMatchBonus(id, round - 1, craft);
  const mine = sum(breakdown.map(row => row.score * row.weight)) / sum(breakdown.map(row => row.weight));
  const rivals = Object.fromEntries(Object.entries(CH1_RIVALS).map(([player, values]) =>
    [player, sum(values.slice(0, limit).map((value, i) => value * weights[i])) / sum(weights.slice(0, limit))]));
  const scores = { ...rivalScores(rivals, progress.rivalForm), hajime: mine + drawBonus };
  const pick = progress.picks[round - 1][id];
  const points = Object.fromEntries(CH1_CONTESTANTS.map(player => [player, pick.points[player] ?? 0]));
  return {
    id, axis: JUDGE_VIEWS[id].axis, line: comment(id, round, craft, points),
    points, spent: sum(Object.values(points)), remaining: 10 - sum(Object.values(votes[id])),
    scores, drawBonus, breakdown, deduction: judgeDeductionReason(craft, id).text,
  };
}

export function createTournament({ weatherSeed = 0 } = {}) {
  const attempt = {};
  const progress = beginCh1Votes(attempt, {
    style: "classic", rivalForm: drawRivalForm(Object.keys(CH1_RIVALS), weatherSeed, 1, 1),
  });
  const rounds = [];
  let result = null;

  // 提供後に準備と提供を続けて審査し、調整後に1回ずつ。最終回は finalize 済みの一台を受け取る。
  function cast(cs) {
    if (result || !cs || cs.failed) return null;
    const index = rounds.length;
    const before = rounds.at(-1)?.rows ?? board(progress.votes, progress.baseVotes);
    // 調整で完成品の出来も変わる。途中経過を cs.stats に書き込むと最終評価に残ってしまう。
    const stats = index === 0 ? null : cs.stats ?? computeShisha(cs);
    const craft = { ...cs, stats };
    const parts = ch1Parts(craft, index);
    craft.parts = Object.fromEntries(PARTS.slice(0, index + 2).map(([id], i) => [id, parts[i]]));
    if (!castCh1Votes(attempt, index, craft)) return null;

    const round = index + 1;
    const votes = structuredClone(progress.beforeLast ?? progress.votes);
    const beforeLast = ch1BeforeLastStandings(progress, cs.total);
    const rows = board(votes, progress.baseVotes, before, beforeLast);
    const judges = CH1_JUDGES.map(id => review(id, round, craft, progress, votes));
    const current = { round, label: LABELS[index], before, rows, votes, judges, parts: craft.parts,
      rank: rows.find(row => row.id === "hajime").rank };
    rounds.push(current);
    if (progress.result) {
      const final = progress.result;
      result = {
        ...final, rows: board(final.votes, final.baseVotes, rows, final.rows),
        reason: tournamentResultReason(final.rows, { rounds: progress.picks, beforeLast }),
      };
    }
    return current;
  }

  return { cast, rounds, get result() { return result; } };
}
