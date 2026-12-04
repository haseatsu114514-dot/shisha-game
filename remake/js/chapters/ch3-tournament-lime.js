// 第3章・全国大会の日に、地元から届くLIME（#4688 案C）。第2章の ch2-lime.js の応援・祝福と同じ考え方。
// 大会の朝は恋人の応援（lover-entry.js の readTournamentCheers）と同じ画面に並べ、優勝の後は結果の場面の直後に読む。
import { DB } from "../core/data.js";
import { state } from "../core/state.js";
import { hasContact } from "../daily/spots.js";
import { visitingTokyo } from "../core/tokyo-visits.js";

const unseen = (m, game) => !(game.inbox || []).some(item => (item.originId || item.id) === m.id) && !(game.limeRead || []).includes(m.id);
// 地元の店から見ている相手だけ。東京へ会いに来ている恋人は会場の街にいるので、店の中継の文面を送らない。
const fromHome = (m, game) => hasContact(m.sender) && !visitingTokyo(game, m.sender);

/** 大会の朝。恋人には恋人の朝の応援（配信で見る文面）が届くので、同じ相手から重ねて送らない。 */
export function chapterThreeCheers(game = state) {
  return DB.lime.filter(m => m.chapter === 3 && m.trigger_condition === "tournament_day" && unseen(m, game)
    && fromHome(m, game) && !(game.lovers || []).includes(m.sender));
}

/** 優勝の後。連絡先を交換した地元の相手から（恋人も含む）。 */
export function chapterThreeCongratulations(game = state) {
  return DB.lime.filter(m => m.chapter === 3 && m.trigger_condition === "ch3_victory" && unseen(m, game) && fromHome(m, game));
}
