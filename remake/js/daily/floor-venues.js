// 店番ゲーム（フロア営業）の店舗定義（Issue #4254）。
// tonari・東京 mukai・ドバイのカフェ・ランタンの差分（卓数・舞台・単価・基本給・難易度・客層・営業の種類・レア来店・評価）を
// このファイル 1 か所の純粋なデータ定義（FLOOR_VENUES）に集約する。
// レイアウト未定の間は全店舗とも stage: "classic"・tableCount: 5（tonari と同じ配置）を暫定で使い、
// 後から専用レイアウトや卓数・単価・基本給を差し替える時も、ここの値を変えるだけで切り替えられるようにする。
import { floorShiftBasePay, floorShiftPay, FLOOR_COMMISSION_PERCENT } from "../core/shift-pay.js";
import {
  PRICE, HAND_SIZE, GUESTS, VISITORS, NIGHTS, RANKS, SERVE_LINES, SEND_LINES,
} from "./tonari-floor-data.js";
import { CHAT_COMMON, CHAT_TONARI, CHAT_MUKAI, CHAT_DUBAI, VISITOR_CHATS } from "./floor-chats.js";
import { drawNamedGuest } from "./floor-guest-draw.js";

export const FLOOR_RANK_ORDER = Object.freeze(["C", "B", "A", "S"]);

const freezeObj = (obj) => Object.freeze(obj);
const guest = (id, name, party, stay, rank, trait, drinks, look, extra = {}) => Object.freeze({
  id, name: Array.isArray(name) ? Object.freeze(name) : name, party, stay, rank, trait, drinks,
  look: Object.freeze(look),
  ...(extra.wantRich ? { wantRich: true } : {}),
  ...(extra.callsPerStay ? { callsPerStay: extra.callsPerStay } : {}),
  ...(extra.fastThirsty ? { fastThirsty: true } : {}),
});
const night = (id, title, forecast, length, arrive, cast) => Object.freeze({
  id,
  title: Array.isArray(title) ? Object.freeze(title) : title,
  forecast: Array.isArray(forecast) ? Object.freeze(forecast) : forecast,
  length,
  arrive: Object.freeze(arrive),
  cast: Object.freeze(cast),
});
const visitor = (id, name, chapters, stay, rank, drinks, order, refill, lines, extra = {}) => Object.freeze({
  id, name, chapters: Object.freeze(chapters), stay, rank, drinks,
  ...(extra.requireAffinity === false ? { requireAffinity: false } : {}),
  order: Object.freeze({ ...order }),
  refill: Object.freeze({ ...refill }),
  lines: Object.freeze({
    ...lines,
    calls: Object.freeze(Object.fromEntries(Object.entries(lines.calls).map(([k, v]) => [k, Object.freeze(v)]))),
  }),
});

// ---- 共通の既定ルール（tonari 基準） ----
export const TONARI_RULES = Object.freeze({
  tableCount: 5,
  handSize: HAND_SIZE,
  order: 21,
  orderFirst: 34,
  make: Object.freeze([0, 9, 13, 16]),
  slots: 2,
  call: 25,
  callCap: 2,
  callGap: 19,
  coal: 39,
  coalPerLast: 5,
  tendFrom: 0.35,
  drink: 50,
  top: 34,
  billGrace: 19,
  cool: 7,
  lastCall: 40,
  fever: 30,
  feverDrink: 10,
  feverFirstDrink: 3,
  shuffle: 4, // 2秒（0.5秒刻みで4刻み。全店舗で統一）
  shuffleMatchPercent: 78,
  sightAt: 3, // 4回目（level >= 3）から、客の様子を読んで応える
  mood: Object.freeze({
    start: 40, care: 5, careMiss: -8, careLate: -10, tend: 6, tendMiss: -7,
    billDecay: 0.4, wait: 9, decay: 0.07, decayPerLast: 0.2, feverAfter: 10,
  }),
  rateMood: Object.freeze({ best: 90, good: 72, fair: 52, none: 30 }),
  richMood: 4,
  richWantBonus: 0,
  richSingleCut: 0,
  keenCut: Object.freeze({ best: 0, good: 6, fair: 5, none: 4 }),
  feverTargets: 2,
});

// 序盤の tonari は、客の待ち方・頼み・炭をゆるめる（2026-12-08 オーナー「いきなり第1章から難易度が高すぎるので、序盤のお客さんの要望をマイルドにする。
// 現在の難易度は東京編レベル（後半相当）なので、第1章はそこから落とす」・#5048）。第1章がいちばんゆるく、第2章はその間、第3章からは店の規則のまま（tonari の第5章も同じ）。
// 第1章: 注文は13秒（はじめての営業は19秒）待ってくれ、頼みは15秒残り、次の頼みまで11秒空く。炭も長くもつ。待たせた時・外した時の減り方は小さい。
//   シャッフルで合う一台が並びやすい。客の様子を読む夜（頼みが言葉で出ない）は出さない。
//   炭を切らした時の減り（tendMiss）だけはゆるめない（頼まれる前に炭を見に行く、という店番の芯を残す）。
const TONARI_EARLY_RULES = Object.freeze({
  1: Object.freeze({
    order: 26, orderFirst: 38, call: 30, callGap: 22, coal: 44, billGrace: 22, shuffleMatchPercent: 86, sightAt: Infinity,
    mood: Object.freeze({ careMiss: -6, careLate: -7, wait: 6 }),
    keenCut: Object.freeze({ good: 4, fair: 3, none: 2 }),
  }),
  2: Object.freeze({
    order: 23, orderFirst: 36, call: 28, callGap: 20, coal: 41, billGrace: 20, shuffleMatchPercent: 82,
    mood: Object.freeze({ careMiss: -7, careLate: -9, wait: 8 }),
    keenCut: Object.freeze({ good: 5, fair: 4, none: 3 }),
  }),
});

