// 第5章（機械仕掛けの神）の進行。読了した場面と日程・勝敗だけを確定する純粋関数（UIは ch5.js）。
// 第4章からの帰郷後、橙須・tonari で SHISHA-9000 との勝負に至る流れを場面単位で管理する。
//
// 流れ（骨格）:
//   prologue   : つむぎ目線の新人編（面接→…→三人目で視点がはじめに戻る）→ 店の手 → 挑戦状 → 自由行動へ（#4253）。
//                並びは ch5-prologue.js。prologueRoute の無い旧保存は、旧来の 橋渡し → 帰郷 のまま
//   free       : tonari の自由場面 →「博士に連絡する」か博士の研究所で日程の場面へ。挑戦は自由行動の初日からいつでもできる（chapterFiveCallOpen・
//                2026-12-26 オーナー）。章内日90日目が博士の期限で、その朝に強制で勝負になる（#5525）
//     prep     : 「閉店後の練習」のあと、試作→スミさんの返答→再調整の選択（#1666。結果は試合と後日談に返る）
//     trial    : prep を終えた夜の tonari で、任意で一度だけ本物の一台を作ってスミさんに吸ってもらう
//                （#2020 F・ch5-sumi-trial.js。進行は止めない。講評は二杯目の前の試作の返りの後に一行で返る）
//     decide   : 日程が決まる → scheduled へ（自由行動の日は挟まない。Q15）
//     defer    : ch5_timeout を読んで free に戻る（日程は未定のまま）
//   scheduled  : 予約済みなら「会場へ行く」を確認。未予約で期限を迎えた朝は電話を読んで試合へ
//   match      : 会場入り → 一杯目 → 二杯目の前 → 二本目の制作（recordChapterFiveSecondCup）
//                → 観客の挙手の合計で勝敗 →（勝ち）余韻／（負け・同数）そのまま後日談へ
//   aftermath  : 勝負のあと・前半（勝敗で台本が分かれる＋千翠への返事）→ 後半（検品札〜一緒に作る一台）→ tonari へ戻る
//   finale     : ending の場面（開始 → 賄い →（恋人が一人ならその人の後日談）→ 日常 → 鉄仮面さんの名乗り）→ cleared
//   cleared    : スタッフロール（#517）を最後まで流したら _ch5_staff_roll_done → 周回を解放。勝利時は話し直しの後で十年後（tenYears）→ リザルトで次の周回かタイトルへ
//     post-ending: 恋人が2人以上なら、スタッフロールの後に修羅場→一人ずつの話し直しを読んでからタイトルへ（IR32。postEnding）
//
// 会場のSMOKE LABと客席は ch5_main.json。二杯目の前の振り返りは会話エンジンが既読の交流から選ぶ。
// 打ち上げで修羅場を読んだ場合、スタッフロール後は話し直しだけが続く（PTY04）。
import { CHAPTER_FIVE_DEADLINE_DAY } from "../core/chapter-clock.js";
import { selectPostEndingConflict } from "../core/story-routes.js";
import { captureChapterStart, ChapterSaveError } from "../core/chapter-save.js";
import { STORY_BGM } from "../core/story-audio.js";
import { TOURNAMENT_VENUE_BG } from "../core/tournament-venues.js";
import { CH5_PROLOGUE, CH5_LEGACY_PROLOGUE, CH5_TSUMUGI_ROUTE, chapterFivePrologue } from "./ch5-prologue.js";
import { recordDubaiReturn } from "./ch5-travel.js";
import { SUMI_TRIAL_IDS, sumiTrialRecall } from "./ch5-sumi-trial.js";

export { CH5_PROLOGUE, CH5_LEGACY_PROLOGUE, CH5_TSUMUGI_ROUTE, chapterFivePrologue };

// ---- 背景の対応表（1か所に集約）----------------------------------------------------
// 第5章の勝負会場は SMOKE LAB。その他は既存 bg を使用する。
export const CH5_SCENE_BG = Object.freeze({
  // つむぎ目線の新人編（#4253）。面接は街の道中から入り、台本の bg 行で判明の時に tonari へ替える
  ch5_tsumugi_interview: "bg_street_day",
  ch5_tsumugi_first_day: "bg_tonari_opening_coal",  // 開店前の炭（一週間後は台本の bg 行で昼）
  ch5_tsumugi_lessons: "bg_tonari_inside_night",     // 閉店後、教わった手つきを名前と一緒に渡す
  ch5_tsumugi_cough: "bg_tonari_inside_day",         // 一人の昼番（夕方は台本の bg 行）
  ch5_tsumugi_doctor: "bg_c_station_night",          // C.STATION のカウンターの端（cs_kemuri_sample と同じ席）
  ch5_tsumugi_look_first: "bg_tonari_inside_day",    // 昼のノート（夕方の二人連れは台本の bg 行）
  ch5_tsumugi_full_house: "bg_tonari_inside_night",  // 満席の夜（翌朝の黒板は台本の bg 行）
  ch5_tsumugi_third: "bg_tonari_inside_day",         // はじめの休みの日（ここで視点がはじめに戻る）
  ch5_shop_hands: "bg_tonari_inside_night",          // 視点が戻った後の橋渡し（旧 ch5_bridge_after_return の組み替え）
  ch5_bridge_after_return: "bg_tonari_inside_night", // 仮置き bg（旧来の並びだけ）
  ch5_opening: "bg_osu_map_night",                   // 帰郷場面も地元の自由行動と同じ街並み
  ch5_free: "bg_osu_map_night",                      // 旧行程の自由行動カード画面
  ch5_unrecorded_day: "bg_tonari_inside_day",        // 仮置き bg
  ch5_doctor_backlash: "bg_tonari_inside_night",     // #6376 博士が無断学習で叩かれる夜（tonari・夜）
  ch5_free_mashiro_visit: "bg_tonari_inside_day",    // 仮置き bg（台本コメント: tonari・昼）
  ch5_free_first_visitor: "bg_tonari_inside",        // 仮置き bg（台本コメント: tonari・夕）
  ch5_free_tonari_practice: "bg_tonari_inside_night", // 仮置き bg（台本コメント: tonari・夜）
  ch5_tsumugi_serving: "bg_tonari_inside",           // #2606 つむぎの接客（tonari・夕）
  ch5_tsumugi_makes_for_hajime: "bg_tonari_inside_day", // #2606 休みの日に客として来店（tonari・昼）
  ch5_tsumugi_busy_night: "bg_tonari_inside_night",  // #2606 満席の夜に働くつむぎ（tonari・夜）
  ch5_tsumugi_little_notes: "bg_tonari_inside_day",  // #2606 開店前のあいさつの練習（tonari・昼）
  ch5_tsumugi_counsel: "bg_tonari_inside_night",     // #2606 客の相談に乗る（tonari・夜）
  ch5_tsumugi_menu_board: "bg_tonari_inside_night",  // #2606 店先の黒板の相談（閉店後→翌朝は台本の bg 行）
  ch5_free_mashiro_visit_lover: "bg_tonari_inside_day",        // ましろの訪問の末尾に続く（表示は親場面の bg）
  ch5_free_mashiro_visit_lover_memory: "bg_tonari_inside_day",
  ch5_free_eden_adam: "bg_eden_shop",                // #1588 EDENの任意場面（第1・2章のEDENと同じ背景）
  ch5_wang_tonari_visit: "bg_tonari_inside",        // #4010 王煙楼が tonari の一台を吸う（昼の約束）
  ch5_prep_trial_heat: "bg_tonari_inside_night",     // 仮置き bg（閉店後の試作。以下 ch5_prep_* も同じ）
  ch5_prep_trial_pack: "bg_tonari_inside_night",
  ch5_prep_trial_aroma: "bg_tonari_inside_night",
  ch5_prep_adjust_heat: "bg_tonari_inside_night",
  ch5_prep_adjust_pack: "bg_tonari_inside_night",
  ch5_prep_adjust_aroma: "bg_tonari_inside_night",
  ch5_prep_keep: "bg_tonari_inside_night",
  // 決戦前の実制作練習（#2020 F・ch5-sumi-trial.js）: 閉店後の tonari。二台目の前に続く返りは親場面の bg で表示する
  ...Object.fromEntries(SUMI_TRIAL_IDS.map(id => [id, id.includes("_recall_") ? "bg_tournament_stage" : "bg_tonari_inside_night"])),
  ch5_schedule_contact: "bg_tonari_inside_night",    // 仮置き bg（閉店後の場面）
  ch5_timeout: "bg_tonari_inside_night",             // 仮置き bg
  ch5_lab_intro: "bg_doctor_lab",                    // #5525 博士の研究所（柚ヶ谷のはずれ）
  ch5_lab_challenge: "bg_shisha9000",                // #5525 研究所から挑む（9000と向き合う）
  ch5_deadline: "bg_tonari_inside_day",               // #5525 休業の札を掛け、店で博士の電話を取る
  ch5_match_day_arrival: "bg_tonari_inside_day",      // 台本の会場到着まで休業日の tonari・昼
  ch5_copy_first_cup: TOURNAMENT_VENUE_BG[5],
  ch5_relationship_before_second_cup: TOURNAMENT_VENUE_BG[5],
  ch5_second_cup_result: TOURNAMENT_VENUE_BG[5],
  ch5_second_cup_result_afterglow: TOURNAMENT_VENUE_BG[5],
  ch5_second_cup_defeat: TOURNAMENT_VENUE_BG[5],
  ch5_prep_recall_heat_adjusted: "bg_tournament_stage", // 二杯目の前の末尾に続く（表示は親場面の bg）
  ch5_prep_recall_heat_kept: "bg_tournament_stage",
  ch5_prep_recall_pack_adjusted: "bg_tournament_stage",
  ch5_prep_recall_pack_kept: "bg_tournament_stage",
  ch5_prep_recall_aroma_adjusted: "bg_tournament_stage",
  ch5_prep_recall_aroma_kept: "bg_tournament_stage",
  ch5_doctor_after_match: TOURNAMENT_VENUE_BG[5],
  ch5_doctor_after_match_loss: TOURNAMENT_VENUE_BG[5],        // 勝負のあと・前半（負け。挙手に合わせて2通り）
  ch5_doctor_after_match_loss_close: TOURNAMENT_VENUE_BG[5],
  ch5_doctor_after_match_tie: TOURNAMENT_VENUE_BG[5],         // 勝負のあと・前半（同数）
  ch5_sensu_after_match: TOURNAMENT_VENUE_BG[5],                // 前半の末尾に続く千翠への返事（表示は親場面の bg）
  ch5_doctor_cocreation: TOURNAMENT_VENUE_BG[5],              // 勝負のあと・後半（検品札→一緒に作る一台。勝敗共通）
  ch5_return_to_tonari: "bg_tonari_inside_night",    // 仮置き bg
  ch5_prep_answer_heat_adjusted: "bg_tonari_inside_night", // 帰店後の末尾に続く（表示は親場面の bg）
  ch5_prep_answer_heat_kept: "bg_tonari_inside_night",
  ch5_prep_answer_pack_adjusted: "bg_tonari_inside_night",
  ch5_prep_answer_pack_kept: "bg_tonari_inside_night",
  ch5_prep_answer_aroma_adjusted: "bg_tonari_inside_night",
  ch5_prep_answer_aroma_kept: "bg_tonari_inside_night",
  ending_start: "bg_tonari_inside_night",            // 仮置き bg
  ending_normal: "bg_tonari_inside_night",           // 仮置き bg
  epilogue_tsumugi: "bg_tonari_inside_night",        // 仮置き bg
  epilogue_minto: "bg_shiori_room_night",
  epilogue_rio: "bg_fookah_showroom",
  epilogue_ageha: "bg_ageha_room_night",
  epilogue_mashiro: "bg_mukai_shop_day",
  epilogue_samechan: "bg_shishark",
  epilogue_hiyori: "bg_home_night",
  epilogue_noor: "bg_tonari_inside",                 // 台本の「夕方のtonari」
  ending_daily_smoke: "bg_tonari_inside",            // 台本メタデータの指定（bg_tonari_inside）に一致
  ending_salaryman_name: "bg_tonari_inside_night",
  // スタッフロールの後の修羅場（IR32）。台本の「後日のtonari。閉店後の店」に合わせて夜の tonari。
  shuraba_noor_call: "bg_tonari_inside_night",       // 店に入る前に、ドバイのヌールからテレビ電話（#2815）
  shuraba_open: "bg_tonari_inside_night",
  shuraba_tsumugi: "bg_tonari_inside_night",
  shuraba_minto: "bg_tonari_inside_night",
  shuraba_rio: "bg_tonari_inside_night",
  shuraba_ageha: "bg_tonari_inside_night",
  shuraba_mashiro: "bg_tonari_inside_night",
  shuraba_samechan: "bg_tonari_inside_night",
  shuraba_hiyori: "bg_tonari_inside_night",
  shuraba_noor: "bg_tonari_inside_night",            // ヌールはテレビ電話で加わる（店のカウンターのスマホ）
  shuraba_accountability: "bg_tonari_inside_night",
  ending_relationship_pending: "bg_tonari_inside_night",
  // 一人ずつの話し直し。台本の書き出しの場所に近い既存 bg（専用素材が無いものは仮置き）。
  shuraba_talk_tsumugi: "bg_cafe_day",               // 仮置き bg（窓際の席）
  shuraba_talk_minto: "bg_cafe_night",               // 仮置き bg（場所の指定なし）
  shuraba_talk_rio: "bg_fookah_showroom",            // Dr.fookahの2階
  shuraba_talk_ageha: "bg_street_night",             // 閉店後の自販機の前
  shuraba_talk_mashiro: "bg_cafe_day",               // 仮置き bg（お茶を頼んで待つ席）
  shuraba_talk_samechan: "bg_street_night",          // 仮置き bg（閉めた後の店先）
  shuraba_talk_hiyori: "bg_street_night",            // 仮置き bg（仕事帰り）
  shuraba_talk_noor: "bg_home_night",                // 部屋からドバイへのテレビ電話
  shuraba_sumi_cover: "bg_tonari_inside_night",      // 話し直しの後、閉店後のtonariでスミさんが待っている（STK12）
});

