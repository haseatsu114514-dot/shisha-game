// GRAND SMOKE: 一試合・一台。工程確定前の消費と確定済みの実績を分けて保存する。
import { drawMatchBonus } from "../craft/draw-feel.js";
import { difficultyForRun, liftRivalScore, observeRivalScore } from "../core/ngplus-difficulty.js";
import { difficultyEvidence } from "../core/cycle-start.js";
import { tastingScore } from "../craft/tasting.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { drawRivalForm, rivalScores, tournamentBallot, judgeSpendPlan, roundPick, closeRaceVotes, STANDARD_SPEND } from "./tournament-ballot.js";
import { initialBaseVotes, baseVoteOf } from "./tournament-base-votes.js";

export const CH4_CONTESTANTS = Object.freeze(["hajime", "naru", "master_hookah", "sheikh"]);
const LEGACY_JUDGES = Object.freeze(["sensu", "da_silva", "emil"]);
export const CH4_JUDGES = Object.freeze([...LEGACY_JUDGES, "dr_charcoal"]);
// 2026-11-03「3・4章を難しく調整」: なるの中盤、シェイクの終盤を強める暫定値（版2・版3）。
// 配点は2/3/2/3を保持。最後40%の案は、相手の固定順位を生むため採用しない。
// 途中の旧保存は旧基準を保持し、新しい一台から最新の版で競う。
// 版4（2026-11-20 #3916・WIN12「大会自体、7.6.5.3割」）: 版2・版3はふつうの腕前で約6%と厳しすぎたため、
// 3人の曲線を各回−2.5にして約3割にした（`node remake/tools/balance/measure.mjs --chapter 4 --n 300 --seed 1`）。
export const CH4_RULES_VERSION = 5;
// 世界大会では元の工程別の実力を4割残す（なるの中盤、シェイクの終盤）。
export const CH4_RIVAL_FORM_SHARE = 0.6;
// 穴・熱・提供・調整1・調整2・最終総合。博士は火と、調整後の煙の安定を重く見る。
export const CH4_JUDGE_WEIGHTS = Object.freeze({
  sensu: Object.freeze([15, 15, 15, 15, 15, 25]),
  da_silva: Object.freeze([15, 25, 15, 15, 15, 15]),
  emil: Object.freeze([15, 15, 15, 15, 25, 15]),
  dr_charcoal: Object.freeze([10, 25, 10, 20, 25, 10]),
});
// 世界大会の基礎点は4席の工程比重を平均。専門点で一人ずつの違いを出す。
const CH4_COMMON_WEIGHTS = CH4_JUDGE_WEIGHTS.sensu.map((_, i) =>
  CH4_JUDGES.reduce((sum, id) => sum + CH4_JUDGE_WEIGHTS[id][i], 0) / CH4_JUDGES.length);
export const CH4_LEGACY_RIVAL_CURVE = Object.freeze({
  naru: Object.freeze([86, 91, 92, 87.5]),
  master_hookah: Object.freeze([87, 87, 87, 87]),
  sheikh: Object.freeze([88, 88, 88, 88]),
});
// 版2・版3の曲線。途中の版2・版3の保存はこの値のまま最後まで進む。
export const CH4_V3_RIVAL_CURVE = Object.freeze({
  naru: Object.freeze([87, 94, 94.5, 92.5]),
  master_hookah: Object.freeze([87.5, 87.5, 87.5, 87.5]),
  sheikh: Object.freeze([90, 88, 88.25, 94]),
});
// 版4の曲線（版3から各回−2.5。形＝なるの中盤・シェイクの終盤の強さは同じ）。
export const CH4_RIVAL_CURVE = Object.freeze({
  naru: Object.freeze([84.5, 91.5, 92, 90]),
  master_hookah: Object.freeze([85, 85, 85, 85]),
  sheikh: Object.freeze([87.5, 85.5, 85.75, 91.5]),
});
// 互換用: 最後の票の値。
export const CH4_RIVAL_QUALITY = Object.freeze(Object.fromEntries(
  Object.entries(CH4_RIVAL_CURVE).map(([id, curve]) => [id, curve.at(-1)])));
