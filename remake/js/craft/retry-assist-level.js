// 大会の救済の難易度（WIN13）。1敗でイージー、6敗でベリーイージーも選べる。ライバルの強さは変えない。
// 画面（retry-assist.js）と作業台の判定（common.js・holes.js）と試喫（tasting.js）が同じ段を読む。DOM に触れない。

const RETRY_ASSIST_THRESHOLDS = [1, 6];
/** 0: ノーマル（救済なし）/ 1: イージー / 2: ベリーイージー */
export const RETRY_ASSIST_MAX_LEVEL = RETRY_ASSIST_THRESHOLDS.length;
export const RETRY_ASSIST_NAMES = Object.freeze(["ノーマル", "イージー", "ベリーイージー"]);

// slow は針の遅さ、window は炭・吸い出しの判定幅、holesGood は穴あけの「良」の幅。
// 再挑戦の補助で熱の動きは変えない。減点の緩和は試喫時の工程点だけに適用する。
export const RETRY_ASSIST_EFFECTS = Object.freeze([
  Object.freeze({ slow: 1, window: 1, holesGood: 1, reliefRate: 0, reliefCap: 0 }),
  Object.freeze({ slow: 1.1, window: 1.15, holesGood: 1.15, reliefRate: .2, reliefCap: 2 }),
  Object.freeze({ slow: 3.2, window: 4, holesGood: 3.2, reliefRate: .3, reliefCap: 4 }),
]);

/** 負けた回数から、選べるいちばんやさしい段（1敗でイージー・6敗以上でベリーイージー）。 */
export function retryAssistLevelFor(losses) {
  const count = Number.isFinite(losses) ? Math.max(0, Math.floor(losses)) : 0;
  return RETRY_ASSIST_THRESHOLDS.filter(threshold => count >= threshold).length;
}

const clampLevel = level => Math.min(RETRY_ASSIST_MAX_LEVEL, Math.max(1, level));

/** その一台の救済の段。救済なしは0。段を持たない旧保存の救済はイージーとして扱う。 */
export function assistLevelOf(cs) {
  if (cs?.retryAssist !== true) return 0;
  const level = cs.retryAssistLevel;
  return Number.isInteger(level) ? clampLevel(level) : 1;
}

/** その一台にかかる救済の倍率。 */
export const assistEffect = cs => RETRY_ASSIST_EFFECTS[assistLevelOf(cs)];

/** 作業台の上の札。 */
export const assistBenchNote = cs => `今回のみ${RETRY_ASSIST_NAMES[assistLevelOf(cs)]}`;

/** 難易度を下げると選んだ挑戦の段。選んでいなければ0。段を持たない旧保存（イージーしか無かった頃）はイージー。 */
export function chosenAssistLevel(tournament) {
  if (tournament?.retryAssist !== true) return 0;
  const chosen = tournament.retryAssistLevel;
  return Number.isInteger(chosen) && chosen > 0 ? clampLevel(chosen) : 1;
}