// ---- BGM の対応表（差し替えは remake/js/core/story-audio.js の STORY_BGM）------------
// 店と自由行動の既定は tonari。SMOKE LAB・9000戦・エンディングは仮曲。専用曲が届いたら STORY_BGM だけ直す。
export const CH5_DEFAULT_BGM = STORY_BGM.shopHome;
export const CH5_SCENE_BGM = Object.freeze({
  ch5_lab_intro: STORY_BGM.smokeLab,
  ch5_lab_challenge: STORY_BGM.smokeLab,
  ch5_match_day_arrival: STORY_BGM.smokeLab,
  ch5_copy_first_cup: STORY_BGM.ch5Duel,
  ch5_relationship_before_second_cup: STORY_BGM.smokeLab,
  ch5_second_cup_result: STORY_BGM.judging,
  ch5_second_cup_result_afterglow: STORY_BGM.aftermath,
  ch5_second_cup_defeat: STORY_BGM.aftermath,
  // 勝負のあと（前半は勝敗で台本が分かれる。後半は共通）
  ...Object.fromEntries([
    "ch5_doctor_after_match", "ch5_doctor_after_match_loss", "ch5_doctor_after_match_loss_close",
    "ch5_doctor_after_match_tie", "ch5_doctor_cocreation",
  ].map(id => [id, STORY_BGM.aftermath])),
  // エンディングの会話（スタッフロール前）。修羅場は沈んだ既存曲のまま。
  ...Object.fromEntries([
    "ending_start", "ending_normal",
    "epilogue_tsumugi", "epilogue_minto", "epilogue_rio", "epilogue_ageha",
    "epilogue_mashiro", "epilogue_samechan", "epilogue_hiyori", "epilogue_noor",
    "ending_daily_smoke", "ending_salaryman_name",
  ].map(id => [id, STORY_BGM.ending])),
  // スタッフロールの後の修羅場と話し直し（IR32）は、店の曲を流さず沈んだ既存曲（仮置き）。
  ...Object.fromEntries([
    "shuraba_noor_call", "shuraba_open", "shuraba_tsumugi", "shuraba_minto", "shuraba_rio", "shuraba_ageha", "shuraba_mashiro",
    "shuraba_samechan", "shuraba_hiyori", "shuraba_noor", "shuraba_accountability", "ending_relationship_pending",
    "shuraba_talk_tsumugi", "shuraba_talk_minto", "shuraba_talk_rio", "shuraba_talk_ageha", "shuraba_talk_mashiro",
    "shuraba_talk_samechan", "shuraba_talk_hiyori", "shuraba_talk_noor",
  ].map(id => [id, STORY_BGM.tasteDistant])),
  // 話し直しの後のスミさんの締め（STK12）は、いつもの店の曲に戻す。
  shuraba_sumi_cover: STORY_BGM.shopHome,
});

// ---- 場面表 -------------------------------------------------------------------------
// 自由行動で再生する場面。tonari の3件は昼→夕→夜の順に1回ずつ（台本コメントの時間帯に合わせる）。
// そのあと、後輩スタッフのつむぎの6場面（接客→はじめに作る→満席の夜→開店前の練習→相談相手→店先の黒板）を順に1回ずつ（#2606）。
// 閉店後の練習（試作）より後に置き、勝負までの流れを遅らせない。
// つむぎ目線の新人編から入った保存（prologueRoute: tsumugi）では、冒頭で読んだ場面と重なる5本と、
// 新人編の「むせた一口」と同じ注文になる「初めての客」を出さない（CH5_PROLOGUE_COVERED）。相談相手だけが残る。
// EDEN の任意場面（#1588）は tonari の並びとは別の入口から、いつでも1回だけ読める。
// 博士が叩かれる夜（#6376）は、ましろの訪問の次の夜。未読のまま博士へ挑む時は、日程の前に読む（ch5-daily.js の readBeforeChallenge）。
export const CH5_FREE_SCENES = Object.freeze([
  { id: "ch5_free_mashiro_visit", label: "ましろの訪問", location: "tonari" },
  { id: "ch5_doctor_backlash", label: "名前の欄", location: "tonari" },
  { id: "ch5_free_first_visitor", label: "初めての客", location: "tonari" },
  { id: "ch5_free_tonari_practice", label: "閉店後の練習", location: "tonari" },
  { id: "ch5_tsumugi_serving", label: "つむぎの接客", location: "tonari" },
  { id: "ch5_tsumugi_makes_for_hajime", label: "つむぎの一台", location: "tonari" },
  { id: "ch5_tsumugi_busy_night", label: "満席の夜", location: "tonari" },
  { id: "ch5_tsumugi_little_notes", label: "開店前の練習", location: "tonari" },
  { id: "ch5_tsumugi_counsel", label: "つむぎの相談相手", location: "tonari" },
  { id: "ch5_tsumugi_menu_board", label: "店先の黒板", location: "tonari" },
  { id: "ch5_free_eden_adam", label: "二つのダブルアップル", location: "EDEN" },
].map(scene => Object.freeze(scene)));
// つむぎ目線の新人編で読む（または読む必要が無くなる）自由場面。旧来の並びの保存だけが自由行動で読む。
export const CH5_PROLOGUE_COVERED = Object.freeze(["ch5_free_first_visitor", "ch5_tsumugi_serving",
  "ch5_tsumugi_makes_for_hajime", "ch5_tsumugi_busy_night", "ch5_tsumugi_little_notes", "ch5_tsumugi_menu_board"]);
const freeScenesOf = progress => progress.prologueRoute === CH5_TSUMUGI_ROUTE
  ? CH5_FREE_SCENES.filter(scene => !CH5_PROLOGUE_COVERED.includes(scene.id)) : CH5_FREE_SCENES;

