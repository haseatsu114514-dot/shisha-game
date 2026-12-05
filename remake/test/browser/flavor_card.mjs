// 大会結果と第1章クリアから、一台のフレーバーカードを選んで保存・共有できる（#4793）。
// 縦画面（正本）と横画面で、入口の位置・テンプレート切替・PNG保存・Web Share API・保存＋X投稿画面のフォールバックを確かめる。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}), chromiumSandbox: false });
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const shots = process.env.FLAVOR_CARD_SHOTS || "/tmp";
const inside = (box, viewport) => box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1;
const apart = (a, b) => a.y + a.height <= b.y || a.y >= b.y + b.height || a.x + a.width <= b.x || a.x >= b.x + b.width;
const pngSize = png => [png.readUInt32BE(16), png.readUInt32BE(20)];

try {
  for (const { name, viewport, query } of [
    { name: "vertical", viewport: { width: 390, height: 844 }, query: "?look=vertical" },
    { name: "landscape", viewport: { width: 1280, height: 720 }, query: "" },
  ]) {
    // 縦の外枠が出ている時、小窓はそのシートへ写され、押せるのは写しの側（data-test の頭に sheet- が付く）。
    let sheet = "";
    const fc = id => page.locator(`[data-test="${sheet}flavor-card-${id}"]:visible`);
    const context = await browser.newContext({ viewport, acceptDownloads: true, hasTouch: name === "vertical" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + query);
    await page.locator('[data-test="title-new"]').first().waitFor({ state: "attached", timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js"); newGame();
      const { resultTable } = await import("./js/craft/result.js");
      window.cardSession = { mode: "tournament", chapter: 1, total: 72,
        mix: { double_apple: 9.5, mint: 2.5 }, holes: { score: 72 }, parts: { holes: 72, heat: 72, shisha: 72, care1: 72, care2: 72 } };
      window.beforeCard = JSON.stringify(cardSession);
      window.cardResult = resultTable(cardSession, 1);
      document.querySelector("#boot")?.remove();
    });
    const open = page.locator('[data-test="flavor-card-open"]:visible').first();
    await open.waitFor({ timeout: 15000 });
    // 結果の大見出しを送って順位表を出す。
    await page.waitForFunction(() => document.querySelector(".result-table.ts-revealed"), null, { timeout: 15000 }).catch(() => {});
    await page.locator(".ts-splash").click({ timeout: 2000 }).catch(() => {});
    await open.scrollIntoViewIfNeeded();
    const save = page.locator('[data-test="result-save"]:visible').first(), next = page.locator('[data-test="result-next"]:visible').first();
    const [openBox, saveBox, nextBox] = [await open.boundingBox(), await save.boundingBox(), await next.boundingBox()];
    assert(inside(openBox, viewport), `${name}: card button on screen`);
    assert(apart(openBox, saveBox) && apart(openBox, nextBox), `${name}: card button does not cover save/next`);
    await page.screenshot({ path: `${shots}/flavor-card-result-${name}.png` });

    await open.click();
    await page.locator('[data-test="flavor-card"]').first().waitFor({ state: "attached", timeout: 15000 });
    await page.waitForTimeout(300);
    sheet = await page.locator('[data-test="sheet-flavor-card"]').count() ? "sheet-" : "";
    const dialog = page.locator(`[data-test="${sheet}flavor-card"]`).first();
    await dialog.waitFor({ timeout: 15000 });
    const preview = fc("preview").first();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-test="flavor-card-preview"]')].some(img => img.src.startsWith("data:image/png")));
    const firstSrc = await preview.getAttribute("src");
    const chips = fc("template");
    assert.equal(await chips.count(), 3);
    for (const index of [0, 1, 2]) assert(inside(await chips.nth(index).boundingBox(), viewport), `${name}: template ${index} on screen`);
    assert(inside(await preview.boundingBox(), viewport), `${name}: preview on screen`);
    await page.screenshot({ path: `${shots}/flavor-card-dialog-${name}-paper.png` });
    await chips.nth(2).click();
    await page.waitForFunction(src => [...document.querySelectorAll('[data-test="flavor-card-preview"]')].some(img => img.src !== src), firstSrc);
    assert.equal(await chips.nth(2).getAttribute("aria-pressed"), "true");
    await page.screenshot({ path: `${shots}/flavor-card-dialog-${name}-night.png` });

    // 端末へ保存（PNG 1200×760）。
    const requests = [];
    page.on("request", request => requests.push(request.url()));
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }),
      fc("save").first().click()]);
    assert.match(download.suggestedFilename(), /^suien-flavor-card-\d{8}-\d{6}\.png$/);
    const png = await readFile(await download.path());
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.deepEqual(pngSize(png), [1200, 760]);

    // 本命: Web Share API に画像ファイルと共有文を渡す。
    await page.evaluate(() => {
      window.shared = [];
      navigator.canShare = data => Array.isArray(data.files) && data.files[0] instanceof File;
      navigator.share = async data => { window.shared.push({ type: data.files[0].type, name: data.files[0].name, size: data.files[0].size, text: data.text }); };
    });
    await fc("share").first().click();
    await page.waitForFunction(() => window.shared.length === 1);
    const shared = await page.evaluate(() => window.shared[0]);
    assert.equal(shared.type, "image/png");
    assert.match(shared.name, /^suien-flavor-card-.*\.png$/);
    assert(shared.size > 1000);
    assert.match(shared.text, /SMOKE CROWN CUPで作った一台をフレーバーカードにしました。/);
    assert.match(shared.text, /#水煙前線/);
    assert.match(shared.text, /https:\/\/haseatsu114514-dot\.github\.io\/shisha-game\/remake\//);

    // 代わりの経路: 画像を保存して X の投稿画面を開く。
    await page.evaluate(() => {
      delete navigator.canShare; navigator.canShare = undefined;
      window.opened = []; window.open = (url, target) => { window.opened.push({ url, target }); return null; };
    });
    const [fallback] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }),
      fc("share").first().click()]);
    assert.match(fallback.suggestedFilename(), /^suien-flavor-card-.*\.png$/);
    await page.waitForFunction(() => window.opened.length === 1);
    const intent = new URL(await page.evaluate(() => window.opened[0].url));
    assert.equal(intent.origin + intent.pathname, "https://twitter.com/intent/tweet");
    assert.match(intent.searchParams.get("text"), /#水煙前線/);
    await page.waitForFunction(() => /Xの投稿画面/.test(document.querySelector('[data-test="flavor-card-status"]')?.textContent || ""));
    assert(!requests.some(url => !url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith(new URL(base).origin)), "no external request");

    await fc("close").first().click();
    await dialog.waitFor({ state: "detached" });
    assert(await page.evaluate(() => JSON.stringify(cardSession) === beforeCard), "the session is not changed");
    await next.click();
    await page.evaluate(() => cardResult);

    // 第1章クリアの節目: 優勝の一台が残っていれば入口を出し、旧保存（記録なし）では出さない。
    const clear = async mix => page.evaluate(async mix => {
      const { state } = await import("./js/core/state.js");
      state.tournament = mix ? { winningMix: mix } : {};
      const { showClear } = await import("./js/chapters/ch1.js");
      await showClear();
    }, mix);
    await clear(null);
    await page.locator('[data-test="end-chapter2"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, "old saves without a mix show no card button");
    await clear({ double_apple: 9.5, mint: 2.5 });
    const end = page.locator('[data-test="end-flavor-card"]:visible').first();
    await end.waitFor({ timeout: 15000 });
    assert(inside(await end.boundingBox(), viewport), `${name}: clear-screen card button on screen`);
    await page.screenshot({ path: `${shots}/flavor-card-clear-${name}.png` });
    await page.evaluate(() => { window.shared = []; navigator.canShare = () => true; navigator.share = async data => { window.shared.push(data.text); }; });
    await end.click();
    await fc("share").first().click();
    await page.waitForFunction(() => window.shared.length === 1);
    assert.match(await page.evaluate(() => window.shared[0]), /^第1章クリア。SMOKE CROWN CUPで作った一台を/);
    await fc("close").first().click();

    assert.deepEqual(errors, []);
    console.log(`PASS flavor card ${name} ${viewport.width}x${viewport.height}`);
    await context.close();
  }
} finally {
  await browser.close();
}
