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

// ピックとピックアップの位置で節になる倍音を引き、高次の倍音から減衰させる。
// 最初の単音は弦を滑らせて入り、終止で伸ばす単音は左手で揺らす。
function string(pitch, seconds, random, { slide = 0, vibrato = 0 } = {}) {
  const out = new Float64Array(Math.round(seconds * SR));
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const pick = Math.PI * random(.096, .19), pickup = Math.PI * random(.10, .14);
  const phase = new Float64Array(out.length);
  let angle = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const bend = .38 * Math.exp(-65*t) + slide * Math.exp(-54*t)
      + vibrato * Math.min(1, Math.max(0, (t-.08)*5)) * Math.sin(37*t);
    angle += 2 * Math.PI * hz * 2 ** (bend/12) / SR;
    phase[i] = angle;
    out[i] = random(-.26, .26) * Math.exp(-310*t);
  }
  // 鋼弦の高次倍音は整数倍よりわずかに高い。
  const partials = Math.min(52, Math.floor(8900/hz));
  for (let k = 1; k <= partials; k++) {
    const partial = k * (1 + .000012*k*k);
    const decay = Math.exp(-(.84 + k*.43) / SR);
    let amplitude = Math.sin(k*pick) * Math.sin(k*pickup) / k;
    for (let i = 0; i < out.length; i++) {
      out[i] += amplitude * Math.sin(partial * phase[i]);
      amplitude *= decay;
    }
  }
  return out;
}

// キャビネットの共鳴・中域のくぼみ・プレゼンスを作るピーキングEQ。
function peakEQ(x, hz, db, q) {
  const w = 2*Math.PI*hz/SR, a = 10 ** (db/40), alpha = Math.sin(w)/(2*q);
  const scale = 1/(1+alpha/a);
  const b0 = (1+alpha*a)*scale, b1 = -2*Math.cos(w)*scale;
  const b2 = (1-alpha*a)*scale, a2 = (1-alpha/a)*scale;
  let s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0*x[i] + s1;
    s1 = b1*(x[i]-y) + s2;
    s2 = b2*x[i] - a2*y;
    x[i] = y;
  }
}

// 左右で別テイクを弾き、ピッキングの粒を残したままアンプを二段歪ませる。
function electric(pitch, ticks, random, { lead = false, slide = 0, side = 0 } = {}) {
  const seconds = ticks / 10;
  const x = new Float64Array(Math.round(seconds*SR));
  const strings = lead ? [[0, 1]] : [[0, 1], [7, .82], [12, .51]];
  for (const [i, [interval, gain]] of strings.entries()) {
    const note = pitch + interval + random(-.038, .038);
    const wave = string(note, seconds, random, { slide, vibrato: lead ? .28 : .026 });
    const delay = Math.round(i * SR * random(.002, .005));
    for (let j = delay; j < x.length; j++) x[j] += gain * wave[j-delay];
  }
  const di = filter(x, lead ? 280 : 190, true);
  peakEQ(di, 1080, 4, .8);
  const drive = filter(di.map(v => Math.tanh(4.4*v + .1) - Math.tanh(.1)), 4400);
  const amp = drive.map(v => Math.tanh(3.2*v));
  const cab = filter(filter(amp, 85, true), lead ? 4050 : 5100);
  peakEQ(cab, 125, 3, 1.4);
  peakEQ(cab, 370, -5, .86);
  peakEQ(cab, 830, lead ? 1 : -4, 1.4);
  peakEQ(cab, 1690 + side*180, 3, 2.1);
  peakEQ(cab, 2550 + side*155, -3, 2.9);
  peakEQ(cab, 3440 + side*240, 3, 2);
  return filter(cab, 5800);
}

