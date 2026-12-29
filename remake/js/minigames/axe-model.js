// Lounge rules built on the WATL 2026 Hatchet target (worldaxethrowingleague.com/axe-throwing-rules, 2026-10-07).
// Geometry, scoring and rendering agree. Point scoring from a fixed stance, two aiming gauges and
// the companion/opponent layer are game adaptations; the target, blade-touch scoring, calls,
// drop bonus calls, halves and the division closing rules follow the official text.
export const RULESET = "watl-2026-lounge";
export const MODES = { practice: { throws: 3, max: 22, half: 0 }, league: { throws: 10, max: 64, half: 5 } };
/** Divisions change only what closes after a hit. Scores, calls and drops are shared. */
export const DIVISIONS = {
  rec: { name: "初級", short: "REC", note: "どこを何度狙ってもいい" },
  am: { name: "中級", short: "AM", note: "同じ5投の組で 当てた赤や5点の円は次から減点" },
  pro: { name: "上級", short: "PRO", note: "同じ5投の組で 赤を含む同じ5点の円に再び当てると0点" },
};
// Normalized board units: 1 = radius of the 1 ring (18 in). Sizes are the official inches.
export const INCH = 1 / 18;
/** Line-centre radii. Bull 1.5 in and five ring 3.5 in follow the 2026 text. The 4/3/2/1 rings follow the 2024 WATL stencil
 *  ("2026 Target Note: Use 2024 stencil"): its black-line slots sit every 4 1/8 in, i.e. 5.625 / 9.75 / 13.875 / 18 in
 *  (diameters 11.25 / 19.5 / 27.75 / 36 in). Measured on worldaxethrowingleague.com/wp-content/uploads/2024/12/stencil-graphic.png
 *  with the 1.5 in, 0.75 in and 2 in holes as the scale; owner: "公式に合わせて" (2026-11-08, #2729). */
export const RINGS = [
  { radius: .75 * INCH, score: 6 }, { radius: 1.75 * INCH, score: 5 }, { radius: 5.625 * INCH, score: 4 },
  { radius: 9.75 * INCH, score: 3 }, { radius: 13.875 * INCH, score: 2 }, { radius: 18 * INCH, score: 1 },
];
/** The painted 20 mm black lines score the lower zone: a ring counts only strictly inside its line. */
export const LINE = .3937 * INCH;
/** A 4 in cutting edge, vertical when stuck. The highest zone it touches scores. */
export const BLADE = { halfLength: 2 * INCH };
/** Middle of the band between two ring lines, and the side offset that puts a mark at a given height on that circle. */
const bandMiddle = (inner, outer) => (RINGS[inner].radius + RINGS[outer].radius) / 2;
const sideAt = (radius, height) => Math.sqrt(radius ** 2 - height ** 2);
/** The 4 outer bulls and five rings are "centered within the 3 ring", 3.5 in above and below the centre (56.5 / 63.5 in from the
 *  ground): on the stencil the outer-bull hole sits halfway between the 4 and 3 ring slots, so about 6.85 in to the side. */
export const OUTER_RADIUS = bandMiddle(2, 3);
export const OUTER_HEIGHT = 3.5 * INCH;
export const CLUSTERS = [
  { id: "center", x: 0, y: 0, ring: 4 },
  ...[-1, 1].flatMap(y => [-1, 1].map(x => ({ id: (y < 0 ? "u" : "l") + (x < 0 ? "l" : "r"), x: x * sideAt(OUTER_RADIUS, OUTER_HEIGHT), y: y * OUTER_HEIGHT, ring: 3 }))),
];
export const BULLS = CLUSTERS.slice(1).map(c => ({ x: c.x, y: c.y, outer: RINGS[1].radius, inner: RINGS[0].radius }));
/** Killshots (checked 2026-11-08 against worldaxethrowingleague.com/axe-throwing-rules and the 2024/2025 rule pages):
 *  outer 1.5 in / inner 0.75 in, lower 48 in / upper 72 in on centre (target centre 60 in, i.e. 12 in up and down), "centered in the 1 ring".
 *  On the stencil the kill hole sits halfway between the 2 and 1 ring slots; at 12 in up that is about 10.49 in to the side
 *  (about 41 degrees from vertical, "Blue zones in 1-ring corners"), where the stencil's board-alignment arrow also points. */
