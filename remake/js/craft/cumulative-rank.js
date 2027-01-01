// 一台で使う工程だけに配点する。機材や配合を選んだ時点で味の好みは採点しない。
import { mixMasteryProfile } from "../core/flavor-mastery.js";
import { careRounds } from "./tournament-format.js";
import { usesFoil } from "./holes_logic.js";

export const CUMULATIVE_FLOORS = Object.freeze([0, 12, 34, 68, 88.5, 95.5, 98]);
// 第1章の標準操作ではBも出る。Sの境目で「A以下」全体の割合を決める。
const CHAPTER_ONE_FLOORS = Object.freeze([0, 12, 34, 82, 88.9, 95.5, 98]);
// 水煙VSは結果画面と同じ境目と配点を、一台の rankModel として渡す（versus/rank.js）。
export const cumulativeRankFloors = cs => cs.rankModel ? cs.rankModel.floors : cs.chapter === 1 ? CHAPTER_ONE_FLOORS : CUMULATIVE_FLOORS;
// 2口に集中していた4点を穴あけと蒸らしに配分。調整の回数によらず一台の配点は同じ。
const WEIGHTS = { water: 8, holes: 13, heat: 18, steam: 17, pull: 12, care1: 13, care2: 13, care3: 13 };

// ヌール「もう一回！」。点は戻さず、守った段の下限と使った工程だけを一台に覚える。
// 実点で取り返せば保護は終わり。取り返す前でも次のミスでは普通に下がる。
export function guardRankDrop(cs, step, previous, score, miss) {
  const guard = cs.rankGuard;
  if (guard && score >= guard.floor) guard.floor = 0;
  if (!miss || !WEIGHTS[step] || !Number.isFinite(previous) || score >= previous) return false;
  const before = Math.max(previous, guard?.floor || 0);
  const floor = cumulativeRankFloors(cs).findLast(value => value <= before);
  if (score >= floor) return false;
  if (guard?.used.includes(step)) {
    guard.floor = 0;
    return false;
  }
  cs.rankGuard ??= { used: [] };
  cs.rankGuard.used.push(step);
  cs.rankGuard.floor = floor;
  return true;
}

/** 制作ランクの段だけに適用。ゲージの伸び・各工程の点・総合点は実点のまま。 */
export const guardedRankValue = (cs, score) => Math.max(score, cs.failed ? 0 : cs.rankGuard?.floor || 0);

/**
 * 調整が後から採点対象に加わった時の段の保護（#5958）。
 * 吸い出しまでの作業台と調整の作業台が分かれている進み方では、調整の工程が
 * rankSteps に加わるだけで未確定の調整が0点として分母に入り、未操作でも段が落ちる。
 * 加わる前の実点の段の下限だけを、調整を実際に操作するまで守る。実点は戻さない。
 */
export function guardCareStart(cs, previousScore, key = null) {
  if (cs.failed || !Number.isFinite(previousScore)) return false;
  const floor = cumulativeRankFloors(cs).findLast(value => value <= previousScore);
  if (!floor || (cs.rankGuard?.floor || 0) >= floor) return false;
  cs.rankGuard ??= { used: [] };
  cs.rankGuard.floor = floor;
  cs.rankGuard.careStart = true;
  cs.rankGuard.careStartKey = key;
  return true;
}

/** 開始保護の対象の調整に、確定した点があるか（開始保護を畳む条件）。key 省略時は調整全体を見る。 */
export const careOperated = (cs, key = null) => {
  if (key) {
    const index = Number(key.slice(4)) - 1;
    return Number.isFinite(cs.careHistory?.[index]?.score) || cs.arcade?.parts?.[key] !== undefined;
  }
  return (cs.careHistory || []).some(entry => Number.isFinite(entry?.score))
    || Object.keys(cs.arcade?.parts || {}).some(part => part.startsWith("care"));
};

/** 調整を操作し始めたら開始保護は終わり、その後の段の動きは実点どおりにする。 */
export function expireCareStartGuard(cs, operated) {
  if (!operated || !cs.rankGuard?.careStart) return false;
  cs.rankGuard.careStart = false;
  cs.rankGuard.careStartKey = null;
  cs.rankGuard.floor = 0;
  return true;
}

// 3個焼きでの減点。炭の数に応じて換算し、既存の工程点に含まれるその炭の加点を相殺する。
const COAL_MISS = { raw: 2.5, early: 1.75, over: 1 };
function coalRankLoss(heat) {
  if (!heat?.timings?.length) return 0;
  const count = heat.count ?? heat.timings.length;
  return heat.timings.reduce((sum, timing) => {
    const miss = timing?.automatic ? 2.5 : COAL_MISS[timing?.phase];
    if (!miss) return sum;
    return sum + (.92 * WEIGHTS.heat * timing.score / 100 + 3 * miss) / count;
  }, 0);
}

