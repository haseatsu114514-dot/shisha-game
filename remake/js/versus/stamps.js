// 通信には定型IDだけを使う。文言と表情は両端末で同じ表から引く。
export const STAMPS = {
  hello: ["よろしく", "smile"],
  gg: ["対戦ありがとう", "smile"],
  ready: ["いいのできた", "excited"],
  win: ["これは勝った", "smug"],
  wow: ["うまい！", "surprise"],
  smoke: ["いい煙", "smile"],
  oops: ["やらかした…", "sad"],
  wait: ["ま、待って", "surprise"],
  show: ["どうだ？", "smug"],
  come: ["かかってこい", "serious"],
  think: ["ふむふむ", "normal"],
  fog: ["煙たい…", "sad"],
};
export const COOLDOWN = 3000;
export const validStamp = id => typeof id === "string" && Object.hasOwn(STAMPS, id);
