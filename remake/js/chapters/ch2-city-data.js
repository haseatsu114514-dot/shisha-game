// 本編の初日と独立試遊が使う同じ街・同じ台本。セーブ操作を含めない。
import { DB } from "../core/data.js";
// 台本の読み込みは core/chapter-data.js（#2035）。この章の読み込みでも使う。
import { readDialogues } from "../core/chapter-data.js";
import { CH2_NIGHTS, CH2_DAY_SCENES, AGEHA_VISITS, AGEHA_BADDAY, STRAWBERRY_TRIAL_IDS } from "./ch2-story-data.js";
import { CH2_VISIT_STORIES } from "../core/affinity-stages.js";

export const MAP = {
  day: "../assets/backgrounds/bg_widehanga_map_day.webp",
  night: "../assets/backgrounds/bg_widehanga_map_night.webp",
};
export const STATION = "../assets/backgrounds/bg_widehanga_station_day.webp";
export const STOPS = [
  { id: "ageha", name: "MELTY PUFF", x: 81, y: 46 },
  { id: "kumicho", name: "侠煙堂", x: 63, y: 65, dayOneDesc: "雑居ビル2階、黒い鉄扉が目印。" },
  { id: "kuraudo", shopId: "ch2_rei", name: "貴方ノ為ノ此ノ煙。", x: 42, y: 78 },
  { id: "c_station", name: "県大会ホール", x: 85, y: 30 },
];
// 神崎（kumicho）は採用済みの内装 bg_ch2_kumicho_entry.webp を使う。#962 で街の店舗画像
// bg_yuzugaya_kumicho.webp（LFS）へ一時的に差し替わり、採用内装が出ないうえ、LFS未取得の配信では
// ポインタのまま「室内を読み込めませんでした」になっていた（#1081 A02 / #1044 A04）。
export const ROOMS = {
  ageha: "../assets/backgrounds/bg_ch2_ageha_entry.webp",
  kumicho: "../assets/backgrounds/bg_ch2_kumicho_entry.webp",
  kuraudo: "../assets/backgrounds/bg_ch2_rei_entry.webp",
};
const PURIKURA_IDS = ["remake_ch2_ryuji_melty_greeting", "remake_ch2_purikura_ryuji", "remake_ch2_kuraudo_melty_greeting", "remake_ch2_kuraudo_purikura_after", "remake_ch2_ageha_purikura", ...["invite", "solo", "pair", "guest"].map(id => `remake_ch2_purikura_${id}`)];
const DISCOVERY_IDS = ["remake_ch2_kuraudo_trpg", "remake_ch2_ageha_aquarium", "remake_ch2_kumicho_sento"];
// #3097 第1弾: tonariのシフト上がりの会話（daily/tonari.js の CH2_SHIFT_TALKS と同じ並び。読み込みを軽くするため名前を並べる。一致は remake/test/ch2_shift_talks.mjs）
export const CH2_SHIFT_TALK_IDS = Object.freeze(["ch2_shift_talk_fare", "ch2_shift_talk_three_shops", "ch2_shift_talk_supper",
  "ch2_shift_talk_salaryman", "ch2_shift_talk_receipts", "ch2_shift_talk_student", "ch2_shift_talk_tsumugi_board",
  "ch2_shift_talk_tsumugi_ash", "ch2_shift_talk_tsumugi_backs", "ch2_shift_talk_tsumugi_hands", "ch2_shift_talk_one_hose",
  "ch2_shift_talk_lost_box", "ch2_shift_talk_first_timer", "ch2_shift_talk_cd_player", "ch2_shift_talk_same_seat", "ch2_shift_talk_burnt_finger",
  // #3097 計画 2-8（PR-D）第3弾
  "ch2_shift_talk_water_line", "ch2_shift_talk_my_mouthpiece", "ch2_shift_talk_short_one", "ch2_shift_talk_early_coal", "ch2_shift_talk_last_visit"]);
