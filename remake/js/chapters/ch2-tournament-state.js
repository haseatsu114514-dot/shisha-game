import { likingPoints } from "../craft/judge-liking.js";
import { finishTournamentStep } from "./tournament-finish-step.js";
import { tournamentResources, restoreTournamentResources, recoverTournamentResources } from "./tournament-resource-snapshot.js";
import { tastingScore } from "../craft/tasting.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { tournamentStandings } from "./tournament-standings.js";
import { drawRivalForm, rivalScores, tournamentBallot, judgeSpendPlan, roundPick, closeRaceVotes, STANDARD_SPEND,
  finalOnlyPick, passFinalOnlyRound } from "./tournament-ballot.js";
import { initialBaseVotes } from "./tournament-base-votes.js";
import { liftRivalScore, observeRivalScore } from "../core/ngplus-difficulty.js";
// 第2章の保存境界と持ち点。第1章のstate.tournament/固定逆転票には触れない。
import { payTournamentPrize } from "./tournament-prize.js";

// 新たに優勝したときの賞金。受け取り済みの旧セーブは当時の入金額を保つ。
export const CH2_PRIZE = 100000;
export const CONTESTANTS = ["hajime", "ageha", "kumicho", "kuraudo"];
export const JUDGES = ["samechan", "dr_charcoal", "sensu"];
const LEGACY_JUDGES = ["uezono", "dr_charcoal", "sensu"];
export const chapterTwoJudges = progress => progress?.votes?.uezono ? LEGACY_JUDGES : JUDGES;
export const SPEND = STANDARD_SPEND;
// 章2の比較用の出来であり、キャラクターの能力値ではない。審査員ごとの差は好み（craft/judge-liking.js）だけで付く。
// 2026-11-20（#3916・WIN10）: ふつうの腕前の優勝率を約6割にするため、3人とも77/80/78から+6した
// （`node remake/tools/balance/measure.mjs --chapter 2 --n 300 --seed 1`）。
export const RIVAL_QUALITY = { ageha: 83, kumicho: 86, kuraudo: 84 };
// 最終投票で相手全員の出来に足す点。水位・試喫を含む第2章の初戦は約5割を目安にする。
// 試喫の記録がない旧試合には最終投票の導入時の値を残す。
export const CH2_FINAL_RIVAL_SHIFT = 1.8;
const REGULATION_RIVAL_SHIFT = 5.65; // 15g・30分の新規戦。旧試合の試喫補正はそのまま残す。
const TASTING_RIVAL_SHIFT = 6; // 2026-12-14 再調整（再設計後の採点配分で measure 実測: 通常 .48／イージー .74）

const copy = value => JSON.parse(JSON.stringify(value));
const bounded = value => Math.max(0, Math.min(100, Number(value) || 0));
export const byChapterTwoTie = (a, b) => CONTESTANTS.indexOf(a) - CONTESTANTS.indexOf(b);

export function tournamentProgress(value) {
  if (value.chapter !== 2) throw new Error("第2章の保存ではありません");
  const p = value.flags._ch2_tournament ||= {
    version: 1, stage: "entry", attempts: 0, step: 0, craft: null, rollback: null,
    votes: {}, voted: 0, result: null, history: [], entry: null, prizePaid: false,
  };
  const invalid = field => { throw new ChapterSaveError(2, "県大会の保存地点を確認できません", "_ch2_tournament." + field); };
  if (p.version !== 1) invalid("version");
  if (!Number.isInteger(p.step) || p.step < 0 || p.step > 11) invalid("step");
  if (!Array.isArray(p.history)) invalid("history");
  return p;
}

export function resources(value) {
  return tournamentResources(value);
}
export function restoreResources(value, snapshot) {
  restoreTournamentResources(value, snapshot);
}
export function startAttempt(value, craft) {
  const p = tournamentProgress(value);
  if (!p.entry) p.entry = resources(value);
  restoreResources(value, p.entry);
  const judges = chapterTwoJudges(p);
  p.attempts++;
  Object.assign(p, { stage: "craft", step: 0, craft: copy(craft), rollback: null,
    rivalForm: drawRivalForm(Object.keys(RIVAL_QUALITY), value.weatherSeed, 2, p.attempts),
    // 票は最後の一回だけ（FVO01）。比較票は途中の回の仕組みなので使わない。
    personalBallots: true, comparisonBallot: false, closeRace: true, finalOnly: true,
    votes: Object.fromEntries(judges.map(id => [id, Object.fromEntries(CONTESTANTS.map(c => [c, 0]))])),
    judged: Object.fromEntries(judges.map(id => [id, Object.fromEntries(CONTESTANTS.map(c => [c, 0]))])),
    baseVotes: initialBaseVotes(CONTESTANTS), voted: 0, lastVotes: null, roundVotes: [], result: null, failure: null });
  value.phase = "tournament";
  return p;
}
export function recoverStep(value) {
  const p = tournamentProgress(value);
  return recoverTournamentResources(value, p);
}
export function beginStep(value) {
  const p = tournamentProgress(value);
  p.rollback = resources(value);
  return copy(p.craft);
}
export function finishStep(value, craft) {
  const p = tournamentProgress(value);
  return finishTournamentStep(p, craft);
}

