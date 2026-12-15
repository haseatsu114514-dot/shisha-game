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
  const drive = filter(x, 156, true).map(v => Math.tanh(6*v));
  const amp = filter(drive, 4200).map(v => Math.tanh(2.4*v));
  presence(amp, 1650, 3650, .82);
  return filter(filter(amp, 170, true), 5300);
}

// 壁から返る短い反射を左右でずらし、減衰の速い残響だけを重ねる。
function room(signal, side) {
  const dry = filter(filter(signal, 260, true), 7200);
  const wet = new Float64Array(signal.length);
  for (const delay of [673, 1091, 1543, 1877, 2251, 2647]) {
    const n = delay + side * 91;
    const echo = new Float64Array(n);
    let damp = 0;
    for (let i = 0; i < signal.length; i++) {
      const p = i % n;
      damp = .65 * echo[p] + .35 * damp;
      wet[i] += echo[p] * .078;
      echo[p] = dry[i] - .71 * damp;
    }
  }
  return wet;
}

function render(which, notes) {
  let seed = which === "duel" ? 591 : Number(which);
  function random(low, high) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return low + (high - low) * seed / 4294967296;
  }
  const drums = stereo(), band = stereo(), keys = stereo(), guitars = stereo();
  const [third, sixth] = which === "4" ? [78, 82] : [77, 83];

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

  function play(tick, instrument, pitch, gain, pan, duration = .4) {
    const [roots, attack] = patches[instrument];
    const root = roots.reduce((a, b) => Math.abs(a-pitch) <= Math.abs(b-pitch) ? a : b);
    const speed = 2 ** ((pitch - root + random(-.031, .031)) / 12);
    const time = tick - attack * 10 / speed + random(-.05, .05);
    const bus = instrument === "piano" || instrument === "harp" ? keys : band;
    put(bus, notes[instrument+root], time, gain * random(.94, 1.06), pan, speed, duration, bus === keys ? .084 : .04);
  }

  // 低弦を指で弾く弱起と、バイオリンと金管の応答。
  play(4, "bass", 38, .62, .06, .56);
  play(4.1, "vc", 50, .13, .29);
  for (const [tick, pitch] of [[6, 74], [6, 81], [7, 74], [8, 76]]) {
    play(tick, "vn", pitch, .4, .23, .29);
    play(tick, "horn", pitch-12, .32, -.29, .25);
    play(tick, "piano", pitch-12, .36, -.15, .32);
  }
  play(6, "brass", 69, .28, .18);

  // 弦とピアノの右手を重ね、拍の裏は一段下の音域で軽く返す。
  for (const [bar, phrase] of themes[which].entries()) {
    for (const [i, pitch] of phrase.entries()) {
      const tick = 10 + bar*16 + i*2;
      const accent = [1, .72, .94, .79, .97, .72, .78, .85][i];
      play(tick, "vn", pitch, .48*accent, -.47);
      play(tick, "vn", pitch-12, .23*accent, .43);
      play(tick, "piano", pitch, .37*accent, .29, .30);
      play(tick+.055, "piano", pitch-12, .46*accent, .05, .33);
      const reply = bar ? [69, 62, sixth-12, 62][i % 4] : [62, 69][i % 2];
      play(tick+1.06, "piano", reply, .32, -.29, .25);
      play(tick+1.10, "harp", reply+12, .32, -.46, .29);
    }
  }
  for (const [tick, a, b] of [[10, third, 81], [26, 79, sixth], [42, 76, 81], [50, 73, 76], [58, 69, 74]]) {
    const duration = tick === 42 || tick === 50 ? .87 : 1.68;
    play(tick, "long", a, .24, -.48, duration);
    play(tick, "long", b, .25, .48, duration);
  }

  // 最初の一発の後は弦と鍵盤を残す。二小節目から和音を畳みかける。
  const chords = [[10, 5, 38], [26, 5, 38], [32, 3, 38], [36, 3, 38], [40, 2, 38],
                  [42, 3, 36], [46, 4, 36], [50, 7, 33], [58, 16, 38]];
  for (const [tick, length, root] of chords) {
    for (const side of [-1, 1]) {
      const wave = guitar(root, length, random);
      put(guitars, wave, tick+.05*side, tick === 58 ? .20 : .15, .68*side, 1, length/10, .09);
    }
    play(tick, "bass", root, tick === 58 ? .84 : .69, 0, length/10);
    play(tick, "vc", root+12, .38, .37);
    play(tick, "horn", root+19, .39, -.26);
    play(tick, "brass", root+31, .35, .29);
    hit(tick, "kick", .89, 0, .91);
    if ([10, 26, 32, 36, 42, 58].includes(tick)) hit(tick, "crash", .45, [10, 36, 58].includes(tick) ? -.42 : .54, .98);
    if ([10, 26, 58].includes(tick)) hit(tick+.10, "crash", .24, .47, 1.10);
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

  // 終止直前に高音を重ね、最後の和音をピアノで拾う。
  const coda = [[46, sixth], [47, 84], [49, sixth], [52, 81], [53, sixth], [55, 81], [56, 79], [57, 76],
                [58, 81], [59, 86], [60, 81], [62, 74], [66, 74], [67, 81], [68, 86]];
  for (const [tick, pitch] of coda) play(tick, "piano", pitch, tick < 60 ? .22 : .11, -.17);
  return [0, 1].map(side => {
    const d = drums[side], b = band[side], k = keys[side], g = guitars[side];
    presence(d, 1900, 8000, .22);
    const wet = room(b.map((v, i) => v + .79*k[i] + .59*d[i] + .32*g[i]), side);
    const mix = filter(b.map((v, i) => v + k[i] + d[i] + g[i] + wet[i]), 56, true);
    presence(mix, 1600, 6200, .44);
    return mix.map((v, i) => .68 * Math.tanh(v * 1.09) * Math.min(1, (LENGTH-1-i) / (.36*SR)));
  });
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
