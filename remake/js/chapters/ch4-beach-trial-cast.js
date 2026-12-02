// 水着回の試写（ch4-beach-trial.js）の、画面を持たない部分: 来られる人・恋人・よく使う組み合わせ・使い捨ての状態。
// 試写の画面（DOM・会話エンジン）から切り離して、node のテストからも読めるようにしている。本編はこのファイルを読まない。
import { newState } from "../core/state.js";
import { ROMANCEABLE } from "../core/stats.js";
import { CH4_BEACH_PEOPLE } from "./ch4-beach.js";

/** 砂浜に来られる人の全員（本編の顔ぶれの並び）。 */
export const CH4_BEACH_TRIAL_CAST = CH4_BEACH_PEOPLE;
/** 恋人にできる人のうち、砂浜に来られる人（二人の時間がある人）。 */
export const CH4_BEACH_TRIAL_LOVERS = Object.freeze(CH4_BEACH_PEOPLE.filter(id => ROMANCEABLE.includes(id)));

/** よく使う組み合わせ（来る人・恋人）。0人・1人・2人以上の恋人、一人だけ、全員。 */
export const CH4_BEACH_TRIAL_PRESETS = Object.freeze([
  { id: "one", label: "一人だけ（つむぎ）", present: ["tsumugi"], lovers: [] },
  { id: "few", label: "少なめ（いつもの3人）", present: ["tsumugi", "mashiro", "naru"], lovers: [] },
  { id: "all", label: "全員（15人）", present: [...CH4_BEACH_PEOPLE], lovers: [] },
  { id: "lover1", label: "恋人1人（凛想）", present: ["tsumugi", "rio", "mashiro", "naru"], lovers: ["rio"] },
  { id: "lovers", label: "恋人3人（栞・ひより・ヌール）", present: ["tsumugi", "minto", "mashiro", "hiyori", "noor", "naru", "adam"], lovers: ["minto", "hiyori", "noor"] },
  { id: "allLovers", label: "全員＋恋人8人", present: [...CH4_BEACH_PEOPLE], lovers: [...ROMANCEABLE] },
]);
const SWIM_FLAG = "_samechan_swimming_known";

/** 使い捨ての状態。全員と面識があり、第4章の前夜にいる扱い。恋人は選んだ人だけ。 */
export function beachTrialState({ lovers = [], swimKnown = false } = {}) {
  const value = newState();
  value.chapter = 4;
  value.slot = 0;
  for (const id of [...CH4_BEACH_PEOPLE, "hajime"]) value.met[id] = true;
  value.lovers = CH4_BEACH_TRIAL_LOVERS.filter(id => lovers.includes(id));
  value.flags._samechan_nickname_known = true; // 第4章の時点では「サメちゃん」と呼べている
  value.flags._minto_name_known = true; // 恋人のみんとは、二人の時は「栞」
  if (swimKnown) value.flags[SWIM_FLAG] = true;
  return value;
}
