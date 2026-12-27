// 周回（NG+）の引き継ぎ分類と引き継ぎパッケージの抽出（Issue #1228、設計書 §2）。
// 分類と抽出だけを持ち、周回の開始・解放の記録・難易度は持たない。
// 引き継ぎパッケージは許可リスト方式: ここに「引き継ぐ」と書いた項目だけが入り、
// 好感度・恋愛のキーは構造的に混入しない。
import { MAX_MONEY, KUJI_LIMITED_GRADES, KUJI_ONLY_EQUIPMENT, KUJI_TICKET_HARD_MAX } from "./rules.js";
import { STAT_KEYS, cleanCoalStock, cleanRamuneStock, cleanConsumableEffects } from "./state.js";
import { SUMI_RIG } from "./home-rig-pick.js";
import { rememberRigFinish } from "./tool-skins.js";
import { ALL_MINTO_CHEKIS } from "./minto-cheki-data.js";

const clone = (v) => structuredClone(v);

/** state の全キー分類。分類網羅テストが newState() のキーと一致するか照合する */
export const STATE_KEY_RULES = {
  schema: { verdict: "reset", note: "構造キー。移行で現行値に揃う" },
  cycle: { verdict: "reset", note: "周回ごとに作り直す（§3.4）" },
  cycleId: { verdict: "reset", note: "周回ごとに振り直す（§3.4）" },
  cycleStartStats: { verdict: "reset", note: "周回開始時に確定し直す（§3.4）" },
  carryOptions: { verdict: "reset", note: "周回開始時に設定する（§3.5）" },
  tokyoVisits: { verdict: "reset", note: "章・日数とキャラに紐づく旅程。マトリクスに明記が無く、進行系として暫定リセット（要確認）" },
  chapter: { verdict: "reset", note: "§2.2" },
  phase: { verdict: "reset", note: "§2.2" },
  day: { verdict: "reset", note: "§2.2" },
  slot: { verdict: "reset", note: "進行の一部（§2.2）" },
  money: { verdict: "carry", note: "§2.1。パッケージでは MAX_MONEY で切る" },
  shishaShopSpend: { verdict: "carry", note: "シーシャ店で支払った来店料の通算記録" },
  stamina: { verdict: "reset", note: "現在値。最大値は根性から導く（§2.1）" },
  stats: { verdict: "carry", note: "5能力（§2.1）" },
  statXp: { verdict: "carry", note: "能力の端数（§2.1）" },
  growth: { verdict: "conditional", note: "任意キー。経験値・成長済みの状態は保持、周回の遭遇・初回記録はリセット（stat-design/SPEC 5.3）" },
  statsAtChapterStart: { verdict: "reset", note: "作り直す（§2.1）" },
  flags: { verdict: "conditional", note: "flag ごとの分類に従う（§2.3）" },
  restDay: { verdict: "reset", note: "当日だけの状態" },
  deferredNightEvents: { verdict: "reset", note: "保留中の夜予定。前の周回の文脈に依存する" },
  met: { verdict: "reset", note: "§2.2" },
  affinityCarry: { verdict: "reset", note: "§2.4" },
  loveCarry: { verdict: "reset", note: "§2.4" },
  baitoRecent: { verdict: "reset", note: "日付に紐づく接客履歴" },
  affinity: { verdict: "reset", note: "§2.4" },
  story: { verdict: "reset", note: "§2.4" },
  visits: { verdict: "reset", note: "§2.2" },
  visitedDay: { verdict: "reset", note: "§2.2" },
  owned: { verdict: "conditional", note: "購入・報酬品は引き継ぐ。旧版の好感度の締めくくりでもらった専用ハガル（gift）も引き継ぐ（台帳 NGC01）。借りた卓上台とくじ限定の台（KJ05）はリセット（§2.1）" },
  equip: { verdict: "conditional", note: "引き継いだ所持にある装備の枠だけ残す（§2.1）" },
  flavors: { verdict: "carry", note: "図鑑記録（§2.1）" },
  flavorMastery: { verdict: "carry", note: "系統ごとのXP（§2.1）" },
  flavorLessons: { verdict: "carry", note: "受講済みレッスン（§2.1）" },
  staffPractice: { verdict: "reset", note: "その日のまかない使用量" },
  flavorStock: { verdict: "carry", note: "在庫（§2.1）" },
  coalStock: { verdict: "carry", note: "炭の在庫（個数・COAL01）。フレーバーの在庫と同じく持ち越す" },
  ramuneStock: { verdict: "carry", note: "使い残した消費アイテムを引き継ぐ" },
  consumableEffects: { verdict: "carry", note: "持ち物と一緒に使用中の効果も引き継ぐ" },
  weatherSeed: { verdict: "reset", note: "周回ごとに振り直す抽選種" },
  baitoCount: { verdict: "reset", note: "接客の進行カウンタ" },
  lastBaitoDay: { verdict: "reset", note: "日付に紐づく" },
  usedBaito: { verdict: "reset", note: "バイト台本の消化記録" },
  contacts: { verdict: "reset", note: "§2.2" },
  limeRead: { verdict: "reset", note: "§2.2" },
  pendingInvite: { verdict: "reset", note: "§2.2" },
  inbox: { verdict: "reset", note: "§2.2" },
  relationshipMemories: { verdict: "reset", note: "§2.2" },
  relationshipDigests: { verdict: "reset", note: "§2.2。交流の思い出と同じく周回で消す（#5332）" },
  trpg: { verdict: "conditional", note: "在庫・所持・クリア・シフトは引き継ぐ。部活（club）は加入が人物イベント依存のためリセット（§2.1）" },
  ownRecipes: { verdict: "carry", note: "オリジナルレシピ（自分で組んで名前をつけた一台・RCP01）。サンプルレシピは、引き継いだ葉（flavors）で決まる" },
  keepsakes: { verdict: "conditional", note: "人物由来（撮影・贈答）はリセット。それ以外は引き継ぐ（§2.1）" },
  best: { verdict: "carry", note: "練習ドリルの自己ベスト（§2.1）" },
  rehearsal: { verdict: "reset", note: "§2.1" },
  tournament: { verdict: "reset", note: "§2.2。通算記録はメタ層の lifetime が担う" },
  reel: { verdict: "carry", note: "日常スロット一式（§2.1）" },
  kuji: { verdict: "conditional", note: "くじの抽選状態（§2.1）。第5章の限定台くじの箱だけはリセット（KJ05）" },
  kujiTickets: { verdict: "carry", note: "くじ券（どのくじにも1枚500円分・GCH25）。アワードの報酬は全セーブで1回だけなので、残りは次の周回へ持ち越す" },
  goods: { verdict: "carry", note: "売却小物（§2.1）" },
  lovers: { verdict: "reset", note: "§2.4" },
  loveLevel: { verdict: "reset", note: "§2.4" },
  lovePts: { verdict: "reset", note: "§2.4" },
  loverSince: { verdict: "reset", note: "§2.4" },
  lastDate: { verdict: "reset", note: "§2.4" },
  loverEventsSeen: { verdict: "reset", note: "§2.4" },
  guilt: { verdict: "reset", note: "§2.4" },
  loverStrain: { verdict: "reset", note: "§2.4。恋人ごとのすれ違い（core/lover-strain.js）" },
  romance: { verdict: "reset", note: "§2.4" },
  romanceChoices: { verdict: "reset", note: "§2.4" },
  finales: { verdict: "reset", note: "§2.4" },
  friendHangouts: { verdict: "reset", note: "§2.4" },
  seed: { verdict: "reset", note: "周回ごとに振り直す抽選種" },
  playMs: { verdict: "reset", note: "周回内のプレイ時間。通算はメタ層の領分" },
  playMsFull: { verdict: "reset", note: "playMs を周回の最初から数えているか（#2902）。新しい周回は最初から数える" },
  savedAt: { verdict: "reset", note: "保存のたびに付く時刻印（newState には無く save() が付ける）" },
};

// data/equipment.json の gift フィールドが付いた装備 = キャラから贈られた専用ハガル。
// 周回では引き継ぐ（2026-11-20 オーナー「好感度はリセット。ただし好感度イベントでもらったものや経験値や授業スキルは引き継ぐ」・台帳 NGC01）。
// 分類網羅テストが data 側と一致するか照合する。
export const GIFT_EQUIPMENT_IDS = [
  "suyaki_adam", "suyaki_ageha", "suyaki_hiyori", "suyaki_kumicho", "suyaki_saku", "suyaki_mashiro", "suyaki_minto", "suyaki_naru", "suyaki_noor",
  "suyaki_rei", "suyaki_rio", "suyaki_samechan", "suyaki_steve", "suyaki_sumi", "suyaki_tsumugi", "suyaki_volk", "suyaki_master_hookah",
  "suyaki_da_silva", "suyaki_sheikh",
];

// 記念品の由来分類（core/keepsakes.js の KEEPSAKES と対応）。
// "person" = 人物由来（撮影・贈答）→ リセット。それ以外 → 引き継ぐ。
// いずれも人物との写真・チェキで、CG はギャラリー層に残る（PEPPERMINTで頼むチェキも同じ）。
export const KEEPSAKE_ORIGINS = {
  ryuji_purikura: "person",
  ageha_first_purikura: "person",
  minto_first_cheki: "person",
  ...Object.fromEntries(ALL_MINTO_CHEKIS.map(c => [c.id, "person"])),
};

// §2.3 の性質分類。unlock（恒久解放）と ui（UI・説明既読）だけが引き継ぐ。
export const FLAG_CATEGORY_VERDICT = {
  progression: "reset", // 進行
  person: "reset",      // 人物・恋愛
  achievement: "reset", // 実績（state 側）
  pending: "reset",     // 救済・保留
  unlock: "carry",      // 恒久解放
  ui: "carry",          // UI・説明既読
};

