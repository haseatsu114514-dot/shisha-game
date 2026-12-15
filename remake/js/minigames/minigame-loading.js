// 本編では長い待ちだけ、単体の試遊では通常の遅延後に同じフレーバー解説を出す。
import { withLoading } from "../core/loading.js";
import { state } from "../core/state.js";

export function minigameLoadingOptions(save = state) {
  return { activity: !!save, flavor: true };
}

export function withMinigameLoading(prepare, { host, label, signal } = {}) {
  return withLoading(prepare, { host, label, signal, ...minigameLoadingOptions() });
}
