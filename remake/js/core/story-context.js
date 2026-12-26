// 会話の時系列を読むだけの判定。好感度・日数・訪問回数から大会の終了を推測しない。
export function tournamentFinished(value, chapter) {
  if (!Number.isInteger(chapter) || chapter < 1) return false;
  const current = value?.chapter || 1;
  return current > chapter || current === chapter
    && ["aftermath", "cleared"].includes(value?.phase);
}

// 神崎の盃は♥5の締めくくりで渡す。場面内の呼び分けは台本に任せ、読了後の共通台詞だけを切り替える。
export function addressHajime(text, speaker, value, characters) {
  if (!value?.finales?.[speaker]) return text;
  const voice = characters?.[speaker]?.voice;
  return voice?.hajime_address && voice.hajime_address_after_finale
    ? text.replaceAll(voice.hajime_address, voice.hajime_address_after_finale) : text;
}