/** 規則に上書きを重ねる（mood・rateMood・keenCut は中身ごと重ねる）。 */
const layerRules = (base, over) => (over ? {
  ...base,
  ...over,
  mood: { ...base.mood, ...(over.mood || {}) },
  rateMood: { ...base.rateMood, ...(over.rateMood || {}) },
  keenCut: { ...base.keenCut, ...(over.keenCut || {}) },
} : base);

// ---- 東京 mukai（第3章・第5章）のデータ ----
// こだわりの常連（コーヒー好き・シーシャ通）も、気分を言うだけでフレーバーや系統は名指ししない（#5048。前は prefPool で名指しした）。

export const MUKAI_GUESTS = Object.freeze(Object.fromEntries([
  guest("remote", "作業中の方", 1, "long", "plain", null, 2, ["glasses"]),
  guest("office", ["昼休みの会社員", "仕事帰りの会社員"], 1, "short", "plain", null, 1, ["short"]),
  guest("after_work", ["打ち合わせ帰りの方", "同僚連れの方"], 2, "short", "plain", "talker", 2, ["cap", "bob"]),
  guest("coffee_lover", "コーヒー好きの常連", 1, "normal", "keen", null, 2, ["hat"]),
  guest("new_tokyo", "初めて寄った方", 1, "normal", "plain", "beginner", 1, ["bob"]),
  guest("critic", "シーシャ通の方", 1, "normal", "keen", null, 2, ["bun"]),
  guest("night_pair", ["街歩きの二人連れ", "夜遊び帰りの方"], 2, "long", "plain", "talker", 3, ["pony", "long"]),
].map((g) => [g.id, g])));

export const MUKAI_NIGHTS = Object.freeze({
  // どれも240刻み（2分）まで。来店の間隔は前の0.85倍に詰め、終わりまで60刻みを切ってから来る客は外した（#5048。tonari の NIGHTS と同じ）
  first: night("first", "はじめてのmukai番", "都心の流れは速い。まずは八人", 240,
    [3, 9, 41, 78, 116, 153],
    ["new_tokyo", "office", "after_work", "coffee_lover", "remote", "after_work"]),
  usual: night("usual", ["いつもの昼のmukai", "いつもの夜のmukai"], "入れ替わりが速い。九人ほど", 240,
    [3, 7, 10, 46, 82, 117, 151],
    ["office", "coffee_lover", "after_work", "remote", "critic", "night_pair", "office"]),
  rush: night("rush", ["昼の波", "仕事帰りの波"], ["短い客が次々に入る", "仕事帰りの客が続けて入る"], 240,
    [3, 7, 10, 39, 70, 100, 129, 158],
    ["after_work", "office", "critic", "office", "after_work", "coffee_lover", "office", "night_pair"]),
  // 雨の営業（RNY01）: 客は六人と少なめ（いつもは九人）。雨宿りに来るのは常連（コーヒー好き）・シーシャ通・作業の長居の客
  rain: night("rain", ["高架下の雨の昼", "高架下の雨の夜"], "雨宿りの常連が来る。六人ほど", 240,
    [3, 9, 53, 95, 138],
    ["coffee_lover", "remote", "critic", "night_pair", "coffee_lover"]),
  keen_day: night("keen_day", "常連の集まる日", "香りへのこだわりが強い常連が多い", 240,
    [3, 8, 12, 49, 87, 124, 162],
    ["coffee_lover", "critic", "after_work", "coffee_lover", "remote", "critic", "night_pair"]),
  full: night("full", "満席のmukai", "高架下に客足が絶えない", 240,
    [3, 9, 14, 19, 24, 65, 99, 133, 165],
    ["after_work", "critic", "night_pair", "coffee_lover", "office", "after_work", "critic", "remote", "night_pair"]),
});

