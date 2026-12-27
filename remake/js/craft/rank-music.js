// SEAM / 126 BPM / stereo 44.1 kHz. All times in this module are integer audio frames.
const rate = 44100,
  beat = 21000,
  bar = 4 * beat,
  loop = 16 * bar;
const stereo = (n) => [new Float32Array(n), new Float32Array(n)];
function smooth(x) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
}
// A phase-neutral crossover. Both bands sum back to the unaltered outgoing track.
function lowpass(x, hz) {
  const k = Math.tan((Math.PI * hz) / rate),
    d = 1 / (1 + Math.SQRT2 * k + k * k);
  const b = k * k * d,
    a1 = 2 * (k * k - 1) * d,
    a2 = (1 - Math.SQRT2 * k + k * k) * d;
  const z = new Float32Array(x);
  for (const dir of [1, -1]) {
    let v1 = 0,
      v2 = 0;
    for (let i = dir === 1 ? 0 : x.length - 1; i >= 0 && i < x.length; i += dir) {
      const v = z[i] - a1 * v1 - a2 * v2;
      z[i] = b * (v + 2 * v1 + v2);
      v2 = v1;
      v1 = v;
    }
  }
  return z;
}
// Accept a rank change at any point in a loop. Leave between one and two bars to blend.
function plan(request) {
  const start = Math.ceil(request / (beat / 4)) * (beat / 4);
  const drop = Math.ceil(start / bar) * bar + bar;
  return { start, drop };
}
// pre is an 8-beat pickup + 4-beat ambience return, printed from the next recording.
// Replace only the end of the current phrase, leaving the next loop intact.
function transition(song, pre, from, start, drop, ss) {
  const len = drop - start,
    pad = 3072,
    out = stereo(len + bar),
    send = stereo(len);
  const offset = drop - from - len;
  if (len < bar || len > 2 * bar || offset < 0) throw Error("Invalid handover");
  for (let ch = 0; ch < 2; ch++) {
    const x = new Float32Array(len + 2 * pad);
    for (let j = 0; j < x.length; j++) x[j] = song[ch][(offset + j + loop - pad) % loop];
    const sub = lowpass(x, 157),
      mid = lowpass(x, 4800);
    for (let i = 0; i < len; i++) {
      const j = pad + i,
        u = i / beat,
        left = (len - i) / beat;
      const open = smooth((u - 0.075) / 0.93);
      const blend = smooth((5.5 - left) / 5.36) * open;
      const body = x[j] - sub[j],
        top = mid[j] - sub[j];
      // Introduce the new hats, then the body. Only one kick carries the low end.
      const bass = (1 - (ss ? 0.36 : 0.18) * blend) * (1 - smooth((0.225 - left) / 0.198));
      const old = (1 - (ss ? 0.51 : 0.7) * blend) * (1 - smooth((0.62 - left) / 0.61));
      const pickup = pre[ch][i + 2 * bar - len] * open;
      out[ch][i] = body * old + sub[j] * bass + pickup;
      send[ch][i] = top * smooth((u - 0.1) / 1.45) * smooth((3.25 - left) / 1.8) * smooth((left - 0.06) / 0.44);
    }
    out[ch].set(pre[ch].subarray(2 * bar), len);
  }
  // A dotted-eighth stereo echo of the actual outgoing phrase carries over the new downbeat.
  const delay = (beat * 3) / 4;
  for (let tap = 1; tap <= 5; tap++) {
    const gain = (ss ? 0.29 : 0.35) * Math.pow(0.535, tap - 1);
    for (let ch = 0; ch < 2; ch++) {
      const s = send[ch ^ (tap % 2)],
        dst = out[ch],
        a = gain * ((ch + tap) % 2 ? 0.78 : 1);
      for (let i = 0; i < len; i++) dst[i + tap * delay] += s[i] * a;
    }
  }
  return out;
}

// Decode once at the editing rate even on 48 kHz devices. The playback context
// resamples each complete voice, so the bar grid never depends on rounded beats.
async function loadScore(ctx, signal) {
  const res = await fetch("../assets/audio/craft/seam.mp3", { signal });
  if (!res.ok) throw Error("SEAM HTTP " + res.status);
  const decoder = new OfflineAudioContext(2, 1, rate);
  const pcm = await decoder.decodeAudioData(await res.arrayBuffer());
  const margin = rate / 10;
  const lengths = [loop, loop, loop, 3 * bar, 3 * bar];
  const total = lengths.reduce((sum, n) => sum + n + 2 * margin, 0);
  // Some decoders keep the LAME encoder + MP3 decoder delay.
  let cursor = pcm.length === total ? 0 : 1105;
  if (pcm.length < total + cursor || pcm.length > total + 2304) throw Error("SEAM length");
  return lengths.map((n) => {
    const track = ctx.createBuffer(2, n, rate);
    cursor += margin;
    for (let ch = 0; ch < 2; ch++) {
      track.copyToChannel(pcm.getChannelData(ch).subarray(cursor, cursor + n), ch);
    }
    cursor += n + margin;
    return track;
  });
}

