// アワード（PS風のトロフィー・#4619）の一覧。名前・条件・等級の正本はこの表（docs/master_spec.md の「アワード」）。
// 判定は core/awards.js、画面は core/award-notice.js（獲得の知らせ）と scenes/gallery.js（ギャラリーのアワード）。
// - tier: bronze / silver / gold / platinum（PlayStation のトロフィーの等級に相当）
// - kind: game（進行・腕前・収集）／unique（遊び方に名前を付ける）
// - hidden: 未獲得の間は絵も伏せる。名前は全アワードで伏せる
// - locked: 未獲得のヒント。chapter / revealPhase のある札は章の導入でヒント、機会が来たら条件を出す
// - chapter: その札の舞台となる章。未到達なら文面・報酬・絵を伏せる（省略時は全章共通）
// - revealPhase: その章で条件を見せ始める phase。opening → daily → tournament → aftermath → cleared
// - 絵は img/ui/awards/<id>.webp（原画と作り方は asset_sources/awards-4619/）
// - 人ごとのアワード（kind: character・2026-12-02 オーナー「好感度マックスとか恋人になるとか人ごとのトロフィーも欲しいかも」）:
//   好感度のある19人それぞれの♥5（〇〇との絆）。恋人は♥5にならないとなれないので、恋人のアワードは分けず♥5に一本化した
//   （2026-12-03 オーナー「好感度マックスになるに統一でもいいかも　好感度マックスじゃないと恋人にならないし」）。
//   絵はその人の顔アイコンに枠を重ねる（icon は枠の絵、charId の顔は core/award-art.js が重ねる）。プラチナの対象には入れない
import { CHARACTER_STAMPS } from "./purikura-character-stamps.js";
import { SLOT_BIG_NEEDED, SLOT_LINES_NEEDED } from "./reel-progress.js";

export const AWARD_TIERS = Object.freeze({
  bronze: Object.freeze({ label: "ブロンズ", cup: "img/ui/awards/cup-bronze.webp" , frame: "img/ui/awards/tierframe-bronze.webp" }),
  silver: Object.freeze({ label: "シルバー", cup: "img/ui/awards/cup-silver.webp" , frame: "img/ui/awards/tierframe-silver.webp" }),
  gold: Object.freeze({ label: "ゴールド", cup: "img/ui/awards/cup-gold.webp" , frame: "img/ui/awards/tierframe-gold.webp" }),
  platinum: Object.freeze({ label: "プラチナ", cup: "img/ui/awards/cup-platinum.webp" , frame: "img/ui/awards/tierframe-platinum.webp" }),
});
export const AWARD_TIER_ORDER = Object.freeze(["bronze", "silver", "gold", "platinum"]);
/**
 * 等級の決め方（2026-12-03 オーナー「ランク分け再度やって難易度に相応しいのを」）。
 * - ゴールド: 腕前が要る挑戦だけ（SSS・博士戦の勝利・斧の上級S・ラクダの上級大会1位）
 * - シルバー: 手間・やり込み・全クリア（第5章クリア・手札のままで・顔が広い・3店の店番・浮気者・熟練度★5、
 *   人ごとは会える期間が短い第3章以降の人の♥5）
 * - ブロンズ: 本編を進めれば取れるもの（第1〜4章のクリアと、勝つまでやり直せる第1章・第4章の大会の1位）と、気軽なもの
 *   （初めての恋人・店番1回・チェキ・プリクラ・レシピの返礼・4つの遊びの初級、人ごとは第1〜2章からの人の♥5）
 * 等級の色の枠（豪華な外枠）は tier の frame（img/ui/awards/tierframe-<等級>.webp）。core/award-art.js が絵に重ねる。
 */

/**
 * アワードを解放した報酬（2026-12-03 オーナー「アワード解放の報酬もそれぞれ書いとこう　盤の火とか経験値とかお金とかフレーバーとか
 * 絆はブロンズでそのキャラの推しフレーバー貰えるとかでもいいかもね」「アワードメニューから受け取る感じで」）。
 * money: 賞金（円）／exp: 経験値（章の倍率は掛けない）／any: 火種／body・sense・wisdom: 紅火・蒼火・翠火（才能・感覚・理論の盤の色の火）／flavors: { フレーバーID: 箱数（1箱50g） }。
 * 普通の日常行動の基本経験値は第1章で30、第5章で60。Lv57から58までに485が必要。
 * tonari の店番の基本給は第1章で8,000円、第5章で24,000円。レベル1つで火種2つ、♥5の人から火種2つ、上級クリアで火種1つ。
 * 受け取りは全セーブで1回だけ。いま遊んでいるセーブに入る（core/award-rewards.js・ゲーム中の MENU →「アワード」）。
 */