/**
 * 採点される操作が1つでも済んでいるか（#4559）。
 * cumulativeRankScore が実際に点として数える入力だけを見る。何も採点されていない
 * 間はスコア0でもランクは付かない（開始直後に D と出るのを防ぐ）。
 */
export function cumulativeRankMeasured(cs, live = null) {
  const steps = new Set(cs.rankSteps);
  if (steps.has("setup")) steps.add("water");
  const finite = value => Number.isFinite(value);
  if (steps.has("water") && finite((cs.waterRankPreview ?? cs.waterResult)?.score)) return true;
  if (steps.has("holes") && finite(cs.holes?.score) && !cs.holes?.skipped && usesFoil(cs)) return true;
  if (steps.has("heat") && finite((cs.heatLive ?? cs.heat)?.score)) return true;
  if (steps.has("steam") && (finite(cs.steam?.score) || !!cs.steamLive)) return true;
  if (steps.has("pull") && ((cs.pullDone && finite(cs.pull?.score)) || cs.pullRankLive?.pulls != null
    || finite(cs.pullRankLive?.extra))) return true;
  for (let index = 0; index < careRounds(cs); index++) {
    const key = `care${index + 1}`;
    if (!steps.has(key)) continue;
    if (finite(cs.careHistory?.[index]?.score)) return true;
    if (key === `care${cs.careRound}` && cs.arcade?.parts?.[key] !== undefined && finite(cs.care?.score)) return true;
  }
  if (live && live.progress > 0) {
    const key = live.step === "shisha" ? "pull" : live.step;
    if (steps.has(key)) return true;
  }
  return false;
}

