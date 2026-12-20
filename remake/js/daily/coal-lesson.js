// tonariの仕事後。読み終えなかった技は、次のシフトでもう一度選べる。
import { state, save } from "../core/state.js";
import { affinityLevel } from "../core/stats.js";
import { growthEnabled } from "../core/growth-mode.js";
import { SUMI_TRAINING } from "../core/growth-lessons.js";
import { play } from "../vn/engine.js";
import { hasCoalTraining } from "../craft/coals.js";

export const COAL_LESSON = "ch1_sumi_cube_coals";
export function availableSumiTraining() {
  if (!state) return [];
  return SUMI_TRAINING.filter(lesson => {
    // 旧能力モードでは元の♥2のキューブ炭だけ。
    if (!growthEnabled() && (lesson.scene !== COAL_LESSON || affinityLevel("sumi") < 2)) return false;
    return state.chapter >= lesson.chapter && (!lesson.requiresCube || hasCoalTraining(state.flags))
      && !lesson.unlocks.every(key => state.flags[key] === true);
  });
}
export const canStudyCubeCoals = () => availableSumiTraining().some(l => l.scene === COAL_LESSON);

export function completeCoalLesson(student, result, scene = COAL_LESSON) {
  if (student !== state || result?.cancelled || result?.id !== scene || !result.visited?.includes(scene)) return false;
  const lesson = availableSumiTraining().find(l => l.scene === scene);
  if (!lesson) return false;
  for (const key of lesson.unlocks) state.flags[key] = true;
  save();
  return true;
}

export async function studySumiTraining(scene, { signal } = {}) {
  if (signal?.aborted || !availableSumiTraining().some(l => l.scene === scene)) return false;
  const student = state;
  const result = await play(scene, { bg: "res://assets/backgrounds/bg_tonari_inside.png", signal });
  return !signal?.aborted && completeCoalLesson(student, result, scene);
}
