// 入力と演出から独立した進行役。得点判定と対戦の手番は本編に委ねる。
import { DIVISIONS, MODES, RULESET, gradeOf, resolveThrow, totalOf } from "../minigames/axe-model.js";
import { createMatch, inSuddenDeath, matchResult, planOpponent, resolveTurn, suddenDeathTarget, takeTurn, turnOf } from "../minigames/axe-match.js";
import { evaluateChallenges, pickChallenges, rankOf, titleOf } from "../minigames/axe-challenges.js";
import { AXE_EQUIPMENT, AXE_EQUIPMENT_VERSION } from "../minigames/axe-equipment.js";
import { sessionStats } from "../minigames/axe-presentation.js";

// 横・縦を止めた座標がそのまま狙い。対戦相手の板外へのずれだけは判定側が drift で扱う。
const fixedAim = input => ({ ...input, baseAim: { x: input.x, y: input.y } });

export class Session {
  #solo = [];
  #previousShots = [];
  #cleared = new Set();
  #challengeIds;

  constructor({ mode = "practice", tutorial = false, opponent = tutorial ? null : "hiyori", lessonContext = null,
    division = "rec", difficulty = "normal", bestOf = 1, gearId = "house", seed, steady } = {}) {
    const versus = mode === "versus";
    const validOpponent = versus ? (difficulty === "secret" ? opponent === "adam" : ["hiyori", "maki"].includes(opponent))
      : [null, "hiyori", "shark"].includes(opponent);
    steady ??= AXE_EQUIPMENT[gearId]?.steady;
    if ((!versus && !Object.hasOwn(MODES, mode)) || !validOpponent || ![1, 3].includes(bestOf)
        || !Object.hasOwn(DIVISIONS, division) || !Object.hasOwn(AXE_EQUIPMENT, gearId)
        || !Number.isFinite(steady) || steady < .5 || steady > 1
        || typeof tutorial !== "boolean" || tutorial && (mode !== "practice" || opponent !== null)
        || lessonContext !== null && (!tutorial || !["first", "event"].includes(lessonContext))) {
      throw new RangeError("Invalid axe session options");
    }
    Object.assign(this, { mode, tutorial, opponent, lessonContext, division, difficulty, gearId, steady });
    this.rules = tutorial ? { throws: 1, max: 8, half: 0 } : MODES[versus ? "league" : mode];
    const initialSeed = (seed ?? crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0;
    this.#challengeIds = tutorial ? [] : pickChallenges(mode, initialSeed);
    this.match = versus ? createMatch(difficulty, initialSeed, division) : null;
    this.series = versus ? { bestOf, games: [], wins: { player: 0, opponent: 0 }, winner: null } : null;
  }

  get shots() { return this.match?.player ?? this.#solo; }
  get actor() {
    if (this.match) return turnOf(this.match);
    return this.shots.length < this.rules.throws ? "player" : null;
  }
  get gameOver() { return this.actor === null; }
  get finished() { return this.series ? this.series.winner !== null : this.gameOver; }
  get sudden() { return !!this.match && inSuddenDeath(this.match); }
  get forcedCall() {
    if (!this.sudden) return null;
    const rounds = this.match.suddenDeath;
    return this.actor === "player" ? suddenDeathTarget(rounds.length) : rounds.at(-1).target;
  }
  get challenges() {
    return this.#goals(this.gameOver);
  }
  #goals(settled) {
    return evaluateChallenges(this.#challengeIds, this.shots, settled)
      .map(goal => this.#cleared.has(goal.id) ? { ...goal, state: "done", value: goal.goal } : goal);
  }

  plan() {
    if (!this.match) throw new RangeError("No opponent in solo play");
    return planOpponent(this.match);
  }

  // 飛行中の表示を先に求める。命中時に commit するまで宣言回数も手番も変えない。
  preview(input) {
    if (this.gameOver) throw new RangeError("Game already finished");
    if (this.match) return resolveTurn(this.match, this.actor, fixedAim(input));
    const shot = resolveThrow(input, this.shots, { division: this.division, throws: this.rules.throws });
    shot.baseAim = { ...shot.aim };
    return shot;
  }

  commit(input) {
    if (!this.match) {
      const shot = this.preview(input);
      this.#solo.push(shot);
      return shot;
    }
    const actor = this.actor, sudden = this.sudden;
    this.match = takeTurn(this.match, actor, fixedAim(input));
    if (this.gameOver) {
      const game = matchResult(this.match), { games, wins, bestOf } = this.series;
      games.push({ game: games.length + 1, ...game });
      if (++wins[game.winner] > bestOf / 2) this.series.winner = game.winner;
    }
    return sudden ? this.match.suddenDeath.at(-1)[actor] : this.match[actor].at(-1);
  }

  nextGame() {
    if (!this.gameOver || this.finished) throw new RangeError("No next game");
    this.#previousShots.push(...this.shots);
    for (const goal of this.challenges) if (goal.state === "done") this.#cleared.add(goal.id);
    this.match = createMatch(this.difficulty, (this.match.seed + 7919) >>> 0, this.division);
  }

  // 本編の runAxeThrow と同じ結果形式。延長戦は決着のみに使い、合計や平均は通常投で出す。
  result(cancelled = false) {
    const { mode, opponent, division, gearId, steady, match, difficulty, lessonContext } = this;
    const shots = this.#previousShots.concat(this.shots), total = totalOf(shots), completed = !cancelled && this.finished;
    const games = 1 + this.#previousShots.length / this.rules.throws, maximum = games * this.rules.max;
    const result = {
      completed, cancelled: !completed, throws: structuredClone(shots), total, ruleset: RULESET,
      mode, opponent, division, throwCount: games * this.rules.throws, maximum,
      grade: completed ? gradeOf(total, maximum) : null, rank: completed ? rankOf(total, maximum) : null,
      title: completed && !this.tutorial ? titleOf(shots, maximum) : null,
      challenges: this.#goals(completed || this.series?.bestOf > 1 && this.gameOver),
      stats: sessionStats(shots), inputVersion: "gauge-flick-v2",
      equipment: { id: gearId, version: AXE_EQUIPMENT_VERSION, steady },
    };
    if (this.tutorial) Object.assign(result, { tutorial: true, lessonContext });
    if (match) {
      const totals = matchResult(match);
      result.match = { ...totals, winner: completed ? totals.winner : null, difficulty, division, seed: match.seed,
        player: structuredClone(match.player), opponent: structuredClone(match.opponent),
        suddenDeathThrows: structuredClone(match.suddenDeath) };
      result.series = structuredClone(this.series);
      if (!completed) result.series.winner = null;
    }
    return result;
  }
}
