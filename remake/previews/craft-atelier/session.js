import { state } from "../../js/core/state.js";
import { addFlavorStock } from "../../js/daily/shop.js";
import { newSession, openBench, stepPanel } from "../../js/craft/session.js";
import { CRAFT_STEPS, newCarePracticeSession } from "../../js/craft/practice.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime, evaluateMix, pickEquipment } from "../../js/craft/steps.js";
import { stepWater } from "../../js/craft/water-view.js";
import { runHoles } from "../../js/craft/holes.js";
import { runHeat } from "../../js/craft/heat.js";
import { runSteamDodge } from "../../js/craft/steam.js";
import { runPull, runCare } from "../../js/craft/pull.js";
import { COAL_UNLOCK } from "../../js/craft/coals.js";
import { temperatureBands } from "../../js/craft/conditions.js";

const sequence = ["water", "mix", "pack", "holes", "heat", "timer", "dodge", "pull"];
const steps = {
  water: stepWater, mix: stepMix, pack: stepPack, holes: runHoles,
  async heat(cs) { await stepPlace(cs); await runHeat(cs); },
  timer: stepSteamTime, dodge: runSteamDodge, pull: runPull,
  care: cs => runCare(cs, { round: 1 }),
};

function materials() {
  Object.assign(state, { phase: "daily", day: 2, weatherSeed: 0 });
  state.owned = [...new Set([...state.owned, "silicone_bowl", "hagal_80beat", "nightside_premier_hagal", "suyaki_hagal"])];
  for (const flag of Object.values(COAL_UNLOCK)) state.flags[flag] = true;
  state.coalStock = { flat_charcoal: 8, cube_charcoal: 8 };
  for (const id of ["mint", "double_apple", "peach", "rose", "vanilla", "honey",
    "chocolate", "orange", "peppermint_shake", "white_gummy_bear", "nightside_blast_mint", "coconut"]) {
    addFlavorStock(id, 10);
  }
}

// 単体で始める時の前工程だけを用意する。通しでは一つ前の結果をそのまま使う。
function prepare(entry) {
  if (entry === "care") {
    const cs = newCarePracticeSession("rehearsal");
    // 交換数で予想が分かれるよう、適温で提供した一台を用意して本来の冷却をかける。
    cs.practiceSource.temperature = temperatureBands(cs).center;
    return cs;
  }
  const mode = entry === "heat" ? "tutorial" : entry === "mix" ? "tournament" : "rehearsal";
  const cs = newSession(mode);
  const index = sequence.indexOf(entry);
  if (index > sequence.indexOf("water")) cs.water = .48;
  if (index > sequence.indexOf("mix")) {
    cs.mix = { lemon: 10, mint: 2 };
    cs.mixInfo = evaluateMix(cs);
  }
  if (index > sequence.indexOf("pack")) cs.pack = "normal";
  if (index > sequence.indexOf("holes")) {
    cs.holes = { score: 85, total: 24, outer: 12, middle: 12, evenness: .85, outerEven: .85, precision: .85, completion: 1, minimumComplete: true };
  }
  if (index > sequence.indexOf("heat")) {
    cs.place = "triangle";
    cs.heat = { score: 80, heatPower: 60, heatStability: 60, burnRisk: 30, aromaRetention: 60, startup: 60, picks: ["just", "just", "pre"], just: 2 };
  }
  if (index > sequence.indexOf("timer")) Object.assign(cs, { steamSeconds: 300, steamMin: 5 });
  if (entry === "pull") {
    // 金で提供するか、もう一口で虹に挑むかを序盤から試せる温度。
    cs.steam = { temp: temperatureBands(cs).ideal[0], hits: 0, score: 100, seconds: 300, min: 5 };
  }
  return cs;
}

export async function play(entry, onStep) {
  materials();
  const cs = prepare(entry);
  cs.foilOptIn = true;
  const full = entry === "full" || entry === "gear";
  const first = ({ full: "water", gear: "setup", dodge: "steam" })[entry] || entry;
  await openBench(cs, { entryStep: first, steps: CRAFT_STEPS }).ready;
  // 入場は本編と同じ縦専用の手順。以降は既読を記録しない試遊として扱う。
  cs.preview = true;
  if (entry === "gear") {
    onStep("gear");
    const panel = stepPanel("setup", "機材選び", "この一台で使うハガルを選ぼう");
    cs.equip.bowl = await pickEquipment(panel, cs, "bowl");
  }
  if (full) await stepSetup(cs);
  for (const step of full ? sequence : [entry]) {
    onStep(step);
    await steps[step](cs);
    if (cs.failed) return "もう一度、仕込もう";
  }
  return full ? "一台、できあがり。" : "おつかれさま。";
}
