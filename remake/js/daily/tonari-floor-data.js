// tonari フロア営業の台本（単価・気分・フレーバー・ミックス・客・ケア・夜の種類・評価）。ルールは tonari-floor-model.js、画面は tonari-floor-view.js。
// 遊びの形（2026-11-20 オーナー）: 一人で店を回す。客は「フルーツ系が吸いたい」のように気分を言うだけで、
// 提供は、並んでいるミックスの一覧から選ぶ（原作の、キャストを卓に着ける所にあたる。一覧はシャッフルできる）。
// 売上は店のお金。はじめには tonari.js が日当（基本給・売上歩合・手当）を渡す。
// 原価・仕入れ・利益は扱わない（「ただ満足させて売上をいかに上げるかのゲームにする」。東京編・ドバイ編のバイトでも同じ遊びを使う）。
import { CHAT_COMMON } from "./floor-chats.js";

// 単価（2026-11-20 オーナー指定）: 基本（シーシャ一台）2,000円・チャージ700円（ひとり）・
// トップ替え（おかわり）が入ると＋1,500円・ドリンクは1杯600円（初回の1杯は必ず注文。追加は居心地しだい）。
export const PRICE = Object.freeze({ shisha: 2000, charge: 700, top: 1500, drink: 600 });

/**
 * 客の気分（どんな一台が吸いたいか）＝ミックスの属性。原作の「見た目のタイプ」にあたり、どの一台にも、第1属性（◎）と第2属性（第1と異なる場合は○）がある。
 * id は既存の属性キー。say＝客が吹き出しで言う言葉（台詞なので句点で終えない）。
 */
// 客の気分と、来店した時の一言（say）。一言は気分ごとに8通り（2026-11-27 オーナー「どんなのが吸いたいかのセリフも言い方にバリエーション持たせたい　今パターン少ないから　ただ変な言い回しは避けてわかりやすく」・VPM35）。
// どの一言も、その気分の言葉（フルーツ・果物／甘い・お菓子／刺激・スーッと／落ち着く・まったり など）を入れて、聞けば気分が分かるようにする。
// フレーバーの名前は言わない（本編の人物も名指ししない・#5048）。24字以内・末尾に「。」を付けない。おかわりでは前置きの後に続くので、「お願いします」で頼む形にしない。
// say[0]・say[1] はチュートリアルが番号で使う（createFloorTutorial）ので、順番を変えない
export const WISHES = Object.freeze([
  Object.freeze({ id: "fruit", label: "フルーティ", color: "#ff8f6b", say: Object.freeze([
    "フルーツ系が吸いたいな", "果物っぽいのが吸いたいです", "フルーツ系の気分です", "フルーティなのがいいな",
    "甘酸っぱい果物系がいいな", "フルーツっぽい香りが欲しいな", "みずみずしい果物系がいいです", "果物系の気分なんですよね",
  ]) }),
  Object.freeze({ id: "sweet", label: "スイート", color: "#f7a8d8", say: Object.freeze([
    "お菓子系が吸いたい", "甘いのが吸いたい気分です", "甘めのがいいな", "デザートみたいなのがいいです",
    "甘いのにしようかな", "スイーツっぽいのが吸いたいな", "とびきり甘いのがいいです", "お菓子みたいな香りがいいな",
  ]) }),
  Object.freeze({ id: "fresh", label: "刺激系", color: "#7fd8e8", say: Object.freeze([
    "ピリッとしたのがいいな", "爽快な刺激が欲しいです", "スーッとするのが吸いたいな", "すっきりするのがいいな",
    "刺激強めの気分なんです", "ひんやり爽快なのがいいな", "キリッとしたのが吸いたいです", "清涼感が欲しいです",
  ]) }),
  Object.freeze({ id: "deep", label: "リラックス", color: "#b9a6ff", say: Object.freeze([
    "まったりできるのがいいな", "落ち着くのが吸いたいです", "のんびりできるのがいいな", "ゆったりした香りがいいです",
    "ほっとするのが吸いたいな", "ゆっくりしたい気分です", "くつろげるのが吸いたいです", "気持ちが休まるのがいいな",
  ]) }),
]);
export const WISH_IDS = Object.freeze(WISHES.map((w) => w.id));

// 店の棚のフレーバー。**本編のフレーバー（data/flavors.json。大会で使える物）から選ぶ**（2026-11-20 オーナー「このゲームの大会とかで使えるフレーバーでの組み合わせで」）。
// id は本編と同じ。label＝ミックスの名前に使う短い呼び名（メーカー名は付けない）、family＝属性（本編の系統から決まる: fruit→フルーティ／sweet→スイート／
// 清涼と刺激のあるスパイス→刺激系／花と茶葉→リラックス）、also＝本編の配合棚で表示する追加のジャンル（柑橘の爽やかさや茶葉の落ち着きなど）、chapter＝本編で出回る章。
// 本編のデータとの食い違い（無い id・系統のずれ・章のずれ・大会で使えない物）は、remake/test/tonari_floor_model.mjs が止める。
// 本編でのフレーバー名（メーカー名を除いた部分）。ミックス名の後ろの（）に、使ったフレーバーとして出す（TFL44）。
// label はミックス名を組むための短い呼び名なので、本編の名前と違う物と、長くて折れ目が要る物をここに書く
// （「｜」は、狭い札で折ってよい所。data/flavors.json の名前と食い違うと検査で止まる）
const FULL_NAMES = Object.freeze({
  cool_mint: "クール｜ミント", blueberry_mint: "ブルーベリー｜ミント", ice_grape: "アイス｜グレープ", ice_lemon: "アイス｜レモン",
  peppermint_shake: "ペパーミント｜シェーク", frozen_citrus: "フローズン｜シトラス",
  grapefruit: "グレープ｜フルーツ", pineapple: "パイナップル", blueberry: "ブルーベリー", strawberry: "ストロベリー",
  lemon_tea: "レモン｜ティー", cherry: "レッド｜チェリー", passion_fruit: "パッション｜フルーツ", chocolate: "チョコレート",
  cotton_candy: "コットン｜キャンディ", hazelnut: "ヘーゼル｜ナッツ", white_gummy_bear: "しろくま｜グミ", double_apple: "ダブル｜アップル",
  dragonfruit: "ドラゴン｜フルーツ", red_gummy_bear: "あかくま｜グミ", spring_water: "スプリング｜ウォーター",
  black_tea: "ブラック｜ティー", absal_earlgrey: "アール｜グレイ", white_musk: "ホワイト｜ムスク", sakura: "桜",
  mountain_mist: "マウンテン｜ミスト", nightside_blast_mint: "ブラスト｜ミント",
});
const flavor = (id, label, family, also = [], chapter = 1) => {
  const parts = Object.freeze((FULL_NAMES[id] || label).split("｜"));
  return Object.freeze({ id, label, full: parts.join(""), fullParts: parts, family, also: Object.freeze(also), chapter });
};
export const AROMATIC_SPICES = Object.freeze(["double_apple", "cinnamon", "cardamom", "ginger"]);

export const FLAVORS = Object.freeze(Object.fromEntries([
  // 清涼・スパイス（刺激系）
  flavor("mint", "ミント", "fresh"), flavor("cool_mint", "クールミント", "fresh"), flavor("blueberry_mint", "ベリーミント", "fresh", ["fruit"]),
  flavor("ice_grape", "アイスグレープ", "fresh", ["fruit"]), flavor("ice_lemon", "アイスレモン", "fresh", ["fruit"]),
  flavor("peppermint_shake", "ミントシェーク", "fresh", ["sweet"]), flavor("frozen_citrus", "フローズンシトラス", "fresh", ["fruit"]),
  flavor("double_apple", "ダブルアップル", "fresh"), flavor("cinnamon", "シナモン", "fresh", ["sweet"]),
  flavor("cardamom", "カルダモン", "fresh"), flavor("ginger", "ジンジャー", "fresh"),
  // fruit（フルーティ）
  flavor("lemon", "レモン", "fruit", ["fresh"]), flavor("orange", "オレンジ", "fruit", ["fresh"]), flavor("grapefruit", "グレープフルーツ", "fruit", ["fresh"]),
  flavor("watermelon", "スイカ", "fruit", ["fresh"]), flavor("kiwi", "キウイ", "fruit", ["fresh"]), flavor("pineapple", "パイン", "fruit"),
  flavor("mango", "マンゴー", "fruit"), flavor("peach", "ピーチ", "fruit"), flavor("grape", "グレープ", "fruit"), flavor("blueberry", "ベリー", "fruit"),
  flavor("raspberry", "ラズベリー", "fruit"), flavor("cassis", "カシス", "fruit"), flavor("strawberry", "イチゴ", "fruit"), flavor("guava", "グアバ", "fruit"),
  flavor("melon", "メロン", "fruit"), flavor("banana", "バナナ", "fruit", ["sweet"]), flavor("coconut", "ココナッツ", "fruit", ["sweet"]),
  flavor("lychee", "ライチ", "fruit", ["deep"]), flavor("lemon_tea", "レモンティー", "fruit", ["deep"]),
  flavor("cherry", "チェリー", "fruit", [], 2), flavor("passion_fruit", "パッション", "fruit", [], 2),
  flavor("dragonfruit", "ドラゴンフルーツ", "fruit", [], 2),
  // sweet（スイート）
  flavor("vanilla", "バニラ", "sweet"), flavor("chocolate", "チョコ", "sweet"), flavor("caramel", "キャラメル", "sweet"), flavor("cotton_candy", "わたあめ", "sweet"),
  flavor("hazelnut", "ナッツ", "sweet"), flavor("honey", "ハニー", "sweet"), flavor("cola", "コーラ", "sweet"),
  flavor("coffee", "コーヒー", "sweet", ["deep"]), flavor("cappuccino", "カプチーノ", "sweet", ["deep"]),
  flavor("milk", "ミルク", "sweet", [], 2), flavor("white_gummy_bear", "グミ", "sweet", ["fruit"], 2),
  flavor("red_gummy_bear", "あかくまグミ", "sweet", ["fruit"], 2),
  flavor("spring_water", "スプリングウォーター", "deep", [], 2),
  // 花・茶葉（リラックス）。ブラックティーの本編カテゴリは spice。
  flavor("black_tea", "ティー", "deep"), flavor("absal_earlgrey", "アールグレイ", "deep", ["fresh"]),
  flavor("rose", "ローズ", "deep"), flavor("jasmine", "ジャスミン", "deep"), flavor("lavender", "ラベンダー", "deep"), flavor("chamomile", "カモミール", "deep"),
  flavor("white_musk", "ムスク", "deep"), flavor("sakura", "サクラ", "deep", [], 2),
  // 第3章以降で出回るフレーバー（東京 mukai・ドバイの店番で棚に加わる。第1・2章の並びには影響しない）
  flavor("lime", "ライム", "fruit", ["fresh"], 3), flavor("biscuit", "ビスケット", "sweet", [], 3),
  flavor("pistachio", "ピスタチオ", "sweet", ["deep"], 3), flavor("mountain_mist", "マウンテンミスト", "fruit", ["fresh"], 3),
  flavor("nightside_blast_mint", "ブラストミント", "fresh", [], 3),
].map((f) => [f.id, f])));

