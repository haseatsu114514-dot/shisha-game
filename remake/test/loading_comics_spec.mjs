import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LOADING_COMICS, eligibleLoadingComics } from '../js/core/loading-comics.js';
import { hasMetCharacter } from '../js/core/title-art-unlock.js';
import { minigameLoadingOptions } from '../js/minigames/minigame-loading.js';
import { selectLoadingComic, warmNextLoadingComic } from '../js/core/loading.js';
import { gameLoadingOptions } from '../js/core/loading-context.js';
import { newState } from '../js/core/state.js';

// Registration guard: every comic offered to the loading screen must fit the fixed
// display frame (3:2, css/loading.css --loading-panel-ratio; authoring spec:
// asset_sources/loading-comics/README.md, cut tool: tools/loading_comic_cut.py). Panels are letterboxed
// without distortion or cropping, so a region whose ratio strays too far from the frame
// shows as a small picture floating in a large beige field. The band below keeps the
// letterbox occupancy at >= 80% of the frame width (ratio < 3:2) or >= 75% of the
// frame height (ratio > 3:2). Adopted precedents: episode 25 = 1.583 / 1.840,
// Batch 1 "炭の耳" = 1.278 / 1.303. A near-portrait episode at 0.70 was rejected by the
// owner on 2026-10-29; this guard makes that frame/spec mismatch fail at registration.
const FRAME_RATIO = 3 / 2;
const MIN_RATIO = 1.2;
const MAX_RATIO = 2.0;
// Whole-image panels (the 1-panel-1-file standard since 2026-11-01) must be delivered at 3:2 exactly
// (±1%) and no larger than 1440x960, as tools/loading_comic_cut.py emits them.
const WHOLE_TOLERANCE = 0.01;
const MAX_WHOLE = { width: 1440, height: 960 };

// Image size from the file header (WebP VP8 / VP8L / VP8X, PNG). No decoder needed in CI quick.
function imageSize(file) {
  const b = readFileSync(file);
  if (b.length >= 24 && b.toString('ascii', 0, 4) === '\x89PNG') return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') { const bits = b.readUInt32LE(21); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
    if (chunk === 'VP8X') return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  throw new Error(`${file}: unsupported image header`);
}

assert(Array.isArray(LOADING_COMICS) && LOADING_COMICS.length > 0,
  'At least one loading comic must be registered');

for (const comic of LOADING_COMICS) {
  assert(comic.id && comic.title, 'Every comic needs an id and a title');
  assert(Number.isInteger(comic.minChapter) && comic.minChapter >= 1,
    `${comic.id}: minChapter must be a positive integer`);
  assert(Array.isArray(comic.panels) && comic.panels.length === 2,
    `${comic.id}: the loading screen shows exactly 2 panels`);

  comic.panels.forEach((panel, index) => {
    const where = `${comic.id} panel ${index + 1}`;
    assert(panel.src && panel.alt, `${where}: src and alt are required`);
    const region = panel.region;
    if (!region) {
      // No region: the whole image is the panel. Read its size from the file header and
      // require the delivery spec (3:2 within 1%, at most 1440x960).
      const file = panel.src.startsWith('file:') ? fileURLToPath(panel.src) : panel.src;
      const { width, height } = imageSize(file);
      if (panel.paper !== undefined) {
        assert(Array.isArray(panel.paper) && panel.paper.length === 4 &&
          panel.paper.every(px => Number.isInteger(px) && px >= 0), `${where}: paper must list four non-negative pixel counts`);
        const [left, top, right, bottom] = panel.paper;
        assert(left + right < width / 4 && top + bottom < height * .4,
          `${where}: paper margins must leave the drawing intact`);
      }
      const ratio = width / height;
      assert(Math.abs(ratio - FRAME_RATIO) <= WHOLE_TOLERANCE * FRAME_RATIO,
        `${where}: whole-image panel is ${width}x${height} (${ratio.toFixed(3)}); deliver it at 3:2 via tools/loading_comic_cut.py`);
      assert(width <= MAX_WHOLE.width && height <= MAX_WHOLE.height,
        `${where}: ${width}x${height} exceeds the 1440x960 delivery cap`);
      return;
    }
    assert.equal(panel.paper, undefined, `${where}: paper applies only to whole images`);
    const fields = [region.x, region.y, region.width, region.height, region.sourceWidth, region.sourceHeight];
    assert(fields.every(Number.isFinite), `${where}: region fields must be finite numbers`);
    assert(region.x >= 0 && region.y >= 0 && region.width > 0 && region.height > 0,
      `${where}: region origin and size must be positive`);
    assert(region.x + region.width <= region.sourceWidth && region.y + region.height <= region.sourceHeight,
      `${where}: region must stay inside the source sheet`);
    const ratio = region.width / region.height;
    assert(ratio >= MIN_RATIO && ratio <= MAX_RATIO,
      `${where}: region ratio ${ratio.toFixed(3)} is outside [${MIN_RATIO}, ${MAX_RATIO}] ` +
      `(frame is ${FRAME_RATIO.toFixed(2)}; the panel would letterbox to a small centre strip)`);
  });
}