export const CH2_HOME_IDS = Object.freeze(["ch2_rest_notebook", "cafe_ch2_commute", "cafe_ch2_taste", "kannon_ch2_wish", "choizap_ch2_numbers", "cs_ch2_haze",
  "ch2_rio_taste", "ch2_rio_strawberry",
  // #3097 第1弾: 施設の寄り道4本と、凛想・みんと・アダムの第2章の会話（spot-encounters.js の ENCOUNTERS・spots.js の CHAPTER_TALKS）
  "cafe_ch2_foam", "kannon_ch2_omikuji", "choizap_ch2_stairs", "cs_ch2_new_staff", "ch2_rio_city_scent", "ch2_minto_commute_frame", "ch2_adam_ticket_machine",
  // DAL01: アダムの黒板の設計図（spots.js の CHAPTER_TALKS。アダムの第2章の会話の先頭）
  "ch2_adam_dream_blueprint",
  // #3097 第2弾: 施設の寄り道を各1本
  "cafe_ch2_clock", "kannon_ch2_incense", "choizap_ch2_neck", "cs_ch2_candy",
  // #3097 PR-I: 喫茶こはくの上園さん（spot-encounters.js）と、SHISHARKのサメちゃんの第2章の会話（daily/samechan.js の SAMECHAN_CH2_TALK）
  "cafe_ch2_uezono", "ch2_samechan_resting_shark",
  // #3097 PR-C: 地元の普段の会話。みんと・凛想・アダム・なる（spots.js の CHAPTER_TALKS）、サメちゃん（samechan.js の SAMECHAN_CH2_TALKS）、
  // ひよりの相席（hiyori.js の HIYORI_CH2_TALKS）
  "ch2_minto_lost_pass", "ch2_minto_mint_scale", "ch2_rio_rush_hour", "ch2_adam_yuzugaya_apples", "ch2_adam_out_of_stock", "ch2_naru_sign_light",
  "ch2_samechan_remora_seat", "ch2_samechan_spare_teeth", "ch2_hiyori_health_check", "ch2_hiyori_capsule_toy",
  // #3097 第2弾（VOL20）: 地元の普段の会話の続き（みんと・凛想・アダムは CHAPTER_TALKS、サメちゃん・ひよりは各モジュール）
  "ch2_minto_nickname_notes", "ch2_rio_plain_lunch", "ch2_adam_apple_errand", "ch2_samechan_poster", "ch2_hiyori_mirror_pose",
  // #3097 第3弾: 同じ5人の続き
  "ch2_minto_umbrella_day", "ch2_rio_label_words", "ch2_adam_peel_record", "ch2_samechan_menu_letters", "ch2_hiyori_commute_poem",
  // #3097 第5弾: tonariの窓際の席のつむぎ3本となるの続き1本（spots.js の CHAPTER_TALKS）
  "ch2_tsumugi_charcoal_bread", "ch2_tsumugi_train_cat", "ch2_tsumugi_customer_seat", "ch2_tsumugi_window_paper", "cafe_ch2_shiori_walk", "ch2_naru_montblanc",
  // VOL16（#3097 計画 2-9）: 地元の顔なじみの続き。観音堂の老人・喫茶こはくのマスター、サクッとジムのスタッフ（spot-encounters.js の ENCOUNTERS）
  "kannon_ch2_coin", "kannon_ch2_temizu", "choizap_ch2_aircon", "choizap_ch2_balance", "choizap_ch2_shoelace",
  // tonariの大会準備で一台作る場面（ch2-craft-prep.js の CH2_CRAFT_PREP_IDS と同じ。読み込みを軽くするため名前を並べる）
  "ch2_prep_basics_intro", "ch2_prep_basics_end", "ch2_prep_basics_failed",
  "ch2_prep_midcheck_intro", "ch2_prep_midcheck_good", "ch2_prep_midcheck_rough", "ch2_prep_midcheck_failed", "ch2_prep_rehearsal_intro",
  ...["great", "good", "rough", "burnt", "drill"].map(result => `ch2_prep_rehearsal_${result}`)]);
const OUTING_IDS = ["aquarium", "sento", "chain"].flatMap(id => ["look", "visit", "repeat"].map(suffix => `remake_ch2_${id}_${suffix}`));
const CITY_IDS = ["arrival", ...STOPS.map((stop) => stop.id), ...Object.keys(ROOMS).flatMap((id) => [`${id}_inside`, `${id}_farewell`]), "return"].map((id) => `ch2_city_${id}`);
// #3097 PR-B: 地元の雨の回（daily/spot-encounters.js の CHAPTER_RAIN の第2章）と、行き帰りの電車の小品（chapters/ch2-commute.js の COMMUTE_SCENES）。
// 読み込みを軽くするため名前を並べる。一致は remake/test/ch2_home_talks.mjs が確かめる。
export const CH2_RAIN_IDS = Object.freeze(["cafe_ch2_rain", "choizap_ch2_rain", "cs_ch2_rain", "ch2_rest_rain"]);
export const CH2_COMMUTE_IDS = Object.freeze(["ch2_commute_morning_regulars", "ch2_commute_return_tonari", "ch2_commute_morning_doze", "ch2_commute_return_window",
  "ch2_commute_morning_corner", "ch2_commute_return_vocab", "ch2_commute_morning_signs", "ch2_commute_return_wake",
  "ch2_commute_morning_scores", "ch2_commute_return_reunion"]);

export async function loadCityDialogues() {
  const dialogues = await readDialogues("ch2_city", CITY_IDS);
  Object.assign(DB.dialogues, dialogues);
}

export async function loadChapterTwoDialogues() {
  // 3本とも検証できるまで公開しない。再開直後に日常へ進む場合だけ、同じファイルを読み直さずに使う。
  const files = {
    ch2_city: CITY_IDS,
    remake_ch2: ["remake_ch2_departure", "remake_ch2_day1_night"],
    ch2_deliveries: ["remake_ch2_delivery_offer", ...PURIKURA_IDS, ...DISCOVERY_IDS, ...OUTING_IDS, ...["ageha", "kumicho", "kuraudo"].map(id => `remake_ch2_delivery_${id}`)],
  };
  const groups = await Promise.all(Object.entries(files).map(async ([file, ids]) => [file, await readDialogues(file, ids)]));
  for (const [, dialogues] of groups) Object.assign(DB.dialogues, dialogues);
  return Object.fromEntries(groups);
}

