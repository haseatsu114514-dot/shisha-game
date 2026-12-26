// ろくろ（陶芸工房「雲窯 東京工房」でハガルを挽くミニゲーム）の仕組み。2026-12-02 試作。
// 画面・音には触れない純粋な計算だけを置く（node のテスト remake/test/rokuro_model.mjs から直接呼ぶ）。
// ろくろの結果を本編へ渡す。焼き上がる器の表は本編と共有する。
//
// 工程は5つ。初級は回転を自動で調整し、中級・上級はペダル（ろくろの回転）も操作する。
//   center 芯出し : 押す・離すで力（pressure）を金の帯に保つと、ぶれ（wobble）が減る。強すぎると土が逃げる（collapse）
//   open   くぼみ : 長押しで親指を沈める。金の線（target）で離すと底ができる。沈めすぎると底が抜ける（pierce。メグルがつなぐ）
//   pull   挽き上げ: 金の輪が下から上へ上がる。指（handY）で追う。3回
//   shape  形     : 左右に動かして口の広さを決める。離すと、近い形（筒・椀・平）に決まる
//   cut    糸切り : ペダルを戻して、止まってから糸を引く（回ったまま切ると底がねじれる）
//
// 段（初級・中級・上級。2026-12-02 オーナー「上級まであってクリアで火種」）は、ほかのミニゲームと同じ共通の型（core/play-tiers.js）。
// 初級は加減と回転を補助し、手の動きを覚える。クリアはどの段も評価B以上。

import { ROKURO_FAMILIES, SHAPES, SHAPE_IDS, GRADES, hagalSpec, rokuroCleared, ROKURO_CLEAR_GRADE } from "../../js/core/rokuro.js";
import { TIERS, TIER_LABEL } from "../../js/core/play-tiers.js";
export { SHAPES, SHAPE_IDS, GRADES, hagalSpec, rokuroCleared, ROKURO_CLEAR_GRADE, TIERS, TIER_LABEL };

export const STEPS = Object.freeze(['center', 'open', 'pull', 'shape', 'cut']);
export const STEP_LABELS = Object.freeze({ center: '芯出し', open: 'くぼみ', pull: '挽き上げ', shape: '形', cut: '糸切り' });
/** 工程ごとの、ちょうどよい回転（ペダル 0〜1）。芯出しは速く、挽き上げ・形はゆっくり、糸切りは止める */
export const SPEED_BANDS = Object.freeze({ center: [0.65, 1], open: [0.45, 0.8], pull: [0.3, 0.6], shape: [0.25, 0.55], cut: [0, 0.2] });
export function autoPedal(step) {
  const [low, high] = SPEED_BANDS[step];
  return step === 'cut' ? 0 : (low + high) / 2;
}
// 毎秒 2.2 回転。表示と盤の回転を同じ軸で扱う。
export const MAX_RPM = 132;
export const CENTER = Object.freeze({ band: [0.45, 0.78], sweet: 0.615, burst: 0.92, burstHold: 0.5, done: 0.06, rise: 0.5, fall: 0.6, rate: 0.36, budget: 7 });
export const OPEN = Object.freeze({ target: [0.78, 0.86], ideal: 0.82, pierce: 0.97, rate: 0.32, slow: 0.6, offRate: 0.12 });
export const PULL = Object.freeze({ count: 3, duration: 1.6, tolerance: 0.12, slack: 0.03, span: 0.2, tapDuration: 0.24, tapTravel: 0.08 });
/**
 * 段ごとの難しさ。中級は試作の時の値（上の CENTER・OPEN・PULL）。
 * - 初級: 力と深さに上限を設ける。挽き上げは時間を計らず、下から上へ2回なぞる
 * - 上級: 金の帯・金の線が細く、押しすぎるとすぐ崩れ、底もすぐ抜ける。輪は速く、ずれに厳しい。形も狙った位置に止める
 */
