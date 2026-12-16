// 縦画面「煙の舞台」: 縦に作り直したスチル（要望台帳 VPT01〜VPT12）。
// 本編が会話で一枚絵（show_cg）を出したとき、ここに id がある絵は、横長の絵の代わりに縦の絵（2:3）を出す（talk.js の syncCg）。
// 絵は remake/img/cgs/portrait/<id>.webp。原画・依頼文・検品は asset_sources/stills-portrait-20261128/。
// 本編の横画面と旧版の見た目は、今までどおり横長の絵（remake/img/cgs/<id>.webp）を使う。
import { imgFileUrl } from "../../core/img-file.js";

export const PORTRAIT_STILLS = new Set([
  // 第1章
  "cg_oneesan_first_smoke", "cg_ch1_sumi_training", "cg_tsumugi_smoke_color", "cg_ch1_tsumugi_heart_art", "cg_minto_cheki",
  "cg_minto_casual", "cg_ch1_minto_casual_reveal", "cg_ch1_tournament_battle", "cg_ch1_sui_smile", "cg_ch1_dr_kemuri_hook",
  // 第2章
  "cg_ch2_kanzaki_id_check", "cg_ch2_sofa_wet_cloth", "cg_ch2_ageha_lesson", "cg_ch2_naru_score_sheet", "cg_naru_after_hours",
  "cg_ch2_rest_notebook", "cg_ch2_rei_earphone", "cg_ch2_ageha_white_bear",
  // 第3章
  "cg_ch3_childhood_offered_hand", "cg_saku_mashiro_childhood", "cg_mashiro_double_apple", "cg_ch3_mashiro_no_craft_day",
  "cg_ch3_mukai_latte_cat", "cg_naru_next_entry", "cg_ch3_liars_night", "cg_ch3_national_ask_customer", "cg_naru_last_chance", "cg_ch3_half_cake",
  // 第4章
  "cg_ch4_dubai_arrival", "cg_ch4_traveler_chair", "cg_ch4_festa_welcome", "cg_ch4_creek_dhow", "cg_ch4_noor_pencil_x",
  "cg_ch4_traveler_tongs", "cg_ch4_sheikh_reveal", "cg_ch4_world_handshake", "cg_ch4_young_sumi_water",
  // 第5章
  "cg_ch5_sumi_pulls_chair", "cg_ch5_doctor_yunomi", "cg_ch5_tsumugi_serves_hajime", "cg_ch5_adam_two_bowls", "cg_ch5_shisha_9000",
  "cg_ch5_regular_hose_lap", "cg_ch5_cocreation_notes", "cg_ch5_party_toast",
  // つむぎが店先の黒板を描く朝（ch5_tsumugi_full_house。縦だけの絵・portrait_only。2026-12-03 オーナー採用の黒板B、#4656 の原画 asset_sources/main-stills-4647/tsumugi-approved/chalk-b.png、#4647）。
  "cg_ch5_tsumugi_chalkboard",
  // 告白・結末
  "cg_minto_confession", "cg_tsumugi_confession", "cg_ageha_confession", "cg_mashiro_confession", "cg_rio_confession",
  "cg_hiyori_confession", "cg_samechan_confession", "cg_ending_tonari_night",
  // 正本照合済みの回想・絆の締めくくり（横の元絵が無いもの）。
  "cg_ch4_cigar_bar_friend",
  "cg_ch4_sensu_first_shisha",
  "cg_ch4_master_keys",
  "cg_ch3_volk_jam",
  "cg_ch4_longlong_pipe",
  "cg_bond_sumi",
  "cg_bond_naru",
  "cg_bond_tsumugi",
  "cg_bond_minto",
  "cg_bond_rio",
  "cg_bond_kumicho",
  "cg_bond_kuraudo",
  "cg_bond_samechan",
  "cg_bond_ageha",
  "cg_bond_ayatori",
  "cg_bond_steve",
  "cg_bond_sheikh",
  // 好感度の締めくくり ひより・ましろ・ヌール（縦だけの絵・portrait_only。11/28 VPT17 の縦素材。9f72c9adf で「絵と台詞の内容が合わず保留」だった5枚のうち3枚。
  // 2026-12-09 オーナー「締めくくりスチルをつないで」で、絵はそのまま各人の締めくくり場面に show_cg / hide_cg で配線、#4468）。
  "cg_bond_hiyori", "cg_bond_mashiro", "cg_bond_noor",
  // 同じく保留だった残りの2枚 アダム・太陽（2026-12-11 オーナー「今の絵をそのままつなぐ」、#4622）。これで締めくくりのある19人全員に1枚ずつ。
  "cg_bond_adam", "cg_bond_taiyo",
  // 第4章の水着回・解散後の二人の時間（縦だけの絵・portrait_only。2026-12-02 オーナー t508u 採用、Issue #4481）。
  // 凛想の濡れたタオルの絵（#4468）もここに無いと縦で出なかったので、一緒に足す。原画は asset_sources/beach-lover-stills-20261202/。
  "cg_rio_lover_wet",
  // #4601 作り直し採用（2026-12-03・オーナー t544u: rio H / hiyori H / samechan A。縦だけの絵・portrait_only）
  "cg_rio_lover_desk", "cg_samechan_lover_pool", "cg_hiyori_lover_sento",
  // #4592 つむぎの恋人の追加場面（縦だけの絵・portrait_only。2026-12-04 オーナー「推奨で」: 空いていた lv1_b・lv5_b の2本だけ採用）
  "cg_tsumugi_lover_peek", "cg_tsumugi_lover_bathpeek",
  // #4782: #4470 の恋人スチル15枚のうち採用済みの11枚（#4601: 作り直し4枚を除く「残りの11枚はこのままで良い」）。
  // 台本（lover_events）では show_cg 済みでファイルも着地していたが、ここに登録が無く縦画面で出なかった。
  "cg_tsumugi_lover_rain", "cg_minto_lover_wall", "cg_minto_lover_balcony", "cg_ageha_lover_aan", "cg_ageha_lover_backhug",
  "cg_mashiro_lover_lap", "cg_hiyori_lover_shoulder", "cg_samechan_lover_cinema", "cg_noor_lover_hose", "cg_hiyori_lover_stool",
  "cg_noor_lover_tumble",
  "cg_ch4_beach_lover_tsumugi", "cg_ch4_beach_lover_minto", "cg_ch4_beach_lover_rio", "cg_ch4_beach_lover_ageha",
  "cg_ch4_beach_lover_mashiro", "cg_ch4_beach_lover_samechan", "cg_ch4_beach_lover_hiyori", "cg_ch4_beach_lover_noor",
  // 第5章の修羅場の反応（縦だけの絵・portrait_only。1枚1人、はじめの視点。2026-12-03 オーナー決定、Issue #4690）。
  "cg_ch5_shuraba_rio", "cg_ch5_shuraba_mashiro", "cg_ch5_shuraba_samechan", "cg_ch5_shuraba_minto",
  "cg_ch5_shuraba_ageha", "cg_ch5_shuraba_hiyori", "cg_ch5_shuraba_tsumugi", "cg_ch5_shuraba_noor",
  // 修羅場の締め（shuraba_sumi_cover）で出すスミさんの呆れスチル（縦だけの絵・portrait_only。Codex 生成の候補3案から、2026-12-05 オーナーが B を採用、Issue #4690）。
  "cg_ch5_shuraba_sumi",
  // ヒロイン同士の百合スチル（縦だけの絵・portrait_only。9:16。2026-12-07 オーナー承認、Issue #4691 ペア2 ひより×みんと）。
  "cg_hiyori_minto_seat",
  // 百合スチルの採用分5枚（Grok 生成・720×1280。2026-12-08 オーナー採用、Issue #4691。台本は下案段階で、配線は台本の実装時）。
  "cg_yuri_ageha_samechan", "cg_yuri_ageha_minto", "cg_yuri_noor_hiyori_beach", "cg_yuri_rio_noor", "cg_yuri_mashiro_hiyori",
  // 百合スチル つむぎ×ひより（昼の tonari・手のモデル。Grok 生成・720×1280。2026-12-09 オーナーが作り直し候補 B を採用、Issue #4691。つむぎはピアスなし。配線は台本の実装時）。
  "cg_yuri_tsumugi_hiyori",
  // 横長しか無かったヒロイン関連スチル9枚の縦版（Grok 生成・720×1280。Issue #5076。台本は触らず、横の元絵はそのまま残す。ブランチ grok/5076-vertical-heroine-stills から無加工で取り込み、2026-12-13 オーナー承認で本登録）。
  "cg_ch2_rio_water", "cg_hiyori_after_work", "cg_ageha_sofa_epilogue", "cg_mashiro_tea_epilogue", "cg_ch5_noor_dawn",
  "cg_ch5_samechan_credits", "cg_ch3_mashiro_star_cups", "cg_ch5_tsumugi_water", "cg_ch1_shiori_roaster",
  // 恋人サービスシーンのスチル9枚（Grok 生成・720×1280。2026-12-08 オーナー採用、Issue #4468）。lover_events の各場面に show_cg / hide_cg で配線済み。
  "cg_tsumugi_lover_lv4b", "cg_minto_lover_lv4b", "cg_rio_lover_lv3b", "cg_ageha_lover_lv3b", "cg_hiyori_lover_lv2b",
  "cg_samechan_lover_lv3b", "cg_mashiro_lover_lv3b", "cg_mashiro_lover_lv4b", "cg_noor_lover_lv5b",
  // 2026-12-13 採用の縦スチル（portrait_only。原画は asset_sources/stills-1213/）。
  // 勝負のない日のお茶・味が遠のく夜・引き継ぎノート。後日談はサメちゃん・ひより・凛想（指輪の紙。台本と合わなかった旧絵を差し替え）。
  "cg_ch5_mashiro_tea_visit", "cg_ch2_taste_distant", "cg_ch5_shop_handoff_notebook",
  "cg_samechan_epilogue", "cg_hiyori_epilogue", "cg_rio_epilogue",
]);

/** 登録・配線済みだが画像ファイル（remake/img/cgs/portrait/<id>.webp）が未着地のスチル。画像を追加したらここから外す。 */
export const PENDING_PORTRAIT_STILLS = new Set([
]);

/** 縦の絵の URL（無ければ null。画像未着地のスチルも 404 や空白表示を防ぐため null を返す） */
export function portraitStillUrl(id) {
  return id && PORTRAIT_STILLS.has(id) && !PENDING_PORTRAIT_STILLS.has(id)
    ? imgFileUrl(`cgs/portrait/${id}.webp`)
    : null;
}
