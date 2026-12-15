// DJ set model (pure functions, audio-clock seconds). A SET opens with a default or hand-picked pair, then the player picks each next
// track from two candidates (選曲: key, energy and what the floor asks for). Each transition: press ▶ on the incoming
// deck at the entry line (quantized to the nearest beat, like a CDJ with QUANTIZE on), then ride the crossfader along
// the guide line for 8 bars (one check per beat, combo). EQ (bass swap) and the tempo are automatic.
// 2026-11-13 (DJG): no tempo faders any more. Every track arrives at the playing track's tempo; in SET 2・3 the incoming track
// slips out of time once or twice during the 8 bars (ズレ) and the player turns its platter to bring it back (nudgeDeck).
// Each transition is scored on beat (share of the 8 bars in time) / entry / fader-follow; the floor meter reacts to the
// mix, the picks and every beat of the fader.
// 2026-11-11 renewal (DJS20〜): the floor is the crowd's heat. It starts at 様子見 (50) and each thing the player does moves it by a
// visible step (entry, every beat of the fader, the transition's rank, the pick), so a clean set warms the room up to 最高潮 by the end
// instead of pinning the meter at 100 after one mix. ▶ is judged against the nearest phrase head.
// 2026-11-20 (#2456 §4・§4-2, DJK): the entry is judged in beats and is much more forgiving (it was ±30 / 60 / 120 ms). A ▶ a little early
// is held for the entry line (予約) and comes in exactly on it; a little late starts at once where it would have been had it been on time,
// so the phrases still line up. Further out than the OK band the ▶ is not taken (it shakes its head; nothing is lost). After the grace
// bars the outgoing track only stops once the incoming one can be heard, so a forgotten fader never leaves the room in silence.
import { TRACKS, courseTracks } from './tracks.mjs';
export const PHRASE = 32;      // 8 bars of 4/4
export const SCRATCH_BEATS = 12; // Three bars between handover and track selection.
export const SCRATCH_MAX = 3;
export const LEAD = 16;        // the next entry cue is at least 4 bars away
// 2026-11-13 DJF03 (待ち時間): the game opens entries on every 4-bar line instead of every 8-bar phrase head, so the wait before a ▶ is
// 2〜6 bars instead of 4〜12 (every set: there is no tempo to match any more, DJG). createSet's defaults keep the 8-bar grid.
export const QUICK_GRID = 16;
export const quickEntry = () => ({ grid: QUICK_GRID, lead: 8 });
export const GRACE = 32;       // after the 8 bars the outgoing deck keeps playing up to 8 more bars if the fader has not crossed
export const HANDOVER = .5;    // past the grace the outgoing deck hands over only once the fader is at least half way to the incoming one (both at −3 dB)
export const SYNC_BAND = .06;  // the two tracks count as in time within ±0.06 beat (30 ms at 120 BPM); past it the room hears the beats rub
export const SNAP_BAND = .035; // a turn of the platter that lands within ±0.035 beat is caught by QUANTIZE and snaps onto the beat
export const DRIFT_BEATS = 3;  // a slip builds up over 3 beats (the track runs a little fast or slow), then stays until it is fixed
export const SYNC_FLOOR = .03; // bringing the track back in time warms the room by a step
export const SLIP_FLOOR = -.008; // every beat the two tracks are out of time cools it (as much as a beat with the fader off the line)
export const FOLLOW_BAND = .14; // the fader counts as on the guide line within ±0.14 of it
export const TOUCH_MOVE = .001; // the fader has been touched in this mix once it moved at all from where the mix began (DJR02; one slider step is .005)
export const LOW_CUT_DB = -26;
export const mod = (v, n) => ((v % n) + n) % n;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const round2 = v => Math.round(v * 100) / 100;
export const beatAt = (d, now) => d.beat + (d.playing ? (now - d.at) * d.bpm / 60 : 0);
export function anchor(d, now, beat = beatAt(d, now)) { d.beat = beat; d.at = now; }
export function phaseError(a, b, now) { return mod(beatAt(b, now) - beatAt(a, now) + .5, 1) - .5; }
/** Only one deck carries the kick. Compensate its crossfader attenuation near the middle. */
export function lowCutDb(x, owner = x > .5 ? 1 : 0) {
  const trim = -20 * Math.log10(Math.max(.6, gains(x)[owner])) || 0;
  return owner ? [LOW_CUT_DB, trim] : [trim, LOW_CUT_DB];
}
export function gains(x) { x = clamp(x, 0, 1); return [Math.cos(x * Math.PI / 2), Math.sin(x * Math.PI / 2)]; }
/** The guide line over the 8 bars (0..1 toward the incoming deck): ease in, cross the middle at bar 5 (bass swap), ease out. */
export const guideAt = p => .5 - .5 * Math.cos(Math.PI * clamp(p, 0, 1));

