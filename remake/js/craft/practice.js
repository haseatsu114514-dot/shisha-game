import { notifyMastery, notifyPracticeLemon } from "../core/mastery-notice.js";
import { gainFlavorExperience, gainPracticeMastery, masteryDay } from "../core/flavor-mastery.js";
import { DB } from "../core/data.js";
// 日常で一台を通して作り、提供後の調整も実際に練習する。
import { newSession, openBench, waitBenchReady } from "./session.js";
import { stepSetup, stepMix, stepPack, stepPlace, stepSteamTime, evaluateMix } from "./steps.js";
import { stepWater } from "./water-view.js";
import { runHoles } from "./holes.js";
import { runHeat } from "./heat.js";
import { runSteamDodge } from "./steam.js";
import { runPull, runCare } from "./pull.js";
import { state } from "../core/state.js";
import { retireScreen } from "../core/ui.js";
import { temperatureAfterSteam } from "./conditions.js";
import { ensureFlavorLife } from "./flavor-life.js";
import { applyTournamentFormat, careRounds } from "./tournament-format.js";
import { recordPractice } from "./practice-history.js";
import { finalize } from "./score.js";
import { growthSkill } from "../core/growth-effects.js";
import { improvementOf } from "./advice.js";
export { practiceRecords, recordPractice } from "./practice-history.js";

export const CRAFT_STEPS = [["setup", "SETUP"], ["mix", "MIX"], ["pack", "PACK"], ["holes", "FOIL"], ["place", "SET"], ["heat", "HEAT"], ["steam", "STEAM"], ["pull", "PULL"], ["care1", "調整1回目"], ["care2", "調整2回目"]];

function practiceCareReview(cs, round) {
  if (round < careRounds(cs) && !cs.failed) return "";
  // カードを閉じるまでは、いま終えた調整が careHistory に入っていない。
  const careHistory = cs.careHistory.slice();
  careHistory[round - 1] = { ...cs.care, coalsDetail: cs.careCoals };
  return improvementOf({ ...cs, careHistory });
}

// 日常の一台勝負と水煙VSが同じ手順で提供する。調整・練習の記録は呼び出し側だけで行う。
export async function makeToServing(cs, { adjustments = false, checkCurrent = () => {}, onStep, review, signal } = {}) {
  openBench(cs, { steps: adjustments ? CRAFT_STEPS : CRAFT_STEPS.filter(([id]) => !id.startsWith("care")) });
  await waitBenchReady(cs);
  checkCurrent();
  await stepSetup(cs);
  checkCurrent();
  await stepWater(cs, signal);
  checkCurrent();
  const confirmed = await stepMix(cs, signal);
  checkCurrent();
  if (confirmed === false) return false;
  if (cs.practiceSpent) notifyPracticeLemon(state, cs.practiceSpent.own);
  onStep?.("mix", cs);
  await stepPack(cs, signal);
  checkCurrent();
  await runHoles(cs);
  checkCurrent();
  await stepPlace(cs);
  checkCurrent();
  await runHeat(cs);
  checkCurrent();
  onStep?.("heat", cs);
  await stepSteamTime(cs);
  checkCurrent();
  await runSteamDodge(cs);
  checkCurrent();
  await runPull(cs, { review });
  checkCurrent();
  onStep?.("pull", cs);
  return true;
}

