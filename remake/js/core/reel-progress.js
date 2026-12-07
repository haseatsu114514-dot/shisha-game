export const SLOT_BIG_NEEDED = 5;
export const SLOT_LINES_NEEDED = 7;

/** スロットノートのBIG欄とアワードで同じ回数を数える。フリーズはノートでは別枠。 */
export function reelBigCount(note) {
  return (Number(note?.big) || 0) + (Number(note?.rare) || 0) + (Number(note?.overlapBig) || 0);
}
