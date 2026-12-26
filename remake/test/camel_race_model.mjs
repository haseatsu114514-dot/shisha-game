// CAMEL RACE の競走モデル: 再現性・所要時間・採点・連打の罰・順位。
import assert from "node:assert/strict";
import { RACE, CUE, WHIP, PLAYER, PACK, DRAFT, DUEL, createRace, stepRace, pressVoice, setWhip, whipReady, activeCue, scoreRace, simulateRace, standings,
  draftTarget, whipDrain, staminaRecovery, finishMargins, inSpurt,
  gradeOf, GRADES, RANK_POINTS, RIVAL_PROFILES, POLICIES, CAMEL_CUPS, camelMastered, camelExpert } from "../js/minigames/camel-race-model.js";

import { createRace as createChase, step, pilotInput, scoreState, call, whip, DUEL_WIN_STAMINA } from "../camel-astra/model.js";

import { createTraining } from "../camel-astra/training.js";
import { duelLanes, finishView, closeFinish, PHOTO } from "../camel-astra/track.js";

// 実技は入力を待ち、本番の判定で超加速を１回決める。完走や採点には進まない。
{
  const lesson = createTraining();
  const s = lesson.race;
  function waitForInput(phase) {
    for (let i = 0; i < 600; i++) if (!lesson.advance(1 / 120)) break;
    assert.equal(lesson.phase, phase);
    const snapshot = structuredClone(s);
    for (let i = 0; i < 120; i++) assert(!lesson.advance(1 / 120));
    assert.deepEqual(s, snapshot);
  }
  lesson.speak();
  assert.equal(s.badCalls, 0);
  waitForInput("voice");
  lesson.speak();
  lesson.speak();
  waitForInput("whip");
  assert.equal(s.perfect, 1);
  const stamina = s.stamina;
  whip(s, true);
  waitForInput("release");
  assert(s.stamina < stamina);
  whip(s, false);
  waitForInput("duel");
  assert.equal(s.duel.id, "kamal");
  // 指を離してしまった場合にも押し直して成功できる。
  for (let attempt = 0; attempt < 3; attempt++) {
    whip(s, true);
    waitForInput("duel");
    assert(lesson.canCall());
    if (attempt === 2) lesson.speak();
    whip(s, false);
    s.boosting = false;
  }
  waitForInput("done");
  assert.equal(s.perfect, 2);
  assert.equal(s.events.filter(event => event === "breakthrough").length, 1);
  assert(!s.done && s.finishedAt === null);
}

// 誰に寄っても、奥からカマル、リーフ、サブール、ハビーバ。ズーム途中も交差しない。
{
  const race = createChase();
  const start = duelLanes(race, -1, 0);
  assert.deepEqual(race.rivals.map(r => r.id), ["kamal", "reef", "sabur"]);
  for (let rival = 0; rival < 3; rival++) {
    const other = (rival + 1) % 3;
    for (const gap of [-14, -11, -8, 0, 8, 11, 14]) {
      race.rivals[other].distance = race.distance + gap;
      let previous = start;
      for (let i = 0; i <= 40; i++) {
        const lanes = duelLanes(race, rival, i / 40);
        for (const [j, lane] of lanes.entries()) {
          if (j > 0) assert(lane.foot > lanes[j - 1].foot);
          if (i > 0) assert(lane.size > previous[j].size, "ズーム中は4頭とも拡大");
          if (j === 3 || j === rival) {
            assert.equal(lane.opacity, 1);
          } else {
            if (i > 0) assert(lane.opacity < previous[j].opacity);
            const meters = Math.abs(race.rivals[j].distance - race.distance);
            const opacity = meters <= 8 ? 0.30 : meters === 11 ? 0.15 : 0;
            assert(Math.abs(lane.opacity - (1 - (1 - opacity) * i / 40)) < 1e-8);
          }
        }
        previous = lanes;
      }
      assert.deepEqual(duelLanes(race, rival, 0), start);
    }
    race.rivals[other].distance = race.distance;
  }
}

