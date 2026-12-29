// 水煙VS。進行とプレイ時間は本編の state と切り離す。対戦中は挑戦先だけを残し、制作の途中経過は残さない。
import { craftRankProgress } from "../craft/rank-hud.js";
import { visitorOf } from "./guests.js";
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { DRAW_MAX, WEIGHTS, judgeWeights, drawPoints } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";
import { FLAVORS as SHELF } from "../daily/floor-flavors.js";

export const MIX_LIMIT = 6;
export const FLAVORS = {
  blueberry: "ブルーベリー", lemon: "レモン", peach: "ピーチ",
  cola: "コーラ", rose: "ローズ", chocolate: "チョコレート",
  lavender: "ラベンダー", mountain_mist: "マウンテンミスト",
  vanilla: "バニラ", white_gummy_bear: "しろくまグミ（パイナップル）", double_apple: "ダブルアップル", mint: "ミント",
  midsummer: "ミッドサマー", blue_guava: "ブルーグァバ", final_free: "ファイナルフリー",
};
// 小さな棚や顔札には商品名だけを出し、報酬やカードでは味も明記する。
export const shortFlavor = id => FLAVORS[id].split("（")[0];
// 葉の味（core/flavor-genres.js の四つ）。配合の棚に出る印と同じで、印が二つの葉は半分ずつに数える。
export const LEAF_TASTES = Object.fromEntries(Object.keys(FLAVORS).map(id => {
  const { family, also } = SHELF[id];
  return [id, [family, ...also]];
}));
const STARTERS = ["blueberry", "lemon", "peach", "cola", "rose", "chocolate", "lavender", "mountain_mist"];
export const ONE_PAN = ["midsummer", "blue_guava", "final_free"];
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff"];
const guests = MOB_ART.tonari;

// 四店の審査員は三人とも、その店の常連（2026-12-25 オーナー）。名前のない客なので「常連A・B・C」と呼び、その人らしいひとこと（alias）を添える。
// 店主の味方はいない。技術・吸い感・味の比重は人ごとに違う。taste に無い味は「ふつう」。
// どの店も、同じ味が好きな二人（A・C）と、別の味が大好きな一人（B）。その味は店ごとに違い、前の店で勝った配合は次の店では通らない。
// 二人に合わせれば勝てて、三人とも合わせられれば完全勝利。審査員データを見て、葉を選び直してもらう。
// flavor は隠しステータスの好物。審査員データには出さず、comment と会話（script.js）で匂わせるだけにする。
//   味の名前は言わない。身近な物からすぐ味が浮かぶ、やさしいなぞなぞにする（「スーッとしたい」では答えそのもの、「心が落ち着く」では難しすぎた）。
//   A・C は初めから持っている葉、B はよその店主からもらう葉。左上から順に回ると、もらった葉が次の店の B に刺さる。
// treat＝好物で入れた票、hit＝好きな味で入れた票、win＝味は違っても入れた票、spoiled＝苦手な味で落とした票のひとこと。
// visitor はその回に店へ来ている本編の人物。会話に出るだけで、審査はしない。
function shop({ judges, role = "店主", ...rival }, clears) {
  return {
    ...rival, who: rival.shop + "の" + role, visitor: visitorOf(rival.id, clears),
    judges: judges.map(({ person, ...guest }, i) => {
      const code = "常連" + "ABC"[i];
      return { ...person, ...guest, code, name: `${code}（${guest.alias}）`, color: COLORS[i] };
    }),
  };
}

