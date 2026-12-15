// SEAM originals. Render only selected records, in short blocks. The clip is
// the same score and oscillator phases as the full mix, starting at bar 17.
const RATE = 24000, TAU = Math.PI * 2;
const scores = {
  highWire: {
    roots: [53,55,57,52], hook: [76,0,72,76,79,0,81,0,79,76,0,74,72,0,71,72],
    answer: [81,79,76,0,72,74,76,0,74,72,71,0,69,0,71,0],
  },
  prismRush: {
    roots: [45,41,48,43], hook: [69,0,0,76,0,69,72,0,0,69,0,76,0,72,71,0],
    answer: [69,0,0,81,0,79,76,0,0,72,0,74,0,71,72,0],
  },
  coastLight: {
    roots: [48,43,45,41], hook: [76,0,79,0,84,0,0,83,0,79,76,0,74,0,0,0],
    answer: [72,0,76,0,79,0,0,76,0,72,74,0,76,0,0,0],
  },
};
const sin = Math.sin, exp = Math.exp;
function saw(p) {
  return sin(p) + .48*sin(2*p) + .31*sin(3*p) + .2*sin(4*p) + .13*sin(5*p) + .09*sin(6*p);
}
const edge = (t, duration) => Math.min(1, t*300, (duration-t)*160);

export async function renderEdm(context, cfg, signal, clip = false) {
  const score = scores[cfg.synth];
  const big = cfg.synth === 'prismRush', soft = cfg.synth === 'coastLight';
  const beat = 60/cfg.bpm;
  const start = clip ? 64*beat : -cfg.firstBeat;
  const length = Math.ceil((clip ? 3.5 : 128*beat + cfg.firstBeat + .1)*RATE);
  const buffer = context.createBuffer(2, length, RATE);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  // Like the other SEAM records, tuning is concert pitch at 122 BPM.
  const pitch = Array.from({length:100}, (_,n) => TAU*440*2**((n-69)/12)*cfg.bpm/122);
  let lastNoise = 0;
  for (let i = 0; i < length; i++) {
    if (!(i % 16384)) {
      signal?.throwIfAborted();
      if (i) await new Promise(resolve => setTimeout(resolve, 0));
    }
    const pos = (i/RATE + start)/beat;
    if (pos < 0 || pos >= 128) continue;
    const bar = Math.floor(pos/4), step = Math.floor(pos*4);
    const k = step % 16, fraction = pos%1, t = fraction*beat;
    const root = score.roots[bar%4], minor = [45,52,57].includes(root);
    const drop = bar >= 16 && bar < 28;
    const build = bar >= 12 && bar < 16;
    const rise = build ? (pos-48)/16 : 0;
    const breakDown = bar >= 8 && bar < 12;
    const tail = bar >= 28;
    const air = Math.sin((Math.round(pos*beat*RATE)+1)*78.233)*43758.5453;
    const noise = air - Math.floor(air) - .5, high = noise-lastNoise;
    lastNoise = noise;
    const pump = 1-exp(-t*13);
    const kick = breakDown || bar === 15 ? 0 :
      .52*sin(TAU*(51*t+2.8*(1-exp(-42*t))))*exp(-8*t)*edge(t,beat);
    const hatT = (pos % .5)*beat;
    const hat = high*exp(-hatT*(fraction>.499 ? 32 : 112))*(soft ? .16 : .23);
    const roll = rise>.94 ? .125 : rise>.75 ? .25 : rise>.5 ? .5 : 1;
    const sn = (pos % roll)*beat;
    const clap = (build || Math.floor(pos)%2) ?
      (.26*noise+.1*sin(1190*sn))*exp(-sn*24)*edge(sn,roll*beat) : 0;
    const sweep = high*(.3*rise*rise + .25*exp(-Math.abs(pos-64)*1.2));
    const low = pitch[root-12]*t;
    const bass = (.27*sin(low)+.075*saw(2*low))*pump*edge(t,beat)*
      (breakDown || bar===15 ? 0 : big && fraction<.45 ? .15 : 1);
    const chordT = (pos%4)*beat;
    const chord = (sin(pitch[root]*chordT) + sin(pitch[root+7]*chordT)
      + sin(pitch[root+(minor?15:16)]*chordT))*edge(chordT,4*beat);
    const pad = chord*(breakDown ? .092 : .05*pump)*(1-rise);
    const hook = bar%4===3 ? score.answer : score.hook;
    const note = hook[k], nt = (pos%.25)*beat;
    const env = edge(nt,beat/4)*exp(-nt*(soft ? 22 : big ? 5 : 9));
    const phase = pitch[note]*nt;
    const level = drop ? .135 : tail || bar<4 ? 0 : build ? .085*(1-rise) : .06;
    const amp = note ? level*env*(.35+.65*pump) : 0;
    const lead = soft ? sin(phase+.75*sin(2*phase)) : saw(phase);
    const echoNote = hook[(k+13)%16];
    const echo = echoNote ? .4*level*env*sin(pitch[echoNote]*nt) : 0;
    const center = kick+bass+pad+hat+clap+sweep+amp*lead;
    const fade = Math.min(1,(128-pos)*8, pos*120);
    left[i] = Math.tanh(1.45*(center + amp*.59*saw(phase*.994) + echo))*fade*.72;
    right[i] = Math.tanh(1.45*(center + amp*.59*saw(phase*1.006) + .24*echo))*fade*.72;
  }
  return buffer;
}