export const KILL_RADIUS = bandMiddle(4, 5);
export const KILL_HEIGHT = 12 * INCH;
export const KILLS = [-1, 1].flatMap(y => [-1, 1].map(x => ({
  id: (y < 0 ? "upper" : "lower") + (x < 0 ? "-left" : "-right"), row: y < 0 ? "upper" : "lower",
  x: x * sideAt(KILL_RADIUS, KILL_HEIGHT), y: y * KILL_HEIGHT, outer: .75 * INCH, inner: .375 * INCH,
})));
/** Clockwise sudden-death rotation, starting upper-left. */
export const KILL_ROTATION = ["upper-left", "upper-right", "lower-right", "lower-left"];
/** Five 2x10 planks (46.25 in) by 48 in, centred on the bullseye. Outside is air. */
export const BOARD = { left: -23.125 * INCH, right: 23.125 * INCH, top: -24 * INCH, bottom: 24 * INCH };
/** Gauges sweep this far from the centre, so misses into plain wood exist. */
export const AIM_RANGE = 1.2;
/** 横流れの縁マグネット（2026-11-22 オーナー要望のアシスト）: drift を持つ投げだけ、着地点が板の左右の外へ
 *  margin 以内ではみ出す時は、外れ幅 × pull だけ内側へ引き戻して刺さる側に倒す。得点圏への引き寄せはしない
 *  （得点は刃の触れた所で決まる）。狙いどおりの投げは補正しない。 */
export const DRIFT_MAGNET = { margin: .18, pull: .35 };
export const CALLS = 2;
export function finite(...values) {
  if (!values.every(Number.isFinite)) throw new RangeError("Finite gauge values required");
}
export function gaugeAt(milliseconds, cycle = 3200) {
  finite(milliseconds, cycle);
  if (cycle <= 0) throw new RangeError("Positive gauge cycle required");
  const phase = (Math.max(0, milliseconds) % cycle) / (cycle / 2);
  return phase <= 1 ? phase : 2 - phase;
}
export const axisAt = needle => { finite(needle); return (needle * 2 - 1) * AIM_RANGE; };
/** Shortest distance from a point to the vertical cutting edge centred on (x, y). */
export function bladeDistance(x, y, px, py) {
  const sy = Math.max(y - BLADE.halfLength, Math.min(y + BLADE.halfLength, py));
  return Math.hypot(x - px, sy - py);
}
export const halfOf = (index, throws) => MODES.league.half && throws >= MODES.league.throws ? (index < MODES.league.half ? 0 : 1) : 0;
/** Which bulls (6) and 5 rings this half has already used, read from resolved shots. */
export function closuresOf(history, index = history.length, throws = MODES.league.throws, division = "rec") {
  const closed = { bull: new Set(), five: new Set(), cluster: new Set() };
  if (division === "rec") return closed;
  const half = halfOf(index, throws);
  history.forEach((shot, i) => {
    if (halfOf(i, throws) !== half || shot.called || !shot.zone?.cluster) return;
    if (division === "pro") closed.cluster.add(shot.zone.cluster);
    else if (shot.zone.kind === "bull") closed.bull.add(shot.zone.cluster);
    else if (shot.zone.kind === "five") closed.five.add(shot.zone.cluster);
  });
  return closed;
}
/** Highest zone the cutting edge touches, after this division's closures. Point scoring uses a zero-length blade. */
export function scoreBlade(x, y, { closed = closuresOf([]), division = "rec", halfLength = BLADE.halfLength } = {}) {
  finite(x, y);
  const touch = (px, py) => {
    const sy = Math.max(y - halfLength, Math.min(y + halfLength, py));
    return Math.hypot(x - px, sy - py);
  };
  let best = { score: 0, kind: null, cluster: null }, closedTouch = false, closedScore = 0;
  const consider = (score, kind, cluster) => { if (score > best.score) best = { score, kind, cluster }; };
  for (const c of CLUSTERS) {
    const d = touch(c.x, c.y);
    const bull = d <= RINGS[0].radius + 1e-9, five = d < RINGS[1].radius - LINE - 1e-9;
    if (!bull && !five) continue;
    if (division === "pro" && closed.cluster.has(c.id)) { closedTouch = true; continue; }
    if (bull && !(division === "am" && closed.bull.has(c.id))) {
      consider(6, "bull", c.id);
    } else {
      const fiveClosed = division === "am" && closed.five.has(c.id);
      if (bull || fiveClosed) closedScore = Math.max(closedScore, bull ? 6 : 5);
      if (fiveClosed) consider(c.ring, "ring", null);
      else consider(5, "five", c.id);
    }
  }
  const centre = touch(0, 0);
  for (const ring of RINGS.slice(2)) if (centre < ring.radius - LINE - 1e-9) { consider(ring.score, "ring", null); break; }
  if (closedTouch) return { score: 0, kind: "closed", cluster: null, closedAdjust: true };
  if (closedScore > best.score) best.closedAdjust = true;
  return best;
}
export const scoreAt = (x, y, options) => scoreBlade(x, y, options).score;
export function killState(history, throws = history.length + 1) {
  const used = history.filter(shot => shot.called).length;
  const bonus = history.filter((shot, i) => !shot.stuck && i !== throws - 1).length;
  const closed = [...new Set(history.filter(shot => shot.outcome === "killshot").map(shot => KILLS.find(k => k.id === shot.called)?.row))].filter(Boolean);
  const lastRow = KILLS.find(k => k.id === history.findLast(shot => shot.called)?.called)?.row || null;
  // Bonus calls earned by drops go to the opposite height from the previous call.
  const mustRow = used >= CALLS && lastRow ? (lastRow === "upper" ? "lower" : "upper") : null;
  return { remaining: Math.max(0, CALLS + bonus - used), closed, bonus, used, mustRow };
}
export function canCall(id, history, throws) {
  const target = KILLS.find(k => k.id === id), state = killState(history, throws);
  return Boolean(target && state.remaining > 0 && !state.closed.includes(target.row) && (!state.mustRow || state.mustRow === target.row));
}
/**
 * Resolve one throw. history is this thrower's own resolved shots in the game.
 * reach is the fraction of the distance to the board. Only a short throw needs it in the record.
 * options: { division, throws, suddenDeath } — sudden death forces the called target and ignores closures and call limits.
 */
