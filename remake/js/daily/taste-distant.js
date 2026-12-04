// 物語の味覚不調（第2章DAY5で始まる）の判定。寝る前の家シーシャ（daily/home-shisha.js）と、大会での配合の発見（craft/steps.js・HSN10）が使う。
// DOM を持たない。保存は変えない。
import { state } from "../core/state.js";
import { chapterThreeScenes } from "../chapters/ch3-scenes.js";

/**
 * 物語の味覚不調（第2章DAY5で始まる）。第3章の東京で「ダブルアップルの輪郭」（ch3_taste_return）を読むまで戻らない。
 * 東京へ発つ前の地元の3日（ch3_prep_opening「無理に吸って確かめるな」）と東京の前半も不調のまま。第4章以降は戻った後。
 * 保存は変えない（第3章の進み具合は flags._ch3_intro.stage を読むだけ）。
 */
export function tasteDistant(s = state) {
  if (!s?.flags?._ch2_taste_distant) return false;
  if (s.chapter === 2) return true;
  if (s.chapter !== 3) return false;
  const stage = s.flags._ch3_intro?.stage;
  const returned = chapterThreeScenes(s).findIndex((scene) => scene.id === "ch3_taste_return");
  return !(Number.isInteger(stage) && returned >= 0 && stage > returned);
}
