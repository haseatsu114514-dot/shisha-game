import { usePortraitRenderer } from "./core/portrait-mode.js";
import { installRotateGuard } from "./core/rotate-guard.js";
import { initSideArea } from "./core/side-area.js";
import { initStageFit } from "./core/stage-fit.js";
import { activatePortraitMinigameStyles } from "./minigames/minigame-styles.js";

// 単体の試遊も本編と同じ縦の舞台・操作座標を使う。
export function initStandaloneMinigame(name) {
  const stage = document.getElementById("stage");
  installRotateGuard();
  if (usePortraitRenderer()) {
    document.documentElement.dataset.look = "vertical";
    document.documentElement.dataset.vt = "on";
    stage.dataset.portraitScene = name;
    activatePortraitMinigameStyles(name, stage);
  }
  initStageFit(stage);
  initSideArea({ stage, standalone: true });
}
