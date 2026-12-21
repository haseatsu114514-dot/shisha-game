import { tournamentFormat, careRounds, ballotTastingRound } from "../craft/tournament-format.js";
import { drawMatchBonus, finalDrawBonus } from "../craft/draw-feel.js";
import { finishTournamentStep } from "./tournament-finish-step.js";
import { tournamentResources, restoreTournamentResources, recoverTournamentResources } from "./tournament-resource-snapshot.js";
import { tastingScore } from "../craft/tasting.js";
import { ChapterSaveError } from "../core/chapter-save.js";
import { tournamentStandings } from "./tournament-standings.js";
import { drawRivalForm, rivalScores, tournamentBallot, judgeSpendPlan, roundPick, closeRaceVotes, STANDARD_SPEND,
  finalOnlyPick, passFinalOnlyRound } from "./tournament-ballot.js";
import { initialBaseVotes } from "./tournament-base-votes.js";
import { payTournamentPrize } from "./tournament-prize.js";
import { liftRivalScore, observeRivalScore } from "../core/ngplus-difficulty.js";

// 新たに優勝したときの賞金。受け取り済みの旧セーブは当時の入金額を保つ。
export const CH3_PRIZE = 200000;

// HAZE: NATIONAL TOKYO。県大会とは別の一試合・一台・四人同時の保存状態。
export const CONTESTANTS = Object.freeze(["hajime", "ayatori", "steve", "volk"]);
// Preserve the established tie order independently of how the actor IDs are spelled.
const tieOrder = (a, b) => CONTESTANTS.indexOf(a) - CONTESTANTS.indexOf(b);
const LEGACY_JUDGES = Object.freeze(["emil", "dr_charcoal", "sensu"]);
export const JUDGES = Object.freeze([...LEGACY_JUDGES, "uezono"]);
export const SPEND = STANDARD_SPEND;
// 旧保存は提供までの9工程と調整2回。新たな一台では規定の調整を終えてから最終票を入れる。
export const chapterThreeStepCount = craft => 9 + careRounds(craft);
// 試合途中の旧保存は旧基準で最後まで進め、新しい挑戦だけ最新の版を使う。
// 版2（2026-11-03「3・4章を難しく調整」）は ふつうの腕前で約36%と厳しすぎたため、
// 版3（2026-11-20 #3916・WIN11「大会自体、7.6.5.3割」）で3人とも−1.5にして約5割にした
// （`node remake/tools/balance/measure.mjs --chapter 3 --n 300 --seed 1`）。版4で審査席に上園を追加する。
export const TOURNAMENT_RULES_VERSION = 4;
export const LEGACY_RIVAL_QUALITY = Object.freeze({ ayatori: 82, steve: 80, volk: 84 });
export const V2_RIVAL_QUALITY = Object.freeze({ ayatori: 86, steve: 85, volk: 88 });
export const RIVAL_QUALITY = Object.freeze({ ayatori: 84.5, steve: 83.5, volk: 86.5 });
// 最終投票で相手全員の出来に足す点。水位・試喫を含む第3章の初戦は約4割を目安にする。
// 試喫の記録がない旧試合には最終投票の導入時の値を残す。
export const CH3_FINAL_RIVAL_SHIFT = 3.65;
// 20g・45分の初戦は measure 各1,000回で通常 .403／イージー .679。旧保存は試合開始時の補正を保つ。
const tastingRivalShift = craft => tournamentFormat(craft) ? 7.2 : 7.4;

const rulesVersion = p => p.rulesVersion === undefined ? 1 : p.rulesVersion;
export const judgesFor = p => !p || rulesVersion(p) >= 4 ? JUDGES : LEGACY_JUDGES;
function rivalQuality(p) {
  const version = rulesVersion(p);
  if (![1, 2, 3, TOURNAMENT_RULES_VERSION].includes(version))
    throw new ChapterSaveError(3, "全国大会の採点規則を確認できません", "_ch3_tournament.rulesVersion");
  return version === 1 ? LEGACY_RIVAL_QUALITY : version === 2 ? V2_RIVAL_QUALITY : RIVAL_QUALITY;
}

