// コース、配点表、記録の形式は本編と共通。滑走・衝突・対戦はこの試遊ページ内で完結する。
import {
  BOOST as BASE_BOOST, CARVE, CHARGE, EDGE, FALL, FLOW as BASE_FLOW, JUMP as BASE_JUMP, NEAR, PLAYER, PRACTICE_LESSONS, PRACTICE_WALL,
  RIVALS, RIVAL_COAST, RUBBER, SCORE, SPEED as BASE_SPEED, SPIN as BASE_SPIN, STEER, TIER_TUNING,
  comboMultiplier, curveAt, flowAt, nearReward, recoverWindow as baseRecoverWindow, rubberCaps, tierOf, toMeters,
} from "../../js/minigames/desert-ride-model.js";

import { gradeAt } from "./course.js";
export { buildCourse, generateCourse, gradeAt, pickCourse, practiceCourse } from "./course.js";

export {
  CARVE, COURSE, COURSE_PACKS, DEFAULT_SEED, DISPLAY, EDGE, FALL, NEAR, PLAYER,
  PRACTICE_CURVE, PRACTICE_FLOW, PRACTICE_LESSONS, PRACTICE_WALL, RANKS, RULES_VERSION,
  SCORE, comboMultiplier, curveAt, desertBestKey, desertDisplayBests,
  flowAt, headingAt, lateralAt, offsetAt,
  rankOf, readResult, rng, summary, tierOf, toKmh, toMeters, upcomingCurve,
} from "../../js/minigames/desert-ride-model.js";

// 試遊版だけの調整。表示倍率・コース長・ゲージ消費・トリックの配点はそのまま。
export const SPEED = Object.freeze({
  ...BASE_SPEED, start: 24, min: 10, max: 43, accel: 4.2, boost: 53, boostAccel: 54, overdrive: 62,
  overDecay: 15, landingBoost: 5, edgeDrag: 8.4,
});
// PERFECTなら最初の着地だけで25%に届く。0.85 × (0.05 + 0.25) = 0.255。
export const BOOST = Object.freeze({ ...BASE_BOOST, perfect: .25 });
export const FLOW = Object.freeze({ ...BASE_FLOW, cap: 53, accel: 60 });
export const SPIN = Object.freeze({ ...BASE_SPIN, rate: 2, finishRate: 4.2, tolerance: .14 });
export const JUMP = Object.freeze({
  ...BASE_JUMP, bigHeight: 2.85, speedHeight: 1.35, hopHeight: 1.42, hopSpeedHeight: .58,
  bigAir: 1.36, hopAir: .72, goodWindow: .75, bumpWindow: .4, bumpGrace: .16,
});

const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const lerp = (a, b, u) => a + (b - a) * u;
const counters = [
  "bigJumps", "hops", "perfect", "good", "plain", "nearMiss", "edgeTime", "bounces", "airTime", "tricks",
  "bestTrick", "spinFalls", "boosts", "boostsLost", "smashed", "recoveries", "carves", "carveTime", "flows", "flowTime", "bolts", "topSpeed",
];

export function createGame(course, { rival = null, charge = 1, tier = rival?.tier ?? null } = {}) {
  return {
    course, tier, t: 0, z: 0, speed: SPEED.start, x: 0, vx: 0, steer: 0,
    rival, rivalClock: 0, rivalRate: 1, rivalFinishT: null, race: null,
    passed: new Set(), smashedRocks: new Set(), events: [], finished: false, finishTime: null,
    score: 0, combo: 0, maxCombo: 0, stats: Object.fromEntries(counters.map(key => [key, 0])),
    boltIndex: 0, inFlow: null, momentum: false, carving: false, carveT: 0,
    gauge: 0, chargeRate: charge, chargedAt: 0, boostT: 0,
    falls: 0, fallT: 0, fallReason: null, fallAt: -Infinity, preFallGauge: 0,
    airKind: null, air: 0, airTotal: 0, airPeak: 0, lastJumpT: -Infinity, launchRamp: null, landedAt: null,
    pendingBump: null,
    lastTrick: null, rot: 0, spinDir: 0, spinHold: false, spinArmed: false,
  };
}

