// 穴開けの純粋な計算。穴の数は採点の直減点に使わず、後工程へ渡す密度にする。
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const RINGS = [
  { id: "outer", label: "外周", r: 0.8, targets: 12, period: 6.4, weight: 0.5, role: "熱の広がり・安定感" },
  { id: "middle", label: "中周", r: 0.54, targets: 12, period: 5.2, weight: 0.3, role: "中ほどへ熱を届ける" },
  { id: "inner", label: "内周", r: 0.27, targets: 0, period: 4.8, weight: 0.2, role: "中心寄りにも空気を通す" },
];
// アルミを使わないHMD（ロートス型）。ボウルに直接のせるので、アルミ張り＋穴あけをしない。
export const FOIL_FREE_HMS = ["lotos_hagal", "lotos_plus"];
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
/**
 * 針は狙う目印の前後の短い弧だけを動く（#2937 案1）。弧の半幅は目印の間隔の半分、上限15°。
 * 手前の端から奥の端までを sweep 秒で動き、奥の端で rest 秒止まってから手前の端へ戻る。
 */
export const NEEDLE = Object.freeze({ maxHalfArc: 15 * DEG, sweep: 0.8, rest: 0.2 });
export const needleHalfArc = (targets) => Math.min(NEEDLE.maxHalfArc, Math.PI / Math.max(1, targets));
/** 弧の始まりからの経過秒 → 目印からのずれ（ラジアン、負が手前）。休みの間は奥の端に置く */
export function needleOffset(seconds, halfArc, slow = 1) {
  const sweep = NEEDLE.sweep * slow, cycle = sweep + NEEDLE.rest * slow;
  const t = ((seconds % cycle) + cycle) % cycle;
  return { offset: -halfArc + (2 * halfArc * Math.min(t, sweep)) / sweep, resting: t > sweep };
}
/** ずれの角度を、弧15°の縮尺の基準角へ直す。判定幅（度）はリングの弧の大きさによらず同じ時間幅になる */
export const referenceDegrees = (offset, halfArc) => Math.abs(offset) / DEG * (NEEDLE.maxHalfArc / halfArc);

/**
 * 押し加減（#2937 案5、#3026）。押していた秒数で刺し加減が決まる。浅い穴も低評価で成立する。
 * 上限側だけ slow 倍で伸ばす。large に達したら離さなくても刺し抜ける。
 */
// #5050: 最大径はそのまま、到達・自動確定を約半分へ。浅い／標準／少し大きいの押し分けは残す。
// 2026-12-09 オーナー「最高の深さまで行くまで長いので押し込みをもう少し短く」: 最深 0.425→0.33 秒（約2割短く）。標準の穴は 0.1〜0.24 秒。
export const PRESS = Object.freeze({ shallow: 0.1, small: 0.24, large: 0.33 });
export const HOLE_SIZES = Object.freeze({ shallow: 0.2, small: 1, wide: 1.35, large: 1.7 });
export const pressLimit = (slow = 1) => PRESS.large * slow;
export function pressDepth(seconds, slow = 1) {
  if (seconds < PRESS.shallow) return "shallow";
  if (seconds < PRESS.small * slow) return "small";
  return seconds < PRESS.large * slow ? "wide" : "large";
}
function firstFoilHole(rings) {
  const ring = rings.find(ring => ring.holes.length);
  if (!ring) return null;
  // 開け直しで配列の末尾に移っても、基準は外周の最初の目印。
  const hole = ring.holes.find(hole => hole.k === 0) || ring.holes[0];
  return { ring, hole };
}

function signedOffset(ring, hole) {
  if (!Number.isFinite(ring.phase) || !Number.isInteger(hole.k)) return hole.d || 0;
  const target = ring.phase + TAU * hole.k / ring.targets;
  const delta = Math.atan2(Math.sin(hole.a - target), Math.cos(hole.a - target));
  return Math.sign(delta) * referenceDegrees(delta, needleHalfArc(ring.targets));
}

export function holeSizeStability(rings) {
  const first = firstFoilHole(rings);
  if (!first) return 0;
  // 浅くて通らない最初の穴は、通る最小の小穴を次の基準にする。
  const size = Math.max(HOLE_SIZES.small, first.hole.size ?? HOLE_SIZES.small);
  const holes = rings.flatMap(ring => ring.holes);
  return holes.reduce((sum, hole) => {
    const actual = hole.size ?? HOLE_SIZES.small;
    return sum + (actual === HOLE_SIZES.shallow ? 0 : clamp(1 - Math.abs(actual - size) / (HOLE_SIZES.large - HOLE_SIZES.small), 0, 1));
  }, 0) / holes.length;
}
const sizeName = (size) => Object.entries(HOLE_SIZES).find(([, value]) => value === size)?.[0] || "small";

