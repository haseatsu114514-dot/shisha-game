// #4639 本編の縦画面の店番（試作と同じ画面）を開いて撮る。runTonariFloor を縦画面で呼ぶ。
// 使い方: node vfloor_shot.mjs <出力の接頭辞> [店 tonari|mukai|dubai] [待つ秒]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [prefix, venue = "tonari", wait = "8"] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8123/remake/?look=vertical", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 60000 });
await page.evaluate(async (venue) => {
  const core = await import("./js/core/state.js");
  core.newGame();
  Object.assign(core.state, { phase: "daily", chapter: venue === "tonari" ? 1 : venue === "mukai" ? 3 : 4, day: 4, slot: 0 });
  const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
  window.floorDone = null;
  runTonariFloor({ venue, seed: 7, level: 2, chapter: core.state.chapter, dusk: venue !== "mukai", night: venue === "mukai" }).then((r) => { window.floorDone = r; });
}, venue);
await page.waitForSelector('[data-test="vt-floor"]', { timeout: 20000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${prefix}_intro.png` });
await page.locator('[data-act="fl-start"]').tap();
await page.waitForTimeout(Number(wait) * 1000);
await page.screenshot({ path: `${prefix}_live.png` });
// 用件のある卓を押して、下画面が替わるところ
const table = page.locator('.fl-table:not([data-phase="empty"])').first();
if (await table.count()) { await table.tap(); await page.waitForTimeout(800); await page.screenshot({ path: `${prefix}_table.png` }); }
console.log(JSON.stringify({ errors, tables: await page.locator(".fl-table").count() }));
await browser.close();
