// 第4章（ドバイ）の進行。読了した場面と章内日だけを確定する純粋関数（UIは ch4.js）。
// flags._ch4.day はドバイ到着日を 1 とする章内カウンター。通算の value.day は同じ幅だけ進める。
//
// 日数表（骨格。Q11「訪問ごとの日数消費」が決まったら、日が進む呼び出し箇所だけが変わる）:
//   DAY1 到着日   : プロローグ4場面 → 自由行動（スーク・FESTA・カフェ）→ 宿で終える
//   DAY2〜3       : 自由行動。宿で終える（stranger_second は first を読んだ日 +2日以降に解放）
//   DAY4 前夜     : 自由行動 → 宿で終える = 前夜シーケンス（別便の応援の到着 →（任意）到着した恋人・ましろと夕方 →
//                   未読の必須場面を story_routes 順に強制消化）
//   DAY5 大会当日 : tournament_start → 勝敗 →（勝ち）final → 後日談の本線 → 完了
// マップ訪問では日は進まない。進むのは endChapterFourDay（宿でその日を終える）と前夜の終了だけ。

import { MAX_MONEY } from "../core/rules.js";
import { DEPARTURE_PREP_DAYS } from "../core/chapter-clock.js";
import { captureChapterStart } from "../core/chapter-save.js";
import { resetChapterFourCraft } from "./ch4-tournament-state.js";
import { OVERSEAS_HEROINES, overseasCompanion, overseasGuests } from "../core/overseas-companion.js";
import { STORY_BGM } from "../core/story-audio.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { TOKYO_RESIDENT_IDS } from "./ch3-story-wiring.js";

// 新規優勝のみ: 第1章50,000円／第2章100,000円／第3章150,000円／第4章300,000円／第5章は賞金なし。
export const CH4_PRIZE = 300000;

// ---- 背景の対応表（1か所に集約）----------------------------------------------------
// 第4章の場所と場面の背景対応。
export const CH4_PLACE_BG = Object.freeze({
  mosque: "bg_dubai_map_dusk", // 内省の現行代替背景を維持（#1788 の画像選別は別作業）
  map: "bg_dubai_map",            // クリークと橋のある夕景を、同じ構図のまま昼の光にした版
  mapDusk: "bg_dubai_map_dusk",   // クリークと橋を見下ろす夕景。夜の行動枠と旧行程の前夜日に使う
  souq: "bg_dubai_souq_day",
  festa: "bg_dubai_festa",
  center_cafe: "bg_dubai_cafe_day",
  alley_cafe: "bg_dubai_alley_cafe_night",
  inn: "bg_dubai_inn_day",
  venue: TOURNAMENT_VENUE_BG[4],
  shop: "bg_fookah_dubai",          // Dr.fookah ドバイ店（NF03）
});

export const CH4_SCENE_BG = Object.freeze({
  ch4_sumi_training: "bg_tonari_inside",          // 仮置き bg（#1177 でドバイ素材に差し替え）
  ch4_strategy: "bg_tonari_inside",               // 仮置き bg（#1177 でドバイ素材に差し替え）
  ch4_opening: "bg_dubai_airport_day",
  ch4_arrival_inn: "bg_dubai_inn_day",
  ch4_dubai_souq: "bg_dubai_souq_day",
  ch4_dubai_souq_revisit: "bg_dubai_souq_day",
  ch4_stranger_first: "bg_dubai_souq_day",
  ch4_stranger_first_forced_in: "bg_dubai_souq_day",
  ch4_festa: "bg_dubai_festa",
  ch4_festa_revisit: "bg_dubai_festa",
  ch4_dubai_cafe: "bg_dubai_cafe_day",
  ch4_dubai_cafe_revisit: "bg_dubai_cafe_day",
  ch4_stranger_second: "bg_dubai_alley_cafe_night",
  ch4_alley_cafe_quiet: "bg_dubai_alley_cafe_night",
  ch4_inn_tool_care: "bg_dubai_inn_night",
  ch4_wang_reception_forced_in: "bg_dubai_inn_night",
  ch4_wang_reception: "bg_dubai_grand_smoke_stage",
  ch4_stranger_third: "bg_dubai_alley_cafe_night",
  ch4_tournament_start: TOURNAMENT_VENUE_BG[4],
  ch4_final: TOURNAMENT_VENUE_BG[4],
  ch4_defeat: TOURNAMENT_VENUE_BG[4],
  ch4_result: TOURNAMENT_VENUE_BG[4],
  ch4_sensu_old_rival: TOURNAMENT_VENUE_BG[4],
  ch4_ending: "bg_dubai_sheikh_residence",
  ch4_sumi_return: "bg_tonari_inside_night",      // 帰国後のtonari。仮置き bg（#1177 でドバイ素材に差し替え）
  ch4_two_tables: "bg_tonari_inside_night",       // 仮置き bg（#1177 でドバイ素材に差し替え）
  // 別便の応援の到着（前夜祭の日）。宿のロビーで迎える。
  ch4_tsumugi_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_minto_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_rio_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_ageha_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_mashiro_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_samechan_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_hiyori_dubai_girlfriend: "bg_dubai_inn_day",
  ch4_mashiro_dubai_friend: "bg_dubai_inn_day",
  ch4_tsumugi_dubai_friend: "bg_dubai_inn_day",
  ch4_minto_dubai_friend: "bg_dubai_inn_day",
  ch4_rio_dubai_friend: "bg_dubai_inn_day",
  ch4_ageha_dubai_friend: "bg_dubai_inn_day",
  ch4_samechan_dubai_friend: "bg_dubai_inn_day",
  ch4_hiyori_dubai_friend: "bg_dubai_inn_day",
  ch4_adam_dubai: "bg_dubai_inn_day",
  ch4_kumicho_dubai: "bg_dubai_inn_day",
  ch4_kuraudo_dubai: "bg_dubai_inn_day",
  ch4_ayatori_dubai: "bg_dubai_inn_day",
  ch4_steve_dubai: "bg_dubai_inn_day",
  ch4_volk_dubai: "bg_dubai_inn_day",
  // 到着の後の夕方（任意・IR18・#3097）。宿のロビー・食堂で過ごす。
  ch4_tsumugi_dubai_evening: "bg_dubai_inn_night",
  ch4_minto_dubai_evening: "bg_dubai_inn_night",
  ch4_rio_dubai_evening: "bg_dubai_inn_night",
  ch4_ageha_dubai_evening: "bg_dubai_inn_night",
  ch4_mashiro_dubai_evening: "bg_dubai_inn_night",
  ch4_samechan_dubai_evening: "bg_dubai_inn_night",
  ch4_hiyori_dubai_evening: "bg_dubai_inn_night",
  ch4_mashiro_dubai_friend_evening: "bg_dubai_inn_night",
  ...Object.fromEntries(["tsumugi", "minto", "rio", "ageha", "samechan", "hiyori"].map(id => [`ch4_${id}_dubai_friend_evening`, "bg_dubai_inn_night"])),
  // 大会当日の朝（4-4・SPC28・ch4-morning.js が組み立てる）。宿のロビー
  ch4_tournament_morning: "bg_dubai_inn_day",
  ch4_lovers_eve: "bg_dubai_inn_day",
  // ドバイの本筋の夜（SPC27・下の CH4_STORY_NIGHTS と同じ）
  ch4_story_briefing: "bg_dubai_grand_smoke_stage",
  ch4_story_venue: TOURNAMENT_VENUE_BG[4],
  ch4_story_market: "bg_dubai_souq_day",
  ch4_story_sumi_call: "bg_dubai_inn_night",
  ch4_story_night_seats: "bg_dubai_street_night",
  ch4_story_press: "bg_dubai_grand_smoke_stage",
  ch4_story_yosegaki: "bg_dubai_inn_night",
  ch4_story_bench: "bg_dubai_street_night",
});

