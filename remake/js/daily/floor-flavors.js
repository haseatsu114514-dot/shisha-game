// 作業台でも使う棚の名前と属性。店番専用の会話や品書きはここから読まない。
// 店の棚のフレーバー。**本編のフレーバー（data/flavors.json。大会で使える物）から選ぶ**（2026-11-20 オーナー「このゲームの大会とかで使えるフレーバーでの組み合わせで」）。
// id は本編と同じ。label＝ミックスの名前に使う短い呼び名（メーカー名は付けない）、family＝属性（本編の系統から決まる: fruit→フルーティ／sweet→スイート／
// 清涼と刺激のあるスパイス→刺激／花と茶葉→リラックス）、also＝本編の配合棚で表示する追加のジャンル（柑橘の爽やかさや茶葉の落ち着きなど）、chapter＝本編で出回る章。
// 本編のデータとの食い違い（無い id・系統のずれ・章のずれ・大会で使えない物）は、remake/test/tonari_floor_model.mjs が止める。
// 本編でのフレーバー名（メーカー名を除いた部分）。ミックス名の後ろの（）に、使ったフレーバーとして出す（TFL44）。
// label はミックス名を組むための短い呼び名なので、本編の名前と違う物と、長くて折れ目が要る物をここに書く
// （「｜」は、狭い札で折ってよい所。data/flavors.json の名前と食い違うと検査で止まる）
const FULL_NAMES = Object.freeze({
  peanut_butter: "ピーナッツ｜バター",
  nightside_hibiscus_tea: "ハイビスカス｜ティー",
  maple_syrup: "メープル｜シロップ",
  white_chocolate: "ホワイト｜チョコ",
  linden_tea: "リンデン｜ティー",
  nightside_earlgrey_release: "アール｜グレイ",
  gum_cinnamon: "ガム｜シナモン",
  flower_mix: "フラワー｜ミックス",
  blue_haven: "ブルー｜ヘイヴン",
  cool_mint: "クール｜ミント", blueberry_mint: "ブルーベリー｜ミント", ice_grape: "アイス｜グレープ", ice_lemon: "アイス｜レモン",
  peppermint_shake: "ペパーミント｜シェーク", frozen_citrus: "フローズン｜シトラス",
  grapefruit: "グレープ｜フルーツ", pineapple: "パイナップル", blueberry: "ブルーベリー", strawberry: "ストロベリー",
  lemon_tea: "レモン｜ティー", cherry: "レッド｜チェリー", passion_fruit: "パッション｜フルーツ", chocolate: "チョコレート",
  cotton_candy: "コットン｜キャンディ", hazelnut: "ヘーゼル｜ナッツ", white_gummy_bear: "しろくま｜グミ", double_apple: "ダブル｜アップル",
  dragonfruit: "ドラゴン｜フルーツ", red_gummy_bear: "あかくま｜グミ", spring_water: "スプリング｜ウォーター",
  black_tea: "ブラック｜ティー", absal_earlgrey: "アール｜グレイ", white_musk: "ホワイト｜ムスク", sakura: "桜",
  mountain_mist: "マウンテン｜ミスト", dubai_chocolate: "ドバイ｜チョコ", nightside_blast_mint: "ブラスト｜ミント",
  midsummer: "ミッド｜サマー", blue_guava: "ブルー｜グァバ", final_free: "ファイナル｜フリー",
});
const flavor = (id, label, family, also = [], chapter = 1) => {
  const parts = Object.freeze((FULL_NAMES[id] || label).split("｜"));
  return Object.freeze({ id, label, full: parts.join(""), fullParts: parts, family, also: Object.freeze(also), chapter });
};

