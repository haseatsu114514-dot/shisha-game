// ストーリーの経験値から毎回求める。保存やフリー対戦の固定能力には足さない。
import { REFRESH_RADII, refreshRestoresMental } from "../core/stat-step-tables.js";
import { level, stats } from "./rules.js";

export function storyRefresh(xp) {
  const guts = Math.ceil(stats(xp).guts / 10);
  const full = REFRESH_RADII[guts - 1] === Infinity;
  return { full, mental: refreshRestoresMental(guts), bonus: full ? 0 : 8 * (level(xp) - 1) };
}

/** 既存の能力の説明に、その試合で増えたリフレッシュの効果だけを添える。 */
export function refreshGain(previous, xp) {
  if (level(previous) >= level(xp)) return "";
  const before = storyRefresh(previous), after = storyRefresh(xp);
  if (before.full) return "";
  if (after.full) return "リフレッシュが画面全体に 1回→3回";
  return after.mental && !before.mental
    ? "リフレッシュの範囲拡大 心も1段回復"
    : "リフレッシュの範囲が少し広がった";
}