export const CH4_LEGACY_SPEND = STANDARD_SPEND;
export const CH4_SPEND = STANDARD_SPEND;
export const CH4_CRAFT_STEP_COUNT = 11;
// 第4章の投票確定地点。工程確定と同時に投入し、最後の票で結果も確定する。
export const CH4_VOTE_AFTER_STEPS = Object.freeze([8, 9, 10, 11]);
const rulesVersion = p => p.rulesVersion === undefined ? 1 : p.rulesVersion;
export const chapterFourJudges = p => !p || rulesVersion(p) >= 5 ? CH4_JUDGES : LEGACY_JUDGES;
function rulesFor(p) {
  const version = rulesVersion(p);
  if (!Number.isInteger(version) || version < 1 || version > CH4_RULES_VERSION)
    throw new ChapterSaveError(4, "世界大会の採点規則を確認できません", "_ch4.match.rulesVersion");
  return version === 1 ? { curve: CH4_LEGACY_RIVAL_CURVE }
    : { curve: version >= 4 ? CH4_RIVAL_CURVE : CH4_V3_RIVAL_CURVE };
}
const clone = value => structuredClone(value);
// 同点時の並びは改名前（wang）の文字列順を保つ。
const tieKey = id => id === "master_hookah" ? "wang" : id;
const byTie = (a, b) => tieKey(a).localeCompare(tieKey(b));
const resources = value => clone(Object.fromEntries(["flavorStock", "stamina", "equip", "recipes", "stats"].map(key => [key, value[key]])));
const restore = (value, snapshot) => Object.assign(value, clone(snapshot));
const emptyVotes = () => Object.fromEntries(CH4_JUDGES.map(judge => [judge,
  Object.fromEntries(CH4_CONTESTANTS.map(id => [id, 0]))]));

export function chapterFourMatch(value) {
  const progress = value?.flags?._ch4;
  if (value?.chapter !== 4) throw new Error("第4章の保存ではありません");
  if (!progress) throw new ChapterSaveError(4, "第4章の保存ではありません", "_ch4");
  const p = progress.match ||= { version: 1, rulesVersion: CH4_RULES_VERSION, step: 0, craft: null, rollback: null, entry: null,
    votes: emptyVotes(), voted: 0, result: null, history: [] };
  const invalid = field => { throw new ChapterSaveError(4, "世界大会の制作保存を確認できません", "_ch4.match." + field); };
  if (p.version !== 1) invalid("version");
  if (!Number.isInteger(p.step) || p.step < 0 || p.step > CH4_CRAFT_STEP_COUNT) invalid("step");
  if (!Number.isInteger(p.voted) || p.voted < 0 || p.voted > CH4_SPEND.length) invalid("voted");
  if (!Array.isArray(p.history)) invalid("history");
  rulesFor(p);
  return p;
}

export function startChapterFourCraft(value, craft) {
  const p = chapterFourMatch(value);
  // 入場（開始場面の読了）と制作開始（craft の作成）は別の確定地点。
  if (!chapterFourCraftStartReady(value, p)) return false;
  if (p.craft) return p;
  p.entry ||= resources(value);
  p.rulesVersion = CH4_RULES_VERSION;
  p.votes = emptyVotes();
  p.judged = emptyVotes();
  p.personalBallots = true;
  p.comparisonBallot = true;
  p.closeRace = true;
  p.rivalForm = drawRivalForm(Object.keys(CH4_RIVAL_CURVE), value.weatherSeed, 4, p.history.length + 1);
  p.baseVotes = initialBaseVotes(CH4_CONTESTANTS);
  p.craft = clone(craft);
  return p;
}

function chapterFourCraftStartReady(value, p) {
  return value.flags._ch4.part === "tournament" && !!value.flags._ch4.read.ch4_tournament_start && !p.result;
}

/** 3敗後の補助は記録済みの敗北だけを数える。旧保存の挑戦回数から敗北を推定しない。 */
export function chapterFourRetryContext(value) {
  const p = chapterFourMatch(value);
  return { attempts: p.history.length + 1, losses: p.history.filter(entry => entry?.win === false).length,
    retryAssist: false };
}

/** コンティニュー画面で選んだ難易度（WIN14）を、次の一台を始めるまで保存する。0 はノーマル。 */
export function recordChapterFourRetryChoice(value, level) {
  const p = chapterFourMatch(value);
  p.retryChoice = Number.isInteger(level) && level > 0 ? level : 0;
  return p.retryChoice;
}

/** 保存した難易度の選択を一度だけ取り出す。画面の選択を持たない保存（旧版）は null。 */
export function takeChapterFourRetryChoice(value) {
  const p = chapterFourMatch(value);
  if (!Number.isInteger(p.retryChoice)) return null;
  const level = p.retryChoice;
  delete p.retryChoice;
  return level;
}

