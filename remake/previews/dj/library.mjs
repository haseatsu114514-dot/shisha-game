import { TRACKS } from './tracks.mjs';
import { loadClip } from './audio.mjs';

const cover = key => `../../img/ui/dj/art-${TRACKS[key].art}.webp`;

// The opening pair can be changed without starting a set or loading a full deck.
export function createLibrary(titleEl, { tracks, volume, muted, onChange }) {
  const menu = titleEl.querySelector('.title-menu'), exit = titleEl.querySelector('#title-exit');
  const open = document.createElement('button'), panel = document.createElement('section');
  open.type = 'button';
  open.id = 'title-library';
  open.setAttribute('aria-haspopup', 'dialog');
  open.innerHTML = '<span aria-hidden="true"><img alt=""><img alt=""></span>最初の2曲を選ぶ<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  menu.querySelector('#title-best').before(open);
  panel.id = 'library';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'library-title');
  panel.innerHTML = `
    <div class="library-heading">
      <button type="button" id="library-back" aria-label="変更せずにタイトルへ戻る"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
      <h2 id="library-title">最初の2曲を選ぶ</h2><span>${Object.keys(TRACKS).length}曲</span>
    </div>
    <div class="library-slots">
      <button type="button" id="library-a" class="a"><b>A</b><span>1曲目<strong></strong></span></button>
      <button type="button" id="library-b" class="b"><b>B</b><span>2曲目<strong></strong></span></button>
    </div>
    <p class="library-hint" aria-live="polite"></p>
    <div class="library-grid">
      <button type="button" id="library-reset"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1.7 7M4 4v6h6"/></svg>初期の2曲に<br>戻す</button>
    </div>
    <button type="button" id="library-apply" class="gold">この2曲に決定</button>`;
  titleEl.append(panel);

  const hint = panel.querySelector('.library-hint'), reset = panel.querySelector('#library-reset');
  const slots = [...panel.querySelectorAll('.library-slots button')];
  const canListen = !muted && volume > 0 && !!globalThis.AudioContext;
  let pair = [...tracks], draft, active;
  let context, source, pending;

  function stop() {
    pending?.abort();
    pending = null;
    if (source) { source.stop(); source = null; }
    panel.querySelector('.listening')?.classList.remove('listening');
  }
  function silence() {
    stop();
    context?.close().catch(() => {});
    context = null;
  }
  // One short local excerpt, at the same volume as the set. A slow fetch must
  // never play after another selection or after the player leaves the title.
  async function listen(key, button) {
    if (!canListen || document.hidden) return;
    const request = pending = new AbortController();
    try {
      context ??= new AudioContext();
      const [buffer] = await Promise.all([loadClip(context, key, request.signal, 'high'), context.resume()]);
      if (request.signal.aborted) return;
      const gain = context.createGain(), now = context.currentTime;
      source = context.createBufferSource();
      source.buffer = buffer;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + .04);
      gain.gain.setValueAtTime(volume, now + buffer.duration - .2);
      gain.gain.linearRampToValueAtTime(0, now + buffer.duration);
      source.connect(gain).connect(context.destination);
      button.classList.add('listening');
      source.onended = () => {
        if (request.signal.aborted) return;
        button.classList.remove('listening');
        source = null;
      };
      source.start();
    } catch {
      if (!request.signal.aborted) hint.textContent = '試聴できませんでした。曲は選べます';
    }
  }

  const covers = Object.entries(TRACKS).map(([key, track]) => {
    const button = document.createElement('button');
    button.className = 'library-cover';
    button.type = 'button';
    button.dataset.track = key;
    button.innerHTML = `<img loading="lazy" alt="" src="${cover(key)}"><span></span>`;
    button.querySelector('span').textContent = track.title;
    button.addEventListener('click', () => {
      stop();
      // Selecting the other deck's record trades places instead of loading duplicates.
      if (draft[1 - active] === key) draft[1 - active] = draft[active];
      draft[active] = key;
      active = 1;
      render();
      void listen(key, button);
    });
    reset.before(button);
    return button;
  });
  function render() {
    slots.forEach((slot, i) => {
      slot.setAttribute('aria-pressed', String(i === active));
      slot.querySelector('strong').textContent = TRACKS[draft[i]].title;
    });
    hint.textContent = `${active + 1}曲目をタップで選ぼう${canListen ? '　♪ 試聴できます' : ''}`;
    for (const button of covers) {
      const i = draft.indexOf(button.dataset.track);
      button.dataset.deck = ['A', 'B'][i] ?? '';
      button.setAttribute('aria-pressed', String(i !== -1));
    }
  }
  function showPair() {
    open.querySelectorAll('img').forEach((image, i) => { image.src = cover(pair[i]); });
  }
  function close() {
    if (panel.hidden) return;
    silence();
    panel.hidden = true;
    menu.inert = exit.inert = false;
    open.focus({ preventScroll: true });
  }
  open.addEventListener('click', () => {
    draft = [...pair]; active = 0; render();
    panel.hidden = false;
    menu.inert = exit.inert = true;
    slots[0].focus({ preventScroll: true });
  });
  slots.forEach((slot, i) => slot.addEventListener('click', () => {
    stop(); active = i; render();
  }));
  reset.addEventListener('click', () => {
    stop(); draft = [...tracks]; active = 0; render();
  });
  panel.querySelector('#library-apply').addEventListener('click', () => {
    pair = [...draft]; showPair(); close(); onChange([...pair]);
  });
  panel.querySelector('#library-back').addEventListener('click', close);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
  window.addEventListener('pagehide', silence);
  showPair();
  return { close };
}
