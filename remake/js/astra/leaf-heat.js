import { clamp } from "../core/util.js";
import { normalizeSteamSeconds, steamHeatFor } from "../craft/steam-time.js";

// 試遊の素焼きハガルと平炭3個で、目安の時点から上げ吸い1〜2回で適温を狙える熱量。
// 温度そのものは本編が炭の焼け具合・天候・穴・詰め方と合わせて計算する。
const TARGET_HEAT = .36;

// 12gは5分、16gは7分半、20gは10分。タイマーで選べる10秒刻みに揃える。
export function leafSteamTarget(grams) {
  const fraction = clamp((grams - 12) / 8, 0, 1);
  return normalizeSteamSeconds(300 + 300 * fraction);
}

export function leafHeat(grams) {
  // 本編の加熱曲線を葉量だけで伸縮する。目安を過ぎても同じ曲線で熱が入る。
  return TARGET_HEAT / (steamHeatFor(leafSteamTarget(grams)) - steamHeatFor(0));
}