// ---- BGM の対応表（差し替えは remake/js/core/story-audio.js の STORY_BGM）--------------
// ドバイの既定は仮の街の曲。日本の4場面は店の曲のまま。専用曲が届いたら STORY_BGM だけ直す。
export const CH4_DEFAULT_BGM = STORY_BGM.dubai;
export const CH4_SCENE_BGM = Object.freeze({
  ch4_sumi_training: STORY_BGM.shopHome,
  ch4_strategy: STORY_BGM.shopHome,
  ch4_sumi_return: STORY_BGM.shopHome,
  ch4_two_tables: STORY_BGM.shopHome,
  ch4_tournament_start: STORY_BGM.worldStage,
  ch4_wang_reception: STORY_BGM.worldStage,
  ch4_festa: STORY_BGM.worldStage,
  ch4_final: STORY_BGM.tournamentCraft,
  ch4_defeat: STORY_BGM.aftermath,
  ch4_result: STORY_BGM.judging,
  ch4_sensu_old_rival: STORY_BGM.aftermath,
  ch4_ending: STORY_BGM.aftermath,
});

// ---- 日数・解放条件 -----------------------------------------------------------------
export const CH4_EVE_DAY = 4;
export const CH4_TOURNAMENT_DAY = 5;
// ドバイも日常ループで遊ぶ行程（版2・VOL04・2026-11-02 オーナー「3も4も14日」）。DAY1〜12は日常（昼夜1行動ずつ。
// chapters/ch4-dubai-daily.js）、DAY13は前夜祭と前夜（今までの「前夜」の流れ）、DAY14が世界大会。
export const DUBAI_DEADLINES = Object.freeze({ festa: 6, first: 8, second: 11 });
export const NARU_TALK_DEADLINES = Object.freeze([2, 4, 10]);
export const CH4_DAILY_EVE_DAY = 13;
export const CH4_DAILY_TOURNAMENT_DAY = 14;
export const chapterFourDaily = value => value?.chapter === 4 && value.flags?._ch4?.routeVersion === 2;
/** その保存の行程での前夜・大会の日（ドバイDAY）。 */
export const chapterFourEveDay = value => chapterFourDaily(value) ? CH4_DAILY_EVE_DAY : CH4_EVE_DAY;
export const chapterFourTournamentDay = value => chapterFourDaily(value) ? CH4_DAILY_TOURNAMENT_DAY : CH4_TOURNAMENT_DAY;
// 仮置き（DRAFT §4）: stranger_second は stranger_first を読んだ日 +2日以降に解放。
export const CH4_SECOND_GAP_DAYS = 2;

// ---- 場面表 -------------------------------------------------------------------------
// プロローグ。並びは data/story_routes.json の before_eve 先頭（出発前2場面→到着）＋宿。
// 出発前2場面は、出発前の準備3日（VOL02・Q2の更新）の1日目の昼と夜に読む（chapters/ch4-prep.js）。
export const CH4_PROLOGUE = Object.freeze([
  { id: "ch4_sumi_training", label: "出発前のtonari", location: "tonari" },
  { id: "ch4_strategy", label: "持っていく配合", location: "tonari" },
  { id: "ch4_opening", label: "ドバイ到着", location: "空港" },
  { id: "ch4_arrival_inn", label: "宿へ", location: "宿" },
].map(scene => Object.freeze(scene)));
// 出発前の準備3日（VOL02）の中で読むプロローグの先頭2場面（準備1日目の昼の特訓・夜の持っていく配合）。
export const CH4_PREP_SCENES = Object.freeze(CH4_PROLOGUE.slice(0, 2).map(scene => scene.id));

