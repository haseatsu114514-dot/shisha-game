// 一台勝負のカード。id は本編の人物・フレーバーと共通。香りの系統はこの対戦用。
export const SUITS = Object.freeze(["果実", "清涼", "甘味"]);
const [fruit, cool, sweet] = SUITS;
const catalog = list => Object.freeze(Object.fromEntries(list.map(c => [c.id, Object.freeze(c)])));

const staff = (id, name, title, suit, cost, power, hp, tag, text) =>
  ({ id, name, title, kind: "staff", suit, cost, power, hp, tag, text });
const blend = (id, name, title, suit, cost, partner, text) =>
  ({ id, name, title, kind: "blend", suit, cost, partner, text });
const trick = (id, name, title, suit, cost, text) =>
  ({ id, name, title, kind: "trick", suit, cost, text });

export const CARDS = catalog([
  staff("hajime", "はじめ", "出会いの一台", fruit, 2, 2, 3, "吸収",
    "自分にブレンドするたび、さらに香り＋1。"),
  staff("minto", "みんと", "人気No.1", cool, 2, 2, 2, "速攻",
    "登場したターンから一服できる。"),
  staff("tsumugi", "つむぎ", "煙を描く人", sweet, 2, 1, 4, "守り",
    "守りがいる間、相手は守りにしか一服できない。"),
  staff("hiyori", "ひより", "儚いピーチティー", fruit, 2, 2, 2, "回復",
    "登場時、自分のハートを2回復。"),
  staff("samechan", "サメちゃん", "サメの王の側近", cool, 3, 2, 5, "守り",
    "守りがいる間、相手は守りにしか一服できない。"),
  staff("rio", "りお", "問屋街の魔女", fruit, 3, 3, 3, "試香",
    "登場時、山札からブレンドを1枚引く。"),
  staff("naru", "なる", "甘さの設計士", sweet, 3, 3, 3, "余韻",
    "一服するたび、自分のハートを2回復。"),
  staff("ageha", "あげは", "トロピカルギャル", fruit, 4, 3, 3, "速攻",
    "登場してすぐ一服できる。他の果実の味方がいれば登場時に香り＋1。"),
  staff("mashiro", "ましろ", "夜更けの紅茶", sweet, 4, 3, 5, "守り",
    "守り。登場時、ブレンド済みの味方全員の火持ち＋2。"),
  staff("adam", "アダム", "林檎の求道者", fruit, 5, 5, 5, "誘惑",
    "登場時、相手のハート−2。"),
  staff("sumi", "スミさん", "炭火の師匠", cool, 5, 4, 5, "火加減",
    "登場時、自分を含む味方全員の火持ち＋2。"),

  blend("mint", "ミント", "涼風のキス", cool, 1, "minto",
    "味方1人の香りと火持ち＋1。みんとなら1枚引く。"),
  blend("vanilla", "バニラ", "焼きたての香り", sweet, 1, "naru",
    "味方1人の火持ち＋2。なるならさらに香り＋2。"),
  blend("blueberry", "ブルーベリー", "秘密の試作品", fruit, 1, "rio",
    "味方1人の香り＋1。1枚引く。りおなら2枚引く。"),
  blend("double_apple", "ダブルアップル", "禁断の果実", fruit, 2, "adam",
    "味方1人の香り＋2、火持ち＋1。アダムなら相手のハート−2。"),
  blend("peach", "ピーチ", "白桃の夢", sweet, 2, "hiyori",
    "味方1人の香り＋2。自分のハートを2回復。ひよりなら4回復。"),
  blend("cardamom", "カルダモン", "涼やかなスパイス", cool, 2, "sumi",
    "味方1人に守りを付け、火持ち＋3。スミさんならさらに香り＋2。"),

  trick("ice_hose", "冷却ホース", "ひとすじの冷気", cool, 2, "相手のキャスト1人の火持ち−3。"),
  trick("buyout", "買い付け", "極秘の仕入れ", fruit, 2, "相手のハート−1。自分は2枚引く。"),
  trick("add_coal", "追い炭", "甘みのピーク", sweet, 3, "相手のキャスト1人の火持ち−4、または相手のハート−2。"),
]);

const leader = (id, title, skill, text, style, extras) =>
  ({ id, name: CARDS[id].name, title, skill, text, style, extras: Object.freeze(extras) });

// 共通の10枚に、得意なキャストと一台を引き立てる専用構成の10枚を合わせる。
export const COMMON = Object.freeze([
  "hajime", "minto", "tsumugi", "naru", "rio", "samechan", "ageha",
  "mint", "vanilla", "ice_hose",
]);
export const LEADERS = catalog([
  leader("hajime", "tonariの新星", "あなただけの一台", "2枚引き、炭を2回復。", "香りを重ねて手数で勝負",
    ["hajime", "hiyori", "mashiro", "sumi", "adam", "blueberry", "peach", "cardamom", "buyout", "add_coal"]),
  leader("minto", "ぺぱーみんとの看板娘", "とびきりの清涼感", "相手全員の火持ち−2。相手のハート−2。", "速攻と冷却で場を制する",
    ["minto", "minto", "hiyori", "ageha", "samechan", "sumi", "mint", "blueberry", "peach", "ice_hose"]),
  leader("adam", "EDENの伝道師", "天地創造の林檎", "相手のハート−5。", "ダブルアップルで一気に決める",
    ["hiyori", "tsumugi", "minto", "mashiro", "adam", "adam", "double_apple", "double_apple", "buyout", "add_coal"]),
  leader("naru", "甘さの探究者", "至福のデザート", "自分のハートを4回復。味方全員の火持ち＋2。", "守りと回復で長く味わう",
    ["tsumugi", "naru", "hiyori", "mashiro", "mashiro", "sumi", "vanilla", "peach", "cardamom", "add_coal"]),
]);
