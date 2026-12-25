// 章ごとの共通規格。時間はゲーム内の経過分で、実時間のタイマーには使わない。
const FORMATS = [
  null,
  { grams: 10, minutes: 15, rounds: 1 },
  { grams: 15, minutes: 30, rounds: 2 },
  { grams: 20, minutes: 45, rounds: 3 },
  { grams: 20, minutes: 60, rounds: 3 },
];

export const formatForChapter = chapter => FORMATS[chapter] ? { ...FORMATS[chapter] } : null;

// 新しい一台を始める時だけ呼ぶ。途中セーブの再開時はその台の規定を使う。
export function applyTournamentFormat(cs, chapter = cs.chapter) {
  const format = formatForChapter(chapter);
  if (format) cs.tournamentFormat = format;
  return cs;
}

export const tournamentFormat = cs => cs?.tournamentFormat ?? null;
export const careRounds = cs => tournamentFormat(cs)?.rounds ?? 2;
// 水煙VSはどの器も12g。大会専用の葉の耐久補正・調整回数は使わない。
export const bowlCapacity = (cs, fallback) => cs?.practiceKind === "versus" ? 12 : tournamentFormat(cs)?.grams ?? fallback;
export function elapsedMinutes(cs, round) {
  const format = tournamentFormat(cs);
  return format ? Math.round(format.minutes * Math.min(format.rounds, Math.max(0, round)) / format.rounds) : 15 * round;
}

export function tournamentSteps(cs, steps) {
  if (!tournamentFormat(cs) || !steps.some(([key]) => key === "care2")) return steps;
  const count = careRounds(cs);
  if (count === 1) return steps.filter(([key]) => key !== "care2");
  if (count === 3 && !steps.some(([key]) => key === "care3")) return [...steps, ["care3", "調整3回目"]];
  return steps;
}

// 未実施も空欄で返す。熱を最後まで保ったかどうかを途中の履歴だけで判定しない。
export const careRecords = cs => Array.from({ length: careRounds(cs) }, (_, i) => cs?.careHistory?.[i]);

// 投票は準備・提供・初回調整・最終調整。調整が3回ある大会も最後の票は4回目。
export const lastBallot = cs => Math.min(4, 2 + careRounds(cs));
export const ballotTastingRound = (cs, ballot) => ballot === lastBallot(cs) ? 1 + careRounds(cs) : ballot - 1;