// 第5章に日本へ寄る人の、tonari での一台（#4010）。本人のLIMEの誘い（data/lime_messages.json の reminder_spot: tonari）を
// 受けた昼に、daily/calendar.js の約束として読む。自由行動の並び（CH5_FREE_SCENES）には入れず、勝負までの流れを変えない。
//   王煙楼: 段階3（ch4_longlong_fourth）で連絡先を交換した時の「いつか日本へ寄ったら、tonariの一台も」の回収
export const CH5_GUEST_VISITS = Object.freeze({ master_hookah: "ch5_wang_tonari_visit" });

// 恋人のましろの来訪で、訪問の末尾に続ける台本（#2024 A2。使い方は下の chapterFiveLoverEcho）。
export const CH5_MASHIRO_LOVER_ECHO = Object.freeze({
  visit: "ch5_free_mashiro_visit_lover",
  memory: "ch5_free_mashiro_visit_lover_memory",
});

// 閉店後の試作（#1666）。「閉店後の練習」を読んだあと、何を試すか→スミさんが吸って返す→
// 直すか、そのまま手に覚えさせるかを選ぶ。選んだ内容は二杯目の前と帰店後の会話に返る。
// Q11 仮判断（2026-11-24）: 試作を記録するときに体力だけを一度使う。再調整もこの試作に含める。
export const CH5_PREP_TRIAL_STAMINA = 10;
export const CH5_PREP_TRIAL_STAMINA_NOTE = "体力が足りないため、試作できない。";
const PREP_PRACTICE = "ch5_free_tonari_practice";
export const CH5_PREP_TRIALS = Object.freeze([
  { id: "heat", label: "炭を一つ減らして、温度を抑える", point: "柔らかいが、最初の三口が薄い。", adjust: "蒸らしを足して、もう一台" },
  { id: "pack", label: "詰めをふんわりにして、軽くする", point: "軽いが、炭を寄せたら一気に焦げる。", adjust: "炭を縁へ逃がして、もう一台" },
  { id: "aroma", label: "立ち上がりの香りを、強く出す", point: "派手だが、一時間吸う客には重い。", adjust: "炭を一つ離して、もう一台" },
].map(trial => Object.freeze(trial)));
const PREP_TRIAL_IDS = CH5_PREP_TRIALS.map(trial => trial.id);
const prepEchoId = (kind, prep) => `ch5_prep_${kind}_${prep.trial}_${prep.adjusted ? "adjusted" : "kept"}`;
const PREP_ECHO_IDS = ["recall", "answer"].flatMap(kind => PREP_TRIAL_IDS.flatMap(trial =>
  [true, false].map(adjusted => prepEchoId(kind, { trial, adjusted }))));
/** 試作の場面ID（試す／直す／そのまま）。 */
export const chapterFivePrepScene = (step, trial) => step === "keep" ? "ch5_prep_keep" : `ch5_prep_${step}_${trial}`;

// 試合当日の場面（story_routes の first_cup / second_cup / on_win / on_loss_or_tie に対応）。
export const CH5_MATCH_SCENES = Object.freeze({
  arrival: "ch5_match_day_arrival",
  firstCup: "ch5_copy_first_cup",
  beforeSecond: "ch5_relationship_before_second_cup",
  win: "ch5_second_cup_result",
  afterglow: "ch5_second_cup_result_afterglow",
  loss: "ch5_second_cup_defeat",
});

// 後日談（story_routes の after_match と同じ順）。「勝負のあと」は前半（尋ねる・票が割れる・9000は止めない）と
// 後半（検品札・エンコード・博士の過去・一緒に作る一台）の二場面（STK04）。
// 前半は勝敗で台本が分かれる（下の CH5_AFTER_MATCH_OPENINGS）。この表の先頭は勝ったときの台本。
export const CH5_AFTERMATH = Object.freeze([
  { id: "ch5_doctor_after_match", label: "勝負のあと", location: "会場" },
  { id: "ch5_doctor_cocreation", label: "片づけのあと", location: "会場" },
  { id: "ch5_return_to_tonari", label: "tonariへ戻る", location: "tonari" },
].map(scene => Object.freeze(scene)));
// 「勝負のあと」を二つに分ける前は、後日談が2場面だった。読み終えた旧保存の aftermath: 2 はそのまま受け入れる。
// 旧保存が「tonariへ戻る」の手前（aftermath: 1）で止まっていた場合だけ、後半をもう一度読んでから戻る。
const LEGACY_AFTERMATH_LENGTH = 2;

// 「勝負のあと」前半の台本（story_routes の after_match[0] と after_match_loss_or_tie）。
// 負け・同数では、勝った博士を折れさせない（STK03）。博士の最初の一言は実際の挙手に合わせる:
// 二台目で9000の挙手が一台目より減った負けは「票が減りました」、減っていない負けは「票が割れました」。
export const CH5_AFTER_MATCH_OPENINGS = Object.freeze({
  win: "ch5_doctor_after_match",
  loss: "ch5_doctor_after_match_loss",
  lossClose: "ch5_doctor_after_match_loss_close",
  tie: "ch5_doctor_after_match_tie",
});
// 前半の末尾に、勝敗共通で続ける千翠への返事（STK05。読了の確定は親場面と一緒）。
export const CH5_AFTER_MATCH_TAIL = "ch5_sensu_after_match";

// フィナーレで再生しうる ending の全場面。ending_relationship_pending は
// スタッフロール後段（Q20）側なので含めない。
export const CH5_ENDING_IDS = Object.freeze([
  "ending_start", "ending_normal",
  "epilogue_tsumugi", "epilogue_minto", "epilogue_rio", "epilogue_ageha",
  "epilogue_mashiro", "epilogue_samechan", "epilogue_hiyori", "epilogue_noor",
  "ending_daily_smoke", "ending_salaryman_name",
]);

// スタッフロールの後（IR32）: 修羅場の開始・謝罪・話し直しの決意と、恋人ごとの反応・話し直し。
// data/story_routes.json の conflict と romance[id].conflict / talk と同じ（ch5_progress.mjs が一致を確認）。
export const CH5_POST_ENDING = Object.freeze({
  open: "shuraba_open", close: "shuraba_accountability", pending: "ending_relationship_pending",
  // 一人ずつの話し直しを全員読み終えた後に一度だけ読む締め（2026-11-11 オーナー指示・STK12）。
  // スミさんが裏で一人ずつ話を聞き「本命はあんた一人だ」と説得していたと明かし、「……気をつけろよ」と言う。
  aftercare: "shuraba_sumi_cover",
});
export const CH5_CONFLICT_SCENES = Object.freeze({
  tsumugi: "shuraba_tsumugi", minto: "shuraba_minto", rio: "shuraba_rio", ageha: "shuraba_ageha",
  mashiro: "shuraba_mashiro", samechan: "shuraba_samechan", hiyori: "shuraba_hiyori",
  noor: "shuraba_noor", // ドバイからテレビ電話で（DSR20）
});
export const CH5_TALK_SCENES = Object.freeze({
  tsumugi: "shuraba_talk_tsumugi", minto: "shuraba_talk_minto", rio: "shuraba_talk_rio", ageha: "shuraba_talk_ageha",
  mashiro: "shuraba_talk_mashiro", samechan: "shuraba_talk_samechan", hiyori: "shuraba_talk_hiyori",
  noor: "shuraba_talk_noor",
});
// 遠くに住む恋人（ドバイのヌール）が修羅場に加わる時、開始より前に読むテレビ電話の接続（#2815）。
// 反応（shuraba_noor）は「つながったまま」「聞こえてた」と、はじめの打ち明けを聞いていた前提で書かれている。
// 打ち上げ（ch5-party.js）は、お祝いの着信 ch5_party_noor_call を席を選ぶ前に読む。
export const CH5_CALL_SCENES = Object.freeze({ noor: "shuraba_noor_call" });
const TALK_OWNER = Object.freeze(Object.fromEntries(Object.entries(CH5_TALK_SCENES).map(([id, scene]) => [scene, id])));
const CONFLICT_REACTIONS = Object.values(CH5_CONFLICT_SCENES);
const CONFLICT_CALLS = Object.values(CH5_CALL_SCENES);

// 台本の読み込み対象（ch5.js が FILES に使う）。夢の2場面とテスト専用場面は接続しない。
export const CH5_SCENE_FILES = Object.freeze({
  ch5_main: Object.freeze([
    ...CH5_PROLOGUE.map(scene => scene.id), ...CH5_LEGACY_PROLOGUE.map(scene => scene.id),
    "ch5_unrecorded_day",
    ...CH5_FREE_SCENES.map(scene => scene.id),
    ...Object.values(CH5_GUEST_VISITS),
    ...PREP_TRIAL_IDS.flatMap(trial => [chapterFivePrepScene("trial", trial), chapterFivePrepScene("adjust", trial)]),
    chapterFivePrepScene("keep"), ...PREP_ECHO_IDS, ...SUMI_TRIAL_IDS,
    ...Object.values(CH5_MASHIRO_LOVER_ECHO),
    "ch5_schedule_contact", "ch5_timeout",
    "ch5_lab_intro", "ch5_lab_challenge", "ch5_deadline",
    ...Object.values(CH5_MATCH_SCENES),
    ...CH5_AFTERMATH.map(scene => scene.id),
    ...Object.values(CH5_AFTER_MATCH_OPENINGS), CH5_AFTER_MATCH_TAIL,
  ].filter((id, index, all) => all.indexOf(id) === index)),
  ending: Object.freeze([...CH5_ENDING_IDS, CH5_POST_ENDING.pending]),
  relationship_conflicts: Object.freeze([...CONFLICT_CALLS, CH5_POST_ENDING.open, ...CONFLICT_REACTIONS, CH5_POST_ENDING.close,
    ...Object.values(CH5_TALK_SCENES), CH5_POST_ENDING.aftercare]),
});

