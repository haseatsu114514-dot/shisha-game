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
  let ctx, note, musicBus, effectBus, loop, cancelMusic, wood;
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

  async function loadImpact(context) {
    try {
      const response = await fetch(new URL("../../axe-rush/oak-hit.wav", import.meta.url));
      if (!response.ok || closed) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (!closed) wood = buffer;
    } catch {
      // A slow connection or unsupported decoder leaves the local hit available.
    }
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
      if (se) loadImpact(ctx);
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
      case "call":
        note(t, "noise", 410, .17, .18, 4200, .085);
        note(t + .12, "sine", 175, .23, .21, 58);
        chime([76, 81, 85, 88], .047, .12, .05);
        break;
      case "start": chime([57, 64, 69, 73], .075, .14); break;
      case "switch": chime([73, 69, 76], .105, .11); break;
      case "throw":
        // Wind peaks as the fingers open. A lower pass follows the turn in flight.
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
      case "kill":
        // Start on the contact frame. Never play a late download over the score.
        if (wood) {
          const strike = ctx.createBufferSource();
          strike.buffer = wood;
          strike.playbackRate.value = name === "kill" ? .93 : name === "bull" ? .96 : 1;
          strike.connect(effectBus);
          strike.start(t);
        } else {
          note(t, "noise", 3200, .48, .105, 640, .001);
          note(t, "sine", 164, .4, .42, 61);
          note(t + .008, "triangle", 330, .18, .15, 195);
          note(t + .027, "noise", 640, .34, .23, 216);
          note(t + .051, "sine", 105, .18, .44, 83, .012);
        }
        // Leave the wood and the first kick of the handle clear of the award.
        if (name === "five") {
          note(t + .18, "sine", hz(85), .10, .32);
          note(t + .18, "sine", 2250, .035, .16);
          note(t + .18, "sine", 2985, .022, .105);
        } else if (name === "bull") {
          chime([76, 81, 85, 88], .048, .095, .18);
          note(t + .324, "triangle", hz(69), .075, .17);
        } else if (name === "kill") {
          note(t + .16, "sine", 1324, .102, .47, 1319);
          note(t + .16, "sine", 2820, .04, .27, 2750);
          note(t + .16, "sine", 4270, .022, .15, 4140);
          chime([73, 76, 81, 85, 88, 93], .049, .106, .205);
          chime([81, 88], .047, .045, .53);
        }
        break;
      case "combo": {
        // Play alongside the hit cue. A climbing pentatonic pair lands
        // just after the fanfare, even on a consecutive killshot.
        const keys = [71, 73, 76, 78, 81, 83, 85, 88, 90, 93];
        const i = Math.max(0, Math.min(keys.length - 2, Math.floor(count) - 2));
        chime([keys[i], keys[i + 1]], .068, .085, .49);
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
      ctx = note = musicBus = effectBus = loop = cancelMusic = wood = null;
    },
  };
}
