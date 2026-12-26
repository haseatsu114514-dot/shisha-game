// #5193 試遊。作業台、各工程、得点、途中の評価札は本編を直接動かす。
import * as vertical from "../looks/vertical.js";
import * as sceneModule from "../looks/vertical/scenes.js";
import { newGame, state, timeOfDay } from "../core/state.js";
import { initLayers, retireScreen } from "../core/ui.js";
import { initStageFit } from "../core/stage-fit.js";
import { initSideArea } from "../core/side-area.js";
import { installRotateGuard } from "../core/rotate-guard.js";
import { unlockAudio, playBgm } from "../core/audio.js";
import { DB, useManifest } from "../core/data.js";
import { rainyFor } from "../daily/weather.js";
import { steamEnvironment } from "../craft/steam-climate.js";
import { initCraftStage } from "../craft/stage-layout.js";
import { newSession, openBench } from "../craft/session.js";
import { newCarePracticeSession, CRAFT_STEPS } from "../craft/practice.js";
import { evaluateMix, stepSetup, stepMix, stepPack, stepPlace, stepSteamTime } from "../craft/steps.js";
import { stepWater } from "../craft/water-view.js";
import { runHoles } from "../craft/holes.js";
import { runHeat } from "../craft/heat.js";
import { runSteamDodge } from "../craft/steam.js";
import { ATTACK_UNLOCK } from "../craft/attack-training.js";
import { runPull, runCare } from "../craft/pull.js";
import { finalize } from "../craft/score.js";
import { prepareOpening, playOpening, warmOpening } from "./opening.js";
import { installTime } from "./time.js";
import { installBlend } from "./blend.js";
import { leafHeat, leafSteamTarget } from "./leaf-heat.js";
import { leafProperties } from "./leaf-properties.js";
import { installDodge } from "./steam.js";
import { installPull } from "./pull.js";
import { createWaterSound } from "./water-sound.js";
import { installWater } from "./water.js";
import { installPromotions } from "./promotion.js";
import { showResult } from "./result.js";
import { createTournament } from "./tournament-model.js";
import { sampleEntry } from "./tournament-sample.js";
import { presentCup } from "./tournament.js";
import { names } from "./arena.js";
import { chooseRival, duelLink, opponentId, playDuel } from "./duel.js";

// 制作に使うデータだけを読む。章の台本、端末の設定やセーブはロードしない。
async function loadBenchData() {
  const [flavors, equipment, recipes, cast, manifest, broadcast] = await Promise.all(
    ["flavors", "equipment", "recipes", "characters", "manifest", "broadcast"].map(async name => {
      const response = await fetch(["manifest", "broadcast"].includes(name) ? `data/${name}.json` : `../data/${name}.json`);
      if (!response.ok) throw new Error(name);
      return response.json();
    }));
  const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));
  Object.assign(DB, { broadcast, flavors: flavors.flavors.filter(f => (f.leaf || "blond") === "blond"),
    flavorById: byId(flavors.flavors), equipment: equipment.equipment, equipById: byId(equipment.equipment),
    recipes: recipes.recipes, characters: byId(cast) });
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

function review(cs, step, match, again, rival) {
  showResult(cs, step, {
    again,
    duel: match?.result ? () => chooseRival(cs, rival) : null,
    cup: match?.result ? () => presentCup(match, cs) : null,
  });
  globalThis.__craftPreview.done = true;
}

