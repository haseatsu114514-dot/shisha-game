// 穴開けの純粋な計算。穴の数は採点の直減点に使わず、後工程へ渡す密度にする。
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const RINGS = [
  { id: "outer", label: "外周", r: 0.8, targets: 12, period: 6.4, weight: 0.5, role: "熱の広がり・安定感" },
  { id: "middle", label: "中周", r: 0.54, targets: 12, period: 5.2, weight: 0.3, role: "中ほどへ熱を届ける" },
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
export const PRESS = Object.freeze({ shallow: 0.12, small: 0.275, large: 0.425 });
export const HOLE_SIZES = Object.freeze({ shallow: 0.2, small: 1, wide: 1.35, large: 1.7 });
export const pressLimit = (slow = 1) => PRESS.large * slow;
export function pressDepth(seconds, slow = 1) {
  if (seconds < PRESS.shallow) return "shallow";
  if (seconds < PRESS.small * slow) return "small";
  return seconds < PRESS.large * slow ? "wide" : "large";
}
/** 穴サイズ安定: 実穴径のそろい方と、標準（小穴）への近さを半々。径の記録が無い穴は標準扱い */
export function holeSizeStability(rings) {
  const sizes = rings.flatMap((ring) => ring.holes.map((hole) => Number.isFinite(hole.size) ? hole.size : HOLE_SIZES.small));
  if (!sizes.length) return 0;
  const mean = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
  const sd = Math.sqrt(sizes.reduce((sum, size) => sum + (size - mean) ** 2, 0) / sizes.length);
  const uniform = clamp(1 - (sd / mean) / 0.25, 0, 1);
  const span = HOLE_SIZES.large - HOLE_SIZES.small;
  const standard = sizes.reduce((sum, size) => sum + (size === HOLE_SIZES.shallow ? 0 : clamp((HOLE_SIZES.large - size) / span, 0, 1)), 0) / sizes.length;
  return uniform * 0.5 + standard * 0.5;
}
const sizeName = (size) => Object.entries(HOLE_SIZES).find(([, value]) => value === size)?.[0] || "small";

/** 外周に集中するほど温度が安定する。アルミなし・配置未記録の台は配置補正なし。 */
export function foilHeatProfile(holes) {
  const hasLayout = !holes?.skipped && [holes?.outer, holes?.middle, holes?.total].every(Number.isFinite);
  const spread = hasLayout && holes.total > 0 ? clamp((holes.outer - holes.middle) / holes.total, -1, 1) : 0;
  const ventFactor = holes?.vent === "closed" ? VENT_CLOSED_FACTOR : 1;
  return {
    warmup: (1 - spread * 0.03) * ventFactor,
    response: (1 - spread * 0.05) * ventFactor,
    stability: spread * 4,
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
 * 均等度50 / タイミング精度30 / 穴サイズ安定15（実穴径） / 手際5。未着手リングや空き目印は減点しない。
 * projected は進行中の見積もり用で、途中のリングの間隔を目印からのずれで見る（確定時は使わない）。
 */
export function evaluateFoil(rings, tally, timeRatio, goodWin, { projected = false } = {}) {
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
    // 精度はズレに対してなだらかに落ちる（#3023: 二値ではなくグラデーション。判定幅の2倍のズレで0）。
    const precision = count ? ring.holes.reduce((sum, hole) => sum + (hole.size === HOLE_SIZES.shallow ? 0 : clamp(1 - hole.d / (goodWin * 2), 0, 1)), 0) / count : 0;
    return { id: ring.id, count, even, precision, taken: ring.taken.filter(Boolean).length, targets: ring.targets, weight: ring.weight };
  });
  // 開けたリングだけで重みを正規化する。
  const activeWeight = per.filter((ring) => ring.count > 0).reduce((sum, ring) => sum + ring.weight, 0);
  const evenness = activeWeight ? per.reduce((sum, ring) => sum + ring.even * ring.weight, 0) / activeWeight : 0;
  const precision = activeWeight ? per.reduce((sum, ring) => sum + ring.precision * ring.weight, 0) / activeWeight : 0;
  const targets = per.reduce((sum, ring) => sum + ring.targets, 0);
  const completion = targets ? per.reduce((sum, ring) => sum + ring.taken, 0) / targets : 0;
  // 実際に開いた穴の大きさで評価する（旧式のミス回数からの推定は使わない）。
  const sizeStab = holeSizeStability(rings);
  const holeSizes = { small: 0, wide: 0, large: 0, shallow: 0 };
  rings.forEach((ring) => ring.holes.forEach((hole) => { holeSizes[sizeName(Number.isFinite(hole.size) ? hole.size : HOLE_SIZES.small)]++; }));
  // 浅い穴は配置として残すが、針が通りにくい分を1穴ごとに大きく減点する。
  const shallowPenalty = holeSizes.shallow * 8;
  const score = total ? Math.max(0, Math.round(100 * (evenness * 0.5 + precision * 0.3 + sizeStab * 0.15 + clamp(timeRatio * 2.5, 0, 1) * 0.05) - shallowPenalty)) : 0;
  const ringOf = (id) => per.find((ring) => ring.id === id);
  const dots = rings.flatMap((ring) => ring.holes.map((hole) => [Math.cos(hole.a) * ring.r, Math.sin(hole.a) * ring.r * 0.34]));
  return {
    score, evenness, precision, completion, sizeStab, holeSizes, timeRatio,
    outer: ringOf("outer")?.count || 0, middle: ringOf("middle")?.count || 0, total,
    outerEven: ringOf("outer")?.even || 0,
    tally: { ...tally }, dots, minimumComplete: minimumRingComplete(rings),
  };
}