// ミックスの一覧（店で出せる一台）。営業中は、この中から HAND_SIZE 個が並び、選んで出す。出すと次の一つが補充され、シャッフルで全部を入れ替えられる。
// main＝第1属性（◎）、sub＝第2属性（第1と異なる場合は○）。どの一台も2枠あり、単品は同じ属性を二つ持つ（#5048）。
// 材料名を並べたメニューは名前の順に family を取る。仕込みの材料順と異なる名前や、3種で使う材料が異なる場合は、属性を取る材料を順に指定する。
// ダブルアップルは、アニスとリコリスでリンゴ風味に仕立てたスパイス。棚にはリンゴそのもののフレーバーがない。
// name を省くと材料の label をつなげる。name の「｜」は、狭い札で折ってよい位置（表示では消える）。出回る章は、材料のいちばん遅い章（mixChapter）。
// name＝ミックスの名前（「｜」は、狭い札で折ってよい所）。省くと、2種は材料の呼び名をつなげる（レモンミント）。
// 1種の物はミックスではないので、名前は付けず「本編のフレーバー名＋単」（ダブルアップル単・コットンキャンディ単）になる（TFL47）
const mix = (id, flavors, name = null, attributeFlavors = flavors) => {
  const [first, second = first] = attributeFlavors;
  return Object.freeze({ id, flavors: Object.freeze(flavors), main: FLAVORS[first].family, sub: FLAVORS[second].family, name });
};
export const MIXES = Object.freeze(Object.fromEntries([
  // ---- ミント・清涼系のフレーバーを使う定番 ----
  mix("lemonmint", ["lemon", "mint"]), mix("grapemint", ["grape", "mint"]), mix("orangemint", ["orange", "mint"]),
  mix("pinemint", ["pineapple", "mint"]), mix("peachmint", ["peach", "mint"]), mix("watermelonmint", ["watermelon", "mint"]),
  mix("berrymint", ["blueberry_mint"]), mix("icelemon", ["ice_lemon"]),
  mix("icegrape", ["ice_grape"]), mix("frozencitrus", ["frozen_citrus"]),
  mix("chocomint", ["chocolate", "mint"]),
  mix("mintshake", ["peppermint_shake"]), mix("colamint", ["cola", "mint"]),
  mix("applemint", ["double_apple", "mint"], "スパイス｜ミント"), mix("lavendermint", ["lavender", "mint"]),
  mix("coolmint", ["cool_mint"]), mix("doublemint", ["mint", "cool_mint"], "ダブル｜ミント"),
  mix("mint", ["mint"]), mix("rosemint", ["rose", "mint"]), mix("jasminemint", ["jasmine", "mint"]),
  mix("cherrymint", ["cherry", "mint"]), mix("passionmint", ["passion_fruit", "mint"]),
  mix("dragonmint", ["dragonfruit", "mint"], "ドラゴン｜ミント"),
  mix("gummymint", ["white_gummy_bear", "mint"]), mix("redgummymint", ["red_gummy_bear", "mint"], "赤グミ｜ミント"),
  mix("milkmint", ["milk", "mint"]), mix("sakuramint", ["sakura", "mint"]),
  mix("springmint", ["spring_water", "mint"], "スプリング｜ミント"),
  // ---- 果物を使う定番 ----
  mix("peachmango", ["peach", "mango"]), mix("grapeberry", ["grape", "blueberry"]), mix("raspberrycassis", ["raspberry", "cassis"]),
  mix("guavapine", ["guava", "pineapple"]), mix("mangoorange", ["mango", "orange"]), mix("pineorange", ["pineapple", "orange"]),
  mix("lemonorange", ["lemon", "orange"]), mix("watermelonkiwi", ["watermelon", "kiwi"]),
  mix("grapefruit", ["grapefruit"]), mix("mangococonut", ["mango", "coconut"]),
  mix("bananavanilla", ["banana", "vanilla"]), mix("melonvanilla", ["melon", "vanilla"]),
  mix("berryvanilla", ["blueberry", "vanilla"]), mix("strawberryvanilla", ["strawberry", "vanilla"]),
  mix("peachlychee", ["peach", "lychee"]), mix("lycheerose", ["lychee", "rose"]), mix("peachtea", ["peach", "black_tea"]),
  mix("lemontea", ["lemon_tea"]),
  mix("pinepassion", ["pineapple", "passion_fruit"]), mix("cherryvanilla", ["cherry", "vanilla"]),
  mix("mangomilk", ["mango", "milk"]), mix("strawberrymilk", ["strawberry", "milk"]),
  mix("grapelychee", ["grape", "lychee"]), mix("cassislychee", ["cassis", "lychee"]),
  mix("guavalychee", ["guava", "lychee"]), mix("cassisgrapefruit", ["cassis", "grapefruit"], "カシス｜グレフル"),
  mix("kiwigrape", ["kiwi", "grape"]), mix("melonpeach", ["melon", "peach"]),
  mix("guavamango", ["guava", "mango"]), mix("pinecoconut", ["pineapple", "coconut"]),
  mix("passionorange", ["passion_fruit", "orange"]), mix("dragonlychee", ["dragonfruit", "lychee"], "ドラゴン｜ライチ"),
  // ---- 甘い香りを使う定番 ----
  mix("chocovanilla", ["chocolate", "vanilla"]), mix("caramelvanilla", ["caramel", "vanilla"]), mix("caramelnuts", ["caramel", "hazelnut"]),
  mix("choconuts", ["chocolate", "hazelnut"]), mix("honeynuts", ["honey", "hazelnut"]), mix("vanillacola", ["vanilla", "cola"]),
  mix("cottoncandy", ["cotton_candy"]), mix("honeylemon", ["honey", "lemon"]), mix("vanillapeach", ["vanilla", "peach"]),
  mix("chocobanana", ["chocolate", "banana"]), mix("chocoorange", ["chocolate", "orange"]),
  mix("caramelbanana", ["caramel", "banana"]), mix("colalemon", ["cola", "lemon"]),
  mix("cafemocha", ["coffee", "chocolate"], "カフェ｜モカ"), mix("cappuccino", ["cappuccino"]),
  mix("honeyginger", ["honey", "ginger"]), mix("caramelapple", ["caramel", "double_apple"], "スパイス｜キャラメル", ["double_apple", "caramel"]),
  mix("honeymilk", ["honey", "milk"]), mix("caramelmilk", ["caramel", "milk"]), mix("whitegummy", ["white_gummy_bear"]),
  mix("vanillacinnamon", ["vanilla", "cinnamon"]), mix("vanillashake", ["vanilla", "peppermint_shake"], "バニラ｜シェイク"),
  mix("caramelcappuccino", ["caramel", "cappuccino"]), mix("nutscoffee", ["hazelnut", "coffee"]),
  mix("cottonrose", ["cotton_candy", "rose"]), mix("redgummy", ["red_gummy_bear"]),
  mix("gummypine", ["white_gummy_bear", "pineapple"]),
  // ---- 花・お茶・スパイスを使う定番 ----
  mix("rosejasmine", ["rose", "jasmine"]), mix("muskrose", ["white_musk", "rose"]), mix("rosetea", ["rose", "black_tea"]),
  mix("jasminetea", ["jasmine", "black_tea"]), mix("cardamomtea", ["cardamom", "black_tea"]), mix("gingertea", ["ginger", "black_tea"]),
  mix("apple", ["double_apple"]), mix("cinnamonapple", ["cinnamon", "double_apple"], "シナモン｜スパイス"),
  mix("cinnamonorange", ["cinnamon", "orange"]), mix("jasminepeach", ["jasmine", "peach"]),
  mix("jasminelychee", ["jasmine", "lychee"]), mix("roseberry", ["rose", "raspberry"]),
  mix("cinnamontea", ["cinnamon", "black_tea"]), mix("lavenderhoney", ["lavender", "honey"]),
  mix("chamomilehoney", ["chamomile", "honey"]), mix("cardamomhoney", ["cardamom", "honey"]),
  mix("earlgrey", ["absal_earlgrey"]), mix("lavenderlemon", ["lavender", "lemon"]),
  mix("milktea", ["absal_earlgrey", "milk"], "ミルク｜ティー", ["milk", "absal_earlgrey"]), mix("sakurapeach", ["sakura", "peach"]),
  mix("muskjasmine", ["white_musk", "jasmine"]), mix("chamomiletea", ["chamomile", "black_tea"]),
  mix("honeytea", ["honey", "black_tea"]), mix("vanillatea", ["vanilla", "black_tea"]),
  mix("muskvanilla", ["white_musk", "vanilla"]), mix("cardamomearlgrey", ["absal_earlgrey", "cardamom"], "スパイス｜紅茶", ["cardamom", "absal_earlgrey"]),
  mix("earlgreyorange", ["absal_earlgrey", "orange"], "オレンジ｜ティー", ["orange", "absal_earlgrey"]), mix("chamomilepeach", ["chamomile", "peach"]),
  mix("sakurajasmine", ["sakura", "jasmine"]), mix("springlychee", ["spring_water", "lychee"], "スプリング｜ライチ"),
  mix("sakuratea", ["sakura", "absal_earlgrey"], "サクラ｜ティー"), mix("chamomilemilk", ["chamomile", "milk"]),
  // 第2章の客が好む葉。本編で買えるフレーバーを使う。
  mix("dragonfruit", ["dragonfruit"]), mix("berryredgummy", ["strawberry", "red_gummy_bear"], "イチゴ｜赤グミ"), mix("springwater", ["spring_water"]),
  // ---- 3種のミックス（2026-11-20 オーナー「ミックスは3種のも入れて欲しい」・TFL47）。仕込みが長いぶん、合った時の満足が少し高い。
  //      名前は、右の列の札に収まるよう5字までの切れ目で。材料は、（）が2行に収まる並び（まん中と後ろ、または前の二つが短い） ----
  mix("mojito", ["lemon", "mint", "honey"], "モヒート"), mix("suikacooler", ["watermelon", "mint", "lemon"], "スイカ｜クーラー"),
  mix("grapesoda", ["ice_grape", "mint", "cola"], "グレープ｜ソーダ", ["ice_grape", "cola"]),
  mix("minttea", ["mint", "jasmine", "honey"], "ミント｜ティー"), mix("cherrycooler", ["cherry", "lemon", "mint"], "チェリー｜クーラー", ["cherry", "mint"]),
  mix("tropical", ["pineapple", "mango", "banana"], "トロピカル"), mix("berries", ["blueberry", "raspberry", "cassis"], "ベリーズ"),
  mix("vitamin", ["lemon", "orange", "kiwi"], "ビタミン"), mix("peachmelba", ["peach", "raspberry", "vanilla"], "ピーチ｜メルバ", ["peach", "vanilla"]),
  mix("berryrose", ["blueberry", "raspberry", "rose"], "ベリー｜ローズ", ["blueberry", "rose"]), mix("sangria", ["grape", "orange", "cassis"], "サングリア"),
  mix("fruittea", ["peach", "lemon", "black_tea"], "フルーツ｜ティー", ["peach", "black_tea"]), mix("fruitmilk", ["banana", "peach", "milk"], "フルーツ｜牛乳", ["banana", "milk"]),
  mix("tiramisu", ["chocolate", "coffee", "vanilla"], "ティラミス"), mix("chocoparfait", ["chocolate", "banana", "vanilla"], "チョコ｜パフェ"),
  mix("honeytoast", ["caramel", "honey", "vanilla"], "ハニー｜トースト"), mix("creamsoda", ["melon", "vanilla", "cola"], "クリーム｜ソーダ", ["vanilla", "melon"]),
  mix("caramelmacchiato", ["caramel", "coffee", "vanilla"], "キャラメル｜マキアート"), mix("churros", ["caramel", "cinnamon", "vanilla"], "チュロス"),
  mix("nutslatte", ["hazelnut", "coffee", "milk"], "ナッツ｜ラテ"), mix("pudding", ["caramel", "vanilla", "milk"], "プリン"),
  mix("cinnamonmilk", ["cinnamon", "honey", "milk"], "シナモン｜ミルク"), mix("vanillalatte", ["coffee", "vanilla", "milk"], "バニラ｜ラテ", ["vanilla", "coffee"]),
  mix("chai", ["black_tea", "cinnamon", "honey"], "チャイ"), mix("flowergarden", ["lavender", "rose", "jasmine"], "フラワー｜ガーデン"),
  mix("sweetgarden", ["rose", "vanilla", "jasmine"], "スイート｜ガーデン"), mix("coolherb", ["lavender", "mint", "chamomile"], "クール｜ハーブ"),
  mix("applepie", ["double_apple", "cinnamon", "vanilla"], "アップル｜パイ", ["double_apple", "vanilla"]), mix("herbtea", ["chamomile", "lavender", "honey"], "ハーブ｜ティー", ["chamomile", "honey"]),
  mix("gingerlemon", ["ginger", "lemon", "honey"], "ジンジャー｜レモン"), mix("sakuralatte", ["sakura", "absal_earlgrey", "milk"], "サクラ｜ラテ", ["sakura", "milk"]),
  mix("sakurachai", ["sakura", "cinnamon", "black_tea"], "サクラ｜チャイ"),
  // ---- 第3章以降のミックス（mukai・ドバイの店番で並ぶ。第1・2章の mixIdsFor には入らない） ----
  mix("mountainmist", ["mountain_mist"]), mix("blastmint", ["nightside_blast_mint"]),
  mix("limemint", ["lime", "mint"]), mix("lemonlime", ["lemon", "lime"]),
  mix("limepeach", ["lime", "peach"]), mix("limecola", ["lime", "cola"]),
  mix("biscuittea", ["biscuit", "black_tea"], "ビスケット｜ティー"),
  mix("chocobiscuit", ["chocolate", "biscuit"], "チョコ｜ビスケット"),
  mix("pistachiomilk", ["pistachio", "milk"], "ピスタチオ｜ミルク"),
  mix("blastearlgrey", ["absal_earlgrey", "nightside_blast_mint"], "ブラスト｜グレイ", ["nightside_blast_mint", "absal_earlgrey"]),
  mix("biscuitrose", ["biscuit", "rose"], "ビスケット｜ローズ"),
  mix("limejasmine", ["lime", "jasmine"], "ライム｜ジャスミン"),
  mix("oasismint", ["lemon", "lime", "mint"], "オアシス｜ミント", ["lemon", "mint"]),
  mix("pistachiolatte", ["pistachio", "coffee", "milk"], "ピスタチオ｜ラテ"),
  mix("luqaimat", ["biscuit", "honey", "cardamom"], "ルカイ｜マット", ["biscuit", "cardamom"]),
  mix("pistachiohoney", ["pistachio", "honey", "milk"], "ピスタチオ｜ハニー"),
  mix("limeginger", ["lime", "ginger", "honey"], "ライム｜ジンジャー"),
  mix("earllime", ["absal_earlgrey", "lime", "honey"], "アール｜ライム"),
].map((m) => [m.id, m])));
/** ミックスが出回る章（材料のいちばん遅い章）。 */
export const mixChapter = (id) => Math.max(...MIXES[id].flavors.map((f) => FLAVORS[f].chapter));
/** その章の店で出せるミックス（東京編・ドバイ編で同じ遊びを開く時も、章で増える）。 */
export const mixIdsFor = (chapter = 1) => Object.keys(MIXES).filter((id) => mixChapter(id) <= Math.max(1, chapter));
/** 一度に並ぶミックスの数。 */
export const HAND_SIZE = 5;

