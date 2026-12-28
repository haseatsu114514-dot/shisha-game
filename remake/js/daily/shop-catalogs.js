import { CH2_CITY_NAME } from "../core/city-locations.js";
// 地元店の定番とは別の、隣町店の実際に購入できる品揃え。市販の苺はAH。大会支給のアフサールは非売品。
export const WIDEHANGA_FLAVORS = [
  "strawberry", "mint", "double_apple", "dragonfruit", "pineapple", "raspberry", "cool_mint",
  "blueberry_mint", "caramel", "cappuccino", "black_tea", "sakura", "jasmine", "rose",
  "white_gummy_bear", "red_gummy_bear", "spring_water",
  // 第2章の新入荷（いちごミルク・クラウドの「イエス」・あげはの南国系）。ライム・ビスケットは発売章（第3章）を過ぎた第5章から並ぶ。
  "milk", "cherry", "cassis", "passion_fruit", "lime", "biscuit",
  // エキストラ募集の推しフレーバー（AIU34）
  "panrazna",
  // 家でレシピ帳の配合を試せるように、ほかの国内店舗にはない葉も扱う（#5265）。
  "peppermint_shake", "ginger", "coffee",
  "green_tea", "osmanthus",
];
export const WIDEHANGA_SHOP_NAME = `Dr.fookah ${CH2_CITY_NAME}店`;

// 東京編で洞吹・スティーブ・ヴォルクの葉を自分でも試せる売り場。
// chocolate: 全国大会の課題「AH チョコレート」。本番は大会が支給するが、事前に買って練習しておける場（#1052）。
// lime: スティーブのレモンライムを自分でも組める。biscuit: 課題のチョコと合わせて練習できる焼き菓子。
export const TOKYO_FLAVORS = ["spring_water", "black_tea", "nightside_blast_mint", "nightside_earlgrey_release", "nightside_hibiscus_tea", "white_chocolate", "mountain_mist", "pistachio", "frozen_citrus", "lemon", "cool_mint", "double_apple", "grape", "chocolate", "lime", "biscuit",
  "geki_mint", "guava", "bergamot", "kashmir", "linden_tea",
  // リラックスの葉を各章に置く（AIU38）
  "flower_mix",
  // ONE PAN「BANGBANG」
  "blue_guava"];
export const TOKYO_SHOP_NAME = "Dr.fookah 東京店";
// ナイトサイドの正式品（ヴォルクの店の葉）。第3章は、mukaiの配達で「鉄の煙」へ届けた後（DAY2）から東京店に並ぶ（#1657）。
// 配達の既読フラグが無い旧保存でも、DAY2の場面（ch3_mukai_intro＝東京の行程の3番目）を終えていれば並べる。第5章の東京では最初から並ぶ。
export const NIGHTSIDE_RELEASE_FLAVORS = Object.freeze(["nightside_blast_mint", "nightside_earlgrey_release", "nightside_hibiscus_tea"]);
export const nightsideOnSale = (value) => value?.chapter !== 3
  || !!value.flags?._ch3_delivery_volk || (Number(value.flags?._ch3_intro?.stage) || 0) > 2;
export const tokyoShopFlavors = (value) => nightsideOnSale(value) ? TOKYO_FLAVORS
  : TOKYO_FLAVORS.filter((id) => !NIGHTSIDE_RELEASE_FLAVORS.includes(id));

// 第4章ドバイ。日本の各店で扱ってきた葉に、現地で初めて買える葉を足す（品目は shop.js の DUBAI_FLAVORS・AIU35）。
// 自由課題の練習前。ほうじ茶は第3章の種明かしを終えてから並べる。
export const DUBAI_LOCAL_FLAVORS = [
  "pomegranate", "melon", "watermelon", "dubai_chocolate", "almond_tofu",
  "maple_syrup", "brown_sugar", "peanut_butter", "clove", "mastic", "sansho",
  "white_musk", "hojicha", "final_free",
];
export const DUBAI_SHOP_NAME = "Dr.fookah ドバイ店";
