// Real steam module; deferred asset/help/countdown/timer and DOM ports isolate lifetime boundaries.
import assert from 'node:assert/strict';
import * as craftVersion from '../js/core/craft-version.js';
import * as steamTime from '../js/craft/steam-time.js';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';

const source = await readFile(new URL('../js/craft/steam.js', import.meta.url), 'utf8');
const mentalSource = await readFile(new URL('../js/craft/mental.js', import.meta.url), 'utf8');
const patterns = await import('../js/craft/steam-patterns.js');
const flights = await import('../js/craft/steam-flights.js');
const mind = await import('../js/craft/steam-mind.js');
const slash = await import('../js/craft/steam-slash.js');
const dodgeField = await import('../js/craft/dodge-field.js');
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = async () => { for (let n = 0; n < 16; n++) await Promise.resolve(); };

async function harness({ manual = false, paused = true, craft = {}, lessons = [], skills = [], levels = true, recoveryBonus = 0, refreshRadius = 90, onDraw, withVtc = false } = {}) {
  const ready = deferred(), help = deferred(), countdown = deferred(), sleeps = [], frames = new Map();
  const metrics = { score: 0, result: 0, unkey: 0, abort: 0, clockDisposed: 0, countdown: 0, mental: [], rank: [], firing: [] };
  const nodes = new Map();
  class Node extends EventTarget {
    constructor() {
      super(); this.style = { setProperty(name, value) { if (name === "--reach") metrics.reach = parseFloat(value); } }; this.dataset = {}; this.attrs = {}; this.inert = false;
      const classes = new Set();
      this.classList = { contains: key => classes.has(key), add: key => classes.add(key),
        remove: (...keys) => keys.forEach(key => classes.delete(key)),
        toggle: (key, value) => value ? classes.add(key) : classes.delete(key) };
      this.offsetWidth = 36; this.offsetHeight = 24;
    }
    append() {} setAttribute(key, value) { this.attrs[key] = value; } remove() {}
    closest(selector) {
      if (!withVtc) return null;
      if (selector === '.vtc') return vtc;
      if (selector === '.vtc-dodge-input') return dodgeInput;
      return null;
    }
    querySelector() { return new Node(); }
    cloneNode() { return new Node(); }
    getBoundingClientRect() { return { left: 0, top: 0, width: 784, height: 414 }; }
  }
  const guide = new Node(), root = new Node(), panel = new Node(), vtc = new Node(), dodgeInput = new Node();
  root.querySelector = () => guide;
  root.craftGuide = guide;
  panel.dataset.step = 'steam';
  let activeRoot = root, frameId = 0, stateModule, now = 0, keymap, nextBulletHits = false, nextBulletGrazes = false;
  const owner = { flags: {} }, cs = { mode: 'tutorial', steam: null, ...craft };
  const context = vm.createContext({
    window: new Node(), navigator: { getGamepads: () => [] },
    AbortController: class extends AbortController { abort() { metrics.abort++; super.abort(); } },
    requestAnimationFrame(fn) { const id = ++frameId; frames.set(id, fn); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  const noop = () => {};
  const imports = {
    './effect-visual.js': { effectVisible: () => false, effectBadge: () => null, effectLine: () => null },
    '../core/state.js': { state: owner },
    '../core/growth-mode.js': { levelGrowth: () => levels },
    '../core/growth-effects.js': { useGrowthInsurance: () => false, growthCritical: () => false, settleGrowthPhase: (_s,_cs,_key,result) => result?.score, growthPerks: () => null, growthSkill: (_state, skill) => skills.includes(skill), growthFeature: () => false, steamRecoveryBonus: () => recoveryBonus, growthLesson: (_state, lesson) => lessons.includes(lesson), LESSON_TUNING: { sharkRadius: 1.5 }, growthCraftCondition: (_s,_m,c) => c, SKILL_TUNING: { afterglowSeconds: 3, afterglowSpeed: .65 } },
    // 変化時だけ書く部品（#3500）。偽の要素では、書く側の挙動をそのまま写す。
    '../core/dom-write.js': { setText: (node, text) => { node.textContent = text; }, setAttr: (node, name, value) => node.setAttribute(name, value),
      setData: (node, key, value) => { node.dataset[key] = String(value); }, setFlag: (node, key, value) => { node[key] = value; } },
    '../core/util.js': { el: (selector, attrs) => { const node = new Node(); Object.assign(node.dataset, attrs?.dataset); nodes.set(selector, node); return node; }, sleep: ms => { const d = deferred(); sleeps.push({ ms, ...d }); return d.promise; }, clamp: (x, a, b) => Math.max(a, Math.min(b, x)), rand: () => .5, pick: a => a[0] },
    '../core/ui.js': { countdown: () => { metrics.countdown++; return countdown.promise; }, shake: noop },
    '../core/audio.js': { SE: new Proxy({ steamFire: (kind, accent = true) => metrics.firing.push({ kind, accent, now }) }, { get: (sounds, key) => sounds[key] || noop }) },
    '../core/stats.js': { tier01: () => 0, step: () => 1 },
    '../core/stat-step-tables.js': { REFRESH_RADII: [refreshRadius], REFRESH_LABELS: ['小さな範囲'], refreshRestoresMental: () => false },
    './session.js': { craftBeatDelay: () => null, benchRoot: () => activeRoot, stepPanel: (_step, _title, hint) => { metrics.hint = hint; return panel; }, waitBenchReady: () => ready.promise,
      explainTutorialStep: () => help.promise, refreshBench: noop, reactAudience: noop, setPlayerMental: (_cs, level) => metrics.mental.push(level),
      setBenchTemperature: noop, setBenchRankProgress: (_cs, live) => metrics.rank.push(live), scoreStep: () => metrics.score++ },
    './attack-training.js': { hasAttackTraining: () => false, ATTACK_LOCK_REASON: 'locked' },
    './steam-time.js': craft.steamSeconds != null ? steamTime : { steamSecondsOf: () => 300, steamDodgeSeconds: () => 30, steamTimeLabel: () => '5min' },
    './digital-clock.js': { buildDigitalClock: () => ({ root: new Node(), update: noop }) },
    './common.js': { autoSkill: () => manual ? null : 'good', resultCard: async () => { metrics.result++; }, keys: map => { keymap = map; return () => metrics.unkey++; }, popStamp: noop },
    './conditions.js': { craftConditions: () => ({ rainy: false }), temperatureAfterSteam: () => .5, steamFocusNote: () => null, rollSteamVariation: () => ({ offset: 0, transfer: 1 }) },
    './steam-forecast.js': { buildSteamTemperature: () => ({ root: new Node(), update: noop }) },
    './steam-climate.js': { steamClimate: () => ({ transfer: 1 }) },
    './steam-art.js': { buildSteamWorld: (_w, _h, level) => { metrics.worldInitial = level; return { root: new Node(), draw: (time, x, y, bullets, warning, level, graze, lightEffects) => { metrics.cursor = [x, y]; onDraw?.(time, bullets, warning, lightEffects); }, dissolve: noop }; }, HEART_ART: '', BULLET_ART: { crystal: '', coal: '', clock: '', smoke: '' } },
    '../core/data.js': { makingUrl: () => '' },
    '../core/condition.js': { craftCondition: () => ({ focus: 1 }) },
    './steam-slash.js': { ...slash, buildSharkFx: () => new Node(), buildSlashFx: () => new Node(), buildCrystalCutFx: () => new Node() },
    './steam-heart.js': { HEART_SIZE: 28, heartHitRadius: () => 5, heartTouchesBullet: () => {
      const hit = nextBulletHits;
      nextBulletHits = false;
      return hit;
    }, completeBulletGraze: (bullet, _x, _y, _radius, inv) => {
      if (!nextBulletGrazes || inv || bullet.grazed) return false;
      nextBulletGrazes = false;
      bullet.grazed = true;
      return true;
    } },
    // 難度表と心の状態は DOM を持たない純関数なので実物を使う（#2519）。
    './steam-patterns.js': { ...patterns },
    './steam-flights.js': flights,
    './steam-mind.js': { ...mind },
    // 縦の盤の大きさ（縦横比は外枠に合わせる）も DOM を持たない純関数なので実物を使う。
    './dodge-field.js': { ...dodgeField },
    './clock.js': { createCraftClock: () => ({ now: () => now, get paused() { return paused; }, dispose: () => metrics.clockDisposed++ }) },
    // シーシャ作りの版（CRN16）は本物を使う。この一台は版を持たないのでリニューアル
    '../core/craft-version.js': { ...craftVersion },
  };
  const mod = new vm.SourceTextModule(source, { context });
  const link = spec => {
    if (spec === './mental.js') return new vm.SourceTextModule(mentalSource, { context });
    assert(imports[spec], `Unexpected dependency ${spec}`);
    const values = imports[spec];
    const dep = new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    }, { context });
    if (spec === '../core/state.js') stateModule = dep;
    return dep;
  };
  await mod.link(link);
  await mod.evaluate();
  const run = mod.namespace.runSteamDodge(cs);
  return { cs, panel, root, guide, vtc, dodgeInput, metrics, nodes, sleeps, frames, ready, help, countdown, run, tuning: mod.namespace.STEAM_TUNING,
    setPaused: value => { paused = value; },
    hitNextBullet: () => { nextBulletHits = true; },
    grazeNextBullet: () => { nextBulletGrazes = true; },
    key: (key, repeat = false) => keymap[key]({ repeat }),
    advanceFrame(ms) {
      now += ms;
      const [id, frame] = frames.entries().next().value;
      frames.delete(id);
      frame(now);
    },
    replaceState: () => stateModule.setExport('state', { flags: {} }),
    replaceBench: () => { const next = new Node(); next.guide = { open: true }; activeRoot = next; return next; },
    async startCountdown() { ready.resolve(); await flush(); help.resolve(true); await flush(); assert.equal(metrics.countdown, 1); },
  };
}

function assertCancelled(h) {
  assert.equal(h.cs.steam, null);
  assert.equal(h.metrics.score, 0); assert.equal(h.metrics.result, 0);
  assert.equal(h.metrics.unkey, 1); assert.equal(h.metrics.abort, 1);
  assert.equal(h.panel.inert, false);
}

test('10-minute tournament shows a warning on the first frame and keeps spawning through the last second', async () => {
  const frames = [], seen = new Set();
  let lastSpawn = 0;
  const h = await harness({ manual: true, paused: false, craft: { mode: 'tournament', chapter: 1, steamSeconds: 600 },
    onDraw(time, bullets, warning) {
      if (!bullets) return;
      for (const b of bullets) if (!seen.has(b)) { seen.add(b); lastSpawn = time; }
      frames.push({ time, wave: warning?.kind, bullets: bullets.length, launched: warning?.launched });
    } });
  await h.startCountdown(); h.countdown.resolve(); await flush();
  for (let i = 0; h.frames.size && i < 410; i++) h.advanceFrame(50);
  assert.equal(frames[0].wave, 'passingStars');
  assert(frames.some(f => f.wave === 'passingStars' && f.launched === 4), 'keep the last pair of cues until it fires');
  assert(frames.every(f => f.bullets || f.wave));
  assert(new Set(frames.map(f => f.wave).filter(Boolean)).size >= 6);
  const kinds = new Set([...seen].map(b => b.type));
  assert(kinds.has('crystal'));
  assert(!kinds.has('word'));
  const firing = h.metrics.firing.filter(sound => sound.kind !== 'charge');
  assert(firing.some(sound => sound.kind === 'volley' && sound.accent));
  assert(firing.some(sound => sound.kind === 'volley' && !sound.accent), 'staggered follow-ups get their own accent');
  assert(firing.every((sound, i) => i === 0 || sound.now - firing[i - 1].now >= 120));
  assert(firing.length < seen.size);
  assert(lastSpawn > 19.2 && lastSpawn < 20);
  assert(Math.abs(frames.at(-1).time - 20) < .051);
});

test('laser cue, descending tip and trailing edge use the visible hitbox through the whole wave', async () => {
  let warned = false, first;
  const heights = [], offsets = [];
  const h = await harness({ manual: true, paused: false, craft: { mode: 'tournament', chapter: 1, steamSeconds: 600 },
    onDraw(time, bullets, warning) {
      if (!bullets) return;
      if (warning?.line === 'laser' && time < warning.due) {
        warned = true;
        assert(!bullets.some(b => b.beam));
      }
      first ??= bullets.find(b => b.beam);
      if (!first || !bullets.includes(first)) return;
      assert(warned);
      const { beam, node, h: length, x, y } = first;
      assert.equal(node.style.height, `${beam.h}px`);
      const offset = parseFloat(node.style.transform.split(',')[1]);
      assert.equal(node.style.transform, `translate3d(${x}px,${offset}px,0)`);
      assert(offset >= (offsets.at(-1) ?? -beam.h), 'neither end may reverse');
      assert.equal(y, Math.max(0, offset));
      assert(Math.abs(y + length - Math.min(beam.h, offset + beam.h)) < 1e-8);
      offsets.push(offset);
      heights.push(length);
    } });
  await h.startCountdown(); h.countdown.resolve(); await flush();
  for (let i = 0; h.frames.size && i < 410; i++) h.advanceFrame(50);
  assert(first);
  const peak = heights.indexOf(first.beam.h), last = heights.lastIndexOf(first.beam.h);
  assert(peak >= 5 && last > peak && heights.length - last >= 3);
  assert(offsets[0] < 0 && offsets[last] === 0 && offsets.at(-1) > first.beam.h * .75);
  for (let i = 1; i <= peak; i++) assert(heights[i] > heights[i - 1]);
  for (let i = last + 1; i < heights.length; i++) assert(heights[i] < heights[i - 1]);
});

test('only sustained slow frames reduce decorative effects while the wave continues', async () => {
  let light = false, visible = false;
  const h = await harness({ manual: true, paused: false, craft: { mode: 'tournament', chapter: 5, steamSeconds: 600 },
    onDraw(time, bullets, warning, lightEffects) {
      if (bullets) { light = lightEffects; visible = !!(warning || bullets.length); }
    } });
  await h.startCountdown(); h.countdown.resolve(); await flush();
  h.advanceFrame(50);
  for (let i = 0; i < 60; i++) h.advanceFrame(16);
  assert.equal(light, false);
  for (let i = 0; i < 50; i++) h.advanceFrame(34);
  assert.equal(light, true);
  assert.equal(visible, true);
  h.replaceState(); h.advanceFrame(0); await h.run;
});

test('legacy attack announces the lesson, level skills cut only in-range crystals without a button', async () => {
  const h = await harness({ levels: false });
  h.ready.resolve(); await flush();
  const attack = [...h.nodes.values()].find(node => node.dataset.test === 'dodge-slash');
  assert.equal(attack.disabled, true);
  assert.equal(attack.attrs.title, 'locked');
  assert.equal(attack.attrs['aria-label'], 'アタック。locked');
  assert.doesNotMatch(h.metrics.hint, /アタック|コンボ/);
  h.help.resolve(false);
  await h.run;
  for (const lesson of [null, 'M-S1', 'M-W7']) {
    let bullets;
    const run = await harness({ manual: true, paused: false, craft: { mode: 'tournament', chapter: 3 },
      lessons: [lesson], skills: ['K22'], onDraw: (_time, live) => { bullets = live; } });
    await run.startCountdown(); run.countdown.resolve(); await flush();
    assert(![...run.nodes.values()].some(node => node.dataset.test === 'dodge-slash'));
    assert.doesNotMatch(run.metrics.hint, /アタック|コンボ/);
    // 実際の結晶を後方に置いても発動しない。サメちゃんは先取りでも真横まで届く。
    while (run.frames.size && !(bullets?.filter(b => b.type === 'crystal').length >= 4)) run.advanceFrame(50);
    const [x, y] = run.metrics.cursor;
    const crystals = bullets.filter(b => b.type === 'crystal').slice(0, 4);
    assert.equal(crystals.length, 4);
    for (const b of bullets) { b.x = x; b.y = y + 50; }
    run.advanceFrame(0);
    assert.equal(run.cs.steamLive.bulletsCleared, 0);
    for (const b of crystals.slice(0, 3)) {
      b.x = lesson === 'M-W7' ? x + 55 : x;
      b.y = lesson === 'M-W7' ? y - b.h / 2 : y - 60;
    }
    run.advanceFrame(0);
    if (lesson === 'M-S1') {
      assert.equal(run.cs.steamLive.bulletsCleared, 3);
      crystals[3].y = y - 60;
      run.advanceFrame(50);
      assert.equal(run.cs.steamLive.bulletsCleared, 3, 'the next crystal waits for recharge');
    }
    while (run.frames.size) run.advanceFrame(50);
    await flush();
    const steam = run.cs.steam;
    assert.equal(steam.slashesUsed > 0, !!lesson);
    assert(steam.slashesUsed <= steam.wordsCut, 'no empty strikes');
    assert.equal(steam.afterglows > 0, !!lesson);
    assert.equal(steam.sharkPulses > 0, lesson === 'M-W7');
    run.sleeps[0].resolve(); await run.run;
  }
});

for (const invalidation of ['state', 'bench', 'step']) test(`countdown rejects stale ${invalidation} before starting or scoring`, async () => {
  const h = await harness(); await h.startCountdown();
  if (invalidation === 'state') h.replaceState();
  if (invalidation === 'bench') { const next = h.replaceBench(); assert.equal(next.guide.open, true); }
  if (invalidation === 'step') h.panel.dataset.step = 'pull';
  h.countdown.resolve(); await h.run;
  assertCancelled(h); assert.equal(h.sleeps.length, 0); assert.equal(h.frames.size, 0);
});

test('countdown rejection still releases installed input handlers', async () => {
  const h = await harness(); await h.startCountdown();
  const rejected = assert.rejects(h.run, /countdown failed/);
  h.countdown.reject(Error('countdown failed')); await rejected; assertCancelled(h);
});

test('LOAD during automated play suppresses the later score and result', async () => {
  const h = await harness(); await h.startCountdown(); h.countdown.resolve(); await flush();
  assert.equal(h.sleeps[0].ms, 200); h.replaceState(); h.sleeps[0].resolve(); await h.run;
  assertCancelled(h);
});

test('LOAD during manually paused play disposes clock and clears old guide lock', async () => {
  const h = await harness({ manual: true }); await h.startCountdown(); h.countdown.resolve(); await flush();
  h.guide.open = true; h.panel.inert = true; h.root.dataset.helpPaused = 'true';
  h.replaceState(); const [id, frame] = h.frames.entries().next().value; h.frames.delete(id); frame(); await h.run;
  assertCancelled(h); assert.equal(h.metrics.clockDisposed, 1); assert.equal(h.frames.size, 0);
  assert.equal(h.guide.open, false); assert.equal(h.root.dataset.helpPaused, 'false');
});

test('collision publishes the settled score at the last displayed progress in both versions', async () => {
  for (const craftVersion of ['sakurai', 'renewal']) {
    const h = await harness({ manual: true, paused: false, craft: { craftVersion } });
    await h.startCountdown(); h.countdown.resolve(); await flush();
    for (let i = 0; i < 14; i++) h.advanceFrame(50);
    assert(h.metrics.rank.at(-1).progress > 0);
    assert(new Set(h.metrics.rank.map(s => s.progress)).size >= 4, "最初の700msも無傷の時間を小刻みに反映する");
    h.hitNextBullet();
    let before;
    for (let i = 0; i < 12 && h.metrics.rank.at(-1).score === 100; i++) {
      before = h.metrics.rank.at(-1);
      h.advanceFrame(50);
    }
    assert.equal(h.metrics.rank.at(-1).progress, before.progress);
    assert.equal(h.metrics.rank.at(-1).score, 100 - h.tuning.hitPenalty);
    assert.equal(h.cs.steam, null);
    for (let i = 0; h.frames.size && i < 650; i++) h.advanceFrame(50);
    await flush();
    assert.equal(h.cs.steam.hits, 1);
    assert.equal(h.cs.steam.score, h.metrics.rank.at(-1).score);
    h.sleeps[0].resolve(); await h.run;
  }
});

test('声援は大会の初回の集中減点だけを半減し、実被弾数と無敵表示は残す', async () => {
  for (const [mode, levels, saved] of [['tournament', true, 7], ['practice', true, 0], ['tournament', false, 0]]) {
    const h = await harness({ manual: true, paused: false, levels, skills: ['K13'], craft: { mode, chapter: 3, steamSeconds: 300 } });
    await h.startCountdown(); h.countdown.resolve(); await flush();
    assert.equal(h.metrics.rank.at(-1).score, 100);
    for (const count of [1, 2]) {
      for (let i = 0; i < 40; i++) h.advanceFrame(50);
      h.hitNextBullet(); h.advanceFrame(50);
      assert.equal(h.cs.steamLive.hits, count);
      assert.equal(h.metrics.rank.at(-1).score, 100 - h.tuning.hitPenalty * count + saved);
      assert.ok(h.nodes.get('div.dodge-heart').classList.contains('shield'));
    }
    while (h.frames.size) h.advanceFrame(50);
    await flush();
    assert.equal(h.cs.steam.hits, 2);
    assert.equal(h.cs.steam.score, 100 - h.tuning.hitPenalty * 2 + saved);
    h.sleeps[0].resolve(); await h.run;
  }
});

test('damage protection lasts for active play time and the board extension costs no rank progress', async () => {
  const progress = [];
  for (const recoveryBonus of [0, .3]) {
    const h = await harness({ manual: true, paused: false, recoveryBonus,
      craft: { mode: 'tournament', chapter: 1, steamSeconds: 600 } });
    await h.startCountdown(); h.countdown.resolve(); await flush();
    const heart = h.nodes.get('div.dodge-heart');
    for (let i = 0; i < 200; i++) h.advanceFrame(10);
    h.hitNextBullet(); h.advanceFrame(10);
    assert.equal(h.cs.steamLive.hits, 1);
    assert(heart.classList.contains('shield'), 'visible on the hit frame');
    h.setPaused(true); h.advanceFrame(5000); h.setPaused(false);
    for (let i = 0; i < Math.round((h.tuning.invulnerable + recoveryBonus) * 100) - 1; i++) h.advanceFrame(10);
    assert(heart.classList.contains('shield'), 'protected through the penultimate frame');
    h.hitNextBullet(); h.advanceFrame(5);
    assert.equal(h.cs.steamLive.hits, 1, 'a touching bullet cannot hit early');
    h.advanceFrame(10);
    assert.equal(h.cs.steamLive.hits, 2, 'contact hits on the first frame after expiry');
    for (let i = 0; i < 31; i++) h.advanceFrame(50);
    assert(!heart.classList.contains('shield') && !heart.classList.contains('shield-dim'));
    while (h.frames.size) h.advanceFrame(10);
    await flush();
    assert.equal(h.cs.steam.hits, 2);
    progress.push(h.cs.steam.unhitFraction);
    h.sleeps[0].resolve(); await h.run;
  }
  assert(Math.abs(progress[0] - progress[1]) < 1e-6);
});

test('Kumicho adds a full refresh, Festa can trigger K06, recharge resets the bonus after eight seconds', async () => {
  for (const [skills, firstClear] of [[[], 2], [['K06'], 2], [['K06'], 3]]) {
    let bullets;
    const h = await harness({ manual: true, paused: false, craft: { mode: 'tournament', chapter: 3, steamSeconds: 300 },
      lessons: ['M-W4', 'M-S5', 'M-B6'], skills, onDraw: (_time, live) => { bullets = live; } });
    await h.startCountdown(); h.countdown.resolve(); await flush();
    const refresh = [...h.nodes.values()].find(n => n.dataset.test === 'dodge-refresh');
    const stock = String(2 + skills.length);
    assert.equal(refresh.dataset.remaining, stock);
    for (let i = 0; i < 30; i++) h.advanceFrame(50);
    h.hitNextBullet(); h.advanceFrame(50);
    assert.equal(h.cs.steamLive.hits, 1);
    assert.equal(refresh.dataset.remaining, stock, 'hits must not spend a charge');
    h.key('x');
    assert.equal(h.cs.festaRefreshUsed, true);
    assert(h.cs.steamLive.bulletsCleared >= 3);
    assert.equal(refresh.dataset.returnWind, String(skills.length > 0));
    assert.equal(h.metrics.reach, Math.hypot(784, 414));
    assert.equal(refresh.disabled, false);
    assert.equal(refresh.dataset.cooldown, '0.0');
    assert.doesNotMatch(refresh.attrs['aria-label'], /半分/);
    h.key('x');
    assert.equal(h.metrics.reach, 90, 'Kumicho adds a normal, full-radius refresh');
    if (skills.length) {
      assert.match(refresh.attrs['aria-label'], /返し風で最後の1回も通常/);
      h.key('x');
      assert.equal(h.metrics.reach, 90);
    }
    h.key('x');
    assert.equal(refresh.dataset.remaining, '0');
    assert.equal(refresh.dataset.cooldown, '8.0');
    for (let i = 0; i < 159; i++) h.advanceFrame(50);
    assert.equal(refresh.disabled, true);
    h.advanceFrame(50); h.advanceFrame(50);
    assert.equal(refresh.dataset.remaining, stock);
    assert.equal(refresh.dataset.returnWind, 'false');
    assert.equal(refresh.disabled, false);
    // 補充後に2個ずつ消しても返し風は発動しない。3個同時なら最後も半径90に戻る。
    const clear = (count, distance) => {
      assert(bullets.length >= count);
      const [x, y] = h.metrics.cursor;
      bullets.forEach((b, i) => { b.x = x + (i < count ? distance : 150); b.y = y; });
      const before = h.cs.steamLive.bulletsCleared;
      h.key('x');
      return h.cs.steamLive.bulletsCleared - before;
    };
    assert.equal(clear(firstClear, 30), firstClear);
    assert.equal(h.metrics.reach, 90, 'the recharged stock does not repeat Festa');
    if (skills.length) {
      assert.equal(clear(2, 30), 2);
      const boosted = firstClear === 3;
      assert.match(refresh.attrs['aria-label'], boosted ? /返し風/ : /最後の1回は半分/);
      assert.equal(clear(1, 70), Number(boosted));
      assert.equal(h.metrics.reach, boosted ? 90 : 45);
    }
    while (h.frames.size) h.advanceFrame(50);
    await flush();
    assert.equal(h.cs.steam.refreshesUsed, Number(stock) + (skills.length ? 3 : 1));
    h.sleeps[0].resolve(); await h.run;
  }
});

test('portrait dodge counts playable seconds independently of the steam clock', async () => {
  for (const [mode, seconds, initial] of [['tutorial', 300, 9], ['practice', 300, 12], ['practice', 180, 9]]) {
    const h = await harness({ manual: true, paused: false, craft: { mode, practiceKind: 'versus', steamSeconds: seconds } });
    h.panel.directCraft = true;
    await h.startCountdown();
    const step = h.panel.craftStep;
    assert.equal(step.dodgeSecondsLeft, initial);
    h.countdown.resolve(); await flush();
    for (let i = 0; i < 25; i++) h.advanceFrame(50);
    assert.equal(step.dodgeSecondsLeft, initial - 1);
    h.setPaused(true);
    h.advanceFrame(5000);
    assert.equal(step.dodgeSecondsLeft, initial - 1);
    h.setPaused(false);
    for (let i = 0; h.frames.size && i < 260; i++) h.advanceFrame(50);
    await flush();
    assert.equal(step.dodgeSecondsLeft, 0);
    assert.equal(h.cs.steam.seconds, seconds);
    h.sleeps[0].resolve(); await h.run;
  }
});

test('Steve shortens dodge only, keeping the same opening, shot speed and selected steam time', async () => {
  const results = [];
  for (const lessons of [[], ['M-S5']]) {
    const positions = [];
    const craft = { mode: 'tournament', chapter: 3, steamSeconds: 300 };
    const h = await harness({ manual: true, paused: false, craft, lessons,
      onDraw(time, bullets) {
        if (bullets?.length && time < 4) positions.push([time, bullets[0].x, bullets[0].y]);
      } });
    await h.startCountdown(); h.countdown.resolve(); await flush();
    let frames = 0;
    while (h.frames.size && frames < 260) { h.advanceFrame(50); frames++; }
    await flush();
    assert(positions.length > 10);
    assert.equal(h.cs.steam.seconds, 300);
    assert.equal(h.cs.steam.score, 100);
    results.push({ positions, duration: frames * .05 });
    h.sleeps[0].resolve(); await h.run;
  }
  assert.deepEqual(results[1].positions, results[0].positions);
  assert(Math.abs(results[0].duration - 12) < .051);
  assert(Math.abs(results[1].duration - 10.8) < .051);
  assert.equal(steamTime.steamDodgeSeconds({ mode: 'tournament', steamShorten: true }, 480, true), 9);
  assert.equal(steamTime.steamDodgeSeconds({ mode: 'practice', steamShorten: true }, 480, true), 7.2);
  assert.equal(steamTime.steamDodgeSeconds({ mode: 'tutorial' }, 300, true),
    steamTime.steamDodgeSeconds({ mode: 'tutorial' }, 300));
});

test('grazes and refreshes that clear bullets contribute as they happen', async () => {
  const h = await harness({ manual: true, paused: false, refreshRadius: Infinity });
  await h.startCountdown(); h.countdown.resolve(); await flush();
  h.key('x');
  assert.equal(h.cs.steamLive.bulletsCleared, 0, 'an empty refresh earns nothing');
  h.grazeNextBullet();
  for (let i = 0; i < 20; i++) h.advanceFrame(50);
  assert.equal(h.cs.steamLive.grazes, 1, 'graze is recorded while the timer is still running');
  for (let i = 0; i < 145; i++) h.advanceFrame(50);
  h.key('x');
  const cleared = h.cs.steamLive.bulletsCleared;
  assert(cleared > 0, 'the second refresh instantly records the cleared bullets');
  assert.equal(h.cs.steamLive.grazes, 1);
  for (let i = 0; h.frames.size && i < 650; i++) h.advanceFrame(50);
  await flush();
  assert.equal(h.cs.steam.bulletsCleared, cleared);
  assert.equal(h.cs.steam.grazes, 1);
  assert.equal(h.cs.steam.score, 100);
  h.sleeps[0].resolve(); await h.run;
});

test('LOAD in post-score delay prevents a stale result card', async () => {
  const h = await harness(); await h.startCountdown(); h.countdown.resolve(); await flush();
  h.sleeps[0].resolve(); await flush();
  assert.equal(h.metrics.score, 1); assert.equal(h.sleeps[1].ms, 120); // CRN08: 結果の前の間は 400→120ms
  h.replaceState(); h.sleeps[1].resolve(); await h.run;
  assert.equal(h.metrics.result, 0); assert.equal(h.metrics.unkey, 1); assert.equal(h.metrics.abort, 1);
});

test('valid session still records one score and shows its result', async () => {
  const h = await harness(); await h.startCountdown(); h.countdown.resolve(); await flush();
  h.sleeps[0].resolve(); await flush(); h.sleeps[1].resolve(); await h.run;
  assert.equal(h.cs.steam.score, 100); assert.equal(h.metrics.score, 1); assert.equal(h.metrics.result, 1);
  assert.equal(h.metrics.unkey, 1); assert.equal(h.metrics.abort, 1);
  assert.deepEqual(Object.keys(h.cs.steam).sort(), [
    'min', 'seconds', 'temp', 'hits', 'score', 'refreshesUsed', 'slashesUsed', 'wordsCut', 'combo',
    'maxCombo', 'afterglows', 'sharkPulses', 'warmingFactor', 'unhitFraction', 'grazes', 'bulletsCleared',
  ].sort(), 'the result keeps the counts needed to carry over the gauge');
  assert(h.cs.steam.unhitFraction >= 0 && h.cs.steam.unhitFraction <= 1);
});

test('mouse and Shift precision share the per-frame speed limit', async () => {
  const h = await harness({ manual: true, paused: false });
  await h.startCountdown(); h.countdown.resolve(); await flush();
  const pointer = new Event('pointermove');
  Object.assign(pointer, { clientX: 700, clientY: 207, pointerType: 'mouse', pointerId: 1 });
  h.nodes.get('div.dodge').dispatchEvent(pointer);
  h.advanceFrame(50);
  assert.deepEqual(h.metrics.cursor, [406.5, 207]);
  h.key('Shift');
  h.key('Shift', true);
  h.advanceFrame(50);
  assert.deepEqual(h.metrics.cursor, [412.5, 207]);
  h.key('ArrowDown');
  h.advanceFrame(50);
  assert.deepEqual(h.metrics.cursor, [412.5, 213]);
  h.replaceState(); h.advanceFrame(0); await h.run;
  assertCancelled(h);
});

test('M-S7 has no effect during dodge, even with K21', async () => {
  for (const [mode, lessons, skills] of [
    ['tournament', ['M-S7'], ['K21']],
    ['tournament', [], ['K21']],
    ['tournament', ['M-S7'], []],
    ['tutorial', ['M-S7'], ['K21']],
  ]) {
    const h = await harness({ craft: { mode }, lessons, skills });
    await h.startCountdown();
    assert.equal(h.cs.dragonCalm, undefined);
    h.replaceState(); h.countdown.resolve(); await h.run;
    assertCancelled(h);
  }
});

for (const [craft, stage, table, level, pressure] of [
  [{ mode: 'tournament', chapter: 1, heat: { score: 85 } }, 'local', 'local', 'steady', 0],
  [{ mode: 'drill', chapter: 1 }, 'local', 'local', 'steady', 0],
  [{ mode: 'tournament', chapter: 4, heat: { score: 59 } }, 'world', 'whirl', 'unsteady', .3],
  [{ mode: 'tournament', chapter: 4, heat: { score: 59 }, retryAssist: true }, 'world', 'whirl', 'steady', .25],
  [{ mode: 'tournament', chapter: 5, heat: { score: 59 } }, 'exhibition', 'storm', 'unsteady', .35],
  [{ mode: 'rehearsal', chapter: 5 }, 'exhibition', 'storm', 'steady', 0],
  [{ mode: 'tournament', chapter: 9 }, 'local', 'local', 'steady', .05],
  [{ mode: 'tournament', chapter: 1, stage: 'national' }, 'national', 'swell', 'steady', .15],
]) test(`stage and initial mind reach the presentation before countdown: ${JSON.stringify(craft)}`, async () => {
  const h = await harness({ craft });
  await h.startCountdown();
  const box = h.nodes.get('div.dodge'), trace = h.nodes.get('div.dodge-mental');
  assert.equal(box.dataset.stage, stage); assert.equal(box.dataset.table, table);
  assert.equal(box.dataset.mental, level); assert.equal(trace.dataset.level, level);
  assert.equal(Number(trace.dataset.pressure), pressure);
  assert.equal(h.metrics.mental[0], level); assert.equal(h.metrics.worldInitial, level);
  h.replaceState(); h.countdown.resolve(); await h.run;
  assertCancelled(h);
  assert.equal(h.metrics.mental.at(-1), 'steady', 'cleanup resets the portrait');
});

test('dodge state classes replace :has() selectors without drift (#6138 item 7)', async () => {
  const h = await harness({ manual: true, paused: false, levels: false, withVtc: true, refreshRadius: Infinity,
    craft: { mode: 'practice', chapter: 1, steamSeconds: 300 } });
  await h.startCountdown();
  const box = h.nodes.get('div.dodge');
  const steamPlay = h.nodes.get('div.steam-play');
  const slashControl = h.nodes.get('div.slash-control');
  assert.equal(box.classList.contains('dodge-has-objects'), false);
  assert.equal(h.vtc.classList.contains('vtc-dodge-active'), false);
  assert.equal(h.vtc.classList.contains('vtc-dodge-precision'), false);
  assert.equal(h.vtc.classList.contains('vtc-dodge-shield'), false);
  assert.equal(slashControl.classList.contains('dodge-slash-locked'), true);
  assert.equal(h.dodgeInput.classList.contains('dodge-slash-locked'), true);
  assert.equal(steamPlay.dataset.mental, box.dataset.mental);

  h.countdown.resolve(); await flush();
  assert.equal(h.vtc.classList.contains('vtc-dodge-active'), true);
  // Advance until the first bullet spawns.
  for (let i = 0; i < 30 && !box.classList.contains('dodge-has-objects'); i++) h.advanceFrame(50);
  assert.equal(box.classList.contains('dodge-has-objects'), true, 'dodge-has-objects turns on when bullets appear');

  // Precision toggles vtc-dodge-precision on .vtc.
  h.key('Shift');
  assert.equal(h.vtc.classList.contains('vtc-dodge-precision'), true);
  h.key('Shift');
  assert.equal(h.vtc.classList.contains('vtc-dodge-precision'), false);

  // Hit sets vtc-dodge-shield and keeps steam-play data-mental synced with box.
  h.hitNextBullet();
  h.advanceFrame(50);
  assert.equal(h.vtc.classList.contains('vtc-dodge-shield'), true);
  assert.equal(steamPlay.dataset.mental, box.dataset.mental);

  // Full refresh clears all bullets and removes dodge-has-objects immediately.
  h.key(' ');
  assert.equal(box.classList.contains('dodge-has-objects'), false, 'full refresh clears dodge-has-objects');

  // Cleanup clears active/shield/has-objects classes.
  h.replaceState(); h.advanceFrame(0); await h.run;
  assertCancelled(h);
  assert.equal(box.classList.contains('dodge-has-objects'), false);
  assert.equal(h.vtc.classList.contains('vtc-dodge-active'), false);
  assert.equal(h.vtc.classList.contains('vtc-dodge-shield'), false);
});

test('dodge CSS rules do not use :has() on dodge/steam containers (#6138 item 7)', async () => {
  const files = [
    '../css/look-vertical-craft.css',
    '../css/astra-steam.css',
    '../css/versus-craft.css',
    '../css/steam.css',
  ];
  const forbidden = /:has\([^)]*(dodge-object|dodge-active|dodge-precision|dodge-heart|dodge-slash|vtc-dodge-outcome|vtc-rank-light|data-mental|data-locked)/;
  for (const rel of files) {
    const css = await readFile(new URL(rel, import.meta.url), 'utf8');
    const bad = css.split('\n').filter(line => forbidden.test(line));
    assert.deepEqual(bad, [], `Unexpected dodge :has() selector in ${rel}`);
  }
});