// 前夜までの必須5場面（story_routes の順）。lead は強制発生用の繋ぎ場面。
// FESTA は太陽と会う場面。自由行動で寄らなかった時も、前夜に会場の出張ブースで読む（VOL05）。
// 太陽が審査員だと明かすのは大会当日の ch4_tournament_start。ここでは「大会で会おうぜ」とだけ言い、出場者だと思わせる（2026-11-07 オーナー指示）。
export const CH4_MANDATORY = Object.freeze([
  { id: "ch4_festa", lead: null },
  { id: "ch4_stranger_first", lead: "ch4_stranger_first_forced_in" },
  { id: "ch4_stranger_second", lead: null },
  { id: "ch4_wang_reception", lead: "ch4_wang_reception_forced_in" },
  { id: "ch4_stranger_third", lead: null },
].map(entry => Object.freeze(entry)));

// 勝ち側の本線。story_routes の on_win と同じく、結果 → 会長 → 屋敷 → 帰国 → 二卓の順に再生する。
export const CH4_RESOLUTION = Object.freeze([
  { id: "ch4_result", label: "結果発表", location: "大会会場" },
  { id: "ch4_sensu_old_rival", label: "審査席から", location: "大会会場" },
  { id: "ch4_ending", label: "大会のあと", location: "屋敷" },
  { id: "ch4_sumi_return", label: "帰国後", location: "tonari" },
  { id: "ch4_two_tables", label: "翌週の閉店後", location: "tonari" },
].map(scene => Object.freeze(scene)));

export const CH4_TOURNAMENT_SCENES = Object.freeze({
  start: "ch4_tournament_start", win: "ch4_final", loss: "ch4_defeat",
});

// 自由行動で再生する場面。到着した人と過ごす dubai_evening 系は、前夜祭の日の到着の後に読む
// （CH4_ARRIVAL_EVENING_SCENES・CH4_FRIEND_ARRIVAL_EVENING_SCENES）。
const FREE_SCENES = Object.freeze({
  souq: "ch4_dubai_souq", souqRevisit: "ch4_dubai_souq_revisit",
  festa: "ch4_festa", festaRevisit: "ch4_festa_revisit",
  cafe: "ch4_dubai_cafe", cafeRevisit: "ch4_dubai_cafe_revisit",
  first: "ch4_stranger_first", second: "ch4_stranger_second", alleyQuiet: "ch4_alley_cafe_quiet",
  toolCare: "ch4_inn_tool_care",
});
export const CH4_FREE_SCENE_IDS = Object.freeze(Object.values(FREE_SCENES));

// 到着した恋人と過ごす夕方の場面（IR18）。その人の到着場面を読んだ後、前夜祭が始まる前に任意で一度だけ読める
// （ch4.js の renderEve で前夜の最初のカードに出す）。同行者には到着場面が無いので出ない。
// 2026-11-12 オーナー決定（#3097）でサメちゃん・ひより以外の5人と、恋人でないましろ（友人版の到着の後）へ広げた。
// 台本はサメちゃん・ひよりが ch4_main.json、ほかは ch4_arrival_daily.json。並びは OVERSEAS_HEROINES。
export const CH4_ARRIVAL_EVENING_SCENES = Object.freeze({
  tsumugi: "ch4_tsumugi_dubai_evening", minto: "ch4_minto_dubai_evening", rio: "ch4_rio_dubai_evening",
  ageha: "ch4_ageha_dubai_evening", mashiro: "ch4_mashiro_dubai_evening",
  samechan: "ch4_samechan_dubai_evening", hiyori: "ch4_hiyori_dubai_evening",
});
// 恋人でない人の夕方（友人版の到着の後）。ましろ（#3097）に、#3097 第3弾で残りの6人を足した（前夜祭へ出かける前の短い時間）。
export const CH4_FRIEND_ARRIVAL_EVENING_SCENES = Object.freeze({
  tsumugi: "ch4_tsumugi_dubai_friend_evening", minto: "ch4_minto_dubai_friend_evening", rio: "ch4_rio_dubai_friend_evening",
  ageha: "ch4_ageha_dubai_friend_evening", mashiro: "ch4_mashiro_dubai_friend_evening",
  samechan: "ch4_samechan_dubai_friend_evening", hiyori: "ch4_hiyori_dubai_friend_evening",
});
const CH4_MAIN_EVENING_SCENES = Object.freeze([CH4_ARRIVAL_EVENING_SCENES.samechan, CH4_ARRIVAL_EVENING_SCENES.hiyori]);

// 台本の読み込み対象（ch4.js が FILES に使う）。
export const CH4_SCENE_FILES = Object.freeze({
  ch4_main: Object.freeze([
    ...CH4_PROLOGUE.map(scene => scene.id),
    ...CH4_MAIN_EVENING_SCENES,
    ...CH4_FREE_SCENE_IDS.filter(id => id !== "ch4_dubai_souq" && id !== "ch4_dubai_cafe"),
    ...CH4_MANDATORY.flatMap(entry => [entry.lead, entry.id]).filter(Boolean),
    ...Object.values(CH4_TOURNAMENT_SCENES),
    ...CH4_RESOLUTION.map(scene => scene.id),
  ].filter((id, index, all) => all.indexOf(id) === index)),
  ch4_spots: Object.freeze(["ch4_dubai_souq", "ch4_dubai_cafe"]),
  ch4_arrival_daily: Object.freeze([...Object.values(CH4_ARRIVAL_EVENING_SCENES), ...Object.values(CH4_FRIEND_ARRIVAL_EVENING_SCENES)]
    .filter(id => !CH4_MAIN_EVENING_SCENES.includes(id))),
});