// D〜B に戻るときは After Hours の末尾2小節を次のループの助走に使う。
// キックが二重にならないよう、最後の半拍で低音を戻す。残響は transition 側で重ねる。
function afterHoursPickup(track) {
  const pre = stereo(3 * bar);
  for (let ch = 0; ch < 2; ch++) {
    const end = track.getChannelData(ch).subarray(loop - 2 * bar);
    const bass = lowpass(end, 157);
    for (let i = 0; i < end.length; i++) {
      const left = (end.length - i) / beat;
      const gain = 0.18 + 0.82 * smooth((6 - left) / 6);
      pre[ch][i] = (end[i] - bass[i] * smooth(left / 0.5)) * gain;
    }
  }
  return pre;
}

const standardBand = grade => grade === "SS" || grade === "SSS" ? 2 : grade === "A" || grade === "S" ? 1 : 0;

export function createRankMusic(bandOf = standardBand) {
  let phase = null;
  let target = 0,
    syncBand = null;
  return {
    // 休止・無音時はゲーム時計に任せる。ランクが変わっても拍の原点は共通。
    beatDelay() { return phase?.() ?? null; },
    setGrade(grade) {
      const next = bandOf(grade);
      if (next === target) return;
      target = next;
      syncBand?.();
    },
    start(ctx, bus, level, fallback) {
      let pending;
      const controller = new AbortController();
      const output = ctx.createGain();
      output.connect(bus);
      const sources = new Map();
      function voice(buffer, when, repeat) {
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.loop = repeat;
        node.connect(output);
        node.onended = () => sources.delete(node);
        sources.set(node, Infinity);
        node.start(when);
        return node;
      }
      loadScore(ctx, controller.signal)
        .then((tracks) => {
          if (controller.signal.aborted) return;
          let rank = target;
          const origin = ctx.currentTime + 0.04;
          phase = () => {
            if (ctx.state !== "running") return null;
            const position = (ctx.currentTime - origin) * rate / beat;
            return (Math.ceil(position) - position) * beat / rate;
          };
          const time = (frame) => origin + frame / rate;
          output.gain.setValueAtTime(0, origin);
          output.gain.linearRampToValueAtTime(level, origin + 0.38);
          let track = voice(tracks[rank], origin, true);
          let from = 0;
          const channels = (b) => [b.getChannelData(0), b.getChannelData(1)];
          let lowPickup;
          syncBand = () => {
            // ミックス中の細かな上下は並べず、次の小節頭で最新の帯だけを反映。
            clearTimeout(pending);
            if (rank === target || controller.signal.aborted) return;
            const remaining = time(from) - ctx.currentTime;
            if (from > 0 && remaining > 0) {
              pending = setTimeout(syncBand, Math.ceil(remaining * 1000));
              return;
            }
            const now = Math.ceil((ctx.currentTime - origin + 0.14) * rate);
            const { start, drop } = plan(Math.max(now, from + bar));
            const mix = transition(
              channels(tracks[rank]),
              target === 0 ? (lowPickup ??= afterHoursPickup(tracks[0])) : channels(tracks[target + 2]),
              from,
              start,
              drop,
              target === 2,
            );
            const bridge = ctx.createBuffer(2, mix[0].length, rate);
            mix.forEach((v, ch) => bridge.copyToChannel(v, ch));
            track.stop(time(start));
            sources.set(track, time(start));
            voice(bridge, time(start), false);
            track = voice(tracks[target], time(drop), true);
            from = drop;
            rank = target;
          };
        })
        .catch((error) => {
          if (controller.signal.aborted) return;
          console.warn("[BGM] SEAM", error);
          fallback();
        });
      return (fade) => {
        clearTimeout(pending);
        controller.abort();
        phase = null;
        syncBand = null;
        const t = ctx.currentTime;
        const gain = output.gain;
        const value = gain.value;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(value, t);
        gain.linearRampToValueAtTime(0, t + fade);
        for (const [node, until] of sources) if (until > t + fade) node.stop(t + fade);
      };
    },
  };
}
