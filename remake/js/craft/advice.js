import { temperatureBands, isIdealTemperature, makerMixProfile } from "./temperature-model.js";
import { recordedTemperatureState, temperatureStateAtFinish } from "./temperature-records.js";
import { evaluationOf } from "./feedback.js";
import { careRecords } from "./tournament-format.js";
import { tastingAt } from "./tasting.js";
import { coalCount } from "./coals.js";

// 完了した有限の工程だけを比較する。未実施の0点や未知のキーを助言に使わない。
export const ADVICE_PARTS = ["holes", "heat", "shisha", "care1", "care2", "care3"];
export function weakestPart(parts = {}, completed = ADVICE_PARTS) {
  let weakest = null;
  for (const key of ADVICE_PARTS) {
    if (!completed.includes(key) || !Number.isFinite(parts?.[key])) continue;
    if (weakest === null || parts[key] < parts[weakest]) weakest = key;
  }
  return weakest;
}
/** 炭焼きの次の練習は、炭焼き結果の助言と同じ向き（早取り／遅取り）で示す（#2190 P03）。 */
export function heatPracticeOf(picks = []) {
  const list = Array.isArray(picks) ? picks : [];
  const early = list.some(p => ["raw", "early", "pre"].includes(p));
  const late = list.some(p => ["hot", "over"].includes(p));
  if (early && late) return "次の練習：フラッシュした炭から取り出そう。";
  if (late) return "次の練習：炭がフラッシュしたら、待たずに取り出そう。";
  if (early) return "次の練習：フラッシュの合図まで待ってから取り出そう。";
  return "次の練習：炭がフラッシュする取り頃を確かめよう。";
}

function holesPractice(holes) {
  if (holes?.holeSizes?.shallow > 0) return "次の練習：浅い穴を減らすため、針を押してから少し待って離そう。";
  if (holes && holes.sizeStab < Math.min(holes.evenness, holes.precision)) return "次の練習：穴の大きさを揃えるため、最初と同じ長さで針を離そう。";
  return "次の練習：穴あけは、針が目印に重なったところで押そう。";
}

function steamPractice(steam) {
  if (steam.hits >= 3) return "次の練習：同じ配合で蒸らし、雑念に囲まれる前にリフレッシュを使ってみよう。";
  return "次の練習：蒸らしでは雑念が近づく前に、心を空いている方へ動かそう。";
}

function temperaturePractice(cs, label, result, hot, cold) {
  if (!hot && !cold) return `次に変える一つ：${label}は温度計が適温帯に入ったところで仕上げよう。`;
  if (label === "提供") return `次に変える一つ：提供は${hot ? "左の青で下げ吸いを一口。少し下げて" : "右の赤で上げ吸いを一口。少し熱を戻して"}から仕上げよう。`;
  const count = result.coals;
  if (hot && count === 0) return `次に変える一つ：${label}は温度計が適温帯まで下がるのを待ってから、一口吸おう。`;
  if (hot) return `次に変える一つ：${label}は少し下げて仕上げられるよう、交換する炭を一つ減らそう。`;
  return count === coalCount(cs)
    ? `次に変える一つ：${label}は温度が落ちる前に、味を確かめる一口を始めよう。`
    : `次に変える一つ：${label}は少し熱を戻して仕上げられるよう、交換する炭を一つ増やそう。`;
}