/** 提供してからの滞在（1刻み＝店内0.5秒相当）。 */
export const STAY = Object.freeze({ short: 56, normal: 76, long: 100 });
export const STAY_LABEL = Object.freeze({ short: "ショート", normal: "ふつう", long: "ロング" });

// 名もない客。常連帳・好感度は作らない（#1267）。rank＝要求の高さ（"plain" 一般 / "keen" こだわり）、
// trait＝"beginner"（吸い方の案内が要る）/ "talker"（雑談を好む）、drinks＝追加ドリンクの上限。
// name が [昼, 夜] の客は、シフトの時間帯で呼び名が変わる。
// party＝一緒に来る人数。**一つの卓に座るのは一人だけ**（2026-11-20 オーナー「2人が一卓に座るのは無くす。2人同時にきたら1席1席で1人一台ずつ」・TFL51）。
// 二人連れは同じ時に来て、空いている卓へ一人ずつ座り、注文・満足・会計も一人ずつ。name は一人ずつの呼び名（二人とも同じ呼び名で、卓の番号で見分ける）
const guest = (id, name, party, stay, rank, trait, drinks, look) => Object.freeze({ id, name, party, stay, rank, trait, drinks, look: Object.freeze(look) });
export const GUESTS = Object.freeze(Object.fromEntries([
  guest("first", "初めての方", 1, "normal", "plain", "beginner", 1, ["bob"]),
  guest("worker", ["仕事の合間の方", "仕事帰りの方"], 1, "short", "plain", null, 1, ["short"]),
  guest("train", ["昼休みの方", "終電前の方"], 2, "short", "plain", "talker", 1, ["cap", "long"]),
  guest("reader", "読書の方", 1, "long", "plain", null, 2, ["glasses"]),
  guest("walkers", "散歩帰りの方", 2, "long", "plain", "talker", 2, ["pony", "short"]),
  guest("nose", "香り好きの方", 1, "normal", "keen", null, 2, ["bun"]),
  guest("students", "学生さん", 2, "normal", "plain", "beginner", 1, ["curly", "cap"]),
  guest("talkers", "話し好きの方", 2, "normal", "plain", "talker", 2, ["long", "bob"]),
  guest("elder", "年配の方", 1, "long", "keen", null, 2, ["hat"]),
  guest("friends", "友だち連れの方", 2, "long", "plain", "talker", 3, ["bun", "pony"]),
].map((g) => [g.id, g])));

