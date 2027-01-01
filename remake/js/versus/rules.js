// 水煙VS。進行とプレイ時間は本編の state と切り離す。対戦中は挑戦先だけを残し、制作の途中経過は残さない。
import { craftRankProgress } from "../craft/rank-hud.js";
import { visitorOf } from "./guests.js";
import { storyDifficulty, validDifficulty } from "./story-difficulty.js";
import { MOB_ART } from "../../previews/portrait-stage/mob-art.mjs";
import { DRAW_MAX, WEIGHTS, judgeWeights, drawPoints } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";
import { FLAVORS as SHELF } from "../daily/floor-flavors.js";
import { GACHA_CAST, STAGE_CAST, STARTER_FIGHTERS, unlockedStages } from "./roster.js";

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
const COLORS = ["#ff9aca", "#86dcd0", "#f4c684", "#aabfff", "#f0d48a"];
const guests = MOB_ART.tonari;

// 四店の審査員は三人とも、その店の常連（2026-12-25 オーナー）。画面にはあだ名（alias）だけを出し、席の目印 code は内部に残す。
// 店主の味方はいない。技術・吸い感・味の比重は人ごとに違う。taste に無い味は「ふつう」。
// どの店も、同じ味が好きな二人（A・C）と、別の味が大好きな一人（B）。その味は店ごとに違い、前の店で勝った配合は次の店では通らない。
// 二人に合わせれば勝てて、三人とも合わせられれば完全勝利。審査員データを見て、葉を選び直してもらう。
// flavor は隠しステータスの好物。審査員データには出さず、comment と会話（script.js）で匂わせるだけにする。
//   味の名前は言わない。身近な物からすぐ味が浮かぶ、やさしいなぞなぞにする（「スーッとしたい」では答えそのもの、「心が落ち着く」では難しすぎた）。
//   A・C は初めから持っている葉、B はよその店主からもらう葉。左上から順に回ると、もらった葉が次の店の B に刺さる。
// treat＝好物で入れた票、hit＝好きな味で入れた票、win＝味は違っても入れた票、spoiled＝苦手な味で落とした票のひとこと。
// visitors はその店に来ている本編の人物。会話に出るだけで、審査はしない。
function shop({ judges, role = "店主", ...rival }, clears) {
  const guests = visitorOf(rival.id);
  return {
    ...rival, who: rival.shop + "の" + role, visitors: guests, visitor: guests[0],
    judges: judges.map(({ person, ...guest }, i) => {
      const code = "常連" + "ABC"[i];
      return { ...person, ...guest, code, name: guest.alias, color: COLORS[i] };
    }),
  };
}