// 同じ刻みの中で２頭がゴールしても、先に通った瞬間の鼻先の差を写す。
for (const playerFirst of [true, false]) {
  const s = createChase();
  const rival = s.rivals[0];
  s.distance = s.length - (playerFirst ? 0.04 : 0.1);
  rival.distance = s.length - (playerFirst ? 0.1 : 0.04);
  s.speed = rival.speed = 20;
  step(s, 1 / 120);
  assert(s.done);
  assert.equal(s.won, playerFirst);
  assert.equal(s.photo.t, Math.min(s.finishedAt, rival.finishedAt));
  const snapshot = structuredClone(s);
  for (const height of [248, 318, 470, 574]) {
    const start = finishView(s, height, 0, false);
    const shot = finishView(s, height, PHOTO.shutter, false);
    const end = finishView(s, height, PHOTO.end, false);
    assert.deepEqual(shot.lanes.map(r => r.id), ["kamal", "player"]);
    const winner = playerFirst ? 1 : 0;
    assert(!start.crossed && shot.crossed && shot.scale > start.scale);
    let previous = start;
    for (let frame = 1; frame <= 30; frame++) {
      const next = finishView(s, height, PHOTO.shutter * (frame / 30), false);
      assert(next.lanes[winner].nose > previous.lanes[winner].nose, "寄りの途中で鼻先が後ろに戻らない");
      previous = next;
    }
    assert(end.lanes[winner].nose > shot.lanes[winner].nose);
    assert(shot.lanes[winner].nose > shot.lanes[1 - winner].nose);
    assert(Math.abs(shot.lanes[1].meters - shot.lanes[0].meters - s.margin) < 1e-9);
    assert.equal(shot.lanes[winner].nose, shot.line);
    const approach = finishView(s, height, PHOTO.shutter - 0.3, false);
    const reveal = finishView(s, height, PHOTO.reveal, false);
    assert(approach.line - approach.lanes[winner].nose < 15, "線に届く前に減速する");
    assert(reveal.lanes[winner].nose > shot.line && reveal.lanes[winner].nose < 390, "発表時にも先着の鼻先が見える");
    assert(reveal.t > shot.t && end.t > reveal.t);
    assert(end.line < shot.line, "通過後にカメラが追う");
    for (const r of end.lanes) assert(r.nose - end.scale * 270 > 390, "２頭とも画面の右へ走り抜ける");
    for (let frame = 1; frame <= 30; frame++) {
      const next = finishView(s, height, PHOTO.shutter + frame / 30, false);
      assert(next.lanes[winner].nose > next.lanes[1 - winner].nose, "通過後に着順が逆転しない");
      assert(next.lanes.every((r, i) => r.nose > previous.lanes[i].nose), "ゴールで静止しない");
      previous = next;
    }
    assert.deepEqual(finishView(s, height, 0, true), shot);
    assert.deepEqual(finishView(s, height, PHOTO.end, true), shot);
  }
  assert.deepEqual(s, snapshot);
}

// 接戦扱いの境界でも２頭の顔を画面内に収め、先頭が単独なら１頭で通過する。
{
  const s = createChase();
  s.distance = s.length - 0.02;
  s.rivals[0].distance = s.length - PHOTO.threshold;
  s.speed = s.rivals[0].speed = 20;
  step(s, 1 / 120);
  const start = finishView(s, 574, 0, false);
  assert.equal(start.lanes.length, 2);
  assert(start.lanes.every(r => r.nose > 50 * start.scale && r.nose < start.line));
  const next = finishView(s, 574, PHOTO.shutter, false);
  assert(next.lanes.every((r, i) => r.nose > start.lanes[i].nose));
  s.photo.lanes.find(r => r.id === "kamal").distance = s.length - PHOTO.threshold;
  const solo = finishView(s, 574, PHOTO.shutter, false);
  assert.deepEqual(solo.lanes.map(r => r.id), ["player"]);
  assert.equal(solo.lanes[0].nose, solo.line);
}

// 写真判定リプレイは、着差が接戦の範囲（PHOTO.replayThreshold）の時だけ（#5470）。
{
  assert.equal(PHOTO.replayThreshold, 5);
  assert(closeFinish({ margin: 0 }));
  assert(closeFinish({ margin: PHOTO.replayThreshold }));
  assert(closeFinish({ margin: -PHOTO.replayThreshold }));
  assert(!closeFinish({ margin: PHOTO.replayThreshold + 0.01 }));
  assert(!closeFinish({ margin: -25 }));
  assert(!closeFinish({ margin: null }));
  assert(!closeFinish({}));
  // 実際の完走でも: 僅差の決着は接戦、大差の最下位は接戦ではない。
  const close = createChase();
  close.distance = close.length - 0.04;
  close.rivals[0].distance = close.length - 0.1;
  close.speed = close.rivals[0].speed = 20;
  step(close, 1 / 120);
  assert(close.done && closeFinish(close));
  const runaway = createChase();
  for (let i = 0; i < 120 * 100 && !runaway.done; i++) { pilotInput(runaway, "none"); step(runaway, 1 / 120); runaway.events.length = 0; }
  assert(runaway.done && runaway.rank === 4 && !closeFinish(runaway));
}