// たまに来る顔の濃いモブ。卓の気分・滞在・単価は、入れ替わった普通の客と同じ。
export const UNUSUAL_GUESTS = Object.freeze({
  tanned_senpai: {
    catalogId: "tanned-senpai", weight: 12,
    name: "日焼けの先輩",
    wants: {
      fruit: "今日は果物系が吸いたいっすね",
      sweet: "甘いのください。遠慮なしで",
      fresh: "ガツンと爽快なやつ、頼むよ",
      deep: "今はまったりできるやつがいいな",
    },
    lines: { best: "おっ、いいっすねえ。こういうの待ってた", bye: "また顔出すからさ、よろしくな" },
  },
  plague_mask: {
    catalogId: "plague-mask", weight: 9,
    name: "くちばしの紳士",
    wants: {
      fruit: "果物の香りを。仮面が席の目印だ",
      sweet: "この格好だが、甘い香りが好みだ",
      fresh: "気分がスッとする香りを頼みたい",
      deep: "静かに落ち着ける香りを頼む",
    },
    lines: { best: "……この香り、驚いた。顔には出ないが", bye: "次もこの仮面で来る。目印になるだろう" },
  },
  convention_fan: {
    catalogId: "convention-fan", weight: 12,
    name: "推し色チェック係",
    wants: {
      fruit: "推し色の話はさておき、果物の香りで",
      sweet: "推しの余韻に、甘い香りをください",
      fresh: "声出しすぎたので、スーッとするやつを",
      deep: "現地の余韻に、落ち着く香りを",
    },
    lines: { best: "この香り、完全に解釈一致です", bye: "次の現地帰りにも寄りますね" },
  },
  buzzcut_senpai: {
    catalogId: "buzzcut-senpai", weight: 11,
    name: "坊主の先輩",
    wants: {
      fruit: "はじめ、果物っぽいのを一台頼む",
      sweet: "はじめ、今日は甘いのが吸いたい",
      fresh: "はじめ、スーッとするの、あるか",
      deep: "はじめ、落ち着くやつを頼むよ",
    },
    lines: { best: "うまいな、はじめ。やるじゃん", bye: "じゃあな、はじめ。また寄るよ" },
  },
  handsome_junior: {
    catalogId: "handsome-junior", weight: 11,
    name: "イケメン後輩",
    wants: {
      fruit: "先輩、今日は果物っぽいのあります？",
      sweet: "先輩、甘い香りのやつを一台ください",
      fresh: "先輩、スッキリするやつがいいです",
      deep: "先輩、のんびりできる香りあります？",
    },
    lines: { best: "さすが先輩、この香り好きです", bye: "先輩、ごちそうさまです。また来ますね" },
  },
  space_helmet: {
    catalogId: "space-helmet", weight: 9,
    name: "地球の下見係",
    wants: {
      fruit: "地上の果物っぽい香りを頼む",
      sweet: "甘い香りで無事に着陸したい",
      fresh: "今日は爽快にいきたい。発射前みたいに",
      deep: "着陸したばかりでね。落ち着く香りを",
    },
    lines: { best: "任務完了。いい香りでした", bye: "次は普段着で。たぶんね" },
  },
  paper_crown: {
    catalogId: "paper-crown", weight: 10,
    name: "王様（自称）",
    wants: {
      fruit: "余には果物の香りを。予算内で頼む",
      sweet: "余は甘い香りが好きだ。これは内緒だぞ",
      fresh: "余にも、すっきりした一台を",
      deep: "落ち着く香りを。余は今日、休日だ",
    },
    lines: { best: "うむ、見事だ。会計は普通に頼む", bye: "王冠は自作だ。次は違う色で来るぞ" },
  },
});