// title は登場演出の二つ名。本編の登場紹介（characters.json の intro_cutin）と同じ呼び名を使う。
const shops = [
  {
    id: "naru", name: "なる", title: "お菓子系の理論派店主", shop: "KEMURIYA", bg: "kemurikusa", reward: "vanilla",
    judges: [
      { person: guests.elder[0], alias: "ブロンドマン", flavor: "chocolate", comment: "ブロンドリーフこそ至高 バレンタインの甘い香りも ブロンドに合うんだ",
        weights: WEIGHTS.taste, offset: .25, feel: "重い", taste: { sweet: "大好き", deep: "苦手" },
        treat: "チョコだ！ ブロンドリーフに こんなに合うとはね！", hit: "甘くておいしい！ ブロンドリーフこそ至高！",
        win: "好みと違うのに また吸いたくなる ……ブロンドの力か！", lose: "なるさんの台のほうが ブロンドリーフが輝いてるな",
        spoiled: "落ち着きすぎて ブロンドの髪まで くすむところだった" },
      { person: guests["train-b"][1], alias: "自称オーナーと仲良い", flavor: "mint", comment: "なるとは古い仲でね 歯みがきのあとみたいに 口の中に風が吹く味が好きなんだ",
        weights: WEIGHTS.tech, offset: 0, feel: "普通", taste: { fresh: "大好き" },
        treat: "ミントだ！ ほら なる あるじゃないか！", hit: "口の中に 風が吹いた なるの友達として これは効くなあ",
        win: "なるの店でも こんな味は初めてだ", lose: "今日はなるの勝ちだ 仲良しとして鼻が高いな" },
      { person: guests["train-a"][0], alias: "グラム警察", flavor: "cola", comment: "黒くてしゅわしゅわのが好きです 骨は溶けていません 異常なし",
        weights: WEIGHTS.standard, offset: -.25, feel: "重い", taste: { sweet: "大好き", fresh: "好き", fruit: "苦手" },
        treat: "コーラでしたか 骨にも仕上がりにも 異常なしです", hit: "甘さが グラムどおり出ています 異常なし",
        win: "この仕上がり 見逃せません もう一口", lose: "仕上がりの正確さでは なるさんの勝ちです",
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
      { person: guests["talkers-b"][1], alias: "あげはのギャル友", flavor: "vanilla", comment: "コンビニのアイス 五分悩んで 結局いつもの白いやつ",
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
      { person: guests.elder[1], alias: "未認可フレーバー警察", flavor: "rose", comment: "認可は降りてるよな？ ……花屋の前を通ったみたいな香りなら 通していい",
        weights: WEIGHTS.taste, offset: -.25, feel: "重い", taste: { deep: "大好き", sweet: "苦手" },
        treat: "ローズか 認可は降りてるよな？ ……よし 昔からある花だ 通ってよし",
        win: "認可は降りてるよな？ ……よし 正規品の味だ", lose: "総督の棚は 全部認可済みだ",
        spoiled: "認可は降りてるよな？ ……この甘さで？",
        swayed: "隣があまりに安心した顔をするので つい一票入れてしまった", draw: "どちらも認可済みの味だ ……今日は決められない",
        hitLoss: "味は認可済みだ だが 出来は総督が上だった", cold: "冷めてる ……この温度で 認可は降りてるよな？",
        leaf: "香りが抜けてる これでは 認可の確かめようがない", burnt: "焦げてる 認可は降りてるよな？ ……この焦げ具合で？" },
      { person: guests.reader[0], alias: "読書のふり", flavor: "white_gummy_bear", comment: "酢豚に入ってる あの果物 うれしい派なんです",
        weights: WEIGHTS.tech, offset: -.25, feel: "普通", taste: { fruit: "大好き", sweet: "好き" },
        treat: "パイナップルだ！ ……読書のふり ばれました？", hit: "果物の香りだ 本を閉じて 吸っていました",
        win: "これはこれで 新しい一ページ", lose: "あれが出てくるのは 次の巻なのかな",
        draw: "うーん これは決められませんね", hitLoss: "待っていた味なんです でも 今日は向こうですね",
        cold: "うーん ぬるいですね 熱いのを待っていたのですが", leaf: "香りが どこかへ行ってしまったみたいです",
        burnt: "うーん にがいですね 焦げる前に呼んでください" },
      { person: guests["friends-a"][1], alias: "野煙先輩", flavor: "rose", comment: "煙でスッゲェ白くなってる ……赤くなった炭って 花束に見えるよな",
        weights: WEIGHTS.tech, offset: .25, feel: "重い", taste: { deep: "大好き", fruit: "苦手" },
        treat: "ローズ 濃スギィ！ いいゾ〜これ",
        win: "やりますねぇ いい煙だ", lose: "…多少はね？ 総督の台こそ 王道を往く味だ",
        spoiled: "果物 ゆるスギィ！ もう炭のことしか考えられない" },
    ],
  },
  {
    id: "minto", name: "みんと", title: "人気No.1キャスト", shop: "PEPPERMINT", role: "店長", bg: "peppermint", reward: "mint",
    judges: [
      { person: guests.first[0], alias: "みんと狂", flavor: "lemon", comment: "みんとちゃんのためなら すっぱくて片目つぶってもいいの ……今のウインク 私にだよね？",
        weights: WEIGHTS.draw, offset: .25, feel: "軽い", taste: { fresh: "大好き", fruit: "好き" },
        treat: "レモン 大好き！ ……みんとちゃんが 私のために選んだ？", hit: "さっぱりしてて 好き！ ……みんとちゃん 今 見てた？",
        win: "いつもの味じゃないのに みんとちゃんより目が離せない ……なんてね", lose: "みんとちゃんの勝ち♡ 今日も尊い♡",
        draw: "どっちもみんとちゃん級で 今日は選べないよ" },
      { person: guests["friends-b"][0], alias: "ダークウーメン", flavor: "double_apple", comment: "ダークリーフで じっくり吸うのが好き 白雪姫がかじった あの赤いのを 二つ並べたくなる香りね",
        weights: WEIGHTS.tech, offset: 0, feel: "普通", taste: { deep: "大好き", sweet: "好き" },
        treat: "ダブルアップルか ダークリーフに よく合う濃さね", hit: "落ち着くね この濃さ 悪くない",
        win: "濃さは足りない でも 腕はいいわね", lose: "今日の濃さは みんとちゃんの台が上ね",
        draw: "うーん これは決められないわね", hitLoss: "待っていた味よ でも 今日は向こうね",
        cold: "うーん ぬるいね 熱いのを待っていたのに", leaf: "香りが どこかへ行ってしまったみたいね",
        burnt: "うーん にがい 焦げる前に呼んでくれない？" },
      { person: guests["students-b"][0], alias: "週14通い", flavor: "lemon", comment: "一日二回 唐揚げに 勝手にしぼる派です ……ごめんなさい",
        weights: WEIGHTS.draw, offset: -.25, feel: "軽い", taste: { fresh: "大好き", sweet: "苦手" },
        treat: "レモンですね 今日の二回目も これです", hit: "スーッとしました 今日の二回目も いけそうです",
        win: "通ったぶんだけ おいしい また来て正解でした", lose: "次の一回は みんとちゃんの台で過ごします",
        spoiled: "甘いのは さっきの一回目で食べ過ぎました ……ごめんなさい",
        swayed: "隣の人の顔を見たら 私ももう一口ほしくなりました", draw: "いい勝負でした 一票は しまっておきますね",
        hitLoss: "味は好みです でも 出来は向こうが上でしょうか", cold: "温度が落ちていました もう少し早ければ……",
        leaf: "葉が先に疲れていましたね 出すのが遅かったみたいです", burnt: "これは焦げていますね 熱の入れすぎみたいです" },
    ],
  },
];

export const rivalsForRound = clears => shops.map(row => shop(row, clears));
export const RIVALS = rivalsForRound(0);

const byId = id => RIVALS.find(rival => rival.id === id);
export const stageById = (id, progress = freshProgress()) =>
  byId(id) ?? storyBoss(id) ?? stagesFor(progress).find(stage => stage.id === id);

// 博士戦とダークメカ戦の審査員は、四人の店主とスミさん。ほかの勝負は店の常連三人。
// 博士戦は全員「普通」。店主の好物（flavor）は、自分がはじめに渡した葉。四人ぶん揃えるのが、いちばん確かな一台。
// treat・hitLoss は自分の味の名前を言うので、その葉が入った一台にだけ使う。
function owner(id, camp, weights, offset, taste, lines) {
  const rival = byId(id);
  return { id, name: rival.name, who: rival.who, idle: id, flavor: rival.reward, camp, weights, offset,
    color: COLORS[RIVALS.indexOf(rival)], feel: "普通", taste, ...lines };
}

export const FINAL = {
  id: "dr_charcoal", name: "チャコール博士", title: "シーシャ機材発明家", who: "シーシャ機材の発明家", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day",
  reward: null, hint: "五通の挑戦状 差出人は この先にいる",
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
    { id: "sumi", name: "スミさん", who: "はじめの師匠", idle: "sumi", flavor: "mint", camp: "師匠",
      weights: WEIGHTS.standard, offset: 0, feel: "普通", taste: { fresh: "好き", sweet: "好き" },
      color: COLORS[4],
      treat: "ミントか 悪くない", win: "今日の一台は 筋が通ってる", lose: "まだまだだな",
      draw: "どっちも もう一口だ", hitLoss: "味はいい だが 今日は向こうだ",
      cold: "冷めてるぞ", leaf: "香りが飛んだ", burnt: "焦がすな" },
  ],
};

// 博士に勝ったあとだけ出る真のラスボス。選手にはならない。同じ五人に別のお題を出し、花と果実を半々にすると両派に届く。
// 重い派は三人。吸い感と味の好みは審査員データと作業台にもこのまま表示する。絵は灰色の鉄の体なので、相手のことは色ではなく「メカ」と呼ぶ。
const mechaOrders = {
  naru: { camp: "果実派", feel: "普通", taste: { fruit: "大好き" }, flavor: "peach",
    treat: "ピーチの甘さが ちゃんと残ってるな", win: "後味まで 計算したのか？", lose: "悪い メカのほうが 一枚上だな",
    hitLoss: "桃はいいんだが 仕上がりはあっちだな" },
  ageha: { camp: "花派", feel: "重い", taste: { deep: "大好き" }, flavor: "rose",
    treat: "バラの香り！ めっちゃ華やかじゃん♪", win: "えっ もう一口いい？", lose: "メカのくせに いい香りするんだけど！",
    hitLoss: "バラは好き！ でも今日はメカのほう！" },
  minto: { camp: "果実派", feel: "重い", taste: { fruit: "大好き" }, flavor: "blueberry",
    treat: "ブルーベリー 濃くて甘いね♡", win: "みんと こっちを指名しまーす♡", lose: "今日はメカちゃんを指名しちゃう♡",
    hitLoss: "ベリーの香り 惜しかったね♡" },
  adam: { camp: "花派", feel: "普通", taste: { deep: "大好き" }, flavor: "lavender",
    treat: "ラベンダーか ……落ち着くな", win: "……見事な香りだ", lose: "メカのほうに 威厳がある",
    hitLoss: "ラベンダーはいい だがメカが上だ", cold: "冷めたか 熱は メカの勝ちだ" },
  sumi: { camp: "師匠", feel: "重い", taste: { deep: "好き", fruit: "好き" }, flavor: "rose",
    treat: "バラの余韻が いいな" },
};

export const TRUE_FINAL = {
  id: "dark_mecha", name: "ダークメカチャコール博士", title: "試作一号", who: "試作一号",
  shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day", reward: null,
  hint: "花と果実の香りを 重めの一台に",
  judges: FINAL.judges.map(guest => ({ ...guest, ...mechaOrders[guest.id] })),
};

export const isFinalBattle = id => id === FINAL.id || id === TRUE_FINAL.id;
export const storyBoss = id => id === TRUE_FINAL.id ? TRUE_FINAL : id === FINAL.id ? FINAL : null;

// 試合中の能力は周回数・勝敗に左右されない。対戦モードは従来の固定値を保つ。
export const STORY_STATS = Object.freeze({ sense: 30, guts: 40, technique: 30, insight: 30 });
export const DUEL_STATS = Object.freeze({ sense: 60, guts: 60, technique: 60, insight: 60 });

export const lossCount = progress => progress.losses ?? 0;
export const isFirstMatch = progress => !progress.defeated.length && !lossCount(progress);

// 中断した相手がまだ選べる時だけその札へ戻す。通常は相性を示さず、左上から選ぶ。
export function nextOpponent({ defeated, challenger }, rivals = RIVALS) {
  if (defeated.includes(TRUE_FINAL.id)) return null;
  if (defeated.includes(FINAL.id)) return TRUE_FINAL;
  const open = rivals.filter(r => !defeated.includes(r.id));
  return open.find(r => r.id === challenger) ?? open[0] ?? FINAL;
}

// 投票と敗因の見積もりで、各席の出来・味の比重・合格点を共有する。再戦でも基準は下げない。
function storyPanel(rival, progress, score, steps) {
  const { lines } = storyDifficulty(progress.difficulty);
  if (isFinalBattle(rival.id)) {
    const mecha = rival.id === TRUE_FINAL.id;
    const [base, adam, sumi] = mecha ? lines.mecha : lines.doctor;
    return [base, base, base, adam, sumi].map(need =>
      ({ need, work: score, tasteWeight: lines.taste[mecha ? 5 : 4], steamLoss: 0 }));
  }
  const i = Math.min(lines.shops.length - 1, progress.defeated.length);
  // 普通の両端の常連は蒸らしを重視。総合点に対する補正は最大15点。
  const focus = lines.steamWeight && Number.isFinite(steps?.steam)
    ? Math.max(-15, Math.min(15, (steps.steam - score) * lines.steamWeight)) : 0;
  const regular = {
    need: lines.shops[i] + (lines.offsets?.[rival.id]?.[i] ?? 0),
    work: score + focus, steamLoss: Math.max(0, -focus),
    tasteWeight: i === 0 ? lines.introTaste ?? lines.taste[i] : lines.taste[i],
  };
  return [regular, { need: lines.b[i], work: score, tasteWeight: lines.taste[i], steamLoss: 0 }, regular];
}

// 蒸らしの雑念も、撃破した人数で一段ずつ激しくなる（craft/steam-patterns.js の STEAM_STAGES）。
const STEAM_STAGE = ["practice", "local", "prefectural", "national", "world"];
export const steamStage = ({ defeated }) => STEAM_STAGE[Math.min(4, defeated.length)];

// フリー対戦は調整なし。仕上がりの点で評価し、味の好みは投票にだけ効かせる。
export const SSS_SCORE = 93;
export const VS_FLOORS = Object.freeze([0, 50, 65, 80, 87, 90, SSS_SCORE]);
// 画面に出す小数1桁でランクを決め、「93点なのにSS」にならないようにする。
export const versusGrade = score => craftRankProgress(Math.round(score * 10) / 10, VS_FLOORS).grade;

// ストーリーだけ、四つの操作で最も苦手な工程を少し重く見る。完成品質は平均にのみ含む。
export const STORY_FLOORS = Object.freeze([0, 50, 65, 80, 87, 91, 95.2]);
const SKILLS = { holes: "穴あけ", heat: "炭焼き", steam: "蒸らし", pull: "吸い出し" };
const SSS_MIN = 90;
const weakStep = steps => Object.keys(SKILLS).find(id => !(steps?.[id] >= SSS_MIN));

export function storyScore(raw, steps) {
  const scores = Object.keys(SKILLS).map(id => steps?.[id]).filter(Number.isFinite);
  return raw - .05 * (raw - Math.min(raw, ...scores));
}

export function storyGrade(score, steps) {
  const grade = craftRankProgress(Math.round(score * 10) / 10, STORY_FLOORS).grade;
  return grade === "SSS" && weakStep(steps) ? "SS" : grade;
}

function sssHint(score, steps) {
  const left = (Math.round(STORY_FLOORS.at(-1) * 10) - Math.round(score * 10)) / 10;
  if (left > 0) return "SSSまであと" + left + "点";
  return "SSSには" + SKILLS[weakStep(steps)] + SSS_MIN + "点";
}

// 審査員が見るのは三つだけ: 上手にできたか（出来の点）・吸い感・味（2026-12-25 オーナー）。どれも審査員データか作業中の画面に出ている。
// 味は、入れた割合で好き度を平均する。大好きな味が半分か、好きな味だけなら満点で、そこから離れるほど引く。
// 吸い感と味は満点からの差を技術点の単位に換算。合格点は席ごとに決まり、好物のおまけは別枠。
const LIKING = { 大好き: 2, 好き: 1, ふつう: 0, 苦手: -2 };
const PREFERENCE_BONUS = 4;
const STORY_AROUND = .5;
const TASTE = { best: 2.5, worst: -10, slope: 10, even: .65 }; // 平均が even で差し引きゼロ
// 隠しステータスの好物が 2g から入った時の上乗せ。初めから持っている葉（starter）は、本人に少しだけ。
// ボスからもらった葉（gift）は、ほかの味がどうでも本人の味が満点になる。店の常連には強く刺さり、隣の二人もつられる（around）。
// gift は、吸い感がひとつ違っても本人が先に喜ぶ大きさにする（つられた人だけが票を入れないように）。博士戦の店主（owner）は控えめ。
// appraise の bonus はフリー対戦用。ストーリーの加点は下の storyTreat を使う。
const TREAT = { grams: 2, starter: 1, gift: 4.5, owner: 2, around: 1.5 };
const treated = (guest, mix) => mix[guest.flavor] >= TREAT.grams;
const isGift = guest => !STARTERS.includes(guest.flavor);
const treatOf = guest => !isGift(guest) ? TREAT.starter : guest.code ? TREAT.gift : TREAT.owner;
const storyTreat = guest => !isGift(guest) ? TREAT.starter : guest.code ? 3 : 1.5;
export const likingOf = (guest, taste) => guest.taste[taste] ?? "ふつう";
// 配合時の人気度も、投票と同じ好き度で集計する。好物や配合比、得票の予想は含めない。
export const preference = (guest, taste) => LIKING[likingOf(guest, taste)];
export const popularity = (judges, taste) => judges.reduce((sum, guest) => sum + preference(guest, taste), 0);
/** いちばん好きな味。 */
export const favoriteTaste = guest => ["大好き", "好き"].flatMap(level => Object.keys(guest.taste).filter(id => guest.taste[id] === level))[0];

const tasteScore = liking => Math.max(TASTE.worst, Math.min(TASTE.best, TASTE.slope * (liking - TASTE.even)));

// 敗因の助言だけに使う。今出せる葉で吸い感満点、味と好物もそれぞれ最大と見積もる。
// 同じ一台で同時に満たせない条件も足し、配合や吸い感だけで挽回できる可能性を残す。
export function needsMoreStoryWork(rival, progress, score, steps) {
  if (!Number.isFinite(score)) return false;
  const leaves = (progress.flavors ?? []).filter(id => Object.hasOwn(LEAF_TASTES, id));
  if (!leaves.length || !rival.judges.length) return false;
  const stock = new Set(leaves);
  const panel = storyPanel(rival, progress, score, steps);
  return rival.judges.every((guest, i) => {
    const { need, work, tasteWeight } = panel[i];
    const hasTreat = stock.has(guest.flavor);
    const bestLiking = Math.max(...leaves.map(id => {
      const tastes = LEAF_TASTES[id];
      return tastes.reduce((sum, taste) => sum + preference(guest, taste), 0) / tastes.length;
    }));
    const taste = hasTreat && isGift(guest) ? TASTE.best : tasteScore(bestLiking);
    const weights = judgeWeights(guest);
    const tasteLoss = (TASTE.best - taste) * weights.taste / weights.tech * tasteWeight;
    const around = !isFinalBattle(rival.id) && rival.judges.some(other =>
      other !== guest && isGift(other) && stock.has(other.flavor)) ? STORY_AROUND : 0;
    const maximum = work + PREFERENCE_BONUS + (hasTreat ? storyTreat(guest) : 0) + around - tasteLoss;
    return maximum < need - 1e-8;
  });
}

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
  const taste = gift ? TASTE.best : tasteScore(liked);
  return {
    share, treat, work: score, feel: draw, taste,
    feelLoss: (DRAW_MAX - draw) * w.draw / w.tech,
    tasteLoss: (TASTE.best - taste) * w.taste / w.tech,
    bonus: treat ? treatOf(guest) : 0,
  };
}

