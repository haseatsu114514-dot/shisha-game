// node --experimental-vm-modules remake/test/continue_audio.mjs
// 共通音声モジュールの実コード: countdown、duck、ミュート、予約SE破棄、次のBGMへの漏れ。
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
const config = { bgmVolume: .6, seVolume: .5, voiceBlip: true }, media = [], sources = [], frames = [], timers = new Map();
let now = 0, serial = 0, contexts = 0;
const destination = {};
class Param {
  value = 0;
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; this.peak = Math.max(this.peak || 0, value); }
  exponentialRampToValueAtTime() {}
  cancelScheduledValues() {}
  setTargetAtTime(value) { this.value = value; }
}
class Node {
  gain = Object.assign(new Param(), { value: 1 }); frequency = new Param(); Q = new Param(); stops = [];
  connect(node) { this.output = node; return node; } disconnect() { this.disconnected = true; }
  start() { sources.push(this); } stop(at) { this.stops.push(at); }
}
class AudioContext {
  constructor() { contexts++; }
  state = "running"; sampleRate = 8000; destination = destination; currentTime = 0;
  createGain() { return new Node(); } createOscillator() { return new Node(); }
  createBufferSource() { return new Node(); } createBiquadFilter() { return new Node(); }
  createBuffer(channels, n, rate) {
    const data = Array.from({ length: channels }, () => new Float32Array(n));
    return { numberOfChannels: channels, duration: n / rate, getChannelData: i => data[i] };
  }
}
class Audio {
  constructor(url) { this.src = url; this.volume = 0; media.push(this); }
  readyState = 0; listeners = new Map();
  addEventListener(name, fn) { this.listeners.set(name, fn); }
  removeEventListener(name) { this.listeners.delete(name); }
  removeAttribute(name) { delete this[name]; }
  load() { this.readyState = Audio.fail ? 0 : 3; this.listeners.get(Audio.fail ? "error" : "canplay")?.(); }
  play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; }
}
const timeout = (fn, delay) => { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; };
const clear = id => timers.delete(id);
const context = vm.createContext({ Audio, window: { AudioContext, setTimeout: timeout }, document: { hidden: false },
  Math, Promise, Float32Array, performance: { now: () => now }, requestAnimationFrame: fn => frames.push(fn),
  setTimeout: timeout, clearTimeout: clear });
