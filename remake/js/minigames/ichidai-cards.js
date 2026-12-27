// 本編の人物・フレーバーの絵と同じID。適温は札を出す直前、変化量は出した直後に使う。
export const SUITS = Object.freeze(["果実", "清涼", "甘味"]);
const [fruit, cool, sweet] = SUITS;
const catalog = list => Object.freeze(Object.fromEntries(list.map(c => [c.id, Object.freeze(c)])));
const staff = (id, name, title, suit, lo, hi, delta) =>
  ({ id, name, title, kind: "staff", suit, lo, hi, delta });
const blend = (id, name, title, suit, lo, hi, delta, partner, leaf = id) =>
  ({ id, name, title, kind: "blend", suit, lo, hi, delta, partner, leaf });
const trick = (id, name, title, suit, lo, hi, delta) =>
  ({ id, name, title, kind: "trick", suit, lo, hi, delta });

export const CARDS = catalog([
  staff("hajime", "はじめ", "出会いの一台", fruit, 2, 6, 0),
  staff("minto", "みんと", "人気No.1", cool, 3, 5, -1),
  staff("tsumugi", "つむぎ", "煙を描く人", sweet, 1, 5, 1),
  staff("hiyori", "ひより", "儚いピーチティー", fruit, 2, 4, -1),
  staff("samechan", "サメちゃん", "サメの王の側近", cool, 1, 3, 1),
  staff("rio", "りお", "商店街の魔女", fruit, 3, 5, 1),
  staff("naru", "なる", "甘さの設計士", sweet, 3, 4, 1),
  staff("ageha", "あげは", "トロピカルギャル", fruit, 2, 5, 2),
  staff("mashiro", "ましろ", "夜更けの紅茶", sweet, 4, 7, -1),
  staff("adam", "アダム", "ダブルアップルの伝道師", fruit, 3, 6, 2),
  staff("sumi", "スミさん", "炭火の師匠", cool, 3, 5, 1),

  blend("mint", "ミント", "涼風のキス", cool, 1, 3, -1, "minto"),
  blend("ice_mint", "氷結ミント", "氷点の涼風", cool, 5, 7, -3, "minto", "mint"),
  blend("vanilla", "バニラ", "焼きたての香り", sweet, 2, 5, -1, "naru"),
  blend("blueberry", "ブルーベリー", "秘密の試作品", fruit, 3, 6, 0, "rio"),
  blend("double_apple", "ダブルアップル", "禁断の果実", fruit, 5, 7, 0, "adam"),
  blend("peach", "ピーチ", "白桃の夢", sweet, 1, 4, 1, "hiyori"),
  blend("cardamom", "カルダモン", "涼やかなスパイス", cool, 4, 7, -2, "sumi"),

  trick("ice_hose", "冷却ホース", "ひとすじの冷気", cool, 4, 7, -2),
  trick("buyout", "買い付け", "極秘の仕入れ", fruit, 2, 6, 0),
  trick("add_coal", "追い炭", "甘みのピーク", sweet, 1, 4, 2),
  trick("residual_heat", "余熱仕上げ", "最後の甘み", sweet, 5, 7, -1),
]);

// 氷結ミントは手札では別の札。初手の重複と配合との照合は葉の種類で判定する。
export const cardFamily = id => CARDS[id].leaf ?? id;
export const SWEET_TRICKS = Object.freeze(["add_coal", "residual_heat"]);

// どのリーダーにも各系統の相性ペアと熱を操る技を用意する。残り10枚は得意な一台に合わせる。
export const COMMON = Object.freeze([
  "hajime", "minto", "naru", "adam", "mint", "vanilla", "double_apple", "ice_hose", "buyout", "add_coal",
]);
const leader = (id, title, style, extras) =>
  ({ id, name: CARDS[id].name, title, style, extras: Object.freeze(extras) });
export const LEADERS = catalog([
  leader("hajime", "tonariの新星", "全6組の相性ペアを狙える万能型",
    ["hiyori", "rio", "sumi", "peach", "blueberry", "cardamom", "tsumugi", "mashiro", "ageha", "samechan"]),
  leader("minto", "PEPPERMINTの看板娘", "氷結ミントで熱を3下げ、ミントへつなぐ",
    ["minto", "ice_mint", "samechan", "hiyori", "peach", "tsumugi", "sumi", "cardamom", "ageha", "blueberry"]),
  leader("adam", "EDENの伝道師", "高温に持ち込み、ダブルアップルで仕上げる",
    ["adam", "double_apple", "rio", "blueberry", "mashiro", "tsumugi", "ageha", "hiyori", "peach", "cardamom"]),
  leader("naru", "甘さの探究者", "中温を保ち、バニラの甘味を引き出す",
    ["naru", "vanilla", "hiyori", "ageha", "tsumugi", "mashiro", "sumi", "cardamom", "samechan", "blueberry"]),
]);

// 甘味の技は共通枠の1枚だけを差し替える。山の並びと枚数はどちらの選択でも同じ。
export function deckFor(id, trick = "add_coal") {
  const deck = [...COMMON, ...(LEADERS[id]?.extras ?? [])];
  if (SWEET_TRICKS.includes(trick)) deck[deck.indexOf("add_coal")] = trick;
  return deck;
}