function notify(g, kind, detail) {
  g.events.push({ kind, t: g.t, ...detail });
  return kind;
}

function score(g, kind, value, detail) {
  const points = Math.round(value * comboMultiplier(g.combo));
  g.score += points;
  if (kind !== "carve") g.maxCombo = Math.max(g.maxCombo, ++g.combo);
  notify(g, kind, { ...detail, points, combo: g.combo });
  return points;
}

export function chargeBoost(g, amount) {
  if (g.finished || amount <= 0) return g.gauge;
  if (g.gauge < 1 && g.gauge + amount >= 1) notify(g, "gaugeFull");
  g.chargedAt = g.t;
  g.gauge = Math.min(1, g.gauge + amount);
  return g.gauge;
}
const earn = (g, value) => chargeBoost(g, value * g.chargeRate * CHARGE);

// 練習から初級へ移った時だけ、押し直す猶予を少し残す。
export const recoverWindow = g => !g.course?.practice && g.tier === "easy" ? .65 : baseRecoverWindow(g);

// 岩による転倒直後は、25%以上での通常立て直しに加え、25%未満でも0でなければ残量を全消費して立て直せる。
export function canRecover(g) {
  return !g.finished && g.fallReason === "rock" && g.fallT > 0 && g.preFallGauge > 0
    && g.t - g.fallAt <= recoverWindow(g) + 1e-9;
}

export function boost(g) {
  const recover = canRecover(g);
  if (g.finished || !recover && (g.fallT > 0 || g.gauge < BOOST.minGauge)) return null;
  if (recover) {
    g.speed = g.preFallSpeed;
    g.gauge = g.preFallGauge;
    g.combo = g.preFallCombo;
    g.score -= FALL.points;
    g.falls--;
    g.fallReason = null;
    g.fallT = 0;
    g.preFallGauge = 0;
    g.stats.recoveries++;
  }
  g.stats.boosts++;
  g.boostT = Math.min(BOOST.duration, g.boostT + g.gauge * BOOST.duration);
  g.gauge = 0;
  return notify(g, recover ? "recover" : "boost");
}

function resetAir(g) {
  g.air = g.rot = g.spinDir = 0;
  g.airKind = null;
  g.spinArmed = g.spinHold = false;
  g.pendingBump = null;
}

function fall(g, reason, x = g.x) {
  resetAir(g);
  g.fallReason = reason;
  g.fallAt = g.t;
  g.fallT = FALL.recover;
  g.preFallGauge = g.gauge;
  g.preFallSpeed = g.speed;
  g.preFallCombo = g.combo;
  g.falls++;
  g.speed = Math.max(SPEED.min, g.speed * SPEED.fallFactor);
  g.gauge -= Math.min(BOOST.fallLoss, g.gauge / 2);
  g.score += FALL.points;
  g.boostT = g.vx = g.combo = 0;
  g.momentum = false;
  notify(g, "fall", { reason, x, points: FALL.points });
}

function nextBump(g) {
  const features = g.course.features;
  for (let i = g.passed.size; i < features.length; i++) {
    const f = features[i];
    if (f.kind === "bump" && f.z >= g.z && f !== g.launchRamp) return f;
  }
}

export function nextBumpDistance(g) {
  return (nextBump(g)?.z ?? Infinity) - g.z;
}

export function canJumpBig(g) {
  if (g.finished || g.fallT > 0) return false;
  if (g.airKind === "bounce") return g.t - g.lastJumpT <= JUMP.bumpGrace;
  return !g.air && nextBumpDistance(g) <= g.speed * JUMP.bumpWindow;
}

export function jumpPeak(speed, kind = "big") {
  const ratio = clamp(speed / SPEED.boost, 0, 1);
  if (kind === "big") return JUMP.bigHeight + ratio * JUMP.speedHeight;
  return kind === "hop" ? JUMP.hopHeight + ratio * JUMP.hopSpeedHeight : 0.5;
}

