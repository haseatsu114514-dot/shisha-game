// 雑念弾幕: 舞台の難度、種類を使い切る抽選、予告を見てから避けられる通り道。
// 実行: node remake/test/steam_patterns.mjs
import assert from 'node:assert/strict';
import { isLineWave } from '../js/craft/steam-lines.js';
import { groupWaveShots, advanceFlight } from '../js/craft/steam-flights.js';
import { updateTideWing } from '../js/craft/steam-tides.js';
import { STEAM_STAGES, STEAM_TABLES, steamStageOf, steamTableFor, steamPace, waveTiming, createWaveSequence, aimedEntry, planWave, waveBullets, crystalPair, waveDriftOffset, SWEEP_LANES, RAIN_LANES }
  from '../js/craft/steam-patterns.js';

const W = 784, H = 414, HEART_SPEED = 290, HIT_R = 4, CRYSTAL_HALF = 10, OBJECT_HALF = 11;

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

// 各章の既存3種は2種が縦、1種が横。追加の光線と波頭も縦の通り道を空ける。狙い撃ちも上下が各2/6を占める。
for (const table of STEAM_TABLES.slice(1)) {
  const plans = Object.keys(table.waves).map(kind => planWave(kind, { width: W, height: H, hx: W/2, hy: H/2, random: () => .5 }));
  assert.equal(plans.filter(p => !p.line && !p.constellation && ['top','bottom','vertical','point'].includes(p.side)).length, 2);
  assert.deepEqual(plans.filter(p => p.line).map(p => p.line).sort(), ['laser','laser','tide','tide']);
  assert.equal(plans.filter(p => p.constellation).length, 3);
}
for (const chapterWave of [false, true]) {
  const counts = { top: 0, bottom: 0, left: 0, right: 0 };
  for (let i = 0; i < 12; i++) {
    const { x, y, angle } = aimedEntry(W, H, W/2, H/2, chapterWave, () => (i + .5) / 12);
    const side = y < 0 ? 'top' : y > H ? 'bottom' : x < 0 ? 'left' : 'right';
    counts[side]++;
    if (chapterWave && (side === 'top' || side === 'bottom')) assert(Math.abs(Math.sin(angle)) > 2 * Math.abs(Math.cos(angle)));
  }
  assert.deepEqual(counts, chapterWave ? { top: 4, bottom: 4, left: 2, right: 2 } : { top: 3, bottom: 3, left: 3, right: 3 });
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
    assert.notDeepEqual(shots[0], shots[1], kind + ': variation must change the firing order or crest even at the same opening');
  }
}
for (const kind of ['fallingStars', 'passingStars']) {
  const plan = planWave(kind, { width: W, height: H, hx: W/2, hy: H/2 });
  const shots = waveBullets(plan, { width: W, height: H, speed: 190 });
  assert.equal(shots.length, 6);
  assert(shots.every(b => Math.abs(b.x - plan.openingX) > plan.halfGap + OBJECT_HALF + HIT_R));
  assert.equal(shots.filter(b => b.y > H).length, kind === 'passingStars' ? 3 : 0);
  assert.deepEqual(shots.map(b => b.delay), [0,0,.14,.14,.28,.28]);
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
    const half = halfHeight(b) + Math.abs(b.drift ?? 0);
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
            assert.equal(b.type, 'tide');
            assert(Math.abs(Math.sin(b.angle)) === 1 && b.cells.length > 3);
            assert(b.cells.every(c => c.y >= 0 && c.y + c.h <= b.h + 1e-6));
          }
        }
        continue;
      }
      if (typeof plan.side === 'number' || plan.side === 'both') {
        assert(plan.gap >= 2 && plan.gap <= 6);
        const lefts = bullets.filter(b => b.angle === 0), rights = bullets.filter(b => b.angle === Math.PI);
        // 挟み撃ちは左右とも空く帯（重なり）に居れば両方を避けられる。
        const safe = laneSafeInterval(bullets, H);
        assert(safe && safe[1] - safe[0] >= 60, `${table.id}/${kind}: safe band too narrow ${JSON.stringify(safe)}`);
        if (plan.side === 'both') {
          assert.equal(Math.abs(plan.gap - plan.otherGap), 1);
          assert(lefts.length && rights.length);
          const secondDelay = kind === 'pincer' ? .42 : .28;
          assert.equal(lefts[0].delay, plan.leftFirst ? 0 : secondDelay);
          assert.equal(rights[0].delay, plan.leftFirst ? secondDelay : 0);
        }
        if (kind === 'ribbon') {
          assert.equal(plan.kind, 'ribbon');
          assert(bullets.some(b => b.drift > 0) && bullets.some(b => b.drift < 0));
          for (const b of bullets) {
            assert.notEqual(waveDriftOffset(b.drift, .35), 0);
            assert(waveDriftOffset(b.drift, .35) * waveDriftOffset(b.drift, 1.4) < 0);
          }
        }
        const reach = Math.max(0, safe[0] - hy, hy - safe[1]) / HEART_SPEED;
        const wallSpeed = bullets[0].speed;
        const arrival = pace.warn + Math.max(0, Math.min(hx + 20, W + 20 - hx) - OBJECT_HALF) / wallSpeed;
        assert(reach <= arrival, `${table.id}/${kind}${eased ? '/eased' : ''}: needs ${reach.toFixed(2)}s, wall in ${arrival.toFixed(2)}s`);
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
      } else if (plan.side === 'top' || plan.side === 'vertical') {
        if (plan.side === 'top') assert(bullets.every(b => ['orb','spark'].includes(b.type) && b.angle === Math.PI / 2));
        else {
          assert(bullets.some(b => b.y < 0) && bullets.some(b => b.y > H), 'diagonal sends an opposing volley');
          assert(Math.abs(plan.slope) > 0 && delays.at(-1) === .46);
        }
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
// The two flower heads must remain mirrors at every phase, including after a slowdown.
for (const kind of ['ring', 'lotus']) {
  const plan = planWave(kind, { width: 570, height: 570, hx: 248, hy: 260, random: () => .25 });
  const shots = groupWaveShots(waveBullets(plan, { width: 570, height: 570, speed: 230 }));
  const layers = new Set(shots.map(b => b.flight));
  assert.equal(layers.size, 4);
  for (const f of layers) { assert(f.turn); f.age = 0; }
  const center = b => {
    const f = b.flight, dx = b.x - f.originX, dy = b.y - f.originY;
    return [f.x + dx*f.cos - dy*f.sin, f.y + dx*f.sin + dy*f.cos];
  };
  for (let frame=0; frame<300; frame++) {
    for (const f of layers) advanceFlight(f, (frame < 100 ? .65 : 1) / 60);
    for (let i=0; i<shots.length/2; i++) {
      const [left, y] = center(shots[i]), [right, otherY] = center(shots[i+shots.length/2]);
      assert(Math.abs(left + right - 2*plan.openingX) < 1e-7 && Math.abs(y-otherY) < 1e-7);
      assert(right - plan.openingX >= plan.halfGap + HIT_R + OBJECT_HALF);
    }
  }
}
for (const kind of chapterWaves) {
  const plan = planWave(kind, { width: W, height: H, hx: W/2, hy: H/2, random: () => .3 });
  if (plan.line === 'tide') {
    const [a, b] = waveBullets(plan, {width: W, height: H, speed: 220});
    let earlyWidth, lastTip, broken = false;
    for (let i = 0; i <= 100; i++) {
      const age = a.wing.travelTime * i / 100;
      for (const shot of [a, b]) {
        updateTideWing(shot.wing, age);
        assert(!updateTideWing(shot.wing, age), 'same paint frame retains the collision shape');
        assert(shot.cells.every(c => c.x >= -1e-8 && c.x+c.w <= shot.w+1e-8 && c.y >= 0 && c.y+c.h <= shot.h+1e-8));
        const edgeX = shot.x - shot.w/2;
        assert(shot.cells.every(c => !c.h || edgeX+c.x+c.w <= plan.openingX-plan.halfGap+1e-8 || edgeX+c.x >= plan.openingX+plan.halfGap-1e-8));
      }
      const active = a.cells.filter(c => c.h > 0);
      const tip = a.w - active.reduce((deepest,c) => c.h > deepest.h ? c : deepest).x;
      if (i === 5) earlyWidth = active.reduce((sum,c) => sum+c.w,0);
      if (i === 45) assert(active.reduce((sum,c) => sum+c.w,0) > 1.35*earlyWidth, 'crest unfolds as it enters');
      if (i === 22) lastTip = tip;
      if (i === 65) assert(Math.abs(lastTip-tip) > a.w*.12, 'crest travels across its own wing');
      if (i >= 80 && active.length < a.cells.length) broken = true;
    }
    assert(broken, 'foam separates with passable gaps before leaving the board');
  }
  const [left, right] = crystalPair(plan, W, H, 150);
  if (plan.side === 'point') {
    assert.equal(left.x, plan.x); assert.equal(right.y, plan.y);
    assert(Math.abs((left.angle + right.angle)/2 - plan.angle) < 1e-10);
  } else if (typeof plan.side === 'number' || plan.side === 'both') {
    assert.equal(left.angle, right.angle); assert.equal(left.x, right.x);
    assert(Math.abs((left.y + right.y)/2 - (plan.gap+.5)*H/SWEEP_LANES) < 1e-8);
  } else {
    const atMidline = b => b.x + (H/2 - b.y)*Math.cos(b.angle)/Math.sin(b.angle);
    const opening = plan.openingX ?? (plan.gap+.5)*W/RAIN_LANES;
    assert(Math.abs(atMidline(left) + atMidline(right) - 2*opening) < 1e-8);
    assert(atMidline(right)-opening > (plan.halfGap ?? 0) + CRYSTAL_HALF + HIT_R);
  }
}
console.log('[steam patterns] PASS: chapter difficulty, tutorial pace, fixed difficulty budgets, non-repeating waves, curved and staggered shots, reachable safe gaps');
