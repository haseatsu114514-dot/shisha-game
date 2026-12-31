// 通信は気持ちを示す6つのIDだけ。台詞と専用の絵は送った席のキャラで決まる。
export const STAMPS = {
  hajime: {
    hello: "お願いします",
    wow: "いい煙だ！",
    gg: "ありがとう！",
    ready: "よし 完璧！",
    oops: "やらかした…",
    come: "どうです？",
  },
  naru: {
    hello: "よう！",
    wow: "やるじゃん！",
    gg: "またやろうぜ",
    ready: "決まったぜ！",
    oops: "しくじった…",
    come: "かかってこい",
  },
  ageha: {
    hello: "いくよー！",
    wow: "マジうまっ！",
    gg: "ありがとー♪",
    ready: "アガるー！",
    oops: "やっちゃった",
    come: "勝っちゃうよ",
  },
  adam: {
    hello: "来たな",
    wow: "見事だ",
    gg: "良い勝負だ",
    ready: "これが原点だ",
    oops: "なんだと…！",
    come: "受けて立つ",
  },
  minto: {
    hello: "よろしくね♡",
    wow: "おかわり♡",
    gg: "ありがとっ♡",
    ready: "自信あるもん",
    oops: "えーっ！？",
    come: "覚悟してね♡",
  },
  kuraudo: {
    hello: "……よろしく",
    wow: "いい余韻だ",
    gg: "また一緒に",
    ready: "今だな",
    oops: "……早かった",
    come: "聴き比べよう",
  },
  dr_charcoal: {
    hello: "やあ どうも",
    wow: "いい熱だ！",
    gg: "いい勝負だね",
    ready: "計算通りだ",
    oops: "計算違いだ！",
    come: "試してみる？",
  },
};
export const STAMP_WINDOW = 2000;
export const MAX_TAPS = 10;
export const validStamp = id => typeof id === "string" && Object.hasOwn(STAMPS.hajime, id);
