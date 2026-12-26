// 体力回復用の駄菓子。報酬と持ち物と使用確認で同じ名前・絵・回復量を使う。
const item = (id, name, recovery, effect, message) => Object.freeze({
  id, name, recovery, effect, message, image: `img/ui/items/${id}.webp`,
});

export const RAMUNE = Object.freeze({
  sugoi_ramune: item("sugoi_ramune", "すごいラムネ", 0.25, "体力が少し回復", "あ、すごい。名前にウソがない。"),
  totemo_sugoi_ramune: item("totemo_sugoi_ramune", "とてもすごいラムネ", 0.5, "体力が回復", "とても、の三文字って重いな……。"),
});

export function ownedRamune(save) {
  return Object.values(RAMUNE).filter(({ id }) => save.ramuneStock?.[id] > 0);
}

export function giveRamune(save, id, count = 1) {
  if (!Object.hasOwn(RAMUNE, id) || !Number.isSafeInteger(count) || count <= 0) return;
  const stock = save.ramuneStock ||= {};
  stock[id] = Math.min(Number.MAX_SAFE_INTEGER, (stock[id] || 0) + count);
}