// Cast: every comic names the characters in it (besides hajime) by their data/characters.json id
// so it unlocks only after meeting them all.
const root = fileURLToPath(new URL('../../', import.meta.url));
const characterIds = new Set([
  ...JSON.parse(readFileSync(root + 'data/characters.json', 'utf8')).map(c => c.id),
]);
for (const comic of LOADING_COMICS) {
  assert(Array.isArray(comic.cast) && comic.cast.length > 0, `${comic.id}: cast (character ids) is required for the met-based unlock`);
  for (const id of comic.cast) {
    assert(id !== 'hajime', `${comic.id}: hajime is in every comic; list only the other characters`);
    assert(characterIds.has(id), `${comic.id}: unknown character id "${id}" in cast`);
  }
}
assert.equal(new Set(LOADING_COMICS.map(c => c.id)).size, LOADING_COMICS.length, 'comic ids are unique');

// One-line caption (2026-11-27 owner "漫画の解説は一行で収まるように"): at most 18 full-width characters, ASCII counting
// as half. The portrait layout (css/loading.css) sizes the note so 18 fit on one line even on a narrow phone.
const captionWidth = text => [...text].reduce((sum, ch) => sum + (/[\u0020-\u007e]/.test(ch) ? 0.5 : 1), 0);
for (const comic of LOADING_COMICS) {
  if (comic.caption === undefined) continue;
  assert(typeof comic.caption === 'string' && !/\n/.test(comic.caption), `${comic.id}: caption is one line of text`);
  assert(captionWidth(comic.caption) <= 18, `${comic.id}: caption "${comic.caption}" is ${captionWidth(comic.caption)} characters wide; keep it within 18 so it fits one line`);
}

// Where a comic appears: every game loading screen draws from the bench registrations ("craft";
// core/loading-context.js), the minigame-only ones add "minigame". contexts is required: a comic without
// it would also be offered at boot's plain gate, which must stay comic-free in the automated tests.
const CONTEXTS = ['craft', 'minigame'];
for (const comic of LOADING_COMICS) {
  assert(Array.isArray(comic.contexts) && comic.contexts.includes('craft'), `${comic.id}: contexts must include "craft"`);
  assert(comic.contexts.every(context => CONTEXTS.includes(context)), `${comic.id}: unknown context in ${JSON.stringify(comic.contexts)}`);
}
assert.equal(eligibleLoadingComics(LOADING_COMICS, { context: 'boot', chapter: 9 }).length, 0, 'no comic is registered for the boot context');