// 店の三人がどこでも使うひとこと。隣どうしで同じことを言わないよう、席ごとに変える。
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
  const score = failed ? 0 : storyScore(craft.score, craft.steps);
  const panel = storyPanel(rival, progress, score, craft.steps);
  // もらった葉が誰かの好物なら、その店がわく。博士戦の店主たちは、隣につられない。
  const lively = !isFinalBattle(rival.id) && !failed && rival.judges.some(guest => isGift(guest) && treated(guest, mix));
  const swayed = [];
  const ballots = rival.judges.map((guest, i) => {
    const say = mood => guest[mood] ?? SHARED[mood]?.[i] ?? guest.win;
    if (failed) return { ...guest, winner: rival.id, line: say(failed), marks: [] };
    const { need, work, tasteWeight, steamLoss } = panel[i];
    const { feel, taste, feelLoss: draw, tasteLoss: flavor, share, treat } = appraise(guest, craft);
    const feelLoss = draw * 1.1, tasteLoss = flavor * tasteWeight;
    const bonus = treat ? storyTreat(guest) : 0;
    const around = lively && !(treat && isGift(guest)) ? STORY_AROUND : 0;
    const value = work + PREFERENCE_BONUS + bonus + around - (feelLoss + tasteLoss);
    const winner = value >= need ? "hajime" : value > need - 1.5 ? null : rival.id;
    // 決勝の審査員は、好物の葉が入った時だけ好みが当たったと言う。常連は、いちばん好きな味がはっきり出ていればいい。
    const pleased = treat || (guest.code && taste >= 0 && share[favoriteTaste(guest)] >= 1 / 3);
    const spoiled = taste < 0 && Object.keys(guest.taste).some(id => guest.taste[id] === "苦手" && share[id] >= 1 / 6);
    const mood = !winner ? "draw"
      : winner === "hajime" ? (treat ? "treat" : value - around < need ? "swayed" : pleased ? "hit" : "win")
      : spoiled ? "spoiled" : pleased ? "hitLoss" : "lose";
    // 内訳には三つとも出す。出来は、好みも好物も全部合わせても届かない点なら×。好物に当たった票は、味の代わりに「好物」と明かす。
    // 決勝は三角とのずれも含め、味の◎が最低点（0点）でも票が入る出来から◎にする。
    const most = PREFERENCE_BONUS + storyTreat(guest) + (isFinalBattle(rival.id) || isGift(guest) ? 0 : STORY_AROUND);
    const mark = (points, good, fair) => points >= good ? "◎" : points >= fair ? "△" : "×";
    const w = judgeWeights(guest);
    const goodWork = isFinalBattle(rival.id) ? need - PREFERENCE_BONUS + feelLoss + TASTE.best * w.taste / w.tech * tasteWeight : need;
    const marks = [
      ["出来", mark(work, goodWork, need - most)],
      ["吸い感", feel > 1 ? "◎" : feel === 1 ? "○" : "△"],
      treat && taste >= 0 ? ["好物", "◎"] : ["味", mark(taste, 0, -TASTE.slope * TASTE.even)],
    ];
    // 出来の不足分には好物・周囲の加点を反映し、味や吸い感の減点と二重に数えない。
    const loss = { work: need - (work + PREFERENCE_BONUS + bonus + around),
      taste: tasteLoss, feel: feelLoss, liked: pleased, steamLoss };
    if (mood === "swayed") swayed.push(i);
    return { ...guest, winner, line: say(mood), marks, loss };
  });
  // 好物の本人から票が入らなかった時は、隣が投票に釣られたように言わせない。
  if (ballots[1]?.winner !== "hajime") {
    for (const i of swayed) ballots[i].line = ballots[i].win;
  }
  // 同票なら演出側で一度だけ決選する。見送りを得票に置き換えない。
  const votesFor = id => ballots.filter(vote => vote.winner === id).length;
  const playerVotes = votesFor("hajime");
  const grade = storyGrade(score, craft.steps);
  return { score, grade, sssHint: grade === "SS" ? sssHint(score, craft.steps) : null,
    ballots, playerVotes, rivalVotes: votesFor(rival.id),
    perfect: playerVotes === ballots.length }; // 全員の票を取った「完全勝利」。見送りがいれば、ふつうの勝利
}