function hangTime(g) {
  const hang = JUMP.bigAir * (JUMP.airFloor + JUMP.airGain * Math.min(1, g.speed / SPEED.max));
  // 連続台は間隔が72m。最高速でも次の踏み切りの入力時間を残す。
  const top = Math.max(g.speed, g.boostT || g.gauge >= BOOST.minGauge ? SPEED.boost + 3 : SPEED.max + 6);
  return Math.min(hang, Math.max(1.1, nextBumpDistance(g) / top - .18));
}

function takeoff(g, kind) {
  const hang = kind === "big" ? hangTime(g) : 0;
  g.airKind = kind;
  g.lastJumpT = g.t;
  g.airPeak = jumpPeak(g.speed, kind);
  g.airTotal = g.air = kind === "big" ? hang : kind === "hop" ? JUMP.hopAir : JUMP.bounceAir;
  if (kind === "big") {
    g.stats.bigJumps++;
    notify(g, "jump", { airTotal: hang });
  } else {
    g.stats[kind === "hop" ? "hops" : "bounces"]++;
    notify(g, kind);
  }
  return kind;
}

export function press(g) {
  if (g.finished || g.fallT > 0 || g.pendingBump) return null;
  if (canJumpBig(g)) {
    // 踏み切りが稜線を少し越えた場合も、跳ねたときの減速を取り消して跳べる。
    if (g.airKind === "bounce") {
      g.speed = Math.max(g.speed, g.beforeBounce);
      g.stats.bounces--;
      return takeoff(g, "big");
    }
    // 接地中の押下は予約だけにする。大ジャンプの離陸は台の上でだけ起きる。
    g.pendingBump = nextBump(g);
    return null;
  }
  if (!g.air) return takeoff(g, "hop");
  if (g.airKind === "bounce") return null;
  // 押した時点の残り時間と回転角で判定し、その場で板を接地させる。
  notify(g, "brace", { remaining: g.air });
  land(g, g.air);
  return "brace";
}

// 離陸後に加速しても、跳んだときの頂点と滞空時間を通る放物線を保つ。
export function jumpHeight(g) {
  if (!g.air) return 0;
  const u = g.air / g.airTotal;
  return 4 * g.airPeak * u * (1 - u);
}

function spin(g, dir, dt) {
  if (!dir) g.spinArmed = true;
  g.spinHold = g.spinArmed && !!dir && (!g.spinDir || dir === g.spinDir);
  if (g.spinHold) {
    g.spinDir = dir;
    g.rot += dir * dt * SPIN.rate;
  } else if (g.spinDir) {
    const half = Math.ceil(Math.abs(g.rot) * 2 - 1e-8);
    g.rot = g.spinDir * Math.min(half / 2, Math.abs(g.rot) + SPIN.finishRate * dt);
  }
}

function land(g, remaining = Infinity) {
  const { airKind, spinDir, rot, gauge } = g;
  resetAir(g);
  g.landedAt = g.t;
  if (airKind !== "big") return notify(g, "land", { grade: airKind });
  const half = Math.round(2 * Math.abs(rot));
  const spinError = Math.abs(Math.abs(rot) - half / 2);
  if (spinError > SPIN.tolerance) {
    g.stats.spinFalls++;
    return fall(g, "spin");
  }
  let trick = null;
  if (half) {
    const degrees = 180 * half;
    g.lastTrick = { t: g.t, degrees, half, dir: spinDir };
    g.stats.tricks++;
    g.stats.bestTrick = Math.max(degrees, g.stats.bestTrick);
    const points = score(g, "trick", SPIN.points[Math.min(half, SPIN.points.length - 1)], g.lastTrick);
    trick = { ...g.lastTrick, points };
  }
  // パーフェクト基準（残り時間 <= landingWindow かつ 回転誤差 <= BASE_SPIN.tolerance）は据え置き、通常着地・GOOD の許容幅のみ広げる。
  const grade = remaining <= JUMP.landingWindow && spinError <= BASE_SPIN.tolerance ? "perfect"
    : remaining <= JUMP.goodWindow ? "good" : "plain";
  g.stats[grade]++;
  earn(g, BOOST.land + half * BOOST.trickPerHalf + (BOOST[grade] || 0));
  const detail = { grade, gaugeGained: g.gauge - gauge, trick };
  if (grade === "plain") {
    g.speed = Math.max(SPEED.min, g.speed * SPEED.plainLanding);
    notify(g, "land", detail);
  } else {
    if (grade === "perfect") {
      const room = (g.boostT ? SPEED.boost : SPEED.max) - g.speed;
      g.speed += clamp(room, 0, SPEED.landingBoost);
    }
    score(g, "land", SCORE[grade], detail);
  }
}

