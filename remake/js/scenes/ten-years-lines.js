// つむぎ・みんとは共通部分に登場し、単独交際時だけ extras.afterCue が付く。
// ほかの6人は既存の近況、残り8人は ending_ten_years の分岐を台本順に読む。
const HEROINE_EPISODES = ["rio", "ageha", "samechan", "hiyori", "mashiro", "noor"];

export function composeTenYearsLines(baseLines, extras, dialogues, level) {
  // ch5 が渡す単独交際の場面も同じ台本の配列。♥5と重なっても一度だけ。
  const episodes = new Set();
  if (extras?.episode?.length) episodes.add(extras.episode);
  for (const id of HEROINE_EPISODES) {
    const lines = dialogues["ending_ten_years_" + id]?.lines;
    if (level(id) === 5 && lines?.length) episodes.add(lines);
  }
  for (const [id, lines] of Object.entries(dialogues.ending_ten_years.branches || {})) {
    if (level(id) === 5) episodes.add(lines);
  }

  // なるの直前に挿入。元の台本は書き換えず、読み直しでも順序を固定する。
  const episode = episodes.size ? [...episodes].flat() : null;
  const afterCue = extras?.afterCue && typeof extras.afterCue === "object" ? extras.afterCue : null;
  const extraFor = cue => cue && afterCue && Object.hasOwn(afterCue, cue)
    && Array.isArray(afterCue[cue]) && afterCue[cue].length ? afterCue[cue] : null;
  const hasAfter = !!afterCue && Object.keys(afterCue).some(cue => !!extraFor(cue));
  if (!episode && !hasAfter) return baseLines;

  const result = [];
  let activeCue = null;
  let episodeInserted = false;
  for (const line of baseLines) {
    if (line.cue) {
      const tail = extraFor(activeCue);
      if (tail) result.push(...tail);
      if (episode && !episodeInserted && line.cue === "sweets") {
        result.push(...episode);
        episodeInserted = true;
      }
      activeCue = line.cue;
    }
    result.push(line);
  }
  const tail = extraFor(activeCue);
  if (tail) result.push(...tail);
  if (episode && !episodeInserted) result.push(...episode);
  return result;
}