// ---- 選曲 (track selection) ----
/** Camelot wheel: same code, ±1 on the same letter, or the same number on the other letter mix in key. */
export function keyMatch(a, b) {
  const pa = /^(\d+)([AB])$/.exec(TRACKS[a]?.camelot || ''), pb = /^(\d+)([AB])$/.exec(TRACKS[b]?.camelot || '');
  if (!pa || !pb) return false;
  const na = Number(pa[1]), nb = Number(pb[1]), step = Math.min(mod(na - nb, 12), mod(nb - na, 12));
  return pa[2] === pb[2] ? step <= 1 : step === 0;
}
export const REQUESTS = Object.freeze({ up: 'もっと上げて！', keep: 'この感じ、続けて', down: 'ちょっとひと息' });
export function energyMatch(request, from, to) {
  const d = (TRACKS[to]?.energy ?? 3) - (TRACKS[from]?.energy ?? 3);
  return request === 'up' ? d > 0 : request === 'down' ? d < 0 : Math.abs(d) <= 1;
}
export const PICK_FLOOR = .08, PERFECT_BONUS = 2;
/** What the guests ask for. At least one of the two candidates can answer it (DJS22: never two cards that both miss the request). */
function requestFor(m, master, options = []) {
  const e = TRACKS[master]?.energy ?? 3, roll = m.rng();
  const wish = e >= 5 ? (roll < .6 ? 'down' : 'keep') : e <= 2 ? (roll < .7 ? 'up' : 'keep') : roll < .5 ? 'up' : roll < .8 ? 'keep' : 'down';
  const fits = request => !options.length || options.some(key => energyMatch(request, master, key));
  return fits(wish) ? wish : ['keep', 'up', 'down'].find(fits) || wish;
}
// Pairs whose 8-bar sections work particularly well across the usual exits
// (beats 48, 64 and 80). Direction matters: a record's intro can sound very
// different from its middle. Keep other compatible records in rotation, too.
const BLENDS = {
  funkyHouse: ['chronos','skyTrance','boogie','synthwaveHouse'],
  sewerNightclub: ['synthwaveHouse','funkyHouse','boogie'],
  magpie: ['shenzhen','tranceCity','espelhar'],
  tranceCity: ['chronos','skyTrance','magpie'],
  chronos: ['technomania','skyTrance','shenzhen'],
  goodnightmare: ['skyTrance','chronos','technomania'],
  shenzhen: ['tranceCity','magpie','chronos','skyTrance'],
  espelhar: ['magpie','shenzhen','tranceCity'],
  synthwaveHouse: ['funkyHouse','sewerNightclub','boogie'],
  housecopter: ['boogie','funkyHouse','synthwaveHouse'],
  straightRuff: ['funkyHouse','technomania','boogie'],
  technomania: ['chronos','skyTrance','shenzhen'],
  boogie: ['funkyHouse','synthwaveHouse','sewerNightclub'],
  electroSwing: ['shenzhen','magpie','tranceCity'],
  dawnOfHope: ['keepMovin','funkyHouse','tranceCity'],
  skyTrance: ['chronos','technomania','goodnightmare'],
  keepMovin: ['funkyHouse','chronos','boogie'],
};
// Genre controls admission. Once in the crate, energy determines the value
// of a record in this slot, independently of the crowd's instant request.
export function partyFit(party, count, slot, key) {
  const track = TRACKS[key], target = party.arc[count][slot];
  const genre = party.genres.includes(track.genre);
  const energy = 30 - 6 * Math.abs(track.energy - target);
  return { target, genre, energy, points: genre ? energy : 0 };
}

// Keep every available in-key pick if there are fewer than two. Only the
// remaining slots can be filled out of key, never outside the course.
export function offerTracks(m, deck) {
  const from = m.decks[m.master].track;
  const available = courseTracks(m.party).filter(key => !m.played.includes(key));
  const compatible = available.filter(key => keyMatch(from, key));
  const pool = compatible.length >= 2 ? compatible : available;
  let request = requestFor(m, from, pool);
  const pick = list => {
    const favorites = list.filter(key => BLENDS[from]?.includes(key));
    const records = [...favorites, ...favorites, ...favorites, ...list];
    return records[Math.floor(m.rng() * records.length)];
  };
  const matches = key => energyMatch(request, from, key);
  const fit = key => partyFit(m.party, m.count, m.played.length, key).points;
  const candidates = compatible.length ? compatible : available;
  const best = Math.max(...candidates.map(fit));
  const featured = pick(candidates.filter(key => fit(key) === best));
  const options = pool.filter(key => key !== featured);
  const contrast = options.filter(key => matches(key) !== matches(featured));
  const otherGenre = options.filter(key => TRACKS[key].genre !== TRACKS[featured].genre);
  // Prefer a close call over an obvious throwaway, but still let the
  // audience pull in a different direction on some nights.
  const alternatives = contrast.length ? contrast : otherGenre.length ? otherGenre : options;
  const close = alternatives.filter(key => fit(key) >= best - 6);
  const other = pick(close.length && m.rng() < .7 ? close : alternatives);
  // With a small crate both may answer the same wish. Give the crowd a
  // more specific request whenever the two energy changes permit one.
  if (matches(featured) && matches(other)) {
    request = Object.keys(REQUESTS).find(r => energyMatch(r, from, featured) !== energyMatch(r, from, other)) ?? request;
  }
  const [floor, challenge] = matches(featured) ? [featured, other] : [other, featured];
  const floorIndex = m.rng() < .5 ? 0 : 1;
  return { deck, request, floorIndex, options: floorIndex ? [challenge, floor] : [floor, challenge] };
}

