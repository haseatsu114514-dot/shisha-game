// 本編に組み込んだ縦画面。旧単体ページの入力比較とは独立して実行する。
import assert from 'node:assert/strict';
import { suite, baseURL } from './support.mjs';
import { assertAxeStuck, flickFromHandle, stanceAt } from './axe_flick_input.mjs';

const root = page => page.locator('[data-test="axe-game"]');
const phase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value);
const handle = page => page.locator('[data-test="axe-pull-handle"]');

async function enter(page, opponent = null, mode = 'practice') {
  await page.evaluate(async ({ opponent, mode }) => {
    const { runAxeThrow } = await import('./js/minigames/axe.js');
    const { showScreen } = await import('./js/core/ui.js');
    showScreen('none', null);
    window.axeTest = runAxeThrow({ host: document.getElementById('stage'), mode, opponent, reducedMotion: !opponent, allowRetry: false });
  }, { opponent, mode });
  await phase(page, 'choice');
}

async function timedGame(page, mode = 'practice', open = () => enter(page, 'hiyori', mode)) {
  const start = new Date('2026-02-01T00:00:00Z');
  await page.clock.install({ time: start });
  await open();
  await page.clock.pauseAt(new Date(+start + 60000));
  const act = action => page.locator(`[data-action="${action}"]`).tap();
  const press = () => page.keyboard.press('Space');
  async function throwAt(x, y) {
    await press();
    await page.clock.runFor(x);
    await press();
    await page.clock.runFor(y);
    await press();
    await press();
    await page.clock.runFor(1650);
    assert.equal(await root(page).getAttribute('data-phase'), 'result');
  }
  return { act, press, throwAt };
}

