// Production audio module: decode/cache, missing files, mute, held draws and late loads.
// node --experimental-vm-modules remake/test/recorded_se.mjs
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import fs from "node:fs/promises";
import vm from "node:vm";

const code = await fs.readFile(new URL("../js/core/audio.js", import.meta.url), "utf8");
async function boot({ fail = false, deferred = false, now = () => 0 } = {}) {
  const config = { seVolume: .6, bgmVolume: .5 };
  const sources = [], requests = [], intervals = new Map(), timers = new Map(), listeners = new Map(), bytes = new Map();
  let serial = 0, oscillatorCount = 0, release, audioContext;
  const gate = deferred ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  class Param {
    value = 0;
    setValueAtTime(v) { this.value = v; }
    linearRampToValueAtTime(v) { this.value = v; }
    exponentialRampToValueAtTime(v) { this.value = v; }
    setTargetAtTime(v) { this.value = v; }
    cancelScheduledValues() {}
  }
  class Node {
    gain = new Param(); frequency = new Param(); Q = new Param(); playbackRate = new Param(); stops = [];
    connect(node) { this.destination = node; return node; }
    disconnect() { this.disconnected = true; }
    start(at = 0) { this.startedAt = at; sources.push(this); }
    stop(t) { this.stops.push(t); if (!t) this.onended?.(); }
  }
  class AudioContext {
    constructor() { audioContext = this; }
    state = "running"; currentTime = 0; sampleRate = 8000; destination = {};
    createGain() { return new Node(); }
    createBiquadFilter() { return new Node(); }
    createOscillator() { oscillatorCount++; return new Node(); }
    createBufferSource() { return new Node(); }
    createBuffer(_channels, length, sampleRate) {
      const samples = new Float32Array(length);
      return { duration: length / sampleRate, getChannelData: () => samples };
    }
    async decodeAudioData(buffer) { return { file: bytes.get(buffer), duration: 1.28 }; }
    addEventListener() {}
  }
  const document = { hidden: false, addEventListener: (type, fn) => listeners.set(type, fn) };
  const context = vm.createContext({ document, window: { AudioContext }, performance: { now }, console, Math, Promise, Date, AbortController, TextDecoder, crypto: webcrypto,
    setTimeout: fn => { const id = ++serial; timers.set(id, fn); return id; }, clearTimeout: id => timers.delete(id),
    setInterval: fn => { const id = ++serial; intervals.set(id, fn); return id; }, clearInterval: id => intervals.delete(id),
    fetch: async url => {
      requests.push(url); await gate;
      if (fail === true || (fail && url.endsWith(fail))) return { ok: false, status: 404 };
      const b = await fs.readFile(new URL(url, new URL("../", import.meta.url)));
      const data = b.buffer.slice(b.byteOffset, b.byteOffset+b.byteLength); bytes.set(data, url.split("/").at(-1));
      return { ok: true, arrayBuffer: async () => data };
    },
  });
  const module = new vm.SourceTextModule(code, { context });
  await module.link(specifier => {
    const exports = specifier.endsWith("state.js") ? { config } : { bgmUrl: () => null };
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
    }, { context });
  });
  await module.evaluate();
  return { audio: module.namespace, config, document, sources, requests, intervals, timers, release,
    oscillators: () => oscillatorCount,
    context: () => audioContext,
    visibility(hidden) { document.hidden = hidden; listeners.get("visibilitychange")(); },
  };
}

{
  const { audio, config, sources, requests, visibility } = await boot();
  audio.SE.steamFire("laser");
  assert.equal(sources.length, 0, "steam respects autoplay permissions");
  audio.unlockAudio({ warm: false });
  audio.SE.prepareSteam();
  const kinds = ["shot", "volley", "light-bar", "charge", "laser"];
  for (const kind of kinds) audio.SE.steamFire(kind);
  audio.SE.steamHit();
  audio.SE.steamGraze();
  assert.equal(sources.length, 7, "each layered cue uses one source");
  const buffers = sources.map(source => source.buffer);
  assert.equal(new Set(buffers).size, 7);
  for (const buffer of buffers) {
    const samples = buffer.getChannelData(0);
    assert(samples.every(Number.isFinite));
    const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
    assert(peak >= .2 && peak < .65, "audible cue with mix headroom");
    assert(Math.abs(samples[0]) < .001 && Math.abs(samples.at(-1)) < .001, "no hard cut at either end");
  }
  const [shot, volley, bar, charge, laser, hit, graze] = buffers;
  assert(shot.duration < volley.duration && bar.duration > shot.duration);
  assert(charge.duration > volley.duration && laser.duration > charge.duration);
  assert(hit.duration > graze.duration);
  audio.SE.steamFire("volley", false);
  assert.equal(sources.at(-1).buffer, volley, "follow-up beats reuse the sample");
  assert(sources.at(-1).playbackRate.value < 1, "follow-up differs from first beat");
  sources.at(-1).onended();
  assert(sources.at(-1).disconnected);
  config.mute = true;
  audio.SE.steamFire("laser");
  config.mute = false;
  visibility(true);
  audio.SE.steamHit();
  assert.equal(sources.length, 8, "muted and hidden gameplay remain silent");
  assert.equal(requests.length, 0, "steam sounds work without downloads");
  console.log("PASS steam: distinct PCM, sample reuse and cleanup, autoplay/mute/visibility and no network");
}

