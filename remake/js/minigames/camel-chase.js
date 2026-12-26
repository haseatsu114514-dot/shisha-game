// 本編のラクダレース。旧版は camel-race.html から引き続き試遊できる。
// セーブや報酬の確定は訪問の呼び出し元に任せ、完走した全レースを順に返す。
import { config } from "../core/state.js";
import { toast } from "../core/ui.js";
import { waitForMinigameLinks } from "./minigame-styles.js";
import { playBgm, requestedBgm, silenceBgm, stopBgm } from "../core/audio.js";
import { buildVersioned } from "../core/asset-version.js";
import { prepareImage } from "../core/loading-prefetch.js";
import { withMinigameLoading } from "./minigame-loading.js";

// タイトル・大会選択・結果では、専用のタイトル曲（Suno生成・オーナー採用）を本編のBGMとして流す。
const CAMEL_MENU_BGM = "bgm_camel_title";
const MENU_PHASES = new Set(["title", "cups", "guide", "rules", "rivals", "stable", "result"]);

let styleRetry = 0;

// 配信時の js/bundle と開発時の js/minigames は同じ深さ。
const assets = (name) => new URL("../../camel-astra/" + name, import.meta.url).href;
let loading;
export function loadCamelArt() {
  if (!loading) {
    // 走路と車は mountRace の createTrack がタイトル中に読み込む。
    // そちらや結果の絵を待たず、表紙に失敗しても操作できるようにする。
    loading = Promise.all(
      ["cover.webp", "title.webp"].map(name => prepareImage(assets(name), { timeoutMs: 3000 })),
    ).then(() => undefined).catch(() => {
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
  // 本編の曲は止めておく。ただしタイトル系の画面では、代わりにレース曲を本編BGMとして流す
  // （レース中は camel-astra 側のシンセ音楽が鳴るので、本編BGMは再び止める）。
  const previousBgm = requestedBgm();
  let releaseSilence = silenceBgm({ ui: true });
  let menuBgm = false;
  const applyPhase = (phase) => {
    // カットインとリザルトの絵は、実際にレースを選んだときだけ準備。開始は待たせない。
    if (phase === "count") {
      for (const name of ["hajime.webp", "dusk.webp"]) void prepareImage(assets(name), { signal }).catch(() => {});
    }
    const menu = MENU_PHASES.has(phase);
    if (menu === menuBgm) return;
    menuBgm = menu;
    if (menu) {
      releaseSilence?.();
      releaseSilence = null;
      playBgm(CAMEL_MENU_BGM);
    } else {
      if (requestedBgm() === CAMEL_MENU_BGM) stopBgm(0.3);
      releaseSilence = silenceBgm({ ui: true });
    }
  };
  let dispose, exit;
  try {
    const closed = new Promise((resolve) => {
      exit = resolve;
    });
    const muted = config.mute || config.muted;
    const stylesheet = new URL(buildVersioned(assets("style.css")));
    // 無応答のリクエストをブラウザが共有したままでも、次の入場は新しい通信から始める。
    if (styleRetry) stylesheet.searchParams.set("retry", String(styleRetry));
    dispose = mountRace(host, {
      ...options,
      assets,
      stylesheet: stylesheet.href,
      // 本編は必須の style.css だけを待つ。失敗時は完走扱いにせず、元の画面から再入場できる。
      watchStyle(link, reveal) {
        waitForMinigameLinks("ラクダレース", [link], 15000).then(reveal, () => {
          exit();
          if (signal?.aborted || !link.isConnected) return;
          styleRetry++;
          toast("ラクダレースを読み込めませんでした。もう一度お試しください", { se: "error" });
        });
      },
      musicVolume: muted ? 0 : config.bgmVolume,
      seVolume: muted ? 0 : config.seVolume,
      onFinish: (run) => runs.push(run),
      // 完走後、結果画面で選んだ次走の技も、同じ完走分の記録として確定する。
      onEquip(skill) {
        if (runs.length) runs.at(-1).nextSkill = skill;
      },
      onExit: exit,
      onPhase: applyPhase,
    });
    signal?.addEventListener("abort", exit, { once: true });
    await closed;
    return summary();
  } finally {
    signal?.removeEventListener("abort", exit);
    dispose?.();
    releaseSilence?.();
    // ポーズから直接帰るとメニュー曲は既に止まっている。入場前の無音や、
    // 中断・画面遷移で別の曲が選ばれた場合も含めて復帰先を判定する。
    const remaining = requestedBgm();
    if (remaining === CAMEL_MENU_BGM || (!remaining && previousBgm && !signal?.aborted)) {
      playBgm(previousBgm);
    }
  }
}