// title は登場演出の二つ名。本編の登場紹介（characters.json の intro_cutin）と同じ呼び名を使う。
const shops = [
  {
    id: "naru", name: "なる", title: "お菓子系の理論派店主", shop: "KEMURIYA", bg: "kemurikusa", reward: "vanilla",
    judges: [
      { person: guests["friends-b"][0], alias: "最前列", flavor: "chocolate", comment: "バレンタインの売り場も 最前列に並ぶよ ……自分用に",
        weights: WEIGHTS.taste, offset: .25, feel: "重い", taste: { sweet: "大好き", deep: "苦手" },
        treat: "チョコだ！ 二月まで 待てなかったんだよね", hit: "甘くておいしい！ 最前列にいてよかった",
        win: "好みとは違うのに また吸いたくなる", lose: "なるさんの台のほうが また並びたくなるな",
        spoiled: "落ち着きすぎて 最前列で寝るところだった" },
      { person: guests["train-b"][1], alias: "歯医者帰り", flavor: "mint", comment: "歯みがきしたあとの 口の中が好き 風が吹いてるみたいで",
        weights: WEIGHTS.tech, offset: 0, feel: "普通", taste: { fresh: "大好き" },
        treat: "ミントだ！ 口の中の風 これこれ！", hit: "口の中に 風が吹いた これは効くなあ",
        win: "思ってたのと違う でも うまい", lose: "今日は 口の中の風がやんだままだな" },
      { person: guests["train-a"][0], alias: "グラム警察", flavor: "cola", comment: "黒くてしゅわしゅわのが好きです 骨は溶けていません 異常なし",
        weights: WEIGHTS.standard, offset: -.25, feel: "重い", taste: { sweet: "大好き", fresh: "好き", fruit: "苦手" },
        treat: "コーラでしたか 骨にも仕上がりにも 異常なしです", hit: "甘さが グラムどおり出ています 異常なし",
        win: "この仕上がり 見逃せません もう一口", lose: "仕上がりは なるさんが正確でした",
        spoiled: "果汁のぶん 重さが合いません ……調べ直しです",
        swayed: "隣の人の顔を見たら もう一口ほしくなりました", draw: "いい勝負でした 一票は しまっておきます",
        hitLoss: "味は好みです でも 出来は向こうが上でした", cold: "温度が落ちていました もう少し早ければよかったです",
        leaf: "葉が先に疲れていました 出すのが遅かったですね", burnt: "これは焦げています 熱の入れすぎですね" },
    ],
  },
  {
    id: "ageha", name: "あげは", title: "バイブスの天才", shop: "MELTY PUFF", role: "店長", bg: "bg_ageha_shop", reward: "white_gummy_bear",
    judges: [
      { person: guests["walkers-a"][0], alias: "ひとり応援団", flavor: "peach", comment: "昔話の どんぶらこって流れてくるやつが大好きだ！",
        weights: WEIGHTS.draw, offset: -.25, feel: "軽い", taste: { fruit: "大好き", fresh: "苦手" },
        treat: "ピーチだ！ フレー フレー はじめくん！", hit: "フルーツだ！ この一台に エールを送るぞ！",
        win: "応援歌にはない味だ でも うまい！", lose: "今日のエールは あげはちゃんに送るぞ！",
        spoiled: "スースーする！ 声が 裏返っちゃうよ……",
        swayed: "隣があんなに喜ぶから つられて一票入れたぞ！", draw: "どっちもいいぞ！ 今日は選べない！",
        hitLoss: "好きな味だったぞ！ でも 一票はあっちだ！", cold: "冷めてしまったぞ！ 次は温かいうちにもう一台だ！",
        leaf: "香りが抜けてしまったぞ！ もう少し早く吸いたかった！", burnt: "焦げてしまったぞ！ また来てくれ！" },
      { person: guests["talkers-b"][1], alias: "ギャル友", flavor: "vanilla", comment: "コンビニのアイス 五分悩んで 結局いつもの白いやつ",
        weights: WEIGHTS.tech, offset: .25, feel: "普通", taste: { sweet: "大好き", fresh: "好き" },
        treat: "バニラだ！ 五分悩んだ答え ここにあった！", hit: "え これもうパフェじゃん！ 迷わず一票！",
        win: "迷ってたのに 気づいたら入れてた！", lose: "うーん……今日は あっちにしとく！" },
      { person: guests["friends-a"][0], alias: "充電2%", flavor: "blueberry", comment: "画面の見すぎで 目がしょぼしょぼ 目にいいやつ お願い！",
        weights: WEIGHTS.standard, offset: .25, feel: "軽い", taste: { fruit: "好き", deep: "苦手" },
        treat: "ブルーベリー！ 画面 はっきり見えてきた！", hit: "フルーツ 映える！ 充電 3%に増えた気がする！",
        win: "煙 画面からはみ出した！ 最高！", lose: "あげはちゃんの煙のほうが でっかく撮れた！",
        spoiled: "まったりしすぎて スマホが先に寝ちゃった！",
        swayed: "隣の人の顔見たら もう一口ほしくなっちゃった！", draw: "どっちも映えすぎ！ 一票はしまっとくね！",
        hitLoss: "味はめっちゃ好み！ でも 出来は向こうが上かも！", cold: "温度 落ちちゃってた！ あとちょっと早ければ！",
        leaf: "葉が先に疲れちゃってた！ 出すの遅かったね！", burnt: "これ焦げてる！ 熱 入れすぎだよ！" },
    ],
  },
  {
    id: "adam", name: "アダム", title: "ダブルアップルの伝道師", shop: "EDEN", bg: "bg_eden_shop", reward: "double_apple",
    judges: [
      { person: guests.elder[1], alias: "質問係", flavor: "rose", comment: "質問です 花屋さんの前って つい足が止まりませんか？",
        weights: WEIGHTS.taste, offset: -.25, feel: "重い", taste: { deep: "大好き", sweet: "苦手" },
        treat: "質問です このローズ おかわりできますか？",
        win: "質問がなくなりました おいしいです", lose: "質問です 総督の台 もう一台ありますか？",
        spoiled: "質問です ……これは デザートですか？",
        swayed: "隣があまりに喜ぶので つられて入れてしまいました", draw: "質問です 今日はどちらもよくて 選べないのですが",
        hitLoss: "好きな味でした でも 一票はあちらにします", cold: "冷めていました 温かいのをもう一台 いただけますか？",
        leaf: "香りが抜けていましたね もう少し早く吸いたかったです", burnt: "焦げてしまいましたね また来てください" },
      { person: guests.reader[0], alias: "読書のふり", flavor: "white_gummy_bear", comment: "酢豚に入ってる あの果物 うれしい派なんです",
        weights: WEIGHTS.tech, offset: -.25, feel: "普通", taste: { fruit: "大好き", sweet: "好き" },
        treat: "パイナップルだ！ ……読書のふり ばれました？", hit: "果物の香りだ 本を閉じて 吸っていました",
        win: "これはこれで 新しい一ページ", lose: "あれが出てくるのは 次の巻なのかな",
        draw: "うーん これは決められませんね", hitLoss: "待っていた味なんです でも 今日は向こうですね",
        cold: "うーん ぬるいですね 熱いのを待っていたのですが", leaf: "香りが どこかへ行ってしまったみたいです",
        burnt: "うーん にがいですね 焦げる前に呼んでください" },
      { person: guests["friends-a"][1], alias: "炭しか見ない", flavor: "rose", comment: "赤くなった炭って 花束に見えるよな",
        weights: WEIGHTS.tech, offset: .25, feel: "重い", taste: { deep: "大好き", fruit: "苦手" },
        treat: "ローズか 炭の花束に よく似合う",
        win: "いい炭だった ……味？ うまいよ", lose: "炭は 総督のほうが落ち着いてた",
        spoiled: "果物の香りで もう焼くことしか考えられなかった" },
    ],
  },
  {
    id: "minto", name: "みんと", title: "人気No.1キャスト", shop: "PEPPERMINT", role: "店長", bg: "peppermint", reward: "mint",
    judges: [
      { person: guests.first[0], alias: "目が合った", flavor: "lemon", comment: "すっぱいと 片目つぶっちゃうの ……今のウインク 見てた？",
        weights: WEIGHTS.draw, offset: .25, feel: "軽い", taste: { fresh: "大好き", fruit: "好き" },
        treat: "レモン 大好き！ ……今 私のために選んだ？", hit: "さっぱりしてて 好き！ ……今 目が合った？",
        win: "いつもの味じゃないのに 目が離せない", lose: "すっぱくて片目つぶったら みんとちゃんと目が合っちゃった♡",
        draw: "どっちもよくて 今日は選べないよ" },
      { person: guests.elder[0], alias: "帽子が迷子", flavor: "double_apple", comment: "白雪姫がかじったやつを 毎日二個 元気のもとだよ",
        weights: WEIGHTS.tech, offset: 0, feel: "普通", taste: { deep: "大好き", sweet: "好き" },
        treat: "ダブルアップルか 帽子より先に いいものが見つかったねえ", hit: "落ち着くねえ 帽子は 明日探そう",
        win: "落ち着きはしない だが 腕がいい", lose: "今日の二個目が まだなんだがね",
        draw: "うーん これは決められないねえ", hitLoss: "待っていた味だよ だが 今日は向こうだねえ",
        cold: "うーん ぬるいねえ 熱いのを待っていたんだがね", leaf: "香りが どこかへ行ってしまったみたいだねえ",
        burnt: "うーん にがい 焦げる前に呼んでくれよ" },
      { person: guests["students-b"][0], alias: "延長四回目", flavor: "lemon", comment: "唐揚げに 勝手にしぼる派です ……ごめんなさい",
        weights: WEIGHTS.draw, offset: -.25, feel: "軽い", taste: { fresh: "大好き", sweet: "苦手" },
        treat: "レモンですね 勝手にしぼっても 怒られませんでした", hit: "スーッとしました 五回目も いけそうです",
        win: "待ったぶんだけ おいしい 延長して正解でした", lose: "五回目は みんとちゃんの台で延長します",
        spoiled: "甘いのは さっきの延長で食べ過ぎました ……ごめんなさい",
        swayed: "隣の人の顔を見たら 私ももう一口ほしくなりました", draw: "いい勝負でした 一票は しまっておきますね",
        hitLoss: "味は好みです でも 出来は向こうが上でしょうか", cold: "温度が落ちていました もう少し早ければ……",
        leaf: "葉が先に疲れていましたね 出すのが遅かったみたいです", burnt: "これは焦げていますね 熱の入れすぎみたいです" },
    ],
  },
];

