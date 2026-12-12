// 本編のラクダレース。旧版は camel-race.html から引き続き試遊できる。
// セーブや報酬の確定は訪問の呼び出し元に任せ、完走した全レースを順に返す。
import { config } from "../core/state.js";
import { silenceBgm } from "../core/audio.js";
import { buildVersioned } from "../core/asset-version.js";
import { withMinigameLoading } from "./minigame-loading.js";

// 配信時の js/bundle と開発時の js/minigames は同じ深さ。
const assets = (name) => new URL("../../camel-astra/" + name, import.meta.url).href;
let loading;
export function loadCamelArt() {
  if (!loading) {
    loading = Promise.all(
      ["suv.webp", "sunset.webp", "hajime.webp", "dusk.webp", "cover.webp", "title.webp"].map((name) => {
        const image = new Image();
        image.src = assets(name);
        return image.decode();
      }),
    ).catch(() => {
      loading = null;
    });
  }
  return loading;
}

export async function runCamelRace({ host = document.getElementById("stage"), signal, ...options } = {}) {
  const runs = [];
  const summary = () => ({
    completed: runs.length > 0,
    cancelled: !runs.length,
    runs,
    best: runs.reduce((best, run) => (!best || run.total > best.total ? run : best), null),
    last: runs.at(-1) || null,
  });
  if (signal?.aborted) return summary();
  const module = import("../../camel-astra/game.js");
  await withMinigameLoading(() => Promise.all([loadCamelArt(), module]), { host, signal, label: "ラクダレース" });
  const { mountRace } = await module;
  if (signal?.aborted) return summary();
  const restore = silenceBgm({ ui: true });
  let dispose, exit;
  try {
    const closed = new Promise((resolve) => {
      exit = resolve;
    });
    const muted = config.mute || config.muted;
    dispose = mountRace(host, {
      ...options,
      assets,
      stylesheet: buildVersioned(assets("style.css")),
      musicVolume: muted ? 0 : config.bgmVolume,
      seVolume: muted ? 0 : config.seVolume,
      onFinish: (run) => runs.push(run),
      onExit: exit,
    });
    signal?.addEventListener("abort", exit, { once: true });
    await closed;
    return summary();
  } finally {
    signal?.removeEventListener("abort", exit);
    dispose?.();
    restore();
  }
}