const PARTS = Object.freeze(["prologue", "free", "scheduled", "match", "aftermath", "finale", "cleared"]);
const SCHEDULE_BRANCHES = Object.freeze(["decide", "defer"]);
const FINALE_LENGTH = 4;

/**
 * スタッフロールの後の並びとして正しいか（IR32）。空（何も読まない）か、
 * ［（遠くの恋人のテレビ電話の接続）→開始→反応2人以上→謝罪］（打ち上げで済んでいれば無し）→ 話し直しの決意 → 話し直し1人以上。
 * unresolved は、まだ読んでいない話し直しの本人と同じ順（話し直しを読み終えた人から外れる）。
 */
function isValidPostEnding(post) {
  if (!post || typeof post !== "object" || Array.isArray(post)) return false;
  const { scenes, step, unresolved } = post;
  if (!Array.isArray(scenes) || !Array.isArray(unresolved) || !Number.isInteger(step)
    || step < 0 || step > scenes.length || new Set(scenes).size !== scenes.length) return false;
  if (!scenes.length) return step === 0 && !unresolved.length;
  const at = scenes.indexOf(CH5_POST_ENDING.pending);
  const calls = scenes.slice(0, Math.max(at, 0)).findIndex(id => !CONFLICT_CALLS.includes(id));
  const head = scenes.slice(Math.max(calls, 0), Math.max(at, 0));
  // 末尾の締め（aftercare）は任意。足す前に並びを固定した旧保存にはない。
  const tail = scenes.at(-1) === CH5_POST_ENDING.aftercare ? 1 : 0;
  const talks = scenes.slice(at + 1, scenes.length - tail);
  const conflict = !head.length || (head[0] === CH5_POST_ENDING.open && head.at(-1) === CH5_POST_ENDING.close
    && head.length >= 4 && head.slice(1, -1).every(id => CONFLICT_REACTIONS.includes(id)));
  if (at < 0 || !conflict || !talks.length || !talks.every(id => TALK_OWNER[id])) return false;
  const ahead = scenes.slice(step).filter(id => TALK_OWNER[id]).map(id => TALK_OWNER[id]);
  return unresolved.length === ahead.length && unresolved.every((id, index) => id === ahead[index]);
}

const EPILOGUE_IDS = Object.freeze(CH5_ENDING_IDS.filter(id => id.startsWith("epilogue_")));

/**
 * フィナーレの並び: 開始 → 中間 → 日常 → 鉄仮面さんの名乗り。
 * 中間は共通の賄い（ending_normal）。恋人が一人なら、賄いを読んでからその人の後日談を続ける（置き換えない。STK11）。
 * 旧保存の並び（名乗りの無い3場面、賄いを読まずに後日談だけを挟む並び）も引き続き読める。
 */
function isValidFinaleScenes(scenes) {
  if (!Array.isArray(scenes) || new Set(scenes).size !== scenes.length
    || !scenes.every(id => CH5_ENDING_IDS.includes(id)) || scenes[0] !== "ending_start") return false;
  const body = scenes.at(-1) === "ending_salaryman_name" ? scenes.slice(1, -1) : scenes.slice(1);
  if (body.at(-1) !== "ending_daily_smoke") return false;
  const middle = body.slice(0, -1);
  if (middle.length === 1) return middle[0] === "ending_normal" || EPILOGUE_IDS.includes(middle[0]);
  return middle.length === 2 && middle[0] === "ending_normal" && EPILOGUE_IDS.includes(middle[1]);
}

// ---- 章の入口 -----------------------------------------------------------------------
/** 第4章の勝ち側の本線まで終えた保存だけ、帰郷後の初日へ進める。 */
export function canAdvanceToChapterFive(value) {
  return !!value && value.chapter === 4 && value.phase === "cleared"
    && value.flags?._ch4_cleared === true;
}

/** 第4章→第5章の状態遷移はこの関数だけが行う。 */
export function advanceToChapterFive(value) {
  if (!canAdvanceToChapterFive(value)) return false;
  value.chapter = 5;
  value.day += 1;
  value.slot = 0;
  value.phase = "opening";
  value.statsAtChapterStart = { ...value.stats };
  value.flags._ch5 = { startDay: value.day, stage: 0, part: "prologue", titleSeen: false,
    read: {}, scheduleDecision: null, aftermath: 0, finale: 0, finaleScenes: null, won: null,
    secondCup: null, prologueRoute: CH5_TSUMUGI_ROUTE };
  // 台本コメントが名指しする日程フラグ。進行との対応は chapterFiveProgress が検証する。
  value.flags._ch5_match_scheduled = false;
  value.flags._ch5_match_started = false;
  captureChapterStart(value);
  return true;
}

/** 章別 SAVE（part/read/secondCup）の形と確定済み進行を検証する。不正な保存は throw。 */
export function chapterFiveProgress(value) {
  if (value?.chapter !== 5) throw new Error("第5章の保存ではありません");
  const progress = value.flags?._ch5;
  const check = (condition, detail) => {
    if (!condition) throw new ChapterSaveError(5, "第5章の保存地点を確認できません", detail);
  };
  const integer = (number, min, max) => Number.isInteger(number) && number >= min && number <= max;
  check(!!progress, "_ch5");
  check(integer(progress.startDay, 1, Infinity), "_ch5.startDay");
  check(PARTS.includes(progress.part), "_ch5.part");
  // 冒頭の並び（#4253）。無い旧保存は旧来の2場面、tsumugi は新人編から挑戦状までの並び。
  check(progress.prologueRoute === undefined || progress.prologueRoute === CH5_TSUMUGI_ROUTE, "_ch5.prologueRoute");
  const prologue = chapterFivePrologue(progress);
  check(integer(progress.stage, 0, prologue.length)
    && (progress.part === "prologue" ? progress.stage < prologue.length : progress.stage === prologue.length),
    "_ch5.stage / part");
  check(typeof progress.titleSeen === "boolean", "_ch5.titleSeen");
  check(!!progress.read && typeof progress.read === "object" && !Array.isArray(progress.read), "_ch5.read");
  check(progress.scheduleDecision === null || SCHEDULE_BRANCHES.includes(progress.scheduleDecision), "_ch5.scheduleDecision");
  check(integer(progress.aftermath, 0, CH5_AFTERMATH.length)
    && (progress.part === "aftermath" ? progress.aftermath < CH5_AFTERMATH.length
      : !["finale", "cleared"].includes(progress.part)
        || [LEGACY_AFTERMATH_LENGTH, CH5_AFTERMATH.length].includes(progress.aftermath)), "_ch5.aftermath / part");
  check(integer(progress.finale, 0, progress.finaleScenes?.length ?? FINALE_LENGTH)
    && (progress.part !== "finale" || progress.finale < (progress.finaleScenes?.length ?? FINALE_LENGTH))
    && (progress.part !== "cleared" || progress.finale === progress.finaleScenes?.length)
    && (["prologue", "free", "scheduled", "match", "aftermath"].includes(progress.part)
      || progress.finaleScenes !== null || progress.finale === 0), "_ch5.finale / part");
  check((progress.finaleScenes === null || isValidFinaleScenes(progress.finaleScenes))
    && (progress.part !== "finale" || progress.finaleScenes === null || isValidFinaleScenes(progress.finaleScenes))
    && (progress.part !== "cleared" || isValidFinaleScenes(progress.finaleScenes))
    && (progress.part !== "finale" || progress.finaleScenes !== null || progress.finale === 0), "_ch5.finaleScenes / part");
  check(progress.won === null || progress.won === true || progress.won === false, "_ch5.won");
  // U5: 二本目の制作途中は保存しない。無い／null は未制作として読み、二本目の前から作り直す。
  // 勝ち固定だった頃の旧保存にも secondCup が無い。
  check(progress.secondCup == null || isValidSecondCup(progress.secondCup), "_ch5.secondCup");
  // 確定済みの挙手から得る勝敗と won の食い違いだけを拒否し、読込時に票や結果を更新しない。
  check(progress.secondCup == null || progress.won === null
    || progress.won === (secondCupOutcome(progress.secondCup) === "win"), "_ch5.secondCup / won");
  check(!["aftermath", "finale", "cleared"].includes(progress.part) || progress.won !== null, "_ch5.won / part");
  check(((progress.part === "scheduled") === (value.flags._ch5_match_scheduled === true
      && value.flags._ch5_match_started !== true)
      || ["match", "aftermath", "finale", "cleared"].includes(progress.part))
    && (progress.part !== "scheduled" || value.flags._ch5_match_scheduled === true)
    && (!["match", "aftermath", "finale", "cleared"].includes(progress.part)
      || (value.flags._ch5_match_scheduled === true && value.flags._ch5_match_started === true))
    && (!["prologue", "free"].includes(progress.part)
      || (value.flags._ch5_match_scheduled !== true && value.flags._ch5_match_started !== true)),
    "_ch5.part / _ch5_match_scheduled / _ch5_match_started");
  check(progress.part !== "prologue" || progress.scheduleDecision === null, "_ch5.scheduleDecision / part");
  check((progress.part === "cleared") === (value.flags._ch5_cleared === true), "_ch5.part / _ch5_cleared");
  // スタッフロールの後の並び（IR32）。旧保存・決める前には無い。決めるのはスタッフロールを流し終えた後だけ。
  check(progress.postEnding === undefined || (progress.part === "cleared"
    && value.flags[CH5_CREDITS_FLAG] === true && isValidPostEnding(progress.postEnding)), "_ch5.postEnding / part / credits");
  check(progress.tenYears === undefined || (progress.part === "cleared" && progress.won === true
    && value.flags[CH5_CREDITS_FLAG] === true && integer(progress.tenYears, 0, Infinity)), "_ch5.tenYears / win / credits");
  // 試作の記録は任意（旧保存には無い）。あるときは「閉店後の練習」の読了後に限る。
  check(progress.prep === undefined || (!!progress.prep && typeof progress.prep === "object"
    && PREP_TRIAL_IDS.includes(progress.prep.trial)
    && [null, true, false].includes(progress.prep.adjusted) && progress.read[PREP_PRACTICE] === true), "_ch5.prep / read");
  return progress;
}

