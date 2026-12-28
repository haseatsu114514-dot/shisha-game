// VOL07: 斧投げBar・クラブSEAM・ボドゲカフェで自分の道具を一度だけ買い、ミニゲームの画面で効き目が見える。
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits, baseURL } from "./support.mjs";
import { flickFromHandle, stanceAt } from "./axe_flick_input.mjs";
const t = id => `[data-test="${id}"]`;

async function setup(page, values, flags = {}) {
  await page.evaluate(async ({ values, flags }) => {
    window.G = { core: await import("./js/core/state.js"), ui: await import("./js/core/ui.js"), vn: await import("./js/vn/engine.js") };
    const s = G.core.newGame();
    Object.assign(s, { phase: "daily", stamina: 80, ...values });
    Object.assign(s.flags, flags);
    for (const id of ["sumi", "maki", "hiyori", "yoru", "sai"]) { s.met[id] = true; s.flags[`_intro_${id}`] = true; }
    G.core.config.textSpeed = 4; G.core.config.bgmVolume = 0; G.core.config.mute = true;
    G.vn.vnTest.turbo = true;
    G.core.save();
  }, { values, flags });
}
const saved = page => page.evaluate(() => {
  const raw = JSON.parse(localStorage.getItem(G.core.SAVE_KEY));
  return { money: raw.money, owned: raw.owned };
});

const axePhase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value);
const axeFlags = { _axe_bar_rumor_done: true, _hiyori_meeting_done: true, _axe_lesson_done: true,
  _axe_bar_sighting_done: true, _axe_bar_sighting_day: 3, _axe_bar_sighting_chapter: 1 };
async function openAxeBar(page) {
  await page.evaluate(async () => {
    G.bar = await import("./js/daily/axe-bar.js"); G.abort = new AbortController();
    G.flow = G.bar.visitAxeBar({ signal: G.abort.signal });
  });
  await page.locator(t("axe-bar-menu")).waitFor();
  await openGear(page);
}
async function axeMenuControlsFit(page) {
  // The current Maki welcome panel intentionally puts some landscape controls below
  // the fold. Each still has to scroll fully into the stage without clipping its text.
  const menu = page.locator(t("axe-bar-menu"));
  const initial = await menu.evaluate(node => node.scrollTop);
  const buttons = menu.locator("button");
  assert(await buttons.count() > 0);
  for (let i = 0, count = await buttons.count(); i < count; i++) {
    await buttons.nth(i).scrollIntoViewIfNeeded();
    await assertFits(page, `${t("axe-bar-menu")} button >> nth=${i}`);
  }
  await menu.evaluate((node, top) => { node.scrollTop = top; }, initial);
}
async function openGear(page) {
  await axeMenuControlsFit(page);
  await page.locator(t("axe-bar-gear-open")).click();
  await page.locator(t("axe-bar-gear")).waitFor();
  await axeMenuControlsFit(page);
}
async function closeGear(page) {
  await page.locator(t("axe-bar-gear-back")).click();
  await axeMenuControlsFit(page);
}
async function axeThrow(page) {
  await axePhase(page, "choice");
  // 2026-11-13: 狙いは的のタップで横→縦の針を止める（投げる時だけ上へ弾く）
  await stanceAt(page); await axePhase(page, "power");
  await flickFromHandle(page);
  await axePhase(page, "result"); await page.locator(t('axe-action') + ':not([disabled])').click();
}

