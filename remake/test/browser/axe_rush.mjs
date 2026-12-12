// 本編に組み込んだ縦画面。旧単体ページの入力比較とは独立して実行する。
import assert from 'node:assert/strict';
import { suite, baseURL } from './support.mjs';
import { assertAxeStuck, flickFromHandle, stanceAt } from './axe_flick_input.mjs';

const root = page => page.locator('[data-test="axe-game"]');
const phase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value);
const handle = page => page.locator('[data-test="axe-pull-handle"]');

async function enter(page, opponent = null) {
  await page.evaluate(async opponent => {
    const { runAxeThrow } = await import('./js/minigames/axe.js');
    const { showScreen } = await import('./js/core/ui.js');
    showScreen('none', null);
    window.axeTest = runAxeThrow({ host: document.getElementById('stage'), opponent, reducedMotion: !opponent, allowRetry: false });
  }, opponent);
  await phase(page, 'choice');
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
        await page.locator(`[data-kill="${id}"]`).tap();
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

  await check('killshot-combo-and-confirm', async page => {
    const start = new Date('2026-02-01T00:00:00Z');
    await page.clock.install({ time: start });
    await enter(page, 'hiyori');
    await page.clock.pauseAt(new Date(+start + 60000));
    const act = action => page.locator(`[data-action="${action}"]`).tap();
    const press = () => page.keyboard.press('Space');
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
      await press();
      await page.clock.runFor(x);
      await press();
      await page.clock.runFor(y);
      await press();
      await press();
      await page.clock.runFor(1650);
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
