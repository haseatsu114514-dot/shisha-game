// 穴開けの純粋な計算。穴の数は採点の直減点に使わず、後工程へ渡す密度にする。
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
// r はアルミの半径に対する輪の位置。折り込んだ縁から離し、葉の上に収まるよう内側へ寄せる（2026-12-25 オーナー・#6113）。
// 位置は見た目と狙う場所だけで、採点・熱・吸い感には使わない。
export const RINGS = [
  { id: "outer", label: "外周", r: 0.69, targets: 12, weight: 0.5, role: "熱の広がり・安定感" },
  { id: "middle", label: "中周", r: 0.47, targets: 12, weight: 0.3, role: "中ほどへ熱を届ける" },
  { id: "inner", label: "内周", r: 0.25, targets: 0, weight: 0.2, role: "中心寄りにも空気を通す" },
];
// アルミを使わないHMD（ロートス型）。ボウルに直接のせるので、アルミ張り＋穴あけをしない。
export const FOIL_FREE_HMS = ["lotos_hagal", "lotos_plus", "aurora_lotos"];
/**
 * この一台でアルミ穴あけを行うか。ロートスHMDは既定で飛ばす（#1107 B2）。
 * レッスンと自主練（穴あけドリル）は技術を教える場なので必ず行い、任意トグル（cs.foilOptIn）でも行う。
 */
export function usesFoil(cs) {
  if (!cs) return true;
  if (cs.foilOptIn) return true;
  if (cs.mode === "tutorial" || cs.mode === "drill") return true;
  return !FOIL_FREE_HMS.includes(cs.equip?.hms);
}
/**
 * 穴あけを飛ばした一台の、採点に中立な穴あけ相当値。ロートスは直のせで熱が均一に回るので、
 * そこそこ揃った外周（得も損もしない中庸）として後工程の熱・完成品へ渡す。score は付けない（評価項目から外す）。
 */
export const VENT_CLOSED_FACTOR = 1.10;
export function skippedFoilResult(vent) {
  return {
    skipped: true, total: 24, outer: 12, middle: 12,
    evenness: 0.75, outerEven: 0.75, precision: 0.75, completion: 1,
    minimumComplete: true, dots: [], score: null,
    ...(vent === "closed" ? { vent } : {}),
  };
}
export const normalizeAngle = (angle) => ((angle % TAU) + TAU) % TAU;
export function circularAngleDistance(a, b) {
  const difference = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(difference, TAU - difference);
}
export const minimumRingComplete = (rings) => {
  const outer = rings.find((ring) => ring.id === "outer");
  return !!outer && outer.targets > 0 && outer.taken.length === outer.targets && outer.taken.every(Boolean);
};
export const templateComplete = (rings) => rings.length > 0 && rings.every((ring) => ring.taken.every(Boolean));
/** 時間窓による4段階判定（FB §3-2）。窓はミリ秒で固定し、速度ボーナスでは縮めない。
 * 2026-12-21 オーナー指示で 55／105／150ms・OK60点 から締めた（易しすぎたため）。 */
export const TIMING_WINDOWS_MS = Object.freeze({ excellent: 45, good: 85, ok: 120 });
export const TIMING_POINTS = Object.freeze({ EXCELLENT: 100, GOOD: 80, OK: 40, MISS: 0 });
export const JUDGE_KIND = Object.freeze({ EXCELLENT: "perfect", GOOD: "good", OK: "rough", MISS: "miss" });
export function judgeTiming(errorMs, excellentScale = 1, wideScale = 1) {
  const error = Math.abs(errorMs);
  if (!Number.isFinite(error)) return "MISS";
  if (error <= TIMING_WINDOWS_MS.excellent * excellentScale) return "EXCELLENT";
  if (error <= TIMING_WINDOWS_MS.good * wideScale) return "GOOD";
  if (error <= TIMING_WINDOWS_MS.ok * wideScale) return "OK";
  return "MISS";
}
/** 針の加速: GOOD以上かつ小穴・少し大きい穴が成功。3連続ごとに+4%、最大+16% */
export const RHYTHM = Object.freeze({ comboStep: 3, bonusStep: 0.04, bonusMax: 0.16, minHold: 0.07 });
export const rhythmBonusForCombo = (combo) =>
  Math.min(RHYTHM.bonusMax, Math.floor(Math.max(0, combo) / RHYTHM.comboStep) * RHYTHM.bonusStep);

