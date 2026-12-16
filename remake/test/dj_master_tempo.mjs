// PCM-level master-tempo checks. No audio devices or external files required.
import assert from 'node:assert/strict';
import { stretchTempo } from '../previews/dj/master-tempo.mjs';

const context = {
  createBuffer(numberOfChannels, length, sampleRate) {
    const planes = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    return {
      numberOfChannels, length, sampleRate, duration: length / sampleRate,
      getChannelData: i => planes[i],
      copyToChannel: (data, i) => planes[i].set(data),
    };
  },
};

// Fraction of the rendered signal at a given frequency, independent of phase.
function toneStrength(buffer, hz) {
  let sin = 0, cos = 0, energy = 0;
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const phase = 2 * Math.PI * hz * i / buffer.sampleRate;
    sin += samples[i] * Math.sin(phase);
    cos += samples[i] * Math.cos(phase);
    energy += samples[i] ** 2;
  }
  return Math.hypot(sin, cos) / Math.sqrt(energy * samples.length / 2);
}

// Native and procedural sample rates, higher and lower tempos, bass and lead.
// Inverted stereo would cancel out if the search used a plain mono sum.
for (const [from, to, sampleRate, hz] of [[126, 120, 44100, 440], [116, 128, 48000, 55], [128, 116, 24000, 440]]) {
  const input = context.createBuffer(2, Math.round(sampleRate * 3.5), sampleRate);
  const left = input.getChannelData(0), right = input.getChannelData(1);
  for (let i = 0; i < left.length; i++) {
    left[i] = .5 * Math.sin(2 * Math.PI * hz * i / sampleRate);
    right[i] = -left[i];
  }
  const original = left.slice(), rate = to / from;
  const result = await stretchTempo(context, input, rate, undefined, 0, from);
  assert.equal(result.length, Math.round(input.length / rate));
  assert.equal(result.sampleRate, sampleRate);
  assert.equal(result.numberOfChannels, 2);
  assert.ok(toneStrength(result, hz) > .90, 'preserves the original note');
  assert.ok(toneStrength(result, hz * rate) < .1, 'no resampled pitch');
  assert.ok(result.getChannelData(0).every((v, i) => v === -result.getChannelData(1)[i]));
  assert.deepEqual(left, original, 'the source can be played again at native speed');
}

// Downbeats, offbeats and hats must move with the grid without disappearing or
// repeating. Include the preroll and tail used by the 32-bar MP3 recordings.
for (const [from, to] of [[116, 128], [128, 116]]) {
  const sampleRate = 44100, first = .05, rate = to / from;
  const input = context.createBuffer(1, Math.round(sampleRate * (first + 128 * 60 / from + .1)), sampleRate);
  const expected = [];
  for (let i = 0; i < 128 * 4; i++) {
    const onset = sampleRate * (first + i * 15 / from);
    input.getChannelData(0)[Math.round(onset)] = 1;
    expected.push(Math.round(onset / rate));
  }
  const result = await stretchTempo(context, input, rate, undefined, first, from);
  const actual = [];
  result.getChannelData(0).forEach((v, i) => {
    if (v !== 0) { assert.equal(v, 1); actual.push(i); }
  });
  assert.equal(actual.length, expected.length);
  assert.ok(actual.every((at, i) => Math.abs(at - expected[i]) <= 1));
  assert.equal(await stretchTempo(context, input, 1), input, 'unity bypass');
  const controller = new AbortController();
  const pending = stretchTempo(context, input, rate, controller.signal, first, from);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  await assert.rejects(stretchTempo(context, input, 1, controller.signal), { name: 'AbortError' });
}
console.log('PASS DJ master tempo: original pitch, stereo, 32-bar timing, cancellation');