// 初戦は店の主な好みを覚える8種。1勝したら、旧セーブからの再開でもONE PANを棚に並べる。
function storyFlavors(defeated, extra = []) {
  const rewards = defeated.map(id => byId(id)?.reward).filter(Boolean);
  return [...new Set([...STARTERS, ...rewards, ...(rewards.length ? ONE_PAN : []), ...extra.filter(id => FLAVORS[id])])];
}

// rosterV 2: クラウドが初期選手からくじ解放へ移った版。旧セーブの移行判定に使う。
const emptyMeta = () => ({ coins: 0, unlocks: [], stages: [], extraFlavors: [], gachaTutorial: false, rosterV: 2 });

export function freshProgress(clears = 0) {
  return { losses: 0, defeated: [], flavors: storyFlavors([]), clears, mix: {}, gramsUsed: {}, elapsedMs: 0, ...emptyMeta() };
}

// 記念カードの「最初から」。今周の戦績と店の報酬だけを戻し、コインとくじの獲得分は残す。
export function nextRound({ clears, coins, unlocks, stages, extraFlavors, gachaTutorial, paidDuels, pendingGacha }) {
  return { ...freshProgress(clears), coins, unlocks: [...unlocks], stages: [...stages], gachaTutorial,
    ...(paidDuels && { paidDuels }), ...(pendingGacha && { pendingGacha }),
    extraFlavors: [...extraFlavors], flavors: storyFlavors([], extraFlavors) };
}

