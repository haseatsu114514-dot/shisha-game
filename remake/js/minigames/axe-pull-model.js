// Experimental input/session adapter. The WATL scoring model remains the single authority.
import { AIM_RANGE, MODES, DIVISIONS, POWER, RULESET, resolveThrow, releaseAimAt, canCall, totalOf, gradeOf } from './axe-model.js';
import { createMatch, takeTurn, turnOf, resolveTurn, planOpponent, matchResult, inSuddenDeath, suddenDeathTarget } from './axe-match.js';
import { pickChallenges, evaluateChallenges, rankOf, titleOf } from './axe-challenges.js';
import { sessionStats } from './axe-presentation.js';
import { AXE_EQUIPMENT, AXE_EQUIPMENT_VERSION, axePower } from './axe-equipment.js';

export const SCENE = Object.freeze({ width: 1600, height: 900, cx: 800, cy: 430, radius: 260, pullDistance: 230 });
export const INPUT_VERSION = 'tap-pull-preview-v1';
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function scenePoint(rect, clientX, clientY) {
  if (![rect.left, rect.top, rect.width, rect.height, clientX, clientY].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0) return null;
  const k = Math.min(rect.width / SCENE.width, rect.height / SCENE.height);
  const x = (clientX - rect.left - (rect.width - SCENE.width * k) / 2) / k;
  const y = (clientY - rect.top - (rect.height - SCENE.height * k) / 2) / k;
  return x < 0 || x > SCENE.width || y < 0 || y > SCENE.height ? null : { x, y };
}
export function boardPoint(p) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const x = (p.x - SCENE.cx) / SCENE.radius, y = (p.y - SCENE.cy) / SCENE.radius;
  return Math.abs(x) <= AIM_RANGE && Math.abs(y) <= AIM_RANGE ? { x, y } : null;
}
/** 本編の投げ方（2026-11-12 オーナー「最後に投げる時はフリップで弾いて前に弾く感じ。実際に斧を投げるような感じで」）:
 *  的に触れた所が狙い。そこから上（前）へ素早く弾いて離すと投げる。
 *  - 強さ: スワイプの勢い＝弾きの頂点までの間で、window ms 以上の区間の上向きの速さ（画面の高さ／秒）のいちばん速いところ。
 *    base で回転がちょうど（POWER.ideal）、速さが2倍・半分になるごとに perDouble だけ強く・弱く。
 *    速さは見た目の量なので対数で取る（適正の帯 0.54〜0.70 ＝ base の 0.71〜1.41 倍の速さ）。
 *    2026-12-05 #4867（オーナー「PC（マウス）だとフリックの勢いが付かない。飛ばないことがある」）: 以前は「離す直前 window ms」だけで測っていた。
 *    マウスは上へ振ってから止まり、少し遅れてボタンを離すので、離す直前は減速中か止まっている（止まっている間は pointermove が来ない）。
 *    止まりが window を超えると区間の動きが 0 になって黙って取り消し、超えなくても減速した遅い速さになっていた。
 *    タッチは動かしたまま指を離すので差が出ていた。いちばん速い区間で測ると、離す前に止まっても・減速しても、振った勢いがそのまま残る。
 *  - 左右の流れ: 弾いた向きの傾き（tan = tilt、±1 で 45°）が横方向の投げになる（2026-11-22 オーナー要望）。
 *    少し斜めなら少し、大きく斜めなら大きく横へ流れ、着地点が横へずれる（板の外＝外れもありうる）。
 *    tilt から着地点までの換算（drift）は axe.js 側（AXE_FEEL.flick.drift）。lean は従来の小さいぶれ量（tilt × lean）で互換用に残す。
 *  - 投げにならない: 上へ shortRise（画面の高さの割合）に届かない・傾きが wildLean（約54°）を超える・下へ動いた。
 *    ただし何も言わずに取り消すと「弾いたのに何も起きない」になるので（2026-11-13 手応えレビュー指摘3・桜井 #104）、
 *    取り消しには理由（miss）を返す。触れて離しただけ（tapRise 未満）と、上へ弾いて元へ戻した時は理由なし（狙いを決めただけ）。
 *  - 浅い弾き（shortRise〜minRise）は弱い投げ（shortRaw ＝ 柄から当たる強さ）として成立させ、結果を返す。
 *  - 斜め（maxLean〜wildLean）は横のぶれを最大に張り付けて投げは成立させる（下手な投げになるが無反応にはならない）。
 *  時刻は event.timeStamp（入力が起きた時刻）。検査は CDP の timestamp で同じ値を再現できる。 */
