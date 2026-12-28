import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.env.ARTIFACT_DIR || 'docs/qa/map-facilities-579/placement';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE_PATH || '/usr/bin/chromium' });
const results = [];
try {
  // DS風は廃止（横画面一本化）。以前の DS風2件のうち、動きを減らす設定の横持ちは通常表示で残す。
  for (const [name, viewport, reducedMotion] of [
    ['pc', { width: 1280, height: 900 }, 'no-preference'],
    ['landscape', { width: 844, height: 390 }, 'no-preference'],
    ['landscape-reduced', { width: 844, height: 390 }, 'reduce'],
    ['portrait', { width: 390, height: 844 }, 'no-preference'],
  ]) {
    const context = await browser.newContext({ viewport, reducedMotion, hasTouch: name !== 'pc' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const entry = new URL(process.env.BASE_URL || 'http://127.0.0.1:8123/remake/');
    const portrait = name === 'portrait';
    if (portrait) entry.searchParams.set('look', 'vertical');
    await page.goto(entry.href);
    await page.locator(portrait ? '[data-test="vt-title-new"]' : '[data-test="title-new"]').waitFor();
    await page.locator('#boot').waitFor({ state: 'detached' });
    await page.evaluate(async () => {
      window.R = { core: await import('./js/core/state.js'), map: await import('./js/daily/map.js'), hud: await import('./js/daily/hud.js') };
      R.core.config.bgmVolume = 0; R.hud.initHud({}); R.hud.showHud(true);
      Object.assign(R.core.newGame(), { phase: 'daily', day: 3, seed: 131, weatherSeed: 4 });
      R.core.state.flags._vertical_map_tutorial_done = true;
      R.core.state.flags._award_tutorial = 4; // はじめてのアワードの案内は look_vertical.mjs の担当
      R.shown = 0;
      R.phaseObserver = new MutationObserver(records => {
        const map = records.find(r => r.target.dataset.revealPhase === 'pause')?.target;
        if (map) {
          R.pauseAt = performance.now();
          const visible = selector => {
            const node = map.querySelector(selector), box = node?.getBoundingClientRect();
            return !!box && box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden';
          };
          R.pauseSnapshot = { label: map.querySelector('.map-unlock-notice')?.textContent,
            info: visible('.map-info'), guide: visible('.map-guide'), shown: R.shown };
        }
      });
      R.phaseObserver.observe(document.getElementById('screen'), { subtree: true, attributes: true, attributeFilter: ['data-reveal-phase'] });
      window.reopen = async (options = {}) => {
        if (window.flow) { R.map.interruptMap(null); await window.flow; }
        const saved = JSON.stringify(R.core.state);
        window.flow = R.map.chooseSpot({ ...options, onShown: () => { R.shown++; R.shownAt = performance.now(); } });
        return saved;
      };
      void reopen({ guide: { pin: 'rest', text: '自宅で休もう' } });
    });
    await page.locator('.map:not(.done)').waitFor();
    if (name !== 'pc') assert.equal(await page.locator('#rotate-hint').isVisible(), false, `${name}: the map is playable in its viewport`);
    assert.equal(await page.locator('.newly-revealed').count(), 0, 'first map must not celebrate existing places');
    assert.equal(await page.evaluate(() => R.shown), 1);
    const currentMap = page.locator('.map:not(.done)');
    assert.equal(await currentMap.locator('.map-guide span').innerText(), '自宅で休もう');
    if (portrait) {
      await page.locator('.vt-pin[aria-current="true"]').waitFor({ state: 'attached' });
      assert(await page.evaluate(() => {
        const bounds = id => document.querySelector(`.vt-pin[data-spot="${id}"] .vt-pin-body`).getBoundingClientRect();
        const a = bounds('tonari'), b = bounds('rest');
        // #4771の全体地図では tonari と家は同じ列・別の行に並ぶ。重ならないこと（横か縦に離れていること）を見る。
        return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      }), 'tonari and the home pin are separate at normal zoom');
      await page.evaluate(async () => {
        const { SE } = await import('./js/core/audio.js');
        const cursor = SE.uiCursor;
        window.mapCursorSounds = 0;
        SE.uiCursor = () => { window.mapCursorSounds++; cursor(); };
        const snapshots = window.revealCamera = [];
        new MutationObserver(() => {
          const spot = document.querySelector('.map:not(.done)')?.dataset.revealSpot;
          const transform = document.querySelector('.vt-map-pan')?.style.transform;
          const popped = document.querySelector('.vt-pin.reveal-pop')?.dataset.spot;
          if (spot && transform) snapshots.push({ spot, transform, popped });
        }).observe(document.body, { childList: true, attributes: true, subtree: true,
          attributeFilter: ['data-reveal-spot', 'class', 'style'] });
      });
      const pad = await page.locator('[data-test="vt-dpad"]').boundingBox();
      await page.touchscreen.tap(pad.x + pad.width * 0.86, pad.y + pad.height * 0.5);
      assert.equal(await page.evaluate(() => window.mapCursorSounds), 1, 'one cursor sound per selected destination');
    } else {
      assert.equal(await currentMap.locator('.map-info:empty').count(), 1);
      assert.equal(await currentMap.locator('.map-info').isVisible(), false);
    }
    const saved = await page.evaluate(async () => {
      // K05 supplies a forecast. The reveal must hide this populated panel until the pause ends.
      const { ensureGrowth } = await import('./js/core/growth.js');
      ensureGrowth().nodes.push('K05');
      Object.assign(R.core.state.met, { adam: true, minto: true, sumi: true, tsumugi: true });
      Object.assign(R.core.state.flags, { _cafe_introduced: true, _spot_guide_minto: true });
      return reopen({ notice: '次の予定を確認しよう', guide: { pin: 'choizap', text: '次はちょいZAPへ' } });
    });
    if (portrait) {
      await page.locator('.vt-pin[data-spot="choizap"].reveal-pop').waitFor({ state: 'attached' });
      const snapshots = await page.evaluate(() => window.revealCamera);
      const focused = [];
      for (const id of ['cafe', 'choizap']) {
        const pop = snapshots.findIndex(({ popped }) => popped === id);
        assert(pop >= 0, `${id} pops on the portrait map`);
        const { transform } = snapshots[pop];
        assert(snapshots.slice(0, pop).some(frame => frame.spot === id && !frame.popped && frame.transform === transform),
          `${id}: camera reaches the spot before it appears`);
        focused.push(transform);
      }
      assert.notEqual(focused[0], focused[1], 'the camera pans between unlocks');
      await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
      assert.equal(await page.evaluate(() => JSON.stringify(R.core.state)), saved);
      assert.deepEqual(errors, []);
      // 解放直後の見せ方（#5247）: 演出中に触らなければ、最後の解放スポットが自動で選ばれ、
      // 写真と一文のカードに NEW SPOT の札が出る（状態は変わらない）。
      await page.locator('[data-test="vt-map-unlock-new"]').waitFor({ state: 'attached', timeout: 10000 });
      assert.equal(await page.locator('[data-test="vt-map-unlock-new"]').innerText(), 'NEW SPOT');
      // 選択状態の置き場はモードで違う（行き先モードは dataset.selectedSpot、ピンモードは .sel）ので、
      // 本編の縦マップと look_vertical が読むのと同じ式で見る（CI の fixture サーバではピンモードになる）。
      assert.equal(await currentMap.evaluate(m => m.dataset.selectedSpot || m.querySelector('.map-pins > .spot-pin.sel')?.dataset.spot), 'choizap');
      assert((await page.locator('.vt-dest').innerText()).includes('昼夜営業。入会後すぐ運動。会費の引落なし。体力を使って上限を伸ばす。'), 'the new spot card shows its desc');
      // #5751: 任意の遊び場だけが開いた日は、地図の操作を止めず看板だけを光らせる。
      const playSave = await page.evaluate(() => {
        R.core.state.slot = 1;
        R.core.state.flags._axe_bar_rumor_done = true;
        return reopen();
      });
      await page.locator('.vt-pin.new-activity[data-spot="axe_bar"]').waitFor({ state: 'attached' });
      assert.equal(await currentMap.getAttribute('data-revealing'), null);
      assert.equal(await page.locator('.vt-pin[data-spot="axe_bar"]').getAttribute('aria-current'), 'false');
      assert.equal(await page.locator('.vt-play-preview').count(), 0);
      await page.locator('[data-test="vt-chip-wide"]').tap();
      await page.locator('[data-test="vt-pin-axe_bar"]').tap();
      const demo = page.locator('.vt-dest .vt-play-preview[data-activity="axe"]');
      await demo.waitFor();
      assert.equal(await demo.locator('.map-axe').evaluate(el => getComputedStyle(el).animationName), 'vt-throw');
      const motion = await demo.evaluate(el => ({
        passive: getComputedStyle(el).pointerEvents === 'none' && el.getAttribute('aria-hidden') === 'true',
        afterHit: getComputedStyle(el.querySelector('.map-grip')).animationName,
        endTimes: el.getAnimations({ subtree: true }).map(a => a.effect.getComputedTiming().endTime),
      }));
      assert(motion.passive, 'a preview never takes input from the map');
      assert.equal(motion.afterHit, 'vt-stick', 'the axe settles around the blade after contact');
      assert(motion.endTimes.every(end => end <= 2500), 'the demo ends on its own');
      assert.equal(await page.evaluate(() => JSON.stringify(R.core.state)), playSave, 'the preview has no gameplay cost');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      // 設定を切り替えた次の描画で検査する。実演が自然に終わるのは待たない。
      assert(await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => resolve(matchMedia('(prefers-reduced-motion: reduce)').matches));
      })), 'the browser applied reduced motion');
      assert.equal(await demo.locator('.map-axe').evaluate(el => getComputedStyle(el).animationName), 'none');
      // 待っている間の地図は毎コマの描画をしないので、取り消しは次の1〜2コマで反映される。実演の長さ（最長2.5秒）よりずっと短い5コマまで待つ。
      assert.equal(await demo.evaluate(async el => {
        const left = () => el.getAnimations({ subtree: true }).length;
        for (let i = 0; i < 5 && left(); i++) await new Promise(requestAnimationFrame);
        return left();
      }), 0);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      // #5645: 強制目的地（案内のピン）がある時は、通常の解放演出が終わったら選択を案内先へ戻す。
      await page.evaluate(async () => {
        R.core.state.chapter = 2; R.core.state.slot = 0;
        return reopen({ guide: { pin: 'rest', text: '自宅で休もう' } });
      });
      await page.locator('.map:not(.done)').waitFor();
      await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
      await page.waitForFunction(() => {
        const m = document.querySelector('.map:not(.done)');
        return (m.dataset.selectedSpot || m.querySelector('.map-pins > .spot-pin.sel')?.dataset.spot) === 'rest';
      });
      assert.equal(await page.locator('[data-test="vt-map-unlock-new"]').count(), 0, 'guided destination must not wear the NEW SPOT badge');
      assert.equal(await page.locator('.vt-play-preview, .vt-pin.new-activity').count(), 0, 'no repeated highlight on returning');
      assert.deepEqual(errors, []);
      results.push({ name, unlocks: ['cafe', 'choizap'], cameraBeforePop: true, guidedSelectionRestored: true });
      console.log(`PASS unlock: ${name}`);
      await context.close();
      continue;
    }
    await currentMap.locator('[data-test="map-guide"]').waitFor({ state: 'attached' });
    assert.equal(await currentMap.locator('.map-info').isVisible(), false);
    assert.equal(await currentMap.locator('.map-guide').isVisible(), false);
    assert.equal(await currentMap.locator('.map-notice:not(.map-unlock-notice)').isVisible(), false);
    assert.equal(await page.evaluate(() => R.shown), 1, 'onShown waits for the reveal');
    await page.locator('[data-test="pin-cafe"].newly-revealed').waitFor();
    assert(await currentMap.locator('.map-unlock-notice').isVisible());
    assert.equal(await currentMap.locator('.map-guide').isVisible(), false);
    assert.equal(await page.evaluate(() => JSON.stringify(R.core.state)), saved, 'presentation must not modify save');
    assert.deepEqual(await page.locator('.newly-revealed').evaluateAll(p => p.map(n => n.dataset.spot).sort()), ['cafe', 'choizap']);
    assert.equal(await page.locator('.pin-people').first().evaluate(n => getComputedStyle(n).justifyContent), 'flex-start');
    if (reducedMotion === 'reduce') {
      assert.equal(await page.locator('.newly-revealed .shield').first().evaluate(n => getComputedStyle(n).animationName), 'none');
    } else {
      assert.equal(await page.locator('.newly-revealed .shield').first().evaluate(n => getComputedStyle(n).animationName), 'spot-reveal-pop');
    }
    if (name === 'pc') {
      await page.evaluate(() => document.querySelectorAll('.newly-revealed').forEach(pin => pin.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = 280; })));
      await savePortrait(page, { path: `${out}/unlock-pop.jpg`, type: 'jpeg', quality: 80 });
      await page.evaluate(() => document.querySelectorAll('.newly-revealed').forEach(pin => pin.getAnimations({ subtree: true }).forEach(a => a.play())));
    }
    // After the unlock label, keep a quiet pause before guides and callbacks.
    // Screenshot work may outlast the 450ms phase. Assert the snapshot captured at its real entry.
    await page.waitForFunction(() => R.pauseSnapshot);
    assert.deepEqual(await page.evaluate(() => R.pauseSnapshot), { label: '', info: false, guide: false, shown: 1 });
    await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
    assert(await currentMap.locator('.map-guide').isVisible());
    // #3814: 天気予報は右下の案内箱ではなく GUIDE の中に出す。案内箱は GUIDE 中は空のまま。
    assert.equal(await currentMap.locator('.map-info:empty').count(), 1);
    assert.match(await currentMap.locator('.map-guide-forecast').innerText(), /^明日は(?:晴れ|くもり|雨)$/);
    assert(await currentMap.locator('.map-notice:not(.map-unlock-notice)').isVisible());
    assert.equal(await page.evaluate(() => R.shown), 2);
    assert(await page.evaluate(() => R.shownAt - R.pauseAt >= 400), 'a visible quiet pause precedes follow-up messages');
    const gym = page.locator('[data-test="pin-choizap"]'); await gym.scrollIntoViewIfNeeded(); await gym.click();
    assert(await gym.evaluate(n => n.classList.contains('sel')));
    assert(await currentMap.locator('.map-info[data-test="map-go"]').isVisible());
    await page.waitForFunction(() => !document.querySelector('.newly-revealed'));
    await page.evaluate(() => reopen());
    await page.locator('.map:not(.done)').waitFor();
    assert.equal(await page.locator('.newly-revealed').count(), 0, 'opening map repeats animation');
    await page.evaluate(async () => {
      R.core.state.chapter = 2; R.core.state.flags._axe_bar_rumor_done = true;
      await reopen();
    });
    await page.locator('[data-test="pin-shishark"].newly-revealed').waitFor();
    assert.equal(await page.locator('[data-test="pin-trpg_bar"]').count(), 0, 'chapter 2 alone does not introduce the TRPG bar');
    assert.deepEqual(await page.locator('.newly-revealed').evaluateAll(p => p.map(n => n.dataset.spot).sort()), ['axe_bar', 'shishark']);
    await page.waitForFunction(() => !document.querySelector('.newly-revealed'));
    await page.evaluate(async () => { R.core.state.flags._kuraudo_trpg_introduced = true; await reopen(); });
    await page.locator('[data-test="pin-trpg_bar"].newly-revealed').waitFor();
    assert.deepEqual(await page.locator('.newly-revealed').evaluateAll(p => p.map(n => n.dataset.spot).sort()), ['trpg_bar']);
    await page.evaluate(async () => { R.core.newGame(); await reopen(); });
    await page.locator('.map:not(.done)').waitFor();
    assert.equal(await page.locator('.newly-revealed').count(), 0, 'history leaked to a new game');
    assert.deepEqual(errors, []);
    results.push({ name, firstMapQuiet: true, unlocks: ['choizap', 'cafe', 'axe_bar', 'shishark', 'trpg_bar'], selectionAfterAnimation: true, noRepeat: true, stateUnchanged: true, reducedMotion });
    console.log(`PASS unlock: ${name}`);
    await context.close();
  }
} finally {
  fs.writeFileSync(`${out}/unlocks.json`, JSON.stringify(results, null, 2) + '\n');
  await browser.close();
}