/** 正確名の flag 分類: [名前, カテゴリ] */
export const FLAG_EXACT_RULES = [
  ["_adam_arcade_done", "person"],
  // EDENで最初に頼んだ一台。甘い注文と旧セーブは記録なし。
  ["_eden_first_light", "person"],
  ["_eden_first_strange", "person"],
  ["_eden_first_apple", "person"],
  ["_adam_fifth_light", "person"], // アダムの5回目の「今の軽い後味」。締めくくりで返す（RVE07）
  ["_adam_fifth_strong", "person"], // アダムの5回目の「さっきの濃い感じ」。締めくくりで返す（RVE07）
  ["_ageha_aquarium_introduced", "person"],
  ["_ageha_bear_seat_done", "person"],
  ["_ageha_first_purikura", "person"],
  ["_ageha_floor_words_done", "person"],
  ["_ageha_gummy_share_done", "person"],
  ["_ageha_purikura_history", "person"],
  ["_ageha_purikura_offer", "person"],
  ["_award_tutorial", "ui"], // はじめてアワードを取った後の縦画面の案内の進み具合（1〜4・looks/vertical/award-tutorial.js）
  ["_axe_bar_legacy_access", "unlock"],
  ["_axe_bar_records", "progression"],
  ["_axe_bar_rumor_done", "progression"],
  ["_axe_bar_sighting_chapter", "progression"],
  ["_axe_bar_sighting_day", "progression"],
  ["_axe_bar_sighting_done", "progression"],
  ["_axe_lesson_done", "ui"],
  ["_axe_throw_unlocked", "person"],
  ["_battle_intro_legacy", "progression"], // 夜の予定を延期できなかった旧保存の中間準備
  ["_battle_promises", "person"], // 店主ごとの練習の約束。次の周回では改めて誘われる
  ["_battle_chapter_wins", "person"], // 章ごとの対戦済み記録
  ["_battle_wins", "person"], // ライバルとの1対1バトルの勝利記録（心得の盤のライバルマスの解放）。周回では改めて挑む
  ["_board_starter_given", "ui"],
  ["_board_tutorial_done", "ui"],
  ["_stamina_red_tutorial_done", "ui"],
  ["_ramune_offer_seen", "progression"],
  ["_bond_after", "person"], // ♥5の締めくくりの後の会話の既読と、短い汎用の巡回（core/bond-after.js・#3693）
  ["_c_station_registered", "unlock"],
  ["_c_station_rumors", "progression"], // 全国のC.STATIONで共有する、今の周回で聞いた噂
  ["_cafe_idea_wait", "pending"],
  ["_cafe_introduced", "progression"],
  ["_ch1_cleared", "progression"],
  ["_ch1_day2_shift_done", "progression"],
  ["_ch1_day3_kannon_done", "progression"],
  ["_ch1_early", "progression"],
  ["_ch1_lemon_single", "progression"], // 第1章の大会をレモンだけで勝った（#3916）。優勝の夜と第4章の会話が変わる
  ["_ch1_eve", "progression"],
  ["_ch1_mid", "progression"],
  ["_ch1_opening", "progression"],
  ["_ch1_preview_seen", "progression"],
  ["_ch1_regulars", "person"],
  ["_ch1_rules_read", "progression"],
  ["_chapter_start_checkpoint", "progression"],
  ["_ch2_afsahr_tasting", "progression"],
  ["_ch2_ageha_contact", "person"],
  ["_ch2_ageha_secret", "person"],
  ["_ch2_audience_welcome", "progression"],
  ["_ch2_city_met_shop", "progression"],
  ["_ch2_city_visit_ageha", "person"],
  ["_ch2_city_visit_c_station", "progression"],
  ["_ch2_city_visit_kumicho", "person"],
  ["_ch2_city_visit_kuraudo", "person"],
  ["_ch2_cleared", "progression"],
  ["_ch2_clinic_asked_deadline", "progression"], // 耳鼻科で大会までに戻るかを聞いた（ch2_ent_clinic）。夜にスミさんへ伝える一行で返す
  ["_ch2_clinic_promised", "progression"], // DAY5に受診をスミさんへ約束した（ch2_slump_taste）。耳鼻科の書き出しで返す
  ["_ch2_clinic_resisted", "progression"], // DAY5に「でも、大会が……」と返した（ch2_slump_taste）。耳鼻科の書き出しで返す
  ["_ch2_coal_role_coals", "progression"],
  ["_ch2_coal_role_plate", "progression"],
  // #3097 PR-B: 行き帰りの電車の小品（chapters/ch2-commute.js）。読んだ日と各回の既読。window_sent は写真をつむぎへ送った（後日の LIME の条件）
  ["_ch2_commute_corner", "progression"],
  ["_ch2_commute_day", "progression"],
  ["_ch2_commute_doze", "progression"],
  ["_ch2_commute_regulars", "progression"],
  ["_ch2_commute_signs", "progression"],
  ["_ch2_commute_tonari", "progression"],
  ["_ch2_commute_v1", "progression"],
  ["_ch2_commute_vocab", "progression"],
  ["_ch2_commute_wake", "progression"],
  ["_ch2_commute_scores", "progression"],
  ["_ch2_commute_reunion", "progression"],
  ["_ch2_commute_window", "progression"],
  ["_ch2_commute_window_sent", "person"],
  ["_ch2_day1", "progression"],
  ["_ch2_deliveries", "progression"],
  ["_tournament_eve", "progression"], // 第2〜4章、直近の前夜の選択と大会直前の想起
  ["_ch2_eve_done", "progression"],
  ["_ch2_followup_done", "progression"],
  ["_ch2_kanzaki_rule_alone", "progression"], // 神崎の「炭替えは二人で」に一人で回すと返した（ch2_kumicho_greeting）。DAY6の炭替えで返す
  ["_ch2_kanzaki_rule_ask", "progression"], // 同じく「疲れてる日は声をかける」と返した
  ["_ch2_kumicho_public_reveal", "person"],
  ["_ch2_last_yuzugaya_day", "progression"],
  ["_ch2_light_heat_first", "progression"], // DAY6の軽めの一台を温度から見た（ch2_title_customer_back）。県大会の作業台で返す
  ["_ch2_light_smoke_first", "progression"], // 同じく煙の量から見た
  ["_ch2_morning_departed", "progression"],
  ["_ch2_stay_local_since", "progression"],
  ["_ch2_festival_help_offer", "progression"],
  ["_ch2_festival_help_sorry", "progression"],
  ["_ch2_naru_hurt", "person"],
  ["_ch2_naru_listened", "person"],
  ["_ch2_naru_warm_customers", "person"],
  ["_ch2_naru_warm_done", "person"],
  ["_ch2_naru_warm_flavor", "person"],
  ["_ch2_no_audience", "progression"],
  ["_ch2_notebook_pocket", "progression"], // DAY4の満席の手伝いで、ノートをポケットに差した（ch2_full_house_help）
  ["_ch2_notebook_shelf", "progression"], // 同じく棚に置いたまま手伝った
  ["_ch2_prep_rehearsal_result", "progression"], // 第2章の最後の通しの講評（chapters/ch2-craft-prep.js）
  ["_ch2_preparation_started", "progression"],
  ["_ch2_preview_seen", "progression"],
  ["_ch2_read_ch2_coal_together", "progression"],
  ["_ch2_read_ch2_ent_clinic", "progression"], // 耳鼻科（DAY6昼）。朝のメモ（ch2_morning_notes）と採点表（ch2_phone_score_sheet）の条件（VOL17）
  ["_ch2_read_ch2_kumicho_fifth", "person"],
  ["_ch2_read_ch2_kumicho_first", "person"], // 神崎の店で吸ったか。配達のあとスミさんへ話す感想（ch2_tonari_talks）を分ける
  ["_ch2_read_ch2_kumicho_sixth", "person"],
  ["_ch2_read_ch2_kumicho_third", "person"],
  ["_ch2_read_ch2_lingering_smell", "progression"], // スミさんの飯の接客回（baito_ch2_staff_meal）の条件
  ["_ch2_read_ch2_morning_notes", "progression"], // 朝のメモ（DAY7朝）。採点表（ch2_phone_score_sheet）の「吸って確かめない」の条件（VOL17）
  ["_ch2_read_ch2_naru_confrontation", "person"], // 決裂の場面を読んだか。第3章の報告で、はじめが鞄を見ていた一言を出すか（STK87）
  ["_ch2_read_ch2_naru_lunch", "person"], // 試煙会（remake_ch2_ageha_tasting）で、前日の昼に聞いた苺の依頼を受けるか（#3922）
  ["_ch2_read_ch2_naru_warm", "person"],
  ["_ch2_read_ch2_naru_window", "person"], // 前夜の振り返りで、休みの店の前に送ったLIMEの返事を待つか（#2720）
  ["_ch2_read_ch2_pre_tournament_realisation", "progression"],
  ["_ch2_read_ch2_kuraudo_fifth", "person"],
  ["_ch2_read_ch2_kuraudo_first", "person"], // クラウドの店で吸ったか。同じ会話の感想を分ける
  ["_ch2_read_ch2_kuraudo_fourth", "person"],
  ["_ch2_read_ch2_kuraudo_second", "person"], // 最初の「同士」の回。♥3の外出の誘い lime_outing_kuraudo_1 の条件（daily/phone.js）
  ["_ch2_read_ch2_kuraudo_sixth", "person"],
  ["_ch2_read_ch2_kuraudo_third", "person"], // クラウドの本名の回。LIME lime_kuraudo_bond_a の条件
  ["_ch2_read_ch2_slump_taste", "progression"],
  ["_ch2_read_ch2_sofa_burn", "progression"],
  ["_ch2_read_ch2_strawberry_sample", "progression"],
  ["_ch2_read_ch2_tournament_ageha_heart", "person"],
  ["_ch2_read_ch2_tsumugi_color", "person"],
  ["_ch2_read_remake_ch2_ageha_tasting", "progression"],
  ["_ch2_region", "progression"],
  ["_ch2_kuraudo_ticket", "progression"],
  ["_ch2_rest_taken", "progression"],
  ["_ch2_revisit_done", "progression"],
  ["_ch2_rules_read", "progression"],
  ["_ch2_samechan_judge", "progression"],
  ["_ch2_score_guest_deleted", "progression"], // スマホの採点表の「客」を消した（ch2_phone_score_sheet）。県大会の講評のあとで返す
  ["_ch2_score_guest_kept", "progression"], // 同じく空欄のまま残した
  ["_ch2_scout_seen", "progression"],
  ["_ch2_scout_tasting", "progression"],
  ["_ch2_strawberry_sample_given", "progression"],
  ["_ch2_strawberry_trial", "progression"],
  ["_ch2_talks", "progression"],
  ["_ch2_taste_distant", "progression"],
  ["_ch2_tokyo_invitation", "progression"],
  ["_ch2_tournament", "progression"],
  ["_ch2_vibes_hit_gyaru", "progression"],
  ["_ch2_vibes_hit_magazine", "progression"],
  ["_ch2_vibes_hit_newcomer", "progression"],
  ["_ch2_vibes_hit_scout", "progression"],
  ["_ch2_vibes_understood", "progression"],
  ["_ch3_aftermath", "progression"],
  ["_ch3_cleared", "progression"],
  // 第3章の台本の選択で選んだ答え（#5225）。後日の場面で一言返すための章内の記録
  ["_ch3_coffee_black", "progression"], // mukai初日のコーヒーをブラックで飲んだ → 大会後のラテ
  ["_ch3_coffee_sugar", "progression"], // 同じく砂糖を一つ入れた
  ["_ch3_farewell_ask", "progression"], // 出発前夜「口より目」に、分からない時は聞くと答えた → mukai到着・帰郷後の報告
  ["_ch3_farewell_watch", "progression"], // 同じく、見てくると答えた
  ["_ch3_memo_ash", "progression"], // 東京の店でノートの温度の隣に灰の色を書いた → 鉄の煙
  ["_ch3_memo_time", "progression"], // 同じく吸っていた時間を書いた
  ["_ch3_sumi_croquette", "progression"], // 耳鼻科の帰りにスミの分もコロッケにした → 出発前夜
  ["_ch3_sumi_menchi", "progression"], // 同じくスミの分をメンチカツにした
  ["_ch3_delivery_ayatori", "person"],
  ["_ch3_delivery_offer", "progression"],
  ["_ch3_delivery_return", "progression"],
  ["_ch3_delivery_steve", "person"],
  ["_ch3_delivery_volk", "person"],
  ["_ch3_evening", "progression"],
  ["_ch3_tokyo_proposal_day", "progression"],
  ["_ch3_intro", "progression"],
  ["_ch3_free_night_guide", "ui"],
  ["_ch3_lime_contact_guide", "ui"],
  ["_ch3_japan_first_representative", "progression"],
  ["_ch3_birthday_card_thanks", "progression"],
  ["_ch3_birthday_card_birthday", "progression"],
  ["_ch3_chalk_board_water", "progression"],
  ["_ch3_chalk_board_coal", "progression"],
  ["_ch3_mukai_work_intro_read", "person"],
  ["_ch3_opening_read", "progression"],
  ["_ch3_outings", "progression"],
  ["_ch3_outing_met_day", "progression"], // 第3章の外出で今日会った人（#5659）。その日の居合わせの重複を止める印。周回では持ち越さない
  ["_ch3_volk_umbrella", "progression"], // 鉄の煙の貸し傘。1 は借りている、2 は返した
  ["_petit_count", "progression"], // プチ修羅場（core/petit-shuraba.js）。読んだ数・最後に読んだ日・読んだ場面。周回では持ち越さない
  ["_petit_last_day", "progression"],
  ["_petit_seen_cinema", "progression"],
  ["_petit_seen_cross", "progression"],
  ["_petit_seen_dubai", "progression"], // ドバイの宿で六時の約束が重なった（ch4-lovers.js・SPC28）
  ["_petit_seen_date_call", "progression"],
  ["_petit_seen_lime_misfire", "progression"],
  ["_petit_seen_naru", "progression"],
  ["_petit_seen_notice", "progression"],
  ["_petit_seen_notice_ageha", "progression"],
  ["_petit_seen_notice_hiyori", "progression"],
  ["_petit_seen_notice_mashiro", "progression"],
  ["_petit_seen_notice_minto", "progression"],
  ["_petit_seen_notice_noor", "progression"],
  ["_petit_seen_notice_rio", "progression"],
  ["_petit_seen_notice_samechan", "progression"],
  ["_petit_seen_notice_tsumugi", "progression"],
  ["_petit_seen_sumi", "progression"],
  ["_tetsuko_time", "progression"], // てつこといっしょ（#2454）: 小物の配置・しぐさ図鑑・アルバム。来訪記録 _ch3_outings と同じく周回で持ち越さない
  ["_tetsuko_name_known", "person"], // 鉄虎の名前を知った（#4935）。_minto_name_known 等の名前認知と同じ扱い
  ["_tonari_floor", "progression"], // tonari フロア営業: 回した回数・最高の評価・店のファンの合計。シフトの記録 _shift_mix_* と同じく周回で持ち越さない
  ["_mukai_floor", "progression"], // mukai フロア営業（第3・5章東京）: 回した回数・最高の評価・店のファンの合計。周回で持ち越さない
  ["_floor_rep", "progression"], // 縦画面の店番の店の評判（店ごと・#4639）。店の進み具合と同じく周回で持ち越さない
  ["_dubai_floor", "progression"], // ドバイのカフェ・ランタン フロア営業（第4章ドバイ）: 回した回数・最高の評価・店のファンの合計。周回で持ち越さない
  ["_tonari_floor_tutorial", "progression"], // 店番のチュートリアル（TFL64）を済ませた（飛ばした）。周回では持ち越さない
  ["_shift_through_night", "progression"], // 店番（昼から夜まで・2コマ。TFL62）を済ませた日。夜の約束は仕事の後に向かう
  ["_ch3_naru_party_ready", "progression"],
  ["_ch3_naru_reply_meal", "person"], // 第3章のなるへの報告で「帰ったら、一緒に飯を」を選んで読み終えた。第4章の出発前の来店で一緒に食べる（#5257）
  ["_ch3_pizza_party", "progression"],
  ["_minto_calling_paid", "progression"],
  ["_ch3_prep", "progression"],
  ["_ch3_prep_clinic", "progression"],
  ["_ch3_prep_farewell", "progression"],
  ["_ch3_preview_seen", "progression"],
  // 第3章の来店後に届くLIMEの既読条件（#3097）。
  ["_ch3_read_ch3_mashiro_play_1", "progression"],
  ["_ch3_read_ch3_mashiro_play_2", "progression"],
  ["_ch3_read_ch3_mukai_after_tournament", "progression"],
  ["_ch3_read_ch3_mukai_latte_cat", "progression"],
  ["_ch3_read_ch3_mukai_no_hat", "progression"],
  ["_ch3_read_ch3_ayatori_bakery", "progression"],
  ["_ch3_read_ch3_ayatori_missed", "progression"],
  ["_ch3_read_ch3_steve_two_timers", "progression"],
  ["_ch3_read_ch3_tsumugi_slump", "progression"],
  ["_ch3_read_ch3_mashiro_glass_cloth", "progression"], // 布巾の場面（#3081）。LIMEの trigger_flag に字面で出る
  ["_ch3_read_ch3_ayatori_lime", "progression"],
  ["_ch3_read_ch3_ayatori_steve_notes", "progression"], // スティーブ×洞吹（#3468 C案）。第4章のLIMEの trigger_flag に字面で出る
  ["_ch3_read_ch3_steve_lime", "progression"],
  ["_ch3_read_ch3_volk_lime", "progression"],
  ["_ch3_read_ch3_minto_small_lies", "progression"],
  ["_ch3_read_hiyori_tokyo_contact", "progression"],
  ["_ch3_registration_read", "progression"],
  ["_ch3_rules_read", "progression"],
  ["_ch3_shuraba_deferred", "pending"],
  ["_ch3_strategy", "progression"],
  ["_ch3_tournament", "progression"],
  ["_ch3_tournament_won", "achievement"],
  ["_ch3_trial_ayatori", "progression"],
  ["_ch3_trial_steve", "progression"],
  ["_ch3_tokyo_call_night", "progression"],
  ["_ch3_room_rests", "progression"], // 東京の奥の部屋で休んだ回数（ch3-tokyo-daily.js の小品の巡回）。周回では持ち越さない
  ["_ch3_home_calls", "progression"], // 東京の奥の部屋で休んだ時に読んだ地元からの電話（ch3-outing-progress.js の HOME_CALLS・#3097 第2弾）
  ["_ch4", "progression"],
  ["_camel_cups", "unlock"], // 大会の解放・中級認定・上級称号を周回へ残す
  ["_camel_name_done", "progression"], // ハビーバの名前の由来（ミニゲームのドラマ・SPC26）
  ["_camel_master_done", "progression"], // 上級を勝ち切った日の房飾り（SPC26）
  ["_camel_stable_turn", "progression"], // ラクダレース場の待ち時間の場面を読んだ本数（#3097 計画 4-6・ch4-camel-progress.js）。周回では持ち越さない
  ["_club_yoru_first_done", "person"], // クラブSEAMで針間ヨルと初対面の会話を読み終えた
  ["_club_yoru_a_talk", "progression"], // DJで初めてA以上を出した後のヨルとの会話を読み終えた
  ["_club_yoru_request", "progression"], // クラブSEAMの常連のリクエスト（SPC26）
  ["_club_yoru_last_set", "progression"], // 閉店前にヨルと交代で回す夜（SPC26）
  ["_ch4_morning_done", "progression"], // 大会当日の朝を読み終えた（ch4-morning.js・SPC28）。周回では持ち越さない
  ["_ch4_tour", "progression"], // ドバイDAY1の初日の街回り（回った相手。ch4-tour.js・SPC28）。周回では持ち越さない
  ["_ch4_lovers_inner", "progression"], // 前夜祭の日の「みんな来ちゃった」の内心を読んだ（ch4-lovers.js・SPC28）。周回では持ち越さない
  ["_ch4_beach", "progression"], // ドバイの水着回（前夜祭の日の夕方・遊んだ相手。ch4-beach.js・SPC18）。周回では持ち越さない
  ["_ch4_camel", "progression"], // ドバイのラクダレース（段階・自己ベスト）。周回では持ち越さない
  ["_ch4_cafe_orders", "progression"], // ドバイのカフェで頼んだ一台の回数（メニューごと・ch4-dubai-cafe.js）
  ["_ch4_cleared", "progression"],
  ["_ch4_dubai_talks", "progression"],
  ["_ch4_home_calls", "progression"], // ドバイの昼に宿で休んだ時に読んだ地元からの電話（ch4-dubai-local.js の HOME_DAY_CALLS・#3097 第2弾）
  ["_ch4_inn_trial", "progression"], // ドバイの宿での試作結果・講評の読了・実施日（ch4-dubai-daily.js）
  ["_visit_chains", "progression"], // 通いの続きの小さな出来事（第3〜5章・段の既読と選んだ答え。chapters/visit-chains.js）。周回では持ち越さない
  ["_ch4_dubai_nights", "progression"], // ドバイの夜がにぎわう店に夜に行った回数（店ごと・ch4-dubai-local.js）。周回では持ち越さない
  ["_ch4_longlong", "progression"], // 龍々水煙館のドバイの店の段階の既読・通いの回数（ch4-longlong.js）
  ["_ch4_desert", "progression"],
  ["_ch4_evening", "progression"],
  ["_ch4_prep", "progression"],
  ["_ch4_preview_seen", "progression"],
  ["_ch4_rehearsal", "progression"], // 大会前日リハーサルの結果と講評の読了（ch4-dubai-daily.js）
  ["_ch4_sheikh_revealed", "progression"],
  ["_overseas_companion", "progression"],
  ["_ch4_strategy", "progression"],
  // 第4章の台本の選択で選んだ答え（#5225）。後日の場面で一言返すための章内の記録
  ["_ch4_mashiro_chai_sugar", "progression"],
  ["_ch4_mashiro_chai_cardamom", "progression"],
  ["_ch4_festa_shop_again", "progression"],
  ["_ch4_festa_shop_rest", "progression"],
  ["_ch4_chair_offer", "progression"], // 市場で旅装の男にも椅子を引いた → 大会前夜の路地裏
  ["_ch4_chair_sit", "progression"], // 同じく、引かれた椅子に座った
  ["_ch4_gold_coal", "progression"], // スークで金色の箱の炭を一個買った → 宿で割る・帰国後のスミさん
  ["_ch4_hall_coal_moved", "progression"], // 練習会場で冷房が止まった時、炭を一つ離した → 世界大会の調整の前
  ["_ch4_hall_waited", "progression"], // 同じく、冷房が戻るまで測った
  ["_ch4_meal_honest", "progression"], // 出発前の特訓で、夜はまだ残すと答えた → 宿の電話のスミさん
  ["_ch4_naru_shirt_white", "progression"], // スークで、なるに白の方がらしいと言った → 前夜祭の入口
  ["_ch4_wang_check", "progression"], // 前夜祭で王煙楼に「明日、確かめてください」と答えた → 大会の朝の控室
  ["_ch4_wang_honest", "progression"], // 同じく、まだ待たせる方だと答えた
  ["_ch5", "progression"],
  ["_ch5_noor_calls", "progression"], // 第5章の地元の家で休んだ時に読んだ、恋人のヌールのテレビ電話（場面ID→読んだ日。chapters/ch5-noor-calls.js・#4640）。周回では持ち越さない
  ["_ch5_cleared", "progression"],
  ["_ch5_match_scheduled", "progression"],
  ["_ch5_match_started", "progression"],
  ["_ch5_region_started", "progression"],
  ["_ch5_staff_roll_done", "progression"],
  ["_ch5_sumi_trial", "progression"], // 第5章の決戦前の実制作練習（閉店後にスミさんが吸う一台・#2020 F。chapters/ch5-sumi-trial.js）。周回では作り直す
  ["_ch5_tokyo_attic", "progression"],
  ["_ch5_tokyo_breakfast_day", "progression"],
  ["_ch5_tokyo_van", "progression"], // 初回の東京行き配送便に乗せてもらう会話を読み終えた（ch5-tokyo.js）
  ["_ch5_dubai_letter", "progression"],
  ["_ch5_dubai_letters", "progression"], // 読んだドバイ招待状の通数（ch5-travel.js）
  ["_ch5_dubai_ticket", "progression"], // 招待状に同封された往復切符の所持（ch5-travel.js）
  ["_ch5_dubai_back_day", "progression"], // ドバイから帰国した通算日（ch5-travel.js）
  ["_ch5_dubai_guest", "progression"],
  ["_ch5_sheikh_grape", "progression"], // シェイクの最後の手紙への返事。次の到着時に額の中の絵が変わる
  ["_ch5_sheikh_water", "progression"],
  ["_ch5_sheikh_bag", "progression"],
  ["_ch5_dubai_talks", "progression"],
  ["_ch5_dubai_flights", "progression"],
  ["_ch5_dubai_camel_again", "progression"], // 第5章のラクダレース場の再会を読んだ（chapters/ch5-dubai.js）
  ["_ch5_dubai_camel_photo", "progression"], // 第5章で再訪したレース場で、ハビーバの写真を見た
  ["_ch5_dubai_camel_meet", "progression"], // 第5章の店先でファーリスに会い（会い直し）、翌朝のレースに誘われた（第4章で走っていない人・2026-11-07）
  ["_ch5_camel_known", "progression"], // 第5章の店先の場面で第4章の段階を出し分ける一時の印（chapters/ch5-dubai.js。再生の前に立て、後で消す）
  ["_ch5_dubai_dunes_again", "progression"], // 第5章の砂丘の前の再会を読んだ
  ["_ch5_after_party", "progression"],
  ["_ch5_party_seat", "progression"],
  ["_ch5_party_conflict", "progression"], // 打ち上げの修羅場で反応まで読んだ恋人（chapters/ch5-party.js・#2815）
  ["_ch5_party_sumi_cover", "progression"], // 打ち上げの修羅場の後にスミさんの締めを読んだ（chapters/ch5-party.js・#4690）
  ["_ch5_shop_talks", "progression"],
  ["_ch5_catering", "progression"], // 第5章の出張シーシャの依頼（次に届く日・今の依頼・作った回数。chapters/ch5-catering-model.js）。くじ券そのものは kujiTickets（GCH25 から持ち越す）
  // 第5章の台本の選択で選んだ答え（#5225）。後日の場面で一言返すための章内の記録
  ["_ch5_face_evening", "progression"], // 新人編の初日、はじめの猫の顔を「閉店前は、だいたい」と答えた（三人目の場面で返る）
  ["_ch5_face_kept", "progression"], // 同じく、描き直そうかと聞いて「そのままでいい」と言われた
  ["_ch5_cat_timer", "progression"], // ノートの名前で、つむぎが好きな猫にタイマーの横の猫を選んだ（勝負の朝の黒板で返る）
  ["_ch5_cat_dragon", "progression"], // 同じく、龍の煙を尻尾にした猫を選んだ
  ["_ch5_doctor_smoke", "progression"], // C.STATIONで博士に「むせない台」のことを言った（勝負の後の共作で返る）
  ["_ch5_doctor_light", "progression"], // 同じく、器具の青い光のことを聞いた
  ["_ch5_shop_stamps", "progression"], // 第5章の店めぐり帳（判子を押した店・受け取ったくじ券・帳面を開いた印。chapters/ch5-shop-stamps-model.js）。周回では白紙から
  ["_mukai_shift_day", "progression"],
  ["_mashiro_time", "person"],
  ["_ch4_companion_time", "person"], // 第4章で同行した恋人と宿で過ごした場面と最後の日（chapters/companion-time.js・BLC08） // 恋人のましろと mukai で過ごした回数と最後の日（chapters/mashiro-time.js・BLC03）
  ["_ch5_tokyo_talks", "progression"],
  ["_cheat_go", "progression"],
  ["_cinema_visit", "progression"],
  ["_cinema_seen_ch2_shark", "progression"],
  ["_cinema_seen_ch2_kungfu", "progression"],
  ["_cinema_seen_ch2_mascot", "progression"],
  ["_cinema_seen_ch2_space", "progression"],
  ["_cinema_seen_ch2_monster", "progression"],
  ["_cinema_seen_ch2_detective", "progression"],
  ["_cinema_seen_ch4_shark", "progression"],
  ["_cinema_seen_ch4_zombie", "progression"],
  ["_cinema_seen_ch4_shisha", "progression"],
  ["_cinema_seen_ch5_shark", "progression"],
  ["_cinema_seen_ch5_monster", "progression"],
  ["_cinema_seen_ch5_champ", "progression"],
  ["_city_guest_day", "progression"],
  ["_coal_cube_learned", "unlock"], // キューブ炭の授業（M-W1）
  ["_coal_four_unlocked", "unlock"], // 炭の4点置き（M-W2）
  ["_coal_mix_unlocked", "unlock"], // 旧版の解放記録。現行の炭選びでは参照しない。
  ["_cold_pending", "pending"],
  ["_confession_due", "pending"],
  ["_confession_go", "person"],
  ["_strain_keep", "person"], // 別れ話で選んだ答え（core/lover-strain.js の STRAIN_OUTCOME_FLAGS）。再生の前後で消す
  ["_strain_excuse", "person"],
  ["_strain_end", "person"],
  ["_strain_reunion_go", "person"], // やり直しを申し込むかの答え（core/lover-strain.js の STRAIN_REUNION_FLAG）。再生の前後で消す
  ["_confession_wait", "pending"],
  ["_craft_last_preparation", "progression"], // 同じ練習・注文の配合と穴配置。周回内の制作記録
  ["_craft_practice_runs", "progression"],
  ["_day1_shift_ended", "progression"],
  ["_delivery_adam", "person"],
  ["_delivery_adam_done", "person"],
  ["_delivery_adam_told", "person"],
  ["_delivery_adam_visit_done", "person"],
  ["_delivery_batch_started", "progression"],
  ["_delivery_minto", "person"],
  ["_delivery_minto_done", "person"],
  ["_delivery_network_told", "progression"],
  ["_delivery_report_done", "progression"],
  ["_delivery_schedule_v2", "progression"],
  ["_elapsed_calendar", "progression"],
  ["_errand_lemon_expensed", "progression"],
  ["_errand_mint_expensed", "progression"], // 買い出しで店の経費を使ったかを記録する旧既定キー（daily/shop.js）
  ["_errand_naru_visited", "progression"],
  ["_errand_scout_done", "progression"],
  ["_errand_scout_told", "progression"],
  ["_errand_shop_done", "progression"],
  ["_errand_shop_told", "progression"],
  ["_lemon_gift_read", "progression"], // 第1章初日のレモン贈答の場面を読み終えた（daily/calendar.js）
  ["_ev_ageha_cameo", "person"],
  ["_ev_ageha_kannon", "person"],
  ["_ev_ageha_return_bag", "person"],
  ["_ev_baito_regular_02", "progression"],
  ["_ev_day5", "progression"],
  ["_ev_first_practice", "progression"],
  ["_ev_last_night", "progression"],
  ["_ev_meet_rivals", "progression"],
  ["_ev_midcheck", "progression"],
  ["_ev_uezono_cameo", "person"],
  ["_ev_rehearsal", "progression"],
  ["_ev_kuraudo_cameo", "person"],
  ["_ev_reviewer_cameo", "progression"],
  ["_ev_reviewer_payoff", "progression"],
  ["_ev_rio_monitor", "person"],
  ["_ev_salaryman", "progression"],
  ["_ev_salaryman_change", "progression"],
  ["_ev_tsumugi_sketch", "person"],
  ["_eve_slept", "progression"], // #2088 前夜の早寝（その夜の告白を後回し）
  ["_fit_since", "progression"], // 旧セーブのジムの風邪予防。現在は参照せず、周回時に除く
  ["_flavor_anise", "unlock"],
  ["_flavor_basil", "unlock"],
  ["_flavor_black_pepper", "unlock"],
  ["_flavor_cappuccino", "unlock"],
  ["_flavor_cardamom", "unlock"],
  ["_flavor_coffee", "unlock"],
  ["_flavor_dark_chocolate", "unlock"],
  ["_flavor_death_by_ice", "unlock"],
  ["_flavor_dragonfruit", "unlock"],
  ["_flavor_espresso", "unlock"],
  ["_flavor_gardenia", "unlock"],
  ["_flavor_ginger", "unlock"],
  ["_flavor_grape", "unlock"],
  ["_flavor_guava", "unlock"],
  ["_flavor_ice_grape", "unlock"],
  ["_flavor_ice_lemon", "unlock"],
  ["_flavor_jasmine", "unlock"],
  ["_flavor_lavender", "unlock"],
  ["_flavor_licorice", "unlock"],
  ["_flavor_lychee", "unlock"],
  ["_flavor_peppermint_shake", "unlock"],
  ["_flavor_popcorn", "unlock"],
  ["_flavor_rose", "unlock"],
  ["_flavor_sakura", "unlock"],
  ["_flavor_violet_rose", "unlock"],
  ["_flavor_white_rose", "unlock"],
  ["_friend_hiyori", "person"],
  ["_friend_minto", "person"],
  ["_friend_noor", "person"],
  ["_friend_samechan", "person"],
  ["_gym_member", "progression"], // サクッとジムの会員。周回には持ち越さない（#5577・2026-12-17 オーナー決定）
  ["_gym_stamina", "progression"], // ジムの運動で上がった体力の上限（最大+5・core/stats.js の trainAtGym）
  ["_hiyori_bond_finale_done", "person"],
  ["_hiyori_bond_question_done", "person"],
  ["_hiyori_charm_done", "person"],
  ["_hiyori_clockout_done", "person"],
  ["_hiyori_cracks_done", "person"],
  ["_hiyori_encounter_day", "person"],
  ["_hiyori_feelings_spoken", "person"],
  ["_hiyori_meeting_done", "person"],
  ["_hiyori_meeting_shop", "person"],
  ["_hiyori_message_delivered", "person"],
  ["_hiyori_minto_seat_done", "person"], // ぺぱーみんとの相席で一度だけ（REL07・daily/hiyori.js）
  ["_hiyori_peach_talk_done", "person"],
  ["_hiyori_promise_done", "person"],
  ["_hiyori_real_self_known", "person"],
  ["_hiyori_repeat_count", "person"],
  ["_hiyori_sumi_message_done", "person"],
  ["_hiyori_tonari_afterwork_done", "person"],
  ["_hiyori_tonari_followup_done", "person"],
  ["_hiyori_tonari_ready", "person"],
  ["_hiyori_tonari_return_done", "person"],
  ["_hiyori_work_talk_done", "person"],
  ["_hole_outer24_unlocked", "unlock"],
  ["_home_shisha_day", "progression"],
  ["_home_lavender_sleep", "progression"],
  ["_dense_pack_legacy", "unlock"],
  ["_dubai_bonds", "progression"], // 太陽・シェイクの段階・手紙の既読（chapters/dubai-bonds.js）
  ["_home_tonight", "progression"],
  ["_home_trial_plan", "progression"],
  ["_intro_", "progression"],
  ["_intro_maki", "person"],
  ["_intro_meguru", "person"],
  ["_rokuro_guided", "person"],
  ["_rokuro_pending", "pending"],
  ["_rokuro_pieces", "unlock"],
  ["_rokuro_plays", "unlock"],
  ["_intro_noor", "person"],
  ["_intro_sai", "person"],
  ["_intro_salaryman", "person"], // 鉄仮面さんの登場カットイン。第1章の講座の後の通り名の場面を流すか（chapters/ch1.js・#4716 OPF06）
  ["_kuji_seen", "ui"],
  ["_gift_claims", "unlock"], // 侠煙堂の合言葉。消耗品を使い切った後や次の周回でも再配布しない。
  ["_kuji_s_ramune", "unlock"], // S賞のラムネを受け取ったくじ。限定台の箱をリセットしても初回特典は復活しない。
  ["_kuji_tool_skins", "unlock"], // 台の外観、ホース・トングの色、B賞と交流のマウスピースの所持・選択。
  ["_kuji_handle_skin", "unlock"], // ラストワンのハンドルスキンの所持・選択。
  ["_kuji_last_one_retro_v1", "unlock"], // 黒宵スキンの遡及付与を一度だけにする印。周回で消えると降格賞品が別入手経路になる。
  ["_kumicho_sento_introduced", "person"],
  ["_last_night", "progression"],
  ["_legacy_mint_tournament", "progression"],
  ["_lime_contact_adam", "person"],
  ["_lime_contact_ageha", "person"],
  ["_lime_contact_hiyori", "person"],
  ["_lime_contact_mukai_master", "person"],
  ["_lime_contact_kumicho", "person"],
  ["_lime_contact_ayatori", "person"],
  ["_lime_contact_mashiro", "person"],
  ["_lime_contact_master_hookah", "person"], // 王煙楼。龍々水煙館の段階会話で交換する（第4章ドバイ）
  ["_lime_contact_da_silva", "person"], // 太陽。FESTAの段階会話で交換する（第4章ドバイ）
  ["_lime_contact_minto", "person"],
  ["_lime_contact_naru", "person"],
  ["_lime_contact_noor", "person"],
  ["_lime_contact_kuraudo", "person"],
  ["_lime_contact_rio", "person"],
  ["_lime_contact_samechan", "person"],
  ["_lime_contact_steve", "person"],
  ["_lime_contact_tsumugi", "person"],
  ["_lime_contact_volk", "person"],
  ["_hint_invite", "ui"], // LIMEの誘いの初回案内（daily/phone.js）
  ["_hint_mukai_baito", "ui"], // LIMEのmukaiのシフトの初回案内（daily/phone.js）
  ["_hint_sumi_baito", "ui"], // LIMEのスミさんのシフトの初回案内（daily/phone.js）
  ["_first_lime_sent", "progression"], // 第1章の最初のLIME（つむぎ・DAY2の夜かDAY3の朝。daily/phone.js・#4823）が届いた
  ["_lime_opened", "ui"],
  ["_lime_tut", "ui"],
  ["_lotos_vent_hint", "ui"],
  ["_met_adam", "person"],
  ["_met_ageha", "person"],
  ["_met_da_silva", "person"],
  ["_met_dr_charcoal", "person"],
  ["_met_emil", "person"],
  ["_met_hiyori", "person"],
  ["_met_kumicho", "person"],
  ["_met_ayatori", "person"],
  ["_met_uezono", "person"],
  ["_met_mashiro", "person"],
  ["_met_master_hookah", "person"],
  ["_met_minto", "person"],
  ["_met_mukai_master", "person"],
  ["_met_sensu", "person"],
  ["_met_noor", "person"],
  ["_met_naru", "person"],
  ["_met_kuraudo", "person"],
  ["_met_rio", "person"],
  ["_met_samechan", "person"],
  ["_met_khalil", "person"],
  ["_met_faris", "person"],
  ["_met_sheikh", "person"],
  ["_met_steve", "person"],
  ["_met_tsumugi", "person"],
  ["_met_volk", "person"],
  ["_minto_cheki_keep_done", "person"],
  ["_minto_cool_mint_done", "person"], // 極冷ミントの味見（SPC15・daily/spots.js）
  ["_minto_twoshot_at", "person"], // 2ショットの回を読んだ来店の回数（PFC17・daily/spots.js。あいだに一度いつもの来店を挟む）
  ["_minto_fifth_done", "person"],
  ["_minto_history_shared", "person"],
  ["_minto_identity_revealed", "person"],
  ["_minto_name_known", "person"],
  ["_minto_phantom_shared", "person"],
  ["_minto_private_done", "person"],
  ["_minto_quiet_hello_done", "person"],
  ["_minto_side_seat_done", "person"],
  ["_minto_store_lime_reminder", "person"],
  ["_minto_timer_hand_done", "person"],
  ["_motion_seen_", "progression"],
  ["_naru_venue_invited", "person"],
  ["_night_event_day", "progression"],
  ["_noor_ch5_promise", "person"], // 第5章の砂丘の再会で、告白を待つ約束の続きを出す一時の印（chapters/ch5-dubai.js。再生の前に立て、後で消す）
  ["_noor_confession_other_lover", "person"], // DSR20 告白の場面の一時の印（再生の前に立て、後で消す）
  ["_noor_confession_visit", "person"], // 第5章で締めくくりを迎えた人の告白の言い方を出す一時の印（chapters/ch4-desert.js。再生の前に立て、後で消す）
  ["_noor_story_seat_edge", "person"], // #3081 の人物別既読。周回ではリセット
  ["_oneesan_id_checked", "progression"],
  ["_op_praise_report", "progression"],
  ["_op_praise_talent", "progression"],
  ["_outing_done_adam", "person"],
  ["_outing_done_ageha", "person"],
  ["_outing_done_hiyori", "person"],
  ["_outing_done_kumicho", "person"],
  ["_outing_done_minto", "person"],
  ["_outing_done_naru", "person"],
  ["_outing_done_kuraudo", "person"],
  ["_outing_done_rio", "person"],
  ["_outing_done_ayatori", "person"], // 洞吹・スティーブ・ヴォルクの♥3の外出（#3097 PR-H）。東京の約束か大会後の寄り道で立つ
  ["_outing_done_samechan", "person"],
  ["_outing_done_steve", "person"],
  ["_outing_done_tsumugi", "person"],
  ["_outing_done_volk", "person"],
  ["_overwork", "progression"],
  ["_pakki_first_spin_pending", "pending"],
  ["_prep_flavor", "progression"],
  ["_prep_flavor_expensed", "progression"],
  ["_prep_lemon_expensed", "progression"],
  ["_private_night_char", "progression"],
  ["_private_night_day", "progression"],
  ["_kuraudo_melty_greeting", "person"],
  ["_kuraudo_moonflower_listen", "person"], // ♥1「月光花」で「サビ以外も聴く」を選んだ（#5258）
  ["_kuraudo_moonflower_scene", "person"], // ♥1「月光花」で「夜の景色が浮かんだ」を選んだ（#5258）
  ["_kuraudo_purikura_after", "person"],
  ["_kuraudo_trpg_introduced", "person"],
  ["_rest_after_tournament", "progression"],
  ["_mix_idea_day", "progression"], // 日常で配合の話を読んだ最後の日（daily/mix-ideas-model.js・RCE01）
  ["_mix_idea_home_day", "progression"], // 家シーシャの途中で思いついた最後の日（同・RCE06）
  ["_recipe_sample_guide", "progression"], // サンプルレシピへの案内を出した（daily/shop.js・#5265）
  ["_rio_sample", "person"],
  ["_rio_sample_received", "person"],
  ["_roam_day", "progression"],
  ["_roam_early_closed", "progression"], // 早じまいして居合わせた人と会った夜の店（daily/roamers.js）
  ["_roam_seen_dubai_naru", "person"],
  ["_roam_seen_master_hookah", "person"],
  ["_roam_seen_da_silva", "person"],
  ["_roam_seen_sheikh", "person"],
  ["_roam_seen_dr_charcoal", "person"], // 第5章の ch5_opening が読む（よその店で博士に居合わせた回数）
  ["_ryuji_melty_greeting", "person"],
  ["_ryuji_melty_visit", "person"],
  ["_salaryman_service_order", "progression"],
  ["_salaryman_service_water", "progression"],
  ["_samechan_bond_question_done", "person"],
  ["_samechan_cinema_introduced", "person"],
  ["_samechan_cinema_impression_done", "person"],
  ["_samechan_closing_check_done", "person"],
  ["_samechan_date", "person"],
  ["_samechan_first_encounter", "person"],
  ["_samechan_heart4_done", "person"],
  ["_samechan_heart5_done", "person"],
  ["_samechan_last_date_chapter", "person"],
  ["_samechan_look_away_done", "person"],
  ["_samechan_name_known", "person"],
  ["_samechan_nickname_known", "person"],
  ["_samechan_own_seat_done", "person"],
  ["_samechan_quiet_seat_done", "person"],
  ["_samechan_sofa_test_done", "person"],
  ["_samechan_swimming_known", "person"],
  ["_samechan_unwell_done", "person"],
  ["_samechan_visit", "person"],
  ["_shishark_opened", "progression"],
  ["_shuraba_ch1", "progression"],
  ["_sick_once", "progression"],
  ["_spot_choice_adam_pray", "person"],
  ["_spot_choice_minto_extra_minute", "person"],
  ["_spot_choice_naru_cafe_share", "person"],
  ["_spot_follow_adam", "person"],
  ["_spot_follow_adam_lunch", "person"], // 街の人同士のつながりの続き（REL01〜03・daily/spot-encounters.js の FOLLOWUPS）
  ["_spot_follow_minto", "person"],
  ["_spot_follow_minto_hiyori", "person"], // ひより×みんとの後日の一言（#3468 B案・daily/spot-encounters.js の FOLLOWUPS）
  ["_spot_follow_minto_samechan", "person"],
  ["_spot_follow_naru", "person"],
  ["_spot_follow_naru_rio", "person"],
  ["_spot_follow_rio_naru", "person"],
  ["_spot_seen_cafe_ch2_clock", "progression"], // #3097 第2弾（daily/spot-encounters.js の第2章の回）
  ["_spot_seen_cafe_ch2_shiori_walk", "person"],
  ["_spot_seen_cafe_ch2_commute", "progression"],
  ["_spot_seen_cafe_ch2_foam", "progression"], // #3097 第1弾（daily/spot-encounters.js の第2章の回）
  ["_spot_seen_cafe_ch2_uezono", "person"], // #3097 PR-I 喫茶こはくの上園さん（第2章）
  ["_spot_seen_cafe_ch2_taste", "progression"],
  ["_spot_seen_cafe_uezono_break", "person"],
  ["_spot_seen_cafe_master_quiz", "progression"],
  ["_spot_follow_cafe_master_quiz", "progression"],
  ["_spot_seen_cafe_naru_break", "person"],
  ["_spot_seen_cafe_naru_rio", "person"],
  ["_spot_seen_ch1_tsumugi_low_water", "person"],
  // #3097 PR-B: 第2章の地元の雨の回（daily/spot-encounters.js の chapterRainScene）
  ["_spot_seen_cafe_ch2_rain", "progression"],
  ["_spot_seen_ch2_rest_rain", "progression"],
  ["_spot_seen_choizap_ch2_rain", "progression"],
  ["_spot_seen_cs_ch2_rain", "progression"],
  ["_spot_seen_choizap_ch2_aircon", "progression"], // VOL16（#3097 計画 2-9）
  ["_spot_seen_choizap_ch2_balance", "progression"], // VOL16
  ["_spot_seen_choizap_ch2_neck", "progression"], // #3097 第2弾
  ["_spot_seen_choizap_ch2_numbers", "progression"],
  ["_spot_seen_choizap_ch2_shoelace", "progression"], // VOL16
  ["_spot_seen_choizap_ch2_stairs", "progression"], // #3097 第1弾
  ["_spot_seen_choizap_minto", "person"],
  ["_spot_seen_choizap_naru", "person"],
  ["_spot_seen_choizap_oldman", "progression"],
  ["_spot_follow_choizap_oldman", "progression"],
  ["_spot_seen_cs_ch2_candy", "progression"], // #3097 第2弾
  ["_spot_seen_cs_ch2_haze", "progression"],
  ["_spot_seen_cs_ch2_new_staff", "progression"], // #3097 第1弾
  ["_spot_seen_cs_kemuri_sample", "person"],
  ["_spot_seen_hiyori_shop_minto_seat", "person"], // ぺぱーみんとの夜の相席で一度だけ（#3468 B案・daily/hiyori.js）
  ["_spot_seen_kannon_adam", "person"],
  ["_spot_seen_kannon_adam_lunch", "person"],
  ["_spot_seen_kannon_adam_pakki", "person"],
  ["_spot_seen_kannon_ch2_wish", "progression"],
  ["_spot_seen_kannon_ch2_coin", "progression"], // VOL16（#3097 計画 2-9）
  ["_spot_seen_kannon_ch2_incense", "progression"], // #3097 第2弾
  ["_spot_seen_kannon_ch2_omikuji", "progression"], // #3097 第1弾
  ["_spot_seen_kannon_ch2_temizu", "progression"], // VOL16
  ["_spot_seen_kannon_oldman", "progression"],
  ["_spot_seen_samechan_shop_minto_gift", "person"],
  ["_stk_ch3_names_blacked", "progression"], // 第3章2日目の夜、ノートの教わった人の名前を塗りつぶした（2026-11-24 添削 N1。第3章で書き戻し、第5章の開幕で返る）
  ["_stk_kemuri_thermo_borrowed", "progression"],
  ["_stk_kemuri_thermo_declined", "progression"],
  ["_stk_title_customer_back", "progression"],
  ["_stk_title_customer_half", "progression"],
  ["_stk_title_customer_met", "progression"],
  ["_story_shuraba_unresolved", "pending"],
  ["_sumi_attack_learned", "unlock"], // 蒸らし中に雑念を斬るアタックの授業（M-S1）
  ["_sumi_cardamom_learned", "unlock"], // tonariの仕事後に教わった隠し味（旧M-W6）
  ["_sumi_double_apple_received", "person"],
  ["_sumi_rig_home_seen", "progression"],
  ["_sumi_rig_received_day", "progression"],
  ["_sumi_rig_returned", "progression"],
  // 凛想が味の不調に気づいた回（第2章）を読んだか。第3・4章の出発前の凛想の会話が分岐に使う（data/dialogue/ch3_ch4_home.json）
  ["_talk_seen_ch2_rio_taste", "person"],
  // なるの看板の電球の回（第2章）を読んだか。休業の夜の消えた看板と、第4章の到着で再開後の看板を一言返す分岐に使う（STK81・STK85）
  ["_talk_seen_ch2_naru_sign_light", "person"],
  // #3097 PR-I: サメちゃんの第2章の会話（daily/samechan.js）と、鉄仮面さんのシフト上がり（daily/tonari.js）。後日の LIME の条件に使う
  ["_talk_seen_ch2_samechan_resting_shark", "person"],
  ["_talk_seen_ch2_shift_talk_salaryman", "person"],
  // 第3章の出発前の送り出しを読んだか（#3097 PR-I）。第4章の出発前のその人の会話が、報告の分岐に使う（data/dialogue/ch4_prep_home.json）
  ["_talk_seen_ch3_prep_hiyori", "person"],
  ["_talk_seen_ch3_prep_kumicho", "person"],
  ["_talk_seen_ch3_prep_kuraudo", "person"],
  // 第3章の出発前に凛想から「向こうの顔」を頼まれたか。第4章の出発前の凛想の会話が、その報告の分岐に使う
  ["_talk_seen_ch3_prep_kuraudo_live", "person"], // クラウドのライブの夜（第3章の準備期間・RVE07）
  ["_talk_seen_ch3_prep_rio", "person"],
  ["_talk_seen_ch3_prep_tsumugi", "person"], // #3097 PR-I（上の3つと同じ）
  // 第5章の来店後に届くLIMEの既読条件（#3097）。
  ["_talk_seen_ch5_adam_shop", "person"],
  ["_talk_seen_ch5_kuraudo_shop", "person"],
  ["_talk_seen_ch5_rio_naru_order", "person"],
  ["_tsumugi_contest_art_seen", "person"],
  ["_tsumugi_contest_draft_hands", "person"],
  ["_tsumugi_contest_draft_window", "person"],
  ["_tsumugi_contest_eve", "person"],
  ["_tsumugi_contest_progress", "person"],
  ["_tsumugi_contest_research", "person"],
  ["_tsumugi_contest_submitted", "person"],
  ["_tsumugi_pink_smoke_done", "person"], // 煙がピンク（SPC13・daily/spots.js）
  ["_tsumugi_story_day", "person"],
  ["_trpg_tutorial_seen", "ui"],          // 店長のTRPGの遊び方説明を既読（表紙の「はじめての人へ」でいつでも見直せる）
  ["_tutorial_done", "progression"],
  ["_tutorial_requested", "progression"],
  ["_tutorial_skipped", "progression"],
  ["_vertical_map_tutorial_done", "ui"],
  ["_vs_guide_done", "ui"], // DAY7: 地図の「VS」の押し方・勝負の決まり（looks/vertical/map-tutorial.js）
  ["_vs_guide_others_done", "ui"], // 最初の勝負の後: ほかの店主とも勝負の約束ができること
  ["_venue_lime_reminders", "progression"],
  ["ch1_adam_after_ch1_done", "person"],
  ["ch1_flavor_police_event", "progression"],
  ["ch1_forced_ageha_encounter_done", "person"],
  ["ch1_forced_opening_done", "progression"],
  ["ch1_forced_sumi_eve_done", "person"],
  ["ch1_forced_sumi_final_done", "person"],
  ["ch1_forced_sumi_story_done", "person"],
  ["ch1_forced_sumi_training_done", "person"],
  ["ch1_forced_tournament_done", "progression"],
  ["ch1_forced_tsumugi_eve_done", "person"],
  ["ch1_forced_tsumugi_first_done", "person"],
  ["ch1_forced_tsumugi_smoke_color_done", "person"],
  ["ch1_minto_after_ch1_done", "person"],
  ["ch1_naru_after_return_done", "person"],
  ["ch1_tournament_rank_not_1", "progression"],
  ["ch1_tsumugi_regular", "person"],
  ["ch2_ageha_after_ch2_done", "person"],
  ["ch2_forced_abyss_baito_done", "progression"],
  ["ch2_forced_ageha_visit_done", "person"],
  ["ch2_forced_opening_done", "progression"],
  ["ch2_forced_pre_tournament_done", "progression"],
  ["ch2_forced_recovery_done", "progression"],
  ["ch2_forced_rivals_firstsight_done", "progression"],
  ["ch2_forced_slump_taste_done", "progression"],
  ["ch2_forced_sofa_burn_done", "progression"],
  ["ch2_kumicho_after_ch2_done", "person"],
  ["ch2_volk_after_ch2_done", "person"],
  ["ch3_forced_abyss_recovery_done", "progression"],
  ["ch3_forced_individuality_doubt_done", "progression"],
  ["ch3_forced_mashiro_encounter_done", "person"],
  ["ch3_forced_mashiro_practice_done", "person"],
  ["ch3_forced_opening_done", "progression"],
  ["ch3_forced_tokyo_shop_done", "progression"],
  ["ch3_volk_after_ch3_done", "person"],
  ["ch4_forced_opening_done", "progression"],
  ["interval_2_day1_done", "progression"],
  ["interval_3_day1_done", "progression"],
  ["interval_day1_morning_done", "progression"],
  ["interval_day1_naru_lime_done", "person"],
  ["interval_day2_adam_lime_done", "person"],
  ["interval_day3_sumi_call_done", "person"],
  ["interval_day5_eve_done", "progression"],
  ["interview_honest", "progression"],
  ["interview_pride", "progression"],
  ["interview_sumi", "person"],
  ["known_name_adam", "person"],
  ["known_name_mashiro", "person"],
  ["known_name_minto", "person"],
  ["known_name_tsumugi", "person"],
  ["met_naru", "person"],
  ["minto_taste_amai", "person"],
  ["minto_taste_shibui", "person"],
  ["naru_first_bluff", "person"],
  ["naru_first_honest", "person"],
  ["pakki_app_installed", "unlock"],
  ["romance_ageha", "person"],
  ["romance_minto", "person"],
  ["seenDemo", "ui"],
  ["seenStepIntro", "ui"],
  ["_kannon_growth_intro_done", "ui"],
  ...["welcome", "night", "farewell", "again"].flatMap(kind => [
    [`_ch5_noor_lover_${kind}`, "progression"], [`_lover_exp_ch5_noor_lover_${kind}`, "person"],
  ]),
  ...[1, 2, 3, 4, 5].flatMap(level => ["", "_b"].flatMap(suffix => {
    const id = `lover_noor_lv${level}${suffix}`;
    return [[`_lover_exp_${id}`, "person"], [`_${id}_reward_done`, "person"]];
  })),
  ...[0, 1, 2].map(i => [`_homecoming_seen_${i}`, "ui"]),
  ["_hidane_stock_notice", "ui"], // はじめて火種を手に入れた時の案内カード（SBD108）。一度見たら周回しても出さない
  ["spot_cafe_naru_done", "person"],
  ["spot_choizap_minto_done", "person"],
  ["spot_kannon_adam_done", "person"],
  ["tsumugi_first_quiet", "person"],
];

