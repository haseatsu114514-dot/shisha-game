import { DRAW_LEVELS, JUDGE_TASTING } from "../core/judge-preferences.js";
import { waterDrawFeel } from "./water.js";
import { HOLE_SIZES } from "./holes_logic.js";

// 通気の基準は通常の小穴24個。アルミを使わない台・まだ開けていない工程は中立。
function foilResistance(holes) {
  if (holes?.skipped || !Number.isFinite(holes?.total)) return 0;
  const opening = holes.holeSizes
    ? Object.entries(HOLE_SIZES).reduce((sum, [size, width]) => sum + (holes.holeSizes[size] || 0) * width, 0)
    : holes.total;
  return opening < 18 ? 1 : opening > 30 ? -1 : 0;
}

export function drawFeel(cs) {
  // 確定済みの台は、その日に選んだ水の吸い感を保存どおり使う。
  const recorded = cs.waterResult?.drawFeel;
  const water = DRAW_LEVELS.indexOf(DRAW_LEVELS.includes(recorded) ? recorded : waterDrawFeel(cs.water)) - 1;
  const packing = cs.pack === "firm" ? 1 : cs.pack === "fluffy" ? -1 : 0;
  return DRAW_LEVELS[1 + Math.sign(water + packing + foilResistance(cs.holes))];
}

export function drawMatchBonus(judge, round, craft) {
  const preference = JUDGE_TASTING[judge];
  if (!craft?.waterResult?.drawFeel || craft.failed || !preference?.draw || round !== preference.round) return 0;
  return drawFeel(craft) === preference.draw ? 2 : 0;
}