const module = new vm.SourceTextModule(await fs.readFile(new URL("../js/core/audio.js", import.meta.url), "utf8"), { context });
await module.link(s => {
  const exports = s.endsWith("state.js") ? { config } : { bgmUrl: key => `/${key}.mp3` };
  return new vm.SyntheticModule(Object.keys(exports), function () { for (const [k, v] of Object.entries(exports)) this.setExport(k, v); }, { context });
});
await module.evaluate();
const audio = module.namespace;
const step = ms => {
  now += ms;
  for (const [id, timer] of timers) if (timer.at <= now) { timers.delete(id); timer.fn(); }
  frames.splice(0).forEach(fn => fn());
};
const session = audio.createContinueAudio();
session.start(); session.title();
assert.equal(contexts, 1, "SE must share the existing AudioContext");
assert.equal(media[0].playbackRate, 1.08);
assert.equal(media[0].preservesPitch, true);
step(400); step(200); // settle the entry/title pulse's existing fade before measuring tick-only output
const ordinaryStart = sources.length, ordinaryMix = media[0].volume;
for (let remaining = 20; remaining >= 6; remaining--) session.tick();
assert.deepEqual(sources.slice(ordinaryStart).map(node => node.frequency.value), Array(15).fill(1000));
step(300);
assert.equal(media[0].volume, ordinaryMix, "ordinary ticks do not duck the BGM each second");
const firstCount = sources.length;
for (const remaining of [5, 4, 3, 2, 1, 0]) session.count(remaining);
assert.deepEqual(sources.slice(firstCount).map(node => node.frequency.value), [620, 700, 780, 870, 990, 70]);
const voiceStart = sources.length;
session.voice("sumi");
assert.equal(sources.length, voiceStart + 1, "typing plays the daily talking blip");
assert(Math.abs(sources.at(-1).frequency.value - 300) <= 300 * .05 + 1e-9, "same per-speaker pitch as daily dialogue");
session.choose("retry", "scan"); step(150);
assert(Math.abs(media[0].volume - .6 * .68 * .5) < 1e-9, "reaction ducks the actual media element");
config.bgmVolume = .2; audio.applyVolumes();
assert(Math.abs(media[0].volume - .2 * .68 * .5) < 1e-9, "settings must retain the reaction duck");
session.pause(); assert.equal(media[0].paused, true);
media[0].readyState = 3;
audio.unlockAudio(); await Promise.resolve();
assert.equal(media[0].paused, true, "次の操作でCONTINUEの意図した一時停止を解除しない");
const pausedSources = sources.length;
session.tick(); session.count(3); session.voice("sumi"); session.title();
assert.equal(sources.length, pausedSources, "rotation/menu pause also prevents new SE while document is visible");
step(100); assert.equal(media[0].volume, 0);
session.resume(); step(100);
assert.equal(media[0].paused, false);
assert(Math.abs(media[0].volume - .2 * .68 * .5) < 1e-9);
session.expire(); step(400);
assert(Math.abs(media[0].volume - .2 * .68 * .1) < 1e-9, "GAME OVER dims the continue music");
audio.applyVolumes();
assert(Math.abs(media[0].volume - .2 * .68 * .1) < 1e-9, "settings preserve the GAME OVER fade");
const mutedStart = sources.length;
config.seVolume = 0; session.count(2); session.choose("quit", "canvas"); session.voice("tsumugi");
session.tick();
assert.equal(sources.length, mutedStart, "SE volume zero creates no audible sources");
config.bgmVolume = 0; audio.applyVolumes(); step(300);
assert.equal(media[0].volume, 0, "fade never restores a muted BGM");
config.seVolume = .5;
for (const key of ["mute", "muted"]) {
  config[key] = true;
  session.tick(); session.count(5); session.voice("sumi");
  assert.equal(sources.length, mutedStart, `${key} suppresses CONTINUE SE`);
  config[key] = false;
}
session.setEnabled(false);
session.tick(); session.count(0); session.voice("sumi");
assert.equal(sources.length, mutedStart, "soundEffects=false suppresses all CONTINUE SE");
config.seVolume = 0; // restore the BGM-only fixture for the prepared-media checks below
session.cleanup(); session.cleanup(); step(300);
await Promise.resolve();
assert.equal(media[0].paused, true);
assert(sources.every(source => source.stops.at(-1) === undefined), "cleanup stops even future scheduled SE");
const stoppedStart = sources.length;
session.beat(); session.count(5); session.choose("retry", "shark"); session.voice("sumi");
session.tick();
assert.equal(sources.length, stoppedStart, "destroyed session cannot schedule SE");
config.bgmVolume = .4;
audio.playBgm("tonari"); step(1500);
assert.equal(media[1].volume, .4, "continue duck/pause never leaks to the next scene");
assert.equal(contexts, 1);
assert.equal(await audio.preloadBgm("bgm_continue_urgent"), true);
const warmed = media.at(-1), mediaCount = media.length;
const readySession = audio.createContinueAudio(); readySession.start(); step(200);
assert.equal(media.length, mediaCount, "prepared music must reuse its playable element");
assert.equal(warmed.paused, false);
assert.equal(warmed.volume, .4 * .68, "continue music reaches its volume promptly");
readySession.cleanup(); step(300);
Audio.fail = true;
assert.equal(await audio.preloadBgm("bgm_continue_urgent"), false);
const failed = media.at(-1);
const fallbackSession = audio.createContinueAudio(); fallbackSession.start();
assert.equal(failed.paused, undefined, "unavailable external music must not start late over the countdown");
fallbackSession.cleanup();
console.log("PASS: shared AudioContext, countdown, talking blip, pitch/duck/settings, GAME OVER mix, pause, mute, scheduled-SE cleanup, no leaked gain, prepared media reuse and fallback");

// #573: exercise the actual daily and CONTINUE paths, including their shared volume graph.
config.seVolume = 1; config.bgmVolume = 0; config.voiceBlip = true;
audio.applyVolumes();
const talking = audio.createContinueAudio();
const oldPitches = { naru: 420, adam: 330, minto: 1350, oneesan: 980, tsumugi: 1100,
  rio: 760, pakki: 900, sensu: 280, uezono: 380, dr_charcoal: 520, salaryman: 360,
  ageha: 1200, mashiro: 880, samechan: 1250, unknown: 600 };
function blip(play, speaker, random) {
  const oldRandom = Math.random;
  Math.random = () => random;
  const start = sources.length;
  try { play(speaker); } finally { Math.random = oldRandom; }
  assert.equal(sources.length, start + 1);
  return sources.at(-1);
}
function peak(source) { return source.output.gain.peak; }
for (const [path, play] of [["daily", audio.SE.blip], ["continue", speaker => talking.voice(speaker)]]) {
  for (const random of [0, .5, 1]) {
    for (const [speaker, pitch] of Object.entries({ ...oldPitches, hajime: 440, sumi: 300 })) {
      const source = blip(play, speaker, random);
      assert.equal(source.frequency.value, pitch * (.95 + random * .1), `${path}: ${speaker} pitch/jitter`);
      assert.equal(peak(source), speaker === "sumi" ? .09 : .06, `${path}: only Sumi gains volume`);
      assert.equal(source.type, path === "daily" && speaker === "pakki" ? "square" : "triangle");
      assert.equal(source.stops[0], path === "daily" ? .065 : .06, "short envelope remains unchanged");
    }
  }
  config.voiceBlip = false;
  const generic = blip(play, "sumi", .5);
  assert.equal(generic.frequency.value, 1800);
  assert.equal(peak(generic), .03, "generic typing sound remains unchanged");
  config.voiceBlip = true;
  for (const volume of [1, .25, 0]) {
    config.seVolume = volume; audio.applyVolumes();
    const start = sources.length;
    play("sumi");
    if (path === "continue" && volume === 0) { assert.equal(sources.length, start); continue; }
    const source = sources.at(-1);
    let output = source.output, level = 1;
    while (output?.gain) { level *= output === source.output ? peak(source) : output.gain.value; output = output.output; }
    assert.equal(output, destination,
      "voice reaches the existing destination through SE and master gains");
    assert(Math.abs(level - .09 * volume) < 1e-12, `${path}: existing SE/master graph controls output`);
    assert(level <= .09, "voice retains headroom at full SE volume");
  }
  config.seVolume = 1;
  for (const key of ["mute", "muted"]) {
    config[key] = true; audio.applyVolumes();
    const start = sources.length; play("sumi");
    if (path === "continue") assert.equal(sources.length, start);
    else assert.equal(sources.at(-1).output.output.gain.value, 0, `${key}: daily SE bus is silent`);
    config[key] = false; audio.applyVolumes();
  }
}
talking.cleanup();
console.log("PASS: hajime/sumi tuning, unchanged other speakers/generic blips, both voice paths and shared SE/master/mute routing");