/** 動的生成 flag のファミリ分類: [パターン, カテゴリ]（`*` は任意の文字列）。carry 系を先に置く */
export const FLAG_FAMILY_RULES = [
  ["_affinity_first_meeting_pending_*", "pending"], // 未精算の初対面は周回をまたがない
  ["_homecoming_seen_*", "ui"], // 定型帰宅3本の読了
  ["_motion_seen_*", "ui"],
  ["_lime_exchange_shown_*", "ui"],
  ["_flavor_*", "unlock"],
  ["_date_topic_*", "progression"], // 恋人のデートの話題の進み（#4030・daily/date-scene.js の dateTopicFlag）。周回では最初の話題から
  ["_ch5_noor_lover_*", "progression"], // 第5章、恋人のヌールの出迎え・夜・見送り・二度目の出迎えを読んだ（#4010・ch4-desert-progress.js の noorLoverReadFlag）
  ["_*_affinity_question_done", "person"],
  ["_*_affinity_released_pts", "person"],
  ["_*_affinity_stage_released_pts", "person"],
  ["_*_affinity_waiting_pts", "person"],
  ["_*_love_waiting_pts", "person"],
  ["_*_reward_done", "person"],
  ["_*_story_waiting_pts", "person"],
  ["_ch2_*", "progression"],
  ["_ch3_read_*", "progression"],
  ["_eve_reflect_*", "progression"], // 大会前夜の内省（心得の盤 SPEC 2.8）。章ごとに1回
  ["_ch3_trial_*", "progression"],
  ["_city_guest_count_*", "progression"], // 繰り返しの来店の巡回の位置（daily/city-guests.js・RVE07）
  ["_city_guest_seen_*", "progression"],
  ["_cinema_seen_*", "progression"], // 路地裏シネマで観た作品（core/cinema-discovery.js）。周回では最初から観直す
  ["_cinema_count_*", "progression"], // 作品ごとに次に流す上映の位置（core/cinema-discovery.js の countFlag）
  ["_petit_seen_*", "progression"], // プチ修羅場の読んだ場面（core/petit-shuraba.js の petitSeenFlag）
  ["_roam_seen_*", "person"],
  ["_trpg_topic_*", "person"], // 部活の話は周回ごとに対面し直す
  ["_venue_arrival_*", "progression"], // 遊び場の来店のやり取り（daily/venue-arrivals.js）。巡回・一度きりの回は周回ごとに読み直す
  ["_date_inv_*", "person"],
  ["_delivery_*", "progression"],
  ["_friend_*", "person"],
  ["_hiyori_shop_*", "progression"],
  ["_intro_*", "progression"],
  ["_invitation_visit_*", "progression"],
  ["_invited_*", "pending"],
  ["_lime_contact_*", "person"],
  ["_lime_reply_nudged_*", "progression"],
  ["_lover_*", "person"],
  ["_mastery_practice_*", "progression"],
  ["_mix_idea_read_*", "progression"], // 読んだ配合の話（daily/mix-ideas-model.js）。次の周回ではまた読める
  ["_met_*", "person"],
  ["_noor_story_*", "person"], // #3081 カフェ・オアシスの物語。未読を周回へ持ち越さない
  ["_morning_*", "progression"],
  ["_note_*", "progression"],
  ["_outing_done_*", "person"],
  ["_rescheduled_*", "pending"],
  ["_samechan_date_*", "person"],
  ["_shift_mix_*", "progression"],
  ["_shift_order_*", "progression"],
  ["_spot_*", "progression"],
  ["_talk_seen_*", "person"], // 章の間だけ店で読む会話（第2章の凛想・daily/spots.js の CHAPTER_TALKS）
  ["_sumi_baito_inv_*", "pending"],
  ["_mukai_baito_inv_*", "pending"],
  ["_temporary_closed_*", "progression"],
];