// ヒロイン来訪の台本。前夜祭の日、別便の応援の到着だけ ch4.js の renderEve で再生する（chapterFourArrivalsDue）。
export const CH4_VISITOR_SCENE_FILES = Object.freeze({
  ch4_mashiro_dubai: Object.freeze(["ch4_mashiro_dubai_friend", "ch4_mashiro_dubai_girlfriend"]),
  ch4_visitors: Object.freeze(["ch4_samechan_dubai_girlfriend", "ch4_hiyori_dubai_girlfriend",
    "ch4_samechan_dubai_friend", "ch4_hiyori_dubai_friend"]),
  ch4_tsumugi_dubai: Object.freeze(["ch4_tsumugi_dubai_girlfriend", "ch4_tsumugi_dubai_friend"]),
  ch4_minto_dubai: Object.freeze(["ch4_minto_dubai_girlfriend", "ch4_minto_dubai_friend"]),
  ch4_rio_dubai: Object.freeze(["ch4_rio_dubai_girlfriend", "ch4_rio_dubai_friend"]),
  ch4_ageha_dubai: Object.freeze(["ch4_ageha_dubai_girlfriend", "ch4_ageha_dubai_friend"]),
  ch4_guests_dubai: Object.freeze(["ch4_adam_dubai", "ch4_kumicho_dubai", "ch4_kuraudo_dubai", "ch4_ayatori_dubai", "ch4_steve_dubai", "ch4_volk_dubai"]),
});

// 別便の応援の到着場面。恋人は data/story_routes.json の romance[id].arrival と同じ（ch4_progress.mjs が一致を確認）。
// 恋人でない人は友人版: 第3章クリアで来るましろ、いつも来るつむぎ、友人ルートの締めくくり（♥5）を済ませた友人（SPC17）。
// 同行者は同じ便なので到着場面を持たない。友人版の夕方はましろだけ（ほかの友人は到着のみ）。
export const CH4_ARRIVAL_SCENES = Object.freeze({
  tsumugi: "ch4_tsumugi_dubai_girlfriend", minto: "ch4_minto_dubai_girlfriend", rio: "ch4_rio_dubai_girlfriend",
  ageha: "ch4_ageha_dubai_girlfriend", mashiro: "ch4_mashiro_dubai_girlfriend",
  samechan: "ch4_samechan_dubai_girlfriend", hiyori: "ch4_hiyori_dubai_girlfriend",
});
export const CH4_FRIEND_ARRIVAL_SCENES = Object.freeze({
  tsumugi: "ch4_tsumugi_dubai_friend", minto: "ch4_minto_dubai_friend", rio: "ch4_rio_dubai_friend",
  ageha: "ch4_ageha_dubai_friend", mashiro: "ch4_mashiro_dubai_friend",
  samechan: "ch4_samechan_dubai_friend", hiyori: "ch4_hiyori_dubai_friend",
});
// ♥5の男の友人の到着（SPC21）。友人だけなので一人一本。ヒロインの到着の後に OVERSEAS_GUESTS の順で読む。夕方は無い（砂浜は男の枠・SPC24）。
export const CH4_GUEST_ARRIVAL_SCENES = Object.freeze({
  adam: "ch4_adam_dubai", kumicho: "ch4_kumicho_dubai", kuraudo: "ch4_kuraudo_dubai", ayatori: "ch4_ayatori_dubai",
  steve: "ch4_steve_dubai", volk: "ch4_volk_dubai",
});
// ドバイの本筋の夜（2026-11-15 オーナー「本筋の補充」・SPC27）。day 以降の夜に、前のものを読んでから一つずつ
// （ch4-dubai-daily.js の夜。期限の出会いや店の手伝いがある夜は次の夜へ送る）。前夜（DAY13）に入ったら、未読でも足さない。
export const CH4_STORY_NIGHTS = Object.freeze([
  { id: "ch4_story_briefing", day: 1, label: "出場者説明会", beat: "夜。大会の運営に呼ばれて、会場の会議室へ──", bg: "bg_dubai_grand_smoke_stage" },
  { id: "ch4_story_venue", day: 3, label: "会場の下見", beat: "夜。本番の会場を、一度見ておくことにした──", bg: TOURNAMENT_VENUE_BG[4] },
  { id: "ch4_story_market", day: 5, label: "勝負の炭と葉", beat: "夕方。勝負に使う炭と葉を探しに、スークへ──", bg: "bg_dubai_souq_day" },
  { id: "ch4_story_sumi_call", day: 7, label: "時差の電話", beat: "夜。宿の部屋で、スマホが鳴った──", bg: "bg_dubai_inn_night" },
  // VOL21 第2弾: 通りのカフェの外席で、現地の客の休み方を見る。電話の後に置く（DAY12 の買い出し→電話の救済を崩さない）
  { id: "ch4_story_night_seats", day: 8, label: "夜に座る街", beat: "夜。この街の人が座る夜を、見に行った──", bg: "bg_dubai_street_night" },
  { id: "ch4_story_press", day: 9, label: "記者会見", beat: "夜。日本代表の記者会見に呼ばれた──", bg: "bg_dubai_grand_smoke_stage" },
  // RLS09（本編・大会を第1章の量に）: 地元の常連さんたちの色紙の写真
  { id: "ch4_story_yosegaki", day: 11, label: "地元からの色紙", beat: "夜。地元から、写真が一枚届いた──", bg: "bg_dubai_inn_night" },
  // VOL21 第2弾（第4章を第1章の量に）: 宿の夜番のおじさんに、現地の客として一台を作り直す。最後の自由な夜（DAY12）
  { id: "ch4_story_bench", day: 12, label: "宿の前のベンチ", beat: "夜。宿の前のベンチに、小さな火が見えた──", bg: "bg_dubai_street_night" },
].map(entry => Object.freeze(entry)));
export const CH4_STORY_FILES = Object.freeze({ ch4_dubai_story: Object.freeze(CH4_STORY_NIGHTS.map(entry => entry.id)) });
// 前夜祭（王煙楼の招待）が始まった印。ここから先は到着を足さない（ロビーの出迎えを前夜祭の後に回さない）。
export const CH4_FESTIVAL_STARTED = Object.freeze(["ch4_wang_reception_forced_in", "ch4_wang_reception"]);

