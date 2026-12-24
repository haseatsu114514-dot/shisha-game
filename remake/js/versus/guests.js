// 各店の二番席。勝負をやり直しても同じ人で、一周ごとに次の人へ。
// 追加するときは店の配列に一人加える。顔アイコンと会話立ち絵は本編と共用。
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";

// 選択画面と記念カードは、会話でも見せる表情をそろえる。
const expressions = { naru: "smile", ageha: "normal", adam: "serious", minto: "wink" };
export const selectionPortrait = id => `img/sprites/character_variants/new/handdrawn/${id}/chr_${id}_${expressions[id]}.webp`;

const visitors = {
  naru: [
    {
      id: "sumi", name: "スミさん", comment: "今日は俺が、あいつの一台を待つ番だ。",
      intro: "俺の顔より、炭を見ろよ", face: "smile",
      win: "よく待ったな、はじめ。いい火だ。", lose: "あの甘さ、最後まで焦がさねえか。", draw: "ふたりとも、いい火だな。",
    },
    {
      id: "maki", name: "斧崎マキ", comment: "あたしは手首を見るよ。斧もシーシャもね。",
      intro: "はじめ、肩の力抜きな！ いつもどおりだよ！", face: "smile",
      win: "そうそう、その手首だよ！", lose: "あの手つき、うちでも投げてほしいねえ。", draw: "どっちもいい腕してるねえ！",
    },
  ],
  ageha: [
    {
      id: "tsumugi", name: "つむぎ", comment: "……手元、描いてもいいですか。",
      intro: "……もう描いちゃいました。アイス、ふたつ", face: "normal",
      win: "……おいしくて。描く手、止まりました。", lose: "……店長さんの、もう一口いいですか。", draw: "……どっちにも、丸つけちゃった。",
    },
    {
      id: "sai", name: "六角サイ", comment: "一票だけで、よろしいんですね？",
      intro: "おや。もう勝敗がついたんですか？", face: "smile",
      win: "お見事。もう一局いかがです？", lose: "店長のあの一手、読めませんでした。", draw: "引き分けで、もう一局。",
    },
  ],
  adam: [
    {
      id: "mashiro", name: "ましろ", comment: "僕、目ぇ閉じてるけど、起きてるよぉ。",
      intro: "今の、夢の中でも聞いたよぉ", face: "normal",
      win: "はじめくんの、もうひと口ほしいなぁ。", lose: "ふふ。ダブルアップル、あとからもう一回来た。", draw: "両方もうひと口、だめぇ？",
    },
    {
      id: "kumicho", name: "神崎竜二", comment: "今日は客でさ。トングは遠くへ頼みやすぜ。",
      intro: "総督。あっしも今、言いかけやした", face: "smile",
      win: "おう、スジの通った煙でさ。", lose: "総督。このダブルアップルにゃ参りやした。", draw: "甲乙つけがてえ。勘弁してくだせえ。",
    },
  ],
  minto: [
    {
      id: "rio", name: "凛想", comment: "今日は私がモルモット、か。",
      intro: "ふふっ。商売上手ね、みんとちゃん", face: "smile",
      win: "その配合、私にだけ教えて？", lose: "ここのミント、吐いたあとがいいの。", draw: "ふたりとも、うちで働かない？",
    },
    {
      id: "steve", name: "スティーブ", comment: "ハジメ。俺は二口目で決める。",
      intro: "俺の紅茶はストレートで頼む", face: "smile",
      win: "二口目のほうが軽い。グッド。", lose: "ミント、まだいる。しかも軽い。", draw: "もう一口ずつ。両方だ。",
    },
  ],
};

export function visitingJudge(shop, clears) {
  const list = visitors[shop];
  const guest = list[clears % list.length];
  return { ...guest, visitor: true,
    preference: "作り手の腕", flavor: null, threshold: 0 };
}

export const judgePortrait = guest => guest.visitor
  ? `img/ui/face_icons/new/face_${guest.id}.webp`
  : mobUrl(guest.idle);
