// Small, local samples for the performance break. Keep the audio RNG separate from
// the one that decides the next song and whether a beat slips.
function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

/** Cut one beat around the outgoing record's playhead before its full PCM is freed.
 * Reverse it once here because negative playback rates aren't portable in Web Audio. */
export function scratchCut(context, track, beat, deck) {
  if (!track?.buffer?.copyFromChannel && !track?.samples) return null;
  const rate = track.buffer?.sampleRate || context.sampleRate, duration = 60 / track.nativeBpm;
  const length = Math.round(duration * rate), center = track.firstBeat + beat * duration;
  const size = track.buffer?.length ?? track.samples.length;
  const offset = Math.max(0, Math.min(Math.round(center * rate - length / 2), size - length));
  const a = new Float32Array(length), b = new Float32Array(length);
  if (track.buffer?.copyFromChannel) track.buffer.copyFromChannel(a, 0, offset);
  else a.set(track.samples.subarray(offset, offset + length));

  // Clear space for the kick on the playing deck. Normalize the midrange so quiet
  // cuts still speak, then mix in a short vowel-like rasp and needle friction.
  const random = noise(deck + 5), hp = 1 - Math.exp(-2 * Math.PI * 180 / rate);
  let bass = 0, power = 0, phase = 0;
  for (let i = 0; i < length; i++) {
    bass += hp * (a[i] - bass);
    a[i] -= bass;
    power += a[i] ** 2;
  }
  const gain = Math.min(5, .105 / Math.sqrt(power / length + 1e-9));
  for (let i = 0; i < length; i++) {
    const t = i / length, edge = Math.min(1, i / 120, (length - i - 1) / 120);
    phase += 2 * Math.PI * (160 + 62 * t + 11 * Math.sin(t * 14) + 14 * random()) / rate;
    const rasp = .10 * Math.sin(phase * 3) + .08 * Math.sin(phase * 5) + .045 * Math.sin(phase * 8);
    const x = a[i] * gain + rasp + .05 * random();
    b[length - 1 - i] = a[i] = edge * x / (1 + .55 * Math.abs(x));
  }
  const forward = context.createBuffer(1, length, rate), reverse = context.createBuffer(1, length, rate);
  forward.copyToChannel(a, 0); reverse.copyToChannel(b, 0);
  return { deck, forward, reverse, voices: new Set(), nextSlot: -Infinity, touch: null };
}

/** A baby scratch on two sixteenths. Both directions travel the same distance
 * around the cut's midpoint. A shorter pull-back gives the familiar pitch lift.
 * Small variations in the hand affect the pitch, never the length of the beat. */
export function scratchPair(speed, slot, step) {
  const upbeat = slot % 4 >= 2, accent = slot % 4 === 0;
  const push = step * .95, pull = step * (upbeat ? .71 : .88);
  const peak = 1.58 + .23 * Math.min(2.4, Math.abs(speed)) + (accent ? .14 : 0);
  const sign = Math.sign(speed);
  return [
    { sign, duration: push, peak, level: accent ? 1 : .89 },
    { sign: -sign, duration: pull, peak: peak * push / pull, level: upbeat ? .79 : .92,
      back: true, chop: slot % 8 >= 6 },
  ];
}

/** Schedule the acceleration, release and optional fader cut on the audio
 * clock. A pair can finish even when a phone misses several animation frames. */
export function playStroke(voice, stroke, at, deadline) {
  const { duration, peak, level, back, chop } = stroke;
  const { source, gain } = voice, speed = source.playbackRate, amp = gain.gain;
  const end = voice.end = Math.min(at + duration, deadline);
  const t = ratio => at + (end - at) * ratio;
  // The glide occupies 24% of a stroke, with linear ramps on either side.
  const rise = back ? .18 : .34, edge = .18;
  const travel = peak * duration * (.24 + .76 * (1 + edge) / 2);
  speed.setValueAtTime(peak * edge, at);
  speed.linearRampToValueAtTime(peak, t(rise));
  speed.setValueAtTime(peak, t(rise + .24));
  speed.linearRampToValueAtTime(peak * edge, end);
  amp.setValueAtTime(0, at);
  amp.linearRampToValueAtTime(level, Math.min(at + .006, t(.25)));
  if (chop) {
    amp.setValueAtTime(level, t(.35));
    amp.linearRampToValueAtTime(0, t(.42));
    amp.setValueAtTime(0, t(.53));
    amp.linearRampToValueAtTime(level, t(.60));
  }
  amp.setValueAtTime(level * .91, t(.74));
  amp.linearRampToValueAtTime(0, end);
  source.start(at, Math.max(0, (source.buffer.duration - travel) / 2), travel);
}

/** A short stereo swell underneath the recorded cheers in sfx.mjs. */
export function crowdSwell(context) {
  const rate = 12000, length = Math.round(rate * 1.15), random = noise(19);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = new Float32Array(length);
    let room = 0, rumble = 0;
    for (let i = 0; i < length; i++) {
      room += .55 * (random() - room);
      rumble += .14 * (room - rumble);
      const t = i / length;
      data[i] = (room - rumble) * .3 * Math.min(1, t * 6) * (1 - t) ** 2;
    }
    for (let voice = 0; voice < 6; voice++) {
      const start = Math.floor((1 + random()) * rate * .11);
      const len = Math.floor((.65 + .23 * random()) * rate), pitch = 370 + 150 * random();
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, lift = 4 * t * (1 - t);
        phase += pitch * (1 + .55 * lift - .18 * t + .08 * random()) / rate;
        if (phase > 1) phase--;
        const wave = 2 * phase - 1;
        data[start + i] += lift ** 2 * .06 * wave * (1 - wave * wave);
      }
    }
    buffer.copyToChannel(data, channel);
  }
  return buffer;
}
