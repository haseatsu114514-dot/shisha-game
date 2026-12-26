// One-shot voices use the audio clock, so a frame skip never stretches a sound.
const hz = key => 440 * 2 ** ((key - 69) / 12);

function instruments(output) {
  const ctx = output.context;
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .5), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  return (time, type, from, volume, duration, to = from, attack = .004) => {
    const level = ctx.createGain();
    const end = time + duration;
    level.gain.setValueAtTime(0, time);
    level.gain.linearRampToValueAtTime(volume, time + attack);
    level.gain.exponentialRampToValueAtTime(.0001, end);
    level.connect(output);

    let source, pitch;
    if (type === "noise") {
      source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      pitch = filter.frequency;
      source.connect(filter).connect(level);
    } else {
      source = ctx.createOscillator();
      source.type = type;
      pitch = source.frequency;
      source.connect(level);
    }
    pitch.setValueAtTime(from, time);
    pitch.exponentialRampToValueAtTime(to, end);
    source.start(time);
    source.stop(end);
  };
}

// Render the original eight-bar groove once in mono (~1.7 MB). No timer or
// sequencer is needed during play, and suspending keeps the exact beat.
async function groove() {
  const step = .3;
  const ctx = new OfflineAudioContext(1, 22050 * 64 * step, 22050);
  const note = instruments(ctx.destination);
  const chords = [
    [42, 57, 61, 64, 68], [38, 54, 57, 61, 64],
    [45, 56, 59, 61, 64], [40, 56, 59, 62, 66],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const [root, ...chord] = chords[bar % 4];
    const start = bar * 8 * step;
    for (const key of chord) note(start, "triangle", hz(key), .033, 2.38, hz(key + .08), .31);
    for (let i = 0; i < 8; i++) {
      const t = start + i * step;
      if (i % 2 === 0) note(t, "sine", 145, .13, .24, 40);
      else note(t, "noise", 7700, .03, .096, 5300);
      if (i === 2 || i === 6) note(t, "noise", 1800, .057, .2, 680);
      if ([0, 3, 4, 7].includes(i)) note(t, "triangle", hz(root + (i === 7 ? 12 : 0)), .105, i === 0 ? .72 : .29);
      const index = (bar < 4 ? [-1, 0, 2, -1, 1, -1, 3, -1] : [2, -1, 1, 3, -1, 0, -1, 1])[i];
      if (index >= 0) note(t, "sine", hz(chord[index] + 12), .032, i === 7 ? .29 : .56, hz(chord[index] + 12), .018);
    }
  }
  return ctx.startRendering();
}

const volume = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