await suite('axe-rush', async check => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await check(`portrait-${viewport.width}-killshot-and-grip-recovery`, async page => {
      await enter(page);
      const picker = root(page).locator('[data-action="call"]');
      const base = await picker.boundingBox();
      assert(base && base.width >= 44 && base.height >= 40);
      for (const id of ['upper-left', 'upper-right', 'lower-left', 'lower-right', '']) {
        await page.touchscreen.tap(base.x + base.width / 2, base.y + base.height / 2);
        const choice = page.locator(`[data-kill="${id}"]`);
        if (id) {
          const target = await root(page).locator('.board').boundingBox();
          const box = await choice.boundingBox();
          const dx = box.x + box.width / 2 - target.x - target.width / 2;
          const dy = box.y + box.height / 2 - target.y - target.height / 2;
          assert(box.width >= 44 && box.height >= 44);
          assert(Math.abs(dx / target.width - (id.endsWith('left') ? -.20 : .20)) < .01);
          assert(Math.abs(dy / target.height - (id.startsWith('upper') ? -.23 : .23)) < .01);
        }
        await choice.tap();
        assert.equal(await root(page).getAttribute('data-called'), id);
        assert.equal(await root(page).getAttribute('data-player-throws'), '0');
        const next = await picker.boundingBox();
        for (const key of ['x', 'y', 'width', 'height'])
          assert(Math.abs(next[key] - base[key]) <= 1, `killshot hit area moved along ${key}`);
      }
      await stanceAt(page, { touch: true });
      await phase(page, 'power');
      const cue = root(page).locator('.swipe-cue');
      const rest = await handle(page).boundingBox();
      assert.equal(await cue.innerText(), '照準固定');
      const cdp = await page.context().newCDPSession(page);
      const at = { x: rest.x + rest.width / 2, y: rest.y + rest.height / 2, id: 1 };
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at, y: at.y - 60 }] });
        assert.equal(await root(page).getAttribute('data-pulling'), 'true');
        assert.equal(await cue.innerText(), '離して投げる');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      } finally { await cdp.detach(); }
      assert.equal(await root(page).getAttribute('data-pulling'), 'false');
      assert.equal(await cue.innerText(), '照準固定');
      assert(Math.abs((await handle(page).boundingBox()).y - rest.y) <= 1, 'a cancelled swipe keeps the control in its original position');
      assert.equal(await root(page).getAttribute('data-player-throws'), '0');
      await flickFromHandle(page, { touch: true, rise: 65, duration: 1100 });
      await phase(page, 'result');
      assert.equal(await root(page).getAttribute('data-player-throws'), '1');
      await assertAxeStuck(page);
    }, {
      viewport, isMobile: true, hasTouch: true,
      pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
    });
  }

  await check('versus-both-throwers-share-the-lane', async page => {
    const { throwAt } = await timedGame(page, 'versus');
    const field = root(page);
    const hajime = field.locator('.hajime'), hiyori = field.locator('.cut img');
    assert.match(await field.locator('.total').innerText(), /はじめ/);
    assert.match(await field.locator('.rival').innerText(), /ひより/);
    assert((await hajime.boundingBox()).x < (await hiyori.boundingBox()).x);
    await throwAt(900, 900);
    assert.equal(await field.getAttribute('data-actor'), 'player');
    assert.match(await hajime.getAttribute('src'), /hajime_excited/);
    assert.equal(Number(await field.locator('.total strong').textContent()), 6);
    await page.clock.runFor(850);
    assert.equal(await field.getAttribute('data-actor'), 'opponent');
    assert.equal(await field.getAttribute('data-phase'), 'flight');
    assert.match(await hiyori.getAttribute('src'), /hiyori_axe_throw/);
    assert.equal(await field.getAttribute('data-opponent-throws'), '0');
    await page.clock.runFor(900);
    assert.equal(await field.getAttribute('data-opponent-throws'), '1');
    assert.doesNotMatch(await hiyori.getAttribute('src'), /hiyori_axe_throw/);
    await page.clock.runFor(1500);
    assert.equal(await field.getAttribute('data-actor'), 'player');
    assert.equal(await field.getAttribute('data-phase'), 'choice');
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check('extra-choose-maki-on-the-lane', async page => {
    const field = root(page);
    const { act, throwAt } = await timedGame(page, 'versus', async () => {
      await page.evaluate(async () => {
        const { runAxeThrow } = await import('./js/minigames/axe.js');
        const { showScreen } = await import('./js/core/ui.js');
        showScreen('none', null);
        window.axeTest = runAxeThrow({ host: document.getElementById('stage'), extra: true,
          mode: 'practice', opponent: null, division: 'rec', divisions: ['rec'], axes: ['house'], reducedMotion: false });
      });
      const lane = page.locator('.axe-rush');
      await lane.locator('[data-mode="versus"]').tap();
      assert.equal(await lane.locator('dialog[open], .settings, [data-value="adam"]').count(), 0);
      const maki = lane.locator('.rivals [data-value="maki"]');
      await maki.tap();
      await lane.locator('[data-action="tune"]').tap();
      await lane.locator('[data-value="hard"]').tap();
      await page.keyboard.press('Escape');
      assert.equal(await maki.getAttribute('aria-pressed'), 'true');
      assert.match(await lane.locator('.rules-link').innerText(), /むずかしい/);
      await lane.locator('[data-action="start"]').tap();
      await phase(page, 'choice');
    });
    const pose = field.locator('.cut img');
    assert.match(await field.locator('.rival').innerText(), /マキ/);
    assert.match(await pose.getAttribute('src'), /chr_maki_normal/);
    assert.match(await field.locator('.bubble p').innerText(), /先にいきな/);
    await throwAt(900, 900);
    assert.match(await pose.getAttribute('src'), /chr_maki_surprise/);
    assert.match(await field.locator('.bubble p').innerText(), /いい顔してるよ/);
    await page.clock.runFor(850);
    assert.equal(await field.getAttribute('data-actor'), 'opponent');
    assert.match(await pose.getAttribute('src'), /chr_maki_serious/);
    await page.clock.runFor(2500);
    assert.equal(await field.getAttribute('data-opponent-throws'), '1');
    assert.equal(await field.getAttribute('data-phase'), 'choice');
    await act('quit');
    await act('home');
    assert(await page.locator('.axe-rush .home').isVisible());
  }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  await check('normal-score-effects-and-confirm', async page => {
    const { act, press, throwAt } = await timedGame(page);
    // 5点でコンボ開始、ブルで2連続、4点でコンボと強演出が消える。
    for (const [x, score, effect, label, total] of [
      [945, 5, 'five', 'FIVE +5', 5],
      [900, 6, 'bull', 'BULL +6 2 COMBO', 11],
      [1050, 4, 'hit', '+4', 15],
    ]) {
      await throwAt(x, 900);
      const burst = root(page).locator('.burst');
      assert.equal(await burst.getAttribute('aria-label'), label);
      const effects = await burst.evaluate(el => ['five', 'bull', 'kill', 'hit', 'drop'].filter(name => el.classList.contains(name)));
      assert.deepEqual(effects, [effect]);
      assert.equal(await burst.locator('svg .rush-wings').isVisible(), score >= 5);
      const crest = burst.locator('svg .rush-crest');
      assert.equal(await crest.isVisible(), score >= 5);
      assert.equal(await crest.locator('circle').first().isVisible(), effect === 'bull');
      const badge = burst.locator('svg .rush-score text');
      assert(await badge.isVisible());
      assert.equal(await badge.textContent(), `+${score}`);
      assert.deepEqual(await burst.locator('svg .rush-chain text').allTextContents(), score === 6 ? ['2'] : []);
      assert.equal(Number(await root(page).locator('.total strong').textContent()), total);
      await press();
    }
    await act('confirm');
    const result = await page.evaluate(() => window.axeTest);
    assert(result.completed);
    assert.deepEqual(result.throws.map(shot => shot.score), [5, 6, 4]);
    assert.equal(result.total, 15);
    assert.equal(result.stats.bulls, 1);
    assert.equal(result.stats.killshots, 0);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check('killshot-combo-and-confirm', async page => {
    const { act, press, throwAt } = await timedGame(page);
    // 本物の針を止め、左上の青 → ブル → 右下の青と投げる。
    for (const [target, x, y, label] of [
      ['upper-left', 463, 400, 'KILL SHOT +8'],
      [null, 900, 900, 'BULL +6 2 COMBO'],
      ['lower-right', 1337, 1400, 'KILL SHOT +8 3 COMBO'],
    ]) {
      if (target) {
        await act('call');
        await page.locator(`[data-kill="${target}"]`).tap();
      }
      await throwAt(x, y);
      assert.equal(await root(page).locator('.burst').getAttribute('aria-label'), label);
      assert(await root(page).locator('.burst svg').isVisible());
      const bubble = root(page).locator('.bubble p');
      assert(await bubble.evaluate(p => p.scrollHeight <= p.clientHeight + 1));
      assert.doesNotMatch(await bubble.innerText(), /小さ\n[いな]|こほ\nん/);
      await press();
    }
    await act('confirm');
    const result = await page.evaluate(() => window.axeTest);
    assert(result.completed);
    assert.equal(result.total, 22);
    assert.equal(result.stats.killshots, 2);
    assert.equal(result.stats.streak, 3);
    assert.equal(await root(page).count(), 0);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
}, { entry: new URL('?look=vertical', baseURL).href, readySelector: '[data-test="vt-title-new"]' });