export const FLICK = Object.freeze({ window: 90, minRise: .06, shortRise: .04, tapRise: .015, shortRaw: .34,
  base: 2.4, perDouble: .16, lean: .25, maxLean: 1, wildLean: 1.4, driftCurve: 1.6 });
/** 弾きの読み取り: 投げになるなら { throw: { raw, speed, rise, lean, short, wild } }、ならないなら { miss: 理由 | null }。
 *  理由: "shallow"（浅い）・"lean"（斜めすぎ）・"down"（下へ動いた）。null は触れただけ・戻しただけ・読めない入力。 */
export function flickRead(samples, height) {
  if (!Array.isArray(samples) || samples.length < 2 || !Number.isFinite(height) || height <= 0) return { miss: null };
  if (!samples.every(s => s && [s.t, s.x, s.y].every(Number.isFinite))) return { miss: null };
  const first = samples[0], release = samples.at(-1);
  // 離す前の停止（長さは問わない。マウスは止めてからボタンを離す）や小さな戻りは、弾きの頂点までで測る。
  let end = samples.length - 1;
  for (let i = end - 1; i > 0; i--) {
    const sample = samples[i];
    if (sample.y <= samples[end].y && release.y - sample.y <= height * FLICK.tapRise) end = i;
  }
  const last = samples[end];
  const rise = (first.y - last.y) / height;
  if (rise <= -FLICK.minRise) return { miss: "down" };
  if (rise < FLICK.shortRise) return { miss: rise >= FLICK.tapRise ? "shallow" : null };
  // 上へ弾いた後、半分より多く下へ戻してから離したら、戻した＝取り消し（以前は離す直前の下向きの動きで取り消しになっていた）
  let top = first.y;
  for (const s of samples) top = Math.min(top, s.y);
  if (release.y - top > (first.y - top) / 2) return { miss: null };
  // 頂点までの各点で終わる window ms 以上の区間（その区間より前の最後の点から）の速さを比べ、いちばん速い区間で速さと向きを測る。
  // 全体が window より短い弾きは全体で測る（以前と同じ）。区間は必ず window 以上あるので、点の間隔の揺れで速さが跳ねない。
  let best = { a: first, b: last, speed: last.t > first.t ? (first.y - last.y) / (last.t - first.t) : -Infinity };
  // 時刻順なので、区間の始まり（window 以上前の最後の点）は j とともに前へしか進まない
  for (let j = 1, i = -1; j <= end; j++) {
    while (i + 1 < j && samples[j].t - samples[i + 1].t >= FLICK.window) i++;
    if (i < 0) continue;
    const a = samples[i], b = samples[j], speed = (a.y - b.y) / (b.t - a.t);
    if (speed > best.speed) best = { a, b, speed };
  }
  const { a, b } = best, dt = b.t - a.t, dy = a.y - b.y, dx = b.x - a.x;
  if (!(dt > 0) || !(dy > 0)) return { miss: null };
  const lean = dx / dy;
  if (Math.abs(lean) > FLICK.wildLean) return { miss: "lean" };
  const speed = dy / height / (dt / 1000), short = rise < FLICK.minRise, wild = Math.abs(lean) > FLICK.maxLean;
  let raw = clamp(POWER.ideal + FLICK.perDouble * Math.log2(speed / FLICK.base), 0, 1);
  if (short) raw = Math.min(raw, FLICK.shortRaw);
  return { throw: { raw, speed, rise, tilt: clamp(lean, -FLICK.maxLean, FLICK.maxLean), lean: clamp(lean, -FLICK.maxLean, FLICK.maxLean) * FLICK.lean, short, wild } };
}
export function flickPower(samples, height) {
  return flickRead(samples, height).throw || null;
}
/** tilt から横流れへの効き（符号付き、±1 のまま返す）。減衰カーブ（2026-11-22 オーナー要望のアシスト）:
 *  小さい斜めでは流れを弱く（指数 driftCurve）、大きく斜めにした時だけしっかり流れる。
 *  着地点の横ずれは drift = flickDriftScale(tilt) × AXE_FEEL.flick.drift × 帯の内外（axe.js が離した時と予測で同式を使う）。 */