const PARTS = Object.freeze(["prologue", "free", "eve", "tournament", "resolution", "cleared"]);
const STRATEGY_BRANCHES = Object.freeze(["sakura", "peach", "tea"]);

// ---- 章の入口 -----------------------------------------------------------------------
/** 第3章の後日談まで終えた保存だけ、ドバイの初日へ進める。 */
export function canAdvanceToChapterFour(value) {
  return !!value && value.chapter === 3 && value.phase === "cleared"
    && value.flags?._ch3_cleared === true;
}

/** 第3章→第4章の状態遷移はこの関数だけが行う。 */
export function advanceToChapterFour(value) {
  if (!canAdvanceToChapterFour(value)) return false;
  value.chapter = 4;
  value.day += 1;
  value.slot = 0;
  value.phase = "opening";
  value.statsAtChapterStart = { ...value.stats };
  // 出発前の3日を地元で過ごしてからドバイへ（VOL02・Q2の更新）。出発前のtonari2場面は準備1日目の昼と夜に読む
  // （chapters/ch4-prep.js）。ドバイDAY1は出発の朝。startDay は出発時に実際の日付で確定し直す。
  value.flags._ch4_prep = { startDay: value.day, days: DEPARTURE_PREP_DAYS, step: 0, departed: false };
  value.flags._ch2_region = "home";
  value.flags._ch4 = { startDay: value.day + DEPARTURE_PREP_DAYS, day: 1, stage: 0, part: "prologue", titleSeen: false,
    read: {}, firstDay: null, resolution: 0, attempts: 0, routeVersion: 2 };
  // シェイクの正体は ch4_tournament_start で明かされる（DRAFT §3）。それまで表示側は固有名を出さない。
  value.flags._ch4_sheikh_revealed = false;
  captureChapterStart(value);
  return true;
}

/** 出発前の準備期間（VOL02）がまだ終わっていないか。準備期間の無い旧保存は false。 */
export const chapterFourPrepPending = value => {
  const prep = value?.flags?._ch4_prep;
  return value?.chapter === 4 && !!prep && !prep.departed;
};

/**
 * 出発の朝（準備の最後の日の翌朝）にドバイDAY1を確定する。出発前のtonari2場面（特訓・持っていく配合）を
 * 読み終えている時だけ（プロローグの残りは到着・宿）。条件を満たさなければ false（何も変えない）。
 */
export function departChapterFour(value) {
  const prep = value?.flags?._ch4_prep;
  if (!chapterFourPrepPending(value) || !Number.isInteger(prep.startDay) || !Number.isInteger(prep.days)
    || value.day < prep.startDay + prep.days) return false;
  const progress = chapterFourProgress(value);
  if (progress.part !== "prologue" || progress.stage < CH4_PREP_SCENES.length) return false;
  prep.departed = true;
  progress.startDay = value.day;
  value.slot = 0;
  value.phase = "opening";
  value.flags._ch2_region = "home";
  return true;
}

/**
 * 出発の朝、発つ前に Lv1（付き合って初めてのデート）を読む恋人（#4440 §B #15・案A）。
 * ドバイ滞在中は節目を進めない（IR17）ので、Lv1 が未読のまま発つと、前夜デート（tournament_date_*）や
 * 同行の時間が「初めてのデート」より先になる（第3章の帰郷後に告白するあげはで起こる）。地元にいない東京在住は除く。
 * 台本の有無・絆Lvで実際に読めるかは、呼び出し側（ch4.js）が romance.js の判定で確かめる。保存は変えない。
 */
export const chapterFourFirstLoverMilestones = value => (value?.lovers || [])
  .filter(id => !TOKYO_RESIDENT_IDS.includes(id) && !(value.loverEventsSeen || []).includes(`lover_${id}_lv1`));

// 出発の朝に読む初デートを、朝の続きでなく回想と分かるようにする入り（#5259）。写真が出てくる相手（あげはの待ち受け）は
// 写真から、ほかは人物の記憶から入る。複数なら入りだけを替え、朝に戻る一文は最後の一度だけ。通常のデートでは挟まない。
const DEPARTURE_MEMORY = Object.freeze({
  ageha: { photo: true },
  rio: { memory: "初デートで夕飯を食べた日" },
  tsumugi: { memory: "初デートの帰り道を歩いた日" },
  minto: { memory: "初デートの帰り道を歩いた日" },
  hiyori: { memory: "初デートで斧を投げに行った日" },
  samechan: { memory: "初めての帰り道を歩いた日" },
});
/** 回想の入りの地の文。call ははじめの私的な呼び方、first はその朝の最初の回想か。 */
export function chapterFourDepartureMemoryLead(id, call, first) {
  const memory = DEPARTURE_MEMORY[id] || { memory: "初めて二人で出かけた日" };
  if (memory.photo) return [first ? "出発の朝。荷物を閉じる前に、スマホの写真を一枚開いた。" : "スマホの写真を、もう一枚開いた。",
    "初めて二人で出かけた日の、あの一枚だ。"];
  return [first ? `出発の朝、${call}と${memory.memory}のことを思い出した。` : `${call}と${memory.memory}のことも、思い出した。`];
}
/** 最後に読んだ回想のあと、出発の朝へ戻る一文。 */
export const chapterFourDepartureMemoryReturn = lastId => DEPARTURE_MEMORY[lastId]?.photo
  ? "画面を消すと、空港へ出る時間だった。" : "思い出から顔を上げると、空港へ出る時間だった。";

