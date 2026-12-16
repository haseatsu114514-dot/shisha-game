// 雑念弾幕: 舞台の難度、種類を使い切る抽選、予告を見てから避けられる通り道。
// 実行: node remake/test/steam_patterns.mjs
import assert from 'node:assert/strict';
import { SKILL_TUNING } from '../js/core/growth-effects.js';
import { waveEmitters } from '../js/craft/steam-art.js';
import { heartTouchesBullet } from '../js/craft/steam-heart.js';
import { isLineWave } from '../js/craft/steam-lines.js';
import { groupWaveShots, placeBullet, advanceFlight, syncBloom, launchMotion, flightStep, placeLaser } from '../js/craft/steam-flights.js';
import { STEAM_STAGES, STEAM_TABLES, steamStageOf, steamTableFor, steamPace, waveTiming, createWaveSequence, aimedEntry, planWave, waveBullets, crystalPair, SWEEP_LANES, RAIN_LANES }
  from '../js/craft/steam-patterns.js';

const W = 784, H = 414, HEART_SPEED = 290, HIT_R = 4, CRYSTAL_HALF = 10, OBJECT_HALF = 11;
const near = (actual, expected, label) => assert(Math.abs(actual - expected) < 1e-8, `${label}: ${actual} != ${expected}`);

// 大会と通常の練習は章で進む。章のない練習とチュートリアルは practice。
const byChapter = { 1: 'local', 2: 'prefectural', 3: 'national', 4: 'world', 5: 'exhibition' };
for (const mode of ['drill', 'rehearsal', 'practice', 'tournament'])
  for (const [chapter, stage] of Object.entries(byChapter)) assert.equal(steamStageOf({ mode, chapter: Number(chapter) }), stage);
assert.equal(steamStageOf({ mode: 'drill' }), 'practice');
for (const mode of ['tutorial', undefined]) assert.equal(steamStageOf({ mode, chapter: 4 }), 'practice', `${mode}`);
for (const chapter of [undefined, null, 'x', 0, -3, 1.5, 5.5, 9, Infinity]) assert.equal(steamStageOf({ mode: 'tournament', chapter }), 'local', `chapter ${chapter}`);
assert.equal(steamStageOf({ mode: 'tournament', chapter: 2, stage: 'world' }), 'world', 'explicit stage from a common runner wins');
assert.equal(steamStageOf({ mode: 'drill', stage: 'national' }), 'national');
assert.equal(steamStageOf({ mode: 'tournament', chapter: 3, stage: 'toString' }), 'national', 'prototype keys are not stages');
assert.equal(steamStageOf(null), 'practice');

// 大舞台ほど難しい表。第1章から複数種類の波がある。
const order = ['practice', 'local', 'prefectural', 'national', 'world', 'exhibition'];
assert.deepEqual(Object.keys(STEAM_STAGES), order);
assert.deepEqual(order.map(stage => steamTableFor(stage).id), ['calm', 'local', 'stir', 'swell', 'whirl', 'storm']);
assert.equal(steamTableFor('unknown').id, 'calm');
assert.equal(steamTableFor('toString').id, 'calm');
for (let i = 1; i < order.length; i++) {
  assert(STEAM_STAGES[order[i]].rank > STEAM_STAGES[order[i - 1]].rank);
  assert(STEAM_STAGES[order[i]].pressure > STEAM_STAGES[order[i - 1]].pressure);
}

// calm は導入前の定数と完全に一致（通常・救済とも）。
assert.deepEqual(steamPace(steamTableFor('practice')), { spawnEvery: .46, speedScale: 1, objects: 2, waveEvery: 2.8, waveSpeed: 205, warn: .75 });
assert.deepEqual(steamPace(steamTableFor('practice'), true), { spawnEvery: .85, speedScale: .7, objects: 1, waveEvery: 4, waveSpeed: 140, warn: .75 });
assert.deepEqual(steamTableFor('practice').waves, { sweep: 1 });
const chapterWaves = STEAM_TABLES.slice(1).flatMap(table => Object.keys(table.waves));
assert.equal(new Set(chapterWaves).size, 50, 'each chapter has its own ten formations');