export async function loadPreparationDialogues(loaded) {
  const required = ["ageha", "kumicho", "kuraudo"].flatMap(id => ["chat", "followup", "repeat"].map(suffix => `remake_ch2_${id}_${suffix}`));
  required.push(...["kumicho", "kuraudo"].map(id => `remake_ch2_${id}_revisit`));
  // 神崎・クラウドの通い訪問の小会話（#2027）
  required.push(...["kumicho", "kuraudo"].flatMap(id => ["b", "c", "d"].map(suffix => `remake_ch2_${id}_repeat_${suffix}`)));
  // 店の手入れ・出前・CDの入れ替え。大会の前後を問わない通いの日常（#3097）。
  required.push(...["ageha", "kumicho", "kuraudo"].map(id => `remake_ch2_${id}_repeat_e`));
  // 神崎・クラウドの通いの小会話 f〜i（看板を下ろした店・ソファの継ぎ当て・貸し傘・開店のチラシ／粘着ローラー・弦・鉢植え・手書きのメニュー。VOL21 第3便）
  required.push(...["kumicho", "kuraudo"].flatMap(id => ["f", "g", "h", "i"].map(suffix => `remake_ch2_${id}_repeat_${suffix}`)));
  // 好感度MAXの締めくくり（daily/bonds.js の BOND_FINALES・#2027）
  const files = { ch2_preparation: required, ch2_deliveries: [...PURIKURA_IDS, ...DISCOVERY_IDS, ...OUTING_IDS],
    // ♥3の友人の外出（LIME lime_outing_kumicho_1・lime_outing_kuraudo_1 の accept_event。daily/calendar.js が再生する・#3097）
    ch2_kumicho: ["ch2_kumicho_bond_finale", "outing_kumicho_1"],
    // クラウドのライブの夜（第3章の出発前の準備期間だけ。ch2-preparation.js の kuraudoLiveDue・RVE07）
    ch2_rei: ["ch2_kuraudo_bond_finale", "ch3_prep_kuraudo_live", "outing_kuraudo_1"] };
  for (const step of CH2_NIGHTS.flatMap(night => night.steps)) (files[step.file] ||= []).push(step.id);
  // 昼の本筋（耳鼻科・なるの店のまかない。SPC28）
  for (const scene of CH2_DAY_SCENES) (files[scene.file] ||= []).push(scene.id);
  // 神崎・クラウドの長い段階会話（味の学習を含む）も通常訪問列として公開する（#1648）。
  for (const entry of Object.values(CH2_VISIT_STORIES).flat()) if (entry.file) (files[entry.file] ||= []).push(entry.scene);
  // 店に通う回（#626）と♥3の質問（#1988）、♥5の締めくくり（#2023）、通い訪問の小会話 b〜d（VOL13）
  const agehaVisits = [...(AGEHA_VISITS || []), AGEHA_BADDAY?.id, "ch2_ageha_bond_question", "ch2_ageha_bond_finale",
    ...["b", "c", "d", "g", "h", "i"].map(suffix => `remake_ch2_ageha_repeat_${suffix}`)].filter(Boolean); // g〜i は #3097
  if (agehaVisits.length) (files.ch2_ageha_story ||= []).push(...agehaVisits);
  if (STRAWBERRY_TRIAL_IDS.length) (files.ch2_main ||= []).push(...STRAWBERRY_TRIAL_IDS); // まかないの苺の試作（#1650）
  // 地元の施設の第2章の寄り道（daily/spot-encounters.js）と凛想の会話（daily/spots.js の CHAPTER_TALKS）（VOL13）
  files.ch2_home = [...CH2_HOME_IDS, ...CH2_RAIN_IDS];
  // 行き帰りの電車の小品（#3097 PR-B）
  (files.ch2_city ||= []).push(...CH2_COMMUTE_IDS);
  // tonariのシフト上がりの会話（daily/tonari.js の CH2_SHIFT_TALKS・#3097）
  files.ch2_tonari_talks = [...CH2_SHIFT_TALK_IDS];
  // 全台本を検証してから、接続するIDだけ公開。旧導入・大会結果は日常へ混ぜない。
  const groups = await Promise.all(Object.entries(files).map(async ([file, ids]) => {
    // 初日と日常では必須の場面が違う。不足時・再試行時は通常の読み込みと検証に戻す。
    const existing = loaded?.[file];
    const dialogues = existing && ids.every(id => existing[id]?.lines?.length) ? existing : await readDialogues(file, ids);
    if (file === "ch2_preparation") {
      for (const id of ids.filter(id => /_(followup|revisit|repeat_e)$/.test(id))) {
        if (!dialogues[id].lines.every(line => line && !line.type && typeof line.text === "string"
          && line.text.length > 0 && typeof line.speaker === "string" && typeof line.face === "string")) {
          throw new Error(`${file}: 続編・再訪台本の形式を確認してください ${id}`);
        }
      }
    }
    return Object.fromEntries(ids.map(id => [id, dialogues[id]]));
  }));
  Object.assign(DB.dialogues, ...groups);
}