export const chapterFiveRead = (value, id) => chapterFiveProgress(value).read[id] === true;

// ---- 自由行動と日程 -----------------------------------------------------------------
/** free のあいだ未読の自由場面（昼→夕→夜の順）。free 以外では空。 */
export function chapterFiveFreeRemaining(value) {
  const progress = chapterFiveProgress(value);
  if (progress.part !== "free") return [];
  return freeScenesOf(progress).filter(scene => progress.read[scene.id] !== true);
}

// ---- 閉店後の試作（#1666）-------------------------------------------------------------
/** 試作の記録（{ trial, adjusted }）の写し。未着手なら null。決戦の判定（#1665）の受け口もここ。 */
export function chapterFivePreparation(value) {
  const { prep } = chapterFiveProgress(value);
  return prep ? { ...prep } : null;
}

/** 「閉店後の練習」を読んだが、試作か再調整の選択が済んでいない自由行動か。 */
export function chapterFivePrepPending(value) {
  const progress = chapterFiveProgress(value);
  return progress.part === "free" && progress.read[PREP_PRACTICE] === true
    && (progress.prep === undefined || progress.prep.adjusted === null);
}

/**
 * 博士に連絡できる（勝負の日を決められる）自由行動か。2026-12-26 オーナー「挑戦はいつでもできる」: 閉店後の練習や試作を
 * 終えていなくてもよい（2026-11-20 の「準備の区切りの後から」を更新）。準備の結果は、終えた分だけ勝負の二杯目に返る。
 * 期限は章内日90日目（#5525）。日を決めるまで日常ループの untilDay は期限の日で、90日目の朝に強制で勝負になる。
 * 読むだけで保存は変えない。
 */
export function chapterFiveCallOpen(value) {
  if (value?.chapter !== 5) return false;
  let progress;
  try { progress = chapterFiveProgress(value); } catch { return false; } // 地図を出すだけの判定なので、読めない保存では止めない
  return progress.part === "free" && !chapterFiveDeadlineReached(value);
}
/** 博士の期限（勝負の最終日）の通算日。第5章の開始日から CHAPTER_FIVE_DEADLINE_DAY 日目。開始日が読めなければ null。 */
export function chapterFiveDeadlineDay(value) {
  const startDay = value?.flags?._ch5?.startDay;
  return Number.isInteger(startDay) && startDay > 0
    ? startDay + CHAPTER_FIVE_DEADLINE_DAY - 1
    : null;
}

/** 90日目以降は、新しい日程の予約も、決まった日程の取り消しもできない。 */
export function chapterFiveDeadlineReached(value) {
  const deadline = chapterFiveDeadlineDay(value);
  return value?.chapter === 5 && deadline !== null && value.day >= deadline;
}

/** 期限を迎えた自由行動は、旧版で期限の電話を読んで取り消した保存も含め、当日の勝負へ進める（#5525）。 */
export function chapterFiveDeadlineDue(value) {
  if (!chapterFiveDeadlineReached(value)) return false;
  let progress;
  try { progress = chapterFiveProgress(value); } catch { return false; } // 画面を出すだけの判定なので、読めない保存では止めない
  return progress.part === "free";
}

/** 期限の朝は日常の行動枠を使わずに帰郷する。電話の読了後や会場入り直後の旧保存も店にそろえる。 */
export function returnForChapterFiveDeadline(value) {
  if (!chapterFiveDeadlineReached(value)) return null;
  const from = value.flags._ch2_region;
  if (from !== "tokyo" && from !== "dubai") return null;
  const { part, matchDay } = chapterFiveProgress(value);
  const due = part === "free" || part === "match" || (part === "scheduled" && value.day >= matchDay);
  if (!due) return null;
  if (from === "dubai") recordDubaiReturn(value); // 既に往復分の切符を使っている
  value.flags._ch2_region = "home";
  return from;
}

/** 挑む場所の知らせ（自由行動の最初の地図で一度）。 */
export const CH5_CALL_OPEN_NOTE = "博士への挑戦は、いつでもできる。柚ヶ谷の研究所か、自宅の電話で。";

export const canAffordChapterFivePrepTrial = value => value.stamina >= CH5_PREP_TRIAL_STAMINA;

/** 試作の場面を読み終えたら、体力の消費と試作の記録を確定する。 */
export function recordChapterFivePrepTrial(value, trial) {
  const progress = chapterFiveProgress(value);
  if (!chapterFivePrepPending(value) || progress.prep !== undefined || !PREP_TRIAL_IDS.includes(trial)
    || !canAffordChapterFivePrepTrial(value)) return false;
  progress.prep = { trial, adjusted: null };
  value.stamina -= CH5_PREP_TRIAL_STAMINA;
  return true;
}

/** スミさんの返答を受けて、直したか（true）そのまま覚えたか（false）を保存する。 */
export function recordChapterFivePrepAdjustment(value, adjusted) {
  const progress = chapterFiveProgress(value);
  if (!chapterFivePrepPending(value) || progress.prep === undefined || typeof adjusted !== "boolean") return false;
  progress.prep.adjusted = adjusted;
  return true;
}

/**
 * 場面の末尾に続けて読む、試作の返り（二杯目の前の手応え／帰店後のスミさんの返答）。
 * 試作と再調整を終えた保存だけ。勝敗はここでは決めない（#1665）。
 */
export function chapterFivePrepEcho(value, id) {
  const { prep } = chapterFiveProgress(value);
  if (!prep || prep.adjusted === null) return [];
  // 決戦前の実制作練習（#2020 F）で講評まで読んだ一台は、試作の返りの後に一行続ける
  if (id === CH5_MATCH_SCENES.beforeSecond) return [prepEchoId("recall", prep), ...sumiTrialRecall(value)];
  if (id === CH5_AFTERMATH[CH5_AFTERMATH.length - 1].id) return [prepEchoId("answer", prep)];
  return [];
}

// ---- 恋人のましろの来訪（#2024 A2・2026-11-05 オーナー決定 (B)）---------------------------
// 話し直すまでは、訪問の続きも節目のLIMEも止める。ほかの友人の連絡はそのまま。
const waitingForTalk = (value, id) => !!value?.flags?._story_shuraba_unresolved && !!value.lovers?.includes(id);

// ましろは東京に住むので、mukaiでの交流（mashiro-time.js）と別に、地元のtonariを一度だけ訪ねる日に
// 恋人の節目（lover_mashiro_lv*）を思い出す。
// 恋人のときだけ訪問の末尾に続きを読み（読了の確定は親場面と一緒）、未読の節目があれば思い出す一拍を足す。
// 節目そのものは読了・確定の後に ch5-daily.js が readLoverMilestone で一つだけ読む。フラグ・保存項目は増やさない。
/** 場面の末尾に続ける恋人の台本。milestoneDue＝ましろに未読の節目がある（romance.js の loverMilestoneDue）。 */
export function chapterFiveLoverEcho(value, id, { milestoneDue = false } = {}) {
  if (id !== "ch5_free_mashiro_visit" || !value?.lovers?.includes("mashiro") || waitingForTalk(value, "mashiro")) return [];
  return milestoneDue ? [CH5_MASHIRO_LOVER_ECHO.visit, CH5_MASHIRO_LOVER_ECHO.memory] : [CH5_MASHIRO_LOVER_ECHO.visit];
}

// ---- 節目の LIME（#1668 2-8）--------------------------------------------------------
// 本文は data/lime_messages.json の chapter:5・trigger_condition:"ch5_milestone"（朝の配信では届かない）。
// 第5章で実際に会った場面（after_scene）を読み、連絡先を交換済みの相手からだけ届く。一斉の応援にしない。
export const CH5_LIME_CONDITION = "ch5_milestone";
export const CH5_LIME_MILESTONES = Object.freeze({
  prep: "prep",               // 日程が決まった夜（scheduled のカード）
  afterMatch: "after_match",  // 勝負のあと、tonari へ戻る前（後日談の最後の場面のカード）
});

function limeMilestoneOpen(progress, milestone) {
  if (milestone === CH5_LIME_MILESTONES.prep) return progress.part === "scheduled";
  if (milestone === CH5_LIME_MILESTONES.afterMatch) {
    return progress.part === "aftermath" && CH5_AFTERMATH[progress.aftermath]?.id === "ch5_return_to_tonari";
  }
  return false;
}

/**
 * 今の節目で届ける LIME（台本の順）。読み終えた（done）ものは再送しない。
 * hasContact は連絡先の判定（daily/spots.js）。ここでは連絡先を追加しない。
 */
export function chapterFiveLimeDue(value, milestone, messages, hasContact) {
  const progress = chapterFiveProgress(value);
  if (!limeMilestoneOpen(progress, milestone) || !Array.isArray(messages)) return [];
  const done = new Set((value.inbox || []).filter(item => item?.done).map(item => item.originId || item.id));
  return messages.filter(m => m?.chapter === 5 && m.trigger_condition === CH5_LIME_CONDITION
    && m.milestone === milestone && CH5_FREE_SCENES.some(scene => scene.id === m.after_scene)
    && progress.read[m.after_scene] === true && !done.has(m.id) && !waitingForTalk(value, m.sender) && hasContact(m.sender));
}

/** 連絡で先送りを選んだ直後の保存か（復帰時に ch5_timeout を先に消化するための判定）。 */
export function chapterFiveTimeoutPending(value) {
  const progress = chapterFiveProgress(value);
  return progress.part === "free" && progress.scheduleDecision === "defer";
}

/**
 * ch5_schedule_contact の選択（日を決める／まだ決めない）。保存するだけで、場面の確定は
 * completeChapterFiveScene 側が行う（ch4 の recordChapterFourStrategy と同じ位置づけ）。
 */