{
  const { audio, sources, requests, config, visibility, context } = await boot();
  audio.SE.slotFinale("big");
  assert.equal(sources.length, 0, "slot music respects autoplay");
  audio.unlockAudio({ warm: false });
  for (const play of [audio.SE.slotBoot, audio.SE.slotFlight, ...["freeze", "big", "reg"].map(kind => () => audio.SE.slotFinale(kind))]) {
    const first = sources.length;
    play();
    const voices = sources.slice(first);
    assert(voices.length > 1 && voices.some(v => v.startedAt > context().currentTime + .9), "slot score schedules its later notes");
    context().currentTime += .1;
    visibility(true);
    assert(voices.every(v => v.stops.at(-1) <= context().currentTime + .026), "hidden slot score is cancelled, including future notes");
    play();
    assert.equal(sources.length, first + voices.length, "hidden slot does not start new music");
    visibility(false);
  }
  config.mute = true;
  const count = sources.length;
  audio.SE.slotPowerLoss();
  audio.SE.slotFinale("reg");
  assert.equal(sources.length, count);
  assert.equal(requests.length, 0);
  console.log("PASS slot music: five original scores, autoplay, cancellation, mute, no downloads");
}

{
  const { audio, config, sources } = await boot();
  audio.unlockAudio({ warm: false });
  await audio.preloadSe();
  const vs = audio.createVersusAudio();
  config.mute = true;
  vs.entrance(0);
  assert.equal(sources.length, 0);
  config.mute = false;
  vs.entrance(0);
  vs.entrance(1);
  vs.clash();
  const beforeArc = sources.length;
  vs.arc();
  const winds = sources.filter(s => s.buffer.file === "ui_whoosh.wav");
  assert.equal(winds.length, 2);
  assert(winds[0].playbackRate.value < winds[1].playbackRate.value);
  assert(sources.some(s => s.buffer.file === "cue_drum.wav"));
  assert(sources.slice(beforeArc).some(s => !s.buffer.file), "synthesis covers lightning while loading");
  const playing = sources.length;
  vs.stop();
  assert(sources.every(s => s.stops.length), "skip stops recordings and scheduled noise");
  vs.arc();
  vs.exit();
  assert.equal(sources.length, playing, "late cues stay silent after skip");
  console.log("PASS VS: entrances, impact, mute and skip");
}

