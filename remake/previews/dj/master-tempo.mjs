// Master tempo. Copy grains at the original sample rate. Time changes only at
// their joins, where waveform similarity (WSOLA) keeps the phases lined up.
// Use the same positions for both channels, even for out-of-phase stereo.
function findJoin(left, right, previous, target, radius, width, sampleRate) {
  const stride = Math.max(1, Math.round(sampleRate / 4500));
  const step = Math.max(1, Math.round(sampleRate / 11025));
  let best = target, bestScore = -Infinity;
  function score(at) {
    let dot = 0, energy = 1e-12;
    for (let j = 0; j < width; j += stride) {
      const a = left[previous+j], b = right[previous+j];
      const c = left[at+j], d = right[at+j];
      dot += a*c + b*d;
      energy += a*a + b*b + c*c + d*d;
    }
    // Normalized correlation penalizes sudden volume changes. Prefer nearby
    // matches so a regular bassline doesn't pull an attack off the grid.
    const distance = (at - target) / radius;
    const value = 2*dot / energy - .12*distance*distance;
    if (value > bestScore) { bestScore = value; best = at; }
  }
  for (let i = target - radius; i <= target + radius; i += step) score(i);
  const lo = Math.max(target - radius, best - step + 1);
  const hi = Math.min(target + radius, best + step - 1);
  for (let i = lo; i <= hi; i++) score(i);
  return best;
}

// Keep kick and hat attacks intact. A fixed cut on every subdivision would
// reset the phase of sustained notes, so only pin conspicuous onsets.
function attack(x, at, span) {
  let before = 0, after = 0, edgeBefore = 0, edgeAfter = 0;
  for (let j = 0; j < span; j++) {
    const i = at + j;
    before = Math.max(before, Math.abs(x[i-span]));
    after = Math.max(after, Math.abs(x[i]));
    edgeBefore = Math.max(edgeBefore, Math.abs(x[i-span] - x[i-span-1]));
    edgeAfter = Math.max(edgeAfter, Math.abs(x[i] - x[i-1]));
  }
  return after > 2*before + .005 || edgeAfter > 2*edgeBefore + .005;
}

async function render({ channels, sampleRate, rate, firstBeat, nativeBpm }, signal, background) {
  const [left, right = left] = channels;
  const length = Math.max(1, Math.round(left.length / rate));
  const output = channels.map(() => new Float32Array(length));
  // Two grains per sixteenth note. Each grid line falls in the middle
  // of a grain, away from the fades and the local phase search.
  const hop = sampleRate * 60 / nativeBpm / 8, outHop = hop / rate;
  const width = Math.round(outHop / 4), lead = Math.round((outHop + width) / 2);
  const radius = Math.round(sampleRate * .019), span = Math.round(sampleRate * .01);
  const fade = Float32Array.from({ length: width }, (_, i) => .5 - .5*Math.cos(Math.PI*i/width));
  let shift = 0, cursor = 0, yieldAt = performance.now() + 6;
  for (let k = 0; ; k++) {
    const center = firstBeat*sampleRate + k*hop;
    const dest = Math.round(center/rate) - lead;
    if (dest < 0) continue;
    if (dest + width >= length || dest + shift + width > left.length) break;
    if (!background && performance.now() >= yieldAt) {
      await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      yieldAt = performance.now() + 6;
    }
    const anchor = Math.round(center), target = anchor - lead;
    // Pin the handles at the loop boundaries, even when the outro is quiet.
    const pinned = k === 0 || anchor + 2*hop >= left.length ||
      (k % 2 === 0 && anchor > span && anchor + span < left.length &&
      (attack(left, anchor, span) || attack(right, anchor, span)));
    // Keep enough input for the direct-copy region and the following join.
    const next = Math.min(length, dest + Math.ceil(outHop) + width);
    const last = left.length - (next - dest);
    const search = Math.min(radius, target, last - target);
    const start = !pinned && search > 0
      ? findJoin(left, right, dest+shift, target, search, width, sampleRate)
      : Math.max(0, Math.min(target, last));
    for (let ch = 0; ch < channels.length; ch++) {
      const x = channels[ch], y = output[ch];
      y.set(x.subarray(cursor+shift, dest+shift), cursor);
      for (let i = 0; i < width; i++) {
        const a = x[dest+shift+i];
        y[dest+i] = a + fade[i]*(x[start+i]-a);
      }
    }
    cursor = dest + width;
    shift = start - dest;
  }
  channels.forEach((x, ch) => output[ch].set(x.subarray(cursor+shift, length+shift), cursor));
  return output;
}

// Full songs run off the UI thread. AudioBuffer memory is owned by Web Audio:
// the worker gets a copy and transfers only the newly rendered channels back.
if (typeof WorkerGlobalScope !== 'undefined' && self.location.href === import.meta.url) {
  self.onmessage = async ({ data }) => {
    try {
      const result = await render(data, null, true);
      self.postMessage(result, result.map(x => x.buffer));
    } catch {
      // An async worker rejection would otherwise leave the deck waiting forever.
      self.postMessage(null);
    }
  };
}

async function renderInWorker(job, signal) {
  const worker = new Worker(import.meta.url, { type: 'module' });
  let cancel;
  try {
    return await new Promise((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal?.addEventListener('abort', cancel, { once: true });
      worker.onmessage = event => resolve(event.data);
      worker.onmessageerror = reject;
      worker.onerror = event => { event.preventDefault(); reject(event.error); };
      worker.postMessage(job);
    });
  } finally {
    signal?.removeEventListener('abort', cancel);
    worker.terminate();
  }
}

/** rate = target BPM / native BPM. Scale offsets, loop points and pre-roll
 * by 1/rate and play this buffer at unity. No AudioContext clock is consumed. */
export async function stretchTempo(context, buffer, rate, signal, firstBeat = 0, nativeBpm = 120) {
  signal?.throwIfAborted();
  if (rate === 1) return buffer;
  if (!(rate > 0 && Number.isFinite(rate) && nativeBpm > 0 && Number.isFinite(nativeBpm)
      && firstBeat >= 0 && Number.isFinite(firstBeat))) throw new RangeError('Invalid tempo');
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const job = { channels, sampleRate: buffer.sampleRate, rate, firstBeat, nativeBpm };
  let output;
  if (buffer.duration > 5 && typeof Worker === 'function') {
    try { output = await renderInWorker(job, signal); }
    catch { signal?.throwIfAborted(); } // Older browsers may not support module workers.
  }
  output ??= await render(job, signal, false);
  signal?.throwIfAborted();
  const result = context.createBuffer(output.length, output[0].length, buffer.sampleRate);
  output.forEach((x, ch) => result.copyToChannel(x, ch));
  return result;
}