export async function boot() {
  const stage = document.getElementById("stage");
  initStageFit(stage);
  initSideArea({ stage, standalone: true });
  installRotateGuard();
  initLayers();
  initCraftStage();
  const query = new URLSearchParams(location.search);
  const requested = query.get("step");
  const live = query.get("mode") === "cup";
  const sample = requested === "judging" || requested === "vote";
  const choose = requested === "duel" || (query.get("mode") === "duel" && !query.has("rival"));
  const rival = opponentId(query.get("rival"));
  const duel = query.get("mode") === "duel" || requested === "vote";
  const step = ["timer", "steam", "pull", "care"].includes(requested) ? requested : "full";
  const fromTimer = step === "timer";
  const withBlend = step === "full" || fromTimer;
  if (step === "full" && !sample && !choose) prepareOpening();
  let promotions, cs;
  const waterSound = createWaterSound();
  const beginAudio = () => {
    window.removeEventListener("pointerdown", beginAudio, true);
    window.removeEventListener("keydown", beginAudio, true);
    unlockAudio({ warm: false });
    if (!sample) playBgm("tonari");
    promotions?.warmNext();
    if (step === "full" && !sample && !choose) {
      warmOpening(cs?.environment.rainy);
      waterSound.warm();
    }
  };
  window.addEventListener("pointerdown", beginAudio, true);
  window.addEventListener("keydown", beginAudio, true);

  // 試遊ページのモジュール内でだけ、縦の画面を登録する。
  installWater(waterSound.sync);
  installDodge();
  installPull();
  await Promise.all([loadBenchData(), document.fonts.ready]);
  newGame(null);
  state.flavors = ["double_apple", "mint", "blueberry", "lemon"];
  state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 50]));
  state.flags[ATTACK_UNLOCK] = true;

  if (withBlend) {
    // 標準の12gから、ストレートハガルの上限20gまで同じ器で比べる。
    if (!state.owned.includes("suyaki_hagal")) state.owned.push("suyaki_hagal");
    state.equip.bowl = "suyaki_hagal";
  }
  if (choose) {
    document.getElementById("trial-loading").hidden = true;
    return chooseRival(null, rival);
  }
  // 通常の一台も、完成後に同じ記録で大会の採点を見られるようにする。
  const match = step === "full" ? createTournament({ weatherSeed: sample ? 16 : state.weatherSeed }) : null;
  if (sample) {
    const record = sampleEntry();
    cs = record.cs;
    for (const moment of [record.afterPull, record.afterPull, record.afterCare, cs]) match.cast(moment);
    globalThis.__craftPreview = { cs, step: requested, match, done: false };
    document.getElementById("trial-loading").hidden = true;
    if (duel) await playDuel(cs, rival);
    else await presentCup(match, cs, { sample: true });
    return review(cs, step, match, duel ? "astra.html?step=duel" : "astra.html?mode=cup", rival);
  }
  cs = trialSession(step);
  // 試遊の採点はリハーサルのまま、大会の提供先だけ本編に合わせる。
  if (live && match) cs.previewCup = true;
  if (duel && match) cs.previewDuel = true;
  if (withBlend) {
    cs.leafProperties = leafProperties;
    cs.leafHeat = leafHeat;
    if (fromTimer) {
      // 量だけを比べる入口。通常の一台ごとの揺らぎを中央値に固定し、同じ比率・火力・室温で試す。
      const grams = query.get("grams") === "20" ? 20 : 12;
      cs.mix = { lemon: grams * .75, mint: grams * .25 };
      cs.mixInfo = evaluateMix(cs);
      cs.steamSeconds = leafSteamTarget(grams);
      cs.steamVariation = { offset: 0, transfer: 1 };
      Object.assign(cs.steamPrediction, cs.steamVariation);
    } else installBlend(cs);
  }
  if (withBlend || step === "steam") installTime(cs);
  // 初日は晴れ。比較リンクは同じ室温の2日目の抽選を、一台の温度計算にだけ渡す。
  // 街の天気を切り替えると、開始後も店の雨音がループし、タブ復帰で再開してしまう。
  const weather = fromTimer ? "sun" : query.get("weather");
  if (withBlend && (weather === "rain" || weather === "sun")) {
    const day = 2, weatherSeed = weather === "rain" ? 4 : 16;
    const rainy = rainyFor({ ...state, day, weatherSeed });
    Object.assign(cs.environment, steamEnvironment(rainy, day, weatherSeed, timeOfDay()));
  }
  const first = { full: "setup", timer: "steam", steam: "steam", pull: "pull", care: "care1" }[step];
  const steps = CRAFT_STEPS.slice(CRAFT_STEPS.findIndex(([id]) => id === first));
  const bench = openBench(cs, { steps, entryStep: first });
  promotions = installPromotions(bench);
  await bench.ready;
  await vertical.setActive(true, { sceneModule });
  document.getElementById("trial-loading").hidden = true;
  globalThis.__craftPreview = { cs, step, match, done: false };

  if (step === "full") {
    await stepSetup(cs);
    // 水入れの計時と入力は、開始演出を見終えた時点で一緒に開始する。
    const billing = live ? "SMOKE CROWN CUP" : duel ? "はじめ　VS　" + names[rival] : "";
    await playOpening(cs.environment.rainy, billing);
    try { await stepWater(cs); } finally { waterSound.stop(); }
    if (await stepMix(cs) === false) return location.reload();
    await stepPack(cs);
    await runHoles(cs);
    await stepPlace(cs);
    await runHeat(cs);
  }
  if (withBlend) {
    // 配合が決まった一台だけに葉量の耐久を持たせる。吸い出しから調整まで同じ葉を使う。
    cs.leaf.durability = leafProperties.lifeScale(cs.mixInfo.total);
    await stepSteamTime(cs);
  }
  if (withBlend || step === "steam") await runSteamDodge(cs);
  if (step !== "care") await runPull(cs);
  if (match && !cs.failed) {
    match.cast(cs);
    match.cast(cs);
    if (live) await presentCup(match, cs, { live });
  }
  for (const round of [1, 2]) {
    if (cs.failed) break;
    await runCare(cs, { round });
    if (match && round === 1 && !cs.failed) {
      match.cast(cs);
      if (live) await presentCup(match, cs, { from: 2, live });
    }
  }
  if (match && live) cs.mode = "tournament";
  finalize(cs);
  if (match && !cs.failed) match.cast(cs);
  promotions.stop();
  await vertical.setActive(false);
  retireScreen();
  if (live && match?.result) await presentCup(match, cs, { from: 3, live });
  if (duel && match?.result) await playDuel(cs, rival);
  const again = live ? "?mode=cup" : duel ? duelLink(rival) : "";
  review(cs, step, match, "astra.html" + again, rival);
}
