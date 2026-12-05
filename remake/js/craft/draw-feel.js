import { DRAW_LEVELS, JUDGE_TASTING } from "../core/judge-preferences.js";
import { waterDrawFeel } from "./water.js";
import { effectiveOpenings, STANDARD_OPENINGS } from "./holes_logic.js";

export const lightDrawLesson = cs => cs.mode === "tutorial" && cs.onboarding === true && cs.orderDraw === "軽い";

export function drawResistance(cs) {
  const recorded = cs.waterResult?.drawFeel;
  const water = DRAW_LEVELS.indexOf(DRAW_LEVELS.includes(recorded) ? recorded : waterDrawFeel(cs.water)) - 1;
  const packing = cs.pack === "firm" ? 1 : cs.pack === "fluffy" ? -1 : 0;
  const foil = (STANDARD_OPENINGS - effectiveOpenings(cs.holes)) / 12;
  return water + packing + foil;
}

export const drawLabel = resistance => DRAW_LEVELS[resistance < -.5 ? 0 : resistance > .5 ? 2 : 1];
export const drawFeel = cs => drawLabel(drawResistance(cs));

export function drawMatchBonus(judge, round, craft) {
  const preference = JUDGE_TASTING[judge];
  if (!craft?.waterResult?.drawFeel || craft.failed || !preference?.draw || round !== preference.round) return 0;
  return drawFeel(craft) === preference.draw ? 2 : 0;
}