/** bpm: the tempo the deck plays at (an incoming track is set to the playing track's tempo; the default is the track's own). */
export function makeDeck(key, bpm = TRACKS[key].bpm) {
  return { track: key, nativeBpm: TRACKS[key].bpm, bpm: round2(bpm), beat: 0, at: 0, playing: false };
}
const incomingDeck = (m, key) => makeDeck(key, m.decks[m.master].bpm);
/** The slips of one transition (set.drift): where in the 8 bars each starts and how far it goes (beats; + = the incoming track runs ahead). */
function planDrifts(m) {
  const plan = m.set.drift; if (!plan) return [];
  // 基本はズレない（DJR03）: each window slips only `chance` of the time (no chance = every time, the old behaviour)
  return plan.windows.flatMap(([from, to]) => {
    if (Number.isFinite(plan.chance) && !(m.rng() < plan.chance)) return [];
    return [{ at: from + Math.floor(m.rng() * (to - from + 1)), size: (m.rng() < .5 ? -1 : 1) * (plan.size[0] + m.rng() * (plan.size[1] - plan.size[0])), started: false, ended: false }];
  });
}
/** allowance: extra beats added to every ▶ timing band (the main game's monitor headphones, VOL07: PHONES_ALLOWANCE). 0 = the club's house setup. */
export function createSet(set, rng = Math.random, { allowance = 0, grid = PHRASE, lead = LEAD, party = set.party } = {}) {
  const crate = courseTracks(party);
  if (!Array.isArray(set.tracks) || set.tracks.length !== 2 || set.tracks[0] === set.tracks[1] ||
      !crate.includes(set.tracks[0]) || !crate.includes(set.tracks[1])) {
    set = { ...set, tracks: party.tracks };
  }
  const m = { set, party, count: set.count, grid: grid > 0 ? grid : PHRASE, lead: lead >= 0 ? lead : LEAD, allowance: Number.isFinite(allowance) && allowance > 0 ? Math.min(.5, allowance) : 0, played: [set.tracks[0], set.tracks[1]], rng,
    decks: [makeDeck(set.tracks[0]), makeDeck(set.tracks[1], TRACKS[set.tracks[0]].bpm)],
    running: false, resumeDecks: [], mix: 0, master: 0, phase: 'idle', cue: null, select: null, transitions: [], floor: .5,
    lastPlay: null, lastUpdate: null, fader: null, result: null, pendingPick: null, scratch: null, scratchBonus: 0 };
  return m;
}
function nextCue(m, from, now) {
  const beat = beatAt(m.decks[from], now), start = (Math.floor((beat + m.lead) / m.grid) + 1) * m.grid; // the next entry line at least `lead` beats away
  m.cue = { from, to: 1 - from, start, end: start + PHRASE, opened: beat, pressed: null, missed: 0 };
  m.phase = 'cue'; m.fader = null;
}
export const GRADE_FLOOR = { PERFECT: .06, GOOD: .03, OK: 0, EARLY: -.06, LATE: -.06 };
/** What a finished transition does to the floor, by its rank. */
export const RANK_FLOOR = { S: .06, A: .03, B: 0, C: -.06 };
/** One beat of the 8 bars on / off the guide line. Break-even is about 73 % on the line. */
export const FOLLOW_FLOOR = { hit: .003, miss: -.008 };
/** The crowd's mood from the floor meter: 0 帰りそう / 1 しらけ気味 / 2 様子見 / 3 ノってきた / 4 最高潮 (4 is also the +5 bonus line). */
export const MOODS = Object.freeze(['帰りそう', 'しらけ気味', '様子見', 'ノってきた', '最高潮']);
export const moodOf = floor => floor >= .8 ? 4 : floor >= .6 ? 3 : floor >= .4 ? 2 : floor >= .2 ? 1 : 0;
/** The ▶ timing bands, in beats either side of the entry line (#2456 §4: PERFECT ±½ beat, GOOD ±2, OK ±4 — 120 BPM: ±0.25 / 1 / 2 s).
 *  Past OK the ▶ is not taken. The main game's headphones (allowance, beats) widen every band a little. */