// エキストラ募集（Issue #5133）の応募者の客データ。名前・セリフ・推しフレーバーを先に登録した段階で、
// 来店抽選への組み込みと立ち絵は、応募者本人への確認連絡（本人のOK）と画像の用意が済んでから行う
// （フォームの案内どおり、ゲームへの反映は本人のOKが出てから）。連絡先などの個人情報はここに入れない。
// profile.voice / profile.look は応募フォームの「口調・性格などの設定」「見た目の希望」の要約。
// favText は応募の原文、favFlavors は本編のフレーバー（data/flavors.json）の id に対応づいた分だけ。
// 注文の一言はモブと同じく気分だけを言い、フレーバーは名指ししない（#5048）。
export const EXTRA_GUESTS = Object.freeze({
  chiritya: {
    catalogId: "extra-chiritya", weight: 8,
    name: "ちりてゃ",
    profile: { gender: "女性", age: "20代", voice: "シーシャで死にたい❣️／ダブルアップル命", look: "" },
    favText: "ダブルアップル／イブニングジャスミン", favFlavors: Object.freeze(["double_apple", "jasmine"]),
    wants: {
      fruit: "フルーツ系が吸いたい！ 今日も本気で吸いに来た",
      sweet: "甘いのがいいな。デザートみたいなやつ！",
      fresh: "スーッとするやつ！ キマる感じのが吸いたい",
      deep: "まったり落ち着くやつで。幸せに浸りたい",
    },
    lines: { best: "うわ、好き！ これ吸いに来てよかった", bye: "また来るね。次も本気で吸うから" },
  },
  akahaya: {
    catalogId: "extra-akahaya", weight: 8,
    name: "アカハヤ",
    profile: { gender: "男性", age: "33歳", voice: "一人称「俺」。口数が多くないが仲良くなったらよく喋る。家シーシャも好き", look: "世界観に合わなければ耳と尻尾は無しでよい" },
    favText: "ツーアップル", favFlavors: Object.freeze(["double_apple"]),
    wants: {
      fruit: "果物系で頼む。静かに吸いたい",
      sweet: "甘いので。今日はゆっくりしたい気分だ",
      fresh: "スーッとするやつをくれ",
      deep: "落ち着く香りで頼む",
    },
    lines: { best: "……美味いね", bye: "ごちそうさん。また静かに吸いに来る" },
  },
  mibu: {
    catalogId: "extra-mibu", weight: 8,
    name: "壬生",
    profile: { gender: "女性", age: "28歳ぐらい", voice: "一人称「私」。のんびり。格好はV系っぽい", look: "" },
    favText: "パンラズナ", favFlavors: Object.freeze([]),
    wants: {
      fruit: "果物の香りがいいな。のんびり吸いたいの",
      sweet: "甘いのがいいな。ゆっくりできるやつ",
      fresh: "スーッとするの。少しだけ目が覚めるやつ",
      deep: "落ち着く香りで。今日は急がないから",
    },
    lines: { best: "ん…いい香り。……私、こういうの好き", bye: "またね。のんびりしに来るから" },
  },
  takanashi: {
    catalogId: "extra-takanashi", weight: 8,
    name: "タカナシ",
    profile: { gender: "男性", age: "20代前半", voice: "一人称「俺」。おちゃらけていてチャラい", look: "盛り髪とメガネチェーン。黒シャツにネクタイか、パーカーのラフな格好" },
    favText: "スプリングウォーター、ミント", favFlavors: Object.freeze(["spring_water", "mint"]),
    wants: {
      fruit: "果物系で！ よいしょ、頼んだ！",
      sweet: "甘いのいこ！ デザート系でテンション上げたい",
      fresh: "スーッとするやつ！ キリッといきたい",
      deep: "落ち着くやつで。……たまにはしっとりね",
    },
    lines: { best: "うまっ！ 任せて正解だったわ", bye: "また来るわ！ よいしょっと" },
  },
  ocha: {
    catalogId: "extra-ocha", weight: 8,
    name: "おちゃ",
    profile: { gender: "その他・設定なし", age: "20代前半", voice: "一人称「ボク」。関西弁で何を考えているか読めない。ずっと笑顔", look: "糸目で中性的に" },
    favText: "ドゥルセ・デ・レチェ", favFlavors: Object.freeze([]),
    wants: {
      fruit: "果物系がええなぁ。なんか面白そうやし",
      sweet: "甘いのん、ちょーだい。笑顔になれるやつ",
      fresh: "スーッとするやつ。炭替えは任せてな",
      deep: "落ち着く香りで。……何考えてるかは内緒やで",
    },
    lines: { best: "おお、ええやん。ボクの好み分かってるやん", bye: "ほな、また来るわ。楽しみにしとく" },
  },
  ksick: {
    catalogId: "extra-ksick", weight: 8,
    name: "K-SicK",
    profile: { gender: "男性", age: "32歳", voice: "一人称「俺」。元気で素直。シーシャと音楽が好き。みんなが楽しいのが好き", look: "ストリートっぽい服装" },
    favText: "レモン", favFlavors: Object.freeze(["lemon"]),
    wants: {
      fruit: "果物系で頼む！ 今日も元気に吸いたい",
      sweet: "甘いのを！ みんなで楽しめる感じで",
      fresh: "スーッとするやつ！ ノリノリでいきたい",
      deep: "落ち着く香りで。音楽聴きながら吸いたいな",
    },
    lines: { best: "うまい！ こういうの、素直に好きだわ", bye: "また来るよ。次も楽しい一台を頼む" },
  },
  shion: {
    catalogId: "extra-shion", weight: 8,
    name: "しおん",
    profile: { gender: "男性", age: "26歳", voice: "一人称「わぁ」（津軽弁のぼく）または「ぼく」。青森出身の津軽訛り。のんびりしていて穏やか", look: "" },
    favText: "ブルーヘブン／アップル", favFlavors: Object.freeze(["double_apple"]),
    wants: {
      fruit: "果物の香りがいいな。のんびり吸いてぇ",
      sweet: "甘いので頼むべ。ゆっくりしたいじゃ",
      fresh: "スーッとするやつ。目ぇ覚めるやつだ",
      deep: "落ち着く香りで。わぁは急がねぇから",
    },
    lines: { best: "んめぇな。……これ、好ぎだ", bye: "また来るじゃ。のんびりしに" },
  },
  nekoyama: {
    catalogId: "extra-nekoyama", weight: 8,
    name: "猫山",
    profile: { gender: "女性", age: "23歳", voice: "一人称「ぼく」。猫っぽくてぽやぽやしている", look: "大きめのジト目。ぱっつん前髪。プリン頭のロングウルフ" },
    favText: "ハリージ ラズベリー", favFlavors: Object.freeze(["raspberry"]),
    wants: {
      fruit: "果物系ほしいにゃ。ぽやぽやしたいの",
      sweet: "甘いのがいいにゃ。お菓子みたいなの",
      fresh: "スーッとするやつにゃ。しゃきっとしたい",
      deep: "落ち着く香りで。ほにゃ~んってしたいの",
    },
    lines: { best: "ほにゃ~ん……これ好き。シーシャ吸えよ！！！", bye: "また来るにゃ。ぼくのお気に入りの店だもん" },
  },
  shuri: {
    catalogId: "extra-shuri", weight: 8,
    name: "鵜飼朱里",
    profile: { gender: "女性", age: "20代後半", voice: "一人称「ボク」。頼れるお姉さん", look: "黒髪ボブ。チャイナコンセプトの要素が少しあると嬉しい" },
    favText: "ホワイトムスク", favFlavors: Object.freeze(["white_musk"]),
    wants: {
      fruit: "果物の香りで頼むわ。ボク、今日は機嫌がいいの",
      sweet: "甘いのがいいな。ご褒美みたいな一台を",
      fresh: "スーッとするやつ。キリッとしたい気分",
      deep: "落ち着く香りで。少し休ませて",
    },
    lines: { best: "あら、いいじゃない。ボクの好みを分かってる", bye: "また来るわ。頼りにしてるから" },
  },
  omi: {
    catalogId: "extra-omi", weight: 8,
    name: "おみ",
    profile: { gender: "女性", age: "20代前半", voice: "一人称「アタシ」。けらけらよく笑うけど、本質的な話はしない", look: "服装は古着のスウェットが嬉しい" },
    favText: "パンラズ", favFlavors: Object.freeze([]),
    wants: {
      fruit: "果物系がいい！ アタシ、今日はご機嫌さん",
      sweet: "甘いのちょーだい。笑っちゃうくらい甘いの",
      fresh: "スーッとするやつ！ すっきりしたい",
      deep: "落ち着く香りで。……たまには静かにね",
    },
    lines: { best: "あはは、これ好き！ アタシにぴったり", bye: "また来るね。次も笑わせて" },
  },
  koyu: {
    catalogId: "extra-koyu", weight: 8,
    name: "こゆ",
    profile: { gender: "女性", age: "20代前半", voice: "一人称「こゆさん」。マイペースで口が悪い", look: "髪は濃い紫と黒。かわいい服。iQOS" },
    favText: "ライチ、ライム、レモングラス、ICE", favFlavors: Object.freeze(["lychee", "lime"]),
    wants: {
      fruit: "果物系で。こゆさん、今日はそれな気分",
      sweet: "甘いの。……金ないけど甘いの",
      fresh: "スーッとするやつ。やばいくらい爽快なの",
      deep: "落ち着く香りで。こゆさん休みたい",
    },
    lines: { best: "やばい、これ。かしのにめろめろ♡", bye: "また来る。金ないけど来る" },
  },
  teinusu: {
    catalogId: "extra-teinusu", weight: 8,
    name: "てぃぬす",
    profile: { gender: "男性", age: "20代後半", voice: "一人称「ワイ」。丁寧な言葉遣いで、落ち着いている", look: "右眉ピアスとラブレットピアス" },
    favText: "バニラ、ミント", favFlavors: Object.freeze(["vanilla", "mint"]),
    wants: {
      fruit: "果物系をお願いします。穏やかに吸いたいです",
      sweet: "甘いもので。幸せな気分になりたいですね",
      fresh: "スーッとするものを。清々しいのがいいです",
      deep: "落ち着く香りで。ゆっくりさせてください",
    },
    lines: { best: "美味しいですね。皆んなに幸せになって欲しいんだよね", bye: "ありがとうございました。また伺います" },
  },
  rio: {
    catalogId: "extra-rio", weight: 8,
    name: "りお",
    profile: { gender: "女性", age: "20代前半", voice: "一人称は基本言わず、言っても「自分は……」と濁す。普段はクールで穏やか。毒舌で、正論をズバッと言う", look: "金髪ウルフヘア。蒼眼。メガネ。ピアス多め。服装は黒でシルバーアクセ。アングラ系・パンク系" },
    favText: "グレープフルーツ×ピーチ×ストロングミント", favFlavors: Object.freeze(["grapefruit", "peach", "cool_mint"]),
    wants: {
      fruit: "果物系で。さっぱりしたのがいい",
      sweet: "甘いのでもいいけど。……期待はしてる",
      fresh: "スーッとするやつ。キレのあるのがいい",
      deep: "落ち着く香りで。静かに吸いたい",
    },
    lines: { best: "文句なし。……自分は、こういうの好き", bye: "また来る。……多分、じゃなくて絶対" },
  },
  shinonome: {
    catalogId: "extra-shinonome", weight: 8,
    name: "東雲ゆい",
    profile: { gender: "女性", age: "20代前半", voice: "一人称「わたし」。楽しいことが大好きな享楽家", look: "水色のポニーテールに黄色の目。少し釣り目。テック系のファッション" },
    favText: "柑橘系・フルーツ系", favFlavors: Object.freeze([]),
    wants: {
      fruit: "果物系がいいな。楽しいやつ、ちょうだい",
      sweet: "甘いの！ わたし、甘いので幸せになりたい",
      fresh: "スーッとするやつ。キラキラする感じの",
      deep: "落ち着く香りで。今日はゆっくり楽しむの",
    },
    lines: { best: "わー、これ好き！ わたし大当たり引いたかも", bye: "また来るね。次も楽しいの頼むよ" },
  },
  kyouka: {
    catalogId: "extra-kyouka", weight: 8,
    name: "侠華",
    profile: { gender: "男性", age: "20代後半", voice: "一人称「自分」。キャラクターのキーホルダーをジャラジャラ付けたマウスピースを首からかけている", look: "" },
    favText: "パンラズナ、ミント", favFlavors: Object.freeze(["mint"]),
    wants: {
      fruit: "果物系でお願い。今日は客の側を楽しむよ",
      sweet: "甘いのを。甘いのも悪くないよね",
      fresh: "スーッとするやつ。自分の好みは鉄板だけど、今日は冒険する",
      deep: "落ち着く香りで。とりま、ゆっくりさせて",
    },
    lines: { best: "うまいね、これ。……えっ毎日？ そりゃ自分の好みだからね", bye: "また来るよ。とりま、飲み物決まったら呼んでね、なんてね" },
  },
  hilo: {
    catalogId: "extra-hilo", weight: 8,
    name: "HILO",
    profile: { gender: "男性", age: "41歳", voice: "一人称「ワイ」。のんびり屋のおせっかい焼き", look: "ハットとパーカー" },
    favText: "ケインミント", favFlavors: Object.freeze([]),
    wants: {
      fruit: "果物系で頼むわ。のんびり吸いたいんや",
      sweet: "甘いのを。ワイ、甘いのも好きやで",
      fresh: "スーッとするやつ。沁みる感じのがええなぁ",
      deep: "落ち着く香りで。急がんから、ゆっくりでええよ",
    },
    lines: { best: "おお、ええなぁ。ケインが沁みるわぁ……いや、これも沁みる", bye: "また来るわ。世話焼かせてな" },
  },
  akuma: {
    catalogId: "extra-akuma", weight: 8,
    name: "シーシャの悪魔",
    profile: { gender: "男性", age: "28歳", voice: "一人称「俺」。くだけていて親しみやすい。イランと日本のハーフで、イランでシーシャを学んだ職人気質", look: "" },
    favText: "ダブルアップル（特にナハラ）", favFlavors: Object.freeze(["double_apple"]),
    wants: {
      fruit: "果物系で頼む。せっかくやるなら面白いやつを",
      sweet: "甘いのを。……台だけじゃ完成しないからな、頼むよ",
      fresh: "スーッとするやつ。キレのあるのを研究したい",
      deep: "落ち着く香りで。シーシャしかないけど、時間はあるよ",
    },
    lines: { best: "お、いいじゃないか。シーシャは『体験』だって、改めて思ったよ", bye: "また来る。吸っただけで涙が出るような極上の一台を、探してる途中だからな" },
  },
});