export function improvementOf(cs) {
  const bands = temperatureBands(cs);
  const safeBonus = makerMixProfile(cs).safePullsBonus || 0;
  const rounds = [["提供", cs.pull, 3], ...careRecords(cs).map((care, i) => [`調整${i + 1}回目`, care, 2])];
  const excessLine = label => `次に変える一つ：${label}は吸う回数を減らし、後半の葉を残そう。`;
  const excessive = (result, safe) => Number.isFinite(result?.pulls) && !result.skipped && result.pulls > safe + safeBonus;
  // 完成できなかったときは終端の原因を直す。葉切れは前の工程での吸いすぎも見る。
  const failed = rounds.find(([, result]) => !result?.skipped && ["cold", "burnt", "leaf"].includes(result?.failed));
  if (failed) {
    const [label, result] = failed;
    if (result.failed === "cold") return `次に変える一つ：${label}は冷え切る前に炭を交換しよう。`;
    if (result.failed === "burnt") return `次に変える一つ：${label}は熱が上がり切る前に下げ吸いを試そう。`;
    const overpull = rounds.find(([, result, safe]) => excessive(result, safe));
    return overpull ? excessLine(overpull[0]) : `次に変える一つ：${label}で葉が尽きたので、次は適温に入った工程から吸い足さずに仕上げよう。`;
  }

  let weakest = null;
  const consider = (score, line) => {
    if (!weakest || score < weakest.score) weakest = { score, line };
  };
  // 合成点ではなく各工程の値を比べる。旧記録は穴と炭の正の部分点まで使う。
  let recorded = false;
  for (const [key, practice] of [["holes", holesPractice], ["heat", heat => heatPracticeOf(heat?.picks)], ["steam", steamPractice]]) {
    const result = cs[key];
    if (result?.skipped || result?.failed || result?.zeroSteam || (key === "holes" && cs.foilSkipped)) continue;
    const savedScore = cs.parts?.[key];
    const score = result?.score ?? (key !== "steam" && savedScore > 0 ? savedScore : undefined);
    if (!Number.isFinite(score)) continue;
    recorded = true;
    if (evaluationOf(score).kind !== "just") consider(score, practice(result));
  }
  // 同点は工程順。終了時の成否を、後から狭まった適温帯で覆さない。
  for (const [label, result, safe] of rounds) {
    if (!result || result.skipped) continue;
    const { temp, score } = result;
    const known = recordedTemperatureState(result);
    const measured = Number.isFinite(temp);
    const ideal = known ?? (measured && isIdealTemperature(temp, bands));
    if (result.attack !== true && measured && !ideal) {
      const hot = known === null ? temp > bands.ideal[1] : result.over ?? temp > bands.ideal[1];
      const cold = known === null ? temp < bands.ideal[0] : result.under ?? temp < bands.ideal[0];
      consider(Number.isFinite(score) ? score : 65, temperaturePractice(cs, label, result, hot, cold));
    } else if (excessive(result, safe)) {
      consider(Number.isFinite(score) ? score : 65, excessLine(label));
    } else if (ideal || result.attack === true) {
      if (result.failed || !Number.isFinite(score)) continue;
      recorded = true;
      if (label === "提供" && !result.attack && result.optimal === false && result.pulls > 0 && result.justs === 0 && evaluationOf(score).kind !== "just") {
        consider(score, "次の練習：吸い出しで温度を保ちたい一口は、中央のキープの芯で針を止めよう。");
      }
    }
  }
  const canRepeat = recorded && !rounds.some(([, result]) => result?.failed);
  const last = tastingAt(cs, rounds.length);
  if (!weakest && last?.heat === "ideal" && last.faded && cs.pack === "fluffy") {
    return "次に変える一つ：後半も香りを残すなら、次は均等に詰めてみよう。";
  }
  return weakest?.line || (canRepeat ? "次の練習：同じ手順でもう一台作り、今回の仕上がりを再現しよう。" : "");
}

/** 結果カード共通の講評。旧セーブに残った配合の指摘は使わない。 */
export function craftReviewLines(cs) {
  if (!cs) return [];
  const effect = cs.preparationNote && `効いたもの　${cs.preparationNote}`;
  return [effect, goodPointOf(cs), improvementOf(cs)].filter(text => typeof text === "string" && text);
}

