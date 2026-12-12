import { beatAt, entryLine, FX_WINDOW } from './model.mjs';

// Both canvases, the approach ring and the count-in use the same instant.
// Only the incoming deck can slip. Its beat zero belongs on the entry line.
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
  if (m.phase !== 'cue' || !m.running || c.accent || grid.left <= 4 || grid.head !== c.start) return null;
  const { beat, bpm } = grid;
  if (!held) {
    const target = (Math.floor(c.opened / 4) + 2) * 4;
    if (target - beat > 5 || target - beat < FX_LEAD) return null;
    return { kind: 'press', pad: m.transitions.length % 2 ? 'echo' : 'flanger' };
  }
  const down = beat - (now - held.started) * bpm / 60;
  const target = Math.ceil(Math.max(down + FX_LEAD, beat - FX_WINDOW) / 4) * 4;
  if (Math.abs(target - beat) <= FX_WINDOW) return { kind: 'release', pad: held.name };
  return { kind: 'hold', pad: held.name, beats: Math.ceil(target - beat) };
}