export const TIER_PARAMS = Object.freeze({
  easy: Object.freeze({
    center: Object.freeze({ ...CENTER, band: [0.4, 0.82], sweet: 0.61, burst: 0.95, burstHold: 0.7, rate: 0.5, budget: 9 }),
    open: Object.freeze({ ...OPEN, target: [0.74, 0.88], ideal: 0.81, pierce: 0.985, rate: 0.28 }),
    pull: Object.freeze({ ...PULL, count: 2, startMax: 0.34, endMin: 0.86, duration: 2.0, slack: 0.05, span: 0.26 }),
    shapeMiss: 110,
  }),
  normal: Object.freeze({ center: CENTER, open: OPEN, pull: PULL, shapeMiss: 150 }),
  hard: Object.freeze({
    center: Object.freeze({ ...CENTER, band: [0.5, 0.72], sweet: 0.61, burst: 0.86, burstHold: 0.35, rate: 0.3, budget: 6 }),
    open: Object.freeze({ ...OPEN, target: [0.8, 0.845], ideal: 0.82, pierce: 0.95, rate: 0.36 }),
    pull: Object.freeze({ ...PULL, duration: 1.3, slack: 0.02, span: 0.16 }),
    shapeMiss: 190,
  }),
});
export const tierParams = tier => TIER_PARAMS[TIERS.includes(tier) ? tier : 'normal'];
/** これより均一さ（evenness）が低い器は「ゆがみ」の説明が付く（性能には効かない） */
export const WARP_LINE = 0.55;
export const WEIGHTS = Object.freeze({ center: 0.25, open: 0.2, pull: 0.3, shape: 0.15, cut: 0.1 });
export const RESULT_VERSION = 2; // 2: 系統なしはストレートとして受け取る。段（tier）と、この回にクリアした段（clears）を足した

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clamp01 = v => clamp(Number.isFinite(v) ? v : 0, 0, 1);
const round = (v, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;

export function createThrow(tier = 'normal', family = 'straight') {
  if (!ROKURO_FAMILIES.includes(family)) throw new RangeError('工房で挽けない系統');
  const t = TIERS.includes(tier) ? tier : 'normal';
  return {
    tier: t, family, cfg: TIER_PARAMS[t],
    step: 'center', time: 0, stepTime: 0, speed: 0, angle: 0, wasPress: false, needRelease: false, done: false,
    speedState: 'slow', offBand: {}, scores: {},
    pressure: 0, centerStart: null, overHold: 0, wobble: 1, collapses: 0, centerHalf: false,
    depth: 0, pierced: false,
    pull: null, pulls: [], guide: 0, handY: 0,
    shapeX: 0, shapeGrab: null, shapeMoved: 0, holdTime: 0, shape: null,
    twisted: false, cutAt: null, cutQueued: false,
  };
}

/** いちばん近い形 */
export function nearestShape(x) {
  return SHAPE_IDS.reduce((best, id) => Math.abs(SHAPES[id].x - x) < Math.abs(SHAPES[best].x - x) ? id : best, 'wan');
}

export function gradeFor(score) {
  return score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
}

/** 挽き上げ1回ぶんの出来（0〜1）。指と金の輪の平均のずれから決める */
export function pullAccuracy(meanError, cfg = PULL) {
  return clamp01(1 - Math.max(0, meanError - cfg.slack) / cfg.span);
}

/** 平均のずれに向きがあれば、指を速める・遅くする目安にする。 */
function pullIssue(pull, complete, offSpeed, accuracy) {
  if (!complete) return 'early';
  if (offSpeed) {
    if (pull.fast >= pull.off * 0.75) return 'fastWheel';
    if (pull.fast <= pull.off * 0.25) return 'slowWheel';
    return 'wheel';
  }
  if (accuracy >= 0.85) return null;
  if (Math.abs(pull.bias) < pull.err / 3) return 'trace';
  return pull.bias < 0 ? 'lag' : 'lead';
}

/** 壁の高さの進み（完了した回数と、進行中の1回の割合）。描画用 */
export function wallProgress(s) {
  return s.pulls.length + (s.pull?.progress ?? s.pull?.rise ?? 0);
}

/** 中級・上級の形決め。小さな指ぶれと意図的な操作を分け、合図と確定で同じ条件を見る。 */
export function shapeMovedEnough(s) {
  return s.shapeMoved >= 0.35 || (s.shapeMoved >= 0.15 && s.holdTime >= 0.3);
}

function finishStep(s, name, score, events) {
  s.scores[name] = Math.round(clamp(score, 0, 100));
  events.push({ type: 'stepDone', step: name, score: s.scores[name] });
  const next = STEPS[STEPS.indexOf(name) + 1];
  s.stepTime = 0;
  // 指を離した瞬間に決まった工程なら、描画を待たずに次の入力を受け付ける。
  s.needRelease = s.wasPress || (name === 'center' && s.tier !== 'easy');
  if (next) {
    s.step = next;
    events.push({ type: 'stepStart', step: next });
  }
}

function offBandPenalty(s, name, perSecond) {
  return Math.max(0, (s.offBand[name] || 0) - 0.6) * perSecond;
}

function stepEasyPull(s, handY, down, up, events) {
  const { startMax, endMin, count } = s.cfg.pull;
  if (down && !s.pull) {
    if (handY > startMax) {
      events.push({ type: 'pullRetry' });
      return;
    }
    s.pull = { startY: handY, progress: 0 };
    s.guide = 1;
    events.push({ type: 'pullStart', index: s.pulls.length });
  }
  const pull = s.pull;
  if (!pull) return;
  pull.progress = Math.max(pull.progress, clamp01((handY - pull.startY) / (endMin - pull.startY)));
  if (handY < endMin && !up) return;
  s.pull = null;
  s.guide = 0;
  if (handY < endMin) {
    events.push({ type: 'pullRetry' });
    return;
  }
  s.pulls.push(1);
  events.push({ type: 'pullDone', index: s.pulls.length - 1, accuracy: 1, short: false, offSpeed: false, issue: null });
  if (s.pulls.length >= count) finishStep(s, 'pull', 100, events);
}

/**
 * 1コマ進める。input: { pedal 0〜1, press 押しているか, handX -1〜1（手元の横）, handY 0〜1（手元の縦。下が0） }
 * squeeze は中心へ寄せた距離、dig は下へ押し込んだ深さ（任意、0〜1）。
 * 初級では形を直接選ぶ shapeChoice（形のID）と、糸切りの入力 cutTap（true）も使える。
 * 戻り値: その間に起きた出来事の配列（stepDone / stepStart / collapse / pierce / shallow / pullStart / pullTap / pullRetry / pullDone / shapeHint / cut / done）
 */
export function step(s, dt, input = {}) {
  const events = [];
  if (s.done) return events;
  dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
  s.time += dt;
  s.stepTime += dt;
  const easy = s.tier === 'easy';
  const pedal = easy ? autoPedal(s.step) : clamp01(input.pedal);
  s.speed += (pedal - s.speed) * Math.min(1, dt * 3);
  if (Math.abs(pedal - s.speed) < 1e-4) s.speed = pedal;
  s.angle = (s.angle + s.speed * dt * Math.PI * 2 * MAX_RPM / 60) % (Math.PI * 2);
  let press = !!input.press;
  if (s.needRelease) { if (press) press = false; else s.needRelease = false; }
  const down = press && !s.wasPress, up = !press && s.wasPress;
  s.wasPress = press;
  const [lo, hi] = SPEED_BANDS[s.step];
  s.speedState = s.speed < lo - 0.02 ? 'slow' : s.speed > hi + 0.02 ? 'fast' : 'ok';
  // 止まった土の片側を押しても全周の芯は出ない。低速では一周にかかる時間に応じて作業も進む。
  const turning = s.speed >= 0.05;
  const speedOk = s.speedState === 'ok';
  if (!speedOk && press && s.step !== 'cut') s.offBand[s.step] = (s.offBand[s.step] || 0) + dt;
  const cfg = s.cfg ?? TIER_PARAMS.normal, CENTER = cfg.center, OPEN = cfg.open, PULL = cfg.pull;

  switch (s.step) {
    case 'center': {
      // 最初に土を押さえるまで、手順を読んだり回転を合わせたりする時間は採点に入れない。
      if (press) s.centerStart ??= s.stepTime;
      // 手を中央に寄せる距離で押す強さを決める。指を止めたら力も安定する。
      const limit = easy ? CENTER.sweet : 1;
      if (press && Number.isFinite(input.squeeze) && (!easy || input.squeeze >= CENTER.sweet)) {
        const goal = Math.min(limit, clamp01(input.squeeze));
        s.pressure += (goal - s.pressure) * Math.min(1, dt * 8);
      } else {
        s.pressure = press ? Math.min(limit, s.pressure + CENTER.rise * dt) : Math.max(0, s.pressure - CENTER.fall * dt);
      }
      if (turning && s.pressure > CENTER.burst) {
        s.overHold += dt;
        if (s.overHold >= CENTER.burstHold) {
          s.collapses += 1;
          s.wobble = Math.min(1, s.wobble + 0.35);
          s.pressure = 0.2;
          s.overHold = 0;
          events.push({ type: 'collapse' });
        }
      } else s.overHold = 0;
      const [a, b] = CENTER.band;
      if (turning && s.pressure >= a && s.pressure <= b) {
        // 帯の真ん中ほど早く落ち着く。回転が足りないと、なかなか芯が出ない
        const sweet = 1 - Math.abs(s.pressure - CENTER.sweet) / ((b - a) / 2) * 0.5;
        s.wobble = Math.max(0, s.wobble - CENTER.rate * dt * sweet * (speedOk ? 1 : s.speed / lo * 0.72));
      }
      if (!s.centerHalf && s.wobble < 0.5) { s.centerHalf = true; events.push({ type: 'centerHalf' }); }
      if (s.wobble <= CENTER.done) {
        const score = 100 - s.collapses * 18 - Math.max(0, s.stepTime - s.centerStart - CENTER.budget) * 3 - offBandPenalty(s, 'center', 4);
        s.wobble = 0;
        s.pressure = 0;
        finishStep(s, 'center', easy ? 100 : score, events);
      }
      break;
    }
    case 'open': {
      if (press && turning) {
        const rate = speedOk ? OPEN.rate : OPEN.offRate * Math.min(1, s.speed / lo);
        // 指先が先に下がっても、土は回りながら少しずつ沈む。上へ戻しても穴は埋まらない。
        const dragged = Number.isFinite(input.dig);
        const goal = dragged && !easy ? Math.max(s.depth, clamp01(input.dig)) : 1;
        const advance = rate * dt * (s.depth > 0.6 ? OPEN.slow : 1) * (dragged ? 2.4 : 1);
        s.depth = Math.min(easy ? OPEN.ideal : 1, goal, s.depth + advance);
        if (s.depth >= OPEN.pierce) {
          s.pierced = true;
          s.depth = OPEN.ideal;
          events.push({ type: 'pierce' });
          finishStep(s, 'open', 40 - offBandPenalty(s, 'open', 4), events);
          break;
        }
      }
      if (up) {
        if (s.depth >= OPEN.target[0]) {
          finishStep(s, 'open', easy ? 100 : 100 - Math.abs(s.depth - OPEN.ideal) * 500 - offBandPenalty(s, 'open', 4), events);
        } else if (s.depth > 0.3) events.push({ type: 'shallow', depth: round(s.depth) });
      }
      break;
    }
    case 'pull': {
      const handY = clamp01(input.handY);
      s.handY = handY;
      if (easy) {
        stepEasyPull(s, handY, down, up, events);
        break;
      }
      if (!s.pull && down && turning) {
        s.pull = { t: 0, err: 0, bias: 0, off: 0, fast: 0, startY: handY, rise: 0 };
        events.push({ type: 'pullStart', index: s.pulls.length });
      }
      if (s.pull) {
        const pull = s.pull;
        if (press) {
          if (!turning) break;
          pull.t += dt;
          s.guide = clamp01(pull.t / PULL.duration);
          const offset = handY - s.guide;
          pull.err += Math.abs(offset) * dt;
          pull.bias += offset * dt;
          if (!speedOk) pull.off += dt;
          if (s.speedState === 'fast') pull.fast += dt;
        }
        pull.rise = Math.max(pull.rise, handY - pull.startY);
        const complete = pull.t >= PULL.duration;
        if (complete || !press) {
          s.pull = null;
          s.guide = 0;
          // 根元で長押ししても壁は伸びない。上への動きがなければ回数を残してやり直す。
          if (pull.rise < PULL.tapTravel && (pull.t < PULL.tapDuration || pull.startY < PULL.tapTravel)) {
            events.push({ type: 'pullTap' });
            break;
          }
          const t = Math.max(pull.t, 1e-3);
          const offSpeed = pull.off / t > 0.3;
          let accuracy = pullAccuracy(pull.err / t, PULL);
          if (!complete) accuracy *= clamp01(pull.t / PULL.duration);
          if (offSpeed) accuracy *= 0.8;
          accuracy = round(accuracy);
          s.pulls.push(accuracy);
          events.push({ type: 'pullDone', index: s.pulls.length - 1, accuracy, short: !complete, offSpeed,
            issue: pullIssue(pull, complete, offSpeed, accuracy) });
          if (s.pulls.length >= PULL.count) {
            const mean = s.pulls.reduce((a, b) => a + b, 0) / s.pulls.length;
            finishStep(s, 'pull', mean * 100, events);
          }
        }
      }
      break;
    }
    case 'shape': {
      if (easy && SHAPE_IDS.includes(input.shapeChoice)) {
        s.shape = input.shapeChoice;
        s.shapeX = SHAPES[s.shape].x;
        s.shapeGrab = null;
        finishStep(s, 'shape', 100, events);
        break;
      }
      const handX = clamp(Number.isFinite(input.handX) ? input.handX : 0, -1, 1);
      if (down) { s.shapeGrab = { x0: handX, s0: s.shapeX }; s.holdTime = 0; s.shapeMoved = 0; }
      // 最終位置が pointerup だけで届く速いスライドも反映する。
      if ((press || (up && Number.isFinite(input.handX))) && s.shapeGrab && turning) {
        s.holdTime += dt;
        const next = clamp(s.shapeGrab.s0 + (handX - s.shapeGrab.x0) * 1.6, -1, 1);
        s.shapeMoved = Math.max(s.shapeMoved, Math.abs(next - s.shapeGrab.s0));
        s.shapeX = next;
      }
      if (up && s.shapeGrab) {
        s.shapeGrab = null;
        if (easy) {
          // 初級は何度でもコテを当て、口の広がりを見比べてから札で確定する。
          s.shapeX = SHAPES[nearestShape(s.shapeX)].x;
        } else if (shapeMovedEnough(s)) {
          s.shape = nearestShape(s.shapeX);
          const miss = Math.abs(s.shapeX - SHAPES[s.shape].x);
          finishStep(s, 'shape', 100 - miss * cfg.shapeMiss - offBandPenalty(s, 'shape', 5), events);
        } else events.push({ type: 'shapeHint' });
      }
      break;
    }
    case 'cut': {
      if (easy) {
        s.cutQueued ||= down || input.cutTap === true;
        if (!s.cutQueued || s.speed > 0.05) break;
        s.cutQueued = false;
      }
      if (easy || down) {
        s.twisted = !easy && s.speed > SPEED_BANDS.cut[1] + 0.02;
        s.cutAt = s.time;
        events.push({ type: 'cut', twisted: s.twisted });
        finishStep(s, 'cut', s.twisted ? 50 : 100, events);
        s.done = true;
        events.push({ type: 'done' });
      }
      break;
    }
  }
  return events;
}

/** 器の均一さ（0〜1）。芯出しと挽き上げの出来から。ねじれ・底抜けで少し下がる */
export function evenness(s) {
  const pulls = s.pulls.length ? s.pulls.reduce((a, b) => a + b, 0) / s.pulls.length : 0;
  return round(clamp01(0.3 * (s.scores.center ?? 0) / 100 + 0.7 * pulls - (s.twisted ? 0.1 : 0) - (s.pierced ? 0.05 : 0)));
}

export function totalScore(scores) {
  return Math.round(STEPS.reduce((sum, name) => sum + WEIGHTS[name] * clamp(Number(scores[name]) || 0, 0, 100), 0));
}

/** 挽き終えた結果（本編へ送る形）。まだ終わっていなければ null */
export function throwResult(s) {
  if (!s.done || !s.shape) return null;
  const score = totalScore(s.scores);
  const even = evenness(s);
  const result = {
    type: 'rokuro-result', version: RESULT_VERSION,
    grade: gradeFor(score), score, shape: s.shape, family: s.family, tier: s.tier ?? 'normal', cleared: rokuroCleared(gradeFor(score)),
    steps: Object.fromEntries(STEPS.map(name => [name, s.scores[name] ?? 0])),
    evenness: even, warped: even < WARP_LINE,
    collapses: s.collapses, piercedBottom: s.pierced, twisted: s.twisted,
  };
  result.hagal = hagalSpec(result);
  return result;
}

/** 本編が受け取った結果を検査する（形の合わないものは null）。性能は送られた値を信じず、形と評価から作り直す */
export function readRokuroResult(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.type !== undefined && data.type !== 'rokuro-result') return null;
  if (data.family !== undefined && !ROKURO_FAMILIES.includes(data.family)) return null;
  if (data.version !== RESULT_VERSION || !SHAPE_IDS.includes(data.shape) || !GRADES.includes(data.grade) || !TIERS.includes(data.tier)) return null;
  const score = Number(data.score), even = Number(data.evenness);
  if (!Number.isFinite(score) || score < 0 || score > 100 || !Number.isFinite(even) || even < 0 || even > 1) return null;
  if (gradeFor(score) !== data.grade) return null;
  // この回（「もう一度」を含む）にクリアした段。この結果自身がクリアなら、その段も入れる。知らない段は捨てる
  const clears = TIERS.filter(t => (Array.isArray(data.clears) && data.clears.includes(t)) || (t === data.tier && rokuroCleared(data.grade)));
  const result = {
    grade: data.grade, score: Math.round(score), shape: data.shape, family: data.family ?? 'straight', tier: data.tier, cleared: rokuroCleared(data.grade), clears,
    evenness: round(even), warped: even < WARP_LINE,
    collapses: Number.isInteger(data.collapses) && data.collapses >= 0 ? data.collapses : 0,
    piercedBottom: data.piercedBottom === true, twisted: data.twisted === true,
  };
  result.hagal = hagalSpec(result);
  return result;
}