// mukai のレア来店（第3章・第5章）。大会・審査に触れない言葉だけを使う。
// エミルは東京滞在中の一度きりの出会いのため出さず、ムカイさんは店主なので来店客にしない。
export const MUKAI_VISITORS = Object.freeze(Object.fromEntries([
  visitor("ayatori", "洞吹", [3, 5], "normal", "keen", 1,
    { wish: "deep", quote: "やあ、はじめくん。落ち着ける一台、お願いできる？" },
    { wish: "fruit", quote: "もう一台だけ。次は果物が立つやつを頼むよ" }, {
      best: "ふうん…香りの立ち方、思ったより素直だね", good: "落ち着く香りだ。もう少し深くてもいいかな", off: "おや、今日の気配とは少し違う香りだね",
      fav: "おや、アールグレイだ。…僕の好み、誰かに聞いた？",
      calls: {
        thin: { said: "はじめくん、少し煙が細くなってきたみたいだよ", good: "うん、輪郭が戻ってきた。ありがとう" },
        harsh: { said: "ちょっと熱が走りすぎてるかな。少し緩めてくれる？", good: "そうそう、そのくらいの余韻がいいんだ" },
        thirsty: { said: "お水を一杯もらえるかな。口を洗っておきたいんだ", good: "助かるよ。気が利くね" },
      },
      miss: "おっと、僕が頼んだのは別のことだよ", check: "そろそろお会計をお願いしようかな", skip: "じゃあ、続きは次の機会にしようか",
      bye: "楽しかったよ。またふらっと寄るね", byeLow: "ごちそうさま。また今度ね", mad: "忙しそうだね。今日は引き上げるよ",
    }),
  visitor("steve", "スティーブ", [3, 5], "normal", "keen", 2,
    { wish: "fruit", quote: "ヘイ、ハジメ！ フルーツの一台を頼むぜ" },
    { wish: "fruit", quote: "いい風だ、ハジメ。次も果物で頼むよ" }, {
      best: "おおっ、二口目まで軽い！ やるじゃねえかハジメ！", good: "果物の甘みはいいな。もう少し爽やかでもいいぜ", off: "ノー、ノー、俺が頼んだのは果物の風だぜ",
      fav: "マウンテンミストじゃねえか！ ハジメ、最高だぜ！",
      calls: {
        thin: { said: "ヘイ、ハジメ。煙が痩せてきたぜ、炭を見てくれ", good: "オーライ！ ばっちり立ち上がったな" },
        harsh: { said: "ノー、ノー、熱を急ぎすぎだ。炭を下ろしてくれ", good: "よし、これでライムが飛ばずに残るぜ" },
        thirsty: { said: "悪い、ハジメ。冷たい水を一杯もらえるか", good: "サンキュー！ 生き返るぜ" },
      },
      miss: "ノー、ノー、そっちじゃないぜハジメ", check: "よし、会計を頼むぜハジメ", skip: "まあいいさ、次は自店のタイマーも持ってくるよ",
      bye: "いい一台だったぜ！ また来るよハジメ！", byeLow: "ごちそうさん、ハジメ。またな", mad: "混んでるな。また空いた時に顔を出すぜ",
    }),
  visitor("volk", "ヴォルク", [3, 5], "long", "keen", 1,
    { wish: "fresh", quote: "…はじめ。刺激のある一台を、頼めるか" },
    { wish: "deep", quote: "もう一台。次は落ち着くのを頼む" }, {
      best: "…抜ける冷たさに無駄がない。良い精度だ", good: "悪くない。だが、刺激の立ち上がりが甘い", off: "…注文と系統がずれているな",
      refill: Object.freeze({ best: "…落ち着く香りだ。良い精度だ", good: "悪くない。だが、香りの立ち上がりが甘い" }),
      fav: "…ブラストミントか。出たばかりの葉を、よく置いている",
      calls: {
        thin: { said: "温度が落ちた。煙量が足りない、炭を見てくれ", good: "…戻ったな。良い手際だ" },
        harsh: { said: "熱が上がりすぎている。少し下げてくれ", good: "うむ。喉への当たりが収まった" },
        thirsty: { said: "水を頼めるか。舌を整えたい", good: "感謝する" },
      },
      miss: "…違う。頼んだ手はそれではない", check: "会計を頼む", skip: "構わない。ここで締めてくれ",
      bye: "良い時間だった。また寄らせてもらう", byeLow: "では、失礼する", mad: "手が回っていないな。出直そう",
    }),
  visitor("yoru", "針間ヨル", [3, 5], "long", "plain", 2,
    { wish: "deep", quote: "おつかれ、はじめくん。まったりできるの、いける？" },
    { wish: "fruit", quote: "もう一曲いこうか。次は果物っぽいのでお願い" }, {
      best: "いいね、あたし好みのつなぎ方。落ち着くよ", good: "いい香りだね。もう少しゆったりしてもいいかな", off: "んー、今日のフロアとはちょっと違うかな",
      fav: "あ、フルーツティーだ。あたしの好きなやつ、覚えてた？",
      calls: {
        thin: { said: "はじめくん、ちょっと音が細いかも。炭、足せる？", good: "うん、厚みが戻った。いいタイミング" },
        harsh: { said: "少し熱が前に出すぎてるかな。炭、逃がして", good: "そう、そのくらいがちょうど気持ちいい" },
        thirsty: { said: "お水もらっていい？ ちょっと喉が渇いた", good: "ありがと、はじめくん。助かるよ" },
      },
      miss: "あはは、あたしが頼んだのは別の方だよ", check: "ごちそうさま、お会計お願いできる？", skip: "いいよいいよ、また次の夜にしよう",
      bye: "気持ちよかったよ。店の方もまた遊びに来てね", byeLow: "今日はこのへんで。またね", mad: "フロアが回ってないね。あたしはまた今度にするよ",
    }, { requireAffinity: false }),
].map((v) => [v.id, v])));

export const MUKAI_RANKS = Object.freeze([
  Object.freeze({ id: "S", stamp: "大入り", min: 88, line: "見事だな、はじめくん。高架下の波を一人で捌ききった" }),
  Object.freeze({ id: "A", stamp: "上々", min: 74, line: "いい動きだったぞ。常連の顔も、ちゃんと見ていたな" }),
  Object.freeze({ id: "B", stamp: "まずまず", min: 56, line: "悪くない。次は、待たせている常連の卓から先に拾え" }),
  Object.freeze({ id: "C", stamp: "ばたばた", min: 0, line: "東京の波は速いからな。まあ、慣れるまで焦るな" }),
]);

// ---- ドバイのカフェ・ランタン（第4章・第5章）のデータ ----
// 現地の常連・VIP も、気分を言うだけでフレーバーや系統は名指ししない（#5048。前は prefPool で名指しした）。

export const DUBAI_GUESTS = Object.freeze(Object.fromEntries([
  guest("traveler", "観光のお客さん", 1, "normal", "plain", "beginner", 2, ["cap"]),
  guest("souq_shopper", "市場帰りの方", 1, "short", "plain", null, 2, ["short"], { fastThirsty: true }),
  guest("local_regular", "現地の常連さん", 1, "normal", "keen", null, 2, ["hat"]),
  guest("vip", "VIPのお客さん", 1, "long", "keen", null, 3, ["glasses"], { wantRich: true, callsPerStay: 2 }),
  guest("majlis", ["昼下がりの語らい組", "夜の語らい組"], 2, "long", "keen", "talker", 3, ["bun", "long"], { wantRich: true, callsPerStay: 2 }),
  guest("pair_tour", "旅行客の二人連れ", 2, "normal", "plain", "talker", 2, ["pony", "curly"]),
  guest("business", ["商談合間の方", "仕事終わりの方"], 1, "short", "plain", null, 2, ["bob"]),
].map((g) => [g.id, g])));