export const smashing = g => g.boostT > 0 || g.momentum;

// 稲妻は個人ごとに拾える。加速中は残り時間を直接延長し、余る分は次のゲージへ送る。
function collect(g, prev) {
  const items = g.course.bolts;
  while (items && g.boltIndex < items.length && items[g.boltIndex].z <= g.z) {
    const { x, z, half } = items[g.boltIndex++];
    if (z <= prev || g.fallT || Math.abs(x - g.x) > half) continue;
    const before = g.gauge;
    const extended = g.boostT ? Math.min(BOOST.duration - g.boostT, BOOST.duration * .25) : 0;
    g.boostT += extended;
    chargeBoost(g, .25 - extended / BOOST.duration);
    g.stats.bolts++;
    notify(g, "bolt", { x, z, extended, gained: g.gauge - before });
  }
}

function rock(g, f) {
  const dx = Math.abs(g.x - f.x);
  const margin = dx - PLAYER.half - f.w;
  if (margin >= NEAR.width) return;
  const over = g.airKind === "big" || (g.airKind === "hop" && (f.size === "small" || jumpHeight(g) >= JUMP.hopClearsBig));
  if (margin >= 0 || over) {
    const closeness = over ? NEAR.airCloseness : 1 - margin / NEAR.width;
    const reward = nearReward(closeness);
    g.stats.nearMiss++;
    score(g, "near", reward.points, { dx, closeness });
    earn(g, reward.gauge);
  } else if (smashing(g)) {
    const boostLost = clamp(g.boostT - BOOST.smashFloor, 0, BOOST.smashCost);
    g.boostT -= boostLost;
    g.smashedRocks.add(f);
    g.stats.smashed++;
    score(g, "smash", SCORE.smash, { x: f.x, size: f.size, boostLost });
  } else fall(g, "rock", f.x);
}

// コース配列は距離順。同じ列の岩を含め、通過した分だけを一度ずつ判定する。
function cross(g, prev) {
  const list = g.course.features;
  for (let i = g.passed.size; i < list.length && list[i].z <= g.z; i++) {
    const f = list[i];
    g.passed.add(f);
    if (f === g.pendingBump) {
      // 予約した台は、接地したまま着いた時だけ大ジャンプにする。空中で越えたら予約は消える。
      g.pendingBump = null;
      if (f.z >= prev && !g.fallT && !g.air) takeoff(g, "big");
      continue;
    }
    if (f === g.launchRamp) {
      g.launchRamp = null;
      continue;
    }
    if (f.z <= prev || g.fallT) continue;
    if (f.kind === "rock") rock(g, f);
    else if (!g.air) {
      g.beforeBounce = g.speed;
      g.speed = Math.max(SPEED.min, g.speed * SPEED.bounceLoss);
      takeoff(g, "bounce");
    }
  }
  if (g.course.practice) {
    if (prev < PRACTICE_LESSONS.boost && g.z >= PRACTICE_LESSONS.boost) chargeBoost(g, 1);
    const supply = PRACTICE_WALL - 14;
    if (prev < supply && g.z >= supply) chargeBoost(g, 0.6 - g.gauge);
  }
}