// 一つの目印の前後だけを動く。密な配置でも隣の目印との中間を越えない。
export const NEEDLE = Object.freeze({ maxHalfArc: 15 * DEG, sweep: 0.8, rest: 0.2 });
export const sweepDuration = (slow, combo) => NEEDLE.sweep * slow / (1 + rhythmBonusForCombo(combo));

/** 現在の目印での経過秒から、描画位置と中心通過時刻との差を一緒に求める。
 * 加速するのは最初の通過だけ。フレームが飛んでも次の周回からは同じ目印を初速で狙える。 */
export function needleSweep(seconds, targets, slow, firstSweep) {
  const rest = NEEDLE.rest * slow;
  const cycle = firstSweep + rest;
  const retry = seconds >= cycle;
  const duration = retry ? NEEDLE.sweep * slow : firstSweep;
  const t = retry ? (seconds - cycle) % (duration + rest) : seconds;
  const halfArc = Math.min(NEEDLE.maxHalfArc, Math.PI / targets);
  return {
    offset: halfArc * (2 * clamp(t / duration, 0, 1) - 1),
    resting: t >= duration,
    retry,
    // 秒からの変換誤差でちょうど55・105・150msの判定がずれないよう、μs単位に丸める。
    errMs: Math.round((t - duration / 2) * 1e6) / 1000 || 0,
  };
}

/**
 * 押し加減（再設計 P1 §5-2）。押していた秒数で刺し加減が決まる。浅い穴も低評価で成立する。
 * 上限側だけ slow 倍で伸ばす。large に達したら離さなくても刺し抜ける（自動確定300ms）。
 */
export const PRESS = Object.freeze({ shallow: 0.07, small: 0.24, wide: 0.30 });
export const HOLE_SIZES = Object.freeze({ shallow: 0.2, small: 1, wide: 1.35, large: 1.7 });
/** 描画専用のサイズ値（FB §6-1）。後工程へ渡す HOLE_SIZES とは分離し、見た目だけ小さくする */
export const HOLE_VISUAL_SIZES = Object.freeze({ shallow: 0.18, small: 0.84, wide: 1.05, large: 1.20 });
export const pressLimit = (slow = 1) => PRESS.wide * slow;
export function pressDepth(seconds, slow = 1) {
  if (seconds < PRESS.shallow) return "shallow";
  if (seconds < PRESS.small * slow) return "small";
  return seconds < PRESS.wide * slow ? "wide" : "large";
}
/**
 * 描画半径（P1 §6-2）。半径 = 標準半径 × 0.84 × √(描画サイズ ÷ 0.84)、
 * ハード上限は標準半径 × 0.98。浅い穴は現行の浅い半径（shallowRadius）の90%を個別上限にする。
 */
export function holeVisualRadius(depth, baseRadius, shallowRadius = baseRadius * 4 / 7) {
  const visual = HOLE_VISUAL_SIZES[depth] ?? HOLE_VISUAL_SIZES.small;
  let radius = baseRadius * 0.84 * Math.sqrt(visual / 0.84);
  radius = Math.min(radius, baseRadius * 0.98);
  if (depth === "shallow") radius = Math.min(radius, shallowRadius * 0.9);
  return radius;
}

