// Keep every entrance on the same bill, including EXTRA and the standalone booth.
export const flyerUrl = party => new URL(`./flyers/${party.id}.svg`, import.meta.url).href;

/** A real button under each printed bill. The same lock, tier and best are
 * read aloud even when the flyer is still loading. */
export function flyerButton(party, { set, count, level, note = '', locked = false }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'seam-bill';
  button.dataset.party = party.id;
  button.disabled = locked;
  const art = document.createElement('img');
  art.src = flyerUrl(party);
  art.alt = party.name + '　' + party.genres.join(' / ');
  const line = document.createElement('span');
  line.className = 'seam-level';
  const tier = document.createElement('b');
  tier.textContent = level;
  line.append(tier, 'SET ' + set + '　' + count + '曲');
  const detail = document.createElement('small');
  detail.textContent = note;
  button.append(art, line, detail);
  return button;
}