/**
 * くじの無料券（2026-12-03 オーナー「報酬でシーシャくじチケットとかもつけたい　対象のシーシャくじが無料で一回ひけるみたいな
 * 安い特典なので3枚とかセットで」「無料券はアワードの報酬であったりするぐらいってこと」）。報酬の一つとして、一部のアワードにだけ
 * 付ける。無料券は「くじ券」と同じ物で、どのくじにも1枚500円分として使える（2026-12-04 オーナー「無料券はどのくじでも
 * 引けると使わなくなるので一枚500円相当にする 1000円なら2枚とか」「無料券とくじ券は同じです」GCH25・core/rules.js の KUJI_TICKET_YEN）。
 * 枚数は、前に付けていた「そのくじを3回引ける券」と同じ値打ち（500円のくじ3回＝3枚・1,000円のくじ3回＝6枚・5,000円のくじ3回＝30枚）。
 */
export const KUJI_TICKET_SET = 3;
const tickets = draws500 => ({ kuji: draws500 });
export const FLOOR_GUEST_AWARDS = Object.freeze([
  { id: "guest_book_10", count: 10, money: 5000, tier: "bronze", name: "顔を覚えた" },
  { id: "guest_book_30", count: 30, money: 10000, tier: "silver", name: "いつもの顔ぶれ" },
  { id: "guest_book_60", count: 60, money: 20000, tier: "silver", name: "店番の顔なじみ" },
]);
/**
 * 恋愛・人との絆のアワード（恋人・浮気・絆の総まとめ・恋人の人数で決まるクリア）は、お金やくじではなく経験値と火種のセットにする
 * （2026-12-03 オーナー「恋愛系のアワードの報酬がくじとかお金なのなんか嫌だ　分類しづらいのは経験値の火のセットとかで」）。
 */
export const ROMANCE_AWARDS = Object.freeze(["first_lover", "two_timer", "lovers_2", "lovers_3", "lovers_8", "bonds_all", "solo_clear", "womanizer_clear", "harem_clear"]);
const REWARDS = Object.freeze({
  first_entry: { exp: 100 },
  rival_first: { exp: 100 }, rival_all: { any: 2 },
  craft_s: { exp: 100 }, craft_ss: { any: 1 }, smoke_three_stars: { any: 2 },
  // 大会の1位のアワードは経験値（賞金は大会の結果でそのまま渡す。2026-12-04 オーナー「やはり賞金は賞金にして　アワードは何か経験値とかでいいや　一度きりの」）
  first_crown: { exp: 200 }, ch1_clear: { exp: 150 }, ch2_clear: { exp: 200 }, ch3_clear: { exp: 250 },
  ch4_win: { exp: 400 }, ch4_clear: { exp: 300 }, ch5_win: { any: 2 }, ch5_clear: { any: 1, money: 75000 },
  first_lover: { exp: 200, any: 1 }, first_shift: { money: 5000 }, axe_ace: { body: 1, any: 1 }, camel_win: { sense: 1, any: 1 },
  minto_cheki: { exp: 100 }, platinum: { any: 3, money: 300000, ...tickets(30) },
  two_timer: { exp: 250, any: 1 }, wide_circle: { exp: 300 }, three_shops: { money: 30000, ramune: "totemo_sugoi_ramune" }, no_shuffle: { wisdom: 1, ramune: "sugoi_ramune" },
  shisha_spend_100k: { exp: 200 }, shisha_spend_200k: { exp: 350, any: 1 },
  purikura_book: { flavors: { white_gummy_bear: 1 } }, recipe_return: { exp: 150 }, holiday_short: tickets(3), one_flavor: { exp: 400 },
  lovers_2: { exp: 350, any: 1 }, lovers_3: { exp: 500, any: 2 }, lovers_8: { exp: 2000, any: 3 }, bonds_all: { exp: 3500, any: 3 }, all_awards: { any: 5, money: 500000 },
  solo_clear: { exp: 400, any: 1 }, womanizer_clear: { exp: 600, any: 2 }, harem_clear: { exp: 3000, any: 5 },
  cinema_all: { exp: 600 }, board_all: { money: 400000 }, dj_ace: { sense: 1, any: 1 }, desert_rival: { body: 1, any: 1 },
  trpg_finale: { wisdom: 1 }, tetsuko_heart: { exp: 500 }, slot_freeze: { money: 70000 }, kuji_lastone: tickets(6),
  slot_first: tickets(3), slot_ceiling: tickets(3), slot_big10: { money: 50000 }, slot_six: tickets(6),
});
/** 人ごとの絆の報酬にする推しフレーバー（data/characters.json の favorite_flavor をゲームのフレーバーIDにしたもの。test/awards.mjs が照合する）。 */
export const FAVORITE_FLAVORS = Object.freeze({
  sumi: "cardamom", tsumugi: "lavender", naru: "vanilla", adam: "double_apple", minto: "mint", rio: "blueberry", hiyori: "peach",
  samechan: "spring_water", ageha: "white_gummy_bear", kumicho: "dragonfruit", kuraudo: "cassis", mashiro: "black_tea",
  ayatori: "absal_earlgrey", steve: "mountain_mist", volk: "nightside_blast_mint", da_silva: "passion_fruit", master_hookah: "lychee",
  sheikh: "grape", noor: "guava",
});

