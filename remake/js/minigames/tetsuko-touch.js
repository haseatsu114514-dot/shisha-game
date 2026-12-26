// そっと指を置いたときの返事。なでる前の合図なので、抽選も残り回数も進めない。
import { petLimit, sulky, joyHearts, PHOTO_HEARTS } from "./tetsuko-model.js";

const SIGNALS = {
  head: ["指の下に、てつこが頭をすべりこませた。", "額をこつん。指を押し返してくる。"],
  chin: ["鼻先で指を持ち上げて、あごを見せた。", "指にあごをのせたまま、動かない。"],
  back: ["指のほうへ、背中をぐっと丸めた。", "背中を向けて、ちらっと振り返った。"],
};
const SPOT = { head: "頭", chin: "あごの下", back: "背中" };

export function fingerReply(session, zone) {
  if (session.cat.pose === "lap")
    return { text: "膝の上で、指を抱えたまま寝息を立てている。", pop: "すぅ…" };
  if (sulky(session) || session.petStreak + 1 >= petLimit(session))
    return { text: "手前で指を止めると、しっぽの音も止んだ。", tip: "今はそっとしておこう。", pop: "……" };
  if (zone === "tail")
    return { text: "指が届く寸前に、しっぽの先が逃げた。", tip: "顔の近くで指を止めてみよう。", pop: "ひょい" };
  if (session.cat.face === "sleep" || session.cat.pose === "curl")
    return { text: "耳の先だけ、指のほうへぴくりと動いた。", tip: "起きるまで待ってみよう。", pop: "ぴくっ" };
  if (session.cat.pose === "tunnel")
    return { text: "トンネルの奥で、ごそっと音がした。", tip: "出てくるまで待ってみよう。", pop: "ごそっ" };
  if (session.cat.inside === "box" || session.cat.inside === "cage")
    return { text: "すきまから、そっと鼻を近づけてきた。", tip: "顔を出したら、頭をなでてみよう。", pop: "すんっ" };
  if (session.stage >= 3 && !session.petStreak && joyHearts(session) >= PHOTO_HEARTS)
    return { text: "指を離しても、頬が追いかけてくる。", tip: "そのままなでてみよう。", pop: "すんっ" };
  const spot = session.sweet;
  const text = session.stage === 0 ? "指の匂いを確かめて、少しだけ力を抜いた。"
    : SIGNALS[spot][session.sweetFound ? 1 : 0];
  return { text, tip: `${SPOT[spot]}をなでてみよう。「なでる」でも届くよ。`, spot, pop: session.stage ? "こつん" : "くんくん" };
}
