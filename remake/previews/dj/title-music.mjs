import { loadRecording } from './audio.mjs';
import { TRACKS } from './tracks.mjs';

// The course opener plays independently of the decks. A blocked resume()
// can stay pending until a gesture, even if the player has left the title.
export function titleMusic(button, getTrack, { volume, muted }, quiet = false) {
  button.hidden = muted || !volume || !globalThis.AudioContext;
  let session, recording;
  function display(state, label) {
    button.dataset.state = state;
    button.querySelector('span').textContent = label;
    button.setAttribute('aria-label', state === 'playing' ? 'タイトル曲を止める' : 'タイトル曲を再生');
  }
  function stop() {
    session?.abort();
    session = recording = null;
    display('silent', '音を出す');
  }
  async function play() {
    if (session || quiet || button.hidden) return;
    const request = session = new AbortController();
    const { signal } = request;
    try {
      const ctx = new AudioContext();
      signal.addEventListener('abort', () => ctx.close().catch(() => {}));
      display('waiting', '音を出す');
      // On browsers that block autoplay, resume the SAME context from the tap.
      const unlock = () => ctx.resume().catch(() => {});
      button.closest('#dj-title').addEventListener('click', unlock, { signal });
      await ctx.resume();
      if (signal.aborted) return;
      button.closest('#dj-title').removeEventListener('click', unlock);
      display('loading', '読込中');
      const key = getTrack();
      const buffer = await loadRecording(ctx, key, signal);
      if (signal.aborted) return;
      recording = { key, buffer };
      const track = TRACKS[key], source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = track.firstBeat;
      source.loopEnd = track.firstBeat + 128 * 60 / track.bpm;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume * .55, now + .4);
      source.connect(gain).connect(ctx.destination);
      source.start(now, track.firstBeat);
      display('playing', 'BGM');
    } catch {
      if (signal.aborted) return;
      stop();
      display('error', '再試行');
    }
  }
  button.addEventListener('click', () => {
    if (button.dataset.state === 'waiting') return; // the click bubbles to unlock
    quiet = !!session;
    if (quiet) stop(); else void play();
  });
  if (quiet) stop();
  return { play, stop, get recording() { return recording; }, get quiet() { return quiet; } };
}