export const ENTRY_BANDS = Object.freeze({ PERFECT: .5, GOOD: 2, OK: 4 });
/** Top of each grade. Reward the timing of the press even if QUANTIZE plays it exactly on the line. */
export const ENTRY_SCORE = Object.freeze({ PERFECT: 100, GOOD: 65, OK: 25, EARLY: 0, LATE: 0 });
export const MISSED_ENTRY = 25;
/** モニターヘッドホン（VOL07）: every band is wider by a quarter beat either side (PERFECT ±½ → ±¾ = 1.5×, GOOD ±2¼, OK ±4¼).
 *  2026-11-20 DJK07: it was +10 ms, which meant nothing once the bands became beats. Mirrored by core/hobby-gear.js (DJ_ALLOWANCE_BEATS). */
export const PHONES_ALLOWANCE = .25;
/** errorMs: how far the ▶ was from the entry line; allowance: extra beats (headphones); bpm: the playing tempo. */
export function gradeOf(errorMs, allowance = 0, bpm = 120, set = {}) {
  const beat = 60000 / bpm, v = Math.abs(errorMs) - allowance * beat, within = band => v <= band * beat + 1e-9;
  return within(set.perfect ?? ENTRY_BANDS.PERFECT) ? 'PERFECT' : within(set.good ?? ENTRY_BANDS.GOOD) ? 'GOOD' : within(ENTRY_BANDS.OK) ? 'OK' : errorMs < 0 ? 'EARLY' : 'LATE';
}
/** How far from the entry line (beats) a ▶ is still taken: the OK band plus the headphones. */
export const entryReach = m => ENTRY_BANDS.OK + (m.allowance || 0);
// Keep the last line for judging a late press. The screen and count-in move on
// as soon as that line can no longer take a press, even before updateSet rolls it.
export function entryLine(m, beat) {
  const c = m.cue;
  if (!c || c.pressed || beat <= c.start + entryReach(m)) return c?.start ?? 0;
  return c.start + m.grid;
}
/** ▶ on a deck. The incoming deck of an open cue comes in on the entry line (early: held for it, late: as if it had been on time);
 *  a ▶ further than the OK band from the nearest line is not taken (false). Anything else starts at once. */
export function playDeck(m, id, now) {
  const d = m.decks[id];
  if (d.playing || !d.track) return false;
  const c = m.cue;
  if (c && c.to === id && m.decks[c.from].playing && !c.pressed) {
    const from = m.decks[c.from], fb = beatAt(from, now);
    // Judge against the nearest entry line: past the middle of the gap the player is aiming at the next one.
    const head = fb - c.start > m.grid / 2 ? c.start + m.grid : c.start;
    if (Math.abs(fb - head) > entryReach(m)) return false; // まだ早い／間に合わなかった: not taken, nothing lost (the next count comes round)
    if (head !== c.start) { c.start = head; c.end = head + PHRASE; c.missed++; }
    const errorMs = (fb - c.start) * 60 / from.bpm * 1000, grade = gradeOf(errorMs, m.allowance || 0, from.bpm, m.set), reserved = fb < c.start;
    // B's beat 0 sits on the entry line: a little early waits for it (予約), a little late starts at once at the beat it would be on by now,
    // so the two tracks' phrases line up either way (QUANTIZE + the phrase assist of #2456 §4).
    d.beat = 0; d.at = from.at + (c.start - from.beat) * 60 / from.bpm;
    c.pressed = { errorMs, grade, beat: c.start, at: now, reserved }; m.lastPlay = { id, errorMs, grade, at: d.at, reserved };
    m.phase = 'mix'; m.fader = { reached: null, checks: 0, hits: 0, middleHits: 0, combo: 0, best: 0, lastBeat: 0, last: null, inTime: 0, off: false, fixes: 0, drifts: planDrifts(m),
      mix0: m.mix, touched: false };
    m.floor = clamp(m.floor + GRADE_FLOOR[grade], 0, 1);
  } else {
    anchor(d, now);
    if (!m.running) m.master = id;
  }
  d.playing = true; m.running = true; m.resumeDecks = m.resumeDecks.filter(n => n !== id);
  const other = m.decks[1 - id];
  if (!m.cue && !m.select && other.track && !other.playing) nextCue(m, id, now);
  return true;
}
/** 予約の取り消し（DJR01・2026-11-25 オーナー「早く押してしまった時、もう一度▶で待機に戻す」）: a ▶ held for the entry line (予約) is
 *  taken back by pressing the same ▶ again before the line. The cue opens again as if it had never been pressed (the heat step is undone);
 *  the count goes on and the ▶ can be pressed again. Returns true when a reservation was cancelled. */
