// 通算日・大会の締切は既存の時計のまま。章間の時間経過だけを暦に反映する。
// 章ごとの DAY 1（遠征は到着日）。第3章の全国大会 7/8 からドバイ着まで六週間。
// 月末は固定の暦で繰り上げ、曜日は店の定休日（spot-hours.js）と同じ通算日で読む。
import { chapterDay, departurePrep } from "../core/chapter-clock.js";
import { inDryRegion, rainyFor } from "./weather.js";

const STARTS = [null, [5, 20], [6, 8], [6, 25], [8, 19], [11, 20]];
const SEASONS = {
  spring: { name: "春", wish: "fruit", popular: "フルーティ" },
  summer: { name: "夏", wish: "fresh", popular: "ミント・さっぱり系" },
  autumn: { name: "秋", wish: "deep", popular: "リラックス" },
  winter: { name: "冬", wish: "sweet", popular: "スイーツ系" },
};

export function storyDate(game, day = game.day) {
  const [month, start] = STARTS[game.chapter] || STARTS[1];
  const offset = chapterDay(game) - 1 - (departurePrep(game)?.days || 0) + (day - game.day);
  const date = new Date(Date.UTC(2026, month - 1, start + offset));
  const m = date.getUTCMonth() + 1, d = date.getUTCDate();
  const season = m < 3 || m === 12 ? "winter" : m < 6 ? "spring" : m < 9 ? "summer" : "autumn";
  return { month: m, day: d, weekday: day % 7, label: `${m}月${d}日`, season, ...SEASONS[season] };
}

// 店番用の外気温。国内とドバイの月ごとの目安に日差と雨を加える。
// 店番中に昼から夜になっても仕込み時間は固定。作業台や対戦の温度には使わない。
const JAPAN_C = [6, 8, 12, 17, 22, 26, 30, 32, 27, 21, 14, 8];
const DUBAI_C = [23, 25, 28, 32, 36, 39, 41, 42, 39, 35, 30, 25];

export function shopClimate(game) {
  const date = storyDate(game);
  const monthly = inDryRegion(game) ? DUBAI_C : JAPAN_C;
  const hash = Math.imul((game.weatherSeed || 0) + game.day * 3571, 2654435761) >>> 0;
  const temperature = monthly[date.month - 1] + hash % 7 - 3 - (rainyFor(game) ? 3 : 0);
  const prepSeconds = temperature <= 10 ? 1 : temperature >= 28 ? -1 : 0;
  return { ...date, temperature, prepSeconds };
}