// 同じ SE バス上で雨を切り替える。地図を開き直したり、会話の間だけ下げてもループを増やさない。
const rainStart = sources.length;
audio.setRainAmbience("outdoor", "map");
const beds = () => sources.slice(rainStart).filter(s => s.loop);
assert.equal(beds().length, 2);
assert(beds().every(s => s.buffer.numberOfChannels === 2));
assert.notEqual(beds()[0].buffer.duration, beds()[1].buffer.duration);
const filter = beds()[0].output.output;
const normal = filter.output.gain.value;
const outside = filter.frequency.value;
assert(normal > 0);
audio.setRainAmbience("indoor", "cafe", true);
assert(filter.frequency.value < outside);
assert.equal(filter.output.gain.value, normal / 2);
const cafe = filter.frequency.value;
audio.setRainAmbience("indoor", "home");
assert(filter.frequency.value < cafe);
assert.equal(filter.output.gain.value, normal);
const beforeDrip = sources.length;
audio.playRainDrip();
assert.equal(sources.length, beforeDrip);
audio.setRainAmbience("outdoor", "temple");
audio.playRainDrip();
assert.equal(sources.length, beforeDrip + 1);
assert.equal(beds().length, 2);
config.mute = true;
audio.applyVolumes();
assert(sources.slice(rainStart).every(s => s.stops.length === 1));
config.mute = false;
audio.applyVolumes();
assert.equal(beds().length, 4);
assert.equal(beds()[2].buffer, beds()[0].buffer);
// 屋外の葉音・駅前の舗装・車窓・店内を移っても、共通の遠雨と路面を鳴らし直さない。
const hear = (mode, place) => {
  audio.setRainAmbience(mode, place);
  sources.at(-1).onended();
  const sample = sources.at(-1).buffer.getChannelData(0);
  assert(sample.every(Number.isFinite) && sample.some(x => x !== 0), place);
  assert.equal(beds().length, 4);
  return beds()[2].output.output.frequency.value;
};
const station = hear("outdoor", "station");
const paving = beds()[3].output.gain.value;
const park = hear("outdoor", "park");
assert(park > cafe && park < station && beds()[3].output.gain.value < paving);
const shop = hear("indoor", "window");
const train = hear("indoor", "train");
const inside = hear("indoor", "indoor");
assert(inside < train && train < shop && shop < cafe);
audio.setRainAmbience(null);
assert(beds().every(s => s.stops.length === 1));
console.log("PASS: rain layers, map / cafe / home, dialogue gain, temple drip, mute and cache");

// #6429: VSは結果曲を流したまま選ぶため soundEffects=false で開く。
// 無効なCONTINUE音声は、開始・選択・一時停止・離脱のどこでも結果曲へ触れない。
config.bgmVolume = .5; config.seVolume = 1; audio.applyVolumes();
audio.playBgm("tonari"); step(1500);
assert.equal(audio.currentBgm(), "tonari");
const resultMedia = media.length, resultSources = sources.length;
const resultEl = media.find(el => el.src === "/tonari.mp3" && el.paused === false) || media.at(-1);
const resultVolume = resultEl.volume;
const silent = audio.createContinueAudio({ enabled: false });
silent.start(); silent.title(); silent.tick(); silent.count(3);
silent.quiet(); silent.choose("retry", "scan"); silent.expire();
silent.pause(); silent.resume(); silent.cleanup(); step(500);
assert.equal(audio.currentBgm(), "tonari", "soundEffects=false must not replace the result BGM");
assert.equal(media.length, resultMedia, "soundEffects=false must not load continue BGM");
assert.equal(sources.length, resultSources, "soundEffects=false must not emit CONTINUE SE");
assert.equal(resultEl.paused, false, "soundEffects=false must not pause the result BGM");
assert.equal(resultEl.volume, resultVolume, "soundEffects=false must not duck the result BGM");
console.log("PASS: soundEffects=false keeps the result BGM through the whole CONTINUE lifecycle");