const award = (id, tier, kind, name, condition, extra = {}) => Object.freeze({ id, tier, kind, name, condition, icon: `img/ui/awards/${id}.webp`,
  reward: Object.freeze({ ...(REWARDS[id] || {}) }), ...extra });

/**
 * 人ごとのアワードの対象と呼び名（data/characters.json の呼び名。core/data.js の realName と同じ。test/awards.mjs が照合する）。
 * 並びは core/state.js の AFFINITY_CHARACTERS（好感度のある人）。late は締めくくり（♥5）が第3章以降の人（東京・ドバイの短い期間で
 * 会う人。daily/bonds.js の BOND_FINALES）で、♥5 をシルバーにする。lover は恋人になれる人（data/story_routes.json の heroine_ids。
 * 消えたセーブ枠で恋人になった記録から♥5を補うのに使う）。
 */
export const AWARD_CHARACTERS = Object.freeze([
  ["sumi", "スミさん"], ["tsumugi", "つむぎ", true], ["naru", "なる"], ["adam", "アダム"], ["minto", "みんと", true],
  ["rio", "凛想", true], ["hiyori", "ひより", true], ["samechan", "サメちゃん", true], ["ageha", "あげは", true],
  ["kumicho", "神崎竜二"], ["kuraudo", "†黒羅雨℃†"], ["mashiro", "ましろ", true, true], ["ayatori", "綾取陣", false, true], ["steve", "スティーブ", false, true],
  ["volk", "ヴォルク", false, true], ["da_silva", "ダ・シルヴァ太陽", false, true], ["master_hookah", "王煙楼", false, true], ["sheikh", "シェイク", false, true], ["noor", "ヌール", true, true],
].map(([id, label, lover = false, late = false]) => Object.freeze({ id, label, lover, late })));
export const AWARD_FRAMES = Object.freeze({ bond: "img/ui/awards/frame-bond.webp" });

function characterAwards() {
  return AWARD_CHARACTERS.map(({ id, label, late }) =>
    award(`bond_${id}`, late ? "silver" : "bronze", "character", `${label}との絆`, `${label}の好感度を♥5（MAX）にする。`,
      { charId: id, icon: AWARD_FRAMES.bond, reward: Object.freeze({
        flavors: Object.freeze({ [FAVORITE_FLAVORS[id]]: 1 }),
        purikuraStamps: Object.freeze(CHARACTER_STAMPS[id].map(stamp => stamp.id)),
      }) }));
}

