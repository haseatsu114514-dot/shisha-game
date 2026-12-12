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

export function createSound() {
  let ctx, note, muted = false, paused = false, closed = false;

  function startMusic() {
    if (closed) return;
    groove().then(buffer => {
      if (closed) return;
      const loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(ctx.destination);
      loop.start();
    }).catch(() => {}); // Effects still work without offline rendering.
  }

  function sync() {
    if (!ctx || closed) return;
    const quiet = muted || paused;
    if (quiet && ctx.state !== "suspended") ctx.suspend().catch(() => {});
    if (!quiet && ctx.state !== "running") ctx.resume().catch(() => {});
  }

  function unlock() {
    if (closed || muted || paused || !window.AudioContext) return;
    if (!ctx) {
      try { ctx = new AudioContext(); } catch { return; }
      note = instruments(ctx.destination);
      if (window.requestIdleCallback) window.requestIdleCallback(startMusic, { timeout: 900 });
      else setTimeout(startMusic, 150);
    }
    sync();
  }

  function play(name) {
    if (!ctx || muted || paused || closed) return;
    const t = ctx.currentTime;
    const chime = (keys, speed, volume) => keys.forEach((key, i) => {
      const at = t + .025 + i * speed;
      note(at, "triangle", hz(key), volume, .48);
      note(at, "sine", hz(key + 12), volume * .32, .26);
    });

    switch (name) {
      case "tap": note(t, "triangle", 740, .12, .075, 525); break;
      case "lock": note(t, "square", 880, .062, .067, 1100); break;
      case "call": chime([76, 81, 85], .065, .115); break;
      case "start": chime([57, 64, 69, 73], .075, .14); break;
      case "switch": chime([73, 69, 76], .105, .11); break;
      case "focus":
        note(t, "sine", 330, .115, .88, 659, .17);
        note(t, "noise", 220, .12, .42, 2900, .105);
        break;
      case "throw":
        note(t, "noise", 460, .43, .39, 4500, .122);
        note(t + .12, "noise", 3600, .33, .225, 295, .025);
        break;
      case "drop":
        note(t, "triangle", 322, .22, .29, 81);
        note(t + .18, "noise", 940, .34, .2, 330);
        note(t + .28, "sine", 105, .26, .3, 65);
        break;
      case "hit":
      case "bull":
      case "kill":
        // Short wood crack, then the lower resonance of the plank.
        note(t, "noise", 3400, .42, .074, 580, .001);
        note(t + .008, "triangle", 350, .13, .083, 183);
        note(t + .032, "noise", 620, .25, .16, 244);
        note(t + .074, "sine", 121, .16, .21, 89);
        note(t, "sine", 187, .38, .34, 53);
        note(t + .012, "triangle", 465, .16, .18, 235);
        if (name === "bull") chime([81, 85], .074, .13);
        if (name === "kill") chime([73, 76, 81, 85, 88, 93], .056, .14);
        break;
      case "win": chime([69, 73, 76, 81, 76, 85, 88], .11, .145); break;
      case "lose": chime([69, 64, 61, 54], .16, .115); break;
    }
  }

  return {
    unlock, play,
    mute(value) { muted = value; sync(); },
    pause(value) { paused = value; sync(); },
    destroy() {
      if (closed) return;
      closed = true;
      ctx?.close().catch(() => {});
    },
  };
}
