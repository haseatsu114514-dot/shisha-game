// Experimental input/session adapter. The WATL scoring model remains the single authority.
import { AIM_RANGE, MODES, DIVISIONS, RULESET, resolveThrow, canCall, totalOf, gradeOf } from './axe-model.js';
import { createMatch, takeTurn, turnOf, resolveTurn, planOpponent, matchResult, inSuddenDeath, suddenDeathTarget } from './axe-match.js';
import { pickChallenges, evaluateChallenges, rankOf, titleOf } from './axe-challenges.js';
import { sessionStats } from './axe-presentation.js';
import { AXE_EQUIPMENT, AXE_EQUIPMENT_VERSION } from './axe-equipment.js';

export const SCENE = Object.freeze({ width: 1600, height: 900, cx: 800, cy: 430, radius: 260, pullDistance: 230 });
export const INPUT_VERSION = 'tap-pull-preview-v2';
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
export function pullProgress(start, p) {
  if (!start || !p || ![start.x, start.y, p.x, p.y].every(Number.isFinite)) return null;
  // Upward and back-to-origin releases cancel.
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
  resetStance() { this.aim = { x: 0, y: 0 }; this.selected = false; this.progress = 0; this.pull = null; this.pending = null; }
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
  beginPull(pointerId, point, keyboard = false) {
    if (!this.canAim() || !this.selected || !point || ![point.x, point.y].every(Number.isFinite)) return false;
    this.pull = { pointerId, start: { ...point }, keyboard }; this.phase = 'pull'; this.progress = 0; return true;
  }
  movePull(pointerId, point) {
    if (this.phase !== 'pull' || this.pull.pointerId !== pointerId || this.pull.keyboard) return false;
    const progress = pullProgress(this.pull.start, point);
    if (progress === null) { this.cancelPull(); return false; }
    this.progress = progress; return true;
  }
  cancelPull() { if (this.phase !== 'pull') return false; this.pull = null; this.progress = 0; this.phase = 'aim'; return true; }
  preview() {
    const input = { ...this.aim, called: this.called };
    const shot = this.match ? resolveTurn(this.match, 'player', input) : resolveThrow(input, this.shots, { division: this.division, throws: this.rules.throws });
    return { ...shot, baseAim: { ...this.aim } };
  }
  release(pointerId, point = null) {
    if (this.phase !== 'pull' || this.pull.pointerId !== pointerId) return null;
    if (!this.pull.keyboard && !this.movePull(pointerId, point)) return null;
    if (!this.pull.keyboard && this.progress < .06) { this.cancelPull(); return null; }
    this.pending = this.preview(); this.pull = null; this.progress = 0; this.phase = 'flight'; return this.pending;
  }
  impact() {
    if (this.phase !== 'flight' || !this.pending) return false;
    const shot = this.pending;
    if (this.match) { this.match = takeTurn(this.match, this.actor, { ...shot.aim, called: shot.called, baseAim: shot.baseAim, drift: shot.drift }); this.shots = this.match.player; }
    else this.shots.push(shot);
    this.last = shot; this.pending = null; this.phase = 'result'; return true;
  }
  next() {
    if (this.phase !== 'result') return false;
    if (this.match && turnOf(this.match) === 'opponent') {
      this.actor = 'opponent'; const input = planOpponent(this.match);
      this.pending = { ...resolveTurn(this.match, 'opponent', input), baseAim: { x: input.x, y: input.y } };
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
      equipment: { id: this.equipment.id, version: AXE_EQUIPMENT_VERSION, steady: this.steady },
      ...(this.match ? { match: { ...matchResult(this.match), winner: done ? matchResult(this.match).winner : null,
        player: structuredClone(this.match.player), opponent: structuredClone(this.match.opponent), suddenDeathThrows: structuredClone(this.match.suddenDeath), difficulty: this.difficulty, division: this.division, seed: this.seed },
        series: { bestOf: 1, games: done ? [matchResult(this.match)] : [], wins: { player: Number(done && matchResult(this.match).winner === 'player'), opponent: Number(done && matchResult(this.match).winner === 'opponent') }, winner: done ? matchResult(this.match).winner : null } } : {}) };
  }
}
