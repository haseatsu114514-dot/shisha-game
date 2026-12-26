// 卓の音。録音（CC0・仮、js/trpg/audio-cues.js）を優先し、未読込・取得失敗の種類は合成音で補う。
// 音量は設定の効果音音量・ミュートに従う（既定0.7で等倍）。BGM はテーマ別の曲を core/audio.js の playBgm で流し、
// 卓を閉じたら入る前の曲へ戻す。BGM がある間は合成の環境音（ノイズ＋持続音）は鳴らさない。
import { config } from "../core/state.js";
import { playBgm, currentBgm, silenceBgm, stopBgm } from "../core/audio.js";
import { TRPG_SE, TRPG_THEME_BGM } from "./audio-cues.js";

const SE_BASE = new URL("../../../assets/audio/se/trpg/", import.meta.url);
const seLevel = () => config.mute || config.muted ? 0 : Math.max(0, Math.min(1.5, Number(config.seVolume ?? .7) / .7));

// 実際の再生ゲインを含む波形を、既定SE音量で測って求めた補正倍率。
// K特性付き50msの音量とピークで調整し、静かな背景音や連打する操作音は控えめにする。
const RECORDED_SE_GAIN = Object.freeze({
  "book_open.wav": 1.18,
  "card_place_01.wav": 1.21,
  "card_place_02.wav": 1.47,
  "card_slide_01.wav": 1.4,
  "card_slide_02.wav": 1.41,
  "dice_shake.wav": 1.7,
  "dice_throw_01.wav": 1.72,
  "dice_throw_02.wav": 1.43,
  "dice_throw_03.wav": 1.65,
  "die_throw_01.wav": 1.46,
  "die_throw_02.wav": 1.97,
  "jingle_critical.wav": 0.66,
  "jingle_ending.wav": 0.76,
  "jingle_fumble.wav": 0.65,
  "jingle_mixed.wav": 0.84,
  "jingle_success.wav": 0.69,
  "jingle_trouble.wav": 0.77,
  "page_flip_01.wav": 3.05,
  "page_flip_02.wav": 3.01,
});

const SYNTH_SE_GAIN = Object.freeze({
  beat: 1.47,
  boom: 1.18,
  card: 3.98,
  chip: 3.22,
  clear: 2.6,
  clue: 3.09,
  crack: 1.36,
  critical: 2.18,
  "critical-hit": 1.36,
  die: 1.79,
  ending: 3.3,
  fumble: 3.73,
  mixed: 3.63,
  open: 3.98,
  page: 3.98,
  rethrow: 3.82,
  roll: 3.98,
  shake: 3.98,
  short: 3.11,
  skill: 2.45,
  slam: 1.2,
  slip: 3.98,
  success: 2.18,
  tap: 2.69,
  tension: 1.5,
  trouble: 3.73,
  whoosh: 3.98,
});

