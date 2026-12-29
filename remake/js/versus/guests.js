// 会話に顔を出すゲスト（本編の人物）と、名前のない常連の影絵。審査をするのは、店の常連だけ（rules.js）。
// ゲストは勝負をやり直しても同じ人で、一周ごとに次の人へ。
// 一周目は、はじめのバイト先（tonari）の関係者だけ。初めて遊ぶ人にも、なぜ来ているのかが分かるようにする。
// who＝名前に添える肩書き。はじめか、その店とのつながりを一言で。puppet＝腹話術（表情 ventriloquism）の間に話している相棒。
// talk＝対戦前の会話でその人が来ている回だけ入る掛け合い、cheer＝はじめが勝った後のひとこと（どちらも話者・本文・表情。script.js の ["guest"] に入る）。
// 次の行が常連のひとことになる店では、画面に店主が残るように店主の台詞で終える。
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";

// 選手6人の立ち絵。目の位置と身長は元絵の896×1200の座標に合わせてある。
// 表情を指定しない選択札・記念カード・タイトルは同じ絵を使う。
const expressions = { hajime: "serious", naru: "smile", ageha: "normal", adam: "serious", minto: "wink", dr_charcoal: "serious", dark_mecha: "serious" };
export const selectionPortrait = (id, face = expressions[id]) =>
  Object.hasOwn(expressions, id) ? `img/ui/versus/dot/${id === "dark_mecha" ? "dr_charcoal" : id}_${face}.webp` : null;

// 会話用の差分だけ。選手や投票札には加えず、第1章の通常絵は同じファイルを参照する。
const guestFaces = {
  sumi: ["smile"], samechan: ["smile", "ventriloquism"], maki: ["smile", "excited"],
  tsumugi: ["normal", "smile"], sai: ["smile"], hiyori: ["sad", "smile"],
  mashiro: ["normal", "smile", "surprise"], kumicho: ["smile", "smug"],
  rio: ["smile"], steve: ["smile"], pakki: ["smile", "excited"],
};
export function guestPortrait(id, face) {
  if (face === "normal" && (id === "sumi" || id === "pakki")) {
    return `img/sprites/character_variants/dot/${id}/chr_${id}_normal.webp`;
  }
  return guestFaces[id]?.includes(face) ? `img/ui/versus/dot/guests/${id}_${face}.webp` : null;
}

