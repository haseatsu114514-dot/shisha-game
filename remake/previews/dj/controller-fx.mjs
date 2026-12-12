// Tactile feedback for the DJ controller. Visual/haptic only: never calls audio, model or scoring.
const coarse = matchMedia('(pointer: coarse)');
const buzz = ms => { if (coarse.matches && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* unsupported */ } };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  if (b && !b.disabled) { b.classList.add('hit'); buzz(8); setTimeout(() => b.classList.remove('hit'), 140); }
  // 押しても何も起きないボタンを作らない（DJG08）: いまは押せない ▶（もう鳴っている・曲が載っていない）も、首を振って鈍い音で返す
  else if (b && b.classList.contains('deck-play')) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); buzz(14); document.dispatchEvent(new CustomEvent('dj-nope', { detail: b.id })); }
  const r = e.target.closest('input[type=range]');
  if (r) { r.classList.add('dragging'); buzz(5); }
});
const release = () => document.querySelectorAll('input.dragging').forEach(r => r.classList.remove('dragging'));
addEventListener('pointerup', release); addEventListener('pointercancel', release);
// The crossfader clicks at the centre and the two ends.
const fader = document.getElementById('crossfader');
let detent = 0;
fader.addEventListener('input', () => {
  const step = Math.round(fader.valueAsNumber * 2);
  if (step !== detent && fader.classList.contains('dragging')) buzz(4);
  detent = step;
});