/**
 * 1回投入した点は保存後も戻らない。各審査員の累計を常に10以内にする。
 * 最終評価だけの試合（p.finalOnly・FVO01）は、途中の3回は票を入れずに回だけ進め、最後に4台を並べて 4・3・2・1 点を配る。
 */
export function castVotes(p, round, performance, carryP = 0) {
  if (round !== p.voted || round < 0 || round >= SPEND.length) return false;
  if (passFinalOnlyRound(p, round, SPEND.length)) return true;
  const shift = !p.finalOnly ? 0 : p.craft?.tournamentFormat ? REGULATION_RIVAL_SHIFT
    : p.craft?.tastingVersion === 1 ? TASTING_RIVAL_SHIFT : CH2_FINAL_RIVAL_SHIFT;
  const rivals = Object.fromEntries(Object.entries(rivalScores(RIVAL_QUALITY, p.rivalForm)).map(([id, base]) => {
    const lifted = liftRivalScore(base, carryP, 2);
    observeRivalScore(base, carryP, 2, lifted);
    return [id, lifted + shift];
  }));
  const common = { ...rivals, hajime: bounded(performance) };
  // 出来は誰が見ても同じ。一口吸う提供の回からは、審査員ごとの好みの分だけ評価が分かれる。
  const cups = { ...common, hajime: tastingScore(p.craft, round, common.hajime) };
  const lastVotes = {}, judges = chapterTwoJudges(p), prefer = {}, amounts = {};
  for (const [judgeIndex, judge] of judges.entries()) {
    const views = Object.fromEntries(CONTESTANTS.map(id => [id, cups[id] + (round ? likingPoints(judge, p.craft, id) : 0)]));
    const scoreOf = id => views[id];
    const [first, second] = tournamentBallot(
      CONTESTANTS, judgeIndex, round, scoreOf, byChapterTwoTie,
      p.comparisonBallot, p.rivalForm,
    );
    const amount = p.finalOnly ? 10 : judgeSpendPlan(p, judge)[round], row = p.votes[judge];
    const available = 10 - Object.values(row).reduce((sum, n) => sum + n, 0);
    if (available < amount) throw new ChapterSaveError(2, "審査員の持ち点が不足しています", "_ch2_tournament.votes." + judge);
    prefer[judge] = [...CONTESTANTS].sort((a, b) => scoreOf(b) - scoreOf(a) || byChapterTwoTie(a, b));
    // 表示専用（#909）。この回に誰へ何点入れたか。得点・順位の計算には使わない。
    lastVotes[judge] = p.finalOnly ? finalOnlyPick(prefer[judge], amount) : roundPick(first, second, amount);
    amounts[judge] = amount;
  }
  p.quality = common;
  // 接戦の試合（VBD04）は、審査の票で順位を決め、見せる票は差を詰めて配る。
  const shown = closeRaceVotes(p, { judges, contestants: CONTESTANTS, picks: lastVotes, prefer, amounts,
    final: round === SPEND.length - 1, rank: judged => standings({ ...p, votes: judged }).map(row => row.id) });
  // 全審査員の持ち点を確認できてから、この一回分をまとめて確定する。
  for (const judge of judges) {
    for (const [id, amount] of Object.entries(shown[judge].points)) p.votes[judge][id] += amount;
  }
  p.lastVotes = shown;
  (p.roundVotes ||= [])[round] = shown;
  p.voted++;
  return true;
}
export function standings(p) {
  return tournamentStandings(p, CONTESTANTS, chapterTwoJudges(p), byChapterTwoTie);
}
export function recordResult(value, total) {
  const p = tournamentProgress(value);
  if (p.result) return p.result;
  if (p.voted !== 4 || p.craft?.careHistory?.length !== 2)
    throw new ChapterSaveError(2, "提供と2回の調整が未完了です", "_ch2_tournament.voted / craft.careHistory");
  const rows = standings(p);
  p.result = { attempt: p.attempts, total, rank: rows.find(row => row.id === "hajime").rank,
    rows, votes: copy(p.votes), baseVotes: copy(p.baseVotes || {}), careHistory: copy(p.craft.careHistory) };
  // 賞金は優勝の確定と同じ更新で一度だけ渡す（再挑戦・LOADで二重に付けない）。
  payTournamentPrize(value, p, p.result.rank, CH2_PRIZE);
  p.history.push(copy(p.result));
  return p.result;
}

