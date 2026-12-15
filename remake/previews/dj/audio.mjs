import { stretchTempo } from './master-tempo.mjs';
import { createSet, resumeMix, playDeck, pauseMix, beatAt, gains, lowCutDb, mod, clamp, PHRASE, DRIFT_BEATS, updateSet, chooseTrack, nudgeDeck, cancelReserve, scratchRemaining } from './model.mjs';
import { TRACKS, SETS, buildBufferTrackData, previewBeat } from './tracks.mjs';
import { FEEL } from './feel.mjs';
import { scratchCut, scratchPair, playStroke, crowdSwell } from './scratch.mjs';

const CLIP_BARS = 2, CLIP_SECONDS = 3.5;
export class TrackLoadError extends Error {}

async function decodeTrack(context, key, url, signal, priority) {
  const response = await fetch(url, { signal, priority });
  if (!response.ok) throw new Error(`音源読み込み失敗: ${TRACKS[key].title}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

async function loadDeck(context, key, signal) {
  const cfg = TRACKS[key];
  const buffer = await decodeTrack(context, key, new URL('../../../assets/audio/dj/' + cfg.file, import.meta.url), signal, 'high');
  return { ...await buildBufferTrackData(buffer, cfg, signal), buffer, trimDb: cfg.trimDb };
}

export function loadClip(context, key, signal, priority) {
  return decodeTrack(context, key, new URL(`./clips/${key}.flac`, import.meta.url), signal, priority);
}

function loadOnce(cache, key, load) {
  if (!cache.has(key)) {
    const pending = load();
    cache.set(key, pending);
    // A later click can retry a failed request.
    pending.catch(() => { if (cache.get(key) === pending) cache.delete(key); });
  }
  return cache.get(key);
}

function disconnectVoice(voice) {
  voice.source.onended = null;
  voice.source.disconnect();
  voice.source.buffer = null;
  voice.filter?.disconnect();
  voice.gain.disconnect();
  voice.meter?.disconnect();
}

// Estimate the kick/bass level of one bar, once per transition. Two low-pass
// stages give a corner near 125 Hz. Avoid copying a whole decoded channel.
function barBass(track, beat) {
  const { buffer, beats, nativeBpm, firstBeat } = track;
  const rate = buffer.sampleRate, seconds = 60 / nativeBpm;
  const start = Math.round((firstBeat + mod(beat, beats) * seconds) * rate);
  const samples = new Float32Array(Math.round(4 * seconds * rate));
  buffer.copyFromChannel(samples, 0, start);
  const alpha = 1 - Math.exp(-2 * Math.PI * 195 / rate);
  let a = 0, b = 0, energy = 0;
  for (let i = 0; i < samples.length; i++) {
    a += alpha * (samples[i] - a);
    b += alpha * (a - b);
    energy += b * b;
  }
  return 10 * Math.log10(Math.max(1e-6, energy / samples.length)) + (track.trimDb || 0);
}

/** The pads act on the stereo mix after the fader and automatic EQ. Neither deck ever stops or seeks. */
class BeatFx {
  constructor(context, output, master) {
    const gain = value => { const g = context.createGain(); g.gain.value = value; return g; };
    this.active = null;
    this.input = gain(1); this.dry = gain(1);
    this.input.connect(this.dry); this.dry.connect(output);

    // FLANGER mixes the dry signal with an equal copy swept between 0.5 and 6.5 ms.
    // One sweep per bar, locked to the master even if resumed halfway through a bar.
    const now = context.currentTime, phase = mod(beatAt(master, now), 4) * Math.PI / 2;
    this.sweep = context.createDelay(.01); this.sweep.delayTime.value = .0035;
    this.depth = gain(.003); this.flanger = gain(0);
    this.lfo = context.createOscillator(); this.lfo.frequency.value = master.bpm / 240;
    if (phase) this.lfo.setPeriodicWave(context.createPeriodicWave([0, Math.sin(phase)], [0, Math.cos(phase)]));
    this.lfo.connect(this.depth); this.depth.connect(this.sweep.delayTime); this.lfo.start(now);
    this.input.connect(this.sweep); this.sweep.connect(this.flanger); this.flanger.connect(output);
    // Reinforce the moving comb on small speakers. The resonant band sweeps
    // up when the delay shortens, leaving the dry kick intact.
    if (context.createBiquadFilter) {
      this.resonance = context.createBiquadFilter();
      this.resonance.type = 'bandpass'; this.resonance.frequency.value = 710;
      this.resonance.Q.value = 1.6;
      this.travel = gain(-2020);
      this.lfo.connect(this.travel); this.travel.connect(this.resonance.detune);
      this.lift = gain(1.6);
      this.flanger.connect(this.resonance); this.resonance.connect(this.lift); this.lift.connect(output);
    }

    // ECHO keeps a half beat ready for a short tap. The feedback path reads the previous
    // render block, so budget that block inside the half beat on subsequent repeats.
    const half = Math.round(context.sampleRate * 30 / master.bpm) / context.sampleRate;
    const block = (context.renderQuantumSize || 128) / context.sampleRate;
    this.repeat = context.createDelay(); this.repeat.delayTime.value = half;
    this.send = gain(0); this.echo = gain(.5);
    this.tail = context.createDelay(); this.tail.delayTime.value = half - block;
    // Bring out the repeated melody and snare without boosting the sub-bass.
    // Shape just the first tap: the feedback loop still halves each repeat.
    if (context.createBiquadFilter) {
      this.bright = context.createBiquadFilter();
      this.bright.type = 'highshelf'; this.bright.frequency.value = 450;
      this.bright.gain.value = 4.5;
      this.input.connect(this.bright); this.bright.connect(this.repeat);
    } else this.input.connect(this.repeat);
    this.repeat.connect(this.send); this.send.connect(this.echo);
    this.echo.connect(output); this.echo.connect(this.tail); this.tail.connect(this.echo);
  }
  set(name, now, reset = false) {
    const flanger = name === 'flanger', echo = name === 'echo';
    const fade = (node, value) => {
      const p = node.gain, from = p.value;
      p.cancelScheduledValues(now); p.setValueAtTime(from, now);
      p.linearRampToValueAtTime(value, now + .008);
    };
    fade(this.flanger, flanger ? .55 : 0); fade(this.dry, flanger ? .55 : echo ? .48 : 1);
    fade(this.send, echo ? 1 : 0);
    if (echo || flanger || reset) fade(this.echo, echo ? .5 : 0); // leave the tail on a normal release
    this.active = name;
  }
  disconnect() {
    this.lfo.stop();
    this.resonance?.disconnect(); this.travel?.disconnect(); this.lift?.disconnect(); this.bright?.disconnect();
    for (const node of [this.input, this.dry, this.lfo, this.depth, this.sweep, this.flanger, this.repeat, this.send, this.echo, this.tail]) node.disconnect();
  }
}

export class DJAudio {
  constructor(Context = globalThis.AudioContext, options = {}) {
    const set = SETS[options.setIndex ?? 0];
    this.set = options.opening ? { ...set, tracks: [...options.opening] } : set;
    // This is a set-wide setting. Deck A establishes the grid even for a B-first start.
    this.masterTempo = options.masterTempo ?? true;
    this.OfflineContext = options.OfflineContext ?? globalThis.OfflineAudioContext;
    this.loadTrack = options.loadTrack || loadDeck;
    this.loadPreview = options.loadPreview || (options.loadTrack ? null : loadClip);
    this.Context = Context; this.mix = createSet(this.set, options.rng || Math.random, { allowance: options.allowance || 0, ...(options.entry || {}) }); this.context = null; this.voices = [null, null];
    this.set = this.mix.set;
    this.tempo = this.mix.decks[0].bpm;
    this.slices = new WeakMap();
    this.cache = new Map(); this.clips = new Map(); this.tracks = [null, null];
    this.loading = new AbortController();
    this.retiring = new Set(); this.volume = .18; this._muted = false; this.busy = false; this.disposed = false; this.revision = 0;
    this.effects = null; this.bassTrim = 0;
    this.cut = null; this.swell = null; this.cheerVoice = null;
    this.previewing = null; this.previewGen = 0; // 試聴 (DJK06): the card being listened to, and a counter so a slow load never plays after another card was picked
  }
  get now() { return this.context?.currentTime || 0; }
  get muted() { return this._muted; }
  set muted(value) { this._muted = !!value; this.setVolume(this.volume); }
  get fx() { return this.effects?.active ?? null; }
  setFx(name) {
    if (name !== null && name !== 'flanger' && name !== 'echo') return false;
    if (!this.effects || !this.mix.running || !(this.mix.cue || this.mix.scratch) || this.muted || !this.volume || this.context.state !== 'running') return false;
    if (this.fx !== name) this.effects.set(name, this.now);
    return true;
  }
  // One-shots and scratch strokes share the music volume/mute and cleanup, but
  // stay independent of both deck transports, their EQ and the crossfader.
  effectVoice(buffer) {
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    const voice = { source, gain, stopped: false };
    source.buffer = buffer; source.connect(gain); gain.connect(this.output);
    this.retiring.add(voice);
    source.onended = () => {
      if (voice === this.cheerVoice) this.cheerVoice = null;
      disconnectVoice(voice); this.retiring.delete(voice);
    };
    return voice;
  }
  cheer(intensity = 1) {
    if (!this.mix.running || this.muted || !this.volume || !(intensity > 0) || this.cheerVoice) return false;
    this.swell ??= crowdSwell(this.context);
    const voice = this.cheerVoice = this.effectVoice(this.swell);
    voice.gain.gain.value = Math.min(1, intensity);
    voice.source.start(this.now);
    return true;
  }
  get scratchVoice() { return this.cut?.touch ?? this.cut?.voices.values().next().value ?? null; }
  /** A tap plays one out-and-back gesture. A continuous rub can add at most
   * one more per eighth note, regardless of pointer event frequency. */
  scratch(speed, deckId) {
    if (!Number.isFinite(speed) || !speed) { this.releaseScratch(); return false; }
    const cut = this.cut, now = this.now, m = this.mix;
    if (!m.running || m.phase !== 'scratch' || this.muted || !this.volume || !cut || cut.deck !== deckId) return false;
    const master = m.decks[m.master], step = 15 / master.bpm;
    const deadline = now + scratchRemaining(m, now) * 4 * step;
    if (deadline - now < .01) return false;
    const position = beatAt(master, now) * 4;
    const slot = Math.ceil(position - .08); // catch a touch up to 10 ms after a sixteenth
    const grid = now + (slot - position) * step;
    const play = (stroke, at) => {
      if (deadline - at < .01) return null;
      const v = this.effectVoice(stroke.sign > 0 ? cut.forward : cut.reverse);
      cut.voices.add(v);
      playStroke(v, stroke, at, deadline);
      return v;
    };
    // A quiet, immediate contact fills the wait for the grid. Follow one
    // genuine reversal at the start of the gesture, without retriggering on jitter.
    const sign = Math.sign(speed), touch = cut.touch;
    const turn = touch && !touch.turned && sign !== touch.sign && now - touch.at >= .032 && now < touch.end;
    if (slot > cut.nextSlot || turn) {
      if (turn) this.fadeStroke(touch, now);
      const wait = grid - now;
      const v = play({ sign, peak: 1.25, level: wait > .03 && !turn ? .47 : .23,
        duration: Math.min(.095, Math.max(.06, wait + .005)) }, now);
      cut.touch = Object.assign(v, { sign, at: now, turned: !!turn });
    }
    if (slot < cut.nextSlot) return true;
    cut.nextSlot = slot + 2;
    const [push, pull] = scratchPair(speed, slot, step);
    play(push, Math.max(now, grid));
    play(pull, grid + step);
    return true;
  }
  // Lifting the finger lets the scheduled pair finish. Leaving the bonus,
  // muting or pausing also cancels strokes which have not started yet.
  releaseScratch() { if (this.cut) this.cut.touch = null; }
  fadeStroke(voice, now) {
    const p = voice.gain.gain, from = p.value;
    p.cancelScheduledValues(now); p.setValueAtTime(from, now); p.linearRampToValueAtTime(0, now + .006);
    this.stopVoice(voice, now + .007);
    this.cut.voices.delete(voice);
  }
  stopScratch() {
    if (!this.cut) return;
    const now = this.now;
    for (const voice of this.cut.voices) this.fadeStroke(voice, now);
    this.cut.touch = null;
    this.cut.nextSlot = -Infinity;
  }
  /** Start decoding as soon as the booth opens. No output device, transport
   * or user gesture needed. A failed warmup is retried by the deck's ▶. */
  async prepare() {
    if (!this.OfflineContext || this.disposed || this.mix.phase !== 'idle') return;
    try {
      this.decoder ??= new this.OfflineContext(2, 1, 44100);
    } catch { return; } // The first ▶ can also decode on the live context.
    await Promise.allSettled([this.ensure(0), this.ensure(1)]);
  }
  async decodeDeck(key) {
    const context = this.context ?? this.decoder;
    let t;
    try { t = await this.loadTrack(context, key, this.loading.signal); }
    catch (cause) {
      if (this.loading.signal.aborted) throw cause;
      throw new TrackLoadError(`${TRACKS[key].title} の音源を読み込めませんでした。`, { cause });
    }
    if (!t.buffer) {
      const buffer = context.createBuffer(1, t.samples.length, t.sampleRate);
      buffer.copyToChannel(t.samples, 0);
      t.buffer = buffer;
    }
    // Deck metadata retains the record's original tempo. The transport, bass meter,
    // scratch cut and loop all address beats in the rendered PCM's own timebase.
    if (this.masterTempo && t.nativeBpm !== this.tempo) {
      const ratio = this.tempo / t.nativeBpm;
      const buffer = await stretchTempo(context, t.buffer, ratio, this.loading.signal, t.firstBeat, t.nativeBpm);
      t = { ...t, buffer, nativeBpm: this.tempo, firstBeat: t.firstBeat / ratio, duration: buffer.duration };
    }
    return { ...t, key };
  }
  /** Only tracks assigned to decks retain their full PCM buffers. */
  track(key) {
    return loadOnce(this.cache, key, () => this.decodeDeck(key));
  }
  previewClip(key, priority = 'auto') {
    return loadOnce(this.clips, key, async () => {
      const c = this.context, signal = this.loading.signal;
      const clip = await this.loadPreview(c, key, signal, priority);
      const bpm = TRACKS[key].bpm;
      return this.masterTempo ? stretchTempo(c, clip, this.tempo / bpm, signal, 0, bpm) : clip;
    });
  }
  async ensure(id) {
    const key = this.mix.decks[id].track; if (!key) { this.tracks[id] = null; return null; }
    const pending = this.track(key), t = await pending;
    if (!this.disposed && this.cache.get(key) === pending && this.mix.decks[id].track === key) this.tracks[id] = t;
    return t;
  }
  loaded(id) { const key = this.mix.decks[id].track; return !!key && this.tracks[id]?.key === key && !!this.tracks[id].buffer; }
  async loadForPlay(id, revision) {
    // Share any unfinished background load. If it fails, allow this press
    // its own attempt, just as if the background load had already failed.
    const pending = this.cache.has(this.mix.decks[id].track);
    try { await this.ensure(id); }
    catch (error) {
      if (!pending || this.revision !== revision || !(error instanceof TrackLoadError)) throw error;
      await this.ensure(id);
    }
  }
  async start(deckId = null) {
    if (this.busy || this.disposed) return false;
    this.busy = true;
    const revision = ++this.revision;
    const pressedAt = this.mix.running ? this.now : null;
    let onAir = false; // set while the next track loads during a running set: its failure must not take the playing track down
    try {
      if (!this.context) {
        if (!this.Context) throw new Error('Web Audioが利用できません');
        this.context = new this.Context({ latencyHint: 'interactive' });
        const context = this.context;
        context.addEventListener('statechange', () => {
          if (this.context === context && context.state !== 'running' && this.mix.running) {
            ++this.revision; this.stopPreview(); pauseMix(this.mix, this.now); this.clearVoices();
            this.onInterrupted?.(context.state);
          }
        });
        this.output = this.context.createGain(); this.output.gain.value = 0;
        this.analyser = this.context.createAnalyser(); this.analyser.fftSize = 256;
        this.output.connect(this.analyser); this.analyser.connect(this.context.destination);
        this.meterData = new Float32Array(this.analyser.fftSize);
      }
      // Unlock synchronously on the gesture. Only the selected deck can
      // delay playback; the other one keeps loading in the background.
      const resume = this.context.state === 'running' ? null : this.context.resume();
      const load = deckId !== null && !this.loaded(deckId) ? this.loadForPlay(deckId, revision) : null;
      if (deckId !== null && this.mix.phase === 'idle' && !this.loaded(1 - deckId)) {
        this.ensure(1 - deckId).catch(() => {});
      }
      if (resume || load) {
        onAir = this.mix.running;
        await Promise.all([resume, load]);
        onAir = false;
      }
      if (this.disposed || revision !== this.revision) {
        try { await this.context.suspend(); } catch { /* A concurrent dispose may close it. */ }
        return false;
      }
      if (this.context.state !== 'running') throw new Error('音声の開始が許可されませんでした。▶を押してください');
      if (deckId === null) resumeMix(this.mix, this.now);
      // Judge a live handover at the press, even when decoding finishes
      // late. spawn() seeks to the current beat on that same timeline.
      else if (!playDeck(this.mix, deckId, pressedAt ?? this.now)) return false;
      const cue = this.mix.cue;
      const handover = deckId === cue?.to && cue.pressed;
      if (handover) this.bassTrim = 0;
      if (!this.effects && this.context.createDelay && this.context.createOscillator) this.effects = new BeatFx(this.context, this.output, this.mix.decks[this.mix.master]);
      // Put the sound on the audio clock before scanning the bass or
      // preparing a later slip. Both can take several frames on a phone.
      for (let id = 0; id < 2; id++) if (this.mix.decks[id].playing && !this.voices[id]) this.spawn(id);
      if (handover) {
        const from = this.tracks[cue.from], to = this.tracks[cue.to];
        if (this.masterTempo) {
          for (const drift of this.mix.fader.drifts) this.prepareSlip(to, drift);
        }
        this.bassTrim = from.buffer.copyFromChannel && to.buffer.copyFromChannel
          ? clamp(.4 * (barBass(to, PHRASE / 2) - barBass(from, cue.start + PHRASE / 2 - 4)), -3, 3) : 0;
      }
      this.setMix(this.mix.mix); this.setVolume(this.volume);
      return true;
    } catch (error) {
      if (this.disposed && error.name === 'AbortError') return false;
      if (this.disposed || onAir) throw error; // a failure loading the next track leaves the playing one on air (#2456 review 3)
      if (this.context) pauseMix(this.mix, this.now);
      this.clearVoices();
      try { await this.context?.suspend(); } catch { /* Preserve original start failure. */ }
      if (this.context && !this.tracks[0] && !this.tracks[1]) {
        try { await this.context.close(); } catch { /* Partial initialization. */ }
        this.output?.disconnect(); this.analyser?.disconnect(); this.context = null; this.cache.clear();
      }
      throw error;
    } finally { this.busy = false; }
  }
  // A planned slip lasts only three beats. Prepare just that section, with
  // handles for small platter nudges, so it too can play at unity rate.
  async prepareSlip(track, drift) {
    const c = this.context, input = track.buffer;
    const start = Math.max(0, drift.at - 2), spb = input.sampleRate * 60 / this.tempo;
    const offset = Math.round(track.firstBeat * input.sampleRate + start * spb);
    const ratio = 1 + drift.size / DRIFT_BEATS;
    if (this.slices.has(drift)) return;
    this.slices.set(drift, null);
    try {
      if (!drift.started) {
        await new Promise(resolve => setTimeout(resolve, 0));
        if (this.disposed || !this.mix.fader?.drifts.includes(drift) || drift.ended) return;
      }
      const piece = c.createBuffer(input.numberOfChannels, Math.ceil((DRIFT_BEATS + 4) * spb), input.sampleRate);
      for (let i = 0; i < input.numberOfChannels; i++) {
        input.copyFromChannel(piece.getChannelData(i), i, offset);
      }
      const buffer = await stretchTempo(c, piece, ratio, this.loading.signal, 0, this.tempo);
      this.slices.set(drift, { buffer, start });
      // A forced slip can begin before the excerpt finishes rendering.
      if (this.mix.running && this.mix.fader?.drifts.includes(drift) && drift.started && !drift.ended) {
        this.spawn(this.mix.cue.to);
      }
    } catch (error) {
      // On disposal or memory pressure keep the uninterrupted deck. The
      // end-of-slip seek below still reconciles its position with the grid.
      if (!this.disposed) console.warn('DJ: slip preparation failed', error);
    }
  }
  spawn(id) {
    const context = this.context, now = this.now, old = this.voices[id], track = this.tracks[id], d = this.mix.decks[id];
    if (!track) return;
    const source = context.createBufferSource(), gain = context.createGain();
    const b = beatAt(d, now);
    const drift = this.masterTempo && d.bpm !== this.tempo && this.mix.fader?.drifts.find(x => x.started && !x.ended);
    const slice = drift && this.slices.get(drift);
    const offset = slice && (b - slice.start) * 60 / d.bpm;
    const useSlip = slice && offset >= 0 && offset < slice.buffer.duration;
    source.buffer = useSlip ? slice.buffer : track.buffer;
    source.loop = !useSlip;
    source.playbackRate.value = this.masterTempo ? 1 : d.bpm / track.nativeBpm;
    // Automatic low cut (bass swap) tied to the crossfader; skipped when the context has no filters.
    const filter = context.createBiquadFilter ? context.createBiquadFilter() : null;
    if (filter) { filter.type = 'lowshelf'; filter.frequency.value = 220; this.setBass(filter.gain, id, true); source.connect(filter); filter.connect(gain); }
    else source.connect(gain);
    const meter = context.createAnalyser(); meter.fftSize = this.meterData.length;
    gain.connect(meter); meter.connect(this.effects?.input ?? this.output);
    const voice = { source, gain, filter, meter, stopped: false };
    source.onended = () => { disconnectVoice(voice); this.retiring.delete(voice); };
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(gains(this.mix.mix)[id] * 10 ** ((track.trimDb || 0) / 20), now + .008);
    const first = track.firstBeat || 0;
    if (!useSlip) {
      source.loopStart = first; source.loopEnd = first + track.beats * 60 / track.nativeBpm;
    }
    // A ▶ pressed a little early is held for the entry line (予約, #2456 §4): beat 0 is still ahead, so start the source when it comes
    // (counted from now, so a pause and resume while it waits still lands on the line).
    if (useSlip) source.start(now, offset);
    else if (b < 0) source.start(now - b * 60 / d.bpm, first); else source.start(now, first + mod(b, track.beats) * 60 / track.nativeBpm);
    if (old) {
      this.retiring.add(old); old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now); old.gain.gain.linearRampToValueAtTime(0, now + .008);
      this.stopVoice(old, now + .009);
    }
    this.voices[id] = voice;
  }
  stopVoice(voice, when = this.now) {
    if (!voice || voice.stopped) return;
    voice.stopped = true; try { voice.source.stop(when); } catch { /* Already ended. */ }
  }
  killVoice(id) {
    const voice = this.voices[id];
    if (voice) { this.stopVoice(voice); disconnectVoice(voice); this.voices[id] = null; }
    // A cancelled reservation must also cancel the pending cut on the live
    // deck. At handover, remove any remaining compensation for the blend.
    const live = this.voices[this.mix.master];
    if (live?.filter) this.setBass(live.filter.gain, this.mix.master);
  }
  clearVoices() {
    this.effects?.disconnect(); this.effects = null;
    this.stopScratch(); this.cheerVoice = null;
    for (const voice of [...this.voices, ...this.retiring]) if (voice) {
      this.stopVoice(voice); disconnectVoice(voice);
    }
    this.voices = [null, null]; this.retiring.clear();
  }
  async pause() {
    ++this.revision; this.stopPreview();
    if (!this.context || this.disposed) return;
    pauseMix(this.mix, this.now); // Freeze positions even if suspend() fails.
    this.clearVoices();
    this.output.gain.cancelScheduledValues(this.now); this.output.gain.setValueAtTime(0, this.now);
    await this.context.suspend();
  }
  // While the fader is near centre, trade bass on the downbeat of bar 5,
  // even if the player's finger stays still. A hard cut follows the finger.
  setBass(param, id, initial = false) {
    const { mix: x, cue, decks, master } = this.mix, now = this.now;
    const blend = cue?.pressed && x >= .4 && x <= .6;
    const from = blend && decks[cue.from];
    const swap = blend && from.at + ((cue.start + cue.end) / 2 - from.beat) * 60 / from.bpm;
    const owner = blend ? (now < swap ? cue.from : cue.to) : cue?.pressed ? Number(x > .5) : master;
    // Ease modest, opposite trims in towards centre and out again at the
    // ends. A breakdown leading into a heavy kick still has a natural lift.
    const trim = cue?.pressed ? this.bassTrim * Math.min(1, x / .36, (1 - x) / .36) : 0;
    const level = deck => lowCutDb(x, deck)[id] + (deck !== id ? 0 : id === cue?.from ? trim : -trim);
    const db = level(owner);
    if (initial) param.value = db;
    else { param.cancelScheduledValues(now); param.setTargetAtTime(db, now, .006); }
    if (blend && now < swap) param.setTargetAtTime(level(cue.to), swap, .005);
  }
  setMix(value) {
    this.mix.mix = Math.max(0, Math.min(1, Number(value)));
    if (!this.context) return;
    gains(this.mix.mix).forEach((g, id) => {
      const p = this.voices[id]?.gain.gain;
      if (p) { p.cancelScheduledValues(this.now); p.setValueAtTime(p.value, this.now); p.linearRampToValueAtTime(g * 10 ** ((this.tracks[id]?.trimDb || 0) / 20), this.now + .012); }
      const f = this.voices[id]?.filter?.gain;
      if (f) this.setBass(f, id);
    });
  }
  setVolume(value) {
    this.volume = Math.max(0, Math.min(.5, Number(value)));
    if (this.muted || !this.volume) {
      this.effects?.set(null, this.now, true);
      this.stopScratch(); this.stopVoice(this.cheerVoice, this.now + .04);
    }
    if (!this.output) return;
    const now = this.now, volume = this.muted || !this.mix.running ? 0 : this.volume;
    const air = this.output.gain, v = this.previewing;
    // Drop both envelopes on a new selection, volume change or mute. A future
    // duck from an old card must never turn down the live deck.
    air.cancelScheduledValues(now);
    v?.gain.gain.cancelScheduledValues(now);
    if (!v || !volume || now >= v.until - .15) {
      air.setTargetAtTime(volume, now, .012);
      v?.gain.gain.setTargetAtTime(0, now, .008);
      return;
    }
    const ear = v.gain.gain, level = volume * FEEL.preview.level * 10 ** ((TRACKS[v.key].trimDb || 0) / 20);
    if (now < v.start) air.setTargetAtTime(volume, now, .012);
    // Hear the two grooves together for two beats, then bring the candidate
    // forward. Restore the live deck on the audio clock even between frames.
    if (now < v.blendEnd) {
      const at = Math.max(now, v.start);
      air.setTargetAtTime(volume * Math.max(Math.SQRT1_2, FEEL.preview.duck), at, .012);
      ear.setTargetAtTime(level * Math.SQRT1_2, at, .008);
    }
    const solo = Math.max(now, v.blendEnd);
    air.setTargetAtTime(volume * FEEL.preview.duck, solo, .035);
    ear.setTargetAtTime(level, solo, .035);
    air.setTargetAtTime(volume, v.until - .15, .035);
    ear.setTargetAtTime(0, v.until - .15, .025);
  }
  /** 試聴 (DJK06, #2456 §3): the player listens to a candidate for a few seconds, like a DJ on one ear of the headphones. Its loudest
   *  bars play at the playing tempo on their own path (not the meters), and the music the player hears dips meanwhile. The floor, the
   *  beats, the decks and the scores are untouched. A newer call (another card) or stopPreview() cancels it. Resolves true if it plays. */
  async preview(key) {
    this.stopPreview();
    const gen = this.previewGen;
    if (!key || !TRACKS[key] || !this.context || this.disposed || this.context.state !== 'running' || !this.mix.running) return false;
    const P = FEEL.preview, len = Math.max(.5, P.seconds), cfg = TRACKS[key];
    let buffer, offset = 0;
    if (this.loadPreview && P.bars === CLIP_BARS && len + .05 <= CLIP_SECONDS) {
      try { buffer = await this.previewClip(key); } catch { /* The original track is a fallback for an unavailable clip. */ }
    }
    if (!buffer && gen === this.previewGen) {
      const pending = this.track(key);
      try {
        // Sound tuning overrides can request a different passage or a longer extract.
        const t = await pending;
        buffer = t.buffer;
        offset = (t.firstBeat || 0) + previewBeat(t, P.bars) * 60 / t.nativeBpm;
      } catch { return false; }
      finally {
        if (!this.mix.decks.some(deck => deck.track === key) && this.cache.get(key) === pending) this.cache.delete(key);
      }
    }
    if (gen !== this.previewGen || this.disposed || !this.context || this.context.state !== 'running' || !this.mix.running) return false;
    const c = this.context, now = this.now, master = this.mix.decks[this.mix.master];
    // Measure phase only after decoding. Catch the next beat if it is close,
    // otherwise start immediately at the same fraction of a beat as the deck.
    const bufferBpm = this.masterTempo ? this.tempo : cfg.bpm;
    const beat = 60 / master.bpm, rate = master.bpm / bufferBpm;
    const phase = mod(beatAt(master, now), 1), wait = (1 - phase) * beat;
    const start = wait <= .12 ? now + wait : now;
    if (wait > .12) offset += phase * 60 / bufferBpm;
    const duration = Math.min(len, (buffer.duration - offset) / rate);
    if (!(duration > .2)) return false;
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = buffer; source.playbackRate.value = rate; gain.gain.value = 0;
    source.connect(gain); gain.connect(c.destination);
    const voice = { key, source, gain, start, blendEnd: start + Math.min(2 * beat, duration / 2), until: start + duration, stopped: false };
    try { source.start(start, offset, duration * rate); }
    catch { disconnectVoice(voice); return false; }
    source.onended = () => {
      disconnectVoice(voice);
      this.retiring.delete(voice);
      if (this.previewing === voice) { this.previewing = null; this.setVolume(this.volume); }
    };
    this.previewing = voice; this.setVolume(this.volume);
    return true;
  }
  /** Stop the preview at once (a pick, a pause, another card) and bring the music back up. */
  stopPreview() {
    ++this.previewGen;
    const v = this.previewing; if (!v) return;
    this.previewing = null;
    const now = this.now, level = v.gain.gain.value;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setValueAtTime(level, now);
    v.gain.gain.linearRampToValueAtTime(0, now + .03);
    this.retiring.add(v);
    this.stopVoice(v, now < v.start ? now : now + .04);
    this.setVolume(this.volume);
  }
  applyRate(id) {
    const t = this.tracks[id];
    if (!t || !this.voices[id]) return;
    if (!this.masterTempo) {
      this.voices[id].source.playbackRate.setValueAtTime(this.mix.decks[id].bpm / t.nativeBpm, this.now);
      return;
    }
    const drift = this.mix.fader?.drifts.find(d => d.started && !d.ended);
    if (drift && !this.slices.get(drift)) this.prepareSlip(t, drift);
    else this.spawn(id);
  }
  async play(id) { return this.start(id); }
  /** 選曲: load the picked candidate on the empty deck (see model chooseTrack). */
  choose(index) {
    const picked = chooseTrack(this.mix, index, this.now);
    if (picked) { this.effects?.set(null, this.now, true); this.stopScratch(); this.cut = null; this.stopPreview(); this.clips.clear(); }
    if (picked && this.context) { this.tracks[picked.id] = null; this.ensure(picked.id).catch(() => {}); }
    return picked;
  }
  /** Advance the set and apply what changed to the audio graph. Call every frame. */
  update(now = this.now) {
    if (this.previewing && now >= this.previewing.until) this.stopPreview(); // the few seconds are over
    const view = updateSet(this.mix, now);
    if (this.mix.phase === 'select' && this.fx) this.effects.set(null, this.now, true);
    if (this.cut && !this.mix.scratch) { this.stopScratch(); this.cut = null; }
    if (this.cut) for (const voice of this.cut.voices) {
      if (now < voice.end) continue;
      if (voice === this.cut.touch) this.cut.touch = null;
      this.cut.voices.delete(voice);
      if (this.retiring.has(voice)) this.stopVoice(voice, now);
    }
    if (view.retuned != null) this.applyRate(view.retuned); // a slip starts or settles: the incoming track runs a little fast or slow (DJG)
    if (view.stopped != null) {
      this.effects?.set(null, this.now, true); // no held pad or echo in selection / results
      const id = view.stopped;
      const track = this.tracks[id];
      if (this.mix.scratch && track) {
        const beat = mod(beatAt(this.mix.decks[id], this.now), track.beats);
        this.cut = scratchCut(this.context, track, beat, id);
      }
      this.killVoice(id);
      this.cache.delete(view.transition.from);
      // Keep the outgoing waveform until the deck display changes.
      if (this.tracks[id]) {
        const { buffer, samples, ...waveform } = this.tracks[id];
        this.tracks[id] = waveform;
      }
    }
    // 選曲: warm only the short excerpts at low priority. The choice loads the full recording for its deck.
    if (view.select && this.context && this.loadPreview) {
      for (const key of view.select.options) this.previewClip(key, 'low').catch(() => {});
    }
    if (view.stopped != null || view.finished) this.setVolume(this.volume);
    return view;
  }
  /** The platter: move the incoming track along or back while it is out of time (model nudgeDeck). The voice is re-seeked to the new position. */
  nudge(id, beats) { const moved = nudgeDeck(this.mix, id, beats, this.now); if (moved && this.context) this.spawn(id); return moved; }
  /** 予約の取り消し（DJR01）: the held track's source was scheduled for the entry line; stop it before it sounds. */
  cancelReserve(id) { if (!this.context || this.busy || !cancelReserve(this.mix, id, this.now)) return false; this.killVoice(id); return true; }
  deckLevel(id) { return this.level(this.voices[id]?.meter ?? null); }
  level(meter = this.analyser) {
    if (!meter || !this.mix.running) return 0;
    meter.getFloatTimeDomainData(this.meterData);
    return Math.sqrt(this.meterData.reduce((sum, v) => sum + v * v, 0) / this.meterData.length);
  }
  async dispose() {
    if (this.disposed) return;
    this.disposed = true; ++this.revision; this.stopPreview();
    this.loading.abort();
    this.decoder = null;
    pauseMix(this.mix, this.now); this.clearVoices();
    this.cut = null; this.swell = null;
    this.cache.clear(); this.clips.clear(); this.tracks = [null, null];
    this.output?.disconnect(); this.analyser?.disconnect();
    await this.context?.close();
  }
}
