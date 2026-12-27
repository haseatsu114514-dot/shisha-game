import { DRAW_LEVELS, drawCenter, drawLabel } from "../core/judge-preferences.js";
import { waterResistance } from "./water.js";
import { effectiveOpenings, STANDARD_OPENINGS } from "./holes_logic.js";

export const lightDrawLesson = cs => cs.mode === "tutorial" && cs.onboarding === true && cs.orderDraw === "軽い";
// 穴の通りが吸い感を動かす幅: 標準の24穴から FOIL_DRAW_STEP 穴ぶん減る（増える）ごとに、詰め方1段ぶん重く（軽く）なる。
// 12だった時は「軽くする（36穴）」「重くする（12穴）」でも詰め方1段ぶんしか動かず、穴の数で変わる幅が小さかった
// （2026-12-09 オーナー「穴の数での吸いの重さの変わり方が少ないのでもう少し幅を持たせたい」）。8 で 1.5 段ぶんになる。
export const FOIL_DRAW_STEP = 8;

export function drawResistance(cs) {
  const recorded = cs.waterResult?.drawFeel;
  // 確定した水位を引き継ぐ。旧セーブには区間だけが残る。
  const water = cs.waterResult?.resistance ?? (DRAW_LEVELS.includes(recorded) ? drawCenter(recorded) : waterResistance(cs.water));
  const packing = cs.pack === "firm" ? 1 : cs.pack === "fluffy" ? -1 : 0;
  const foil = (STANDARD_OPENINGS - effectiveOpenings(cs.holes)) / FOIL_DRAW_STEP;
  return water + packing + foil;
}

export { drawLabel };
export const drawFeel = cs => drawLabel(drawResistance(cs));
