// 第1章の新規試合。票は各工程の確定時に一度だけ記録し、結果表にも同じ記録を使う。
// 方式は2つ（core/vote-style.js）: いままで（rulesVersion 2・各回はそこまでの全工程の平均）と、
// 桜井式（rulesVersion 3・試作。各回はその回に仕上げた工程・提供時の制作ボーナス・攻めの帯の上積み）。
import { lastBallot, tournamentFormat } from "./tournament-format.js";
import { tastingScore } from "./tasting.js";
import { likingPoints } from "./judge-liking.js";
import { rivalScores, tournamentBallot, judgeSpendPlan, roundPick, closeRaceVotes } from "../chapters/tournament-ballot.js";
import { initialBaseVotes, baseVoteOf } from "../chapters/tournament-base-votes.js";
import { liftRivalScore, observeRivalScore } from "../core/ngplus-difficulty.js";
import { ATTACK_BAND } from "./attack-band.js";
export const CH1_VOTE_VERSION = 2;
export const CH1_SAKURAI_VERSION = 3;
export const CH1_CONTESTANTS = ["naru", "adam", "minto", "hajime"];
export const CH1_JUDGES = ["uezono", "dr_charcoal", "sensu"];
export const CH1_RIVALS = Object.freeze({
  naru: Object.freeze([84, 78, 93, 88, 87]),
  adam: Object.freeze([90, 92, 84, 80, 79]),
  minto: Object.freeze([76, 74, 80, 85, 86]),
});
// 穴あけ・炭焼き・完成品・調整1・調整2 の重み。どの審査員も同じで、穴あけを省く台も同じ分母の取り方で比べる。
export const CH1_WEIGHTS = Object.freeze([15, 18, 27, 20, 20]);
// 両方式とも第1章の初戦は約6割が目安。桜井式は各回の評価の尺度が違う。
const RIVAL_SHIFT = { classic: -.25, sakurai: .9 };
const emptyVotes = () => Object.fromEntries(CH1_JUDGES.map(j => [j,
  Object.fromEntries(CH1_CONTESTANTS.map(id => [id, 0]))]));
const byId = (a, b) => CH1_CONTESTANTS.indexOf(a) - CH1_CONTESTANTS.indexOf(b);
// 同じ評価点なら、はじめを先に置く。ライバル同士は出場順。
const voteTie = (a, b) => (b === "hajime") - (a === "hajime") || byId(a, b);

function liftCh1Rival(base, carryP) {
  // 桜井式には99を超える評価もある。持ち込みでその評価を下げない。
  const lifted = Math.max(base, liftRivalScore(base, carryP, 1));
  observeRivalScore(base, carryP, 1, lifted);
  return lifted;
}