export const DUBAI_NIGHTS = Object.freeze({
  // どれも240刻み（2分）まで。来店の間隔は前の0.85倍に詰め、終わりまで60刻みを切ってから来る客は外した（#5048。tonari の NIGHTS と同じ）
  first: night("first", "ドバイの初シフト", "身振りと様子で読む。まずは九人", 240,
    [3, 9, 41, 75, 109, 143, 175],
    ["traveler", "local_regular", "pair_tour", "souq_shopper", "business", "majlis", "local_regular"]),
  usual: night("usual", "砂漠の街の昼と夜", "日が落ちてから一気ににぎわう。九人ほど", 240,
    [3, 9, 39, 73, 111, 150, 173],
    ["business", "local_regular", "pair_tour", "souq_shopper", "vip", "majlis", "local_regular"]),
  heat_day: night("heat_day", "日差しの強い日", "市場帰りで喉が渇いた客が多い", 240,
    [3, 8, 12, 44, 78, 114, 148],
    ["souq_shopper", "traveler", "pair_tour", "souq_shopper", "local_regular", "pair_tour", "souq_shopper"]),
  festival: night("festival", "にぎやかな夜", "観光と常連が重なって卓が回る", 240,
    [3, 7, 10, 39, 70, 100, 131, 162],
    ["pair_tour", "local_regular", "souq_shopper", "majlis", "business", "pair_tour", "vip", "local_regular"]),
  majlis: night("majlis", "常連とVIPの日", "じっくり吸うこだわりの客が続く", 240,
    [3, 9, 14, 49, 87, 124, 162],
    ["local_regular", "vip", "majlis", "local_regular", "vip", "majlis", "business"]),
  full: night("full", "満席のグランドナイト", "どの卓も空く間がない。最大のヤマ場", 240,
    [3, 10, 17, 24, 31, 66, 97, 128, 158],
    ["majlis", "vip", "pair_tour", "local_regular", "souq_shopper", "majlis", "vip", "local_regular", "pair_tour"]),
});

// ドバイのレア来店。太陽・王煙楼・シェイクは第4章の大会・正体秘匿を守り、第5章から。
export const DUBAI_VISITORS = Object.freeze(Object.fromEntries([
  visitor("naru", "なる", [4], "normal", "keen", 1,
    { wish: "sweet", quote: "おい、はじめ。こっちでも甘いの、頼めるか" },
    { wish: "sweet", quote: "もう一台付き合えよ。次も甘い菓子みたいなので頼む" }, {
      best: "…やるな。この街の乾いた空気でも、甘さが逃げない", good: "悪くない甘さだ。この街なら、もっと甘くてもいいな", off: "おいおい、甘い菓子系を頼んだだろ",
      fav: "バニラか。…この街で吸うと、地元を思い出すな",
      calls: {
        thin: { said: "はじめ、煙が軽くなってきた。炭を見てくれ", good: "よし、しっかり甘さが戻ったな" },
        harsh: { said: "ちょっと焼きすぎだ。熱を逃がしてくれ", good: "うん、焦げが引いて吸いやすくなった" },
        thirsty: { said: "悪い、この街は乾くな。水をもらえるか", good: "助かる。気が利くじゃないか" },
      },
      miss: "違う違う、頼んだのはそっちじゃない", check: "よし、会計を頼むよはじめ", skip: "まあいい、宿に戻るよ。会計な",
      bye: "いい息抜きになった。また宿でな", byeLow: "ごちそうさん。無理しすぎるなよ", mad: "すごい混みようだな。また出直すわ",
    }),
  visitor("noor", "ヌール", [4, 5], "normal", "plain", 2,
    { wish: "fruit", quote: "ハジメ、ここで働いてるの？ 果物っぽいのを一台お願い！" },
    { wish: "fruit", quote: "もう少し涼んでいくね。次も果物の香りがいいな" }, {
      best: "わあ、おいしい！ お父さんの店とはまた違う軽さだね", good: "これもいい香り！ ありがとう、ハジメ", off: "あれ、今日はちょっと違う気分だったな",
      fav: "グアバだ！ ハジメ、私の好きなの、知ってたの？",
      calls: {
        thin: { said: "ハジメ、煙が少し少なくなってきたみたい", good: "うん、またしっかり出てきた！ 早いね" },
        harsh: { said: "ちょっと喉に熱いかな。炭、下げてもらえる？", good: "ありがと、これならゆっくり吸えるよ" },
        thirsty: { said: "お水を一杯もらえる？ 外を歩いて喉が渇いちゃって", good: "ありがとうハジメ！ ちょうど欲しかったの" },
      },
      miss: "あれ？ 私、別のことをお願いしたはずだよ", check: "ハジメ、お会計お願いね", skip: "ううん、大丈夫。今日はここまでにするね",
      bye: "楽しかった！ また砂丘の方にも遊びに来てね", byeLow: "ごちそうさま、ハジメ。お疲れさま", mad: "すごく忙しそうだね。また今度ゆっくり来るよ",
    }),
  visitor("da_silva", "太陽", [5], "normal", "keen", 2,
    { wish: "fruit", quote: "オラ、ハジメ！ 果物で明るくいこうぜ！" },
    { wish: "fruit", quote: "まだまだこれからだ！ 次も南国っぽい果物を頼むぜ" }, {
      best: "ハハッ、最高だ！ 南国の風が吹き抜けるみたいだな！", good: "いい果実だ！ もっと陽気でもいいぜ！", off: "おっと、もう少し陽気な果物が欲しかったな",
      fav: "パッションフルーツだ！ ハジメ、俺の大好物だぜ！",
      calls: {
        thin: { said: "ヘイ、ハジメ、煙の勢いが落ちてきたぞ！ 炭を見てくれ", good: "オッケー、また祭りの煙になったぜ！" },
        harsh: { said: "おっと、ちょっと熱が強いな！ 風を通してくれるか", good: "よし、これで笑顔のまま吸えるぜ！" },
        thirsty: { said: "冷たい水を一杯くれ！ 喋りすぎちまったな", good: "サンキュー！ いい仕事だぜ、ハジメ！" },
      },
      miss: "ハハッ、そっちじゃないぜ、相棒", check: "よし、会計を頼むぜ！", skip: "いいさ、続きはまたFESTAでな！",
      bye: "最高の一杯だったぜ！ また遊びに来るからな！", byeLow: "サンキューな、はじめ。また会おうぜ", mad: "おお、大盛況だな！ また空いてる時に来るぜ！",
    }),
  visitor("master_hookah", "王煙楼", [5], "long", "keen", 2,
    { wish: "deep", quote: "…君が立つのか。心の静まる一台を、頼もう" },
    { wish: "deep", quote: "もう一服いただく。次も落ち着く香りを" }, {
      best: "…うむ。息が澄んでいて、雑味がない", good: "静かな一台だ。もう一段、深くてもよいな", off: "…今の客が求めた香りを、もう一度確かめなさい",
      fav: "…ライチか。私の好む香りを、よく選んだ",
      calls: {
        thin: { said: "呼吸に対して煙が細い。炭を足しなさい", good: "…よい。息と煙が揃った" },
        harsh: { said: "少し火が勝ちすぎている。熱を引きなさい", good: "うむ。角が取れて穏やかになった" },
        thirsty: { said: "白湯か水を一杯、いただけるかな", good: "かたじけない。よく見ているな" },
      },
      miss: "…急がず、客の求めを見極めなさい", check: "勘定を頼もう", skip: "十分だ。勘定にしてくれ",
      bye: "よい手際を見せてもらった。また寄ろう", byeLow: "ごちそうさま。精進しなさい", mad: "卓が追いついておらんな。また日に改めよう",
    }),
  visitor("sheikh", "シェイク", [5], "long", "keen", 2,
    { wish: "fresh", quote: "…いい店だな、ハジメ。すっきりする一台を、頼めるか" },
    { wish: "fruit", quote: "もう少し話していこう。次は果物の一台を" }, {
      best: "…実にいい。香りが丸く開いて、余韻まで静かだ", good: "整った一台だ。もう少し冴えた香りでもよかったかな", off: "…今日は少し違う風が欲しかったな",
      fav: "…グレープか。実は、いちばん好きな香りでね",
      calls: {
        thin: { said: "少し煙が細くなってきた。炭を整えてくれるか", good: "…見事だ。香りがまっすぐ戻った" },
        harsh: { said: "熱が少し強いようだ。炭を一つ引いてくれ", good: "ありがとう。穏やかな甘みになった" },
        thirsty: { said: "水を一つもらえるかな", good: "助かるよ。心遣いに感謝する" },
      },
      miss: "…落ち着いていい。私が頼んだのは別のことだ", check: "お会計を頼もうか", skip: "構わないよ。十分にくつろげた",
      bye: "いい時間をもらった。また顔を見せに来るよ", byeLow: "ありがとう、ハジメ。また会おう", mad: "盛況なようだね。また静かな折に寄らせてもらうよ",
    }),
].map((v) => [v.id, v])));

