// 世界大会の実配合・提供温度・調整から表示を組み立てる。物語の台本は書き換えない。
import { DB } from "../core/data.js";
import { flavorFamilyGrams } from "../craft/score.js";
import { servedEvaluationLines, servedMixWords, servedStateLine } from "../craft/served-eval.js";
import { evaluationOf, feedbackLine } from "../craft/feedback.js";
import { careStartTemp } from "../craft/pull.js";
import { preferenceFit, SWEET_AIM } from "../craft/flavor-preference.js";

// taste: 方針が味の狙いを持つ時だけ、提供した一台の仕上がりで一言を添える（#3909。点・票は変えない）。
const PLANS = Object.freeze({
  sakura: { flavor: "sakura", label: "桜", aim: "香りを先に届ける" },
  peach: { flavor: "peach", label: "桃", aim: "甘さでやわらかく迎える", taste: SWEET_AIM },
  tea: { flavor: "black_tea", label: "茶", aim: "余韻を長く残す" },
});
const SWEET_TASTE_LINES = Object.freeze({
  match: "仕上がりの甘さは、狙いどおりに届いていた。",
  near: "仕上がりの甘さは、狙いにあと一歩だった。",
  off: "仕上がりの甘さは、狙いより控えめだった。",
  outside: "熱が合わず、狙った甘さは確かめきれなかった。",
});
const line = (text, speaker = "") => ({ speaker, face: speaker ? "normal" : "", text });
const HALL_HINTS = Object.freeze({
  moved: "冷房が止まった練習会場では、重くなりかけた所で炭を一つ離すと、重さが止まった。",
  waited: "冷房が止まった練習会場では、五分で一口目が重くなった。照明の下は、もっと早い。",
});
// 調整の前に「吸い心地を聞く」を選んだ回数で、作業着の客の最後の一言を足す（#5225・customerChecks）。
const CUSTOMER_LAST_WORDS = Object.freeze({
  thrice: "三度とも、俺の返事を待ってから炭を見たな。……気が楽だったよ",
  twice: "途中で二度、聞いてくれたな。答えるのも、悪くなかった",
  once: "途中で一度、聞いてくれたな。あれで、一息つけた",
  none: "途中、何も聞かれなかった。なのに、重くなる前に直ってた",
});
const CUSTOMER_LAST_LINE = "そうか。……札がなくても、また頼む";

export function chapterFourCraftAdvice(value, step) {
  const plan = PLANS[value.flags?._ch4_strategy];
  const read = value.flags?._ch4?.read || {};
  const hints = [];
  if (step === 1) {
    if (plan) hints.push(`出発前の方針：${plan.label}で${plan.aim}。配合と温度帯を確かめよう。`);
    if (read.ch4_dubai_souq) hints.push("スークで触れた香りを思い出し、混ぜる葉の特徴を見比べる。");
  }
  if ([6, 9, 10].includes(step) && read.ch4_stranger_second) {
    hints.push("路地裏では、換気が変わると熱も変わった。前と同じ手順でも、今の温度と吸い心地を確かめよう。");
  }
  if ([9, 10].includes(step) && read.ch4_stranger_third) hints.push("前夜の『明日の私に、出してくれ』。さっきの一口をそのまま正解にしない。");
  // 練習会場で冷房が止まった時に選んだ手（#5225）。一度目の調整の前に一言だけ返す。
  if (step === 9 && value.flags?._ch4_hall_coal_moved) hints.push(HALL_HINTS.moved);
  else if (step === 9 && value.flags?._ch4_hall_waited) hints.push(HALL_HINTS.waited);
  return hints;
}

export function chapterFourCustomerLines(cs, round) {
  const care = round === 1 ? null : cs.careHistory?.[round - 2] ?? cs.care;
  const temp = careStartTemp({ ...cs, care, careRound: round });
  return [line(`調整${round}回目の前に、吸い心地を確かめた。`),
    line(servedStateLine({ ...cs, pull: { ...cs.pull, temp } }))];
}

export function chapterFourPlanReview(value, cs) {
  const plan = PLANS[value.flags?._ch4_strategy];
  if (!plan) return "";
  const grams = flavorFamilyGrams(cs.mix, plan.flavor, DB.flavorById);
  const total = Object.values(cs.mix || {}).filter(g => Number.isFinite(g) && g > 0).reduce((a, b) => a + b, 0);
  return grams > 0
      ? `出発前に選んだ${plan.label}は${grams}g、配合の${Math.round(100 * grams / Math.max(1, total))}%。${plan.aim}方針を、この配合で試した。`
      : `出発前は${plan.label}を考えていたが、本番では使わず、別の配合で出した。`;
}

