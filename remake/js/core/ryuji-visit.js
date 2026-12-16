// 実際の挨拶回と、その来店枠だけの在店。面識・好感度から既読を推測しない。
export const RYUJI_CLOSED_WEEKDAY = 0;
export const visitStamp = value => `${value.chapter}:${value.day}:${value.slot}`;
export function ryujiGreetingDue(value) {
  const start = value.flags._ch2_day1?.startDay;
  // 最初の自由日は挨拶に出かける。会えなかった時は、以降の定休日にまた顔を出す。
  return value.chapter === 2 && Number.isInteger(start) && value.day > start && value.day < start + 13
    && (value.day === start + 1 || value.day % 7 === RYUJI_CLOSED_WEEKDAY)
    && !!value.flags._ageha_first_purikura && !!value.met.ageha && !!value.met.kumicho && !value.flags._ryuji_melty_greeting;
}
export function ryujiAtMeltyPuff(value) {
  return ryujiGreetingDue(value) || value.chapter === 2 && value.flags._ryuji_melty_visit === visitStamp(value);
}
// 挨拶のあとも、その日いっぱいは店を休む。相席に選べるのは実際に来店した枠だけ。
export function ryujiShopClosedForMelty(value) {
  return value.chapter === 2 && (ryujiGreetingDue(value)
    || String(value.flags._ryuji_melty_visit || "").startsWith(`2:${value.day}:`));
}

// クラウドの挨拶回（#3468 A案）。組長の挨拶と同じ窓で、組長の挨拶と同じ日には重ねない。場面の中で撮り終えて帰る。
export function kuraudoGreetingDue(value) {
  const start = value.flags._ch2_day1?.startDay;
  return value.chapter === 2 && Number.isInteger(start) && value.day > start && value.day < start + 13
    && !!value.flags._ageha_first_purikura && !!value.met.ageha && !!value.met.kuraudo && !value.flags._kuraudo_melty_greeting
    && !ryujiGreetingDue(value) && !String(value.flags._ryuji_melty_visit || "").startsWith(`${value.chapter}:${value.day}:`);
}
/** 挨拶回を読んだ日より後の「貴方ノ為ノ此ノ煙。」の来店で、シールの後日の一言をまだ読んでいない。 */
export const kuraudoStickerDue = value => Number.isInteger(value.flags._kuraudo_melty_greeting)
  && value.day > value.flags._kuraudo_melty_greeting && !value.flags._kuraudo_purikura_after;