await sourceStageSuite("hobby-gear", async check => {
  await check("axe-bar-hatchet", async page => {
    await setup(page, { chapter: 1, day: 5, slot: 1, money: 20000 },
      { _axe_bar_rumor_done: true, _hiyori_meeting_done: true, _axe_lesson_done: true });
    await page.evaluate(async () => {
      G.bar = await import("./js/daily/axe-bar.js");
      G.abort = new AbortController();
      G.flow = G.bar.visitAxeBar({ signal: G.abort.signal });
    });
    await page.locator(t("axe-bar-menu")).waitFor(); await openGear(page);
    const buy = page.locator(t("gear-buy-gear_hatchet"));
    await buy.waitFor();
    assert.match(await buy.innerText(), /5,000.*照準の針が1割ゆっくり/);
    await buy.click();
    await page.locator(t("gear-owned-gear_hatchet")).waitFor();
    assert.deepEqual(await saved(page), { money: 15000, owned: ["silicone_bowl", "lotos_hagal", "flat_charcoal", "gear_hatchet"] });
    assert.equal(await page.locator(t("gear-buy-gear_hatchet")).count(), 0, "買った後はボタンが消える");
    await closeGear(page);
    assert.equal(await page.locator(t("axe-bar-practice")).isDisabled(), false, "残り15,000円で3,000円の3投はできる");
    await page.locator(t("axe-bar-practice")).click();
    await page.waitForFunction(() => document.querySelector('[data-test="axe-game"]')?.dataset.phase === "choice");
    await page.waitForTimeout(350);
    await page.locator('[data-test="axe-action"]:not([disabled])').click();
    await page.waitForFunction(() => document.querySelector('[data-test="axe-game"]')?.dataset.phase === "horizontal");
    await page.waitForFunction(() => /マイ斧で針が10%ゆっくり/.test(document.querySelector('[data-test="axe-steadiness"]')?.textContent || ""));
    await page.evaluate(() => G.abort.abort());
    await page.evaluate(() => G.flow);
    assert.equal((await saved(page)).money, 15000, "途中でやめた3投の代金は払わない");
  });

  await check("axe-upgrade-paid-game-save-load", async page => {
    await setup(page, { chapter: 1, day: 5, slot: 1, money: 30000 }, axeFlags);
    const initialOwned = (await saved(page)).owned;
    await openAxeBar(page);
    await page.locator(t('gear-buy-gear_hatchet')).click();
    assert.equal((await saved(page)).money, 25000);
    await page.locator(t('gear-buy-gear_hatchet_precision')).click();
    assert.equal((await saved(page)).money, 10000);
    assert.equal(await page.locator(t('axe-select-gear_hatchet_precision')).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator(t('gear-buy-gear_hatchet_precision')).count(), 0);
    assert.deepEqual((await saved(page)).owned, [...initialOwned, 'gear_hatchet', 'gear_hatchet_precision']);
    await closeGear(page);
    await page.locator(t('axe-bar-practice')).click(); await axePhase(page, 'choice');
    assert.equal(await page.locator(t('axe-game')).getAttribute('data-gear-id'), 'gear_hatchet_precision');
    for (let i = 0; i < 3; i++) await axeThrow(page);
    await axePhase(page, 'summary'); await page.locator(t('axe-action') + ':not([disabled])').click();
    // 投げ終えると店のメニューへ戻る（その夜は何度でも・MGX04）。帰ると、行動を使ったと返す
    await page.locator('.axe-bar-menu:not([hidden]) [data-test="axe-bar-back"]').click();
    assert.equal(await page.evaluate(() => G.flow), true);
    const finished = await page.evaluate(() => ({money:G.core.state.money,owned:G.core.state.owned,
      records:G.core.state.flags._axe_bar_records}));
    assert.equal(finished.money, 7000, 'one completed game costs exactly 3000 after two purchases');
    assert.equal(finished.records.practice.plays, 1);
    assert.equal(finished.records.career.games, 1);
    assert.equal(finished.records.practice.last.equipment.id, 'gear_hatchet_precision');
    assert.equal(finished.records.practice.last.inputVersion, 'gauge-flick-v2');
    assert.equal(finished.records.practice.last.throws.length, 3);
    assert.equal(finished.owned.filter(id => id === 'gear_hatchet').length, 1);
    assert.equal(finished.owned.filter(id => id === 'gear_hatchet_precision').length, 1);
    // visitAxeBar returns the daily-action result; calendar normally owns this final save.
    // Exercise the actual save/load API here, rather than pretending the visitor saves itself.
    const loaded = await page.evaluate(() => {
      G.core.save(); G.core.load();
      return {money:G.core.state.money,owned:G.core.state.owned,records:G.core.state.flags._axe_bar_records};
    });
    assert.deepEqual(loaded, finished);
    await openAxeBar(page);
    assert.equal(await page.locator(t('axe-select-gear_hatchet_precision')).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator(t('gear-buy-gear_hatchet')).count(), 0);
    assert.equal(await page.locator(t('gear-buy-gear_hatchet_precision')).count(), 0);
    await closeGear(page);
    await page.locator(t('axe-bar-back')).click(); assert.equal(await page.evaluate(() => G.flow), false);
    assert.equal((await saved(page)).money, 7000, 'viewing owned equipment never charges again');
  });

  await check("legacy-owned-hatchet-keeps-records-and-cost", async page => {
    await setup(page, { chapter: 1, day: 5, slot: 1, money: 12000 }, axeFlags);
    const before = await page.evaluate(() => {
      G.core.state.owned.push('gear_hatchet');
      G.core.state.flags._axe_bar_records = { practice: { plays: 2,
        best: { chapter: 1, day: 3, total: 22, maximum: 22, ruleset: 'watl-2026-lounge', throws: [] } } };
      G.core.save();
      const old = {money:G.core.state.money,owned:[...G.core.state.owned],records:structuredClone(G.core.state.flags._axe_bar_records)};
      G.core.load(); return old;
    });
    await openAxeBar(page);
    assert.equal(await page.locator(t('gear-buy-gear_hatchet')).count(), 0);
    assert.equal(await page.locator(t('axe-select-gear_hatchet')).getAttribute('aria-pressed'), 'true');
    await closeGear(page);
    await page.locator(t('axe-bar-practice')).click(); await axePhase(page, 'choice');
    assert.equal(await page.locator(t('axe-game')).getAttribute('data-gear-id'), 'gear_hatchet');
    await page.evaluate(() => G.abort.abort()); assert.equal(await page.evaluate(() => G.flow), false);
    const after = await page.evaluate(() => ({money:G.core.state.money,owned:G.core.state.owned,records:G.core.state.flags._axe_bar_records}));
    assert.deepEqual(after, before, 'legacy ownership and old scores survive actual load and interrupted play');
  });

  for (const [device, context] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`axe-shop-${device}-all-owned-fits-and-back`, async page => {
      await setup(page, { chapter: 1, day: 5, slot: 1, money: 100000 }, axeFlags);
      await openAxeBar(page);
      for (const id of ["gear_hatchet", "gear_hatchet_balanced", "gear_hatchet_precision"]) {
        const buy = page.locator(t(`gear-buy-${id}`));
        if (device === "touch") await buy.tap(); else await buy.click();
        await axeMenuControlsFit(page);
        assert.equal(await page.locator(t(`axe-select-${id}`)).getAttribute("aria-pressed"), "true");
      }
      assert.equal((await saved(page)).money, 71000);
      assert.equal(await page.locator('.axe-bar-gear-select').count(), 4);
      const metrics = await page.locator('.axe-bar-gear-card button').evaluateAll(nodes => nodes.map(node => ({
        test: node.dataset.test, size: Number.parseFloat(getComputedStyle(node).fontSize), height: node.offsetHeight,
      })));
      assert(metrics.every(m => m.size >= 24 && m.height >= 82), `shop keeps readable type and touch controls: ${JSON.stringify(metrics)}`);
      await page.keyboard.press("Escape");
      await axeMenuControlsFit(page);
      assert.equal(await page.locator(t('axe-bar-gear-open')).evaluate(node => node === document.activeElement), true);
      if (device === "touch") await page.locator(t('axe-bar-gear-open')).tap(); else await page.locator(t('axe-bar-gear-open')).click();
      await axeMenuControlsFit(page);
      assert.equal((await saved(page)).money, 71000, 'reopening never buys anything');
      await closeGear(page); await page.locator(t('axe-bar-back')).click();
      assert.equal(await page.evaluate(() => G.flow), false);
    }, context);
  }

  await check("club-headphones", async page => {
    await setup(page, { chapter: 3, day: 3, slot: 1, money: 30000 }, { _club_yoru_first_done: true });
    await page.evaluate(async () => {
      G.club = await import("./js/daily/dj-club.js");
      G.abort = new AbortController();
      G.flow = G.club.visitDjClub({ signal: G.abort.signal });
    });
    const buy = page.locator(t("gear-buy-gear_headphones"));
    await buy.waitFor();
    assert.match(await buy.innerText(), /20,000[\s\S]*?▶の判定が前後1\/4拍広がり 初級のPERFECTの幅が1\.5倍に/); // DJK07: +10ms → ¼拍
    await buy.click();
    await page.locator(t("gear-owned-gear_headphones")).waitFor();
    assert.equal((await saved(page)).money, 10000);
    await page.locator(t("dj-set-1")).click();
    const frame = page.locator(t("dj-frame"));
    await frame.waitFor();
    assert.equal(new URL(await frame.getAttribute("src")).searchParams.get("phones"), "1");
    const inside = page.frameLocator(t("dj-frame"));
    await inside.locator("#title-start").click();
    await inside.locator("#set-gear").waitFor();
    assert.equal(await inside.locator("#set-gear").innerText(), "ヘッドホン：▶の判定が1/4拍広い（PERFECT 1.5倍）");
    await page.evaluate(() => G.abort.abort());
    await page.evaluate(() => G.flow);
  });

  await check("trpg-dice-and-status", async page => {
    await setup(page, { chapter: 2, day: 6, slot: 1, money: 14000 });
    await page.evaluate(async () => {
      const s = G.core.state;
      s.trpg.club.founded = { chapter: 2, day: 2 };
      G.core.save();
      const [{ mountTrpgCampaign }, { el }] = await Promise.all([import("./js/trpg/campaign-view.js"), import("./js/core/util.js")]);
      await (await import("./js/minigames/minigame-styles.js")).withMinigameStyles("trpg", new AbortController().signal);
      G.host = el("section.trpg-screen");
      G.ui.showScreen("trpg", G.host);
      G.view = mountTrpgCampaign(G.host, { getState: () => G.core.state, save: G.core.save });
    });
    const open = page.locator(t("trpg-dice-open"));
    const sheet = page.locator(t("trpg-dice-shop"));
    await open.click();
    for (const price of ["1,000円", "3,000円", "10,000円"]) assert((await sheet.innerText()).includes(price));
    await page.locator(t("trpg-dice-shop-close")).click();
    assert.equal((await saved(page)).money, 14000, "値段を見るだけなら支払わない");
    for (const [tier, id, money] of [[1, "gear_dice", 13000], [2, "gear_dice_2", 10000], [3, "gear_dice_3", 0]]) {
      await open.click();
      const buy = sheet.locator(t("gear-buy-" + id));
      await buy.click();
      await page.locator(`${t("trpg-gear")} ${t("gear-owned-gear_dice")}`).waitFor();
      assert.match(await page.locator(t("trpg-campaign-notice")).innerText(), new RegExp(`マイダイス.*盛り上がりが${tier}から始まる`));
      const after = await saved(page);
      assert.equal(after.money, money);
      assert.deepEqual(after.owned.filter(item => item.startsWith("gear_dice")), [id]);
    }
    await open.click();
    assert.equal(await sheet.locator('[data-test^="gear-buy-"]').count(), 0);
    await page.locator(t("trpg-dice-shop-close")).click();
    // ステータスの所持品に「遊びの道具」として出る（シーシャの機材とは別）。
    await page.evaluate(async () => {
      G.view.destroy();
      const { openStatus } = await import("./js/daily/status.js");
      G.status = openStatus();
    });
    const sheetStatus = page.locator(t("vt-sheet-pane-body"));
    await sheetStatus.getByRole("button", { name: "持ち物", exact: true }).tap();
    assert.match(await sheetStatus.locator(t("sheet-status-hobby-gear")).innerText(), /マイダイス.*盛り上がりが3から始まる/s);
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    pageEntry: baseURL + "?look=vertical", pageReadySelector: '[data-test="vt-title-menu"]' });
});
