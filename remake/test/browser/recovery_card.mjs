// 実際の画面写真から復元する。サーバーは使わず、鍵はテスト専用の値。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";

const key = "0123456789abcdeffedcba9876543210";
const pageEntry = new URL("?look=vertical", baseURL).href;
const start = (page, show) => page.evaluate(async secret => {
  const api = await import("./js/scenes/recovery-card.js");
  window.cardResult = secret ? api.showRecoveryCard(secret) : api.pickRecoveryCard();
}, show ? key : null);
const result = page => page.evaluate(() => window.cardResult);

await sourceStageSuite("recovery-card", async check => {
  for (const [width, height, deviceScaleFactor] of [[320, 568, 1], [390, 844, 3]]) {
    await check("photo-" + width, async page => {
      const dialog = page.locator("dialog.recovery-card");
      const sent = [];
      page.on("request", req => {
        if (req.url().toLowerCase().includes(key) || req.method() === "POST") sent.push(req.method());
      });
      await start(page, true);
      await dialog.waitFor();
      assert.equal(await dialog.evaluate(node => node.scrollWidth === node.clientWidth && node.scrollHeight === node.clientHeight), true);
      assert.equal((await dialog.locator("code").textContent()).replaceAll(" ", "").toLowerCase(), key);
      const screenshot = await page.screenshot();
      await dialog.getByRole("button", { name: "スクリーンショットを撮った" }).click();
      assert.equal(await result(page), true);

      await start(page, false);
      const photo = dialog.locator('input[type="file"]');
      await photo.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("broken") });
      await dialog.getByRole("status").filter({ hasText: "読めません" }).waitFor();
      const chooser = page.waitForEvent("filechooser");
      await dialog.getByRole("button", { name: "写真から読み込む" }).click();
      await (await chooser).setFiles({ name: "card.png", mimeType: "image/png", buffer: screenshot });
      await dialog.waitFor({ state: "detached" });
      assert.equal(await result(page), key);
      assert.deepEqual(sent, []);
    }, { pageEntry, viewport: { width, height }, deviceScaleFactor, isMobile: true, hasTouch: true });
  }
  await check("manual-and-cancel", async page => {
    const dialog = page.locator("dialog.recovery-card");
    await start(page, true);
    await dialog.getByRole("button", { name: "キャンセル" }).click();
    assert.equal(await result(page), false);
    await start(page, false);
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await result(page), null);

    await start(page, false);
    const submit = dialog.getByRole("button", { name: "入力した文字で確認" });
    const input = dialog.getByRole("textbox");
    await input.fill(key + "1");
    await submit.click();
    await dialog.getByRole("status").filter({ hasText: "32文字" }).waitFor();
    await input.fill("０１２３-4567 89AB CDEF\nFEDC BA98 7654 3210");
    await submit.click();
    assert.equal(await result(page), key);
  }, { pageEntry, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
}, { readShopGreeting: false });
