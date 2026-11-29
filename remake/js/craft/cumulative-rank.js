// 一台で使う工程だけに配点する。機材や配合を選んだ時点で味の好みは採点しない。
import { mixMasteryProfile } from "../core/flavor-mastery.js";
import { usesFoil } from "./holes_logic.js";

export const CUMULATIVE_FLOORS = Object.freeze([0, 12, 34, 68, 88.5, 95.5, 98]);
// 第1章の標準操作ではBも出る。Sの境目で「A以下」全体の割合を決める。
const CHAPTER_ONE_FLOORS = Object.freeze([0, 12, 34, 85.5, 90.4, 95.5, 98]);
export const cumulativeRankFloors = cs => cs.chapter === 1 ? CHAPTER_ONE_FLOORS : CUMULATIVE_FLOORS;
const WEIGHTS = { water: 8, mix: 6, holes: 12, heat: 18, steam: 14, pull: 16, care1: 13, care2: 13 };

export function cumulativeRankScore(cs, flavors) {
  const steps = new Set(cs.rankSteps);
  if (steps.has("setup")) steps.add("water");
  const mastery = cs.mixInfo ? mixMasteryProfile({ flavorMastery: cs.masteryAtStart }, cs.mix, flavors).progress : 0;
  const board = Math.min(1, (cs.rankBoardNodes || 0) / 40);
  // 水を入れた後の配合確定で既得点を再計算しない。熟練度は配合以降に効く。
  const practiced = Math.min(8, 5 * board + 6 * mastery);
  const scores = {
    water: cs.waterResult?.score,
    mix: cs.mixInfo && cs.mixInfo.regOk !== false ? 100 : 0,
    holes: cs.holes?.score, heat: cs.heat?.score,
    steam: cs.steam?.score, pull: cs.pullDone ? cs.pull?.score : 0,
    care1: cs.careHistory?.[0]?.score, care2: cs.careHistory?.[1]?.score,
  };
  // 結果カードを閉じる前の調整も、その口が確定した直後に一度だけ反映する。
  const careKey = `care${cs.careRound}`;
  if (cs.arcade?.parts?.[careKey] !== undefined && cs.care) scores[careKey] = cs.care.score;
  if (cs.steamLive || Number.isFinite(cs.steam?.unhitFraction)) {
    const safeTime = cs.steam?.unhitFraction ?? cs.steamLive.progress;
    scores.steam = Math.min(1, Math.max(0, safeTime)) * 20 + (scores.steam || 0) * .8;
  }
  let earned = 0, possible = 0;
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    if (!steps.has(key)) continue;
    if (key === "holes" && (cs.holes?.skipped || !usesFoil(cs))) continue;
    possible += weight;
    const quality = Number.isFinite(scores[key]) ? Math.min(100, Math.max(0, scores[key])) : 0;
    const growth = key === "water" ? 5 * board : practiced;
    // 育成分はその工程を高精度に仕上げた時に得る。
    earned += weight * (.92 * quality + growth * Math.max(0, (quality - 75) / 25)) / 100;
  }
  // 単工程の教材だけで一台分のランクを得ることはない。
  return Math.round(1000 * earned / Math.max(60, possible)) / 10;
}
