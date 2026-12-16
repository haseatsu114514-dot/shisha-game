// 対戦曲「針が落ちる」。150 BPM、十六分音符を1刻みとして80刻みで終わる。
import { readdirSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SR = 44100;
const TICK = SR / 10;
const LENGTH = TICK * 80;
const stereo = () => [new Float64Array(LENGTH), new Float64Array(LENGTH)];

// 基準音（MIDI番号）と録音の先頭から発音までの秒数。
const patches = {
  vn: [[62, 69, 76, 79, 83], .071], long: [[72, 79], .128], vc: [[50], .055],
  horn: [[50, 57], .040], brass: [[67], .022], piano: [[60, 67, 72, 79, 84], .022],
  bass: [[36], .012],
};

// 三小節の上声。最初の二小節で弦とピアノが掛け合い、三小節目でスネアへつなぐ。
const themes = {
  duel: [[81, 77, 79, 76, 74, 76, 77, 81], [83, 79, 81, 77, 76, 79, 77, 74], [83, 81, 79, 76, 77, 74, 76, 73]],
  1: [[74, 77, 81, 77, 79, 76, 74, 76], [79, 83, 86, 83, 81, 77, 79, 81], [84, 81, 79, 77, 74, 77, 76, 73]],
  2: [[81, 79, 74, 76, 81, 77, 74, 77], [83, 81, 76, 77, 83, 79, 76, 79], [81, 84, 83, 79, 76, 74, 73, 76]],
  3: [[86, 81, 77, 74, 76, 79, 81, 84], [86, 83, 79, 74, 77, 81, 83, 86], [88, 86, 83, 81, 79, 76, 77, 73]],
  4: [[81, 78, 75, 74, 75, 79, 78, 81], [82, 79, 75, 74, 79, 82, 81, 75], [82, 81, 78, 79, 75, 74, 73, 75]],
};

function normalize(x) {
  const peak = x.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  if (!peak) throw new Error("単音を読み込めません");
  return x.map(v => v / peak);
}

// 二次バターワースフィルター。不要な低域と弱い発音の高域を整える。
function filter(x, hz, highPass = false) {
  const w = 2 * Math.PI * hz / SR;
  const c = Math.cos(w), alpha = Math.sin(w) / Math.SQRT2;
  const sign = highPass ? -1 : 1;
  const b = (1 - sign * c) / (2 * (1 + alpha));
  const a1 = -2 * c / (1 + alpha), a2 = (1 - alpha) / (1 + alpha);
  const y = new Float64Array(x.length);
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    y[i] = b * x[i] + z1;
    z1 = 2 * sign * b * x[i] - a1 * y[i] + z2;
    z2 = b * x[i] - a2 * y[i];
  }
  return y;
}

// 弦・鍵盤を同じ空間に置く。低域を除いて壁の反射を左右に振り、
// その反射をオールパスフィルターで拡散して打音の後ろに尾を引かせる。
function room(signal, side) {
  const dry = filter(filter(signal, 205, true), 6700);
  const wet = new Float64Array(signal.length);
  for (const delay of [1091, 1249, 1543, 1747, 1877, 2251, 2411, 2647]) {
    const n = delay + side * 86;
    const decay = .001 ** (n / (1.38 * SR));
    const echo = new Float64Array(n);
    let damp = 0;
    for (let i = 0; i < signal.length; i++) {
      const p = i % n;
      damp = .73 * echo[p] + .27 * damp;
      wet[i] += echo[p] * .108;
      echo[p] = dry[i] - decay * damp;
    }
  }
  for (const delay of [557, 431, 281, 179]) {
    const buffer = new Float64Array(delay + side * 18);
    for (let i = 0; i < wet.length; i++) {
      const p = i % buffer.length;
      const out = buffer[p] - .57 * wet[i];
      buffer[p] = wet[i] + .57 * out;
      wet[i] = out;
    }
  }
  return wet;
}

