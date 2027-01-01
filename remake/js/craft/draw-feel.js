import { DRAW_LEVELS, drawCenter, drawLabel } from "../core/judge-preferences.js";
import { waterResistance } from "./water.js";
import { effectiveOpenings, STANDARD_OPENINGS } from "./holes_logic.js";

export const lightDrawLesson = cs => cs.mode === "tutorial" && cs.onboarding === true && cs.orderDraw === "軽い";
// 水は±1.5。詰め方は標準の穴3個ぶん。穴と詰め方を合わせても水の幅を超えない。
export const FOIL_DRAW_STEP = 8;
const PACK_OFFSET = 3 / FOIL_DRAW_STEP;

export function drawResistance(cs) {
  const recorded = cs.waterResult?.drawFeel;
  // 確定した水位を引き継ぐ。旧セーブには区間だけが残る。
  const water = cs.waterResult?.resistance ?? (DRAW_LEVELS.includes(recorded) ? drawCenter(recorded) : waterResistance(cs.water));
  const offset = cs.roomMatch ? 1 : PACK_OFFSET;
  const packing = cs.pack === "firm" ? offset : cs.pack === "fluffy" ? -offset : 0;
  // 標準から4穴までは1穴で1/8（好みの微調整）。その先は傾きを滑らかに落とし、±1に近づける。
  const delta = (STANDARD_OPENINGS - effectiveOpenings(cs.holes)) / FOIL_DRAW_STEP;
  const foil = cs.roomMatch || Math.abs(delta) <= .5 ? delta : Math.sign(delta) - .25 / delta;
  return water + packing + foil;
}

export { drawLabel };
export const drawFeel = cs => drawLabel(drawResistance(cs));
