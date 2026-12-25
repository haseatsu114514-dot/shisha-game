import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const sessionSource = await readFile(new URL("../js/trpg/session.js", import.meta.url), "utf8");
const sessionURL = "data:text/javascript;base64," + Buffer.from(sessionSource).toString("base64");
const { TrpgSession, outcomeOf } = await import(sessionURL);
const source = (await readFile(new URL("../js/trpg/feedback.js", import.meta.url), "utf8")).replace('"./session.js"', JSON.stringify(sessionURL));
const { rollOdds, checkForecast, declarationChanceLabels, rerollOdds } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const ordinary = JSON.parse(await readFile(new URL("../../data/dialogue/trpg_ordinary.json", import.meta.url), "utf8"));
const shark = JSON.parse(await readFile(new URL("../../data/dialogue/trpg_shark.json", import.meta.url), "utf8"));

test("2d20 forecasts match all 400 real checks at base, aided and momentum bonuses", () => {
  const expected = [
    // A 20 on either die always succeeds (TRF01), so the low bonuses gain a few points of success.
    { success: 29, mixed: 45, trouble: 26 },
    { success: 44, mixed: 43, trouble: 14 },
    { success: 57, mixed: 36, trouble: 7 },
    { success: 74, mixed: 25, trouble: 2 },
  ];
  for (const [row, bonus] of [3, 7, 10, 14].entries()) {
    const counts = { success: 0, mixed: 0, trouble: 0 };
    for (let first = 1; first <= 20; first++) for (let second = 1; second <= 20; second++) {
      const session = new TrpgSession(ordinary, { seed: 1 });
      session.state.pending = { dice: [first, second], bonus };
      counts[session.checkResult().grade]++;
    }
    assert.deepEqual(rollOdds(bonus), expected[row]);
    for (const grade of Object.keys(counts)) {
      assert.equal(rollOdds(bonus)[grade], Math.round(counts[grade] * 100 / 400));
    }
  }
  assert.deepEqual(rollOdds(-40), { success: 10, mixed: 0, trouble: 90 }, "only a 20 saves a hopeless roll");
  assert.deepEqual(rollOdds(30), { success: 100, mixed: 0, trouble: 0 });
});

test("forecast cannot reveal whether a hypothesis matches the hidden profile", () => {
  const correct = { hypothesis: "scent", profileId: "scent" };
  const incorrect = { hypothesis: "scent", profileId: "light" };
  const before = structuredClone({ correct, incorrect, shark });
  for (const support of [false, true]) {
    const a = checkForecast(shark, correct, "prepare", { support });
    assert.deepEqual(a, checkForecast(shark, incorrect, "prepare", { support }));
    assert.equal(a.baseBonus, support ? 10 : 3);
    assert.equal(a.potentialBonus, 5);
    assert.deepEqual(a.odds, rollOdds(a.baseBonus));
    assert.deepEqual(a.bestOdds, rollOdds(a.baseBonus + 5));
  }
  assert.deepEqual({ correct, incorrect, shark }, before);
  const hiddenState = { hypothesis: "scent", get profileId() { throw new Error("Hidden profile was read"); } };
  const publicScenario = { rules: shark.rules, get profiles() { throw new Error("Hidden profiles were read"); } };
  assert.equal(checkForecast(publicScenario, hiddenState, "prepare").potentialBonus, 5);
});

test("unconfirmed hypotheses and other phases have no conditional bonus; support adds seven", () => {
  for (const hypothesis of [null, undefined, ""]) {
    const forecast = checkForecast(shark, { hypothesis }, "prepare");
    assert.equal(forecast.potentialBonus, 0);
    assert.deepEqual(forecast.odds, forecast.bestOdds);
  }
  for (const kind of ["listen", "prepare", "serve"]) for (const support of [false, true]) {
    const forecast = checkForecast(ordinary, { hypothesis: "quiet" }, kind, { support });
    // Without a declared approach the forecast reads the player's own character, the first approach.
    const lead = ordinary.checks[kind].approaches[0];
    const base = ordinary.cast.find(c => c.id === lead.actor).sheet.stats[lead.stat];
    assert.equal(forecast.base, base);
    assert.equal(forecast.baseBonus, base + (support ? 7 : 0));
    assert.equal(forecast.potentialBonus, 0);
    assert.deepEqual(forecast.bestOdds, rollOdds(base + (support ? 7 : 0)));
    if (kind !== "prepare") assert.equal(checkForecast(shark, { hypothesis: "scent" }, kind, { support }).potentialBonus, 0);
  }
  assert.equal(checkForecast({}, { hypothesis: "scent" }, "prepare").potentialBonus, 0);
});