// 柑橘への好みと、直後の一口との比較は別。千翠は台本どおり水を飲む。
export const JUDGE_PROFILES = Object.freeze({
  emil: Object.freeze({ prefWeight: 0.20, citrus: -1, contrast: -2, waterChance: 0.25 }),
  dr_charcoal: Object.freeze({ prefWeight: 0.15, citrus: 2, contrast: 2, waterChance: 0.50 }),
  sensu: Object.freeze({ prefWeight: 0.10, citrus: 0, contrast: -1, waterChance: 1 }),
  uezono: Object.freeze({ prefWeight: 0.20, citrus: 0, contrast: -1, waterChance: 0.75 }),
});

const copy = value => JSON.parse(JSON.stringify(value));
const bounded = value => Math.max(0, Math.min(100, Number(value) || 0));
const boundedPref = value => Math.max(-1, Math.min(1, Number(value) || 0));
const initialVotes = () => Object.fromEntries(JUDGES.map(judge =>
  [judge, Object.fromEntries(CONTESTANTS.map(id => [id, 0]))]));

function rngFrom(seed) {
  let value = (seed >>> 0) || 0x9e3779b9;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 0x100000000;
  };
}

/** 挑戦ごとに一度だけ決めて保存する試喫順。洞吹は先を狙うが確定はしない。 */
export function buildTastingPlan(seed, judges = JUDGES) {
  const random = rngFrom(seed);
  // 上園の試喫順は独立に引き、同じseedなら先の三席の順番も給水も保つ。
  const uezonoRandom = rngFrom(~seed);
  return SPEND.map(() => Object.fromEntries(judges.map(judge => {
    const draw = judge === "uezono" ? uezonoRandom : random;
    const order = [...CONTESTANTS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order[0] !== "ayatori" && draw() < 0.4) {
      const index = order.indexOf("ayatori");
      [order[0], order[index]] = [order[index], order[0]];
    }
    const waterAfterSaku = draw() < JUDGE_PROFILES[judge].waterChance;
    return [judge, { order, waterAfterSaku }];
  })));
}

/** メニュー・中断読込・再戦で同じ県大会や第1章の記録へ触れない。 */
export function tournamentProgress(value) {
  if (value?.chapter !== 3) throw new Error("第3章の保存ではありません");
  const p = value.flags._ch3_tournament ||= {
    version: 1, rulesVersion: TOURNAMENT_RULES_VERSION, stage: "entry", attempts: 0, step: 0, craft: null, rollback: null,
    votes: {}, voted: 0, result: null, history: [], entry: null, prizePaid: false,
    tastingSeed: null, tastingPlan: null,
  };
  const invalid = field => { throw new ChapterSaveError(3, "全国大会の保存地点を確認できません", "_ch3_tournament." + field); };
  if (p.version !== 1) invalid("version");
  if (!Number.isInteger(p.step) || p.step < 0 || p.step > chapterThreeStepCount(p.craft)) invalid("step");
  if (!Number.isInteger(p.voted) || p.voted < 0 || p.voted > SPEND.length) invalid("voted");
  if (!Array.isArray(p.history)) invalid("history");
  rivalQuality(p);
  return p;
}

export function resources(value) {
  return tournamentResources(value);
}

export function restoreResources(value, snapshot) {
  restoreTournamentResources(value, snapshot);
}

/** 開始資源を一度捕まえ、失敗した一台の消費だけを戻す。 */
export function startAttempt(value, craft) {
  const p = tournamentProgress(value);
  if (p.stage === "craft") return p; // 二度押しで一台を作り直さない
  if (!["entry", "ready", "defeat"].includes(p.stage))
    throw new ChapterSaveError(3, "現在の保存地点から再挑戦できません", "_ch3_tournament.stage");
  if (!p.entry) p.entry = resources(value);
  restoreResources(value, p.entry);
  p.attempts++;
  const seed = ((Number(value.weatherSeed) >>> 0) ^ Math.imul(Number(value.day) || 1, 0x9e3779b1)
    ^ Math.imul(p.attempts, 0x85ebca6b)) >>> 0;
  Object.assign(p, {
    rulesVersion: TOURNAMENT_RULES_VERSION, stage: "craft", step: 0, craft: copy(craft), rollback: null,
    rivalForm: drawRivalForm(Object.keys(RIVAL_QUALITY), value.weatherSeed, 3, p.attempts),
    // 票は最後の一回だけ（FVO02）。比較票は途中の回の仕組みなので使わない。
    personalBallots: true, comparisonBallot: false, closeRace: true, finalOnly: true, votes: initialVotes(), judged: initialVotes(), baseVotes: initialBaseVotes(CONTESTANTS), voted: 0, lastVotes: null, roundVotes: [], result: null, failure: null, defeatRead: false,
    tastingSeed: seed, tastingPlan: buildTastingPlan(seed),
  });
  value.phase = "tournament";
  return p;
}