// 章別の波は上から。提灯と日輪だけは左右揃って下から昇る。
for (const table of STEAM_TABLES.slice(1)) {
  const plans = Object.keys(table.waves).map(kind => planWave(kind, { width: W, height: H, hx: W/2, hy: H/2, random: () => .5 }));
  assert.equal(plans.filter(p => !p.line && !p.constellation && ['top','point'].includes(p.side)).length, 3);
  assert.deepEqual(plans.filter(p => p.line).map(p => p.line).sort(), ['laser','laser','light-bar','light-bar']);
  assert.equal(plans.filter(p => p.constellation).length, 3);
  for (const plan of plans) {
    const rises = ['lantern', 'sunburst'].includes(plan.kind);
    const shots = waveBullets(plan, { width: W, height: H, speed: table.waveSpeed });
    const pair = crystalPair(plan, W, H, 150);
    assert.deepEqual(pair.map(b => b.y > H), [rises, rises]);
    if (plan.line === 'laser') {
      assert(shots.every(b => b.y === b.h / 2 && b.h > b.w), plan.kind + ': starts at top');
    } else {
      assert(shots.every(b => rises ? b.y > H && Math.sin(b.angle) < 0 : b.y < 0 && Math.sin(b.angle) > 0), plan.kind);
    }
    if (plan.openingX != null || plan.side === 'point') {
      const axis = plan.openingX ?? plan.x;
      for (const a of shots) {
        assert(shots.some(b => b !== a && a.type === b.type && a.delay === b.delay
          && a.speed === b.speed && a.y === b.y && a.w === b.w && a.h === b.h
          && Math.abs(a.x + b.x - 2 * axis) < 1e-8
          && Math.abs(a.speed * Math.cos(a.angle) + b.speed * Math.cos(b.angle)) < 1e-8),
        plan.kind + ': mirrored pair launches and moves in sync');
      }
    }
  }
}
for (const chapterWave of [false, true]) {
  const counts = { top: 0, bottom: 0, left: 0, right: 0 };
  for (let i = 0; i < 12; i++) {
    const { x, y, angle } = aimedEntry(W, H, W/2, H/2, chapterWave, () => (i + .5) / 12);
    const side = y < 0 ? 'top' : y > H ? 'bottom' : x < 0 ? 'left' : 'right';
    counts[side]++;
    if (chapterWave && (side === 'top' || side === 'bottom')) assert(Math.abs(Math.sin(angle)) > 2 * Math.abs(Math.cos(angle)));
  }
  assert.deepEqual(counts, chapterWave ? { top: 12, bottom: 0, left: 0, right: 0 } : { top: 3, bottom: 3, left: 3, right: 3 });
}

// 段が上がるほど密・速・短い予告。救済は同じ表のまま必ず通常より緩い。
const harder = (a, b) => b.spawnEvery < a.spawnEvery && b.speedScale > a.speedScale && b.waveEvery < a.waveEvery && b.waveSpeed > a.waveSpeed && b.warn <= a.warn;
for (let i = 0; i < STEAM_TABLES.length; i++) {
  const table = STEAM_TABLES[i], normal = steamPace(table), eased = steamPace(table, true);
  assert.equal(table.rank, i);
  if (i > 0) assert.equal(Object.keys(table.waves).length, 10);
  assert(Object.isFrozen(table) && Object.isFrozen(table.eased) && Object.isFrozen(table.waves));
  assert(harder(eased, normal), `${table.id}: eased must be easier than normal`);
  assert(eased.objects <= normal.objects && eased.warn >= normal.warn);
  if (i > 1) {
    const previous = STEAM_TABLES[i - 1];
    assert(harder(steamPace(previous), normal), `${table.id} is not harder than ${previous.id}`);
    assert(harder(steamPace(previous, true), eased), `${table.id} eased is not harder than ${previous.id} eased`);
  }
  // 最上段でも狙い撃ちは心より遅い（導入前の最大190px/秒×倍率）。
  assert(190 * normal.speedScale < HEART_SPEED, `${table.id}: aimed shots outrun the heart`);
}

