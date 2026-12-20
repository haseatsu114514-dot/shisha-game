// 表示中の本編の層だけを縦長に組む。元のボタン・入力座標・進行中のゲームを維持する。
import { fitStage } from "../../core/stage-fit.js";

import { activatePortraitMinigameStyles } from "../../minigames/minigame-styles.js";
import { mountPortraitTable } from "../../trpg/portrait-layout.js";
import { mountPortraitEquipment } from "./craft/equipment.js";

// 本棚が開く前の「再読み込み」「戻る」も縦の卓で操作する。
const trpgScene = ".trpg-root, .trpg-club-dialog, .trpg-screen > .trpg-loading";
const gameScenes = {
  ".axe-game": "axe",
  ".camel-game.astra": "camel-chase",
  ".camel-game": "camel",
  ".desert-ride": "desert",
  ".sandboard-frame": "sandboard",
  ".dj-frame": "dj",
  ".tonari-floor": "floor",
  [trpgScene]: "trpg",
  ".tetsuko-time": "tetsuko",
};
const selectors = Object.keys(gameScenes);
const games = selectors.join(", ");
const styledGames = new Set(["camel", "desert", "trpg"]);
let cleanup;

export function livePortraitScene() {
  const modal = document.querySelector("#modal.show");
  if (modal) {
    if (modal.querySelector(":scope > .gal-overlay")) return "gallery";
    if (modal.querySelector(".axe-bar-menu, .dj-club-menu")) return "club";
    if (modal.querySelector(":scope > .reel-intro")) return "reel";
    return "";
  }
  // 本編の部品だけを単独で開く画面（デバッグのスロット試遊など）は、data-portrait-live で写す場面を名乗る。
  // 本編と同じ縦の舞台（幅640）と同じ拡大で見せるため（2026-12-19 オーナー「パッキースロットのデバックはゲーム画面と同じ拡大で」）。
  const named = document.querySelector("#stage [data-portrait-live]");
  if (named && !named.closest(".done, [hidden]")) return named.dataset.portraitLive;
  const game = document.querySelector(games);
  if (game && !game.closest(".done, [hidden]")) return gameScenes[selectors.find(selector => game.matches(selector))];
  const fx = document.getElementById("fx");
  if (fx?.querySelector(".reel-night, .reel-cutin, .reel-intro")) return "reel";
  if (document.body.matches(".vn-open, .in-vn") || fx?.querySelector(".gboard")) return "";
  const screen = document.querySelector("#screen > :not(.done)");
  if (!screen) return "";
  if (screen.matches(".axe-bar-menu,.dj-club-menu")) return "club";
  if (screen.matches("main.chapter-clear")) return "clear";
  if (screen.matches(".result-screen, .staff-roll, .ten-years")) return "ending";
  if (screen.matches(".bench")) {
    const panel = screen.querySelector(".bench-panel");
    if (!panel) return "";
    const step = panel.dataset.step;
    if (step === "steam" && screen.querySelector(".bench-title")?.textContent === "0分蒸らし") return "steam";
    if (panel.querySelector(".vent-preview") || step === "setup" && screen.querySelector(".bench-title")?.textContent.startsWith("機材")) return "equipment";
  }
  return "";
}

export function setLivePortraitScene(name) {
  const stage = document.getElementById("stage");
  if (!stage || (stage.dataset.portraitScene || "") === name) return;
  cleanup?.();
  cleanup = null;
  if (name) stage.dataset.portraitScene = name;
  else delete stage.dataset.portraitScene;
  fitStage(stage);
  if (name === "equipment") cleanup = mountPortraitEquipment(stage);
  if (styledGames.has(name)) {
    // TRPG の縦配置は卓の本体と同じ CSS バンドルで読み込む。
    const teardown = name === "trpg" ? [] : [activatePortraitMinigameStyles(name, () => window.dispatchEvent(new Event("resize")))];
    if (name === "trpg") {
      const host = stage.querySelector(trpgScene).parentElement;
      document.documentElement.dataset.layout = "portrait";
      teardown.push(mountPortraitTable(stage, host));
    }
    if (name === "camel") {
      const resize = new ResizeObserver(() => {
        const height = stage.clientHeight;
        const z = Math.max(.92, Math.min(1.2, (height - 430) / 720));
        stage.style.setProperty("--z", String(z));
      });
      resize.observe(stage);
      teardown.push(() => resize.disconnect());
    }
    cleanup = () => {
      for (const stop of teardown) stop();
      if (name === "trpg") delete document.documentElement.dataset.layout;
      stage.style.removeProperty("--z");
    };
  }
  window.dispatchEvent(new Event("resize"));
}