/** 工程ごとの得点（重み付き）と、その工程を満点で終えた時の得点。合計の割り方は cumulativeRankScore と同じ。 */
function cumulativeRankParts(cs, flavors, live = null) {
  if (cs.rankModel) return cs.rankModel.parts(cs, live);
  const steps = new Set(cs.rankSteps);
  if (steps.has("setup")) steps.add("water");
  const mastery = cs.mixInfo ? mixMasteryProfile({ flavorMastery: cs.masteryAtStart }, cs.mix, flavors).progress : 0;
  // Lv.50で基本の練度が揃う。旧セーブの制作途中だけ、保存済みの当時の採点条件を残す。
  const training = cs.rankLevel ? Math.min(1, (cs.rankLevel - 1) / 49) : Math.min(1, (cs.rankBoardNodes || 0) / 40);
  // 水を入れた後の配合確定で既得点を再計算しない。熟練度は配合以降に効く。
  const practiced = Math.min(8, 5 * training + 6 * mastery);
  const water = cs.waterRankPreview ?? cs.waterResult;
  const missesWaterLine = !water?.drawFeel && (water?.zone === "low" || water?.zone === "high");
  const heat = cs.heatLive ?? cs.heat;
  const pulls = { pull: cs.pull };
  const scores = {
    water: (water?.score ?? 0) * (cs.waterRankPreview?.progress ?? 1),
    holes: cs.holes?.score, heat: heat?.score,
    steam: cs.steam?.score, pull: cs.pullDone ? cs.pull?.score : 0,
  };
  const count = careRounds(cs);
  for (let i = 1; i <= count; i++) {
    const key = `care${i}`;
    pulls[key] = cs.careHistory?.[i - 1];
    scores[key] = pulls[key]?.score;
  }
  // 結果カードを閉じる前の調整も、その口が確定した直後に一度だけ反映する。
  const careKey = `care${cs.careRound}`;
  if (cs.arcade?.parts?.[careKey] !== undefined && cs.care) {
    scores[careKey] = cs.care.score;
    pulls[careKey] = cs.care;
  }
  // 確定前の穴・吸い出し・調整は操作した分だけ加算する。炭は一個ごとの点をすでに換算済み。
  if (live?.step === "holes" || live?.step?.startsWith("care")) scores[live.step] = live.score * live.progress;
  if (live?.step === "shisha") scores.pull = live.pull.score * live.progress;
  // 各工程の実績から毎回計算する。描き直しや結果カードで同じ失敗を二度引かない。
  const loss = {
    water: missesWaterLine ? Math.min(4, 1 + (100 - water.score) / 24) : 0,
    heat: coalRankLoss(heat),
    steam: Math.min(11, (cs.steamLive?.hits ?? cs.steam?.hits ?? 0) * 1.5),
  };
  for (const key of Object.keys(pulls)) {
    const extra = cs.pullRankLive?.step === key ? cs.pullRankLive.extra : pulls[key]?.extraPulls;
    loss[key] = Math.min(8, (extra || 0) * 2.5);
  }
  const draw = live?.step === "shisha" ? live.pull : cs.pullDone ? cs.pull : null;
  const drawCount = cs.pullRankLive?.step === "pull" ? cs.pullRankLive.pulls ?? draw?.pulls : draw?.pulls;
  // 3口目からの小さなランク減点。葉の消耗や工程の採点は今までの安全口数で判定する。
  loss.pull += .65 * Math.max(0, (drawCount || 0) - 2);
  const heatTimingBonus = 1.2 * (heat?.timings?.filter(timing => timing?.phase === "just" && !timing.automatic).length || 0)
    / (heat?.count || heat?.timings?.length || 1);
  const bonusByStep = {
    heat: heatTimingBonus,
    pull: Math.min(1.1, draw?.rankBonus || 0),
  };
  if (cs.steamLive || Number.isFinite(cs.steam?.unhitFraction)) {
    const steam = cs.steamLive ?? cs.steam;
    const safeTime = Math.min(1, Math.max(0, steam.progress ?? steam.unhitFraction));
    const elapsed = cs.steamLive ? steam.elapsed ?? safeTime : 1;
    // グレイズと消した弾で残りのぶんを少し先取りする。無傷で完走すれば満点、被弾の減点は残る。
    const bonus = Math.min(.18, (steam.grazes || 0) * .04 + (steam.bulletsCleared || 0) * .02);
    const withBonus = progress => progress + (1 - progress) * bonus;
    const steamScore = cs.steamLive && live?.step === "steam" ? live.score : scores.steam || 0;
    scores.steam = withBonus(safeTime) * 20 + steamScore * withBonus(elapsed) * .8;
  }
  const earned = {}, best = {};
  let possible = 0;
  for (const [key, base] of Object.entries(WEIGHTS)) {
    if (!steps.has(key)) continue;
    const care = key.startsWith("care");
    if (care && !Object.hasOwn(pulls, key)) continue;
    // 回数で熱管理の比重や吸いすぎの減点が変わらないよう、従来の2回分を分配する。
    const scale = care ? 2 / count : 1;
    const weight = base * scale;
    if (key === "holes" && (cs.holes?.skipped || !usesFoil(cs))) continue;
    possible += weight;
    const quality = Number.isFinite(scores[key]) ? Math.min(100, Math.max(0, scores[key])) : 0;
    const growth = key === "water" ? 5 * training : practiced;
    // 育成分はその工程を高精度に仕上げた時に得る。
    earned[key] = weight * (.92 * quality + growth * Math.max(0, (quality - 75) / 25)) / 100 + (bonusByStep[key] || 0) - (loss[key] || 0) * scale;
    best[key] = weight * (92 + growth) / 100 + (BEST_BONUS[key] || 0);
  }
  // 単工程の教材だけで一台分のランクを得ることはない。
  return { earned, best, possible: Math.max(60, possible) };
}
const BEST_BONUS = { heat: 1.2, pull: 1.1 };

export function cumulativeRankScore(cs, flavors, live = null) {
  const { earned, possible } = cumulativeRankParts(cs, flavors, live);
  const total = Object.values(earned).reduce((sum, value) => sum + value, 0);
  return Math.round(1000 * Math.max(0, total) / possible) / 10;
}

/**
 * 工程中のゲージの帯（#4567）。その工程の点が0の時（ほかの工程の分だけ）から、満点で終えた時までを
 * ランクの点と同じ物差しで返す。value は今の位置（その工程の進み具合と出来、ミスの減点も含む）。
 * value は0で止めないので、前の工程の減点が大きくても一操作ごとに動く。0以上では cumulativeRankScore と同じ値。
 * step は water / holes / heat / steam / pull / care1 / care2 / care3。この一台で採点しない工程は null。
 */
export function cumulativeRankWindow(cs, flavors, step, live = null) {
  const { earned, best, possible } = cumulativeRankParts(cs, flavors, live);
  if (!(step in best)) return null;
  const total = Object.values(earned).reduce((sum, value) => sum + value, 0);
  const others = Object.entries(earned).reduce((sum, [key, value]) => key === step ? sum : sum + value, 0);
  return { from: 100 * others / possible, to: 100 * (others + best[step]) / possible, value: Math.round(1000 * total / possible) / 10 };
}
