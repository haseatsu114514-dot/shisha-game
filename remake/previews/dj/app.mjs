import { installStandaloneRotateGuard, isInterrupted, watchGameVisibility } from '../../js/core/rotate-guard.js';
import { installPhraseWrap } from '../../js/core/phrase-wrap.js';
import { UI_ICONS } from '../../js/core/ui-icons.js';
import { flyerButton, flyerUrl } from './flyers.mjs';
import { titleMusic } from './title-music.mjs';
import { beatGrid, padCue } from './cues.mjs';
import { DJAudio, TrackLoadError } from './audio.mjs';
import { createLibrary } from './library.mjs';
import { FX_PERFECT, SCRATCH_BEATS, SCRATCH_MAX, round2, scratchStroke, scratchRemaining, finishScratch, beatAt, PHRASE, keyMatch, partyFit, REQUESTS, phaseError, SNAP_BAND, SYNC_FLOOR, mod, gains, releaseAccent, toward, PERFECT_BONUS, quality, followHint, moodOf, floorPercent, MOODS, START_FLOOR, GRADE_FLOOR, PICK_FLOOR, RANK_LINES, quickEntry, PHONES_ALLOWANCE } from './model.mjs';
import { FEEL, applyFeelOverrides } from './feel.mjs';
import { DJSfx } from './sfx.mjs';
import { TRACKS, SETS, SET_PARTIES, partyForSet, artUrl, OVERVIEWS, validOpening } from './tracks.mjs';
import { createDjTutorial } from './tutorial.mjs';
import { celebrate, drawCelebration, resetCelebration } from './celebration.mjs';
// View of the DJ set (2026-11-11 renewal, DJS20〜). Three things the screen always answers:
//   1. いま何をするか — the navi line + the gold arrow on the control to touch (▶ / 横フェーダー / ズレた時の皿).
//   2. お客さんがどう感じたか — the floor: heat meter with a mood word, the crowd getting brighter and raising hands, voices in speech bubbles.
//   3. どこまで進んだか — 拍ごとのランプ。読み上げには工程名も残す。
// Rules and scoring live in model.mjs; nothing here changes them.
installStandaloneRotateGuard();
installPhraseWrap();
// 見出しとボタンの印は、ほかの画面と同じ共通の印（core/ui-icons.js）。index.html には名前（data-ic）だけを書く。
for (const slot of document.querySelectorAll('svg[data-ic]')) slot.innerHTML = UI_ICONS[slot.dataset.ic];

const $ = id => document.getElementById(id);
// The host (main game) picks the set with ?set=1..3 (?stage= is the old name); default SET 1.
const params = new URLSearchParams(location.search);
const setParam = Number(params.get('set') || params.get('stage')) - 1;
const setIndex = SETS[setParam] ? setParam : 0;
// ?embed=1: opened by the main game (remake/js/minigames/dj.js). Shows ← 戻る and follows the game's mute / BGM volume (?mute=1, ?vol=0..1).
const embedded = params.get('embed') === '1' && window.parent !== window;
const gameVolume = Number(params.get('vol') ?? NaN), gameMuted = params.get('mute') === '1';
// ?phones=1: the player's own monitor headphones (main game VOL07). Every ▶ timing band is a quarter beat wider (DJK07); shown in the set info.
const phones = params.get('phones') === '1', ALLOWANCE = phones ? PHONES_ALLOWANCE : 0;
// ?best=0..100: the player's best total for this set so far (main game). The result card says how far the new total is from it.
const bestParam = Number(params.get('best'));
let best = params.has('best') && Number.isFinite(bestParam) && bestParam >= 0 && bestParam <= 100 ? Math.round(bestParam) : null;
applyFeelOverrides(params.get('feel')); // ?feel=hold.PERFECT:140,… (feel.mjs)
const tell = message => { try { if (embedded) window.parent.postMessage(message, location.origin); } catch { /* host optional */ } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');
const sideOf = id => id ? '右' : '左', deckOf = id => id ? 'B' : 'A';
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const party = partyForSet(setIndex + 1, params.get('party'));
$('dj-stage').dataset.party = party.id;
// The club owns its save. In the standalone preview, keep each choice in
// this history entry when changing parties or reloading the booth.
const savedOpening = embedded ? params.get('opening')?.split(',') : history.state?.djOpenings?.[party.id];
let opening = validOpening(party, savedOpening) ? savedOpening : party.tracks;
let pickIndex = null;
let retryDeck = null;
let audio, disposed = false, frame = 0, view = { mode: 'idle' }, message = '', subMessage = '', toastUntil = 0, judgeUntil = 0, shownPlay = null, lastCount = '', shownTracks = [null, null], shownSelect = null;
let moodShown = null, missStreak = 0, awaySince = 0, awaySaid = false, clashSince = 0, clashSaid = false, comboSaid = 0, shown = {}, particles = [];
const SHAKES = ['shake-drop', 'shake-sway', 'shake-big', 'shake-stumble'];
const STRIPS = 7, STRIP_OVERLAP = 3; // the guests' band: 7 strips, each overlapping its neighbours by 3 % of the width (see buildBand)
let strips = [], flash = 0, sfx = null;
// 手応え（2026-11-13 DJF）: 止め・跳ね・揺れ・余韻のいまの状態。数値は feel.mjs の FEEL。コンソールの __dj.feel / __dj.fx で読み書きできる。
const fx = {}; // Keep the same debug handle when starting another set.
globalThis.__dj = { feel: FEEL, fx };
document.addEventListener('dj-nope', () => { sfx?.play('nope'); fx.nopes++; });
const buzz = pattern => { if (pattern && coarse.matches && navigator.vibrate) try { navigator.vibrate(pattern); } catch { /* unsupported */ } };
const status = text => { $('status').textContent = text; };
/** Write text only when it changes (the render loop runs every frame; an unchanged write would still dirty the layout). */
const put = (id, text) => { const el = $(id); if (el.textContent !== text) el.textContent = text; };
// DJS33 (「処理重そう」): per-frame style writes only when the value changes, and the layout is read at most twice a second.
// Reading offsetWidth after the frame's style writes forced a full style + layout pass on every frame.
const written = new Map();
const setVar = (el, name, value) => { const k = `${el.id}|${name}`; if (written.get(k) !== value) { written.set(k, value); el.style.setProperty(name, value); } };
const setAttr = (el, name, value) => { const k = `${el.id}@${name}`; if (written.get(k) !== value) { written.set(k, value); el.setAttribute(name, value); } };
const setStyle = (el, prop, value) => { const k = `${el.id}.${prop}`; if (written.get(k) !== value) { written.set(k, value); el.style[prop] = value; } };
const geo = { at: -1e9, stageW: 390, thumb: 44, faderLeft: 0, faderW: 400, laneW: 960, laneH: 80 };
function measure(t) {
  if (t - geo.at < 500) return;
  geo.at = t; const fader = $('crossfader'), lane = $('wave-a');
  geo.stageW = $('dj-stage').offsetWidth; geo.thumb = parseFloat(getComputedStyle(fader).getPropertyValue('--thumb')); geo.faderLeft = fader.offsetLeft; geo.faderW = fader.offsetWidth;
  geo.laneW = Math.max(320, Math.round(lane.clientWidth * 2)); geo.laneH = Math.max(40, Math.round(lane.clientHeight * 2)); // 2 canvas px per CSS px
}
addEventListener('resize', () => { geo.at = -1e9; });
function create() {
  retryDeck = null;
  audio = new DJAudio(undefined, { setIndex, opening, allowance: ALLOWANCE, entry: { ...quickEntry(), party } }); sfx = new DJSfx(audio);
  audio.muted = gameMuted;
  if (Number.isFinite(gameVolume)) audio.volume = Math.max(0, Math.min(.36, .18 * gameVolume / .5));
  audio.onInterrupted = () => status('音声が中断されました ▶で再開します');
  shownTracks = [undefined, undefined]; shownSelect = null; $('pick').hidden = true;
  $('set-name').textContent = SETS[setIndex].name;
  const perfect = SETS[setIndex].perfect;
  const bonus = setIndex === 0 ? `${1 + PHONES_ALLOWANCE / perfect}倍` : `±${(perfect + PHONES_ALLOWANCE).toFixed(2)}拍`;
  $('set-gear').textContent = phones ? `ヘッドホン：▶の判定が1/4拍広い（PERFECT ${bonus}）` : '';
  $('score-result').innerHTML = ''; $('judge').textContent = ''; $('judge-sub').textContent = ''; $('toast').innerHTML = '';
  $('voices').replaceChildren(); $('heat-delta').className = 'heat-delta'; $('crossfader').value = '0';
  view = { mode: 'idle' }; pickIndex = null; shownPlay = null; judgeUntil = 0; toastUntil = 0; moodShown = null; missStreak = 0; awaySince = 0; awaySaid = false; clashSince = 0; clashSaid = false; comboSaid = 0; particles = []; flash = 0;
  Object.assign(fx, { fixes: 0, nopes: 0, pending: null, holdUntil: 0, holdBeat: 0, holds: 0, burst: 1, burstBeat: 0, shakes: 0, lastShake: '', ticks: new Set(), tickCount: 0, combo: 0, brokenUntil: 0, result: null, count: null,
    refused: null, refusals: 0, listens: 0 }); // refused: a ▶ outside the bands, for the navi
  $('floor-art').classList.remove('hold', ...SHAKES); $('drop').className = 'drop'; $('drop').textContent = ''; $('combo').classList.remove('broken', 'pop', 'hot'); $('combo').textContent = '';
  shown = {}; message = ''; subMessage = ''; lastCount = ''; $('count').textContent = '';
  showDecks();
}
/** Deck titles and artwork follow the decks (a deck is empty while the next track is being picked). */
function showDecks() {
  audio.mix.decks.forEach((d, id) => {
    const scratch = audio.mix.scratch;
    const state = d.track ?? (scratch?.deck === id ? scratch.track : audio.mix.phase === 'done' ? 'done' : null);
    if (shownTracks[id] === state) return;
    shownTracks[id] = state; const key = id ? 'b' : 'a', t = TRACKS[state];
    $('track-' + key).textContent = t ? t.title : state === 'done' ? '—' : '— 選曲中 —';
    $('platter-' + key).style.setProperty('--art', t ? `url('${artUrl(state)}')` : 'none');
  });
}
buildBand();
create();

const music = titleMusic($('title-sound'), () => opening[0], audio, !embedded && history.state?.djQuiet);
function updateMusic() {
  if (disposed || isInterrupted() || !$('library').hidden || $('dj-title').hidden) music.stop();
  else void music.play();
}
const library = createLibrary($('dj-title'), {
  party, opening, volume: audio.volume, muted: audio.muted,
  onToggle: updateMusic,
  onChange(pair) {
    opening = pair;
    if (embedded) tell({ type: 'dj-opening', pair });
    else history.replaceState({ ...history.state, djOpenings: { ...history.state?.djOpenings, [party.id]: pair } }, '');
    resetSet();
  },
});
const yoruLines = [
  ['smile', {
    mirror: 'はじめくん 一曲どう？\n最後はみんなで踊りたいな',
    festival: 'ねえ 最後のドロップ\nここ 全員で跳べたら最高だよね',
    rush: '一曲目から飛ばしていいよ\nほら もう待ちきれないって',
    after: '夜が明けるまで あと少し\n最後は静かに ね',
  }[party.id]],
  ['normal', '４ ３ ２ １……０で ▶\n一緒に数えてみよっか'],
  ['serious', 'フェーダーは光る枠に沿って\n８小節あるよ 焦らずにね'],
  ['normal', '拍がずれたら 光った方を長押し\n金の点が真ん中に来たら離してね'],
];
let yoruIndex = 0;
function yoruTip(index) {
  yoruIndex = index;
  const [face, line] = yoruLines[index];
  $('yoru-face').src = `../../img/sprites/character_variants/new/handdrawn/yoru/chr_yoru_${face}.webp`;
  put('yoru-line', line);
}
$('yoru').addEventListener('click', () => yoruTip((yoruIndex + 1) % yoruLines.length));

function showParty() {
  const count = SETS[setIndex].count;
  put('party-name', party.name);
  $('title-flyer').src = flyerUrl(party);
  put('party-length', count + '曲');
  put('party-wish', party.wish.replace(' ', '\n'));
  put('party-genre', party.genres.join(' / '));
  put('party-goal', '勢い ' + party.arc[count].join('→'));
}
// In the club the parent presents the flyers and enforces unlocks.
if (!embedded) {
  const list = $('party-list'), open = $('change-course');
  open.hidden = false;
  open.addEventListener('click', () => list.showModal());
  $('bills-back').addEventListener('click', () => list.close());
  for (const [tier, choices] of SET_PARTIES.entries()) for (const p of choices) {
    const button = flyerButton(p, { set: tier + 1, count: SETS[tier].count, level: SETS[tier].label.split('・')[0], note: p.wish.replace(' ', '\n') });
    if (p === party) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => {
      if (p === party) { list.close(); return; }
      const next = new URL(location.href);
      next.searchParams.delete('best');
      next.searchParams.delete('party');
      next.searchParams.set('set', tier + 1);
      if (p !== SETS[tier].party) next.searchParams.set('party', p.id);
      history.replaceState({ ...history.state, djQuiet: music.quiet }, '', next);
      location.reload();
    });
    list.querySelector('.seam-bills').append(button);
  }
}
const djTutorial = createDjTutorial($('dj-stage'), {
  player: () => audio,
  onClose: () => {
    const player = tutorialAudio;
    tutorialAudio = null;
    if (player === audio && !isInterrupted() && player.mix.resumeDecks.length) void startDeck(player.mix.resumeDecks[0]);
  },
});
let tutorialAudio = null;