/** 方針の味の狙いに、提供した一台が届いたか（桃だけ）。方針の葉を使わなかった・提供の記録が無い時は空。 */
export function chapterFourPlanTaste(value, cs) {
  const plan = PLANS[value.flags?._ch4_strategy];
  if (!plan?.taste || flavorFamilyGrams(cs.mix, plan.flavor, DB.flavorById) <= 0) return "";
  return SWEET_TASTE_LINES[preferenceFit(cs, plan.taste)?.fit] || "";
}

export function chapterFourReviewLines(value, cs) {
  const lines = cs.pullDone && !cs.pull?.failed ? servedEvaluationLines(cs) : [];
  const plan = chapterFourPlanReview(value, cs);
  if (plan) lines.push(line(plan));
  const taste = chapterFourPlanTaste(value, cs);
  if (taste) lines.push(line(taste));
  for (const [index, care] of (cs.careHistory || []).entries()) {
    const evaluation = evaluationOf(care.score);
    lines.push(line(`調整${index + 1}回目：${evaluation.mark}　炭交換${care.coals || 0}個`));
    lines.push(line(feedbackLine("da_silva", "care", evaluation), "da_silva"));
  }
  if (value.flags?._ch4?.read?.ch4_stranger_second && cs.careHistory?.length) {
    const marks = cs.careHistory.map(care => evaluationOf(care.score).mark).join(" → ");
    lines.push(line(`路地裏で確かめた、熱が変わった後の一口。本番の調整は ${marks}。`));
  }
  if (cs.failed) lines.push(line(`${{ burnt: "葉が焦げた", cold: "炭の熱が尽きた", leaf: "葉の香りが抜け切った" }[cs.failed] || "煙が止まった"}。道具を置いて、一台を確かめる。`));
  return lines;
}

/**
 * 固定の自分の操作描写（ブロンドをほぐす〜炭を一つ離す）だけを、完了した一台の味と熱の2行に差し替える。
 * 配合%・調整マーク・太陽の講評は直前の結果モーダルに任せ、ここでは成績表を繰り返さない。
 * 客が最後の一口を終えて香りを尋ねたら、本番の配合で答える。
 */
export function chapterFourFinalDialogue(source, value, cs) {
  const start = source.lines.findIndex(row => row.text === "俺は普通のブロンドをほぐす。和の配合は、何度も試したものだ。");
  const end = source.lines.findIndex(row => row.text?.startsWith("ふと視線を感じた。"));
  const served = cs.pullDone && !cs.pull?.failed ? servedEvaluationLines(cs) : [];
  const lines = start >= 0 && end > start ? [...source.lines.slice(0, start), ...served, ...source.lines.slice(end)] : served;
  const mix = served.length ? servedMixWords(cs) : null;
  const words = chapterFourCustomerLastWords(cs);
  return { ...source, lines: lines.flatMap(row => {
    if (row.cue === "ch4_customer_mix" && mix) return { ...row, text: `${mix}です` };
    if (row.text === CUSTOMER_LAST_LINE && words) return [row, line(words, "customer")];
    return row;
  }) };
}

/** 調整の前に吸い心地を聞いた回数から、作業着の客の最後の一言を選ぶ。記録の無い保存は空（台本どおり）。 */
export function chapterFourCustomerLastWords(cs) {
  const checks = (cs?.customerChecks || []).filter(value => typeof value === "boolean");
  if (!checks.length) return "";
  const asked = checks.filter(Boolean).length;
  return [CUSTOMER_LAST_WORDS.none, CUSTOMER_LAST_WORDS.once, CUSTOMER_LAST_WORDS.twice, CUSTOMER_LAST_WORDS.thrice][Math.min(asked, 3)];
}

/** 敗北でも、未完了の提供や「最後まで吸いたくなる」という固定の成功評価を捏造しない。 */
export function chapterFourDefeatDialogue(source, value, cs) {
  return { ...source, lines: [...chapterFourReviewLines(value, cs), ...source.lines.slice(2)] };
}