// ドバイの同行恋人（overseasCompanion.companion）が tonari の VISITORS に無い場合の専用定義。
// tonari の VISITORS（tsumugi・minto・ageha・samechan）と合わせて、同行可能な7名全員が来店できる。
export const COMPANION_VISITORS = Object.freeze(Object.fromEntries([
  visitor("mashiro", "ましろ", [4], "long", "keen", 1,
    { wish: "deep", quote: "…はじめくん。落ち着くの、一台お願いできるかなぁ" },
    { wish: "sweet", quote: "…もう少しここにいるね。次は甘い香りで" }, {
      best: "…ふわぁ、落ち着くねぇ。はじめくんの一台、好きだよ", good: "これもやさしいねぇ。もうちょっと眠たくなるのがいいな", off: "…あれぇ、今日はまったりの気分だったんだけどな",
      fav: "…あ、ブラックティーだ。僕のいちばん好きなやつだよぉ",
      calls: {
        thin: { said: "…はじめくん、煙が少し眠たくなっちゃったかも", good: "…うん、ちゃんと起きてきたよ。ありがと" },
        harsh: { said: "…ちょっと熱いかなぁ。炭、少し逃がしてくれる？", good: "…あ、やわらかくなった。これなら吸えるよ" },
        thirsty: { said: "…お水、一杯もらってもいいかなぁ", good: "…ありがと、はじめくん" },
      },
      miss: "…えっとね、僕がお願いしたのは違う方だよぉ", check: "…そろそろお会計にするね", skip: "…うん、またあとで宿で話そっか",
      bye: "…おつかれさま、はじめくん。あとで待ってるね", byeLow: "…無理しないでね、はじめくん", mad: "…すごく混んでるね。外で少し待ってるよ",
    }),
  visitor("hiyori", "ひより", [4], "normal", "plain", 2,
    { wish: "fruit", quote: "…はじめくん。果物の香りを、一台いただける？" },
    { wish: "deep", quote: "…もう少しだけ。次は落ち着く香りにしようかな" }, {
      best: "…ふふ、甘い果物の香り。なんだかほっとするね", good: "これも素敵だね。…もう少し甘くてもいいかな", off: "…あら、今日は少し違う風だったかな",
      refill: Object.freeze({ best: "…ふふ、落ち着く香り。なんだかほっとするね" }),
      fav: "…あ、ピーチ。私の好きな香り、覚えててくれたの？",
      calls: {
        thin: { said: "…煙が、消えかけの夢みたいに細くなっちゃった", good: "…よかった、ちゃんと戻ったね" },
        harsh: { said: "…少し喉に強いかも。熱を和らげてもらえる？", good: "…うん、これならずっと吸っていられるよ" },
        thirsty: { said: "…お水を一杯、いただいてもいいかしら", good: "…ありがとう、はじめくん。助かっちゃった" },
      },
      miss: "…うふふ、はじめくん、そっちじゃないみたい", check: "…そろそろお会計をお願いね", skip: "…いいのよ、今日はここまでにしておくね",
      bye: "…頑張ってる姿、見られてよかった。またあとでね", byeLow: "…お疲れさま、はじめくん", mad: "…忙しそうね。私は先に宿へ戻ってるね",
    }),
  visitor("rio", "凛想", [4], "long", "keen", 1,
    { wish: "deep", quote: "お疲れ、モルモットくん。落ち着ける一台、お願い" },
    { wish: "deep", quote: "もう一台だけ。次もゆったりできるのでね" }, {
      best: "…香りの立ち方、きれいね。よく仕上げた", good: "悪くないね。もう一段、静かでもよかったかも", off: "…注文とは別の系統が出たみたいね",
      fav: "…ブルーベリー。結局、これに帰ってくるのよね",
      calls: {
        thin: { said: "煙、少し落ちてきたね。炭を見てくれる？", good: "戻ったね。手際いいじゃない" },
        harsh: { said: "少し熱が勝ってる。炭を引いて", good: "うん、香りが整った" },
        thirsty: { said: "お水、一杯もらえる？", good: "ありがと。よく気が回るね" },
      },
      miss: "…落ち着いて。私が頼んだのは別のことよ", check: "お会計、お願い", skip: "いいよ。ここまでにしよう",
      bye: "いい接客だったよ。仕事が終わったら教えてね", byeLow: "お疲れさま。無理は禁物よ", mad: "ずいぶん混んでるね。またあとにする",
    }),
].map((v) => [v.id, v])));

