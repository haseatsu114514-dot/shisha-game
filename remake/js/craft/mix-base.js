// 空の器から選べる「ひとつまみ交換」。支給分だけで一台成立する時に限る。
export function mixBase(reg, ids, capacity, grams, limit, familyOf) {
  const id = reg?.supply;
  if (!id || reg.exact != null || !ids.includes(id) || capacity < grams || limit(id) < grams) return null;
  if (reg.min > grams || (reg.min > 0 && familyOf(id) !== reg.flavor)) return null;
  const available = new Set(ids);
  function canExchange(mix, leaf, delta) {
    if (leaf === id || !available.has(leaf) || Math.abs(delta) !== 1) return false;
    const rest = (mix[id] || 0) - delta, next = (mix[leaf] || 0) + delta;
    if (rest < 0 || next < 0 || next > limit(leaf)) return false;
    // 同系統の別銘柄と交換すると課題量は変わらない。例：第2章の苺。
    if (delta < 0 || rest >= reg.min || familyOf(leaf) === reg.flavor) return true;
    const matching = Object.keys(mix).reduce((sum, key) => sum + (familyOf(key) === reg.flavor ? mix[key] : 0), 0);
    return matching - delta >= reg.min;
  }
  function exchange(mix, leaf, delta) {
    if (!canExchange(mix, leaf, delta)) return null;
    return { ...mix, [id]: (mix[id] || 0) - delta, [leaf]: (mix[leaf] || 0) + delta };
  }
  return { id, grams, canExchange, exchange };
}

// 手持ちの中から、違う香りを少しずつ。並びは固定し、触っている最中に札を動かさない。
export function mixAccents(ids, baseId, catalog) {
  const candidates = ids.filter(id => id !== baseId);
  const picked = new Map();
  const groups = [
    ["cooling", "mint", "爽やかに"], ["sweet", "honey", "甘く"], ["floral", "rose", "華やかに"],
    ["fruit", "", "果実感"], ["spice", "", "アクセント"],
  ];
  for (const [category, favorite, label] of groups) {
    const id = candidates.includes(favorite) ? favorite : candidates.find(key => catalog[key]?.category === category);
    if (id) picked.set(id, label);
    if (picked.size === 3) break;
  }
  return picked;
}
