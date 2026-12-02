// 訪問数・好感度から未読の紹介を補完しない。友人にも開く任意施設。
// 上映は章ごとに3本（必ずサメ1本＋他2本）。第1章は未解放、第3章は地元に帰れないので出さない。
// 第4章はドバイ出発前の準備期間だけ。第5章は新作3本に、これまでの作品をローテーションで加える。
export const CINEMA_INTRO = "samechan_cinema_introduction";
export const CINEMA_SELECT = "cinema_select";
export const CINEMA_LOBBY_BG = "bg_rojiura_cinema_lobby";

export const cinemaDiscovered = game => !!game && cinemaChapterOpen(game)
  && game.flags?._samechan_cinema_introduced === true;
export const cinemaIntroductionDue = game => !!game && cinemaChapterOpen(game)
  && game.phase === "daily" && !!game.met?.samechan
  && game.flags?._samechan_quiet_seat_done === true && !cinemaDiscovered(game);

/** 路地裏シネマの地図を出してよいか（発見前のピン出しも含む）。 */
export function cinemaChapterOpen(game) {
  if (!game) return false;
  if (game.chapter === 2 || game.chapter === 5) return true;
  if (game.chapter === 4) {
    const prep = game.flags?._ch4_prep;
    return !!(prep && !prep.departed && Number.isInteger(prep.startDay) && prep.startDay > 0
      && Number.isInteger(prep.days) && prep.days > 0);
  }
  return false;
}

const film = (id, title, chapter, genre, label, shots) => Object.freeze({
  id, title, chapter, genre, label, scene: `cinema_${id}`, shots: Object.freeze(shots),
  seenFlag: `_cinema_seen_${id}`,
});

// 画面差し替え用の背景ID。同じ客席アングルで、スクリーンの絵だけが変わる。
export const CINEMA_FILMS = Object.freeze({
  ch2_shark: film("ch2_shark", "空飛ぶホホジロ", 2, "shark", "サメ映画",
    ["bg_rojiura_cinema", "bg_rojiura_cinema_ch2_shark_2", "bg_rojiura_cinema_ch2_shark_3"]),
  ch2_kungfu: film("ch2_kungfu", "爆発拳の出前", 2, "kungfu", "カンフー",
    ["bg_rojiura_cinema_ch2_kungfu_1", "bg_rojiura_cinema_ch2_kungfu_2", "bg_rojiura_cinema_ch2_kungfu_3"]),
  ch2_mascot: film("ch2_mascot", "かよわき看板娘", 2, "character", "人情もの",
    ["bg_rojiura_cinema_ch2_mascot_1", "bg_rojiura_cinema_ch2_mascot_2", "bg_rojiura_cinema_ch2_mascot_3"]),
  ch4_shark: film("ch4_shark", "砂漠のサンドシャーク", 4, "shark", "サメ映画",
    ["bg_rojiura_cinema_ch4_shark_1", "bg_rojiura_cinema_ch4_shark_2", "bg_rojiura_cinema_ch4_shark_3"]),
  ch4_zombie: film("ch4_zombie", "自販機ゾンビ", 4, "zombie", "ゾンビ",
    ["bg_rojiura_cinema_ch4_zombie_1", "bg_rojiura_cinema_ch4_zombie_2", "bg_rojiura_cinema_ch4_zombie_3"]),
  ch4_shisha: film("ch4_shisha", "逆流するホース", 4, "shisha", "シーシャ",
    ["bg_rojiura_cinema_ch4_shisha_1", "bg_rojiura_cinema_ch4_shisha_2", "bg_rojiura_cinema_ch4_shisha_3"]),
  ch5_shark: film("ch5_shark", "温泉ザメ大騒動", 5, "shark", "サメ映画",
    ["bg_rojiura_cinema_ch5_shark_1", "bg_rojiura_cinema_ch5_shark_2", "bg_rojiura_cinema_ch5_shark_3"]),
  ch5_monster: film("ch5_monster", "巨大ナマズ対市役所", 5, "monster", "怪獣",
    ["bg_rojiura_cinema_ch5_monster_1", "bg_rojiura_cinema_ch5_monster_2", "bg_rojiura_cinema_ch5_monster_3"]),
  ch5_champ: film("ch5_champ", "煙のチャンピオン", 5, "character", "格闘",
    ["bg_rojiura_cinema_ch5_champ_1", "bg_rojiura_cinema_ch5_champ_2", "bg_rojiura_cinema_ch5_champ_3"]),
});

