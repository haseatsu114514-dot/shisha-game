// 所持金自体は変えず、柚ヶ谷で使える金額から帰宅の片道分を外す。
export const CITY_TRAIN_FARE = 200;
/** 地元と柚ヶ谷を電車で行き来する章（第2章・第5章の日常ループ。#2033）。現在地は flags._ch2_region。 */
export const CITY_TRAVEL_CHAPTERS = Object.freeze([2, 5]);
// 第3・4章の出発前の準備期間も、第2章と同じく地元と柚ヶ谷を行き来できる（VOL02）。
// 判定は core/chapter-clock.js の departurePrep と同じ（単体で読み込むテストが多いので import しない）。
const inDeparturePrep = value => {
  const prep = value?.chapter === 3 ? value.flags?._ch3_prep : value?.chapter === 4 ? value.flags?._ch4_prep : null;
  return !!prep && !prep.departed && Number.isInteger(prep.startDay);
};
export const travelsBetweenCities = value => CITY_TRAVEL_CHAPTERS.includes(value?.chapter) || inDeparturePrep(value);
/** 第2章の初日だけ、配達が終わってから駅で自由に行き来できる。 */
export const canUseLocalTrain = value => travelsBetweenCities(value)
  && (value.chapter !== 2 || !!value.flags?._ch2_preparation_started);
// 第5章の東京（Dr.fookah の配送便）とドバイ（シェイクの手紙に同封の往復の切符）は運賃がかからないので、
// 帰りの分は取り置かない（FIN13・FIN14・2026-11-02。決まりは chapters/ch5-travel.js）。
export const returnFareReserve = value =>
  value?.flags?._ch2_region === "widehanga" && canUseLocalTrain(value) ? CITY_TRAIN_FARE : 0;
export const spendableMoney = value => Math.max(0, (value?.money || 0) - returnFareReserve(value));