export function recordChapterFiveScheduleDecision(value, branch) {
  const progress = chapterFiveProgress(value);
  if (progress.part !== "free" || chapterFiveDeadlineReached(value) || !SCHEDULE_BRANCHES.includes(branch)) return false;
  progress.scheduleDecision = branch;
  return true;
}

/** U1 の入場境界。会場入りの確認または期限の朝の電話で part=match に進める。二本目の制作開始とは別。 */
export function beginChapterFiveMatch(value) {
  const progress = chapterFiveProgress(value);
  if (progress.part !== "scheduled") return false;
  progress.part = "match";
  progress.closeAudienceVote = true;
  // 会場に入った時の基準で固定。入場済みの保存を読み込んでも判定は変えない。
  if (value.growth?.levelVersion) progress.levelAudienceVote = CH5_LEVEL_VOTE_VERSION;
  value.flags._ch5_match_started = true;
  value.phase = "tournament";
  return true;
}

// ---- 試合 ---------------------------------------------------------------------------
// 正本（brand/story_and_structure.md「同じ葉で二本」）: 同じ観客が一本目・二本目の両方を吸い、それぞれ良かった方へ
// 挙手する。二本の合計票で勝敗を決める。審査員の採点や恋愛人数の加点は持ち込まない。
// 一本目は台本で確定する固定票（実制作なし）。二本目だけ、はじめが実際に作った一台の出来で挙手が動く。
export const CH5_AUDIENCE = 40;
export const CH5_LEVEL_VOTE_VERSION = 3;
// 版2で熟練度の直接加点を半減。投票規則が変わっても、入場済みの一台には当時の倍率を使う。
export const chapterFiveReducedMastery = version => version === 2 || version === CH5_LEVEL_VOTE_VERSION;
export const CH5_FIRST_CUP_VOTES = Object.freeze({ hajime: 19, machine: 21 });
// 9000 も吸う速さに合わせて調整するので、どれだけ良い一台でも二本目の挙手は一方的にならない。
const SECOND_CUP_VOTES = Object.freeze({ min: 4, max: 26 });
const SECOND_CUP_CATEGORIES = Object.freeze(["steady", "recovered", "offband", "unknown", "failed"]);

/**
 * 二本目の出来（finalize の総合 0〜100）→ はじめへの挙手数。
 * 版3は提供から最後まで適温なら95.5で逆転。途中で外して戻せば1票、最後が適温外なら2票ぶん厳しくなる。
 * 技を覚えた時期や現在のレベルを見て相手を強くしない。提供できなかった一台は最少。
 */
export function chapterFiveSecondCupVotes(total, failed = false, closeAudienceVote = true, levelAudienceVote = false, category = "unknown") {
  if (failed || !Number.isFinite(total)) total = 0;
  // 記録のない一台には温度の乱れを仮定しない。旧決戦は入場時の基準を維持する。
  let winScore = 85;
  if (levelAudienceVote === true) winScore = 93;
  if (levelAudienceVote === 2) winScore = 95;
  if (levelAudienceVote === CH5_LEVEL_VOTE_VERSION) {
    winScore = 95.5;
    if (category === "recovered") winScore += 2;
    if (category === "offband") winScore += 4;
  }
  // 21票で合計同数。逆転ラインを含め、2点ごとに1票。
  const votes = CH5_FIRST_CUP_VOTES.machine + 1 + Math.floor((Math.max(0, Math.min(100, total)) - winScore) / 2);
  const original = Math.max(SECOND_CUP_VOTES.min, Math.min(SECOND_CUP_VOTES.max, votes));
  if (!closeAudienceVote) return original; // 入場済みの旧セーブは元の換算で二本目を作る。
  // 一本目の2票差を返す21票を中心に、開いた差は3票につき1票ぶん縮める。
  const tie = CH5_FIRST_CUP_VOTES.machine;
  const margin = original - tie;
  return tie + Math.sign(margin) * Math.ceil(Math.abs(margin) * 2 / 3);
}

function cleanSecondCupMix(mix) {
  if (!mix || typeof mix !== "object" || Array.isArray(mix)) return null;
  const entries = Object.entries(mix).filter(([id, grams]) => typeof id === "string" && id && Number.isFinite(grams) && grams > 0);
  return entries.length ? Object.fromEntries(entries) : null;
}

function isValidSecondCupMix(mix) {
  if (!mix || typeof mix !== "object" || Array.isArray(mix)) return false;
  const entries = Object.entries(mix);
  return entries.length > 0 && entries.every(([id, grams]) => typeof id === "string" && id && Number.isFinite(grams) && grams > 0);
}

function isValidSecondCup(cup) {
  const count = number => Number.isInteger(number) && number >= 0 && number <= CH5_AUDIENCE;
  return !!cup && typeof cup === "object"
    && Number.isFinite(cup.total) && cup.total >= 0 && cup.total <= 100
    && SECOND_CUP_CATEGORIES.includes(cup.category)
    && count(cup.votes?.hajime) && count(cup.votes?.machine)
    && cup.votes.hajime + cup.votes.machine === CH5_AUDIENCE
    && (cup.review === undefined || (Array.isArray(cup.review) && cup.review.length <= 2
      && cup.review.every(text => typeof text === "string")))
    && (cup.mix === undefined || isValidSecondCupMix(cup.mix));
}

const secondCupTally = cup => ({
  hajime: CH5_FIRST_CUP_VOTES.hajime + cup.votes.hajime,
  machine: CH5_FIRST_CUP_VOTES.machine + cup.votes.machine,
});

function secondCupOutcome(cup) {
  const tally = secondCupTally(cup);
  return tally.hajime > tally.machine ? "win" : tally.hajime === tally.machine ? "tie" : "loss";
}

/** 保存済みの二本の挙手（一本目・二本目・合計）を読む。二本目が未制作なら null。 */
export function chapterFiveVoteTally(value) {
  const cup = chapterFiveProgress(value).secondCup;
  if (cup == null) return null;
  return { first: { ...CH5_FIRST_CUP_VOTES }, second: { ...cup.votes }, total: secondCupTally(cup) };
}

/**
 * 二本目の投票確定境界。制作完了後、一度だけ観客の挙手を secondCup に記録する。
 * 二本目の前の場面を読み終え、まだ記録が無い試合だけ受け付ける。
 * total は finalize の総合、category は調整実績の区分（naruTastingCategory と同じ土台）か "failed"。
 */
export function recordChapterFiveSecondCup(value, { total, category, failed = false, review = [], mix = null }) {
  const progress = chapterFiveProgress(value);
  if (progress.part !== "match" || progress.secondCup != null
    || progress.read[CH5_MATCH_SCENES.beforeSecond] !== true
    || progress.read[CH5_MATCH_SCENES.win] === true || progress.read[CH5_MATCH_SCENES.loss] === true) return false;
  const score = failed ? 0 : Math.round(Math.max(0, Math.min(100, Number(total))) * 10) / 10;
  const kind = failed ? "failed" : category;
  if (!Number.isFinite(score) || !SECOND_CUP_CATEGORIES.includes(kind)) return false;
  const hajime = chapterFiveSecondCupVotes(score, failed, progress.closeAudienceVote === true, progress.levelAudienceVote, kind);
  progress.secondCup = { total: score, category: kind, votes: { hajime, machine: CH5_AUDIENCE - hajime } };
  // 結果カードの「今回よかったこと／次に変える一つ」。旧保存には無いので任意（#1909）。
  const lines = Array.isArray(review) ? review.filter(text => typeof text === "string" && text).slice(0, 2) : [];
  if (lines.length) progress.secondCup.review = lines;
  // フレーバーカード用の実配合。旧保存には無いので任意。
  const usedMix = cleanSecondCupMix(mix);
  if (usedMix) progress.secondCup.mix = usedMix;
  return true;
}

/**
 * SHISHA-9000 との勝敗。"win" / "tie" / "loss"。二本目が未制作なら null。
 * 二本目の記録が無いまま勝ちの場面を読んだ旧保存（勝ち固定の頃）だけは "win" として続きを読ませる。
 */
export function chapterFiveMatchOutcome(value) {
  const progress = chapterFiveProgress(value);
  if (progress.secondCup != null) return secondCupOutcome(progress.secondCup);
  if (progress.read[CH5_MATCH_SCENES.win] === true) return "win";
  return null;
}

// ---- 勝負のあと（後日談）-------------------------------------------------------------
/** 「勝負のあと」前半の台本。勝敗と、二台目で9000の挙手が一台目より減ったかで決まる（保存済みの挙手を読むだけ）。 */
function afterMatchOpening(progress) {
  const cup = progress.secondCup;
  // 二本目の記録が無いのは勝ち固定の頃の旧保存だけ（負け・同数は記録なしでは確定できない）。
  const outcome = cup != null ? secondCupOutcome(cup) : progress.won === false ? "loss" : "win";
  if (outcome === "win") return CH5_AFTER_MATCH_OPENINGS.win;
  if (outcome === "tie") return CH5_AFTER_MATCH_OPENINGS.tie;
  return cup != null && cup.votes.machine < CH5_FIRST_CUP_VOTES.machine
    ? CH5_AFTER_MATCH_OPENINGS.lossClose : CH5_AFTER_MATCH_OPENINGS.loss;
}

function aftermathScene(progress) {
  const scene = CH5_AFTERMATH[progress.aftermath];
  return progress.aftermath === 0 ? Object.freeze({ ...scene, id: afterMatchOpening(progress) }) : scene;
}

/** 後日談で今読む場面（{ id, label, location }）。前半は勝敗に合う台本のID。後日談の外では null。 */
export function chapterFiveAftermathScene(value) {
  const progress = chapterFiveProgress(value);
  return progress.part === "aftermath" ? aftermathScene(progress) : null;
}

/** 場面の末尾に必ず続ける台本（勝敗で分かれる「勝負のあと」前半の、共通の締め）。読了の確定は親場面と一緒。 */
export function chapterFiveSceneTail(id) {
  return Object.values(CH5_AFTER_MATCH_OPENINGS).includes(id) ? [CH5_AFTER_MATCH_TAIL] : [];
}

