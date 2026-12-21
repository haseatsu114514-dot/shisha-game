export const SLOT_BIG_NEEDED = 5;
export const SLOT_LINES_NEEDED = 7;

// 旧セーブでは示唆の文面そのものが既読のキー。言い換えた3種も同じ一言として扱う。
const LEGACY_HINTS = new Map([
  ["ボク、今日はねぼすけじゃないよ！", "オレ、今日は目が冴えてるぜ！"],
  ["今日のボク、ちょっと本気かも？", "今日のオレ、ちょっと本気かもよ？"],
  ["……今日は、ボクにまかせて。", "……今日は、オレにまかせな。"],
]);
export const reelHintText = text => LEGACY_HINTS.get(text) ?? text;

/** スロットノートのBIG欄とアワードで同じ回数を数える。フリーズはノートでは別枠。 */
export function reelBigCount(note) {
  return (Number(note?.big) || 0) + (Number(note?.rare) || 0) + (Number(note?.overlapBig) || 0);
}