/** 工程の途中で保存された消費だけ巻き戻す。確定済み工程はそのまま。 */
export function recoverStep(value) {
  const p = tournamentProgress(value);
  return recoverTournamentResources(value, p);
}

export function beginStep(value) {
  const p = tournamentProgress(value);
  if (p.stage !== "craft" || p.step >= chapterThreeStepCount(p.craft))
    throw new ChapterSaveError(3, "制作工程の保存地点を確認できません", "_ch3_tournament.stage / step");
  p.rollback ||= resources(value);
  return copy(p.craft);
}

export function finishStep(value, craft) {
  const p = tournamentProgress(value);
  if (p.stage !== "craft" || p.step >= chapterThreeStepCount(p.craft))
    throw new ChapterSaveError(3, "制作工程の保存地点を確認できません", "_ch3_tournament.stage / step");
  return finishTournamentStep(p, craft);
}

/** 洞吹の直後の一口だけが、無給水なら比較される。相手と符号は審査員ごとに違う。 */
export function tastingEffect(plan, judge) {
  const order = plan?.order;
  const profile = JUDGE_PROFILES[judge];
  if (!profile || !Array.isArray(order) || order.length !== CONTESTANTS.length
    || new Set(order).size !== CONTESTANTS.length || order.some(id => !CONTESTANTS.includes(id))) {
    throw new ChapterSaveError(3, "試喫順を確認できません", "_ch3_tournament.tastingPlan / order");
  }
  const next = order[order.indexOf("ayatori") + 1] || null;
  const affected = next && plan.waterAfterSaku !== true ? next : null;
  return { order: [...order], waterAfterSaku: plan.waterAfterSaku === true,
    affected, delta: affected ? profile.contrast : 0 };
}

/**
 * 各審査員の一回分をまとめて確定し、持ち点の二重投入を防ぐ。
 * 最終評価だけの試合（p.finalOnly・FVO02）は、途中の3回は票を入れずに回だけ進め、最後に4台を並べて 4・3・2・1 点を配る。
 */