const sizeName = (size) => Object.entries(HOLE_SIZES).find(([, value]) => value === size)?.[0] || "small";
/** 穴の深さ。保存済み穴は depth、無ければ後工程用サイズから引く */
export const holeDepthOf = (hole) => hole.depth || sizeName(Number.isFinite(hole.size) ? hole.size : HOLE_SIZES.small);
/** 押下時間（秒）。記録が無い穴はサイズ区分の代表値で代用する（開け直しの保存穴など） */
const REPRESENTATIVE_HOLD = Object.freeze({ shallow: 0.035, small: 0.155, wide: 0.27, large: 0.30 });
export function holeHoldSeconds(hole) {
  if (Number.isFinite(hole.dur)) return hole.dur;
  if (Number.isFinite(hole.durationMs)) return hole.durationMs / 1000;
  if (Number.isFinite(hole.hold)) return hole.hold;
  return REPRESENTATIVE_HOLD[holeDepthOf(hole)] ?? REPRESENTATIVE_HOLD.small;
}
/** 判定。記録が無い穴は保存済みの kind から復元する（perfect→EXCELLENT / good→GOOD / rough・close→OK） */
export function holeJudgeOf(hole) {
  if (Object.hasOwn(TIMING_POINTS, hole.judge)) return hole.judge;
  if (Number.isFinite(hole.errMs)) return judgeTiming(hole.errMs);
  if (hole.kind === "perfect") return "EXCELLENT";
  if (hole.kind === "good") return "GOOD";
  if (hole.kind === "rough" || hole.kind === "close") return "OK";
  if (hole.kind === "miss") return "MISS";
  return Number.isFinite(hole.d) && hole.d > 0 ? "OK" : "EXCELLENT";
}

const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
// 合言葉以外のVS。中央値から外れた標準穴を大穴に変えても点が増えないよう、
// 既存の長さ点の合計が最大になる基準を選ぶ。各穴は基準に対して台形の点数を持つ。
// 合計の傾きが下がるのは各台形の上辺両端だけ。最大36穴のため両端を全て試す。
function bestSizePoints(samples) {
  let best = 0;
  for (const { ms, cap } of samples) {
    const margin = 120 - cap;
    for (const center of [ms - margin, ms + margin]) {
      let sum = 0;
      for (const sample of samples) sum += clamp(120 - Math.abs(sample.ms - center), 0, sample.cap);
      best = Math.max(best, sum);
    }
  }
  return best;
}
/**
 * サイズ安定性（FB §3-5）。small/wide の押下時間の中央値（合言葉以外のVSは上記の基準）からの偏差で見る。少し長い wide は最高70点。
 * shallow・large・MISS は0点で、中央値にも含めない。
 * 合言葉対戦は従来の中央値、wide の上限100点、large の50点を維持する。
 * 分母は成功した穴だけではなく全目印。
 */
export function holeSizeScore(rings, roomMatch = false, versus = false) {
  const targets = rings.reduce((sum, ring) => sum + (ring.targets ?? ring.holes.length), 0);
  if (!targets) return { score: 0, medianMs: null };
  const holds = [];
  const samples = versus && !roomMatch ? [] : null;
  rings.forEach((ring) => ring.holes.forEach((hole) => {
    const depth = holeDepthOf(hole);
    if ((depth === "small" || depth === "wide") && (roomMatch || holeJudgeOf(hole) !== "MISS")) {
      const ms = holeHoldSeconds(hole) * 1000;
      holds.push(ms);
      samples?.push({ ms, cap: depth === "wide" ? 70 : 100 });
    }
  }));
  const medianMs = median(holds);
  if (samples) return { score: bestSizePoints(samples) / targets, medianMs };
  let points = 0;
  rings.forEach((ring) => ring.holes.forEach((hole) => {
    const depth = holeDepthOf(hole);
    if (holeJudgeOf(hole) === "MISS" || depth === "shallow") return;
    if (depth === "large") {
      if (roomMatch) points += 50;
      return;
    }
    if (medianMs === null) return;
    const diff = Math.abs(holeHoldSeconds(hole) * 1000 - medianMs);
    points += roomMatch ? Math.max(0, 100 - Math.max(0, diff - 20))
      : clamp(120 - diff, 0, depth === "wide" ? 70 : 100);
  }));
  return { score: points / targets, medianMs };
}
export function holeSizeStability(rings) {
  return holeSizeScore(rings).score / 100;
}
export const STANDARD_OPENINGS = 24;
// 通気の基準は通常の小穴24個。アルミを使わない台と穴の記録が無い台は中立。
export function effectiveOpenings(holes) {
  if (holes?.skipped) return STANDARD_OPENINGS;
  if (!holes?.holeSizes) return Number.isFinite(holes?.total) ? holes.total : STANDARD_OPENINGS;
  return Object.entries(HOLE_SIZES).reduce((sum, [size, width]) => sum + (holes.holeSizes[size] || 0) * width, 0);
}

