import { initSideArea } from "../core/side-area.js";
import { installRotateGuard } from "../core/rotate-guard.js";
import { initStageFit } from "../core/stage-fit.js";
import { mountPortraitTable } from "./portrait-layout.js";

/** 開発用の2つの入口も、本編の卓と同じ縦長の舞台で遊ぶ。 */
export function initTrpgPreview() {
  installRotateGuard();
  const stage = document.getElementById("stage"), host = document.getElementById("trpg-app");
  stage.dataset.portraitScene = "trpg";
  document.documentElement.dataset.layout = "portrait";
  // 本編の --vt-width と同じ比で、広い窓でも卓は縦長のまま中央に置く。
  initStageFit(stage, {
    get clientHeight() { return window.visualViewport?.height || window.innerHeight; },
    get clientWidth() { return Math.min(window.visualViewport?.width || window.innerWidth, this.clientHeight * 39 / 66); },
  });
  initSideArea({ stage, standalone: true, readSettings: false });
  mountPortraitTable(stage, host);
  return host;
}
