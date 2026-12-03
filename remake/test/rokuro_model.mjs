// ろくろ（陶芸のミニゲーム・remake/previews/rokuro/model.mjs）の仕組み: 5工程の進み方、失敗（崩れ・底抜け・ねじれ）、
// 評価と、焼き上がるハガルの性能（形の表と評価の上乗せ）、本編が受け取る結果の検査。
// node remake/test/rokuro_model.mjs
import { workshopOpen, fireRokuro, collectRokuro } from '../js/core/rokuro.js';
import assert from 'node:assert/strict';
import {
  STEPS, SPEED_BANDS, CENTER, OPEN, PULL, SHAPES, SHAPE_IDS, GRADE_BONUS, WARP_LINE,
  createThrow, step, throwResult, hagalSpec, readRokuroResult, gradeFor, nearestShape, pilotInput, totalScore, pullAccuracy,
} from '../previews/rokuro/model.mjs';

const DT = 1 / 60;
const run = (s, seconds, input) => {
  const events = [];
  for (let t = 0; t < seconds && !s.done; t += DT) events.push(...step(s, DT, typeof input === 'function' ? input(s) : input));
  return events;
};
const types = events => events.map(e => e.type);
/** 自動操縦で、指定の工程が始まるところまで進める */
const advanceTo = (name, shape = 'wan') => {
  const s = createThrow(), memory = {};
  for (let i = 0; i < 60 * 60 && s.step !== name; i++) step(s, DT, pilotInput(s, shape, memory));
  assert.equal(s.step, name, `${name} まで進めない`);
  return s;
};
const mid = name => (SPEED_BANDS[name][0] + SPEED_BANDS[name][1]) / 2;

// 1. 上手な人の入力なら、どの形も最後まで挽けて S
for (const shape of SHAPE_IDS) {
  const s = createThrow(), memory = {};
  const events = run(s, 60, state => pilotInput(state, shape, memory));
  assert(s.done, `${shape}: 最後まで挽けない`);
  assert.deepEqual(types(events).filter(t => t === 'stepDone').length, STEPS.length, '5工程すべてが終わる');
  assert(s.time < 25, `${shape}: 上手なら25秒以内（${s.time.toFixed(1)}秒）`);
  const result = throwResult(s);
  assert.equal(result.type, 'rokuro-result');
  assert.equal(result.shape, shape);
  assert.equal(result.grade, 'S', `${shape}: ${result.score}`);
  assert.equal(result.hagal.capacity, SHAPES[shape].capacity);
  assert.equal(result.hagal.widthFactor, Math.round((SHAPES[shape].widthFactor + GRADE_BONUS.S) * 100) / 100);
  assert.equal(result.hagal.glaze, 'thermo');
  assert.equal(result.hagal.insightBonus, 1);
  assert.equal(result.warped, false);
  assert.deepEqual(result.hagal.art, { cool: `bowl_empty_rokuro_${shape}.png`, hot: `bowl_empty_rokuro_${shape}_hot.png` });
}

// 2. 芯出し: 押しっぱなしだと土が逃げる（崩れ）。評価が下がり、ぶれが戻る
{
  const s = createThrow();
  run(s, 0.5, { pedal: mid('center') });
  const events = run(s, 3, { pedal: mid('center'), press: true });
  assert(types(events).includes('collapse'), '押しすぎると崩れる');
  assert(s.collapses >= 1);
  assert(s.wobble > 0.5, '崩れると、ぶれが戻る');
  assert.equal(s.step, 'center');
}
// 回転が足りないと、なかなか芯が出ない（帯の中で押さえても）
{
  const fast = createThrow(), slow = createThrow();
  const hold = (pedal, memory = {}) => s => {
    memory.hold = s.pressure < 0.56 ? true : s.pressure > 0.68 ? false : memory.hold ?? true;
    return { pedal, press: memory.hold };
  };
  run(fast, 2.5, hold(mid('center')));
  run(slow, 2.5, hold(0.3));
  assert(slow.wobble > fast.wobble + 0.2, `回転が遅いと芯が出にくい（${slow.wobble.toFixed(2)} / ${fast.wobble.toFixed(2)}）`);
  assert(fast.wobble < 1 && CENTER.done > 0);
}

// 3. 工程の切り替わり: 押したままでは次の操作が始まらない（いったん離してから）
{
  const s = advanceTo('open');
  assert.equal(s.needRelease, true);
  run(s, 1, { pedal: mid('open'), press: true });
  assert.equal(s.depth, 0, '押しっぱなしのまま穴が沈まない');
  run(s, DT * 2, { pedal: mid('open'), press: false });
  run(s, 0.5, { pedal: mid('open'), press: true });
  assert(s.depth > 0, '離して押し直すと沈む');
}

