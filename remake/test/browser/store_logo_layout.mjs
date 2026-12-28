// #574: 縦地図の看板、選択、入店を取りやめた時の進行とセーブ。
import assert from 'node:assert/strict';
import { portraitOptions, suite, storageSnapshot } from './support.mjs';

const brands = ['adam', 'axe_bar', 'c_station', 'choizap', 'minto', 'naru', 'shop', 'tonari'];

async function selectPin(page, id, touch) {
  const press = button => touch ? button.tap() : button.click();
  await press(page.locator('[data-test="vt-chip-wide"]'));
  await page.locator('.vt-map.overview').waitFor();
  await press(page.locator(`[data-test="vt-pin-${id}"]`));
  const pin = page.locator(`.vt-pin[data-spot="${id}"][aria-current="true"]`);
  await pin.waitFor({ state: 'attached' });
  assert.equal(await page.locator('#screen > .map:not(.done)').getAttribute('data-selected-spot'), id);
  return pin;
}

async function assertBrands(page) {
  // 縦地図ではジムと斧投げBarにもロゴを使う。未解禁の行き先や二重表示も見逃さない。
  await page.locator('.vt-shell[data-scene="map"] .vt-pin[data-spot="shop"] .store-logo').waitFor();
  const ids = await page.locator('.vt-pin .store-logo').evaluateAll(nodes => nodes.map(n => n.dataset.storeLogo).sort());
  assert.deepEqual(ids, brands);
}