// 候補が一つの表は乱数を消費しない。章ごとの波は、連続で同じものを出さず全種類を一巡する。
let draws = 0;
assert.equal(createWaveSequence(steamTableFor('practice'), () => { draws++; return .3; })(), 'sweep');
assert.equal(draws, 0);
for (const table of STEAM_TABLES.slice(1)) {
  const kinds = Object.keys(table.waves);
  const expectedLevels = [1,2,2,3,1,2,3,2,1,2];
  const starts = new Set(), shortRounds = new Set(), reachable = new Set();
  for (let seed = 1; seed <= 160; seed++) {
    let state = seed * 16979;
    const next = createWaveSequence(table, () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296);
    let last;
    for (let round = 0; round < 4; round++) {
      const picked = kinds.map(() => {
        const kind = next();
        assert.notEqual(kind, last);
        last = kind;
        return kind;
      });
      assert.deepEqual(picked.map(kind => table.waves[kind]), expectedLevels, 'every prefix has the same difficulty budget');
      assert.notEqual(isLineWave(picked[0]), isLineWave(picked[1]), 'early contrast of shapes');
      if (!round) {
        starts.add(picked[0]); shortRounds.add(picked.slice(0, 4).join('/'));
        picked.slice(0, 4).forEach(k => reachable.add(k));
      }
      assert.deepEqual([...picked].sort(), [...kinds].sort());
    }
  }
  assert.equal(starts.size, 3);
  assert(shortRounds.size > 16);
  assert.deepEqual([...reachable].sort(), [...kinds].sort(), 'all ten can occur within a playable round');
}

// 横なぎは導入前と同じ順に乱数を引く（左右→隙間）。弾も同じ順・同じ位置・同じ速さ。
const seq = values => { let i = 0; return () => values[i++]; };
for (const table of STEAM_TABLES.slice(1)) {
  for (const kind of Object.keys(table.waves).filter(isLineWave)) {
    const shots = [.2, .8].map(roll => {
      const plan = planWave(kind, { width: W, height: H, hx: W/2, hy: H/2, random: seq([.5, roll]) });
      assert.equal(plan.openingX, W/2);
      return waveBullets(plan, { width: W, height: H, speed: table.waveSpeed });
    });
    assert.equal(shots[0].length, shots[1].length);
    assert.notDeepEqual(shots[0], shots[1], kind + ': variation must change the firing order or direction even at the same opening');
  }
}
for (const kind of ['fallingStars', 'passingStars']) {
  const plan = planWave(kind, { width: W, height: H, hx: W/2, hy: H/2 });
  const shots = waveBullets(plan, { width: W, height: H, speed: 190 });
  assert.equal(shots.length, 6);
  assert(shots.every(b => Math.abs(b.x - plan.openingX) > plan.halfGap + OBJECT_HALF + HIT_R));
  assert(shots.every(b => b.y < 0 && b.angle === Math.PI / 2));
  assert.deepEqual(shots.map(b => b.delay), [0,0,.16,.16,.32,.32]);
}
const sweep = planWave('sweep', { width: W, height: H, hx: 300, hy: 200, random: seq([.7, .1]) });
assert.deepEqual(sweep, { kind: 'sweep', side: 1, gap: 2 });
const legacy = [];
for (let i = 0; i < 9; i++) { if (Math.abs(i - 2) <= 1) continue; legacy.push({ type: i % 2 ? 'crystal' : 'orb', x: W + 20, y: (i + 0.5) * H / 9, angle: Math.PI, speed: 205 }); }
assert.deepEqual(waveBullets(sweep, { width: W, height: H, speed: 205 }), legacy);