// 4. 穴あけ: 浅いうちに離すと教えるだけ。金の線で離すと底ができる。沈めすぎると底が抜ける
{
  const s = advanceTo('open');
  run(s, DT * 2, { pedal: mid('open') });
  run(s, 1.3, { pedal: mid('open'), press: true });
  const shallow = run(s, DT * 2, { pedal: mid('open'), press: false });
  assert(types(shallow).includes('shallow'), '浅いと「もう少し深く」');
  assert.equal(s.step, 'open');
  run(s, 30, state => ({ pedal: mid('open'), press: state.depth < OPEN.ideal }));
  assert.equal(s.step, 'pull');
  assert(s.scores.open >= 90, `金の線で離すと高い評価（${s.scores.open}）`);
}
{
  const s = advanceTo('open');
  run(s, DT * 2, { pedal: mid('open') });
  const events = run(s, 20, { pedal: mid('open'), press: true });
  assert(types(events).includes('pierce'), '沈めすぎると底が抜ける');
  assert.equal(s.pierced, true);
  assert.equal(s.scores.open, 40);
  assert.equal(s.step, 'pull', '底はメグルがつなぎ、次へ進む');
}

// 5. 挽き上げ: 1回ずつ押し直す。途中で離すと出来が下がる。速すぎる回転でも下がる
{
  assert.equal(pullAccuracy(0.02), 1);
  assert(pullAccuracy(PULL.tolerance) > 0.5 && pullAccuracy(PULL.tolerance) < 0.6);
  const s = advanceTo('pull');
  run(s, DT * 2, { pedal: mid('pull') });
  // 短く触れただけなら、始めた挽き上げを取り消して回数を残す。
  run(s, 0.12, { pedal: mid('pull'), press: true, handY: 0.4 });
  const tap = run(s, DT, { pedal: mid('pull'), handY: 0.42 });
  assert.deepEqual(types(tap), ['pullTap']);
  assert.deepEqual(s.pulls, []);
  assert.equal(s.pull, null);
  assert.equal(s.guide, 0);
  // 1回目: 金の輪と同じ速さでなぞる
  let t = 0;
  run(s, PULL.duration + 0.1, () => { t += DT; return { pedal: mid('pull'), press: true, handY: Math.min(1, t / PULL.duration) }; });
  assert.equal(s.pulls.length, 1);
  assert(s.pulls[0] >= 0.9, `金の輪どおりなら高い（${s.pulls[0]}）`);
  // 押したままでは2回目が始まらない
  run(s, 0.5, { pedal: mid('pull'), press: true, handY: 0 });
  assert.equal(s.pull, null, '押したままでは次の1回が始まらない');
  // 2回目: 途中で離す
  run(s, DT * 2, { pedal: mid('pull') });
  const early = [...run(s, 0.6, { pedal: mid('pull'), press: true, handY: 0.3 }), ...run(s, DT, { pedal: mid('pull') })];
  const short = early.find(e => e.type === 'pullDone');
  assert(short?.short, '途中で離すと短い挽き上げ');
  assert(short.accuracy < 0.5);
  // 3回目: 回転が速すぎる
  run(s, DT * 2, { pedal: 0.95 });
  t = 0;
  const fast = run(s, PULL.duration + 0.1, () => { t += DT; return { pedal: 0.95, press: true, handY: Math.min(1, t / PULL.duration) }; });
  const done = fast.find(e => e.type === 'pullDone');
  assert(done?.offSpeed, '速すぎる回転を教える');
  assert(done.accuracy <= 0.8);
  assert.equal(s.step, 'shape');
  assert(s.scores.pull < 80);
}

// 短い入力でも、上へ動かした途中で離せば1回として採点する。
{
  const s = advanceTo('pull');
  const pedal = mid('pull');
  run(s, DT * 2, { pedal });
  run(s, 0.08, { pedal, press: true, handY: 0.2 });
  run(s, 0.08, { pedal, press: true, handY: 0.34 });
  const [result] = run(s, DT, { pedal, handY: 0.34 });
  assert.equal(result.type, 'pullDone');
  assert.equal(result.short, true);
  assert.equal(s.pulls.length, 1);
}

// 6. 形: 動かさずに離すと決まらない。左右に動かして離すと、近い形に決まる
{
  assert.equal(nearestShape(-1), 'tsutsu');
  assert.equal(nearestShape(0.2), 'wan');
  assert.equal(nearestShape(0.5), 'hira');
  const s = advanceTo('shape');
  run(s, DT * 2, { pedal: mid('shape') });
  run(s, 0.2, { pedal: mid('shape'), press: true, handX: 0.1 });
  const tap = run(s, DT, { pedal: mid('shape'), press: false, handX: 0.1 });
  assert(types(tap).includes('shapeHint'), '軽く触れただけでは決まらない');
  assert.equal(s.step, 'shape');
  run(s, 0.6, { pedal: mid('shape'), press: true, handX: 0 });
  run(s, 0.4, { pedal: mid('shape'), press: true, handX: -0.44 });
  run(s, DT, { pedal: mid('shape'), press: false });
  assert.equal(s.shape, 'tsutsu');
  assert.equal(s.step, 'cut');
}