export function flickDriftScale(tilt) {
  if (!Number.isFinite(tilt)) return 0;
  const t = clamp(tilt, -1, 1);
  return Math.sign(t) * Math.abs(t) ** FLICK.driftCurve;
}
/** 引いている最中の傾き（表示用）: 離す直前 window の向き。まだ上へ動いていない間は、始点からの横ずれで先行して見せる。
 *  投げの成否は flickRead が決める。こちらは矢印の曲がりなど「今の向き」の表示専用で、判定には使わない。 */
export function flickTilt(samples, height) {
  if (!Array.isArray(samples) || samples.length < 2 || !Number.isFinite(height) || height <= 0) return 0;
  if (!samples.every(s => s && [s.t, s.x, s.y].every(Number.isFinite))) return 0;
  const last = samples[samples.length - 1];
  let from = 0;
  for (let i = samples.length - 1; i >= 0; i--) if (last.t - samples[i].t >= FLICK.window) { from = i; break; }
  const a = samples[from], dx = last.x - a.x, dy = a.y - last.y;
  if (dy > 0) return clamp(dx / dy, -1, 1);
  return clamp((last.x - samples[0].x) / Math.max(24, height * .06), -1, 1) * .6;
}
/** 指定の強さ（raw）になる速さ（画面の高さ／秒）。検査と説明で使う */
export const flickSpeedFor = raw => FLICK.base * 2 ** ((raw - POWER.ideal) / FLICK.perDouble);
export function pullPower(start, p) {
  if (!start || !p || ![start.x, start.y, p.x, p.y].every(Number.isFinite)) return null;
  // Length, not release speed or event frequency. Upward/back-to-origin releases cancel.
  if (Math.abs(p.x - start.x) > 280) return null;
  return clamp((p.y - start.y) / SCENE.pullDistance, 0, 1);
}

