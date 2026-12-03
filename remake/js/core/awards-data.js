// アワード（PS風のトロフィー・#4619）の一覧。名前・条件・等級の正本はこの表（docs/master_spec.md の「アワード」）。
// 判定は core/awards.js、画面は core/award-notice.js（獲得の知らせ）と scenes/gallery.js（ギャラリーのアワード）。
// - tier: bronze / silver / gold / platinum（PlayStation のトロフィーの等級に相当）
// - kind: game（進行・腕前・収集）／unique（遊び方に名前を付ける）
// - hidden: 未獲得の間は絵も伏せる（博士戦・恋愛の隠し条件）。名前は全アワードで伏せる
// - locked: 未獲得の間に出すヒント（物語の先の地名・大会名を伏せる）。無ければ condition をそのまま出す
// - 絵は img/ui/awards/<id>.webp（原画と作り方は asset_sources/awards-4619/）
// - 人ごとのアワード（kind: character・2026-12-02 オーナー「好感度マックスとか恋人になるとか人ごとのトロフィーも欲しいかも」）:
//   好感度のある19人それぞれの♥5（〇〇との絆）。恋人は♥5にならないとなれないので、恋人のアワードは分けず♥5に一本化した
//   （2026-12-03 オーナー「好感度マックスになるに統一でもいいかも　好感度マックスじゃないと恋人にならないし」）。
//   絵はその人の顔アイコンに枠を重ねる（icon は枠の絵、charId の顔は core/award-art.js が重ねる）。プラチナの対象には入れない

export const AWARD_TIERS = Object.freeze({
  bronze: Object.freeze({ label: "ブロンズ", cup: "img/ui/awards/cup-bronze.webp" , frame: "img/ui/awards/tierframe-bronze.webp" }),
  silver: Object.freeze({ label: "シルバー", cup: "img/ui/awards/cup-silver.webp" , frame: "img/ui/awards/tierframe-silver.webp" }),
  gold: Object.freeze({ label: "ゴールド", cup: "img/ui/awards/cup-gold.webp" , frame: "img/ui/awards/tierframe-gold.webp" }),
  platinum: Object.freeze({ label: "プラチナ", cup: "img/ui/awards/cup-platinum.webp" , frame: "img/ui/awards/tierframe-platinum.webp" }),
});
export const AWARD_TIER_ORDER = Object.freeze(["platinum", "gold", "silver", "bronze"]);
/**
 * 等級の決め方（2026-12-03 オーナー「ランク分け再度やって難易度に相応しいのを」）。
 * - ゴールド: 腕前が要る挑戦だけ（SSS・博士戦の勝利・斧の上級S・ラクダの上級大会1位）
 * - シルバー: 手間・やり込み・全クリア（第5章クリア・手札のままで・顔が広い・3店の店番・浮気者・熟練度★5、
 *   人ごとは会える期間が短い第3章以降の人の♥5）
 * - ブロンズ: 本編を進めれば取れるもの（第1〜4章のクリアと、勝つまでやり直せる第1章・第4章の大会の1位）と、気軽なもの
 *   （初めての恋人・店番1回・チェキ・プリクラ・レシピの返礼・4つの遊びの初級、人ごとは第1〜2章からの人の♥5）
 * 等級の色の枠（豪華な外枠）は tier の frame（img/ui/awards/tierframe-<等級>.webp）。core/award-art.js が絵に重ねる。
 */

const award = (id, tier, kind, name, condition, extra = {}) => Object.freeze({ id, tier, kind, name, condition, icon: `img/ui/awards/${id}.webp`, ...extra });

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
    award(`bond_${id}`, late ? "silver" : "bronze", "character", `${label}との絆`, `${label}の好感度を♥5（MAX）にする。`, { charId: id, icon: AWARD_FRAMES.bond }));
}