{
  const { audio, config, sources, requests, timers } = await boot();
  audio.unlockAudio({ warm: false });
  audio.duckBgm(.5);
  await audio.preloadVersusAudio(3);
  assert.equal(sources.length, 0, "preloading during entrances stays silent");
  const vs = audio.createVersusAudio(3);
  await vs.ready;
  assert.equal(requests.length, 6, "load one score and five cues for a tournament");
  assert.equal(timers.size, 0, "clear the preload deadline");
  vs.start();
  vs.start(); // 重ねて呼ばれても二重にミュートしない
  vs.crest();
  vs.entrance(0);
  vs.clash();
  vs.arc();
  assert.deepEqual(sources.map(s => s.buffer.file), ["score-3.mp3", "charge.mp3", "crest.mp3", "rush.mp3", "impact.mp3", "arc.mp3"]);
  assert.equal(audio.bgmDuckLevel(), 0, "do not mix two songs");
  for (const fn of timers.values()) fn(); // 会場曲のフェード完了
  const score = sources[0];
  config.bgmVolume = config.seVolume = 1;
  audio.applyVolumes();
  vs.clash();
  assert(.8 * score.destination.gain.value + .9 * sources.at(-1).destination.gain.value <= 1,
    "leave headroom for simultaneous peaks at maximum settings");
  config.seVolume = 0;
  config.bgmVolume = .3;
  audio.applyVolumes();
  assert.equal(score.destination.gain.value, .3, "music follows BGM even when SE is off");
  assert.equal(score.stops.length, 0);
  config.muted = true;
  audio.applyVolumes();
  assert.equal(score.destination.gain.value, 0);
  vs.stop();
  assert.equal(audio.bgmDuckLevel(), .5, "skip restores the previous mix");
  assert(sources.every(s => s.stops.length));
  assert.equal(timers.size, 0);
  config.muted = false;
  audio.applyVolumes();
  const duel = audio.createVersusAudio();
  await duel.ready;
  duel.start();
  assert.equal(sources.at(-1).buffer.file, "score-duel.mp3");
  audio.playBgm("new-scene");
  duel.stop();
  assert.equal(audio.bgmDuckLevel(), 1, "closing the old VS cannot change the new scene");
  assert.equal(sources.at(-1).stops.length, 1);
  console.log("PASS VS: recorded tournament cues, score volume, mute, skip and scene change");
}

for (const chapter of [1, 2, 3, 4]) {
  const { audio, sources, requests, config, context } = await boot();
  audio.unlockAudio({ warm: false });
  const score = `score-${chapter}.mp3`, cup = `cup-${chapter}.mp3`;
  await audio.preloadVersusAudio(chapter, { rushOnly: true });
  assert.deepEqual(requests.map(r => r.split("versus/").at(-1)), [
    score, "rush.mp3", "calls/" + cup, "calls/battle.mp3", "calls/start.mp3",
  ]);
  const vs = audio.createVersusAudio(chapter, { rushOnly: true });
  await vs.ready;
  assert.equal(requests.length, 5, "reuse the score, wind and all three tournament calls from the entrance");
  const clock = context();
  clock.currentTime = 12;
  vs.start();
  assert.deepEqual(sources.map(s => s.buffer.file), [score], "the clock opens without a charge sound or a call");
  assert.equal(sources[0].startedAt, 12);
  // 第4章だけ画面が遅れた想定。大会名が主旋律に遅れても、後の二声は曲の拍からずらさない。
  clock.currentTime += chapter === 4 ? 1.07 : .86;
  config.mute = true;
  assert.equal(vs.announce(), false);
  config.mute = false;
  assert.equal(vs.announce(), true);
  assert.equal(vs.announce(), false, "announce each cue only once");
  const calls = sources.slice(1);
  assert.deepEqual(calls.map(s => [s.buffer.file, Math.round((s.startedAt - sources[0].startedAt) * 1000)]), [
    [cup, chapter === 4 ? 1070 : 1000], ["battle.mp3", 4440], ["start.mp3", 5600],
  ]);
  clock.currentTime = sources[0].startedAt + 3.7;
  vs.entrance(1, 3.9);
  assert.equal(sources.at(-1).buffer.file, "rush.mp3");
  assert.equal(sources.at(-1).startedAt, sources[0].startedAt + 3.9);
  vs.stop();
  assert(sources.every(s => s.stops.length));
  assert(calls.slice(1).every(s => s.stops.at(-1) < s.startedAt), "skip cancels Battle and Start before playback");
}

for (const fail of ["calls/battle.mp3", "calls/start.mp3", false]) {
  const { audio, sources, context } = await boot({ fail });
  audio.unlockAudio({ warm: false });
  const vs = audio.createVersusAudio(1, { rushOnly: true });
  await vs.ready;
  vs.start();
  context().currentTime = fail ? .9 : 3.8;
  assert.equal(vs.announce(), true);
  assert.deepEqual(sources.map(s => s.buffer.file), ["score-1.mp3", "cup-1.mp3"],
    "keep the title without an incomplete or overlapping Battle Start");
  vs.stop();
}

{
  const { audio, sources, requests, config } = await boot();
  audio.unlockAudio({ warm: false });
  config.seVolume = 0;
  await audio.preloadVersusAudio(1, { rushOnly: true });
  assert.deepEqual(requests.map(r => r.split("/").at(-1)), ["score-1.mp3"], "SE off skips the calls and wind");
  config.seVolume = .6;
  const vs = audio.createVersusAudio(1, { rushOnly: true });
  await vs.ready;
  vs.start();
  vs.stop();
  assert.equal(vs.announce(), false, "do not announce a skipped tournament");
  assert.deepEqual(sources.map(s => s.buffer.file), ["score-1.mp3"]);
}