const mashiroOffDuty = COMPANION_VISITORS.mashiro;
const MASHIRO_MUKAI_VISITOR = freezeObj({
  ...mashiroOffDuty,
  chapters: Object.freeze([5]),
  order: freezeObj({ ...mashiroOffDuty.order, quote: "…今日はお休みだから、僕も一台お願いしていい？ まったりできるので" }),
  lines: freezeObj({ ...mashiroOffDuty.lines, skip: "…うん、今日はここまで。今度また来るね" }),
});

export const DUBAI_RANKS = Object.freeze([
  Object.freeze({ id: "S", stamp: "大入り", min: 90, line: "見事だ。言葉の壁を越えて、すべての卓を満足させたな" }),
  Object.freeze({ id: "A", stamp: "上々", min: 76, line: "上々の営業だ。忙しい夜でも落ち着いて回せていた" }),
  Object.freeze({ id: "B", stamp: "まずまず", min: 58, line: "悪くない。次はVIPの卓と、待たせている客から先に拾うんだ" }),
  Object.freeze({ id: "C", stamp: "ばたばた", min: 0, line: "この街の夜は速い。だが、まずは一晩やり切ったな" }),
]);

// ---- 店舗の一覧（1か所に集約） ----
export const FLOOR_VENUES = Object.freeze({
  tonari: freezeObj({
    id: "tonari",
    name: "tonari",
    subtitle: "tonari・ワンオペ営業", staffSubtitle: "tonari・フロア営業",
    progressFlag: "_tonari_floor",
    stage: "classic",
    bgm: "tonari",
    bg: freezeObj({ day: "res://assets/backgrounds/bg_tonari_inside.png", night: "res://assets/backgrounds/bg_tonari_inside.png" }),
    boss: freezeObj({ id: "sumi", name: "スミ" }),
    currency: "jpy",
    duskLog: "外が暗くなってきた。夜の客が入りはじめる",
    entry: freezeObj({
      slots: 2, stamina: 40, noonOnly: true, dusk: true,
      basePay: null, commissionPercent: FLOOR_COMMISSION_PERCENT, calledBonus: 5000,
    }),
    price: PRICE,
    rules: TONARI_RULES,
    chapterRules: TONARI_EARLY_RULES, // 序盤（第1・2章）だけゆるめる（#5048）。営業中は floorVenueRules で重ねて読む
    introHints: freezeObj([
      ["order", "客の気分と同じ印のミックスを出す"],
      ["shuffle", "合うのが無ければリロード（{shuffle}かかる）"],
      ["add", "炭が減ったら、頼まれる前に調整へ"],
      ["lamp", "フィーバーはもう一度押すと終了。残りは次に使える"],
    ]),
    guests: GUESTS,
    nights: NIGHTS,
    nightPool: freezeObj({
      first: "first", second: "usual", rain: "rain",
      early: freezeObj(["friday", "newcomers", "usual"]),
      late: freezeObj(["friday", "newcomers", "usual", "full"]),
      lateAt: 5,
    }),
    visitors: VISITORS,
    companionVisitors: null,
    ranks: RANKS,
    serveLines: SERVE_LINES,
    sendLines: SEND_LINES,
    // 雑談（TFL68〜70）: どの店でも通る味の話＋その店の客の話。visitorChats＝本編の人物がレアで来た時だけの話（floor-chats.js）
    chats: freezeObj([...CHAT_COMMON, ...CHAT_TONARI]),
    visitorChats: VISITOR_CHATS.tonari,
  }),

  mukai: freezeObj({
    id: "mukai",
    name: "mukai",
    subtitle: "mukai・ワンオペ営業",
    progressFlag: "_mukai_floor",
    stage: "classic", // 暫定で tonari と同じ配置。後から mukai 専用の舞台を追加すれば差し替えられる
    bgm: "bgm_map", // mukai の店番だけで流す Chill lofi inspired
    bg: freezeObj({ day: "bg_mukai_shop", night: "bg_mukai_shop" }),
    boss: freezeObj({ id: "mukai_master", name: "ムカイ" }),
    currency: "jpy",
    duskLog: "高架下に夜の灯りが点いてきた。仕事帰りの客が入りはじめる",
    entry: freezeObj({
      slots: 1, stamina: 14, noonOnly: false, dusk: false,
      basePay: Object.freeze([8000, 10000, 12000, 14000, 16000]), commissionPercent: FLOOR_COMMISSION_PERCENT, calledBonus: 5000,
    }),
    price: PRICE, // 暫定で共通単価（後で店舗別に上書き可能）
    rules: freezeObj({
      ...TONARI_RULES,
      tableCount: 5, // 暫定で5卓（stage: "classic" に合わせる）
      order: 18,
      orderFirst: 25,
      call: 22,
      callCap: 2,
      callGap: 16,
      coal: 34,
      coalPerLast: 4,
      tendFrom: 0.35,
      drink: 47,
      mixPreference: freezeObj({
        sizes: freezeObj([3]), mood: 8, hint: "東京では3種ミックスが好評",
      }),
      billGrace: 17,
      sightAt: 1, // 2回目から客の様子を読んで応える
      mood: freezeObj({
        ...TONARI_RULES.mood,
        careLate: -12, tendMiss: -9, billDecay: 0.55, wait: 12, decay: 0.085,
      }),
      keenCut: freezeObj({ best: 0, good: 8, fair: 7, none: 6 }),
    }),
    introHints: freezeObj([
      ["order", "こだわりの常連は、◎でないと満足しにくい"],
      ["shuffle", "合うのが無ければリロード（{shuffle}かかる）"],
      ["add", "都心の波は速い。炭の調整は早めに回る"],
      ["lamp", "ゲージが溜まったらフィーバーで一気に立て直す"],
    ]),
    guests: MUKAI_GUESTS,
    nights: MUKAI_NIGHTS,
    nightPool: freezeObj({
      first: "first", second: "usual", rain: "rain",
      early: freezeObj(["rush", "keen_day", "usual"]),
      late: freezeObj(["rush", "keen_day", "usual", "full"]),
      lateAt: 4,
    }),
    // ましろは自分の店にも、勤務ではなく休日の客として来る（#4992）。
    visitors: freezeObj({ ...MUKAI_VISITORS, mashiro: MASHIRO_MUKAI_VISITOR }),
    companionVisitors: null,
    ranks: MUKAI_RANKS,
    serveLines: SERVE_LINES,
    sendLines: SEND_LINES,
    chats: freezeObj([...CHAT_COMMON, ...CHAT_MUKAI]),
    visitorChats: VISITOR_CHATS.mukai,
  }),

  dubai: freezeObj({
    id: "dubai",
    name: "カフェ・ランタン",
    subtitle: "ドバイ・カフェ・ランタン営業",
    progressFlag: "_dubai_floor",
    stage: "classic", // 暫定で tonari と同じ配置。後からドバイ専用の舞台を追加すれば差し替えられる
    bgm: "bgm_dubai",
    bg: freezeObj({ day: "bg_dubai_cafe_day", night: "bg_dubai_cafe_day" }),
    boss: freezeObj({ id: null, name: "支配人" }),
    currency: "aed",
    duskLog: "砂漠の空が暮れてきた。夜の語らいの客が次々に入ってくる",
    entry: freezeObj({
      slots: 2, stamina: 40, noonOnly: true, dusk: true,
      basePay: null, commissionPercent: FLOOR_COMMISSION_PERCENT, calledBonus: 0,
    }),
    price: PRICE, // 暫定で共通単価（後で店舗別に上書き可能）
    rules: freezeObj({
      ...TONARI_RULES,
      tableCount: 5, // 暫定で5卓（stage: "classic" に合わせる）
      slots: 3, // 同時仕込み枠3台で、高い回転に対応する
      order: 16,
      orderFirst: 23,
      call: 20,
      callCap: 3,
      callGap: 14,
      coal: 30,
      coalPerLast: 4,
      tendFrom: 0.30,
      drink: 43,
      billGrace: 15,
      sightAt: 0, // 言葉の壁があるため、初回から身振り・様子を読んで応える
      mood: freezeObj({
        ...TONARI_RULES.mood,
        careLate: -14, tendMiss: -11, billDecay: 0.70, wait: 14, decay: 0.10,
      }),
      richWantBonus: 6, // VIP・語らい組に3種ミックスが合うと大きく加点
      richSingleCut: 8, // VIP・語らい組に単品を出すと減点
      mixPreference: freezeObj({
        sizes: freezeObj([1, 2]), mood: 8, hint: "現地の常連は1〜2種、VIP・語らい組は3種",
        guests: freezeObj(["local_regular", "souq_shopper", "noor", "sheikh"]),
      }),
      keenCut: freezeObj({ best: 0, good: 10, fair: 9, none: 8 }),
    }),
    introHints: freezeObj([
      ["order", "言葉の壁がある。客の様子と印を見て応える"],
      ["cook", "ここは同時に3台まで仕込める。VIPには3種ミックスが効く"],
      ["shuffle", "合うのが無ければリロード（{shuffle}かかる）"],
      ["add", "乾いた空気で炭と喉が早い。早めの調整と給水が鍵"],
    ]),
    guests: DUBAI_GUESTS,
    nights: DUBAI_NIGHTS,
    nightPool: freezeObj({
      first: "first", second: "usual", rain: null,
      early: freezeObj(["heat_day", "festival", "majlis", "usual"]),
      late: freezeObj(["heat_day", "festival", "majlis", "usual", "full"]),
      lateAt: 4,
    }),
    visitors: DUBAI_VISITORS,
    companionVisitors: freezeObj({
      ...Object.fromEntries(["tsumugi", "minto", "ageha", "samechan"].map(id => [id, freezeObj({ ...VISITORS[id], chapters: Object.freeze([4]) })])),
      ...COMPANION_VISITORS,
    }),
    ranks: DUBAI_RANKS,
    serveLines: SERVE_LINES,
    sendLines: SEND_LINES,
    chats: freezeObj([...CHAT_COMMON, ...CHAT_DUBAI]),
    visitorChats: VISITOR_CHATS.dubai,
  }),
});