export function recoverChapterFourStep(value) {
  const p = chapterFourMatch(value);
  // flags._ch4.match の旧形式もそのまま読み、未確定工程の資源だけ戻す。
  if (p.rollback) { restore(value, p.rollback); p.rollback = null; }
  return p;
}

export function beginChapterFourStep(value) {
  const p = chapterFourMatch(value);
  if (!p.craft || p.result || p.step >= CH4_CRAFT_STEP_COUNT)
    throw new ChapterSaveError(4, "世界大会の工程を開始できません", "_ch4.match.craft / result / step");
  p.rollback ||= resources(value);
  return clone(p.craft);
}

function qualityAt(craft, round) {
  // アルミなしのHMS（ロートス等）は穴あけ成績を持たない（score: null）。共通finalizeの
  // 重み再配分と同じく、スキップ時は穴あけを平均から除く。
  const parts = [craft.heat?.score];
  if (!craft.holes?.skipped) parts.unshift(craft.holes?.score);
  if (round >= 1) parts.push(craft.servedQuality);
  if (round >= 2) parts.push(craft.careHistory?.[0]?.score);
  if (round >= 3) parts.push(craft.careHistory?.[1]?.score);
  if (parts.some(score => !Number.isFinite(score) || score < 0 || score > 100))
    throw new ChapterSaveError(4, "世界大会の工程成績が不足しています", "_ch4.match.craft / quality");
  if (round === 3 && (!Number.isFinite(craft.total) || craft.total < 0 || craft.total > 100))
    throw new ChapterSaveError(4, "世界大会の総合成績を確認できません", "_ch4.match.craft.total");
  // 最終投票は共通finalizeの5工程各20%と熟練度等の既存加点を使う。
  return round === 3 ? craft.total : parts.reduce((a, b) => a + b, 0) / parts.length;
}

export function chapterFourJudgeQuality(craft, round, judge) {
  const keys = ["holes", "heat", "served", "care1", "care2", "total"];
  const values = [craft.holes?.score, craft.heat?.score, craft.servedQuality,
    craft.careHistory?.[0]?.score, craft.careHistory?.[1]?.score, craft.total];
  const available = keys.map((key, i) => i).filter(i =>
    (i !== 0 || !craft.holes?.skipped) && (i < 2 || i <= round + 1 || (i === 5 && round === 3)));
  if (available.some(i => !Number.isFinite(values[i]) || values[i] < 0 || values[i] > 100))
    throw new ChapterSaveError(4, "世界大会の工程成績が不足しています", "_ch4.match.craft / judge quality");
  const weights = round && craft.tastingVersion === 1
    ? CH4_COMMON_WEIGHTS : CH4_JUDGE_WEIGHTS[judge];
  const sum = available.reduce((n, i) => n + weights[i], 0);
  const base = available.reduce((n, i) => n + values[i] * weights[i], 0) / sum;
  return tastingScore(craft, round, judge, base);
}

export function chapterFourStandings(p) {
  const judges = chapterFourJudges(p);
  const points = Object.fromEntries(CH4_CONTESTANTS.map(id => [id,
    baseVoteOf(p, id) + judges.reduce((sum, judge) => sum + p.votes[judge][id], 0)]));
  return [...CH4_CONTESTANTS].sort((a, b) => points[b] - points[a]
    || (p.quality?.[b] || 0) - (p.quality?.[a] || 0) || byTie(a, b))
    .map((id, index) => ({ id, rank: index + 1, points: points[id] }));
}

function commitChapterFourVote(p, craft, quality, round) {
  p.quality = quality;
  const picks = {}, prefer = {}, amounts = {}, judges = chapterFourJudges(p);
  for (const [judgeIndex, judge] of judges.entries()) {
    const hajimeScore = rulesVersion(p) >= 3 ? chapterFourJudgeQuality(craft, round, judge) : p.quality.hajime;
    const drawBonus = drawMatchBonus(judge, round, craft);
    const score = id => id === "hajime" ? hajimeScore + drawBonus : p.quality[id];
    const [first, second] = tournamentBallot(
      CH4_CONTESTANTS, judgeIndex, round, score, byTie,
      p.comparisonBallot && rulesVersion(p) >= 4, p.rivalForm,
    );
    amounts[judge] = judgeSpendPlan(p, judge)[round];
    picks[judge] = roundPick(first, second, amounts[judge]);
    prefer[judge] = [...CH4_CONTESTANTS].sort((a, b) => score(b) - score(a) || byTie(a, b));
  }
  // 接戦の試合（VBD04）は、審査の票で順位を決め、見せる票は差を詰めて配る。
  const shown = closeRaceVotes(p, { judges, contestants: CH4_CONTESTANTS, picks, prefer, amounts,
    final: round === STANDARD_SPEND.length - 1, rank: judged => chapterFourStandings({ ...p, votes: judged }).map(row => row.id) });
  const recorded = {};
  for (const judge of judges) {
    const { points } = shown[judge];
    recorded[judge] = { points };
    for (const [id, amount] of Object.entries(points)) p.votes[judge][id] += amount;
  }
  (p.roundVotes ||= [])[round] = recorded;
  p.voted++;
}