// 競り勝つとスタミナが戻る（#5470）。上限で止まり、息切れ中でも次の一歩で立て直せる。
{
  const race = createChase();
  race.distance = 406;
  race.rivals[0].distance = 400;
  race.t = 1.3;
  race.duel = { id: "kamal", start: 0, end: 3 };
  race.stamina = 50;
  step(race, 1 / 120);
  assert.equal(race.duelWins, 1);
  assert(race.stamina > 50 + DUEL_WIN_STAMINA - 0.1, "duel win restores stamina");
  const capped = createChase();
  capped.distance = 406;
  capped.rivals[0].distance = 400;
  capped.t = 1.3;
  capped.duel = { id: "kamal", start: 0, end: 3 };
  capped.stamina = 95;
  step(capped, 1 / 120);
  assert.equal(capped.duelWins, 1);
  assert.equal(capped.stamina, 100);
}

// 表情用のスタミナはそれぞれの走りに合わせて消耗・回復する。速度にも着順にも影響させない。
{
  const race = createChase();
  const reference = createChase();
  assert(race.rivals.every(r => r.stamina === 100));
  let recovery = false;
  for (let i = 0; i < 120 * 100 && !race.done; i++) {
    const previous = race.rivals.map(r => r.stamina);
    for (const r of reference.rivals) r.stamina = 0;
    for (const s of [race, reference]) {
      pilotInput(s, "perfect");
      step(s, 1 / 120);
    }
    race.rivals.forEach((r, j) => {
      assert(r.stamina >= 0 && r.stamina <= 100);
      if (r.stamina > previous[j]) recovery = true;
      assert.equal(r.distance, reference.rivals[j].distance);
    });
  }
  assert(recovery && race.done);
  assert(race.rivals.every(r => r.stamina < 50));
  assert.equal(new Set(race.rivals.map(r => Math.round(r.stamina))).size, 3);
  assert.deepEqual(scoreState(race), scoreState(reference));
}

// 競り合いでムチ加速中の PERFECT だけが超加速。1つの合図は1回まで。
{
  function attempt({ duel = true, held = true, stamina = 100, delay = 0 } = {}) {
    const race = createChase();
    race.t = race.cue.at + delay - 1 / 120;
    if (duel) race.duel = { id: "kamal", start: 1, end: 4 };
    race.stamina = stamina;
    whip(race, held);
    step(race, 1 / 120);
    race.events.length = 0;
    call(race);
    call(race);
    return race;
  }
  const success = attempt();
  assert.deepEqual(success.events, ["perfect", "breakthrough"]);
  assert.deepEqual(attempt({ delay: .2 }).events, ["good"]);
  for (const options of [{ duel: false }, { held: false }, { stamina: 0 }]) {
    const normal = attempt(options);
    assert.deepEqual(normal.events, ["perfect"]);
    assert(normal.surge < success.surge);
  }
}

// 完走で覚えた技を次走に一つだけ持ち込む。何度も条件を満たしても、発動は一度。
{
  function chase(skill, boost) {
    const s = createChase(2, 7, { skill });
    if (boost) whip(s, true);
    for (let frame = 0; frame < 120 * 100 && !s.done; frame++) step(s, 1 / 120);
    assert(s.done);
    assert.equal(s.events.filter(event => event === "skill").length, skill ? 1 : 0);
    return s;
  }
  const base = chase(null);
  assert(base.duelLosses >= 2);
  const grit = chase("grit");
  assert.equal(grit.events[grit.events.indexOf("skill") - 1], "lose");
  assert(grit.finishedAt < base.finishedAt);
  const wind = chase("wind");
  assert.equal(wind.events[wind.events.indexOf("skill") - 1], "final");
  assert(wind.finishedAt < base.finishedAt);
  const breath = chase("breath", true);
  assert.deepEqual(breath.fx.filter(fx => fx.source === "skill"), [{ type: "recover", source: "skill", amount: 12 }]);
}

// 本編で使う縦画面のレースから、既存の大会・記録・認定へつなぐ。
for (const [index, cup] of CAMEL_CUPS.entries()) {
  for (const policy of ["perfect", "spam", "none"]) {
    const race = createChase(Math.max(0, index - 1), 7, cup);
    assert.equal(scoreRace(scoreState(race)), null, "do not score a cancelled race");
    assert.equal(race.length, cup.length);
    assert.equal(race.finalFrom, cup.length / 4);
    assert.equal(race.rivals.find(r => r.id === "kamal").name, "カマル");
    for (let frame = 0; frame < 120 * 100 && !race.done; frame++) {
      pilotInput(race, policy);
      step(race, 1 / 120);
      race.events.length = 0;
    }
    assert(race.done);
    assert.equal(new Set(race.order).size, 4);
    const photo = finishView(race, 318, PHOTO.shutter, false);
    const first = photo.lanes.find(r => r.id === race.order[0]);
    assert(Math.abs(first.meters - race.length) < 1e-9);
    assert(photo.lanes.every(r => r.nose <= first.nose));
    if (race.margin > 2.5) assert.equal(photo.lanes.length, 1, "大差なら１着だけに寄る");
    const score = scoreRace(scoreState(race));
    assert.equal(score.cup, cup.id);
    assert.equal(score.rank, race.order.indexOf("player") + 1);
    assert.equal(score.time, race.finishedAt);
    if (policy === "perfect") {
      assert.equal(score.rank, 1);
      assert(score.stats.duels > 0);
      assert.equal(score.stats.spam, 0);
      if (cup.id === "standard") assert(camelMastered(score));
      if (cup.id === "expert") assert(camelExpert(score));
    } else {
      assert.equal(score.rank, 4);
      if (policy === "spam") assert(score.stats.spam > 0);
    }
  }
}