function glide(g, dt) {
  const edge = Math.abs(g.x) > EDGE;
  const flow = !edge && !g.air && !g.fallT ? flowAt(g.course, g.z, g.x) : null;
  if (flow !== g.inFlow) {
    g.inFlow = flow;
    if (flow) {
      g.stats.flows++;
      notify(g, "flow", { x: flow.x, z: flow.z });
    } else notify(g, "flowEnd");
  }
  if (flow) g.stats.flowTime += dt;
  const deep = edge && (!g.air || g.airKind === "hop");
  if (!g.fallT) {
    const slope = (gradeAt(g.course, g.z) - 10) / 18;
    const normal = SPEED.max + 6 * slope;
    const top = flow ? (g.boostT ? SPEED.overdrive - 2 : FLOW.cap) + 2 * slope
      : g.boostT ? SPEED.boost + 3 * slope : normal;
    const accel = flow ? FLOW.accel + 12 * slope : g.boostT ? SPEED.boostAccel + 12 * slope : SPEED.accel + 3.2 * slope;
    g.speed += clamp(top - g.speed, -SPEED.overDecay * dt, accel * dt);
    // 急斜面や加速床だけで岩を砕けないよう、ブーストの余勢を別に記録する。
    g.momentum = !!g.boostT || (g.momentum && !flow && g.speed > normal + 3);
  }
  if (g.boostT) {
    g.boostT = deep ? 0 : Math.max(0, g.boostT - dt);
    if (deep) g.stats.boostsLost++;
    if (!g.boostT) notify(g, "boostEnd", deep ? { reason: "edge" } : {});
  } else if (g.t - g.chargedAt > BOOST.decayDelay) {
    g.gauge = Math.max(0, g.gauge - BOOST.decay * dt);
  }
  if (deep) {
    g.stats.edgeTime += dt;
    g.speed = Math.max(SPEED.min, g.speed - SPEED.edgeDrag * dt);
  }
}

function steer(g, dt) {
  const c = curveAt(g.course, g.z);
  const effort = g.steer * c;
  g.carving = !g.air && effort > 0 && Math.abs(c) >= CARVE.minCurve && Math.abs(g.x) <= EDGE;
  if (g.carving) {
    g.stats.carveTime += dt;
    g.carveT += dt * effort;
    earn(g, dt * effort * CARVE.gaugePerSec);
    if (g.carveT >= CARVE.tickSec) {
      g.carveT -= CARVE.tickSec;
      g.stats.carves++;
      score(g, "carve", CARVE.points, { dir: Math.sign(c) });
    }
  }
  // 一定の入力から決まる横速度へ、砂の抵抗で指数的に近づく。
  const grip = g.spinDir ? 0 : g.air ? JUMP.steerInAir : 1;
  const drift = g.air ? 0 : STEER.curveDrift * g.speed / SPEED.max * c * (1 - Math.max(0, g.steer * Math.sign(c)));
  const target = (g.steer * grip * STEER.accel - drift) / STEER.damping;
  g.vx = lerp(target, g.vx, Math.exp(-dt * STEER.damping));
  g.x += g.vx * dt;
  if (Math.abs(g.x) > 1.05) {
    g.x = Math.sign(g.x) * 1.05;
    g.vx = 0;
  }
}

// 判定は板ほぼ1枚以内で通過した二人だけ。低速時も長い待ち時間を接戦に含めない。
export const isCloseFinish = (seconds, meters) => seconds <= .12 && meters <= 1.5;

function finish(g) {
  g.finished = true;
  g.finishTime = g.t;
  g.z = g.course.length;
  if (g.course.practice) return;
  const bonus = Math.max(0, Math.round((SCORE.timePar - g.t) * SCORE.timeBonusPerSec));
  g.score += SCORE.finish + bonus;
  if (g.rival) {
    const { who, finishTime } = g.rival;
    const gap = g.rivalFinishT === null ? finishTime - g.rivalClock : g.rivalFinishT - g.t;
    const won = gap > 0;
    const points = won ? (who === "naru" ? SCORE.raceWinNaru : SCORE.raceWin) : 0;
    g.race = { won, who, gap: Math.round(Math.abs(gap) * 10) / 10, rivalTime: Math.round((g.t + gap) * 10) / 10 };
    // 保存用の0.1秒単位の結果とは別に、演出では先着した瞬間の実測値を使う。
    const distance = toMeters(won ? g.z - rivalAt(g.rival, g.rivalClock).z : g.trailingDistance);
    g.timing = { time: g.t, rivalTime: g.t + gap, gap: Math.abs(gap), distance };
    if (isCloseFinish(g.timing.gap, distance)) g.photo = g.timing;
    g.score += points;
    notify(g, "race", { ...g.race, points });
  }
  g.score = Math.max(0, g.score);
  notify(g, "finish", { bonus });
}

