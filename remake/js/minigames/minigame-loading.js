// 本編の長い待ちだけにフレーバー解説を出す。単体試遊では従来の漫画を使う。
import { LOADING_FLAVORS } from "../core/loading-flavors.js";
import { withLoading } from "../core/loading.js";
import { state } from "../core/state.js";

export function minigameLoadingOptions(save = state) {
  return save ? { flavors: LOADING_FLAVORS } : { context: "craft", chapter: 1, isMet: null };
}

export function withMinigameLoading(prepare, { host, label, signal } = {}) {
  return withLoading(prepare, { host, label, signal, activity: !!state, ...minigameLoadingOptions() });
}