// 乱数・心の位置を振って、全種類の波に「予告を見てから間に合う通り道」が残ることを確かめる。
let seed = 2519;
const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
const halfHeight = b => (b.type === 'crystal' ? CRYSTAL_HALF : OBJECT_HALF) + HIT_R;
const laneSafeInterval = (bullets, height) => {
  // 横方向の壁: 弾の無い連続区間のうち最も広い所（心の中心が居てよい範囲）を返す。
  const ys = bullets.map(b => {
    const half = halfHeight(b);
    return [b.y - half, b.y + half];
  }).sort((a, b) => a[0] - b[0]);
  let best = null, cursor = 16;
  for (const [top, bottom] of [...ys, [height - 16, height - 16]]) {
    if (top - cursor > (best ? best[1] - best[0] : 0)) best = [cursor, top];
    cursor = Math.max(cursor, bottom);
  }
  return best;
};
for (const [W, H] of [[784, 414], [570, 570], [510, 637], [721, 451]]) for (const table of STEAM_TABLES) for (const eased of [false, true]) {
  const pace = steamPace(table, eased);
  for (let n = 0; n < 400; n++) {
    const hx = 16 + random() * (W - 32), hy = 16 + random() * (H - 32);
    for (const kind of Object.keys(table.waves)) {
      const plan = planWave(kind, { width: W, height: H, hx, hy, random });
      const timing = waveTiming(table, pace, kind);
      const bullets = waveBullets(plan, { width: W, height: H, speed: timing.speed });
      assert(bullets.every(b => Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.angle) && (b.type === 'laser' ? b.speed === 0 : b.speed > 0) && b.speed < HEART_SPEED));
      const delays = bullets.map(b => b.delay ?? 0);
      assert.deepEqual(delays, [...delays].sort((a, b) => a - b), 'volley releases are chronological');
      assert(timing.warn + delays.at(-1) < pace.waveEvery, 'next warning does not replace a pending volley');
      if (plan.line) {
        assert(Math.abs(hx - plan.openingX) < pace.warn * HEART_SPEED);
        for (const b of bullets) {
          assert(b.w > 0 && b.h > 0);
          assert(Math.abs(b.x - plan.openingX) - b.w / 2 >= plan.halfGap - 1e-8, 'every part leaves the shared opening clear');
          if (b.type === 'laser') {
            assert(b.hold > .3 && b.hold < pace.waveEvery - timing.warn - b.delay);
            assert(Math.min(b.w, b.h) <= 12 && Math.max(b.w, b.h) > 40, 'actual beam');
          } else {
            assert.equal(b.type, 'light-bar');
            assert.equal(b.angle, b.y < 0 ? Math.PI/2 : -Math.PI/2);
            assert.equal(b.y, b.angle > 0 ? -b.h/2 : H+b.h/2);
            assert(b.w >= 12 && b.h >= 10, 'visible rectangular face');
            assert(b.x - b.w/2 >= 0 && b.x + b.w/2 <= W, 'both ends fit within the board');
          }
        }
        continue;
      }
      if (typeof plan.side === 'number') {
        assert(plan.gap >= 2 && plan.gap <= 6);
        const safe = laneSafeInterval(bullets, H);
        assert(safe && safe[1] - safe[0] >= 60, `${table.id}/${kind}: safe band too narrow ${JSON.stringify(safe)}`);
        const reach = Math.max(0, safe[0] - hy, hy - safe[1]) / HEART_SPEED;
        const wallSpeed = bullets[0].speed;
        const arrival = pace.warn + Math.max(0, Math.min(hx + 20, W + 20 - hx) - OBJECT_HALF) / wallSpeed;
        assert(reach <= arrival, `${table.id}/${kind}${eased ? '/eased' : ''}: needs ${reach.toFixed(2)}s, wall in ${arrival.toFixed(2)}s`);
      } else if (plan.openingX != null && !plan.radius) {
        assert(Math.abs(hx - plan.openingX) < timing.warn * HEART_SPEED);
        assert(bullets.every(b => b.y < 0 && b.angle === Math.PI/2));
        assert(bullets.every(b => Math.abs(b.x - plan.openingX) >= plan.halfGap + OBJECT_HALF + HIT_R
          && b.x >= OBJECT_HALF && b.x <= W - OBJECT_HALF));
        if (kind === 'stairCurtain') assert(new Set(delays).size >= 4, 'steps arrive on distinct beats');
      } else if (plan.constellation) {
        assert(Math.abs(hx - plan.openingX) < timing.warn * HEART_SPEED);
        assert(bullets.length >= 8 && bullets.length <= 50);
        assert(bullets.every(b => Math.abs(b.x - plan.openingX) >= plan.halfGap + OBJECT_HALF + HIT_R));
        assert(bullets.every(b => b.x >= 0 && b.x <= W && (b.y < 0 ? b.angle === Math.PI/2 : b.y > H && b.angle === -Math.PI/2)));
        assert(bullets.some(b => b.type === 'spark') && bullets.some(b => b.type === 'orb'));
      } else if (kind === 'ring' || kind === 'lotus') {
        const fromTop = plan.side === 'top';
        assert(fromTop || plan.side === 'bottom');
        assert.equal(bullets.length, kind === 'ring' ? 48 : 68);
        assert(bullets.every(b => (fromTop ? b.y < 0 : b.y > H) && b.angle === (fromTop ? Math.PI/2 : -Math.PI/2)));
        assert(bullets.every(b => Math.abs(b.x - plan.openingX) >= plan.halfGap + OBJECT_HALF + HIT_R));
        assert(bullets.some(b => b.type === 'orb') && bullets.some(b => b.type === 'spark'));
        assert(Math.abs(hx - plan.openingX) < pace.warn * HEART_SPEED, 'opening reachable before either bloom enters');
      } else if (plan.side === 'top') {
        assert(bullets.every(b => ['orb','spark'].includes(b.type) && b.y < 0 && Math.sin(b.angle) > 0));
        if (kind === 'diagonal') assert(Math.abs(plan.slope) > 0 && delays.at(-1) === .48);
        else assert(bullets.every(b => b.angle === Math.PI / 2));
        const tracks = new Set(bullets.map(b => Math.round(2 * ((b.x - plan.slope * (b.y - H / 2)) / W * RAIN_LANES - .5)) / 2));
        assert.equal([...tracks].filter(Number.isInteger).length, RAIN_LANES - 3);
        assert(tracks.size >= 2 * (RAIN_LANES - 3) - 2, 'beads also fill the half lanes outside the opening');
        const laneW = W / RAIN_LANES, slope = plan.slope ?? 0;
        const project = (x, y) => x - slope * (y - H / 2);
        const margin = (OBJECT_HALF + HIT_R) * (1 + Math.abs(slope));
        const gapLeft = (plan.gap - 1) * laneW, gapRight = (plan.gap + 2) * laneW;
        assert(bullets.every(b => {
          const laneX = project(b.x, b.y);
          assert(Math.abs(Math.cos(b.angle) / Math.sin(b.angle) - slope) < 1e-10);
          return laneX + margin <= gapLeft || laneX - margin >= gapRight;
        }));
        const heartLane = project(hx, hy);
        const reach = Math.max(0, gapLeft - heartLane, heartLane - gapRight) / HEART_SPEED;
        const arrival = Math.min(...bullets.map(b => pace.warn + (b.delay ?? 0)
          + Math.max(0, Math.abs(hy - b.y) - OBJECT_HALF) / (Math.abs(Math.sin(b.angle)) * b.speed)));
        assert(reach <= arrival, `${table.id}/${kind} unreachable`);
      } else {
        assert.equal(plan.side, 'point');
        const distance = Math.hypot(hx - plan.x, hy - plan.y);
        assert(distance >= 200, `${table.id}/${kind} fired point-blank`);
        const rows = new Set(delays);
        assert.equal(rows.size, kind === 'fountain' ? 3 : 2);
        assert(bullets.every(b => b.type === ([...rows].indexOf(b.delay) % 2 ? 'spark' : 'orb')));
        // どの段にも同じ角度の抜け道があり、予告中にそこへ移れる（盤外へ避ける必要もない）。
        const offsets = bullets.map(b => b.angle - plan.angle);
        assert(Math.min(...offsets) < -.6 && Math.max(...offsets) > .6);
        assert(plan.y < 0 || plan.y > H);
        assert(Math.abs(Math.sin(plan.angle)) > Math.abs(Math.cos(plan.angle)), 'fan opening must run up or down');
        const nearest = Math.min(...offsets.map(Math.abs));
        assert(nearest >= .26 && 2 * (distance * Math.sin(nearest) - OBJECT_HALF - HIT_R) >= 60);
        const reachable = Array.from({ length: 41 }, (_, i) => i * 4 - 80).some(radial => {
          const x = plan.x + (distance + radial) * Math.cos(plan.angle);
          const y = plan.y + (distance + radial) * Math.sin(plan.angle);
          return x >= 16 && x <= W - 16 && y >= 16 && y <= H - 16 && Math.hypot(hx - x, hy - y) < pace.warn * HEART_SPEED;
        });
        assert(reachable, `${table.id}/${kind} opening is out of reach`);
      }
    }
  }
}
assert.equal(SWEEP_LANES, 9);
// 章のない練習は等速。章別は前半に加速し、従来と同じ時刻に中央を通る。
assert.equal(flightStep({}, .05), .05);
function checkMotion(kind, speed, distance) {
  const split = {}, once = {}, crossing = {};
  for (const body of [split, once, crossing]) launchMotion(body, speed, distance);
  const center = distance / speed, peak = Math.min(speed * 1.38, 285);
  flightStep(split, 0);
  near(split.currentSpeed, 2 * speed - peak, kind + ': launch speed');
  const first = speed * flightStep(split, center / 2);
  near(split.currentSpeed, speed, kind + ': halfway through acceleration');
  const second = speed * flightStep(split, center / 2);
  near(split.currentSpeed, peak, kind + ': peak speed at center');
  assert(0 < first && first < second && second < peak * center / 2, kind + ': accelerates before center');
  near(first + second, distance, kind + ': center on time');
  near(speed * flightStep(split, .25) / .25, peak, kind + ': cruising speed');
  // フレーム境界と加速終了が一致しない場合も、進んだ距離は変わらない。
  const expected = distance + peak * .25;
  near(speed * flightStep(once, center + .25), expected, kind + ': single step');
  const elapsed = [center - .012, .031, .231].reduce((sum, dt) => sum + flightStep(crossing, dt), 0);
  near(speed * elapsed, expected, kind + ': frame crossing peak speed');
}

