import assert from "node:assert/strict";
import path from "node:path";
import { suite, baseURL } from "./support.mjs";

await suite("loading-gate", async check => {
  for (const [label, viewport] of [["pc", { width: 1280, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    await check(label, async page => {
      const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
      await page.locator('[data-demo="comic"]').click();
      await page.locator('.loading-gate').waitFor();
      assert.equal(await page.locator('#underlying').evaluate(node => node.closest('.demo-scene').inert), true);
      await page.locator('.loading-panels img').first().waitFor();
      assert.equal(await page.locator('.loading-panels img').count(), 2);
      assert.equal(await page.locator('.loading-status').innerText(), 'LOADING…');
      assert.equal(await page.locator('.loading-comic-title').innerText(), '２コマ漫画・配置確認');
      // Per-comic one-line note and live text bubbles overlaid on the art (typo-fixable dialogue).
      assert.match(await page.locator('.loading-comic-caption').innerText(), /一行解説/);
      assert.equal(await page.locator('.loading-bubble').count(), 2);
      assert.match(await page.locator('.loading-bubble').first().innerText(), /テキスト台詞1/);
      assert.equal(await page.locator('.loading-gate button, .loading-gate progress, .loading-gate figcaption').count(), 0);
      await page.screenshot({ path: path.resolve(`.codex/artifacts/remake-browser/loading-comic-${label}.png`) });
      const boxes = await page.locator('.loading-panels img').evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect();
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, natural: node.naturalWidth };
      }));
      assert(boxes.every(box => box.natural > 0 && box.width > 0 && box.left >= 0 && box.right <= viewport.width && box.top >= 0 && box.bottom <= viewport.height));
      assert(boxes[0].bottom < boxes[1].top, "Panels read from top to bottom");
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.loading-gate').evaluate(node => node === document.activeElement), true);
      // Pending-phase input blocking is covered deterministically by input-held-until-ready.
      // When a comic is shown, preparation finishing opens a reading hold; a click advances past it.
      await page.evaluate(() => { window.clicksBehindGate = 0; window.addEventListener('click', () => { window.clicksBehindGate++; }, { once: true }); });
      await page.locator('.loading-gate.is-ready').waitFor();
      assert.equal(await page.locator('.loading-proceed').evaluate(node => getComputedStyle(node).opacity !== '0'), true, 'The reading prompt appears');
      assert.equal(await page.locator('.loading-status').innerText(), '準備完了', 'The status says loading has finished');
      assert.equal(await page.locator('.loading-proceed').innerText(), 'タップで進む', 'The prompt names no keyboard key, on any screen');
      const target = await page.locator('.loading-status').boundingBox();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
      await page.mouse.down();
      assert.equal(await page.locator('.loading-gate.is-ready').count(), 1, 'Keep the gate under the finger until release');
      await page.mouse.up();
      await page.locator('.loading-gate').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#underlying').evaluate(node => node.closest('.demo-scene').inert), false);
      assert.match(await page.locator('#result').textContent(), /準備完了/);
      assert.equal(await page.evaluate(() => window.clicksBehindGate), 0, 'Gate clicks must not reach gameplay handlers');
      assert.equal(await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } })), storage);
    }, { viewport });
  }
  await check("portrait-paper-margins", async page => {
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
      const panels = [{ src, alt: "one", paper: [12, 0, 18, 0] }, { src, alt: "two", paper: [0, 20, 0, 10] }];
      const comics = [{ id: "margins", title: "余白の違うコマ", minChapter: 1, panels }];
      window.paperGate = withLoading(() => new Promise(resolve => { window.finishPaper = resolve; }),
        { host: document.querySelector("#loading-demo"), delayMs: 0, comics });
    });
    await page.locator(".loading-panels img").first().waitFor();
    const [top, bottom] = await page.locator(".loading-panels figure").evaluateAll(figures => figures.map(figure => {
      const frame = figure.getBoundingClientRect(), art = figure.querySelector("img").getBoundingClientRect();
      const scale = 300 / art.width;
      const cropped = [frame.left - art.left, frame.top - art.top, art.right - frame.right, art.bottom - frame.bottom];
      return { left: frame.left, width: frame.width, paper: cropped.map(value => Math.round(value * scale) || 0) };
    }));
    assert.equal(top.left, bottom.left);
    assert.equal(top.width, bottom.width);
    assert.deepEqual(top.paper, [12, 0, 18, 0]);
    assert.deepEqual(bottom.paper, [0, 20, 0, 10]);
    await page.evaluate(() => window.finishPaper());
    await page.locator(".loading-gate.is-ready").waitFor();
    await page.keyboard.press("Enter");
    await page.evaluate(() => window.paperGate);
  }, { viewport: { width: 320, height: 568 } });
  await check("input-held-until-ready", async page => {
    await page.evaluate(async () => {
      const { withLoading } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>';
      const comics = [{ id: 'input-held', title: 'input-held', minChapter: 1,
        panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }];
      let started;
      const preparationStarted = new Promise(resolve => { started = resolve; });
      window.clicksBehindGate = 0;
      window.addEventListener('click', () => { window.clicksBehindGate++; }, { once: true });
      withLoading(({ report }) => new Promise(resolve => {
        window.__reportLoading = report;
        window.__releaseLoadingGate = resolve;
        started();
      }), { host, delayMs: 0, comics }).then(() => {}, () => {});
      await preparationStarted;
    });
    assert.equal(await page.locator('.loading-gate').count(), 1);
    assert.equal(await page.locator('.loading-gate.is-ready').count(), 0);
    // The preparation stays held by the test, so waiting for the comic to render
    // first is safe — and keeps the layout shift from the panel pop-in out of
    // the click's way.
    await page.locator('.loading-panels img').first().waitFor();
    assert.equal(await page.locator('.loading-panels img').count(), 2);
    await page.locator('.loading-status').click();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.loading-gate').count(), 1, 'Input must not skip preparation');
    assert.equal(await page.evaluate(() => window.clicksBehindGate), 0);
    const status = page.locator('.loading-status');
    assert.equal(await status.getAttribute('data-percent'), null, 'No percentage before the first count');
    for (const [done, shown] of [[1, 5], [12, 60], [8, 60], [20, 99]]) {
      await page.evaluate(done => window.__reportLoading(done, 20), done);
      assert.equal(await status.getAttribute('data-percent'), shown + '%');
      const fill = await page.locator('.loading-bar-fill').evaluate(node =>
        node.getBoundingClientRect().width / node.parentNode.getBoundingClientRect().width);
      assert(Math.abs(fill * 100 - shown) < .1, 'The gauge and percentage update together without going backwards');
    }
    await page.evaluate(() => window.__releaseLoadingGate());
    await page.locator('.loading-gate.is-ready').waitFor();
    assert.equal(await page.locator('.loading-proceed').evaluate(node => getComputedStyle(node).opacity !== '0'), true, 'The reading prompt appears');
    assert.equal(await page.locator('.loading-gate').count(), 1);
    assert.equal(await status.getAttribute('data-percent'), null, 'Ready replaces the pending percentage');
    await page.keyboard.press('Enter');
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
  }, { viewport: { width: 390, height: 844 } });
  // 2026-12-01 オーナー「ロード完了したらちょっとした効果音流したい」「完了した後に数十秒あまりにも次へみたいなのタップしないと
  // 矢印とかとボタン押してねってアナウンス出るようにしたい」→ 同日「タップで進むって書いてあるし矢印が動くだけでいいかも　触られてなかったら」:
  // 準備完了で音を1回鳴らし、押されないまま時間がたつと「進む」の札の真上で矢印だけが弾む（既定は20秒。ここでは idleHintMs で短くする）。
  // 文の案内は出さない。並びは動かさず、矢印は触れても素通しで、押せば進む。
  for (const [label, viewport] of [["idle-nudge-landscape", { width: 1280, height: 720 }], ["idle-nudge-portrait", { width: 390, height: 844 }]]) {
    await check(label, async page => {
      await page.evaluate(async () => {
        const { withLoading } = await import('./js/core/loading.js');
        const { SE } = await import('./js/core/audio.js');
        window.readySounds = 0;
        SE.loadingReady = () => { window.readySounds++; };
        const host = document.querySelector('#loading-demo');
        const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>';
        const comics = [{ id: 'idle-nudge', title: 'idle-nudge', minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }];
        window.idleRun = withLoading(() => new Promise(resolve => setTimeout(resolve, 200)), { host, delayMs: 0, comics, idleHintMs: 900 });
      });
      await page.locator('.loading-gate.is-ready').waitFor();
      const rect = node => { const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, cx: r.left + r.width / 2 }; };
      const before = await page.locator('.loading-proceed').evaluate(rect);
      assert.equal(await page.locator('.loading-nudge').count(), 0, 'No nudge right after the ready look');
      await page.waitForFunction(() => window.readySounds === 1);
      await page.locator('.loading-gate.is-idle .loading-nudge').waitFor();
      await page.waitForTimeout(700); // 出る動き（0.5秒）と「準備完了」が消える動き（0.3秒）のあと
      const shown = await page.evaluate(() => {
        const box = node => { const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, cx: r.left + r.width / 2 }; };
        const nudge = document.querySelector('.loading-nudge'), proceed = document.querySelector('.loading-proceed');
        return { text: nudge.textContent.trim(), arrow: !!nudge.querySelector('svg.loading-nudge-arrow'),
          hidden: nudge.getAttribute('aria-hidden'), events: getComputedStyle(nudge).pointerEvents, nudge: box(nudge), proceed: box(proceed),
          bounce: getComputedStyle(nudge.querySelector('.loading-nudge-arrow')).animationName,
          ring: getComputedStyle(proceed, '::before').animationName,
          status: box(document.querySelector('.loading-status')), statusOpacity: getComputedStyle(document.querySelector('.loading-status')).opacity,
          gauge: box(document.querySelector('.loading-gauge')), gaugeOpacity: getComputedStyle(document.querySelector('.loading-gauge')).opacity };
      });
      assert.equal(shown.text, '', 'Only the arrow: the button already says タップで進む');
      assert.equal(shown.arrow, true, 'A downward arrow points at the button');
      assert.equal(shown.bounce, 'loading-nudge-bounce', 'The arrow keeps bouncing');
      assert.notEqual(shown.ring, 'loading-nudge-ring', 'No extra ring around the button');
      assert.equal(shown.hidden, 'true', 'The arrow is decoration; the button label is what is read out');
      assert.equal(shown.events, 'none', 'The nudge never takes a tap away from the gate');
      assert(Math.abs(shown.nudge.cx - shown.proceed.cx) <= 2, `Centred on the button ${JSON.stringify(shown)}`);
      assert(shown.nudge.bottom <= shown.proceed.top + 1 && shown.proceed.top - shown.nudge.bottom <= 24, `Right above the button ${JSON.stringify(shown)}`);
      assert.deepEqual([shown.statusOpacity, shown.gaugeOpacity], ['0', '1'], 'The arrow takes the ready word\'s line; the bar stays');
      assert(shown.nudge.top >= shown.gauge.bottom - 1, `The arrow stays below the bar ${JSON.stringify(shown)}`);
      assert.deepEqual(shown.proceed, before, 'The button does not move');
      assert.equal(await page.evaluate(() => window.readySounds), 1, 'The ready sound plays once');
      await page.screenshot({ path: path.resolve(`.codex/artifacts/remake-browser/loading-${label}.png`) });
      const arrow = await page.locator('.loading-nudge-arrow').boundingBox();
      await page.mouse.click(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);
      await page.locator('.loading-gate').waitFor({ state: 'detached' });
      await page.evaluate(() => window.idleRun);
    }, { viewport });
  }
  await check("late-art-keeps-layout-and-reading-guard", async page => {
    // The sheet's space is reserved while the art decodes, so the logo and gauge do not jump when it
    // arrives; and taps made before the ready look appears (left over from the previous screen, or
    // mashing) must not skip a comic nobody has read yet.
    await page.route('**/late-panel.svg', async route => {
      await new Promise(resolve => setTimeout(resolve, 500));
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>' });
    });
    await page.evaluate(async () => {
      const { withLoading } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const src = new URL('late-panel.svg', location.href).href;
      let started;
      const preparationStarted = new Promise(resolve => { started = resolve; });
      window.__lateGate = withLoading(() => new Promise(resolve => {
        window.__releaseLateGate = resolve;
        started();
      }), { host, delayMs: 0, comics: [{ id: 'late', title: 'late', minChapter: 1, caption: 'note',
        panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }] });
      await preparationStarted;
    });
    const layout = () => page.evaluate(() => {
      const gate = document.querySelector('.loading-gate');
      const top = selector => Math.round(gate.querySelector(selector).getBoundingClientRect().top);
      return { logo: top('.loading-logo'), bar: top('.loading-bar'),
        card: getComputedStyle(gate.querySelector('.loading-card')).visibility,
        images: gate.querySelectorAll('.loading-panels img').length };
    });
    const before = await layout();
    assert.deepEqual([before.card, before.images], ['hidden', 0], 'The sheet stays hidden until its art is decoded');
    await page.locator('.loading-panels img').first().waitFor();
    const after = await layout();
    assert.deepEqual([after.logo, after.bar, after.card, after.images], [before.logo, before.bar, 'visible', 2],
      'Late art must not move the logo or the gauge');
    const hold = await page.evaluate(async () => {
      const releasedAt = performance.now();
      window.__releaseLateGate();
      let taps = 0;
      for (;;) {
        const gate = document.querySelector('.loading-gate');
        if (!gate) return { skipped: true, taps };
        const status = gate.querySelector('.loading-status').innerText;
        if (gate.classList.contains('is-ready')) return { skipped: false, taps, heldMs: performance.now() - releasedAt, status };
        if (status !== 'LOADING…') return { skipped: false, taps, early: status };
        gate.click();
        taps++;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    });
    assert.equal(hold.skipped, false, 'Taps made before the ready look must not skip the comic');
    assert.equal(hold.status, '準備完了', `The status changes only with the ready look, got ${JSON.stringify(hold)}`);
    assert(hold.taps >= 3 && hold.heldMs >= 200, `The reading guard must outlast early taps, got ${JSON.stringify(hold)}`);
    await page.locator('.loading-status').click();
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    await page.evaluate(() => window.__lateGate);
  });
  await check("portrait-readable", async page => {
    // Portrait escapes the shrunken #stage: the overlay covers the real viewport and stacks the
    // two panels large so the bubble text stays readable (and still advances on a key press).
    await page.locator('[data-demo="comic"]').click();
    await page.locator('.loading-gate').waitFor();
    await page.locator('.loading-panels img').first().waitFor();
    assert.equal(await page.locator('.loading-gate').evaluate(node => node.classList.contains('is-viewport') && node.parentElement === document.body), true, 'Portrait renders at viewport scale, outside #stage');
    const layout = await page.evaluate(() => {
      const arts = [...document.querySelectorAll('.loading-panel-art')].map(node => node.getBoundingClientRect());
      const bubble = document.querySelector('.loading-bubble');
      return {
        widths: arts.map(box => box.width),
        stacked: arts.length === 2 && arts[1].top >= arts[0].bottom - 2,
        bubbleFont: bubble ? parseFloat(getComputedStyle(bubble).fontSize) : 0,
        withinViewport: arts.every(box => box.left >= -1 && box.right <= window.innerWidth + 1 && box.bottom <= window.innerHeight + 1),
      };
    });
    assert(layout.stacked, 'Portrait stacks the two panels vertically');
    assert(layout.widths.every(width => width >= 280), `Panels must be large in portrait, got ${layout.widths}`);
    assert(layout.bubbleFont >= 14, `Bubble text must stay readable in portrait, got ${layout.bubbleFont}px`);
    assert(layout.withinViewport, 'Portrait layout stays within the viewport');
    await page.screenshot({ path: path.resolve('.codex/artifacts/remake-browser/loading-comic-portrait.png') });
    await page.locator('.loading-gate.is-ready').waitFor();
    await page.keyboard.press('Enter');
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    assert.match(await page.locator('#result').textContent(), /準備完了/);
  }, { viewport: { width: 390, height: 844 } });
  await check("phone-landscape-readable", async page => {
    // A phone held sideways leaves the letterboxed #stage like portrait does: the logo stays (owner call,
    // 2026-11-15: logo and comic both show), sized down for the short screen, panels that use the
    // screen width, and small texts with a real-pixel floor (they used to shrink to about 8px).
    await page.locator('[data-demo="comic"]').click();
    await page.locator('.loading-gate').waitFor();
    await page.locator('.loading-panels img').first().waitFor();
    await page.locator('.loading-gate.is-ready').waitFor();
    const layout = await page.evaluate(() => {
      const gate = document.querySelector('.loading-gate');
      const box = selector => gate.querySelector(selector).getBoundingClientRect();
      const font = selector => parseFloat(getComputedStyle(gate.querySelector(selector)).fontSize);
      return {
        viewport: gate.classList.contains('is-viewport') && gate.parentElement === document.body,
        logo: getComputedStyle(gate.querySelector('.loading-logo')).display,
        panelWidths: [...gate.querySelectorAll('.loading-panel-art')].map(node => node.getBoundingClientRect().width),
        sideBySide: box('.loading-panel-art').top === [...gate.querySelectorAll('.loading-panel-art')][1].getBoundingClientRect().top,
        fonts: { title: font('.loading-comic-title'), caption: font('.loading-comic-caption'), status: font('.loading-status'), proceed: font('.loading-proceed') },
        within: ['.loading-card', '.loading-bar', '.loading-status', '.loading-proceed'].map(box)
          .every(rect => rect.left >= 0 && rect.top >= 0 && rect.right <= window.innerWidth + 1 && rect.bottom <= window.innerHeight + 1),
        prompt: gate.querySelector('.loading-proceed').innerText,
      };
    });
    assert(layout.viewport, 'Short landscape renders the gate at viewport scale, outside #stage');
    assert.equal(layout.logo, 'block', 'The logo stays visible in short landscape too');
    assert(layout.sideBySide && layout.panelWidths.every(width => width >= 340), `Panels must be large and side by side, got ${layout.panelWidths}`);
    assert(layout.fonts.caption >= 12 && layout.fonts.proceed >= 12 && layout.fonts.status >= 13 && layout.fonts.title >= 16,
      `Small texts keep a readable floor, got ${JSON.stringify(layout.fonts)}`);
    assert(layout.within, 'The whole stack stays on screen');
    assert.equal(layout.prompt, 'タップで進む', 'A touch screen is only told to tap');
    // Centred on the whole screen (owner 2026-11-17: it sat high), yet the prompt stays clear of a home
    // indicator area (iPhone landscape: 21px, given here in place of env(safe-area-inset-bottom)).
    const edges = await page.evaluate(async () => {
      const gate = document.querySelector('.loading-gate');
      const measure = () => ({ above: gate.querySelector('.loading-logo').getBoundingClientRect().top,
        below: window.innerHeight - gate.querySelector('.loading-proceed').getBoundingClientRect().bottom });
      const centred = measure();
      gate.style.setProperty('--loading-foot', '21px');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const withFoot = measure();
      gate.style.removeProperty('--loading-foot');
      return { centred, withFoot };
    });
    assert(Math.abs(edges.centred.above - edges.centred.below) <= 2, `The stack is centred on the screen, got ${JSON.stringify(edges)}`);
    assert(edges.withFoot.below >= 21, `The prompt ends above the home indicator area, got ${JSON.stringify(edges)}`);
    await page.screenshot({ path: path.resolve('.codex/artifacts/remake-browser/loading-comic-phone-landscape.png') });
    await page.locator('.loading-status').tap();
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    assert.match(await page.locator('#result').textContent(), /準備完了/);
  }, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await check("fast-error-cancel", async page => {
    await page.evaluate(() => {
      window.gatesShown = 0;
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) if (node.matches?.('.loading-gate')) window.gatesShown++;
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.locator('[data-demo="fast"]').click();
    await page.getByText('準備完了。次の場面を開始できます。', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.gatesShown), 0);
    await page.locator('[data-demo="error"]').click();
    await page.getByText('準備に失敗しました。再度お試しください。', { exact: true }).waitFor();
    assert.equal(await page.locator('.loading-gate').count(), 0);
    await page.locator('[data-demo="plain"]').click();
    await page.locator('.loading-gate').waitFor();
    await page.locator('#cancel').click();
    await page.getByText('中断しました。元の操作に戻れます。', { exact: true }).waitFor();
    await page.locator('#underlying').click();
    assert.match(await page.locator('#result').textContent(), /操作を受け付け/);
  });
  await check("no-comic-does-not-wait", async page => {
    await page.locator('[data-demo="plain"]').click();
    await page.locator('.loading-gate').waitFor();
    assert.equal(await page.locator('.loading-comic img').count(), 0);
    // The stack never moves (owner 2026-11-17): a gate without a comic keeps a blank sheet of the full size,
    // so its logo, gauge and status sit exactly where they do on a gate that shows a comic.
    const stack = () => page.evaluate(() => {
      const gate = document.querySelector('.loading-gate');
      const bounds = gate.getBoundingClientRect();
      const style = getComputedStyle(gate);
      const box = selector => gate.querySelector(selector).getBoundingClientRect();
      return { tops: ['.loading-logo', '.loading-bar', '.loading-status', '.loading-proceed'].map(selector => Math.round(box(selector).top)),
        card: getComputedStyle(gate.querySelector('.loading-card')).visibility,
        above: box('.loading-logo').top - bounds.top - parseFloat(style.paddingTop),
        below: bounds.bottom - box('.loading-proceed').bottom - parseFloat(style.paddingBottom) };
    });
    const plain = await stack();
    assert.equal(plain.card, 'hidden', 'No sheet is drawn without a comic');
    assert(Math.abs(plain.above - plain.below) <= 2, `The stack is centred between the top and bottom edges, got ${JSON.stringify(plain)}`);
    // No comic means no reading hold: the gate never becomes ready-to-advance and closes on its own.
    assert.equal(await page.locator('.loading-gate.is-ready').count(), 0);
    await page.getByText('準備完了。次の場面を開始できます。', { exact: true }).waitFor();
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    await page.locator('[data-demo="comic"]').click();
    await page.locator('.loading-panels img').first().waitFor();
    const comic = await stack();
    assert.deepEqual(comic.tops, plain.tops, 'A gate with a comic and one without share the same positions');
    // A comic without a note keeps the note's line: the sheet height does not depend on the note.
    const noted = await page.locator('.loading-card').evaluate(node => node.getBoundingClientRect().height);
    await page.locator('.loading-comic-caption').evaluate(node => { node.className = 'loading-blank-caption'; node.textContent = ''; });
    const bare = await page.locator('.loading-card').evaluate(node => node.getBoundingClientRect().height);
    assert(Math.abs(bare - noted) < 0.5, `The sheet height is the same without a note, got ${noted} and ${bare}`);
    await page.locator('.loading-gate.is-ready').waitFor();
    await page.locator('.loading-status').click();
    await page.locator('.loading-gate').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.loading-gate').count(), 0);
  });
  // Short waits inside a scene (core/ui.js loadingNotice, the conversation's art) open soft gates: the same
  // loading screen, never competing with another gate. Right after a comic was read, a follow-up gate
  // shows progress without repeating the comic or adding a second hold.
  await check("soft-gates-and-continuing-screen", async page => {
    const result = await page.evaluate(async () => {
      const { withLoading } = await import('./js/core/loading.js');
      localStorage.setItem('suien_loading_comics', 'always');
      const host = document.querySelector('#loading-demo');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
      const comic = id => ({ id, title: id, minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] });
      const ready = () => new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
      const tap = () => document.querySelector('.loading-gate').click();
      // A soft wait while a gate is open only waits for its own work.
      let release;
      const outer = withLoading(() => new Promise(resolve => { release = resolve; }), { host, delayMs: 0, comics: [comic('outer')] });
      const inner = await withLoading(async () => 'inner-done', { host, delayMs: 0, soft: true, comics: [comic('inner')] });
      await new Promise(resolve => { const poll = () => release ? resolve() : setTimeout(poll, 10); poll(); });
      const again = await withLoading(async () => 'again', { host, delayMs: 0, soft: true, comics: [comic('inner')] });
      const gates = again === 'again' ? document.querySelectorAll('.loading-gate').length : -1;
      release();
      await ready(); tap(); await outer;
      // Right after that read, a gate that shows progress closes with its work.
      const titles = [];
      let plainShown = false;
      const observer = new MutationObserver(() => {
        const title = document.querySelector('.loading-comic-title')?.textContent;
        if (title && titles.at(-1) !== title) titles.push(title);
        if (document.querySelector('.loading-gate .loading-blank-title')) plainShown = true;
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
      let readyDuringContinue = false;
      const readyWatch = new MutationObserver(() => { if (document.querySelector('.loading-gate.is-ready')) readyDuringContinue = true; });
      readyWatch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
      const reads = [];
      await withLoading(() => new Promise(resolve => setTimeout(resolve, 500)), { host, delayMs: 0, comics: [comic('next')], onRead: c => reads.push(c.id) });
      readyWatch.disconnect(); observer.disconnect();
      // A gate that needs the screen waits for an open soft gate instead of failing.
      let releaseSoft;
      const soft = withLoading(() => new Promise(resolve => { releaseSoft = resolve; }), { host, delayMs: 0, soft: true, comics: [] });
      let hardStarted = false;
      const hard = withLoading(async () => { hardStarted = true; return 'hard-done'; }, { host, delayMs: 0, comics: [] });
      await new Promise(resolve => setTimeout(resolve, 100));
      const waited = !hardStarted;
      await new Promise(resolve => { const poll = () => releaseSoft ? resolve() : setTimeout(poll, 10); poll(); });
      releaseSoft();
      await soft;
      const hardValue = await hard;
      // Two gates that both need the screen are still refused.
      let pending;
      const first = withLoading(() => new Promise(resolve => { pending = resolve; }), { host, delayMs: 0, comics: [] });
      const refused = await withLoading(async () => {}, { host, comics: [] }).then(() => false, () => true);
      await new Promise(resolve => { const poll = () => pending ? resolve() : setTimeout(poll, 10); poll(); });
      pending(); await first;
      return { inner, gates, titles, plainShown, readyDuringContinue, reads: reads.length, waited, hardValue, refused };
    });
    assert.deepEqual(result, { inner: 'inner-done', gates: 1, titles: [], plainShown: true, readyDuringContinue: false, reads: 0,
      waited: true, hardValue: 'hard-done', refused: true });
  });
  await check("unread-first-and-read-record", async page => {
    const result = await page.evaluate(async () => {
      const { withLoading, selectLoadingComic } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
      const comics = ['a', 'b', 'c', 'd'].map(id => ({ id, title: id, minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }));
      // Unread comics are drawn until none is left; then every comic is offered again.
      const read = new Set();
      const order = [];
      for (let i = 0; i < comics.length; i++) { const comic = selectLoadingComic(comics, { isRead: id => read.has(id) }); order.push(comic.id); read.add(comic.id); }
      const allOnce = new Set(order).size === comics.length;
      const lastUnread = [1, 2, 3].map(() => selectLoadingComic(comics, { isRead: id => id !== 'c' }).id).join();
      const afterAll = [1, 2, 3, 4].map(() => selectLoadingComic(comics, { isRead: () => true }).id);
      const repeatsAvoided = afterAll.every((id, i) => i === 0 || id !== afterAll[i - 1]);
      // onRead: only when a shown comic is passed by the reader's own tap or key.
      const calls = [];
      const gate = (prepareMs, options = {}) => withLoading(() => new Promise(resolve => setTimeout(resolve, prepareMs)), {
        host, delayMs: 0, comics: [comics[0]], onRead: comic => calls.push(comic.id), ...options });
      const pending = gate(300);
      await new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
      const beforeProceed = calls.length;
      document.querySelector('.loading-gate').click();
      await pending;
      const afterProceed = calls.join();
      // A failing record must not break the gate.
      const throwing = gate(300, { onRead: () => { throw new Error('storage full'); } });
      await new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
      document.querySelector('.loading-gate').click();
      const survived = await throwing.then(() => true, () => false);
      // Leaving the scene during the reading hold is not a read.
      const controller = new AbortController();
      const left = gate(300, { signal: controller.signal });
      await new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
      controller.abort();
      const aborted = await left.then(() => false, error => error.name === 'AbortError');
      // No comic on screen (broken art): nothing to record.
      await gate(300, { comics: [{ ...comics[0], panels: [{ src, alt: 'one' }, { src: 'data:image/png,invalid', alt: 'two' }] }] });
      return { allOnce, lastUnread, repeatsAvoided, beforeProceed, afterProceed, survived, aborted, total: calls.join() };
    });
    assert.deepEqual(result, { allOnce: true, lastUnread: 'c,c,c', repeatsAvoided: true, beforeProceed: 0, afterProceed: 'a', survived: true, aborted: true, total: 'a' });
  });
  // Fixed points (bench entry, minigame start, chapter start, resume, boot; core/loading.js comicLoadingRequired):
  // for players the comic gate shows every time, even with nothing to load. Automated browsers keep the
  // old rule (only when a wait occurs); suien_loading_comics = "always" / "wait" switches it for checks.
  await check("fixed-points-show-the-comic", async page => {
    const result = await page.evaluate(async () => {
      const { withLoading, comicLoadingRequired } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
      const comics = [{ id: 'fixed-a', title: 'fixed-a', minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }];
      const ready = () => new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
      let shown = false;
      const observer = new MutationObserver(() => { if (document.querySelector('.loading-gate')) shown = true; });
      observer.observe(document.body, { childList: true, subtree: true });
      const automated = comicLoadingRequired();
      localStorage.setItem('suien_loading_comics', 'wait');
      const waitMode = comicLoadingRequired();
      await withLoading(async () => {}, { host, comics, fixed: true });
      const waitShown = shown;
      localStorage.setItem('suien_loading_comics', 'always');
      shown = false;
      const calls = [];
      const first = withLoading(async () => 'done', { host, comics, fixed: true,
        onRead: comic => calls.push('read:' + comic.id), onProceed: () => calls.push('proceed') });
      await ready();
      const holding = !!document.querySelector('.loading-panels img') && calls.length === 0;
      document.querySelector('.loading-gate').click();
      const value = await first;
      // A fixed point right after a read comic (a LOAD that reloads and resumes) does not stack a second one.
      shown = false;
      await withLoading(async () => {}, { host, comics, fixed: true });
      const stacked = shown;
      await new Promise(resolve => setTimeout(resolve, 2100));
      const again = withLoading(async () => {}, { host, comics, fixed: true });
      await ready();
      const againShown = shown;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await again;
      observer.disconnect();
      return { automated, waitMode, waitShown, holding, value, calls: calls.join(), stacked, againShown };
    });
    assert.deepEqual(result, { automated: false, waitMode: false, waitShown: false, holding: true, value: 'done',
      calls: 'proceed,read:fixed-a', stacked: false, againShown: true });
  });
  await check("shown-gate-waits-for-its-comic", async page => {
    await page.route('**/late-fixed-*.svg', async route => {
      await new Promise(resolve => setTimeout(resolve, 600));
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>' });
    });
    const result = await page.evaluate(async () => {
      const { withLoading } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const comic = n => [{ id: 'late-' + n, title: 'late', minChapter: 1, panels: ['a', 'b'].map(side =>
        ({ src: new URL(`late-fixed-${n}${side}.svg`, location.href).href, alt: side })) }];
      const run = async (mode, n) => {
        localStorage.setItem('suien_loading_comics', mode);
        let ready = false;
        const observer = new MutationObserver(() => {
          const gate = document.querySelector('.loading-gate.is-ready');
          if (gate && !ready) { ready = true; gate.click(); }
        });
        observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
        const started = performance.now();
        await withLoading(() => new Promise(resolve => setTimeout(resolve, 100)), { host, delayMs: 0, comics: comic(n) });
        observer.disconnect();
        return { ready, ms: Math.round(performance.now() - started) };
      };
      return { wait: await run('wait', 1), always: await run('always', 2) };
    });
    assert.equal(result.wait.ready, false, 'Automated default: preparation that ends before the art closes the plain gate');
    assert.equal(result.always.ready, true, 'A shown gate waits for its comic and holds for reading');
    assert(result.always.ms >= 1250, `The hold starts after the late art (600 ms) plus the reading guard, got ${result.always.ms} ms`);
  });
  // Boot hands over its already decoded art. A failed download shows progress without replaying a comic.
  await check("comic-art-failure-and-boot-art-reuse", async page => {
    const result = await page.evaluate(async () => {
      const { withLoading, primeLoadingArt } = await import('./js/core/loading.js');
      localStorage.setItem('suien_loading_comics', 'always');
      const host = document.querySelector('#loading-demo');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
      const ok = id => ({ id, title: id, minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] });
      const broken = { id: 'broken', title: 'broken', minChapter: 1, panels: [{ src, alt: 'one' }, { src: 'data:image/png,invalid', alt: 'two' }] };
      const readGate = async comics => {
        const reads = [];
        const gate = withLoading(async () => {}, { host, comics, fixed: true, onRead: comic => reads.push(comic.id) });
        await new Promise(resolve => { const poll = () => document.querySelector('.loading-gate.is-ready') ? resolve() : setTimeout(poll, 20); poll(); });
        const title = document.querySelector('.loading-comic-title')?.textContent;
        const images = [...document.querySelectorAll('.loading-panels img')];
        document.querySelector('.loading-gate').click();
        await gate;
        return { title, reads: reads.join(), images };
      };
      const first = await readGate([ok('first')]);
      await new Promise(resolve => setTimeout(resolve, 2100)); // past the continuing gap
      const fallbackReads = [];
      let finish;
      const fallback = withLoading(() => new Promise(resolve => { finish = resolve; }), {
        host, comics: [broken], fixed: true, onRead: comic => fallbackReads.push(comic.id),
      });
      await new Promise(resolve => {
        // The image may fail before the two paint frames that precede preparation.
        const poll = () => finish && document.querySelector('.loading-gate .loading-blank-title') ? resolve() : setTimeout(poll, 20);
        poll();
      });
      const fallbackImages = document.querySelectorAll('.loading-panels img').length;
      finish();
      await fallback;
      const primed = [new Image(), new Image()];
      primed.forEach(img => { img.src = src; });
      await Promise.all(primed.map(img => img.decode()));
      primeLoadingArt('boot-comic', primed);
      const reused = await readGate([{ ...ok('boot-comic'), panels: [{ src: src + '#a', alt: 'one' }, { src: src + '#b', alt: 'two' }] }]);
      return { first: first.title, fallbackImages, fallbackReads, primedRead: reused.reads,
        sameElements: reused.images.length === 2 && reused.images.every((img, i) => img === primed[i]) };
    });
    assert.deepEqual(result, { first: 'first', fallbackImages: 0, fallbackReads: [], primedRead: 'boot-comic', sameElements: true });
  });
  await check("next-comic-is-fetched-ahead", async page => {
    const result = await page.evaluate(async () => {
      const { warmNextLoadingComic, selectLoadingComic } = await import('./js/core/loading.js');
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>';
      const comics = ['p', 'q', 'r', 's'].map(id => ({ id, title: id, minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }));
      const rounds = [];
      for (let i = 0; i < 8; i++) {
        const warmed = warmNextLoadingComic(comics, { isRead: id => id === 'p' });
        rounds.push(warmed.id !== 'p' && selectLoadingComic(comics, { isRead: id => id === 'p' }).id === warmed.id);
      }
      // A warmed comic that is no longer a fair pick (read since) is not forced.
      const warmed = warmNextLoadingComic(comics, {});
      const later = selectLoadingComic(comics, { isRead: id => id === warmed.id });
      return { rounds: rounds.every(Boolean), skipped: later.id !== warmed.id };
    });
    assert.deepEqual(result, { rounds: true, skipped: true });
  });
  await check("delayed-gate-loads-assets-only-when-needed", async page => {
    await page.route("**/loading-gate-probe.html", route => route.fulfill({
      contentType: "text/html", body: '<main id="stage"></main>',
    }));
    await page.route("**/loading-gate-panel.svg", route => route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>',
    }));
    await page.goto(new URL("loading-gate-probe.html", page.url()).href);
    const assets = /\/(loading\.css|bg_tonari_inside_night\.webp|ui_title_logo_rich\.webp|loading-gate-panel\.svg)$/;
    const requests = new Set();
    page.on("request", request => {
      const match = new URL(request.url()).pathname.match(assets);
      if (match) requests.add(match[1]);
    });
    const fast = await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      const panel = { src: new URL("loading-gate-panel.svg", location.href).href, alt: "panel" };
      const comics = [{ id: "probe", title: "probe", minChapter: 1, panels: [panel, panel] }];
      window.probeGate = prepare => withLoading(prepare, { delayMs: 300, comics });
      return window.probeGate(async () => "done");
    });
    assert.equal(fast, "done");
    await page.waitForTimeout(350);
    assert.equal(requests.size, 0, "fast preparation starts no loading-screen requests");
    assert.equal(await page.locator(".loading-gate").count(), 0);

    await page.evaluate(() => { window.probeGate(() => new Promise(resolve => { window.finishProbe = resolve; })); });
    await page.locator(".loading-panels img").first().waitFor();
    assert.deepEqual([...requests].sort(), ["bg_tonari_inside_night.webp", "loading-gate-panel.svg", "loading.css", "ui_title_logo_rich.webp"]);
    await page.evaluate(() => window.finishProbe());
    await page.locator(".loading-gate.is-ready").waitFor();
    await page.keyboard.press("Enter");
    await page.locator(".loading-gate").waitFor({ state: "detached" });
  });
  await check("slow-comic-does-not-delay", async page => {
    await page.route('**/slow-panel.svg', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>' });
    });
    const result = await page.evaluate(async () => {
      const { withLoading } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const src = new URL('slow-panel.svg', location.href).href;
      let imagesReceived = false;
      const observer = new MutationObserver(() => { if (document.querySelector('.loading-panels img')) imagesReceived = true; });
      observer.observe(document.body, { childList: true, subtree: true });
      await withLoading(() => new Promise(resolve => setTimeout(resolve, 300)), { host, delayMs: 0,
        comics: [{ id: 'slow', title: 'slow', minChapter: 1, panels: [{ src, alt: 'one' }, { src, alt: 'two' }] }] });
      observer.disconnect();
      return { imagesReceived, closed: !document.querySelector('.loading-gate') };
    });
    assert.deepEqual(result, { imagesReceived: false, closed: true });
    // Let the deliberately slow successful response finish before closing the context.
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('.loading-gate').count(), 0, 'Late images must not recreate a closed gate');
  });
  await check("failures-lifecycle", async page => {
    const result = await page.evaluate(async () => {
      const { withLoading, selectLoadingComic } = await import('./js/core/loading.js');
      const host = document.querySelector('#loading-demo');
      const original = host.firstElementChild;
      original.inert = true;
      host.setAttribute('aria-busy', 'false');
      let release, started;
      const preparationStarted = new Promise(resolve => { started = resolve; });
      const controller = new AbortController();
      const pending = withLoading(() => new Promise(resolve => { release = resolve; started(); }), { host, delayMs: 0, signal: controller.signal });
      const duplicate = await withLoading(async () => {}, { host }).then(() => false, () => true);
      await preparationStarted;
      controller.abort();
      const aborted = await pending.then(() => false, error => error.name === 'AbortError');
      release?.();
      const restored = original.inert && host.getAttribute('aria-busy') === 'false' && !document.querySelector('.loading-gate');
      original.inert = false;
      // Use valid SVG responses for successful images and an invalid data URL for a missing panel.
      const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>';
      const invalid = [{ id: 'broken', title: 'broken', minChapter: 1, panels: [{ src, alt: 'one' }, { src: 'data:image/png,invalid', alt: 'two' }] }];
      await withLoading(() => new Promise(resolve => setTimeout(resolve, 300)), { host, delayMs: 0, comics: invalid });
      const recovered = !document.querySelector('.loading-gate');
      const spoiler = selectLoadingComic([{ ...invalid[0], minChapter: 3 }], { chapter: 1 }) === null;
      const wrongContext = selectLoadingComic([{ ...invalid[0], contexts: ['craft'] }], { context: 'travel' }) === null;
      const malformed = selectLoadingComic([{ ...invalid[0], panels: [] }]) === null;
      const valid = ["a", "b"].map(id => ({ ...invalid[0], id }));
      const random = Math.random;
      Math.random = () => { throw new Error('Loading consumed gameplay random'); };
      let first, next;
      try { first = selectLoadingComic(valid); next = selectLoadingComic(valid); }
      finally { Math.random = random; }
      const fresh = first.id !== next.id;
      return { duplicate, aborted, restored, recovered, spoiler, wrongContext, malformed, fresh };
    });
    assert(Object.values(result).every(Boolean), JSON.stringify(result));
  });
}, { entry: new URL('loading-preview.html', baseURL).href, readySelector: '[data-demo="plain"]', readLoadingComics: false });