export function snapshot() {
  const now = audio.now, m = audio.mix;
  return { set: setIndex, rates: audio.voices.map(v => v?.source.playbackRate.value ?? null), party: party.name, lastFx: m.lastFx, effect: audio.fx, phase: m.phase, mode: view.mode, clock: now, state: audio.context?.state || 'not-started', running: m.running,
    tracks: m.decks.map(d => d.track), bpms: m.decks.map(d => d.bpm), sync: view.sync ? { ...view.sync } : null, jog: shown.jog || '',
    beats: m.decks.map(d => beatAt(d, now)), playing: m.decks.map(d => d.playing), phase_error: phaseError(...m.decks, now),
    mix: m.mix, master: m.master, cue: m.cue ? { ...m.cue } : null, lastPlay: m.lastPlay, floor: m.floor, fader: m.fader ? { reached: m.fader.reached, checks: m.fader.checks, hits: m.fader.hits, combo: m.fader.combo, inTime: m.fader.inTime, off: m.fader.off, fixes: m.fader.fixes } : null,
    scratch: m.scratch ? { ...m.scratch, remaining: scratchRemaining(m, now), sounding: !!audio.scratchVoice } : null, scratchBonus: m.scratchBonus,
    select: m.select ? { ...m.select, options: [...m.select.options] } : null, played: [...m.played], count: m.count, guide: view.guide, follow: view.follow,
    transitions: m.transitions.map(t => ({ to: t.to, grade: t.grade, parts: t.parts, total: t.total, rank: t.rank, pick: t.pick, combo: t.combo, follow: t.follow, sync: t.sync, fixes: t.fixes })), result: m.result,
    allowance: m.allowance, voices: audio.voices.filter(Boolean).length, rms: audio.level(), reduced: reduced.matches, embedded, muted: audio.muted, volume: audio.volume, remaining: view.remaining, progress: view.progress,
    // what the screen is telling the player (DJS20): crowd mood, step lamp, navi lines, gold arrows, fader hint
    grid: m.grid, best, stuck: !!view.stuck, preview: audio.previewing ? { key: audio.previewing.key, until: audio.previewing.until } : null, pickIndex, fx: { listens: fx.listens, fixes: fx.fixes, nopes: fx.nopes, refusals: fx.refusals, holds: fx.holds, held: !!fx.pending, shakes: fx.shakes, lastShake: fx.lastShake, ticks: fx.tickCount, sfx: sfx.count, lastSfx: sfx.last, afterglow: !!fx.result && !fx.result.shown, counting: !!fx.count, result: !!fx.result?.shown },
    mood: moodOf(m.floor), step: shown.step, navi: message, sub: subMessage, points: shown.points, hint: shown.hint, away: shown.away, arrows: !$('fader-arrows').hidden };
}
async function pause() {
  shown.sample = null;
  if (pickIndex != null) shown.ear = undefined;
  try { await audio.pause(); status('停止中 ▶で再開します'); }
  catch (e) { status(`停止処理: ${e.message}`); }
}
for (const id of [0, 1]) {
  const key = id ? 'b' : 'a';
  const play = $('play-' + key);
  // Judge the downstroke, independent of how long the finger stays on ▶.
  // Keep the first start and resume on click to unlock Web Audio on touch.
  play.addEventListener('pointerdown', e => {
    if (!e.button && !play.disabled && audio.mix.running) startDeck(id);
  });
  play.addEventListener('keydown', e => {
    if (!audio.mix.running || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (!e.repeat) startDeck(id);
  });
  play.addEventListener('click', e => {
    if (!e.detail || !audio.mix.running) startDeck(id); // includes assistive activation
  });
}
$('retry-audio').addEventListener('click', () => { if (retryDeck !== null) startDeck(retryDeck); });
async function startDeck(id) {
  const player = audio;
  if (!$('dj-title').hidden || isInterrupted() || player.busy || djTutorial.showing || (player.mix.phase === 'done' && player.mix.running)) return;
  if (player.mix.phase === 'idle') {
    // Start on the audible side even if the player moved the fader or chose B first.
    $('crossfader').value = String(id);
    player.setMix(id);
  }
  const key = id ? 'b' : 'a';
  if (audio.mix.decks[id].playing) return;
  // after an interruption (tab hidden, audio session lost) any ▶ brings back every deck that was playing, in step
  const m = audio.mix, resume = !m.running && m.phase !== 'idle' && m.resumeDecks.length > 0;
  try {
    shown.startingDeck = id;
    shown.starting = resume ? player.start() : player.play(id);
    const started = await shown.starting;
    if (player !== audio || disposed) return;
    retryDeck = null;
    if (started) { if (isInterrupted()) { await pause(); return; } status(resume ? '再開' : `${key.toUpperCase()} ON AIR`); }
    else if (!resume) refuse(id);
  } catch (e) {
    if (player !== audio || disposed) return;
    retryDeck = e instanceof TrackLoadError ? id : null;
    status(`${e.message} ▶から再試行できます`);
  }
}
/** #2456 §4: a ▶ further than the OK band from the entry line is not taken. It shakes its head (like a ▶ that cannot play, DJG08) and the
 *  navi says when it will be taken. Nothing is lost: the count comes round on the next line. */
function refuse(id) {
  const m = audio.mix, c = m.cue;
  if (!c || c.to !== id || c.pressed || !m.running) return;
  const fb = beatAt(m.decks[c.from], audio.now), head = fb - c.start > m.grid / 2 ? c.start + m.grid : c.start, b = $('play-' + (id ? 'b' : 'a'));
  b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); buzz(14); document.dispatchEvent(new CustomEvent('dj-nope', { detail: b.id }));
  fx.refused = { early: fb < head, until: performance.now() + 1600 }; fx.refusals++;
}
// ── お客さんの反応: 声の吹き出し・熱の増減の札・気分の言葉 ──────────────────────────────
const PARTY_VOICES = {
  mirror: { floor: 'この曲 母さんの車で聴いた！', combo16: 'ほら 手つないで回ろ！', peak: '天井までキラキラだ！' },
  festival: { floor: 'これだ！　サビで跳ぼう！', combo16: 'いくよ せーのっ！', peak: '後ろまで手が上がってる！' },
  rush: { floor: 'この低音 待ってた', combo16: '足 勝手に動くんだけど！', peak: '床 揺れてない！？' },
  after: { floor: 'ああ 帰り道に聴くやつだ', combo16: '目 閉じて踊ってもいい？', peak: '始発 一本見送ろっか' },
};
const lastVoice = new Map();
function guestLine(kind) {
  const local = PARTY_VOICES[party.id]?.[kind];
  const lines = VOICES[kind];
  const previous = lastVoice.get(kind);
  const alternatives = lines.filter(line => line !== previous);
  const line = local && previous !== local ? local : pickOne(alternatives.length ? alternatives : lines);
  lastVoice.set(kind, line);
  return line;
}
const VOICES = {
  recovery: ['あ また踊れる！', 'そうそう この感じ！'],
  PERFECT: ['きたー！', '今の入り 最高！', 'ぴったり！'], GOOD: ['いい入り！', 'お いいね'], OK: ['うん 入った', 'わるくない'],
  EARLY: ['あれ 早くない？', 'つんのめった…'], LATE: ['ん 遅れた？', 'ちょっとズレた…'],
  combo8: ['気持ちいい…', 'なめらか！'], combo16: ['このつなぎ 好き！', 'ずっと踊れる！'], combo24: ['うますぎ！', '止まらない！'], combo32: ['完璧！！'],
  clash: ['音がごちゃついてる…', 'なんか ぶつかってない？'], quiet: ['音 小さくない？', 'あれ 止まった？'],
  S: ['最高のつなぎ！', 'フゥー！！'], A: ['いいね！', 'ノれる！'], B: ['おっ 次は何かける？', '今の曲 名前教えて！'], C: ['次の拍で乗るよ！', 'ちょっと足が迷った…'],
  floor: ['これ待ってた！', 'わかってる！'], challenge: ['どう入れる？', '次の一発 決めて！'],
  cold: ['なんか冷めてきた…', '帰ろっかな…'], peak: ['最高潮！！'], skip: ['あれ まだかな？', '次の曲 まだ？'],
  slip: ['ん 入りがズレた？', '拍がバラけてる…'], fix: ['お 戻った！', 'ぴたっと来た！'],
};
const COLD = new Set(['EARLY', 'LATE', 'clash', 'quiet', 'C', 'cold', 'slip']);
let voiceSlot = 0;
/** One guest speaks: a bubble over the crowd (three places, taken in turn). */
function say(kind, { big = false, text = null, slot = null } = {}) {
  const box = $('voices'), at = slot ?? (voiceSlot = (voiceSlot + 1) % 3);
  for (const old of [...box.children]) if (old.dataset.slot === String(at)) old.remove();
  const p = document.createElement('p'); p.className = `voice${COLD.has(kind) ? ' cold' : ''}${big ? ' big' : ''}`; p.dataset.slot = String(at); p.dataset.kind = kind;
  p.textContent = text ?? guestLine(kind); p.addEventListener('animationend', () => p.remove()); box.append(p);
}
/** A step of the heat meter with its reason, next to the meter. */
function bump(delta, label) {
  if (!delta) return;
  const el = $('heat-delta');
  const amount = (delta > 0 ? '+' : '−') + Math.abs(Math.round(delta * 100));
  put('heat-amount', amount); put('heat-reason', '　' + label);
  el.className = `heat-delta ${delta > 0 ? 'up' : 'down'}`; void el.offsetWidth; el.classList.add('show');
}
function showMood(m) {
  const mood = moodOf(m.floor);
  if (mood === moodShown) return;
  $('floor').dataset.mood = String(mood); put('mood', MOODS[mood]);
  if (moodShown != null && m.running) { if (mood === 4 && mood > moodShown) say('peak', { big: true, slot: 1 }); else if (mood <= 1 && mood < moodShown) say('cold'); }
  moodShown = mood;
}
// The two records represent different ways to play. Tapping either record
// always auditions it. Only the separate confirmation spends a choice.
const FEEL_OF = {
  funkyHouse:'跳ねるハウス', sewerNightclub:'深い低音のチル', magpie:'駆け抜けるテクノ',
  tranceCity:'浮遊感のあるトランス', chronos:'重厚なビート', goodnightmare:'ダークな電子音',
  shenzhen:'夜を走るシンセ', espelhar:'メロディックなEDM', synthwaveHouse:'ゆるいシンセウェーブ',
  housecopter:'軽快なハウス', straightRuff:'太いベースとドラム', technomania:'弾けるテクノ',
  boogie:'踊れるディスコ', electroSwing:'跳ねるジャズ', dawnOfHope:'夜明けのテクノ',
  glassCanal:'水面を揺らすコード', ironPulse:'硬いキックと低音', rollerRink:'弾むディスコベース',
  solarTide:'突き抜けるシンセ', sideStreet:'跳ねるブレイクビーツ', afterHours:'穏やかな夜の余韻',
  coastLight:'海辺のプラック', highWire:'駆け上がるリード', prismRush:'重いドロップ',
  skyTrance:'空に広がるトランス', keepMovin:'軽快なダンスビート',
};
function showPickDetails(open) {
  $('pick-info').hidden = !open;
  $('pick-more').setAttribute('aria-expanded', String(open));
  put('pick-more', open ? '閉じる' : '詳細');
}
$('pick-more').addEventListener('click', () => showPickDetails($('pick-info').hidden));
function renderPick(select) {
  const m = audio.mix, current = m.decks[m.master].track;
  showPickDetails(false);
  $('pick').dataset.side = select.deck === 0 ? 'a' : 'b';
  $('request').innerHTML = `<span class="sr">お客さんの声</span>「${REQUESTS[select.request]}」`;
  put('pick-current', TRACKS[current].title);
  const slot = m.played.length;
  put('pick-party', `${party.genres.join(' / ')}　${slot + 1}曲目の狙い　勢い ${party.arc[m.count][slot]}`);
  $('pick-cards').replaceChildren(...select.options.map((key, index) => {
    const fit = partyFit(party, m.count, slot, key);
    const t = TRACKS[key], harmonic = keyMatch(current, key), crowd = index === select.floorIndex;
    const button = document.createElement('button');
    button.type = 'button'; button.id = 'pick-' + index; button.className = 'pick-card';
    button.dataset.route = crowd ? 'floor' : 'challenge';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="pick-art" style="--art:url('${artUrl(key)}')"><span class="pick-ear" aria-hidden="true">▶</span></span>
      <b>${t.title}</b>
      <span class="pick-genre">${t.genre} · 勢い${t.energy}</span>
      <span class="pick-fit">選曲 ${fit.points} / 30</span><span class="pick-sound${harmonic ? '' : ' clash'}">${harmonic ? FEEL_OF[key] : 'キー不一致 −4点'}</span>
      <span class="pick-perk">${crowd ? 'リクエスト' : 'チャレンジ'}</span>
      <strong>${crowd ? '' : 'PERFECT で ＋' + PERFECT_BONUS + '点'}</strong>`;
    button.addEventListener('click', () => listen(index));
    return button;
  }));
  pickIndex = null; shown.ear = undefined; shown.pickHeat = null;
  $('pick-go').disabled = true;
  put('pick-hint', audio.muted || !audio.volume ? '選曲する（消音中）' : 'タップで試聴');
  $('pick').hidden = false; shownSelect = select;
}
// The hatched part is a preview only. Never change the set before confirmation.
function showPickHeat(m) {
  const preview = $('floor-preview');
  const start = floorPercent(m.floor);
  const active = !$('pick').hidden && pickIndex === m.select?.floorIndex && start < 100;
  if (preview.hidden === active) preview.hidden = !active;
  if ($('pick').hidden) return;
  const end = floorPercent(Math.min(1, m.floor + PICK_FLOOR));
  if (shown.pickHeat === start && shown.pickEnd === end) return;
  shown.pickHeat = start; shown.pickEnd = end;
  const label = $('pick-cards').children[m.select.floorIndex].querySelector('strong');
  const gain = Math.min(PICK_FLOOR * 100, 100 - start);
  label.textContent = gain ? 'FLOOR +' + gain : 'FLOOR MAX';
  preview.style.left = start + '%';
  preview.style.width = (end - start) + '%';
  preview.classList.toggle('over', end >= 80);
}
async function listen(index) {
  const select = audio.mix.select, key = select?.options[index]; if (!key) return;
  pickIndex = index; $('pick-go').disabled = false; fx.listens++;
  [...$('pick-cards').children].forEach((card, i) => { card.classList.toggle('chosen', i === index); card.setAttribute('aria-pressed', String(i === index)); });
  const title = TRACKS[key].title;
  if (audio.muted || !audio.volume) { put('pick-hint', '選択中　' + title); return; }
  put('pick-hint', '試聴中　' + title);
  const request = shown.sample = {};
  const started = await audio.preview(key).catch(() => false);
  if (shown.sample !== request) return; // A new audition or a pause cancelled this load.
  if (!started && audio.mix.select === select && index === pickIndex && !audio.previewing) put('pick-hint', '試聴できません 選曲はできます');
}
$('pick-go').addEventListener('click', () => { if (pickIndex != null) commitPick(pickIndex); });
function commitPick(index) {
  const before = audio.mix.floor, picked = audio.choose(index); if (!picked) return;
  pickIndex = null; $('pick').hidden = true; shownSelect = null; showDecks();
  const crowd = picked.route === 'floor', label = crowd ? 'リクエストに応えた！' : `次の入りが PERFECT で＋${PERFECT_BONUS}点`;
  const reaction = guestLine(picked.route);
  toast(`<span class="medal">${crowd ? '♪' : '★'}</span><span><span class="toast-label sr">${label}</span>「${reaction}」</span>`, 1700);
  if (crowd && !reduced.matches) celebrate('GOOD');
  sfx.play('pick', { route: picked.route }); buzz(crowd ? FEEL.buzz.GOOD : null);
  bump(audio.mix.floor - before, '待ってた曲！');
  status(TRACKS[picked.key].title + '　' + label);
}
$('help').addEventListener('click', () => {
  if (audio.busy || !djTutorial.open()) return;
  if (audio.mix.running) {
    tutorialAudio = audio;
    void pause();
  }
});
// The title owns the input while the booth is idle. Draw the booth before the tutorial measures its targets.
function showTitle(visible) {
  cancelAnimationFrame(frame);
  const title = $('dj-title');
  // DJ はタイトルと同じ曲から始まる。再生できた分だけを渡し、読込中や曲の変更時は従来どおり止める。
  if (!visible && !title.hidden) audio.openingRecording = music.recording;
  title.hidden = !visible;
  updateMusic();
  for (const node of $('dj-stage').children) if (node !== title) node.inert = visible;
  if (visible) {
    yoruTip(0);
    showParty();
    put('title-set', SETS[setIndex].name);
    put('title-label', SETS[setIndex].label);
    put('title-best', best == null ? '' : `BEST  ${best}`);
  } else {
    library.close();
    geo.at = -1e9;
    render();
    if (!params.has('shot')) $('play-a').focus({ preventScroll: true });
  }
}
function resetSet() {
  resetCelebration();
  showScratch(null);
  void audio.dispose().catch(() => {});
  tutorialAudio = null;
  for (const details of document.querySelectorAll('.credits details[open]')) details.open = false;
  for (const jog of jogs) {
    jog.drag = null; jog.spin = jog.pending = 0;
    jog.el.classList.remove('touching', 'tick');
    jog.el.style.removeProperty('--spin');
  }
  create();
  status('最初から');
}
$('title-start').addEventListener('click', () => showTitle(false));
$('title-tutorial').addEventListener('click', () => { showTitle(false); djTutorial.open(); });
const stopDialog = $('stop-set');
function leaveSet(toTitle) {
  if (toTitle) {
    resetSet(); showTitle(true); $('title-start').focus({ preventScroll: true });
  } else {
    music.stop(); void audio.pause().catch(() => {}); tell({ type: 'dj-exit' });
  }
}
function askToLeave(toTitle) {
  const m = audio.mix;
  // The first press counts as a start even while the two decks are decoding.
  const openingDeck = m.phase === 'idle' && audio.busy ? shown.startingDeck : null;
  if (m.phase === 'done' || (m.phase === 'idle' && openingDeck == null)) return leaveSet(toTitle);
  const shouldResume = m.running || openingDeck != null;
  void pause();
  put('confirm-stop', toTitle ? 'タイトルへ' : '終了する');
  $('confirm-stop').onclick = () => { stopDialog.close(); leaveSet(toTitle); };
  const resume = async () => {
    stopDialog.close();
    if (!shouldResume) return;
    // Cancelling a load freezes the clock before the decoder releases the deck.
    if (audio.busy) await shown.starting?.catch(() => {});
    const deck = openingDeck ?? m.resumeDecks[0];
    if (deck != null && audio.mix === m && !stopDialog.open && !isInterrupted() && !disposed) {
      void startDeck(deck);
    }
  };
  stopDialog.oncancel = event => { event.preventDefault(); resume(); };
  $('continue-set').onclick = resume;
  stopDialog.showModal();
}
$('restart').addEventListener('click', () => askToLeave(true));
for (const id of ['exit', 'title-exit']) {
  $(id).hidden = !embedded;
  if (embedded) $(id).addEventListener('click', () => askToLeave(false));
}
// Half-size steps let the range follow the first beat. Keep keyboard travel unchanged.
$('crossfader').addEventListener('keydown', e => {
  const direction = { ArrowLeft:-1, ArrowDown:-1, ArrowRight:1, ArrowUp:1 }[e.key];
  if (!direction) return;
  e.preventDefault();
  e.currentTarget.stepUp(direction * 2);
  e.currentTarget.dispatchEvent(new Event('input', { bubbles:true }));
});
$('crossfader').addEventListener('input', e => {
  if (audio.mix.scratch) e.target.value = String(audio.mix.mix);
  else audio.setMix(e.target.value);
});
// A tap latches one effect. Only a second tap on that pad counts as a
// timed OFF. Switching directly to the other sound never earns a bonus.
const pads = ['flanger', 'echo'].map(name => ({ name, el: $('fx-' + name) }));
const fxDecks = $('fx-decks');
const FX_WARNING_BEATS = 8;
function togglePad(name) {
  const off = audio.fx === name;
  if (!audio.setFx(off ? null : name)) return;
  const now = audio.now, previous = shown.latch;
  shown.fxFeedback = null;
  shown.latch = off ? null : { name, started: now };
  shown.echoReleased = off && name === 'echo' ? now : null;
  if (off && previous && (audio.mix.cue || audio.mix.scratch)) scorePad(previous, now);
  updatePads();
}
function scorePad({ name, started }, now) {
  const gain = releaseAccent(audio.mix, started, now);
  if (audio.mix.lastFx) {
    const { grade, awarded } = audio.mix.lastFx;
    const label = { SHORT:'半拍以上ためよう', EARLY:'早い！', LATE:'遅い！', GOOD:'GOOD', PERFECT:'PERFECT' }[grade];
    const points = awarded && grade === 'PERFECT' ? ' +1点' : '';
    shown.fxFeedback = { text: 'FX　' + label + points, until: now + 1.25 };
    if (awarded) praise('BEAT FX　' + grade, grade === 'PERFECT' ? '１拍目ぴったり！' : '１拍目に近い！');
  }
  if (gain) {
    bump(gain, name.toUpperCase() + '　1拍目！');
    say('fix', { text: '今の音 いいね！' });
    buzz(FEEL.buzz.GOOD);
  }
}
for (const { name, el } of pads) {
  // Grade the downstroke, as with ▶. Let assistive activation use click.
  el.addEventListener('pointerdown', e => {
    if (e.button || el.disabled) return;
    e.preventDefault();
    togglePad(name);
  });
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat && !el.disabled) togglePad(name);
  });
  el.addEventListener('click', e => { if (!e.detail) togglePad(name); });
}
// The crate covers the controls but the live mix is still audible.
$('pick-fx-off').addEventListener('click', () => { if (audio.fx) togglePad(audio.fx); });
// FX comes after the crossfader. The rings follow each deck's contribution
// to that mix. During the tail the last mix repeats, even if the fader moves.
function drawEffect(effect, now, repeats) {
  const tail = effect === 'tail';
  if (!tail) gains(audio.mix.mix).forEach((level, id) => {
    const deck = audio.mix.decks[id];
    setVar($(id ? 'platter-b' : 'platter-a'), '--fx-level', deck.playing && beatAt(deck, now) >= 0 ? level.toFixed(2) : '0');
  });
  // Match BeatFx's oscillator and its half-beat feedback loop on the audio clock.
  const motion = reduced.matches ? .5 : effect === 'flanger'
    ? .5 + .5 * Math.sin((now - audio.effects.barStart) * audio.tempo * Math.PI / 120)
    : mod(repeats, 1);
  setVar(fxDecks, '--fx-motion', motion.toFixed(3));
  setVar(fxDecks, '--fx-decay', tail ? String(.5 ** Math.floor(repeats)) : '1');
}
function updatePads() {
  const now = audio.now, active = audio.fx, silent = audio.muted || !audio.volume;
  const enabled = !!(audio.mix.cue || audio.mix.scratch) && audio.mix.running && !silent;
  const selecting = audio.mix.phase === 'select' && !!active;
  if (!enabled) { shown.fxFeedback = null; shown.echoReleased = null; }
  const feedback = now < shown.fxFeedback?.until ? shown.fxFeedback.text : '';
  if (!active) shown.latch = null;
  const start = shown.latch?.started ?? shown.echoReleased;
  const beats = start == null ? Infinity : (now - start) * audio.tempo / 60;
  const warning = !!active && beats >= FX_WARNING_BEATS;
  const repeats = 2 * beats;
  const effect = active || (repeats < 5 ? 'tail' : null);
  if (effect) drawEffect(effect, now, repeats);
  if (enabled === shown.pads && effect === shown.effect && shown.padSignal === shown.action && shown.padFeedback === feedback &&
      warning === shown.fxWarning && selecting === shown.fxSelecting) return;
  shown.padFeedback = feedback;
  shown.fxWarning = warning;
  shown.fxSelecting = selecting;
  $('pad-label').classList.toggle('fx-feedback', !!feedback);
  shown.padSignal = shown.action;
  shown.pads = enabled;
  shown.effect = effect;
  $('beat').toggleAttribute('data-fx', !!active);
  // The warning never takes over the entry countdown or the timing correction.
  if (effect) fxDecks.dataset.effect = effect;
  else delete fxDecks.dataset.effect;
  fxDecks.toggleAttribute('data-fx-warning', warning);
  const label = active ? active.toUpperCase() + ' ON' : effect === 'tail' ? 'ECHO OFF' : '';
  put('fx-name', label);
  put('fx-sound', warning ? 'かけっぱなし！' : { flanger:'ジェット音を重ねる', echo:'半拍ずつ音を返す', tail:'余韻' }[effect] || '');
  $('pick-fx-off').hidden = !selecting;
  if (selecting) put('pick-fx-off', label + (warning ? '　かけっぱなし！' : '') + '　タップでOFF');
  for (const { name, el } of pads) {
    el.disabled = !enabled;
    el.setAttribute('aria-pressed', String(active === name));
  }
  const signal = active ? (shown.action === 'release' ? '今 タップでOFF！' : '再タップでOFF')
    : { ready:'もうすぐ', press:'タップでON！' }[shown.action] || 'タップでON';
  put('pad-label', feedback || (silent ? 'FX　／　ミュート中' : signal));
}

// 皿（2026-11-13 DJG）: 入れた曲の拍がズレた時、その皿を回して戻す。時計回りで曲を先へ送り、反時計回りで戻す（1回転 = FEEL.jog.beatsPerTurn 拍）。
// 回した分は jog.pending に貯め、描画のたびに（FEEL.jog.flushMs おきに）まとめて送る。合っている時・相手の皿は、絵が指について回るだけ。
// The fader is out of the way for three bars. The music keeps running on the
// other deck. Use the first few pixels of the drag to pick a comfortable axis.
$('scratch-skip').addEventListener('click', () => {
  if (finishScratch(audio.mix)) showScratch(null);
});
function showScratch(s) {
  if (shown.scratch !== s) {
    shown.scratch = s;
    $('crossfader').disabled = !!s;
    $('scratch-panel').hidden = !s;
    $('scratch-score').classList.remove('pop');
    for (const jog of jogs) {
      jog.end();
      jog.pending = 0;
      jog.el.querySelector('.scratch-arrow')?.remove();
      jog.el.setAttribute('aria-label', jog.label);
      jog.el.removeAttribute('aria-valuetext');
      if (s?.deck !== jog.id) continue;
      jog.el.setAttribute('aria-label', sideOf(s.deck) + 'の皿。前後にこするか左右キーを交互に押してスクラッチ');
      jog.el.insertAdjacentHTML('beforeend', '<svg class="scratch-arrow" viewBox="0 0 84 24" aria-hidden="true"><path d="M15 3 5 12l10 9M6 12h72M69 3l10 9-10 9" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="5" fill="none"/></svg>');
      if (!coarse.matches && !djTutorial.showing) jog.el.focus({ preventScroll: true });
    }
    if (!s) { audio.stopScratch(); return; }
    shown.strokes = -1;
  }
  if (!s) return;
  const platter = jogs[s.deck].el;
  const left = scratchRemaining(audio.mix, audio.now);
  setVar(platter, '--left', (left / SCRATCH_BEATS * 100).toFixed(1) + '%');
  if (shown.strokes === s.points) return;
  shown.strokes = s.points;
  put('scratch-score', '+' + s.points + ' 点');
  platter.setAttribute('aria-valuetext', s.points + '点獲得');
  document.querySelectorAll('.scratch-lights i').forEach((el, i) => el.classList.toggle('lit', i < s.points));
}
function scrub(jog, distance, speed) {
  const m = audio.mix;
  if (m.scratch?.deck !== jog.id || !m.running) return;
  jog.rotate(distance * 170);
  audio.scratch(speed, jog.id);
  if (!scratchStroke(m, jog.id, distance, audio.now)) return;
  const score = $('scratch-score');
  score.classList.remove('pop'); void score.offsetWidth; score.classList.add('pop');
  if (m.scratch.points === SCRATCH_MAX) {
    impact('scratch', beatAt(m.decks[m.master], audio.now));
    toast('<span class="medal stamp">+3</span><strong>スクラッチ大成功！</strong>', 1400);
    buzz(FEEL.buzz.S);
  } else {
    note();
    buzz(FEEL.buzz.combo);
  }
}

const jogs = [0, 1].map(id => ({ id, el: $('platter-' + (id ? 'b' : 'a')), drag: null, spin: 0, pending: 0, flushed: 0 }));
for (const jog of jogs) {
  const el = jog.el, angle = (e, r) => Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  jog.label = el.getAttribute('aria-label');
  jog.rotate = degrees => { jog.spin += degrees; el.style.setProperty('--spin', `${jog.spin.toFixed(1)}deg`); };
  jog.turn = degrees => { jog.rotate(degrees); jog.pending += degrees / 360 * FEEL.jog.beatsPerTurn; };
  el.addEventListener('pointerdown', e => {
    if (jog.drag || e.button !== 0) return;
    const r = el.getBoundingClientRect(), s = audio.mix.scratch;
    if (s && (!audio.mix.running || s.deck !== jog.id)) return;
    if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) > r.width / 2 * 1.05) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    jog.drag = { pointer: e.pointerId, r, last: angle(e, r), scratch: s, x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (s) audio.scratch(1, jog.id);
    el.classList.add('touching'); buzz(6);
  });
  el.addEventListener('pointermove', e => {
    const drag = jog.drag;
    if (!drag || drag.pointer !== e.pointerId) return;
    if (drag.scratch) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 3) return;
      drag.axis ||= Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      const distance = (drag.axis === 'x' ? dx : -dy) / drag.r.width;
      if (!distance) return;
      scrub(jog, distance, distance * 360 / Math.max(10, e.timeStamp - drag.time));
      drag.x = e.clientX; drag.y = e.clientY; drag.time = e.timeStamp;
      return;
    }
    const a = angle(e, drag.r);
    jog.turn(mod(a - drag.last + 180, 360) - 180);
    drag.last = a;
  });
  jog.end = e => {
    if (!jog.drag || (e?.pointerId != null && e.pointerId !== jog.drag.pointer)) return;
    if (jog.drag.scratch) {
      if (e?.type === 'pointerup') audio.releaseScratch();
      else audio.stopScratch();
    }
    jog.drag = null; el.classList.remove('touching');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, jog.end);
  el.addEventListener('keydown', e => {
    const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!k) return;
    e.preventDefault();
    if (audio.mix.scratch) { if (!e.repeat) scrub(jog, k * .4, k * 1.6); }
    else jog.turn(k * FEEL.jog.keyStep / FEEL.jog.beatsPerTurn * 360);
  });
}
window.addEventListener('blur', () => { for (const jog of jogs) jog.end(); });
// ズレ直しのボタン（2026-11-27 オーナー「DJは皿でピッチ合わせとかもするからそこもなんか救済措置欲しい　フェーダー動かしてる時にピッチ少しずらせるとか　なんか専用ボタンで」・VPG15）。
// 横フェーダーのすぐ上、ビートメーターの左右の「戻す」「進める」が、ズレている側の皿を回すのと同じ働きをする
// （左回りで戻す、右回りで先へ）。ひと押しは矢印キー1回ぶん、押し続けると一定の速さで回り続ける。判定・採点は皿と同じ（回した分を同じ所へ送る）。
const NUDGE = { holdAfterMs: 220, beatsPerSecond: .32 };
for (const [id, dir] of [['nudge-back', -1], ['nudge-fwd', 1]]) {
  const el = $(id);
  let held = null;
  const target = () => jogs[view.sync?.deck ?? audio.mix.cue?.to ?? 1];
  const spin = beats => target().turn(dir * beats / FEEL.jog.beatsPerTurn * 360);
  function stop() {
    if (held) cancelAnimationFrame(held.frame);
    held = null;
  }
  function roll(t) {
    if (!held || el.disabled || !shown.correcting || el.closest('[inert]')) return stop();
    if (t - held.since > NUDGE.holdAfterMs) spin(NUDGE.beatsPerSecond * Math.min(.05, (t - held.last) / 1000));
    held.last = t;
    held.frame = requestAnimationFrame(roll);
  }
  function start(input) {
    spin(FEEL.jog.keyStep); buzz(6);
    const t = performance.now();
    held = { input, since: t, last: t, frame: requestAnimationFrame(roll) };
  }
  el.addEventListener('pointerdown', e => {
    if (held || el.disabled || e.button) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); start(e.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(type, e => { if (held?.input === e.pointerId) stop(); });
  }
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!held && !e.repeat && !el.disabled) start(e.key);
  });
  el.addEventListener('keyup', e => { if (held?.input === e.key) stop(); });
  el.addEventListener('blur', stop);
  window.addEventListener('blur', stop);
  watchGameVisibility(stop);
}
/** Send what the platters were turned since the last time. A turn that brings the track back in time is the moment (lamp, sound, the room). */
function flushJogs(perf) {
  for (const jog of jogs) {
    if (!jog.pending || perf - jog.flushed < FEEL.jog.flushMs) continue;
    const moved = audio.nudge(jog.id, jog.pending); jog.pending = 0; jog.flushed = perf;
    if (!moved) continue;
    jog.el.classList.add('tick'); setTimeout(() => jog.el.classList.remove('tick'), 90);
    if (moved.fixed) {
      fx.fixes++; praise('NICE!', '拍がそろった！'); say('fix'); bump(SYNC_FLOOR, 'ズレを直した');
      sfx.play('fix'); buzz(FEEL.buzz.fix); impact('fix', beatAt(audio.mix.decks[audio.mix.master], audio.now));
      const lamp = $('beat'); lamp.classList.remove('snap'); void lamp.offsetWidth; lamp.classList.add('snap');
    }
    else buzz(4);
  }
}
/** ビートメーター: 金の点が真ん中の枠にあれば拍は合っている。ズレると点が左右へ出る（右 = 入れた曲が先へ走っている）。皿の上の矢印は回す向き。 */
function beatMeter(m) {
  // 拍が合っていても、フェーダーに触るまでは「ぴったり」と出さない（入れた曲はまだ聞こえていない。DJR02）。ズレはいつでも知らせる
  const example = djTutorial.pitchExample;
  const sync = example || (m.phase === 'mix' && m.running ? view.sync : null);
  const off = !!sync && !!(example || shown.correcting);
  const state = !sync ? 'idle' : off ? 'off' : m.fader?.touched ? 'lock' : 'idle';
  const label = off ? `${deckOf(sync.deck)}のズレ　${Math.abs(sync.error).toFixed(2)}拍${sync.error > 0 ? '早い' : '遅い'}`
    : state === 'lock' ? '拍 OK' : '拍';
  setAttr($('beat'), 'data-state', state);
  setAttr($('beat'), 'aria-label', label);
  put('beat-label', label);
  // Match the green target to the actual snap threshold, including custom meter zoom.
  const x = sync ? Math.max(-1, Math.min(1, sync.error / FEEL.jog.meterSpan)) : 0;
  const target = off ? SNAP_BAND : m.set.syncBand;
  setVar($('beat'), '--target', Math.min(48, 48 * target / FEEL.jog.meterSpan) + '%');
  setVar($('beat'), '--offset', (48 * x).toFixed(2) + '%');
  setVar($('beat-dot'), '--x', x.toFixed(3));
  const jog = off ? `${sync.deck ? 'b' : 'a'}-${sync.error > 0 ? 'ccw' : 'cw'}` : '';
  const live = !!sync && !example;
  if (jog !== shown.jog || live !== shown.nudgeLive || example !== shown.pitchExample) {
    shown.jog = jog;
    shown.nudgeLive = live;
    shown.pitchExample = example;
    $('nudge-back').disabled = $('nudge-fwd').disabled = !live;
    $('nudge-back').classList.toggle('go', off && sync.error > 0); $('nudge-fwd').classList.toggle('go', off && sync.error < 0); // 直す向きのボタンが光る
    for (const [id, key] of ['a', 'b'].entries()) { const mine = off && sync.deck === id, arrows = $('jog-arrows-' + key); arrows.hidden = !mine; arrows.classList.toggle('ccw', mine && sync.error > 0); $('platter-' + key).classList.toggle('off', mine); }
  }
}
// 一時停止中に触っていた皿の移動量は、復帰後の判定に持ち越さない。
watchGameVisibility(() => {
  updateMusic();
  if (!isInterrupted()) return;
  for (const jog of jogs) {
    jog.end();
    jog.pending = 0;
  }
  pause();
});
window.addEventListener('pageshow', updateMusic);
window.addEventListener('pagehide', event => { music.stop(); if (event.persisted) { pause(); return; } disposed = true; cancelAnimationFrame(frame); audio.dispose().catch(() => {}); });

// ── 曲の流れ（上 A・下 B の実波形）。金の線が「いま」、金の旗が次の入り ──────────────────
/** The waveform as BINS bars per beat (the loudest moment in each), worked out once per track. Each frame only places the bars at their
 *  (fractional) x, so the shape scrolls smoothly instead of being re-sampled and shimmering every frame (DJS33). */
const BINS = 16;
function binsOf(t) {
  if (t.bins) return t.bins;
  const n = t.beats * BINS, out = new Float32Array(n), per = 60 / t.nativeBpm / BINS, k = t.peaks.length / t.duration;
  for (let i = 0; i < n; i++) {
    const a = Math.floor((t.firstBeat + i * per) * k), b = Math.max(a + 1, Math.floor((t.firstBeat + (i + 1) * per) * k));
    let v = 0; for (let j = Math.max(0, a); j < b && j < t.peaks.length; j++) if (t.peaks[j] > v) v = t.peaks[j];
    out[i] = v;
  }
  return (t.bins = out);
}
function wave(canvas, id, grid, correcting) {
  if (canvas.width !== geo.laneW) canvas.width = geo.laneW; // 2 canvas px per CSS px both ways, so the bar numbers and the flag keep their shape
  if (canvas.height !== geo.laneH) canvas.height = geo.laneH;
  const standby = audio.mix.phase === 'idle';
  const sizeKey = standby ? canvas.width + 'x' + canvas.height : null;
  if (standby && shown[canvas.id] === sizeKey) return;
  shown[canvas.id] = sizeKey;
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, x0 = Math.round(w * .3), scale = w / 7;
  c.clearRect(0, 0, w, h); c.fillStyle = '#0a0714cc'; c.fillRect(0, 0, w, h);
  const m = audio.mix, cue = m.cue, d = m.decks[id], t = d.track && audio.tracks[id];
  if (!d.track) return; // An empty deck has no beat lines, even during the scratch bonus.
  if (standby) {
    // Show the whole record from the first frame, before Web Audio is unlocked.
    const bins = OVERVIEWS[d.track], step = w / bins.length;
    c.fillStyle = id ? '#54d4f1' : '#c283ff';
    for (let i = 0; i < bins.length; i++) {
      const size = Math.max(2, parseInt(bins[i], 16) * h / 17);
      c.fillRect(i * step, (h - size) / 2, step * .77, size);
    }
    return;
  }
  const { position, origin, bpm } = grid.lanes[id];
  const ppb = scale * 60 / bpm, xOf = beat => x0 + (beat - position) * ppb;
  const flag = x0 + grid.left * (scale * 60 / grid.bpm);
  if (cue) {
    const xs = Math.max(0, flag), xe = Math.min(w, flag + PHRASE * scale * 60 / grid.bpm);
    if (xe > xs) { c.fillStyle = m.phase === 'mix' ? '#ffc85724' : '#ffc85712'; c.fillRect(xs, 0, xe - xs, h); }
  }
  const from = position - x0 / ppb, to = position + (w - x0) / ppb;
  if (t) {
    const bins = binsOf(t), bw = Math.max(1, ppb / BINS * .76);
    c.fillStyle = id ? '#7fe3ff' : '#c39bff'; c.globalAlpha = d.playing ? .88 : .7;
    // Slice the recording on its own firstBeat. Its leading edge and beat ticks
    // use exactly the same projection, including an early reservation or pause.
    for (let i = Math.max(0, Math.floor(from * BINS)); i <= to * BINS; i++) {
      const size = Math.max(2, Math.sqrt(bins[i % bins.length]) * (h - 12));
      c.fillRect(xOf(i / BINS), (h - size) / 2, bw, size);
    }
    c.globalAlpha = 1;
  }
  // Loud peaks can be on the offbeat. Keep the beat marks in front of the
  // recording. On a slip only the affected lane's ticks turn red and move.
  const slipped = correcting && cue.to === id;
  c.font = '700 ' + Math.round(w * .029) + 'px sans-serif'; c.textBaseline = 'top';
  for (let n = Math.floor(from); n <= to; n++) {
    const x = Math.round(xOf(n)), index = mod(n - origin, PHRASE);
    if (index % 4) {
      const tick = Math.round(h * .17);
      c.fillStyle = slipped ? '#ff788e' : '#ffffffbd';
      c.fillRect(x - 1, 0, 2, tick); c.fillRect(x - 1, h - tick, 2, tick);
      continue;
    }
    const bar = index / 4 + 1;
    c.fillStyle = '#0c091b99'; c.fillRect(x - 3, 0, 6, h);
    c.fillStyle = slipped ? '#ff748d' : index ? '#e7ebffcb' : '#ffffff';
    c.fillRect(x - 1, 0, 2, h); c.fillRect(x - 4, 0, 8, 5);
    c.fillStyle = '#100c20cf'; c.fillRect(x + 2, 0, w * .027, h * .45);
    c.fillStyle = slipped ? '#ff98ae' : '#fff'; c.fillText(String(bar), x + 5, 2);
  }
  if (cue && flag >= -40 && flag < w + 40) {
    const x = Math.round(flag);
    const pulse = grid.left <= 4 && grid.left > 0 && !reduced.matches ? 1 - mod(grid.beat, 1) : .4;
    const glow = c.createLinearGradient(x - 32, 0, x, 0);
    glow.addColorStop(0, 'transparent'); glow.addColorStop(1, 'rgba(255,200,87,' + (.18 + pulse * .4) + ')');
    c.fillStyle = glow; c.fillRect(x - 32, 0, 32, h);
    c.fillStyle = '#ffc857'; c.fillRect(x - 3, 0, 4, h);
    // The flag points INTO the first sample. Nothing covers the incoming wave.
    if (cue.to === id) {
      c.beginPath(); c.moveTo(x - 16, h * .25); c.lineTo(x, h / 2); c.lineTo(x - 16, h * .75); c.fill();
    }
  }
  c.fillStyle = '#ffc857'; c.fillRect(x0 - 1, 0, 3, h); // いま
  c.beginPath(); c.moveTo(x0 - 9, 0); c.lineTo(x0 + 10, 0); c.lineTo(x0 + .5, 12); c.closePath(); c.fill();
}
// ── フロアの絵の上に重ねる光・音符（#crowd）。絵そのもの（シルエットの客）は CSS（.floor-art）が気分で切り替える ──────
// DJS32: 客が絵の側でシルエットになったので、コードで描いていた手前の手のシルエットはやめた。
// The guests are one painted band cut into 7 soft-edged vertical strips over a base copy: each strip bounces a little out of step with its
// neighbours, so the room moves like people and not like one sheet. How much depends on the mood: still when cold, a slow sway while they
// watch, a bounce on every beat once they dance, a jump at the peak.
function buildBand() {
  const band = $('band'), size = 100 / STRIPS + STRIP_OVERLAP * 2;
  strips = Array.from({ length: STRIPS }, (_, k) => {
    const left = k * 100 / STRIPS - STRIP_OVERLAP, el = document.createElement('i'), inner = document.createElement('b');
    el.className = 'strip'; el.style.left = `${left}%`; el.style.width = `${size}%`;
    inner.style.width = `${100 / size * 100}%`; inner.style.left = `${-left / size * 100}%`; el.append(inner); band.append(el);
    return { el, phase: [.0, .11, -.06, .15, -.1, .07, -.03][k], gain: [1, .8, 1.15, .9, 1.1, .85, 1.05][k], y: null, x: null };
  });
  strips.push({ el: band.querySelector('.base'), phase: 0, gain: .55, y: null, x: null });
}
function moveCrowd(beat, mood, still, held) {
  // amp: how high they bounce (px); every: bounce on every beat (1) or every second beat (2); sway: sideways drift (px)
  let [amp, every, sway] = still ? [0, 1, 0] : [[0, 1, 0], [0, 1, 0], [2.5, 2, 2], [8, 1, 3], [15, 1, 4]][mood];
  // DJF01: after a hit lands the room jumps higher for a moment (even a cold room answers a great entry); while the picture is held they crouch
  const lift = still || fx.burst <= 1 ? 0 : Math.max(0, 1 - (beat - fx.burstBeat) / Math.max(.25, FEEL.burst.beats));
  if (lift > 0) { amp = Math.max(amp, 5) * (1 + (fx.burst - 1) * lift); every = 1; } else if (fx.burst > 1 && !held) fx.burst = 1;
  for (const [k, strip] of strips.entries()) {
    const t = beat / every + strip.phase, y = held && !still ? Math.round(3 * strip.gain * 2) / 2 : amp ? -Math.round(Math.abs(Math.sin(t * Math.PI)) ** .7 * amp * strip.gain * 2) / 2 : 0;
    const x = sway ? Math.round(Math.sin((beat / 8 + k * .13) * Math.PI * 2) * sway * 2) / 2 : 0;
    if (y !== strip.y || x !== strip.x) { strip.y = y; strip.x = x; strip.el.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; }
  }
}
/** The whole floor jolts once. The type says what happened (FEEL.shake): drop = an entry lands, sway = the fader locked in, big = an S transition / the set, stumble = a miss. */
function shake(type = 'drop') { fx.shakes++; fx.lastShake = type; if (reduced.matches) return; const art = $('floor-art'); art.classList.remove(...SHAKES); void art.offsetWidth; art.classList.add(`shake-${type}`); }
/** 決まった瞬間の手応え（DJF01）: フロアの絵だけを一瞬止めて暗く落とし、明けた瞬間に揺れ・閃光・客の跳ね・音符。曲は止めない（拍が狂う）。 */
function impact(kind, beat) {
  if (fx.pending) release(fx.pending, beat);
  const ms = reduced.matches ? 0 : FEEL.hold[kind] || 0;
  if (ms <= 0) { release(kind, beat); return; }
  fx.pending = kind; fx.holdUntil = performance.now() + ms; fx.holdBeat = beat; fx.holds++;
  const art = $('floor-art'); art.style.setProperty('--hold-dim', String(FEEL.holdDim)); art.classList.add('hold');
}
function release(kind, beat) {
  fx.pending = null; $('floor-art').classList.remove('hold');
  const group = kind.startsWith('combo') ? 'combo' : kind, type = FEEL.shake[kind];
  if (type) shake(type);
  if (kind === 'PERFECT' || kind === 'GOOD') dropText('big', 'DROP!');
  const rank = audio.mix.result?.rank;
  if (kind === 'PERFECT' || kind === 'combo24' || kind === 'A') audio.cheer(.56);
  if (kind === 'S' || kind === 'scratch' || (kind === 'finish' && ['S', 'A'].includes(rank))) audio.cheer(1);
  if (reduced.matches) return;
  celebrate(kind, rank);
  flash = Math.max(flash, FEEL.flash[group] || 0);
  if (FEEL.burst[group] > 1) { fx.burst = FEEL.burst[group]; fx.burstBeat = beat; }
  for (let i = FEEL.notes[group] || 0; i > 0; i--) note();
}
function dropText(kind, text) { const drop = $('drop'); drop.className = 'drop'; void drop.offsetWidth; drop.className = `drop ${kind}`; drop.textContent = text; }
/** ▶ を押したその場所に返す反応（DJF10）: ボタンから判定の色の輪が広がり、皿が一度だけ弾む。 */
function pressBurst(id, grade) {
  const key = id ? 'b' : 'a', ring = $('burst-' + key), jog = $('platter-' + key);
  ring.className = 'burst'; jog.classList.remove('kick'); void ring.offsetWidth; ring.className = `burst go ${grade.toLowerCase()}`; if (grade === 'PERFECT' || grade === 'GOOD') jog.classList.add('kick');
}
function drawFloor(beat, floor, running, held = false) {
  // Keep the light layer bounded even on high-DPI devices and skip static frames.
  const canvas = $('crowd'), W = 640, H = 384, still = reduced.matches || !running, mood = moodOf(floor);
  moveCrowd(beat, mood, still, held);
  if (still) { particles.length = 0; flash = 0; }
  const idle = still ? `${W}|${floor.toFixed(3)}` : null;
  if (idle && idle === shown.floorKey) return;
  shown.floorKey = idle;
  if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
  const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  const m = audio.mix;
  drawCelebration(c, W, H, beat, floor, still, held, m.fader?.combo || 0, flash, party.id, shown.inGuide ? m.mix : null);
  flash = flash > .02 ? flash * .86 : 0;
  // notes rising from the crowd while the fader rides the line
  if (!reduced.matches) {
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) { p.y -= p.vy; p.x += Math.sin(p.life * 6) * .6; p.life -= .014; }
    c.textAlign = 'center'; // a soft halo (a bigger faint note) instead of shadowBlur, which is slow on phones
    for (const [font, alpha] of [['900 44px sans-serif', .3], ['900 30px sans-serif', 1]]) {
      c.font = font;
      for (const p of particles) { c.globalAlpha = Math.min(1, p.life * 2) * alpha; c.fillStyle = p.color; c.fillText(p.char, p.x * W, p.y + (alpha < 1 ? 5 : 0)); }
    }
    c.globalAlpha = 1;
  }
}
const note = () => { if (particles.length < 24) particles.push({ x: .08 + Math.random() * .84, y: 302 + Math.random() * 30, vy: 1 + Math.random() * 1.2, life: 1, char: pickOne(['♪', '♫', '♪']), color: pickOne(['#ffc857', '#ff8fc4', '#aee7d5', '#c39bff']) }); };

// ── 横フェーダーの案内: 光る枠と、そこへ向かう金の矢印 ─────────────────────────────
let comboShown = -1;
/** away: the fader has left the playing deck's side while nothing is being mixed (the sound is fading out). */
function faderGuide(m, away) {
  const THUMB = geo.thumb;
  const band = $('guide'), arrows = $('fader-arrows'), fader = $('crossfader'), x0 = geo.faderLeft + THUMB / 2, track = geo.faderW - THUMB;
  const mixing = m.phase === 'mix' && view.guide != null && m.fader;
  band.hidden = !mixing;
  let hint = '', target = null, ok = false;
  shown.inGuide = false;
  if (mixing) {
    const g = m.cue.to === 1 ? view.guide : 1 - view.guide, side = followHint(m, view.guide);
    setStyle(band, 'transform', `translateX(${(x0 + (g - m.set.band) * track).toFixed(1)}px)`); setStyle(band, 'width', `${Math.round(m.set.band * 2 * track)}px`); // moved with transform: no layout
    shown.inGuide = !!m.fader.touched && Math.abs(toward(m) - view.guide) <= m.set.band;
    band.classList.toggle('in', shown.inGuide);
    if (view.follow) {
      band.classList.remove('hit', 'miss'); void band.offsetWidth; band.classList.add(view.follow.hit ? 'hit' : 'miss');
      if (view.follow.hit && view.follow.combo >= 4) { note(); if (view.follow.combo >= 16) note(); }
      if (view.follow.hit && view.follow.combo >= 8) { // DJF04: every 8 beats in a row is a bigger moment than the last (sway → drop → the whole room)
        if (view.follow.combo % 8 === 0) { const c = Math.min(32, view.follow.combo); impact(`combo${c}`, beatAt(m.decks[m.master], audio.now)); buzz(FEEL.buzz.combo); sfx.play('combo', { combo: c }); }
        else flash = Math.max(flash, FEEL.flash.combo);
      }
    }
    const on = m.cue.to === 1 ? '右' : '左', back = m.cue.to === 1 ? '左' : '右', done = toward(m) >= .9 && view.guide >= .9;
    // フェーダーに触るまでは褒めない（DJR02）: 枠を追いかけ始めるよう、向きだけ示す
    if (!m.fader.touched) { hint = m.cue.to === 1 ? `枠に合わせて${on}へ動かそう →` : `← 枠に合わせて${on}へ動かそう`; target = Math.max(g, m.cue.to === 1 ? .12 : .88); }
    else if (side === 0 || done) { hint = done ? 'そのまま！' : 'いい感じ そのまま'; ok = true; }
    else if (side > 0) { hint = m.cue.to === 1 ? `もっと${on}へ →` : `← もっと${on}へ`; target = g; }
    else { hint = m.cue.to === 1 ? `← 行きすぎ 少し${back}へ` : `行きすぎ 少し${back}へ →`; target = g; }
  } else if (away) { target = m.master === 0 ? 0 : 1; hint = m.master === 0 ? '← 左へ戻す' : '右へ戻す →'; }
  if (mixing && shown.correcting) { target = null; ok = false; hint = '拍を直したら枠を追おう'; }
  arrows.hidden = target == null;
  if (target != null) { // chevrons run from the cap's leading edge toward the target: 1〜3 of them, as many as fit
    const right = target > m.mix, cap = x0 + m.mix * track, step = geo.stageW * .04;
    const n = Math.max(1, Math.min(3, Math.ceil(Math.abs(target - m.mix) * track / step))), width = n * step;
    setStyle(arrows, 'transform', `translateX(${(right ? cap + THUMB / 2 - 6 : cap - THUMB / 2 + 6 - width).toFixed(1)}px)`); setStyle(arrows, 'width', `${width}px`);
    arrows.classList.toggle('left', !right); [...arrows.children].forEach((el, i) => { el.hidden = i >= n; });
  }
  const label = $('fader-hint'); if (label.textContent !== hint) label.textContent = hint; label.classList.toggle('ok', ok);
  $('xfade').classList.toggle('go', !!mixing || away);
  label.classList.toggle('sr', ok || away || (mixing && (!m.fader.touched || shown.correcting)));
  // DJF04: the counter pops on every beat that lands, grows at 8 / 16 / 24, and a broken run of 4 or more falls away instead of just vanishing
  const counter = $('combo'), perf = performance.now();
  if (fx.brokenUntil && perf > fx.brokenUntil) { fx.brokenUntil = 0; counter.classList.remove('broken'); if (comboShown <= 1) counter.textContent = ''; }
  if (!mixing) { if (comboShown !== -1) { if (!fx.brokenUntil) counter.textContent = ''; comboShown = -1; } }
  else if (m.fader.combo !== comboShown) {
    const before = comboShown; comboShown = m.fader.combo;
    if (comboShown > 1) {
      const tier = Math.min(3, Math.floor(comboShown / 8)); fx.brokenUntil = 0;
      counter.textContent = `COMBO ${comboShown}`; counter.dataset.tier = String(tier);
      counter.style.setProperty('--run', ((comboShown - 1) % 8 + 1) * 12.5 + '%');
      counter.classList.remove('broken', 'pop'); void counter.offsetWidth; counter.classList.add('pop');
    } else if (before >= 4) { counter.textContent = `COMBO ${before}`; counter.classList.remove('pop'); counter.classList.add('broken'); fx.brokenUntil = perf + 520; }
    else if (!fx.brokenUntil) counter.textContent = '';
    counter.classList.toggle('hot', comboShown >= 8);
  }
  return hint;
}
function toast(html, ms = 2600) { $('toast').innerHTML = html; toastUntil = performance.now() + ms; }
const RANK_LABEL = { S: 'かんぺきなつなぎ！', A: 'いいつなぎ！', B: 'まずまずのつなぎ', C: 'つなぎが荒れた…' };
function showTransition(t, heat) {
  // DJF05: the moment the track changes over. The medal is stamped on, the room answers by rank (the last one is answered by the set's own finish)
  impact(t.rank, beatAt(audio.mix.decks[audio.mix.master], audio.now)); buzz(FEEL.buzz[t.rank]); sfx.play('transition', { rank: t.rank });
  toast(`<span class="medal stamp r-${t.rank}">${t.rank}</span><span><span class="toast-label sr">${RANK_LABEL[t.rank]}</span><span class="toast-parts sr">ビート <b>${t.parts[0]}</b>・入り <b>${t.parts[1]}</b>・フェーダー <b>${t.parts[2]}</b><span class="best">（最大 ${t.combo} コンボ）</span></span></span>`);
  say(t.rank, { big: t.rank === 'S' });
  if (Math.round(heat * 100)) bump(heat, RANK_LABEL[t.rank].replace(/[！…]/g, ''));
}
// Technique and crowd heat use different timing bands. Explain the biggest
// source of lost heat before giving unrelated selection or rank advice.
function floorAdvice(r, { beat, fader, quiet }) {
  if (r.floor >= floorPercent(START_FLOOR)) return null;
  if (quiet > Math.max(beat, fader)) return {
    reason: '次の曲を待つ間に音が小さくなり 熱が下がった',
    tip: '横フェーダーは再生中の曲の側に置こう',
  };
  if (beat >= fader && beat > 0) return {
    reason: (r.transitions.every(t => t.grade === 'PERFECT') ? '入りは満点 ' : '') + '2曲の拍がズレて熱が下がった',
    tip: '「戻す」「進める」の光った方を長押し<br>金の点を中央に合わせよう',
  };
  if (fader > 0) return {
    reason: '横フェーダーが枠を外れて熱が下がった',
    tip: '光る枠を追って つまみを端まで動かそう',
  };
  return null;
}
/** One line on what to work on next: the weakest of the three parts across the set. */
function advice(r) {
  if (!r.inKey) return `キーが合わないつなぎが${r.keyMisses}回で−${4*r.keyMisses}点 曲順を変えてみよう`;
  if (r.selection < 23) return `次は勢い ${party.arc[audio.mix.count].join('→')} の順に選んでみよう`;
  const avg = [0, 1, 2].map(i => r.transitions.reduce((s, t) => s + t.parts[i], 0) / r.transitions.length), weak = avg.indexOf(Math.min(...avg));
  if (avg[weak] >= 85) return { S: '最高ランク！　つなぎの安定感が光った', A: 'いいセット つなぎが安定していたね', B: 'あと少し 入りとフェーダーをていねいに', C: '金色の矢印を追えば 次はもっとつながる' }[r.rank];
  if (weak === 0) return '入りがズレたら光るボタンを長押しして 金の点を中央に戻そう';
  const worst = r.transitions.reduce((a, b) => a.parts[weak] <= b.parts[weak] ? a : b);
  const track = r.transitions.indexOf(worst) + 2;
  if (weak === 1) {
    const timing = worst.errorMs < 0 ? '少し待って' : '少し早めに構えて';
    return `${track}曲目は${timing} カウントが 0 になる瞬間に ▶ を押そう`;
  }
  if (worst.trace.slice(0, 4).every(beat => beat === 'idle')) {
    return `${track}曲目は ▶ の直後から横フェーダーを少しずつ動かそう`;
  }
  const first = worst.trace.indexOf('miss');
  if (first < 0) return '最後は横フェーダーを端まで動かし切ろう';
  return `${track}曲目の${Math.floor(first / 4) + 1}小節目で枠を外れたよ 横フェーダーを光る枠の中にキープしよう`;
}
const NEXT_RANK = { C: 'B', B: 'A', A: 'S' };
/** DJF07: what to aim for next: the points to the next rank, and how far the player's own best is. */
function goalLine(r, previous) {
  const next = NEXT_RANK[r.rank], rank = next ? `次のランク ${next} まで あと <b>${RANK_LINES[next] - r.total}</b>点` : '最高ランク S に届いた！';
  const mine = previous == null ? '' : r.total > previous ? `自己ベスト更新！（これまで ${previous}点）` : r.total === previous ? `自己ベストに並んだ（${previous}点）` : `自己ベスト ${previous}点 まで あと <b>${previous - r.total}</b>点`;
  return mine ? `${rank}<i>・</i>${mine}` : rank;
}
/** DJF06: the last track is on. The record is fixed right now (leaving during the afterglow keeps it); the result card waits while the room cheers. */
function finishSet(r) {
  const previous = best, perf = performance.now(); if (best == null || r.total > best) best = r.total;
  tell({ type: 'dj-result', set: setIndex + 1, rank: r.rank, total: r.total, floor: r.floor });
  fx.result = { r, previous, at: perf, until: perf + Math.max(0, reduced.matches ? FEEL.afterglow.reducedMs : FEEL.afterglow.ms), shown: false };
  impact('finish', beatAt(audio.mix.decks[audio.mix.master], audio.now)); buzz(FEEL.buzz.finish); sfx.play('finish', { rank: r.rank });
  $('heat-delta').classList.remove('show');
  $('voices').replaceChildren(); dropText('finish', 'SET COMPLETE!'); // the banner has the floor to itself (the cheer is the sound)
}
function faderStrip(t) {
  const hits = t.trace.filter(beat => beat === 'hit').length;
  const label = hits === PHRASE ? 'FULL COMBO' : `${hits}/${PHRASE}拍`;
  const beats = t.trace.map(beat => `<i class="${beat}"></i>`).join('');
  return `<div class="fader-strip${hits === PHRASE ? ' full' : ''}" role="img" aria-label="フェーダー成功 ${hits}拍、全${PHRASE}拍">
    <b>${label}</b><div>${beats}</div></div>`;
}
function entryTiming(t) {
  const ms = Math.round(Math.abs(t.errorMs));
  return ms ? `${ms}ms${t.errorMs < 0 ? '早い' : '遅い'}` : 'ぴったり';
}
// The club owns unlocks. Never infer a new one from score or rank alone.
if (embedded) window.addEventListener('message', event => {
  if (event.source !== window.parent || event.origin !== location.origin || !fx.result) return;
  if (event.data?.type !== 'dj-unlocked' || event.data.set !== setIndex + 2 || !SETS[setIndex + 1]) return;
  fx.result.unlocked = `SET ${event.data.set}　${SETS[setIndex + 1].party.name} 解放`;
  if (fx.result.shown) put('record-highlight', fx.result.unlocked);
});
function showResult() {
  const state = fx.result, r = state.r; state.shown = true; $('drop').className = 'drop'; $('drop').textContent = '';
  const rows = r.transitions.map(t => {
    const pick = t.pick === 'floor' ? 'リクエスト' : t.pick === 'challenge' ? (t.grade === 'PERFECT' ? '挑戦成功' : '挑戦') : '';
    return `<li><img alt="" src="${artUrl(t.to)}"><div>
      <strong>${TRACKS[t.from].title} → ${TRACKS[t.to].title}</strong>
      <span class="result-parts">ビート <b>${t.parts[0]}</b>　入り <b>${t.parts[1]}</b>　フェーダー <b>${t.parts[2]}</b></span>
      <span class="result-notes">入り ${t.grade} · ${entryTiming(t)} · ${t.combo} COMBO</span>
      ${faderStrip(t)}
    </div><div class="mix-rank"><b class="rank r-${t.rank}">${t.rank}</b><small>${pick}</small></div></li>`;
  }).join('');
  const mood = MOODS[moodOf(r.floor / 100)];
  const feedback = floorAdvice(r, audio.mix.cooling);
  const heatPoints = r.bonus === 0 ? '±0' : r.bonus > 0 ? '+' + r.bonus : String(r.bonus);
  const capped = r.base + r.bonus + r.scratchBonus + r.challengeBonus + r.fxBonus > 100;
  const next = NEXT_RANK[r.rank];
  const highlight = state.previous != null && r.total > state.previous ? '自己ベスト更新！'
    : next ? `${next} まであと ${RANK_LINES[next] - r.total}点` : '最高ランク！';
  $('score-result').innerHTML = `<div class="result-card" id="result-card">
    <div class="result-head">
      <div class="result-record">
        <img src="${flyerUrl(party)}" alt="${party.name}">
        <div class="vinyl"><span class="medal wait r-${r.rank}" id="result-medal">${r.rank}</span></div>
      </div>
      <div class="result-total"><b id="result-num">0</b>点${capped ? '<small>上限100点</small>' : ''}</div>
      <strong class="record-highlight" id="record-highlight">${state.unlocked || highlight}</strong>
    </div>
    <div id="result-info" role="region" tabindex="0" aria-label="プレイ詳細" hidden>
      <div class="result-mood">フロアの熱 ${floorPercent(START_FLOOR)} → ${r.floor}　${mood}</div>
      <div class="result-goal" id="result-goal">${goalLine(r, state.previous)}</div>
      <div class="result-breakdown">操作 ${r.tech}/${audio.mix.set.techMax}　選曲 ${r.selection}/30　FX +${r.fxBonus}　熱 ${heatPoints}点</div>
      <div class="result-extras">${r.scratchBonus ? `<span class="scratch-earned">スクラッチ +${r.scratchBonus}点</span>` : ''}${r.challengeBonus ? `<span class="challenge-earned">挑戦 +${r.challengeBonus}点</span>` : ''}</div>
      <ol class="result-mixes" aria-label="つなぎの評価">${rows}</ol>
      <div class="result-breakdown">操作はビート20%・入り35%・フェーダー45%で採点し 平均を${audio.mix.set.techMax}点満点に換算</div>
      <p class="advice">${feedback ? `<strong>${feedback.reason}</strong>${feedback.tip}` : advice(r)}</p>
    </div>
    <button id="result-more" type="button" aria-expanded="false" aria-controls="result-info">プレイ詳細</button>
    <div class="result-actions">
      <button id="result-title" type="button">DJトップへ</button>
      <button id="again" type="button">もう一度</button>
      ${embedded ? '<button id="leave" type="button">店へ戻る</button>' : ''}
    </div>
  </div>`;
  const more = $('result-more'), info = $('result-info');
  more.addEventListener('click', () => {
    if (fx.count) settleResult();
    info.hidden = !info.hidden;
    more.setAttribute('aria-expanded', String(!info.hidden));
    more.textContent = info.hidden ? 'プレイ詳細' : '閉じる';
    if (!info.hidden) info.scrollTop = 0;
  });
  $('result-title').addEventListener('click', () => $('restart').click());
  // DJF08: 「もう一度」 puts the first track straight back on (no how-to board, no extra ▶)
  $('again').addEventListener('click', () => { resetSet(); startDeck(0); });
  $('leave')?.addEventListener('click', () => $('exit').click());
  // the total counts up, then the rank is stamped on; the buttons work from the start (a tap anywhere else settles it at once)
  if (reduced.matches || !(FEEL.afterglow.countUp > 0)) settleResult(); else fx.count = { at: performance.now(), total: r.total, value: 0 };
}
function settleResult() {
  const state = fx.result; fx.count = null; if (!state?.shown || !$('result-card')) return;
  $('result-num').textContent = String(state.r.total); $('result-medal').classList.replace('wait', 'stamp'); $('result-card').classList.add('settled');
  sfx.play('stamp'); buzz(FEEL.buzz.GOOD);
}
function countUp(perf) {
  const c = fx.count; if (!c) return;
  const t = (perf - c.at) / FEEL.afterglow.countUp;
  if (!(t < 1)) { settleResult(); return; }
  const value = Math.round(c.total * (1 - (1 - Math.max(0, t)) ** 3)); if (value !== c.value) { c.value = value; $('result-num').textContent = String(value); }
}
// The afterglow and the count-up never hold the player: a tap / click, Enter, Space or Esc moves on (not in the first 0.3 s, so the hand still on the fader does not skip it).
function skipAhead(event) {
  if (djTutorial.showing) return;
  const state = fx.result; if (!state) return;
  if (!state.shown) { if (performance.now() - state.at > 300) state.until = 0; }
  else if (fx.count && !event.target?.closest?.('button')) fx.count.at = -1e9;
}
addEventListener('pointerdown', skipAhead);
addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') skipAhead(event); });
/** DJF02: the count-in. A small click on each of the last beats before the entry, scheduled on the audio clock (the last one a little higher). */
function countTicks(m, now, head) {
  const c = m.cue, n = Math.min(4, Math.floor(FEEL.countTicks) || 0);
  if (!n || !c || !m.running || m.phase !== 'cue' || c.pressed) return;
  const from = m.decks[c.from];
  for (let k = n; k >= 1; k--) {
    const at = from.at + (head - k - from.beat) * 60 / from.bpm, key = `${m.transitions.length}:${head}:${k}`;
    if (at - now < .1 && at - now > -.03 && !fx.ticks.has(key)) { fx.ticks.add(key); if (sfx.play('tick', { at, last: k === 1 })) fx.tickCount++; }
  }
}
/** 現在の工程、短い合図、読み上げの補足、金の矢印の行き先。 */
function navi(m, grid, away) {
  const cue = m.cue, out = { step: 0, main: '', sub: '', warn: false, points: [], count: '', untilHead: null };
  if (m.phase === 'done') return { ...out, step: 5, main: 'セット終了！ おつかれさま', sub: '最後の曲が流れている' };
  if (!m.running) {
    if (m.phase === 'idle') return { ...out, step: 1, main: '左の ▶ を押してスタート', sub: `${party.name}　${party.genres.join(' / ')}`, points: ['play-a'] };
    const live = m.resumeDecks.length ? m.resumeDecks : [m.master];
    return { ...out, step: m.phase === 'mix' ? 3 : m.phase === 'select' ? 4 : 2, main: `一時停止中 ${sideOf(live[0])}の ▶ で続きから`, sub: '止まったところから 流れていた曲がそのまま戻る', points: [`play-${live[0] ? 'b' : 'a'}`] };
  }
  if (m.scratch) {
    const { deck, points } = m.scratch;
    return { ...out, step: 3, points: [`jog-${deck ? 'b' : 'a'}`],
      main: points === SCRATCH_MAX ? 'スクラッチ大成功！　＋３点' : `スクラッチ！ ${sideOf(deck)}の皿を前後にこすろう`,
      sub: points === SCRATCH_MAX ? 'もっとこすっても 次の曲に進んでもOK' : '折り返すたびに＋１点 見送っても減点なし' };
  }
  if (away) return { ...out, step: m.phase === 'select' ? 4 : 2, warn: true, main: `音が消える！ 横フェーダーを${sideOf(m.master)}へ戻そう`, sub: `次の曲を入れるまで フェーダーは${sideOf(m.master)}（${deckOf(m.master)}）に置いておく`, points: ['fader'] };
  if (m.phase === 'select') return { ...out, step: 4, main: '次の曲を選ぼう', sub: 'カードで試聴 下のボタンで決定', points: ['pick'] };
  if (m.phase === 'mix') {
    const to = cue.to, bar = Math.min(8, Math.floor(view.progress * 8) + 1);
    if (shown.correcting) {
      const ahead = view.sync.error > 0;
      return { ...out, step: 3, warn: true, main: `ズレを直せ！ 「${ahead ? '戻す' : '進める'}」で点を中央へ`,
        sub: view.sync.off && m.fader.checks - m.fader.inTime >= 4 ? '拍がズレたままだと フロアの熱が下がるよ' :
          `${sideOf(to)}の皿を${ahead ? '左回り' : '右回り'}に回しても直せるよ`, points: [ahead ? 'nudge-back' : 'nudge-fwd', `jog-${to ? 'b' : 'a'}`] };
    }
    // #2456 §4-2: the grace is over but the incoming track still cannot be heard. The outgoing one keeps playing until the fader is half way.
    if (view.stuck) return { ...out, step: 3, warn: true, main: `${deckOf(to)} に移れていない！ ${sideOf(to)}へ動かそう`, sub: '真ん中を越えれば乗り換わる 曲は止まらない', points: ['fader'] };
    if (view.progress >= 1) return { ...out, step: 3, main: `最後まで${sideOf(to)}へ動かしきろう`, sub: `フェーダーが${sideOf(to)}の端に着くと ${deckOf(to)} に乗り換わる`, points: ['fader'] };
    return { ...out, step: 3, main: `横フェーダーを${sideOf(to)}へ 枠を追おう`, sub: `MIX  ${bar} / 8 小節　${deckOf(cue.from)} → ${deckOf(to)}　拍に合わせてゆっくり`, points: ['fader'] };
  }
  // cue: waiting for the phrase head, then ▶ on the incoming deck
  const to = cue.to, key = to ? 'b' : 'a', late = grid.beat - cue.start;
  const challenge = m.pendingPick === 'challenge';
  const untilHead = grid.left, bars = Math.ceil(untilHead / 4), count = untilHead <= 4 && untilHead > 0 ? String(Math.ceil(untilHead)) : '';
  // 「いま！」 while a press is still taken (the OK band, 4 beats + headphones, #2456 §4); after that the navi sends the player to the next head
  if (untilHead <= 0) return { ...out, step: 2, untilHead: 0, count: '0', main: `いま！ ${sideOf(to)}の ▶`, sub: '拍を聴いて押そう ズレたら皿で直せる', points: [`play-${key}`] };
  if (untilHead <= 4) return { ...out, step: 2, untilHead, count, main: `カウント 0 で ${sideOf(to)}の ▶ ！`, sub: challenge ? `★ ０に合わせて PERFECT なら＋${PERFECT_BONUS}点` : '金の旗と線が重なる瞬間に押そう', points: [`play-${key}`] };
  if (fx.refused && performance.now() < fx.refused.until) return { ...out, step: 2, untilHead, warn: true, main: fx.refused.early ? `まだ早い！ カウントが出たら${sideOf(to)}の ▶` : '遅かった！ 次のカウントで ▶', sub: `あと ${bars} 小節 カウントの 0 を狙おう`, points: [] };
  if (late > 0) return { ...out, step: 2, untilHead, main: `入りを逃した あと ${bars} 小節`, sub: `あと ${bars} 小節 カウントが出たら 0 で${sideOf(to)}の ▶`, points: [] };
  return { ...out, step: 2, untilHead, main: `次は${sideOf(to)}の ▶　あと ${bars} 小節`, sub: `入りまで あと ${bars} 小節 金の旗が金の線に重なる瞬間が入り`, points: [] };
}
// Give a single instruction. A correction wins over any optional flourish, and
// the entry countdown always has the floor to itself.
function praise(label, text) {
  shown.praise = { kind: 'ok', label, text, cue: audio.mix.cue, until: audio.now + 1 };
}
function actionCue(m, grid, now, n) {
  if (!m.running || retryDeck !== null) return null;
  // Keep the OFF signal visible for its whole scoring window.
  const pad = padCue(m, grid, shown.latch, now);
  if (n.count && pad?.kind !== 'release') return null;
  if (shown.correcting) {
    const ahead = view.sync.error > 0;
    return { kind: ahead ? 'back' : 'forward', label: sideOf(view.sync.deck) + 'の曲が' + (ahead ? '早い！' : '遅い！'),
      text: '「' + (ahead ? '戻す' : '進める') + '」を長押し！' };
  }
  if (m.scratch && m.scratch.points < SCRATCH_MAX) {
    const { deck, points } = m.scratch;
    return { kind: 'scratch', label: 'SCRATCH', text: points ? 'もう一度 逆へ！' : sideOf(deck) + 'の皿をこすれ！' };
  }
  if (!m.cue || n.warn) return null;
  if (shown.praise?.cue === m.cue && now < shown.praise.until) return shown.praise;
  if (audio.muted || !audio.volume) return null;
  if (!pad) return null;
  const name = pad.pad === 'echo' ? 'ECHO　エコー' : 'FLANGER　フランジャー';
  if (pad.kind === 'ready') return { ...pad, label: name, text: '光ったらタップ' };
  if (pad.kind === 'press') return { ...pad, label: name, text: 'タップでON！' };
  if (pad.kind === 'release') {
    // GOOD is already accepted. Let the visible 0 target the PERFECT band.
    const left = Math.round(grid.beat / 4) * 4 - grid.beat;
    if (left > FX_PERFECT) return { ...pad, kind:'hold', label:name, text:'０で再タップ！', beats:1, progress:1 - left / 4 };
    return { ...pad, label: name, text: '今 再タップ！' };
  }
  return { ...pad, label: name, text: '０で再タップ！' };
}
function showAction(action, n) {
  const kind = action?.kind ?? '';
  if (shown.action !== kind) {
    shown.action = kind;
    if (kind === 'press' || kind === 'release') buzz(kind === 'press' ? 16 : [12, 20, 12]);
    $('action').hidden = !kind;
    setAttr($('floor'), 'data-action', kind);
  }
  for (const pad of pads) {
    const selected = pad.name === action?.pad;
    pad.el.classList.toggle('ready', selected && kind === 'ready');
    pad.el.classList.toggle('go', selected && kind !== 'ready');
  }
  if (!action) return;
  put('action-beats', kind === 'release' ? '0' : action.beats <= 4 ? String(action.beats) : '');
  if (action.progress != null) setVar($('action'), '--fill', action.progress.toFixed(3));
  if ($('action-type').textContent !== action.label) {
    const title = $('action-type');
    if (action.pad) {
      const reading = document.createElement('span');
      reading.className = 'sr';
      reading.textContent = action.label.slice(action.pad.length);
      title.replaceChildren(action.pad.toUpperCase(), reading);
    } else title.textContent = action.label;
  }
  put('action-text', action.text);
  if (action.pad) {
    n.count = ''; n.untilHead = null;
    const flanger = action.pad === 'flanger';
    const where = flanger ? '左の FLANGER' : '右の ECHO';
    n.main = kind === 'ready' ? where + ' に指を構えよう' : kind === 'press' ? where + ' をタップ！'
      : kind === 'release' ? '今 同じボタンをタップ！' : '０で同じボタンをタップしよう';
    n.sub = kind === 'ready' || kind === 'press' ? (flanger ? '曲にジェット音を重ねる' : '半拍遅れで音を繰り返す') + ' 見送ってもOK'
      : '０が小節の１拍目 ここで切るとフロアが沸く';
    n.points = ['fx-' + action.pad];
  }
}
/** The incoming track is in: the room answers the entry. On PERFECT / GOOD the floor is held for a moment and then lets go with DROP!
 *  (flash, the room jumps); OK is a small pulse, EARLY / LATE a stumble. */
function land(grade, m, now) {
  if (grade !== 'PERFECT' && grade !== 'GOOD') dropText(grade === 'OK' ? 'small' : 'miss', '');
  if (m.pendingPick === 'challenge') {
    $('judge-sub').textContent = grade === 'PERFECT' ? `挑戦成功 ＋${PERFECT_BONUS}点！` : '挑戦 ＋０点';
    judgeUntil = performance.now() + 1400;
  }
  sfx.play('entry', { grade }); impact(grade, beatAt(m.decks[m.master], now));
  say(grade, { big: grade === 'PERFECT' });
}
// A single row above the waves. Once the player starts moving, each lamp
// follows the actual fader judgement. Reuse the lamps for the scratch timer.
function showPhrase(m, n) {
  const row = $('phrase');
  const mixing = m.phase === 'mix' && view.progress < 1 && (m.fader.touched || shown.correcting);
  const scratch = m.phase === 'scratch';
  const fxCue = m.phase === 'cue' && !!shown.action && !n.warn;
  const visible = m.running && retryDeck === null && (mixing || scratch || fxCue);
  if (row.hidden === visible) row.hidden = !visible;
  if (!visible) return;
  const mode = scratch ? 'scratch' : mixing ? 'mix' : 'cue';
  const trace = m.fader?.trace;
  const position = scratch ? Math.ceil(scratchRemaining(m, audio.now)) :
    mixing ? trace.length : Math.max(0, Math.ceil(m.cue.start - beatAt(m.decks[m.master], audio.now)));
  // A missed entry rolls forward; do not accumulate lamps for earlier attempts.
  const size = scratch ? SCRATCH_BEATS : mixing ? PHRASE :
    m.cue.missed ? m.grid : Math.ceil((m.cue.start - m.cue.opened) / 4) * 4;
  const key = `${mode}:${m.master}:${size}:${position}`;
  if (key === shown.phrase) return;
  shown.phrase = key;
  const strip = row.children[1];
  if (strip.childElementCount !== size) strip.innerHTML = '<i></i>'.repeat(size);
  row.dataset.mode = mode;
  row.firstElementChild.textContent = scratch ? '↔' : 'A';
  row.lastElementChild.textContent = scratch ? position : 'B';
  strip.classList.toggle('reverse', !scratch && m.master === 1);
  for (let i = 0; i < size; i++) {
    const state = mixing ? (trace[i] ?? (i === position ? 'next' : '')) :
      scratch ? (i < position ? 'lit' : '') : (i < size - position ? 'lit' : '');
    if (strip.children[i].className !== state) strip.children[i].className = state;
  }
}
function showNavi(n, m) {
  showPhrase(m, n);
  if (n.main !== message) { $('coaching').textContent = n.main; message = n.main; }
  if (n.sub !== subMessage) { $('coach-sub').textContent = n.sub; subMessage = n.sub; }
  $('coaching').classList.toggle('warn', n.warn);
  if (n.step !== shown.step) {
    $('set-gear').hidden = m.phase !== 'idle';
    for (const li of $('steps').children) {
      const active = Number(li.dataset.step) === n.step;
      li.classList.toggle('now', active);
      if (active) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    }
  }
  const points = n.points.join(' ');
  if (points !== shown.pointsKey) {
    for (const key of ['a', 'b']) {
      $('point-play-' + key).hidden = !n.points.includes(`play-${key}`);
    }
  }
  shown.step = n.step; shown.pointsKey = points; shown.points = [...n.points];
  if (n.count !== lastCount) { const el = $('count'); el.textContent = n.count; el.classList.remove('beat'); if (n.count) { void el.offsetWidth; el.classList.add('beat'); } lastCount = n.count; }
}
function render() {
  if (disposed) return;
  measure(performance.now());
  flushJogs(performance.now());
  const now = audio.now, m = audio.mix;
  view = audio.update(now);
  const grid = beatGrid(m, now);
  // A small turn can enter the tolerance band before the actual snap. Keep
  // pointing until the beat is caught, without changing the scoring bands.
  const correcting = !!m.fader?.correcting && !!view.sync;
  shown.correcting = correcting;
  if (fx.pending && performance.now() >= fx.holdUntil) release(fx.pending, beatAt(m.decks[m.master], now)); // the held picture lets go
  showScratch(m.running ? m.scratch : null);
  if (view.transition) {
    if (!view.finished) showTransition(view.transition, view.transitionHeat);
    missStreak = 0; comboSaid = 0; clashSaid = false;
  }
  if (view.finished) finishSet(view.finished);
  if (fx.result && !fx.result.shown && performance.now() >= fx.result.until) showResult();
  countUp(performance.now());
  if (view.slipped) { say('slip'); sfx.play('slip'); buzz(FEEL.buzz.slip); shake('stumble'); }
  if (view.rolled) say('skip'); // the entry line went by without a ▶: the next one is 4 bars on
  showDecks();
  // Pausing stops the sample, but the same pair, details and selection survive.
  const picking = m.phase === 'select' && m.running && !!m.select;
  if (picking && shownSelect !== m.select) renderPick(m.select);
  if ($('pick').hidden === picking) $('pick').hidden = !picking;
  showPickHeat(m);
  const blocked = !$('pick').hidden || !!fx.result?.shown;
  if (!djTutorial.showing && blocked !== shown.blocked) {
    document.querySelector('.console').inert = blocked;
    shown.blocked = blocked;
  }
  if (!$('pick').hidden) { // 試聴: the card being listened to wears 「♪ 試聴中」 for as long as it plays
    const ear = audio.previewing?.key ?? null;
    if (ear !== shown.ear) { shown.ear = ear;
      [...$('pick-cards').children].forEach((card, i) => {
        const playing = ear === m.select.options[i];
        card.classList.toggle('listening', playing);
        card.querySelector('.pick-ear').textContent = playing ? '♪ 試聴中' : '▶';
      });
      if (!ear && pickIndex != null) put('pick-hint', '選択中　' + TRACKS[m.select.options[pickIndex]].title); }
  }
  if (m.lastPlay && m.lastPlay !== shownPlay) {
    shownPlay = m.lastPlay;
    // Entry grade and beat alignment are scored separately. While off beat,
    // keep the direction to turn visible instead of celebrating the grade.
    if (!shown.correcting) {
      const grade = shownPlay.grade;
      judgeUntil = performance.now() + 1800;
      $('judge').textContent = grade; $('judge').dataset.grade = grade; $('judge').classList.remove('pop'); void $('judge').offsetWidth; $('judge').classList.add('pop');
      $('judge-sub').textContent = '';
      pressBurst(shownPlay.id, grade); buzz(FEEL.buzz[grade]);
      bump(GRADE_FLOOR[grade], { PERFECT: 'ぴったり入った', GOOD: 'いい入り', EARLY: '入りが早かった', LATE: '入りが遅れた' }[grade] || '');
      land(grade, m, now);
    }
  }
  if (judgeUntil && performance.now() > judgeUntil) { $('judge').textContent = ''; $('judge-sub').textContent = ''; judgeUntil = 0; }
  if (toastUntil && performance.now() > toastUntil) { $('toast').innerHTML = ''; toastUntil = 0; }
  // the guests react to the fader beat by beat: a voice at 8 / 16 / 24 / 32 in a row, a complaint after four misses in a row
  if (view.follow) {
    if (view.follow.hit) {
      const c = view.follow.combo;
      if (!view.sync.off && !fx.result) {
        if (!view.transition && missStreak >= 4) say('recovery');
        else if (c % 8 === 0 && c > comboSaid && c <= 32) { comboSaid = c; say(`combo${c}`); }
      }
      missStreak = 0;
    }
    else {
      if (fx.combo >= 8) { sfx.play('broken'); buzz(FEEL.buzz.broken); } // a long run breaks: a dull thud (a short one just ends)
      if (++missStreak === 4) { say('clash'); bump(-.03, 'フェーダーが枠から外れている'); }
    }
    fx.combo = view.follow.combo;
  }
  const cue = m.cue, master = m.decks[m.master], perf = performance.now();
  // the fader left the playing deck's side although nothing is being mixed: the sound is fading out
  const away = m.running && m.phase !== 'mix' && m.phase !== 'done' && (m.master === 0 ? m.mix : 1 - m.mix) > .25;
  if (!away) { awaySince = 0; awaySaid = false; } else if (!awaySince) awaySince = perf; else if (!awaySaid && perf - awaySince > 1200) { awaySaid = true; say('quiet'); }
  // two decks audible but their beats rub (tempo not matched): the guests notice after a moment
  const rub = m.running && m.phase === 'mix' && m.decks.every(d => d.playing) && quality(m, now) < .5;
  if (!rub) clashSince = 0; else if (!clashSince) clashSince = perf; else if (!clashSaid && perf - clashSince > 1500) { clashSaid = true; say('clash'); }
  const n = navi(m, grid, away);
  showAction(actionCue(m, grid, now, n), n);
  for (const id of [0, 1]) {
    const key = id ? 'b' : 'a', d = m.decks[id], play = $('play-' + key);
    const scratching = m.running && m.scratch?.deck === id;
    const tempo = scratching ? TRACKS[m.scratch.track].bpm : d.track ? round2(d.bpm) : null;
    put('native-' + key, d.track && d.nativeBpm !== tempo ? d.nativeBpm + '→' : '');
    put('bpm-' + key, tempo == null ? '--' : String(tempo));
    const beat = mod(beatAt(d, now), PHRASE);
    put('beat-' + key, d.playing ? `再生・${Math.floor(beat / 4) + 1}小節 ${Math.floor(beat % 4) + 1}拍` : '停止中');
    setAttr(play, 'aria-pressed', String(d.playing)); play.disabled = audio.busy || !d.track || d.playing;
    setAttr(play, 'aria-label', `${key.toUpperCase()}を再生`);
    const mine = cue?.to === id && m.running && !cue.pressed && m.phase === 'cue';
    const soon = mine && n.untilHead != null && n.untilHead <= 4 && n.untilHead > 0;
    play.classList.toggle('cue-open', mine && n.untilHead === 0);
    play.classList.toggle('cue-soon', soon);
    play.classList.toggle('first', m.phase === 'idle' && id === 0);
    // approach ring: shrinks from 1.55× the button onto the button exactly on the phrase head
    setVar(play, '--ap', soon ? (1 + n.untilHead / 4 * .3).toFixed(3) : '1');
    setAttr($('deck-' + key), 'data-playing', String(d.playing));
    setAttr($('deck-' + key), 'data-role', scratching ? 'scratch' : !d.track ? 'empty' : d.playing && m.master === id ? 'master' : d.playing ? 'incoming' : 'next');
    put('indicator-' + key, scratching ? 'SCRATCH' : !d.track ? 'EMPTY' : d.playing ? 'ON AIR' : 'STANDBY');
    if (!fx.pending) setVar($('platter-' + key), '--rotation', `${reduced.matches || !d.playing ? 0 : (mod(beatAt(d, now), 4) * 90).toFixed(1)}deg`); // held with the floor (DJF01)
    setAttr($('platter-' + key), 'aria-valuenow', String(view.sync && view.sync.deck === id ? Math.round(view.sync.error * 100) : 0)); // how far out of time, in hundredths of a beat
    $('side-' + key).classList.toggle('goal', !!cue && cue.to === id && m.running);
    wave($('wave-' + key), id, grid, correcting);
  }
  put('mix-value', `A ${Math.round((1 - m.mix) * 100)} / B ${Math.round(m.mix * 100)}%`);
  setVar($('floor-fill'), '--f', m.floor.toFixed(3));
  put('floor-value', String(floorPercent(m.floor)));
  showMood(m);
  put('set-progress', `${m.phase === 'done' ? m.count : Math.min(m.count, m.transitions.length + 1 + (m.phase === 'mix' ? 1 : 0))} / ${m.count}`);
  put('set-next', cue ? `NEXT ▶ ${cue.to ? 'B' : 'A'}` : m.phase === 'select' ? '選曲' : m.phase === 'done' ? 'LAST TRACK' : '');
  shown.hint = faderGuide(m, away); shown.away = away;
  const retry = $('retry-audio');
  if (retry.hidden !== (retryDeck === null)) retry.hidden = retryDeck === null;
  if (retry.disabled !== audio.busy) retry.disabled = audio.busy;
  showNavi(retry.hidden ? n : { ...n, main: audio.busy ? '音源を読み込み中…' : '音源を読み込めませんでした', sub: '', points: [], count: '', warn: true }, m);
  beatMeter(m);
  countTicks(m, now, grid.head);
  controllerLeds(now);
  drawFloor(fx.pending ? fx.holdBeat : beatAt(master, now), m.floor, m.running, !!fx.pending);
  frame = requestAnimationFrame(render);
}
showTitle(!params.has('shot'));
if (!embedded && !['set', 'stage', 'shot', 'party'].some(key => params.has(key))) $('party-list').showModal();
// The channel meters and the four-beat count follow the on-air deck.
function controllerLeds(now) {
  const m = audio.mix;
  for (const id of [0, 1]) {
    const on = m.decks[id].playing && m.running;
    setVar($('meter-' + (id ? 'b' : 'a')), '--lvl', on ? Math.min(1, audio.deckLevel(id) * 3).toFixed(2) : '0');
  }
  const pulse = m.running ? Math.floor(mod(beatAt(m.decks[m.master], now), 4)) : -1;
  if (pulse !== shown.pulse) {
    shown.pulse = pulse;
    [...$('pulse').children].forEach((dot, index) => dot.classList.toggle('lit', index === pulse));
  }
  updatePads();
}
