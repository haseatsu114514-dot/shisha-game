// Real production VN/phone UI in isolated PC/touch contexts; fixtures stay in page memory.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const entry = new URL(process.env.BASE_URL || 'http://127.0.0.1:8123/remake/');
entry.searchParams.set('look', 'vertical');
const first = '今日は音を確かめます。', second = '次の言葉も続けます。';
try {
  for (const touch of [false, true]) for (const mode of ['normal', 'auto', 'skip', 'rapid']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const press = async selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    await page.goto(entry.href, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-test="title-new"]').waitFor();
    await page.evaluate(async () => {
      window.A = { core: await import('./js/core/state.js'), vn: await import('./js/vn/engine.js'),
        phone: await import('./js/daily/phone.js'), audio: await import('./js/core/audio.js'), events: [] };
      const s = A.core.newGame(); s.flags._intro_sumi = true; s.met.sumi = true;
      Object.assign(A.core.config, { textSpeed: 2, voiceBlip: true, seVolume: .8, bgmVolume: 0 });
      A.core.config.skipSeenOnly = false; // 未読の台詞も SKIP で送る（既定は既読のみ・#4194）
      A.audio.stopBgm(0); A.audio.applyVolumes();
      for (const id of ['click', 'blip', 'phoneReceive', 'phoneSend', 'doorbell', 'select', 'uiCursor', 'uiDecide', 'perfect']) {
        const native = A.audio.SE[id]; A.audio.SE[id] = (...args) => {
          A.events.push({ id, time: performance.now(), mode: document.body.className }); return native(...args);
        };
      }
      const unlock = document.createElement('button'); unlock.id = 'qa-audio-unlock'; unlock.textContent = 'Audio QA';
      Object.assign(unlock.style, { position: 'fixed', top: '0', left: '0', zIndex: 99999 });
      unlock.onclick = () => { A.audio.unlockAudio(); unlock.remove(); }; document.body.append(unlock);
    });
    await press('#qa-audio-unlock'); await page.evaluate(() => A.audio.preloadSe());
    const texts = mode === 'rapid' ? [first.repeat(3), second.repeat(3)] : [first, second];
    await page.evaluate(({ first, second, rapid }) => {
      if (rapid) A.core.config.textSpeed = 1;
      A.events.length = 0;
      A.run = A.vn.play({ dialogue_id: 'audio573_page_fixture', lines: [
        { speaker: 'sumi', portrait: false, text: first },
        { type: 'sfx', id: 'perfect' }, { speaker: 'sumi', portrait: false, text: second } ] });
    }, { first: texts[0], second: texts[1], rapid: mode === 'rapid' });
    await page.locator('[data-test="vt-text"]').waitFor({ state: 'visible' });
    let skipStart = 0;
    if (mode === 'rapid') {
      // Let the initial 320ms open lock expire while the longer first line is typing.
      await page.waitForTimeout(350);
      for (const text of texts) {
        // The portrait dialogue can split one source line across several pages.
        let shown = '';
        while (shown.length < text.length) {
          await page.waitForFunction(rest => {
            const typing = document.querySelector('.vt-text')?.textContent;
            return typing && rest.startsWith(typing) && typing !== rest && document.querySelector('.vt-next')?.hidden;
          }, text.slice(shown.length));
          await press('[data-test="vt-text"]'); // Complete typing with a real pointer/tap.
          await page.locator('.vt-next:not([hidden])').waitFor();
          shown += await page.locator('[data-test="vt-text"]').textContent();
          assert(text.startsWith(shown), 'rapid advance preserves each page of the line');
          await press('[data-test="vt-text"]'); // Immediately advance the completed page.
        }
        assert.equal(shown, text);
      }
    } else if (mode === 'normal') {
      for (const text of [first, second]) {
        await page.waitForFunction(text => document.querySelector('.vt-text')?.textContent === text && document.querySelector('.vt-next')?.hidden === false, text);
        await press('[data-test="vt-text"]');
      }
    } else {
      if (mode === 'skip') await page.evaluate(() => {
        document.querySelector('[data-test="vt-chip-vn-skip"]').addEventListener('click', () => {
          A.skipStart = A.events.length;
        }, { capture: true, once: true });
      });
      await press(`[data-test="vt-chip-vn-${mode}"]`);
      // Preserve earlier events (including dialogue sfx); only later blips use this boundary.
      if (mode === 'skip') skipStart = await page.evaluate(() => A.skipStart);
    }
    await page.waitForFunction(() => !A.vn.isPlaying(), null, { timeout: 15000 });
    const events = await page.evaluate(() => A.events);
    const clicks = events.filter(e => e.id === 'click').length, blips = events.filter(e => e.id === 'blip').length;
    assert.equal(clicks, 0, `${touch}/${mode} actual advance clicks`);
    const postSkipBlips = mode === 'skip' ? events.slice(skipStart).filter(e => e.id === 'blip').length : null;
    if (mode === 'skip') assert.equal(postSkipBlips, 0, 'SKIP emits no later typing blips'); else assert(blips > 0, `${mode} actual typing blips`);
    assert.equal(events.filter(e => e.id === 'perfect').length, 1, `${mode} production dialogue sfx preserved`);
    assert(!events.some(e => e.id === 'doorbell'), 'dialogue advancing is not entry');
    if (mode === 'normal') {
      await page.evaluate(() => {
        A.events.length = 0;
        A.choiceRun = A.vn.play({ dialogue_id: 'audio573_choice_fixture', lines: [
          { type: 'choice', choices: [{ text: '音を確認する' }, { text: '次の音を確認する' }] } ] });
      });
      await page.locator('[data-test="vt-choice-0"]').waitFor();
      if (touch) await press('[data-test="vt-choice-1"]');
      else {
        await page.keyboard.press('ArrowDown');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.test), 'choice-1');
        await page.keyboard.press('Enter');
      }
      await page.evaluate(() => A.choiceRun);
      const choiceSounds = await page.evaluate(() => A.events.filter(e => ['uiCursor', 'uiDecide', 'select', 'click'].includes(e.id)).map(e => e.id));
      assert.deepEqual(choiceSounds, touch ? ['uiDecide'] : ['uiCursor', 'uiDecide'], 'real VN choice plays the input-specific cues once');
      await page.evaluate(() => {
        const s = A.core.newGame(); Object.assign(s, { phase: 'daily', day: 4, slot: 0 });
        Object.assign(s.flags, { _lime_opened: true, _lime_tut: 1, _intro_sumi: true }); s.met.sumi = true;
        if (!s.contacts.includes('sumi')) s.contacts.push('sumi');
        s.inbox.push({ id: 'audio573_lime_fixture', originId: 'audio573_lime_fixture', day: 4, chapter: 1,
          msg: { id: 'audio573_lime_fixture', sender: 'sumi', type: 'chat', messages: ['音を確認します。'],
            replies: [{ text: '了解です。', response: 'ありがとう。', affinity: 0 }] },
          read: false, done: false, replyState: 'waiting', log: [] });
        A.events.length = 0; A.phoneRun = A.phone.openLime({ sender: 'sumi' });
      });
      const count = () => page.evaluate(() => ({ receive: A.events.filter(e => e.id === 'phoneReceive').length, send: A.events.filter(e => e.id === 'phoneSend').length }));
      await page.locator('[data-test="sheet-reply-0"]').waitFor();
      // 開いた時点で届いていた未読は、履歴と同じく音を鳴らさずにまとめて出す（#5311・2026-12-13 オーナー指摘）
      assert.deepEqual(await count(), { receive: 0, send: 0 }, 'backlog opens silently');
      await press('[data-test="sheet-reply-0"]');
      await page.locator('[data-test="sheet-phone-next"]').waitFor();
      // 返事の送信音と、開いた後に届く相手の返事の受信音は1回ずつ鳴る
      const spoken = await count(); assert.deepEqual(spoken, { receive: 1, send: 1 });
      const beforeNext = await page.evaluate(() => A.events.filter(e => e.id === 'click').length);
      await press('[data-test="sheet-phone-next"]');
      assert.equal(await page.evaluate(() => A.events.filter(e => e.id === 'click').length), beforeNext + 1, 'real phone-next preserves UI click');
      await press('[data-test="sheet-lime-chat-sumi"]');
      await page.locator('[data-test="sheet-phone-next"]').waitFor(); assert.deepEqual(await count(), spoken, 'history reopen is silent');
      await press('[data-test="sheet-phone-next"]'); await press('[data-test="sheet-phone-close"]'); await page.evaluate(() => A.phoneRun);
      console.log(JSON.stringify({ touch, phone: spoken, historyReplaySounds: 0 }));
      const legacy = await page.evaluate(async () => {
        const core = A.core;
        // Existing save_load.mjs representative pre-schema-6 format; no new fields.
        const old = { schema: 5, chapter: 1, phase: 'daily', day: 15, slot: 1, money: 1000000, stamina: 60,
          seed: 1234, weatherSeed: 4,
          stats: { technique: 10, sense: 30, guts: 50, charm: 70, insight: 90 },
          statXp: { technique: .5, sense: .75, guts: 1, charm: 1.5, insight: 2 },
          flags: { _confession_due: 'mashiro', _confession_wait: 'mashiro', _qa_preserved: true },
          story: { minto: 6, adam: 5 }, flavors: ['double_apple', 'lemon'],
          lovers: ['mashiro'], lovePts: { mashiro: 4 }, loveLevel: { mashiro: 2 },
          tournament: { attempts: 2, lastRank: null },
          reel: { seed: 4321, count: 3, pending: [], introDone: true } };
        const raw = JSON.stringify(old); localStorage.setItem(core.SAVE_KEY, raw);
        A.events.length = 0; const restored = core.load();
        const ui = await import('./js/core/ui.js');
        await ui.setBg('../assets/backgrounds/bg_home.png', { instant: true });
        return { schema: restored.schema, expectedSchema: core.SCHEMA, day: restored.day, money: restored.money,
          marker: restored.flags._qa_preserved, originalPreserved: localStorage.getItem(core.SAVE_KEY) === raw,
          sounds: A.events.filter(e => ['doorbell', 'phoneReceive', 'phoneSend'].includes(e.id)).length };
      });
      assert.equal(legacy.schema, legacy.expectedSchema); assert.equal(legacy.day, 14);
      assert.equal(legacy.money, 999999); assert(legacy.marker && legacy.originalPreserved);
      assert.equal(legacy.sounds, 0, 'legacy load plus cue-free resume background is silent');
      console.log(JSON.stringify({ touch, legacySchema5Resume: 'PASS', replayedEntryOrPhoneSounds: 0 }));
      await page.evaluate(async () => {
        const s = A.core.newGame(); Object.assign(s, { phase: 'daily', day: 4, slot: 0, money: 30000, stamina: 100 });
        Object.assign(s.flags, { _morning_4: true, _vertical_map_tutorial_done: true, _award_tutorial: 4, _lime_tut: 1, _lime_opened: true,
          _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true });
        A.map = await import('./js/daily/map.js'); A.tonari = await import('./js/daily/tonari.js');
        A.events.length = 0;
        A.mapRun = A.map.chooseSpot({}).then(id => { A.chosenSpot = id; if (id === 'tonari') A.tonariRun = A.tonari.tonariMenu(); });
      });
      await page.locator('[data-test="vt-pin-tonari"]').waitFor();
      // 選ばれているピンを押すとそのまま入るので、地図の最初の選択が tonari でない時だけピンで選び直す（support.mjs の pickMapPin と同じ）
      await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]'));
      if (await page.locator('.vt-pin[data-spot="tonari"]').getAttribute('aria-current') !== 'true') await press('[data-test="vt-pin-tonari"]');
      await page.waitForFunction(() => document.querySelector('.vt-pin[aria-current="true"]')?.dataset.spot === 'tonari');
      await press('[data-test="vt-a"]'); await page.locator('[data-test="vt-tonari-customer"]').waitFor();
      await page.waitForFunction(() => A.events.filter(e => e.id === 'doorbell').length === 1);
      assert.equal(await page.evaluate(() => A.chosenSpot), 'tonari');
      await press('[data-test="vt-chip-back"]'); await page.evaluate(() => A.tonariRun);
      assert.equal(await page.evaluate(() => A.events.filter(e => e.id === 'doorbell').length), 1);
      console.log(JSON.stringify({ touch, actualMapToTonariMenu: 'PASS', entryBells: 1 }));
    }
    assert.deepEqual(errors, [], 'no production page errors');
    console.log(JSON.stringify({ touch, mode, clicks, blips, postSkipBlips, status: 'PASS', fixture: 'page-memory production VN/phone; not a full chapter run' }));
    await context.close();
  }
} finally { await browser.close(); }