// 同じ seed なら同じレース。違う seed なら輪の間隔とライバルの個体差が変わる。
{
  const a = simulateRace({ seed: 7, policy: "perfect" }), b = simulateRace({ seed: 7, policy: "perfect" });
  assert.deepEqual(a.score, b.score);
  assert.deepEqual(a.state.cues.map(c => c.at), b.state.cues.map(c => c.at));
  const c = createRace({ seed: 8 });
  assert.notDeepEqual(c.cues.map(cue => cue.at), createRace({ seed: 7 }).cues.map(cue => cue.at));
}

// 所要時間は 45〜60秒の設計: ぴたりの声かけと上手なムチで約50秒・1位・S。何もしなければ60秒超・4位・C。
let goodWins = 0;
for (let seed = 1; seed <= 20; seed++) {
  const perfect = simulateRace({ seed, policy: "perfect" });
  assert(perfect.state.finished);
  assert(perfect.score.time >= 45 && perfect.score.time <= 55, `perfect time ${perfect.score.time}`);
  assert.equal(perfect.score.rank, 1, `seed ${seed}: perfect play wins`);
  assert.equal(perfect.score.grade, "S");
  assert(perfect.score.total <= 100 && perfect.score.total >= 85);
  const good = simulateRace({ seed, policy: "good" });
  // 2026-11-11: 後ろに付くと風よけで息が戻るので、GOOD の遅れは以前（1.5秒超）より少し縮む。それでも1秒（約20m）以上の差が付く。
  assert(good.score.time > perfect.score.time + 1.0, "late GOOD presses are clearly slower than PERFECT");
  assert(good.score.rank >= 1 && good.score.rank <= 3, `seed ${seed}: GOOD with a good whip is in the fight (${good.score.rank})`);
  if (good.score.rank === 1) goodWins += 1;
  // ムチを使わない（声だけぴたり）と勝ちきれず、押しっぱなしは息が切れてもっと悪い。
  const cruise = simulateRace({ seed, policy: "cruise" });
  assert(cruise.score.time > perfect.score.time + 1.5, `seed ${seed}: the whip is worth about two seconds`);
  assert.equal(cruise.state.stats.whipTime, 0);
  const hold = simulateRace({ seed, policy: "hold" });
  assert(hold.score.time > cruise.score.time, `seed ${seed}: holding the whip all race is worse than never using it`);
  assert(hold.score.rank >= 3, `seed ${seed}: holding the whip all race finishes in the back half`);
  assert(hold.state.stats.emptyWhip > 5, "holding on an empty camel is counted");
  const none = simulateRace({ seed, policy: "none" });
  assert(none.score.time > 58 && none.score.time < RACE.maxTime, `none time ${none.score.time}`);
  assert.equal(none.score.rank, 4);
  assert.equal(none.score.grade, "C");
  assert(none.score.total < 30);
  // ライバルは互いに近い時間でゴールし、順位が入れ替わりうる。
  const finishes = none.state.rivals.map(r => r.finishedAt);
  assert(finishes.every(t => t > 48 && t < 58), `rival finishes ${finishes}`);
}
assert(goodWins <= 4, `GOOD-only rarely wins (${goodWins}/20)`);
// 連打は消耗して最下位。スコアは0〜100に収まる。
{
  const spam = simulateRace({ seed: 3, policy: "spam" });
  assert.equal(spam.score.rank, 4);
  assert(spam.score.stats.spam > 0 && spam.score.stats.miss > 0);
  assert(spam.score.total >= 0 && spam.score.total < 30);
  assert.equal(spam.score.stats.staminaLeft, 0);
}
// 先行型・追い込み型・安定型のどれも、同じ seed 違いで勝ちうる（単調な順位にならない）。
{
  const winners = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const { state } = simulateRace({ seed, policy: "none" });
    winners.add(standings(state)[0].id);
  }
  assert(winners.size >= 2, `winners ${[...winners]}`);
}