export function cancelReserve(m, id, now) {
  const c = m.cue, d = m.decks[id];
  if (m.phase !== 'mix' || !c || c.to !== id || !c.pressed?.reserved || !d.playing) return false;
  if (beatAt(m.decks[c.from], now) >= c.start) return false; // the line has come: the track is already in
  m.floor = clamp(m.floor - GRADE_FLOOR[c.pressed.grade], 0, 1);
  d.playing = false; d.beat = 0; d.at = now;
  c.pressed = null; m.phase = 'cue'; m.fader = null; m.lastPlay = null;
  return true;
}
/** Only a confirmed choice can warm the floor or arm the next entry bonus. */
export function chooseTrack(m, index, now) {
  const s = m.select; if (!s || m.phase !== 'select') return null;
  if (index !== 0 && index !== 1) return null;
  const key = s.options[index], route = index === s.floorIndex ? 'floor' : 'challenge';
  if (m.played.includes(key) || !courseTracks(m.party).includes(key)) return null;
  m.decks[s.deck] = incomingDeck(m, key);
  m.played.push(key); m.pendingPick = route;
  if (route === 'floor') m.floor = clamp(m.floor + PICK_FLOOR, 0, 1);
  m.select = null; nextCue(m, m.master, now);
  return { id: s.deck, key, route };
}
/** The platter (jog): push the incoming track along (+beats) or hold it back (−beats) while it is out of time during a mix.
 *  A turn that lands within SNAP_BAND, or passes through the beat, is caught by QUANTIZE: it snaps on and the room warms by a step.
 *  Turning the wrong way only takes it further out.
 *  In time already (nothing to fix), outside a mix, or the other deck: null and nothing moves. Returns { error, fixed }. */
