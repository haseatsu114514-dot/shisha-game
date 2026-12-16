import { beatAt, entryLine, FX_WINDOW } from './model.mjs';

// Both canvases, the approach ring and the count-in use the same instant.
// Before ▶, line up the preview with the cue. Afterwards use the actual start.
export function beatGrid(m, now) {
  const c = m.cue, master = m.decks[c?.from ?? m.master];
  const beat = beatAt(master, now), head = entryLine(m, beat);
  const lanes = m.decks.map((deck, id) => {
    const incoming = c?.to === id;
    const position = incoming && !c.pressed ? beat - head : beatAt(deck, now);
    return { position, origin: incoming ? 0 : head, bpm: deck.bpm };
  });
  return { beat, bpm: master.bpm, head, left: head - beat, lanes };
}

// Give the player time to see the hold instruction before asking for a release.
// A press just before a downbeat should never flash a partial release window.
const FX_LEAD = 1.5;
export function padCue(m, grid, held, now) {
  const c = m.cue;
  if (m.phase !== 'cue' || !m.running || c.accent || grid.left < 4 - FX_WINDOW || grid.head !== c.start) return null;
  const { beat, bpm } = grid;
  // Leave a bar for the entry countdown. The two-beat lead-in shows the pad
  // first, then lights it for the actual press, on beat one.
  const release = Math.min(c.start - 4, (Math.floor((c.opened + 2) / 4) + 2) * 4);
  const wait = release - 4 - beat;
  if (!held) {
    if (!m.set.guideFx) return null; // SET 2 and 3: let the player choose when and which effect.
    if (wait > 2 || release - beat < FX_LEAD) return null;
    const pad = m.transitions.length % 2 ? 'echo' : 'flanger';
    if (wait > 0) return { kind: 'ready', pad, beats: Math.ceil(wait), progress: 1 - wait / 2 };
    return { kind: 'press', pad };
  }
  const down = beat - (now - held.started) * bpm / 60;
  const earliest = down >= release - 6 ? Math.max(release, down + FX_LEAD) : down + FX_LEAD;
  const target = Math.ceil(Math.max(earliest, beat - FX_WINDOW) / 4) * 4;
  if (target > c.start - 4) return null;
  const left = target - beat;
  if (Math.abs(left) <= FX_WINDOW) return { kind: 'release', pad: held.name, progress: 1 };
  return { kind: 'hold', pad: held.name, beats: Math.ceil(left), progress: Math.max(0, 1 - left / 4) };
}
