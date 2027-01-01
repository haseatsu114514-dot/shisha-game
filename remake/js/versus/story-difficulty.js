// ストーリーの一周だけに適用。フリー対戦のCPUの強さ・投票・ランクの境目とは独立。
// shops は訪問順。決勝2戦の点数はそれぞれの課題に合わせる。
export const STORY_DIFFICULTIES = {
  easy: { label: "簡単", hint: "弾はゆっくり　穴あけも余裕あり",
    lines: { shops: [69, 77, 83, 85], doctor: 94, mecha: 94 },
    speed: .98, interval: 1.18, introSpeed: .82, introInterval: 1.25, offset: .105, gap: 1.12, needle: 1.15, timing: 1.15 },
  normal: { label: "普通", hint: "予告を見て　弾の切れ目を狙おう",
    lines: { shops: [78, 84, 89, 92], doctor: 96, mecha: 96 },
    speed: 1, interval: 1, introSpeed: 1.035, introInterval: .94, offset: .13, gap: .95, needle: 1, timing: 1 },
  hard: { label: "難しい", hint: "速い弾と狭い隙間　判定もシビア",
    lines: { shops: [85, 90, 94, 96], doctor: 98, mecha: 99 },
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
