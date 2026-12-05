export const TETSUKO_VOICE_LEVEL = 3;

const GREETING = {
  calm: "来た。となり、あけておいたよ。",
  sleepy: "来たのは知ってる。目を開けるのは、あとで。",
  playful: "きょうは先につかまえるからね。",
  clingy: "そうそう、そっちじゃなくて、こっちに座って。",
  grumpy: "遅かった。……まあ、来たからいいけど。",
};

const CARE = {
  pet: "そこ。手を止めるのは、まだ。",
  brush: "背中のつづき、まだでしょ。",
  treat: "この匂い。待ってた。",
  catch: "つかまえた。しばらく、わたしのね。",
  miss: "今のは、見送ってあげたの。",
  watch: "見てていいよ。わたしは寝るから。",
  leave: "そこまで送る。その先は自分で帰ってね。",
};

const WISH = {
  pet: "手、あいてる？ ここ、なでて。",
  play: "そこのひょろひょろ、動かして。",
  brush: "あのブラシ。もう知ってるでしょ。",
  treat: "おやつの音がした気がする。",
  watch: "何もしないで。となりにいて。",
  decor: "あそこに、なにか置いてほしいな。",
};

/** 保存済みのなかよしが肉球3つに届くと、ふれあいの反応に心の声が出る。 */
export function tetsukoThought(session, reaction) {
  if (session.bondLevel < TETSUKO_VOICE_LEVEL || !reaction || reaction.line) return "";
  if (reaction.warn || reaction.drop || reaction.ignored) return "いまはさわらないで。となりにいるのは、いいよ。";
  if (reaction.kind === "open") return GREETING[session.mood] || "";
  if (reaction.id === "ask") return WISH[session.wish?.kind] || "";
  if (reaction.pose === "lap") return "あったかい。きみ、しばらく動かないでね。";
  return CARE[reaction.kind] || "";
}