// The underlying encounter check is shared with title art. Initial comic eligibility is tested below.
const craft = (chapter, save) => eligibleLoadingComics(LOADING_COMICS, { context: 'craft', chapter, isMet: id => hasMetCharacter(save, id) }).map(c => c.id);
const fresh = { met: {}, flags: {}, contacts: ['sumi'], story: {} };
const freshIds = craft(1, fresh);
assert(freshIds.length > 0, 'a fresh game must still have at least one comic (sumi)');
assert(freshIds.every(id => LOADING_COMICS.find(c => c.id === id).cast.every(x => x === 'sumi')), `fresh game shows only sumi comics, got ${freshIds}`);
const metNaru = craft(1, { ...fresh, met: { naru: true } });
assert(metNaru.some(id => LOADING_COMICS.find(c => c.id === id).cast.includes('naru')), 'meeting naru unlocks naru comics');
assert(metNaru.every(id => LOADING_COMICS.find(c => c.id === id).cast.every(x => x === 'sumi' || x === 'naru')), 'no comic of an unmet character');
// 鉄仮面さん（salaryman）は名乗りの met が付かない。通り名を聞いた記録（講座の後・#4716 OPF06）、カットインの記録、
// 常連の話の記録、旧版の冒頭（名前つき）を読み終えた記録で会った扱いになる。新しい冒頭（nameLater）を読んだだけではまだ。
const salarymanComics = LOADING_COMICS.filter(c => c.cast.includes('salaryman')).map(c => c.id);
assert(salarymanComics.length > 0, 'salaryman comics are registered');
assert(!craft(1, { ...fresh, flags: { _ch1_opening: {} } }).some(id => salarymanComics.includes(id)), 'salaryman comics wait until the opening at tonari is read');
assert(!craft(1, { ...fresh, flags: { _ch1_opening: { introDone: true, nameLater: true, oneesanDone: true } } }).some(id => salarymanComics.includes(id)),
  'salaryman comics wait until Sumi tells his nickname after the lesson');
for (const flags of [{ _ch1_opening: { introDone: true } }, { _ch1_opening: { introDone: true, nameLater: true, nicknameDone: true } },
  { _intro_salaryman: true }, { _ev_salaryman: true }]) {
  const ids = craft(1, { ...fresh, flags });
  assert(salarymanComics.every(id => ids.includes(id)), `salaryman comics unlock with ${JSON.stringify(flags)}`);
}
// A comic with two characters needs both; a spoiler comic also waits for its chapter.
const multi = LOADING_COMICS.filter(c => c.cast.length > 1);
for (const comic of multi) {
  for (const id of comic.cast) {
    const partial = { ...fresh, contacts: [], met: { [id]: true } };
    assert(!craft(9, partial).includes(comic.id), `${comic.id}: meeting only ${id} must not unlock it`);
  }
}
const everyone = { ...fresh, met: Object.fromEntries([...characterIds].map(id => [id, true])) };
const spoilers = LOADING_COMICS.filter(c => c.minChapter > 1);
for (const comic of spoilers) {
  assert(!craft(comic.minChapter - 1, everyone).includes(comic.id), `${comic.id}: hidden before chapter ${comic.minChapter}`);
  assert(craft(comic.minChapter, everyone).includes(comic.id), `${comic.id}: shown from chapter ${comic.minChapter} once met`);
}
assert.equal(eligibleLoadingComics(LOADING_COMICS, { context: 'craft', chapter: 9 }).length, LOADING_COMICS.length, 'without isMet (previews) the cast is not checked');

