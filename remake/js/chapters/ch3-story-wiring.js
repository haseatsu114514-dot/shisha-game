// 第3章の任意場面と大会前夜を、data/story_routes.json の選択関数（core/story-routes.js）へつなぐ
// DOMを持たないアダプタ（#1176 GAP 3-B）。再生・保存・UIは ch3.js が担う。
import { canReadOptionalStory, selectStoryEvening } from "../core/story-routes.js";
import { characterRegion, dueTokyoVisit, visitContacts } from "../core/tokyo-visits.js";
import { TOKYO_EVE_WINDOW } from "../core/tokyo-clock.js";
import { chapterThreeScenes, chapterThreeProgress, recordVolkUmbrella } from "./ch3-progress.js";
import { confessionLanded } from "./ch3-romance-entry.js";
import { AFFINITY_RANK_PTS } from "../core/stats.js";

/**
 * 仮置き（Q未決）: 渡航予定を持たず、第3章のあいだ東京にいる人物。面識（state.met）があれば前夜の present に加える。
 * steve=東京在住のライバル（near_conflict の茶化し役）、mashiro=mukaiの店員でただ一人の東京在住ヒロイン。
 * 差し替え・削除はこの定数だけ。
 */
export const TOKYO_RESIDENT_IDS = Object.freeze(["steve", "mashiro"]);
/** 東京に住むヒロイン。恋人なら、訪問の約束なしで前夜を一緒に過ごせる。 */
const RESIDENT_LOVER_IDS = Object.freeze(["mashiro"]);

/** 前夜の自由時間ウィンドウ（tokyo-clock.js）。訪問デートと前夜デートはここで一本化する。 */
export const EVENING_WINDOW = TOKYO_EVE_WINDOW;
export const optionalReadFlag = id => `_ch3_read_${id}`;

/** #3081 物語系の一度きり。既存5本の段階のあと、mukaiでこの順に一本ずつ。繰り返しには入れない。 */
export const MASHIRO_STORY_EXTRAS = Object.freeze([
  "ch3_mashiro_timer_side",
  "ch3_mashiro_cup_warm",
  "ch3_mashiro_glass_cloth",
  "ch3_mashiro_leaf_rest",
  "ch3_mashiro_bench_tea",
  // RLS10（第3章はましろを厚く描く）: 道具箱・炭の音で起きる・重い一台の間
  "ch3_mashiro_toolbox",
  "ch3_mashiro_doze",
  "ch3_mashiro_heavy_room",
]);