export function step(g, input, dt) {
  if (g.finished || !(dt > 0)) return g;
  dt = Math.min(dt, 0.05);
  // 長押し中は残りわずかで次の分を使う。立て直しだけは転倒後の押し直しで判定。
  if (input?.boost && !g.fallT && Math.abs(g.x) <= EDGE && g.boostT < .15 && g.gauge >= BOOST.minGauge) boost(g);
  const prev = g.z;
  g.t += dt;
  const axis = Number.isFinite(input?.steer) ? input.steer : Number(!!input?.right) - Number(!!input?.left);
  g.steer = g.fallT ? 0 : clamp(axis, -1, 1);
  glide(g, dt);
  g.stats.topSpeed = Math.max(g.speed,g.stats.topSpeed);
  if (g.airKind === "big") spin(g, Math.sign(g.steer), Math.min(dt, g.air));
  steer(g, dt);
  g.z += g.speed * dt;
  g.fallT = Math.max(0, g.fallT - dt);
  if (g.air) {
    g.stats.airTime += dt;
    g.air -= dt;
    if (g.air <= 0) land(g);
  }
  cross(g, prev);
  collect(g, prev);
  if (g.rival) pace(g, dt);
  if (g.z >= g.course.length) finish(g);
  return g;
}

// 相手も同じ板で走る。自然に左右へ切り返し、進路に岩が残るときだけ直前にホップする。
export function botControl(g, skill = "expert", memo = {}) {
  const lane = memo.lane ?? 0;
  const expert = skill === "expert";
  // 最初の稜線では横に並び、自分の前を塞がない。
  let target = g.z < 90 ? memo.startX ?? lane : lane + 0.28 * Math.sin(g.z / 61);
  if (expert) {
    const flowLook = memo.flowLook ?? 40;
    const boltLook = memo.boltLook ?? 48;
    const boltSpan = memo.boltSpan ?? Infinity;
    const stream = g.course.flows?.find(f => f.z + f.length > g.z && f.z < g.z + flowLook);
    const item = g.course.bolts?.[g.boltIndex];
    if (stream) target = stream.x;
    else if (item && item.z - g.z < boltLook && Math.abs(item.x - g.x) <= boltSpan) target = item.x;
  }
  const aim = target - g.x - g.vx * 0.2;
  let axis = Math.abs(aim) > 0.04 ? Math.sign(aim) : 0;
  let action = null;
  if (g.airKind === "big") {
    axis = expert && g.spinArmed && Math.abs(g.rot) < (memo.only360 ? 0.7 : 1.65)
      ? (g.stats.bigJumps % 2 ? 1 : -1) : 0;
    const landAt = skill === "good" || skill === "rival" ? .45 : .16;
    if (g.air <= landAt && !g.spinHold && Number.isInteger(g.rot * 2)) action = "press";
  } else if (!g.air && skill !== "none") {
    if (canJumpBig(g)) {
      axis = 0;
      action = "press";
    } else if (g.boostT < 0.32) {
      const list = g.course.features;
      for (let i = g.passed.size; i < list.length; i++) {
        const f = list[i];
        if (f.z - g.z > g.speed * 0.31) break;
        if (f.kind === "rock" && Math.abs(f.x - g.x - g.vx * 0.22) < f.w + PLAYER.half + 0.18) {
          action = "press";
          break;
        }
      }
    }
  }
  if (skill !== "none" && !action && !g.fallT && g.gauge >= (memo.boostAt ?? 0.3)
      && g.boostT / BOOST.duration + g.gauge <= 1) action = "boost";
  return { input: { steer: axis }, action };
}

export function botStep(g, skill, memo, dt = 1 / 60) {
  const { input, action } = botControl(g, skill, memo);
  if (action === "press") press(g);
  if (action === "boost") boost(g);
  return step(g, input, dt);
}