/** 保存の形と、part と日付の整合を確認する。不正な保存は throw（状態は変更しない）。 */
export function chapterFourProgress(value) {
  if (value?.chapter !== 4) throw new Error("第4章の保存ではありません");
  const progress = value.flags?._ch4;
  const integer = (number, min, max) => Number.isInteger(number) && number >= min && number <= max;
  const valid = !!progress && integer(progress.startDay, 1, Infinity)
    && (progress.routeVersion === undefined || progress.routeVersion === 2)
    && integer(progress.day, 1, chapterFourTournamentDay(value))
    && PARTS.includes(progress.part)
    && integer(progress.stage, 0, CH4_PROLOGUE.length)
    && typeof progress.titleSeen === "boolean"
    && !!progress.read && typeof progress.read === "object" && !Array.isArray(progress.read)
    && (progress.firstDay === null || integer(progress.firstDay, 1, progress.day))
    && integer(progress.resolution, 0, CH4_RESOLUTION.length)
    && integer(progress.attempts, 0, Infinity)
    && (progress.part === "prologue"
      ? progress.day === 1 && progress.stage < CH4_PROLOGUE.length
      : progress.stage === CH4_PROLOGUE.length)
    && (progress.part !== "free" || progress.day < chapterFourTournamentDay(value))
    && (progress.part !== "eve" || progress.day === chapterFourEveDay(value))
    && (!["tournament", "resolution", "cleared"].includes(progress.part) || progress.day === chapterFourTournamentDay(value))
    && (progress.part !== "resolution" || progress.resolution < CH4_RESOLUTION.length)
    && ((progress.part === "cleared") === (progress.resolution === CH4_RESOLUTION.length
      && value.flags._ch4_cleared === true));
  if (!valid) throw new Error("第4章の保存地点を確認できません");
  return progress;
}

export const chapterFourRead = (value, id) => chapterFourProgress(value).read[id] === true;

// ---- 秘匿 ---------------------------------------------------------------------------
/** シェイクの固有名を出してよいか。表示切替の条件はこのフラグ1つ。
 *  Q8（再挑戦時の演出短縮）の差し替え点: 再挑戦で冒頭の秘匿演出を飛ばすならここを読む側で分岐する。 */
export const chapterFourSheikhRevealed = value => value?.flags?._ch4_sheikh_revealed === true;

/** ch4_tournament_start を読み始める時点で呼ぶ。 */
export function revealChapterFourSheikh(value) {
  chapterFourProgress(value);
  value.flags._ch4_sheikh_revealed = true;
}

// ---- 自由行動と日 -------------------------------------------------------------------
/** stranger_second を今読めるか。first を読んだ日 +2日以降（仮置き）。first の日付は firstDay。 */
export function chapterFourSecondAvailable(value) {
  const progress = chapterFourProgress(value);
  return progress.part === "free" && progress.read[FREE_SCENES.first] === true
    && progress.read[FREE_SCENES.second] !== true && progress.firstDay !== null
    && progress.day >= progress.firstDay + CH4_SECOND_GAP_DAYS;
}

/** 前夜までに未読の必須場面。story_routes 順。lead は繋ぎ場面（再生済み・不要なら null）。 */
export function chapterFourMandatory(value) {
  const { read } = chapterFourProgress(value);
  return CH4_MANDATORY.filter(entry => read[entry.id] !== true).map(entry => ({
    id: entry.id,
    // first の繋ぎは「スークを一度も選ばずに期限日を迎えた場合だけ」（繋ぎ場面コメントの想定）。
    lead: entry.lead && read[entry.lead] !== true
      && !(entry.id === FREE_SCENES.first && read[FREE_SCENES.souq] === true) ? entry.lead : null,
  }));
}

/** 今夜読む本筋の夜（{ id, label, beat, bg }）。自由行動の間だけ、未読の先頭が day に達していれば。無ければ null。 */
export function chapterFourStoryNightDue(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "free") return null;
  const next = CH4_STORY_NIGHTS.find(entry => progress.read[entry.id] !== true);
  return next && progress.day >= next.day ? next : null;
}

// DAY12の通常の夜に買い出しまでしか届かなかった場合だけ、同じ夜の宿で電話に出られる。
export const CH4_SUMI_CALL = "ch4_story_sumi_call";
export function chapterFourLastNightCall(value) {
  if (!chapterFourDaily(value)) return null;
  const p = chapterFourProgress(value);
  if (p.part !== "free" || value.slot !== 2 || value.day !== p.startDay + CH4_DAILY_EVE_DAY - 2
    || !["pending", "skipped"].includes(p.lastNightCall)) return null;
  return p.lastNightCall === "pending" && chapterFourStoryNightDue(value)?.id === CH4_SUMI_CALL ? "pending" : "closed";
}

export function skipChapterFourLastNightCall(value) {
  if (chapterFourLastNightCall(value) !== "pending") return false;
  chapterFourProgress(value).lastNightCall = "skipped";
  return true;
}