{
  const { audio, config, requests, sources } = await boot();
  config.bgmVolume = 0;
  audio.unlockAudio({ warm: false });
  const duel = audio.createVersusAudio();
  await duel.ready;
  assert.deepEqual(requests.map(r => r.split("/").at(-1)), ["rush.mp3", "impact.mp3", "arc.mp3"]);
  duel.start();
  duel.clash();
  assert.deepEqual(sources.map(s => s.buffer.file), ["impact.mp3"]);
  assert.equal(audio.bgmDuckLevel(), 1);
  duel.stop();
}

{
  const { audio, sources } = await boot({ fail: true });
  audio.unlockAudio({ warm: false });
  const vs = audio.createVersusAudio(2);
  await vs.ready;
  vs.start();
  vs.clash();
  assert.equal(audio.bgmDuckLevel(), 1, "missing score leaves the stage track playing");
  assert(sources.length > 0 && sources.every(s => !s.buffer.file), "failed cue downloads keep synthesized fallback");
  vs.stop();
}

{
  const { audio, sources, requests, config, visibility } = await boot();
  const cue = audio.createCraftRankCue();
  await cue.warm("C");
  await cue.play("D");
  assert.equal(requests.length, 0, "rank calls wait for user unlock");
  audio.unlockAudio({ warm: false });
  await cue.warm("C");
  await cue.warm(undefined); // SSSに到達、次の段がない
  assert.equal(sources.length, 0);
  await cue.play("C");
  assert.equal(requests.length, 1, "reuse prefetched audio");
  assert(requests[0].endsWith("craft_rank/ice-blend/C.mp3"), "prefetch the selected blend for the first promotion");
  await cue.play("B");
  assert(sources[0].stops.length, "the next promotion fades the previous call");
  assert.deepEqual(sources.map(s => s.buffer.file), ["C.mp3", "B.mp3"]);
  config.mute = true;
  await cue.warm("A");
  await cue.play("A");
  config.mute = false;
  visibility(true);
  await cue.play("A");
  visibility(false);
  assert.equal(requests.length, 2, "mute and hidden tabs skip rank audio requests");
  for (const grade of ["D", "A", "S", "SS", "SSS"]) await cue.play(grade);
  cue.stop();
  assert.deepEqual(requests.map(url => url.split("craft_rank/").at(-1)), [
    "ice-blend/C.mp3", "ice-blend/B.mp3", "ice/D.mp3", "ice-blend/A.mp3",
    "ice-blend/S.mp3", "ice-blend/SS.mp3", "ice-blend/SSS.mp3",
  ], "only the opening D keeps the previous ICE voice");
  assert.equal(sources.length, 7);
  assert(sources.every(s => s.stops.length));
}

{
  const { audio, sources, requests, config, context } = await boot();
  audio.unlockAudio({ warm: false });
  for (const take of ["ice", "edge", "growl", "../invalid"]) {
    const cue = audio.createCraftRankCue(take);
    await cue.warm("B");
    await cue.play("B");
    assert(requests.at(-1).endsWith("craft_rank/" + (take === "../invalid" ? "" : take + "/") + "B.mp3"));
    cue.stop();
  }
  await audio.SE.prepareRankImpacts();
  assert.equal(sources.length, 4);
  audio.SE.rankImpact("surge");
  audio.SE.rankImpact("surge");
  audio.SE.rankImpact("fall");
  audio.SE.rankImpact("leap");
  config.mute = true;
  context().currentTime += 1;
  audio.SE.rankImpact("surge");
  assert.deepEqual(sources.slice(4).map(s => s.buffer.file), ["surge.mp3", "fall.mp3", "leap.mp3"]);
}

for (const stale of ["stop", "late", "newer"]) {
  let ms = 0;
  const { audio, sources, release } = await boot({ deferred: true, now: () => ms });
  audio.unlockAudio({ warm: false });
  const cue = audio.createCraftRankCue();
  const first = cue.play("A");
  if (stale === "stop") cue.stop();
  if (stale === "late") ms += 600;
  const next = stale === "newer" ? cue.play("S") : null;
  release();
  await Promise.all([first, next]);
  assert.deepEqual(sources.map(s => s.buffer.file), next ? ["S.mp3"] : [], `discard stale rank call: ${stale}`);
}
console.log("PASS craft rank: all calls, prefetch, replacement, stop, mute, visibility and late loads");

