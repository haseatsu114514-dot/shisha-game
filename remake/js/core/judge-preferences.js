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

/** その大会で実際に座っている審査員。票が入り始めた試合は、保存されている顔ぶれを使う。 */
export function tournamentSeats(chapter, state) {
  const flags = state?.flags;
  const votes = { 2: flags?._ch2_tournament?.votes, 3: flags?._ch3_tournament?.votes, 4: flags?._ch4?.match?.votes }[chapter];
  const saved = Object.keys(votes || {});
  return saved.length ? saved : TOURNAMENT_PANELS[chapter]?.seats || [];
}

export const UNANNOUNCED_SEAT = "unannounced";

/** 店頭で大会前に掲示する名簿。県大会のゲスト枠は当日発表。 */
export function stationJudgeSeats(chapter, seats = TOURNAMENT_PANELS[chapter]?.seats || [], revealed = false) {
  return seats.map(id => Number(chapter) === 2 && id === "samechan" && !revealed ? UNANNOUNCED_SEAT : id);
}

/** 吸い感の三段ごとに、それを好む審査員の席。好みの無い審査員は入らない。 */
export const drawFans = seats => DRAW_LEVELS.map(level => seats.filter(id => JUDGE_TASTING[id]?.draw === level));

export function drawPreferenceSummary(seats) {
  return drawFans(seats).map((fans, i) => [DRAW_LEVELS[i], fans.length])
    .filter(([, count]) => count).map(([level, count]) => `${level}${count}人`).join("　");
}
