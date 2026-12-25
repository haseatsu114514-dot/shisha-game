import { soulBonus } from "../core/recipe-book.js";

// 一台勝負と講評は穴・炭・完成品・対象の調整を等分する。大会の総合点や各工程の点には重ねない。
export function practiceScore(cs, craftQuality, careCount) {
  const care = (cs?.careHistory || []).slice(0, careCount);
  const scores = [cs?.holes?.score, cs?.heat?.score, craftQuality, ...care.map(item => item?.score)].filter(Number.isFinite);
  if (!scores.length) return 0;
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return Math.min(100, average + soulBonus(cs));
}
