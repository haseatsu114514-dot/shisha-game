// 章による傾向は、その大会で実際に座る審査員の組み合わせで決まる。
export const DRAW_LEVELS = Object.freeze(["軽い", "普通", "重い"]);
export const TASTING_TIMES = Object.freeze(["提供直後", "調整中", "最終調整後"]);
// round は準備を 0 とする投票回。好みに合う一台を評価するのは各人一度だけ。
export const JUDGE_TASTING = Object.freeze({
  uezono: { draw: "普通", round: 1 },
  samechan: { draw: "軽い", round: 3 },
  dr_charcoal: { draw: null, round: 2 },
  sensu: { draw: "普通", round: 3 },
  emil: { draw: "重い", round: 3 },
  da_silva: { draw: "重い", round: 1 },
});

export const TOURNAMENT_PANELS = Object.freeze({
  1: { event: "SMOKE CROWN CUP", seats: ["uezono", "dr_charcoal", "sensu"] },
  2: { event: "HAZE: OPEN CLOUD", seats: ["samechan", "dr_charcoal", "sensu"] },
  3: { event: "HAZE: NATIONAL TOKYO", seats: ["emil", "dr_charcoal", "sensu", "uezono"] },
  4: { event: "HAZE: GRAND SMOKE", seats: ["da_silva", "emil", "sensu", "dr_charcoal"] },
});

export function drawPreferenceSummary(seats) {
  const preferences = seats.map(id => JUDGE_TASTING[id]?.draw);
  return DRAW_LEVELS.map(level => [level, preferences.filter(draw => draw === level).length])
    .filter(([, count]) => count).map(([level, count]) => `${level}${count}人`).join("　");
}
