import assert from 'node:assert/strict';
import path from 'node:path';
import { suite, baseURL } from './support.mjs';
import { LOADING_COMICS } from '../../js/core/loading-comics.js';

// The bench preview picks one eligible comic at random (see selectLoadingComic
// in js/core/loading.js), so expectations are derived from whichever registered
// comic actually appears instead of pinning one episode.
// プレビューは新しいゲームで始まる。#2750（PR #2765）から、新しいゲームは開始時から知っている
// スミさん（上司・LIMEの連絡先）とつむぎ（顔見知り）に会っている。漫画は登場人物（cast）全員に会うと出るので、
// ここに出てよいのは cast がこの2人だけの話。
const MET_AT_START = ['sumi', 'tsumugi'];
const castIds = [...new Set(LOADING_COMICS.flatMap(comic => comic.cast || []))];
const eligibleComics = LOADING_COMICS.filter(comic =>
  comic.panels?.length === 2 &&
  Number.isInteger(comic.minChapter) && comic.minChapter <= 1 &&
  (!comic.contexts || comic.contexts.includes('craft')) &&
  Array.isArray(comic.cast) && comic.cast.every(id => MET_AT_START.includes(id)));
assert(eligibleComics.length > 0, 'At least one registered comic must be eligible for craft at chapter 1 in a fresh game');

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