// スタート前に30Hzの軌跡を作る。レース中は再計算せず、2点間の位置と姿勢だけ補間する。
const HZ = 30;
// 台と稲妻の位置を狙う上級は360°、なるは720°。新しい加速ラインに合わせた発進と貯まり方。
const rivals = {
  easy: { launch: SPEED.start - .6, charge: .75 },
  normal: { launch: SPEED.start },
  hard: {
    launch: SPEED.start - 1.8, lane: 0,
    flowLook: 32, boltLook: 34, boltSpan: .48,
    rubber: { easeOff: .82, lag: 2.5, keep: .4 },
  },
  naru: {
    launch: SPEED.start - 1.6, boostAt: .38, lane: .4,
    flowLook: 36, boltLook: 40, boltSpan: .70,
  },
};
export function rivalRun(course, { who = "noor", tier = course.tier } = {}) {
  if (who !== "naru") who = "noor";
  const tune = who === "noor" ? TIER_TUNING[tierOf(tier)] : null;
  const plan = { ...RIVALS[who], ...tune?.noor, ...rivals[tune ? tierOf(tier) : "naru"] };
  const g = createGame(course, { charge: plan.charge });
  g.x = plan.startX;
  plan.lane ??= g.x;
  g.speed = plan.launch;
  const samples = [];
  for (let frame = 0; ; frame++) {
    if (frame % 2 === 0 || g.finished) {
      const { t, z, x, vx, speed, air, airKind, airTotal, airPeak, landedAt, rot, fallT, boostT } = g;
      samples.push({ t, z, x, vx, speed, air, airKind, airTotal, airPeak, landedAt, rot, fallT, boostT, flow: +!!g.inFlow });
    }
    if (g.finished) break;
    botStep(g, plan.skill, plan);
  }
  return {
    who, samples, tier: tune && tierOf(tier), finishTime: g.t, falls: g.falls, stats: g.stats,
    easeOff: plan.easeOff !== false, rubber: { ...RUBBER, ...tune?.rubber, ...plan.rubber },
  };
}

export function rivalAt(rival, t) {
  const { samples, finishTime } = rival;
  const i = clamp(Math.floor(t * HZ), 0, samples.length - 2);
  const a = samples[i], b = samples[i + 1];
  if (t >= finishTime) {
    const u = Math.min(1, (t - finishTime) / RIVAL_COAST.coast);
    const side = RIVAL_COAST.side * (Math.sign(b.x) || 1);
    return {
      ...b, t, x: lerp(b.x, side, u * (2 - u)), z: b.z + b.speed * RIVAL_COAST.coast * u * (1 - u / 2),
      speed: b.speed * (1 - u), vx: 0, boostT: 0, finished: true,
    };
  }
  const k = clamp((t - a.t) / (b.t - a.t), 0, 1);
  const pose = k < 0.5 ? a : b;
  const stable = a.airKind === b.airKind;
  return {
    ...pose, t, x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k),
    rot: stable ? lerp(a.rot, b.rot, k) : pose.rot, air: stable ? lerp(a.air, b.air, k) : pose.air, finished: false,
  };
}

function pace(g, dt) {
  const r = g.rival;
  if (g.rivalFinishT !== null) {
    g.rivalClock += dt;
    return;
  }
  const rules = r.rubber;
  const ahead = r.samples[Math.min(r.samples.length - 1, Math.round(g.rivalClock * HZ))].z;
  const gap = g.z - ahead;
  const limit = rubberCaps(Math.max(g.z, ahead) / g.course.length, rules);
  const strength = clamp((Math.abs(gap) - rules.gap) / rules.span, 0, 1);
  const adjust = gap > 0 ? rules.catchUp - 1 : r.easeOff ? rules.easeOff - 1 : 0;
  // 終盤は追い上げの分を返す。なるは先行した後に待たない。
  const offset = g.rivalClock - (g.t - dt);
  const desired = clamp(offset + strength * adjust, gap < 0 ? -limit.lag : 0, gap > 0 ? limit.lead : 0);
  const rate = 1 + clamp(desired - offset, -rules.settle, rules.settle);
  g.rivalRate = lerp(g.rivalRate, rate, dt * rules.ease);
  g.rivalClock += g.rivalRate * dt;
  if (g.rivalClock >= r.finishTime) {
    g.rivalFinishT = g.t;
    g.trailingDistance = Math.max(0, g.course.length - g.z);
  }
}
