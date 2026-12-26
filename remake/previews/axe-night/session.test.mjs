import assert from "node:assert/strict";
import test from "node:test";
import { KILLS, RULESET, killState } from "../../js/minigames/axe-model.js";
import { planOpponent } from "../../js/minigames/axe-match.js";
import { hitKind } from "../../js/axe-rush/celebrate.js";
import { Session } from "../../js/axe-rush/session.js";

const center = { x: 0, y: 0 };
const offBoard = { ...center, drift: 2 };
function blue(called, offset = 0) {
  const { x, y } = KILLS.find(k => k.id === called);
  return { x: x + offset, y, called };
}

test("one free lesson and a three-throw practice have separate caps and summaries", () => {
  const lesson = new Session({ tutorial: true, lessonContext: "first" });
  lesson.commit(blue("upper-left"));
  assert.equal(lesson.result().maximum, 8);
  assert.equal(lesson.result().lessonContext, "first");
  assert.deepEqual(lesson.challenges, []);
  assert.throws(() => lesson.commit(center), RangeError);

  const game = new Session({ opponent: "shark", gearId: "gear_hatchet_precision" });
  const input = blue("upper-left");
  const preview = game.preview(input);
  assert.equal(game.shots.length, 0);
  assert.deepEqual(game.commit(input), preview);
  assert.equal(game.result().cancelled, true);
  game.commit(center);
  game.commit(blue("lower-right"));
  const result = game.result();
  assert.equal(result.total, 22);
  assert.equal(result.maximum, 22);
  assert.equal(result.rank, "S");
  assert.equal(result.ruleset, RULESET);
  assert.equal(result.stats.killshots, 2);
  assert.equal(result.inputVersion, "gauge-flick-v2");
  assert.deepEqual(result.equipment, { id: "gear_hatchet_precision", version: 2, steady: .7 });
  for (const shot of result.throws) {
    assert.deepEqual(shot.baseAim, shot.aim);
    assert.deepEqual(shot.landing, shot.aim);
  }
  result.throws[0].score = -1;
  assert.equal(game.result().total, 22);
});

test("a short throw counts once, preserves the locked aim and earns a drop bonus", () => {
  const game = new Session();
  const input = { ...blue("upper-left"), reach: .6 };
  const preview = game.preview(input);
  assert.equal(game.shots.length, 0);
  assert.deepEqual(game.commit(input), preview);
  assert.equal(preview.stuck, false);
  assert.equal(preview.dropReason, "short");
  assert.equal(preview.distance, null);
  assert.equal(preview.outcome, "killshot-miss");
  assert.equal(killState(game.shots, 3).remaining, 2);
  assert.equal(game.commit(blue("upper-left")).score, 8);
  assert.equal(game.commit({ ...center, reach: 0 }).outcome, "miss");
  const result = game.result();
  assert.equal(result.completed, true);
  assert.equal(result.total, 8);
  assert.equal(result.stats.drops, 2);
  assert.deepEqual(result.throws[0].aim, { x: input.x, y: input.y });
  assert.equal(result.throws[0].reach, .6);
  assert.equal(killState(result.throws, 3).bonus, 1);
});

test("two calls plus a drop bonus, with the opposite row restriction", () => {
  const game = new Session({ mode: "league" });
  assert.equal(game.commit({ ...blue("upper-left"), called: null }).score, 1);
  assert.equal(game.commit({ ...center, called: "lower-right" }).score, 0);
  game.commit({ ...offBoard, called: "upper-right" });
  assert.equal(killState(game.shots, 10).remaining, 1);
  assert.throws(() => game.commit(blue("upper-left")), RangeError);
  assert.equal(game.commit(blue("lower-left", .03)).score, 7);
  game.commit(offBoard);
  assert.throws(() => game.commit(blue("lower-right")), RangeError);
  assert.equal(game.commit(blue("upper-left")).score, 8);
  assert.deepEqual(killState(game.shots, 10).closed, ["lower", "upper"]);
});

test("the successful row stays closed at the half in a perfect 64-point game", () => {
  const game = new Session({ mode: "league" });
  game.commit(blue("upper-left"));
  for (let i = 0; i < 4; i++) game.commit(center);
  assert.throws(() => game.commit(blue("upper-right")), RangeError);
  game.commit(blue("lower-right"));
  for (let i = 0; i < 4; i++) game.commit(center);
  assert.equal(game.result().total, 64);
  assert.equal(game.result().maximum, 64);
});

test("red and five closures are per division and reset for the sixth throw", () => {
  for (const [division, scores] of [["rec", [6, 6, 6]], ["am", [6, 5, 4]], ["pro", [6, 0, 0]]]) {
    const game = new Session({ mode: "league", division });
    const results = Array.from({ length: 6 }, () => game.commit(center).score);
    assert.deepEqual(results.slice(0, 3), scores);
    assert.equal(results[5], 6);
  }
});

