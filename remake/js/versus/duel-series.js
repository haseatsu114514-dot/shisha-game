// CPU戦と合言葉の部屋で共通の三本勝負。勝ち数は常に1P・2Pの席順。
import { RIVALS } from "./rules.js";

export const startingSeries = shopId => ({ wins: [0, 0], shops: [shopId] });

export function seriesWinner(series) {
  if (series?.wins[0] === 2) return 0;
  if (series?.wins[1] === 2) return 1;
  return null;
}

export function scoreSeries(series, winner) {
  const wins = [...series.wins];
  if (winner !== null) wins[winner]++;
  return { wins, shops: series.shops, ...(winner === null && { draw: true }) };
}

// 引き分けは同じ店で取り直し。二勝後の再戦は直前の店だけを外し、一から始める。
export function nextSeries(series, pickIndex) {
  const { wins, shops } = series;
  if (series.draw) return { wins, shops };
  const restart = seriesWinner(series) !== null;
  const used = restart ? shops.slice(-1) : shops;
  const choices = RIVALS.filter(r => !used.includes(r.id));
  const id = choices[pickIndex(choices.length)].id;
  return restart ? startingSeries(id) : { wins, shops: [...shops, id] };
}
