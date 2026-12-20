// 対戦曲「針が落ちる」。150 BPM、十六分音符を1刻みとする。
import { readdirSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SR = 44100;
const TICK = SR / 10;

// 基準音（MIDI番号）と録音の先頭から発音までの秒数。
const patches = {
  vn: [[62, 69, 76, 79, 83], .071], long: [[72, 79], .128], vc: [[50], .055],
  horn: [[50, 57], .040], brass: [[67], .022], piano: [[60, 67, 72, 79, 84], .022],
  harp: [[69], .022], bass: [[36], .012],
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

// 二次バターワースフィルター。低域の濁りとギターの高域の歪みを整える。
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

function presence(x, low, high, gain) {
  const mid = filter(filter(x, low, true), high);
  for (let i = 0; i < x.length; i++) x[i] += gain * mid[i];
}

// ギターは低い弦から順に弾く。ピックの位置と弾き始めの音程は左右の演奏で少しずらす。
function guitar(root, length, random) {
  const x = new Float64Array(length * TICK);
  for (const [interval, delay, gain] of [[0, 0, 1], [7, .007, .79], [12, .014, .37]]) {
    const hz = 440 * 2 ** ((root + interval - 69 + random(-.04, .04)) / 12);
    const start = Math.round(SR * delay * random(.7, 1.3));
    const pick = Math.PI * random(.12, .18);
    let phase = 0;
    for (let i = start; i < x.length; i++) {
      const t = (i - start) / SR;
      phase += 2 * Math.PI * hz / SR * 2 ** (.27 * Math.exp(-85*t) / 12);
      let value = random(-.18, .18) * Math.exp(-430*t);
      for (let k = 1; k < 36; k++) {
        const partial = Math.sin(phase * k * (1 + .000009*k*k)) * Math.sin(k*pick);
        value += partial * Math.exp(-t * (.78 + .54*k)) / k;
      }
      x[i] += value * gain * (length > 10 ? 1 + 1.4*t : 1);
    }
  }
  const drive = filter(x, 136, true).map(v => Math.tanh(3.4*v));
  const amp = filter(drive, 3500).map(v => Math.tanh(1.6*v));
  return filter(filter(amp, 130, true), 4400);
}

// 弦・鍵盤を同じ空間に置く。低域を除いて壁の反射を左右に振り、
// その反射をオールパスフィルターで拡散して打音の後ろに尾を引かせる。
function room(signal, side) {
  const dry = filter(filter(signal, 205, true), 6700);
  const wet = new Float64Array(signal.length);
  for (const delay of [1091, 1249, 1543, 1747, 1877, 2251, 2411, 2647]) {
    const n = delay + side * 86;
    const decay = .001 ** (n / (1.24 * SR));
    const echo = new Float64Array(n);
    let damp = 0;
    for (let i = 0; i < signal.length; i++) {
      const p = i % n;
      damp = .73 * echo[p] + .27 * damp;
      wet[i] += echo[p] * .082;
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
  const length = mix[0].length;
  const envelope = new Float64Array(length);
  const attack = Math.exp(-1 / (.008 * SR)), release = Math.exp(-1 / (.105 * SR));
  let peak = 0;
  for (let i = length - 1; i >= 0; i--) {
    peak = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i]), peak * attack);
    envelope[i] = peak;
  }
  peak = 0;
  for (let i = 0; i < length; i++) {
    peak = Math.max(envelope[i], peak * release);
    const gain = .74 / Math.max(1, peak) * Math.min(1, (length-1-i) / (.36*SR));
    for (const channel of mix) channel[i] *= gain;
  }
  return mix;
}

function render(which, notes) {
  const duel = which === "duel";
  const frames = TICK * (duel ? 96 : 80);
  const stereo = () => [new Float64Array(frames), new Float64Array(frames)];
  let seed = duel ? 591 : Number(which);
  function random(low, high) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return low + (high - low) * seed / 4294967296;
  }
  const drums = stereo(), band = stereo(), keys = stereo(), guitars = stereo(), bass = stereo();
  const buses = { bass, piano: keys, harp: keys };
  const [third, sixth] = which === "4" ? [78, 82] : [77, 83];

  function put(bus, wave, tick, level, pan, speed, seconds, release = .04) {
    const offset = Math.round(tick*TICK);
    const n = Math.min(Math.floor(wave.length/speed), Math.round(seconds*SR), frames - offset);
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
    const tuning = instrument === "bass" ? .2 : 0;
    const speed = 2 ** ((pitch - root + tuning + random(-.031, .031)) / 12);
    const time = tick - attack * 10 / speed + random(-.05, .05);
    const bus = buses[instrument] || band;
    // 弱い打鍵や短い弓は高い倍音も控えめに。
    const note = notes[instrument+root];
    const tone = touch < 1 ? filter(note, 10500 * touch ** 2) : note;
    const release = instrument === "long" ? .24 : bus === keys ? .09 : .06;
    put(bus, tone, time, gain * random(.94, 1.06), pan, speed, duration, release);
  }

  // 低弦を指で弾く弱起と、バイオリンと金管の応答。
  play(4, "bass", 38, .51, 0, .58);
  play(4.1, "vc", 50, .19, .29);
  for (const [tick, pitch] of [[6, 74], [6, 81], [7, 74], [8, 76]]) {
    play(tick, "vn", pitch, .29, .23, .29);
    play(tick, "horn", pitch-12, .24, -.29, .25);
    play(tick, "piano", pitch-12, .26, -.15, .32);
  }
  play(6, "brass", 69, .28, .18);

  // 弦とピアノの右手を重ね、拍の裏は一段下の音域で軽く返す。
  for (const [bar, phrase] of themes[which].entries()) {
    for (const [i, pitch] of phrase.entries()) {
      const tick = 10 + bar*16 + i*2;
      const accent = [1, .69, .88, .78, .94, .71, .80, .90][i];
      const phraseGain = [1 - .16 * Math.sin(i * Math.PI / 7), .90 + .02*i, .99 + .025*i][bar];
      const level = accent * phraseGain;
      play(tick, "vn", pitch, .48*level, -.48, .39*accent, accent);
      play(tick+.08, "vn", pitch-12, .27*level, .67, .34*accent, accent);
      play(tick, "piano", pitch, .35*level, .37, .35*accent, accent);
      play(tick+.055, "piano", pitch-12, .31*level, .05, .33, accent);
      const reply = bar ? [69, 62, sixth-12, 62][i % 4] : [62, 69][i % 2];
      play(tick+1.06, "piano", reply, .22*level, -.29, .25, .7);
      play(tick+1.10, "harp", reply+12, .22*level, -.63, .29, .8);
    }
  }
  for (const [tick, a, b] of [[10, third, 81], [26, 79, sixth], [42, 76, 81], [50, 73, 76], [58, 69, 74]]) {
    const duration = tick === 42 || tick === 50 ? .87 : 1.68;
    play(tick, "long", a, .18, -.61, duration);
    play(tick, "long", b, .18, .61, duration);
  }

  // 最初の一発の後は弦と鍵盤を残す。二小節目から和音を畳みかける。
  for (const [tick, root, level] of [[14, 45, .30], [18, 38, .43], [22, 45, .32]]) {
    play(tick, "bass", root, level, 0, .43);
    play(tick+.07, "vc", root+12, level*.54, .36, .32, .78);
  }
  const chords = [[10, 5, 38], [26, 5, 38], [32, 3, 38], [36, 3, 38], [40, 2, 38],
                  [42, 3, 36], [46, 4, 36], [50, 7, 33], [58, 16, 38]];
  for (const [tick, length, root] of chords) {
    for (const side of [-1, 1]) {
      const wave = guitar(root, length, random);
      put(guitars, wave, tick+.05*side, tick === 58 ? .14 : .095, .82*side, 1, length/10, .11);
    }
    play(tick+.14, "bass", root, tick === 58 ? .64 : .55, 0, length/10);
    play(tick, "vc", root+12, .34, .37);
    play(tick, "horn", root+19, .32, -.26);
    play(tick, "brass", root+31, .25, .29);
    hit(tick, "kick", .71, 0, .81);
    if ([10, 26, 32, 36, 42, 58].includes(tick)) hit(tick, "crash", .24, [10, 36, 58].includes(tick) ? -.65 : .61, .98);
    if ([10, 26, 58].includes(tick)) {
      hit(tick+.10, "crash", .16, .67, 1.10);
      hit(tick+.09, "lo", tick === 58 ? .45 : .29, 0, .64);
    }
  }
  for (const tick of [12, 14, 16, 18, 20, 22, 24, 28, 30, 34, 38]) {
    hit(tick, tick%4 ? "hh" : "open", .25, -.29);
  }

  // 両手でタムを回してからスネアへ。弱い打音、強い打音、リムの音を弾き分ける。
  const snare = [
    [10, "snare2", .80], [26, "snareMid", .66], [32, "snare2", .69], [36, "snareRim", .79],
    [40, "snareMid", .71], [42, "snare2", 1.03], [46, "snareRim", 1.20], [50, "snare2", 1.16],
    [54.1, "snareSoft", .55], [55, "snareMid", .86], [55.94, "snare2", 1.11],
    [56.92, "snareMid", .94], [58, "snareRim", 1.11],
  ];
  for (const [tick, name, level] of snare) {
    hit(tick, name, level, -.08);
    if (level > 1) hit(tick, "snare", level*.85, 0, .96);
  }
  const toms = [[43, "hi", .43], [44.10, "hiSoft", .31], [45, "lo", .45], [48, "hi", .44],
                [49, "loSoft", .33], [51.10, "hiSoft", .28], [52, "lo", .42], [53, "loSoft", .38]];
  for (const [tick, name, level] of toms) hit(tick, name, level, name.startsWith("hi") ? -.31 : .4, .94);

  // シンバルの余韻を逆にたどって最後の一打へ。低いレを弓で残す。
  const swell = notes.crash.slice(0, 6*TICK).reverse().map((v, i) => v * (i / (6*TICK)) ** 2);
  put(drums, swell, 52, .38, .35, 1, .6, .012);
  play(58, "long", 62, .20, .29, 1.97);

  // 終止直前に高音を重ね、最後の和音をピアノで拾う。
  const coda = [[46, sixth], [47, 84], [49, sixth], [52, 81], [53, sixth], [55, 81], [56, 79], [57, 76],
                [58, 81], [59, 86], [60, 81], [62, 74], [66, 74], [67, 81], [68, 86]];
  for (const [tick, pitch] of coda) play(tick, "piano", pitch, tick < 60 ? .22 : .15, -.17);
  if (duel) {
    // 強打の一小節後に弦とピアノが応え、次の拍で相手の名乗りに低弦を添える。
    play(74, "long", 62, .095, -.37, 1.9);
    play(74, "long", 69, .06, .52, 1.74);
    play(78, "bass", 38, .16, 0, 1.3);
    play(78, "vc", 50, .095, .31, .42, .68);
    const answer = [[74, 74, .115], [76, 69, .08], [78, 62, .132], [82, 69, .085], [86, 74, .06]];
    for (const [tick, pitch, level] of answer) play(tick, "piano", pitch, level, -.17, .49, .68);
  }
  return master([0, 1].map(side => {
    const d = drums[side], b = band[side], k = keys[side], g = guitars[side];
    const low = bass[side].map(v => .39 * Math.tanh(4*v));
    presence(low, 115, 390, .45);
    const wet = room(b.map((v, i) => v + .76*k[i] + .56*d[i] + .32*g[i]), side);
    presence(d, 5700, 11500, .25);
    return filter(b.map((v, i) => v + k[i] + .79*d[i] + g[i] + low[i] + wet[i]), 33, true);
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
  const pcm = Buffer.alloc(left.length * 4);
  for (let i = 0; i < left.length; i++) {
    pcm.writeInt16LE(Math.round(32767 * left[i]), i*4);
    pcm.writeInt16LE(Math.round(32767 * right[i]), i*4 + 2);
  }
  const file = fileURLToPath(new URL("score-" + which + ".mp3", output));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", String(SR), "-ac", "2",
    "-i", "-", "-c:a", "libmp3lame", "-b:a", "192k", file], { input: pcm });
}