export const AWARDS = Object.freeze([
  // ゲーム系 — 進行・腕前・収集
  award("smoke_three_stars", "gold", "game", "煙の三つ星", "本編で完成させた一台の最終制作ランクが SSS になる。"),
  award("first_crown", "bronze", "game", "最初の王冠", "第1章 SMOKE CROWN CUP の最終順位で1位になる。",
    { locked: "第1章の大会で1位になる。" }),
  award("ch1_clear", "bronze", "game", "優勝の、その翌朝", "第1章をクリアする。"),
  award("ch2_clear", "bronze", "game", "東京への招待状", "第2章をクリアする。HAZE: OPEN CLOUD のあと、東京への招待まで進める。",
    { locked: "第2章をクリアする。" }),
  award("ch3_clear", "bronze", "game", "東京からの帰り道", "第3章をクリアする。NATIONAL TOKYO のあとの後日談を最後まで進める。",
    { locked: "第3章をクリアする。" }),
  award("ch4_win", "bronze", "game", "砂漠の頂点", "第4章の世界大会 HAZE: GRAND SMOKE の最終順位で1位になる。",
    { locked: "第4章の大会で1位になる。" }),
  award("ch4_clear", "bronze", "game", "海を越えた煙", "第4章をクリアする。世界大会のあとの物語を最後まで進める。",
    { locked: "第4章をクリアする。" }),
  award("ch5_win", "gold", "game", "博士、この一台です", "第5章の博士戦で SHISHA-9000 に勝つ。",
    { hidden: true, locked: "第5章の最後の勝負に勝つ。" }),
  award("ch5_clear", "silver", "game", "最後のひと吸い", "第5章のフィナーレを最後まで読み、章をクリアする。博士戦の勝敗は問わない。",
    { locked: "第5章をクリアする。" }),
  award("first_lover", "bronze", "game", "ふたりになった日", "告白が実り、初めて誰かと恋人になる。"),
  award("first_shift", "bronze", "game", "おつかれさま、店長代理", "tonari・mukai・ドバイのカフェのどこかで、本編の店番を1回最後まで終えて精算する。",
    { locked: "本編の店番を1回最後まで終えて精算する。" }),
  // 斧とラクダは「段のクリア」（上級A・3位以内）では甘いので、いちばん上の成績にする（2026-12-03 オーナー「ラクダレース3位とか甘すぎるのもあってその辺は1位とかに」）
  award("axe_ace", "gold", "game", "十投の腕前", "本編の斧投げで、上級の10投を S ランクで終える。"),
  award("camel_win", "gold", "game", "砂上の一番乗り", "本編のラクダレースの上級大会で1位になる。"),
  award("minto_cheki", "bronze", "game", "余白にサイン", "PEPPERMINT でみんとに頼める通常のソロチェキを1種類受け取る。",
    { locked: "みんとに頼める通常のソロチェキを1種類受け取る。" }),
  award("platinum", "platinum", "game", "煙の殿堂", "ほかのアワード22個をすべて獲得する。別のセーブ・別の周回で集めてもよい。"),
  // ユニーク系 — 遊び方に名前を付ける
  award("two_timer", "silver", "unique", "浮気者", "恋人が同時に2人以上いる間に、デート中の着信でバレかける「プチ修羅場」を最後まで読む。",
    { hidden: true, locked: "同時に2人以上と恋人になり、デートを進める。" }),
  award("wide_circle", "silver", "unique", "顔が広いにもほどがある", "一つのセーブで、攻略対象のうち3人の好感度が同時に♥3以上になる。"),
  award("three_shops", "silver", "unique", "どの店でも「いつもの」", "一つのセーブで、tonari・mukai・ドバイのカフェの3店すべての店番を1回以上最後まで終える。",
    { locked: "一つのセーブで、行ける店すべての店番を1回以上最後まで終える。" }),
  award("no_shuffle", "silver", "unique", "手札のままで", "本編の tonari の店番を、シャッフル0回・来客1組以上・怒って帰った組0組で精算する。"),
  award("purikura_book", "bronze", "unique", "プリ帳に空きなし", "MELTY PUFF で「ひとり」「あげはと」「ゲストと」のプリクラを1枚ずつ受け取る。",
    { locked: "プリクラを3通りの撮り方で1枚ずつ受け取る。" }),
  award("recipe_return", "bronze", "unique", "教わった味を、あなたに", "店でヒントをもらったレシピを見つけ、教えてくれた人にその味を返す会話を読み終える。"),
  award("holiday_short", "bronze", "unique", "休日が足りない", "一つのセーブで、斧投げ・DJ・ラクダレース・サンドボードの初級をすべてクリアする。",
    { locked: "一つのセーブで、4つの遊びの初級をすべてクリアする。" }),
  award("one_flavor", "silver", "unique", "この味ひと筋", "好きなフレーバー1系統の熟練度を★5にする。"),
  // 人ごと — ♥5（19人）。並びは core/state.js の AFFINITY_CHARACTERS
  ...characterAwards(),
]);

export const PLATINUM_AWARD = "platinum";

export const AWARD_BY_ID = Object.freeze(Object.fromEntries(AWARDS.map(a => [a.id, a])));
/** アワードの絵（人ごとのアワードは枠の絵。顔は core/award-art.js が重ねる）。 */
export const awardIcon = id => AWARD_BY_ID[id]?.icon || `img/ui/awards/${id}.webp`;
/** プラチナの対象（プラチナと人ごとのアワードを除く22個）。 */
export const PLATINUM_TARGETS = Object.freeze(AWARDS.filter(a => a.id !== PLATINUM_AWARD && a.kind !== "character").map(a => a.id));