export const visitors = {
  naru: [
    {
      id: "sumi", name: "スミさん", who: "はじめの師匠",
      talk: [
        ["naru", "おいはじめ なんで客席に お前の師匠がいるんだよ", "surprise"],
        ["sumi", "ただの客だ 口は出さねえ ……はじめ 肩の力抜け", "smile"],
        ["naru", "もう出してるじゃねえか", "surprise"],
        ["hajime", "スミさん うちの店は……？"],
        ["sumi", "閉めてきた 店主も見習いも ここにいるからな", "smile"],
      ],
      cheer: [
        ["sumi", "いい火だった ……なる うちの見習いに負けた気分はどうだ", "smile"],
        ["naru", "スミさん いちばん嬉しそうな顔してるぞ", "smile"],
      ],
    },
    {
      id: "samechan", name: "サメちゃん", who: "シーシャ屋SHISHARKの店主",
      puppet: { name: "コロちゃん", who: "サメちゃんの相棒" },
      talk: [
        ["samechan", "なる 開店の準備を見てもろうた礼じゃ 今日は応援に来たのじゃ", "smile"],
        ["naru", "おう 好きなとこ座れよ ……コロちゃんも一席いるのか？", "surprise"],
        ["samechan", "余の席である 尾びれを振れる広さにせよ", "ventriloquism"],
        ["a", "そこ ブロンドの特等席なのに……どうぞ 王様"],
      ],
      cheer: [
        ["samechan", "負けた台も 褒めてつかわす 甘かったぞ", "ventriloquism"],
        ["naru", "……王様に慰められてるよ 俺", "sad"],
      ],
    },
    {
      id: "maki", name: "斧崎マキ", who: "斧投げBarの店主",
      talk: [
        ["maki", "はじめ 肩の力抜きな！ うちで斧投げるときと同じだよ！", "smile"],
        ["a", "斧……？"],
        ["hajime", "斧投げBarの店主さんです 今日は 投げません"],
        ["naru", "ここ 俺の店だよな 俺の応援はねえのか？", "surprise"],
        ["maki", "あるよ！ なるは まず手首だね！", "excited"],
      ],
      cheer: [
        ["maki", "ふたりとも いい手首だったよ！ 次は斧で勝負しな！", "excited"],
        ["naru", "……それなら 俺が勝てるのか？", "surprise"],
      ],
    },
  ],
  ageha: [
    {
      id: "tsumugi", name: "つむぎ", who: "はじめのバイト先の常連",
      talk: [
        ["tsumugi", "……お店に行ったら はじめさん いなかったので", "normal"],
        ["hajime", "つむぎちゃん！？ うちの常連さんが なんでここに"],
        ["tsumugi", "……手元 描きに来ました 負けたところも ちゃんと", "smile"],
      ],
      cheer: [["tsumugi", "……アイス もう描いてあります 三段で", "smile"]],
    },
    {
      id: "sai", name: "六角サイ", who: "ボドゲカフェの店長",
      talk: [
        ["sai", "おや もう勝敗がついたんですか？", "smile"],
        ["hajime", "ついてません ……サイさん ボドゲカフェは？"],
        ["sai", "お休みにしました 勝負ごとは 見逃せませんので", "smile"],
      ],
      cheer: [["sai", "おや では アイスは店長のおごりですね", "smile"]],
    },
  ],
  adam: [
    {
      id: "mashiro", name: "ましろ", who: "東京の姉妹店の店員",
      talk: [
        ["mashiro", "ふぁ…… 今の 夢の中でも聞いたよぉ", "normal"],
        ["hajime", "ましろちゃん！？ 東京の姉妹店から わざわざ？"],
        ["mashiro", "電車で寝てたら 着いちゃったぁ", "smile"],
        ["adam", "……夢の俺も 間違ってはいないな", "serious"],
      ],
      cheer: [["mashiro", "……ふぁ びっくりして 目ぇ覚めちゃったよぉ", "surprise"]],
    },
    {
      id: "kumicho", name: "神崎竜二", who: "シーシャ屋・侠煙堂の店主",
      talk: [
        ["kumicho", "総督 俺も今 言いかけやした", "smile"],
        ["adam", "……お前まで 先に言うな", "surprise"],
        ["hajime", "（神崎さん 自分の店があるのに ここの常連なのか……）"],
      ],
      cheer: [["kumicho", "総督に認めさせるたぁ 大したもんでさ あんちゃん", "smug"]],
    },
  ],
  minto: [
    {
      id: "hiyori", name: "ひより", who: "はじめのバイト先の元スタッフ",
      talk: [
        ["hiyori", "そんなに冷えたら 私 消えちゃうかも……", "sad"],
        ["minto", "ひよりさんには あったかい紅茶ね♡", "smile"],
        ["hiyori", "ミルクもお願い ……そっちは二倍で", "smile"],
        ["hajime", "（うちの店の先輩 今日も儚い……のか？）"],
      ],
      cheer: [["hiyori", "私も もうひと口だけ ……消えるのは そのあとで", "smile"]],
    },
    {
      id: "rio", name: "凛想", who: "フレーバーの仕入れ先",
      talk: [
        ["rio", "ふふっ 商売上手ね みんとちゃん", "smile"],
        ["minto", "りおちゃーん♡ ミントの仕入れも 二倍でお願い♡", "wink"],
        ["rio", "注文 確かに ……モルモットくんは 新作の試し吸いもね", "smile"],
        ["hajime", "（仕入れ先の人に また試される……）"],
      ],
      cheer: [["rio", "おかわり 私にも ……これは 仕事じゃなくてね", "smile"]],
    },
    {
      id: "steve", name: "スティーブ", who: "東京のシーシャ屋の店主",
      talk: [
        ["steve", "ヘイ ハジメ 東京から 二口目を吸いに来た", "smile"],
        ["minto", "スティーブさん まずは一口目からね♡", "smile"],
        ["steve", "ノー ノー 本番は二口目だ 俺の店でもそう言ってる", "smile"],
        ["hajime", "（ミント二倍の 二口目……？）"],
      ],
      cheer: [["steve", "ヘイ まだ片づけるな 俺の二口目が残ってる", "smile"]],
    },
  ],
};

export const visitorOf = (shop, clears) => visitors[shop][clears % visitors[shop].length];

// 名前のない常連は、どこでも影絵で見せる。投票の大写しと審査員紹介で、顔の大きさと目の高さを名前のある人とそろえるため、
// 頬の中央・目の高さ（eye）と顔の大きさ（unit）を持つ。manifest の faceFrames と同じ測り方（影絵と一緒に、tools/make_face_icons.py --shadows が値を出す）。
const REGULAR_FRAMES = {
  "tonari-friends-b-1": { eye: [490, 214], unit: 118.6 },
  "tonari-train-b-2": { eye: [464, 141], unit: 103.5 },
  "tonari-walkers-a-1": { eye: [469, 167], unit: 122.7 },
  "tonari-talkers-b-2": { eye: [479, 234], unit: 115.2 },
  "tonari-elder-2": { eye: [449, 149], unit: 106.4 },
  "tonari-reader-1": { eye: [465, 204], unit: 120.2 },
  "tonari-first-1": { eye: [468, 226], unit: 119.1 },
  "tonari-elder-1": { eye: [456, 138], unit: 104.3 },
  "tonari-train-a-1": { eye: [427, 160], unit: 122.7 },
  "tonari-friends-a-1": { eye: [428, 228], unit: 119.1 },
  "tonari-friends-a-2": { eye: [440, 138], unit: 104.3 },
  "tonari-students-b-1": { eye: [432, 142], unit: 103.5 },
};
const shadow = name => mobUrl(`../shadow/${name}.webp`);
export const regularArt = guest => ({ src: shadow(guest.id + "-body"), ...REGULAR_FRAMES[guest.id] });
/** 丸い札（選択画面・LOG・投票・結果）。常連は影、博士戦の店主は顔。 */
export const judgePortrait = guest => guest.portrait ?? (guest.code ? shadow(guest.id) : `img/ui/face_icons/new/face_${guest.id}.webp`);