await suite('store-logo-layout', async check => {
  for (const [device, viewport, touch] of [
    ['touch', portraitOptions.viewport, true],
    ['pc', { width: 320, height: 568 }, false],
  ]) for (const [tod, slot] of [['day', 0], ['night', 1]]) {
    await check(`${device}-${tod}`, async page => {
      await page.evaluate(async ({ slot }) => {
        const core = await import('./js/core/state.js'), ui = await import('./js/core/ui.js');
        const map = await import('./js/daily/map.js'), hud = await import('./js/daily/hud.js');
        const fixture = core.newState();
        Object.assign(fixture, { schema: 11, phase: 'daily', day: 4, slot, money: 30000, seed: 574 });
        for (const id of ['naru', 'adam', 'minto', 'rio', 'tsumugi']) fixture.met[id] = true;
        Object.assign(fixture.flags, { _spot_guide_naru: true, _spot_guide_adam: true, _spot_guide_minto: true, _vertical_map_tutorial_done: true });
        localStorage.setItem(core.SAVE_KEY, JSON.stringify(fixture));
        core.load(); // Synthetic pre-schema12 save, through the real migration path.
        hud.initHud({}); hud.showHud();
        window.L = { core, ui, map, pending: null, moves: 0 };
        L.open = () => {
          map.interruptMap(null); ui.dropRetired();
          L.pending = map.chooseSpot({ eventPin: 'c_station', onBeforeGo: () => { L.moves++; return false; } });
        };
        L.open();
      }, { slot });
      await assertBrands(page);
      await page.locator('.vt-pin img').evaluateAll(images => Promise.all(images.map(i => i.decode())));
      const storage = await storageSnapshot(page);
      const state = await page.evaluate(() => JSON.stringify(L.core.state));
      const measurements = await page.evaluate(() => {
        const box = node => node.getBoundingClientRect();
        const overlap = (a, b) => Math.min(a.right, b.right) > Math.max(a.left, b.left) + .5
          && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + .5;
        return [...document.querySelectorAll('.vt-pin:has(.store-logo)')].map(pin => {
          const logo = pin.querySelector('.store-logo'), r = box(logo), s = box(pin.querySelector('.vt-pin-sign'));
          const decorations = [...pin.querySelectorAll('.vt-pin-faces,.vt-pin-badge')];
          return { id: pin.dataset.spot, centerError: Math.abs(r.x + r.width / 2 - s.x - s.width / 2),
            clear: decorations.every(n => !overlap(r, box(n))) && decorations.every((a, i) => decorations.slice(i + 1).every(b => !overlap(box(a), box(b)))),
            contained: r.top >= s.top && r.bottom <= s.bottom,
            loaded: logo.querySelector('img').naturalWidth > 0 };
        });
      });
      assert.deepEqual(measurements.map(m => m.id).sort(), brands);
      assert(measurements.every(m => m.centerError < .1), JSON.stringify(measurements));
      assert(measurements.every(m => m.clear && m.contained && m.loaded));
      // 全体表示から実際の看板を選び、選択後もロゴが中心にあることを確認する。
      for (const id of ['shop', 'minto', 'c_station']) {
        const pin = await selectPin(page, id, touch);
        assert(await pin.evaluate(n => {
          const l = n.querySelector('.store-logo').getBoundingClientRect(), s = n.querySelector('.vt-pin-sign').getBoundingClientRect();
          return Math.abs(l.x + l.width / 2 - s.x - s.width / 2) < .1;
        }));
      }
      // Vetoed entry must keep the map and resources.
      const go = page.locator('[data-test="vt-a"]');
      if (touch) await go.tap(); else await go.click();
      assert.equal(await page.locator('.vt-shell[data-scene="map"] .vt-map').count(), 1);
      assert.equal(await page.evaluate(() => L.moves), 1);
      assert.equal(await page.evaluate(() => JSON.stringify(L.core.state)), state);
      assert.deepEqual(await storageSnapshot(page), storage);
      // Current-schema re-save and reload retain the same map rendering.
      const previous = await page.locator('[data-test="vt-pin-shop"]').elementHandle();
      await page.evaluate(() => { L.core.save(); L.core.load(); L.open(); });
      await previous.waitForElementState('hidden');
      await assertBrands(page);
      // No logo/name disclosure before the existing unlock condition is met.
      await page.evaluate(() => { delete L.core.state.flags._spot_guide_naru; L.open(); });
      await page.locator('[data-test="vt-pin-c_station"]').waitFor({ state: 'detached' });
      await page.locator('[data-test="vt-pin-shop"]').waitFor();
      assert.equal(await page.locator('.vt-pin[data-spot="c_station"]').count(), 0);
      // Leave a useful final screenshot with all brands unlocked.
      await page.evaluate(() => { L.core.state.flags._spot_guide_naru = true; L.open(); });
      await page.locator('.vt-pin[data-spot="c_station"] .store-logo').waitFor();
      // Exercise each real text mode before returning to the same map.
      // Short synthetic dialogue avoids claiming a chapter playthrough.
      if (tod === 'day') for (const mode of ['normal', 'auto', 'skip']) {
        const saved = await storageSnapshot(page);
        await page.evaluate(async mode => {
          const vn = await import('./js/vn/engine.js');
          // skipモードは未読の1行をSKIPで流す前提。SKIP既定が既読のみ（#4214 U-08）になったため、検査では「全部」に設定する。
          L.core.config.skipSeenOnly = false;
          L.core.config.textSpeed = 4; L.finished = false;
          L.dialogue = vn.play({ dialogue_id: `logo_layout_${mode}`, lines: [{ speaker: '', text: '地図へ戻る。' }] })
            .then(() => { L.finished = true; });
        }, mode);
        await page.locator('.vt-shell[data-scene="vn"] .vt-text').waitFor();
        if (mode === 'normal') {
          await page.locator('.vt-next:not([hidden])').waitFor();
          await page.waitForTimeout(350); // 会話を開いた直後の誤送り防止（320ms）を過ぎてから押す。
          if (touch) await page.locator('.vt-text').tap(); else await page.keyboard.press('Enter');
        } else {
          const button = page.locator(`[data-test="vt-chip-vn-${mode}"]`);
          if (touch) await button.tap(); else await button.click();
        }
        await page.waitForFunction(() => L.finished);
        await assertBrands(page);
        const after = await storageSnapshot(page);
        const seenKey = 'suien_remake_seen_dialogue_lines';
        if (mode !== 'skip') {
          assert(JSON.parse(after.local[seenKey] || '[]').some(key => key.includes(`logo_layout_${mode}`)));
        } else {
          assert.equal(after.local[seenKey], saved.local[seenKey]);
        }
        // Reading dialogue intentionally persists its seen-line marker; map and save storage still stay unchanged.
        delete saved.local[seenKey];
        delete after.local[seenKey];
        assert.deepEqual(after, saved);
      }
    }, { viewport, isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' });
  }

  await check('c-station-fallback-portrait', async page => {
    // A successful response with corrupt image bytes exercises the real error handler.
    await page.route('**/assets/ui/store_logos/map/c-station.webp', route => route.fulfill({
      status: 200, contentType: 'image/webp', body: 'invalid image',
    }));
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js'), map = await import('./js/daily/map.js');
      const hud = await import('./js/daily/hud.js');
      core.newGame(); Object.assign(core.state, { phase: 'daily', day: 4, slot: 0, money: 30000 });
      core.state.met.naru = true; core.state.flags._spot_guide_naru = true; core.state.flags._vertical_map_tutorial_done = true;
      hud.initHud({}); hud.showHud();
      window.F = { core, moves: 0, pending: map.chooseSpot({ onBeforeGo: () => { F.moves++; return false; } }) };
      await document.fonts.ready;
    });
    const pin = await selectPin(page, 'c_station', true);
    const fallback = pin.locator('.store-logo.missing');
    await fallback.waitFor();
    const assertReadable = async (logo, name, width) => {
      const layout = await logo.evaluate(node => {
        const box = node.getBoundingClientRect(), shield = node.closest('.vt-pin-sign').getBoundingClientRect();
        // 折り直した文字（core/phrase-wrap.js）は <wbr> を挟んだ断片になる。幅のない <wbr> は数えず、文字の行だけを測る。
        const range = document.createRange(), lines = [];
        const texts = document.createTreeWalker(node.firstElementChild, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) { range.selectNodeContents(texts.currentNode); lines.push(...range.getClientRects()); }
        const inside = (r, outer) => r.left >= outer.left - 1 && r.right <= outer.right + 1
          && r.top >= outer.top - 1 && r.bottom <= outer.bottom + 1;
        return { text: node.textContent, width: parseFloat(node.style.width), signWidth: shield.width, font: parseFloat(getComputedStyle(node).fontSize),
          lines: lines.length, visible: lines.length > 0 && lines.every(r => r.width > 0 && r.height > 0),
          contained: inside(box, shield) && lines.every(r => inside(r, box)),
          unclipped: node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight,
          images: node.querySelectorAll('img').length };
      });
      assert.equal(layout.text, name);
      if (width) assert.equal(layout.width, width);
      else assert(Math.abs(layout.width - layout.signWidth * 108 / 116) < .1, JSON.stringify(layout)); // 看板の左右の余白を除いた幅。
      assert.equal(layout.font, 12, 'Fallback text keeps its normal readable size');
      if (width === 82) assert.equal(layout.lines, 1);
      if (width === 68) assert(layout.lines > 1, JSON.stringify(layout));
      assert(layout.visible && layout.contained && layout.unclipped && layout.images === 0, JSON.stringify(layout));
      assert.equal(await logo.getAttribute('aria-label'), `${name}のロゴ`);
    };
    await assertReadable(fallback, 'C.STATION');
    assert.equal(await page.locator('[data-test="vt-map-name"] b').textContent(), 'C.STATION');
    assert.match(await pin.locator('.vt-pin-hit').getAttribute('aria-label'), /C\.STATION/);
    const loaded = page.locator('[data-store-logo="naru"]');
    await loaded.locator('img').evaluate(image => image.decode());
    assert.equal(await loaded.evaluate(node => !node.classList.contains('missing') && node.textContent === ''), true);
    const storage = await storageSnapshot(page), state = await page.evaluate(() => JSON.stringify(F.core.state));
    await page.locator('[data-test="vt-a"]').tap();
    assert.equal(await page.evaluate(() => F.moves), 1);
    assert.equal(await page.evaluate(() => JSON.stringify(F.core.state)), state);
    assert.deepEqual(await storageSnapshot(page), storage);
    // 縦地図の看板は画面に合わせて伸縮する。部品単位の折り返しは元の2サイズで確認する。
    for (const [id, name, width, height] of [['c_station', 'C.STATION', 82, 46], ['ch2_c_station', 'C.STATION 柚ヶ谷店', 68, 42]]) {
      await page.evaluate(async ({ id, width, height }) => {
        const { storeLogo } = await import('./js/core/store-logos.js');
        const frame = document.createElement('div');
        frame.className = 'vt-pin-sign logo';
        frame.style.cssText = `position:fixed;top:0;left:0;width:${width + 4}px;height:${height + 4}px`;
        frame.append(storeLogo(id, { width, height, mapPin: true }));
        document.body.append(frame);
      }, { id, width, height });
      const frame = page.locator('body > .vt-pin-sign');
      const label = frame.locator('.store-logo.missing');
      await label.waitFor();
      await assertReadable(label, name, width);
      await frame.evaluate(node => node.remove());
    }
  }, { reducedMotion: 'reduce' });
});
