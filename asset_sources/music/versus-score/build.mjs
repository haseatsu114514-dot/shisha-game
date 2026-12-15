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

// ピックとピックアップの位置で節になる倍音を引き、弦を押さえた音は高域から減衰させる。
// ソロの音は弦を滑らせて入り、伸ばしたところだけ左手で揺らす。
function string(pitch, seconds, random, { mute = false, slide = 0, vibrato = 0, bass = false } = {}) {
  const out = new Float64Array(Math.round(seconds * SR));
  const hz = 440 * 2 ** ((pitch - 69) / 12);
  const pick = Math.PI * random(.096, .19), pickup = Math.PI * (bass ? .28 : random(.10, .14));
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
    const decay = Math.exp(-(mute ? 20 + k*2.4 : .84 + k*.43) / SR);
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
function electric(pitch, ticks, random, { lead = false, mute = false, slide = 0, side = 0 } = {}) {
  const seconds = ticks / 10;
  const x = new Float64Array(Math.round(seconds*SR));
  const strings = lead ? [[0, 1]] : [[0, 1], [7, .82], [12, mute ? .19 : .51]];
  for (const [i, [interval, gain]] of strings.entries()) {
    const note = pitch + interval + random(-.038, .038);
    const wave = string(note, seconds, random, { mute, slide, vibrato: lead ? .28 : .026 });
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
    const gain = .74 / Math.max(1, peak) * Math.min(1, (LENGTH-1-i) / (.36*SR));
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

  // 一小節目は低いレをペダルに刻み、二小節目からソ→ファ→ソと上がる。
  // 4章は旋律のミ♭・ファ♯を生かすため、ソ短調とミ♭を経由する。
  const east = which === "4";
  const guitars = stereo(), lead = stereo(), low = stereo();
  const duck = new Float64Array(LENGTH).fill(1);

  function riff(tick, root, ticks, mute = false, accent = 1) {
    for (const side of [-1, 1]) {
      const wave = electric(root, ticks, random, { mute, side });
      put(guitars, wave, tick+.053*side, (mute ? .158 : .179)*accent,
        .94*side, 1, ticks/10, tick >= 58 ? 1.16 : mute ? .022 : .038);
    }
  }
  function solo(tick, pitch, ticks, accent, pan = .08, slide = 0) {
    const wave = electric(pitch, ticks, random, { lead: true, slide });
    put(lead, wave, tick+random(-.026, .026), .171*accent, pan, 1, ticks/10, tick >= 58 ? .86 : .024);
  }
  function pluck(tick, pitch, ticks, level) {
    // ベースは芯の低音とピックの輪郭を分けて鳴らす。
    const wave = string(pitch, ticks/10, random, { bass: true });
    const grind = filter(wave, 190, true).map(v => Math.tanh(4*v));
    const note = filter(wave, 2100).map((v, i) =>
      .34*Math.tanh(3*v) + .088*grind[i]);
    put(low, note, tick+.04, level, 0, 1, ticks/10, tick >= 58 ? .68 : .025);
    play(tick, "bass", pitch+12, .23*level, 0, .21);
  }
  function kick(tick, level = 1) {
    // 低い胴鳴りと高速のビーター。直後だけベースを引く。
    put(drums, notes.kick, tick-.067, level*.69, 0, .7, .23);
    put(drums, filter(notes.kick, 1500, true), tick-.052, level*1.15, 0, 1.22, .09);
    const at = Math.round(tick*TICK);
    for (let i = 0; i < TICK && at+i < LENGTH; i++) {
      duck[at+i] = 1 - .64*level * Math.exp(-i/(.043*SR));
    }
  }
  function snare(tick, level = 1) {
    hit(tick-.068, level < .5 ? "snareSoft" : level < .9 ? "snareMid" : "snare2", .95*level, -.08);
    if (level > .6) hit(tick-.047, "snare", .88*level, .05, .97);
  }
  function swell(tick, length, level) {
    const cymbal = notes.crash.slice(0, length*TICK).reverse().map((v, i) => v*(i/(length*TICK))**2);
    put(drums, cymbal, tick, level, .48, 1, length/10, .012);
  }

  // 紋章。シンバルを吸い込んでから低音と二つの短い打音で顔合わせへ。
  swell(0, 4, .38);
  riff(4, 38, 1.55, true);
  pluck(4, 26, 1.7, 1);
  kick(4);
  riff(6, 38, 2.7);
  for (const [tick, pitch] of [[6, 74], [6, 81], [7, 74], [8, 76]]) {
    play(tick, "vn", pitch, .29, .23, .29);
    play(tick, "horn", pitch-12, .21, -.29, .25);
    play(tick, "piano", pitch-12, .25, -.15, .32);
  }
  hit(6, "hi", .61, -.39);
  hit(7, "lo", .56, .39);
  snare(8, .82);
  swell(5, 5, .34);

  // 左右のギターは開放とブリッジミュートを交互に。二小節目の終わりで全員が切る。
  // 各列は十六分の位置、ルート、長さ。刻みの合間にベースだけが動く。
  const middle = east ? 39 : 41;
  const chords = [[10, 38, 3.35], [16, 45, 1.78], [20, 38, 2.1], [24, 48, 1.7],
    [26, 43, 3.4], [32, middle, 2.42], [36, 43, 2.75],
    [42, east ? 46 : 48, 3.73], [46, east ? 43 : 41, 3.84], [50, 45, 4.25], [58, 38, 19]];
  for (const chord of chords) riff(...chord);
  for (const tick of [13, 14, 15, 18, 19, 22, 23, 29, 30, 31, 35, 54, 55]) {
    riff(tick, tick < 26 ? 38 : tick < 36 ? 43 : 45, .92, true, tick%2 ? .82 : 1);
  }
  for (const [tick, root, count] of [
    [10,26,3], [13,26,1], [14,26,2], [16,33,2], [18,26,2], [20,26,3], [23,33,1], [24,36,2],
    [26,31,3], [29,31,1], [30,38,2], [32,middle-12,3], [35,middle-5,1], [36,31,2], [38,43,1],
    [42,east?34:36,3], [45,31,1], [46,east?31:29,2], [48,east?34:36,2],
    [50,33,3], [53,33,1], [54,40,1], [55,33,1], [58,26,17],
  ]) pluck(tick, root, count, tick%2 ? .68 : .91);

  // 主旋律は録音の弦とピアノにギターを合わせ、折り返しから三度下で応える。
  const lower = east
    ? [69,69,70,72,74,75,74,75,78,78,79,79]
    : [69,69,71,72,72,74,74,76,77,77,79,79];
  for (const [bar, phrase] of themes[which].entries()) {
    for (const [i, pitch] of phrase.entries()) {
      const tick = 10 + bar*16 + i*2;
      const accent = [1, .77, .92, .78, .98, .78, .85, .93][i];
      const length = [2.03, 1.71, 2.02, 1.9, 2.04, 1.54, 1.78, 2.02][i];
      const slide = i === 0 ? -1.7 : i === 4 ? -.64 : 0;
      solo(tick, pitch, length, accent, bar === 0 ? -.05 : -.26, slide);
      if (bar === 1 || (bar === 2 && i < 4)) {
        const harmony = lower[pitch%12] + 12*(Math.floor(pitch/12)-6);
        solo(tick+.07, harmony, length, .69*accent, .52);
      }
      play(tick, "vn", pitch, .35*accent, -.41, .36*accent, accent);
      play(tick+.09, "vn", pitch-12, .19*accent, .60, .31*accent, accent);
      play(tick, "piano", pitch, .31*accent, .28, .34*accent, accent);
      if (bar === 0 || (bar === 1 && i >= 6)) {
        const reply = bar ? [69, 62, sixth-12, 62][i % 4] : [62, 69][i % 2];
        play(tick+1.06, "piano", reply, .22*accent, -.29, .25, .7);
        play(tick+1.1, "harp", reply+12, .22*accent, -.63, .29, .8);
      }
    }
  }
  for (const [tick, a, b, duration] of [[10,third,81,1.67], [26,79,sixth,1.41],
      [42,east?74:76,east?82:79,.87], [50,73,76,.8], [58,69,74,1.94]]) {
    play(tick, "long", a, .131, -.62, duration);
    play(tick, "long", b, .131, .62, duration);
  }
  for (const [tick, root] of chords) {
    if (tick === 16 || tick === 20 || tick === 24) continue;
    play(tick, "vc", root+12, .23, .36);
    play(tick, "horn", root+19, .22, -.26);
    play(tick, "brass", root+24, .21, .36);
  }

  // 二拍目・四拍目のバックビートと、ギターの裏を拾うツーバス。
  for (const tick of [10, 13, 16, 18, 19, 20, 23, 24, 26, 29, 31, 32, 35, 36, 38,
    42, 43, 46, 47, 50, 52, 54, 55, 58]) kick(tick, tick === 58 ? 1.22 : tick%2 ? .71 : .96);
  for (const tick of [14, 22, 30, 38, 46, 50, 58]) snare(tick, tick === 58 ? 1.29 : 1.04);
  for (const tick of [17, 21, 27, 33]) snare(tick+.06, .30);
  for (const tick of [12, 14, 16, 18, 20, 22, 24, 28, 30, 32, 34, 36, 38, 44, 48]) {
    hit(tick, tick%4 ? "open" : "hh", tick%4 ? .34 : .42, -.39);
  }
  for (const tick of [10, 26, 36, 42, 50, 58]) {
    hit(tick, "crash", .39, tick === 36 || tick === 50 ? -.67 : .67, .97);
    if (tick === 10 || tick === 58) hit(tick+.08, "crash", .31, -.74, 1.09);
  }
  // 紋章が戻るところで溜め、左右にタムを回して最後のスネアから半拍空ける。
  swell(37, 5, .47);
  for (const [tick, drum, gain, pan] of [[42,"hi",.63,-.43], [43,"hiSoft",.41,-.36],
    [44,"lo",.62,.4], [45,"loSoft",.42,.45], [48,"hi",.65,-.37], [49,"lo",.61,.5],
    [51,"hiSoft",.51,-.41], [52,"hi",.64,-.43], [53,"lo",.69,.41], [58,"lo",.75,.28]]) {
    hit(tick, drum, gain, pan, tick === 58 ? .71 : .96);
  }
  snare(54, .71);
  snare(55, .98);
  snare(56, 1.17);
  swell(52, 6, .47);

  // 和音の上でソロのレを揺らし、ピアノの分散和音で遠ざかる。
  solo(58, 74, 16.4, .84, -.26, -.44);
  solo(58.13, 69, 13.7, .49, .54);
  play(58, "long", 62, .21, .29, 1.97);
  const coda = [[46, sixth], [47, 84], [49, sixth], [52, 81], [53, sixth], [55, 81], [56, 79], [57, 76],
                [58, 81], [59, 86], [60, 81], [62, 74], [66, 74], [67, 81], [68, 86]];
  for (const [tick, pitch] of coda) play(tick, "piano", pitch, .22, -.17);
  return master([0, 1].map(side => {
    const d = drums[side], b = band[side], k = keys[side], g = guitars[side];
    const bassTrack = low[side].map((v, i) => (v + bass[side][i]) * duck[i]);
    const echo = Math.round((side ? .30 : .20)*SR);
    const melody = lead[side].map((v, i) => v + .18*(lead[1-side][i-echo] || 0));
    const wet = room(b.map((v, i) => v + .84*k[i] + .66*d[i] + .45*g[i] + .74*melody[i]), side);
    presence(d, 5400, 12000, .42);
    return filter(b.map((v, i) => v + k[i] + .81*d[i] + g[i] + bassTrack[i] + melody[i] + wet[i]), 28, true);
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