{
  const { audio, config, sources, timers, requests } = await boot();
  audio.unlockAudio({ warm: false });
  config.seVolume = 0;
  assert.equal(audio.createEntryCalls(["hajime"]), null);
  assert.equal(requests.length, 0);
  config.seVolume = .7;
  const calls = audio.createEntryCalls(["ayatori"]);
  await Promise.all([calls.ready, audio.loadSeBuffer("versus/calls/ayatori.mp3")]);
  assert.equal(timers.size, 0, "both network timeouts cleared before testing the card timers");
  calls.play(0, { isConnected: true });
  timers.values().next().value();
  assert.equal(sources[0].buffer.file, "entry-1.mp3");
  calls.stop();
  assert.equal(timers.size, 0, "skip cancels the pending name");
  assert.equal(sources[0].stops.length, 1, "skip stops the number");
  calls.play(0, { isConnected: false });
  for (const fn of timers.values()) fn();
  assert.equal(sources.length, 1, "no audio after leaving the card");
  calls.stop();
}

for (const elapsed of [.86, 1.05]) {
  const { audio, sources, config, context, requests } = await boot();
  audio.unlockAudio({ warm: false });
  config.bgmVolume = 0;
  const vs = audio.createVersusAudio(null, { rushOnly: true, duel: ["hajime", "shisha_9000"] });
  await vs.ready;
  assert.deepEqual(requests.map(r => r.split("versus/").at(-1)), [
    "rush.mp3", "calls/hajime.mp3", "calls/versus.mp3", "calls/shisha_9000.mp3", "calls/battle.mp3", "calls/start.mp3",
  ]);
  const clock = context();
  clock.currentTime = 20;
  vs.start();
  assert.equal(sources.length, 0, "wait for the shutter to open");
  clock.currentTime += elapsed;
  config.mute = true;
  assert.equal(vs.announce(), false);
  config.mute = false;
  assert.equal(vs.announce(), true);
  assert.equal(vs.announce(), false, "never schedule the same duel twice");
  const first = elapsed > 1 ? 1050 : 1000;
  assert.deepEqual(sources.map(s => [s.buffer.file, Math.round((s.startedAt - 20) * 1000)]), [
    ["hajime.mp3", first], ["versus.mp3", first + 800], ["shisha_9000.mp3", first + 1600],
    ["battle.mp3", 4440], ["start.mp3", 5600],
  ]);
  clock.currentTime += .4;
  vs.stop();
  assert(sources.every(s => s.stops.length), "skip stops both playing and scheduled calls");
  assert(sources.slice(1).every(s => s.stops.at(-1) < s.startedAt));
  vs.announce();
  assert.equal(sources.length, 5);
}

// 幕が遅れて名前が最後の立ち絵にずれ込むときは、開始の合図だけを拍に合わせる。
{
  const { audio, sources, context } = await boot();
  audio.unlockAudio({ warm: false });
  const vs = audio.createVersusAudio(null, { rushOnly: true, duel: ["hajime", "naru"] });
  await vs.ready;
  vs.start();
  context().currentTime = 3.2;
  assert.equal(vs.announce(), true);
  assert.deepEqual(sources.map(s => [s.buffer.file, Math.round(s.startedAt * 1000)]), [
    ["score-duel.mp3", 0], ["battle.mp3", 4440], ["start.mp3", 5600],
  ]);
  vs.stop();
}

