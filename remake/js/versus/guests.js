// 会話に顔を出すゲスト（本編の人物）と、名前のない常連の影絵。審査をするのは、店の常連だけ（rules.js）。
// 一本の通しなので、店ごとのゲストは固定。二人とも票は入れない。
// who＝名前に添える肩書き。はじめか、その店とのつながりを一言で。puppet＝腹話術（表情 ventriloquism）の間に話している相棒。
// talk＝対戦前の会話でその人が来ている回だけ入る掛け合い、cheer＝はじめが勝った後のひとこと（どちらも話者・本文・表情。script.js の ["guest"] に入る）。
// 次の行が常連のひとことになる店では、画面に店主が残るように店主の台詞で終える。
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";
import { characterArtStem } from "../core/portrait-resolver.js";

// 選手の立ち絵。目の位置と身長は元絵の896×1200の座標に合わせてある。
// 表情を指定しない選択札・記念カード・タイトルは同じ絵を使う。
const expressions = { hajime: "serious", naru: "smile", ageha: "normal", adam: "serious", minto: "wink", dr_charcoal: "serious", dark_mecha: "serious" };
export const hasDotPortrait = id => Object.hasOwn(expressions, id);
export function selectionPortrait(id, face = expressions[id]) {
  // クラウドは本編の立ち絵を使い、顔札やスタンプも同じ原画にそろえる。
  if (id === "kuraudo") {
    const stem = characterArtStem(id);
    return `img/sprites/character_variants/new/${stem}/chr_${stem}_${face ?? "serious"}.webp`;
  }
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

// 会話用の差分だけ。選手や投票札には加えず、第1章の通常絵は同じファイルを参照する。
const guestFaces = {
  sumi: ["smile"], samechan: ["smile", "ventriloquism"], maki: ["smile", "excited"],
  tsumugi: ["normal", "smile"], sai: ["smile"], hiyori: ["sad", "smile"],
  mashiro: ["normal", "smile", "surprise"], kumicho: ["smile", "smug"],
  rio: ["smile"], ayatori: ["smile"], pakki: ["smile", "excited"],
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
      id: "hiyori", name: "ひより", who: "はじめのバイト先の元スタッフ",
      talk: [["hiyori", "元店員が票入れたら ずるいですもんね 今日は吸う専で", "smile"]],
      cheer: [],
    },
    {
      id: "mashiro", name: "ましろ", who: "姉妹店の店員",
      talk: [["mashiro", "僕は作る側だから 今日は見学です", "normal"]],
      cheer: [],
    },
  ],
  ageha: [
    {
      id: "samechan", name: "サメちゃん", who: "シーシャ屋SHISHARKの店主",
      puppet: { name: "コロちゃん", who: "サメちゃんの相棒" },
      talk: [["samechan", "わしが票を入れたら 店同士の喧嘩になるじゃろ 余もそう申しておる", "smile"]],
      cheer: [],
    },
    {
      id: "ayatori", name: "ほらふき", who: "ほらふき",
      talk: [["ayatori", "俺が審査したら 全員優勝になっちゃうからさ", "smile"]],
      cheer: [],
    },
  ],
  adam: [
    {
      id: "kumicho", name: "神崎竜二", who: "組長",
      talk: [["kumicho", "よその店の勝負に 口は挟まねえ それがスジだ", "smile"]],
      cheer: [],
    },
    {
      id: "tsumugi", name: "つむぎ", who: "tonariの常連",
      talk: [["tsumugi", "あ ……ここにも 通ってますけど ……tonariと はじめさんが 好きすぎるので ……票は 入れません", "normal"]],
      cheer: [],
    },
  ],
  minto: [
    {
      id: "rio", name: "凛想", who: "フレーバーの仕入れ先",
      talk: [["rio", "どちらのお店も 取引先なので 票は入れられません", "smile"]],
      cheer: [],
    },
    {
      id: "sumi", name: "スミさん", who: "はじめの師匠",
      talk: [["sumi", "師匠が弟子に票入れたら 勝負になんねえだろ 黙って見てる", "smile"]],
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
