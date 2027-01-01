// CPU戦・ゴースト戦・合言葉の部屋で共通の三本勝負。勝ち数も得票も常に1P・2Pの席順。
import { RIVALS } from "./rules.js";

export const startingSeries = shopId => ({ wins: [0, 0], shops: [shopId], rounds: [] });

export function seriesWinner(series) {
  if (series?.wins[0] === 2) return 0;
  if (series?.wins[1] === 2) return 1;
  return null;
}

// 開票済みの店だけ記録する。見送りはどちらの票にも数えず、配合や名前は残さない。
export function scoreSeries(series, { winner, votes }) {
  if (winner === null) return { ...series, draw: true };
  const wins = [...series.wins];
  wins[winner]++;
  const counts = [0, 0];
  for (const { side } of votes) if (side !== null) counts[side]++;
  return { wins, shops: series.shops, rounds: [...series.rounds, { winner, votes: counts }] };
}

// 引き分けは同じ店で取り直し。二勝後の再戦は直前の店だけを外し、一から始める。
// 候補は、CPU戦なら自分、合言葉の部屋なら二人の持っている店。挑戦状は通常の四店だけを回る。
export function nextSeries(series, pickIndex, shopIds = RIVALS.map(shop => shop.id)) {
  const { wins, shops, rounds } = series;
  if (series.draw) return { wins, shops, rounds };
  const restart = seriesWinner(series) !== null;
  const used = restart ? shops.slice(-1) : shops;
  const choices = shopIds.filter(id => !used.includes(id));
  const id = choices[pickIndex(choices.length)];
  return restart ? startingSeries(id) : { wins, shops: [...shops, id], rounds };
}

// 同じ挑戦状なら発行した店から順に回る。再挑戦も同じ三店・0勝から。
export function nextGhostSeries(series) {
  const first = series.shops[0];
  if (seriesWinner(series) !== null) return startingSeries(first);
  // 既に訪れた店を候補から外すので、末尾に来るまでは同じ位置に次の店がある。
  const index = RIVALS.findIndex(r => r.id === first);
  // くじの店で発行された挑戦状は、二戦目から通常の四店を先頭順に回る。
  return nextSeries(series, n => index >= 0 && index < n ? index : 0);
}