// VSの穴あけは、位置が同じでも押す長さで結果音を変える。
{
  const { audio, sources, requests, config, visibility, context } = await boot();
  const punch = (depth, kind = "perfect") => audio.SE.foilPunch({ depth, kind }, true);
  punch("small");
  assert.equal(sources.length, 0);
  audio.unlockAudio({ warm: false });
  const files = ["foil_puncture.wav", "hms_knock_02.wav", "camel_race/perfect_confirm.wav",
    "camel_race/good_confirm.wav", "camel_race/miss_error.wav"];
  audio.SE.foilPunchWarm(true);
  audio.SE.foilPunchWarm(true);
  assert.deepEqual(requests.slice().sort(), files.map(f => "../assets/audio/se/" + f).sort());
  await Promise.all(files.map(audio.loadSeBuffer));
  let previous;
  for (const [depth, kind, file, rate] of [
    ["small", "perfect", "perfect_confirm.wav", 1.2], ["small", "good", "good_confirm.wav", 1.16],
    ["small", "rough", "hms_knock_02.wav", 1.55], ["wide", "perfect", "hms_knock_02.wav", .96],
    ["shallow", "perfect", "miss_error.wav", 1.42], ["large", "perfect", "miss_error.wav", .68],
  ]) {
    const start = sources.length;
    context().currentTime += .15;
    punch(depth, kind);
    assert.deepEqual(sources.slice(start).map(s => s.buffer.file), ["foil_puncture.wav", file]);
    if (previous) assert.equal(previous.stops.at(-1), context().currentTime + .008);
    previous = sources.at(-1);
    assert.equal(previous.playbackRate.value, rate);
    assert.equal(previous.destination.destination.gain.value, config.seVolume);
  }
  const count = sources.length;
  config.mute = true; punch("large");
  config.mute = false; config.seVolume = 0; punch("small");
  config.seVolume = .4; visibility(true); punch("wide");
  assert.equal(sources.length, count);
  assert.equal(requests.length, files.length);
}
{
  const { audio, sources, release } = await boot({ deferred: true });
  audio.unlockAudio({ warm: false });
  for (const depth of ["small", "wide", "shallow", "large"]) audio.SE.foilPunch({ depth, kind: "perfect" }, true);
  assert.equal(sources.length, 4, "one fallback per unbuffered punch");
  assert.equal(new Set(sources.map(s => s.frequency.value)).size, 4);
  release();
  await audio.loadSeBuffer("camel_race/miss_error.wav");
  assert.equal(sources.length, 4, "late decoding must not replay a hole");
}
console.log("PASS VS foil: depth, timing, one response, prefetch, mute, volume, visibility and late decode");

const loaded = await boot();
assert.equal(await loaded.audio.preloadSe(), false);
loaded.audio.preloadBubbling();
loaded.audio.SE.click();
assert.equal(loaded.sources.length, 0, "no recorded playback before a user unlock");
assert.equal(loaded.requests.length, 0);
loaded.audio.unlockAudio();
loaded.audio.preloadBubbling();
for (const file of ["water_loop.wav", "water_end.wav"]) assert(loaded.requests.includes("../assets/audio/se/" + file));
assert.equal(await loaded.audio.preloadSe(), true);
assert.equal(loaded.requests.length, new Set(loaded.requests).size, "concurrent warmups fetch each file once");
assert.equal(loaded.timers.size, 0, "load timeout timers are cleaned up");
for (const [id, file, gain] of [
  // 章タイトルコール（2026-12-01）: 第1章もほかの章も同じ自作の音。ロード完了は小さく短い音
  ["ch1Title", "cue/chapter_call.wav", .42],
  ["chapterCall", "cue/chapter_call.wav", .42],
  ["loadingReady", "cue/loading_ready.wav", .25],
  ["whoosh", "ui_whoosh.wav", .35 * .36],
  ["reelBigBonus", "pakki_bonus_big.mp3", 1],
  ["reelRegBonus", "pakki_bonus_reg.mp3", 1.31],
]) {
  loaded.audio.SE[id]();
  const source = loaded.sources.at(-1);
  assert.equal(source.buffer.file, file.split("/").at(-1), id);
  assert.equal(source.destination.gain.value, gain, id);
  assert(loaded.requests.includes(`../assets/audio/se/${file}`), id);
}
// 自作の章タイトルコール・ロード完了の音は、作り方（asset_sources/music/chapter-call-sfx/build.py）の台帳と一致する。
for (const record of JSON.parse(await fs.readFile(new URL("../../asset_sources/music/chapter-call-sfx/game_files.json", import.meta.url), "utf8"))) {
  const data = await fs.readFile(new URL(`../../${record.file}`, import.meta.url));
  assert.equal(createHash("sha256").update(data).digest("hex"), record.sha256, `${record.file} matches the ledger`);
}
// 巻頭詩では通常のUI音を抑える間も、手動の送り音は鳴る。
const restorePoemAudio = loaded.audio.silenceBgm({ ui: true });
const beforeTextAdvance = loaded.sources.length;
loaded.audio.SE.textAdvance();
loaded.audio.SE.textAdvance();
assert.equal(loaded.sources.length, beforeTextAdvance + 1, "rapid text advance cues do not overlap");
assert.equal(loaded.sources.at(-1).buffer.file, "text_advance.wav");
assert.equal(loaded.sources.at(-1).destination.gain.value, .09);
restorePoemAudio();
for (const id of ["click", "select", "cancel", "whoosh", "jingle", "card", "phone", "doorbell", "coalSnip", "coalPlace", "foilPunch", "bubbling"]) loaded.audio.SE[id]();
assert.equal(loaded.oscillators(), 0, "loaded effects use decoded recordings");
assert(loaded.sources.every(source => source.buffer.file), "all effect files are present");
const firstGrab = loaded.sources.find(s => s.buffer.file.startsWith("coal_grab"));
loaded.audio.SE.coalSnip();
assert.notEqual(loaded.sources.at(-1).buffer.file, firstGrab.buffer.file, "avoid immediately repeating a tong variant");
const voicesBefore = loaded.sources.length;
loaded.config.mute = true; loaded.audio.applyVolumes();
loaded.audio.SE.phone();
assert.equal(loaded.sources.length, voicesBefore);
assert(loaded.sources.every(s => s.stops.length), "muting stops already active recordings");
loaded.config.mute = false; loaded.audio.applyVolumes();