export const FLOOR_VENUE_IDS = Object.freeze(Object.keys(FLOOR_VENUES));

/**
 * 店舗定義を返す。ID 文字列でも、検査・拡張用のカスタム店舗オブジェクト（tonari を土台に上書き）でも受けられる。
 */
export function floorVenue(venueOrId = "tonari") {
  if (!venueOrId) return FLOOR_VENUES.tonari;
  if (typeof venueOrId === "string") return FLOOR_VENUES[venueOrId] || FLOOR_VENUES.tonari;
  const base = FLOOR_VENUES[venueOrId.id] || FLOOR_VENUES.tonari;
  return {
    ...base,
    ...venueOrId,
    entry: { ...base.entry, ...(venueOrId.entry || {}) },
    price: { ...base.price, ...(venueOrId.price || {}) },
    rules: layerRules(base.rules, venueOrId.rules || {}),
  };
}

const chapterRulesCache = new Map();
/**
 * その章の営業で使う規則。店の規則に、序盤のゆるめ（chapterRules。tonari の第1・2章）を重ねる。
 * カスタム店舗（検査・縦画面の差し替え）は、もとの店の規則 → 章のゆるめ → 差し替えの規則の順に重ねる（差し替えが勝つ）。
 */
export function floorVenueRules(venueOrId = "tonari", chapter = 1) {
  if (venueOrId && typeof venueOrId === "object") {
    const base = FLOOR_VENUES[venueOrId.id] || FLOOR_VENUES.tonari;
    const early = (Object.hasOwn(venueOrId, "chapterRules") ? venueOrId.chapterRules : base.chapterRules)?.[chapter];
    return layerRules(layerRules(base.rules, early), venueOrId.rules || {});
  }
  const v = floorVenue(venueOrId);
  const early = v.chapterRules?.[chapter];
  if (!early) return v.rules;
  const key = `${v.id}:${chapter}`;
  if (!chapterRulesCache.has(key)) chapterRulesCache.set(key, Object.freeze(layerRules(v.rules, early)));
  return chapterRulesCache.get(key);
}

