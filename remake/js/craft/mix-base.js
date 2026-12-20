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
    // レモンとアイスレモンなど、同系統の別銘柄と交換すると課題量は変わらない。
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
