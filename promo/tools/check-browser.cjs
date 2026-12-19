#!/usr/bin/env node
// Serve the repository root locally before running this, or point PROMO_URL at a deployment.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const expected = "https://haseatsu114514-dot.github.io/shisha-game/promo/";
const entry = process.env.PROMO_URL || "http://127.0.0.1:8124/promo/";
const evidence = process.env.PROMO_PROOF;
if (evidence) fs.mkdirSync(evidence, { recursive: true });
const screen = async (page, name) => {
  if (!evidence) return;
  // Capture the actual artwork, not the empty frame before lazy-loaded images arrive.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(done));
    const visible = [...document.images].filter((img) => {
      if (!img.getAttribute("src") || img.closest("details:not([open])") || getComputedStyle(img).visibility === "hidden") return false;
      const r = img.getBoundingClientRect();
      return r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    });
    await Promise.all(visible.map((img) => img.decode()));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await page.screenshot({ path: path.join(evidence, name + ".png") });
};
const openSection = (page, id) => page.locator(id).evaluate((node) => node.scrollIntoView({ behavior: "instant", block: "start" }));
const catalog = ["#story", "#character", "#system", "#world", "#gallery", "#spec"];
const sizes = [
  ["desktop", 1440, 960, false],
  ["laptop", 1024, 768, false],
  ["tablet", 768, 1024, true],
  ["mobile", 390, 844, true],
  ["compact", 320, 568, true],
  ["landscape", 844, 390, true],
];

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  try {
    const results = [];
    for (const [name, width, height, phone] of sizes) {
      const page = await browser.newPage({
        viewport: { width, height }, isMobile: phone, hasTouch: phone,
        reducedMotion: "reduce", deviceScaleFactor: 1,
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(entry)) errors.push(r.status() + " " + r.url()); });
      await page.goto(entry, { waitUntil: "domcontentloaded" });
      await page.locator(".hero .kv.is-on").evaluate((img) => img.decode());
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.title(), "水煙前線 -EN:CODE- 公式サイト");
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), expected);
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), expected);
      assert.equal(await page.locator('meta[property="og:image:width"]').getAttribute("content"), "1200");
      assert.equal(await page.locator('meta[property="og:image:height"]').getAttribute("content"), "630");
      const mainPlay = page.locator(".hero-copy [data-play-link]");
      const box = await mainPlay.boundingBox();
      assert(box && box.width >= 44 && box.height >= 44 && box.y + box.height <= height,
        `${name}: primary play link must be reachable in the first viewport (${JSON.stringify(box)})`);
      assert.equal(await page.locator('[data-play-link]').count(), 3);
      assert.deepEqual(await page.locator('[data-play-link]').evaluateAll((a) => a.map((node) => node.getAttribute("href"))),
        ["../remake/", "../remake/", "../remake/"]);
      assert.equal(new URL(await page.locator(".fan [data-share]").getAttribute("href")).searchParams.get("url"), expected);
      if (["desktop", "mobile", "compact"].includes(name)) await screen(page, "after-" + name);
      assert.equal(await page.locator(".reel-auto").isVisible(), false);
      if (name === "mobile") {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.locator(".reel-auto").click();
        assert.equal(await page.locator(".reel-auto").getAttribute("aria-pressed"), "true");
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.locator(".reel-auto").waitFor({ state: "hidden" });
        assert.equal(await page.locator(".reel-auto").getAttribute("aria-pressed"), "false");
      }
      await page.locator('.reel-tab[data-kv="town"]').press("ArrowRight");
      await page.waitForFunction(() => document.querySelector('.reel-tab[data-kv="minto"]').getAttribute("aria-pressed") === "true");
      assert.equal(await page.locator(".hero .kv.is-on").getAttribute("data-kv"), "minto");
      await page.locator('.reel-tab[data-kv="minto"]').press("ArrowLeft");
      await page.waitForFunction(() => document.querySelector('.reel-tab[data-kv="town"]').getAttribute("aria-pressed") === "true");
      await page.locator(".read-opening").click();
      assert.equal(new URL(page.url()).hash, "#intro");
      if (["desktop", "mobile", "compact"].includes(name)) await screen(page, "after-" + name + "-intro");
      for (const branch of ["accept", "hesitate"]) {
        const choice = page.locator(`#intro details[data-branch="${branch}"]`);
        await choice.locator("summary").press("Enter");
        assert.equal(await choice.locator(".answer").isVisible(), true);
        assert.equal(await page.locator("#intro details[open]").count(), 1);
      }
      await page.locator("#intro details[open] summary").press("Enter");

      if (width <= 820) {
        await page.locator(".head-menu").click();
        assert.equal(await page.locator(".head-menu").getAttribute("aria-expanded"), "true");
        assert.equal(await page.locator(".head-nav a").first().evaluate((a) => a === document.activeElement), true);
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".head-menu").getAttribute("aria-expanded"), "false");
        assert.equal(await page.locator(".head-menu").evaluate((a) => a === document.activeElement), true);
        await page.locator(".head-menu").click();
      }
      await page.locator('.head-nav a[href="#story"]').click();
      assert.equal(new URL(page.url()).hash, "#story");
      if (width <= 820) assert.equal(await page.locator(".head-menu").getAttribute("aria-expanded"), "false");

      for (const id of catalog) {
        await openSection(page, id);
        assert.equal(await page.locator(id + " h2").first().isVisible(), true);
        const sizes = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
        assert.deepEqual(sizes, [width, width], name + " unexpected horizontal page scroll at " + id);
        if (["desktop", "mobile"].includes(name)) await screen(page, "after-" + name + "-" + id.slice(1));
      }
      await openSection(page, "#system");
      const selectedPanel = () => page.locator(".step:not([hidden])").getAttribute("id");
      for (const [key, id] of [["ArrowRight", "talk"], ["End", "contest"], ["Home", "street"], ["ArrowLeft", "contest"]]) {
        await page.locator('.flow-nav [aria-selected=true]').press(key);
        assert.equal(await selectedPanel(), "play-" + id);
        assert.equal(await page.evaluate(() => document.activeElement.id), "tab-" + id);
      }
      await page.locator("#tab-craft").click();
      assert.equal(await selectedPanel(), "play-craft");
      await page.locator("#play-craft .shot").first().press("Enter");
      assert.equal(await page.locator("#lightbox .lightbox-count").textContent(), "1 / 2");
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator("#lightbox .lightbox-count").textContent(), "2 / 2");
      await page.keyboard.press("Escape");
      await page.locator("#lightbox").waitFor({ state: "hidden" });

      await openSection(page, "#character");
      const castFirst = page.locator('.cast-tab[data-cast="hajime"]');
      await castFirst.press("ArrowRight");
      assert.equal(await page.locator("#cast-sumi").isVisible(), true);
      assert.equal(await page.locator("#cast-hajime").isVisible(), false);
      await page.locator('.cast-tab[data-cast="kuraudo"]').click();
      assert.equal(await page.locator("#cast-kuraudo").isVisible(), true);
      assert.equal(await page.locator('.cast-tab[data-cast="kuraudo"]').getAttribute("aria-pressed"), "true");
      await openSection(page, "#world");
      await page.locator('.tone [data-tone="night"]').click();
      assert.equal(await page.locator(".town").getAttribute("data-tone"), "night");
      await page.locator(width <= 820 ? ".shop-tab[data-shop=eden]" : ".pin[data-shop=eden]").click();
      assert.equal(await page.locator("#shop-eden").isVisible(), true);
      assert.equal(await page.locator("#shop-tonari").isVisible(), false);

      await openSection(page, "#gallery");
      const first = page.locator(".screenshot-shelf .shot").first();
      await first.press("Enter");
      const dialog = page.locator("#lightbox");
      assert.equal(await dialog.isVisible(), true);
      await dialog.locator("img").evaluate((img) => img.decode());
      assert.equal(await dialog.locator(".lightbox-count").textContent(), "1 / 8");
      const portrait = await dialog.locator("img").evaluate((img) => {
        const bounds = img.getBoundingClientRect();
        return { natural: img.naturalWidth / img.naturalHeight, rendered: bounds.width / bounds.height,
          naturalW: img.naturalWidth, boundsW: bounds.width, boundsH: bounds.height };
      });
      assert(portrait.rendered > .41 && portrait.rendered < .50 && Math.abs(portrait.natural - portrait.rendered) < .008,
        `${name}: portrait stretched/cropped: ${JSON.stringify(portrait)}`);
      assert.equal(await dialog.locator(".lightbox-original").getAttribute("href"), await first.evaluate((a) => a.href));
      if (name === "mobile") await screen(page, "after-mobile-image-view");
      await page.keyboard.press("ArrowRight");
      assert.equal(await dialog.locator(".lightbox-count").textContent(), "2 / 8");
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await first.evaluate((el) => el === document.activeElement), true);
      await page.locator("[data-open-illustrations]").click();
      assert.equal(await page.locator("#illustrations").evaluate((details) => details.open), true);
      await page.locator(".illustrated-shelf .shot").first().click();
      await dialog.locator("img").evaluate((img) => img.decode());
      assert.match(await dialog.locator(".lightbox-count").textContent(), /^1 \/ 12$/);
      await dialog.locator(".lightbox-close").click();

      const hero = await page.locator(".hero .kv.is-on").evaluate((img) => img.currentSrc.split("/").pop());
      assert.match(new URL(hero, entry).pathname, width <= 820 ? /kv-town-tall\.webp$/ : /kv-town(?:-s)?\.webp$/);
      assert.deepEqual(errors, [], name + " errors");
      results.push({ name, width, height, hero, playBottom: Math.round(box.y + box.height), modalWidth: Math.round(portrait.boundsW), modalHeight: Math.round(portrait.boundsH) });
      await page.close();
    }
    const noJS = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await noJS.goto(entry);
    assert.equal(await noJS.locator(".hero-cta a[data-play-link]").getAttribute("href"), "../remake/");
    await noJS.locator(".read-opening").click();
    await noJS.locator('#intro [data-branch="hesitate"] summary').click();
    assert.equal(await noJS.locator("#intro details[open] .answer").isVisible(), true);
    assert.equal(await noJS.locator(".flow-nav").isVisible(), false);
    assert.equal(await noJS.locator(".flow .step:visible").count(), 4);
    const stillOpens = new URL(await noJS.locator(".screenshot-shelf .shot").first().getAttribute("href"), entry).href;
    await noJS.locator(".screenshot-shelf .shot").first().click();
    await noJS.waitForURL(stillOpens);
    await noJS.close();
    if (evidence) fs.writeFileSync(path.join(evidence, "browser-check.json"), JSON.stringify(results, null, 2));
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
