// #4993 の3案を本物の吸い出し画面で撮る。
// python3 remake/tools/serve_preview.py --port 8149
// CHROME_EXECUTABLE_PATH=... node remake/test/browser/runaway_shots.mjs
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { installLoadingComicReader } from "./loading_reader.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const target = process.env.SHOTS || path.join(process.env.HOME, "workspace/shisha-game/work/codex-4993-runaway/shots");
fs.mkdirSync(target, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE_PATH });
try {
  for (const design of ["a", "b", "c"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await installLoadingComicReader(page);
    await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:8149/remake/"}?look=vertical&verticalOnly=1&runawayDesign=${design}`);
    await page.locator('[data-test="vt-title-new"]').waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const session = await import("./js/craft/session.js");
      const pull = await import("./js/craft/pull.js");
      core.newGame();
      session.craftTest.auto = null;
      core.state.stamina = 80;
      const cs = session.newSession("drill");
      cs.environment.rainy = false;
      cs.holes = { total: 24, minimumComplete: true };
      cs.pack = "normal";
      cs.steam = { temp: .45, score: 58, hits: 3, concentration: 1 };
      const bench = session.openBench(cs);
      while (!bench.root.isConnected) await new Promise(requestAnimationFrame);
      window.runawayShotSession = cs;
      window.runawayShotRun = pull.runPull(cs);
    });
    await page.locator('[data-test="vt-pull-stop"]:not([disabled])').waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".vtc-pull-dial .pull-runaway-cell").length === 6);
    await page.waitForFunction(() => [...document.querySelectorAll(".vtc img[src]")]
      .filter(image => image.getClientRects().length).every(image => image.complete && image.naturalWidth));
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator(".vtc-pull-dial .pull-runaway-cell").count(), 6);
    assert.equal(await page.locator(".vtc-pull-dial").getAttribute("data-runaway-design"), design);
    assert.deepEqual(errors, []);
    await savePortrait(page, { path: path.join(target, `design-${design}.png`) });
    await page.close();
  }
} finally {
  await browser.close();
}
