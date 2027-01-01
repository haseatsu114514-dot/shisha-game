// ストーリーの一周だけに適用。フリー対戦のCPUの強さ・投票・ランクの境目とは独立。
// shops・b は訪問順の基本席・常連B。決勝2戦は基本席・アダム・スミさんの順に基準を分ける。
// 普通では相手ごとの蒸らしの難しさを基本席で均す。初勝利前は練習弾が全店共通。
export const STORY_DIFFICULTIES = {
  easy: { label: "簡単", hint: "弾はゆっくり　穴あけも余裕あり",
    lines: { shops: [62, 69, 72, 73], b: [82, 87, 88, 88], doctor: [77, 83, 86], mecha: [76, 82, 85],
      taste: [.9, .9, .9, .9, .9, .9] },
    speed: .98, interval: 1.18, introSpeed: .82, introInterval: 1.25, offset: .105, gap: 1.12, needle: 1.15, timing: 1.15 },
  normal: { label: "普通", hint: "四店では蒸らしと味が決め手",
    lines: { shops: [76, 83.5, 85.5, 87.5], b: [86, 93, 96, 98], doctor: [90, 96, 99], mecha: [90, 96, 99],
      taste: [.9, 1, 1.1, 1.1, 1.75, 1.75], introTaste: .5, steamWeight: .55,
      offsets: {
        naru: [0, -3.5, -2, -7], ageha: [2.5, 0, 0, 1],
        adam: [2.5, -2.5, 0, -5.5], minto: [0, -1.75, 1.5, 0],
      } },
    speed: 1, interval: 1, introSpeed: 1.035, introInterval: .94, offset: .13, gap: .95, needle: 1, timing: 1 },
  hard: { label: "難しい", hint: "速い弾と狭い隙間　判定もシビア",
    lines: { shops: [71, 81, 86, 89], b: [87, 94, 97, 99], doctor: [95, 97, 100], mecha: [95, 97, 100],
      taste: [.9, 1, 1.1, 1.1, 1.75, 1.75] },
    speed: 1.08, interval: .865, introSpeed: 1.08, introInterval: .86, offset: .145, gap: .86, needle: .9, timing: .86 },
};

export const validDifficulty = id => typeof id === "string" && Object.hasOwn(STORY_DIFFICULTIES, id);
export function storyDifficulty(id, intro = false) {
  const course = STORY_DIFFICULTIES[validDifficulty(id) ? id : "normal"];
  // 初勝利までの練習弾は曲に合わせた波がなく、別に速度と密度を調整できる。
  return intro ? { ...course, speed: course.introSpeed, interval: course.introInterval } : course;
}
// 選択済みなら、まだ最初の店を選んでいなくても中断復帰。古い途中記録は普通で続ける。
export const needsDifficulty = p => !validDifficulty(p.difficulty) && !p.losses && !p.defeated.length && !p.elapsedMs && !p.challenger;
