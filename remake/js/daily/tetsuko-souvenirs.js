// 裏口で見た猫を、次にその人と対面した時の一度きりの土産話にする。
import { state } from "../core/state.js";

const STORIES = Object.freeze({
  adam: ["double_apple", "赤と緑のぶち猫に会ったんだ。ダブアポって呼ばれててさ。", "赤と緑か。次に来たら、どっちの頬をこっちに向けたか見ておいてくれ。"],
  sumi: ["cardamom", "スミさん、黒いひげの猫が、てつこに先に小皿を譲ったんですよ。", "腹をすかせたやつが先だろ。そいつ、わかってるじゃねえか。"],
  naru: ["vanilla", "銀色の猫が、小皿を反対側から嗅ぎ直すんだ。なるを思い出したよ。", "片側からじゃ気づかないこともあるだろ。そいつとは話が合いそうだな。"],
  minto: ["mint", "黒とミント色の猫が、俺が見るとしっぽを上げて、もう一回振り向くんだ。", "それ、絶対かわいい角度を知ってる子じゃん。次はちゃんと撮ってきて？"],
  rio: ["blueberry", "濃い青の猫が片目だけ開けて、てつこの場所を空けてたんです。凛想さんにちょっと似てて。", "片目で足りたんでしょうね。隣に来てほしい子なら、足音でわかるもの。"],
  tsumugi: ["lavender", "肩に紫の花みたいなぶちがある猫、箱の角が浮くたびに押さえるんだ。", "押さえたあとは、ちゃんと収まりました？　……私もそこ、気になっちゃう。"],
  hiyori: ["peach", "桃色の猫が、俺が呼ぶ前に振り向いたんだ。しっぽの跳ね方まで、ひよりさんに似てた。", "はじめが誰か呼ぼうとするときって、先にちょっと息を吸うから。猫にもばれてる。"],
  samechan: ["spring", "青い猫に待ち伏せされたよ。こっちが油断するまで、白い前足だけ隠してるんだ。", "コロ、お仲間だよ。次に会ったら、どっちの待ち伏せが上手か勝負だね。"],
});
export function pendingCatSouvenir(value, who) {
  const story = STORIES[who], visitors = value?.flags?._tetsuko_time?.visitors;
  return story && Number(visitors?.visits?.[story[0]]) > 0 && !visitors?.told?.includes(story[0]) ? story : null;
}
const sharing = new WeakSet();
export async function shareCatSouvenir(who, { bg, signal } = {}) {
  const owner = state, story = pendingCatSouvenir(owner, who);
  if (!story || signal?.aborted || sharing.has(owner)) return false;
  sharing.add(owner);
  try {
    const { play } = await import("../vn/engine.js");
    if (owner !== state || signal?.aborted || !pendingCatSouvenir(owner, who)) return false;
    const [cat, opening, reply] = story;
    const key = "tetsuko_souvenir_" + cat;
    const result = await play({ dialogue_id: key, lines: [
      { speaker: "hajime", text: opening }, { speaker: who, face: "smile", text: reply },
    ] }, { bg, signal });
    if (owner !== state || signal?.aborted || result?.cancelled || !result?.visited?.includes(key)) return false;
    const visitors = owner.flags._tetsuko_time.visitors;
    visitors.told = [...new Set([...(visitors.told || []), cat])];
    return true;
  } finally { sharing.delete(owner); }
}