export function castVotes(p, round, performance, prefByJudge = null, carryP = 0) {
  if (!p || p.result || round !== p.voted || round < 0 || round >= SPEND.length) return false;
  const last = round === SPEND.length - 1;
  if (last && tournamentFormat(p.craft)
    && (p.step !== chapterThreeStepCount(p.craft) || p.craft.careHistory?.length !== careRounds(p.craft))) return false;
  const tastingRound = ballotTastingRound(p.craft, round + 1);
  const judges = judgesFor(p), useRivalForm = rulesVersion(p) >= 3;
  const shift = !p.finalOnly ? 0 : p.craft?.tastingVersion === 1 ? tastingRivalShift(p.craft) : CH3_FINAL_RIVAL_SHIFT;
  const rivals = rivalScores(rivalQuality(p), useRivalForm && p.rivalForm);
  if (!Number.isFinite(performance) || performance < 0 || performance > 100)
    throw new ChapterSaveError(3, "全国大会の工程成績を確認できません", "_ch3_tournament.craft / performance");
  if (passFinalOnlyRound(p, round, SPEND.length)) return true;
  const plan = p.tastingPlan?.[round];
  if (!plan) throw new ChapterSaveError(3, "試喫順を確認できません", "_ch3_tournament.tastingPlan");
  const quality = Object.fromEntries(Object.entries(rivals).map(([id, rival]) => {
    const lifted = liftRivalScore(rival, carryP, 3);
    observeRivalScore(rival, carryP, 3, lifted);
    return [id, lifted + shift];
  }));
  quality.hajime = bounded(performance);
  const servedAroma = round > 0 ? p.craft?.tournamentStory?.servedAroma : null;
  const additions = {}, prefer = {}, amounts = {};
  for (const [judgeIndex, judge] of judges.entries()) {
    const profile = JUDGE_PROFILES[judge], row = p.votes?.[judge];
    // 最終評価だけの試合は、最後の回に持ち点10点をまとめて入れる（それまでの票は0）。
    const spend = p.finalOnly ? [0, 0, 0, 10] : judgeSpendPlan(p, judge);
    if (!row || CONTESTANTS.some(id => !Number.isInteger(row[id]) || row[id] < 0)
      || CONTESTANTS.reduce((sum, id) => sum + row[id], 0) !== spend.slice(0, round).reduce((sum, n) => sum + n, 0)) {
      throw new ChapterSaveError(3, "審査員の持ち点が不足しています", "_ch3_tournament.votes." + judge);
    }
    // 新しい台では上園の一口目の評価を専門点に含め、香り補正を二重に掛けない。
    const player = p.craft?.tastingVersion === 1
      ? tastingScore(p.craft, tastingRound, judge, quality.hajime)
      : judge === "uezono" && Number.isFinite(servedAroma)
        ? quality.hajime + (servedAroma - quality.hajime) * .15 : quality.hajime;
    // 最初の票は吸い出し・提供前の手元評価。残り香は一口目以降だけ効く。
    const tactic = round === 0 ? null : tastingEffect(plan[judge], judge);
    const drawBonus = p.finalOnly ? finalDrawBonus(judge, p.craft) : drawMatchBonus(judge, tastingRound, p.craft);
    const scoreOf = id => {
      const pref = id === "hajime" ? boundedPref(prefByJudge?.[judge]) : 0;
      const citrus = id === "ayatori" ? profile.citrus : 0;
      const contrast = id === tactic?.affected ? tactic.delta : 0;
      const base = id === "hajime" ? player + drawBonus : quality[id];
      return bounded(base + 20 * profile.prefWeight * pref + citrus + contrast);
    };
    const [first, second] = tournamentBallot(
      CONTESTANTS, judgeIndex, round, scoreOf, tieOrder,
      p.comparisonBallot && useRivalForm, p.rivalForm,
    );
    prefer[judge] = [...CONTESTANTS].sort((a, b) => scoreOf(b) - scoreOf(a) || tieOrder(a, b));
    additions[judge] = { ...(p.finalOnly ? finalOnlyPick(prefer[judge], spend[round]) : roundPick(first, second, spend[round])), tactic };
    amounts[judge] = spend[round];
  }
  p.quality = quality;
  // 接戦の試合（VBD04）は、審査の票で順位を決め、見せる票は差を詰めて配る。試喫の作戦は見せる票にも付ける。
  const picked = closeRaceVotes(p, { judges, contestants: CONTESTANTS, picks: additions, prefer, amounts,
    final: last, rank: judged => standings({ ...p, votes: judged }).map(row => row.id) });
  const shown = Object.fromEntries(judges.map(judge => [judge, { ...picked[judge], tactic: additions[judge].tactic }]));
  for (const judge of judges) {
    const { points } = shown[judge];
    for (const [id, amount] of Object.entries(points)) p.votes[judge][id] += amount;
  }
  p.lastVotes = shown;
  (p.roundVotes ||= [])[round] = shown;
  p.voted++;
  return true;
}

export function standings(p) {
  return tournamentStandings(p, CONTESTANTS, judgesFor(p), tieOrder);
}

/** 実際の制作・規定回数の調整と全投票が揃うまで結果を確定しない。 */
export function recordResult(value, total) {
  const p = tournamentProgress(value);
  if (p.result) return p.result;
  const rounds = careRounds(p.craft);
  if (p.voted !== SPEND.length || p.step !== chapterThreeStepCount(p.craft) || p.craft?.careHistory?.length !== rounds
    || p.craft.failed)
    throw new ChapterSaveError(3, `提供と${rounds}回の調整が未完了です`, "_ch3_tournament.voted / step / craft");
  if (!Number.isFinite(total) || total < 0 || total > 100)
    throw new ChapterSaveError(3, "全国大会の総合成績を確認できません", "_ch3_tournament.craft.total");
  const rows = standings(p), rank = rows.find(row => row.id === "hajime").rank;
  p.result = { attempt: p.attempts, rulesVersion: rulesVersion(p), total, rank, win: rank === 1,
    rows, votes: copy(p.votes), baseVotes: copy(p.baseVotes || {}), careHistory: copy(p.craft.careHistory),
    tastingPlan: copy(p.tastingPlan) };
  // 賞金は優勝の確定と同じ更新で一度だけ渡す（再挑戦・LOADで二重に付けない）。
  payTournamentPrize(value, p, rank, CH3_PRIZE);
  p.history.push(copy(p.result));
  return p.result;
}