/** 店舗・章ごとの基本給（指定のない店舗は2コマ勤務の基本給を使う）。 */
export function floorVenueBasePay(venueOrId = "tonari", chapter = 1) {
  const v = floorVenue(venueOrId);
  const custom = v.entry?.basePay;
  if (typeof custom === "number") return custom;
  if (Array.isArray(custom) && custom.length) return custom[Math.min(Math.max(1, chapter), custom.length) - 1] ?? custom[0];
  return floorShiftBasePay(chapter);
}

/** 店舗の歩合の率（%）。bonus＝スキル「売り上手」（K28。SBD157）で足すポイント。 */
export function floorVenueCommissionPercent(venueOrId = "tonari", bonus = 0) {
  const v = floorVenue(venueOrId);
  return (v.entry?.commissionPercent ?? FLOOR_COMMISSION_PERCENT) + Math.max(0, Number(bonus) || 0);
}

/** 店舗・章ごとの日当計算（基本給＋売上の歩合10%＋手当）。bonus＝歩合に足すポイント（売り上手）。 */
export function floorVenueShiftPay(venueOrId = "tonari", chapter = 1, sales = 0, allowances = 0, bonus = 0) {
  const v = floorVenue(venueOrId);
  const pct = v.entry?.commissionPercent ?? FLOOR_COMMISSION_PERCENT;
  if (v.entry?.basePay == null && pct === FLOOR_COMMISSION_PERCENT) return floorShiftPay(chapter, sales, allowances, bonus);
  const base = floorVenueBasePay(v, chapter);
  const commission = Math.floor(sales * floorVenueCommissionPercent(v, bonus) / 100);
  return { base, commission, allowances, total: base + commission + allowances };
}

/** メニュー・説明用の日当表記（「基本給12,000円＋売上の10%」）。bonus＝歩合に足すポイント（売り上手）。 */
export function floorVenuePayText(venueOrId = "tonari", chapter = 1, bonus = 0) {
  const v = floorVenue(venueOrId);
  return `基本給${floorVenueBasePay(v, chapter).toLocaleString("ja-JP")}円＋売上の${floorVenueCommissionPercent(v, bonus)}%`;
}

/** 店舗ごとの来店者定義を引く（ドバイの同行恋人を含む）。 */
export function resolveVenueVisitor(venueOrId, visitorId) {
  if (!visitorId) return null;
  const v = floorVenue(venueOrId);
  return v.visitors?.[visitorId] || v.companionVisitors?.[visitorId] || null;
}

/** 店舗ごとの進み具合（回した回数・最高評価・店のファン合計・売上自己ベスト）を読む。 */
export function floorVenueProgress(state, venueOrId = "tonari") {
  const v = floorVenue(venueOrId);
  const saved = state?.flags?.[v.progressFlag];
  return {
    nights: Number.isInteger(saved?.nights) && saved.nights > 0 ? saved.nights : 0,
    best: saved?.best || null,
    fans: Number.isInteger(saved?.fans) && saved.fans > 0 ? saved.fans : 0,
    top: Number.isInteger(saved?.top) && saved.top > 0 ? saved.top : 0,
  };
}

/** 店舗ごとの進み具合を更新する（中断・フォールバックでは呼ばない）。 */
export function recordFloorVenueProgress(state, venueOrId, result) {
  if (!state?.flags || !result || result.fallback) return null;
  const v = floorVenue(venueOrId);
  const progress = floorVenueProgress(state, v);
  const best = FLOOR_RANK_ORDER.indexOf(result.rank) > FLOOR_RANK_ORDER.indexOf(progress.best) ? result.rank : progress.best;
  const next = {
    nights: progress.nights + 1,
    best,
    fans: Math.max(0, progress.fans + (Number.isInteger(result.fans) ? result.fans : 0)),
    top: Math.max(progress.top, Number.isInteger(result.sales) ? result.sales : 0),
  };
  state.flags[v.progressFlag] = next;
  return next;
}

/** 店舗ごとの名あり客を抽選する。本編の解禁はトナリと共通。 */
export function floorVenueVisitor(owner, venueOrId, seed, nights, bonus = 0, options = {}) {
  const v = floorVenue(venueOrId);
  return drawNamedGuest(owner, seed, nights, v.visitors, bonus, { ...options, companionVisitors: v.companionVisitors });
}