function checkLaser(shot, plan, height, warn, interval) {
  const { kind, chapter } = plan;
  const { grow, hold, drain, x, w, h } = shot;
  assert.equal(h, height, kind + ': reaches the bottom');
  assert(grow >= .30 && grow <= .48, kind + ': travel time');
  near(hold, .29 + .035 * chapter, kind + ': hold');
  near(drain, .25, kind + ': tail travel');
  const end = grow + hold + drain;
  assert(warn + shot.delay + end < interval, kind + ': exits before the next warning');
  const box = { beam: shot, x: x - w / 2, w };
  for (const [age, tail, tip] of [[-.01, 0, 0], [0, 0, 0], [grow / 4, 0, .25], [grow / 2, 0, .5],
    [grow, 0, 1], [grow + hold, 0, 1], [end - drain / 2, .5, 1], [end, 1, 1], [end + .01, 1, 1]]) {
    const offset = placeLaser(box, age);
    near(box.y, h * tail, kind + ': tail at ' + age);
    near(box.y + box.h, h * tip, kind + ': tip at ' + age);
    near(offset, h * (tip + tail - 1), kind + ': painted position at ' + age);
    if (tip === tail) continue;
    assert(heartTouchesBullet(box, x, h * tip + HIT_R - .01, HIT_R), kind + ': visible tip hits');
    assert(!heartTouchesBullet(box, x, h * tip + HIT_R + .01, HIT_R), kind + ': safe ahead');
    assert(heartTouchesBullet(box, x, h * tail - HIT_R + .01, HIT_R), kind + ': visible tail hits');
    assert(!heartTouchesBullet(box, x, h * tail - HIT_R - .01, HIT_R), kind + ': safe behind');
  }
}