export const rivalsForRound = clears => shops.map(row => shop(row, clears));
export const RIVALS = rivalsForRound(0);

const byId = id => RIVALS.find(rival => rival.id === id);

// 博士戦の審査員は、四人の店主。甘い派と刺激派の二人ずつで、片方だけに合わせると2対2の決選になる（2026-12-25 オーナー「好みがバラバラすぎて混乱しそう」）。
// 吸い感は全員「普通」、苦手な味は無し。好物（flavor）は、自分がはじめに渡した葉。四人ぶん揃えるのが、いちばん確かな一台。
// treat・hitLoss は自分の味の名前を言うので、その葉が入った一台にだけ使う。
function owner(id, camp, weights, offset, taste, lines) {
  const rival = byId(id);
  return { id, name: rival.name, who: rival.who, idle: id, flavor: rival.reward, camp, weights, offset,
    color: COLORS[RIVALS.indexOf(rival)], feel: "普通", taste, ...lines };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", title: "シーシャ機材発明家", who: "シーシャ機材の発明家", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  reward: null, hint: "君が使ってきた道具 それ作ったの 俺だもん",
  judges: [
    owner("naru", "甘い派", WEIGHTS.tech, -.25, { sweet: "大好き" }, {
      treat: "バニラ ちゃんと生きてんな", win: "バニラなしで これかよ お前の勝ちだ", lose: "悪い 博士の数字に殴られた",
      draw: "どっちも もう一口吸いたくなる", hitLoss: "甘さは好みだ けど 博士のが一枚上だな",
      cold: "冷めたな お前 もう一台いけるだろ", leaf: "香り 飛んだな 惜しいぞ", burnt: "焦げたな 攻めたのは分かるよ",
    }),
    owner("ageha", "甘い派", WEIGHTS.taste, .25, { sweet: "大好き", fruit: "好き" }, {
      treat: "しろくまグミいた！ パインの味！", win: "いつもと違うけど 好き！", lose: "ごめん 博士のほうがズボーってした！",
      draw: "えー！ うち 両方がいい！", hitLoss: "パイン好きだけど 今日は博士！",
      cold: "ハジメっち 冷めちゃってるよー！", leaf: "あれっ 香り どこいった？", burnt: "んー 焦げてる 次も うちに吸わせて！",
    }),
    owner("minto", "刺激派", WEIGHTS.draw, -.25, { fresh: "大好き" }, {
      treat: "みんとのミント 一番前にいたよね？♡", win: "それで勝つの ずるーい♡", lose: "はじめくん 指名し忘れてない？",
      draw: "ふたりとも指名しちゃダメ？♡", hitLoss: "ミントで釣る気だったでしょ？♡",
      cold: "冷めちゃった みんと 待ちすぎた？", leaf: "香り 先に帰っちゃったね", burnt: "焦げちゃったね みんとも やるよ",
    }),
    owner("adam", "刺激派", WEIGHTS.tech, .25, { fresh: "大好き", fruit: "好き" }, {
      treat: "ダブルアップルは 裏切らん", win: "……ふむ 認めよう", lose: "ダブルアップルがあれば な",
      draw: "……一票では 足りんな", hitLoss: "ダブルアップルはいい だが 博士に一票だ",
      cold: "冷めたか 熱は 博士の勝ちだ", leaf: "……香りは待ってくれん", burnt: "焦がした数なら まだ俺が上だ",
    }),
  ],
};