const stop = loaded.audio.startBubbling({ strength: .65 });
const loop = loaded.sources.at(-1);
assert.equal(loop.buffer.file, "water_loop.wav"); assert.equal(loop.loop, true);
const fullGain = loop.destination.gain.value / .65;
assert(Math.abs(loop.playbackRate.value-(.88+.12*.65)) < 1e-9);
const bus = loop.destination.destination;
assert.equal(bus.gain.value, .6, "recorded loop shares the existing SE volume bus");
loaded.config.seVolume = .25; loaded.audio.applyVolumes(); assert.equal(bus.gain.value, .25);
loaded.visibility(true);
assert(loop.stops.length, "hidden tabs stop water immediately");
const hiddenCount = loaded.sources.length; loaded.audio.SE.click(); assert.equal(loaded.sources.length, hiddenCount);
loaded.visibility(false);
assert.equal(loaded.sources.at(-1).buffer.file, "water_loop.wav", "visible held draw resumes");
loaded.config.muted = true; loaded.audio.applyVolumes();
const mutedCount = loaded.sources.length;
loaded.config.muted = false; loaded.audio.applyVolumes(); assert.equal(loaded.sources.length, mutedCount+1);
stop();
assert.equal(loaded.sources.at(-1).buffer.file, "water_end.wav", "a normal stop has one last bubble");
const stoppedCount = loaded.sources.length; stop(); loaded.visibility(true); loaded.visibility(false);
assert.equal(loaded.sources.length, stoppedCount, "a stopped draw never resumes or emits a second tail");
assert.equal(loaded.intervals.size, 0);
loaded.audio.duckBgm(.8);
const cancel = loaded.audio.startBubbling({ gain: 2.5, duck: .3 });
assert.equal(loaded.audio.bgmDuckLevel(), .8 * .3, "the close draw lowers the current music level");
loaded.visibility(true);
assert.equal(loaded.audio.bgmDuckLevel(), .8, "a paused draw releases the music");
loaded.visibility(false);
assert.equal(loaded.audio.bgmDuckLevel(), .8 * .3);
const interrupted = loaded.sources.at(-1);
assert(Math.abs(interrupted.destination.gain.value - fullGain * 2.5) < 1e-9, "the close draw keeps its gain on resume");
cancel({ tail: false });
assert.equal(loaded.audio.bgmDuckLevel(), .8, "leaving restores the previous music level");
assert(interrupted.stops.length, "leaving the scene stops the loop");
assert.equal(loaded.sources.at(-1), interrupted, "an interrupted draw has no final bubble");
loaded.audio.duckBgm(1);
const silentStop = loaded.audio.startBubbling(); loaded.config.seVolume = 0; loaded.audio.applyVolumes();
const silentCount = loaded.sources.length; silentStop(); assert.equal(loaded.sources.length, silentCount, "silent stop has no tail");

const failure = await boot({ fail: true }); failure.audio.unlockAudio();
assert.equal(await failure.audio.preloadSe(), false);
const attempts = failure.requests.length;
failure.audio.SE.click(); assert(failure.oscillators() > 0, "missing recordings keep the existing synthetic fallback");
const beforeStamp = failure.oscillators();
failure.audio.SE.introImpact({ brief: true });
assert.equal(failure.oscillators(), beforeStamp + 1, "a missing drum uses one existing stamp on the reveal");
await failure.audio.preloadSe(); assert.equal(failure.requests.length, attempts, "failed requests are backed off");
const stopFallback = failure.audio.startBubbling(); assert.equal(failure.intervals.size, 1);
failure.config.mute = true; failure.audio.applyVolumes(); assert.equal(failure.intervals.size, 0);
stopFallback(); assert.equal(failure.intervals.size, 0);

