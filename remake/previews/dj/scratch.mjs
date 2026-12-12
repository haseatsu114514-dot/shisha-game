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
  const rate = context.sampleRate, duration = 60 / track.nativeBpm;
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
  return { deck, forward, reverse, position: forward.duration / 2 };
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
