// 各店の二番席。勝負をやり直しても同じ人で、一周ごとに次の人へ。
// 追加するときは店の配列に一人加える。顔アイコンと会話立ち絵は本編と共用。
// feel＝吸い感の好み、taste＝属性の好き度、look＝よく見る工程と重み（1〜3）。
// feel と taste は票にも審査員データにもこの値をそのまま使う。look は票にだけ効く隠しステータス。
// 好みは本編の人物設定に合わせる（data/characters.json）。マキとサイは本編に味の設定が無く、水煙VSで決めた。
import { characterArtStem } from "../core/portrait-resolver.js";
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";

// 選択画面と記念カードは、会話でも見せる表情をそろえる。
const expressions = { naru: "smile", ageha: "normal", adam: "serious", minto: "wink", dr_charcoal: "serious" };
export const selectionPortrait = id => {
  const stem = characterArtStem(id);
  return `img/sprites/character_variants/new/handdrawn/${stem}/chr_${stem}_${expressions[id]}.webp`;
};

const visitors = {
  naru: [
    {
      id: "sumi", name: "スミさん", comment: "今日は俺が、あいつの一台を待つ番だ",
      intro: "俺の顔より、炭を見ろよ", face: "smile",
      win: "よく待ったな、はじめ。いい火だ", lose: "あの甘さ、最後まで焦がさねえか", draw: "ふたりとも、いい火だな",
      feel: "普通", taste: { fresh: "好き", fruit: "好き" }, look: { heat: 3 },
    },
    {
      id: "maki", name: "斧崎マキ", comment: "あたしは手首を見るよ。斧もシーシャもね",
      intro: "はじめ、肩の力抜きな！ いつもどおりだよ！", face: "smile",
      win: "そうそう、その手首だよ！", lose: "あの手つき、うちでも投げてほしいねえ", draw: "どっちもいい腕してるねえ！",
      feel: "重い", taste: { fresh: "好き", sweet: "苦手" }, look: { holes: 3 },
    },
    {
      id: "samechan", name: "サメちゃん", comment: "わしとコロちゃんで、一票じゃ",
      intro: "今日はわしとコロちゃんで、一票じゃ", face: "smile",
      win: "ホースを置いても、まだ香るのじゃ", lose: "なるの甘さ、王がホースを離さぬのじゃ",
      draw: "わしとコロちゃんで、票が割れたのじゃ",
      feel: "軽い", taste: { deep: "大好き", fresh: "苦手" }, look: { pull: 2 },
    },
  ],
  ageha: [
    {
      id: "tsumugi", name: "つむぎ", comment: "……手元、描いてもいいですか",
      intro: "……もう描いちゃいました。アイス、ふたつ", face: "normal",
      win: "……おいしくて。描く手、止まりました", lose: "……店長さんの、もう一口いいですか", draw: "……どっちにも、丸つけちゃった",
      feel: "軽い", taste: { deep: "大好き", sweet: "好き" }, look: { holes: 2 },
    },
    {
      id: "sai", name: "六角サイ", comment: "一票だけで、よろしいんですね？",
      intro: "おや。もう勝敗がついたんですか？", face: "smile",
      win: "お見事。もう一局いかがです？", lose: "店長のあの一手、読めませんでした", draw: "引き分けで、もう一局",
      feel: "普通", taste: { deep: "好き", fresh: "苦手" }, look: { steam: 3 },
    },
  ],
  adam: [
    {
      id: "mashiro", name: "ましろ", comment: "僕、目ぇ閉じてるけど、起きてるよぉ",
      intro: "今の、夢の中でも聞いたよぉ", face: "normal",
      win: "はじめくんの、もうひと口ほしいなぁ", lose: "ふふ。ダブルアップル、あとからもう一回来た", draw: "両方もうひと口、だめぇ？",
      feel: "重い", taste: { deep: "大好き", fruit: "好き" }, look: { pull: 2 },
    },
    {
      id: "kumicho", name: "神崎竜二", comment: "今日は客でさ。トングは遠くへ頼みやすぜ",
      intro: "総督。俺も今、言いかけやした", face: "smile",
      win: "おう、スジの通った煙でさ", lose: "総督。このダブルアップルにゃ参りやした", draw: "甲乙つけがてえ。勘弁してくだせえ",
      feel: "軽い", taste: { fruit: "大好き", fresh: "好き" }, look: { heat: 2, holes: 1 },
    },
  ],
  minto: [
    {
      id: "rio", name: "凛想", comment: "今日は私がモルモット、か",
      intro: "ふふっ。商売上手ね、みんとちゃん", face: "smile",
      win: "その配合、私にだけ教えて？", lose: "ここのミント、吐いたあとがいいの", draw: "ふたりとも、うちで働かない？",
      feel: "普通", taste: { fruit: "大好き", deep: "好き" }, look: { quality: 3 },
    },
    {
      id: "steve", name: "スティーブ", comment: "ハジメ。俺は二口目で決める",
      intro: "俺の紅茶はストレートで頼む", face: "smile",
      win: "二口目のほうが軽い。グッド", lose: "ミント、まだいる。しかも軽い", draw: "もう一口ずつ。両方だ",
      feel: "軽い", taste: { fruit: "大好き", fresh: "好き" }, look: { pull: 3 },
    },
    {
      id: "hiyori", name: "ひより", comment: "儚い女には、甘い果物が似合うと思わない？",
      intro: "儚い女には、甘い果物が似合うと思わない？", face: "smile",
      win: "消える前に、もうひと口。……ふた口", lose: "涼しい煙に、消えていきたい……なんてね",
      draw: "どちらも選べない……儚い女のさだめ、だね",
      feel: "普通", taste: { fruit: "大好き", deep: "好き" }, look: { quality: 2 },
    },
  ],
};

const residents = {};

const seated = guest => ({ ...guest, visitor: true, flavor: null });
export const visitingJudge = (shop, clears) =>
  ({ ...seated(visitors[shop][clears % visitors[shop].length]), seat: "guest" });
export const residentJudge = shop => residents[shop] && { ...seated(residents[shop]), seat: "resident" };

export const judgePortrait = guest => guest.visitor
  ? `img/ui/face_icons/new/face_${guest.id}.webp`
  : mobUrl(guest.idle);
