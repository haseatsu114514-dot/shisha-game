// サメちゃんの恋人絆。旧セーブの高Lvでも、実読了がない前段は飛ばさない。
// 台詞: lover_events.json / 本名・泳ぎの原稿: samechan.json。
import { DB } from "../core/data.js";
import { state, save } from "../core/state.js";
import { gainAffinity, releaseLoveAffinity, prepareLoveAffinity, privateBondScope } from "../core/stats.js";
import { recordRouteEvent } from "../core/gallery-progress.js";
import { play, isPlaying } from "../vn/engine.js";

let playing = false;
const stages = [1, 2, 3, 4, 5].map(level => ({ level, id: `lover_samechan_lv${level}` }));
// 他のヒロインと同じ追加b台本（lover_<id>_lv<N>_b。romance.js の loverMilestoneDue と同じ並び）。台本があれば、その段の本編の直後に読む（Issue #4468）。
const stageOrder = () => stages.flatMap(stage => {
  const extra = `${stage.id}_b`;
  return DB.dialogues[extra] ? [stage, { level: stage.level, id: extra, extra: true }] : [stage];
});
const fragments = { 3: "samechan_future_private_swimming", 4: "samechan_future_private_name" };

/** 恋人として実際に会った私的な場面で読む、最初の未読イベント。 */
export function samechanMilestoneDue() {
  if (!state || (state.chapter || 1) < 2 || !(state.lovers || []).includes("samechan")) return null;
  const next = stageOrder().find(stage => !(state.loverEventsSeen || []).includes(stage.id));
  if (!next || (state.loveLevel.samechan || 1) < next.level || !DB.dialogues[next.id]?.lines?.length) return null;
  // 必要な原稿がない時は止まる。後段へ飛んで秘密や報酬を埋めない。
  const fragment = fragments[next.level];
  if (fragment && !DB.dialogues[fragment]?.lines?.length) return null;
  return next.id;
}

/** 告白成立の読了後/専用デートの読了後。1回の対面につき1場面だけ。 */
export async function playSamechanMilestone({ signal = null } = {}) {
  if (playing || isPlaying() || signal?.aborted || !state?.lovers?.includes("samechan") || state.chapter < 2) return false;
  const owner = state;
  if (DB.loverEventsLoaded === false && !await prepareLoveAffinity(["samechan"], { signal })) return false;
  if (state !== owner || signal?.aborted || playing || isPlaying()) return false;
  const id = samechanMilestoneDue() || (releaseLoveAffinity("samechan") && samechanMilestoneDue());
  if (!id) return false;
  const restorePrivate = privateBondScope();
  playing = true;
  try {
    if (signal?.aborted) return false;
    const result = await play(id, { signal });
    if (state !== owner || signal?.aborted || (!result || result.cancelled)) return false;
    state.loverEventsSeen.push(id);
    // ギャラリーのルート記録「閲覧した段階」へも通知する（#3164 B。完読が確定したここでだけ通知するので、
    // 中断・キャンセルでは記録されない。recordRouteEvent 側で重複は排除される）
    try {
      const stage = stageOrder().find(entry => entry.id === id);
      if (stage) recordRouteEvent("samechan", stage.extra ? `${stage.level}b` : stage.level);
    } catch { /* 記録の失敗で節目の読了を妨げない */ }
    releaseLoveAffinity("samechan");
    const rewardKey = `_${id}_reward_done`;
    if (!state.flags[rewardKey]) {
      state.flags[rewardKey] = true;
      gainAffinity("samechan", 6); // 共通の恋人補正で通常3P。能力は自動イベントで増やさない。
    }
    save();
    return true;
  } finally {
    restorePrivate();
    playing = false;
  }
}
