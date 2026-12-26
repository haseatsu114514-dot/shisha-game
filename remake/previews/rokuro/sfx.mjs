// 工房の音とオリジナルBGMをWeb Audioで合成する。音声ファイルの読み込みは不要。
const EIGHTH = 30 / 84;
// 1小節ごとのベース、和音、8分音符の旋律。0は休符。
const SCORE = [
  [48, [55, 59, 62, 64], [72, 0, 76, 0, 74, 0, 67, 0]],
  [45, [52, 55, 59, 60], [69, 0, 72, 0, 76, 0, 0, 74]],
  [41, [48, 52, 55, 57], [72, 0, 69, 0, 67, 0, 64, 0]],
  [43, [50, 55, 57, 60], [67, 0, 69, 0, 74, 0, 0, 0]],
  [48, [55, 59, 62, 64], [76, 0, 74, 0, 72, 0, 67, 0]],
  [40, [47, 55, 57, 62], [69, 0, 67, 0, 64, 0, 0, 0]],
  [41, [48, 52, 55, 57], [65, 0, 69, 0, 72, 0, 74, 0]],
  [43, [50, 55, 60, 64], [72, 0, 0, 67, 0, 64, 0, 0]],
];
const FINALE = { S: [60, 64, 67, 72], A: [60, 64, 67], B: [60, 64], C: [57, 60] };
const CLAY_TONE = { center: 490, open: 420, pull: 720, shape: 580 };
const clampVolume = value => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
const hz = note => 440 * 2 ** ((note - 69) / 12);