export const AWARDS = Object.freeze([
  // ゲーム系 — 進行・腕前・収集
  // はじめてのアワード（2026-12-04 オーナー「初アワードは他のシーンを邪魔しないやつを入れたい」「スロットが解禁されてからがいい　パッキーのアプリを入れたから出てくる感じで」
  // 「最初のアワードはスロット関連は嫌だ」AWD31）。第1章 DAY2 に C.STATION で大会に登録すると、同じ所でパッキーのアプリも入る。
  // 登録とパッキーの最初の一回が済んだ後、はじめて地図に戻った時に出し（daily/calendar.js の chooseSpot）、
  // それまでに取ったアワードの知らせはこの後に回す（core/award-notice.js）。パッキーのアワードの案内（looks/vertical/award-tutorial.js）はここから始まる
  award("first_entry", "bronze", "game", "エントリー完了", "第1章、C.STATION の大会に参加登録する。",
    { chapter: 1, revealPhase: "daily", locked: "第1章の街を歩いてみる。" }),
  ...FLOOR_GUEST_AWARDS.map(({ id, count, money, tier, name }) => award(id, tier, "game", name,
    `常連図鑑に ${count} 種類の客を記録する。`,
    { reward: Object.freeze({ money }), forPlatinum: false })),
  // 地図から挑んだ一台勝負。従来のプラチナの条件は変えない。
  award("rival_first", "bronze", "game", "常連のお墨付き", "地図から挑んだ一台勝負で初めて勝つ。",
    { icon: "img/ui/awards/rival-first.svg", forPlatinum: false }),
  award("rival_all", "gold", "game", "十三の勝ち星", "ひとつの周回で一台勝負の相手13人全員に勝つ。",
    { icon: "img/ui/awards/rival-all.svg", forPlatinum: false, chapter: 5, revealPhase: "daily", locked: "旅を続け、各地のライバルに挑む。" }),
  // 制作ランク（2026-12-03 オーナー「SSとかも届かせたらアワード欲しい」）: S・SS・SSS の三段
  award("craft_s", "bronze", "game", "煙の一つ星", "本編で完成させた一台の最終制作ランクが S 以上になる。"),
  award("craft_ss", "silver", "game", "煙の二つ星", "本編で完成させた一台の最終制作ランクが SS 以上になる。"),
  award("smoke_three_stars", "gold", "game", "煙の三つ星", "本編で完成させた一台の最終制作ランクが SSS になる。"),
  award("first_crown", "bronze", "game", "最初の王冠", "第1章の大会の最終順位で1位になる。",
    { chapter: 1, revealPhase: "tournament", locked: "第1章の大会に挑む。" }),
  award("ch1_clear", "bronze", "game", "優勝の、その翌朝", "第1章をクリアする。",
    { chapter: 1, revealPhase: "aftermath", locked: "第1章の物語を進める。" }),
  award("ch2_clear", "bronze", "game", "東京への招待状", "第2章の物語を最後まで読み、章をクリアする。",
    { chapter: 2, revealPhase: "aftermath", locked: "第2章の物語を進める。" }),
  award("ch3_clear", "bronze", "game", "東京からの帰り道", "第3章の物語を最後まで読み、章をクリアする。",
    { chapter: 3, revealPhase: "aftermath", locked: "第3章の物語を進める。" }),
  award("ch4_win", "bronze", "game", "砂漠の頂点", "第4章の大会の最終順位で1位になる。",
    { chapter: 4, revealPhase: "tournament", locked: "第4章の物語を進める。" }),
  award("ch4_clear", "bronze", "game", "海を越えた煙", "第4章の物語を最後まで読み、章をクリアする。",
    { chapter: 4, revealPhase: "aftermath", locked: "第4章の物語を進める。" }),
  award("ch5_win", "gold", "game", "忘れられない一台", "第5章の終盤の勝負に勝つ。",
    { chapter: 5, revealPhase: "tournament", hidden: true, locked: "第5章の物語を進める。" }),
  award("ch5_clear", "silver", "game", "最後のひと吸い", "第5章のフィナーレを最後まで読み、章をクリアする。",
    { chapter: 5, revealPhase: "aftermath", locked: "第5章の物語を進める。" }),
  award("first_lover", "bronze", "game", "ふたりになった日", "告白が実り、初めて誰かと恋人になる。"),
  award("first_shift", "bronze", "game", "おつかれさま、店長代理", "tonari・mukai・ドバイのカフェのどこかで、本編の店番を1回最後まで終えて精算する。",
    { locked: "本編の店番を1回最後まで終えて精算する。" }),
  // 斧とラクダは「段のクリア」（上級A・3位以内）では甘いので、いちばん上の成績にする（2026-12-03 オーナー「ラクダレース3位とか甘すぎるのもあってその辺は1位とかに」）
  award("axe_ace", "gold", "game", "十投の腕前", "本編の斧投げで、上級の10投を S ランクで終える。"),
  award("camel_win", "gold", "game", "砂上の一番乗り", "本編のラクダレースの上級大会で1位になる。",
    { chapter: 4, revealPhase: "daily", locked: "第4章の遊びに挑む。" }),
  // 遊びとの連動（2026-12-03 オーナー「B級映画を全部見るとか盤を全て解放とか　他にもミニゲーム連動とかあったっけ」）。
  // 一台勝負（保留中）とろくろ（本編に未接続）は入れない
  award("dj_ace", "gold", "game", "フロアの頂点", "本編の DJ の上級（SET 3）を S ランクで回しきる。",
    { chapter: 3, revealPhase: "daily", locked: "第3章の遊びに挑む。" }),
  award("desert_rival", "gold", "game", "砂丘の好敵手", "本編のサンドボードで、上級をクリアすると現れる相手に勝つ。",
    { chapter: 4, revealPhase: "daily", locked: "第4章の遊びに挑む。" }),
  award("trpg_finale", "silver", "game", "霧の晴れた朝", "TRPG の最後の本を遊びきる。",
    { chapter: 2, revealPhase: "daily", locked: "第2章から始まる遊びを続ける。" }),
  award("tetsuko_heart", "silver", "game", "てつこの親友", "てつこといっしょの時間で、なかよしを肉球5つ（満タン）にする。"),
  // パッキースロット（2026-12-03 オーナー「スロット系のアワードがいくつかあってもいい」）
  award("slot_first", "bronze", "game", "はじめてのプカ", "パッキースロットで、初めてボーナスを当てる。"),
  award("slot_ceiling", "bronze", "unique", "天井の向こう側", "パッキースロットで、ボーナスなしの回転が天井（15回転）に届く。"),
  // IDは過去に獲得した記録とアイコンで使うため残す。BIGの集計はスロットノートと同じ。
  award("slot_big10", "silver", "game", "プカの常連", `パッキースロットで、ノートに載るBIGを通算${SLOT_BIG_NEEDED}回当てる。`),
  award("slot_six", "silver", "unique", "パッキーの話し相手", `パッキースロットで、パッキーの設定の一言（水色の吹き出し）を${SLOT_LINES_NEEDED}種類聞く。`),
  award("slot_freeze", "silver", "game", "凍りつくリール", "パッキースロットで、いちばん珍しいフリーズを引く。"),
  award("kuji_lastone", "silver", "game", "ラストワン", "シーシャくじの箱を最後の1枚まで引ききる（限定台くじは除く）。"),
  award("cinema_all", "silver", "game", "B級映画の常連", "路地裏シネマの映画12本を、一つのセーブですべて見る。",
    { locked: "一つのセーブで、映画12本をすべて見る。" }),
  award("minto_cheki", "bronze", "game", "余白にサイン", "みんとに頼める通常のソロチェキを1種類受け取る。",
    { chapter: 2, revealPhase: "daily", locked: "第2章の街で写真を撮る。" }),
  // プラチナ（2026-12-03 オーナー「プラチナも何種か欲しい　8股とか大変なやつで」）。八方美人のほかは、対象がそろうと自動で獲得する（AUTO_AWARDS）
  award("platinum", "platinum", "game", "煙の殿堂", "ゲーム系・ユニーク系のアワード（プラチナを除く）40個をすべて獲得する。別のセーブ・別の周回で集めてもよい。"),
  award("board_all", "platinum", "game", "心得を灯しきる", "心得の盤の、火種で灯すマスをすべて灯す。"),
  award("bonds_all", "platinum", "game", "十九人の絆", "人ごとのアワード19個をすべて獲得する（好感度のある全員を♥5にする）。別のセーブ・別の周回で集めてもよい。"),
  award("all_awards", "platinum", "game", "煙のすべて", "ほかのアワードを、プラチナも含めてひとつ残らず獲得する。"),
  // ユニーク系 — 遊び方に名前を付ける
  award("two_timer", "silver", "unique", "浮気者", "恋人が同時に2人以上いる間に、デート中の着信でバレかける「プチ修羅場」を最後まで読む。",
    { hidden: true, locked: "同時に2人以上と恋人になり、デートを進める。" }),
  award("wide_circle", "silver", "unique", "顔が広いにもほどがある", "一つのセーブで、攻略対象のうち3人の好感度が同時に♥3以上になる。"),
  award("three_shops", "silver", "unique", "どの店でも「いつもの」", "一つのセーブで、tonari・mukai・ドバイのカフェの3店すべての店番を1回以上最後まで終える。",
    { chapter: 4, revealPhase: "daily", locked: "一つのセーブで、行ける店の店番を続ける。" }),
  award("no_shuffle", "silver", "unique", "手札のままで", "本編の tonari の店番を、リロード0回・来客1組以上・怒って帰った組0組で精算する。"),
  award("purikura_book", "bronze", "unique", "プリ帳に空きなし", "「ひとり」「あげはと」「ゲストと」のプリクラを1枚ずつ受け取る。",
    { chapter: 2, revealPhase: "daily", locked: "写真を3通りの撮り方で1枚ずつ受け取る。" }),
  award("recipe_return", "bronze", "unique", "教わった味を、あなたに", "店でヒントをもらったレシピを見つけ、教えてくれた人にその味を返す会話を読み終える。"),
  award("holiday_short", "bronze", "unique", "休日が足りない", "一つのセーブで、斧投げ・DJ・ラクダレース・サンドボードの初級をすべてクリアする。",
    { chapter: 4, revealPhase: "daily", locked: "一つのセーブで、遊びの初級をクリアしていく。" }),
  award("one_flavor", "silver", "unique", "この味ひと筋", "好きなフレーバー1系統の熟練度を★5にする。"),
  // 同時に何人と恋人か（2026-12-03 オーナー「あと2股以上とか」「8股とか大変なやつで」）。別れ話は引き止めれば何度でも恋人のまま
  award("lovers_2", "silver", "unique", "両手に花", "一つのセーブで、同時に2人と恋人になる。"),
  award("lovers_3", "gold", "unique", "三つ巴", "一つのセーブで、同時に3人と恋人になる。"),
  award("lovers_8", "platinum", "unique", "八方美人", "一つのセーブで、恋人になれる8人全員と同時に恋人になる。"),
  // 恋人の人数で迎えるエンディング（2026-12-03 オーナー「8股でクリアとか逆に誰とも恋人にならずクリアとか　3人以上とかも女の敵とか欲しい」）。
  // 第5章のフィナーレを読み終えて章をクリアした時の恋人で決める（core/awards.js の endingLovers）
  award("solo_clear", "silver", "unique", "孤高の煙", "一度も誰とも恋人にならないまま、第5章をクリアする。",
    { chapter: 5, revealPhase: "aftermath", locked: "第5章の物語を、自分らしい関係のまま進める。" }),
  award("womanizer_clear", "gold", "unique", "女の敵", "恋人が3人以上いるまま、第5章をクリアする。",
    { chapter: 5, revealPhase: "aftermath", locked: "第5章の物語を、自分らしい関係のまま進める。" }),
  award("harem_clear", "platinum", "unique", "ヤマタノオロチ", "恋人になれる8人全員と恋人のまま、第5章をクリアする。",
    { chapter: 5, revealPhase: "aftermath", locked: "第5章の物語を、自分らしい関係のまま進める。" }),
  award("shisha_spend_100k", "bronze", "unique", "煙を愛しすぎた者", "シーシャ店で使ったお金の累計が10万円を超える。",
    { forPlatinum: false }),
  award("shisha_spend_200k", "silver", "unique", "煙に財を捧げし者", "シーシャ店で使ったお金の累計が20万円を超える。",
    { forPlatinum: false }),
  // 人ごと — ♥5（19人）。並びは core/state.js の AFFINITY_CHARACTERS
  ...characterAwards(),
]);