test("reroll forecasts enumerate all twenty outcomes of the selected die and preserve inputs", () => {
  assert.deepEqual(rerollOdds([1, 20], 3, 0), { success: 100, mixed: 0, trouble: 0 }, "the kept 20 is already a critical");
  assert.deepEqual(rerollOdds([1, 20], 3, 1), { success: 5, mixed: 25, trouble: 70 }, "only a new 20 succeeds beside a kept 1");
  for (const bonus of [3, 7, 10, 14]) for (let first = 1; first <= 20; first++) {
    for (let second = 1; second <= 20; second++) for (const index of [0, 1]) {
      const dice = Object.freeze([first, second]);
      const counts = { success: 0, mixed: 0, trouble: 0 };
      const canReroll = dice[index] <= dice[1 - index] && outcomeOf(dice, bonus).grade !== "success";
      const session = new TrpgSession(ordinary, { seed: 1 });
      session.state.pending = { dice: [...dice], bonus, rerolled: false };
      assert.equal(session.rerollTargets().includes(index), canReroll);
      if (!canReroll) {
        const before = session.snapshot(), rng = session.rng;
        assert.throws(() => session.reroll(index), /unavailable/);
        assert.deepEqual(session.snapshot(), before);
        assert.equal(session.rng, rng);
      }
      for (let face = 1; face <= 20; face++) {
        const after = [...dice]; after[index] = face;
        const grade = outcomeOf(after, bonus).grade;
        if (canReroll) {
          const attempt = new TrpgSession(ordinary, { seed: 1 });
          attempt.state.pending = { dice: [...dice], bonus, rerolled: false };
          attempt.die = () => face;
          const result = attempt.reroll(index);
          assert.deepEqual(result.dice, after);
          assert.equal(result.grade, grade);
        }
        counts[grade]++;
      }
      const forecast = rerollOdds(dice, bonus, index);
      for (const grade of Object.keys(counts)) assert.equal(forecast[grade], Math.round(counts[grade] * 100 / 20));
      assert.deepEqual(dice, [first, second]);
    }
  }
});

test("returned forecasts are independent and malformed roll inputs are rejected", () => {
  const forecast = checkForecast(shark, { hypothesis: "scent" }, "prepare");
  forecast.odds.success = 0;
  forecast.bestOdds.trouble = 99;
  assert.deepEqual(checkForecast(shark, { hypothesis: "scent" }, "prepare").odds, rollOdds(3));
  assert.deepEqual(checkForecast(shark, { hypothesis: "scent" }, "prepare").bestOdds, rollOdds(8));
  for (const bonus of [undefined, NaN, Infinity, "1"]) assert.throws(() => rollOdds(bonus), TypeError);
  for (const dice of [[0, 20], [1, 21], [1.5, 2], [1], null]) assert.throws(() => rerollOdds(dice, 1, 0), RangeError);
  assert.throws(() => rerollOdds([1, 6], 1, 2), RangeError);
});

test("table momentum is part of the public forecast", () => {
  const forecast = checkForecast(ordinary, { hypothesis: null, momentum: 2 }, "listen");
  assert.equal(forecast.momentum, 2); assert.equal(forecast.baseBonus, forecast.base + 8);
  assert.deepEqual(forecast.odds, rollOdds(forecast.base + 8));
});


test("a declared approach forecasts with that character's stat; unknown approaches are rejected", () => {
  const watch = checkForecast(ordinary, { hypothesis: null }, "listen", { approach: "listen_watch" });
  assert.equal(watch.base, ordinary.cast.find(c => c.id === "tsumugi").sheet.stats.eye);
  assert.equal(watch.baseBonus, watch.base);
  assert.deepEqual(watch.odds, rollOdds(watch.base));
  assert.notEqual(watch.baseBonus, checkForecast(ordinary, { hypothesis: null }, "listen").baseBonus);
  assert.throws(() => checkForecast(ordinary, { hypothesis: null }, "listen", { approach: "missing" }));
  // The hidden profile is never read for an approach forecast either.
  const hidden = { hypothesis: "scent", get profileId() { throw new Error("Hidden profile was read"); } };
  assert.equal(checkForecast(shark, hidden, "prepare", { approach: "prepare_kit" }).potentialBonus, 5);
});

