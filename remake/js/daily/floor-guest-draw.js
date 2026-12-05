/** 0以上1未満の抽選値を使い、重みに応じて一人を選ぶ。 */
export function weightedGuest(list, sample, weightFor) {
  const weights = list.map(weightFor);
  let ticket = sample * weights.reduce((sum, weight) => sum + weight, 0);
  return list.find((_, index) => (ticket -= weights[index]) < 0) ?? list.at(-1);
}

const NAMED_GUEST_WEIGHTS = Object.freeze({
  tsumugi: 12, naru: 12, adam: 10, minto: 10, ageha: 11, rio: 10, hiyori: 11, samechan: 10,
  ayatori: 11, steve: 10, volk: 10, yoru: 12, noor: 12, da_silva: 11, master_hookah: 10, sheikh: 9, mashiro: 11,
});

export function namedGuestWeight(id, seen) {
  return (NAMED_GUEST_WEIGHTS[id] ?? 11) * (seen && !Object.hasOwn(seen, `named:${id}`) ? 2 : 1);
}