// 任意場面の置き場。file=台詞ファイル、after=この必須/既読場面を読み終えてから、met=面識がある人物だけ。
// afterとmetは story_routes.json の optional_requirements に足す、この章のカード上の置き方（台本は変えない）。
// away=その人物が東京に来ている間は出さない（遠くからの連絡の場面）。
// unsettled=その人物との関係が告白の返事でまだ着地していない間だけ出す（恋人・友達のままなら出さない）。
// heart=その人物の通常好感度がこの段階（♥）以上の時だけ出す。恋人の絆は数えない。
// host=寄り道の相手（行動の経験値の鍵）。省略時はその場所の主（ch3-tokyo-daily.js の OPTIONAL_HOST）。
// before=この必須/既読場面を読む前だけ出す（読んだ後は出さない。MST01 の「味が戻る前だけ」など）。
// outings=その外出（ch3-outing-progress.js の TOKYO_OUTINGS）をこの回数以上済ませた時だけ出す。
// outingsUntil の必須場面を読んだ後は、その外出が終わるので回数を問わない。
export const CH3_OPTIONAL_SCENES = Object.freeze({
  ch3_minto_small_lies: { file: "ch3_double_apple", label: "みんとからの夜の通話", location: "mukaiの裏口", bg: "bg_street_night" },
  // ましろの名乗りはむかい到着の場面。到着前に、彼女の出る噂話を置かない。
  ch3_cigarman_rumor: { file: "ch3_mukai", label: "客席の噂話", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_arrival"] },
  // RLS10: 噂が「ハットの大きな男」として大きくなり、ましろが怯える。正体は告げない（2026-10-30 オーナー決定）。
  // 裏口（てつこのベンチ）の場面だが、裏口のベンチの寄り道（ch3_mashiro_bench_tea）と同じく mukai のカードから読む。
  ch3_cigarman_shadow: { file: "ch3_mukai", label: "裏口の大きな影", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_cigarman_rumor"] },
  // RLS10: 二日目にムカイさんが撮っていた猫のラテは、本人の練習だった。翌日（DAY3）から mukai で一度。
  ch3_mukai_latte_cat: { file: "ch3_mukai", label: "猫のラテ", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_individuality_doubt"] },
  // RLS10: ラテをこぼしてハットを干した日（天気に依存しない）。常連が店主だと気づかず、コーヒーで分かる。猫のラテの後に一度。
  ch3_mukai_no_hat: { file: "ch3_mukai", label: "ハットのない日", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_latte_cat"] },
  // RLS10⑥（VOL21 第2弾）: 量りとタイマーで淹れるコーヒー。鼻が利かなかった一週間の話なので、味が戻る前だけ。
  ch3_mukai_scale_coffee: { file: "ch3_mukai", label: "量りのコーヒー", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"], before: ["ch3_taste_return"] },
  // RLS10⑥（VOL21 第2弾）: 裏口でてつこに餌を出すムカイさん。懐かれなくても、席だけ用意して待つ。
  ch3_mukai_tetsuko: { file: "ch3_mukai", label: "てつこの皿", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  // RLS10⑥（VOL21 第3弾）: 看板の電球を付け替える。片づけの間は灯りを点けておくムカイさんと、tonariの入口の灯りを知っている同業者の一言。
  ch3_mukai_sign_bulb: { file: "ch3_mukai", label: "看板の電球", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  // RLS10⑥（VOL21 第3弾）: 混んだ夜にブレーカーが落ち、暗い店でボトルの音を聴く。ましろが音で奥の台の炭に気づく。
  ch3_mukai_breaker: { file: "ch3_mukai", label: "暗い店の音", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  // RLS10⑥（VOL21 第3弾）: カフェインを抜いた豆が間違って届き、「夜でも眠れるコーヒー」と貼り出す。
  ch3_mukai_wrong_beans: { file: "ch3_mukai", label: "眠れるコーヒー", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  // RLS10⑥（VOL21 第3弾）: 窓際の常連の誕生日に、ラテにろうそく一本。
  ch3_mukai_birthday: { file: "ch3_mukai", label: "ろうそく一本", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  // RLS10⑥（VOL21 第3弾）: 洞吹が煙幕の吸わない連れのために豆を買いに来て、ムカイさんに名前を伏せて選ばされる。
  ch3_mukai_ayatori_beans: { file: "ch3_mukai", label: "名前を伏せた豆", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_ayatori_mukai_visit"] },
  // RLS10⑥（VOL21 第4便）: 入口の黒板のシーシャの欄。味が言えなくても、店のこと（炭と座る時間）なら書ける。味が戻る前だけ。
  ch3_mukai_chalkboard: { file: "ch3_mukai", label: "入口の黒板", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"], before: ["ch3_taste_return"] },
  // RLS10⑥（VOL21 第3弾）: ましろの番のまかないは激辛カレー。辛さは痛みなので、味が遠いはじめにも届く。味が戻る前だけ。
  ch3_mashiro_curry: { file: "ch3_mashiro", label: "辛いまかない", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"], before: ["ch3_taste_return"] },
  // 台本が「大会後」。大会前のカードには出ず、勝利後は ch3-aftermath-progress.js の寄り道から読む。
  ch3_cigarman_trace: { file: "ch3_mukai", label: "大会後の客席", location: "mukai", bg: "bg_mukai_shop" },
  // エミルは大会当日に初めて名乗る審査員。面識ができる前に体験会を置かない。大会後の入口は
  // ch3-aftermath-progress.js の寄り道（#2028）。既読フラグは同じ _ch3_read_ch3_emil_workshop。
  ch3_emil_workshop: { file: "ch3_rivals", label: "エミルの体験会", location: "東京", bg: "bg_street_day", met: ["emil"] },
  ch3_mashiro_play_1: { file: "ch3_mashiro", label: "休みの日の配合メモ", location: "mukai", bg: "bg_mukai_shop" },
  ch3_mashiro_play_2: { file: "ch3_mashiro", label: "問屋のティーカップ", location: "東京の問屋", bg: "bg_street_day" },
  ch3_mashiro_play_3: { file: "ch3_mashiro", label: "休憩中の約束", location: "mukai", bg: "bg_mukai_shop" },
  // 台本が「東京のシーシャ店で感じた差」を受けている。違う店の手つきを見た後に置く。
  ch3_mashiro_practice: { file: "ch3_mashiro", label: "閉店後の練習", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_tokyo_shop_gap"] },
  // 味の会話（#2022）。味を確かめる場面なので、味覚が戻った後（routes の seen）。
  ch3_mashiro_black_tea: { file: "ch3_mashiro", label: "ブラックティーを一割", location: "mukai", bg: "bg_mukai_shop" },
  // #3081 物語系。既存の段階（約束・練習・ブラックティー）のあと、mukaiで一本ずつ。
  // 大会の前後で同じ店の話なので、台本は大会に触れない。既読は _ch3_read_<id>。
  // 続く2本は、この配列のうしろへ glass_cloth の次としてつなぐ。
  ch3_mashiro_timer_side: { file: "ch3_mashiro", label: "タイマーの隣", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_play_3", "ch3_mashiro_practice", "ch3_mashiro_black_tea"] },
  ch3_mashiro_cup_warm: { file: "ch3_mashiro", label: "カップの底", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_timer_side"] },
  ch3_mashiro_glass_cloth: { file: "ch3_mashiro", label: "布巾のまま", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_cup_warm"] },
  // #3081 物語系の残り。既存の段階のあと、mukaiで一本ずつ。大会の前後で同じ店の話。
  ch3_mashiro_leaf_rest: { file: "ch3_mashiro", label: "ふわって置く", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_glass_cloth"] },
  ch3_mashiro_bench_tea: { file: "ch3_mashiro", label: "裏口のベンチ", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_leaf_rest"] },
  ch3_mashiro_toolbox: { file: "ch3_mashiro", label: "木の道具箱", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_bench_tea"] },
  ch3_mashiro_doze: { file: "ch3_mashiro", label: "炭の音", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_toolbox"] },
  ch3_mashiro_heavy_room: { file: "ch3_mashiro", label: "重い一台の間", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_doze"] },
  // MST01（2026-11-18 オーナー）: ましろの好きな十二星座の紅茶「スターサインティー」。占い師ではなく、意味を借りて励ます。
  // はじめのおひつじ座は作れない日の後・味が戻る前だけ、ましろのいて座は味の会話の後・大会の前夜の前だけ。
  ch3_mashiro_star_tea: { file: "ch3_mashiro", label: "星座の紅茶", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_rest_before_recovery"], before: ["ch3_taste_return"] },
  ch3_mashiro_star_tea_arrow: { file: "ch3_mashiro", label: "いて座の缶", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_steve_low_heat"], before: ["ch3_tournament_eve"] },
  // #3468 G案。開店前のmukaiで、ムカイさんとヨルが昼の曲順から夜の曲へ脱線する。ヨルと面識があり（クラブで名乗った後）、
  // mukaiの二日目の後。台本は大会に触れないので、大会後は ch3-aftermath-progress.js の寄り道から同じ既読で読む。好感度は動かさない。
  ch3_mukai_yoru_playlist: { file: "ch3_mukai", label: "昼の曲順", location: "mukai", bg: "bg_mukai_shop",
    met: ["yoru"], after: ["ch3_mukai_intro"], host: "yoru" },
  // RLS10: はじめと洞吹の友情。煙幕の初訪問の後、東京育ちでも今は福岡の人の洞吹と、東京のお客さん同士になる。
  ch3_ayatori_bakery: { file: "ch3_rivals", label: "パン屋の紙袋", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_first"] },
  // RLS10⑥（VOL21 第2弾）: 福岡の店のバイトの子から初めての配合が届く。パン屋の紙袋の後、大会前に一度。
  ch3_ayatori_parcel: { file: "ch3_rivals", label: "福岡からの小包", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_bakery"] },
  // RLS10⑥（VOL21 第3弾）: 間借りの店を貸した人の父（昔の乾物屋）が見回りに来る。白紙の札に「昼の乾物屋」。
  ch3_ayatori_owner_visit: { file: "ch3_rivals", label: "乾物屋の昼", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_first"] },
  // RLS10⑥（VOL21 第3弾）: 声のかすれた洞吹の代わりに、はじめが注文を聞く。大げさな噂は自信がない日に書く。
  ch3_ayatori_hoarse: { file: "ch3_rivals", label: "かすれ声の夜", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_first"] },
  // 洞吹とましろの過去。ましろ側はレモンケーキの客を見た煙幕の初訪問後、洞吹側はmukaiへ客として来た後。
  ch3_ayatori_mashiro_tea_tin: { file: "ch3_saku_mashiro", label: "茶缶の半分", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_ayatori_first"] },
  ch3_ayatori_mashiro_soon_back: { file: "ch3_saku_mashiro", label: "すぐ戻るの嘘", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_mukai_visit"] },
  // #3468 H案。mukaiの棚整理で、ムカイさんの試飲の瓶とましろの休憩用の缶に本人用の札を付ける（ましろ×ムカイさん）。
  // mukaiの二日目の後。続きは同じ棚に札が残っている後日の一言。台本は大会・恋愛に触れないので、
  // 大会後は ch3-aftermath-progress.js の寄り道から同じ既読で読む。好感度は動かさない。
  ch3_mashiro_mukai_syrup_shelf: { file: "ch3_mashiro", label: "店用の瓶", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mukai_intro"] },
  ch3_mashiro_mukai_shelf_tags: { file: "ch3_mashiro", label: "棚の札", location: "mukai", bg: "bg_mukai_shop",
    after: ["ch3_mashiro_mukai_syrup_shelf"] },
  // 洞吹とLIMEを交換する（#2028）。助言の後、煙幕への再訪で♥1になってから。後日談の片づけで返事の欄を回収する。
  ch3_ayatori_lime: { file: "ch3_rivals", label: "返事の欄", location: "煙幕", bg: "bg_yohaku_shop",
    after: ["ch3_ayatori_advice"], heart: { ayatori: 1 } },
  // スティーブとLIMEを交換する（#2028）。客として来るmukaiで、♥2になってから（mukaiの店番の通い1回で♥1なので一段上）。
  // Smoke & Glory は低温の話（DAY11の夜）の後にしか開かず空き時間が少ないので、mukaiに置く。締めくくり（daily/bonds.js）の条件。
  // はじめが客の顔を読むと知る店番の3回目（ch3_outing_mukai_steve_c）の後に開く。先に読むと、頼みごとの後で顔読みに驚く順になる。
  // 低温の話の後は店番の通いが終わるので、♥2だけで開く（顔の話はもう後から来ない）。
  ch3_steve_lime: { file: "ch3_rivals", label: "スティーブの頼みごと", location: "mukai", bg: "bg_mukai_shop",
    met: ["steve"], heart: { steve: 2 }, outings: { mukai_steve: 3 }, outingsUntil: "ch3_steve_low_heat", host: "steve" },
  // ひよりルートの tokyo_contact（#1434 決定B）。route.events と同じ条件に、mukai到着後・東京滞在中でないことを足す。
  // ましろの告白（#1930・台本は IR20 の正式原稿）。任意4場面を読み終えた後の休日に、彼女の部屋で。返事が交際／友人の着地になる。
  confession_mashiro: { file: "confession", label: "ましろちゃんの部屋でお茶（告白）", location: "ましろの部屋", bg: "bg_home_day",
    after: ["ch3_mashiro_play_3", "ch3_mashiro_practice"], unsettled: ["mashiro"] },
  hiyori_tokyo_contact: { file: "hiyori", label: "ひよりからの夜の通話", location: "閉店後のmukaiの前", bg: "bg_street_night",
    after: ["ch3_mukai_arrival"], met: ["hiyori"], away: ["hiyori"] },
  // 第2章の煙の線・水の続き（#2026）。友人は東京へ来られないので、東京に来ていない間のビデオ通話。
  ch3_tsumugi_slump: { file: "ch3_tsumugi", label: "つむぎからのビデオ通話", location: "mukai", bg: "bg_mukai_shop",
    met: ["tsumugi"], away: ["tsumugi"] },
  // ヴォルクの再訪（#2026）。初来店（DAY12夜）の後は自由時間の枠が無いので、寄り道として一度ずつ順に読む。
  ch3_volk_second: { file: "ch3_volk", label: "鉄の煙の二度目", location: "鉄の煙", bg: "bg_volk_shop", met: ["volk"] },
  ch3_volk_third: { file: "ch3_volk", label: "七冊の記録", location: "鉄の煙", bg: "bg_volk_shop", met: ["volk"] },
  ch3_volk_fourth: { file: "ch3_volk", label: "頷く順番", location: "鉄の煙", bg: "bg_volk_shop", met: ["volk"] },
  // ヴォルクとLIMEを交換する（#2028）。四度目の来店の後（routes の seen）、♥2で。締めくくり（daily/bonds.js）の条件。
  // 版3の日常ループでは大会までに読む枠が無いので、実際は大会後の寄り道（ch3-aftermath-progress.js）から読む。
  ch3_volk_lime: { file: "ch3_volk", label: "持ってきたメモ", location: "鉄の煙", bg: "bg_volk_shop",
    met: ["volk"], heart: { volk: 2 } },
  // RDP01（2026-12-19）: ナイトサイドを作った理由。初来店の「長い話だ。また今度にする」の続き。LIME交換の後（♥3）。
  // 台本は大会に触れないので、大会後は ch3-aftermath-progress.js の寄り道から同じ既読で読む。締めくくりの条件には入れない。
  ch3_volk_nightside: { file: "ch3_volk", label: "昼の写真", location: "鉄の煙", bg: "bg_volk_shop",
    met: ["volk"], heart: { volk: 3 }, after: ["ch3_volk_lime"] },
  // 好感度補充（A02–A04）。LIME交換のあと、煙幕への再訪で♥2〜4を順に読む。締めくくりの条件。
  ch3_ayatori_missed: { file: "ch3_rivals", label: "外れた予想", location: "煙幕",
    after: ["ch3_ayatori_lime"], heart: { ayatori: 2 } },
  ch3_ayatori_cleanup: { file: "ch3_rivals", label: "消すのを遅くする", location: "煙幕",
    after: ["ch3_ayatori_missed"], heart: { ayatori: 3 } },
  ch3_ayatori_liar: { file: "ch3_rivals", label: "嘘つきの欄", location: "煙幕",
    after: ["ch3_ayatori_cleanup"], heart: { ayatori: 4 } },
  // 好感度補充（A27）。嘘つきの欄のあと、最初の返事が届く再訪（♥4）。
  ch3_ayatori_first_reply: { file: "ch3_rivals", label: "最初の返事", location: "煙幕",
    after: ["ch3_ayatori_liar"], heart: { ayatori: 4 } },
  // 好感度補充（A05–A07）。低温の話のあと Smoke & Glory で♥1・♥3・♥4。締めくくりの条件。
  ch3_steve_two_timers: { file: "ch3_rivals", label: "待たせたピザ", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["steve"], heart: { steve: 1 }, after: ["ch3_steve_low_heat"], host: "steve" },
  ch3_steve_empty_seat: { file: "ch3_rivals", label: "空の席の秒数", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["steve"], heart: { steve: 3 }, after: ["ch3_steve_two_timers"], host: "steve" },
  // RDP02（2026-12-19）: 低温の原点とアメリカの家。父の小包と「蓋を開けるな」。本編の低温の話の「実家は、テキサスの
  // バーベキュー屋だ」の続き。空の席の後（♥3）。締めくくり（daily/bonds.js）の条件には入れない。
  ch3_steve_smokehouse: { file: "ch3_rivals", label: "蓋を開けるな", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["steve"], heart: { steve: 3 }, after: ["ch3_steve_empty_seat"], host: "steve" },
  ch3_steve_tongs: { file: "ch3_rivals", label: "トングの手前", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["steve"], heart: { steve: 4 }, after: ["ch3_steve_empty_seat"], host: "steve" },
  // 好感度補充（A32）。トングの手前のあと、タイマーを伏せて顔を見る練習（♥4）。
  ch3_steve_watch: { file: "ch3_rivals", label: "伏せたタイマー", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["steve"], heart: { steve: 4 }, after: ["ch3_steve_tongs"], host: "steve" },
  // 好感度補充（A08）。LIME交換のあと、締めくくりの前の五度目（♥4）。
  ch3_volk_fifth: { file: "ch3_volk", label: "残る理由", location: "鉄の煙", bg: "bg_volk_shop",
    met: ["volk"], heart: { volk: 4 }, after: ["ch3_volk_lime"] },
  // 好感度補充（A28）。五度目のあと、残した式の一項を渡す短い再訪（♥4）。
  ch3_volk_revisit: { file: "ch3_volk", label: "残した一項", location: "鉄の煙", bg: "bg_volk_shop",
    met: ["volk"], heart: { volk: 4 }, after: ["ch3_volk_fifth"] },
  // #3468 F案。スティーブが新しい店へ挨拶に寄り、帰りかけて話が再開する（ヴォルク×スティーブ）。二人と面識があり、
  // 初来店（DAY12夜）の後。続きは Smoke & Glory で、ヴォルクが先に客席へ座っている後日の一言。好感度は動かさない。
  // 台本は大会に触れないので、大会後は ch3-aftermath-progress.js の寄り道から同じ既読で読む。
  ch3_rival_volk_steve_greeting: { file: "ch3_volk", label: "長い別れ際", location: "鉄の煙", bg: "bg_volk_shop",
    met: ["volk", "steve"], after: ["ch3_volk_first"] },
  ch3_rival_volk_steve_seat: { file: "ch3_volk", label: "先に座る客", location: "Smoke & Glory", bg: "bg_steve_shop",
    met: ["volk", "steve"], after: ["ch3_rival_volk_steve_greeting"], host: "steve" },
});

// loadIntroDialogues が読む追加分（ファイル→場面ID）。routes の全任意場面・前夜場面と一致させる（story_routes.mjs で照合）。
export const CH3_STORY_DIALOGUE_FILES = Object.freeze({
  ch3_double_apple: ["ch3_minto_small_lies"],
  ch3_mukai: ["ch3_cigarman_rumor", "ch3_cigarman_shadow", "ch3_mukai_latte_cat", "ch3_mukai_no_hat", "ch3_cigarman_trace", "ch3_mukai_yoru_playlist",
    "ch3_mukai_scale_coffee", "ch3_mukai_tetsuko",
    "ch3_mukai_sign_bulb", "ch3_mukai_breaker", "ch3_mukai_wrong_beans", "ch3_mukai_birthday", "ch3_mukai_ayatori_beans", "ch3_mukai_chalkboard"],
  // 洞吹・スティーブの締めくくり（#2028）は寄り道ではなく、煙幕・Smoke & Glory を訪ねた時の「〜に呼ばれる」から
  // （daily/bonds.js の条件。版3は ch3-tokyo-daily.js、優勝の翌日は ch3-aftermath.js、旧行程は ch3.js の場面カード）。
  ch3_rivals: ["ch3_emil_workshop", "ch3_ayatori_bakery", "ch3_ayatori_parcel", "ch3_ayatori_owner_visit", "ch3_ayatori_hoarse", "ch3_ayatori_lime", "ch3_ayatori_missed", "ch3_ayatori_cleanup", "ch3_ayatori_liar", "ch3_ayatori_first_reply", "ch3_ayatori_bond_finale", "ch3_steve_lime", "ch3_steve_two_timers", "ch3_steve_empty_seat", "ch3_steve_smokehouse", "ch3_steve_tongs", "ch3_steve_watch", "ch3_steve_bond_finale"],
  // ♥3の質問と締めくくりは寄り道ではなく、場面カードの「ましろちゃんと話す」から（daily/bonds.js の条件）。
  ch3_mashiro: ["ch3_mashiro_play_1", "ch3_mashiro_play_2", "ch3_mashiro_play_3", "ch3_mashiro_practice",
    "ch3_mashiro_black_tea", "ch3_mashiro_timer_side", "ch3_mashiro_cup_warm", "ch3_mashiro_glass_cloth",
    "ch3_mashiro_leaf_rest", "ch3_mashiro_bench_tea", "ch3_mashiro_toolbox", "ch3_mashiro_doze", "ch3_mashiro_heavy_room",
    "ch3_mashiro_star_tea", "ch3_mashiro_star_tea_arrow",
    "ch3_mashiro_mukai_syrup_shelf", "ch3_mashiro_mukai_shelf_tags",
    "ch3_mashiro_curry",
    "ch3_mashiro_bond_question", "ch3_mashiro_bond_finale",
    // 恋人のましろと過ごす時間（BLC03・chapters/mashiro-time.js の MASHIRO_TIME_SCENES と同じ並び）。
    "mashiro_time_counter", "mashiro_time_train", "mashiro_time_errand", "mashiro_time_braid",
    "mashiro_time_cat", "mashiro_time_towel", "mashiro_time_jacket", "mashiro_time_mug",
    "mashiro_time_aries_cup", "mashiro_time_sagittarius_cup"],
  ch3_saku_mashiro: ["ch3_ayatori_mashiro_tea_tin", "ch3_ayatori_mashiro_soon_back"],
  hiyori: ["hiyori_tokyo_contact"],
  ch3_tsumugi: ["ch3_tsumugi_slump"],
  // ヴォルクの締めくくり（#2028）も寄り道ではなく、鉄の煙を訪ねた時の「ヴォルクに呼ばれる」から（洞吹・スティーブと同じ）。
  ch3_volk: ["ch3_volk_second", "ch3_volk_third", "ch3_volk_fourth", "ch3_volk_lime", "ch3_volk_nightside", "ch3_volk_fifth", "ch3_volk_revisit", "ch3_volk_bond_finale",
    "ch3_rival_volk_steve_greeting", "ch3_rival_volk_steve_seat"],
  // 返事の場面は告白の選択肢の next_id で入る（ch3_read_confession_mashiro は返事まで読んだ時だけ立つ）。
  confession: ["confession_mashiro", "confession_mashiro_accept", "confession_mashiro_reject"],
  // 第3章で再生しうるのは date_min_chapter が3以下の恋人だけ（あげはは第4章から）。
  tournament_dates: ["tournament_date_tsumugi", "tournament_date_minto", "tournament_date_rio",
    "tournament_date_mashiro", "tournament_date_samechan", "tournament_date_hiyori"],
  relationship_conflicts: ["ch3_shuraba_open", "ch3_shuraba_tsumugi", "ch3_shuraba_minto", "ch3_shuraba_rio",
    "ch3_shuraba_mashiro", "ch3_shuraba_samechan", "ch3_shuraba_hiyori", "ch3_shuraba_steve", "tournament_evening_overlap"],
});

/**
 * canReadOptionalStory に渡す「読み終えた場面」。実際の記録だけから組み立て、好感度や所在からは作らない。
 * - 必須場面: stage より前（章の進行が正本）。
 * - confession_minto: 返事の場面 accept が lovers へ、reject が _friend_minto へだけ書く（daily/romance.js）。
 * - ch3_national_result: 読了後に大会ランナーが立てる _ch3_tournament_won。
 * - hiyori_work_talk: ひよりルートの読了フラグ _hiyori_work_talk_done（第1〜2章で読む仕事の相談）。
 * - ch2_tsumugi_color: 第2章の夜の場面の既読 _ch2_read_ch2_tsumugi_color（ch2-story-data.js）。
 */
export function chapterThreeCompletedScenes(value) {
  const done = new Set(chapterThreeScenes(value).slice(0, chapterThreeProgress(value).stage).map(scene => scene.id));
  const flags = value.flags || {};
  if (flags._ch3_registration_read) done.add("ch3_registration");
  if (flags._ch3_tournament_won) done.add("ch3_national_result");
  if ((value.lovers || []).includes("minto") || flags._friend_minto) done.add("confession_minto");
  if (flags._hiyori_work_talk_done) done.add("hiyori_work_talk");
  if (flags._ch2_read_ch2_tsumugi_color) done.add("ch2_tsumugi_color");
  for (const id of Object.keys(CH3_OPTIONAL_SCENES)) if (flags[optionalReadFlag(id)]) done.add(id);
  return [...done];
}

/** いま読める未読の任意場面（routesの並び順）。 */
export function availableOptionalScenes(routes, value) {
  if (value?.chapter !== 3 || !value.flags?._ch3_intro) return [];
  const completedScenes = chapterThreeCompletedScenes(value);
  return routes.chapters["3"].optional.filter(id => {
    const place = CH3_OPTIONAL_SCENES[id];
    return place && !value.flags[optionalReadFlag(id)]
      && canReadOptionalStory(routes, value, id, { completedScenes })
      && (place.after || []).every(scene => completedScenes.includes(scene))
      && (place.before || []).every(scene => !completedScenes.includes(scene))
      && (place.met || []).every(who => value.met?.[who])
      && (place.away || []).every(who => characterRegion(value, { characters: {} }, who) !== "tokyo")
      && (place.unsettled || []).every(who => !confessionLanded(value, who))
      && Object.entries(place.heart || {}).every(([who, level]) => (value.affinity?.[who] || 0) >= AFFINITY_RANK_PTS[level])
      // 外出の回数は ch3-outing-progress.js の OUTINGS_FLAG（"_ch3_outings"）。この試験用アダプタの依存は増やさない。
      && (completedScenes.includes(place.outingsUntil)
        || Object.entries(place.outings || {}).every(([outing, count]) => (value.flags._ch3_outings?.[outing] || 0) >= count));
  }).map(id => ({ id, ...CH3_OPTIONAL_SCENES[id] }));
}

/**
 * 任意場面の読了を確定する。
 * 仮置き（Q未決）: 任意場面は自由時間ウィンドウ・日付・時間帯を消費しない。必須進行（stage/day/slot）と
 * 訪問の約束には触れず、既読だけを残す。消費させる方針に変わったら、差し替えるのはこの関数だけ。
 */
export function commitOptionalRead(value, id) {
  value.flags[optionalReadFlag(id)] = true;
  recordVolkUmbrella(value, id);
}

/**
 * 前夜の context（location_contract 準拠）。渡航予定・好感度だけから恋人や到着を作らない。
 * - present: 前夜の時点で実際に東京へ到着・滞在中のヒロイン（characterRegion）。
 *   仮置き: 東京在住のスティーブとましろは、面識があれば加える（TOKYO_RESIDENT_IDS）。
 * - selected/accepted: 前夜のウィンドウに会う約束が成立している恋人（tokyo-visits の plan）。前夜は一人だけ。
 * - unresolved: 第3章は常に空。本格的な修羅場はエンディング後（deferred は _ch3_evening に別記録）。
 */
export function chapterThreeEveningContext(value, definitions, window) {
  const present = Object.keys(definitions.characters).filter(id => characterRegion(value, definitions, id) === "tokyo");
  for (const id of TOKYO_RESIDENT_IDS) if (value.met?.[id] && !present.includes(id)) present.push(id);
  const plan = window ? dueTokyoVisit(value, window) : null;
  const visitor = plan?.met && plan.date.id === EVENING_WINDOW && plan.date.id === window.id
    && visitContacts(value, definitions).includes(plan.characterId) ? plan.characterId : null;
  // 東京に住む恋人（ましろ）は、会いに来る約束が要らない。訪問の約束が前夜に無い時は、そのまま一緒に過ごせる（BLC02）。
  // 以前は訪問の約束だけが前夜の相手になり、ましろの前夜デートは第3章で読めなかった。
  const resident = !visitor && window?.id === EVENING_WINDOW
    ? RESIDENT_LOVER_IDS.find(id => (value.lovers || []).includes(id) && present.includes(id)) || null : null;
  const selected = visitor || resident;
  return { present, selected, accepted: selected ? [selected] : [], unresolved: [] };
}

export function selectChapterThreeEvening(routes, value, definitions, window = null) {
  return selectStoryEvening(routes, value, chapterThreeEveningContext(value, definitions, window));
}

/**
 * 前夜の解決記録（保存用）。deferred は near_conflict で茶化して保留にした恋人で、
 * エンディング後の本格的な修羅場が使う _story_shuraba_unresolved とは別の記録として残す。
 */
export const eveningRecord = result => ({ kind: result.kind, participants: [...result.participants],
  deferred: [...(result.deferred || [])] });