// 対戦モードの四店。顔ぶれはストーリーと同じだが、EDENの三人だけは好みを分ける。
// 対戦は店主の得意な味が店の主流で（regulars.js）、アダムの店は刺激。ストーリーは四店の主流を全部変えて、どの店から始めても、
// もらった葉が次の店の常連に刺さる順で回れるようにしている（なる→あげは→アダム→みんと→なる）。
// ここの好みを変えると公開中の対戦サーバーと採点がずれる。変える時は room-version.js の版も一緒に更新する。
const edenInDuel = [
  { flavor: "lemon", taste: { fresh: "大好き", sweet: "苦手" }, comment: "認可は降りてるよな？ ……黄色いのをかじって 目が覚める香りなら 通していい" },
  { taste: { fruit: "大好き", fresh: "好き" } },
  { flavor: "lemon", taste: { fresh: "大好き", sweet: "苦手" }, comment: "煙でスッゲェ白くなってる ……炭のあとは 紅茶に浮かべる あの輪切りだよな" },
];
export const DUEL_SHOPS = RIVALS.map(rival => rival.id !== "adam" ? rival
  : { ...rival, judges: rival.judges.map((guest, i) => ({ ...guest, ...edenInDuel[i] })) });

export function stagesFor(progress) {
  return [...DUEL_SHOPS, ...unlockedStages(progress, RIVALS[0].judges)];
}

