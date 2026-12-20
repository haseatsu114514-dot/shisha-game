// Shared by the actual bench entry and its in-game preview.
import { withLoading } from "../core/loading.js";
import { state } from "../core/state.js";
import { modal, withSceneLoading } from "../core/ui.js";
import { gameLoadingOptions } from "../core/loading-context.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";

// 会話中の先読みは黙って失敗してよいが、実際の作業台が同じ通信を待っている場合は
// 台を開き直さずスタイルだけを読み直す。完了済みのスタイルは同期のまま。
export function craftStylesReady(mode, signal = null) {
  const sheets = ["craft", "craft-effects", "craft-paper", "craft-stage", "craft-vertical"];
  if (mode === "tournament") sheets.push("tournament");
  const load = () => withMinigameStyles(sheets, null, undefined, 15000);
  const task = load();
  if (!signal || !task) return task;
  const owner = state;
  return wait(task);

  async function wait(pending) {
    while (pending) {
      try {
        await withSceneLoading(pending, "作業台を準備しています…", { signal, test: "bench-styles-loading" });
        return;
      } catch {
        if (signal.aborted || state !== owner) return;
        const retry = await modal({ signal,
          title: "作業台を読み込めませんでした",
          body: "通信を確認して、もう一度お試しください。",
          options: [
            { label: "もう一度試す", value: true, primary: true, test: "bench-styles-retry" },
            { label: "タイトルへ戻る", value: false, test: "bench-styles-title" },
          ],
        });
        if (signal.aborted || state !== owner) return;
        if (!retry) { location.reload(); return; }
        pending = load();
      }
    }
  }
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