/** style: "sakurai" で桜井式の試合を始める。それ以外（省略を含む）はいままでの審査。始めた後は方式を変えない。 */
export function beginCh1Votes(attempt, { format = null, style = null, rivalForm, comparisonBallot = true, personalBallots = true, closeRace = true } = {}) {
  if (attempt.voteAttempt) return attempt.voteAttempt;
  const sakurai = style === "sakurai";
  return attempt.voteAttempt = { rulesVersion: sakurai ? CH1_SAKURAI_VERSION : CH1_VOTE_VERSION,
    ...(format ? { tournamentFormat: { ...format } } : {}),
    ...(rivalForm ? { rivalForm } : {}), ...(personalBallots ? { personalBallots: true } : {}),
    ...(closeRace ? { closeRace: true, judged: emptyVotes() } : {}), comparisonBallot, picks: [], ...(sakurai ? { style: "sakurai", views: [], attacks: [] } : {}),
    voted: 0, votes: emptyVotes(), baseVotes: initialBaseVotes(CH1_CONTESTANTS), finalVotes: null, result: null };
}
export const isSakuraiVotes = (p) => p?.style === "sakurai" && p?.rulesVersion === CH1_SAKURAI_VERSION;
export function ch1Parts(cs, round) {
  const parts = [cs.holes?.skipped ? null : cs.holes?.score, cs.heat?.score,
    cs.stats?.craftQuality ?? cs.parts?.shisha, cs.careHistory?.[0]?.score, cs.careHistory?.[1]?.score];
  const limit = [2, 3, 4, 5][round];
  if (parts.slice(1, limit).some(n => !Number.isFinite(n))) throw new Error("第1章の工程成績が不足しています");
  if (parts[0] !== null && !Number.isFinite(parts[0])) throw new Error("第1章の穴あけ成績が不足しています");
  return parts;
}
function evaluated(parts, limit) {
  let total = 0, weight = 0;
  for (let i = 0; i < limit; i++) if (Number.isFinite(parts[i])) {
    total += parts[i] * CH1_WEIGHTS[i]; weight += CH1_WEIGHTS[i];
  }
  return total / weight;
}
/** その回に各審査員が四台へ付けた評価。出来は誰が見ても同じで、一口吸う提供の回からは審査員ごとに好みの分を足す。 */
export function ch1Views(p, round, cs, { carryP = 0, serveBonus = 0 } = {}) {
  const sakurai = isSakuraiVotes(p), limit = [2, 3, 4, 5][round];
  const mine = sakurai ? sakuraiMine(cs, round, serveBonus)
    : tastingScore(cs, round, evaluated(ch1Parts(cs, round), limit)) + (round === 1 ? serveBonus : 0);
  const rivals = Object.fromEntries(Object.entries(CH1_RIVALS).map(([id, parts]) =>
    [id, (sakurai ? sakuraiRival(id, round) : evaluated(parts, limit)) + (p.rivalShift ?? 0)]));
  const cups = Object.fromEntries(Object.entries(rivalScores(rivals, p.rivalForm)).map(([id, score]) => [id, liftCh1Rival(score, carryP)]));
  cups.hajime = mine;
  return Object.fromEntries(CH1_JUDGES.map(judge => [judge, Object.fromEntries(Object.entries(cups).map(([id, score]) =>
    [id, score + (round ? likingPoints(judge, cs, id) : 0)]))]));
}
function pickCh1Votes(p, round, views) {
  return Object.fromEntries(CH1_JUDGES.map((judge, judgeIndex) => {
    const [first, second] = tournamentBallot(CH1_CONTESTANTS, judgeIndex, round, id => views[judge][id], voteTie,
      p.comparisonBallot, p.rivalForm);
    return [judge, roundPick(first, second, ch1RoundPoints(judge, round, p))];
  }));
}
function checkBudget(p, round) {
  for (const judge of CH1_JUDGES) {
    const expected = judgeSpendPlan(p, judge).slice(0, round).reduce((a, b) => a + b, 0);
    const spent = Object.values(p.votes[judge]).reduce((a, b) => a + b, 0);
    if (spent !== expected || spent + ch1RoundPoints(judge, round, p) > 10)
      throw new Error("第1章の持ち点が一致しません");
  }
}
/**
 * 千翠の最後の1点の入れ先。最後の調整の出来ではなく、会長がもう一口吸った台へ入れる。
 * 物語では、はじめの一台が昔のスミさんの煙と同じ香り方をしていた（第4章で明かす）。配合・調整の出来によらず、
 * この1点を含めた総得票で1位ならクリア（2026-11-20 オーナー指示・#3916）。
 */
export const CH1_LAST_POINT = "hajime";
/** その回に審査員が入れる点。千翠だけ最後の回は1点を残し、最後の1点に回す。 */
export function ch1RoundPoints(judge, round, progress) {
  const plan = judgeSpendPlan(progress, judge);
  if (round !== lastBallot(progress) - 1) return plan[round];
  // 1回調整では、調整に残した全点をその回に使う。旧試合は従来の4回に分ける。
  return plan.slice(round).reduce((sum, n) => sum + n, 0) - (judge === "sensu" ? 1 : 0);
}
export function castCh1Votes(attempt, round, cs, { carryP = 0, serveBonus = 0 } = {}) {
  const p = beginCh1Votes(attempt);
  if (p.result || p.voted !== round || round < 0 || round >= lastBallot(p)) return false;
  if (round === 0 && !p.tournamentFormat && tournamentFormat(cs)) p.tournamentFormat = { ...cs.tournamentFormat };
  // 新しい一台で一度だけ決める。旧試合や再開時に補正を追加しない。
  if (round === 0 && cs.tastingVersion === 1) p.rivalShift = RIVAL_SHIFT[isSakuraiVotes(p) ? "sakurai" : "classic"];
  const views = ch1Views(p, round, cs, { carryP, serveBonus });
  checkBudget(p, round);
  (p.picks ||= [])[round] = commitCh1Round(p, round, cs, pickCh1Votes(p, round, views), views);
  if (isSakuraiVotes(p)) {
    p.views[round] = views;
    p.attacks[round] = sakuraiAttack(cs, round);
  }
  p.voted++;
  if (round === lastBallot(p) - 1) finishCh1Votes(p, cs);
  return true;
}