function commitChapterFourResult(p, craft) {
  const rows = chapterFourStandings(p);
  const rank = craft.failed ? 4 : rows.find(row => row.id === "hajime").rank;
  p.result = { rulesVersion: rulesVersion(p), win: !craft.failed && rank === 1, rank, total: craft.total, failure: craft.failed || null,
    rows, votes: clone(p.votes), baseVotes: clone(p.baseVotes || {}),
    parts: clone(craft.parts || {}), careHistory: clone(craft.careHistory || []) };
  p.history.push(clone(p.result));
}

export function finishChapterFourStep(value, craft) {
  const p = chapterFourMatch(value);
  if (!p.rollback || p.result || p.step >= CH4_CRAFT_STEP_COUNT)
    throw new ChapterSaveError(4, "世界大会の工程を確定できません", "_ch4.match.rollback / result / step");
  const rules = rulesFor(p), nextStep = p.step + 1;
  const round = CH4_VOTE_AFTER_STEPS.indexOf(nextStep);
  // 検査を先に済ませ、不正な成績・持ち点で工程や一部の票だけを確定しない。
  let quality = null;
  if (!craft.failed && round >= 0) {
    if (p.voted !== round) throw new ChapterSaveError(4, "世界大会の投票順が一致しません", "_ch4.match.voted / step");
    const hajime = qualityAt(craft, round);
    for (const judge of chapterFourJudges(p)) {
      const row = p.votes?.[judge];
      if (!row || CH4_CONTESTANTS.some(id => !Number.isInteger(row[id]) || row[id] < 0)
        || CH4_CONTESTANTS.reduce((sum, id) => sum + row[id], 0)
          !== judgeSpendPlan(p, judge).slice(0, round).reduce((sum, n) => sum + n, 0)) {
        throw new ChapterSaveError(4, "世界大会の持ち点が不足しています", "_ch4.match.votes." + judge);
      }
    }
    const carry = difficultyForRun(value, difficultyEvidence(value));
    const roundScores = Object.fromEntries(Object.entries(rules.curve).map(([id, curve]) => [id, curve[round]]));
    const rivals = rivalScores(roundScores, rulesVersion(p) >= 4 && p.rivalForm, CH4_RIVAL_FORM_SHARE);
    quality = Object.fromEntries(Object.entries(rivals).map(([id, base]) => {
      const lifted = liftRivalScore(base, carry, 4);
      observeRivalScore(base, carry, 4, lifted);
      return [id, lifted];
    }));
    quality.hajime = hajime;
  }
  if (!craft.failed && nextStep === CH4_CRAFT_STEP_COUNT
    && (!craft.pullDone || craft.careHistory?.length !== 2 || !Number.isFinite(craft.total))) {
    throw new ChapterSaveError(4, "提供と二度の調整が未完了です", "_ch4.match.craft.pullDone / careHistory / total");
  }
  p.craft = clone(craft);
  p.rollback = null;
  p.step = nextStep;
  if (quality) commitChapterFourVote(p, craft, quality, round);
  if (craft.failed || p.step === CH4_CRAFT_STEP_COUNT) commitChapterFourResult(p, craft);
  return p;
}

export function resetChapterFourCraft(value) {
  const p = chapterFourMatch(value);
  if (!p.result || p.result.win) return false;
  if (p.entry) restore(value, p.entry);
  Object.assign(p, { rulesVersion: CH4_RULES_VERSION, step: 0, craft: null, rollback: null, result: null,
    voted: 0, votes: emptyVotes(), judged: emptyVotes(), baseVotes: initialBaseVotes(CH4_CONTESTANTS), roundVotes: [], quality: null });
  return true;
}
