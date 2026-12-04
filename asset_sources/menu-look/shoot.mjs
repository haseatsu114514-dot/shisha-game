// MENU の画面（ステータス・人間関係・持ち物・システム）とアワードの一覧の見た目を、縦画面で撮る（見比べ用）。
// 使い方: python3 remake/tools/serve_preview.py --port 8123 を起動してから node asset_sources/menu-look/shoot.mjs [before|after]
// 出力: asset_sources/menu-look/<before|after>/*.png（390×844・2倍）
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { seedChapterTwoDaily } from "../../remake/test/browser/look_chapter_seeds.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const tag = process.argv[2] || "after";
const out = fileURLToPath(new URL(`${tag}/`, import.meta.url));
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const PHONE = { viewport: { width: 390, height: Number(process.env.H || 844) }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const scene = page => page.evaluate(() => window.__verticalLook?.scene?.() || "");
const shot = async (page, file) => { await page.waitForTimeout(900); await page.screenshot({ path: out + file }); console.log("shot", tag, file); };

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext(PHONE)).newPage();
  page.on("pageerror", e => console.log("pageerror:", e.message));
  await page.goto(base + "?look=vertical");
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 30000 });
  await seedChapterTwoDaily(page);
  for (let i = 0; i < 8 && await scene(page) !== "map"; i++) {
    await page.locator('[data-test="vt-a"]').tap().catch(() => {});
    await page.waitForTimeout(2000);
  }
  // 受け取れるアワードを少し足しておく（知らせなし）
  await page.evaluate(async () => {
    const { grantAwards } = await import("./js/core/awards.js");
    grantAwards(["holiday_short", "no_shuffle", "smoke_three_stars"], { notify: false });
  });
  await page.waitForTimeout(600);
  await shot(page, "00_map.png");
  await page.locator('[data-test="vt-chip-menu"]').tap();
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "sheet", null, { timeout: 15000 });
  await shot(page, "01_status.png");
  for (const [id, file] of [["tab-people", "02_people.png"], ["tab-items", "03_items.png"], ["tab-system", "04_system.png"]]) {
    const chip = page.locator(`[data-test="vt-chip-${id}"]`);
    if (!(await chip.count())) { console.log("no chip", id); continue; }
    await chip.tap();
    await shot(page, file);
  }
  await page.locator('[data-test="vt-chip-tab-awards"]').tap();
  await page.waitForSelector('#modal.show [data-test="awards-menu"]', { timeout: 15000 });
  await shot(page, "05_awards_top.png");
  await page.evaluate(() => { const list = document.querySelector('[data-test="awards-menu"] .gal-award-list, [data-test="awards-menu"] .gal-scroll, [data-test="awards-menu"]'); list?.querySelector(".gal-award.locked")?.scrollIntoView({ block: "center" }); });
  await shot(page, "06_awards_locked.png");
} finally {
  await browser.close();
}