// Both buses use the main game's 0–1 gain scale. Options can be applied
// before the first gesture without allocating an AudioContext.
export function createSound(options = {}) {
  let bgm = volume(options.bgm, 1), se = volume(options.se, 1);
  let ctx, note, musicBus, effectBus, loop, cancelMusic;
  const samples = new Map();
  let muted = false, paused = false, closed = false;

  function setVolume(next = {}) {
    bgm = volume(next.bgm, bgm);
    se = volume(next.se, se);
    if (!ctx) return;
    musicBus.gain.setTargetAtTime(bgm, ctx.currentTime, .012);
    effectBus.gain.setTargetAtTime(se, ctx.currentTime, .012);
    queueMusic();
  }

  function queueMusic() {
    if (!bgm || cancelMusic || loop) return;
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(startMusic, { timeout: 900 });
      cancelMusic = () => window.cancelIdleCallback(id);
    } else {
      const id = setTimeout(startMusic, 150);
      cancelMusic = () => clearTimeout(id);
    }
  }

  async function startMusic() {
    try {
      if (closed || !bgm) return;
      const buffer = await groove();
      if (closed) return;
      loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(musicBus);
      loop.start();
    } catch {
      // Effects still work without offline rendering.
    } finally {
      cancelMusic = null;
    }
  }

  function sync() {
    if (!ctx || closed) return;
    const quiet = muted || paused;
    if (quiet && ctx.state !== "suspended") ctx.suspend().catch(() => {});
    if (!quiet && ctx.state !== "running") ctx.resume().catch(() => {});
  }

  async function loadEffect(context, name, url) {
    try {
      const response = await fetch(url);
      if (!response.ok || closed) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (!closed) samples.set(name, buffer);
    } catch {
      // The synthesized cues remain available while loading or on failure.
    }
  }

  function sample(name, time, rate = 1, level = 1) {
    const buffer = samples.get(name);
    if (!buffer) return false;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    if (level === 1) source.connect(effectBus);
    else {
      const gain = ctx.createGain();
      gain.gain.value = level;
      source.connect(gain).connect(effectBus);
    }
    source.start(time);
    return true;
  }

  function unlock() {
    if (closed || muted || paused || !window.AudioContext) return;
    if (!ctx) {
      try { ctx = new AudioContext(); } catch { return; }
      musicBus = ctx.createGain();
      effectBus = ctx.createGain();
      musicBus.gain.value = bgm;
      effectBus.gain.value = se;
      musicBus.connect(ctx.destination);
      effectBus.connect(ctx.destination);
      note = instruments(effectBus);
      if (se) {
        loadEffect(ctx, "wood", new URL("../../axe-rush/oak-hit.wav", import.meta.url));
        loadEffect(ctx, "swing", new URL("../../axe-rush/axe-pass.wav", import.meta.url));
        loadEffect(ctx, "floor", new URL("../../axe-rush/floor-drop.wav", import.meta.url));
        loadEffect(ctx, "cheer", new URL("../../../assets/audio/se/minigame/axe_cheer.wav", import.meta.url));
      }
      queueMusic();
    }
    sync();
  }

  function play(name, count = 2) {
    if (!ctx || !se || muted || paused || closed) return;
    const t = ctx.currentTime;
    const chime = (keys, speed, volume, delay = .025) => keys.forEach((key, i) => {
      const at = t + delay + i * speed;
      note(at, "triangle", hz(key), volume, .48);
      note(at, "sine", hz(key + 12), volume * .32, .26);
    });

    switch (name) {
      case "tap": note(t, "triangle", 740, .12, .075, 525); break;
      case "lock": note(t, "square", 880, .062, .067, 1100); break;
      case "grab":
        // The palm lands on the wrapped handle, then the leather tightens.
        note(t, "triangle", 215, .26, .09, 92, .002);
        note(t, "noise", 1750, .34, .05, 640, .001);
        note(t + .04, "noise", 760, .4, .095, 1180, .032);
        break;
      case "call":
        note(t, "noise", 410, .17, .18, 4200, .085);
        note(t + .12, "sine", 175, .23, .21, 58);
        chime([76, 81, 85, 88], .047, .12, .05);
        break;
      case "start": chime([57, 64, 69, 73], .075, .14); break;
      case "switch": chime([73, 69, 76], .105, .11); break;
      case "weak":
        if (!sample("swing", t, .9, .56)) note(t, "noise", 360, .48, .46, 146, .13);
        break;
      case "floor":
        // The head lands first, then the handle slaps down.
        if (sample("floor", t)) break;
        note(t, "noise", 880, .57, .19, 210);
        note(t, "sine", 139, .32, .28, 65);
        note(t + .106, "noise", 1490, .32, .12, 410);
        break;
      case "swing":
        // Air peaks at release, then falls in pitch on the next half turn.
        if (sample("swing", t)) break;
        note(t, "noise", 460, .76, .42, 135, .11);
        note(t + .19, "noise", 330, .44, .28, 104, .10);
        break;
      case "throw":
        note(t, "noise", 240, .52, .42, 2250, .106);
        note(t + .08, "noise", 2380, .32, .3, 270, .031);
        note(t + .17, "noise", 540, .23, .295, 172, .087);
        break;
      case "drop":
        note(t, "triangle", 322, .22, .29, 81);
        note(t + .18, "noise", 940, .34, .2, 330);
        note(t + .28, "sine", 105, .26, .3, 65);
        break;
      case "hit":
      case "five":
      case "bull":
      case "kill": {
        // The blade, split fibres and timber resonance share one attack.
        const rate = name === "kill" ? .86 : name === "bull" ? .91 : name === "five" ? .96 : 1;
        if (!sample("wood", t, rate)) {
          // Still hit on time if the sample is loading. Keep some body
          // above 200 Hz for speakers that roll off the fundamental.
          note(t, "noise", 1760, .48, .16, 540, .001);
          note(t, "sine", 132 * rate, .35, .62, 53);
          note(t + .004, "triangle", 262 * rate, .19, .32, 159);
          note(t + .022, "noise", 490, .44, .44, 156, .012);
          note(t + .052, "sine", 88 * rate, .20, .76, 62, .032);
        }
        // A high score leaves the steel vibrating over the wood.
        if (name !== "hit") {
          const ring = name === "kill" ? .075 : name === "bull" ? .052 : .034;
          note(t + .043, "sine", 315 * rate, ring, .52, 310 * rate, .036);
          note(t + .043, "sine", 517 * rate, ring * .52, .37, 509 * rate, .024);
          note(t + .043, "sine", 894 * rate, ring * .26, .21, 878 * rate, .009);
        }
        break;
      }
      case "cheer":
        // Keep the blade attack clear. The room joins in as the ribbon unfolds.
        if (sample("cheer", t + .27, 1.04, Math.min(1.9, 1 + .2 * count))) break;
        // Fall through to the combo swell if the crowd sample isn't ready.
      case "combo": {
        // Let the room response swell with a streak without a second attack.
        const gain = Math.min(.16, .08 + .012 * count);
        note(t + .24, "noise", 365, gain * 2, .48, 148, .092);
        note(t + .24, "sine", 139, gain, .64, 96, .085);
        break;
      }
      case "win": chime([69, 73, 76, 81, 76, 85, 88], .11, .145); break;
      case "lose": chime([69, 64, 61, 54], .16, .115); break;
    }
  }

  return {
    unlock, play, setVolume,
    mute(value) { muted = value; sync(); },
    pause(value) { paused = value; sync(); },
    destroy() {
      if (closed) return;
      closed = true;
      cancelMusic?.();
      loop?.stop();
      loop?.disconnect();
      musicBus?.disconnect();
      effectBus?.disconnect();
      ctx?.close().catch(() => {});
      samples.clear();
      ctx = note = musicBus = effectBus = loop = cancelMusic = null;
    },
  };
}