export class AxePullSession {
  constructor({ mode = 'practice', division = 'rec', difficulty = 'normal', seed = 11, steady, equipmentId = 'house' } = {}) {
    if (!Object.hasOwn(AXE_EQUIPMENT, equipmentId)) throw new RangeError('Unknown axe');
    this.equipment = AXE_EQUIPMENT[equipmentId];
    steady ??= this.equipment.steady;
    if (!['practice', 'league', 'versus'].includes(mode) || !Object.hasOwn(DIVISIONS, division) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isFinite(steady) || steady < .5 || steady > 1) throw new RangeError('Invalid axe preview options');
    if (mode === 'versus' && !['easy', 'normal', 'hard'].includes(difficulty)) throw new RangeError('This preview does not unlock the secret opponent');
    this.mode = mode; this.division = division; this.difficulty = difficulty; this.seed = seed; this.steady = steady;
    this.rules = MODES[mode === 'versus' ? 'league' : mode];
    this.match = mode === 'versus' ? createMatch(difficulty, seed, division) : null;
    this.shots = []; this.actor = 'player'; this.phase = 'aim'; this.called = null;
    this.challengeIds = pickChallenges(mode === 'versus' ? 'league' : mode, seed);
    this.resetStance();
  }
  resetStance() { this.aim = { x: 0, y: 0 }; this.selected = false; this.power = 0; this.held = 0; this.focusUsed = false; this.focusUntil = 0; this.pull = null; this.pending = null; }
  get suddenDeath() { return Boolean(this.match && inSuddenDeath(this.match)); }
  canAim() { return this.phase === 'aim' && this.actor === 'player'; }
  aimAt(aim) {
    if (!this.canAim() || !aim || ![aim.x, aim.y].every(Number.isFinite)) return false;
    this.aim = { x: clamp(aim.x, -AIM_RANGE, AIM_RANGE), y: clamp(aim.y, -AIM_RANGE, AIM_RANGE) }; this.selected = true; return true;
  }
  declare(id) {
    if (!this.canAim() || this.suddenDeath || id !== null && !canCall(id, this.shots, this.rules.throws)) return false;
    this.called = id; return true;
  }
  focus() {
    if (!['aim', 'pull'].includes(this.phase) || !this.selected || this.focusUsed) return false;
    this.focusUsed = true; this.focusUntil = this.held + 1200; return true;
  }
  beginPull(pointerId, point, keyboard = false) {
    if (!this.canAim() || !this.selected || !point || ![point.x, point.y].every(Number.isFinite)) return false;
    this.pull = { pointerId, start: { ...point }, keyboard, clock: 0 }; this.phase = 'pull'; this.power = 0; return true;
  }
  movePull(pointerId, point) {
    if (this.phase !== 'pull' || this.pull.pointerId !== pointerId || this.pull.keyboard) return false;
    const power = pullPower(this.pull.start, point);
    if (power === null) { this.cancelPull(); return false; }
    this.power = power; return true;
  }
  cancelPull() { if (this.phase !== 'pull') return false; this.pull = null; this.power = 0; this.phase = 'aim'; return true; }
  tick(milliseconds) {
    if (!Number.isFinite(milliseconds) || milliseconds < 0) throw new RangeError('Invalid active time');
    if (!['aim', 'pull'].includes(this.phase) || !this.selected) return;
    this.held += milliseconds;
    if (this.phase === 'pull' && this.pull.keyboard) { this.pull.clock += milliseconds; this.power = clamp(this.pull.clock / 1200, 0, 1); }
  }
  preview(rawPower = this.phase === 'pull' ? this.power : POWER.ideal) {
    const power = axePower(rawPower, this.equipment.id);
    const release = releaseAimAt(this.aim, this.held, power, this.shots.length, this.held < this.focusUntil, this.steady);
    const input = { x: release.x, y: release.y, power, called: this.called };
    const shot = this.match ? resolveTurn(this.match, 'player', input) : resolveThrow(input, this.shots, { division: this.division, throws: this.rules.throws });
    return { ...shot, baseAim: { ...this.aim }, sway: release.sway };
  }
  release(pointerId, point = null) {
    if (this.phase !== 'pull' || this.pull.pointerId !== pointerId) return null;
    if (!this.pull.keyboard && !this.movePull(pointerId, point)) return null;
    if (this.power < .06) { this.cancelPull(); return null; }
    this.pending = this.preview(); this.pull = null; this.phase = 'flight'; return this.pending;
  }
  impact() {
    if (this.phase !== 'flight' || !this.pending) return false;
    const shot = this.pending;
    if (this.match) { this.match = takeTurn(this.match, this.actor, { ...shot.aim, power: shot.power, called: shot.called, baseAim: shot.baseAim, sway: shot.sway, drift: shot.drift }); this.shots = this.match.player; }
    else this.shots.push(shot);
    this.last = shot; this.pending = null; this.phase = 'result'; return true;
  }
  next() {
    if (this.phase !== 'result') return false;
    if (this.match && turnOf(this.match) === 'opponent') {
      this.actor = 'opponent'; const input = planOpponent(this.match);
      this.pending = { ...resolveTurn(this.match, 'opponent', input), baseAim: { x: input.x, y: input.y }, sway: { x: 0, y: 0, fatigue: 0, amplitude: 0, focused: false } };
      this.phase = 'flight'; return true;
    }
    if (this.match ? turnOf(this.match) === null : this.shots.length === this.rules.throws) { this.phase = 'summary'; return true; }
    this.actor = 'player'; this.resetStance(); this.called = this.suddenDeath ? suddenDeathTarget(this.match.suddenDeath.length) : null; this.phase = 'aim'; return true;
  }
  result(completed = false) {
    const done = Boolean(completed && this.phase === 'summary'), total = totalOf(this.shots);
    return { completed: done, cancelled: !done, throws: structuredClone(this.shots), total,
      grade: done ? gradeOf(total, this.rules.max) : null, ruleset: RULESET, mode: this.mode,
      opponent: this.match ? 'hiyori' : null, division: this.division, throwCount: this.rules.throws, maximum: this.rules.max,
      challenges: evaluateChallenges(this.challengeIds, this.shots, done), rank: done ? rankOf(total, this.rules.max) : null,
      title: done ? titleOf(this.shots, this.rules.max) : null, stats: sessionStats(this.shots), inputVersion: INPUT_VERSION,
      equipment: { id: this.equipment.id, version: AXE_EQUIPMENT_VERSION, steady: this.steady, powerErrorScale: this.equipment.powerErrorScale },
      ...(this.match ? { match: { ...matchResult(this.match), winner: done ? matchResult(this.match).winner : null,
        player: structuredClone(this.match.player), opponent: structuredClone(this.match.opponent), suddenDeathThrows: structuredClone(this.match.suddenDeath), difficulty: this.difficulty, division: this.division, seed: this.seed },
        series: { bestOf: 1, games: done ? [matchResult(this.match)] : [], wins: { player: Number(done && matchResult(this.match).winner === 'player'), opponent: Number(done && matchResult(this.match).winner === 'opponent') }, winner: done ? matchResult(this.match).winner : null } } : {}) };
  }
}