/**
 * 前夜祭の日に読む、別便の応援の到着場面（未読だけ。{id, scene} を OVERSEAS_HEROINES の順）。
 * 出発前に決めた supports（同行者を除く恋人・♥5の友人・第3章クリア済みのましろ・つむぎ）だけが対象。恋人は恋人版、恋人でない人は友人版。
 * その後に、出発前に決めた♥5の男の友人（guests・SPC21）の到着。
 * 前夜の part の間で、前夜祭が始まる前・前夜の過ごし方を記録する前だけ。大会の後や、同行の選択が無い旧保存には足さない。
 * 好感度からは到着を作らない（到着の記録は読了フラグだけ）。
 */
export function chapterFourArrivalsDue(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "eve" || value.flags._ch4_evening
    || CH4_FESTIVAL_STARTED.some(id => progress.read[id] === true)) return [];
  const lovers = new Set(value.lovers || []);
  const { supports } = overseasCompanion(value);
  return [
    ...OVERSEAS_HEROINES.filter(id => supports.includes(id))
      .map(id => ({ id, scene: lovers.has(id) ? CH4_ARRIVAL_SCENES[id] : CH4_FRIEND_ARRIVAL_SCENES[id] })),
    ...overseasGuests(value).map(id => ({ id, scene: CH4_GUEST_ARRIVAL_SCENES[id] })),
  ].filter(entry => entry.scene && progress.read[entry.scene] !== true);
}

/**
 * 前夜祭の日、到着した人と過ごす夕方の場面で、今読めるもの（{id, scene}。OVERSEAS_HEROINES の順）。
 * 恋人はその人の恋人版の到着場面を、恋人でないましろは友人版の到着場面を読んだ後だけ（同行者・まだ着いていない人には出さない）。
 * 一人一本で、恋人版と友人版の夕方は同じ日に重ねない。到着がまだ残っている間は、到着を先に読む。
 * 前夜祭が始まった後・前夜の過ごし方を記録した後・大会の後は出さない（任意なので、読まずに進めばそのまま）。
 */
export function chapterFourArrivalEveningsDue(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "eve" || value.flags._ch4_evening
    || CH4_FESTIVAL_STARTED.some(id => progress.read[id] === true) || chapterFourArrivalsDue(value).length) return [];
  const lovers = new Set(value.lovers || []);
  const read = id => !!id && progress.read[id] === true;
  return OVERSEAS_HEROINES.map(id => lovers.has(id)
    ? { id, scene: CH4_ARRIVAL_EVENING_SCENES[id], arrival: CH4_ARRIVAL_SCENES[id] }
    : { id, scene: CH4_FRIEND_ARRIVAL_EVENING_SCENES[id], arrival: CH4_FRIEND_ARRIVAL_SCENES[id] })
    .filter(entry => entry.scene && read(entry.arrival)
      && !read(CH4_ARRIVAL_EVENING_SCENES[entry.id]) && !read(CH4_FRIEND_ARRIVAL_EVENING_SCENES[entry.id]))
    .map(({ id, scene }) => ({ id, scene }));
}

/**
 * 版2: 日常ループの今の日付を章内日（_ch4.day）に写す。日は日常ループの就寝で進む（宿で終える操作は無い）。
 * 前夜の日（DAY13）以降へは enterChapterFourEve で入る。
 */
export function syncChapterFourDay(value) {
  if (!chapterFourDaily(value)) return false;
  const progress = chapterFourProgress(value);
  if (progress.part !== "free") return false;
  const day = Math.max(1, Math.min(CH4_DAILY_EVE_DAY - 1, value.day - progress.startDay + 1));
  progress.day = day;
  return true;
}

/** 版2: 日常ループの最後の朝（DAY13）に前夜の流れへ入る（前夜祭・前夜の場面と過ごし方）。 */
export function enterChapterFourEve(value) {
  if (!chapterFourDaily(value)) return false;
  const progress = chapterFourProgress(value);
  if (progress.part !== "free" || value.day < progress.startDay + CH4_DAILY_EVE_DAY - 1) return false;
  progress.day = CH4_DAILY_EVE_DAY;
  progress.part = "eve";
  value.slot = 1;
  value.phase = "daily";
  return true;
}

