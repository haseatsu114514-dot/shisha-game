/** スロットノートのBIG欄の合計。フリーズはノートでは別枠。 */
export function reelBigCount(note) {
  return (Number(note?.big) || 0) + (Number(note?.rare) || 0) + (Number(note?.overlapBig) || 0);
}
