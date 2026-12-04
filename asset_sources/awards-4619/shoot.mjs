// #4619 アワードの知らせとギャラリーを、本編の縦画面で撮る（確認用）。
// 使い方: python3 remake/tools/serve_preview.py --port 8123 を起動してから node asset_sources/awards-4619/shoot.mjs
// 出力: asset_sources/awards-4619/compare/ingame_*.png
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { seedChapterTwoDaily } from "../../remake/test/browser/look_chapter_seeds.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const out = fileURLToPath(new URL("compare/", import.meta.url));
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const scene = page => page.evaluate(() => window.__verticalLook?.scene?.() || "");
const shotWhenShown = async (page, id, file) => {
  const card = `[data-test="award-notice"][data-award="${id}"]`;
  await page.waitForSelector(card + ".show", { timeout: 15000 });
  await page.waitForTimeout(1500); // 光が横切り終わってから
  await page.screenshot({ path: out + file });
  await page.waitForSelector(card, { state: "detached", timeout: 15000 });
};

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext(PHONE)).newPage();
  page.on("pageerror", e => console.log("pageerror:", e.message));
  await page.goto(base + "?look=vertical");
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 30000 });
  await seedChapterTwoDaily(page);
  // 朝の札・行き先の選択を進めて地図へ
  for (let i = 0; i < 8 && await scene(page) !== "map"; i++) {
    await page.locator('[data-test="vt-a"]').tap().catch(() => {});
    await page.waitForTimeout(2000);
  }
  console.log("scene:", await scene(page));

  // ① 地図の画面で、告白が実った保存（みんとと恋人になった）→ 保存のたびの判定で
  //    「ふたりになった日」（ブロンズ）→ 人ごとの「みんととの絆」（恋人は♥5扱い。恋人のアワードは♥5に一本化）
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    core.state.lovers = ["minto"];
    core.save();
  });
  await shotWhenShown(page, "first_lover", "ingame_notice_map_bronze.png");
  await shotWhenShown(page, "bond_minto", "ingame_notice_bond.png");

  // ② 続けて獲得したら1つずつ順に: 「煙の三つ星」（ゴールド）→「手札のままで」（シルバー）
  await page.evaluate(async () => {
    const { grantAward, grantAwards } = await import("./js/core/awards.js");
    grantAward("smoke_three_stars");
    grantAward("no_shuffle");
    // 報酬がくじの無料券のアワード（休日が足りない）も、知らせなしで足しておく（③' の撮影用）
    grantAwards(["holiday_short"], { notify: false });
  });
  await shotWhenShown(page, "smoke_three_stars", "ingame_notice_map_gold.png");
  await shotWhenShown(page, "no_shuffle", "ingame_notice_map_silver.png");

  // ②' 報酬の受け取り: MENU →「アワード」（当時はシステムの中の「アワード（受け取り N）」。AWD23 で MENU の札へ）→ アワードのメニューで「まとめて受け取る」
  await page.evaluate(async () => { void (await import("./js/daily/menu.js")).openMenu({ tab: "system" }); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + "ingame_menu_awards.png" });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  await page.evaluate(async () => { void (await import("./js/scenes/gallery.js")).openAwards(); });
  await page.waitForSelector('[data-test="awards-menu"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "ingame_awards_claim.png" });
  await page.locator('[data-test="gal-award-claim-all"]').click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: out + "ingame_awards_claimed.png" });
  await page.locator('[data-test="awards-close"]').click();
  await page.waitForTimeout(800);

  // ③ 会話の途中（tonari に入ってスミさんと話す）: 会話の箱・下の操作には重ならない
  await page.evaluate(async () => { const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = false; });
  for (let i = 0; i < 6 && await scene(page) !== "vn"; i++) {
    await page.locator('[data-test="vt-a"]').tap().catch(() => {});
    await page.waitForTimeout(2500);
  }
  console.log("scene:", await scene(page));
  await page.evaluate(async () => {
    const { grantAward } = await import("./js/core/awards.js");
    grantAward("axe_ace");
  });
  await shotWhenShown(page, "axe_ace", "ingame_notice_dialogue.png");

  // ③' 受け取った「休日が足りない」の報酬のシーシャくじ無料券: 地元の店のシーシャくじに「無料券で引く」が出る
  await page.evaluate(async () => { void (await import("./js/daily/shop.js")).openShop({ direct: true }); });
  await page.waitForTimeout(1500);
  // 店員のあいさつ（会話）が出たら送ってから、くじのタブへ
  for (let i = 0; i < 6 && await scene(page) === "vn"; i++) {
    await page.locator('[data-test="vt-a"]').tap().catch(() => {});
    await page.waitForTimeout(1200);
  }
  await page.evaluate(() => document.querySelector('.shop-tab[data-tab="kuji"]')?.click());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + "ingame_kuji_free.png" });
  // 店を出る（本編の「← 店を出る」）。（会話の撮影の後にする。店に寄ると、その後の進み方が変わる）
  await page.evaluate(() => document.querySelector('[data-test="shop-leave"]')?.click());
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "map", null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  // ④ タイトル → ギャラリー → アワード（獲得済みは新しい順、未獲得は灰色、隠しアワードは ？？？）
  await page.goto(base + "?look=vertical");
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 30000 });
  await page.evaluate(async () => { void (await import("./js/scenes/gallery.js")).openGallery(); });
  await page.waitForSelector('[data-test="gallery-view-awards"]', { timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + "ingame_gallery_works.png" });
  await page.locator('[data-test="gallery-view-awards"]').click();
  await page.waitForSelector('[data-test="gallery-awards"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "ingame_gallery_awards.png" });
  await page.locator('[data-test="gallery-awards"]').evaluate(node => { node.scrollTop = node.scrollHeight * 0.22; });
  await page.waitForTimeout(800);
  await page.screenshot({ path: out + "ingame_gallery_awards_locked.png" });
  // 人ごと（会った人は顔と名前、まだ会っていない人は伏せる）
  await page.locator(".gal-award-section").evaluate(node => node.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + "ingame_gallery_people.png" });
} finally {
  await browser.close();
}
