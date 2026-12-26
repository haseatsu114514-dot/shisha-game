// ろくろ（陶芸のミニゲーム・remake/previews/rokuro/model.mjs）の仕組み: 5工程の進み方、失敗（崩れ・底抜け・ねじれ）、
// 評価と、焼き上がるハガルの性能（形ごとの表。評価・段は記録だけ）、段（初級・中級・上級）の難しさとクリア、本編が受け取る結果の検査。
// node remake/test/rokuro_model.mjs
import { ROKURO_FAMILIES, rokuroArt, rokuroKey, rokuroShape, rokuroFamily, kilnPiece, workshopOpen, fireRokuro, collectRokuro, keepsOlderPiece } from '../js/core/rokuro.js';
import { EQUIP_WIDTH_FACTORS } from '../js/craft/temperature-model.js';
import assert from 'node:assert/strict';
import {
  STEPS, SPEED_BANDS, MAX_RPM, wallProgress, CENTER, OPEN, PULL, SHAPES, SHAPE_IDS, WARP_LINE, TIERS, TIER_PARAMS, rokuroCleared,
  createThrow, step, throwResult, hagalSpec, readRokuroResult, gradeFor, nearestShape, shapeMovedEnough, pilotInput, totalScore, pullAccuracy,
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
  assert.equal(result.hagal.widthFactor, SHAPES[shape].widthFactor, '評価で広さは変わらない');
  assert.equal(result.hagal.glaze, 'thermo');
  assert.equal(result.hagal.insightBonus, SHAPES[shape].insightBonus);
  assert.equal(result.tier, 'normal', '段を選ばなければ中級（試作の時の難しさ）');
  assert.equal(result.cleared, true);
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


// 回転と土の進みが一致する。停止したままでは芯出し・くぼみ・挽き上げ・コテは進まない。
{
  const s = createThrow();
  run(s, 4, { press: true });
  assert.deepEqual([s.angle, s.wobble, s.collapses], [0, 1, 0]);
  step(s, DT, { pedal: 1 });
  assert(Math.abs(s.angle - s.speed * MAX_RPM / 60 * Math.PI * 2 * DT) < 1e-8);
  for (const stage of ['open', 'pull', 'shape']) {
    const state = advanceTo(stage);
    run(state, 4, { pedal: 0 });
    const before = [state.depth, state.shapeX, wallProgress(state)];
    run(state, 3, () => ({ press: true, pedal: 0, handX: state.stepTime / 10, handY: 0.4 }));
    assert.deepEqual([state.depth, state.shapeX, wallProgress(state)], before, stage);
    assert.equal(state.step, stage);
  }
}

// 輪を待つだけでは土が上に伸びない。指を上げて止めると、その分だけ高さが変わる。
{
  const state = advanceTo('pull'), pedal = mid('pull');
  run(state, .6, { pedal });
  run(state, .4, { pedal, press: true, handY: .1 });
  assert.equal(wallProgress(state), 0);
  run(state, .25, { pedal, press: true, handY: .6 });
  assert.equal(wallProgress(state), .5);
  run(state, .25, { pedal, press: true, handY: .55 });
  assert.equal(wallProgress(state), .5);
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
  assert(pullAccuracy(0.1) > pullAccuracy(0.1, TIER_PARAMS.hard.pull), '上級は輪のずれに厳しい');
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
  assert.equal(short.issue, 'early');
  assert(short.accuracy < 0.5);
  // 3回目: 回転が速すぎる
  run(s, DT * 2, { pedal: 0.95 });
  t = 0;
  const fast = run(s, PULL.duration + 0.1, () => { t += DT; return { pedal: 0.95, press: true, handY: Math.min(1, t / PULL.duration) }; });
  const done = fast.find(e => e.type === 'pullDone');
  assert(done?.offSpeed, '速すぎる回転を教える');
  assert.equal(done.issue, 'fastWheel');
  assert(done.accuracy <= 0.8);
  assert.equal(s.step, 'shape');
  assert(s.scores.pull < 80);
}

// くぼみからすぐ触れ直せる。長押しのままでも勝手に壁が完成せず、離して挽き直せる。
{
  const s = advanceTo('pull'), pedal = mid('pull');
  assert(types(step(s, 0, { pedal, press: true, handY: 0 })).includes('pullStart'));
  const held = run(s, PULL.duration + .2, { pedal, press: true, handY: .02 });
  assert(types(held).includes('pullTap'));
  assert.equal(wallProgress(s), 0);
  step(s, 0, { pedal });
  assert(types(step(s, 0, { pedal, press: true, handY: 0 })).includes('pullStart'));
}

// 指と輪の上下のずれと、回転不足を区別して伝える。
for (const [issue, pedal, offset] of [
  ['lag', mid('pull'), () => -0.2],
  ['lead', mid('pull'), () => 0.2],
  ['trace', mid('pull'), t => t < 0.5 ? 0.2 : -0.2],
  ['slowWheel', 0.1, () => 0],
  [null, mid('pull'), () => 0],
]) {
  const s = advanceTo('pull');
  run(s, 1, { pedal });
  let t = 0;
  const events = run(s, PULL.duration + 0.1, () => {
    t += DT / PULL.duration;
    return { pedal, press: true, handY: t + offset(t) };
  });
  const done = events.find(e => e.type === 'pullDone');
  assert(done);
  assert.equal(done.issue, issue);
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
  assert.equal(shapeMovedEnough(s), false, '押しただけでは決定を促さない');
  const tap = run(s, DT, { pedal: mid('shape'), press: false, handX: 0.1 });
  assert(types(tap).includes('shapeHint'), '軽く触れただけでは決まらない');
  assert.equal(s.step, 'shape');
  run(s, 0.6, { pedal: mid('shape'), press: true, handX: 0 });
  run(s, 0.4, { pedal: mid('shape'), press: true, handX: -0.44 });
  assert.equal(shapeMovedEnough(s), true, '離して決められる');
  run(s, DT, { pedal: mid('shape'), press: false });
  assert.equal(s.shape, 'tsutsu');
  assert.equal(s.step, 'cut');
}

// 描画を挟まない短いスライドでも最後の位置で決まる。小さな指ぶれの往復では確定しない。
for (const [x, shape] of [[-.44, 'tsutsu'], [.47, 'hira']]) {
  const s = advanceTo('shape'), pedal = mid('shape');
  step(s, DT, { pedal });
  step(s, 0, { pedal, press: true, handX: 0 });
  for (let i = 0; i < 24; ++i) step(s, DT, { pedal, press: true, handX: i % 2 ? .025 : -.025 });
  assert(types(step(s, 0, { pedal, press: false, handX: 0 })).includes('shapeHint'));
  step(s, 0, { pedal, press: true, handX: 0 });
  step(s, 0, { pedal, press: false, handX: x });
  assert.equal(s.shape, shape);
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
  { tsutsu: [18, 0.92], wan: [15, 0.96], hira: [13, 1] }, '筒は多く詰めて狭い、平は少なく広い');
// 2026-12-02 オーナー「ガチ勢が使うってよりは市販ではない面白いスペック　ほぼコレクションアイテム」:
// どの形・どの評価でも、店で買えるファンネル（80beat・ナイトサイド・雲窯ファンネル）より適温の幅が狭い。代わりに形ごとのくせを持つ
const shopBest = Math.min(...['hagal_80beat', 'nightside_premier_hagal', 'kumogama_phunnel'].map(id => EQUIP_WIDTH_FACTORS.bowl[id]));
for (const shape of SHAPE_IDS) for (const grade of ['C', 'B', 'A', 'S']) for (const tier of TIERS) {
  const spec = hagalSpec({ shape, grade, tier });
  assert(spec.widthFactor < shopBest, `${shape} ${grade} ${tier}: 店のファンネルより狭い`);
  assert.equal(spec.widthFactor, SHAPES[shape].widthFactor, '評価・段は性能を変えない');
  assert.equal(spec.tier, tier);
  assert(spec.quirk && spec.quirkNote, `${shape}: くせがある`);
}
assert.equal(SHAPES.tsutsu.steamRate > 1 && SHAPES.tsutsu.coolingRate < 1, true, '筒は熱がこもる');
assert.equal(SHAPES.wan.insightBonus, 2, '椀は示温釉がいちばん読みやすい');
assert.equal(SHAPES.hira.pullRate > 1 && SHAPES.hira.coolingRate > 1, true, '平はひと口で熱が動き、すぐ冷める');
assert.equal(hagalSpec({ shape: 'wan', grade: 'C' }).tier, 'normal', '段の分からない器は中級');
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
  assert.equal(read.tier, 'normal');
  assert.deepEqual(read.clears, ['normal'], 'この結果自身のクリアも数える');
  assert.deepEqual(readRokuroResult({ ...sent, clears: ['easy', 'hard', 'nope'] }).clears, ['easy', 'normal', 'hard'], '知らない段は捨てる');
  assert.deepEqual(readRokuroResult({ ...sent, score: 40, grade: 'C', clears: 'hard' }).clears, [], 'C はクリアでない');
  for (const bad of [null, [], 'x', { ...sent, type: 'dj-result' }, { ...sent, version: 1 }, { ...sent, tier: undefined }, { ...sent, tier: 'expert' }, { ...sent, shape: 'round' }, { ...sent, shape: '__proto__' }, { ...sent, grade: 'SS' },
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
  assert.deepEqual(s.flags._rokuro_pieces, { wan: { grade: 'S', tier: 'normal', warped: false } });
  assert.deepEqual(s.owned, ['rokuro_wan']);
  assert.equal(s.equip.bowl, 'rokuro_wan');
  assert.equal(s.flags._rokuro_plays, 3);
  s.slot = 1;
  assert(!workshopOpen(s) && !fireRokuro(s, piece('S')));
}

// 10. 段: 初級は片手で進み、上級は中級より帯・線が細く輪が速い。どの段も評価B以上でクリア
{
  const { normal, hard } = TIER_PARAMS;
  const width = band => band[1] - band[0];
  assert(width(normal.center.band) > width(hard.center.band), '芯出しの金の帯');
  assert(width(normal.open.target) > width(hard.open.target), 'くぼみの金の帯');
  assert(normal.open.pierce > hard.open.pierce, '底の抜けやすさ');
  assert(normal.pull.duration > hard.pull.duration, '金の輪の速さ');
  assert.equal(normal.center, CENTER, '中級は試作の時の値');
  for (const tier of TIERS) for (const shape of SHAPE_IDS) {
    const s = createThrow(tier), memory = {};
    run(s, 60, state => pilotInput(state, shape, memory));
    const r = throwResult(s);
    assert.equal(r.tier, tier);
    assert(r.cleared && rokuroCleared(r.grade), `${tier} ${shape}: 上手ならクリア（${r.grade} ${r.score}）`);
  }
  assert.equal(createThrow('expert').tier, 'normal', '知らない段は中級');
  // 同じ雑な押し方でも、上級ほど早く崩れる
  const collapseAt = tier => {
    const s = createThrow(tier);
    run(s, 0.5, { pedal: mid('center') });
    let time = 0;
    while (!s.collapses && time < 5) { step(s, DT, { pedal: mid('center'), press: true }); time += DT; }
    return time;
  };
  assert(collapseAt('hard') < collapseAt('normal'), '上級の方が早く崩れる');
  // クリアの線はどの段も評価B以上
  assert.deepEqual(['S', 'A', 'B', 'C'].map(rokuroCleared), [true, true, true, false]);
}

// 初級はペダル入力なしで完成し、途中で離した挽き上げは回数に数えない。
{
  const s = createThrow('easy');
  run(s, 8, { press: true });
  assert.equal(s.step, 'open');
  assert.equal(s.collapses, 0);
  step(s, DT);
  run(s, 6, { press: true });
  assert.equal(s.depth, s.cfg.open.ideal);
  step(s, DT);
  assert.equal(s.step, 'pull');
  step(s, DT, { press: true, handY: 0.1 });
  step(s, DT, { press: true, handY: 0.45 });
  assert(types(step(s, DT, { handY: 0.45 })).includes('pullRetry'));
  assert.equal(s.pulls.length, 0);
  for (const hold of [2.5, 0.15]) {
    run(s, hold, { press: true, handY: 0.1 });
    step(s, DT, { press: true, handY: 0.95 });
    step(s, DT);
  }
  assert.equal(s.step, 'shape');
  for (const [from, to, id] of [[0, -.55, 'tsutsu'], [-.55, .55, 'hira'], [.55, .08, 'wan']]) {
    step(s, DT, { press: true, handX: from });
    step(s, DT, { press: true, handX: to });
    step(s, DT, { handX: to });
    assert.equal(s.step, 'shape', '初級は指を離した後も見比べられる');
    assert.equal(s.shapeX, SHAPES[id].x);
  }
  step(s, DT, { shapeChoice: 'hira' });
  assert.equal(s.step, 'cut');
  assert(s.speed > 0.05, 'タップ時はまだろくろが回っている');
  step(s, DT, { cutTap: true });
  run(s, 3, {});
  const result = throwResult(s);
  assert.equal(result.shape, 'hira');
  assert(!result.twisted && !result.piercedBottom && result.cleared);
}

// 11. 手元に残す器: 上の段ほど・同じ段なら評価が高いほど残る（性能は同じなので、記録としての順）
{
  const s = { chapter: 3, day: 10, slot: 0, flags: {}, owned: [], equip: {} };
  const take = (grade, tier) => { assert(fireRokuro(s, { shape: 'hira', grade, tier })); s.day++; assert(collectRokuro(s, false)); };
  take('S', 'easy');
  assert.equal(keepsOlderPiece(s, { shape: 'hira', grade: 'B', tier: 'normal' }), false, '中級の B は初級の S より上');
  take('B', 'normal');
  assert.deepEqual(s.flags._rokuro_pieces.hira, { grade: 'B', tier: 'normal', warped: false });
  assert.equal(keepsOlderPiece(s, { shape: 'hira', grade: 'S', tier: 'easy' }), true);
  take('S', 'easy');
  assert.equal(s.flags._rokuro_pieces.hira.tier, 'normal', '下の段の器では入れ替わらない');
  // 段の無い古い記録は中級として比べる
  s.flags._rokuro_pieces = { hira: { grade: 'A', warped: false } };
  assert.equal(keepsOlderPiece(s, { shape: 'hira', grade: 'S', tier: 'easy' }), true);
  assert.equal(keepsOlderPiece(s, { shape: 'hira', grade: 'C', tier: 'hard' }), false);
  // 段の無い窯の器（段ができる前に窯に入れた）も受け取れる
  s.flags._rokuro_pending = { shape: 'wan', grade: 'A', warped: false, readyDay: s.day };
  assert(collectRokuro(s, false));
  assert.equal(s.flags._rokuro_pieces.wan.tier, 'normal');
}

// 指を止めると力が安定する。深さは指定したところで止まり、戻しても穴は埋まらない。
{
  const s = createThrow('normal');
  run(s, 12, { pedal: mid('center') });
  run(s, 2, { pedal: mid('center'), press: true, squeeze: .61 });
  assert(Math.abs(s.pressure - .61) < .01 && s.wobble < .65);
  run(s, 3, { pedal: mid('center'), press: true, squeeze: .61 });
  assert.equal(s.step, 'open');
  assert.equal(s.depth, 0);
  assert.equal(s.scores.center, 100, '手順を読む間は減点しない');
  run(s, .6, { pedal: mid('open') });
  run(s, 1.2, { pedal: mid('open'), press: true, dig: .45 });
  assert.equal(s.depth, .45);
  run(s, .4, { pedal: mid('open'), press: true, dig: .2 });
  assert.equal(s.depth, .45);
  run(s, 1.6, { pedal: mid('open'), press: true, dig: .82 });
  run(s, .1, { pedal: mid('open') });
  assert.equal(s.step, 'pull');
  assert.equal(s.scores.open, 100);
}

// 3つの形を2系統で作り分ける。段と最高評価は形と系統の組みごとに保存する。
{
  assert.deepEqual(ROKURO_FAMILIES, ['straight', 'phunnel']);
  const v = { chapter: 3, slot: 0, day: 40, flags: {}, owned: [], equip: {} };
  for (const shape of SHAPE_IDS) {
    for (const family of ROKURO_FAMILIES) {
      const s = createThrow('easy', family), memory = {};
      run(s, 60, state => pilotInput(state, shape, memory));
      const r = readRokuroResult(JSON.parse(JSON.stringify(throwResult(s))));
      const key = family === 'phunnel' ? shape + '_phunnel' : shape;
      assert.equal(rokuroKey(shape, family), key);
      assert.equal(r.family, family);
      assert.equal(r.hagal.id, 'rokuro_' + key);
      assert.equal(r.hagal.art.cool, 'bowl_empty_rokuro_' + key + '.png');
      assert.equal(rokuroShape(r.hagal.id), shape);
      assert.equal(rokuroFamily(r.hagal.id), family);
      assert(!keepsOlderPiece(v, r));
      assert(fireRokuro(v, r));
      v.flags = JSON.parse(JSON.stringify(v.flags));
      assert.equal(kilnPiece(v).family, family);
      v.day++;
      assert(collectRokuro(v, true));
      assert.equal(v.equip.bowl, r.hagal.id);
      assert(keepsOlderPiece(v, r));
      assert.equal(v.flags._rokuro_pieces[key].grade, r.grade);
      for (const invalid of ['silicone', 'silicone_bowl', 'unknown', null, {}, '']) {
        const bad = { ...throwResult(s), family: invalid };
        assert.equal(readRokuroResult(bad), null);
        assert.equal(hagalSpec(bad), null);
        assert.equal(rokuroArt(shape, invalid), null);
        assert.equal(fireRokuro(v, bad), false);
        assert.equal(kilnPiece({ flags: { _rokuro_pending: { ...bad, readyDay: v.day } } }), null);
      }
    }
  }
  assert.equal(v.owned.length, 6);
  assert.equal(Object.keys(v.flags._rokuro_pieces).length, 6);
  assert.throws(() => createThrow('easy', 'silicone'), RangeError);
  assert.equal(rokuroFamily('silicone_bowl'), null);
}

console.log('rokuro model ok');
