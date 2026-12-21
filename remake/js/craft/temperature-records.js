import { careRecords } from "./tournament-format.js";
import { equipSpecOf, isIdealTemperature, temperatureBands, usesCraftEquipment } from "./temperature-model.js";

// 各工程の終了時に記録した温度の成否。最後の葉の傷みで過去の適温帯を狭めない。
export function recordedTemperatureState(result) {
  return result && !result.failed && !result.skipped
    && Number.isFinite(result.score) && Number.isFinite(result.temp) && typeof result.inZone === "boolean"
    ? result.inZone : null;
}

export function temperatureStateAtFinish(result, bands) {
  const recorded = recordedTemperatureState(result);
  if (recorded !== null || result?.inZone != null || result?.failed || result?.skipped || !Number.isFinite(result?.temp)) return recorded;
  return isIdealTemperature(result.temp, bands);
}

/** 香りに最大4（完成品の品質に最大1）。工程の終了時に合っていた温度を使う。 */
export function bowlAromaBonus(cs, bands = temperatureBands(cs)) {
  const pull = cs?.pull;
  if (!usesCraftEquipment(cs) || cs.failed || !temperatureStateAtFinish(pull, bands)) return 0;
  const width = pull.optimalWidth > 0 ? pull.optimalWidth : bands.optimal[1] - bands.optimal[0];
  if (bands.delicateShare > 0) {
    const low = bands.center - pull.temp;
    return 4 * bands.delicateShare * Math.min(1, Math.max(0, 2 * low / width));
  }
  if (equipSpecOf(cs.equip?.bowl)?.aroma === "firstCare") {
    const first = cs.careHistory?.[0] ?? (cs.careRound === 1 ? cs.care : null);
    if (!temperatureStateAtFinish(first, bands)) return 0;
    return 4 * Math.max(0, 1 - Math.abs(first.temp - pull.temp) / width);
  }
  return 0;
}

export function recordedTemperatureStates(cs) {
  const rounds = [cs?.pull, ...careRecords(cs)];
  return rounds.map(recordedTemperatureState);
}

export function allRecordedTemperaturesIdeal(cs) {
  return recordedTemperatureStates(cs).every(value => value === true);
}
