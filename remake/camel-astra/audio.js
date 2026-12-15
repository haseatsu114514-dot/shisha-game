import { prepareFoley } from "../js/core/foley.js";

// 音源は最初の操作で一度だけ作る。走行中は同じ短い波形を音高と強さを変えて再生する。
function instruments(ctx) {
  const hz = 24000;
  const sample = (seconds, wave) => {
    const buffer = ctx.createBuffer(1, Math.ceil(seconds * hz), hz);
    const out = buffer.getChannelData(0);
    for (let i = 0; i < out.length; i++) {
      const t = i / hz;
      out[i] = wave(t) * Math.min(1, t * 500, (seconds - t) * 100);
    }
    return buffer;
  };
  const { sin, exp, PI } = Math;
  const cycle = (f, t) => 2 * PI * f * t;
  const noise = () => Math.random() * 2 - 1;
  // 複弦の小さなうなりと、撥を離した直後に消える高次倍音。基音は E4。
  const string = sample(1.12, (t) => {
    const p = cycle(329.63, t);
    return (
      (sin(p) + sin(p * 1.006 + 0.2)) * 0.26 * exp(-4.9 * t) +
      sin(p * 2.001) * 0.29 * exp(-8 * t) +
      (sin(p * 3.004) + sin(p * 5.01)) * 0.14 * exp(-13 * t) +
      noise() * 0.23 * exp(-230 * t)
    );
  });
  const bell = sample(1.4, (t) => {
    const p = cycle(659.26, t);
    return 0.52 * sin(p) * exp(-4 * t) + (0.22 * sin(2.01 * p) + 0.19 * sin(4.17 * p)) * exp(-9 * t);
  });
  // 走る音はひづめの二重の打撃に砂の擦れる音を重ねる。
  let sand = 0;
  return {
    string,
    bell,
    bass: sample(0.49, (t) => (sin(cycle(82.41, t)) * 0.59 + sin(cycle(164.82, t)) * 0.27) * exp(-6 * t)),
    drum: sample(
      0.44,
      (t) =>
        (sin(cycle(105, t) - 3.8 * exp(-210 * t)) * 0.83 + 0.16 * sin(cycle(188, t))) * exp(-13 * t) +
        noise() * 0.25 * exp(-95 * t),
    ),
    rim: sample(
      0.14,
      (t) => (0.5 * sin(cycle(488, t)) + 0.25 * sin(cycle(807, t))) * exp(-48 * t) + noise() * 0.44 * exp(-74 * t),
    ),
    hoof: sample(0.2, (t) => {
      sand += 0.22 * (noise() - sand);
      const hit = (u) => (u <= 0 ? 0 : sin(cycle(204, u) - 1.2 * exp(-230 * u)) * exp(-49 * u));
      return 0.6 * hit(t) + 0.42 * hit(t - 0.036) + sand * exp(-17 * t);
    }),
    rush: sample(0.52, (t) => {
      sand += (0.05 + 0.35 * sin((PI * t) / 0.52)) * (noise() - sand);
      return sand * sin((PI * t) / 0.52) ** 2;
    }),
  };
}

// 120 BPM。声を出す拍を低音で刻む。8小節を前半・後半の掛け合いにして、終盤は裏拍を足す。
// E4 からの半音数。行末の余白は残響のための休符。
const MELODY = [
  [7, , , 8, 7, , 5, 4, , , 1, , 0],
  [, , 0, 1, 4, , 5, , 7, , , 5, 4],
  [5, , , 7, 8, , 7, , 5, , 0, , 5, , 7, 8],
  [12, , , 10, 8, , 7, , , , 5, 4, 1],
  [7, , 7, 8, 7, , 5, 4, , , 7, , 12],
  [, , 12, 13, 12, , 8, , 7, , 5, , 4, , 5],
  [1, , , 4, 5, , 8, 7, , , 5, , 4, , 1],
  [0, , , -5, 0, , , 1, 0],
];
const ROOTS = [0, 0, 5, -2, 0, 5, 1, 0];
const STEP = 0.125;

