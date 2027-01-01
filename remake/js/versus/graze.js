// 共通の弾幕が確定した一台分の累計だけを読む。残像の連鎖や描画回数では加点しない。
export const GRAZE_LIMIT = 3;
export const GRAZE_POINTS = 2;
const credits = grazes => Number.isSafeInteger(grazes) && grazes > 0 ? Math.min(GRAZE_LIMIT, grazes) : 0;

// 集中・温度・完成品質が参照する cs.steam.score は素点のまま。VSの5項目のうち蒸らしにだけ反映する。
export function grazeScore(score, grazes) {
  if (!Number.isFinite(score) || score <= 0) return score;
  return Math.min(100, score + GRAZE_POINTS * credits(grazes));
}

// 上昇中に限り、1回につき残りの6%分を先に見せる。終了時は必ず実際の点に合流する。
export function grazeProgress(elapsed, grazes) {
  return elapsed + (1 - elapsed) * .06 * credits(grazes);
}

export function grazeReport({ score, grazes = 0 }) {
  const total = grazeScore(score, grazes);
  const effect = total > score ? `蒸らし＋${total - score}点`
    : score === 100 ? "蒸らし満点" : score === 0 ? "蒸らし0点" : "加点なし";
  return { score: total, note: `かすり${grazes}回　${effect}` };
}
