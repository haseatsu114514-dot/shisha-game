import { DRAW_LEVELS } from "../core/judge-preferences.js";

// 実水量だけを扱う。波・入力・温度・得点は保存値に含めない。
export const WATER = Object.freeze({
  neutral: .50, low: .44, high: .56,
  pour: .18, drainStart: .065, drainMax: .32, drainRamp: .85,
});
// 黄色い点線は従来の .44〜.56。その内側（各4%）を3等分し、外側は近い端の吸い感にする。
export const WATER_DRAW_BANDS = Object.freeze([
  { id: "low", from: WATER.low, to: .48 },
  { id: "ideal", from: .48, to: .52 },
  { id: "high", from: .52, to: WATER.high },
]);
export const LIGHT_WATER_BAND = WATER_DRAW_BANDS[0];
export const lightWaterReady = q => q >= LIGHT_WATER_BAND.from && q < LIGHT_WATER_BAND.to;
export const STEM_TIP = .30;
export const DEEP_WATER_LIMIT = .85;

/** 水由来の吸い心地。未設定の古い台は減点しない（保存された0は水なし）。 */
export function waterComfort(q) {
  if (typeof q !== "number" || !Number.isFinite(q)) return { band: "ideal", drawW: 0, bubble: 1 };
  // ステムに届かない区分の固定減点は、§3.2の指定どおり先端で段差を持つ。
  if (q < STEM_TIP) return { band: "none", drawW: -10, bubble: 0 };
  if (q < WATER.low) return { band: "shallow", drawW: -5 * (WATER.low - q) / (WATER.low - STEM_TIP), bubble: .75 };
  if (q <= WATER.high) return { band: "ideal", drawW: 0, bubble: 1 };
  return { band: "deep", drawW: -8 * Math.min(1, (q - WATER.high) / (DEEP_WATER_LIMIT - WATER.high)), bubble: 1 };
}

export function waterQuantity(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : WATER.neutral;
}

// ゲージの両端を不足・過量に割り当て、中央は狙える3段を広く見せる。
export const WATER_SCALE_EDGE = .15;
// 帯の入口では枠外のゆっくりした速度を引き継ぎ、反対側では中央の目盛りと速度をそろえる。
function enterDrawBand(t, entrySlope) {
  return t - (1 - entrySlope) * t * (1 - t) ** 2;
}

export function waterDrawScale(q) {
  const value = waterQuantity(q);
  const band = waterComfort(value).band;
  const edge = WATER_SCALE_EDGE;
  const scalePerUnit = (1 - 2 * edge) / (WATER.high - WATER.low);
  const [light, , heavy] = WATER_DRAW_BANDS;
  let position;
  if (value < WATER.low) position = edge * value / WATER.low;
  else if (value > WATER.high) position = 1 - edge * (1 - value) / (1 - WATER.high);
  else if (value < light.to) {
    const span = light.to - light.from;
    position = edge + span * scalePerUnit * enterDrawBand((value - light.from) / span, edge / WATER.low / scalePerUnit);
  } else if (value > heavy.from) {
    const span = heavy.to - heavy.from;
    position = 1 - edge - span * scalePerUnit * enterDrawBand((heavy.to - value) / span, edge / (1 - WATER.high) / scalePerUnit);
  } else position = edge + scalePerUnit * (value - WATER.low);
  return {
    position,
    outside: band === "none" ? "none" : band === "shallow" ? "low" : band === "deep" ? "high" : null,
  };
}

export const waterDrainStrength = held => Math.min(1, Math.max(0, held) / WATER.drainRamp);

// 長押しの経過に沿って流量を上げる。1フレームの長さでこぼれる量が変わらないよう流量を積分する。
function waterDrained(held) {
  const ramp = Math.min(held, WATER.drainRamp);
  return WATER.drainStart * ramp + (WATER.drainMax - WATER.drainStart) * ramp ** 2 / (2 * WATER.drainRamp)
    + WATER.drainMax * (held - ramp);
}

export function changeWater(q, direction, seconds, held = 0) {
  if (!Number.isFinite(seconds) || seconds <= 0) return waterQuantity(q);
  const start = Number.isFinite(held) ? Math.max(0, held) : 0;
  const delta = direction === "drain" ? waterDrained(start) - waterDrained(start + seconds)
    : direction === "pour" ? WATER.pour * seconds : 0;
  return waterQuantity(waterQuantity(q) + delta);
}

export function waterDrawFeel(q) {
  const band = waterBand(q);
  return DRAW_LEVELS[band === "low" ? 0 : band === "high" ? 2 : 1];
}

/** どの吸い感も満点で確定できる。手際とこぼした量だけを採点する。 */
export function evaluateWater(quantity, seconds, spilled = 0) {
  const zone = waterBand(quantity);
  const timePenalty = Math.min(15, Math.floor(Math.max(0, seconds - 6)));
  const lost = Number.isFinite(spilled) ? Math.max(0, spilled) : 0;
  const spillPenalty = Math.min(100, Math.max(0, Math.ceil(lost * 130 - 1e-8)));
  return { zone, drawFeel: waterDrawFeel(quantity), seconds, spilled: lost, spillPenalty, score: Math.max(0, 100 - timePenalty - spillPenalty) };
}

export function waterBand(q) {
  const value = waterQuantity(q);
  const middle = WATER_DRAW_BANDS[1];
  return value < middle.from ? "low" : value > middle.to ? "high" : "ideal";
}