// 二拍の途中でK22に入り、後発の直前・直後に切れても全ての点が中央で揃う。
function checkBloom(plan, shots, distance, height) {
  const slow = SKILL_TUNING.afterglowSpeed, delay = shots.at(-1).delay;
  const slowCenter = distance / shots[0].speed / slow;
  for (const [start, end] of [[0, 0], [delay * .25, delay * .75], [delay * .25, delay + .03], [0, slowCenter]]) {
    const wave = { due: 1, radius: plan.radius, shots: groupWaveShots(shots.map(b => ({ ...b }))) };
    const layers = [wave.shots[0], wave.shots.at(-1)];
    const center = distance / layers[0].speed + (end - start) * (1 - slow);
    let previous = -.01;
    for (const [time, factor] of [[start, 1], [end, slow], [center, 1]]) {
      if (time <= previous) continue;
      if (previous < delay) syncBloom(wave, wave.due + time, time - previous, factor);
      for (const b of layers) {
        if (time < b.delay) continue;
        if (previous < b.delay) launchMotion(b.flight, b.speed, distance + (b.backstep || 0));
        advanceFlight(b.flight, (time - Math.max(previous, b.delay)) * factor);
      }
      previous = time;
    }
    for (const [i, b] of wave.shots.entries()) {
      if (!b.delay) assert.equal(b.y, shots[i].y);
      near(b.x + b.flight.x, shots[i].x, plan.kind + ': mirrored x');
      near(b.y + b.flight.y, shots[i].y + Math.sin(b.angle) * distance, plan.kind + ': outline at center');
      const half = b.type === 'orb' ? 8 : 11;
      const body = { ...b, w: half * 2, h: half * 2 };
      placeBullet(body, b.x + b.flight.x - half, b.y + b.flight.y - half, height);
      near(body.x + half, shots[i].x, plan.kind + ': K22 figure x');
      near(body.y + half, shots[i].y + Math.sin(b.angle) * distance, plan.kind + ': K22 figure y');
    }
  }
}

