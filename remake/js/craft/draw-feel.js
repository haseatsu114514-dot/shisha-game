import { DRAW_LEVELS, JUDGE_TASTING } from "../core/judge-preferences.js";
import { waterDrawFeel } from "./water.js";
import { HOLE_SIZES } from "./holes_logic.js";

// 通気の基準は通常の小穴24個。アルミを使わない台・まだ開けていない工程は中立。
export function effectiveOpenings(holes) {
  if (!holes?.holeSizes) return holes?.total ?? 24;
  return Object.entries(HOLE_SIZES).reduce((sum, [size, width]) => sum + (holes.holeSizes[size] || 0) * width, 0);
}

export function drawResistance(cs) {
  const recorded = cs.waterResult?.drawFeel;
  const water = DRAW_LEVELS.indexOf(DRAW_LEVELS.includes(recorded) ? recorded : waterDrawFeel(cs.water)) - 1;
  const packing = cs.pack === "firm" ? 1 : cs.pack === "fluffy" ? -1 : 0;
  const foil = cs.holes?.skipped ? 0 : (24 - effectiveOpenings(cs.holes)) / 12;
  return water + packing + foil;
}

export const drawLabel = resistance => DRAW_LEVELS[resistance < -.5 ? 0 : resistance > .5 ? 2 : 1];
export const drawFeel = cs => drawLabel(drawResistance(cs));

export function drawMatchBonus(judge, round, craft) {
  const preference = JUDGE_TASTING[judge];
  if (!craft?.waterResult?.drawFeel || craft.failed || !preference?.draw || round !== preference.round) return 0;
  return drawFeel(craft) === preference.draw ? 2 : 0;
}