// 1回の声かけの判定: 輪の中心で PERFECT、少しずれて GOOD、外で無駄な声（スタミナ−3・調子−）。同じ輪への2回目は無駄。
{
  const race = createRace({ seed: 5 });
  const first = race.cues[0].at;
  while (race.t < first - CUE.lead - 0.2) stepRace(race, 1 / 60);
  assert.equal(activeCue(race), null, "no ring before lead time");
  const staminaBefore = race.player.stamina;
  const outside = pressVoice(race);
  assert.equal(outside.type, "miss");
  assert.equal(race.player.stamina, staminaBefore - CUE.missStamina);
  while (race.t < first) stepRace(race, 1 / 60);
  const cue = activeCue(race);
  assert(cue && Math.abs(cue.dt) <= CUE.perfect);
  const rhythm = race.player.rhythm, speed = race.player.speed;
  assert.equal(pressVoice(race).type, "perfect");
  assert(race.player.rhythm > rhythm);
  // 当たった声はその場で一伸びする（速さに少し足し、残りは上乗せとして消えていく）。
  assert(race.player.speed > speed && race.player.surge >= CUE.perfectSurge - 1e-9, "a hit kicks the camel forward at once");
  assert.equal(pressVoice(race).type, "miss", "second press on the same ring is wasted");
  assert.equal(race.stats.perfect, 1);
  // 2つ目の輪を GOOD のぎりぎりで。
  const second = race.cues[1].at;
  while (race.t < second + CUE.good - 0.05) stepRace(race, 1 / 60);
  assert.equal(pressVoice(race).type, "good");
  // 3つ目の輪を見送ると lost。
  const third = race.cues[2].at;
  while (race.t < third + CUE.good + 0.1) stepRace(race, 1 / 60);
  assert.equal(race.cues[2].state, "lost");
  assert.equal(race.stats.lost, 1);
  // 連打: 1.5秒に3回以上で毎回さらに消耗。
  const before = race.player.stamina;
  pressVoice(race); pressVoice(race); pressVoice(race);
  assert(race.player.stamina <= before - CUE.missStamina * 3 - CUE.spamStamina, "spam costs extra stamina");
  assert(race.stats.spam >= 1);
}

// 合図（ムチ）: 押している間だけ加速してスタミナを使う。離すと声の調子で息が戻る。空になったら戻るまで止まる。
{
  const race = createRace({ seed: 9 });
  for (let i = 0; i < 120; i++) stepRace(race, 1 / 60);
  // ここでは風よけ・競り合いの無い素の消費を見る（ライバルを後ろへ離す。風よけの中の消費は下の「駆け引き」で確かめる）。
  for (const rival of race.rivals) rival.distance = race.player.distance - 30;
  stepRace(race, 1 / 60);
  const speed = race.player.speed, stamina = race.player.stamina;
  assert.equal(setWhip(race, true).type, "boost");
  assert.equal(setWhip(race, true), null, "holding is not a second press");
  for (let i = 0; i < 60; i++) stepRace(race, 1 / 60);
  assert(race.player.speed > speed + 1.5, "the whip accelerates the camel while held");
  assert(Math.abs(race.player.stamina - (stamina - WHIP.drain)) < 0.5, `one second of whip costs ${WHIP.drain}`);
  assert(Math.abs(race.stats.whipTime - 1) < 0.02);
  assert.equal(setWhip(race, false).type, "release");
  race.player.rhythm = 0.9;
  const rested = race.player.stamina;
  for (let i = 0; i < 60; i++) stepRace(race, 1 / 60);
  assert(race.player.stamina > rested, "releasing with a good rhythm lets the camel breathe");
  // スパート区間では強く効き、消費は少し軽い。
  race.player.distance = race.length * RACE.spurtFrom + 1;
  assert.equal(setWhip(race, true).type, "spurt");
  const before = race.player.stamina;
  stepRace(race, 0.05);
  assert(Math.abs(before - race.player.stamina - WHIP.spurtDrain * 0.05) < 1e-6);
  // 空になるまで押し続けると腕が止まり、押していても空ぶかし（emptyWhip）。戻るまで使えない。
  while (whipReady(race)) stepRace(race, 1 / 60);
  assert(race.player.whipLocked && !race.player.whipping);
  const empty = race.stats.emptyWhip;
  for (let i = 0; i < 30; i++) stepRace(race, 1 / 60);
  assert(race.stats.emptyWhip > empty, "pressing on an empty camel is wasted");
  setWhip(race, false); setWhip(race, true);
  assert.equal(race.events.at(-1).type, "spent");
  setWhip(race, false);
  race.player.stamina = WHIP.resume + 1; stepRace(race, 1 / 60);
  assert(!race.player.whipLocked && whipReady(race), "the whip comes back once the camel has breathed");
}