function outerBias(holes) {
  if (holes?.skipped || ![holes?.outer, holes?.middle, holes?.total].every(Number.isFinite) || holes.total <= 0) return 0;
  return clamp((2 * holes.outer - holes.total) / holes.total, -1, 1);
}

// 穴の配置と通気量で熱の回り方が決まる。
export function foilHeatProfile(holes) {
  const spread = outerBias(holes);
  const ventFactor = holes?.vent === "closed" ? VENT_CLOSED_FACTOR : 1;
  const openness = effectiveOpenings(holes) / STANDARD_OPENINGS;
  const retention = 1 + .4 * clamp(1 - openness, -.5, 1);
  return {
    warmup: (1 - spread * 0.03) * ventFactor * retention,
    response: (1 - spread * 0.05) * ventFactor,
    retention,
    stability: spread * 4,
  };
}

// 配置の比較と決定前の表示で、温まり方の境目を揃える。
export function foilWarmupLevel(holes) {
  const { warmup } = foilHeatProfile(holes);
  return warmup > 1.015 ? 1 : warmup < .985 ? -1 : 0;
}

// 押す位置の実績はそのまま表示。押し切って大穴になった一刺しは、工程点への寄与だけをOK相当までに抑える。
function foilPoints(rings, targets, roomMatch, versus, resolved = targets, pending = 0) {
  const judges = { excellent: 0, good: 0, ok: 0, miss: 0 };
  let timing = 0, credited = 0;
  for (const ring of rings) for (const hole of ring.holes) {
    const judge = holeJudgeOf(hole), points = TIMING_POINTS[judge];
    judges[judge.toLowerCase()]++;
    timing += points;
    credited += !roomMatch && holeDepthOf(hole) === "large" ? Math.min(points, TIMING_POINTS.OK) : points;
  }
  const size = holeSizeScore(rings, roomMatch, versus);
  const timingScore = targets ? timing / targets : 0;
  // 合言葉対戦では丸め境界も従来の式に合わせる。
  const score = roomMatch ? Math.round(timingScore * .7 + size.score * .3)
    : resolved ? Math.min(100, Math.round((credited + pending) / resolved * .7 + size.score * targets / resolved * .3)) : 0;
  return { score, judges, timingScore, size };
}

/**
 * 進行中の穴あけ。score は確定時と同じ式で、開けた穴の
 * 割合で割り戻した見積もりにする（#4567）。全目印が解決した時点で確定時の点と一致するので、
 * 確定の瞬間にランクが下がって見えない。timeRatio は確定時と同じ「残り時間／制限時間」。
 */
export function liveFoilProgress(rings, timeRatio = 1, pressing = null, roomMatch = false, versus = false) {
  const targets = rings.reduce((sum, ring) => sum + (ring.targets ?? ring.holes.length), 0);
  // 押し始めで決まるタイミングの7割だけ先に加える。離したら穴の記録に置き換わる。
  const timing = TIMING_POINTS[pressing] || 0;
  const resolved = rings.reduce((sum, ring) => sum
    + Math.max(Array.isArray(ring.taken) ? ring.taken.filter(Boolean).length : 0, ring.holes.length), timing ? 1 : 0);
  if (!resolved || !targets) return { score: 0, progress: 0 };
  // 途中経過は「解決済みの目印だけの平均」を最終スコアの見込みとして出す（#4567 の物差しを新採点でも維持）。
  // 全て解決すれば確定スコアと一致する。
  const ev = foilPoints(rings, targets, roomMatch, versus, resolved, timing);
  const score = roomMatch ? Math.min(100, Math.round(
    ((ev.timingScore * targets + timing) / resolved) * .7 + (ev.size.score * targets / resolved) * .3)) : ev.score;
  return { score, progress: resolved / targets };
}

/**
 * 途中のリングの均等度。開けた穴の、目印からのずれの差（隣の穴との間隔の狂い）で見る。
 * 前の目印がまだ無い穴は、目印そのものとの差を使う。全部開けると確定時の間隔の評価と同じ値になる。
 */
