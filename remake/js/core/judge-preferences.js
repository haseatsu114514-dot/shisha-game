// 一台の出来は全員が同じ見方で採点し、吸い感（draw）と味（taste）の好みと、その重み（weight）が人ごとに違う。
// 章による傾向は、その大会で実際に座る審査員の組み合わせで決まる。
export const DRAW_LEVELS = Object.freeze(["軽い", "普通", "重い"]);
// taste は四つの味（core/flavor-genres.js）の好き度で、書いていない味は「ふつう」。全員に、吸い感と「大好き」な味を一つ持たせる（VSF74）。
export const JUDGE_TASTING = Object.freeze({
  uezono: { weight: 1.2, draw: "普通", taste: { fruit: "大好き", fresh: "好き" } },
  samechan: { weight: 1.2, draw: "軽い", taste: { deep: "大好き", fresh: "苦手" } },
  dr_charcoal: { weight: 0.8, draw: "軽い", taste: { fresh: "大好き", sweet: "好き" } },
  sensu: { weight: 1, draw: "普通", taste: { deep: "大好き" } },
  emil: { weight: 1, draw: "重い", taste: { sweet: "大好き", deep: "好き", fresh: "苦手" } },
  da_silva: { weight: 1.2, draw: "重い", taste: { fruit: "大好き" } },
});

/** 好みの点に掛ける倍率。どの大会も技術重視と好み重視が一人ずつで、平均は1。 */
export function preferenceWeight(judge) {
  return JUDGE_TASTING[judge]?.weight ?? 1;
}

/** 本編と水煙VSで共通の採点基準の呼び名。 */
export function preferenceLabel(weight) {
  return weight < 1 ? "技術重視" : weight > 1 ? "好み重視" : "標準";
}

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

/** 吸い感の三段ごとに、それを好む審査員の席。 */
export const drawFans = seats => DRAW_LEVELS.map(level => seats.filter(id => JUDGE_TASTING[id]?.draw === level));

export function drawPreferenceSummary(seats) {
  return drawFans(seats).map((fans, i) => [DRAW_LEVELS[i], fans.length])
    .filter(([, count]) => count).map(([level, count]) => `${level}${count}人`).join("　");
}
