// ゲーム内の DATA → 本物の HTTP ハンドラー（DB だけがメモリ） → 空の端末で画像から復元。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";
import { fixture } from "../../tools/firebase/functions/test/fixture.js";

const pageEntry = new URL("?look=vertical", baseURL).href;
const action = (page, test) => page.locator('[data-test="vt-' + test + '"]').click();
async function openData(page) {
  await page.locator("#boot").waitFor({ state: "detached" });
  await action(page, "title-save-transfer");
}
async function screenshotCard(page) {
  const dialog = page.locator("dialog.recovery-card");
  await dialog.waitFor();
  const picture = await page.screenshot();
  await dialog.getByRole("button", { name: "スクリーンショットを撮った" }).click();
  return picture;
}

await sourceStageSuite("recovery-flow", async check => {
  await check("x-offer-is-optional", async page => {
    const calls = [];
    await page.route("**/cloud-save-config.json", route => route.fulfill({
      json: { projectId: "suien-test", appId: "test", apiKey: "test", authDomain: "example.invalid", recoveryCards: true },
    }));
    await page.route("https://asia-northeast1-suien-test.cloudfunctions.net/recovery", route => {
      calls.push("upload");
      return route.abort();
    });
    await page.reload();
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { phase: "daily", day: 3 });
      core.saveNow();
    });
    const offer = page.locator("dialog.recovery-card");
    await offer.getByRole("button", { name: "復旧カードを作る" }).click();
    await offer.locator("canvas").waitFor();
    await offer.getByRole("button", { name: "キャンセル" }).click();
    await page.evaluate(async () => (await import("./js/core/state.js")).saveNow());
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_recovery_session")), null);
    assert.deepEqual(calls, []);
  }, { pageEntry, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone) Twitter for iPhone" });
  await check("backup-update-clear-and-restore", async page => {
    const { call } = fixture();
    const calls = [];
    const config = { projectId: "suien-test", appId: "test", apiKey: "test", authDomain: "example.invalid", recoveryCards: true };
    await page.route("**/cloud-save-config.json", route => route.fulfill({ json: config }));
    await page.route("https://asia-northeast1-suien-test.cloudfunctions.net/recovery", async route => {
      const req = route.request().postDataJSON();
      calls.push(req.action);
      const { code, data } = await call(req);
      await route.fulfill({ status: code, json: data, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await page.reload();
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.newGame(), { phase: "daily", day: 3, money: 1234 });
      core.saveNow();
    });
    await openData(page);
    const tap = name => page.locator('[data-test="vt-sheet-pane"]').getByRole("button", { name }).click();
    assert.deepEqual(calls, []);
    await tap("復旧カードを作る");
    await action(page, "card-confirm-create");
    const picture = await screenshotCard(page);
    await page.waitForFunction(() => localStorage.getItem("suien_recovery_session"));
    await page.keyboard.press("Escape");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      core.state.money = 4321;
      core.saveNow();
    });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_recovery_session")).revision === 2);
    assert.deepEqual(calls, ["create", "write"]);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await openData(page);
    await tap("復旧カードから戻す");
    await page.locator('dialog.recovery-card input[type="file"]').setInputFiles({ name: "save.png", mimeType: "image/png", buffer: picture });
    await action(page, "backup-version-2");
    await action(page, "card-confirm-restore");
    await screenshotCard(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save"))?.money === 4321);
    assert.deepEqual(calls.slice(2, 4), ["read", "rotate"]);
    await page.locator('[data-test="vt-title-continue"]').waitFor();
  }, { pageEntry, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
});