export function nudgeDeck(m, id, beats, now) {
  const c = m.cue, f = m.fader;
  if (m.phase !== 'mix' || !c || !f || c.to !== id || !m.decks[id].playing || !Number.isFinite(beats) || !beats) return null;
  const from = m.decks[c.from], to = m.decks[id];
  if (beatAt(to, now) < 0 || Math.abs(phaseError(from, to, now)) <= SNAP_BAND) return null;
  const before = phaseError(from, to, now), landed = before + beats; // where the turn puts it, before wrapping to the nearest beat
  anchor(to, now, beatAt(to, now) + beats);
  const error = phaseError(from, to, now);
  // caught when it lands close, or when the turn carries it through the beat (no overshoot: the platter is forgiving, the hurry is the game)
  if (Math.abs(landed) > SNAP_BAND && before * landed > 0) return { error, fixed: false };
  anchor(to, now, beatAt(to, now) - error); f.off = false; f.fixes++; m.floor = clamp(m.floor + SYNC_FLOOR, 0, 1);
  for (const d of f.drifts) if (d.started && !d.ended) d.ended = true; // caught while it was still building: it stops there (one slip, one fix)
  to.bpm = from.bpm;
  return { error: 0, fixed: true };
}
export function pauseMix(m, now) {
  const ids = m.decks.flatMap((d, id) => d.playing ? [id] : []);
  if (ids.length) m.resumeDecks = ids;
  for (const d of m.decks) { anchor(d, now); d.playing = false; }
  m.running = false; m.lastUpdate = null;
}
export function resumeMix(m, now) {
  const ids = [...m.resumeDecks]; m.resumeDecks = [];
  for (const id of ids) { anchor(m.decks[id], now); m.decks[id].playing = true; }
  m.running = m.decks.some(d => d.playing); m.lastUpdate = null;
}
/** Crossfader position measured toward the incoming deck (0 = all on the outgoing deck, 1 = all on the incoming). */
export const toward = m => m.cue?.to === 0 ? 1 - m.mix : m.mix;
/** One check on every beat of the 8 bars: is the fader on the guide line? Returns the newest result for the view. */
function followCheck(m, beatInMix, inTime = true) {
  const f = m.fader, upto = Math.min(PHRASE, Math.floor(beatInMix));
  let result = null;
  // フェーダーに触るまでは「ぴったり」を出さない（DJR02・2026-11-25 オーナー「触っていないのに『ぴったり』と出る」）: the guide starts slowly
  // from the playing side, so a fader left alone sat on it for the first beats and scored hits and a combo. Until the player moves it in this
  // mix, a beat where it happens to sit on the line is not a hit and shows, warms and cools nothing (it still counts, so the score asks for the
  // whole 8 bars). Once the line has moved away from a fader left alone, the beat is an ordinary miss (shown, cools the room) as before.
  if (!f.touched && Math.abs(m.mix - f.mix0) > TOUCH_MOVE) f.touched = true;
  while (f.lastBeat < upto) {
    f.lastBeat++;
    const hit = Math.abs(toward(m) - guideAt(f.lastBeat / PHRASE)) <= m.set.band;
    if (!f.touched && hit) { f.checks++; if (inTime) f.inTime++; else m.floor = clamp(m.floor + SLIP_FLOOR, 0, 1); continue; }
    f.checks++; if (inTime) f.inTime++; else m.floor = clamp(m.floor + SLIP_FLOOR, 0, 1);
    if (hit) {
      f.hits++;
      if (f.lastBeat > PHRASE / 4 && f.lastBeat <= 3 * PHRASE / 4) f.middleHits++;
      f.combo++; f.best = Math.max(f.best, f.combo); m.floor = clamp(m.floor + FOLLOW_FLOOR.hit, 0, 1);
    } else { f.combo = 0; m.floor = clamp(m.floor + FOLLOW_FLOOR.miss, 0, 1); }
    f.last = result = { beat: f.lastBeat, hit, combo: f.combo };
  }
  return result;
}
/** How the mix sounds right now, 0..1: silence or a thin signal and clashing beats bring the floor down. */
export function quality(m, now) {
  const g = gains(m.mix), live = m.decks.map(d => d.playing && beatAt(d, now) >= 0);
  let audible = 0; live.forEach((on, i) => { if (on) audible += g[i] * g[i]; });
  let q = audible < .5 ? audible : 1;
  if (live[0] && live[1]) {
    const ms = Math.abs(phaseError(m.decks[0], m.decks[1], now)) * 60 / m.decks[m.master].bpm * 1000, blend = Math.min(g[0], g[1]) * Math.SQRT2;
    q -= blend * clamp((ms - 20) / 100, 0, 1) * .8;
  } else q *= .6;
  return clamp(q, 0, 1);
}
/** The room drifts with how the mix sounds. A bad sound cools it at full speed; a good sound only warms it slowly (the steps above do the lifting). */
export const FLOOR_WARM = .15;
export function floorStep(m, q, dt) { const d = (q - .55) * dt * .06; m.floor = clamp(m.floor + (d > 0 ? d * FLOOR_WARM : d), 0, 1); }
/** Where the fader is against the guide line, for the arrows: 0 on it, 1 behind (move on toward the incoming deck), -1 ahead (come back). */
export const FOLLOW_SWEET = FOLLOW_BAND / 2;
export function followHint(m, guide) { const d = guide - toward(m); return Math.abs(d) <= m.set.band / 2 ? 0 : d > 0 ? 1 : -1; }
export const scoreFromErr = (v, s, a, b) => v <= s + 1e-10 ? 100 : v <= a + 1e-10 ? 85 : v <= b + 1e-10 ? 60 : 30;
export const scoreFromRatio = r => r >= .9 - 1e-10 ? 100 : r >= .75 - 1e-10 ? 85 : r >= .5 - 1e-10 ? 60 : 30;
/** The lowest total of each rank (the result card says how many points the next one is away, DJF07). */
export const RANK_LINES = Object.freeze({ S: 90, A: 75, B: 55 });
export const rankFromScore = total => total >= RANK_LINES.S ? 'S' : total >= RANK_LINES.A ? 'A' : total >= RANK_LINES.B ? 'B' : 'C';
// Keep the head of the PERFECT window worth full marks to absorb normal input jitter.
// Within each grade the outer edge earns 20 points less than the inner edge.
function entryPoints(grade, playMs, allowance, bpm, set, missed) {
  if (!ENTRY_SCORE[grade]) return 0;
  const error = Math.max(0, Math.abs(playMs) * bpm / 60000 - allowance);
  const perfect = set.perfect ?? ENTRY_BANDS.PERFECT, good = set.good ?? ENTRY_BANDS.GOOD;
  const [low, high] = grade === 'PERFECT' ? [perfect / 4, perfect]
    : grade === 'GOOD' ? [perfect, good] : [good, ENTRY_BANDS.OK];
  const distance = clamp((error - low) / (high - low), 0, 1);
  return Math.max(0, Math.round(ENTRY_SCORE[grade] - 20 * distance) - MISSED_ENTRY * missed);
}
/** The geometric mean rewards riding both the full blend and its middle four bars.
 * A single cut between the endpoints misses the middle, so neither parked end scores.
 * Sync is automatic most of the time. Slips cost points instead of giving free ones. */
export function scoreTransition({ sync = 1, playMs, reached, follow, middle = follow, allowance = 0, grade = null, bpm = 120, set = {}, missed = 0 }) {
  const beat = scoreFromRatio(sync);
  const entry = entryPoints(grade ?? gradeOf(playMs, allowance, bpm, set), playMs, allowance, bpm, set, missed);
  const followScore = Math.round(100 * Math.sqrt(follow * middle));
  const fader = reached == null ? 0 : reached > 1 ? Math.min(60, followScore) : followScore;
  const total = Math.max(0, Math.round(entry * .35 + fader * .65 - (100 - beat) * .2));
  return { sync, playMs, reached, follow, middle, parts: [beat, entry, fader], total, rank: rankFromScore(total) };
}
/** A scratch is a change of direction. Measure the excursion from the last
 * turning point in platter diameters, so small jitters and repeated taps
 * can't score. The on-air deck and its beat clock are never moved. */
