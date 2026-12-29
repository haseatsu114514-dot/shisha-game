// 各店の機材タブに発売済みの機材を並べ、詳細に同じ分類を出す。購入はSAVE/LOADでも保持する。
// 炭は消耗品なので、どの店でも今の章までに出た炭を並べる（PRO の炭は第3章から新発売・COAL04〜05）。
import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

async function setup(page, values) {
  await page.evaluate(async values => {
    window.P = { core: await import("./js/core/state.js"), shop: await import("./js/daily/shop.js"),
      ui: await import("./js/core/ui.js"), data: await import("./js/core/data.js"), hud: await import("./js/daily/hud.js") };
    const s = P.core.newGame();
    Object.assign(s, { phase: "daily", day: 4, slot: 0, money: 500000, stamina: 100 }, values);
    s.owned.push("home_rig_set");
    P.ui.clearScreen(); P.hud.initHud({}); P.hud.showHud();
    P.open = opts => { P.done = P.shop.openShop(opts); };
  }, values);
}
const tap = (page, test) => page.locator(`[data-test="${test}"]`).click();
const rowIds = page => page.locator('.shop-row.product .shop-product').evaluateAll(nodes => nodes.map(n => n.dataset.test.replace(/^detail-/, "")));

await sourceStageSuite("premium-shop", async check => {
  await check("widehanga-chapter2", async page => {
    await setup(page, { chapter: 2, flags: { _ch2_region: "widehanga" } });
    await page.evaluate(() => P.open({ branch: "widehanga" }));
    await page.locator('[data-tab="equip"]').click();
    const ids = await rowIds(page);
    for (const id of ["amber_amaburst", "frost_silicone", "flare_amaburst", "kumogama_phunnel", "suyaki_hagal", "flat_charcoal", "cube_charcoal", "stand_stainless"]) assert(ids.includes(id), `${id} は柚ヶ谷店に並ぶ`);
    for (const id of ["moon_phunnel", "crown_lid", "dense_flat_charcoal", "dense_cube_charcoal", "lotos_plus", "stand_walnut", "stand_custom", "pipe_middle", "home_rig_pro"]) {
      assert(!ids.includes(id), `${id} は柚ヶ谷店に並ばない`);
    }
    assert.match(await page.locator('[data-test="detail-suyaki_hagal"] .shop-main b').innerText(), /^ストレートハガル$/);
    for (const [id, family] of [["tanukish_lid", "保温系"], ["amaburst_hms", "直熱系"], ["lotos_hagal", "安定系"]]) {
      await tap(page, "detail-" + id);
      assert.equal(await page.locator(".shop-detail .shop-detail-category").innerText(), family);
      await tap(page, "shop-detail-close");
    }
    await tap(page, "buy-suyaki_hagal");
    assert(await page.locator('[data-test="buy-suyaki_hagal"]').isDisabled(), "同じハガルは一つまで");
    await tap(page, "shop-checkout");
    await page.locator('[data-test="detail-suyaki_hagal"]').waitFor();
    const saved = await page.evaluate(() => {
      P.core.load();
      return { money: P.core.state.money, count: P.core.state.owned.filter(id => id === "suyaki_hagal").length };
    });
    assert.deepEqual(saved, { money: 499000, count: 1 });
  });
  await check("first-rig-return", async page => {
    await setup(page, { chapter: 2 });
    await page.evaluate(() => P.open({ branch: "widehanga" }));
    await page.locator('[data-tab="equip"]').click();
    await tap(page, "buy-stand_stainless");
    assert(await page.evaluate(() => P.core.state.owned.includes("home_rig_set")), "カートに入れただけなら返さない");
    await tap(page, "shop-checkout");
    await page.locator(".toast", { hasText: "ミャアの卓上台をスミさんに返した" }).waitFor();
    assert.deepEqual(await page.evaluate(() => {
      const s = P.core.load();
      return [s.money, s.owned.includes("stand_stainless"), s.owned.includes("home_rig_set"), s.flags._sumi_rig_returned];
    }), [470000, true, false, true]);
  });
  await check("tokyo-chapter3", async page => {
    await setup(page, { chapter: 3 });
    await page.evaluate(() => P.open({ branch: "tokyo" }));
    await page.locator('[data-tab="equip"]').click();
    const ids = await rowIds(page);
    for (const id of ["moon_phunnel", "crown_lid", "lotos_plus", "kumogama_phunnel", "dense_flat_charcoal", "dense_cube_charcoal", "stand_stainless", "stand_walnut", "stand_custom"]) assert(ids.includes(id), `${id} は東京店に並ぶ`);
    for (const id of ["obsidian_straight", "aurora_lotos", "celestial_phunnel", "home_rig_set", "home_rig_pro", "stand_custom_melty"]) assert(!ids.includes(id), `${id} は東京店に並ばない`);
    await tap(page, "detail-lotos_plus");
    assert.equal(await page.locator(".shop-detail .shop-detail-category").innerText(), "安定系");
    const guide = page.locator(".shop-detail .equipment-guide");
    assert.match(await guide.innerText(), /アルミ不要/);
    await guide.locator("summary").click();
    assert.match(await guide.innerText(), /仕上がり補正 \+2 → \+4/);
    await tap(page, "shop-detail-close");
  });
  await check("dubai-chapter4", async page => {
    await setup(page, { chapter: 4 });
    await page.evaluate(() => P.open({ branch: "dubai" }));
    await page.locator('[data-tab="equip"]').click();
    const ids = await rowIds(page);
    for (const id of ["stand_stainless", "stand_walnut", "stand_custom"]) assert(ids.includes(id), `${id} はドバイ店に並ぶ`);
    await tap(page, "detail-aurora_lotos");
    assert.match(await page.locator(".shop-detail-price").innerText(), /40,000円.*買取 8,000円/);
    const guide = page.locator(".shop-detail .equipment-guide");
    await guide.locator("summary").click();
    assert.match(await guide.innerText(), /仕上がり補正 \+2 → \+8/);
    await tap(page, "shop-detail-close");
    await tap(page, "detail-celestial_phunnel");
    assert.equal(await page.locator(".shop-detail-category").innerText(), "ファンネル");
    assert.match(await page.locator(".shop-detail-price").innerText(), /35,000円.*通常容量 19g.*買取 7,000円/);
    assert.match(await page.locator('[data-test="shop-bowl-regulation"]').innerText(), /全ハガル共通 20g/);
    assert.match(await guide.innerText(), /適温幅が18%広/);
    await tap(page, "shop-detail-close");
    const gear = ["aurora_lotos", "celestial_phunnel", "obsidian_straight"];
    for (const id of gear) await tap(page, "buy-" + id);
    await tap(page, "shop-checkout");
    await page.locator('[data-test="detail-obsidian_straight"]').waitFor();
    const saved = await page.evaluate(ids => {
      P.core.load();
      return [P.core.state.money, ...P.core.state.owned.filter(id => ids.includes(id)).sort()];
    }, gear);
    assert.deepEqual(saved, [391000, ...gear]);
  });
  await check("home-store-unchanged", async page => {
    await setup(page, { chapter: 5 });
    await page.evaluate(() => P.open({}));
    await page.locator('[data-test="shop-enter"]').click();
    await page.locator('[data-tab="equip"]').click();
    const ids = await rowIds(page);
    const proCoals = ["dense_flat_charcoal", "dense_cube_charcoal"];
    for (const id of proCoals) assert(ids.includes(id), `${id} は第3章からどの店にも並ぶ`);
    assert.equal(ids.filter(id => !proCoals.includes(id)).length, 9, "地元の1階の機材（PRO の炭のほか）は第1章の9点のまま");
    assert(!ids.some(id => ["kumogama_phunnel", "lotos_plus", "celestial_phunnel", "stand_stainless", "stand_walnut", "stand_custom"].includes(id)));
    await tap(page, "detail-amber_amaburst");
    assert.equal(await page.locator(".shop-detail-category").innerText(), "直熱系");
    assert.match(await page.locator(".shop-detail-price").innerText(), /5,000円.*買取 1,000円/);
    assert.match(await page.locator(".shop-detail .equipment-guide").innerText(), /熱安定\+2/);
    await tap(page, "shop-detail-close");
  });
});