// たまに遊びに来る、本編の人物（2026-11-20 オーナー「好感度1以上の人物がたまにレアで遊びに来たりとかも入れたい」）。
// 来る条件（顔見知り・好感度1以上・章）は tonari.js が決める。ここは注文と台詞だけ。台詞は大会の前後どちらでも通る言葉にする（交流の時系列ルール）。
// 好感度は動かさない。chapters＝来てよい章。
// 個性（2026-11-25 オーナー「ライバルとか来たりするけど口調が他のモブと同じだったり注文も同じなのでちゃんと個性を持たせて」・TFL65・66）:
//   order＝その人だけの注文の一言。モブと同じく気分（wish）を言うだけで、フレーバーは名指ししない（2026-12-08 オーナー「客がフレーバーを名指しで
//   指定してくるのはなしにする。交友キャラ（知り合いキャラ）でも同様に、指定はしない」・#5048）。合い方もモブと同じ（メイン◎・サブ○）。refill＝おかわりの注文。
//   lines＝来店から帰るまでの、その人の口調の言葉: best／good／off（提供した時）・fav（推しフレーバーの入った一台を出された時。VISITOR_FAVORITES）・
//   calls（頼みの言葉 said と、応えた時 good）・miss（頼みを外した時）・check（会計を頼む時）・skip（おかわりを聞きそびれた時）・
//   bye／byeLow（見送り）・mad（待たせて帰る時）。台詞なので句点で終えない
const visitor = (id, name, chapters, stay, rank, drinks, order, refill, lines) => Object.freeze({
  id, name, chapters: Object.freeze(chapters), stay, rank, drinks,
  order: Object.freeze({ ...order }), refill: Object.freeze({ ...refill }),
  lines: Object.freeze({ ...lines, calls: Object.freeze(lines.calls) }),
});

/**
 * 本編の人物の推しフレーバー（data/characters.json の favorite_flavor。core/awards-data.js の FAVORITE_FLAVORS と同じ物。検査で照合する）。
 * 注文では名指ししない。たまたま出した一台に入っていると、その人が喜ぶ一言（lines.fav）を返し、縦画面の店の評判にボーナスが付く
 * （2026-12-08 オーナー「そのキャラの推しフレーバーをたまたま出すことができたら、評判にボーナスが付く」・#5048）。
 * フレーバーのID（一台の材料に入っていれば当たり）か、ミックスのID（その一台そのもの。針間ヨルの「フルーツティー」）を並べる。
 */
