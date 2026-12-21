import { addActivityTutorial } from '../../js/core/activity-tutorial.js';
import { el } from '../../js/core/util.js';

// The first click of each bar is higher, louder and lasts a little longer.
function clickAt(context, at, volume, first) {
  const tap = context.createOscillator(), gain = context.createGain();
  tap.frequency.value = first ? 1040 : 690;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume * (first ? .74 : .42), at + .002);
  gain.gain.exponentialRampToValueAtTime(.00001, at + (first ? .12 : .08));
  tap.connect(gain).connect(context.destination);
  tap.start(at);
  tap.stop(at + .13);
}

// This is part of the tutorial dialog, so the real decks can stay inert. Sound
// is opt-in and has its own clock, even when the player has paused a live set.
function showRhythm(stage, player) {
  const overlay = stage.querySelector('.activity-tutorial');
  const bpm = player.mix.decks[player.mix.master].bpm, interval = 60 / bpm;
  const cells = Array.from({ length: 8 }, (_, i) => el('b', String(i % 4 + 1)));
  const bars = [0, 1].map(i => el('div.rhythm-bar', [
    el('span', `${i + 1}小節目`), ...cells.slice(i * 4, i * 4 + 4),
  ]));
  const listen = el('button#rhythm-listen', { type: 'button' });
  const panel = el('section#dj-rhythm', { 'aria-label': '２小節のリズム' }, [
    el('div.rhythm-caption', [el('b', '１小節 ＝ ４拍'), el('span', `１分に${Math.round(bpm)}拍`)]),
    ...bars, listen,
  ]);
  overlay.append(panel);

  const events = new AbortController(), { signal } = events;
  const rotated = matchMedia('(orientation: landscape) and (pointer: coarse)');
  const visible = () => !document.hidden && !rotated.matches;
  let context = null, frame = 0, unavailable = !globalThis.AudioContext;
  const muted = () => player.muted || !player.volume;
  function stop() {
    cancelAnimationFrame(frame);
    if (context) void context.close().catch(() => {});
    context = null;
    panel.dataset.mode = 'idle';
    for (const cell of cells) cell.removeAttribute('aria-current');
    listen.textContent = muted() ? 'もう一度見る（消音中）' : unavailable ? 'もう一度見る' : '音で聴いてみる';
  }
  function count() {
    const now = () => context ? context.currentTime : performance.now() / 1000;
    const start = now() + (context ? .06 : .15);
    panel.dataset.mode = context ? 'sound' : 'silent';
    cells.forEach((cell, i) => {
      cell.classList.remove('played');
      if (context) clickAt(context, start + interval * i, player.volume, i % 4 === 0);
    });
    let previous = -1;
    const update = () => {
      if (!visible() || (context && muted())) return stop();
      const index = Math.floor((now() - start) / interval);
      if (index !== previous) {
        previous = index;
        cells.forEach((cell, i) => {
          cell.classList.toggle('played', i < index);
          if (i === index) cell.setAttribute('aria-current', 'step');
          else cell.removeAttribute('aria-current');
        });
      }
      if (index >= cells.length) return stop();
      frame = requestAnimationFrame(update);
    };
    update();
  }
  listen.addEventListener('click', async event => {
    event.stopPropagation();
    const playing = !!context;
    stop();
    if (playing || !visible()) return;
    if (muted() || unavailable) return count();
    let audio = null;
    try {
      audio = context = new AudioContext();
      listen.textContent = '音を止める';
      await audio.resume();
      if (context !== audio) return;
    } catch {
      if (signal.aborted || audio !== context) return;
      unavailable = true;
      stop();
    }
    if (visible()) count();
  });
  // Include the listen button in the shared tutorial's focus loop on this page.
  overlay.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const buttons = [listen, overlay.querySelector('.activity-tutorial-skip'), overlay.querySelector('.vtc-tut-next')];
    const i = buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
    buttons[(i + buttons.length) % buttons.length].focus({ preventScroll: true });
  }, { signal, capture: true });
  document.addEventListener('visibilitychange', stop, { signal });
  rotated.addEventListener('change', stop, { signal });
  window.addEventListener('pagehide', stop, { signal });
  stop();
  if (visible()) count();
  return () => { events.abort(); stop(); panel.remove(); };
}

export function createDjTutorial(stage, { player, onClose }) {
  let removeExample, pitchExample;
  // 説明を開くたびに、今の曲から反対側へつなぐ向きで見本を出す。
  const inSet = () => !['idle', 'done'].includes(player().mix.phase);
  const fromRight = () => inSet() && player().mix.master === 1;
  const nextSide = () => fromRight() ? '左' : '右';
  function showPitch() {
    pitchExample = { deck: fromRight() ? 0 : 1, error: .18 };
    removeExample = () => { pitchExample = null; };
  }
  const clear = () => { removeExample?.(); removeExample = null; };
  function showScratch() {
    const platter = stage.querySelector('.deck:is([data-role="scratch"],[data-role="empty"]) .platter') || stage.querySelector(fromRight() ? '#platter-b' : '#platter-a');
    platter.classList.add('scratch-example');
    removeExample = () => platter.classList.remove('scratch-example');
  }
  const guide = addActivityTutorial(stage, {
    id: 'dj', speaker: 'yoru', name: '針間ヨル', auto: false,
    isPortrait: () => true,
    steps: [
      { target: '#dj-rhythm', onShow: () => { removeExample = showRhythm(stage, player()); },
        text: '手拍子１回が１拍。４拍で１小節。「１」を強くたたいてみよう' },
      { get target() { return fromRight() ? '#play-b' : '#play-a'; }, onShow: clear,
        get text() {
          const start = inSet() ? `今は${fromRight() ? '右' : '左'}の曲からつなぐよ` : '左の▶で１曲目';
          return `${start}。下で光る１・２・３・４に合わせてリズムをとろう`;
        } },
      { get target() { return fromRight() ? '#play-a' : '#play-b'; },
        get text() { return `４、３、２、１、０で${nextSide()}の▶！　波形の金の旗と線が重なる瞬間が１拍目。押した瞬間に曲が始まるよ`; } },
      { target: '.xtrack',
        get text() {
          const next = inSet() ? '次の曲' : '２曲目';
          return `光る枠を追いかけて、横のつまみをゆっくり${nextSide()}へ。${next}に切り替わるよ`;
        } },
      { target: '.channels', onShow: showPitch, text: '音程を保ってBPMは自動でそろうよ。入りがズレたら「戻す」か「進める」を長押しして、金の点が中央に来たら離そう' },
      { target: '.pads', onShow: clear, text: 'FXはタップでON、もう一度でOFF。半拍以上かけて１拍目に切ると＋１点！　かけっぱなしに気をつけてね' },
      { target: '.scratch-example', onShow: showScratch,
        text: 'つないだら、空いた皿が金色に光るよ。前後にこすれば拍に乗って最大＋３点。見送っても減点なし！' },
      { target: () => stage.querySelector('#pick').hidden ? stage.querySelector('.heat') : stage.querySelector('#pick'), onShow: clear,
        text: '２曲を聴き比べて、勢いとキーを合わせると最大30点。リクエストで熱を上げる？　チャレンジで加点を狙う？' },
    ],
    onClose: () => { clear(); onClose?.(); },
  });
  return {
    open: guide.open,
    get showing() { return guide.showing; },
    get pitchExample() { return pitchExample; },
    destroy() { clear(); guide.destroy(); },
  };
}
