// 「審査から見る」用の見本。試遊版 #5233 を晴れ・20g・10分で通して作った一台。
// 審査に使う工程記録だけを残し、完成品の特性・総合点・ランクは通常の採点で求める。
import { computeShisha, finalize } from "../craft/score.js";

function adjustment(startTemp, temp) {
  return {
    startTemp, temp, score: 100, inZone: true, optimal: true, over: false, under: false,
    pulls: 0, extraPulls: 0, coals: 1, coalsDetail: { count: 1, picks: ["just"], place: "std" },
  };
}

function recordedCraft(round) {
  const careHistory = [];
  if (round >= 1) careHistory.push(adjustment(0.5955164112077213, 0.6591694512077213));
  if (round >= 2) careHistory.push(adjustment(0.6104194512077213, 0.6740724912077214));
  return {
    preview: true, sample: true, chapter: 1, mode: "rehearsal",
    rankSteps: ["setup", "mix", "pack", "holes", "place", "heat", "steam", "pull", "care1", "care2"],
    masteryAtStart: {}, rankBoardNodes: 0,
    environment: { rainy: false, day: 2, ambientC: 25 },
    equip: { bowl: "suyaki_hagal", hms: "lotos_hagal", charcoal: "flat_charcoal" },
    water: 0.49462200000040124, waterResult: { zone: "ideal", drawFeel: "普通", score: 100 },
    mix: { lemon: 16, mint: 4 }, mixInfo: { score: 88, total: 20, intensity: 6.8 },
    pack: "normal", foilOptIn: true,
    holes: {
      score: 98, skipped: false, outerEven: 0.9839051211406479, total: 12, outer: 12, middle: 0, inner: 0,
      holeSizes: { small: 12, wide: 0, large: 0, shallow: 0 },
    },
    place: "triangle", coalTypes: ["flat_charcoal", "flat_charcoal", "flat_charcoal"],
    heat: {
      score: 71, heatPower: 60, heatStability: 67.33333333333333,
      burnRisk: 31.333333333333332, aromaRetention: 64.33333333333333,
      picks: ["just", "just", "over"],
      timings: [
        { phase: "just", score: 100 }, { phase: "just", score: 100 },
        { phase: "over", score: 14, automatic: true },
      ],
    },
    steamSeconds: 600,
    steam: {
      min: 10, seconds: 600, score: 44, temp: 0.47910606120772126,
      hits: 4, unhitFraction: 0.880386666666587, grazes: 10, bulletsCleared: 0,
    },
    pullDone: true,
    pull: {
      score: 100, temp: 0.6442664112077212, pulls: 2, extraPulls: 0, justs: 1, rankBonus: 0.9,
      inZone: true, optimal: true, over: false, under: false, optimalWidth: 0.055036799999999886,
    },
    leaf: { hp: 5, max: 5, burn: 0, dmg: 0, steps: 0, durability: 2.0999999999999996 },
    careHistory, careRound: round || null, care: careHistory.at(-1) ?? null,
  };
}

export function sampleEntry() {
  const afterPull = recordedCraft(0);
  const afterCare = recordedCraft(1);
  const cs = recordedCraft(2);
  afterPull.stats = computeShisha(afterPull);
  afterCare.stats = computeShisha(afterCare);
  finalize(cs);
  return { cs, afterPull, afterCare };
}
