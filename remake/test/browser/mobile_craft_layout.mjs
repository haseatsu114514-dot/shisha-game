import { aimFoil, startFoil } from './foil_input.mjs';
import assert from 'node:assert/strict';
import { suite } from './support.mjs';

await suite('mobile-craft-layout', async check => {
  for (const viewport of [{ width: 852, height: 393 }, { width: 1280, height: 591 }, { width: 1280, height: 720 }]) {
    await check(`pack-and-impact-${viewport.width}x${viewport.height}`, async page => {
      await page.evaluate(async () => {
        (await import('./js/core/state.js')).newGame();
        const session = await import('./js/craft/session.js');
        window.mobileCS = session.newSession('rehearsal');
        mobileCS.equip.hms = 'tanukish_lid';
        mobileCS.mix = { double_apple: 10, mint: 2 };
        await session.openBench(mobileCS).ready;
        void (await import('./js/craft/steps.js')).stepPack(mobileCS);
      });
      await page.locator('.pack-confirm').waitFor();
      const boxes = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect().toJSON();
        return { panel: box('.bench-panel'), parts: ['.pack-aroma','.pack-vessel','.pack-caption','.pack-choices','.pack-footer'].map(box),
          caption: (()=>{const n=document.querySelector('.pack-caption'); return [n.scrollHeight,n.clientHeight];})() };
      });
      const { panel, parts } = boxes;
      for (const r of parts) assert(r.left >= panel.left - 1 && r.right <= panel.right + 1 && r.top >= panel.top - 1 && r.bottom <= panel.bottom + 1, JSON.stringify(boxes));
      for (let i=0;i<parts.length;i++) for(let j=i+1;j<parts.length;j++) {
        const a=parts[i], b=parts[j];
        assert(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `overlap ${i}/${j}: ${JSON.stringify(boxes)}`);
      }
      assert(boxes.caption[0] <= boxes.caption[1] + 1, 'selected explanation must be visible');
      await page.locator('[data-test="opt-fluffy"]').click();
      assert.match(await page.locator('.pack-caption').textContent(), /ふんわり/);
      await page.locator('.pack-confirm').click();
      for (const [step, selector] of [['holes','.foil'],['heat','.stove']]) {
        await page.evaluate(async step => {
          const session = await import('./js/craft/session.js');
          await session.openBench(mobileCS).ready;
          if(step === 'holes') void (await import('./js/craft/holes.js')).runHoles(mobileCS);
          else void (await import('./js/craft/heat.js')).runHeat(mobileCS);
        }, step);
        if(step === 'holes') await startFoil(page);
        await page.locator(selector).waitFor();
        if (step === 'holes') {
          const hint = page.locator('[data-test="hole-depth-hint"]');
          assert.equal(await hint.textContent(), '同じ長さで押し続けると、穴の大きさが揃う。');
          const geometry = await hint.evaluate(node => {
            const hint = node.getBoundingClientRect().toJSON(), panel = node.closest('.bench-panel').getBoundingClientRect().toJSON();
            const controls = [...node.parentNode.querySelectorAll('button')].map(b => b.getBoundingClientRect().toJSON());
            return { hint, panel, controls, fits: node.scrollHeight <= node.clientHeight + 1 };
          });
          assert(geometry.fits && geometry.hint.top >= geometry.panel.top && geometry.hint.bottom <= geometry.panel.bottom, JSON.stringify(geometry));
          assert(geometry.controls.every(b => b.top >= geometry.hint.bottom - 1), 'depth hint must not overlap controls');
          // 実際に目印で長押しし、大きい穴の直後にも針が動き、盤面が拡大・停止しないことを確認する。
          await aimFoil(page);
          const button = page.locator('[data-test="hole-punch"]');
          const base = await page.locator('.foil').evaluate(node => getComputedStyle(node).transform);
          // 標準の上限 300ms には、その一台の腕前・体調の速度補正が掛かる。
          const limit = await page.evaluate(async () => {
            const { skill } = await import('./js/craft/common.js');
            return Math.ceil(300 * skill.slow(mobileCS));
          });
          await button.dispatchEvent('pointerdown');
          const large = page.locator('.foil-hole.large');
          await page.clock.runFor(limit - 1);
          assert.equal(await large.count(), 0, 'no automatic punch before the hold limit');
          await page.clock.runFor(18);
          assert.equal(await large.count(), 1, 'a long press must automatically open a large hole');
          await button.dispatchEvent('pointerup');
          const frames = [];
          for (let i = 0; i < 4; i++) {
            frames.push(await page.evaluate(() => {
              const cursor = document.querySelector('[data-test="hole-needle"]');
              const foil = document.querySelector('.foil');
              return {
                position: cursor.style.left + ',' + cursor.style.top,
                transform: getComputedStyle(foil).transform,
                stop: Number(document.querySelector('.bench').dataset.hitStopUntil || 0) > performance.now(),
                zoom: foil.getAnimations().some(a => a.effect.getKeyframes().some(f => f.scale)),
              };
            }));
            await page.clock.runFor(16);
          }
          assert.equal(await large.count(), 1, 'releasing after auto-punch must not add another hole');
          await page.clock.resume();
          assert.equal(new Set(frames.map(f => f.position)).size, 4, 'needle must keep moving after a large hole');
          assert(frames.every(f => f.transform === base && !f.stop && !f.zoom), JSON.stringify(frames));
        }
        const impact = await page.locator(selector).evaluate(async node => {
          const fx = await import('./js/craft/fx.js');
          const base = getComputedStyle(node).transform;
          const width = node.getBoundingClientRect().width;
          fx.hitStop(node);
          const animation = node.getAnimations().find(a => a.effect.getKeyframes().some(f => f.scale));
          animation.pause(); animation.currentTime = 40;
          const during = getComputedStyle(node).transform, ratio = node.getBoundingClientRect().width / width;
          animation.finish();
          return { base, during, after: getComputedStyle(node).transform, ratio };
        });
        assert.equal(impact.during, impact.base, `${step} must retain layout transform during impact`);
        assert.equal(impact.after, impact.base);
        assert(impact.ratio >= 1 && impact.ratio <= 1.05, JSON.stringify(impact));
      }
    }, { viewport, hasTouch: true, isMobile: true });
  }
});