// 7. 糸切り: 回ったまま切ると、底がねじれる
{
  const s = advanceTo('cut', 'hira');
  run(s, DT * 2, { pedal: 0.6 });
  run(s, 1, { pedal: 0.6 });
  const events = run(s, DT, { pedal: 0.6, press: true });
  assert(types(events).includes('cut') && types(events).includes('done'));
  assert.equal(s.twisted, true);
  assert.equal(s.scores.cut, 50);
  const r = throwResult(s);
  assert.equal(r.twisted, true);
  assert.equal(r.shape, 'hira');
}

// 8. 評価と性能の表
assert.deepEqual([95, 90, 89, 75, 74, 55, 54, 0].map(gradeFor), ['S', 'S', 'A', 'A', 'B', 'B', 'C', 'C']);
assert.equal(totalScore({ center: 100, open: 100, pull: 100, shape: 100, cut: 100 }), 100);
assert.equal(totalScore({}), 0);
assert.deepEqual(Object.fromEntries(SHAPE_IDS.map(id => [id, [SHAPES[id].capacity, SHAPES[id].widthFactor]])),
  { tsutsu: [18, 0.96], wan: [15, 1.04], hira: [13, 1.1] }, '筒は多く詰めて狭い、平は少なく広い');
assert.equal(hagalSpec({ shape: 'wan', grade: 'C' }).widthFactor, 1.04);
assert.equal(hagalSpec({ shape: 'wan', grade: 'B' }).widthFactor, 1.06);
assert.equal(hagalSpec({ shape: 'hira', grade: 'S', warped: true }).warped, true);
assert.equal(hagalSpec({ shape: 'round', grade: 'S' }), null);
assert.equal(hagalSpec(null), null);
assert(WARP_LINE > 0 && WARP_LINE < 1);

// 9. 本編が受け取る結果の検査: 形・評価・版が合わないものは記録しない。性能は送られた値を使わず作り直す
{
  const s = createThrow(), memory = {};
  run(s, 60, state => pilotInput(state, 'tsutsu', memory));
  const sent = throwResult(s);
  const read = readRokuroResult(structuredClone(sent));
  assert.deepEqual(read.hagal, sent.hagal);
  assert.equal(readRokuroResult({ ...sent, hagal: { capacity: 99, widthFactor: 3 } }).hagal.capacity, 18, '送られた性能を信じない');
  for (const bad of [null, [], 'x', { ...sent, type: 'dj-result' }, { ...sent, version: 2 }, { ...sent, shape: 'round' }, { ...sent, shape: '__proto__' }, { ...sent, grade: 'SS' },
    { ...sent, score: 120 }, { ...sent, score: 40 }, { ...sent, evenness: 2 }, { ...sent, evenness: 'a' }]) {
    assert.equal(readRokuroResult(bad), null, `受け取らない: ${JSON.stringify(bad)?.slice(0, 80)}`);
  }
  assert.equal(readRokuroResult({ ...sent, evenness: 0.4 }).warped, true, '均一さが低いと「ゆがみ」');
  assert.equal(throwResult(createThrow()), null, '挽き終わる前は結果が無い');
}

// 保存に工房の項目がない状態から、章をまたいで引き取り、同じ形の一番よい器を残す。
{
  const s = { chapter: 3, day: 40, slot: 0, flags: {}, owned: [], equip: {} };
  assert(workshopOpen(s));
  const piece = grade => ({ shape: 'wan', grade, warped: grade === 'B' });
  assert(fireRokuro(s, piece('B')));
  assert(!fireRokuro(s, piece('S')) && !collectRokuro(s, true));
  s.chapter = 5; s.day++;
  assert(workshopOpen(s) && collectRokuro(s, false));
  assert.equal(s.equip.bowl, undefined);
  assert(!workshopOpen(s) && !fireRokuro(s, piece('A')) && !collectRokuro(s, true));
  s.chapter = 3;
  for (const grade of ['S', 'C']) {
    assert(fireRokuro(s, piece(grade))); s.day++;
    assert(collectRokuro(s, true));
  }
  assert.deepEqual(s.flags._rokuro_pieces, { wan: { grade: 'S', warped: false } });
  assert.deepEqual(s.owned, ['rokuro_wan']);
  assert.equal(s.equip.bowl, 'rokuro_wan');
  assert.equal(s.flags._rokuro_plays, 3);
  s.slot = 1;
  assert(!workshopOpen(s) && !fireRokuro(s, piece('S')));
}

console.log('rokuro model ok');