const exactFlagRules = new Map(FLAG_EXACT_RULES);
const familyMatchers = FLAG_FAMILY_RULES.map(([pattern, category]) => [
  new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, (c) => (c === "*" ? ".*" : `\\${c}`))}$`),
  category,
]);

/** flag 名の性質分類。分類が無ければ null（呼び出し側の既定はリセット） */
export function classifyFlag(name) {
  if (exactFlagRules.has(name)) return exactFlagRules.get(name);
  for (const [re, category] of familyMatchers) if (re.test(name)) return category;
  return null;
}

/** flag の引き継ぎ判定。未分類は既定でリセット（設計書 §2.3） */
export function flagVerdict(name) {
  const category = classifyFlag(name);
  return category ? FLAG_CATEGORY_VERDICT[category] : "reset";
}

/**
 * 真エンド時点の state から、引き継ぐ項目だけを抜き出したスナップショットを作る。
 * 許可リスト方式: ここに書いた項目しか入らない。引き継ぎ率・上限の調整（§10 の判断）は
 * ここでは行わず、値はそのまま写す（所持金だけは保存形式の上限 MAX_MONEY で切る）。
 */
export function buildCarryPackage(s) {
  const data = {};
  data.stats = Object.fromEntries(STAT_KEYS.map((k) => [k, Number.isFinite(s?.stats?.[k]) ? s.stats[k] : 0]));
  data.statXp = clone(s?.statXp ?? {});
  if (s?.growth && typeof s.growth === "object" && !Array.isArray(s.growth)) {
    // 恋人EXPの先行保存と既存previewは同じ台帳。切替や周回で精算済みXPを再精算しない。
    const g = data.growth = clone(s.growth);
    g.fresh = { chapter: 1, counts: {} };
    g.firsts = { people: [], places: [] };
    g.discoveries = { recipes: [], golden: [] };
    g.read = [];
    g.chapterLog = {}; g.tournamentXp = {}; g.cleared = [];
    g.giftedAll = Object.fromEntries(Object.entries({
      ...(s.growth.giftedAll && typeof s.growth.giftedAll === "object" && !Array.isArray(s.growth.giftedAll) ? s.growth.giftedAll : {}),
      ...(s.growth.gifted && typeof s.growth.gifted === "object" && !Array.isArray(s.growth.gifted) ? s.growth.gifted : {}),
    }).filter(([, v]) => !!v).map(([id]) => [id, true]));
    g.gifted = {};
    g.today = { xp: Math.max(0, (Number(g.xp) || 0) - (Number(g.settledXp) || 0)), learned: {}, gifts: [] };
    // 新しい周回は第1章から。章のはじめの盤（章末の淡い面）を引き継いだ盤で記録しておく
    g.chapterStart = { chapter: 1, nodes: Array.isArray(g.nodes) ? [...g.nodes] : [], level: g.level };
  }
  data.money = Math.min(MAX_MONEY, Math.max(0, Math.round(Number(s?.money) || 0)));
  data.shishaShopSpend = Number.isSafeInteger(s?.shishaShopSpend) ? Math.max(0, s.shishaShopSpend) : 0;
  data.flavors = clone(s?.flavors ?? []);
  data.flavorStock = clone(s?.flavorStock ?? {});
  data.coalStock = cleanCoalStock(s?.coalStock);
  data.ramuneStock = cleanRamuneStock(s?.ramuneStock);
  data.consumableEffects = cleanConsumableEffects(s?.consumableEffects);
  data.flavorMastery = clone(s?.flavorMastery ?? {});
  data.flavorLessons = clone(s?.flavorLessons ?? []);
  data.ownRecipes = clone(s?.ownRecipes ?? []);
  data.goods = clone(s?.goods ?? []);
  // くじ: 第5章の限定台くじ（KJ05）の箱は持ち越さない。くじ券（kujiTickets・GCH25）は持ち越す
  data.kuji = clone(s?.kuji && typeof s.kuji === "object" && !Array.isArray(s.kuji) ? s.kuji : {});
  for (const grade of KUJI_LIMITED_GRADES) delete data.kuji[grade];
  data.reel = clone(s?.reel ?? {});
  data.kujiTickets = Number.isInteger(s?.kujiTickets) && s.kujiTickets > 0 ? Math.min(KUJI_TICKET_HARD_MAX, s.kujiTickets) : 0; // 旧券の換算分（#4775）も切り捨てない
  data.best = clone(s?.best ?? {});
  // 装備: 借りた卓上台とくじ限定の台（KJ05）を除いた所持を引き継ぐ。旧版の好感度の締めくくりでもらった専用ハガルも引き継ぐ（NGC01）。
  // 装備中の枠も、残った所持にあるものだけを残す（空いた枠を既定装備に戻すのは周回開始側の仕事で、ここでは枠ごと落とす）。
  const dropped = new Set([SUMI_RIG, ...KUJI_ONLY_EQUIPMENT]);
  data.owned = (Array.isArray(s?.owned) ? s.owned : []).filter((id) => !dropped.has(id));
  const ownedSet = new Set(data.owned);
  data.equip = Object.fromEntries(Object.entries(s?.equip ?? {}).filter(([, id]) => ownedSet.has(id)));
  // 記念品: 由来が明示されていて人物由来でないものだけ（未分類は持ち越さない）
  data.keepsakes = (Array.isArray(s?.keepsakes) ? s.keepsakes : [])
    .filter((id) => KEEPSAKE_ORIGINS[id] && KEEPSAKE_ORIGINS[id] !== "person");
  // TRPG: 部活（加入状態）は人物イベント・章進行で決まるため持ち越さない
  const trpg = s?.trpg ?? {};
  data.trpg = {
    stock: clone(trpg.stock ?? []), owned: clone(trpg.owned ?? []),
    cleared: clone(trpg.cleared ?? {}), shifts: clone(trpg.shifts ?? []),
  };
  // flags: 恒久解放・UI既読だけを、立っている（truthy）ものに限って写す
  data.flags = Object.fromEntries(Object.entries(s?.flags ?? {})
    .filter(([name, v]) => !!v && flagVerdict(name) === "carry")
    .map(([name, v]) => [name, clone(v)]));
  // 装備を引き継がない場合や限定台も、解放した外観は残す。元の所持品・flags は変更しない。
  for (const id of Array.isArray(s?.owned) ? s.owned : []) rememberRigFinish(data.flags, id);
  return data;
}
