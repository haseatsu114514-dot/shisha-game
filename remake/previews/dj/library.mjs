import { TRACKS, courseTracks, artUrl } from './tracks.mjs';
import { stretchTempo } from './master-tempo.mjs';
import { loadClip } from './audio.mjs';
import { keyMatch } from './model.mjs';

// The opening pair can be changed without starting a set or loading a full deck.
export function createLibrary(titleEl, { party, count, volume, muted, masterTempo, onChange }) {
  const crate = courseTracks(party);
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
      <h2 id="library-title">最初の2曲を選ぶ</h2><span>${crate.length}曲</span>
    </div>
    <div class="library-party"><b></b><span></span></div>
    <div class="library-slots">
      <button type="button" id="library-a" class="a"><b>A</b><span>1曲目 <em></em><strong></strong></span></button>
      <button type="button" id="library-b" class="b"><b>B</b><span>2曲目 <em></em><strong></strong></span></button>
    </div>
    <div class="library-tools">
      <p class="library-hint" aria-live="polite"></p>
      <button type="button" id="library-more" aria-controls="library-grid">
        <span>続きを見る</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>
      </button>
    </div>
    <div class="library-grid" id="library-grid" role="group" aria-label="曲の一覧"></div>
    <div class="library-actions">
      <button type="button" id="library-reset" aria-label="初期の2曲に戻す"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1.7 7M4 4v6h6"/></svg>初期に戻す</button>
      <button type="button" id="library-apply" class="gold">この2曲に決定</button>
    </div>`;
  titleEl.append(panel);

  const hint = panel.querySelector('.library-hint'), reset = panel.querySelector('#library-reset');
  const grid = panel.querySelector('#library-grid'), more = panel.querySelector('#library-more');
  const back = panel.querySelector('#library-back'), apply = panel.querySelector('#library-apply');
  const slots = [...panel.querySelectorAll('.library-slots button')];
  const canListen = !muted && volume > 0 && !!globalThis.AudioContext;
  let pair = [...party.tracks], draft, active;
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
      const [clip] = await Promise.all([loadClip(context, key, request.signal, 'high'), context.resume()]);
      if (request.signal.aborted) return;
      const bpm = TRACKS[key].bpm, ratio = TRACKS[draft[0]].bpm / bpm;
      const lock = masterTempo();
      const buffer = lock ? await stretchTempo(context, clip, ratio, request.signal, 0, bpm) : clip;
      if (request.signal.aborted) return;
      const gain = context.createGain(), now = context.currentTime;
      source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = lock ? 1 : ratio;
      const duration = buffer.duration / source.playbackRate.value;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + .04);
      gain.gain.setValueAtTime(volume, now + duration - .2);
      gain.gain.linearRampToValueAtTime(0, now + duration);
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

  const covers = crate.map(key => {
    const track = TRACKS[key];
    const button = document.createElement('button');
    button.className = 'library-cover';
    button.type = 'button';
    button.dataset.track = key;
    button.innerHTML = `<img loading="lazy" alt="" src="${artUrl(key)}"><span></span><small>${track.genre} · 勢い${track.energy}</small>`;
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
    grid.append(button);
    return button;
  });

  // Only the record sleeves scroll. Advance by whole rows so a partly visible
  // row is still on screen after pressing the button.
  function updateMore() {
    if (panel.hidden) return;
    const last = grid.scrollHeight - grid.clientHeight;
    more.hidden = last <= 1;
    const end = grid.scrollTop >= last - 1;
    if (more.classList.contains('at-end') !== end) {
      more.classList.toggle('at-end', end);
      more.querySelector('span').textContent = end ? '先頭へ戻る' : '続きを見る';
    }
  }
  grid.addEventListener('scroll', updateMore, { passive: true });
  new ResizeObserver(updateMore).observe(grid);
  more.addEventListener('click', event => {
    const bottom = grid.scrollTop + grid.clientHeight;
    const next = more.classList.contains('at-end') ? covers[0]
      : covers.find(button => button.offsetTop + button.offsetHeight > bottom) ?? covers.at(-1);
    const keyboard = event.detail === 0;
    grid.scrollTo({ top: next.offsetTop - covers[0].offsetTop,
      behavior: keyboard || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    if (keyboard) next.focus({ preventScroll: true });
  });
  grid.addEventListener('keydown', event => {
    const i = covers.indexOf(event.target);
    if (i < 0) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - columns, ArrowDown: i + columns,
      Home: 0, End: covers.length - 1 }[event.key];
    if (next == null) return;
    event.preventDefault();
    covers[Math.max(0, Math.min(next, covers.length - 1))].focus();
  });
  function render() {
    slots.forEach((slot, i) => {
      slot.setAttribute('aria-pressed', String(i === active));
      const track = TRACKS[draft[i]], bpm = TRACKS[draft[0]].bpm;
      slot.querySelector('strong').textContent = track.title;
      slot.querySelector('em').textContent = (track.bpm === bpm ? '' : track.bpm + '→') + bpm + ' BPM';
    });
    panel.querySelector('.library-party b').textContent = party.genres.join(' / ') + ' 限定';
    panel.querySelector('.library-party span').textContent = '勢い ' + party.arc[count].join(' → ');
    hint.textContent = `${active + 1}曲目を選ぼう${!keyMatch(...draft) ? '　キー不一致 −4点' : canListen ? '　♪ 試聴できます' : ''}`;
    for (const button of covers) {
      const i = draft.indexOf(button.dataset.track);
      button.dataset.deck = ['A', 'B'][i] ?? '';
      button.setAttribute('aria-pressed', String(i !== -1));
    }
  }
  function showPair() {
    open.querySelectorAll('img').forEach((image, i) => { image.src = artUrl(pair[i]); });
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
    // Leave jackets unloaded on the title, then fetch even the last row for quick scrolling.
    grid.querySelectorAll('img[loading=lazy]').forEach(image => { image.loading = 'eager'; });
    grid.scrollTop = 0;
    updateMore();
    slots[0].focus({ preventScroll: true });
  });
  slots.forEach((slot, i) => slot.addEventListener('click', () => {
    stop(); active = i; render();
  }));
  reset.addEventListener('click', () => {
    stop(); draft = [...party.tracks]; active = 0; render();
    grid.scrollTop = 0;
    updateMore();
  });
  apply.addEventListener('click', () => {
    pair = [...draft]; showPair(); close(); onChange([...pair]);
  });
  back.addEventListener('click', close);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    if (event.shiftKey ? event.target === back : event.target === apply) {
      event.preventDefault();
      (event.shiftKey ? apply : back).focus({ preventScroll: true });
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
  window.addEventListener('pagehide', silence);
  showPair();
  return { close };
}