// 2026-12-12 オーナー（GPR01・GPR02）「炭をしっかり焼くのはシーシャ作りで当たり前のこと　なのでそういうのは除いて温度管理とか
// 他の選手と比べると印象に残ったとか、安定してたとかそういう技術を褒められたように感じるコメントのみにして」
// 「ランクが高いほどテンション高いコメントに」。
// 炭焼き・穴あけ・蒸らしは褒める対象にしない（全工程の安定を測る時だけ数える）。言い回しは制作ランクの4段
// （B以下・A・S・SS/SSS）。最上位だけ会場のほかの台と比べて褒める。結果カードで2行に収まる長さ（本文26字まで）。
export const GOOD_POINT_LINES = Object.freeze({
  steady: ["提供から最後の調整まで、温度を保てた。", "最後の一口まで、味の輪郭がぶれなかった。",
    "最後の一口まで温度がぶれない、見事な温度管理！", "温度が最後まで一切ぶれない。会場随一の安定感！"],
  stable: ["どの工程も崩さず、同じ調子で作り切れた。", "最初から最後まで、手つきに迷いがなかった。",
    "どの工程も高い精度でそろった、安定の一台！", "全工程が高水準でそろう、ほかを寄せつけない完成度！"],
  recovery: ["崩れた熱を、最後の調整で立て直せた。", "崩れかけた熱を、最後にきっちり立て直した。",
    "崩れかけた熱を最後に立て直す、見事な修正力！", "土壇場で熱を完璧に立て直す、会場もうなる腕前！"],
  finish: ["最後の調整で、熱を適温に整えられた。", "最後の調整で、熱をきっちり合わせてきた。",
    "最後の一手で熱をぴたりと合わせる、鮮やかな仕上げ！", "最後の一手で熱を完璧に決めた。会場随一の仕上げ！"],
  serve: ["一口目を、適温で出せた。", "一口目から、温度をぴたりと合わせてきた。",
    "一口目で温度をぴたりと決める、冴えた提供！", "一口目から温度が完璧。会場でいちばんの立ち上がり！"],
  // 適温に届かなかった時は、提供と調整のうち一番よかった回を比べて認める（「適温」「成功」とは言わない）。
  best: ["{label}で、熱の読みがいちばん良かった。", "{label}の熱の読みが、光っていた。",
    "{label}の熱の読みが、ひときわ光った！", "{label}の熱の読みは、会場でも指折りだった！"],
});
/** 褒め方の熱量（0: B以下・不明、1: A、2: S、3: SS・SSS）。確定したランクが無い時は総合点の D〜S の境目で読む。 */
export function goodPointTier(cs) {
  const grade = typeof cs?.rank === "string" ? cs.rank
    : Number.isFinite(cs?.total) ? (cs.total >= 90 ? "S" : cs.total >= 80 ? "A" : "B") : null;
  return grade === "SS" || grade === "SSS" ? 3 : grade === "S" ? 2 : grade === "A" ? 1 : 0;
}

/** 実際に完了した工程から一つだけ認める。未記録の成功は推測しない。 */
export function goodPointOf(cs) {
  if (!cs) return "";
  const bands = temperatureBands(cs);
  const recorded = result => Number.isFinite(result?.score) && result.score > 0 && !result.failed && !result.skipped;
  const good = result => temperatureStateAtFinish(result, bands) === true;
  const missed = result => !!result?.failed || temperatureStateAtFinish(result, bands) === false;
  const care = careRecords(cs);
  const tier = goodPointTier(cs);
  const line = (kind, label = "") => `今回よかったこと：${GOOD_POINT_LINES[kind][tier].replace("{label}", label)}`;
  if (good(cs.pull) && care.every(good)) return line("steady");
  // 全工程の安定（準備の工程も数える）。4工程以上を記録し、どれも75点以上で差が12点以内。
  const scores = [cs.holes, cs.heat, cs.steam, cs.pull, ...care].filter(recorded).map(result => result.score);
  if (scores.length >= 4 && Math.min(...scores) >= 75 && Math.max(...scores) - Math.min(...scores) <= 12) return line("stable");
  if (good(care.at(-1))) return line(missed(cs.pull) || care.slice(0, -1).some(missed) ? "recovery" : "finish");
  if (good(cs.pull)) return line("serve");
  // 同点なら工程順の先頭を選ぶ。低い点を「成功」「適温」と言い換えない。
  let best = null;
  for (const entry of [["提供", cs.pull], ...care.map((result, i) => [`${i + 1}回目の調整`, result])]) {
    if (recorded(entry[1]) && (!best || entry[1].score > best[1].score)) best = entry;
  }
  return best ? line("best", best[0]) : "";
}