const UPGRADES = [
  ["sense", "ジャストの幅が 少し広がった"],
  ["guts", "雑念に 少し当たりにくくなった"],
  ["technique", "針の動きが 少しゆっくりになった"],
  ["insight", "蒸らしの雑念が 少し減った"],
];

export const level = xp => Math.min(9, 1 + Math.floor(xp / 100));
export const levelGain = xp => UPGRADES[(level(xp) - 2) % UPGRADES.length]?.[1] ?? "";

const WIN_XP = 100, LOSS_XP = 60;

// 同じ周では各相手に一度だけ勝てる。勝利分を除けば以前の記録からも敗戦数を復元できる。
export function lossCount(progress) {
  const lossXp = progress.xp - progress.defeated.length * WIN_XP;
  return lossXp / LOSS_XP;
}

export function stats(xp) {
  const result = { sense: 20, guts: 20, technique: 20, insight: 20 };
  for (let i = 0; i < level(xp) - 1; i++) result[UPGRADES[i % UPGRADES.length][0]] += 40;
  return result;
}

// 中断した相手がまだ選べる時だけその札へ戻す。通常は相性を示さず、左上から選ぶ。
export function nextOpponent({ defeated, challenger }, rivals = RIVALS) {
  if (defeated.includes(FINAL.id)) return null;
  const open = rivals.filter(r => !defeated.includes(r.id));
  return open.find(r => r.id === challenger) ?? open[0] ?? FINAL;
}