export const VISITOR_FAVORITES = Object.freeze(Object.fromEntries(Object.entries({
  tsumugi: ["lavender"], naru: ["vanilla"], adam: ["double_apple"], minto: ["mint"], ageha: ["white_gummy_bear", "red_gummy_bear"],
  kumicho: ["dragonfruit"], kuraudo: ["cassis"], samechan: ["spring_water"], mashiro: ["black_tea"], hiyori: ["peach"], rio: ["blueberry"],
  ayatori: ["absal_earlgrey"], steve: ["mountain_mist"], volk: ["nightside_blast_mint"], yoru: ["fruittea", "lemon_tea"],
  noor: ["guava"], da_silva: ["passion_fruit"], master_hookah: ["lychee"], sheikh: ["grape"],
}).map(([id, list]) => [id, Object.freeze(list)])));
export const VISITORS = Object.freeze(Object.fromEntries([
  // つむぎ: ラベンダーを好む（characters.json）。煙に色が見える（言葉に色が出るが、人の判定はしない）。ていねいで、間に「……」
  visitor("tsumugi", "つむぎ", [1, 2], "long", "plain", 1,
    { wish: "deep", quote: "……はじめさん。落ち着く色の、ありますか" },
    { wish: "deep", quote: "……もう少し、描いていきます。次も、ゆったりした色のを" }, {
      best: "……やわらかい色。好きです、これ", good: "……落ち着く色、です。ありがとうございます", off: "……少し、にぎやかな色、ですね",
      fav: "……あ、ラベンダーの紫。いちばん好きな色です",
      calls: {
        thin: { said: "……煙の色が、薄くなってきました", good: "……色が、戻りました" },
        harsh: { said: "……縁が、ちりちりした色に。熱い、かもです", good: "……やわらかく、なりました" },
        thirsty: { said: "……すみません。お水、もらえますか", good: "……ありがとうございます。助かります" },
      },
      miss: "……あ、えっと。そうじゃ、なくて", check: "……お会計、お願いします", skip: "……やっぱり、今日はここまでにします",
      bye: "……ごちそうさまでした。また、描きに来ます", byeLow: "……ごちそうさま、でした", mad: "……すみません。今日は、帰ります",
    }),
  // なる: バニラと甘いお菓子系が軸（characters.json）。気さくで面倒見がいい。待たされても怒らない
  visitor("naru", "なる", [1], "normal", "keen", 1,
    { wish: "sweet", quote: "よう、はじめ。甘いやつ、一台頼むわ" },
    { wish: "sweet", quote: "もう一台いけるな。次もお菓子みたいなので" }, {
      best: "……うまいな。焼き菓子みたいだ", good: "甘いのはいいな。もうひと押し、甘くてもいいけどな", off: "ん、甘いのを頼んだんだけどな",
      fav: "お、バニラか。…はじめ、よく分かってるな",
      calls: {
        thin: { said: "おい、煙が痩せてきた。炭、見てくれるか", good: "よし、戻った。早いな" },
        harsh: { said: "ちょっと焦げてる。熱、下げてくれ", good: "うん、甘さが戻った" },
        thirsty: { said: "悪い、水もらえるか", good: "サンキュ。気が利くな" },
      },
      miss: "いや、そうじゃなくてな", check: "はじめ、会計頼む", skip: "……まあいいや。会計で",
      bye: "ごちそうさん。また来るわ", byeLow: "……ごちそうさん", mad: "忙しそうだな。また来るわ",
    }),
  // アダム: ダブルアップル特化（characters.json）。注文では名指ししないが（#5048）、感想では芝居がかった調子で「林檎」を求め続ける（TFL65）。
  visitor("adam", "アダム", [1, 2], "normal", "keen", 1,
    { wish: "fresh", quote: "……はじめよ。刺激を一台。宇宙の原点に届くやつを" },
    { wish: "fresh", quote: "……幕間だ。もう一台、刺激のあるやつを。葉は任せる" }, {
      best: "……よい。だが、林檎ならなおよかった", good: "……悪くない。だが、林檎がいない", off: "……これは、林檎ではない",
      fav: "……林檎だ。宇宙が、ここにある",
      calls: {
        thin: { said: "……煙が細い。林檎が、息をしていない", good: "……よい。呼吸が戻った" },
        harsh: { said: "……熱すぎる。アニスが焦げている", good: "……うむ。香りが還ってきた" },
        thirsty: { said: "……水を。舌を、まっさらにしたい", good: "……感謝する" },
      },
      miss: "……違う。そうではない", check: "……会計を。幕を下ろそう", skip: "……ならば、ここで幕だ",
      bye: "……また来る。林檎を、絶やすな", byeLow: "……また来る", mad: "……出直そう。林檎は、待つことも知っている",
    }),
  // 私服の話者は oneesan。名乗る前の会話にも使うので、店での素性には触れない。
  visitor("minto", "お姉さん", [1, 2, 3, 4, 5], "normal", "plain", 1,
    { wish: "fresh", quote: "…今日は、スーッとするのを吸いに来たの" },
    { wish: "fresh", quote: "…もう一台いい？ 次も、すっとするので" }, {
      best: "…息を吐いたあとも涼しいね。これ、好き", good: "うん、すっとする。悪くないね", off: "…今日は、もう少し涼しいのがよかったな",
      fav: "…ミントだ。きみのミント、やっぱり好き",
      calls: {
        thin: { said: "…煙が薄くなってきたみたい", good: "うん、また香る。ありがとう" },
        harsh: { said: "少し喉に当たるの。熱を下げてもらえる？", good: "…これならゆっくり吸えるね" },
        thirsty: { said: "お水を一杯、もらってもいい？", good: "ありがとう。ひと息つけた" },
      },
      miss: "…あのね、お願いしたのは別のことなの", check: "そろそろ、お会計してもらえる？", skip: "…やっぱり、続きは今度にしようかな",
      bye: "ごちそうさま。ここで吸うと落ち着くね", byeLow: "今日はこの辺で。ごちそうさま", mad: "…今日は帰るね。またゆっくり来るから",
    }),
  visitor("ageha", "あげは", [2, 3, 4, 5], "normal", "plain", 1,
    { wish: "sweet", quote: "ハジメっち、うち甘いのがいい！" },
    { wish: "sweet", quote: "次も甘いの！ さっきのと吸い比べたいじゃん" }, {
      best: "これこれ！ 甘くて、ほんとに噛めそう", good: "この甘さも好き！ もっと甘くてもいいけど", off: "んー、うち今日は甘い口なんだよね",
      fav: "え、くまグミじゃん！ ハジメっち、うちの推し分かってる！",
      calls: {
        thin: { said: "ハジメっち、さっきより煙少なくない？", good: "戻った！ このひと口待ってた！" },
        harsh: { said: "あっつ！ 炭、ひとつ下ろせる？", good: "うん、今のめちゃ吸いやすい！" },
        thirsty: { said: "うち、お水もらっていい？", good: "ありがと！ 生き返った〜" },
      },
      miss: "待って、そっちじゃないってば", check: "ハジメっち、お会計よろしく！", skip: "やっぱもう出るね。お会計で！",
      bye: "ごちそうさま！ またグミ吸いに来るね", byeLow: "じゃあね、ハジメっち", mad: "今日は時間切れ！ また今度ね",
    }),
  visitor("kumicho", "神崎竜二", [2, 3, 4, 5], "normal", "keen", 1,
    { wish: "fruit", quote: "あんちゃん、果物の一台を頼みやす" },
    { wish: "fruit", quote: "もう一服したいねえ。また果物で頼みやす" }, {
      best: "ああ、いいねえ。葉の甘みがよく出てやす", good: "悪かねえ。果物の香りが、もうひと押しありゃあねえ", off: "あんちゃん、頼んだ葉と違いやせんか",
      fav: "おっ、ドラゴンフルーツじゃねえか。あんちゃん、粋だねえ",
      calls: {
        thin: { said: "あんちゃん、炭を見ちゃくれませんかね。煙が細い", good: "おう、しっかり出てきやした" },
        harsh: { said: "こいつはちいと熱い。炭を下ろしておくんなせえ", good: "そうそう。こいつが吸いたかったんでさ" },
        thirsty: { said: "水を一杯、いただけやすか", good: "いやあ、ありがてえ" },
      },
      miss: "あんちゃん、そいつは別の卓じゃありやせんか", check: "勘定をお願いしやす", skip: "いや、今日は勘定にしてくだせえ",
      bye: "いい一服でやした。あんちゃん、ごちそうさん", byeLow: "そろそろお暇しやす", mad: "出直すとしやすか。あんちゃん、またな",
    }),
  visitor("kuraudo", "†黒羅雨℃†", [2, 3, 4, 5], "normal", "keen", 1,
    { wish: "fruit", quote: "…果物を。余韻が残るやつ" },
    { wish: "fruit", quote: "もう一台。…果物を、もう一度吸いたい" }, {
      best: "…吐き切っても、まだ果物がいる", good: "悪くない。…もう少し、果物が前に出てほしい", off: "…思ってた香りと違う",
      fav: "…カシスか。この闇の色、分かってるな",
      calls: {
        thin: { said: "…煙が途切れる。炭を見てくれ", good: "…そのままでいい。香ってきた" },
        harsh: { said: "…熱が強い。少し下げてほしい", good: "今くらいがいい。…ありがとう" },
        thirsty: { said: "…水、一杯もらえるか", good: "助かった。喉が渇いてた" },
      },
      miss: "…そっちじゃない。こっちの卓だ", check: "…会計、いいか", skip: "…いや、ここで終わりにする",
      bye: "…最後のひと口がよかった。また来る", byeLow: "…今日は、これで", mad: "…席、空けるよ。また今度",
    }),
  visitor("samechan", "？？？", [2, 3, 4, 5], "normal", "plain", 1,
    { wish: "deep", quote: "お主、落ち着く一台はあるかの？" },
    { wish: "deep", quote: "もう一台、まったりできるのを所望するぞ" }, {
      best: "うむ、落ち着くのう。ひと口で分かるぞ", good: "ふむ、悪くないぞ。もう少しゆったりでもよいがの", off: "むむ、今日はまったりしたい気分じゃったのじゃ",
      fav: "おお、スプリングウォーターではないか！ お主、やるのう",
      calls: {
        thin: { said: "お主、煙が細くなっておるぞ", good: "おお、またたっぷり出るようになったのう" },
        harsh: { said: "ちと熱いのう。炭を下ろしてくれんか", good: "うむ、ちょうどよい熱じゃ" },
        thirsty: { said: "水を一杯もらえるかの", good: "かたじけない。喉が潤ったぞ" },
      },
      miss: "む？ 頼みたいのはそれではないぞ", check: "お主、勘定を頼むぞ", skip: "いや、今日はここまでにしておくかの",
      bye: "よい席じゃった。また寄らせてもらうぞ", byeLow: "では、そろそろ帰るとしようかの", mad: "今日は引き上げるぞ、コロちゃん",
    }),
].map((v) => [v.id, v])));

export const RANK_LABEL = Object.freeze({ plain: "一般", keen: "こだわり" });

// ケア（温度調整・接客）の言葉は固定の5つ。並びを変えない（押す位置を手が覚える）。
export const VERBS = Object.freeze([
  Object.freeze({ id: "add", label: "炭を替える", note: "熱を足す" }),
  Object.freeze({ id: "ease", label: "炭を下ろす", note: "熱を逃がす" }),
  Object.freeze({ id: "water", label: "お水を出す", note: "無料のサービス" }),
  Object.freeze({ id: "teach", label: "吸い方を案内する", note: "ペースを伝える" }),
  Object.freeze({ id: "chat", label: "雑談する", note: "感想を聞く" }),
]);

// ケアの種類（客からの頼み）。台詞・地の文・正しく応えた時の一言を組にする。
// 炭の調整は自分から行える。放っておくと、汎用の客は thin か harsh で頼む。
const call = (verb, label, lines) => Object.freeze({
  verb, label, lines: Object.freeze(lines.map(([said, sight, good]) => Object.freeze({ said, sight, good }))),
});
export const CALLS = Object.freeze({
  thin: call("add", "煙が薄い", [
    ["あの、煙が薄くなってきたみたいで", "煙が細い。ホースを見て、首をかしげている。", "うん、しっかり出てきた"],
    ["さっきより煙が少ないんですけど、炭を見てもらえますか？", "ひと口吸って、吐いた煙を見つめる。煙はすぐに消えた。", "ああ、さっきの香りが戻ってきた"],
    ["…あれ、もうほとんど煙が出ないな", "ホースを取り直してもう一度吸う。煙はほとんど出ない。", "今度はちゃんと出る。ありがとう"],
    ["煙も香りも弱くなってきました。炭、足せますか？", "台の上をのぞき込んでいる。口元から細い煙がひと筋だけ上がった。", "また香ってきましたね"],
  ]),
  harsh: call("ease", "熱を下げて", [
    ["すみません、少し熱いかも。熱、下げてもらえますか", "眉を寄せて、ホースをそっと置いた。煙は濃い。", "うん、やわらかくなった"],
    ["さっきから煙が喉に当たるんです。炭、少し下ろせますか？", "濃い煙を吐くなり、目を細めてホースを置いた。", "今のは喉に引っかからないですね"],
    ["…ちょっと焦げっぽいです。熱が強いのかな", "煙が立つ台から少し身を引いた。かすかに焦げた匂いがする。", "焦げた感じ、なくなりました"],
    ["ひと口目より熱くなってきたので、少し見てもらえますか？", "ひと口吸っただけで顔をしかめた。台にはまだ赤い炭が載っている。", "これくらいの熱なら、ゆっくり吸えそう"],
  ]),
  thirsty: call("water", "喉が渇いた", [
    ["ふう……少し喉が渇いてきたな", "喉に手をやって、小さく咳払いをした。グラスは空だ。", "ありがとう。気が利きますね"],
    ["すみません、お水を一杯いただけますか？", "空になったグラスを手に、カウンターへ目を向けた。", "冷たくておいしい。ひと息つけます"],
    ["だいぶ吸ったなあ。お水、もらってもいいですか？", "ホースを置き、グラスを傾ける。底で氷だけが鳴った。", "喉が潤った。助かりました"],
    ["…喉が渇いちゃった。お冷や、ありますか？", "グラスの最後のひと口を飲み干し、唇をぬらした。", "お水ちょうど欲しかったところです"],
  ]),
  cough: call("teach", "むせている", [
    ["けほっ……これ、吸い方合ってます？", "深く吸いこみすぎて、むせている。", "なるほど、ゆっくり吸えばいいんですね"],
    ["…思ったより煙が来ますね。どれくらい吸えばいいんですか？", "勢いよく吸った途端、煙を吐ききれずに何度も咳き込んだ。", "少しずつなら、香りがよく分かります"],
    ["初めてで加減が分からなくて。もう一度、吸い方を聞いてもいいですか？", "ホースを口元まで持ち上げては下ろす。胸の前で小さく手を上げた。", "息を整えてから、もう一回やってみます"],
    ["…吸うたびにむせちゃうな。コツってありますか？", "続けざまに吸って、口元を押さえた。ホースを握ったまま呼吸を整えている。", "間を空けると楽ですね。今度はむせなかった"],
  ]),
  // 雑談は、客の話しかけとはじめの返し（reply）の二回のキャッチボール（TFL72）。ここはどの店でも通る味の話で、
  // 店ごとの話・つむぎが働く日の話・本編の人物だけの話は floor-chats.js（選び方は tonari-floor-model.js の pickChat。TFL68〜70）
  chatty: Object.freeze({ verb: "chat", label: "話したそう", lines: CHAT_COMMON }),
});