export function createAudio({ musicVolume = 1, seVolume = 1 } = {}) {
  musicVolume = Math.max(0, Math.min(1, Number(musicVolume) || 0));
  seVolume = Math.max(0, Math.min(1, Number(seVolume) || 0));
  let ctx, bank, master, band, foley;
  let disposed = false,
    muted = false,
    running = false,
    boosting = false;
  let startTime = 0,
    nextStep = 0,
    nextHoof = 0,
    lastAccent = -1;
  const volume = () => {
    if (ctx) master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.84, ctx.currentTime, 0.009);
  };
  function unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (disposed || !Audio || muted || (!musicVolume && !seVolume)) return;
    try {
      if (!ctx) {
        ctx = new Audio({ latencyHint: "interactive" });
        bank = instruments(ctx);
        if (seVolume) foley = prepareFoley(ctx, "camelGood", "camelPerfect");
        master = ctx.createGain();
        band = ctx.createGain();
        band.connect(master);
        master.connect(ctx.destination);
        document.addEventListener("visibilitychange", volume);
        volume();
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch {
      dispose();
    } // 音が使えない環境でも競走は続ける。
  }

  function sound(name, semitones, gain, at, bus) {
    const src = ctx.createBufferSource();
    const level = ctx.createGain();
    src.buffer = bank[name];
    src.playbackRate.value = 2 ** (semitones / 12);
    level.gain.value = gain;
    src.connect(level).connect(bus);
    src.start(at);
  }

  // 走行中の曲と効果音は一時停止に合わせて消す。判定音と結果のジングルは停止中にも鳴らす。
  const instrument = (name, pitch, gain, at) => sound(name, pitch, gain * musicVolume, at, band);
  const effect = (name, pitch, gain, at, bus = master) => sound(name, pitch, gain * seVolume, at, bus);

  function music(step, at, duel, final, progress, near) {
    const bar = Math.floor(step / 16) % 8,
      beat = step % 16;
    const note = MELODY[bar][beat];
    if (beat % 4 === 0) {
      instrument("bass", ROOTS[bar], 0.16, at);
      instrument("drum", beat === 0 ? -3 : 0, beat === 0 ? 0.22 : 0.15, at);
    }
    if (duel) {
      // 声を合わせる拍は変えず、裏拍から16分へ刻みを詰める。決着の直前だけ間を置く。
      if (progress > 0.94) return;
      const stroke = beat % 4;
      if (stroke === 2) {
        instrument("string", ROOTS[bar] + (progress < 0.5 ? -12 : -5), 0.12, at);
        if (near > 0) instrument("drum", -3, 0.14 * near, at);
      }
      if ((stroke === 3 && progress > 0.25) || (stroke === 1 && progress > 0.65)) {
        instrument("rim", -6 + 9 * progress, 0.07 + 0.05 * near, at);
      }
    } else {
      if (beat === 3 || beat === 6 || beat === 10 || beat === 14) instrument("rim", 0, 0.08, at);
      if (final && beat % 4 === 2) instrument("string", ROOTS[bar] - 12, 0.12, at);
      if (final && (beat === 7 || beat === 13 || beat === 15)) instrument("drum", 10, 0.11, at);
    }
    if (note != null) {
      instrument("string", note, duel ? 0.14 : 0.17, at);
      if (!duel) instrument("string", note, 0.037, at + STEP * 3);
      if (!duel && final && beat % 4 === 0) instrument("string", note + 12, 0.07, at);
    }
  }

  // RAF から数フレーム先だけ予約。復帰・低速時に過去の音符をまとめて発音しない。
  function update({ running: active, speed, duel, duelGap = 0, duelProgress = 0, boost, final, t }) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const on = active && !muted && !document.hidden;
    if (running !== on) {
      running = on;
      band.gain.setTargetAtTime(on ? 1 : 0, now, 0.016);
      startTime = now;
      nextHoof = nextStep = 0;
      boosting = false;
    }
    if (!on) return;
    const time = t ?? now - startTime;
    const near = duel ? Math.max(0, 1 - Math.abs(duelGap) / 3) : 0;
    nextStep = Math.max(nextStep, Math.ceil((time - 0.04) / STEP));
    if (musicVolume && nextStep * STEP <= time + 0.08) {
      music(nextStep, now + Math.max(0, nextStep * STEP - time), duel, final, duelProgress, near);
      nextStep++;
    }
    if (!seVolume) return;
    if (boost && !boosting) {
      effect("rush", 14, 0.3, now, band);
      effect("rim", -6, 0.19, now + 0.09, band);
    }
    boosting = boost;
    if (time >= nextHoof && speed > 1) {
      const pitch = (speed - 18) * 0.33 + Math.random() * 2;
      effect("hoof", pitch, 0.14, now, band);
      effect("hoof", pitch - 2, 0.1, now + 0.101, band);
      // もう1頭の低い足音。並ぶほど大きく、抜き返すと自分の足音より遅れて聞こえる。
      if (near > 0) effect("hoof", pitch - 5, 0.17 * near, now + 0.2 + duelGap * 0.02, band);
      // 発走のごく低速な瞬間に、次の足音が数秒先へ飛ぶのを防ぐ。
      nextHoof = time + 8 / Math.max(12, speed);
    }
  }

  function play(id) {
    if (!ctx || !seVolume || muted || document.hidden) return;
    const now = ctx.currentTime;
    const cue = (name, pitch, gain, delay = 0) => effect(name, pitch, gain, now + delay);
    const chime = (notes, step = 0.08) => notes.forEach((n, i) => cue("bell", n, 0.26, i * step));
    switch (id) {
      case "go":
        chime([7, 12]);
        cue("drum", -5, 0.38);
        cue("rush", 3, 0.23);
        break;
      case "count":
        chime([-5]);
        break;
      case "select":
        cue("string", 12, 0.24);
        break;
      case "perfect":
        if (!foley("camelPerfect", master, 1.15 * seVolume, now)) chime([0, 7, 12], 0.066);
        break;
      case "good":
        if (!foley("camelGood", master, seVolume, now)) chime([0, 4]);
        break;
      case "miss":
      case "empty":
        if (now - lastAccent > 0.14) {
          cue("rim", -10, 0.18);
          cue("string", id === "empty" ? -12 : -5, 0.19, 0.055);
          lastAccent = now;
        }
        break;
      case "ready":
        chime([-12, -5]);
        break;
      case "duel":
        cue("rush", 3, 0.31);
        cue("drum", -7, 0.4, 0.18);
        break;
      case "win":
        cue("drum", -5, 0.36);
        cue("string", 7, 0.24);
        cue("string", 12, 0.28, 0.055);
        break;
      case "lose":
        cue("rim", -11, 0.22);
        cue("string", 0, 0.22);
        cue("string", -5, 0.21, STEP);
        break;
      case "final":
        cue("rush", -4, 0.26);
        chime([-5, 0, 7], 0.13);
        break;
      case "finish":
        cue("rush", 7, 0.34);
        cue("drum", -5, 0.4);
        chime([0, 12]);
        break;
      case "victory":
      case "result": {
        const won = id === "victory";
        const notes = won ? [0, 4, 7, 12, 7, 12, 16, 19] : [12, 7, 5, 4, 0];
        notes.forEach((n, i) => cue("string", n, 0.29, i * STEP));
        cue("bass", 0, 0.26);
        if (won) chime([0, 4, 7, 12], 0.25);
        break;
      }
    }
  }

  function dispose() {
    disposed = true;
    document.removeEventListener("visibilitychange", volume);
    ctx?.close().catch(() => {});
    ctx = bank = master = band = foley = null;
  }

  return {
    unlock,
    update,
    play,
    mute(value) {
      muted = value;
      volume();
    },
    dispose,
  };
}
