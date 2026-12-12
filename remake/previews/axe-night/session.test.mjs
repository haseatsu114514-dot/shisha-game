import assert from "node:assert/strict";
import test from "node:test";
import { KILLS, POWER, RULESET, killState } from "../../js/minigames/axe-model.js";
import { planOpponent } from "../../js/minigames/axe-match.js";
import { Session } from "./session.js";

const center = { x: 0, y: 0, power: POWER.ideal };
const drop = { ...center, power: .2 };
function blue(called, offset = 0) {
  const { x, y } = KILLS.find(k => k.id === called);
  return { x: x + offset, y, power: POWER.ideal, called };
}

test("one free lesson and a three-throw practice have separate caps and summaries", () => {
  const lesson = new Session({ tutorial: true, lessonContext: "first" });
  lesson.commit(blue("upper-left"));
  assert.equal(lesson.result().maximum, 8);
  assert.equal(lesson.result().lessonContext, "first");
  assert.deepEqual(lesson.challenges, []);
  assert.throws(() => lesson.commit(center), RangeError);

  const game = new Session({ opponent: "shark", gearId: "gear_hatchet_precision" });
  const input = { ...blue("upper-left"), baseAim: { x: -.6, y: -.67 }, sway: { focused: true } };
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
  assert.equal(result.equipment.steady, .7);
  assert.equal(result.throws[0].sway.focused, true);
  result.throws[0].score = -1;
  assert.equal(game.result().total, 22);
});

test("two calls plus a drop bonus, with the opposite row restriction", () => {
  const game = new Session({ mode: "league" });
  assert.equal(game.commit({ ...blue("upper-left"), called: null }).score, 1);
  assert.equal(game.commit({ ...center, called: "lower-right" }).score, 0);
  game.commit({ ...drop, called: "upper-right" });
  assert.equal(killState(game.shots, 10).remaining, 1);
  assert.throws(() => game.commit(blue("upper-left")), RangeError);
  assert.equal(game.commit(blue("lower-left", .03)).score, 7);
  game.commit(drop);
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

test("seeded rival follows the main planner and has independent declarations", () => {
  const game = new Session({ mode: "versus", opponent: "adam", difficulty: "secret", seed: 4 });
  game.commit(blue("upper-left"));
  const input = game.plan(), shot = game.preview(input);
  assert.equal(game.actor, "opponent");
  assert.equal(shot.aim.x, planOpponent(game.match).x);
  assert.deepEqual(game.commit(input), shot);
  assert.equal(game.actor, "player");
  assert.equal(killState(game.match.opponent, 10).remaining, 2);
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
      game.commit(playerWins ? center : drop);
      game.commit(playerWins ? drop : center);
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