// Every game loading screen uses the initial cast, encounters from that save, and chapter limits.
const game = (save, chapter) => eligibleLoadingComics(LOADING_COMICS, gameLoadingOptions(save, { chapter })).map(c => c.id);
const initialCast = ['hajime', 'tsumugi', 'sumi', 'salaryman'];
const initialIds = LOADING_COMICS.filter(c => c.minChapter === 1 && c.cast.every(id => initialCast.includes(id))).map(c => c.id);
const newGame = newState();
assert.deepEqual(game(null), initialIds, 'first boot only shows the initial cast');
assert.deepEqual(game(newGame), initialIds, 'New Game uses the same initial comics as first boot');
assert.deepEqual(game(fresh), initialIds, 'old opening saves also get the initial comics');
assert(initialIds.length > 1 && salarymanComics.every(id => initialIds.includes(id)), 'the opening includes several comics, including salaryman');
assert(initialIds.includes('tsumugi-sofa-portraits'), 'the opening includes the adopted Tsumugi sofa comic');
assert(!LOADING_COMICS.some(comic => comic.id === 'tsumugi-route-map'), 'the retired Tsumugi map comic is no longer offered');
assert(!LOADING_COMICS.some(comic => comic.id === 'tsumugi-tonari-sleep'), 'the retired Tsumugi tonari sleep comic is no longer offered');
assert.equal(hasMetCharacter(newGame, 'salaryman'), false, 'early comic eligibility does not change the story encounter');
const gameMetNaru = game({ ...fresh, met: { naru: true } });
assert(initialIds.every(id => gameMetNaru.includes(id)), 'meeting a character keeps the initial set');
assert(gameMetNaru.some(id => !initialIds.includes(id) && metNaru.includes(id)), 'meeting naru adds her comics');
const mashiroMet = { ...fresh, chapter: 3, met: { mashiro: true } };
const afterTetsukoVisit = { ...mashiroMet, flags: { _ch3_outings: { tetsuko: 1 } } };
assert(!game(mashiroMet).includes('mashiro-tetsuko-seat'), 'Mashiro alone does not unlock the bench comic');
assert(game(afterTetsukoVisit).includes('mashiro-tetsuko-seat'), 'the recorded back-door visit unlocks the bench comic');
assert(!game({ ...afterTetsukoVisit, met: {} }).includes('mashiro-tetsuko-seat'), 'visiting Tetsuko alone does not unlock the bench comic');
assert.deepEqual(game({ ...everyone, chapter: 3 }), craft(3, everyone), 'a save uses its own chapter and the people met');
assert.deepEqual(game({ ...everyone, chapter: 3 }, 5), craft(5, everyone), 'the bench passes its own chapter');
assert.equal(gameLoadingOptions(fresh, { record: false }).onRead, null, 'preview pages never write the reading record');

// The static boot screen (index.html #boot-comics) shows a comic while the game itself loads. Its list must
// be exactly the comics a new game can show (initial cast, chapter 1), with the same text and art,
// so the loading screen that follows can go on with the same episode and never spoil anyone.
{
  const html = readFileSync(root + 'remake/index.html', 'utf8');
  const json = /<script type="application\/json" id="boot-comics">([\s\S]*?)<\/script>/.exec(html)?.[1];
  assert(json, 'index.html carries the boot comic list (#boot-comics)');
  const boot = JSON.parse(json);
  const initial = LOADING_COMICS.filter(comic => initialIds.includes(comic.id));
  assert(initial.every(comic => comic.panels.every(panel => !panel.paper)),
    'The static boot screen displays full images, so opening comics must be borderless');
  const expected = initial
    .map(comic => ({ id: comic.id, title: comic.title, caption: comic.caption || '',
      panels: comic.panels.map(panel => ({ src: panel.src.split('/img/')[1], alt: panel.alt })) }));
  assert(expected.length > 0, 'a new game has comics for the boot screen');
  assert.deepEqual(boot, expected, 'index.html #boot-comics must list exactly the new-game comics of loading-comics.js (same order and text)');
  for (const comic of boot) for (const panel of comic.panels) {
    assert(existsSync(root + 'remake/img/' + panel.src), `${comic.id}: ${panel.src} exists`);
  }
}