export function scratchStroke(m, id, distance, now) {
  const s = m.scratch;
  if (!m.running || !s || s.deck !== id || !Number.isFinite(distance) || !distance ||
      scratchRemaining(m, now) <= 0 || s.points >= SCRATCH_MAX) return false;
  // Once a stroke has travelled far enough, measure the return from its furthest point.
  if (Math.sign(distance) === s.direction) {
    s.travel = Math.max(0, s.travel - Math.abs(distance));
    return false;
  }
  s.travel = s.direction ? s.travel + Math.abs(distance) : s.travel + distance;
  if (Math.abs(s.travel) < .1) return false;
  const first = !s.direction;
  s.direction = Math.sign(distance);
  s.travel = 0;
  if (first) return false;
  s.points++;
  m.scratchBonus++;
  return true;
}
export function scratchRemaining(m, now) {
  if (!m.scratch) return 0;
  return clamp(SCRATCH_BEATS - (beatAt(m.decks[m.master], now) - m.scratch.start), 0, SCRATCH_BEATS);
}
export function finishScratch(m) {
  if (m.phase !== 'scratch' || !m.running) return false;
  m.scratch = null;
  m.phase = 'select';
  return true;
}
/** Programming is worth 30. Score the actual play order, including B-first starts. */
export function scoreSet(m) {
  const t = m.transitions; if (!t.length) return null;
  const technique = Math.round(t.reduce((s, x) => s + x.total, 0) / t.length);
  const order = [t[0].from, ...t.map(x => x.to)];
  const fits = order.map((key, i) => partyFit(m.party, m.count, i, key));
  const keyMisses = order.slice(1).filter((key, i) => !keyMatch(order[i], key)).length;
  const genreHits = fits.filter(f => f.genre).length;
  const selection = Math.max(0, Math.round(fits.reduce((s, f) => s + f.points, 0) / fits.length) - 4 * keyMisses);
  const tech = Math.round(technique * m.set.techMax / 100);
  const base = tech + selection;
  const fxBonus = t.filter(x => x.fx === 'PERFECT').length;
  const bonus = m.floor >= .8 ? 5 : m.floor < .3 ? -5 : 0, scratchBonus = m.scratchBonus || 0;
  // Count only completed transitions. A cancelled reservation never earns points.
  const challengeBonus = t.filter(x => x.pick === 'challenge' && x.grade === 'PERFECT').length * PERFECT_BONUS;
  const total = clamp(base + bonus + scratchBonus + challengeBonus + fxBonus, 0, 100);
  return { total, base, tech, selection, genreHits, inKey: keyMisses === 0, keyMisses, fxBonus, bonus, scratchBonus, challengeBonus, rank: rankFromScore(total), floor: Math.round(m.floor * 100), set: m.set.name,
    transitions: t.map(x => ({ from: x.from, to: x.to, fx: x.fx, grade: x.grade, missed: x.missed, parts: x.parts, total: x.total, rank: x.rank, pick: x.pick, combo: x.combo, drifts: x.drifts, fixes: x.fixes })) };
}
function finishTransition(m, now, view) {
  const c = m.cue, from = m.decks[c.from], to = m.decks[c.to], f = m.fader;
  const score = scoreTransition({
    sync: f.inTime / PHRASE, reached: f.reached, follow: f.hits / PHRASE, middle: f.middleHits / (PHRASE / 2),
    playMs: Math.abs(c.pressed.errorMs), allowance: m.allowance, grade: c.pressed.grade, bpm: from.bpm, set: m.set, missed: c.missed,
  });
  const record = { ...score, from: from.track, to: to.track, fx: c.fx, grade: c.pressed.grade, missed: c.missed, combo: f.best, pick: m.pendingPick, drifts: f.drifts.filter(d => d.started).length, fixes: f.fixes };
  if (to.bpm !== from.bpm) { anchor(to, now); to.bpm = from.bpm; view.retuned = c.to; } // a slip still building when the 8 bars end: the tempo goes back
  m.transitions.push(record); view.transition = record; m.pendingPick = null;
  m.floor = clamp(m.floor + RANK_FLOOR[score.rank], 0, 1);
  anchor(from, now); from.playing = false; view.stopped = c.from; m.master = c.to;
  from.track = null; m.cue = null; m.fader = null;
  if (m.played.length < m.count) {
    m.phase = 'scratch';
    m.scratch = { deck: c.from, track: record.from, start: beatAt(to, now), points: 0, direction: 0, travel: 0 };
    // Warm the two previews while the player scratches. chooseTrack gates the actual choice.
    m.select = offerTracks(m, c.from);
    view.select = { ...m.select };
  } else {
    m.phase = 'done'; m.result = scoreSet(m); view.finished = m.result;
  }
}
/** Advance the set to `now`. Returns what the host must apply to audio (snapped / stopped / select) and the view state. */
export function updateSet(m, now) {
  const dt = m.lastUpdate == null ? 0 : Math.max(0, now - m.lastUpdate); m.lastUpdate = now;
  const view = { mode: m.phase, progress: 0, remaining: 0, open: false, snapped: null, stopped: null, select: null, transition: null, finished: null, follow: null, guide: null, rolled: false, retuned: null, sync: null, slipped: false, reserved: false, untilIn: 0, stuck: false };
  if (!m.running) { view.mode = 'idle'; return view; }
  if (m.scratch && scratchRemaining(m, now) <= 0) finishScratch(m);
  const c = m.cue;
  if (c) {
    const from = m.decks[c.from], to = m.decks[c.to], fb = beatAt(from, now);
    if (m.phase === 'cue') {
      while (fb >= c.start + m.grid) { c.start += m.grid; c.end += m.grid; c.missed++; view.rolled = true; }
      view.remaining = c.start - fb; view.open = fb >= c.start;
    } else if (m.phase === 'mix') {
      const progress = (fb - c.start) / PHRASE; view.progress = clamp(progress, 0, 1); view.remaining = c.end - fb;
      if (fb < c.start) { view.reserved = true; view.untilIn = c.start - fb; } // 予約: ▶ was pressed a little early, the track comes in on the line
      // ズレ (DJG): at its beat the incoming track runs a little fast or slow for DRIFT_BEATS beats (the host applies the rate: view.retuned),
      // then keeps its tempo but stays out of time until the player turns its platter back (nudgeDeck). QUANTIZE only catches a turn that lands close.
      const f = m.fader, into = fb - c.start;
      for (const d of f.drifts) {
        if (!d.started && into >= d.at && into < PHRASE - 2) { d.started = true; anchor(to, now); to.bpm = from.bpm * (1 + d.size / DRIFT_BEATS); view.retuned = c.to; }
        else if (d.started && !d.ended && into >= d.at + DRIFT_BEATS) { d.ended = true; anchor(to, now); to.bpm = from.bpm; view.retuned = c.to; }
      }
      const error = beatAt(to, now) >= 0 ? phaseError(from, to, now) : 0, off = Math.abs(error) > SYNC_BAND;
      if (off && !f.off) view.slipped = true;
      f.off = off; view.sync = { error, off, deck: c.to };
      view.follow = followCheck(m, into, !off);
      view.guide = guideAt(progress);
      const crossed = toward(m) >= .9, overtime = progress >= 1 + GRACE / PHRASE;
      // A brief cut then a return during the mix cannot pre-pay a late handover.
      if (!crossed) f.reached = null;
      else if (f.reached == null && !overtime) f.reached = Math.max(0, progress);
      // 無音にしない (#2456 §4-2): past the grace the outgoing deck stops only once the incoming one can be heard. Until then it keeps
      // playing (stuck) and the navi asks for the fader; the transition still scores as never reached (0).
      view.stuck = overtime && toward(m) < HANDOVER;
      if (progress >= 1 && (crossed || (overtime && !view.stuck))) finishTransition(m, now, view);
    }
  }
  floorStep(m, quality(m, now), dt);
  view.mode = m.phase;
  return view;
}
export function dancerPose(beat, reduced = false) {
  const phase = mod(beat, 4) / 4 * Math.PI * 2;
  return { hip: Math.sin(phase) * (reduced ? 0 : 3), bob: reduced ? 0 : (1 - Math.cos(phase * 2)) * 1.5,
    left: reduced ? 0 : Math.max(0, Math.sin(phase)) * 4, right: reduced ? 0 : Math.max(0, -Math.sin(phase)) * 4,
    arm: reduced ? 0 : Math.sin(phase) * 3 };
}

const FX_HOLD = .5;
export const FX_WINDOW = .35; // beats
// Free play. Only a better release can improve this transition's award.
// A cancelled reservation or a missed entry keeps the same cue.
export function releaseAccent(m, started, now) {
  const c = m.cue;
  if (!m.running || (!c && !m.scratch) || !Number.isFinite(started)) return 0;
  const deck = m.decks[m.master], beat = beatAt(deck, now);
  const error = beat - Math.round(beat / 4) * 4;
  const short = (now - started) * deck.bpm / 60 < FX_HOLD - 1e-9;
  const grade = short ? 'SHORT' : Math.abs(error) <= .16 ? 'PERFECT' :
    Math.abs(error) <= FX_WINDOW ? 'GOOD' : error < 0 ? 'EARLY' : 'LATE';
  const heat = { PERFECT: .03, GOOD: .01 };
  const improvement = c ? (heat[grade] || 0) - (heat[c.fx] || 0) : 0;
  m.lastFx = { grade, awarded: improvement > 0 };
  if (improvement <= 0) return 0;
  c.fx = grade;
  c.accent = true;
  const gain = Math.min(improvement, 1 - m.floor);
  m.floor += gain;
  return gain;
}