export function resolveThrow({ x, y, called = null, drift = 0, reach = 1 }, history = [], options = {}) {
  finite(x, y, drift, reach);
  if (reach < 0 || reach > 1) throw new RangeError("Invalid throw reach");
  const { division = "rec", throws = history.length + 1, suddenDeath = false } = options;
  if (!Object.hasOwn(DIVISIONS, division)) throw new RangeError("Unknown division");
  if (Math.abs(x) > AIM_RANGE || Math.abs(y) > AIM_RANGE)
    throw new RangeError("Aim out of range");
  if (suddenDeath ? !KILLS.some(k => k.id === called) : called !== null && !canCall(called, history, throws))
    throw new RangeError("Unavailable Killshot call");
  const index = history.length, half = halfOf(index, throws);
  // 相手が大きく的を外すときは、狙いから着地点まで横に流れる。板の内外・得点は着地点で判定する。
  const landing = { x: x + drift, y };
  // 縁マグネット: 横へ流れた投げが板の縁すれすれで落ちる時だけ、少し内側へ引き戻す（DRIFT_MAGNET）。
  if (drift) {
    if (landing.x > BOARD.right && landing.x - BOARD.right <= DRIFT_MAGNET.margin)
      landing.x = BOARD.right - (landing.x - BOARD.right) * DRIFT_MAGNET.pull;
    else if (landing.x < BOARD.left && BOARD.left - landing.x <= DRIFT_MAGNET.margin)
      landing.x = BOARD.left + (BOARD.left - landing.x) * DRIFT_MAGNET.pull;
  }
  // 届かない投げでも狙いを保持する。板に触れないので延長戦の距離も測らない。
  const stuck = reach === 1 && landing.x >= BOARD.left && landing.x <= BOARD.right && landing.y >= BOARD.top && landing.y <= BOARD.bottom;
  let score = 0, outcome = called ? "killshot-miss" : "miss", zone = { kind: null, cluster: null }, distance = null, closedAdjust;
  if (stuck) {
    if (called) {
      const target = KILLS.find(k => k.id === called);
      distance = bladeDistance(landing.x, landing.y, target.x, target.y);
      score = distance <= target.inner + 1e-9 ? 8 : distance <= target.outer + 1e-9 ? 7 : 0;
      outcome = score ? "killshot" : "killshot-miss";
      if (score) zone = { kind: "kill", cluster: null };
    } else {
      zone = scoreBlade(landing.x, landing.y, { closed: closuresOf(history, index, throws, division), division });
      score = zone.score;
      closedAdjust = zone.closedAdjust;
      outcome = zone.kind === "bull" ? "bull" : score ? "hit" : "miss";
      zone = { kind: zone.kind, cluster: zone.cluster };
    }
  }
  return { aim: { x, y }, called, drift, landing, rotation: 360, stuck, score, outcome, zone, half, distance, ...(closedAdjust ? { closedAdjust } : {}),
    ...(reach < 1 ? { reach, dropReason: "short" } : { dropReason: stuck ? null : "off-board" }) };
}
export const totalOf = throws => throws.reduce((sum, shot) => sum + shot.score, 0);
export const gradeOf = (total, max) => total >= max * .7 ? "great" : total >= max * .35 ? "good" : "again";
