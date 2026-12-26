// 通信は気持ちを示す6つのIDだけ。声と表情は送った席のキャラで決まる。
export const STAMPS = {
  hajime: {
    hello: ["お願いします", "smile"],
    wow: ["いい煙だ！", "surprise"],
    gg: ["ありがとう！", "excited"],
    ready: ["よし、完璧！", "smug"],
    oops: ["やらかした…", "sad"],
    come: ["どうです？", "serious"],
  },
  naru: {
    hello: ["よう！", "smile"],
    wow: ["やるじゃん！", "surprise"],
    gg: ["またやろうぜ", "smile"],
    ready: ["決まったぜ！", "excited"],
    oops: ["しくじった…", "sad"],
    come: ["かかってこい", "serious"],
  },
  ageha: {
    hello: ["いくよー！", "smile"],
    wow: ["マジうまっ！", "surprise"],
    gg: ["ありがとー♪", "smile"],
    ready: ["アガるー！", "smile"],
    oops: ["やっちゃった", "sad"],
    come: ["勝っちゃうよ", "serious"],
  },
  adam: {
    hello: ["来たな", "serious"],
    wow: ["見事だ", "normal"],
    gg: ["良い勝負だ", "smile"],
    ready: ["これが原点だ", "intense"],
    oops: ["なんだと…！", "surprise"],
    come: ["受けて立つ", "serious"],
  },
  minto: {
    hello: ["よろしくね♡", "wink"],
    wow: ["おかわり♡", "smile"],
    gg: ["ありがとっ♡", "smile"],
    ready: ["自信あるもん", "normal"],
    oops: ["えーっ！？", "surprise"],
    come: ["覚悟してね♡", "wink"],
  },
  dr_charcoal: {
    hello: ["やあ、どうも", "smile"],
    wow: ["いい熱だ！", "normal"],
    gg: ["いい勝負だね", "smile"],
    ready: ["計算通りだ", "serious"],
    oops: ["計算違いだ！", "surprise"],
    come: ["試してみる？", "evil"],
  },
};
export const STAMP_WINDOW = 2000;
export const MAX_TAPS = 10;
export const validStamp = id => typeof id === "string" && Object.hasOwn(STAMPS.hajime, id);