// ストーリーの訪問順ごとの合格点。後半は蒸らしも難しくなるので、4店目の上げ幅は小さくする。
const LINES = [69, 77, 83, 85];
const FINAL_LINE = 94;
function lineFor(rival, progress) {
  if (rival.id === FINAL.id) return FINAL_LINE;
  return LINES[Math.min(LINES.length - 1, progress.defeated.length)];
}

// 蒸らしの雑念も、撃破した人数で一段ずつ激しくなる（craft/steam-patterns.js の STEAM_STAGES）。
const STEAM_STAGE = ["practice", "local", "prefectural", "national", "world"];
export const steamStage = ({ defeated }) => STEAM_STAGE[Math.min(4, defeated.length)];

// 水煙VSは調整なし。仕上がりの点で評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 93;
export const VS_FLOORS = Object.freeze([0, 50, 65, 80, 87, 90, SSS_SCORE]);
// 画面に出す小数1桁でランクを決め、「93点なのにSS」にならないようにする。
export const versusGrade = score => craftRankProgress(Math.round(score * 10) / 10, VS_FLOORS).grade;

// 審査員が見るのは三つだけ: 上手にできたか（出来の点）・吸い感・味（2026-12-25 オーナー）。どれも審査員データか作業中の画面に出ている。
// 味は、入れた割合で好き度を平均する。大好きな味が半分か、好きな味だけなら満点で、そこから離れるほど引く。
// 吸い感と味は満点からの差を技術点の単位に換算。満点で必要な技術点は全員共通で、好物のおまけは別枠。
const LIKING = { 大好き: 2, 好き: 1, ふつう: 0, 苦手: -2 };
// ストーリーでは味を外したときの減点だけを1割抑える。好物と店全体の加点はそのまま。
const STORY_TASTE_WEIGHT = .9;
const PREFERENCE_BONUS = 5; // 吸い感と味が両方満点のときの上乗せ。合格に必要な技術点は従来どおり。
const TASTE = { best: 2.5, worst: -10, slope: 10, even: .65 }; // 平均が even で差し引きゼロ
// 隠しステータスの好物が 2g から入った時の上乗せ。初めから持っている葉（starter）は、本人に少しだけ。
// ボスからもらった葉（gift）は、ほかの味がどうでも本人の味が満点になる。店の常連には強く刺さり、隣の二人もつられる（around）。
// gift は、吸い感がひとつ違っても本人が先に喜ぶ大きさにする（つられた人だけが票を入れないように）。博士戦の店主（owner）は控えめ。
const TREAT = { grams: 2, starter: 1, gift: 4.5, owner: 2, around: 1.5 };
const treated = (guest, mix) => mix[guest.flavor] >= TREAT.grams;
const isGift = guest => !STARTERS.includes(guest.flavor);
const treatOf = guest => !isGift(guest) ? TREAT.starter : guest.code ? TREAT.gift : TREAT.owner;
export const likingOf = (guest, taste) => guest.taste[taste] ?? "ふつう";
// 配合時の人気度も、投票と同じ好き度で集計する。好物や配合比、得票の予想は含めない。
export const preference = (guest, taste) => LIKING[likingOf(guest, taste)];
export const popularity = (judges, taste) => judges.reduce((sum, guest) => sum + preference(guest, taste), 0);
/** いちばん好きな味。 */
export const favoriteTaste = guest => ["大好き", "好き"].flatMap(level => Object.keys(guest.taste).filter(id => guest.taste[id] === level))[0];