// 店の選択は手元の解放状況に従う。招待・開票では、持っていない店も両席で同じように復元する。
const duelStages = stagesFor({ stages: STAGE_CAST.map(row => row.id) });
export const duelStage = id => duelStages.find(stage => stage.id === id);

// 選手選択・結果・挑戦状・通信で共通の名簿。クラウド含むくじ解放組は GACHA_CAST から引く。
export const FIGHTER_NAMES = {
  hajime: "はじめ",
  ...Object.fromEntries(RIVALS.map(r => [r.id, r.name])),
  ...Object.fromEntries(GACHA_CAST.map(r => [r.id, r.name])),
};

// 隠しキャラと博士はくじでだけ開く。ダークメカは選手にしない。
export function canSelectFighter(progress, id) {
  return STARTER_FIGHTERS.includes(id) || (Object.hasOwn(FIGHTER_NAMES, id) && (progress.unlocks ?? []).includes(id));
}

// フリー対戦の報酬。ストーリーは completeMatch で撃破と同時に精算する。
export function coinsForBattle({ won, score = 0 }) {
  return 1 + (won || score >= 90 ? 1 : 0);
}

// 合言葉対戦だけは開票画面から復帰できる。直近の受取記録は残高と同時に保存する。
const RECEIPT_LIMIT = 8;
export function awardCoins(progress, result, duelId) {
  if (duelId && progress.paidDuels?.includes(duelId)) return { progress, earned: 0 };
  const earned = coinsForBattle(result);
  const next = { ...progress, coins: (progress.coins ?? 0) + earned };
  if (duelId) next.paidDuels = [...(progress.paidDuels ?? []), duelId].slice(-RECEIPT_LIMIT);
  return { progress: next, earned };
}

