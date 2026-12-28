import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { sourceStageSuite, storageSnapshot } from "./support.mjs";

const output = process.env.COMPARISON_DIR;
async function capture(page, name) {
  if (!output) return;
  await fs.mkdir(output, { recursive: true });
  await savePortrait(page, { path: `${output}/${name}.png` });
}
async function entrance(page) {
  await page.goto(new URL("axe-throw.html?input=gauges", page.url()).href);
  await page.locator(".axe-menu").waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function reachableControls(page) {
  const menu = page.locator(".axe-menu");
  // The rival picker adds one control; division and match length remain on the competitive setup sheet.
  assert.equal(await menu.locator("button, a").count(), 12);
  assert.deepEqual(await menu.locator(".axe-menu-mode").evaluateAll(nodes => nodes.map(n => n.dataset.kind)), ["practice", "league", "versus"]);
  assert.equal(await menu.locator("h1").textContent(), "AXE THROW");
  assert.equal(await menu.locator("img, canvas").count(), 0, "Menu content is live text DOM, not a screenshot click surface");
  const overflow = await menu.evaluate(n => n.scrollWidth - n.clientWidth);
  assert(overflow <= 1, `Horizontal overflow: ${overflow}`);
  const initiallyClipped = await menu.locator("button, a").evaluateAll(nodes => nodes.flatMap(n => {
    const r = n.getBoundingClientRect();
    return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1
      ? [] : [{ text: n.textContent.trim(), rect: r.toJSON() }];
  }));
  assert.deepEqual(initiallyClipped, [], "Named acceptance viewports initially show every menu control");
  for (const control of await menu.locator("button, a").all()) {
    await control.scrollIntoViewIfNeeded();
    const metrics = await control.evaluate(n => {
      const r = n.getBoundingClientRect();
      return { text: n.textContent.trim(), width: r.width, height: r.height,
        fits: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1,
        textFits: n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1 };
    });
    assert(metrics.fits && metrics.textFits && metrics.width >= 44 && metrics.height >= 44, JSON.stringify(metrics));
    await control.click({ trial: true });
  }
}
async function useSettingsAndRules(page, touch) {
  const press = async selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  await press('[data-companion="shark"]');
  assert.equal(await page.locator('[data-companion="shark"]').getAttribute("aria-pressed"), "true");
  const hard = page.locator('[data-difficulty="hard"]');
  await hard.focus(); await page.keyboard.press("Space");
  assert.equal(await hard.getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator('[data-difficulty="normal"]').getAttribute("aria-pressed"), "false");
  assert.equal(await hard.evaluate(n => getComputedStyle(n).outlineWidth), "3px");
  await press('[data-test="axe-menu-rules"]');
  await page.locator('[data-test="axe-rules-panel"]').waitFor();
  assert.equal(await page.locator(".axe-menu").getAttribute("inert"), "");
  await press('[data-test="axe-rules-close"]');
  assert.equal(await page.locator('[data-test="axe-menu-rules"]').evaluate(n => n === document.activeElement), true);
}
await sourceStageSuite("axe-menu-decor", async check => {
  for (const [w, h, touch] of [[1280,720,false],[800,600,false],[390,844,true],[844,390,true],[812,375,true]]) {
    await check(`${w}x${h}-live-controls`, async page => {
      await entrance(page);
      if (w === 390) {
        // 縦持ちスマホは本編と同じく横向き案内で止める（2026-11-09 オーナー決定・#3035／試遊ページ共通化 #3076）
        assert.equal(await page.locator("#rotate-hint").isVisible(), true);
        return;
      }
      const before = await storageSnapshot(page);
      const images = await page.evaluate(async () => Promise.all(["menu-walnut-panel", "menu-crossed-axes"].map(async name => {
        const image = new Image(); image.src = `./img/ui/axe_throw/${name}.webp`;
        await image.decode(); return [image.naturalWidth, image.naturalHeight];
      })));
      assert.deepEqual(images, [[1024,228],[192,192]]);
      assert.equal(await page.locator("h1").evaluate(n => getComputedStyle(n, "::after").pointerEvents), "none");
      assert.equal(await page.locator(".axe-menu-mode").first().evaluate(n => getComputedStyle(n, "::before").pointerEvents), "none");
      await capture(page, `${w}x${h}-top`);
      await reachableControls(page);
      await capture(page, `${w}x${h}-footer`);
      await useSettingsAndRules(page, touch);
      assert.equal(await page.locator(".axe-back").getAttribute("href"), "./");
      assert.deepEqual(await storageSnapshot(page), before);
    }, { viewport: { width: w, height: h }, hasTouch: touch, isMobile: w === 390 });
  }
  await check("keyboard-modes-lesson-return-and-no-save", async page => {
    await entrance(page);
    const before = await storageSnapshot(page);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator('[data-test="axe-start"]').evaluate(n => n === document.activeElement), true);
    for (const [selector, key, text, sheet] of [
      ['[data-test="axe-start"]', "Enter", /3投の練習/, false],
      ['[data-test="axe-league"]', "Space", /10投ゲーム/, true],
      ['[data-test="axe-versus"]', "Enter", /ひよりと10投対戦/, true],
    ]) {
      await page.locator(selector).focus(); await page.keyboard.press(key);
      if (sheet) {
        // The competitive modes open a setup sheet; its start button has focus, so Enter begins the game.
        await page.locator('[data-test="axe-setup"]').waitFor();
        assert.equal(await page.locator('[data-test="axe-setup-start"]').evaluate(n => n === document.activeElement), true);
        assert.equal(await page.locator(".axe-menu").getAttribute("inert"), "");
        await page.keyboard.press("Enter");
      }
      const game = page.locator('[data-test="axe-game"]'); await game.waitFor();
      await page.waitForFunction(() => document.querySelector('[data-test="axe-game"]')?.dataset.phase === "choice");
      assert.match(await game.innerText(), text);
      await game.focus(); await page.keyboard.press("Escape"); await page.locator(".axe-menu").waitFor();
      assert.equal(await page.locator('[data-test="axe-start"]').evaluate(n => n === document.activeElement), true);
      assert.deepEqual(await storageSnapshot(page), before);
    }
    // The sheet's choice reaches the game, and Escape or 戻る leaves without starting.
    await page.locator('[data-test="axe-league"]').click(); await page.locator('[data-test="axe-setup"]').waitFor();
    assert.equal(await page.locator('[data-test="axe-setup"] [data-best-of]').count(), 0, "match length is only for the versus");
    await page.keyboard.press("Escape"); assert.equal(await page.locator('[data-test="axe-setup"]').count(), 0);
    assert.equal(await page.locator('[data-test="axe-league"]').evaluate(n => n === document.activeElement), true);
    await page.locator('[data-test="axe-versus"]').click(); await page.locator('[data-test="axe-setup"]').waitFor();
    await page.locator('[data-test="axe-setup"] [data-division="pro"]').click();
    assert.match(await page.locator('[data-test="axe-setup-note"]').textContent(), /0点/);
    await page.locator('[data-test="axe-setup"] [data-best-of="3"]').click();
    await page.locator('[data-test="axe-setup-back"]').click(); assert.equal(await page.locator('[data-test="axe-setup"]').count(), 0);
    await page.locator('[data-test="axe-versus"]').click(); await page.locator('[data-test="axe-setup"]').waitFor();
    assert.equal(await page.locator('[data-test="axe-setup"] [data-division="pro"]').getAttribute("aria-pressed"), "true", "the last choice is kept");
    await page.locator('[data-test="axe-setup-start"]').click();
    const chosen = page.locator('[data-test="axe-game"]'); await chosen.waitFor();
    assert.equal(await chosen.getAttribute("data-division"), "pro"); assert.match(await chosen.innerText(), /3本マッチ/);
    await chosen.focus(); await page.keyboard.press("Escape"); await page.locator(".axe-menu").waitFor();
    assert.deepEqual(await storageSnapshot(page), before);
    await page.locator('[data-test="axe-menu-lesson"]').click();
    await page.locator('[data-test="axe-coach"][data-kind="welcome"]').waitFor();
    await page.locator('[data-test="axe-coach-skip"]').click();
    assert.equal(await page.locator('[data-test="axe-game"]').count(), 0, "Lesson stop closes the tutorial");
    await page.locator(".axe-menu:not([inert])").waitFor();
    assert.equal(await page.locator('[data-test="axe-menu-lesson"]').evaluate(n => n === document.activeElement), true);
    assert.deepEqual(await storageSnapshot(page), before);
    await page.locator(".axe-back").click();
    await page.locator('[data-test="title-new"]').waitFor();
    assert.deepEqual(await storageSnapshot(page), before);
  });
  await check("invalid-decoration-images-and-reduced-motion", async page => {
    // A successful HTTP transfer with an invalid payload exercises image decode failure
    // without teaching the shared harness to ignore real network failures.
    await page.route("**/img/ui/axe_throw/menu-*.webp", route => route.fulfill({ status: 200, contentType: "image/webp", body: "invalid image fixture" }));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await entrance(page); const before = await storageSnapshot(page);
    const decodeFailed = await page.evaluate(async () => {
      const image = new Image(); image.src = "./img/ui/axe_throw/menu-walnut-panel.webp";
      try { await image.decode(); return false; } catch { return true; }
    });
    assert(decodeFailed);
    assert.equal(await page.locator(".axe-menu-mode").first().evaluate(n => getComputedStyle(n).transitionDuration), "0s");
    await reachableControls(page); await capture(page, "fallback-reduced-motion");
    await useSettingsAndRules(page, false);
    await page.locator('[data-test="axe-start"]').click();
    await page.locator('[data-test="axe-game"]').waitFor();
    await page.locator('[data-test="axe-cancel"]').click(); await page.locator(".axe-menu").waitFor();
    assert.deepEqual(await storageSnapshot(page), before);
  });
});