// 層自体の直進と個々の弾の曲線運動を分けて検査する。
const panelShapes = new Set();
for (const kind of chapterWaves) {
  const plan = planWave(kind, { width: W, height: H, hx: W/2, hy: H/2, random: () => .3 });
  const shots = groupWaveShots(waveBullets(plan, { width: W, height: H, speed: 220 }));
  assert(shots.every(b => b.drift == null && b.orbit == null && b.cells == null && b.wing == null), kind);
  if (plan.line === 'light-bar') {
    const ranks = shots.map(b => [b.x < plan.openingX, b.y < 0, b.delay, Math.round(b.w), b.h]);
    panelShapes.add(JSON.stringify(ranks));
    assert(shots.every(b => !b.flight));
  }
  if (kind === 'ring' || kind === 'lotus') {
    const layers = new Set(shots.map(b => b.flight));
    assert.equal(layers.size, 2, 'outer and inner outlines enter on separate beats');
    for (const f of layers) {
      const group = shots.filter(b => b.flight === f);
      const single = {};
      for (const body of [single, f]) launchMotion(body, group[0].speed, H / 2 + plan.radius + 18);
      let distanceTime = 0;
      for (const dt of [.25, SKILL_TUNING.afterglowSpeed * .5, 1]) {
        advanceFlight(f, dt); distanceTime += flightStep(single, dt);
        assert(Math.abs(f.x) < 1e-8 && Math.abs(f.y - f.vy * distanceTime) < 1e-8);
        for (let i = 0; i < group.length/2; i++) {
          const a = group[i], b = group[i+group.length/2];
          assert(Math.abs(a.x+b.x+2*f.x-2*plan.openingX) < 1e-7 && Math.abs(a.y-b.y) < 1e-7);
          assert(b.x+f.x-plan.openingX >= plan.halfGap + HIT_R + OBJECT_HALF);
        }
      }
    }
  }
  const [left, right] = crystalPair(plan, W, H, 150);
  if (plan.side === 'point') {
    assert.equal(left.x, plan.x); assert.equal(right.y, plan.y);
    assert(Math.abs((left.angle + right.angle)/2 - plan.angle) < 1e-10);
  } else {
    const atMidline = b => b.x + (H/2 - b.y)*Math.cos(b.angle)/Math.sin(b.angle);
    const opening = plan.openingX ?? (plan.gap+.5)*W/RAIN_LANES;
    assert(Math.abs(atMidline(left) + atMidline(right) - 2*opening) < 1e-8);
    assert(atMidline(right)-opening > (plan.halfGap ?? 0) + CRYSTAL_HALF + HIT_R);
  }
}
assert.equal(panelShapes.size, 10, 'each panel formation has its own geometry and firing rhythm');
// 斜めの列の端では、上下でなく左右から盤に入る。両方の傾きで実際の入口に印がある。
for (const roll of [.1, .9]) {
  const width = 547, height = 594;
  const plan = planWave('diagonal', { width, height, hx: width / 2, hy: height / 2, random: () => roll });
  const shots = waveBullets(plan, { width, height, speed: 242 });
  const points = waveEmitters({ ...plan, shots }, width, height);
  const edge = plan.slope > 0 ? 0 : width;
  const entries = shots.filter(b => edge === 0 ? b.x < 0 : b.x > width)
    .map(b => b.y + (edge - b.x) * Math.tan(b.angle)).filter(y => y > 0 && y < height);
  assert(entries.length > 0);
  for (const y of entries) {
    assert(points.some(p => Math.abs(p.x - edge) <= 7 && Math.abs(p.y - y) < .01), 'side entry has a warning');
  }
}
// 実際の曲線上で、縁から入る前と盤内を通る全区間を検査する。
// 強い体調補正でも半径 5.34px の芯が、通路内で左右30pxずつ動けること。
function checkPath(plan, shots, width, height) {
  if (plan.line === 'laser') return; // 光柱は checkLaser が通過中の両端を確認する。
  const label = plan.kind + ' ' + width;
  const up = plan.side === 'bottom';
  let travel = 0;
  for (const shot of shots) {
    const w = shot.w ?? (shot.type === 'orb' ? 16 : 22);
    const h = shot.h ?? w;
    const body = { x: shot.x - w / 2, y: shot.y - h / 2, w, h, path: shot.path };
    const at = y => {
      const x = shot.x + (y - shot.y) * Math.cos(shot.angle) / Math.sin(shot.angle);
      placeBullet(body, x - w / 2, y - h / 2, height);
      travel = Math.max(travel, Math.hypot(body.x + w / 2 - x, body.y + h / 2 - y));
    };
    at(shot.y);
    assert(up ? body.y >= height : body.y + h <= 0, label + ': enters from outside');
    for (let i = 0; i <= 80; i++) {
      at(height * (up ? 1 - i / 80 : i / 80));
      const y = body.y + h / 2;
      if (plan.side === 'point' && y - plan.y < 200) continue;
      const axis = plan.openingX ?? plan.x ?? ((plan.gap + .5) * width / RAIN_LANES + plan.slope * (y - height / 2));
      const margin = Math.abs(body.x + w / 2 - axis) - w / 2 - 5.34;
      assert(margin >= 30, label + ': blocked at ' + y + ' margin ' + margin);
      if (plan.openingX != null) assert(margin >= plan.halfGap - 1, label + ': crossed the opening');
    }
  }
  assert(travel > 12, plan.kind + ': the figure changes in flight');
}