// 採点の部品と評価の境目。
{
  assert.deepEqual(RANK_POINTS, [40, 30, 20, 10]);
  assert.deepEqual(GRADES.map(([g]) => g), ["S", "A", "B", "C"]);
  assert.equal(gradeOf(85), "S"); assert.equal(gradeOf(84), "A"); assert.equal(gradeOf(70), "A"); assert.equal(gradeOf(69), "B"); assert.equal(gradeOf(50), "B"); assert.equal(gradeOf(49), "C"); assert.equal(gradeOf(0), "C");
  const race = createRace({ seed: 1 });
  assert.equal(scoreRace(race), null, "no score before the finish");
  const { score } = simulateRace({ seed: 1, policy: "perfect" });
  assert.equal(score.total, Math.min(100, score.parts.rank + score.parts.timing + score.parts.stamina));
  const atStamina = stamina => scoreRace({ ...race, finished: true, finishedAt: 50, rank: 1,
    stats: { ...race.stats, spurtWhip: 3, whipTime: 3 }, player: { ...race.player, stamina } }).parts.stamina;
  assert.deepEqual([0, 15, 29, 30, 40, 41, 47].map(atStamina), [17, 21, 24, 25, 25, 24, 24]);
  assert(score.parts.timing <= 35 && score.parts.stamina <= 25);
  assert.equal(RIVAL_PROFILES.length, RACE.rivals);
  assert.deepEqual(RIVAL_PROFILES.map(profile => [profile.id, profile.name]), [["front", "カマル"], ["closer", "リーフ"], ["steady", "サブール"]]);
  assert.deepEqual(Object.keys(POLICIES), ["perfect", "good", "cruise", "hold", "none", "spam"]);
}

