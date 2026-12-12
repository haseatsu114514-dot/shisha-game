// #5193 試遊。作業台、各工程、得点、途中の評価札は本編を直接動かす。
import { newGame, state } from "../core/state.js";
import { initLayers, retireScreen } from "../core/ui.js";
import { initStageFit } from "../core/stage-fit.js";
import { initSideArea } from "../core/side-area.js";
import { installRotateGuard } from "../core/rotate-guard.js";
import { unlockAudio, playBgm } from "../core/audio.js";
import { DB, useManifest } from "../core/data.js";
import { initCraftStage } from "../craft/stage-layout.js";
import { newSession, openBench } from "../craft/session.js";
import { newCarePracticeSession, CRAFT_STEPS } from "../craft/practice.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { ATTACK_UNLOCK } from "../craft/attack-training.js";
import { runPull, runCare } from "../craft/pull.js";
import { finalize } from "../craft/score.js";
import { installDodge } from "./steam.js";
import { installPull } from "./pull.js";
import { createWaterSound } from "./water-sound.js";
import { installWater } from "./water.js";
import { installPromotions } from "./promotion.js";
import { showResult } from "./result.js";

// 制作に使うデータだけを読む。章の台本、端末の設定やセーブはロードしない。
async function loadBenchData() {
  const [flavors, equipment, recipes, ng, cast, manifest] = await Promise.all(
    ["flavors", "equipment", "recipes", "ng_mixes", "characters", "manifest"].map(async name => {
      const response = await fetch(name === "manifest" ? "data/manifest.json" : `../data/${name}.json`);
      if (!response.ok) throw new Error(name);
      return response.json();
    }));
  const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  Object.assign(DB, { flavors: flavors.flavors.filter(f => (f.leaf || "blond") === "blond"),
    flavorById: byId(flavors.flavors), equipment: equipment.equipment, equipById: byId(equipment.equipment),
    recipes: recipes.recipes, ngMixes: ng.ng_mixes, characters: byId(cast) });
  useManifest(manifest);
}

// 後半から試すリンクは、調整練習用に用意された一台を使う。未操作の工程を採点しない。
function trialSession(step) {
  const cs = step === "full" ? newSession("rehearsal") : newCarePracticeSession("rehearsal");
  cs.preview = true;
  if (step === "full") return cs;
  // 調整練習では使わない完成品の特性も表示するため、共通の試遊と同じ器と炭の条件を補う。
  cs.holes.outerEven = .85;
  Object.assign(cs.heat, { heatStability: 60, burnRisk: 30, aromaRetention: 60, startup: 60 });
  if (step !== "care") {
    delete cs.practiceScope;
    delete cs.practiceSource;
  }
  return cs;
}

export async function boot() {
  const stage = document.getElementById("stage");
  initStageFit(stage);
  initSideArea({ stage, standalone: true });
  installRotateGuard();
  initLayers();
  initCraftStage();
  const requested = new URLSearchParams(location.search).get("step");
  const step = ["steam", "pull", "care"].includes(requested) ? requested : "full";
  let promotions;
  const waterSound = createWaterSound();
  const beginAudio = () => {
    window.removeEventListener("pointerdown", beginAudio, true);
    window.removeEventListener("keydown", beginAudio, true);
    unlockAudio({ warm: false });
    playBgm("tonari");
    promotions?.warmNext();
    if (step === "full") waterSound.warm();
  };
  window.addEventListener("pointerdown", beginAudio, true);
  window.addEventListener("keydown", beginAudio, true);

  // 試遊ページのモジュール内でだけ、縦の画面を登録する。
  installWater(waterSound.sync);
  installDodge();
  installPull();
  const [vertical] = await Promise.all([import("../looks/vertical.js"), loadBenchData(), document.fonts.ready]);
  newGame(null);
  state.flavors = ["double_apple", "mint", "blueberry", "lemon"];
  state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 50]));
  state.flags[ATTACK_UNLOCK] = true;

  const cs = trialSession(step);
  const first = { full: "setup", steam: "steam", pull: "pull", care: "care1" }[step];
  const steps = CRAFT_STEPS.slice(CRAFT_STEPS.findIndex(([id]) => id === first));
  const bench = openBench(cs, { steps, entryStep: first });
  promotions = installPromotions(bench);
  await bench.ready;
  await vertical.setActive(true);
  document.getElementById("trial-loading").hidden = true;
  globalThis.__craftPreview = { cs, step, done: false };

  if (step === "full") {
    await stepSetup(cs);
    try { await stepWater(cs); } finally { waterSound.stop(); }
    if (await stepMix(cs) === false) return location.reload();
    await stepPack(cs);
    await runHoles(cs);
    await stepPlace(cs);
    await runHeat(cs);
    await stepSteamTime(cs);
  }
  if (step === "full" || step === "steam") await runSteamDodge(cs);
  if (step !== "care") await runPull(cs);
  for (const round of [1, 2]) {
    if (cs.failed) break;
    await runCare(cs, { round });
  }
  finalize(cs);
  promotions.stop();
  await vertical.setActive(false);
  retireScreen();
  showResult(cs, step);
  globalThis.__craftPreview.done = true;
}