// #5302: 縦の盤の両端から、実戦と同じ左右の振り幅で抽選する。
for (const [width, height] of [[510, 637], [547, 594], [721, 451]]) {
  for (const table of STEAM_TABLES.slice(1)) for (const eased of [false, true]) {
    const pace = steamPace(table, eased);
    for (const kind of Object.keys(table.waves)) for (const roll of [.01, .99]) {
      const heartX = roll < .5 ? width - 16 : 16;
      const hx = heartX + Math.sign(roll - .5) * Math.min(width * (table.rank === 1 ? .10 : .14), 84);
      const plan = planWave(kind, { width, height, hx, hy: height / 2, random: () => roll });
      const { speed, warn } = waveTiming(table, pace, kind);
      const shots = groupWaveShots(waveBullets(plan, { width, height, speed }));
      checkPath(plan, shots, width, height);
      const distance = height / 2 + (plan.radius ? plan.radius + (plan.constellation ? 16 : 18) : 20);
      for (const b of shots) {
        if (b.type === 'laser') checkLaser(b, plan, height, warn, pace.waveEvery);
        else checkMotion(kind, b.speed, b.type === 'light-bar' ? (height + b.h) / 2 : distance);
      }
      checkMotion('crystal', 150 * pace.speedScale, height / 2 + 20);
      assert(new Set(shots.map(b => b.delay)).size >= 2, kind + ': has a second beat');
      if (plan.openingX != null) {
        assert(Math.abs(heartX - plan.openingX) < warn * HEART_SPEED, kind + ': reachable with the live cue offset');
      }
      if (plan.line) {
        assert(shots.length <= 12);
        if (plan.line === 'light-bar') assert(shots.every(b => b.w <= 28), 'no long slabs');
        for (const a of shots) {
          assert(shots.some(b => b !== a && b.delay === a.delay && b.w === a.w && b.h === a.h
            && Math.abs(b.x + a.x - 2 * plan.openingX) < 1e-8), kind + ': aligned on both sides');
        }
        for (const sign of [-1, 1]) assert(shots.some(b => Math.sign(b.x - plan.openingX) === sign));
        for (const b of shots.filter(b => b.type === 'laser')) {
          assert(b.x - b.w / 2 >= -1e-8 && b.x + b.w / 2 <= width + 1e-8);
          assert(b.y - b.h / 2 >= -1e-8 && b.y + b.h / 2 <= height + 1e-8);
        }
      } else if (plan.radius) {
        // 先発・後発の中心が中央で揃うこと。各色、進行方向ごとに一枚で動かす。
        const layers = new Set(shots.map(b => b.flight));
        assert(!layers.has(undefined) && layers.size === 2);
        const rim = shots.find(b => b.type === 'orb'), star = shots.find(b => b.type === 'spark');
        assert(star.speed > rim.speed && star.delay > rim.delay);
        assert(Math.abs(distance / rim.speed - distance / star.speed - star.delay) < 1e-8);
        checkBloom(plan, shots, distance, height);
        assert(shots.every(b => b.x >= 10 && b.x <= width - 10));
      } else if (plan.slope != null) {
        // 各珠の発射時刻をずらして層が細切れになるのを防ぐ。
        assert(shots.every(b => b.flight));
        assert(new Set(shots.map(b => b.flight)).size <= 3);
      }
    }
  }
}
console.log('[steam patterns] PASS: chapter difficulty, tutorial pace, fixed difficulty budgets, non-repeating waves, acceleration, K22 synchronization, laser reach, mirrored ranks, curved paths and reachable safe gaps');