/** 一台に占める四つの味の割合。 */
function tasteShare(mix) {
  const share = Object.fromEntries(Object.keys(GENRES).map(taste => [taste, 0]));
  const total = Object.values(mix).reduce((sum, grams) => sum + grams, 0);
  for (const [id, grams] of Object.entries(mix)) {
    for (const taste of LEAF_TASTES[id]) share[taste] += grams / LEAF_TASTES[id].length / total;
  }
  return share;
}

/** 一人の採点。味の割合と好物の有無も返し、票のひとことを同じ中身から選ぶ。 */
export function appraise(guest, { score, feel, resistance, mix }) {
  const share = tasteShare(mix);
  const liked = Object.keys(share).reduce((sum, taste) => sum + share[taste] * preference(guest, taste), 0);
  const treat = treated(guest, mix), gift = treat && isGift(guest);
  const w = judgeWeights(guest);
  const draw = drawPoints(guest, feel, resistance);
  const taste = gift ? TASTE.best : Math.max(TASTE.worst, Math.min(TASTE.best, TASTE.slope * (liked - TASTE.even)));
  return {
    share, treat, work: score, feel: draw, taste,
    feelLoss: (DRAW_MAX - draw) * w.draw / w.tech,
    tasteLoss: (TASTE.best - taste) * w.taste / w.tech,
    bonus: treat ? treatOf(guest) : 0,
  };
}

// 店の三人がどこでも使うひとこと。隣どうしで同じことを言わないよう、常連A・B・Cで変える。
// swayed＝隣の人の好物につられて入れた票。
const SHARED = {
  swayed: ["隣があんまり喜ぶから つられて入れちゃった", "隣のうれしそうな顔で 決まりだね", "隣の人の顔を見たら もう一口ほしくなった"],
  draw: ["どっちもいいな 今日は選べない", "うーん これは決められない", "いい勝負だった 一票は しまっておくよ"],
  hitLoss: ["好きな味だった でも 一票はあっちに", "待ってた味だ でも 今日は向こうかな", "味は好み でも 出来は向こうが上かな"],
  cold: ["冷めちゃってたね 温かいうちにもう一台！", "うーん ぬるい 熱いのを待ってたのに", "温度が落ちてた もう少し早ければ"],
  leaf: ["香りが抜けちゃってたね もう少し早く吸いたかったな", "香り どこかへ行っちゃったみたい", "葉が先に疲れてた 出すのが遅かったね"],
  burnt: ["焦げちゃってたね また来てよ", "うーん にがい 焦げる前に呼んで", "これは焦げてる 熱の入れすぎだね"],
};