export const PLATINUM_AWARD = "platinum";
/** はじめてのアワード（大会のエントリー・AWD31）。地図に戻った時に出し、パッキーのアワードの案内を始める */
export const FIRST_AWARD = "first_entry";

export const AWARD_BY_ID = Object.freeze(Object.fromEntries(AWARDS.map(a => [a.id, a])));
/** アワードの絵（人ごとのアワードは枠の絵。顔は core/award-art.js が重ねる）。 */
export const awardIcon = id => AWARD_BY_ID[id]?.icon || `img/ui/awards/${id}.webp`;
/** 煙の殿堂の対象（ゲーム系・ユニーク系でプラチナを除く40個）。 */
export const PLATINUM_TARGETS = Object.freeze(AWARDS.filter(a => a.tier !== "platinum" && a.kind !== "character" && a.forPlatinum !== false).map(a => a.id));
/**
 * 対象がそろうと自動で獲得するプラチナ（並びの順に確かめる。煙のすべては最後）。
 * 八方美人（lovers_8）は state から読む条件なので、ここには入れない。
 */
export const AUTO_AWARDS = Object.freeze([
  Object.freeze({ id: PLATINUM_AWARD, requires: PLATINUM_TARGETS }),
  Object.freeze({ id: "bonds_all", requires: Object.freeze(AWARDS.filter(a => a.kind === "character").map(a => a.id)) }),
  Object.freeze({ id: "all_awards", requires: Object.freeze(AWARDS.filter(a => a.id !== "all_awards").map(a => a.id)) }),
]);