export function createTrpgAudio(initialTheme = "harbor", buffers = new Map()) {
  let context = null, master = null, sampleBus = null, bed = [], voices = new Set();
  let bedBuffer = null, sampleLoad = null;
  let enabled = true, disposed = false, theme = initialTheme, bgmBefore, bgmTheme = null;
  const lastSample = new Map();
  let synthGain = 1;
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  function syncLevel() {
    if (!master) return;
    master.gain.value = .42 * seLevel(); sampleBus.gain.value = .9 * seLevel();
  }
  function ensureContext() {
    if (context || disposed || !Audio) return context;
    context = new Audio();
    master = context.createGain(); master.connect(context.destination);
    sampleBus = context.createGain(); sampleBus.connect(context.destination);
    syncLevel();
    return context;
  }
  // 19本を一斉に取りに行くと、遅い回線で絵本や立ち絵の通信枠まで塞いでしまう。
  // 入店中は復帰した卓でもデコード済みの録音だけを再利用。未取得・取得失敗時は合成音で進める。
  function loadSamples() {
    if (sampleLoad || disposed || !enabled || !seLevel() || !context?.decodeAudioData || typeof fetch !== "function") return;
    sampleLoad = new AbortController();
    const { signal } = sampleLoad;
    const files = [...new Set(Object.values(TRPG_SE).flat())].filter(file => !buffers.has(file));
    async function worker() {
      while (files.length && !signal.aborted) {
        const file = files.shift();
        try {
          const response = await fetch(new URL(file, SE_BASE), { signal, priority: "low" });
          if (!response.ok || signal.aborted) continue;
          const data = await response.arrayBuffer();
          if (signal.aborted) return;
          const buffer = await context.decodeAudioData(data);
          if (!signal.aborted) buffers.set(file, buffer);
        } catch { /* 合成音で続ける */ }
      }
    }
    void worker();
    if (!globalThis.navigator?.connection?.saveData) void worker();
  }
  function cancelSamples() {
    sampleLoad?.abort(); sampleLoad = null;
  }
  function sample(kind, delay = 0, gain = 1) {
    const ready = (TRPG_SE[kind] || []).filter(file => buffers.has(file));
    if (!ready.length) return false;
    const choices = ready.length > 1 ? ready.filter(file => file !== lastSample.get(kind)) : ready;
    const file = choices[Math.floor(Math.random() * choices.length)];
    lastSample.set(kind, file);
    const source = context.createBufferSource(), g = context.createGain();
    source.buffer = buffers.get(file); g.gain.value = gain * (RECORDED_SE_GAIN[file] ?? 1);
    source.connect(g).connect(sampleBus); voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); g.disconnect(); };
    source.start(context.currentTime + delay);
    return true;
  }
  function syncBgm() {
    const key = TRPG_THEME_BGM[theme];
    if (disposed || !key || bgmTheme === theme) return;
    if (bgmBefore === undefined) bgmBefore = currentBgm();
    bgmTheme = theme; playBgm(key);
  }
  function stopBed() {
    for (const n of bed) { try { n.stop(); } catch {} n.disconnect(); }
    bed = [];
  }
  function makeBed() {
    stopBed();
    if (!enabled || disposed || !context || context.state !== "running" || TRPG_THEME_BGM[theme]) return;
    if (!bedBuffer) {
      bedBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = bedBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const noise = context.createBufferSource(); noise.buffer = bedBuffer; noise.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = theme === "shark" ? "lowpass" : "highpass";
    filter.frequency.value = theme === "shark" ? 420 : 1100;
    const gain = context.createGain(); gain.gain.value = theme === "shark" ? .045 : .023;
    noise.connect(filter).connect(gain).connect(master); noise.start(); bed.push(noise);
    for (const frequency of (theme === "shark" ? [110, 164.81] : [174.61, 261.63])) {
      const oscillator = context.createOscillator(), g = context.createGain();
      oscillator.type = "sine"; oscillator.frequency.value = frequency; g.gain.value = .009;
      oscillator.connect(g).connect(master); oscillator.start(); bed.push(oscillator);
    }
  }
  function silence() {
    stopBed();
    for (const n of voices) { try { n.stop(); } catch {} n.disconnect(); }
    voices.clear();
  }
  // 卓の「音 OFF」は共通の設定を変えず、テーマ曲も一時消音する。
  let releaseMusic;
  async function setEnabled(value) {
    if (disposed || !Audio) return false;
    enabled = !!value;
    try {
      if (enabled) {
        ensureContext(); syncLevel();
        await context.resume();
        if (disposed || !enabled) return false;
        releaseMusic?.(); releaseMusic = undefined;
        loadSamples(); makeBed();
      } else {
        releaseMusic ??= silenceBgm();
        cancelSamples(); silence();
        if (context) await context.suspend();
      }
    } catch { enabled = false; stopBed(); }
    return enabled;
  }
  function tone(frequency, delay, duration, volume = .10, type = "sine") {
    const o = context.createOscillator(), g = context.createGain(), now = context.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(frequency, now);
    o.frequency.exponentialRampToValueAtTime(frequency * .72, now + duration);
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(volume * synthGain, now + .006);
    g.gain.exponentialRampToValueAtTime(.0001 * synthGain, now + duration);
    o.connect(g).connect(master); voices.add(o);
    o.onended = () => { voices.delete(o); o.disconnect(); g.disconnect(); };
    o.start(now); o.stop(now + duration + .01);
  }
  let grainBuffer = null;
  // A short filtered noise burst: dice hitting wood and felt, or paper sliding across the table.
  function grain(delay, duration, volume, frequency, q = 1.4, type = "bandpass") {
    if (!grainBuffer) {
      grainBuffer = context.createBuffer(1, Math.floor(context.sampleRate * .6), context.sampleRate);
      const data = grainBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), g = context.createGain();
    const now = context.currentTime + delay;
    source.buffer = grainBuffer; filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(volume * synthGain, now + .004);
    g.gain.exponentialRampToValueAtTime(.0001 * synthGain, now + duration);
    source.connect(filter).connect(g).connect(master); voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); filter.disconnect(); g.disconnect(); };
    source.start(now, Math.random() * .4); source.stop(now + duration + .02);
  }
  const clack = (delay, volume) => { grain(delay, .05, volume, 2600 + Math.random() * 900, 2.2); tone(190 + Math.random() * 70, delay, .06, volume * .55, "triangle"); };
  const rattle = times => times.forEach(delay => grain(delay, .035, .045, 4200, 3));
  // ためのうねり: 低い音が上がっていき、叩きつける前に消える（ダイス劇場・TRF29）。
  function swell(duration, from, to, volume) {
    const o = context.createOscillator(), f = context.createBiquadFilter(), g = context.createGain(), now = context.currentTime;
    o.type = "sawtooth"; o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + duration);
    f.type = "lowpass"; f.frequency.setValueAtTime(400, now); f.frequency.exponentialRampToValueAtTime(2400, now + duration);
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(volume * synthGain, now + duration * .85); g.gain.linearRampToValueAtTime(0, now + duration);
    o.connect(f).connect(g).connect(master); voices.add(o);
    o.onended = () => { voices.delete(o); o.disconnect(); f.disconnect(); g.disconnect(); };
    o.start(now); o.stop(now + duration + .02);
  }
  /** ダイス劇場（TRF29）の合成音。録音は使わず、出目の着地・ため・叩きつけに合わせて鳴らす。 */
  const SHOW = {
    die: () => { grain(0, .07, .22, 2300, 2); tone(105, 0, .16, .22); clack(.07, .09); clack(.13, .045); },
    tension: () => swell(1.05, 70, 220, .05),
    beat: () => { tone(58, 0, .15, .28); tone(50, .16, .17, .2); },
    whoosh: () => { grain(0, .2, .09, 900, .6); grain(.04, .18, .06, 1900, .6); },
    chip: () => { clack(0, .07); tone(1568, .02, .14, .04); tone(2093, .07, .16, .03); },
    clear: () => { [784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * .045, .2, .05, "triangle")); grain(0, .25, .06, 3200, .8); },
    short: () => { tone(98, 0, .26, .07, "sawtooth"); tone(92, .14, .3, .06, "sawtooth"); },
    slam: () => { tone(62, 0, .42, .3); tone(124, 0, .2, .08, "triangle"); grain(0, .3, .14, 320, .7, "lowpass"); },
    boom: () => { tone(44, 0, .8, .34); grain(0, .6, .16, 180, .6, "lowpass"); },
    "critical-hit": () => { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(f, i * .028, .5, .035)); SHOW.slam(); },
    skill: () => { grain(0, .22, .08, 1400, .6); [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => tone(f, .05 + i * .05, .3, .05, "triangle")); },
    crack: () => { grain(0, .08, .2, 3600, 1.2); grain(.05, .12, .13, 1200, 1); tone(70, 0, .32, .16); },
  };
  function play(kind = "tap") {
    if (disposed || !enabled || !Audio) return;
    // 卓の操作（クリック）の中で初めて鳴る時に、ここで音の準備をする。既定で音はON。
    try {
      if (!seLevel()) { cancelSamples(); syncLevel(); return; }
      if (!context) { ensureContext(); context.resume?.()?.catch?.(() => {}); }
      loadSamples(); syncLevel();
      if (context.state !== "running") return;
      synthGain = SYNTH_SE_GAIN[kind] ?? 1;
      playCue(kind);
    } catch { /* 端末が音声の作成・再生を拒んでも、次の操作（開始・進行・退出）は止めない。 */ }
  }
  function playCue(kind) {
    // Shaken in the hand, then two dice land on the tray: the landing matches the throw animation (780/850ms).
    if (kind === "roll") {
      if (!sample("shake")) rattle([0, .05, .1, .16, .21]);
      if (!sample("land", .74)) [[.37, .16], [.44, .13], [.66, .1], [.73, .085], [.87, .055], [.93, .04]].forEach(([d, v]) => clack(d, v));
    }
    else if (kind === "shake") { if (!sample("shake")) rattle([0, .05, .1, .16, .21]); }
    else if (SHOW[kind]) SHOW[kind]();
    else if (kind === "rethrow") { if (!sample("rethrow")) { rattle([0, .06, .12]); [[.3, .14], [.5, .09], [.62, .05]].forEach(([d, v]) => clack(d, v)); } }
    else if (["open", "page", "card", "slip", "success", "mixed", "trouble", "critical", "fumble", "ending"].includes(kind) && sample(kind)) return;
    else if (kind === "critical") play("success");
    else if (kind === "fumble") play("trouble");
    else if (kind === "page") grain(0, .2, .045, 1800, .7);
    else if (kind === "card") { grain(0, .16, .07, 1500, .7, "lowpass"); tone(620, .1, .05, .04, "triangle"); }
    else if (kind === "slip") { grain(0, .22, .05, 2200, .8); grain(.5, .06, .05, 900, 1.2); }
    else if (kind === "clue") { tone(523.25, 0, .19, .06); tone(783.99, .08, .28, .04); }
    else if (kind === "success") { tone(130.81, 0, .18, .16, "triangle"); [523.25, 659.25, 783.99].forEach((f, i) => tone(f, .035 + i * .07, .35, .075)); }
    else if (kind === "mixed") { tone(174.61, 0, .16, .13, "triangle"); tone(440, .09, .24, .06); }
    else if (kind === "trouble") { tone(146.83, 0, .2, .12, "triangle"); tone(196, .08, .26, .06); }
    else if (kind === "ending") [261.63, 329.63, 392].forEach((f, i) => tone(f, i * .14, .6, .055));
    else tone(kind === "open" ? 300 : 540, 0, .045, .06, "triangle");
  }
  function visibility() {
    if (!context || disposed || !enabled) return;
    if (document.hidden) context.suspend().catch(() => {});
    else context.resume().then(() => { if (!disposed) makeBed(); }).catch(() => {});
  }
  document.addEventListener("visibilitychange", visibility);
  return {
    get enabled() { return enabled; }, get available() { return !!Audio; }, setEnabled, play,
    setTheme(value) { theme = value; syncBgm(); makeBed(); },
    silence,
    snapshot: () => ({ enabled, theme, state: context?.state || "idle", disposed, voices: voices.size, ambience: bed.length,
      bgm: TRPG_THEME_BGM[theme] || null, samples: buffers.size }),
    destroy() {
      if (disposed) return;
      disposed = true; enabled = false; cancelSamples(); silence();
      if (bgmTheme !== null && currentBgm() === TRPG_THEME_BGM[bgmTheme]) {
        if (releaseMusic) stopBgm(0); // 退席で消音を解いた瞬間に卓の曲が戻らないようにする
        playBgm(bgmBefore || null);
      }
      releaseMusic?.();
      document.removeEventListener("visibilitychange", visibility);
      context?.close().catch(() => {});
    },
  };
}
