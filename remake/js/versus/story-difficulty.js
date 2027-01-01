// ストーリーの一周だけに適用。フリー対戦のCPUの強さ・投票・ランクの境目とは独立。
export const STORY_DIFFICULTIES = {
  easy: { label: "簡単", hint: "弾はゆっくり　穴あけも余裕あり",
    speed: .98, interval: 1.18, introSpeed: .82, introInterval: 1.25, offset: .105, gap: 1.12, needle: 1.15, timing: 1.15 },
  normal: { label: "普通", hint: "予告を見て　弾の切れ目を狙おう",
    speed: 1, interval: 1, introSpeed: 1.035, introInterval: .94, offset: .13, gap: .95, needle: 1, timing: 1 },
  // 拍に丸めた後も、全ての店で洞察の2回の成長が結晶の間隔に出るようにする。
  hard: { label: "難しい", hint: "速い弾と狭い隙間　判定もシビア",
    speed: 1.08, interval: .865, introSpeed: 1.08, introInterval: .86, offset: .145, gap: .86, needle: .9, timing: .86 },
};

export const validDifficulty = id => typeof id === "string" && Object.hasOwn(STORY_DIFFICULTIES, id);
export function storyDifficulty(id, intro = false) {
  const course = STORY_DIFFICULTIES[validDifficulty(id) ? id : "normal"];
  // 初勝利までの練習弾は曲に合わせた波がなく、別に速度と密度を調整できる。
  return intro ? { ...course, speed: course.introSpeed, interval: course.introInterval } : course;
}
// 選択済みなら、まだ最初の店を選んでいなくても中断復帰。古い途中記録は普通で続ける。
export const needsDifficulty = p => !validDifficulty(p.difficulty) && !p.xp && !p.defeated.length && !p.elapsedMs && !p.challenger;