const slow = await boot({ deferred: true }); slow.audio.unlockAudio();
const stopSlow = slow.audio.startBubbling(); assert.equal(slow.intervals.size, 1);
stopSlow(); slow.release(); await slow.audio.preloadSe();
await Promise.resolve();
assert(!slow.sources.some(source => source.buffer?.file), "late decoding cannot replay a completed draw");
assert.equal(slow.intervals.size, 0);
console.log("PASS: recorded files, cache, user unlock, mute/volume, variants, water loop/tail, visibility/resume, failed-file fallback/backoff, late-load cancellation");

const intro = await boot();
intro.audio.SE.introImpact();
assert.equal(intro.sources.length, 0, "intros require user unlock");
intro.audio.unlockAudio(); await intro.audio.preloadSe();
intro.context().currentTime = 2;
for (const brief of [false, true]) {
  const before = intro.sources.length;
  intro.audio.SE.introImpact({ brief });
  const [drum, air] = intro.sources.slice(before);
  assert.deepEqual(intro.sources.slice(before).map(s => s.buffer.file), ["cue_drum.wav", "ui_whoosh.wav"]);
  assert.equal(drum.startedAt, 0, "the drum is immediate");
  assert.equal(air.startedAt, 2.025, "the air layer follows the impact");
  assert.equal(drum.destination.destination, air.destination.destination, "both layers use the SE bus");
  assert.equal(drum.stops[0] < 2.6, brief, "the brief fade ends inside the 600ms reveal");
}
const introCount = intro.sources.length;
intro.config.mute = true; intro.audio.applyVolumes(); intro.audio.SE.introImpact();
assert.equal(intro.sources.length, introCount, "mute blocks both layers");
console.log("PASS: intro impact layers, short timing, user unlock and mute");

// New LIME IDs use the same unlock/visibility/settings contract and SE bus.
const lime = await boot();
lime.audio.SE.phoneReceive(); lime.audio.SE.phoneSend();
assert.equal(lime.sources.length, 0, "new synthetic IDs cannot unlock audio themselves");
lime.audio.unlockAudio(); await lime.audio.preloadSe();
lime.audio.playSe("phone_receive");
assert.deepEqual(lime.sources.slice(-2).map(s => s.frequency.value), [880, 1320]);
const receiveBus = lime.sources.at(-1).destination.destination;
const receivedCount = lime.sources.length;
lime.audio.SE.phoneReceive();
assert.equal(lime.sources.length, receivedCount, "simultaneous notices do not stack receive sounds");
lime.context().currentTime += .3;
lime.audio.SE.phoneReceive(); assert.equal(lime.sources.length, receivedCount + 2, "later messages still sound");
lime.audio.playSe("phone_send");
assert.equal(lime.sources.at(-1).frequency.value, 990);
assert.equal(lime.sources.at(-1).destination.destination, receiveBus);
assert.equal(receiveBus.gain.value, .6);
for (const setting of ["mute", "muted", "seVolume", "hidden"]) {
  lime.context().currentTime += 1;
  const before = lime.sources.length;
  if (setting === "hidden") lime.document.hidden = true;
  else lime.config[setting] = setting === "seVolume" ? 0 : true;
  lime.audio.SE.phoneReceive(); lime.audio.SE.phoneSend();
  assert.equal(lime.sources.length, before, setting + " blocks both LIME sounds");
  if (setting === "hidden") lime.document.hidden = false;
  else lime.config[setting] = setting === "seVolume" ? .6 : false;
}
lime.audio.SE.phone(); assert.equal(lime.sources.at(-1).buffer.file, "lime_glass.wav", "legacy phone remains recorded");
console.log("PASS: LIME send/receive identity, SE bus, unlock, hidden, mute/muted/zero volume and legacy phone");

lime.context().currentTime += 1;
lime.context().state = "suspended";
const suspendedCount = lime.sources.length;
lime.audio.SE.phoneReceive(); lime.audio.SE.phoneSend();
assert.equal(lime.sources.length, suspendedCount, "suspended context blocks new sounds");
