// 縦の入店表示は、候補シート全体を写さず、本編のロゴ窓を店の台紙ごと表示する。
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const entry = new URL("store-logo-portrait-fixture.html", process.env.BASE_URL || "http://127.0.0.1:8123/remake/").href;
const browser = await chromium.launch({
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.route(entry, (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><html lang="ja" data-look="vertical" data-vt="on" data-vt-shell="on">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="css/bundle-base.css">
      <link rel="stylesheet" href="css/store-logos.css">
      <link rel="stylesheet" href="css/look-vertical-sheet.css">
      <link rel="stylesheet" href="css/look-vertical-home.css">
      <link rel="stylesheet" href="css/look-vertical-kuji.css">
      <link rel="stylesheet" href="css/look-vertical-ink.css">
      <link rel="stylesheet" href="css/look-vertical.css">
      <style>#stage { transform: scale(.3046875); transform-origin: top left; }</style>
      <body><div id="viewport"><div id="stage"><div id="fx"></div></div></div></body></html>`,
  }));
  await page.goto(entry);
  const results = await page.evaluate(async () => {
    const { withStoreArrival } = await import("./js/core/store-arrival.js");
    const { createCoverScene } = await import("./js/looks/vertical/cover.js");
    const { createFrame } = await import("./js/looks/vertical/frame.js");
    const { createMotionLayer } = await import("./js/looks/vertical/motion-layer.js");
    const frame = createFrame({});
    document.body.append(frame.root);
    frame.root.hidden = false;
    frame.root.dataset.scene = "cover";
    const motion = createMotionLayer();
    motion.mount();
    const cover = createCoverScene(frame, [frame.root, motion.root]);
    cover.enter();
    const fx = document.getElementById("fx");
    const stores = [];
    for (const spotId of ["naru", "adam", "minto", "ch3_club"]) {
      const curtain = { covered: Promise.resolve(), release() {} };
      const arrival = withStoreArrival(fx, curtain, { spotId }, { fast: true });
      await arrival.covered;
      const node = document.querySelector(".store-arrival");
      const card = node.querySelector(".store-arrival-card");
      const logo = card.querySelector(".store-logo");
      await logo.querySelector("img").decode();
      cover.sync({});
      const a = card.getBoundingClientRect();
      const b = logo.getBoundingClientRect();
      stores.push({
        id: logo.dataset.storeLogo,
        mounted: node.parentNode === motion.root,
        crop: getComputedStyle(logo).overflow,
        color: getComputedStyle(card).backgroundColor,
        images: card.querySelectorAll("img").length,
        mirrored: !!document.querySelector(".vt-cover-art img"),
        contained: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight
          && b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom,
        size: Math.max(b.width, b.height),
      });
      await arrival.release();
      stores.at(-1).removed = !node.isConnected;
    }
    return stores;
  });

  assert.deepEqual(results.map((result) => result.id), ["naru", "adam", "minto", "ch3_club"]);
  for (const result of results) {
    assert(result.mounted && result.contained && result.size >= 170 && result.removed, JSON.stringify(result));
    assert.equal(result.crop, "hidden");
    assert.equal(result.images, 1);
    assert.equal(result.mirrored, false);
    assert.equal(result.color, result.id === "ch3_club" ? "rgb(31, 26, 41)" : "rgb(255, 253, 247)");
  }
  console.log("PASS store-logo portrait: four adopted logos, contained plates, light and dark backgrounds, clean release");
} finally {
  await browser.close();
}
