// 訪問数・好感度から未読の紹介を補完しない。友人にも開く任意施設。
// 上映は第2章が定番4本＋新作2本、第4章（準備期間）・第5章は新作3本（必ずサメ1本）。第1章は未解放、第3章は地元に帰れないので出さない。
// 第4章はドバイ出発前の準備期間だけ。第5章は新作3本に、これまでの作品をローテーションで加える。
export const CINEMA_INTRO = "samechan_cinema_introduction";
export const CINEMA_SELECT = "cinema_select";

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

// 1本の作品。screen は紙芝居の場面の作品ID（core/scene-art.js の CINEMA_FILMS）、screenings は上映の台本。
// 同じ作品を選ぶたびに次の上映へ進み、最後まで観たら最初に戻る（定番4本は再訪で別の場面・感想を読む）。
const film = (id, title, chapter, genre, label, screen, screenings, poster) => Object.freeze({
  id, title, chapter, genre, label, screen, poster,
  screenings: Object.freeze(screenings), scene: screenings[0],
  seenFlag: `_cinema_seen_${id}`, countFlag: `_cinema_count_${id}`,
});

// 第2章は定番4本（サメ・宇宙SF・着ぐるみ怪獣・白黒探偵。2026-12-02 BGU18）に、新作2本を足す。
// 「空飛ぶホホジロ」は定番のサメ映画（港を飛ぶサメを灯台の光で沖へ誘う）と同じ作品なので1本にまとめた。
export const CINEMA_FILMS = Object.freeze({
  ch2_shark: film("ch2_shark", "空飛ぶホホジロ", 2, "shark", "サメ映画", "shark",
    ["cinema_first_screening", "cinema_handmade_shark", "cinema_sound_before_shadow"], "poster_ch2_shark_B"),
  ch2_space: film("ch2_space", "嵐の星の通信機", 2, "space", "宇宙SF", "space",
    ["cinema_cardboard_planet", "cinema_space_radio", "cinema_endroll_applause"], "poster_ch2_space"),
  ch2_monster: film("ch2_monster", "海へ帰った怪獣", 2, "monster", "着ぐるみ怪獣", "monster",
    ["cinema_rubber_monster", "cinema_monster_footprints", "cinema_handpainted_sign"], "poster_ch2_monster"),
  ch2_detective: film("ch2_detective", "鍵と沈黙", 2, "detective", "白黒探偵", "detective",
    ["cinema_detective_shadow", "cinema_detective_silence", "cinema_last_row"], "poster_ch2_detective"),
  ch2_kungfu: film("ch2_kungfu", "爆発拳の出前", 2, "kungfu", "カンフー", "kungfu", ["cinema_ch2_kungfu"], "poster_ch2_kungfu_A"),
  ch2_mascot: film("ch2_mascot", "かよわき看板娘", 2, "character", "人情もの", "mascot", ["cinema_ch2_mascot"], "poster_ch2_mascot_A"),
  ch4_shark: film("ch4_shark", "砂漠のサンドシャーク", 4, "shark", "サメ映画", "sandshark", ["cinema_ch4_shark"], "poster_ch4_shark_C"),
  ch4_zombie: film("ch4_zombie", "自販機ゾンビ", 4, "zombie", "ゾンビ", "zombie", ["cinema_ch4_zombie"], "poster_ch4_zombie_A"),
  ch4_shisha: film("ch4_shisha", "逆流するホース", 4, "shisha", "シーシャ", "hose", ["cinema_ch4_shisha"], "poster_ch4_shisha_C"),
  ch5_shark: film("ch5_shark", "温泉ザメ大騒動", 5, "shark", "サメ映画", "onsen", ["cinema_ch5_shark"], "poster_ch5_shark_B"),
  ch5_monster: film("ch5_monster", "巨大ナマズ対市役所", 5, "monster", "怪獣", "catfish", ["cinema_ch5_monster"], "poster_ch5_monster_A"),
  ch5_champ: film("ch5_champ", "煙のチャンピオン", 5, "character", "格闘", "champ", ["cinema_ch5_champ"], "poster_ch5_champ_C"),
});

/** index.html から見たポスターの場所。新作9本はオーナーがA/B/Cから選んだ1枚（2026-12-02）。題名とコピーは絵に描いてある。 */
export const cinemaPosterUrl = id => CINEMA_FILMS[id] ? `img/cinema-posters/${CINEMA_FILMS[id].poster}.webp` : null;
/** 見たことのある作品か。上映を選んで精算したときに cinema.js が seenFlag を立てる（セーブに残る）。 */
export const cinemaFilmSeen = (game, item) => !!item && game?.flags?.[item.seenFlag] === true;
/** 上映回数がない旧セーブでは、従来どおり最初の上映から巡回する。 */
export function cinemaScreeningCount(game, item) {
  const count = Number(game?.flags?.[item.countFlag]);
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}
/** 次に流す上映。作品ごとの回数（countFlag）で順に回す。 */
export const cinemaNextScreening = (game, item) =>
  item.screenings[cinemaScreeningCount(game, item) % item.screenings.length];

export const CINEMA_FILM_LIST = Object.freeze(Object.values(CINEMA_FILMS));
/** 上映の台本ID → 作品。 */
export const cinemaFilmByScene = Object.freeze(Object.fromEntries(
  CINEMA_FILM_LIST.flatMap(item => item.screenings.map(id => [id, item]))));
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
      { type: "screen", scene: "off" }, // 選ぶ間のスクリーンは暗いまま。上映の台本の最初の screen 行で映り始める
      { speaker: "", face: "", text: "電球の灯る看板をくぐり、小さな上映室の赤い席に座った" },
      { speaker: "", face: "", text: "窓口の手書きの札に、今期の上映が並んでいる" },
      { speaker: "hajime", face: "normal", text: "（どれを見る？）" },
      // ポスターを横に送って選ぶ（engine.js の layout "posters"）。見た作品も、もう一度選べる。
      { type: "choice", id: "cinema_pick", layout: "posters", choices: films.map(item => ({
        text: item.title, next: item.id, poster: cinemaPosterUrl(item.id), poster_id: item.id,
        seen: cinemaFilmSeen(game, item),
      })) },
    ],
    branches: Object.fromEntries(films.map(item => [item.id, [{ type: "jump", next_id: cinemaNextScreening(game, item) }]])),
  };
}

export const CINEMA = Object.freeze({
  id: "rojiura_cinema", kind: "spot", region: "widehanga",
  label: "路地裏シネマ", area: "柚ヶ谷の商店街裏",
  x: 30, y: 84, theme: "stadium", glyph: "映",
  cost: 1000, stamina: -8, stat: "insight",
  bg: "bg_rojiura_cinema", preview: "bg_rojiura_cinema",
  desc: "サメ映画が定番の小さな名画座。映画を観ると経験値を多く得られる。1,000円・体力を使う・1行動。",
});