/** 外した時の一言（ケアごとに分けない。責めない言い方にする）。 */
export const CALL_MISS = Object.freeze([
  "えっと、そうじゃなくて……",
  "すみません、お願いしたかったのは別のことなんです",
  "…ごめんなさい。伝え方が悪かったかな",
  "ありがとう。でも、そっちじゃないんです",
]);

/** 提供した時の一言。 */
export const SERVE_LINES = Object.freeze({
  best: Object.freeze(["うん、これ。こういうのが吸いたかった", "わ、ぴったり。よく分かりましたね", "そうそう、こういうのです"]),
  good: Object.freeze(["うん、いいですね", "あ、こういうのもいいかも", "おいしい。ありがとう"]),
  off: Object.freeze(["少し、思っていたのと違うかも……", "あれ、今日の気分とは違うような……"]),
});
/** 会計・おかわりの一言。 */
export const SEND_LINES = Object.freeze({
  extend: Object.freeze(["居心地いいから、もう一台いきたいな", "おかわり、お願いできますか？"]),
  bye: Object.freeze(["ごちそうさま。また来ます", "いい時間でした。ありがとう"]),
  byeLow: "……ごちそうさま",
  mad: "もういいです。帰ります",
});

// 営業の種類（一回のシフト）。arrive＝来店の刻み（卓が空いていなければ、空くまで待ってから入る）、cast＝客の並び。
// title・forecast が [昼, 夜] のものは時間帯で変わる。回した回数（level）で、注文の種類とケアの見せ方が変わる（model）。
// 営業はどれも240刻み（2分）まで（2026-12-08 オーナー「店番は最長でも2分で終わるようにする」・#5048）。
// 2分にした時、来店の間隔は前の0.85倍に詰め、終わりまで30秒（60刻み）を切ってから来る客は外した（客ひとりの滞在・待ち時間は変えていない）。
export const FLOOR_NIGHT_MAX = 240;
const night = (id, title, forecast, length, arrive, cast) => Object.freeze({ id, title, forecast, length, arrive: Object.freeze(arrive), cast: Object.freeze(cast) });
export const NIGHTS = Object.freeze({
  first: night("first", "はじめてのワンオペ", "客足はゆっくり。まずは六人", 240, [3, 9, 60, 111, 162],
    ["first", "worker", "train", "reader", "worker"]),
  usual: night("usual", ["いつもの昼", "いつもの夜"], "いつもどおり。八人ほど", 240, [3, 8, 12, 68, 111, 153],
    ["first", "reader", "train", "walkers", "worker", "nose"]),
  friday: night("friday", ["昼休みの波", "終電前の夜"], ["昼休みの短い客が続く", "終電までの短い客が続く"], 240, [3, 7, 10, 51, 85, 119, 153],
    ["train", "worker", "talkers", "worker", "students", "train", "nose"]),
  rain: night("rain", ["雨の昼下がり", "雨の夜"], "雨で、長居の客が多い", 240, [3, 8, 12, 60, 111, 162],
    ["reader", "walkers", "elder", "first", "friends", "worker"]),
  newcomers: night("newcomers", "初めてさんの日", "初めての客が多い", 240, [3, 8, 12, 60, 102, 145],
    ["first", "students", "first", "reader", "students", "worker"]),
  full: night("full", "満席の日", "卓がずっと埋まりそうだ", 240, [3, 7, 10, 14, 17, 77, 115, 153],
    ["train", "nose", "walkers", "worker", "friends", "students", "elder", "train"]),
});
/** [昼, 夜] で分かれる言葉を、シフトの時間帯で選ぶ。 */
export const byTime = (value, daytime) => (Array.isArray(value) ? value[daytime ? 0 : 1] : value);

/**
 * 満足（居心地）の5段階。min＝内部値の下限。color＝顔の印の色、face＝顔の印（tonari-floor-art.js の記号）。
 * 顔の印は、◎ ○ △ の形の中に顔を描く（2026-11-20 オーナー「◎○△の中に顔を描いたりとか」）: 大満足＝◎／満足＝○／普通＝△／不満＝▽／激怒＝◇。
 */
export const MOODS = Object.freeze([
  Object.freeze({ id: "max", label: "大満足", min: 85, color: "#ffd84d", face: "moodMax" }),
  Object.freeze({ id: "good", label: "満足", min: 65, color: "#9fe08a", face: "moodGood" }),
  Object.freeze({ id: "ok", label: "普通", min: 40, color: "#e8dcc4", face: "moodOk" }),
  Object.freeze({ id: "low", label: "不満", min: 20, color: "#7fb2e6", face: "moodLow" }),
  Object.freeze({ id: "mad", label: "激怒", min: 0, color: "#ef6a5a", face: "moodMad" }),
]);

/** 営業の評価。min＝全組の満足の平均。 */
export const RANKS = Object.freeze([
  Object.freeze({ id: "S", stamp: "大入り", min: 88, line: "文句なしだ。一人で、店じゅうをいい顔にして帰した" }),
  Object.freeze({ id: "A", stamp: "上々", min: 74, line: "いい営業だった。卓の様子が、よく見えていたぞ" }),
  Object.freeze({ id: "B", stamp: "まずまず", min: 56, line: "回せてはいた。次は、待たせている卓から先に見ろ" }),
  Object.freeze({ id: "C", stamp: "ばたばた", min: 0, line: "ばたついたな。まあ、一人で回せば最初はこうだ" }),
]);

/**
 * チュートリアル（2026-11-25 オーナー「またチュートリアルを作りたい」・TFL64）。はじめての店番の前に、スミさんが横について一通りやらせる。
 * 一つずつ「やること」を出し、それ以外の操作は受けない（やることが済むと次へ）。時間は、待つ段（仕込み・入れ替え）だけ流れる。
 * 客と並ぶミックスは決めてある（tonari-floor-model.js の createFloorTutorial）。text＝スミさんの言葉（台詞なので句点で終えない）、
 * panel＝接客の画面の中で読む言葉（その段は画面の中に出す）。並びと段の中身は tonari-floor-view.js の TUTORIAL_FLOW。
 */
export const TUTORIAL = Object.freeze({
  hello: "一通りやってみるぞ。客は来たら、空いてる卓に勝手に座る",
  arrive: "……来たな。卓の上を見てろ",
  wish: "札の色と印が、客の吸いたい気分だ。りんごの印は、フルーティ",
  open: "1卓を押して、注文を聞いてこい",
  pick: "札の左の大きい印が、客の気分と同じなら◎だ。◎の一台を出せ",
  prep: "仕込みは勝手に進む。仕上がれば、卓へ運ばれる",
  shuffle: "2卓はリラックスの気分だが、合う一台が並んでない。シャッフルで入れ替えろ",
  shuffling: "入れ替えの間は出せない。待たせた分だけ、客の満足は下がるぞ",
  quick: "右の一覧の札を押せば、そのまま出せる。◎の札を押せ",
  prep2: "出した一台は一覧から抜けて、次のが入る",
  care: "1卓の様子が変わった。押して、頼みを聞いてこい",
  careAnswer: "むせてるな。吸い方を案内してやれ",
  tend: "2卓の炭が減ってきた。言われる前に整えに行け。押すだけでいい",
  bill: "1卓がお会計だ。会計も、押すだけでいい",
  fever: "いい接客をすると、フィーバーの灯りが溜まる。光っているボタンを押してみろ",
  feverWait: "フィーバーの間は、卓が最高の居心地になる。灯りが減っていくのを見てろ",
  feverStop: "もう一度押せば切れるぞ。使わなかった灯りは、次に取っておける",
  done: "……一通りは以上だ。あとは本番で、手際を見せろ",
  nudge: "そこじゃない。光ってる所だ",
});