// 強い一打の直前から左右同じ比率で音量を抑え、弱音の輪郭は残す。
function master(mix) {
  const envelope = new Float64Array(LENGTH);
  const attack = Math.exp(-1 / (.008 * SR)), release = Math.exp(-1 / (.105 * SR));
  let peak = 0;
  for (let i = LENGTH - 1; i >= 0; i--) {
    peak = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i]), peak * attack);
    envelope[i] = peak;
  }
  peak = 0;
  for (let i = 0; i < LENGTH; i++) {
    peak = Math.max(envelope[i], peak * release);
    const gain = .735 / Math.max(.82, peak) * Math.min(1, (LENGTH-1-i) / (.36*SR));
    for (const channel of mix) channel[i] *= gain;
  }
  return mix;
}

function render(which, notes) {
  let seed = which === "duel" ? 591 : Number(which);
  function random(low, high) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return low + (high - low) * seed / 4294967296;
  }
  const drums = stereo(), band = stereo(), keys = stereo(), bass = stereo();
  const buses = { bass, piano: keys };

  function put(bus, wave, tick, level, pan, speed, seconds, release = .04) {
    const offset = Math.round(tick*TICK);
    const n = Math.min(Math.floor(wave.length/speed), Math.round(seconds*SR), LENGTH - offset);
    const left = level * Math.sqrt(1-pan), right = level * Math.sqrt(1+pan);
    for (let i = 0; i < n; i++) {
      const u = i*speed, j = Math.floor(u);
      const y = wave[j] + ((wave[j+1] ?? 0) - wave[j]) * (u-j);
      const x = y * Math.min(1, (n-1-i)/(release*SR));
      bus[0][offset+i] += left*x;
      bus[1][offset+i] += right*x;
    }
  }

  function hit(tick, name, gain, pan = 0, rate = 1) {
    put(drums, notes[name], tick + random(-.04, .04), gain * random(.94, 1.06), pan, rate * random(.987, 1.013), 3);
  }

  function play(tick, instrument, pitch, gain, pan, duration = .4, touch = 1) {
    const [roots, attack] = patches[instrument];
    const root = roots.reduce((a, b) => Math.abs(a-pitch) <= Math.abs(b-pitch) ? a : b);
    // この録音のコントラバスの基音は約64.5 Hz。C2に寄せてから移調する。
    const tuning = instrument === "bass" ? .2 : instrument === "vn" && root >= 76 ? .10 : 0;
    const speed = 2 ** ((pitch - root + tuning + random(-.031, .031)) / 12);
    const time = tick - attack * 10 / speed + random(-.05, .05);
    const bus = buses[instrument] || band;
    // 弱い打鍵や短い弓は高い倍音も控えめに。
    const note = notes[instrument+root];
    const tone = touch < 1 ? filter(note, 10500 * touch ** 2) : note;
    const release = instrument === "long" ? .24 : bus === keys ? .09 : .06;
    put(bus, tone, time, gain * random(.94, 1.06), pan, speed, duration, release);
  }

  // 弱起は低いレをはじき、短い弓の合図で一拍目へつなぐ。
  play(4, "bass", 38, .48, 0, .29);
  play(6, "horn", 57, .23, .1, .28);
  for (const [tick, pitch] of [[6, 74], [6, 81], [7, 74], [8, 76]]) {
    play(tick, "vn", pitch, tick === 7 ? .29 : .39, -.16, .235);
  }

  // 三小節の主旋律を、弦からピアノに渡してもう一度弦に戻す。
  for (const [bar, phrase] of themes[which].entries()) {
    for (const [i, pitch] of phrase.entries()) {
      const tick = 10 + bar*16 + i*2;
      const accent = [1, .76, .91, .76, .97, .71, .81, .88][i];
      if (bar === 1) play(tick, "piano", pitch, .54*accent, .12, .368, .72*accent);
      else play(tick, "vn", pitch, .57*accent, -.14, .31, accent);
    }
  }
  // 応答はフレーズの隙間だけに置く。二小節目は弦が下で支える。
  for (const [tick, pitch] of [[13, 69], [17, 62], [21, 69], [25, 62], [45, 67], [49, 60]]) {
    play(tick, "piano", pitch, .25, .16, .245, .73);
  }
  play(10, "long", 62, .205, .12, 1.75);
  play(26, "long", 67, .27, -.2, 1.74);
  play(42, "long", 60, .205, .13, .86);
  play(50, "long", 64, .15, .13, .69);

  // コントラバスを拍の頭で切る。強拍にだけ金管をひと声添える。
  for (const [tick, pitch] of [[10, 38], [18, 38], [26, 43], [32, 38], [36, 43], [42, 36], [46, 36], [50, 33], [58, 38]]) {
    play(tick, "bass", pitch, tick === 58 ? .68 : .41, 0, tick === 58 ? 1.38 : .39);
    if (tick !== 18) {
      play(tick, "horn", pitch+19, .33, .09, .386);
      hit(tick-.05, "kick", (tick === 32 || tick === 36) ? .47 : .70, 0, .92);
    }
  }

  // スネアは一発ずつ。最後だけ三打から全員で合わせ、弦の開放五度を残す。
  for (const tick of [10, 26, 42]) {
    hit(tick-.04, "snareRim", .72, -.08);
    put(drums, notes.crash, tick, tick === 26 ? .14 : .182, .12, 1, .48, .28);
  }
  for (const tick of [32, 36, 46, 50]) hit(tick-.04, "snareMid", .48, -.08);
  hit(54, "snareSoft", .28, -.08);
  hit(55, "snareMid", .39, -.08);
  hit(56, "snare2", .51, -.08);
  hit(58, "snareRim", .85, -.08);
  hit(58, "crash", .245, .16);
  play(58, "vc", 50, .25, .07, .44);
  play(58, "brass", 69, .24, .13, .43);
  play(58, "long", 62, .28, -.21, 2.32);
  play(58, "long", 69, .325, .23, 2.32);
  play(58, "long", 74, .31, -.12, 2.04);

  return master([0, 1].map(side => {
    const d = drums[side], b = band[side], k = keys[side];
    // 打音の立ち上がりを強め、低音を除いた短い残響を弦と鍵盤で共有する。
    const crack = filter(d, 2000, true);
    for (let i = 0; i < LENGTH; i++) d[i] += .45*crack[i];
    const wet = room(b.map((v, i) => v + 1.07*k[i] + .22*d[i]), side);
    const mix = filter(b.map((v, i) => v + k[i] + d[i] + bass[side][i] + wet[i]), 44, true);
    const air = filter(mix, 3800, true);
    return mix.map((v, i) => v + .54*air[i]);
  }));
}

const source = new URL("samples/", import.meta.url);
const output = new URL("../../../assets/audio/se/versus/", import.meta.url);
const notes = {};
for (const filename of readdirSync(source)) {
  if (!/\.(flac|wav)$/.test(filename)) continue;
  const file = fileURLToPath(new URL(filename, source));
  const bytes = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f64le", "-"]);
  notes[filename.split(".")[0]] = normalize(new Float64Array(Uint8Array.from(bytes).buffer));
}

mkdirSync(output, { recursive: true });
for (const which of Object.keys(themes)) {
  const [left, right] = render(which, notes);
  const pcm = Buffer.alloc(LENGTH * 4);
  for (let i = 0; i < LENGTH; i++) {
    pcm.writeInt16LE(Math.round(32767 * left[i]), i*4);
    pcm.writeInt16LE(Math.round(32767 * right[i]), i*4 + 2);
  }
  const file = fileURLToPath(new URL("score-" + which + ".mp3", output));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", String(SR), "-ac", "2",
    "-i", "-", "-c:a", "libmp3lame", "-b:a", "192k", file], { input: pcm });
}