test("the sound and badge follow the awarded score after closures and declarations", () => {
  const game = new Session({ mode: "league", division: "am" });
  assert.deepEqual([center, center, center].map(aim => hitKind(game.commit(aim))), ["bull", "five", "hit"]);
  const missed = new Session({ mode: "practice" }).commit({ ...center, called: "upper-left" });
  assert.equal(missed.score, 0);
  assert.equal(hitKind(missed), "hit");
  assert.equal(hitKind(game.commit(blue("upper-left"))), "kill");
  assert.equal(hitKind(game.commit(offBoard)), "drop");
});

test("seeded rival follows the main planner and has independent declarations", () => {
  const game = new Session({ mode: "versus", opponent: "adam", difficulty: "secret", seed: 4 });
  game.commit(blue("upper-left"));
  const input = game.plan(), shot = game.preview(input);
  assert.equal(game.actor, "opponent");
  assert.deepEqual(input, planOpponent(game.match));
  assert.deepEqual(shot.baseAim, shot.aim);
  assert.deepEqual(game.commit(input), shot);
  assert.equal(game.actor, "player");
  assert.equal(killState(game.match.opponent, 10).remaining, 2);
});

test("an easy rival can miss the board and earns an extra call for that player alone", () => {
  const game = new Session({ mode: "versus", difficulty: "easy", seed: 9 });
  game.commit(center);
  const input = game.plan();
  const preview = game.preview(input);
  assert.equal(preview.stuck, false);
  assert.equal(preview.dropReason, "off-board");
  assert.deepEqual(game.commit(input), preview);
  assert.equal(killState(game.match.opponent, 10).remaining, 3);
  assert.equal(killState(game.shots, 10).remaining, 2);
});

test("cancelling after the last throw does not confirm the score or winner", () => {
  for (const mode of ["league", "versus"]) {
    const game = new Session({ mode, seed: 4 });
    for (let i = 0; i < game.rules.throws; i++) {
      game.commit(center);
      if (game.match) game.commit(offBoard);
    }
    assert.ok(game.finished);
    const cancelled = game.result(true);
    assert.equal(cancelled.completed, false);
    assert.equal(cancelled.cancelled, true);
    assert.equal(cancelled.rank, null);
    assert.equal(cancelled.grade, null);
    assert.equal(cancelled.title, null);
    assert.equal(cancelled.total, 60);
    assert.equal(cancelled.challenges.find(g => g.id === "score-all").state, "open");
    if (game.match) {
      assert.equal(cancelled.match.winner, null);
      assert.equal(cancelled.series.winner, null);
      assert.equal(game.result().series.winner, "player");
    }
  }
});

test("sudden death forces the same rotating blue for both players, outside the regulation total", () => {
  const game = new Session({ mode: "versus" });
  for (let i = 0; i < 20; i++) game.commit(center);
  for (const target of ["upper-left", "upper-right", "lower-right"]) {
    assert.equal(game.sudden, true);
    assert.equal(game.forcedCall, target);
    const shot = game.commit(target === "lower-right" ? blue(target, .1) : center);
    assert.equal(shot.score, 0);
    assert.equal(game.forcedCall, target);
    assert.equal(game.plan().called, target);
    game.commit(center);
  }
  const result = game.result();
  assert.equal(result.match.winner, "player");
  assert.equal(result.match.suddenDeathThrows.length, 3);
  assert.equal(result.total, 60);
  assert.equal(result.throws.length, 10);
  assert.equal(game.actor, null);
  assert.equal(game.forcedCall, null);
});

test("two wins finish a series and cleared goals persist across seeded games", () => {
  const game = new Session({ mode: "versus", bestOf: 3, seed: 4 });
  assert.throws(() => game.nextGame(), RangeError);
  for (const playerWins of [true, false, true]) {
    if (game.gameOver) game.nextGame();
    for (let i = 0; i < 10; i++) {
      game.commit(playerWins ? center : offBoard);
      game.commit(playerWins ? offBoard : center);
    }
    assert.equal(game.finished, game.series.games.length === 3);
    assert.ok(game.challenges.every(goal => goal.state === "done"));
  }
  const result = game.result();
  assert.equal(result.completed, true);
  assert.equal(result.total, 120);
  assert.equal(result.maximum, 192);
  assert.equal(result.match.seed, 4 + 2 * 7919);
  assert.deepEqual(result.series.wins, { player: 2, opponent: 1 });
  assert.equal(result.series.winner, "player");
  assert.throws(() => game.nextGame(), RangeError);
});
