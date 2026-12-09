// 恋人の固有場面の初読報酬（stat-design/SPEC X5）。経験値だけ先行公開し、盤の公開条件は変えない。
import { state } from "./state.js";
import { gainExp } from "./growth.js";

export const LOVER_SCENE_EXP = 20;

/** 完読した開始台本だけを数える。jump先・中断・別セーブ・既読の旧セーブへは再付与しない。 */
export function awardLoverSceneExp(id, owner) {
  if (!owner || state !== owner) return 0;
  const match = /^lover_(tsumugi|minto|rio|ageha|mashiro|samechan|hiyori|noor)_lv[1-5](?:_[bc])?$/.exec(id || "");
  const noorScene = /^ch5_noor_lover_(?:welcome|night|farewell|again)$/.test(id || "");
  const character = match?.[1] || (noorScene ? "noor" : id === "hiyori_feelings_spoken" ? "hiyori" : null);
  if (!character || !state.lovers?.includes(character)) return 0;
  const key = `_lover_exp_${id}`;
  if (state.flags[key] || state.loverEventsSeen?.includes(id)
    || state.flags[noorScene ? `_${id}` : `_${id}_reward_done`]
    || id === "hiyori_feelings_spoken" && state.flags._hiyori_feelings_spoken) return 0;
  state.flags[key] = true;
  return gainExp(LOVER_SCENE_EXP, { key: character, tag: "会話", source: "lover", first: true });
}
