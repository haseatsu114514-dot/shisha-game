// #5631: 省データ設定（navigator.connection.saveData=true）ではタイトルの先読みが
// 止まるため、遅延台本（ひより）がどこからも読まれず、無料目撃の翌日以降も
// 初対面イベントが開かなかった。テスト側から loadDeferredDialogues を先に呼ばず、
// 実際の開始・再開の入口（startNewGame / resumeGame）を通して確かめる。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const PORTRAIT = { viewport: { width: 390, height: 844 } };

async function setup(page, { load = false } = {}) {
  page.setDefaultTimeout(60000);
  await page.evaluate(async (options) => {
    const core = await import("./js/core/state.js");
    const ch1 = await import("./js/chapters/ch1.js");
    const vn = await import("./js/vn/engine.js");
    const craft = await import("./js/craft/session.js");
    const data = await import("./js/core/data.js");
    const route = await import("./js/core/hiyori-route.js");
    if (options.load) core.load(); else core.newGame();
    vn.vnTest.turbo = true;
    craft.craftTest.auto = "good";
    window.S = { core, ch1, vn, craft, data, route, error: null };
    vn.vnTest.choose = (id, labels) => (id === "remake_tutorial_offer" ? labels.indexOf("一台作る") : 0);
    S.run = (kind) => {
      (kind === "new" ? ch1.startNewGame() : ch1.resumeGame()).catch((error) => { S.error = error.stack; });
    };
  }, { load });
}

async function fetches(page) {
  return page.evaluate(() => window.__hiyoriFetches.length);
}

async function meetingStatus(page) {
  return page.evaluate(async () => {
    const { state } = S.core;
    // 無料目撃の翌日という、Issue の再現条件そのものにする。
    state.flags._axe_bar_sighting_done = true;
    state.flags._axe_bar_sighting_day = state.day;
    state.day += 1;
    return {
      status: S.route.hiyoriEventStatus("meeting"),
      hasRoute: !!S.data.DB.hiyori?.route?.enabled,
      hasScript: !!S.data.DB.dialogues.hiyori_meeting?.lines?.length,
      error: S.error,
    };
  });
}

await suite("hiyori-savedata-load", async (check) => {
  await check("savedata-new-game-loads-deferred-on-start", async (page) => {
    // タイトル表示中は省データのため先読みされず、取得は0件のまま。
    await page.waitForTimeout(1500);
    assert.equal(await fetches(page), 0, "Title must not fetch deferred dialogues under saveData");
    await setup(page);
    await page.evaluate(() => S.run("new"));
    await page.waitForFunction(() => S.core.state.phase === "daily" && document.querySelector("#screen .map"), null, { timeout: 90000 });
    assert.equal(await fetches(page), 1, "Starting the game must fetch the deferred dialogues exactly once");
    const result = await meetingStatus(page);
    assert.equal(result.error, null);
    assert.equal(result.hasRoute, true);
    assert.equal(result.hasScript, true);
    assert.equal(result.status, "ready", `First meeting must be ready after the free sighting, got ${result.status}`);
  }, PORTRAIT);

  await check("savedata-load-ch1-loads-deferred-once", async (page) => {
    await setup(page);
    await page.evaluate(() => {
      const { state } = S.core;
      Object.assign(state, { phase: "daily", day: 5, slot: 1 });
      state.flags._axe_bar_sighting_done = true;
      state.flags._axe_bar_sighting_day = 3;
      S.core.save();
    });
    await page.reload();
    await page.locator('[data-test="vt-title-new"]').waitFor();
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.waitForTimeout(1500);
    assert.equal(await fetches(page), 0, "Title must not fetch deferred dialogues under saveData");
    await setup(page, { load: true });
    await page.evaluate(() => S.run("resume"));
    await page.waitForFunction(() => S.core.state.phase === "daily" && document.querySelector("#screen .map"), null, { timeout: 90000 });
    assert.equal(await fetches(page), 1, "Resuming must fetch the deferred dialogues exactly once");
    const result = await meetingStatus(page);
    assert.equal(result.error, null);
    assert.equal(result.status, "ready", `First meeting must be ready after resume, got ${result.status}`);
    // 章の開始・再開で何度呼ばれても、同じファイルは再取得しない。
    await page.evaluate(() => S.data.loadDeferredDialogues());
    assert.equal(await fetches(page), 1, "Deferred dialogues must not be fetched twice");
  }, PORTRAIT);
}, {
  // 縦画面のタイトルは data-test が vt- 接頭辞になる（looks/vertical/title.js）。
  readySelector: '[data-test="vt-title-new"]',
  initScript: () => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    window.__hiyoriFetches = [];
    const originalFetch = window.fetch.bind(window);
    window.fetch = (...args) => {
      const url = String(args[0]?.url || args[0]);
      if (url.includes("data/dialogue/hiyori.json")) window.__hiyoriFetches.push(url);
      return originalFetch(...args);
    };
  },
});
