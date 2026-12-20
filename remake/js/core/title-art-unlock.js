// 登場カットインの全員を、日常や大会のひとこまに振り分ける。
// お姉さんとみんとは、それぞれの姿で登場したときの記録を使う。
export const OPENING_SCENE = { id: "opening", cast: ["hajime", "sumi"] };
export const TITLE_SCENES = [
  OPENING_SCENE,
  { id: "rain", cast: ["oneesan", "salaryman"] },
  { id: "orchard", cast: ["naru", "adam", "rio"] },
  { id: "booth", cast: ["ageha", "minto", "kumicho"] },
  { id: "axe", cast: ["maki", "hiyori"] },
  { id: "dice", cast: ["sai", "kuraudo", "samechan"] },
  { id: "clay", cast: ["tsumugi", "meguru"] },
  { id: "vinyl", cast: ["yoru", "mukai_master", "mashiro"] },
  { id: "lab", cast: ["ayatori", "steve", "volk"] },
  { id: "press", cast: ["pakki", "uezono", "sensu"] },
  { id: "machine", cast: ["dr_charcoal", "emil", "shisha_9000"] },
  { id: "masters", cast: ["master_hookah", "sheikh"] },
  { id: "race", cast: ["noor", "da_silva"] },
];

// 個人絵は公式サイトとミニゲーム用に従来の対応表・manifest.titleArts を維持。
export const TITLE_ART_CHARACTERS = [
  "ageha", "hiyori", "samechan", "mashiro", "minto", "rio", "tsumugi",
  "sumi", "naru", "adam",
];

/**
 * 専用キービジュアル対応表（キャラ -> 採用アート1枚）。
 * 2026-10-29、オーナーが候補50枚（Draft PR #1287）から全10キャラ分を選定し、採用した
 * （選定記録は Issue #1243 のコメント 6476391764）。ファイル名は manifest の表記に合わせる。
 * 2026-10-30、Issue #1768 でオーナーがましろを屋上の夕暮れ（05）に差し替えた。
 * null は未採用で表示対象外（現在は全員採用済み）。
 */
export const TITLE_KEY_VISUALS = {
  ageha: "title_art_ageha_04_gummy_light.png",
  hiyori: "title_art_hiyori_06_riverside_hoodie.png",
  samechan: "title_art_samechan_04_throne_pose.png",
  mashiro: "title_art_mashiro_05_rooftop_dusk_yawn.png",
  minto: "title_art_minto_01_cafe_welcome.png",
  rio: "title_art_rio_04_rainy_neon_umbrella.png",
  tsumugi: "title_art_tsumugi_04_painting_studio.png",
  sumi: "title_art_sumi_01_own_clay_bowl.png",
  naru: "title_art_naru_01_bakery_morning.png",
  adam: "title_art_adam_01_sunset_proclamation.png",
};

// state.met のほか、既存コードが「出会った」と等価に扱う補助シグナルだけを認める。
const EXTRA_MET_SIGNALS = {
  hiyori: (s) => !!s.flags?._hiyori_meeting_done, // core/axe-bar-discovery.js の等価扱い
  samechan: (s) => !!(s.contacts?.includes?.("samechan") || s.flags?._samechan_nickname_known || s.flags?._lime_contact_samechan), // core/data.js displayName の分岐
  tsumugi: (s) => (s.story?.tsumugi || 0) > 0, // chapters/tsumugi-story.js の等価扱い
  tetsuko: (s) => (s.flags?._ch3_outings?.tetsuko || 0) >= 1, // 裏口で過ごした来訪記録（daily/roamers.js と同じ）
  // スミさんは勤務開始時から LIME 交換済みの上司で、名乗り記録（met）の対象外
  // （core/state.js の初期 contacts と core/data.js の ALWAYS_KNOWN が根拠）。連絡先にある＝すでに知っている相手として扱う。
  sumi: (s) => !!s.contacts?.includes?.("sumi"),
  // 鉄仮面さん（tonariの常連）は第1章冒頭の tonari で「今日の、良かったよ」と声をかける（ch1_opening。名乗りがないので met は付かない）。
  // 冒頭では奥の席の常連として名前を出さず、通り名とカットインはお姉さんへの一台の後に仕事帰りで戻った所（ch1_salaryman_nickname。#4716 OPF06）。
  // 通り名を聞いた記録（_ch1_opening.nicknameDone・カットインの _intro_salaryman）と、常連の話を読んだ記録（_ev_salaryman）を会った扱いにする。
  // 旧版の冒頭（名前とカットインつき）を読み終えた保存は、冒頭の記録（introDone。新しい冒頭は nameLater を付ける）で会った扱い。
  // ロード漫画と、タイトルの雨の場面で共用。
  salaryman: (s) => {
    const opening = s.flags?._ch1_opening;
    return !!(s.flags?._intro_salaryman || s.flags?._ev_salaryman || opening?.nicknameDone || (opening?.introDone && !opening.nameLater));
  },
};

/** 純粋関数。そのセーブで id のキャラと出会っているか（state.met と、上の等価な既存記録）。
 *  タイトルアートの解放とロード画面の漫画の解放（core/loading-comics.js の cast）で共通に使う。 */
export function hasMetCharacter(save, id) {
  return !!save && (!!save.met?.[id] || !!EXTRA_MET_SIGNALS[id]?.(save));
}

// セーブがなければ全場面。あれば主人公以外の全員と出会った場面だけ（#1243）。
export function titleArtScenes(save) {
  if (!save) return TITLE_SCENES;
  const scenes = TITLE_SCENES.filter(scene =>
    scene.cast.every(id => id === "hajime" || hasMetCharacter(save, id) || save.flags?.[`_intro_${id}`]));
  return scenes.length ? scenes : [OPENING_SCENE];
}
