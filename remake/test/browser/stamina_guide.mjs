import assert from "node:assert/strict";
import { baseURL, suite } from "./support.mjs";
import { installStaminaGuideReader } from "./stamina_guide_reader.mjs";

const portrait = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" };
const button = (page, id) => page.locator(`[data-test="vt-${id}"], [data-test="sheet-${id}"]`);

async function setup(page, { stamina = 10, stock = {}, tutorial = false } = {}) {
  await page.evaluate(async ({ stamina, stock, tutorial }) => {
    const core = await import("./js/core/state.js");
    const guide = await import("./js/daily/stamina-guide.js");
    const stats = await import("./js/core/stats.js");
    const ui = await import("./js/core/ui.js");
    const state = core.newGame();
    Object.assign(state, { phase: "daily", day: 7, slot: 0, stamina, ramuneStock: stock });
    if (tutorial) state.flags._stamina_red_tutorial_done = true;
    Object.assign(core.config, { fastDaily: true, textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    window.guideTest = { core, guide, stats, ui };
  }, { stamina, stock, tutorial });
}

const resources = page => page.evaluate(() => {
  const s = guideTest.core.state;
  return { day: s.day, slot: s.slot, money: s.money, stamina: s.stamina, stock: structuredClone(s.ramuneStock) };
});
const show = page => page.evaluate(() => { guideTest.pending = guideTest.guide.showLowStamina(); });
const settled = page => page.evaluate(() => guideTest.pending);

async function assertButtonOnScreen(page, id) {
  const node = button(page, id);
  await node.waitFor();
  // 既存の縦画面検査と同じく、シートの登場動作が終わった位置を測る。
  // 本文だけの案内は vt-menu なのでシートを持たない。
  await page.waitForFunction(id => {
    const target = document.querySelector(`[data-test="vt-${id}"], [data-test="sheet-${id}"]`);
    return !!target && (target.closest(".vt-sheet-host")?.getAnimations().length ?? 0) === 0;
  }, id);
  const box = await node.boundingBox(), view = page.viewportSize();
  const fits = box && box.width > 0 && box.height > 0 && box.x >= -1 && box.y >= -1
    && box.x + box.width <= view.width + 1 && box.y + box.height <= view.height + 1;
  let diagnostics;
  if (!fits) diagnostics = await node.evaluate(target => {
    const measure = element => {
      if (!element) return null;
      const rect = element.getBoundingClientRect(), css = getComputedStyle(element);
      return {
        box: [rect.x, rect.y, rect.width, rect.height],
        scroll: [element.scrollTop, element.scrollHeight, element.clientHeight],
        css: Object.fromEntries(["display", "position", "inset", "height", "minHeight", "maxHeight",
          "flex", "flexDirection", "overflow", "transform"].map(key => [key, css[key]])),
      };
    };
    const shell = target.closest(".vt-shell"), host = target.closest(".vt-sheet-host");
    const visual = window.visualViewport;
    return {
      target: measure(target),
      shell: shell ? { scene: shell.dataset.scene, layout: shell.dataset.layout, sheet: shell.dataset.sheet,
        ...measure(shell) } : null,
      view: { inner: [innerWidth, innerHeight], scroll: [scrollX, scrollY],
        visual: visual ? [visual.width, visual.height, visual.offsetLeft, visual.offsetTop, visual.scale] : null },
      regions: Object.fromEntries([".vt-over", ".vt-sheet-host", ".vt-sheet-pane", ".rs-body", ".rs-foot"]
        .map(selector => [selector, measure(shell?.querySelector(selector))])),
      rows: [...(host?.querySelectorAll(".s-ramune-item") || [])].map(measure),
      images: [...(host?.querySelectorAll("img") || [])].map(image => ({
        src: image.getAttribute("src"), complete: image.complete,
        natural: [image.naturalWidth, image.naturalHeight], ...measure(image),
      })),
    };
  }).catch(error => ({ error: error.message }));
  assert(fits, `${id} is visible and usable in the portrait viewport: ${JSON.stringify(box)}`
    + (diagnostics ? `; layout=${JSON.stringify(diagnostics)}` : ""));
}

await suite("stamina-guide", async check => {
  await check("consumable-confirmation-belongs-to-one-save", async page => {
    await setup(page, { stamina: 10, stock: { on_jelly: 2, heart_gum: 1, triple_gum: 1 } });
    await page.evaluate(async () => {
      document.body.dataset.screen = "daily";
      void (await import("./js/daily/menu.js")).openMenu({ tab: "items" });
    });
    const item = id => button(page, "consumable-" + id);
    await button(page, "menu-group-consumables").tap();
    await item("on_jelly").tap();
    await item("cancel").tap();
    assert.equal((await resources(page)).stock.on_jelly, 2);
    await item("on_jelly").tap();
    await item("use").evaluate(btn => { btn.click(); btn.click(); });
    assert.equal((await resources(page)).stamina, 85);
    assert.equal((await resources(page)).stock.on_jelly, 1);
    await item("heart_gum").tap();
    await item("use").tap();
    await item("triple_gum").tap();
    assert(await item("use").isDisabled());
    await item("cancel").tap();
    await item("on_jelly").tap();
    await item("use").waitFor();
    await page.evaluate(() => {
      const { core } = guideTest;
      guideTest.previous = core.state;
      if (!core.saveNow().saved || !core.load()) throw new Error("SAVE/LOAD failed");
    });
    await item("use").evaluate(btn => btn.click());
    assert.deepEqual(await page.evaluate(() => [guideTest.previous, guideTest.core.state].map(s =>
      [s.stamina, s.ramuneStock, s.consumableEffects])), Array(2).fill([85, { on_jelly: 1, triple_gum: 1 }, { gum: { bonus: 10, remaining: 2 } }]));
  }, { ...portrait, pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href });

  await check("first-red-guide-once-without-resource-changes", async page => {
    await setup(page, { stamina: 25 });
    const before = await resources(page);
    await show(page);
    await assertButtonOnScreen(page, "stamina-tutorial-ok");
    assert.equal(await page.evaluate(() => !!guideTest.core.state.flags._stamina_red_tutorial_done), false,
      "Showing the guide alone does not mark it read");
    await button(page, "stamina-tutorial-ok").tap();
    await settled(page);
    assert.deepEqual(await resources(page), before);
    assert.equal(await page.evaluate(() => guideTest.core.state.flags._stamina_red_tutorial_done), true);
    await show(page); await settled(page);
    assert.equal(await page.locator("#modal.show").count(), 0, "The explanation is shown once");
  }, portrait);

  await check("nonred-does-not-prompt-or-consume", async page => {
    await setup(page, { stamina: 26, stock: { sugoi_ramune: 1 } });
    const before = await resources(page);
    await show(page); await settled(page);
    assert.equal(await page.locator("#modal.show").count(), 0);
    assert.deepEqual(await resources(page), before);
    assert.equal(await page.evaluate(() => !!guideTest.core.state.flags._stamina_red_tutorial_done), false);
  }, portrait);

  await check("skip-save-reload-and-offer-after-recovery", async page => {
    await setup(page, { stock: { sugoi_ramune: 2 } });
    const before = await resources(page);
    await show(page);
    await button(page, "stamina-tutorial-ok").tap();
    await assertButtonOnScreen(page, "ramune-skip");
    await button(page, "ramune-skip").tap(); await settled(page);
    assert.deepEqual(await resources(page), before, "Declining must not consume a sweet, stamina, money or an action");
    const saved = await page.evaluate(() => guideTest.core.saveNow());
    assert.equal(saved.saved, true);
    await page.reload({ waitUntil: "load" });
    await page.locator('[data-test="vt-title-new"]').waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), guide = await import("./js/daily/stamina-guide.js");
      const stats = await import("./js/core/stats.js");
      core.load(); window.guideTest = { core, guide, stats };
    });
    assert.deepEqual(await resources(page), before);
    assert.deepEqual(await page.evaluate(() => [guideTest.core.state.flags._stamina_red_tutorial_done,
      guideTest.core.state.flags._ramune_offer_seen]), [true, true]);
    await show(page); await settled(page);
    assert.equal(await page.locator("#modal.show").count(), 0, "Reloading does not repeat an offer already declined");
    await page.evaluate(() => { guideTest.stats.addStamina(30); guideTest.stats.addStamina(-30); });
    await show(page);
    await button(page, "ramune-skip").waitFor();
    assert.equal(await button(page, "stamina-tutorial-ok").count(), 0, "Only the sweet offer returns after recovering above red");
    await button(page, "ramune-skip").tap(); await settled(page);
    assert.deepEqual(await resources(page), before);
  }, portrait);

  for (const [id, expected] of [["sugoi_ramune", 35], ["totemo_sugoi_ramune", 60]]) {
    await check(`use-${id}-exactly-once`, async page => {
      await setup(page, { tutorial: true, stock: { sugoi_ramune: 2, totemo_sugoi_ramune: 2 } });
      const before = await resources(page);
      await show(page);
      await page.waitForFunction(() => {
        const images = [...document.querySelectorAll(".vt-sheet-host .s-ramune-art")];
        return images.length === 2 && images.every(image => image.complete && image.naturalWidth > 0);
      });
      for (const action of ["use-sugoi_ramune", "use-totemo_sugoi_ramune", "ramune-skip"]) {
        await assertButtonOnScreen(page, action);
      }
      await button(page, `use-${id}`).tap(); await settled(page);
      const stock = { ...before.stock, [id]: before.stock[id] - 1 };
      assert.deepEqual(await resources(page), { ...before, stamina: expected, stock });
      await show(page); await settled(page);
      assert.equal(await page.locator("#modal.show").count(), 0);
      assert.deepEqual(await resources(page), { ...before, stamina: expected, stock }, "A repeated call cannot consume twice");
    }, portrait);
  }

  for (const offer of [false, true]) await check(`state-replacement-during-${offer ? "offer" : "tutorial"}`, async page => {
    await setup(page, { tutorial: offer, stock: { sugoi_ramune: 1 } });
    await show(page);
    await button(page, offer ? "ramune-skip" : "stamina-tutorial-ok").waitFor();
    const before = await page.evaluate(() => {
      guideTest.previous = guideTest.core.state;
      const replacement = guideTest.core.newGame();
      replacement.stamina = 75; replacement.ramuneStock = { totemo_sugoi_ramune: 3 };
      return { flags: structuredClone(replacement.flags), stock: structuredClone(replacement.ramuneStock), stamina: replacement.stamina };
    });
    await settled(page);
    assert.equal(await page.locator("#modal.show").count(), 0, "The old dialog closes when the save owner changes");
    assert.deepEqual(await page.evaluate(() => ({ flags: guideTest.core.state.flags, stock: guideTest.core.state.ramuneStock,
      stamina: guideTest.core.state.stamina })), before);
    assert.equal(await page.evaluate(() => !!guideTest.previous.flags._ramune_offer_seen), false);
    assert.equal(await page.evaluate(() => guideTest.previous.ramuneStock.sugoi_ramune), 1);
    if (!offer) assert.equal(await page.evaluate(() => !!guideTest.previous.flags._stamina_red_tutorial_done), false);
  }, portrait);

  await check("night-guide-finishes-before-sleep-and-next-day", async page => {
    await setup(page, { stock: { sugoi_ramune: 1 } });
    await page.evaluate(async () => {
      const { runDaily } = await import("./js/daily/calendar.js");
      const { vnTest } = await import("./js/vn/engine.js");
      const s = guideTest.core.state;
      Object.assign(s, { chapter: 5, day: 51, slot: 2 });
      s.flags._morning_51 = true;
      s.flags._vertical_map_tutorial_done = true; // 地図の操作を覚えた後の夜。体力の案内は未読のまま。
      vnTest.turbo = true; vnTest.choose = () => 0;
      guideTest.pending = runDaily({ nightEvents: {}, untilDay: 52, departure: true,
        confessions: false, dateInvitations: false, homeShisha: () => false,
        beforeHomecoming: () => { s.flags._home_tonight = true; } });
    });
    await button(page, "stamina-tutorial-ok").waitFor();
    assert.deepEqual(await resources(page), { day: 51, slot: 2, money: 30000, stamina: 10, stock: { sugoi_ramune: 1 } },
      "Night guide waits before sleeping, without giving another action");
    await button(page, "stamina-tutorial-ok").tap();
    await button(page, "ramune-skip").tap(); await settled(page);
    assert.deepEqual(await resources(page), { day: 52, slot: 0, money: 30000, stamina: 24, stock: { sugoi_ramune: 1 } });
    assert.equal(await page.locator("#modal.show").count(), 0);
  }, portrait);

  await check("shared-reader-keeps-stock-and-unrelated-dialogs", async page => {
    await installStaminaGuideReader(page);
    await page.reload({ waitUntil: "load" });
    await page.locator('[data-test="vt-title-new"]').waitFor();
    await setup(page, { stock: { sugoi_ramune: 2, totemo_sugoi_ramune: 1 } });
    const before = await resources(page);
    await show(page); await settled(page);
    assert.deepEqual(await resources(page), before, "The common reader only acknowledges and declines");
    assert.deepEqual(await page.evaluate(() => [guideTest.core.state.flags._stamina_red_tutorial_done,
      guideTest.core.state.flags._ramune_offer_seen]), [true, true]);
    await page.evaluate(() => { guideTest.other = guideTest.ui.modal({ title: "別の確認", options: [{ label: "自分で閉じる", value: true, test: "other-confirm" }] }); });
    await button(page, "other-confirm").waitFor();
    await page.waitForTimeout(350); // 複数回の reader の巡回後も、別の確認には触らない。
    assert.equal(await page.locator("#modal.show").count(), 1);
    await button(page, "other-confirm").tap();
    assert.equal(await page.evaluate(() => guideTest.other), true);
  }, portrait);
}, { entry: new URL("?look=vertical", baseURL).href, readySelector: '[data-test="vt-title-new"]', readStaminaGuide: false });