/**
 * その回の票を確定する。接戦の試合（VBD04）は picks を審査の票に入れ、順位はそれで決め、見せる票は差を詰めて配る。
 * 千翠の最後の1点（CH1_LAST_POINT）は、審査の票・見せる票の両方で最後の回の後に入る。
 */
function commitCh1Round(p, round, cs, picks, views) {
  const final = round === lastBallot(p) - 1, last = CH1_LAST_POINT;
  const withLast = votes => final ? { ...votes, sensu: { ...votes.sensu, [last]: votes.sensu[last] + 1 } } : votes;
  const judgedFinal = final ? Object.fromEntries(CH1_JUDGES.map(judge => [judge,
    Object.fromEntries(CH1_CONTESTANTS.map(id => [id, picks[judge].points[id] || 0]))])) : null;
  const mineTotal = Number.isFinite(cs?.total) ? cs.total : 0;
  const shown = closeRaceVotes(p, {
    judges: CH1_JUDGES, contestants: CH1_CONTESTANTS, picks, final, fixed: final ? { [last]: 1 } : {},
    amounts: Object.fromEntries(CH1_JUDGES.map(judge => [judge, ch1RoundPoints(judge, round, p)])),
    prefer: Object.fromEntries(CH1_JUDGES.map(judge => [judge,
      [...CH1_CONTESTANTS].sort((a, b) => views[judge][b] - views[judge][a] || voteTie(a, b))])),
    rank: judged => ch1Standings({ ...p, votes: withLast(judged), finalVotes: judgedFinal && withLast(judgedFinal) }, mineTotal)
      .rows.map(row => row.id),
  });
  if (final && p.closeRace) p.judged.sensu[last]++;
  p.finalVotes = final ? emptyVotes() : null;
  for (const judge of CH1_JUDGES) {
    for (const [id, amount] of Object.entries(shown[judge].points)) {
      p.votes[judge][id] += amount;
      if (final) p.finalVotes[judge][id] += amount;
    }
  }
  return shown;
}
function finishCh1Votes(p, cs) {
  const last = CH1_LAST_POINT;
  p.lastPoint = last;
  p.beforeLast = structuredClone(p.votes);
  p.votes.sensu[last]++;
  p.finalVotes.sensu[last]++;
  p.result = ch1Standings(p, cs.total);
}
export function ch1Standings(p, mineTotal) {
  const base = Object.fromEntries(Object.entries(CH1_RIVALS).map(([id, parts]) => {
    const played = parts.slice(0, lastBallot(p) + 1); // 準備だけは穴あけ・炭焼きの2工程。
    return [id, played.reduce((a, b) => a + b, 0) / played.length + (p.rivalShift ?? 0)];
  }));
  const quality = { ...rivalScores(base, p.rivalForm), hajime: mineTotal };
  const points = id => baseVoteOf(p, id) + CH1_JUDGES.reduce((n, j) => n + p.votes[j][id], 0);
  const last = id => CH1_JUDGES.reduce((n, j) => n + (p.finalVotes?.[j]?.[id] || 0), 0);
  const rows = CH1_CONTESTANTS.slice().sort((a, b) => points(b) - points(a)
    || quality[b] - quality[a] || last(b) - last(a) || byId(a, b))
    .map((id, index) => ({ id, rank: index + 1, points: points(id) }));
  return { rank: rows.find(row => row.id === "hajime").rank, rows, votes: structuredClone(p.votes),
    baseVotes: structuredClone(p.baseVotes || {}), lastPoint: p.lastPoint };
}