await suite('loading-craft', async check => {
  for (const [label, viewport] of [['pc', { width: 1280, height: 720 }], ['mobile', { width: 844, height: 390 }]]) {
    await check(label, async page => {
      const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
      assert.equal(await page.locator('.bench').count(), 1, 'Use the actual game bench');
      // 前提そのものを毎回確かめる。出る話は抽選なので、出た話の検査だけでは前提のずれがたまにしか落ちない。
      const met = await page.evaluate(async ids => {
        const [{ state }, { hasMetCharacter }] = await Promise.all([import('./js/core/state.js'), import('./js/core/title-art-unlock.js')]);
        return ids.filter(id => hasMetCharacter(state, id));
      }, castIds);
      assert.deepEqual(met.sort(), [...MET_AT_START].sort(), '新しいゲームで会っているのは、開始時から知っている2人だけ');
      await page.locator('.loading-panels img').first().waitFor();
      assert.equal(await page.locator('.loading-panels img').count(), 2);
      const shownTitle = await page.locator('.loading-comic-title').innerText();
      const comic = eligibleComics.find(entry => entry.title === shownTitle);
      assert(comic, `Shown comic "${shownTitle}" must be a registered comic eligible for craft in a fresh game (met: ${MET_AT_START.join(', ')})`);
      assert.match(await page.locator('.loading-comic').getAttribute('aria-label'), new RegExp(escapeRegExp(comic.title)));
      // The status reads LOADING… until the reading hold opens, then 準備完了 (read both in one step: preparation may finish in between).
      const [ready, statusText] = await page.locator('.loading-gate').evaluate(gate => [gate.classList.contains('is-ready'), gate.querySelector('.loading-status').innerText]);
      assert.equal(statusText, ready ? '準備完了' : 'LOADING…');
      assert.equal(await page.locator('.loading-gate button, .loading-gate progress, .loading-gate figcaption').count(), 0);
      assert.equal(await page.locator('.bench-panel > *').count(), 0, 'No gameplay before preparation');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('.loading-gate').count(), 1, 'Cannot skip the preparation');
      const regions = await page.locator('.loading-panel-art').evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect(), image = node.querySelector('img');
        // The gate's own frame is the desktop portrait column or the real screen on a touch device.
        const frame = node.closest('.loading-gate').getBoundingClientRect();
        return { inside: box.left >= frame.left && box.right <= frame.right && box.bottom <= frame.bottom,
          ratio: box.width / box.height, decoded: image.complete && image.naturalWidth > 0,
          naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
          overflow: getComputedStyle(node).overflow, src: image.getAttribute('src') };
      }));
      const placement = await page.locator('.loading-gate').evaluate(gate => ({
        viewport: gate.classList.contains('is-viewport') && gate.parentElement === document.body,
        column: gate.classList.contains('is-column'),
      }));
      assert.deepEqual(placement, { viewport: true, column: label === 'pc' });
      assert(regions.every(region => region.inside && region.decoded && region.overflow === 'hidden'));
      assert(regions.every(region => Math.abs(region.ratio - 3 / 2) < 0.03), 'Every panel uses the fixed 3:2 display frame');
      // The decoded image must be the shown comic's registered sheet, at its registered size.
      regions.forEach((region, index) => {
        const panel = comic.panels[index];
        const srcTail = panel.src.split('/').slice(-2).join('/');
        assert(region.src.endsWith(srcTail), `Panel ${index} must show the registered ${srcTail}`);
        if (panel.region) {
          assert.equal(region.naturalWidth, panel.region.sourceWidth, `Panel ${index} sheet width matches the registration`);
          assert.equal(region.naturalHeight, panel.region.sourceHeight, `Panel ${index} sheet height matches the registration`);
        }
      });
      // The cropped region keeps its own proportions, letterboxed inside the frame (no stretching).
      const crops = await page.locator('.loading-panel-crop').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width / node.getBoundingClientRect().height));
      crops.forEach((crop, index) => {
        const panel = comic.panels[index];
        const expected = panel.region ? panel.region.width / panel.region.height
          : regions[index].naturalWidth / regions[index].naturalHeight;
        assert(Math.abs(crop - expected) < 0.06, `Panel ${index} crop keeps the registered region proportions (${expected})`);
      });
      await page.locator(".loading-card").evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
      assert.equal(await page.locator('.loading-card').evaluate(node => {
        const matrix = new DOMMatrix(getComputedStyle(node).transform);
        return matrix.b === 0 && matrix.c === 0;
      }), true, 'The comic sheet stays horizontal, including after its entrance');
      await page.locator("#stage").screenshot({ path: path.resolve(`.codex/artifacts/remake-browser/loading-ingame-${label}.png`) });
      const indicator = await page.locator('.loading-status').evaluate(node => {
        const box = node.getBoundingClientRect(), stage = node.closest('.loading-gate').getBoundingClientRect();
        const center = box.left + box.width / 2;
        return { right: stage.right - box.right, bottom: stage.bottom - box.bottom, left: box.left - stage.left,
          inside: box.top > stage.top + stage.height * .8 && Math.abs(center - (stage.left + stage.width / 2)) < stage.width * .2,
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
          animation: getComputedStyle(node.querySelector('.loading-emblem path')).animationName };
      });
      assert(indicator.inside && indicator.left >= 0 && indicator.right >= 0 && indicator.bottom >= 0, 'LOADING sits centred along the bottom');
      if (indicator.reduced) assert.equal(indicator.animation, 'none');
      assert.equal(await page.locator('.loading-emblem path').count(), 3, 'Use the game-specific smoke mark');
      // A shown comic holds for reading; advancing needs a tap/key, then the gate closes.
      await page.locator('.loading-gate.is-ready').waitFor();
      await page.keyboard.press('Enter');
      await page.locator('.loading-gate').waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.querySelector('.bench-panel')?.childElementCount > 0);
      assert.equal(await page.locator('#screen').evaluate(node => node.inert), false);
      assert.equal(await page.locator('.bench').evaluate(node => node.inert), false);
      assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage })), storage);
    }, { viewport, hasTouch: label === 'mobile', isMobile: label === 'mobile', reducedMotion: label === 'mobile' ? 'reduce' : 'no-preference' });
  }
  await check('portrait', async page => {
    // In the real game canvas too, portrait shows the comic at viewport scale with large panels.
    await page.locator('.loading-gate').waitFor();
    await page.locator('.loading-panels img').first().waitFor();
    const layout = await page.evaluate(() => {
      const gate = document.querySelector('.loading-gate');
      const arts = [...document.querySelectorAll('.loading-panel-art')].map(node => node.getBoundingClientRect());
      return {
        viewport: gate.classList.contains('is-viewport') && gate.parentElement === document.body,
        widths: arts.map(box => box.width),
        stacked: arts.length === 2 && arts[1].top >= arts[0].bottom - 2,
        within: arts.every(box => box.right <= window.innerWidth + 1 && box.bottom <= window.innerHeight + 1),
      };
    });
    assert(layout.viewport, 'Portrait renders the gate at viewport scale, outside #stage');
    assert(layout.stacked, 'Portrait stacks the two panels');
    assert(layout.widths.every(width => width >= 280), `Panels must be large in portrait, got ${layout.widths}`);
    assert(layout.within, 'Portrait layout stays within the viewport');
    await page.locator('.loading-gate.is-ready').waitFor();
    await page.keyboard.press('Enter');
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.querySelector('.bench-panel')?.childElementCount > 0);
  }, { viewport: { width: 390, height: 844 } });
  await check('read-record', async page => {
    // The reading record (core/loading-comic-log.js) is written by player-mode gates with record: true
    // when the player moves on from a comic, never by the preview. Real in-game bench entry no longer
    // shows a loading comic gate, while gameLoadingOptions still shows unread comics before any repeat.
    const KEY = 'suien_remake_loading_comics_read';
    const record = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), KEY);
    // The record belongs to player-mode comics; automated browsers keep the
    // old behaviour and write nothing, which the pc/mobile cases above confirm.
    await page.evaluate(() => localStorage.setItem('suien_loading_comics', 'always'));
    const readShown = async () => {
      await page.locator('.loading-gate').waitFor();
      await page.evaluate(() => window.__finishBenchEntry?.());
      await page.locator('.loading-gate.is-ready').waitFor();
      const title = await page.locator('.loading-comic-title').innerText();
      await page.keyboard.press('Enter');
      await page.locator('.loading-gate').waitFor({ state: 'detached' });
      return eligibleComics.find(comic => comic.title === title)?.id ?? `unknown title: ${title}`;
    };
    // Each entry waits past the gap in which a gate goes on with the comic just read (core/loading.js FIXED_GAP_MS).
    const enter = options => page.waitForTimeout(2100).then(() => page.evaluate(async options => {
      const { prepareBenchEntry } = await import('./js/craft/loading.js');
      window.__benchEntry = prepareBenchEntry(new Promise(resolve => { window.__finishBenchEntry = resolve; }), 1, [], options);
      window.__benchEntry.catch(() => {});
    }, options));
    const enterRecorded = () => page.waitForTimeout(2100).then(() => page.evaluate(async () => {
      const [{ withLoading }, { state }, { gameLoadingOptions }] = await Promise.all([
        import('./js/core/loading.js'), import('./js/core/state.js'), import('./js/core/loading-context.js'),
      ]);
      const preparation = new Promise(resolve => { window.__finishBenchEntry = resolve; });
      window.__benchEntry = withLoading(() => preparation, {
        delayMs: 0,
        ...gameLoadingOptions(state, { chapter: 1, record: true }),
      });
      window.__benchEntry.catch(() => {});
    }));
    await readShown();
    assert.equal(await record(), null, 'The bench preview never writes the reading record');
    await enter({ preview: true });
    await readShown();
    assert.equal(await record(), null, 'A preview entry never writes the reading record');
    // Real in-game bench entry (!preview) skips the loading comic gate and resolves with its preparation.
    await enter();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.loading-gate').count(), 0, 'Real bench entry shows no loading comic gate');
    await page.evaluate(() => window.__finishBenchEntry?.('bench-ready'));
    assert.equal(await page.evaluate(() => window.__benchEntry), 'bench-ready');
    assert.equal(await record(), null, 'Real bench entry writes no reading record without a comic');
    const seen = [];
    for (let round = 0; round < eligibleComics.length; round++) {
      await enterRecorded();
      seen.push(await readShown());
      assert.deepEqual(await record(), seen, 'Each comic the player moves on from is recorded, in reading order');
    }
    assert.deepEqual([...seen].sort(), eligibleComics.map(comic => comic.id).sort(), 'Every unlocked comic is shown once before any repeat');
    await enterRecorded();
    assert(seen.includes(await readShown()), 'With everything read, the comics come round again');
    assert.deepEqual(await record(), seen, 'Reading a comic again adds nothing');
    assert.equal(await page.evaluate(() => localStorage.getItem('suien_remake_save')), 'untouched-loading-preview', 'The save slot is never touched');
  }, { viewport: { width: 1280, height: 720 } });
}, {
  readLoadingComics: false,
  entry: new URL('craft-preview.html?loading=comic', baseURL).href,
  readySelector: '.loading-gate',
  initScript: () => localStorage.setItem('suien_remake_save', 'untouched-loading-preview'),
});