function partialRingEvenness(ring) {
  const ideal = TAU / ring.targets;
  const offset = (hole) => {
    const gap = normalizeAngle(hole.a - (ring.phase + hole.k * ideal));
    return gap > Math.PI ? gap - TAU : gap;
  };
  const byMark = new Map(ring.holes.map((hole) => [hole.k, hole]));
  const squares = ring.holes.reduce((sum, hole) => {
    const previous = byMark.get((hole.k - 1 + ring.targets) % ring.targets);
    const deviation = previous && previous !== hole ? offset(hole) - offset(previous) : offset(hole);
    return sum + deviation ** 2;
  }, 0);
  return clamp(1 - (Math.sqrt(squares / ring.holes.length) / ideal) * 1.1, 0, 1);
}

/**
 * 穴スコア = タイミング精度70%＋サイズ安定性30%（FB §4-1）。
 * 表示する精度は時間窓判定（EXCELLENT 100 / GOOD 80 / OK 40 / MISS 0）の平均。
 * 工程点では大穴のタイミング分を40点までにする。分母はテンプレートの全目印。
 * 熱の計算用に、実際の穴の間隔から見た均等度（evenness / outerEven）は従来どおり残す。
 * projected は進行中の見積もり用で、途中のリングの間隔を目印からのずれで見る（確定時は使わない）。
 */
export function evaluateFoil(rings, tally, timeRatio, _goodWin, { projected = false, roomMatch = false, versus = false } = {}) {
  const total = rings.reduce((sum, ring) => sum + ring.holes.length, 0);
  const per = rings.map((ring) => {
    const angles = ring.holes.map((hole) => normalizeAngle(hole.a)).sort((a, b) => a - b);
    const count = angles.length;
    let even = 0;
    const partial = projected && count > 0 && count < ring.targets && Number.isFinite(ring.phase)
      && ring.holes.every((hole) => Number.isInteger(hole.k));
    if (partial) even = partialRingEvenness(ring);
    else if (count > 0) {
      const gaps = angles.map((angle, i) => i === count - 1 ? angles[0] + TAU - angle : angles[i + 1] - angle);
      const ideal = TAU / count;
      const deviation = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - ideal) ** 2, 0) / count) / ideal;
      even = clamp(1 - deviation * 1.1, 0, 1);
    }
    const taken = Array.isArray(ring.taken) ? ring.taken.filter(Boolean).length : count;
    return { id: ring.id, count, even, taken, targets: ring.targets ?? count, weight: ring.weight };
  });
  // 開けたリングだけで重みを正規化する。
  const activeWeight = per.filter((ring) => ring.count > 0).reduce((sum, ring) => sum + ring.weight, 0);
  const evenness = activeWeight ? per.reduce((sum, ring) => sum + ring.even * ring.weight, 0) / activeWeight : 0;
  const targets = per.reduce((sum, ring) => sum + ring.targets, 0);
  const completion = targets ? per.reduce((sum, ring) => sum + ring.taken, 0) / targets : 0;
  // タイミング精度: 判定点の合計 ÷ 全目印。未入力の目印は MISS（0点）として分母に残る。
  const { score, judges, timingScore, size } = foilPoints(rings, targets, roomMatch, versus);
  judges.miss += Math.max(0, targets - total - judges.miss);
  const sizeScore = size.score;
  const precision = timingScore / 100;
  const sizeStab = sizeScore / 100;
  const holeSizes = { small: 0, wide: 0, large: 0, shallow: 0 };
  rings.forEach((ring) => ring.holes.forEach((hole) => { holeSizes[holeDepthOf(hole)]++; }));
  const ringOf = (id) => per.find((ring) => ring.id === id);
  const dots = rings.flatMap((ring) => ring.holes.map((hole) => [Math.cos(hole.a) * ring.r, Math.sin(hole.a) * ring.r * 0.34]));
  return {
    score, evenness, precision, completion, sizeStab, holeSizes, timeRatio,
    timingScore, sizeScore, sizeMedianMs: size.medianMs, judges, targets,
    outer: ringOf("outer")?.count || 0, middle: ringOf("middle")?.count || 0, inner: ringOf("inner")?.count || 0, total,
    outerEven: ringOf("outer")?.even || 0,
    tally: { ...tally }, dots, minimumComplete: minimumRingComplete(rings),
  };
}