export const FLAVORS = Object.freeze(Object.fromEntries([
  // 清涼・スパイス（刺激）
  flavor("mint", "ミント", "fresh"), flavor("cool_mint", "クールミント", "fresh"), flavor("blueberry_mint", "ベリーミント", "fresh", ["fruit"]),
  flavor("ice_grape", "アイスグレープ", "fresh", ["fruit"]), flavor("ice_lemon", "アイスレモン", "fresh", ["fruit"]),
  flavor("peppermint_shake", "ミントシェーク", "fresh", ["sweet"]), flavor("frozen_citrus", "フローズンシトラス", "fresh", ["fruit"]),
  flavor("double_apple", "ダブルアップル", "fresh", ["fruit"]), flavor("cinnamon", "シナモン", "fresh", ["sweet"]),
  flavor("cardamom", "カルダモン", "fresh", ["deep"]), flavor("ginger", "ジンジャー", "fresh"),
  // fruit（フルーティ）
  flavor("lemon", "レモン", "fruit", ["fresh"]), flavor("orange", "オレンジ", "fruit", ["fresh"]), flavor("grapefruit", "グレープフルーツ", "fruit", ["fresh"]),
  flavor("watermelon", "スイカ", "fruit", ["sweet"], 4), flavor("kiwi", "キウイ", "fruit", ["fresh"], 5), flavor("pineapple", "パイン", "fruit", [], 2),
  flavor("mango", "マンゴー", "fruit"), flavor("peach", "ピーチ", "fruit"), flavor("grape", "グレープ", "fruit"), flavor("blueberry", "ベリー", "fruit"),
  flavor("raspberry", "ラズベリー", "fruit", [], 2), flavor("cassis", "カシス", "fruit"), flavor("strawberry", "イチゴ", "fruit"), flavor("guava", "グアバ", "fruit", [], 3),
  flavor("melon", "メロン", "fruit", [], 4), flavor("banana", "バナナ", "fruit", ["sweet"]), flavor("coconut", "ココナッツ", "fruit", ["sweet"]),
  flavor("lychee", "ライチ", "fruit"), flavor("lemon_tea", "レモンティー", "fruit", ["deep"]),
  flavor("cherry", "チェリー", "fruit", [], 2), flavor("passion_fruit", "パッション", "fruit", [], 2),
  flavor("dragonfruit", "ドラゴンフルーツ", "fruit", [], 2),
  // sweet（スイート）
  flavor("vanilla", "バニラ", "sweet"), flavor("chocolate", "チョコ", "sweet"), flavor("caramel", "キャラメル", "sweet"), flavor("cotton_candy", "わたあめ", "sweet"),
  flavor("hazelnut", "ナッツ", "sweet"), flavor("honey", "ハニー", "sweet"), flavor("cola", "コーラ", "sweet", ["fresh"]),
  flavor("coffee", "コーヒー", "sweet", ["deep"]), flavor("cappuccino", "カプチーノ", "sweet", ["deep"]),
  flavor("milk", "ミルク", "sweet", [], 2), flavor("white_gummy_bear", "グミ", "sweet", ["fruit"], 2),
  flavor("red_gummy_bear", "あかくまグミ", "sweet", ["fruit"], 2),
  flavor("spring_water", "スプリングウォーター", "deep", ["fresh"], 2),
  // 花・茶葉（リラックス）。ブラックティーの本編カテゴリは spice。
  flavor("black_tea", "ティー", "deep"), flavor("absal_earlgrey", "アールグレイ", "deep", ["fresh"]),
  flavor("rose", "ローズ", "deep"), flavor("jasmine", "ジャスミン", "deep"), flavor("lavender", "ラベンダー", "deep"), flavor("chamomile", "カモミール", "deep"),
  flavor("white_musk", "ムスク", "deep", [], 4), flavor("sakura", "サクラ", "deep", ["sweet"], 2),
  flavor("midsummer", "サマー", "fresh", ["sweet"]),
  // 第3章以降で出回るフレーバー（東京 mukai・ドバイの店番で棚に加わる。第1・2章の並びには影響しない）
  flavor("lime", "ライム", "fruit", ["fresh"], 3), flavor("biscuit", "ビスケット", "sweet", [], 3),
  flavor("pistachio", "ピスタチオ", "sweet", ["deep"], 3), flavor("mountain_mist", "マウンテンミスト", "fruit", ["fresh"], 3),
  flavor("nightside_blast_mint", "ブラストミント", "fresh", [], 3),
  flavor("blue_guava", "青グァバ", "fruit", [], 3), flavor("final_free", "フリー", "deep", [], 4),
  // 第4章からの現地の葉（AIU35。ホワイトムスクは上の「花・茶葉」に置く）
  flavor("clove", "クローブ", "fresh", ["deep"], 4), flavor("pomegranate", "ザクロ", "fruit", [], 4), flavor("dubai_chocolate", "ドバイチョコ", "sweet", ["deep"], 4),
  // 店売りと審査で共有する葉（同じ主副は family 一つで表す）。
  flavor("oolong", "ウーロン", "deep"),
  flavor("green_tea", "緑茶", "deep", [], 2),
  flavor("yuzu", "ゆず", "deep", ["fruit"]),
  flavor("yogurt", "ヨーグルト", "sweet"),
  flavor("butter", "バター", "sweet"),
  flavor("cucumber", "キュウリ", "deep", ["fresh"], 5),
  flavor("linden_tea", "リンデン", "deep", [], 3),
  flavor("almond_tofu", "杏仁豆腐", "sweet", [], 4),
  flavor("maple_syrup", "メープル", "sweet", [], 4),
  flavor("brown_sugar", "黒糖", "sweet", [], 4),
  flavor("pancake", "パンケーキ", "sweet", [], 5),
  flavor("popcorn", "ポップコーン", "fresh", ["sweet"], 5),
  flavor("kashmir", "カシミール", "fresh", ["deep"], 3),
  flavor("cactus", "サボテン", "deep", ["fruit"], 5),
  flavor("peanut_butter", "ピーナッツ", "sweet", [], 4),
  flavor("basil", "バジル", "fresh", ["deep"], 5),
  flavor("sansho", "山椒", "fresh", [], 4),
  flavor("lemon_cake", "レモンケーキ", "sweet", ["fruit"], 5),
  flavor("mastic", "マスティック", "fresh", ["deep"], 4),
  flavor("osmanthus", "金木犀", "deep", ["sweet"], 2),
  flavor("bergamot", "ベルガモット", "deep", ["fruit"], 3),
  flavor("white_chocolate", "白チョコ", "sweet", [], 3),
  flavor("nightside_hibiscus_tea", "ハイビスカスティー", "deep", [], 3),
  flavor("chili_sauce", "チリソース", "fresh", [], 5),
  flavor("hojicha", "ほうじ茶", "deep", [], 4),
  flavor("tiramisu", "ティラミス", "sweet", ["deep"], 5),
  flavor("matcha", "抹茶", "deep", [], 5),
  flavor("gum_cinnamon", "ガムシナモン", "fresh", ["sweet"]),
  flavor("lemongrass", "レモングラス", "fresh", ["deep"]),
  flavor("bombshell", "ヒノキ", "deep"),
  flavor("dulce", "ドゥルセ", "sweet", [], 5),
  flavor("panrazna", "パンラズナ", "fresh", ["deep"], 2),
  flavor("blue_haven", "ヘイヴン", "fruit", ["sweet"], 5),
  flavor("geki_mint", "激ミント", "fresh", [], 3),
  flavor("nightside_earlgrey_release", "アールグレイ", "deep", [], 3),
  flavor("flower_mix", "花ミックス", "deep", [], 3),
].map((f) => [f.id, f])));