// 弦・鍵盤を同じ空間に置く。低域を除いて壁の反射を左右に振り、
// その反射をオールパスフィルターで拡散して打音の後ろに尾を引かせる。
function room(signal, side) {
  const dry = filter(filter(signal, 205, true), 6700);
  const wet = new Float64Array(signal.length);
  for (const delay of [1091, 1249, 1543, 1747, 1877, 2251, 2411, 2647]) {
    const n = delay + side * 86;
    const decay = .001 ** (n / (1.72 * SR));
    const echo = new Float64Array(n);
    let damp = 0;
    for (let i = 0; i < signal.length; i++) {
      const p = i % n;
      damp = .73 * echo[p] + .27 * damp;
      wet[i] += echo[p] * .116;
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
    const gain = .735 / Math.max(1.31, peak) * Math.min(1, (LENGTH-1-i) / (.36*SR));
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
  const drums = stereo(), band = stereo(), keys = stereo(), bass = stereo(), guitars = stereo();
  const buses = { bass, piano: keys, harp: keys };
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

  // 低い弦を滑らせて、二音の弱起から一拍目の合奏へ。
  const slide = electric(38, 2.5, random, { lead: true, slide: -6 });
  put(guitars, slide, 3.96, .127, .19, 1, .22, .091);
  play(4, "bass", 38, .54, .06, .39);
  play(4.1, "vc", 50, .16, .29);
  for (const [tick, pitch] of [[6, 74], [6, 81], [7, 74], [8, 76]]) {
    play(tick, "vn", pitch, .40, .23, .29);
    play(tick, "horn", pitch-12, .32, -.29, .25);
    play(tick, "piano", pitch-12, .36, -.15, .32);
  }
  play(6, "brass", 69, .28, .18);
  hit(8, "snareSoft", .29, -.12);

  // 弓の跳ねにピアノを合わせ、音を離した後ろから裏の十六分音符を返す。
  // 金属弦を弾くチェンバロの高い倍音をハープとピアノに重ねる。
  function pluck(tick, pitch, gain, pan) {
    const wave = string(pitch, .285, random);
    const bright = filter(wave, 1500, true);
    put(keys, bright, tick, gain, pan, 1, .285, .13);
  }
  for (const [bar, phrase] of themes[which].entries()) {
    for (const [i, pitch] of phrase.entries()) {
      const tick = 10 + bar*16 + i*2;
      const accent = [1, .72, .94, .79, .97, .72, .78, .85][i];
      play(tick, "vn", pitch, .47*accent, -.47, .318, accent);
      play(tick, "vn", pitch-12, .195*accent, .48, .285);
      play(tick, "piano", pitch, .33*accent, .31, .275);
      play(tick+.055, "piano", pitch-12, .38*accent, .05, .26);
      pluck(tick+.02, pitch, .30*accent, .23);
      const reply = bar ? [69, 62, sixth-12, 62][i % 4] : [62, 69][i % 2];
      play(tick+1.04, "piano", reply, .33, -.33, .25, .83);
      play(tick+1.08, "harp", reply+12, .33, -.56, .29);
      pluck(tick+1.03, reply+12, .46, -.39);
    }
  }
  for (const [tick, a, b] of [[10, third, 81], [26, 79, sixth], [42, 76, 81], [50, 73, 76], [58, 69, 74]]) {
    const duration = tick === 58 ? 2.31 : tick >= 42 ? .91 : 1.77;
    const level = tick === 58 ? .39 : .15;
    play(tick, "long", a, level, -.54, duration);
    play(tick-.12, "long", b, level, .57, duration);
  }

  // 和音の後は弦と鍵盤に譲る。二小節目から金管とギターで同じリズムを打ち込む。
  const chords = [[10, 5.8, 38], [26, 5.2, 38], [32, 2.9, 38], [36, 3.1, 38], [40, 1.7, 38],
                  [42, 3.3, 36], [46, 3.6, 36], [50, 6.1, 33], [58, 22, 38]];
  for (const [tick, length, root] of chords) {
    for (const side of [-1, 1]) {
      const wave = electric(root, length, random, { side });
      put(guitars, wave, tick+.066*side, tick === 58 ? .247 : .128, .86*side, 1, length/10, .078);
    }
    play(tick, "bass", root, tick === 58 ? .91 : .68, 0, length/10);
    play(tick, "vc", root+12, .30, .37);
    play(tick, "horn", root+19, .31, -.26);
    play(tick, "brass", root+31, .29, .29);
    hit(tick-.054, "kick", .93, 0, .86);
    put(drums, filter(notes.kick, 1600, true), tick-.046, .63, 0, 1.25, .086);
    if ([10, 26, 32, 36, 42, 58].includes(tick)) hit(tick, "crash", .38, [10, 36, 58].includes(tick) ? -.55 : .56, .97);
    if ([10, 26, 58].includes(tick)) hit(tick+.10, "crash", .208, .52, 1.12);
  }
  for (const [tick, root] of [[14, 38], [18, 38], [22, 45], [24, 36], [30, 38], [55, 33]]) {
    play(tick, "bass", root, .40, -.06, .19);
    play(tick, "vc", root+12, .11, .25, .18, .75);
  }
  for (const tick of [12, 14, 16, 18, 20, 22, 24, 28, 30, 34, 38]) {
    hit(tick, tick%4 ? "hh" : "open", .215, -.29);
  }

  // 両手でタムを回してからスネアへ。弱い打音、強い打音、リムの音を弾き分ける。
  const snare = [
    [10, "snare2", .80], [26, "snareMid", .66], [32, "snare2", .69], [36, "snareRim", .79],
    [40, "snareMid", .71], [42, "snare2", 1.03], [46, "snareRim", 1.20], [50, "snare2", 1.16],
    [54.1, "snareSoft", .55], [55, "snareMid", .86], [55.94, "snare2", 1.11],
    [56.92, "snareMid", .94], [58, "snareRim", 1.11],
  ];
  for (const [tick, name, level] of snare) {
    hit(tick-.048, name, 1.23*level, -.08);
    if (level > .7) hit(tick-.04, "snare", level*.98, .12, .94);
  }
  const toms = [[43, "hi", .43], [44.10, "hiSoft", .31], [45, "lo", .45], [48, "hi", .44],
                [49, "loSoft", .33], [51.10, "hiSoft", .28], [52, "lo", .42], [53, "loSoft", .38]];
  for (const [tick, name, level] of toms) hit(tick, name, level*1.25, name.startsWith("hi") ? -.31 : .4, .94);

  // 終止直前に高音を重ね、最後の和音をピアノで拾う。
  const coda = [[46, sixth], [47, 84], [49, sixth], [52, 81], [53, sixth], [55, 81], [56, 79], [57, 76],
                [58, 81], [59, 86], [60, 81], [62, 74], [66, 74], [67, 81], [68, 86]];
  for (const [tick, pitch] of coda) play(tick, "piano", pitch, tick < 60 ? .22 : .11, -.17);

  // 終止はレとラを鳴らし切る。和音の最高音を伸ばし、ピアノと同時に弦を離す。
  play(58, "long", 62, .22, .20, 2.25);
  play(58, "long", 74, .19, -.68, 1.62);
  const sustain = electric(62, 21.8, random, { lead: true });
  put(guitars, sustain, 58.2, .082, -.3, 1, 2.18, .72);
  play(58, "long", 81, .21, .13, 1.70);
  // 和音が残る間はギターの減衰に合わせて、弦のうねりと響板の鳴りを持ち上げる。
  for (const bus of [band, guitars]) {
    for (const side of bus) {
      for (let i = 60*TICK; i < LENGTH; i++) side[i] *= 1 + .68 * (i/TICK - 60) / 20;
    }
  }
  return master([0, 1].map(side => {
    const d = drums[side], b = band[side], k = keys[side], g = guitars[side];
    presence(d, 2400, 8800, .31);
    peakEQ(d, 170, -.4, .92);
    peakEQ(b, 530, -2.6, .85);
    peakEQ(b, 2550, -1.3, 1.15);
    peakEQ(g, 2600, 1.6, 1.3);
    peakEQ(k, 530, -.85, .8);
    peakEQ(k, 2550, -2.15, .95);
    presence(k, 3000, 7200, .39);
    const wet = room(b.map((v, i) => v + .88*k[i] + .55*d[i] + .48*g[i]), side);
    const mix = filter(b.map((v, i) => v + k[i] + .91*d[i] + g[i] + bass[side][i] + wet[i]), 45, true);
    presence(mix, 2900, 7500, .43);
    peakEQ(mix, 8200, 2.4, .97);
    peakEQ(mix, 1320, 1.65, .96);
    return mix;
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