export function judge(rival, progress, craft) {
  const { failed, mix } = craft;
  const score = failed ? 0 : craft.score;
  const need = lineFor(rival, progress);
  // もらった葉が誰かの好物なら、その店がわく。博士戦の店主たちは、隣につられない。
  const lively = rival.id !== FINAL.id && !failed && rival.judges.some(guest => isGift(guest) && treated(guest, mix));
  const ballots = rival.judges.map((guest, i) => {
    const say = mood => guest[mood] ?? SHARED[mood]?.[i] ?? guest.win;
    if (failed) return { ...guest, winner: rival.id, line: say(failed), marks: [] };
    const { work, feel, taste, feelLoss, tasteLoss: rawTasteLoss, bonus, share, treat } = appraise(guest, craft);
    const tasteLoss = rawTasteLoss * STORY_TASTE_WEIGHT;
    const around = lively && !(treat && isGift(guest)) ? TREAT.around : 0;
    const value = work + PREFERENCE_BONUS + bonus + around - (feelLoss + tasteLoss);
    const winner = value >= need ? "hajime" : value > need - 3 ? null : rival.id;
    // 店主は、自分の葉が入った時だけ好みが当たったと言う。常連は、いちばん好きな味がはっきり出ていればいい。
    const pleased = treat || (guest.code && taste >= 0 && share[favoriteTaste(guest)] >= 1 / 3);
    const spoiled = taste < 0 && Object.keys(guest.taste).some(id => guest.taste[id] === "苦手" && share[id] >= 1 / 6);
    const mood = !winner ? "draw"
      : winner === "hajime" ? (treat ? "treat" : value - around < need ? "swayed" : pleased ? "hit" : "win")
      : spoiled ? "spoiled" : pleased ? "hitLoss" : "lose";
    // 内訳には三つとも出す。出来は、好みも好物も全部合わせても届かない点なら×。好物に当たった票は、味の代わりに「好物」と明かす。
    // 博士戦は三角とのずれも含め、味の◎が最低点（0点）でも票が入る出来から◎にする。
    const most = PREFERENCE_BONUS + treatOf(guest) + (isGift(guest) ? 0 : TREAT.around);
    const mark = (points, good, fair) => points >= good ? "◎" : points >= fair ? "△" : "×";
    const w = judgeWeights(guest);
    const goodWork = rival.id === FINAL.id ? need - PREFERENCE_BONUS + feelLoss + TASTE.best * w.taste / w.tech * STORY_TASTE_WEIGHT : need;
    const marks = [
      ["出来", mark(work, goodWork, need - most)],
      ["吸い感", feel > 1 ? "◎" : feel === 1 ? "○" : "△"],
      treat && taste >= 0 ? ["好物", "◎"] : ["味", mark(taste, 0, -TASTE.slope * TASTE.even)],
    ];
    // 出来の不足分には好物・周囲の加点を反映し、味や吸い感の減点と二重に数えない。
    const loss = { work: need - (work + PREFERENCE_BONUS + bonus + around), taste: tasteLoss, feel: feelLoss, liked: pleased };
    return { ...guest, winner, line: say(mood), marks, loss };
  });
  // 同票なら演出側で一度だけ決選する。見送りを得票に置き換えない。
  const votesFor = id => ballots.filter(vote => vote.winner === id).length;
  const playerVotes = votesFor("hajime");
  return { score, grade: versusGrade(score), ballots, playerVotes, rivalVotes: votesFor(rival.id),
    perfect: playerVotes === ballots.length }; // 全員の票を取った「完全勝利」。見送りがいれば、ふつうの勝利
}

