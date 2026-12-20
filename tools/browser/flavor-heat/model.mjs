// 選別とテストで同じ比較を使う。温度はゲーム内ゲージの比率。
import { makerMixProfile, heatPreference } from "../../../remake/js/craft/temperature-model.js";
import { flavorFamily, MASTERY_THRESHOLDS } from "../../../remake/js/core/flavor-mastery.js";
import { mixLeafCount } from "../../../remake/js/craft/flavor-life.js";

export const market = f => !f.sample && !f.not_for_sale && f.leaf !== "dark";
export const choices = ["低め", "中間", "高め", "現状維持", "保留"];
export function target(f, choice) {
  const t = f.heat_tolerance;
  // 既に希望の温度帯なら、ダブルアップルのような銘柄固有の位置を保つ。
  if (choice === "低め") return heatPreference(t) === "低温" ? t : .9;
  if (choice === "中間") return heatPreference(t) === "中温" ? t : 1.05;
  if (choice === "高め") return heatPreference(t) === "高温" ? t : 1.2;
  return t;
}

export function applyDecisions(flavors, decisions) {
  return flavors.map(f => ({ ...f, heat_tolerance: target(f, decisions[f.id]?.choice) }));
}

export function readDecisions(input, flavors) {
  if (input?.version !== 1 || !Array.isArray(input.decisions)) throw Error("選別用のJSONを指定してください");
  const result = {};
  for (const row of input.decisions) {
    const f = flavors.find(f => f.id === row?.id);
    if (!f || !market(f) || f.heat_tolerance !== row.original || Object.hasOwn(result, f.id)
      || !choices.includes(row.choice) || typeof row.note !== "string" || row.note.length > 500) {
      throw Error("選別データに不正な値か、現行の銘柄と合わない指示があります");
    }
    result[f.id] = { choice: row.choice, note: row.note };
  }
  return result;
}

export function exportDecisions(flavors, decisions) {
  return { version: 1, decisions: flavors.filter(f => decisions[f.id]).map(f => {
    const { choice, note } = decisions[f.id];
    return { id: f.id, name: f.short_name, original: f.heat_tolerance, choice, target: target(f, choice), note };
  }) };
}

const width = interval => interval[1] - interval[0];
function profile(f, catalog, xp) {
  const family = flavorFamily(f.id, catalog);
  const cs = { mode: "tournament", mix: { [f.id]: 12 }, masteryAtStart: { [family]: xp },
    equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" } };
  const b = makerMixProfile(cs, catalog);
  const leaves = mixLeafCount(cs, catalog);
  // 単品の完成値に効く差分。味は steps.js の intensity と score.js の taste に合わせる。
  // 甘さや冷たさ、温度の高さそのものには優劣を付けない。
  const stats = {
    適温幅: width(b.ideal), 虹幅: width(b.rainbow), 白金幅: width(b.nearRainbow),
    満点範囲: b.expressionWeight, 葉数: leaves, 安全な吸数: b.safePullsBonus,
    価格の安さ: -f.price, 解禁章の早さ: -(f.chapter_min ?? 1),
    香り: b.bonuses.aroma, 熱安定: b.bonuses.heatStability,
    味: b.bonuses.taste + ((f.stats.assertiveness || 5) - 5) * 3,
    煙: b.bonuses.smoke, 持続: b.bonuses.duration, 吸いやすさ: b.bonuses.draw,
    品質上限: b.qualityCeilingDelta,
  };
  return { f, family, bands: b, leaves, stats };
}

export function compare(flavors, xp = 0) {
  const catalog = Object.fromEntries(flavors.map(f => [f.id, f]));
  const rows = flavors.filter(market).map(f => profile(f, catalog, xp));
  const pairs = [];
  for (const a of rows) for (const b of rows) {
    if (a === b) continue;
    // 課題で代用できる系統、または同カテゴリで同じ位置の虹を狙えるもの。
    if (a.family !== b.family && (a.f.category !== b.f.category ||
      a.bands.rainbow[0] > b.bands.rainbow[1] || b.bands.rainbow[0] > a.bands.rainbow[1])) continue;
    const keys = Object.keys(a.stats);
    if (keys.some(k => a.stats[k] < b.stats[k] - 1e-9)) continue;
    const advantages = keys.filter(k => a.stats[k] > b.stats[k] + 1e-9);
    if (advantages.length) pairs.push({ better: a.f, weaker: b.f, advantages });
  }
  return { rows, pairs };
}

export function audit(flavors) {
  const { rows, pairs } = compare(flavors);
  const max = compare(flavors, MASTERY_THRESHOLDS.at(-1));
  for (const p of max.pairs) {
    if (!pairs.some(q => q.better === p.better && q.weaker === p.weaker)) pairs.push({ ...p, maxOnly: true });
  }
  return { rows, pairs };
}
