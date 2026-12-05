// Shared by the actual bench entry and its in-game preview.
import { withLoading } from "../core/loading.js";
import { state } from "../core/state.js";
import { gameLoadingOptions } from "../core/loading-context.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";

export function craftStylesReady(mode) {
  const sheets = ["craft", "craft-effects", "craft-paper", "craft-stage", "craft-vertical"];
  if (mode === "tournament") sheets.push("tournament");
  return withMinigameStyles(sheets);
}
// 本編の作りパート内ではローディング漫画を出さない。試遊プレビュー（preview: true）だけ従来どおり。
export function prepareBenchEntry(preparation, chapter, steps = [], { preview = false } = {}) {
  const assetsReady = preparation.assetsReady || preparation;
  if (!preview) return Object.assign(Promise.resolve(preparation), { assetsReady });
  const ready = withLoading(({ report }) => {
    if (steps.length) {
      let done = 0;
      const completed = () => {
        // Progress reporting must never change the result of the actual preparation.
        try { report(++done, steps.length); } catch { /* Display only. */ }
      };
      for (const step of steps) void Promise.resolve(step).then(completed, completed);
    }
    return preparation;
  }, {
    label: "作業台を準備しています…", activity: false,
    // Comics unlock per character: only those whose whole cast the player has met (loading-comics.js).
    ...gameLoadingOptions(state, { chapter: chapter || 1, record: false }),
  });
  // Downstream step preparation still waits for the actual assets separately.
  return Object.assign(ready, { assetsReady });
}