// Reading record (core/loading-comic-log.js): ids in reading order, outside the save slots.
{
  const store = new Map();
  let failing = false;
  globalThis.localStorage = {
    getItem: key => { if (failing) throw new Error('blocked'); return store.has(key) ? store.get(key) : null; },
    setItem: (key, value) => { if (failing) throw new Error('blocked'); store.set(key, String(value)); },
  };
  const log = await import('../js/core/loading-comic-log.js');
  const KEY = log.LOADING_COMICS_READ_KEY;
  assert.equal(KEY, 'suien_remake_loading_comics_read');
  assert.deepEqual(log.readLoadingComicsRead(), [], 'no record reads as nothing read');
  log.recordLoadingComicRead('sumi-cold-tea');
  log.recordLoadingComicRead('restored-17');
  log.recordLoadingComicRead('sumi-cold-tea');
  assert.deepEqual(JSON.parse(store.get(KEY)), ['sumi-cold-tea', 'restored-17'], 'reading order, no duplicates');
  assert.equal(log.hasReadLoadingComic('restored-17'), true);
  assert.equal(log.hasReadLoadingComic('sumi-cloth-fold'), false);
  for (const bad of [undefined, null, 7, '', 'Has Space', '<img>', 'x'.repeat(65)]) log.recordLoadingComicRead(bad);
  assert.deepEqual(JSON.parse(store.get(KEY)), ['sumi-cold-tea', 'restored-17'], 'only id-shaped strings are recorded');
  assert.deepEqual(log.normalizeLoadingComicsRead(['a', 'a', 3, null, 'b', '../x']), ['a', 'b']);
  assert.deepEqual(log.normalizeLoadingComicsRead({ a: true }), []);
  store.set(KEY, '{broken');
  assert.deepEqual(log.readLoadingComicsRead(), [], 'a broken record reads as nothing read');
  log.recordLoadingComicRead('sumi-cloth-fold');
  assert.deepEqual(JSON.parse(store.get(KEY)), ['sumi-cloth-fold'], 'recording again repairs a broken record');
  // Another tab (or a save transfer) may rewrite the record: the next read must see it.
  store.set(KEY, JSON.stringify(['restored-17']));
  assert.deepEqual(log.readLoadingComicsRead(), ['restored-17']);
  // Old saves seed the rotation from their gallery record. Selection and warming alone never consume an episode.
  const options = gameLoadingOptions(null);
  const available = eligibleLoadingComics(LOADING_COMICS, options);
  const original = ['restored-17'];
  assert.deepEqual(log.loadingComicHistory(), original);
  const order = [...original];
  for (let i = 1; i < available.length; i++) {
    const warmed = warmNextLoadingComic(available, options);
    assert.deepEqual(log.loadingComicHistory(), order);
    const chosen = selectLoadingComic(available, options);
    assert.equal(chosen.id, warmed.id);
    assert(!order.includes(chosen.id));
    options.onShown(chosen);
    order.push(chosen.id);
  }
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const id of order) {
      const lastShown = log.loadingComicHistory().at(-1);
      const chosen = selectLoadingComic(available, options);
      assert.notEqual(chosen.id, lastShown, 'an independent gate never repeats the last shown comic when alternatives exist');
      assert.equal(chosen.id, id);
      options.onShown(chosen);
    }
  }
  const unlocked = gameLoadingOptions(everyone, { chapter: 5 });
  assert(!order.includes(selectLoadingComic(LOADING_COMICS, unlocked).id), 'newly eligible unseen comic goes first');
  assert.deepEqual(log.readLoadingComicsRead(), original, 'displaying episodes leaves gallery order intact');
  failing = true;
  assert.deepEqual(log.readLoadingComicsRead(), [], 'blocked storage reads as nothing read');
  assert.doesNotThrow(() => log.recordLoadingComicRead('sumi-cold-tea'), 'blocked storage never breaks the game');
  failing = false;
  delete globalThis.localStorage;
}

// Before a minigame starts (sandboard, camel race; 2026-11-11 owner "ゲーム開始前に漫画付きロードとか挟んでもいい"),
// the same loading screen picks comics by the same rules: in the game, the save's chapter and the people met;
// on a standalone trial page (no save) like the bench preview, the cast is not checked and spoilers stay hidden.
const minigame = save => eligibleLoadingComics(LOADING_COMICS, minigameLoadingOptions(save)).map(c => c.id);
assert.deepEqual(minigame({ ...fresh, chapter: 1 }), initialIds, 'in the game, a minigame uses the initial pool');
for (const chapter of [1, 2, 3, 4, 5]) {
  for (const [label, save] of [['fresh', fresh], ['met naru', { ...fresh, met: { naru: true } }], ['everyone met', everyone]]) {
    assert.deepEqual(minigame({ ...save, chapter }), game(save, chapter), `chapter ${chapter} ${label}: same as the rest of the game`);
  }
}
const trial = minigame(null);
assert.deepEqual(trial, eligibleLoadingComics(LOADING_COMICS, { context: 'craft', chapter: 1 }).map(c => c.id), 'a standalone trial uses the bench preview pool');
assert(trial.length > initialIds.length, 'a trial page has comics to show');
assert(trial.every(id => LOADING_COMICS.find(c => c.id === id).minChapter === 1), 'a trial page never shows a spoiler comic');

console.log(`loading comics spec: PASS (${LOADING_COMICS.length} comics fit the 3:2 frame band; cast-based unlock: fresh game ${initialIds.length}; minigame trial ${trial.length})`);