export async function runFullPractice({ coached = false, adjustments = true, kind = "practice", orderId = kind, staffPractice = false, isCurrent = null, note = null, onStep = null } = {}) {
  // 呼出し元が指定した制作だけを中断判定する。既存の自由練習等は従来どおり。
  const owner = state;
  const checkCurrent = () => {
    if (state !== owner) throw new DOMException("Practice owner changed", "AbortError");
    if (isCurrent && !isCurrent()) throw new DOMException("Practice owner changed", "AbortError");
  };
  checkCurrent();
  const cs = newSession(coached ? "tutorial" : "rehearsal");
  cs.practiceKind = kind;
  cs.practiceOrder = orderId;
  cs.staffPractice = staffPractice;
  // 通しのリハーサルだけ、その章の本番と同じ葉量・経過時間・調整回数で行う。
  if (kind === "rehearsal" && !coached && !staffPractice) applyTournamentFormat(cs, owner.chapter);
  const preparationKey = JSON.stringify([owner.chapter, staffPractice, orderId]);
  if (!coached) cs.preparation = { previous: owner.flags._craft_last_preparation?.[preparationKey] };
  if (staffPractice) { cs.eventTitle = "PRACTICE"; cs.eventNote = "まかないで練習"; }
  if (note) cs.eventNote = note;
  const served = await makeToServing(cs, {
    adjustments, checkCurrent, onStep,
    review: () => !adjustments || cs.failed ? improvementOf(cs) : "",
  });
  if (!served) {
    retireScreen();
    return null;
  }
  if (adjustments) for (let round = 1; round <= careRounds(cs); round++) {
    if (cs.failed) break;
    await runCare(cs, { round, review: () => practiceCareReview(cs, round) });
    checkCurrent();
  }
  if (!recordPractice(cs, kind)) throw new Error("Practice interrupted before serving");
  if (cs.preparation && cs.mixInfo && cs.holes) {
    (owner.flags._craft_last_preparation ||= {})[preparationKey] = { mix: { ...cs.mix }, foil: cs.preparation.foil };
  }
  if (cs.mode !== "tutorial" && growthSkill(state, "K24")) finalize(cs);
  // 対象試合（ライバル戦・なる戦）は勝敗前の先行加算をせず、勝利確定時にだけ加える（#5902）。
  const battleMatch = kind === "rival_battle" || orderId === "naru_match";
  const key = !coached && !battleMatch && `_mastery_practice_${masteryDay(state)}_${kind}`;
  cs.masteryGained = false;
  if (cs.pullDone && !state.flags[key] && !coached && !battleMatch) {
    const own = Object.values(cs.practiceSpent?.own || {}).reduce((a, b) => a + b, 0);
    const total = Object.values(cs.mix).reduce((a, b) => a + b, 0);
    const budget = staffPractice ? 2 + 4 * own / Math.max(1, total) : 2;
    // 第2章の基礎・中間の確認でもまかないの葉を使う。チャイの対象は自主練習（苺の試作を含む）だけ。
    const gain = staffPractice && kind === "self" ? gainPracticeMastery : gainFlavorExperience;
    const gains = gain(state, cs.mix, budget, DB.flavorById);
    cs.masteryGained = gains.some(({ delta }) => delta > 0);
    notifyMastery(gains, cs.mix);
    state.flags[key] = true;
  }
  retireScreen();
  return cs;
}

/** スミさんが用意した一台。前半の操作・提供の成績は捏造しない。 */
export function newCarePracticeSession(mode = "tutorial") {
  const cs = newSession(mode);
  cs.practiceScope = "care";
  const flavor = state.flags._prep_flavor || "double_apple";
  cs.mix = { [flavor]: 10, mint: 2 };
  cs.mixInfo = evaluateMix(cs);
  cs.pack = "normal";
  cs.place = "triangle";
  cs.holes = { total: 24, outer: 24, middle: 0 };
  cs.heat = { heatPower: 50, ...(mode === "drill" ? { picks: ["pre", "pre", "pre"] } : {}) };
  cs.steamSeconds = 480;
  // 標準の焼き炭・8分の蒸らしから計算。提供後の冷え方は本番の runCare が適用する。
  cs.practiceSource = { temperature: temperatureAfterSteam(cs, cs.steamSeconds, 0) };
  ensureFlavorLife(cs);
  return cs;
}

export async function runCarePractice({ kind = "care" } = {}) {
  const cs = newCarePracticeSession();
  openBench(cs, { steps: CRAFT_STEPS.filter(([id]) => id.startsWith("care")) });
  await waitBenchReady(cs);
  for (const round of [1, 2]) {
    await runCare(cs, { round, review: () => practiceCareReview(cs, round) });
    if (cs.failed) break;
  }
  if (!recordPractice(cs, kind)) throw new Error("Care practice interrupted before adjustment");
  retireScreen();
  return cs;
}