export const STANDARD_OPENINGS = 24;
// 貼ったばかりで穴の無いアルミ。吸い感の目盛りは、穴あけの工程に入ってから穴を開けるまでこの重さを出す（VCP15）
export const UNPUNCHED = Object.freeze({ total: 0, holeSizes: Object.freeze({}) });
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

// 外周に偏った配置は、中央1穴の器では葉を通って熱が回る。多穴の器では外側に熱が偏る。
export function bowlFoilFit(holes, bowlType) {
  const bias = Math.max(0, outerBias(holes));
  return bowlType === "phunnel" ? bias : bowlType === "straight" ? -bias : 0;
}

// 通気が少ないほど熱がこもる。器との相性は仕上がりの熱安定に効く。
export function foilHeatProfile(holes, bowlType) {
  const spread = outerBias(holes);
  const ventFactor = holes?.vent === "closed" ? VENT_CLOSED_FACTOR : 1;
  const openness = effectiveOpenings(holes) / STANDARD_OPENINGS;
  const retention = 1 + .4 * clamp(1 - openness, -.5, 1);
  return {
    warmup: (1 - spread * 0.03) * ventFactor * retention,
    response: (1 - spread * 0.05) * ventFactor,
    retention,
    stability: spread * 4 + 8 * bowlFoilFit(holes, bowlType),
  };
}

/**
 * 進行中の穴あけ。score は確定時と同じ式（evaluateFoil）で、開けた穴までの出来を見積もる（#4567）。
 * 目印を全部開けた時点で確定時の点と一致するので、確定の瞬間にランクが下がって見えない。
 * timeRatio は確定時と同じ「残り時間／制限時間」。
 */
export function liveFoilProgress(rings, goodWin, timeRatio = 1) {
  const targets = rings.reduce((sum, ring) => sum + ring.targets, 0);
  const count = rings.reduce((sum, ring) => sum + ring.holes.length, 0);
  return {
    score: count ? evaluateFoil(rings, null, timeRatio, goodWin, { projected: true }).score : 0,
    progress: targets ? count / targets : 0,
  };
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
 * 最初の穴と各目印との位置関係を揃える精度60、最初の穴径との揃い40。熱の計算用に実際の間隔も残す。
 * projected は進行中の見積もり用で、途中のリングの間隔を目印からのずれで見る（確定時は使わない）。
 */
export function evaluateFoil(rings, tally, timeRatio, goodWin, { projected = false } = {}) {
  const total = rings.reduce((sum, ring) => sum + ring.holes.length, 0);
  const first = firstFoilHole(rings);
  const reference = first ? signedOffset(first.ring, first.hole) : 0;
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
    // 精度はズレに対してなだらかに落ちる（#3023: 二値ではなくグラデーション。判定幅の2倍のズレで0）。
    const alignment = ring.holes.reduce((sum, hole) => {
      if (hole.size === HOLE_SIZES.shallow) return sum;
      const deviation = Math.abs(signedOffset(ring, hole) - reference);
      return sum + clamp(1 - deviation / (goodWin * 2), 0, 1);
    }, 0);
    const precision = count ? alignment / count : 0;
    return { id: ring.id, count, even, precision, taken: ring.taken.filter(Boolean).length, targets: ring.targets, weight: ring.weight };
  });
  // 開けたリングだけで重みを正規化する。
  const activeWeight = per.filter((ring) => ring.count > 0).reduce((sum, ring) => sum + ring.weight, 0);
  const evenness = activeWeight ? per.reduce((sum, ring) => sum + ring.even * ring.weight, 0) / activeWeight : 0;
  const precision = total ? per.reduce((sum, ring) => sum + ring.precision * ring.count, 0) / total : 0;
  const targets = per.reduce((sum, ring) => sum + ring.targets, 0);
  const completion = targets ? per.reduce((sum, ring) => sum + ring.taken, 0) / targets : 0;
  // 実際に開いた穴の大きさで評価する（旧式のミス回数からの推定は使わない）。
  const sizeStab = holeSizeStability(rings);
  const holeSizes = { small: 0, wide: 0, large: 0, shallow: 0 };
  rings.forEach((ring) => ring.holes.forEach((hole) => { holeSizes[sizeName(Number.isFinite(hole.size) ? hole.size : HOLE_SIZES.small)]++; }));
  const score = Math.round(100 * (precision * .6 + sizeStab * .4));
  const ringOf = (id) => per.find((ring) => ring.id === id);
  const dots = rings.flatMap((ring) => ring.holes.map((hole) => [Math.cos(hole.a) * ring.r, Math.sin(hole.a) * ring.r * 0.34]));
  return {
    score, evenness, precision, completion, sizeStab, holeSizes, timeRatio,
    outer: ringOf("outer")?.count || 0, middle: ringOf("middle")?.count || 0, inner: ringOf("inner")?.count || 0, total,
    outerEven: ringOf("outer")?.even || 0,
    tally: { ...tally }, dots, minimumComplete: minimumRingComplete(rings),
  };
}