// ---- フィナーレ ---------------------------------------------------------------------
/**
 * エンディングの context（story_routes の location_contract 準拠。#517）。runner はこれで selectStoryEnding を呼ぶ。
 * オーナー決定（2026-10-30）: 9000の勝負のあと、恋人がいれば後日談を足す。
 * - 恋人は保存の lovers（告白の返事で交際した人）だけ。好感度から作らない。
 * - 第5章は全員が帰郷後で、渡航中の人はいない。epilogue_* はどれも「別の日」に本人の部屋や店で会う場面なので、
 *   その場面自体が会う約束になる。よって恋人を present/accepted に入れる。
 * - 恋人が2人以上・未解決の修羅場があれば、selectStoryEnding が ending_normal を選ぶ（progression_contract.epilogue:
 *   複数交際は共通のエンディング→スタッフロール→本格的な修羅場）。修羅場と話し直しはスタッフロールの後（chapterFivePostEndingPlan）。
 */
export function chapterFiveEndingContext(routes, value) {
  const lovers = [...new Set(value.lovers || [])].filter(id => routes.heroine_ids.includes(id));
  return { present: lovers, accepted: lovers, unresolved: [] };
}

/**
 * エンディングの再生順を固定する。旧保存の3場面も引き続き読める。
 * runner は chapterFiveEndingContext で selectStoryEnding を呼び、その結果をここへ渡す。
 * 一度固定した順は保存に残るので、恋人の状態が後から変わっても読みかけのフィナーレは差し替えない。
 */
export function beginChapterFiveFinale(value, scenes) {
  const progress = chapterFiveProgress(value);
  if (progress.part !== "finale" || progress.finaleScenes !== null || progress.finale !== 0) return false;
  if (!isValidFinaleScenes(scenes)) return false;
  progress.finaleScenes = [...scenes];
  return true;
}

// ---- 読了の確定 ---------------------------------------------------------------------
// ---- スタッフロール（#517）--------------------------------------------------------------
// フィナーレを読み終えた（cleared）あと、スタッフロールを最後まで流したかだけを保存に持つ。
// 途中で閉じたら次の再開でもう一度流す。流し終えたら以後の再開は完了カード（第五章・完）。
export const CH5_CREDITS_FLAG = "_ch5_staff_roll_done";

/** スタッフロールをまだ流し終えていないか（cleared のときだけ true になりうる） */
export function chapterFiveCreditsPending(value) {
  return chapterFiveProgress(value).part === "cleared" && value.flags[CH5_CREDITS_FLAG] !== true;
}

/** スタッフロールを流し終えたことを確定する。cleared 以外・確定済みなら何もしない。 */
export function recordChapterFiveCredits(value) {
  if (!chapterFiveCreditsPending(value)) return false;
  value.flags[CH5_CREDITS_FLAG] = true;
  // 勝利時のみ。話し直しがあればそちらを先に読む。旧保存は完了カードから任意で読める。
  const progress = chapterFiveProgress(value);
  if (progress.won) progress.tenYears = 0;
  return true;
}

// ---- スタッフロールの後の修羅場と話し直し（IR32）---------------------------------------
// progression_contract: 複数交際は共通のエンディング→スタッフロール→本格的な修羅場。同席した恋人の反応→はじめの謝罪→
// 話し直しの決意（ending_relationship_pending）→ 本人が決めた日に一人ずつ話し直す（romance[id].talk）。
// 話し直しを読み終えた恋人から未解決（location_contract.unresolved）を外し、全員済めば _story_shuraba_unresolved も外す。
// 許した・別れたことにはしない（台本どおり返事は本人に残る）。一人の甘い後日談（epilogue_*）へは進まない。
// 並びはスタッフロールを流し終えた後に一度だけ保存へ固定する（postEnding）。読んでいる途中のLOADは同じ場面から。
const PARTY_DONE_FLAG = "_ch5_after_party"; // ch5-party.js の PARTY_FLAG（打ち上げを読み終えた）
const PARTY_CONFLICT_FLAG = "_ch5_party_conflict"; // ch5-party.js の PARTY_CONFLICT_FLAG（打ち上げで反応まで読んだ恋人）
const PARTY_SUMI_COVER_FLAG = "_ch5_party_sumi_cover"; // ch5-party.js の PARTY_SUMI_COVER_FLAG（打ち上げの修羅場の後にスミさんの締めを読んだ）

/**
 * スタッフロールの後の context。第5章は全員が帰郷後なので、恋人は全員「後日のtonari」に来られる（chapterFiveEndingContext と同じ）。
 * 打ち上げ（ch5-party.js）で修羅場が起きていれば、その席で反応まで読んだ恋人は、修羅場を二度起こさず（PTY04）
 * 未解決として話し直しだけへ進む。打ち上げの後に恋人になった相手（持ち越しの告白・IR33）は反応を読んでいないので
 * 反応済みにはせず、ふつうのスタッフロールの後と同じく「その場の恋人」として数える（#2815。2人以上なら修羅場から、
 * 1人なら決意の場面で本人に打ち明ける。読んでいない反応を引用する話し直しには送らない）。
 * 旧保存（反応まで読んだ恋人の記録 _ch5_party_conflict が無い打ち上げ済みの修羅場）は区別できないので、
 * 従来どおり現在の恋人全員を反応済みとする（反応を二度読ませない側に倒す）。
 */
export function chapterFivePostEndingContext(routes, value) {
  const lovers = [...new Set(value.lovers || [])].filter(id => routes.heroine_ids.includes(id));
  const confronted = value.flags?.[PARTY_DONE_FLAG] === true && value.flags?._story_shuraba_unresolved === true;
  if (!confronted) return { present: lovers, unresolved: [] };
  const record = value.flags?.[PARTY_CONFLICT_FLAG];
  const reacted = Array.isArray(record) ? new Set(record) : new Set(lovers);
  return { present: lovers.filter(id => !reacted.has(id)), unresolved: lovers.filter(id => reacted.has(id)) };
}

/** 保存した読了記録に合わせて本文を選ぶ。場面IDと既読の単位は変えない。 */
export function chapterFiveRelationshipDialogue(value, source) {
  const id = source?.dialogue_id;
  if (id === "ch5_free_mashiro_visit" && waitingForTalk(value, "mashiro"))
    return { ...source, lines: source.branches.after_conflict };
  if (id === "epilogue_rio" && !value.loverEventsSeen?.includes("lover_rio_lv5"))
    return { ...source, lines: source.branches.early };
  // 後日談に、本人との初デート（Lv1）を実際に読んだ保存だけ、その日の記憶を返す一言を挟む（#5260）。未読・旧保存では現稿。
  const firstDate = who => !!value.loverEventsSeen?.includes(`lover_${who}_lv1`);
  const after = (lines, anchor, extra) => extra?.length ? lines.flatMap(line => line.id === anchor ? [line, ...extra] : [line]) : lines;
  if (id === "epilogue_tsumugi" && firstDate("tsumugi"))
    return { ...source, lines: after(source.lines, "tsumugi_walk_hands", source.branches?.first_date_turn) };
  if (id === "epilogue_minto" && firstDate("minto"))
    return { ...source, lines: after(source.lines, "minto_take_hand", source.branches?.first_date_hands) };
  if (id === "epilogue_noor") {
    let lines = source.lines;
    if (Number.isInteger(value.flags?._ch5_noor_calls?.ch5_noor_call_morning)) lines = after(lines, "noor_wait_together", source.branches.morning_call);
    if (firstDate("noor")) lines = after(lines, "noor_trace_grain", source.branches.seven_two);
    // 「黙った時だけ、それで呼んで」と約束したデートの読了が必要。絆Lvや別のLv4会話では代用しない。
    if (value.loverEventsSeen?.includes("lover_noor_lv4")) lines = after(lines, "noor_take_hand", source.branches.quiet_name);
    return lines === source.lines ? source : { ...source, lines };
  }
  if (id === CH5_POST_ENDING.pending && Array.isArray(value.flags?.[PARTY_CONFLICT_FLAG])) {
    // 反応済みが記録されている保存だけ。追加が二人以上なら直前の修羅場で打ち明けている。
    const { present, unresolved } = chapterFivePostEndingContext({ heroine_ids: Object.keys(CH5_CONFLICT_SCENES) }, value);
    if (unresolved.length && present.length === 1) {
      const { disclose, [`late_${present[0]}`]: reply } = source.branches;
      return { ...source, lines: [...disclose, ...reply, ...source.lines] };
    }
  }
  return source;
}

/** スタッフロールの後に読む並び（{ kind, scenes, unresolved }）。話し直す相手がいなければ空（kind "none"）。 */
export function chapterFivePostEndingPlan(routes, value) {
  const result = selectPostEndingConflict(routes, value, chapterFivePostEndingContext(routes, value));
  if (!result.talks?.length) return { kind: "none", scenes: [], unresolved: [] };
  // 遠くの恋人は、修羅場の開始（はじめの打ち明け）より前にテレビ電話をつなぐ（反応が「聞こえてた」と受ける）
  const calls = result.kind === "conflict" ? result.participants.map(id => CH5_CALL_SCENES[id]).filter(Boolean) : [];
  // スミさんの締め（aftercare）は、打ち上げの修羅場の後で読み終えていれば足さない（二度読まない。2026-12-05 オーナー指示・Issue #4690）。
  // 旧保存（打ち上げの修羅場を済ませているが、この印が無い）は、従来どおりスタッフロールの後に足す。
  const aftercare = value.flags?.[PARTY_SUMI_COVER_FLAG] === true ? [] : [CH5_POST_ENDING.aftercare];
  return { kind: result.kind, scenes: [...calls, ...result.scenes, ...result.talks, ...aftercare],
    unresolved: [...result.unresolved] };
}

/** スタッフロールを流し終え、スタッフロールの後の並びをまだ決めていないか。 */
export function chapterFivePostEndingUndecided(value) {
  const progress = chapterFiveProgress(value);
  return progress.part === "cleared" && value.flags[CH5_CREDITS_FLAG] === true && progress.postEnding === undefined;
}

