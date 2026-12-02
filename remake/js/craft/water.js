// 実水量だけを扱う。波・入力・温度・得点は保存値に含めない。
export const WATER = Object.freeze({
  neutral: .50, low: .44, high: .56, preciseLow: .48, preciseHigh: .52,
  pour: .18, drainStart: .065, drainMax: .32, drainRamp: .85,
});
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

export function waterZone(quantity) {
  const q = waterQuantity(quantity);
  return q >= WATER.preciseLow && q <= WATER.preciseHigh ? "precise" : waterBand(q);
}

/** 最終水位の点から、手間取った時間と実際に捨てた水量を引く。 */
export function evaluateWater(quantity, seconds, spilled = 0) {
  const q = waterQuantity(quantity);
  const zone = waterZone(q);
  const distanceOutside = Math.max(WATER.low - q, q - WATER.high, 0);
  const levelScore = zone === "precise" ? 100 : zone === "ideal" ? 85
    : q < STEM_TIP ? 0 : Math.max(0, Math.floor(85 - distanceOutside * 300));
  const timePenalty = Math.min(15, Math.floor(Math.max(0, seconds - 6)));
  const lost = Number.isFinite(spilled) ? Math.max(0, spilled) : 0;
  const spillPenalty = Math.min(100, Math.max(0, Math.ceil(lost * 130 - 1e-8)));
  return { zone, seconds, spilled: lost, spillPenalty, score: Math.max(0, levelScore - timePenalty - spillPenalty) };
}

export function waterBand(q) {
  const value = waterQuantity(q);
  return value < WATER.low ? "low" : value > WATER.high ? "high" : "ideal";
}