export function createSfx({ muted = false, volume = 0.6, musicVolume = volume } = {}) {
  const effectLevel = clampVolume(volume);
  const musicLevel = clampVolume(musicVolume);
  let audio = null, mode = 'idle', hidden = false;
  let timer = null, noteIndex = 0, noteTime = 0;
  let lastSpeed = -1, lastTouch = -1, lastStep = '', nextTouchCue = 0;

  function makeNoise(ac) {
    const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      low += (white - low) * 0.08;
      data[i] = white * 0.38 + low * 0.62;
    }
    return buffer;
  }

  function createAudio(ac) {
    const fx = ac.createGain(), music = ac.createGain();
    fx.gain.value = effectLevel;
    music.gain.value = 0;
    fx.connect(ac.destination);
    music.connect(ac.destination);
    const noise = makeNoise(ac);
    const motorGain = ac.createGain(), motor = ac.createOscillator();
    const bearing = ac.createOscillator(), bearingGain = ac.createGain();
    motor.type = 'triangle';
    motor.frequency.value = 48;
    bearing.frequency.value = 145;
    bearingGain.gain.value = 0.23;
    motorGain.gain.value = 0;
    motor.connect(motorGain).connect(fx);
    bearing.connect(bearingGain).connect(motorGain);
    motor.start();
    bearing.start();
    const rub = ac.createBufferSource(), rubFilter = ac.createBiquadFilter(), rubGain = ac.createGain();
    rub.buffer = noise;
    rub.loop = true;
    rubFilter.type = 'bandpass';
    rubFilter.frequency.value = 520;
    rubFilter.Q.value = 0.7;
    rubGain.gain.value = 0;
    rub.connect(rubFilter).connect(rubGain).connect(fx);
    rub.start();
    return { ac, fx, music, noise, motor, bearing, motorGain, rubFilter, rubGain };
  }

  function tone(output, frequency, time, { length, gain, type = 'sine', end = frequency, attack = 0.009, sustain = 0 }) {
    const { ac } = audio;
    const oscillator = ac.createOscillator(), envelope = ac.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, time);
    if (end !== frequency) oscillator.frequency.exponentialRampToValueAtTime(end, time + length);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(gain, time + attack);
    if (sustain) envelope.gain.exponentialRampToValueAtTime(gain * 0.5, time + sustain);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    oscillator.connect(envelope).connect(output);
    oscillator.start(time);
    oscillator.stop(time + length + 0.02);
  }

  function burst(time, { length, gain, from, to, type = 'bandpass', attack = 0.012 }) {
    const { ac, fx, noise } = audio;
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), envelope = ac.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.Q.value = 0.55;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(to, time + length);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(gain, time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    source.connect(filter).connect(envelope).connect(fx);
    source.start(time, Math.random() * (noise.duration - length));
    source.stop(time + length + 0.02);
  }

  function scheduleMusic() {
    if (!audio || audio.ac.state !== 'running' || hidden) return;
    const { ac, music } = audio;
    if (noteTime < ac.currentTime) noteTime = ac.currentTime + 0.04;
    while (noteTime < ac.currentTime + 0.22) {
      const beat = noteIndex % 8;
      const [bass, chord, tune] = SCORE[Math.floor(noteIndex / 8)];
      if (beat === 0) {
        tone(music, hz(bass), noteTime, { length: 1.3, gain: 0.085, type: 'triangle', attack: 0.05, sustain: 0.5 });
        for (const [i, note] of chord.entries()) {
          tone(music, hz(note), noteTime + 0.035 * i, { length: 2.35, gain: 0.034, attack: 0.075, sustain: 1.4 });
        }
      } else if (beat === 4) {
        tone(music, hz(bass + 12), noteTime, { length: 0.85, gain: 0.037, attack: 0.04 });
      }
      if (tune[beat]) {
        const frequency = hz(tune[beat]);
        tone(music, frequency, noteTime + 0.016, { length: 0.66, gain: 0.087, sustain: 0.13 });
        tone(music, frequency * 2, noteTime + 0.016, { length: 0.13, gain: 0.026 });
      }
      noteIndex = (noteIndex + 1) % (SCORE.length * 8);
      noteTime += EIGHTH;
    }
  }

  function stopTimer() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }

  function mixMusic() {
    if (!audio) return;
    const amount = hidden ? 0 : mode === 'play' ? 1 : mode === 'finishing' ? 0.38 : 0;
    audio.music.gain.setTargetAtTime(musicLevel * amount, audio.ac.currentTime, 0.15);
    if (amount && musicLevel > 0) {
      if (timer === null) timer = setInterval(scheduleMusic, 100);
      scheduleMusic();
    } else {
      stopTimer();
    }
  }

  function resume(ac, afterHide = false) {
    if (!afterHide && ac.state === 'running') {
      mixMusic();
    } else {
      ac.resume().then(() => { if (audio?.ac === ac && !hidden) mixMusic(); }).catch(() => {});
    }
  }

  function start() {
    if (hidden || muted || (!effectLevel && !musicLevel)) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audio) audio = createAudio(new AC());
      resume(audio.ac);
    } catch { /* 音に対応していない端末でも遊べる。 */ }
  }

  function update(speed, touch, step = '') {
    if (!audio || hidden || !effectLevel) return;
    const { ac, motor, bearing, motorGain, rubFilter, rubGain } = audio;
    if (step === 'cut') touch = 0;
    const speedChanged = Math.abs(speed - lastSpeed) >= 0.008 || (speed === 0 && lastSpeed !== 0);
    const touchChanged = Math.abs(touch - lastTouch) >= 0.012 || (touch === 0 && lastTouch !== 0);
    if (step === lastStep && !speedChanged && !touchChanged) return;
    const time = ac.currentTime;
    motor.frequency.setTargetAtTime(48 + speed * 42, time, 0.09);
    bearing.frequency.setTargetAtTime(139 + speed * 95, time, 0.09);
    motorGain.gain.setTargetAtTime(speed * (0.075 + speed * 0.09), time, 0.08);
    rubGain.gain.setTargetAtTime(touch * (0.19 + speed * 0.29), time, 0.045);
    rubFilter.frequency.setTargetAtTime((CLAY_TONE[step] || 500) + speed * 480 + touch * 260, time, 0.07);
    if (touch > 0.12 && lastTouch <= 0.12 && time >= nextTouchCue) {
      burst(time, { length: 0.14, gain: 0.24, from: 970, to: 270 });
      nextTouchCue = time + 0.24;
    }
    lastSpeed = speed;
    lastTouch = touch;
    lastStep = step;
  }

  const cues = {
    centerHalf(time) {
      tone(audio.fx, hz(57), time, { length: 0.19, gain: 0.13, type: 'triangle' });
    },
    step(time, step) {
      if (step === 'cut' || step === 'pull') return;
      const note = step === 'open' ? 64 : step === 'shape' ? 67 : 60;
      tone(audio.fx, hz(note), time, { length: 0.31, gain: 0.19, type: 'triangle' });
      tone(audio.fx, hz(note + 7), time + 0.09, { length: 0.48, gain: 0.12 });
    },
    pull(time, accuracy) {
      burst(time, { length: 0.17, gain: 0.19, from: 620, to: 1520 });
      tone(audio.fx, hz(accuracy >= 0.8 ? 72 : 67), time + 0.047, { length: 0.32, gain: 0.16 });
    },
    retry(time) {
      tone(audio.fx, hz(62), time, { length: 0.22, gain: 0.105, end: hz(60) });
    },
    wash(time) {
      burst(time, { length: 0.23, gain: 0.34, from: 2650, to: 770 });
      burst(time + 0.061, { length: 0.15, gain: 0.25, from: 1780, to: 540 });
    },
    collapse(time) {
      tone(audio.fx, 172, time, { length: 0.29, gain: 0.30, end: 53, type: 'triangle' });
      burst(time, { length: 0.38, gain: 0.53, from: 1100, to: 180, type: 'lowpass' });
    },
    pierce(time) {
      tone(audio.fx, 215, time, { length: 0.2, gain: 0.20, end: 88, type: 'triangle' });
      burst(time, { length: 0.15, gain: 0.39, from: 1800, to: 360 });
    },
    cut(time, twisted) {
      burst(time, { length: 0.26, gain: 0.42, from: 790, to: 2800 });
      tone(audio.fx, twisted ? 196 : 294, time + 0.06, { length: 0.24, gain: 0.22, end: twisted ? 109 : 226 });
    },
    punch(time, index = 0, completing = false) {
      const contact = 164 + Math.min(6, Math.max(0, index)) * 4;
      tone(audio.fx, contact, time, { length: 0.13, gain: 0.28, type: 'triangle', end: 126, attack: 0.004 });
      burst(time + 0.006, { length: 0.12, gain: completing ? 0.44 : 0.34, from: 1150, to: 370 });
    },
    unplug(time) {
      tone(audio.fx, 286, time, { length: 0.11, gain: 0.11, end: 357 });
      burst(time + 0.013, { length: 0.13, gain: 0.31, from: 760, to: 1460 });
    },
    finished(time) {
      for (const [i, note] of [67, 72, 76].entries()) {
        tone(audio.fx, hz(note), time + i * 0.073, { length: 0.29, gain: 0.16 });
      }
    },
    kiln(time) {
      tone(audio.fx, 174, time, { length: 0.24, gain: 0.22, type: 'triangle', end: 147, attack: 0.005 });
      tone(audio.fx, 511, time + 0.009, { length: 0.15, gain: 0.071 });
      burst(time + 0.017, { length: 0.21, gain: 0.29, from: 1380, to: 440 });
    },
    cooling(time) {
      // 冷めた釉薬が小さく鳴く。高い倍音は本体より早く消える。
      tone(audio.fx, 1340, time, { length: 0.7, gain: 0.075, attack: 0.003 });
      tone(audio.fx, 3015, time, { length: 0.24, gain: 0.025, attack: 0.002 });
      burst(time, { length: 0.09, gain: 0.065, from: 4100, to: 1800 });
    },
    warm(time) {
      burst(time, { length: 0.79, gain: 0.45, from: 470, to: 1380, attack: 0.125 });
      burst(time + 0.135, { length: 0.31, gain: 0.18, from: 1830, to: 820, attack: 0.022 });
    },
    heatReady(time) {
      tone(audio.fx, hz(64), time, { length: 0.48, gain: 0.125, sustain: 0.09 });
      tone(audio.fx, hz(69), time + 0.095, { length: 0.57, gain: 0.14, sustain: 0.12 });
      tone(audio.fx, hz(81), time + 0.095, { length: 0.19, gain: 0.028 });
    },
    result(time, grade) {
      for (const [i, note] of (FINALE[grade] || FINALE.B).entries()) {
        tone(audio.fx, hz(note), time + i * 0.125, { length: 0.83, gain: 0.19, type: 'triangle' });
        tone(audio.fx, hz(note + 12), time + i * 0.125, { length: 0.36, gain: 0.054 });
      }
    },
  };

  return {
    start,
    update,
    setMode(next) {
      if (mode === next) return;
      mode = next;
      if (mode === 'idle' || mode === 'result') noteIndex = noteTime = 0;
      mixMusic();
    },
    setHidden(next) {
      if (hidden === next) return;
      if (next) update(0, 0);
      hidden = next;
      if (!audio) return;
      if (hidden) {
        mixMusic();
        audio.ac.suspend().catch(() => {});
      } else {
        resume(audio.ac, true);
      }
    },
    play(name, ...args) {
      if (!audio || hidden || audio.ac.state !== 'running' || !effectLevel) return;
      cues[name]?.(audio.ac.currentTime, ...args);
    },
    stop() {
      stopTimer();
      const ac = audio?.ac;
      audio = null;
      noteIndex = noteTime = nextTouchCue = 0;
      lastSpeed = lastTouch = -1;
      lastStep = '';
      ac?.close().catch(() => {});
    },
  };
}