// #3199（2026-11-12 オーナー「ダイスの成功率は補正込みで出して」）: 振る前に見せる見込みは、実際の判定に効く補正と同じもの。
test("the odds shown before a roll carry exactly the modifiers the real roll uses (stat, chosen support, momentum; a guess only as a range)", () => {
  let checks = 0, aided = 0, pushed = 0, guessed = 0;
  for (const [scenario, spots] of [[ordinary, ["menu", "window", "bag"]], [shark, shark.spots.slice(0, 3).map(spot => spot.id)]]) {
    for (const experience of [0, 6]) for (let seed = 1; seed <= 30; seed++) {
      const session = new TrpgSession(scenario, { seed, experience });
      const roll = kind => {
        const before = session.snapshot(), helper = scenario.checks[kind].helper || null;
        const approaches = scenario.checks[kind].approaches || [];
        const approach = approaches.length ? approaches[(seed + checks) % approaches.length].id : null;
        // Like the table: the support card can only be chosen while it is unused and a teamwork card is left.
        const support = !!helper && !before.used[helper] && before.teamwork > 0 && (seed + checks) % 2 === 0;
        const shown = checkForecast(scenario, before, kind, { support, approach, sheets: session.sheets });
        const plain = checkForecast(scenario, before, kind, { support: false, approach, sheets: session.sheets });
        session.beginCheck(kind, { support, approach });
        const real = session.checkResult();
        assert.equal(real.bonus, shown.baseBonus + real.hypothesisBonus, scenario.id + " seed " + seed + " " + kind + ": the shown bonus is the rolled bonus");
        assert.equal(shown.momentum, real.momentum);
        assert.equal(shown.experienceBonus, experience ? 3 : 0);
        assert.equal(shown.experienceBonus, real.experienceBonus);
        assert.equal(shown.baseBonus - plain.baseBonus, support ? 7 : 0, "An unchosen support card is never counted");
        assert(real.hypothesisBonus === 0 || real.hypothesisBonus === shown.potentialBonus, "A matching guess adds exactly the announced potential");
        assert.deepEqual(rollOdds(real.bonus), real.hypothesisBonus ? shown.bestOdds : shown.odds, "The real chance is one end of the shown range");
        if (!shown.potentialBonus) assert.deepEqual(shown.odds, shown.bestOdds, "Without a pending guess there is one number, not a range");
        checks++; aided += support; pushed += real.momentum > 0; guessed += shown.potentialBonus > 0;
        session.settleCheck();
      };
      session.start(); roll("listen");
      if (session.snapshot().phase === "interview") {
        for (const topic of scenario.interview.topics.slice(0, scenario.interview.picks || 2)) session.ask(topic.id);
        session.endInterview();
      }
      for (const id of spots) session.inspect(id);
      session.interpret(seed % 2 ? session.profile.id : scenario.hypotheses.find(h => h.id !== session.profile.id).id);
      if (session.snapshot().phase === "twist") { for (const field of session.flow.twist) session.plan(field, scenario.options[field][0].id); roll("twist"); }
      for (const field of session.flow.prepare) session.plan(field, scenario.options[field][0].id);
      roll("prepare");
      for (const field of session.flow.serve) session.plan(field, scenario.options[field][0].id);
      roll("serve");
    }
  }
  assert(checks >= 200 && aided > 20 && pushed > 20 && guessed > 20, JSON.stringify({ checks, aided, pushed, guessed }));
});

test("visible declaration percentages count successful rolls on the chosen sheet, with and without a matching hypothesis", () => {
  for (const hypothesis of ["scent", "vibration", null]) for (const support of [false, true]) {
    const session = new TrpgSession(shark, { seed: 9, profileId: "scent" });
    session.state.phase = "prepare";
    session.state.hypothesis = hypothesis;
    session.state.momentum = 1;
    for (const field of session.flow.prepare) session.plan(field, shark.options[field][0].id);
    const before = session.snapshot();
    for (const approach of shark.checks.prepare.approaches) {
      session.state = structuredClone(before);
      const options = { support, approach: approach.id };
      const forecast = checkForecast(shark, before, "prepare", { ...options, sheets: session.sheets });
      const labels = declarationChanceLabels(forecast);
      session.beginCheck("prepare", options);
      const counts = { success: 0, mixed: 0, trouble: 0 };
      for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) {
        session.state.pending.dice = [a, b];
        counts[session.checkResult().grade]++;
      }
      const matched = hypothesis === "scent";
      assert.equal(session.state.pending.hypothesisBonus, matched ? 5 : 0);
      assert.equal(labels.insight === null, hypothesis === null);
      const shown = matched ? forecast.bestOdds : forecast.odds;
      for (const grade of Object.keys(counts)) assert.equal(shown[grade], Math.round(counts[grade] / 4));
      // TRF45（オーナー決定）: 大きく出す数字は、帯の金（成功）と緑（ひと手間）の合計。
      const percent = Math.min(100, shown.success + shown.mixed) + "%";
      if (hypothesis === "scent") assert.equal(labels.insight, "的中時 約" + percent);
      else assert.equal(labels.success, "成功＋ひと手間 約" + percent);
    }
  }
  assert.equal(declarationChanceLabels(checkForecast(shark, {}, "listen")).insight, null);
});

test("one extra insight point crosses the mixed and success boundaries only on a matching preparation", () => {
  const session = new TrpgSession(shark, { seed: 9, profileId: "scent" });
  session.state.phase = "prepare";
  session.state.hypothesis = "scent";
  session.state.momentum = 1;
  for (const field of session.flow.prepare) session.plan(field, shark.options[field][0].id);
  const options = { approach: "prepare_rig", sheets: session.sheets };
  const forecast = checkForecast(shark, session.snapshot(), "prepare", options);
  assert.deepEqual(forecast.odds, { success: 44, mixed: 43, trouble: 14 });
  assert.deepEqual(rollOdds(forecast.baseBonus + 4), { success: 62, mixed: 33, trouble: 5 });
  assert.deepEqual(forecast.bestOdds, { success: 66, mixed: 30, trouble: 4 });
  session.beginCheck("prepare", options);
  assert.equal(session.checkResult().bonus, 12);
  for (const [dice, grade] of [[[2, 4], "trouble"], [[3, 4], "mixed"], [[8, 9], "mixed"], [[9, 9], "success"], [[1, 20], "success"]]) {
    session.state.pending.dice = dice;
    assert.equal(session.checkResult().grade, grade);
  }
});