// 選択画面のポスター。9本ともオーナーがA/B/Cから選んだ1枚（2026-12-02）。題名とコピーは絵に描いてある。
export const CINEMA_POSTER_PICKS = Object.freeze({
  ch2_shark: "B", ch2_kungfu: "A", ch2_mascot: "A",
  ch4_shark: "C", ch4_zombie: "A", ch4_shisha: "C",
  ch5_shark: "B", ch5_monster: "A", ch5_champ: "C",
});
/** index.html から見たポスターの場所。 */
export const cinemaPosterUrl = id => CINEMA_POSTER_PICKS[id]
  ? `img/cinema-posters/poster_${id}_${CINEMA_POSTER_PICKS[id]}.webp` : null;
/** 見たことのある作品か。上映を選んで精算したときに cinema.js が seenFlag を立てる（セーブに残る）。 */
export const cinemaFilmSeen = (game, item) => !!item && game?.flags?.[item.seenFlag] === true;

export const CINEMA_FILM_LIST = Object.freeze(Object.values(CINEMA_FILMS));
export const cinemaFilmByScene = Object.freeze(Object.fromEntries(
  CINEMA_FILM_LIST.map(item => [item.scene, item])));
export const cinemaFilmsForChapter = chapter => CINEMA_FILM_LIST.filter(item => item.chapter === chapter);

/** 今期の上映案内。第5章は新作3本のあとに、第2・第4章の作品を続ける。 */
export function cinemaLineup(game) {
  if (!cinemaChapterOpen(game)) return [];
  if (game.chapter === 5) {
    return Object.freeze([
      ...cinemaFilmsForChapter(5),
      ...cinemaFilmsForChapter(2),
      ...cinemaFilmsForChapter(4),
    ]);
  }
  return Object.freeze(cinemaFilmsForChapter(game.chapter));
}

export function buildCinemaSelectDialogue(game) {
  const films = cinemaLineup(game);
  return {
    dialogue_id: CINEMA_SELECT,
    metadata: { min_chapter: 2 },
    lines: [
      { speaker: "", face: "", text: "電球の灯る看板をくぐり、小さな上映室の赤い席に座った" },
      { speaker: "", face: "", text: "窓口の手書きの札に、今期の上映が並んでいる" },
      { speaker: "hajime", face: "normal", text: "（どれを見る？）" },
      // ポスターを横に送って選ぶ（engine.js の layout "posters"）。見た作品も、もう一度選べる。
      { type: "choice", id: "cinema_pick", layout: "posters", choices: films.map(item => ({
        text: item.title, next: item.id, poster: cinemaPosterUrl(item.id), poster_id: item.id,
        seen: cinemaFilmSeen(game, item),
      })) },
    ],
    branches: Object.fromEntries(films.map(item => [item.id, [{ type: "jump", next_id: item.scene }]])),
  };
}

export const CINEMA = Object.freeze({
  id: "rojiura_cinema", kind: "spot", region: "home",
  label: "路地裏シネマ", area: "商店街の路地裏",
  x: 47, y: 19, theme: "stadium", glyph: "映",
  cost: 1000, stamina: -8, stat: "insight",
  bg: "bg_rojiura_cinema", preview: "bg_rojiura_cinema",
  lobby: CINEMA_LOBBY_BG,
  desc: "今期のB級映画を三本かけてくれる小さな名画座。サメ映画も定番。1,000円・体力を使う・1行動。",
});
