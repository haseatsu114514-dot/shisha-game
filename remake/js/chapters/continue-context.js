import { careRounds } from "../craft/tournament-format.js";
import { ADVICE_PARTS } from "../craft/advice.js";

// 敗因・順位・工程の得点は、時間制限・短縮・連敗の記録（data-reason 等）にだけ使う。
// 2026-11-07 オーナー指示（#2524）: 台詞は敗因に絡めない。どの負け方でも台本の文をそのまま出す。
const REASON_KEYS = ["burnt", "cold", "leaf", "rank"];
const ordinal = n => Number.isInteger(n) && n > 0 ? n : 1;
export function normalizeContinueContext(context = {}) {
  context ||= {};
  const reason = REASON_KEYS.includes(context.reason) ? context.reason : "rank";
  const completedParts = ADVICE_PARTS.filter(key => Array.isArray(context.completedParts) && context.completedParts.includes(key)
    && Number.isFinite(context.parts?.[key]));
  return Object.freeze({ chapter: context.chapter, reason,
    rank: Number.isInteger(context.rank) && context.rank > 0 && context.rank <= 4 ? context.rank : null,
    phase: typeof context.phase === "string" ? context.phase : null,
    parts: Object.freeze(Object.fromEntries(completedParts.map(key => [key, context.parts[key]]))),
    completedParts: Object.freeze(completedParts), lossOrdinal: ordinal(context.lossOrdinal),
    sameReasonOrdinal: ordinal(context.sameReasonOrdinal) });
}

/** 読取用の値だけを渡す。工程途中のfinalizeは欠けた得点を0にするので呼ばない。 */
export function craftContinueContext(cs, extra = {}) {
  const parts = {};
  if (Number.isFinite(cs?.holes?.score)) parts.holes = cs.holes.score;
  if (Number.isFinite(cs?.heat?.score)) parts.heat = cs.heat.score;
  if (cs?.pull && Number.isFinite(cs?.parts?.shisha)) parts.shisha = cs.parts.shisha;
  for (let i = 0; i < careRounds(cs); i++) if (Number.isFinite(cs?.careHistory?.[i]?.score)) parts[`care${i + 1}`] = cs.careHistory[i].score;
  return normalizeContinueContext({ ...extra, parts, completedParts: Object.keys(parts) });
}

// セッション専用。state＋大会で区切り、同じ試行の再描画やLOAD後の新ownerで数え直さない。
const histories = new WeakMap();
export function recordContinueContext(owner, checkpoint, attempt, context) {
  let matches = histories.get(owner);
  if (!matches) histories.set(owner, matches = new Map());
  let history = matches.get(checkpoint);
  if (!history) matches.set(checkpoint, history = { count: 0, reasons: {}, attempt: null, context: null });
  if (history.context && history.attempt === attempt) return history.context;
  const reason = normalizeContinueContext(context).reason;
  history.attempt = attempt;
  history.context = normalizeContinueContext({ ...context, lossOrdinal: ++history.count,
    sameReasonOrdinal: history.reasons[reason] = (history.reasons[reason] || 0) + 1 });
  return history.context;
}
export function clearContinueHistory(owner) { histories.delete(owner); }

/** 短縮した4行を出す秒（20秒のカウントの残り20・15・10・5）。 */
export const SHORT_CUE_SECONDS = Object.freeze([0, 5, 10, 15]);

// 縦の灯火は前半で呼び止め、中盤は少し間を取り、残り5秒に4つの短い呼びかけを重ねる。
// 20・15・10・5の節目と、最後に返事を待つ時間は全員で共通。台詞送りは期限に影響しない。
export const ENCORE_CUE_SECONDS = Object.freeze([
  0, 1.3, 2.55, 3.8,
  5, 6.8, 8.35,
  10, 11.65, 13.35,
  15, 16.3, 17.3, 18.3,
]);

export function prepareContinueScript(script, context, { encore = false } = {}) {
  if (encore) {
    const lines = script.cues.flatMap(({ follow = [], ...cue }) => [cue, ...follow]);
    return { ...script, cues: lines.map((line, i) => ({ ...line, at: ENCORE_CUE_SECONDS[i] })) };
  }
  // 旧版の比較用プレビュー。
  let cues = script.cues.map(cue => ({ ...cue }));
  // 2敗目以降は4行に短縮する。残す行は台本の short（スミさんは掛け合いの芯）、無ければ [0,2,5,6]。
  // 4行は20秒のカウントに合わせて5秒ごとに出す（残り20・15・10・5。最後の問いかけは残り5秒の追い込みと重なる）。
  // 以前は7秒までに出し切り、残り13秒は台詞が進まなかった（#4716 2026-12-04 オーナー「カウントに合わせてセリフが進むのが醍醐味」）。
  if (context.lossOrdinal >= 2) cues = (script.short || [0, 2, 5, 6])
    .map((index, i) => ({ ...cues[index], at: SHORT_CUE_SECONDS[i] }));
  return { ...script, cues };
}