// 初戦は店の主な好みを覚える8種。1勝したら、旧セーブからの再開でもONE PANを棚に並べる。
function storyFlavors(defeated) {
  const rewards = defeated.map(id => byId(id)?.reward).filter(Boolean);
  return [...STARTERS, ...rewards, ...(rewards.length ? ONE_PAN : [])];
}

export function freshProgress(clears = 0) {
  return { xp: 0, defeated: [], flavors: storyFlavors([]), clears, mix: {}, gramsUsed: {}, elapsedMs: 0 };
}

// 四店撃破で開くのは博士戦。対戦の選手になるのは博士に勝ってからで、次の周にも引き継ぐ。
export function canSelectFighter(progress, id) {
  return id === FINAL.id ? progress.clears > 0 : id === "hajime" || !!byId(id);
}

export function completeMatch(progress, rival, won, mix) {
  const final = rival.id === FINAL.id;
  if (progress.defeated.includes(rival.id) || (final && progress.defeated.length < 4)) return progress;
  // 負けた一台にもその人の好みが出る。途中で中断した配合や再表示は足さない。
  const gramsUsed = { ...progress.gramsUsed };
  for (const id of progress.flavors) {
    const grams = count(mix[id]);
    if (grams) gramsUsed[id] = (gramsUsed[id] ?? 0) + grams;
  }
  const defeated = won ? [...progress.defeated, rival.id] : progress.defeated;
  return {
    xp: progress.xp + (won ? WIN_XP : LOSS_XP),
    defeated, flavors: storyFlavors(defeated),
    clears: progress.clears + (won && final ? 1 : 0),
    mix: { ...mix }, gramsUsed,
    elapsedMs: progress.elapsedMs,
  };
}

export const PROGRESS_KEY = "suien_versus_v1";
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

// 別タブとの照合では、保存を読めない端末と、記録のない新しい周回を区別する。
export function loadProgress(unavailable = freshProgress()) {
  let raw;
  try { raw = localStorage.getItem(PROGRESS_KEY); } catch { return unavailable; }
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.defeated)) return freshProgress();
    // 破損した記録でも、報酬の重複や博士の早期解禁を避ける。味は撃破順から復元できる。
    const defeated = [...new Set(data.defeated)].filter(byId);
    const flavors = storyFlavors(defeated);
    if (defeated.length === 4 && data.defeated.includes(FINAL.id)) defeated.push(FINAL.id);
    const mix = {};
    for (const id of flavors) {
      // あげはの旧報酬で作った記念カードも、配合量を保ったまま読み替える。
      const grams = count(data.mix?.[id] ?? (id === "white_gummy_bear" ? data.mix?.mango : undefined));
      if (grams) mix[id] = grams;
    }
    const total = Object.values(mix).reduce((sum, g) => sum + g, 0);
    // 計測開始前から続く周回は、途中からの時間をクリアタイムとして扱わない。
    const elapsedMs = Number.isSafeInteger(data.elapsedMs) && data.elapsedMs >= 0
      ? data.elapsedMs : defeated.length || data.xp ? null : 0;
    const lastMix = total === 12 ? mix : {};
    // 集計前のセーブは、残っている最後の一台から数え始める。
    const gramsUsed = {};
    for (const id of flavors) {
      const grams = count(data.gramsUsed?.[id]) || lastMix[id];
      if (grams) gramsUsed[id] = grams;
    }
    // 回数が欠けた記録は、四店と博士の撃破を確認できた場合だけ初回クリアを補う。
    const clears = count(data.clears) || (defeated.includes(FINAL.id) ? 1 : 0);
    const progress = { xp: count(data.xp), defeated, flavors, clears, mix: lastMix, gramsUsed, elapsedMs };
    // 勝敗が確定した記録と旧セーブには挑戦先がない。博士も四店撃破後だけ復元する。
    const challenger = data.challenger;
    if (challenger && nextOpponent({ defeated, challenger })?.id === challenger) progress.challenger = challenger;
    return progress;
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false; // 保存を拒否する端末でも、対戦側の進行はそのまま使う。
  }
}