/** 最後の1点だけを外した順位。出来栄え・最終回の票も本来の同点判定に従う。 */
export function ch1BeforeLastStandings(p, mineTotal) {
  const id = p?.lastPoint;
  if (!id || !p.beforeLast || !(p.finalVotes?.sensu?.[id] > 0)) return null;
  const finalVotes = { ...p.finalVotes, sensu: { ...p.finalVotes.sensu, [id]: p.finalVotes.sensu[id] - 1 } };
  return ch1Standings({ ...p, votes: p.beforeLast, finalVotes }, mineTotal).rows;
}

// ---------------------------------------------------------------- 桜井式（試作・rulesVersion 3）
// 2026-11-13 オーナー「桜井式も作ってみて　なお気に入らなかったら戻せるようにはしといて」（SKR04）。
// 案は docs/reports/sakurai_review_20261113.md の柱1（1回ごとの勝負）と柱3（攻めの帯）。審査員ごとの見る所とライバルの票田は VSF48 で好みに一本化した。
// 持ち点（各10点）・基礎票・千翠の最後の1点（はじめへ）は、いままでと同じ。
// 数値は試作値。根拠（remake/tools/balance/measure.mjs --votes sakurai）は docs/master_spec.md の 2026-11-13 の節。
export const SAKURAI = Object.freeze({
  /** 攻めの帯で提供・調整を終えた回の上積み（その回の、はじめへの全審査員の評価に足す） */
  attackBonus: ATTACK_BAND.bonus,
  rounds: Object.freeze([
    Object.freeze({ id: "prep", label: "準備", parts: "穴あけと炭焼き" }),
    Object.freeze({ id: "serve", label: "提供", parts: "提供した一台" }),
    Object.freeze({ id: "care1", label: "調整1回目", parts: "1回目の調整" }),
    Object.freeze({ id: "care2", label: "調整2回目", parts: "2回目の調整" }),
  ]),
  /** ライバルの出来。準備の回は CH1_RIVALS の穴あけ・炭焼き。提供は三人ほぼ並び、最後の調整は、なるが崩れず、みんとが攻めてくる。 */
  rivals: Object.freeze({
    serve: Object.freeze({ naru: 85, adam: 84.3, minto: 83.7 }),
    care1: Object.freeze({ naru: 96, adam: 92, minto: 92.5 }),
    care2: Object.freeze({ naru: 97, adam: 91, minto: 98 }),
  }),
});
const round2 = (n) => Math.round(n * 100) / 100;
const finite = (n, message) => { if (!Number.isFinite(n)) throw new Error(message); return n; };
/** その回に攻めの帯で終えたか（提供＝cs.pull、調整＝cs.careHistory） */
export function sakuraiAttack(cs, round) {
  const record = round === 1 ? cs?.pull : round >= 2 ? cs?.careHistory?.[round - 2] : null;
  return record?.attack === true && !record.failed;
}
/** はじめの一台の出来（その回の工程と、提供時の制作ボーナス）。 */
export function sakuraiMine(cs, round, serveBonus = 0) {
  if (round === 0) {
    const holes = cs.holes?.skipped ? null : cs.holes?.score;
    if (holes !== null && holes !== undefined && !Number.isFinite(holes)) throw new Error("第1章の穴あけ成績が不足しています");
    return round2(evaluated([holes, finite(cs.heat?.score, "第1章の工程成績が不足しています")], 2));
  }
  const attack = sakuraiAttack(cs, round) ? SAKURAI.attackBonus : 0;
  if (round === 1) {
    // 提供は完成品と吸い出しを5対3で見る。調整前に温度を合わせた手応えを残す。
    const quality = finite((cs.pull?.tasting ?? cs.stats)?.craftQuality, "第1章の提供の成績が不足しています");
    const common = (5 * quality + 3 * finite(cs.pull?.score, "第1章の提供の成績が不足しています")) / 8;
    return round2(tastingScore(cs, round, common) + attack + serveBonus);
  }
  return round2(tastingScore(cs, round, finite(cs.careHistory?.[round - 2]?.score, "第1章の工程成績が不足しています")) + attack);
}
/** ライバルの一台の出来（固定値）。 */
export function sakuraiRival(id, round) {
  return round === 0 ? round2(evaluated(CH1_RIVALS[id], 2)) : SAKURAI.rivals[["serve", "care1", "care2"][round - 1]][id];
}
