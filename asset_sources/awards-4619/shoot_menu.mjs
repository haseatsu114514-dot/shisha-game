// #4619 AWD23〜25・AWD31: MENU のアワードの札・MENU の赤丸・はじめてのアワード「エントリー完了」と案内を、本編の縦画面で撮る（確認用）。
// 使い方: python3 remake/tools/serve_preview.py --port 8123 を起動してから node asset_sources/awards-4619/shoot_menu.mjs
// 出力: asset_sources/awards-4619/compare/menu_*.png（390×844・2倍）
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { seedChapterTwoDaily } from "../../remake/test/browser/look_chapter_seeds.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const out = fileURLToPath(new URL("compare/", import.meta.url));
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const scene = page => page.evaluate(() => window.__verticalLook?.scene?.() || "");
const shot = async (page, file) => { await page.waitForTimeout(700); await page.screenshot({ path: out + file }); console.log("shot", file); };
const tutorial = test => `[data-test="${test}"]:not([hidden])`;
/** 案内の段を送る（吹き出しを押す）。最後の段では「やってみる」を押す */
const advance = (page, test) => page.locator(`${tutorial(test)} .vtc-tut-say`).click();
const go = (page, test) => page.locator(`${tutorial(test)} .vtc-tut-go`).click();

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
  console.log("scene:", await scene(page));

  // 地図で、はじめてのアワード「エントリー完了」を取る（本編では C.STATION で登録した後、はじめて地図に戻った時）。
  // その前に取った煙の三つ星の知らせは止めておき、後に続けて出す。ほかの2つは知らせずに足し、MENU の赤丸を 4 にする
  await page.evaluate(async () => {
    // 試験用の用意（look_chapter_seeds.mjs）は案内を済みにしているので、まだ見ていない状態に戻す
    (await import("./js/core/state.js")).state.flags._award_tutorial = 0;
    const { grantAward, grantAwards } = await import("./js/core/awards.js");
    grantAwards(["holiday_short", "no_shuffle"], { notify: false });
    grantAward("smoke_three_stars");
    grantAward("first_entry");
  });
  await page.waitForSelector('[data-test="award-notice"].show', { timeout: 15000 });
  await shot(page, "menu_badge_notice.png");
  // ① 地図: 知らせが消えたら、MENU の赤丸を指す
  await page.waitForSelector(tutorial("vt-award-tutorial"), { timeout: 20000 });
  await shot(page, "menu_tutorial_map_1.png");
  await advance(page, "vt-award-tutorial");
  await shot(page, "menu_tutorial_map_2.png");
  await advance(page, "vt-award-tutorial");
  await shot(page, "menu_tutorial_map_3.png");
  await advance(page, "vt-award-tutorial");
  await shot(page, "menu_tutorial_map_4.png");
  // ② MENU: 「やってみる」で MENU が開き、アワードの札を指す
  await go(page, "vt-award-tutorial");
  await page.waitForSelector(tutorial("vt-award-tutorial"), { timeout: 15000 });
  await shot(page, "menu_tutorial_menu.png");
  // ③ アワードの一覧: 「受け取る」→ まだのアワードのヒント → 集めた数
  await go(page, "vt-award-tutorial");
  await page.waitForSelector(tutorial("vt-award-list-tutorial"), { timeout: 15000 });
  await shot(page, "menu_tutorial_list_1.png");
  await advance(page, "vt-award-list-tutorial");
  await shot(page, "menu_tutorial_list_2.png");
  await advance(page, "vt-award-list-tutorial");
  await shot(page, "menu_tutorial_list_3.png");
  await go(page, "vt-award-list-tutorial");
  await page.waitForSelector('[data-test="vt-award-list-tutorial"]', { state: "detached", timeout: 10000 });
  await page.locator('[data-test="gal-award-claim-first_entry"]').click();
  await shot(page, "menu_awards_claimed_one.png");
  // 一覧を閉じると MENU に戻る（アワードの札の赤丸は受け取ったぶん減る）
  await page.locator('[data-test="awards-close"]').click();
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "sheet", null, { timeout: 15000 });
  await shot(page, "menu_sheet_awards.png");
  // MENU を閉じて地図: MENU の赤丸
  await page.locator('[data-test="vt-a"]').tap();
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "map", null, { timeout: 15000 });
  await shot(page, "menu_map_badge.png");
  console.log("flag:", await page.evaluate(() => window.__remake?.state?.flags?._award_tutorial));
} finally {
  await browser.close();
}
