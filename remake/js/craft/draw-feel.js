import { DRAW_LEVELS, JUDGE_TASTING } from "../core/judge-preferences.js";
import { tastingFocus } from "./tasting.js";
import { waterDrawFeel } from "./water.js";
import { effectiveOpenings, STANDARD_OPENINGS } from "./holes_logic.js";

export const lightDrawLesson = cs => cs.mode === "tutorial" && cs.onboarding === true && cs.orderDraw === "軽い";
// 穴の通りが吸い感を動かす幅: 標準の24穴から FOIL_DRAW_STEP 穴ぶん減る（増える）ごとに、詰め方1段ぶん重く（軽く）なる。
// 12だった時は「軽くする（36穴）」「重くする（12穴）」でも詰め方1段ぶんしか動かず、穴の数で変わる幅が小さかった
// （2026-12-09 オーナー「穴の数での吸いの重さの変わり方が少ないのでもう少し幅を持たせたい」）。8 で 1.5 段ぶんになる。
export const FOIL_DRAW_STEP = 8;

export function drawResistance(cs) {
  const recorded = cs.waterResult?.drawFeel;
  const water = DRAW_LEVELS.indexOf(DRAW_LEVELS.includes(recorded) ? recorded : waterDrawFeel(cs.water)) - 1;
  const packing = cs.pack === "firm" ? 1 : cs.pack === "fluffy" ? -1 : 0;
  const foil = (STANDARD_OPENINGS - effectiveOpenings(cs.holes)) / FOIL_DRAW_STEP;
  return water + packing + foil;
}

export const drawLabel = resistance => DRAW_LEVELS[resistance < -.5 ? 0 : resistance > .5 ? 2 : 1];
export const drawFeel = cs => drawLabel(drawResistance(cs));

export function drawMatchBonus(judge, round, craft) {
  const preference = JUDGE_TASTING[judge];
  if (!craft?.waterResult?.drawFeel || craft.failed || !preference?.draw || round !== tastingFocus(craft, judge)) return 0;
  return drawFeel(craft) === preference.draw ? 2 : 0;
}

/** 最終評価だけの試合（FVO）。途中の回が無いので、各審査員の吸い心地の好みは最後の一回でまとめて見る。 */
export const finalDrawBonus = (judge, craft) => drawMatchBonus(judge, tastingFocus(craft, judge), craft);