/** 並びを保存へ固定する。スタッフロールの後で、まだ決めていない時だけ。一度決めたら差し替えない。 */
export function beginChapterFivePostEnding(value, plan) {
  if (!chapterFivePostEndingUndecided(value) || !Array.isArray(plan?.scenes) || !Array.isArray(plan?.unresolved)) return false;
  const post = { scenes: [...plan.scenes], step: 0, unresolved: [...plan.unresolved] };
  if (!isValidPostEnding(post)) return false;
  chapterFiveProgress(value).postEnding = post;
  return true;
}

/** 次に読むスタッフロールの後の場面（{ id, talk, index, total }）。無い・済んだ・未決なら null。 */
export function chapterFivePostEndingNext(value) {
  const { postEnding: post } = chapterFiveProgress(value);
  if (!post || post.step >= post.scenes.length) return null;
  const id = post.scenes[post.step];
  const talks = post.scenes.filter(scene => TALK_OWNER[scene]);
  return { id, talk: TALK_OWNER[id] || null, index: talks.indexOf(id) + 1, total: talks.length };
}

/**
 * スタッフロールの後の修羅場に同席している恋人（反応の場面が並びにある人。修羅場が無い並びでは空）。
 * 視線のカットイン（motions/gaze.js）に出す人。遠くの恋人（ヌール）はテレビ電話の画面越し（remote）。
 */
export function chapterFivePostEndingCast(value) {
  const scenes = chapterFiveProgress(value).postEnding?.scenes || [];
  return Object.entries(CH5_CONFLICT_SCENES).filter(([, scene]) => scenes.includes(scene))
    .map(([id]) => ({ id, remote: !!CH5_CALL_SCENES[id] }));
}

/** 修羅場の空気（core/scene-mood.js の "dread"）で読む場面: 開始・恋人ごとの反応・謝罪。 */
export const chapterFivePostEndingTense = (id) => id === CH5_POST_ENDING.open || id === CH5_POST_ENDING.close || CONFLICT_REACTIONS.includes(id);

/** まだ話し直していない恋人（location_contract.unresolved）。並びを決める前は空。 */
export function chapterFivePostEndingUnresolved(value) {
  return [...(chapterFiveProgress(value).postEnding?.unresolved || [])];
}

/** スタッフロールの後の場面の読了を確定する。今読むべき場面だけ。話し直しを読んだ恋人を未解決から外す。 */
export function completeChapterFivePostEnding(value, id) {
  const next = chapterFivePostEndingNext(value);
  if (!next || next.id !== id) return false;
  const progress = chapterFiveProgress(value);
  const post = progress.postEnding;
  progress.read[id] = true;
  post.step += 1;
  if (next.talk) {
    post.unresolved = post.unresolved.filter(other => other !== next.talk);
    if (!post.unresolved.length) delete value.flags._story_shuraba_unresolved;
  }
  return true;
}

/**
 * 真エンドに到達したか（周回の解放条件。#1228「解放条件は真エンド到達」）。
 * 真エンド＝9000との決着→フィナーレ→スタッフロール（#517 の決着後の流れ・RTP04）。別の真ENDは作らない。
 * 勝敗は問わない読み方にしている: #517 の「9000に勝てば」は第5章が勝ち固定だった時期の言葉で、
 * その後の progression_contract.loss で負け・同数も同じ後日談とフィナーレへ続くようになった。
 * 勝ちだけにする場合は、この条件に `&& progress.won === true` を足すだけでよい。
 */
export function chapterFiveTrueEndReached(value) {
  const progress = chapterFiveProgress(value);
  return progress.part === "cleared" && value.flags[CH5_CREDITS_FLAG] === true;
}

/** 読了を確定する唯一の入口。今のpartで再生してよい場面だけ受け付ける。 */
export function completeChapterFiveScene(value, id) {
  const progress = chapterFiveProgress(value);
  const { part } = progress;
  if (part === "prologue") {
    const prologue = chapterFivePrologue(progress);
    if (prologue[progress.stage]?.id !== id) return false;
    progress.read[id] = true;
    progress.stage += 1;
    if (progress.stage === prologue.length) {
      progress.part = "free";
      value.phase = "daily";
    }
    return true;
  }
  if (part === "free") {
    if (freeScenesOf(progress).some(scene => scene.id === id)) {
      if (progress.read[id] === true) return false;
      progress.read[id] = true;
      return true;
    }
    if (id === "ch5_unrecorded_day") {
      if (progress.read[id] === true) return false;
      progress.read[id] = true;
      return true;
    }
    if (id === "ch5_schedule_contact") {
      // runner が先に recordChapterFiveScheduleDecision で選択を保存している場面だけ確定できる。
      if (progress.scheduleDecision === null || chapterFiveDeadlineReached(value)) return false;
      progress.read[id] = true;
      if (progress.scheduleDecision === "decide") {
        progress.part = "scheduled";
        value.flags._ch5_match_scheduled = true;
        // 勝負は翌日（店の休業日）。日常ループはこの日の朝で終わる（#2033・Q11/Q15）。
        progress.matchDay = value.day + 1;
        // phase は state.js の列挙（opening|daily|tournament|aftermath|cleared）に収め、
        // 日程が決まっただけでは進めない。試合開始（beginChapterFiveMatch）で tournament になる。
      }
      // defer のときは free のまま。ch5_timeout の確定で scheduleDecision を戻す。
      return true;
    }
    if (id === "ch5_lab_intro") {
      // 研究所の初回訪問（#5525）。読むだけで進行は変えない。
      if (progress.read[id] === true) return false;
      progress.read[id] = true;
      return true;
    }
    if (id === "ch5_lab_challenge") {
      // 研究所で挑むときも、電話と同じく runner が先に recordChapterFiveScheduleDecision で "decide" を保存している場面だけ確定できる。
      if (progress.scheduleDecision !== "decide" || chapterFiveDeadlineReached(value)) return false;
      progress.read[id] = true;
      progress.part = "scheduled";
      value.flags._ch5_match_scheduled = true;
      // 勝負は翌日（店の休業日）。電話で決めたときと同じ。
      progress.matchDay = value.day + 1;
      return true;
    }
    if (id === "ch5_deadline") {
      // 章内日90日目の強制の勝負（#5525）。その日がそのまま勝負の日になる。
      if (!chapterFiveDeadlineDue(value)) return false;
      progress.read[id] = true;
      progress.scheduleDecision = null;
      progress.part = "scheduled";
      value.flags._ch5_match_scheduled = true;
      progress.matchDay = value.day;
      return true;
    }
    if (id === "ch5_timeout") {
      if (!chapterFiveTimeoutPending(value)) return false;
      progress.read[id] = true;
      progress.scheduleDecision = null;
      return true;
    }
    return false;
  }
  if (part === "scheduled") {
    // 期限より前に「日程を取り消す」を選んだときだけ自由行動に戻れる。
    if (id !== "ch5_timeout" || chapterFiveDeadlineReached(value)) return false;
    progress.read[id] = true;
    progress.part = "free";
    value.flags._ch5_match_scheduled = false;
    progress.scheduleDecision = null;
    delete progress.matchDay; // 日程は白紙。日常ループは博士の期限までに戻る。
    value.phase = "daily";
    return true;
  }
  if (part === "match") {
    const sequence = [CH5_MATCH_SCENES.arrival, CH5_MATCH_SCENES.firstCup, CH5_MATCH_SCENES.beforeSecond];
    const next = sequence.find(sceneId => progress.read[sceneId] !== true);
    if (next !== undefined) {
      if (id !== next) return false;
      progress.read[id] = true;
      return true;
    }
    if (id === CH5_MATCH_SCENES.win) {
      if (progress.read[CH5_MATCH_SCENES.win] === true
        || progress.read[CH5_MATCH_SCENES.loss] === true) return false;
      // 二本の合計で上回ったときだけ（台本コメント: 僅差一勝一敗を理由なく勝利にはしない）。
      if (chapterFiveMatchOutcome(value) !== "win") return false;
      progress.read[id] = true;
      return true;
    }
    if (id === CH5_MATCH_SCENES.afterglow) {
      // 余韻は勝ち側のみ（台本コメント）。result の後にだけ入り、確定で後日談へ。
      if (progress.read[CH5_MATCH_SCENES.win] !== true) return false;
      progress.read[id] = true;
      progress.won = true;
      progress.part = "aftermath";
      value.phase = "aftermath";
      return true;
    }
    if (id === CH5_MATCH_SCENES.loss) {
      // 負け/同数は勝利フラグなしで後日談へ続く（progression_contract.loss）。
      if (progress.read[CH5_MATCH_SCENES.win] === true
        || progress.read[CH5_MATCH_SCENES.loss] === true) return false;
      if (!["loss", "tie"].includes(chapterFiveMatchOutcome(value))) return false;
      progress.read[id] = true;
      progress.won = false;
      progress.part = "aftermath";
      value.phase = "aftermath";
      return true;
    }
    return false;
  }
  if (part === "aftermath") {
    // 前半は勝敗に合う台本だけを確定できる（負けた保存で勝ちの台本を読んだことにしない）。
    if (aftermathScene(progress).id !== id) return false;
    progress.read[id] = true;
    progress.aftermath += 1;
    if (progress.aftermath === CH5_AFTERMATH.length) {
      progress.part = "finale";
      // phase は列挙に収め、フィナーレも aftermath のままにする（cleared で初めて変わる）。
    }
    return true;
  }
  if (part === "finale") {
    if (!progress.finaleScenes || progress.finaleScenes[progress.finale] !== id) return false;
    progress.read[id] = true;
    progress.finale += 1;
    if (progress.finale === progress.finaleScenes.length) {
      progress.part = "cleared";
      value.flags._ch5_cleared = true;
      value.phase = "cleared";
    }
    return true;
  }
  return false;
}
