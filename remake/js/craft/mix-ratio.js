// 配合の比率（#638 オーナー依頼「今の比率も出したい。フレーバーのグラム数ではなく」）。
// mixPercents は表示用。判定（黄金比など）には使わない。整数%に丸め、合計がちょうど100になるよう最大剰余法でそろえる。

export const HOME_GRAMS = 12;

/** { id: g } → { id: % }。0g の葉は 0。合計0gなら全部 0 */
export function mixPercents(mix = {}) {
  const entries = Object.entries(mix).map(([id, g]) => [id, Number.isFinite(g) && g > 0 ? g : 0]);
  const total = entries.reduce((s, [, g]) => s + g, 0);
  if (!total) return Object.fromEntries(entries.map(([id]) => [id, 0]));
  const raw = entries.map(([id, g]) => [id, (g * 100) / total]);
  const out = Object.fromEntries(raw.map(([id, r]) => [id, Math.floor(r)]));
  let rest = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  raw.map(([id, r], i) => [id, r - Math.floor(r), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2])
    .forEach(([id, frac]) => { if (rest > 0 && frac > 0) { out[id] += 1; rest -= 1; } });
  return out;
}

/** レシピの目安を整数gに直す。端数は大きい順、同じなら葉の記載順に1gずつ。 */
export function recipeGrams(families, ratio, grams) {
  const weights = families.map((id, i) => ratio ? ratio[id] : i === 0 ? 2 : 1);
  if (!weights.length || weights.some(w => !Number.isFinite(w) || w <= 0)) return null;
  const total = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map(w => grams * w / total);
  const parts = raw.map(Math.floor);
  const left = grams - parts.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - parts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, left).forEach(([, i]) => { parts[i]++; });
  // ごく少量の葉も配合の一部。丸めて消えた分は、目安を最も上回る葉から移す。
  if (grams < weights.length) return null;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) continue;
    let from = -1;
    for (let j = 0; j < parts.length; j++) {
      if (parts[j] > 1 && (from < 0 || parts[j] - raw[j] > parts[from] - raw[from])) from = j;
    }
    parts[from]--;
    parts[i]++;
  }
  return parts;
}
