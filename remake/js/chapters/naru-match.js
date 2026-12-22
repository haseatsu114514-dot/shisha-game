// DAY7 の、なるとの一台勝負（#1089・#5938）。はじめが地図の「VS」からKEMURIYAへ挑みに行き、店の常連3人が票を入れる。
//   勝負の本体は地図の一台勝負と同じ（daily/rival-battle.js）。ここには第1章だけの強さと、tonariに戻った後の講評の材料を置く。
//   旧版（スミさんがなるをtonariへ呼び、自分で審査する流れ）を読み始めた保存は、その流れのまま最後まで進める。
//   はじめの一台は実制作の値（穴あけ・熱管理・仕上がり・2回の調整）だけで点を出す。
//   なるの一台は操作しないので、「基礎が異常に堅い」を数値にした固定の基準点と比べる。
// 費用・在庫・好感度・本大会の審査員と票には触れない。結果は講評の分かれ道にだけ使う。
import { temperatureBands, isIdealTemperature } from "../craft/temperature-model.js";

// なる側の基準点。total はリハーサルの good 境界（68）より少し上、heat は堅い熱の芯。
export const NARU_MATCH_BASELINE = Object.freeze({ total: 74, heat: 80 });
// 基準点からこの幅の内側は引分け。
export const NARU_MATCH_DRAW_MARGIN = 4;

/** 旧版の中間準備を読み始めた保存。挑みに行く流れへは切り替えない。 */
export const legacyMidPreparation = mid => !!mid && !mid.duel
  && !!(mid.introRead || mid.inviteRead || mid.practiceDone || mid.feedbackRead);

/** スミさんに背中を押されてから、最初の勝負が付くまで。地図のKEMURIYAに「VS」を出す。 */
export function naruDuelOpen(s) {
  const mid = s?.flags?._ch1_mid;
  return (s?.chapter || 1) === 1 && !!mid?.duel && !!mid.sendoffRead && !mid.practiceDone;
}

/** 自分から挑んだ最初の勝負と講評を終えた。負けていれば、店での約束を待たずにまた挑める。 */
export const naruDuelDone = s => !!s?.flags?._ch1_mid?.duel && !!s.flags._ch1_mid.feedbackRead;

const avg = (...values) => { const f = values.filter(Number.isFinite); return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0; };

// 実制作から勝敗と講評の材料を決める。保存してLOAD後も同じ講評を出すため、純粋な値だけ返す。
// shisha は呼び出し側の computeShisha(cs)（仕上がりの点）。
export function judgeNaruMatch(cs, shisha = null) {
  if (!cs || cs.failed) return { result: "lose", score: 0, heat: "failed", served: "unknown", failed: true };
  const quality = shisha?.craftQuality;
  const score = Math.round(avg(cs.holes?.score, cs.heat?.score, quality, cs.careHistory?.[0]?.score, cs.careHistory?.[1]?.score));
  const diff = score - NARU_MATCH_BASELINE.total;
  const result = diff >= NARU_MATCH_DRAW_MARGIN ? "win" : diff <= -NARU_MATCH_DRAW_MARGIN ? "lose" : "draw";
  const heat = Number.isFinite(cs.heat?.score) && cs.heat.score >= NARU_MATCH_BASELINE.heat ? "hajime" : "naru";
  let served = "unknown";
  const temp = cs.pull?.temp;
  if (Number.isFinite(temp)) {
    const bands = temperatureBands(cs);
    served = isIdealTemperature(temp, bands) ? "ideal" : temp > bands.ideal[1] ? "hot" : "cold";
  }
  return { result, score, heat, served, failed: false };
}

// 挑みに行った勝負の、KEMURIYAでの結び。
export const naruDuelResultLines = (dialogue, match) =>
  dialogue?.branches?.[match.failed ? "failed" : match.result] || [];

// tonariに戻ってからの講評。戦績の報告 → 熱 → 提供の温度 → スミの締め。
export function naruDuelReviewLines(dialogue, match) {
  const b = dialogue?.branches || {};
  const parts = match.failed ? ["result_failed"] : [`result_${match.result}`, `heat_${match.heat}`, `served_${match.served}`];
  return [...parts.flatMap(key => b[key] || []), ...(dialogue?.lines || [])];
}

// 旧版の講評の組み立て。共通の頭 → 勝敗 → 熱 → 提供 → なるの反応と退店 → スミの締め。
export function naruMatchReviewLines(dialogue, match) {
  const b = dialogue?.branches || {};
  const pick = (key) => b[key] || [];
  return [
    ...pick(match.failed ? "open_failed" : "open"),
    ...pick(`heat_${match.heat}`),
    ...(match.failed ? [] : pick(`served_${match.served}`)),
    ...pick(`result_${match.result}`),
    ...pick(`naru_${match.result}`),
    ...(dialogue?.lines || []),
  ];
}
