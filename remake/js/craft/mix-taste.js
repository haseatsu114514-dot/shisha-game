// 味の予告は選んだ葉の実gから読む。温度・相性・採点には加算しない。
import { DB } from "../core/data.js";

export function mixTaste(mix, catalog = DB.flavorById) {
  const entries = Object.entries(mix || {}).filter(([, g]) => Number.isFinite(g) && g > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, g]) => sum + g, 0);
  if (!total) return { headline: "どんな一服にしよう", detail: "主役の葉を足して、香りを組み立てよう。", tags: [] };
  const main = entries[0][0], name = catalog[main]?.short_name || catalog[main]?.name || "選んだ葉";
  const profile = {};
  for (const [id, g] of entries) for (const [key, value] of Object.entries(catalog[id]?.stats || {})) {
    if (Number.isFinite(value)) profile[key] = (profile[key] || 0) + value * g / total;
  }
  const natural = profile.sweet_natural || 0, confection = profile.sweet_confection || 0;
  const cooling = profile.cooling || 0, refreshing = profile.refreshing || 0, body = profile.smoke_body || 0;
  // 素材の甘い香りを、完成した一杯の甘さと断定しない。
  const tags = [natural >= 4 ? "自然な甘い香り" : null, confection >= 4 ? "お菓子の香り" : null,
    cooling >= 2 || refreshing >= 5 ? "後味すっきり" : body >= 6 ? "余韻どっしり" : "軽い余韻"].filter(Boolean);
  if (cooling >= 5) tags.push("清涼感強め");
  let detail = `${name}${entries.length === 1 ? "の一台" : "を使った配合"}。${tags.join("、")}の一服になりそう。`;
  const mint = (mix?.mint || 0) / total;
  if (main === "double_apple" && mint > 0 && mint <= .35) detail = "アニスの香りに、ミントがどう重なるかな。";
  else if (mint > .45 && entries.length > 1) detail = "ミントの清涼感が前に出るかな。ほかの香りも探してみよう。";
  return { headline: `${name}が主役`, detail, tags };
}
