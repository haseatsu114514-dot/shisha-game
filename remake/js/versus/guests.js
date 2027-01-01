// 会話に顔を出すゲスト（本編の人物）と、名前のない常連の影絵。審査をするのは、店の常連だけ（rules.js）。
// 一本の通しなので、店ごとのゲストは固定。観戦中は票を入れない。
// who＝名前に添える肩書き。はじめか、その店とのつながりを一言で。puppet＝腹話術（表情 ventriloquism）の間に話している相棒。
// talk＝対戦前の会話でその人が来ている回だけ入る掛け合い、cheer＝はじめが勝った後のひとこと（どちらも話者・本文・表情。script.js の ["guest"] に入る）。
// 審査が常連三人だけなのは、すぐあとで店主が言う。ゲストのひとことは、その人らしさと、来た理由に使う。
// 次の行が常連のひとことになる店では、画面に店主が残るように店主の台詞で終える。
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";
import { characterArtStem } from "../core/portrait-resolver.js";

// 選手の立ち絵。クラウドの全身と胸上の差分はそれぞれの原寸を使う。
// 表情を指定しない選択札・記念カード・タイトルは同じ絵を使う。
const expressions = { hajime: "serious", kuraudo: "serious", naru: "smile", ageha: "normal", adam: "serious", minto: "wink", dr_charcoal: "serious", dark_mecha: "serious" };
export const hasDotPortrait = id => Object.hasOwn(expressions, id);
export function selectionPortrait(id, face = expressions[id]) {
  if (id === "kuraudo" && !["normal", "serious", "smile", "sad", "surprise"].includes(face)) return null;
  if (id === "dark_mecha" && face !== "win" && face !== "lose") face = expressions[id];
  return hasDotPortrait(id) ? `img/ui/versus/dot/${id}_${face}.webp` : null;
}

// 対戦用の表情。会話や審査員が使う立ち絵・差分の選び方は変えない。
export function duelPortrait(id, face) {
  const existing = selectionPortrait(id, face);
  if (existing || !Object.hasOwn(guestFaces, id)) return existing;
  const stem = characterArtStem(id);
  return `img/sprites/character_variants/new/${stem}/chr_${stem}_${face ?? "normal"}.webp`;
}

// 会話用の差分だけ。スミさんの通常顔もVS専用とし、ココタンの通常顔だけ第1章と共用する。
const guestFaces = {
  sumi: ["normal", "smile"], samechan: ["smile", "ventriloquism"], maki: ["smile", "excited"],
  tsumugi: ["normal", "smile"], sai: ["smile"], hiyori: ["sad", "smile"],
  mashiro: ["normal", "smile", "surprise"], kumicho: ["smile", "smug"],
  rio: ["smile"], ayatori: ["smile"], pakki: ["smile", "excited"],
};
export function guestPortrait(id, face) {
  if (id === "pakki" && face === "normal") {
    return `img/sprites/character_variants/dot/${id}/chr_${id}_normal.webp`;
  }
  return guestFaces[id]?.includes(face) ? `img/ui/versus/dot/guests/${id}_${face}.webp` : null;
}

export const visitors = {
  naru: [
    {
      id: "hiyori", name: "ひより", who: "はじめのバイト先の元スタッフ",
      talk: [["hiyori", "元店員の票は ずるいでしょう？ 儚く 吸うだけにするね……", "sad"]],
      cheer: [["hiyori", "私も もうひと口だけ ……消えるのは そのあとで", "smile"]],
    },
    {
      id: "mashiro", name: "ましろ", who: "姉妹店の店員",
      talk: [["mashiro", "僕は 見てるだけ ……でも 重いのなら 吸うよぉ", "normal"]],
      cheer: [],
    },
    {
      id: "adam", name: "アダム", who: "EDENの店主",
      talk: [
        ["adam", "鳴切 いつもの割れたクッキーを頼む", "serious"],
        ["naru", "今 焼けたとこだよ ……ほら 半分な", "smile"],
        ["adam", "……俺のほうが 1グラム重いぞ", "smile"],
      ],
      cheer: [],
    },
  ],
  ageha: [
    {
      id: "samechan", name: "サメちゃん", who: "シーシャ屋SHISHARKの店主",
      puppet: { name: "コロちゃん", who: "サメちゃんの相棒" },
      talk: [["samechan", "敵情視察じゃ ……アイスが目当てではないぞ", "smile"],
        ["samechan", "側近は アイスが目当てである", "ventriloquism"]],
      cheer: [["samechan", "余の読みどおりである ……アイスを持て", "ventriloquism"]],
    },
    {
      id: "ayatori", name: "洞吹陣", who: "ほらふき",
      talk: [["ayatori", "実は 僕も審査員なんだ ……って言ったら 信じる？", "smile"]],
      cheer: [],
    },
    {
      id: "kumicho", name: "神崎竜二", who: "シーシャ屋・侠煙堂の店主",
      talk: [["kumicho", "姉貴に挨拶に来ただけなんでね ……アイスは自分で払いやす", "smile"]],
      cheer: [],
    },
  ],
  adam: [
    {
      id: "kumicho", name: "神崎竜二", who: "シーシャ屋・侠煙堂の店主",
      talk: [["kumicho", "総督 俺も 言いかけやした ……口は挟まねえのが筋でさ", "smile"]],
      cheer: [["kumicho", "総督に認めさせるたぁ 大したもんでさ あんちゃん", "smug"]],
    },
    {
      id: "tsumugi", name: "つむぎ", who: "tonariの常連",
      talk: [["tsumugi", "……票は 入れません はじめさんに 甘くなるので", "smile"]],
      cheer: [],
    },
    {
      id: "naru", name: "なる", who: "KEMURIYAの店主",
      talk: [
        ["naru", "アダムさん 差し入れの弁当も二種類あるぞ 肉と魚 どっちだ？", "smile"],
        ["adam", "……半分ずつだ", "serious"],
      ],
      cheer: [],
    },
  ],
  minto: [
    {
      id: "rio", name: "凛想", who: "フレーバーの仕入れ先",
      talk: [["rio", "どっちの葉も うちの商品だよ ……楽しみだね モルモットくん", "smile"]],
      cheer: [],
    },
    {
      id: "kuraudo", name: "†黒羅雨℃†", who: "V系シーシャ屋の店長",
      talk: [
        ["kuraudo", "俺は観客だ 票は入れない", "serious"],
        ["hajime", "さっきの「歯磨き粉じゃなーい！」 クラウドさんが一番声出てましたよ"],
        ["kuraudo", "……一拍 早く入った", "serious"],
      ],
      cheer: [],
    },
  ],
};

export const visitorOf = shop => visitors[shop];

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
export const judgePortrait = guest => guest.portrait ?? (guest.code ? shadow(guest.id) : `img/ui/face_icons/new/face_${characterArtStem(guest.id)}.webp`);
