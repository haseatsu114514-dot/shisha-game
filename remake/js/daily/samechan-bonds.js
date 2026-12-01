// サメちゃんの恋人絆。旧セーブの高Lvでも、実読了がない前段は飛ばさない。
// 台詞: lover_events.json / 本名・泳ぎの原稿: samechan.json。
import { DB } from "../core/data.js";
import { state, save } from "../core/state.js";
import { gainAffinity, releaseLoveAffinity, prepareLoveAffinity, privateBondScope } from "../core/stats.js";
import { recordRouteEvent } from "../core/gallery-progress.js";
import { play, isPlaying } from "../vn/engine.js";

let playing = false;
const stages = [1, 2, 3, 4, 5].map(level => ({ level, id: `lover_samechan_lv${level}` }));
const fragments = { 3: "samechan_future_private_swimming", 4: "samechan_future_private_name" };

/** 恋人として実際に会った私的な場面で読む、最初の未読の本編。追加bは候補に入れず、本編の直後に続けて読む（#4468・#4590）。 */
export function samechanMilestoneDue() {
  if (!state || (state.chapter || 1) < 2 || !(state.lovers || []).includes("samechan")) return null;
  const next = stages.find(stage => !(state.loverEventsSeen || []).includes(stage.id));
  if (!next || (state.loveLevel.samechan || 1) < next.level || !DB.dialogues[next.id]?.lines?.length) return null;
  // 必要な原稿がない時は止まる。後段へ飛んで秘密や報酬を埋めない。
  const fragment = fragments[next.level];
  if (fragment && !DB.dialogues[fragment]?.lines?.length) return null;
  return next.id;
}

/** 告白成立の読了後/専用デートの読了後。1回の対面につき本編1つ（あれば追加bを直後に続ける）。 */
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
    const level = stages.find(entry => entry.id === id)?.level;
    try {
      if (level) recordRouteEvent("samechan", level);
    } catch { /* 記録の失敗で節目の読了を妨げない */ }
    // 本編の直後に、未読の追加bがあれば同じ対面で続ける（#4468）。報酬は本編の一度だけ。
    // 保留中の点数の解放は b のあとで行う（b の前に解放すると、報酬が次の段の未読に再保留される）。
    // 中断されても本編の読了は残す。b の途中で止まったときは b を未読のままにする。
    const extra = `${id}_b`;
    if (DB.dialogues[extra]?.lines?.length && !state.loverEventsSeen.includes(extra)
      && state === owner && !signal?.aborted) {
      const extraResult = await play(extra, { signal });
      if (state === owner && !signal?.aborted && extraResult && !extraResult.cancelled) {
        state.loverEventsSeen.push(extra);
        try {
          if (level) recordRouteEvent("samechan", `${level}b`);
        } catch { /* 記録の失敗で節目の読了を妨げない */ }
      }
    }
    const rewardKey = `_${id}_reward_done`;
    if (!state.flags[rewardKey]) {
      state.flags[rewardKey] = true;
      gainAffinity("samechan", 6); // 共通の恋人補正で通常3P。能力は自動イベントで増やさない。
    }
    releaseLoveAffinity("samechan");
    save();
    return true;
  } finally {
    restorePrivate();
    playing = false;
  }
}