/** 読了を確定する唯一の入口。今のpartで再生してよい場面だけ受け付ける。 */
export function completeChapterFourScene(value, id) {
  const progress = chapterFourProgress(value);
  const { part } = progress;
  if (part === "prologue") {
    if (CH4_PROLOGUE[progress.stage]?.id !== id) return false;
    progress.read[id] = true;
    progress.stage += 1;
    if (progress.stage === CH4_PROLOGUE.length) {
      progress.part = "free";
      value.phase = "daily";
    }
    return true;
  }
  if (part === "free") {
    syncChapterFourDay(value);
    // 版2: 期限の夜に読むスークの出会い（寄らなかった時の繋ぎ場面つき）も自由行動の間に確定できる。
    // ドバイの本筋の夜（SPC27）: 今夜の分だけ確定できる。
    if (chapterFourStoryNightDue(value)?.id === id) {
      progress.read[id] = true;
      if (id === "ch4_story_market" && chapterFourDaily(value) && value.slot === 2
        && progress.day === CH4_DAILY_EVE_DAY - 1 && chapterFourStoryNightDue(value)?.id === CH4_SUMI_CALL) {
        progress.lastNightCall = "pending";
      }
      return true;
    }
    if (chapterFourDaily(value) && id === "ch4_stranger_first_forced_in") {
      if (progress.read[id] === true || progress.read[FREE_SCENES.first] === true) return false;
      progress.read[id] = true;
      return true;
    }
    const allowed = CH4_FREE_SCENE_IDS.includes(id)
      && (id !== FREE_SCENES.second || chapterFourSecondAvailable(value))
      && (id !== FREE_SCENES.alleyQuiet || progress.read[FREE_SCENES.second] === true)
      && (id !== FREE_SCENES.toolCare || progress.day >= 2);
    if (!allowed) return false;
    progress.read[id] = true;
    if (id === FREE_SCENES.first && progress.firstDay === null) progress.firstDay = progress.day;
    return true;
  }
  if (part === "eve") {
    // 別便の応援の到着は、先頭の1人ずつ。報酬は付けない（渡航の場面）。必須場面はこれまでどおり確定できる（旧保存・LOADを止めない）。
    const [arrival] = chapterFourArrivalsDue(value);
    if (arrival && id === arrival.scene) {
      progress.read[id] = true;
      return true;
    }
    // 到着の後の夕方（任意・IR18・#3097）。報酬は付けない。読んでも前夜の進み方は変わらない。
    if (chapterFourArrivalEveningsDue(value).some(entry => entry.scene === id)) {
      progress.read[id] = true;
      return true;
    }
    // story_routes 順の強制消化: 先頭の未読（繋ぎがあれば繋ぎ）だけを確定できる。
    const [target] = chapterFourMandatory(value);
    if (!target || id !== (target.lead || target.id)) return false;
    progress.read[id] = true;
    if (id === FREE_SCENES.first && progress.firstDay === null) progress.firstDay = progress.day;
    return true;
  }
  if (part === "tournament") {
    if (![CH4_TOURNAMENT_SCENES.start, CH4_TOURNAMENT_SCENES.win, CH4_TOURNAMENT_SCENES.loss].includes(id)) return false;
    if (id !== CH4_TOURNAMENT_SCENES.start && progress.read[CH4_TOURNAMENT_SCENES.start] !== true) return false;
    if (id === CH4_TOURNAMENT_SCENES.win && chapterFourTournamentOutcome(value) !== "win") return false;
    if (id === CH4_TOURNAMENT_SCENES.loss && chapterFourTournamentOutcome(value) !== "loss") return false;
    progress.read[id] = true;
    if (id === CH4_TOURNAMENT_SCENES.win) {
      // 賞金は勝利の確定と同じ更新で一度だけ渡す（再読・LOADで二重に付けない）。
      if (!progress.prizePaid) {
        const before = value.money;
        const next = Math.min(MAX_MONEY, Math.max(0, Math.round((before || 0) + CH4_PRIZE)));
        progress.prizePaid = true;
        value.money = next;
        progress.prizeReceived = Math.max(0, next - Math.max(0, Math.round(Number(before) || 0)));
      }
      progress.part = "resolution";
      progress.resolution = 0;
      value.phase = "aftermath";
    }
    return true;
  }
  if (part === "resolution") {
    if (CH4_RESOLUTION[progress.resolution]?.id !== id) return false;
    progress.read[id] = true;
    progress.resolution += 1;
    if (progress.resolution === CH4_RESOLUTION.length) {
      progress.part = "cleared";
      value.flags._ch4_cleared = true;
      value.phase = "cleared";
    }
    return true;
  }
  return false;
}

/** 日を進める処理はここ1か所。Q11（移動の日数消費）が決まったら、この関数の呼び出し箇所だけが変わる。 */
function advanceChapterFourDay(value, progress) {
  progress.day += 1;
  value.day += 1;
  value.slot = 0;
}

/** 宿でその日を終える。DAY1〜3は翌日へ、DAY4は前夜シーケンスへ。マップ訪問では呼ばない。 */
export function endChapterFourDay(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "free") return null;
  if (progress.day < chapterFourEveDay(value)) {
    advanceChapterFourDay(value, progress);
    return "next_day";
  }
  progress.part = "eve";
  value.slot = 1;
  return "eve";
}

/** 必須場面を読み終えた前夜を閉じ、大会日へ。日を進めるのは advanceChapterFourDay だけ。 */
export function finishChapterFourEve(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "eve" || chapterFourMandatory(value).length) return false;
  advanceChapterFourDay(value, progress);
  progress.part = "tournament";
  value.phase = "tournament";
  return true;
}

// ---- 大会 ---------------------------------------------------------------------------
/** 未制作・中断は未確定。実制作の確定結果だけを読む。 */
export function chapterFourTournamentOutcome(value) {
  const result = chapterFourProgress(value).match?.result;
  return result ? result.win === true ? "win" : "loss" : null;
}

/**
 * 敗北（ch4_defeat を読んだ後）、CONTINUE画面で「もう一度」を選んだときに通る1関数。
 * Q5・Q7 決定（2026-11-02、docs/spec/open_questions_ch4_ch5.md）: 勝つまで大会の最初から再挑戦。
 * シェイクの秘匿フラグは戻さない（Q8: 2回目以降は正体の演出を繰り返さない）。
 */
export function chapterFourAfterDefeat(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "tournament" || progress.read[CH4_TOURNAMENT_SCENES.loss] !== true) return false;
  if (!resetChapterFourCraft(value)) return false;
  for (const id of Object.values(CH4_TOURNAMENT_SCENES)) delete progress.read[id];
  progress.attempts += 1;
  return true;
}

// ---- 方針の選択 ---------------------------------------------------------------------
/** ch4_strategy の選択（桜・桃・茶）。制作の支給葉と実配合の講評に使う。 */
export function recordChapterFourStrategy(value, branch) {
  chapterFourProgress(value);
  if (!STRATEGY_BRANCHES.includes(branch)) return false;
  value.flags._ch4_strategy = branch;
  return true;
}
