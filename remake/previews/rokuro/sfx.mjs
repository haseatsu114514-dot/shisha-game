// ろくろの音（WebAudio で合成。音声ファイルは使わない）。最初に触れた時に鳴らし始める（自動再生の制限）。
//   回転のうなり : 低い三角波＋こもった雑音。回転が速いほど高く・大きく
//   土の音       : 手が触れている間の、濡れた土がこすれる音（押す力で大きく）
//   工程の終わり : 柔らかい「ぽん」（木琴のような2音）
//   崩れ・底抜け : 低い「どさっ」
//   糸切り       : 「しゅっ」
// ?mute=1 で鳴らさない。?vol=0〜1 で全体の音量。
export function createSfx({ muted = false, volume = 0.6 } = {}) {
  let ac = null, master = null, hum = null, humGain = null, rub = null, rubGain = null, rubFilter = null;
  const noiseBuffer = () => {
    const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5; } // 茶色の雑音
    return buffer;
  };
  function start() {
    if (muted || ac) { ac?.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = Math.max(0, Math.min(1, volume));
    master.connect(ac.destination);
    hum = ac.createOscillator();
    hum.type = 'triangle';
    hum.frequency.value = 40;
    humGain = ac.createGain();
    humGain.gain.value = 0;
    hum.connect(humGain).connect(master);
    hum.start();
    rub = ac.createBufferSource();
    rub.buffer = noiseBuffer();
    rub.loop = true;
    rubFilter = ac.createBiquadFilter();
    rubFilter.type = 'lowpass';
    rubFilter.frequency.value = 500;
    rubGain = ac.createGain();
    rubGain.gain.value = 0;
    rub.connect(rubFilter).connect(rubGain).connect(master);
    rub.start();
  }
  /** 毎コマ: 回転（0〜1）と、手が触れている強さ（0〜1） */
  function update(speed, touch) {
    if (!ac) return;
    const t = ac.currentTime;
    hum.frequency.setTargetAtTime(38 + speed * 34, t, 0.08);
    humGain.gain.setTargetAtTime(speed * 0.16, t, 0.1);
    rubGain.gain.setTargetAtTime(touch * (0.25 + speed * 0.5), t, 0.05);
    rubFilter.frequency.setTargetAtTime(380 + speed * 700 + touch * 300, t, 0.08);
  }
  function tone(freq, at, length, gain = 0.25, type = 'sine') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + length + 0.05);
  }
  function burst(at, length, gain, from, to, type = 'lowpass') {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuffer();
    f.type = type;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(f).connect(g).connect(master);
    src.start(at);
    src.stop(at + length + 0.05);
  }
  const play = {
    step() { const t = ac.currentTime; tone(659, t, 0.35, 0.18); tone(988, t + 0.09, 0.45, 0.14); },
    pull(accuracy) { const t = ac.currentTime; tone(accuracy >= 0.8 ? 784 : 587, t, 0.3, 0.12); },
    collapse() { const t = ac.currentTime; tone(70, t, 0.35, 0.4); burst(t, 0.4, 0.5, 900, 120); },
    pierce() { const t = ac.currentTime; tone(110, t, 0.25, 0.3); burst(t, 0.25, 0.35, 1400, 200); },
    cut() { const t = ac.currentTime; burst(t, 0.28, 0.4, 1800, 6000, 'highpass'); },
    result(grade) {
      const t = ac.currentTime, notes = { S: [523, 659, 784, 1047], A: [523, 659, 784], B: [523, 659], C: [440, 523] }[grade] || [523];
      notes.forEach((f, i) => tone(f, t + i * 0.12, 0.6, 0.14, 'triangle'));
    },
  };
  return {
    start, update,
    play(name, ...args) { if (!ac || muted) return; try { play[name]?.(...args); } catch { /* 音は無くても遊べる */ } },
    stop() { try { ac?.close(); } catch { /* already closed */ } ac = null; },
  };
}