// ---- 駆け引き（2026-11-11）: 群れ・風よけ・競り合い・終盤の輪 ----------------------------------------
const run = (state, seconds, act = null) => { for (let i = 0; i < Math.round(seconds * 60) && !state.finished; i++) { act?.(state); stepRace(state, 1 / 60); } };
const place = (state, id, gap) => { const rival = state.rivals.find(r => r.id === id); rival.distance = state.player.distance + gap; return rival; };
// 風よけ: すぐ前（near〜far）にラクダがいる間だけ、回復が増えてムチの消費が軽い。先頭や離れた後ろでは効かない。
{
  const race = createRace({ seed: 11 });
  run(race, 4);
  for (const rival of race.rivals) rival.distance = race.player.distance - 30;
  stepRace(race, 1 / 60);
  assert.equal(race.player.drafting, null, "no shelter while leading");
  const open = { recover: staminaRecovery(race), drain: whipDrain(race) };
  place(race, "steady", (DRAFT.near + DRAFT.far) / 2);
  stepRace(race, 1 / 60);
  assert.equal(race.player.drafting, "steady");
  assert.equal(draftTarget(race).id, "steady");
  assert(Math.abs(staminaRecovery(race) - open.recover - DRAFT.recover) < 0.02, "shelter adds recovery");
  assert(Math.abs(whipDrain(race) - open.drain * (1 - DRAFT.whipSave)) < 1e-9, "the whip costs less in shelter");
  assert(race.events.some(event => event.kind === "draft" && event.type === "in" && event.who === "steady"));
  for (const gap of [DRAFT.near - 0.5, DRAFT.far + 0.5, -3]) {
    place(race, "steady", gap); stepRace(race, 1 / 60);
    assert.equal(race.player.drafting, null, `no shelter at ${gap}m`);
  }
  // 息が切れて腕が止まっている間は、風よけでも余分には戻らない（押しっぱなしを助けない）。
  place(race, "steady", 4); race.player.whipLocked = true; race.player.stamina = WHIP.empty; stepRace(race, 1 / 60);
  assert(race.player.whipLocked && race.player.drafting === "steady");
  assert(Math.abs(staminaRecovery(race) - open.recover) < 0.05, "an exhausted camel gets no extra recovery");
  // 表示のために数えている。
  assert(race.stats.draftTime > 0);
}
// 競り合い: 後ろから並びかけると相手が粘る（根性のぶんだけ）。抜き切ると相手は気落ちし、しばらく粘り直せない。
{
  const race = createRace({ seed: 12 });
  run(race, 6);
  for (const rival of race.rivals) rival.distance = race.player.distance - 30;
  const rival = place(race, "steady", DUEL.range - 0.5);
  race.player.speed = rival.speed + 1.5;
  const guts = rival.guts;
  stepRace(race, 1 / 60);
  assert.equal(race.player.duel, "steady");
  assert.equal(rival.guts, guts - 1);
  assert(race.events.some(event => event.kind === "duel" && event.type === "start" && event.who === "steady"));
  stepRace(race, 1 / 60);
  assert(rival.whipping, "the rival's jockey whips while it fights back");
  // 競り合いの最中に当てた声は、もう一伸びする。
  const cue = race.cues.find(c => c.state === "pending"); cue.at = race.t; const before = race.player.surge;
  assert.equal(pressVoice(race).duel, "steady");
  assert(race.player.surge - before >= CUE.perfectSurge + DUEL.voiceKick - 1e-9);
  // ムチで抜き切る。
  race.events.length = 0;
  setWhip(race, true); run(race, DUEL.seconds + 0.5);
  const done = race.events.find(event => event.kind === "duel" && event.type !== "start");
  assert.equal(done?.type, "won");
  assert.equal(race.player.duel, null);
  assert.equal(race.stats.duels, 1); assert.equal(race.stats.duelsWon, 1);
  assert(Math.abs(rival.dent - DUEL.dent) < 1e-9, "the beaten rival loses heart");
  assert(rival.duelReadyAt > race.t, "no second fight right away");
}
// 粘られた場合: 抜けないまま時間が切れると held。気落ちはしない。出だし（コースの8%まで）は競り合いにならない。
{
  const race = createRace({ seed: 13 });
  run(race, 1);
  const early = place(race, "front", 1); race.player.speed = early.speed + 2; stepRace(race, 1 / 60);
  assert.equal(race.player.duel, null, "no duel in the opening scramble");
  run(race, 7);
  for (const rival of race.rivals) rival.distance = race.player.distance - 30;
  const rival = place(race, "front", 2);
  race.player.speed = rival.speed + 0.5; stepRace(race, 1 / 60);
  assert.equal(race.player.duel, "front");
  race.events.length = 0;
  run(race, DUEL.seconds + 0.2, state => { state.player.speed = Math.min(state.player.speed, rival.speed - 0.5); });
  assert.equal(race.events.find(event => event.kind === "duel")?.type, "held");
  assert.equal(rival.dent, 0); assert.equal(race.stats.duelsWon, 0);
}
// 群れ: 大きく遅れたライバルは追い足を使う。近づくと0（追い足だけでは抜かれない）。使ったぶんは最後の直線で足が鈍って返す。
{
  const race = createRace({ seed: 14 });
  run(race, 5);
  const rival = place(race, "steady", -(PACK.chaseFrom + 10));
  stepRace(race, 1 / 60);
  assert(Math.abs(rival.pack - Math.min(PACK.chaseMax, 10 * PACK.chaseGain)) < 0.05, `chase ${rival.pack}`);
  assert(rival.debt > 0);
  place(race, "steady", -(PACK.chaseFrom - 1)); stepRace(race, 1 / 60);
  assert.equal(rival.pack, 0, "no chase once close: the chase alone never passes the player");
  rival.debt = 12; rival.distance = race.length * PACK.chaseUntil + 1; race.player.distance = rival.distance + 20;
  stepRace(race, 1 / 60);
  assert(rival.pack < 0 && rival.debt < 12, "the chase is paid back on the final stretch");
  // 離しすぎた先頭はスパート前だけ息を入れる。自分がスパートに入ったら待たない。遠すぎても待たない。
  const lead = createRace({ seed: 15 });
  run(lead, 5);
  const front = place(lead, "front", PACK.easeFrom + 8); stepRace(lead, 1 / 60);
  assert(front.pack < 0, "a far leader eases before the spurt");
  place(lead, "front", PACK.easeGiveUp + 5); stepRace(lead, 1 / 60);
  assert.equal(front.pack, 0);
  lead.player.distance = lead.length * RACE.spurtFrom + 1; place(lead, "front", PACK.easeFrom + 8); stepRace(lead, 1 / 60);
  assert.equal(front.pack, 0, "nobody waits in the spurt");
}
// 終盤の輪: スパート区間に入ると、輪が詰まって来る（間隔 spurtGap）。同じ seed・同じ操作なら同じ並び。
{
  const race = createRace({ seed: 16 });
  while (!inSpurt(race)) { const cue = activeCue(race); if (cue && Math.abs(cue.dt) < 0.02) pressVoice(race); stepRace(race, 1 / 60); }
  stepRace(race, 1 / 60);
  assert(race.spurtCues);
  const pending = race.cues.filter(cue => cue.state === "pending" && cue.at - cue.lead > race.t + 0.3).map(cue => cue.at);
  for (let i = 1; i < 6; i++) {
    const gap = pending[i] - pending[i - 1];
    assert(gap >= CUE.spurtGapMin - 1e-9 && gap <= CUE.spurtGapMax + 1e-9, `spurt gap ${gap}`);
  }
  assert(race.cues.filter(cue => cue.state === "pending").every(cue => cue.lead <= CUE.leadMax));
}
// 着差: 1着なら behind だけ、最下位なら ahead だけ。秒は0以上。
{
  assert.equal(finishMargins(createRace({ seed: 1 })), null);
  const win = simulateRace({ seed: 2, policy: "perfect" });
  const first = finishMargins(win.state);
  assert.equal(first.ahead, null); assert(first.behind.seconds > 0 && RIVAL_PROFILES.some(profile => profile.id === first.behind.id));
  const last = finishMargins(simulateRace({ seed: 2, policy: "none" }).state);
  assert.equal(last.behind, null); assert(last.ahead.seconds >= 0);
}
// 駆け引きの効き目: 群れが画面（自分の後ろ22m〜前46m）に残る。競り合いは毎レース起き、上手な操作なら抜き切れる。
// 競り合いを避けてスパートだけムチを使うより、競り勝っておく方が勝てる（中盤のムチに意味がある）。
{
  const half = state => { const cue = activeCue(state); const late = Math.round(cue?.at * 7) % 2 === 1; const target = late ? 0.22 : 0;
    return { voice: !!cue && cue.dt >= target - 0.02 && cue.dt <= target + 0.02 }; };
  const fighter = state => ({ ...half(state), whip: POLICIES.perfect(state).whip });
  const saver = state => ({ ...half(state), whip: whipReady(state) && inSpurt(state) && state.player.stamina > PLAYER.tired + 1 });
  let seen = 0, total = 0, duels = 0, won = 0, fightWins = 0, saveWins = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const state = createRace({ seed });
    while (!state.finished) {
      const action = POLICIES.perfect(state); if (action.voice) pressVoice(state); setWhip(state, !!action.whip); stepRace(state, 1 / 60); state.events.length = 0;
      for (const rival of state.rivals) { const gap = rival.distance - state.player.distance; total += 1; if (gap > -22 && gap < 46) seen += 1; }
    }
    duels += state.stats.duels; won += state.stats.duelsWon;
    // 勝ち負けが分かれる上級大会で比べる（練習はどちらでもほぼ勝てる）。
    if (simulateRace({ seed, cup: "expert", policy: fighter }).score.rank === 1) fightWins += 1;
    if (simulateRace({ seed, cup: "expert", policy: saver }).score.rank === 1) saveWins += 1;
  }
  assert(seen / total > 0.72, `rivals stay in view ${(seen / total).toFixed(2)}`);
  assert(duels >= 45 && won >= duels * 0.9, `duels ${duels}, won ${won}`);
  assert(fightWins > saveWins + 3, `fighting the duels pays off (${fightWins} vs ${saveWins})`);
  assert(fightWins >= 6 && fightWins <= 24, `half-accurate play wins some and loses some in the expert cup (${fightWins}/30)`);
}
console.log("camel_race_model: ok");