export function completeMatch(progress, rival, won, mix) {
  const shopsDone = RIVALS.every(shop => progress.defeated.includes(shop.id));
  if (progress.defeated.includes(rival.id)) return progress;
  if (rival.id === FINAL.id && !shopsDone) return progress;
  if (rival.id === TRUE_FINAL.id && !progress.defeated.includes(FINAL.id)) return progress;
  if (!byId(rival.id) && !isFinalBattle(rival.id)) return progress;
  // 負けた一台にもその人の好みが出る。途中で中断した配合や再表示は足さない。
  const gramsUsed = { ...progress.gramsUsed };
  for (const id of progress.flavors) {
    const grams = count(mix[id]);
    if (grams) gramsUsed[id] = (gramsUsed[id] ?? 0) + grams;
  }
  const clear = won && rival.id === TRUE_FINAL.id;
  const defeated = won ? [...progress.defeated, rival.id] : progress.defeated;
  const extraFlavors = progress.extraFlavors ?? [];
  const { challenger, ...kept } = progress;
  return {
    ...kept,
    losses: lossCount(progress) + (won ? 0 : 1),
    // この周で未撃破の相手に勝つと1枚。最後の勝利にはクリア分をもう1枚。
    coins: progress.coins + (won ? 1 : 0) + (clear ? 1 : 0),
    defeated, flavors: storyFlavors(defeated, extraFlavors),
    extraFlavors,
    clears: progress.clears + (clear ? 1 : 0),
    // 未選択の旧周回は普通で継続し、次の勝敗から記録する。読込だけで旧カードを書き換えない。
    difficulty: validDifficulty(progress.difficulty) ? progress.difficulty : "normal",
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
    const defeated = [...new Set(data.defeated)].filter(id => byId(id) || isFinalBattle(id));
    // 旧版の勝利100・敗戦60から一度だけ復元。後から補うダークメカは勝数に含めない。
    const losses = data.losses == null
      ? Math.max(0, Math.floor((count(data.xp) - defeated.length * 100) / 60))
      : count(data.losses);
    const extraFlavors = Array.isArray(data.extraFlavors)
      ? [...new Set(data.extraFlavors)].filter(id => typeof id === "string" && Object.hasOwn(FLAVORS, id)) : [];
    const flavors = storyFlavors(defeated, extraFlavors);
    if (RIVALS.every(shop => defeated.includes(shop.id)) && data.defeated.includes(FINAL.id) && !defeated.includes(FINAL.id)) defeated.push(FINAL.id);
    // ダークメカと同時に追加された extraFlavors がない旧クリア記録だけを補う。
    // 新しい周回の博士戦直後は clears が前周の回数なので、ダークメカ戦を飛ばさない。
    if (!Array.isArray(data.extraFlavors) && count(data.clears) && defeated.includes(FINAL.id) && !defeated.includes(TRUE_FINAL.id)) {
      defeated.push(TRUE_FINAL.id);
    }
    if (defeated.includes(TRUE_FINAL.id) && !defeated.includes(FINAL.id)) defeated.push(FINAL.id);
    const mix = {};
    for (const id of flavors) {
      // あげはの旧報酬で作った記念カードも、配合量を保ったまま読み替える。
      const grams = count(data.mix?.[id] ?? (id === "white_gummy_bear" ? data.mix?.mango : undefined));
      if (grams) mix[id] = grams;
    }
    const total = Object.values(mix).reduce((sum, g) => sum + g, 0);
    // 計測開始前から続く周回は、途中からの時間をクリアタイムとして扱わない。
    const elapsedMs = Number.isSafeInteger(data.elapsedMs) && data.elapsedMs >= 0
      ? data.elapsedMs : defeated.length || losses ? null : 0;
    const lastMix = total === 12 ? mix : {};
    // 集計前のセーブは、残っている最後の一台から数え始める。
    const gramsUsed = {};
    for (const id of flavors) {
      const grams = count(data.gramsUsed?.[id]) || lastMix[id];
      if (grams) gramsUsed[id] = grams;
    }
    // 回数が欠けた記録は、四店と博士の撃破を確認できた場合だけ初回クリアを補う。
    const clears = count(data.clears) || (defeated.includes(TRUE_FINAL.id) ? 1 : 0);
    const unlocks = Array.isArray(data.unlocks) ? [...new Set(data.unlocks)].filter(id => GACHA_CAST.some(row => row.id === id)) : [];
    // クラウドが初期選手だった旧セーブは、使えていた分を解放済みとして引き継ぐ。
    if (data.rosterV !== 2 && !unlocks.includes("kuraudo")) unlocks.push("kuraudo");
    // 選手を引くと店も一緒に開いていた頃のセーブは、使えていた店をそのまま引き継ぐ。
    const stages = [...new Set(Array.isArray(data.stages) ? data.stages : unlocks)].filter(id => STAGE_CAST.some(row => row.id === id));
    const progress = { losses, defeated, flavors, clears, mix: lastMix, gramsUsed, elapsedMs,
      coins: count(data.coins), unlocks, stages, extraFlavors, gachaTutorial: data.gachaTutorial === true, rosterV: 2 };
    if (validDifficulty(data.difficulty)) progress.difficulty = data.difficulty;
    // 未確認の札は表示だけを復元する。獲得済みのIDを最大10件、重複なしで受け取る。
    const pending = data.pendingGacha;
    const owned = new Map([["character", unlocks], ["stage", stages], ["flavor", extraFlavors]]);
    if (progress.gachaTutorial && Array.isArray(pending) && pending.length > 0 && pending.length <= 10
        && pending.every(card => owned.get(card?.kind)?.includes(card.id))
        && new Set(pending.map(card => card.kind + ":" + card.id)).size === pending.length) {
      progress.pendingGacha = pending.map(({ kind, id }) => ({ kind, id }));
    }
    // 勝敗が確定した記録と旧セーブには挑戦先がない。博士も四店撃破後だけ復元する。
    const challenger = data.challenger;
    if (challenger && nextOpponent({ defeated, challenger })?.id === challenger) progress.challenger = challenger;
    if (Array.isArray(data.paidDuels)) {
      progress.paidDuels = data.paidDuels.slice(-RECEIPT_LIMIT)
        .filter(id => typeof id === "string" && /^(?:[A-HJ-NP-Z2-9]{6}|[0-9a-f]{32}):[01]:\d{1,16}$/.test(id));
    }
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
