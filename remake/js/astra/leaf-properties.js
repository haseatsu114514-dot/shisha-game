// 試遊の一台だけに渡す配合の補正。実際のグラム数、黄金比、温度帯は変えない。
import { steamDamageMult } from "../craft/flavor-life.js";
import { leafSteamTarget } from "./leaf-heat.js";

const extra = grams => Number.isFinite(grams) ? Math.min(1, Math.max(0, (grams - 12) / 8)) : 0;

// 目安の時間で蒸らしたときに12g・16g・20gの耐久が1・1.2・1.4倍になるようにする。
// 8分を超えたときの過吸いダメージを先に織り込み、長く蒸らす量で耐久が逆転しないようにする。
function lifeScale(grams) {
  const weight = extra(grams);
  if (!weight) return 1;
  return (1 + .4 * weight) * steamDamageMult({ steamSeconds: leafSteamTarget(grams) });
}

// 提供時の感想と同様に、同系統はまとめて比べる。首位が並ぶときはどちらも強調しない。
function leadOf(mix, catalog) {
  const groups = new Map();
  let total = 0;
  for (const [id, grams] of Object.entries(mix ?? {})) {
    if (!Number.isFinite(grams) || grams <= 0) continue;
    const flavor = catalog?.[id];
    const key = flavor?.family || id;
    const group = groups.get(key) || { grams: 0, peak: 0, leaves: [] };
    total += grams;
    group.grams += grams;
    group.leaves.push({ flavor, grams });
    if (grams > group.peak) { group.id = id; group.peak = grams; }
    groups.set(key, group);
  }
  const [first, second] = [...groups.values()].sort((a, b) => b.grams - a.grams);
  if (!first || first.grams === second?.grams) return null;
  return { ...first, total, margin: (first.grams - (second?.grams || 0)) / total };
}

export function mainFlavorId(mix, catalog) {
  return leadOf(mix, catalog)?.id ?? null;
}

// 配合の素材値と、温度ごとの予測に共通の補正。熱耐性や煙量は含めない。
const TASTE = ["sweet_natural", "sweet_confection", "sweetness", "naturalAroma", "confection",
  "cooling", "refreshing", "sourness", "spiciness", "floral"];

function accent(mix, catalog, profile, read = flavor => flavor?.stats) {
  const lead = leadOf(mix, catalog);
  if (!lead) return;
  const strength = extra(lead.total) * lead.margin;
  if (!strength) return;
  // 20gで7:3なら、味だけを主役へ4割寄せて実質82:18に。僅差の配合は徐々に切り替わる。
  const notes = lead.leaves.map(({ flavor, grams }) => ({ values: read(flavor), weight: grams / lead.grams }));
  for (const key of TASTE) {
    if (!Number.isFinite(profile[key])) continue;
    let shift = 0;
    for (const { values, weight } of notes) {
      if (Number.isFinite(values?.[key])) shift += (values[key] - profile[key]) * weight;
    }
    profile[key] += shift * strength;
  }
  // 味の濃さの計算に使う「香りの主張」は単葉でも最大2段階強まる。
  if (Number.isFinite(profile.assertiveness)) {
    profile.assertiveness = Math.min(10, profile.assertiveness + 2 * strength);
  }
}

export const leafProperties = Object.freeze({ lifeScale, accent });
