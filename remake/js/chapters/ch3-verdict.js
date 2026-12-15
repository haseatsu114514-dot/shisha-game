// 全国大会の調整〜決着の台本を、実際の調整履歴（炭を替えたか・客の様子）と前日の方針に合わせて差し替える。
// 台本の正本（ch3_main.json）は変えず、読む直前に行の文だけ置き換える。履歴が無い旧セーブは正本のまま読む。
import { preferenceFit, SWEET_AIM } from "../craft/flavor-preference.js";

const STRATEGY_LINES = {
  aroma: "（前の夜に決めた、最初の香りをはっきり届けること。揺れても、そこは自分で確かめ直せた）",
  light: "（前の夜に決めた、ゆっくり吸える軽さ。客が長く吸ってくれたのが、その答えだと思いたい）",
  sweet: "（前の夜に決めた、甘い余韻を残すこと。最後の一口まで、そこを見て動けた）",
};
// 「甘い余韻」は、提供した一台の甘い印象で言い分ける（#3909。点・票は変えない）。提供の記録が無い旧セーブは上の一行のまま。
const SWEET_RESULT_LINES = {
  near: "（前の夜に決めた、甘い余韻を残すこと。甘さはあと一歩。でも、最後まで見て動けた）",
  off: "（前の夜に決めた、甘い余韻を残すこと。甘さは、狙ったところまで届かなかった）",
  outside: "（前の夜に決めた、甘い余韻を残すこと。熱が合わず、甘さを確かめきれなかった）",
};

function strategyLine(key, craft) {
  if (key !== "sweet") return STRATEGY_LINES[key];
  return SWEET_RESULT_LINES[preferenceFit(craft, SWEET_AIM)?.fit] || STRATEGY_LINES.sweet;
}

// 調整1回分の記録から「炭を替えたか」と温度の落ち着き先を読む。
function careOf(record) {
  if (!record || typeof record !== "object") return null;
  return { moved: (record.coals || 0) > 0, over: !!record.over, under: !!record.under };
}

function customerLine({ moved, over, under }) {
  if (moved) return over ? "熱いけど、香りが立ってる。もう少し様子を見たいな"
    : under ? "替えてもらったのに、まだ少し薄いかな。でも嫌じゃない"
    : "戻ってきた。さっきより吸いやすい、ずっと吸ってたい";
  return over ? "まだ少し熱いけど、ゆっくり吸えば大丈夫そう"
    : under ? "だんだん穏やかになってきた。もう少し濃くてもいいかも"
    : "このくらいなら、もう少し吸ってたい";
}

// S7: 客に一口の感想を聞いた直後の答え。手を動かす前の様子なので、後の感想（customerLine）と食い違わないようにする。
function customerAnswer({ moved, over }) {
  return moved ? "……熱くはないです。でも、最初より遠くなったかも"
    : over ? "……少し熱いです。軽くは、ないかな"
    : "……熱くはないです。軽いけど、嫌な軽さじゃない";
}

// 掛け合いの改稿で分岐を失わないよう、台詞の本文ではなく台本の行IDで差し替える。
function replaceLines(lines, texts) {
  return lines.map(line => Object.hasOwn(texts, line.id) ? { ...line, text: texts[line.id] } : line);
}

export function adjustmentLines(lines, craft) {
  const care = careOf(craft?.careHistory?.[0]);
  if (!care) return lines;
  const action = care.moved ? {
    ch3_heat_choice: "客の答えを、煙の色と照らす。消耗した炭を替え、熱を戻した。",
    ch3_wait: "客が息を継ぐ。俺は吸い口を渡し、煙の戻りを見た。",
    ch3_trick_reply: "……替えたのに、僕に釣られたわけじゃないんだ。悔しいなあ",
    ch3_volk_note: "……今の炭替えの判断、記録していいか",
  } : {
    ch3_reach: "綾取のチョコの苦みがまだ鼻に残る。自分の煙が薄く思え、炭に手が伸びかけた。",
    ch3_tell: "……うん。手が出かけた",
  };
  return replaceLines(lines, {
    ...action,
    ch3_customer_answer: customerAnswer(care),
    ch3_customer_after: customerLine(care),
  });
}

export function resultLines(lines, craft, strategyKey) {
  const moved = craft?.careHistory?.some(record => careOf(record)?.moved);
  const out = moved ? replaceLines(lines, {
    ch3_heat_recap: "君は炭を替えた。自分で決めて。……煙幕で言った甘さの話は、本当だよ",
    ch3_hajime_recap: "客の様子を見て、必要な分だけ替えました。動かすのも待つのも、俺が選べた",
  }) : lines;
  const strategy = strategyLine(strategyKey, craft);
  if (!strategy) return out;
  const at = out.findIndex(line => line.id === "ch3_hajime_recap");
  if (at < 0) return out;
  return [...out.slice(0, at + 1), { speaker: "hajime", face: "normal", text: strategy }, ...out.slice(at + 1)];
}

// 敗退時の一言も、待ったのか替えたのかで振り返りを変える。
export function defeatLines(lines, craft) {
  const history = (craft?.careHistory || []).map(careOf).filter(Boolean);
  if (!history.length || history.some(care => care.moved)) return lines;
  return replaceLines(lines, { ch3_defeat_recap: "……待つだけじゃなく、替えてもよかった気がする" });
}