// 標準の認定は1位やPERFECT限定にしない。GOOD中心＋適切なムチで達成可能。
for (let seed = 1; seed <= 60; seed++) {
  const good = simulateRace({ seed, cup: "standard", policy: "good" }).score;
  assert(camelMastered(good), `GOOD-centered run qualifies, seed ${seed}`);
  for (const policy of ["hold", "cruise", "none", "spam"]) {
    assert(!camelMastered(simulateRace({ seed, cup: "standard", policy }).score), `not mastery: ${policy}, seed ${seed}`);
  }
  assert.equal(simulateRace({ seed, cup: "rookie", policy: "good" }).score.rank, 1);
}
{
  const qualified = { cup: "standard", rank: 3, total: 60, parts: { timing: 20, stamina: 20 }, stats: { spam: 0 } };
  assert(camelMastered(qualified));
  assert(!camelMastered({ ...qualified, rank: 4 }));
  assert(!camelMastered({ ...qualified, parts: { timing: 19, stamina: 20 } }));
  assert(!camelMastered({ ...qualified, parts: { timing: 20, stamina: 19 } }));
  assert(camelMastered({ ...qualified, stats: { spam: 1 } }), "one accidental extra cue is allowed");
  assert(!camelMastered({ ...qualified, stats: { spam: 2 } }));
  assert(!camelMastered({ ...qualified, cup: "practice" }));
  assert(!camelMastered({ ...qualified, stats: undefined }));
  assert(!camelExpert({ cup: "expert", rank: 1, total: 84, stats: { spam: 0 } }));
  assert(camelExpert({ cup: "expert", rank: 1, total: 85, stats: { spam: 0 } }));
  assert.deepEqual(CAMEL_CUPS.map(cup => cup.length), [1000, 700, 1000, 1300]);
}
// 上級大会（2026-11-11 に強さを調整）: お手本の操作なら称号に届くが毎回ではない。GOOD だけでは勝てない。押しっぱなしは後方。
{
  let titles = 0;
  for (let seed = 1; seed <= 60; seed++) {
    if (camelExpert(simulateRace({ seed, cup: "expert", policy: "perfect" }).score)) titles += 1;
    assert(!camelExpert(simulateRace({ seed, cup: "expert", policy: "good" }).score), `GOOD-only does not take the title, seed ${seed}`);
    assert(simulateRace({ seed, cup: "expert", policy: "hold" }).score.rank >= 3);
  }
  assert(titles >= 36 && titles < 60, `the expert title is a challenge even for perfect timing (${titles}/60)`);
}
console.log("camel_cups: 360 policy runs + boundaries ok");