/**
 * 試験用の自動操縦（?pilot=auto）。いまの状態から、上手な人の入力を返す。shape は目指す形
 */
export function pilotInput(s, shape = 'wan', memory = {}) {
  const cfg = s.cfg ?? TIER_PARAMS.normal, OPEN = cfg.open, PULL = cfg.pull;
  const input = { pedal: autoPedal(s.step), press: false, handX: 0, handY: 0 };
  if (s.needRelease) return input;
  if (s.tier === 'easy') {
    switch (s.step) {
      case 'center': input.press = true; break;
      case 'open': input.press = s.depth < OPEN.ideal; break;
      case 'pull':
        input.press = !!s.pull || !s.wasPress;
        input.handY = s.pull ? clamp01(s.handY + (memory.dt ?? 1 / 60) / PULL.duration) : 0;
        break;
      case 'shape': input.shapeChoice = SHAPE_IDS.includes(shape) ? shape : 'wan'; break;
      case 'cut': input.cutTap = true; break;
    }
    return input;
  }
  switch (s.step) {
    case 'center':
      if (s.speedState !== 'ok') break;
      memory.hold = s.pressure < 0.56 ? true : s.pressure > 0.68 ? false : memory.hold ?? true;
      input.press = memory.hold;
      break;
    case 'open':
      if (s.speedState !== 'ok') break;
      input.press = s.depth < OPEN.ideal - 0.005;
      if (!input.press && s.depth < OPEN.target[0]) input.press = true;
      break;
    case 'pull':
      if (s.speedState !== 'ok') break;
      // 1回挽くごとに指を離し、下から押し直す
      if (s.pull) input.press = true;
      else {
        memory.idle = (memory.idle || 0) + 1;
        input.press = memory.idle > 10;
        if (input.press) memory.idle = 0;
      }
      input.handY = s.pull ? clamp01((s.pull.t + (memory.dt ?? 1 / 60)) / PULL.duration) : 0;
      break;
    case 'shape': {
      if (s.speedState !== 'ok') break;
      memory.t = (memory.t || 0) + 1;
      const goal = SHAPES[shape]?.x ?? 0;
      if (memory.t < 4) { input.press = true; input.handX = 0; break; }
      if (memory.t < 30) { input.press = true; input.handX = goal === 0 ? 0.3 * Math.sin(memory.t / 4) : goal / 1.6 * Math.min(1, (memory.t - 4) / 20); break; }
      input.press = memory.t < 34;
      input.handX = goal / 1.6;
      break;
    }
    case 'cut':
      input.press = s.speed <= 0.05;
      break;
  }
  return input;
}
