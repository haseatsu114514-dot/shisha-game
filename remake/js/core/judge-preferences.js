// 審査員ごとの採点の比重。技術点1点を単位にした評価では、吸い感と味の各倍率を技術の倍率で割って使う。
export const JUDGE_AXES = Object.freeze({ tech: "技術", draw: "吸い感", taste: "味" });
export const DRAW_LEVELS = Object.freeze(["軽い", "普通", "重い"]);
export const WEIGHTS = Object.freeze({
  standard: { tech: 1, draw: 1, taste: 1 },
  tech: { tech: 1.2, draw: 1, taste: 1 },
  draw: { tech: 1, draw: 1.2, taste: 1 },
  taste: { tech: 1, draw: 1, taste: 1.2 },
});

// offset は「軽い・普通・重い」の各区間の中央から好みの位置までの距離。味で記載のないものは「ふつう」。
export const JUDGE_TASTING = Object.freeze({
  uezono: { weights: WEIGHTS.taste, draw: "普通", offset: -.25, taste: { fruit: "大好き", fresh: "好き" } },
  samechan: { weights: WEIGHTS.draw, draw: "軽い", offset: -.25, taste: { deep: "大好き", fresh: "苦手" } },
  dr_charcoal: { weights: WEIGHTS.tech, draw: "軽い", offset: .25, taste: { fresh: "大好き", sweet: "好き" } },
  sensu: { weights: { tech: 1.1, draw: 1, taste: 1 }, draw: "普通", offset: .25, taste: { deep: "大好き" } },
  emil: { weights: { tech: 1, draw: 1.1, taste: 1.2 }, draw: "重い", offset: -.25, taste: { sweet: "大好き", deep: "好き", fresh: "苦手" } },
  da_silva: { weights: WEIGHTS.draw, draw: "重い", offset: .25, taste: { fruit: "大好き" } },
});

const profile = judge => typeof judge === "string" ? JUDGE_TASTING[judge] : judge;
export const judgeWeights = judge => profile(judge)?.weights ?? WEIGHTS.standard;

export function preferenceLabel(weights) {
  const highest = Math.max(...Object.values(weights));
  const axes = Object.keys(JUDGE_AXES).filter(key => weights[key] === highest);
  return axes.length === 1 ? JUDGE_AXES[axes[0]] + "重視" : "標準";
}

/** 比重を単純平均。半分先生は配合の対称性などの特別採点なので別に数える。 */
export function panelWeights(judges) {
  const regular = judges.filter(judge => judge.id !== "balance");
  if (!regular.length) return null;
  const result = { special: judges.length - regular.length };
  for (const axis of Object.keys(JUDGE_AXES)) {
    result[axis] = regular.reduce((sum, judge) => sum + judgeWeights(judge)[axis], 0) / regular.length;
  }
  return result;
}

export const drawLabel = resistance => DRAW_LEVELS[resistance < -.5 ? 0 : resistance > .5 ? 2 : 1];
export const drawCenter = feel => DRAW_LEVELS.indexOf(feel) - 1;
export function drawTarget(judge) {
  const likes = profile(judge);
  return drawCenter(likes.feel ?? likes.draw) + (likes.offset ?? 0);
}

// 区間が合ったときの微調整。標準の穴半個ぶんまでは満点、それより離れると最大1点差。
// 目盛りの端を超えたときも表示と同じ位置で採点する。
export const onDrawScale = value => Math.max(-1.5, Math.min(1.5, value));
export function drawMiss(judge, resistance) {
  const distance = Math.abs(onDrawScale(resistance) - drawTarget(judge));
  return Math.max(0, Math.min(1, (distance - 1 / 16) * 2));
}

// 大会・水煙VS共通の基準点。隣の区間にも加点し、同じ区間だけ三角との距離を見る。
export const DRAW_MAX = 3;
export function drawPoints(judge, feel, resistance) {
  const likes = profile(judge);
  const wanted = DRAW_LEVELS.indexOf(likes?.feel ?? likes?.draw);
  const actual = DRAW_LEVELS.indexOf(feel);
  if (wanted < 0 || actual < 0) return 0;
  const gap = Math.abs(wanted - actual);
  if (gap) return gap === 1 ? 1 : -1;
  return DRAW_MAX - (Number.isFinite(resistance) ? drawMiss(likes, resistance) : 0);
}

// 水入れの適量の下端から上端（−1.5〜1.5）と同じ目盛りで、現在・予想・好みを描く。
export const drawPosition = value => `${100 * (onDrawScale(value) + 1.5) / 3}%`;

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

// 両端に好みがある場合、全員に加点できるのは「普通」だけ。
export const hasOppositeFans = wants => !!(wants?.[0].length && wants[2].length);

export function drawPreferenceSummary(seats) {
  return drawFans(seats).map((fans, i) => [DRAW_LEVELS[i], fans.length])
    .filter(([, count]) => count).map(([level, count]) => `${level}${count}人`).join("　");
}
