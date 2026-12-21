import { recipeGrams } from "./mix-ratio.js";

// 記録した配合の比率を今回の規定量へ。端数はレシピ帳と同じ順に1gずつ配り、元の記録には触らない。
export function resizeMix(mix, grams) {
  const ids = Object.keys(mix || {});
  const amounts = recipeGrams(ids, mix, grams);
  return amounts ? Object.fromEntries(ids.map((id, i) => [id, amounts[i]])) : null;
}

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

/**
 * 押し続けると繰り返す（配合の ＋／−・CRN・P9）。0.4秒押したら0.12秒ごとに繰り返す。
 * 1回押しは従来どおり click で1回。繰り返した後の click は数えない。
 */
export function repeatGrams(button, step) {
  let wait = 0, every = 0, repeated = false;
  const stop = () => { clearTimeout(wait); clearInterval(every); wait = every = 0; };
  const begin = () => {
    stop();
    repeated = false;
    wait = setTimeout(() => {
      every = setInterval(() => {
        if (button.disabled || !button.isConnected) return stop();
        repeated = true;
        step();
      }, 120);
    }, 400);
    return stop;
  };
  button.addEventListener("click", (event) => {
    if (repeated && event.detail > 0) { repeated = false; event.stopImmediatePropagation(); event.preventDefault(); }
  }, { capture: true });
  return { begin, stop };
}
