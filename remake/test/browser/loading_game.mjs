// The comic loading screen in the real game (core/loading.js comicLoadingRequired; 2026-11-12 owner
// "漫画はマストで出して欲しい", "決まった場面は毎回出す"):
// - boot is a fixed point: players read one comic and tap (or press Enter) to open the title;
// - chapter starts and resumes (core/ui.js withChapterLoading) show it every time;
// - scene loading can share the comic gate and resumes automatically after a visible minimum.
// - in-game workbench entry does not show a comic gate (craft/loading.js); optional activity comics still never block ready assets.
// - the gallery's picture wait stays the small inline notice.
// Automated browsers keep the old behaviour (plain boot gate, small notices), so every other browser
// check reaches the title and its scenes as before.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { LOADING_COMICS } from "../../js/core/loading-comics.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
let failed = 0;
async function check(label, body, { mode = null, viewport = { width: 1280, height: 720 }, touch = false, holdGame = false, entry = base, initScript } = {}) {
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
  if (mode) await context.addInitScript(value => localStorage.setItem("suien_loading_comics", value), mode);
  const page = await context.newPage();
  // Keep the static boot screen in place until its two decoded panels have been measured.
  let releaseGame;
  if (holdGame) {
    const wait = new Promise(resolve => { releaseGame = resolve; });
    await page.route("**/js/main.js*", async route => { await wait; await route.continue(); });
  }
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(30000);
  try {
    if (initScript) await page.addInitScript(initScript);
    await page.goto(entry, { waitUntil: holdGame ? "domcontentloaded" : "load" });
    await body(page, releaseGame);
    assert.deepEqual(errors, [], "Unexpected browser errors");
    console.log(`[loading-game] PASS: ${label}`);
  } catch (error) {
    failed++;
    console.error(`[loading-game] FAIL: ${label}\n${error.stack || error}`);
  } finally { releaseGame?.(); await context.close(); }
}

const initialComicCast = new Set(["hajime", "tsumugi", "sumi", "salaryman"]);
const freshTitles = new Map(LOADING_COMICS.filter(comic => comic.minChapter === 1 && comic.cast.every(id => initialComicCast.has(id)))
  .map(comic => [comic.title, comic.id]));
assert(freshTitles.size > 0, "a first boot has comics to show");
// 縦持ちの端末と設定シートは縦画面の様式で開く（テスト用の HTML は既定が旧版なので、縦は ?look=vertical で選ぶ）。
const vertical = new URL("?look=vertical", base).href;

for (const [label, options] of [["pc", {}], ["phone-touch", { viewport: { width: 390, height: 844 }, touch: true, entry: vertical }]]) {
  await check(`boot-shows-a-comic-${label}`, async page => {
    await page.locator(".loading-gate.is-ready").waitFor();
    const title = await page.locator(".loading-comic-title").innerText();
    assert(freshTitles.has(title), `Without a save, the comic is from the starting cast, got ${title}`);
    assert.equal(await page.locator('[data-test="title-new"]').count(), 0, "The title waits until the reader moves on");
    assert.equal(await page.locator(".loading-gate .loading-proceed").innerText(), "タップで進む");
    const music = await page.evaluateHandle(() => window.bootTitleAudio);
    assert(await music.evaluate(a => a?.paused && a.currentTime === 0), "The boot comic prepares title music silently");
    assert(await page.evaluate(() => window.bootDataReadyAtTitleAudio), "Title music starts loading after the boot data is ready");
    if (options.touch) await page.locator(".loading-gate").tap();
    else await page.keyboard.press("Enter");
    await page.locator('[data-test="title-new"]').waitFor();
    await page.waitForFunction(a => !a.paused && a.currentTime > 0, music);
    await page.locator("#boot").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_loading_comics_read"))), [freshTitles.get(title)],
      "The boot comic counts as read once the reader moves on");
  }, { mode: "always", ...options, initScript: () => {
    const load = HTMLMediaElement.prototype.load;
    HTMLMediaElement.prototype.load = function () {
      if (this.src.endsWith("/title.mp3") && document.body.dataset.screen === "boot") {
        window.bootTitleAudio = this;
        window.bootDataReadyAtTitleAudio = !!window.__remake?.DB.dialogues.ch1_opening;
      }
      return load.call(this);
    };
  } });
}
// While the game itself downloads (index.html #boot, before any module runs), the boot screen already
// shows a new-game comic; the loading screen that follows goes on with the same episode and its art.
for (const [label, options] of [
  ["pc", {}],
  ["phone-touch", { viewport: { width: 390, height: 844 }, touch: true, entry: vertical }],
  ["small-phone-touch", { viewport: { width: 320, height: 568 }, touch: true, entry: vertical }],
]) {
  await check(`static-boot-screen-shows-the-comic-${label}`, async (page, releaseGame) => {
    const panels = root => page.locator(`${root} .loading-panels img`).evaluateAll(images => images.map(img => {
      const { left, top, width, height } = img.getBoundingClientRect();
      return { src: img.currentSrc, left, top, width, height };
    }));
    await page.locator("#boot.has-comic .boot-comic.is-ready").waitFor();
    const initial = await panels("#boot");
    assert.equal(initial.length, 2, "Both images are in the static comic before the game starts");
    assert(initial.every(img => img.src && img.width > 0 && img.height > 0), "The static panels have artwork and size");
    const staticTitle = await page.locator(".boot-comic-title").innerText();
    assert(freshTitles.has(staticTitle), `The boot screen shows a new-game comic, got ${staticTitle}`);
    const fits = await page.evaluate(() => {
      const box = document.querySelector(".boot-comic").getBoundingClientRect();
      return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
    });
    assert(fits, "The boot screen's comic sheet fits the screen before the stage is fitted");
    releaseGame();
    await page.locator(".loading-gate.is-ready").waitFor();
    assert.equal(await page.locator(".loading-comic-title").innerText(), staticTitle, "The loading screen goes on with the same comic");
    const ready = await panels(".loading-gate");
    assert.equal(ready.length, 2, "The game took over both images");
    for (const [i, panel] of ready.entries()) {
      assert.equal(panel.src, initial[i].src, `The game keeps panel ${i + 1} in reading order`);
      for (const key of ["left", "top", "width", "height"]) {
        assert(Math.abs(panel[key] - initial[i][key]) <= 1,
          `Panel ${i + 1} ${key} moved from ${initial[i][key]} to ${panel[key]} during handoff`);
      }
    }
    assert.equal(await page.locator("#boot").evaluate(node => getComputedStyle(node).visibility), "hidden",
      "The empty boot frames cannot show through when the loading screen fades out");
    // The boot screen is built from the loading screen's parts (owner 2026-11-17: the stack must not move),
    // so when the game's loading screen takes over, the logo, sheet, gauge, status and prompt stay put.
    const stacks = await page.evaluate(() => ["#boot", ".loading-gate"].map(root => [".loading-logo", ".loading-card", ".loading-bar", ".loading-status", ".loading-proceed"]
      .map(part => { const box = document.querySelector(`${root} ${part}`).getBoundingClientRect(); return [Math.round(box.top), Math.round(box.height)]; })));
    assert.deepEqual(stacks[1], stacks[0], "The loading screen takes over the boot screen at the same place");
    await page.keyboard.press("Enter");
    await page.locator('[data-test="title-new"]').waitFor();
  }, { mode: "always", holdGame: true, ...options });
}
const openTitle = async page => {
  await page.locator(".loading-gate.is-ready").waitFor();
  await page.keyboard.press("Enter");
  await page.locator('[data-test="title-new"]').waitFor();
  await page.locator("#boot").waitFor({ state: "detached" });
  // Past the gap in which a follow-up gate shows progress only (core/loading.js FIXED_GAP_MS).
  await page.waitForTimeout(2100);
};
await check("chapter-start-and-resume-show-a-comic-every-time", async page => {
  await openTitle(page);
  await page.evaluate(() => {
    window.__chapter = import("./js/core/ui.js").then(ui => ui.withChapterLoading(() => Promise.resolve({ chapter: 2 }), "第2章の街へ向かっています…"));
  });
  await page.locator(".loading-gate.is-ready").waitFor();
  assert(await page.locator(".loading-panels img").count() === 2, "The chapter loading screen carries a comic");
  assert.equal(await page.evaluate(() => Promise.race([window.__chapter.then(() => "settled"), new Promise(r => setTimeout(() => r("waiting"), 300))])),
    "waiting", "The chapter waits until the reader moves on");
  await page.keyboard.press("Enter");
  assert.deepEqual(await page.evaluate(() => window.__chapter), { chapter: 2 });
  await page.locator(".loading-gate").waitFor({ state: "detached" });
}, { mode: "always" });
await check("minigame-heat-and-comic-reading-hold", async page => {
  // Advance through a long wait and a long read without waiting in real time.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await page.evaluate(async () => {
    const { newGame } = await import("./js/core/state.js");
    const { withMinigameLoading } = await import("./js/minigames/minigame-loading.js");
    newGame();
    window.run = withMinigameLoading(({ report }) => new Promise(resolve => {
      window.report = report;
      window.finish = resolve;
      report(1, 2);
    }), { host: document.querySelector("#loading-demo") });
  });
  await page.clock.runFor(1600);
  const gate = page.locator(".loading-gate");
  await gate.locator(".loading-panels img").first().waitFor();
  const title = await gate.locator(".loading-comic-title").innerText();
  assert(freshTitles.has(title));
  assert.equal(await gate.locator(".loading-status").innerText(), "LOADING…");
  const gauge = () => gate.evaluate(node => {
    const fill = node.querySelector(".loading-bar-fill");
    const coal = node.querySelector(".loading-gauge .loading-coal");
    return {
      heat: Number(getComputedStyle(coal, "::after").opacity),
      progress: Number(getComputedStyle(node).getPropertyValue("--loading-progress")),
      fraction: fill.getBoundingClientRect().width / fill.parentElement.getBoundingClientRect().width,
      ready: node.classList.contains("is-ready"),
    };
  });
  assert(await gate.locator(".loading-gauge .loading-tongs").isVisible());
  const barBox = await gate.locator(".loading-bar").boundingBox();
  const coalBox = await gate.locator(".loading-coal").boundingBox();
  assert(coalBox.x > barBox.x + barBox.width, "Leave a gap between the end of the gauge and the charcoal");
  assert(coalBox.x + coalBox.width <= 320, "The charcoal stays on screen on small phones");
  const movingSparks = () => gate.locator(".loading-sparks").evaluate(node => node.getAnimations({ subtree: true }).length);
  assert(await movingSparks() > 0, "A few sparks rise from the heated coal");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await movingSparks(), 0, "The coal keeps its colour without moving sparks under reduced motion");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const half = await gauge();
  assert(!half.ready && half.progress === .5 && Math.abs(half.fraction - .5) < .01 && half.heat < 1, JSON.stringify(half));
  await page.evaluate(() => window.report(2, 2));
  await page.keyboard.press("Enter");
  await page.clock.fastForward(12000);
  const pending = await gauge();
  assert(!pending.ready && pending.progress < 1 && pending.fraction < 1 && pending.heat < 1, JSON.stringify(pending));
  assert(pending.fraction > half.fraction && pending.heat > half.heat, "The coal heats as the gauge fills");
  assert.equal(await gate.locator(".loading-comic-title").innerText(), title, "Long preparations keep a single comic");
  await page.evaluate(() => window.finish("prepared"));
  await page.clock.runFor(1000);
  await page.evaluate(() => window.report(2, 2)); // 遅れて届いた進捗で完了表示を巻き戻さない。
  const full = await gauge();
  assert(full.ready && full.progress === 1 && Math.abs(full.fraction - 1) < .01 && full.heat === 1, JSON.stringify(full));
  assert.equal(await gate.locator(".loading-status").innerText(), "準備完了");
  await page.clock.fastForward(12000);
  assert.equal(await gate.locator(".loading-comic-title").innerText(), title, "The comic waits for its reader");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.run), "prepared");
  assert.equal(await page.locator(".demo-scene").evaluate(node => node.inert), false);
}, { mode: "always", touch: true, viewport: { width: 320, height: 568 }, entry: new URL("loading-preview.html", base).href });

await check("scene-waits-stay-compact", async page => {
  await openTitle(page);
  const wait = await page.evaluate(async () => {
    const [{ loadingNotice }, { withLoadingNotice }] = await Promise.all([import("./js/core/ui.js"), import("./js/core/module-loading.js")]);
    const seen = { small: 0, full: 0 };
    const observer = new MutationObserver(records => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node.matches?.(".loading-gate")) seen.full++;
        if (node.matches?.(".vn-loading")) seen.small++;
      }
    });
    observer.observe(document.body, { subtree: true, childList: true });
    await withLoadingNotice(new Promise(resolve => setTimeout(resolve, 100)), loadingNotice("場面を準備しています…"));
    const quick = { ...seen };
    const result = await withLoadingNotice(new Promise(resolve => setTimeout(() => resolve("prepared"), 1200)), loadingNotice("場面を準備しています…"));
    observer.disconnect();
    return { quick, seen, result, gone: !document.querySelector(".vn-loading") };
  });
  assert.deepEqual(wait, { quick: { small: 0, full: 0 }, seen: { small: 1, full: 0 }, result: "prepared", gone: true });
  // A failed wait closes the screen without holding the reader, and the failure reaches the caller.
  const failure = await page.evaluate(async () => {
    const [{ loadingNotice }, { withLoadingNotice }] = await Promise.all([import("./js/core/ui.js"), import("./js/core/module-loading.js")]);
    let ready = false;
    const observer = new MutationObserver(() => { if (document.querySelector(".loading-gate.is-ready")) ready = true; });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const message = await withLoadingNotice(new Promise((_, reject) => setTimeout(() => reject(new Error("offline")), 900)), loadingNotice("場面を準備しています…"))
      .then(() => "resolved", error => error.message);
    await new Promise(resolve => setTimeout(resolve, 400));
    observer.disconnect();
    return { message, ready, closed: !document.querySelector(".loading-gate, .vn-loading") };
  });
  assert.deepEqual(failure, { message: "offline", ready: false, closed: true });
  // The gallery's picture wait (not a change of scene) keeps the small inline notice.
  const inline = await page.evaluate(async () => {
    const { loadingNotice } = await import("./js/core/ui.js");
    const notice = loadingNotice("画像を読み込んでいます…", { inline: true });
    notice.onShow();
    const small = !!document.querySelector(".vn-loading[data-test='module-loading']") && !document.querySelector(".loading-gate");
    notice.onHide();
    return small && !document.querySelector(".vn-loading");
  });
  assert.equal(inline, true);
}, { mode: "always" });
await check("scene-assets-use-only-a-compact-notice", async page => {
  const quickNotices = await page.evaluate(async () => {
    // Use the preview stage so this case can exercise the scene wait without booting the game.
    const stage = document.querySelector("#loading-demo");
    stage.id = "stage";
    stage.firstElementChild.id = "screen";
    const { layers, withSceneLoading, withScenePreparation } = await import("./js/core/ui.js");
    layers.fx = stage.appendChild(document.createElement("div"));
    const readBefore = localStorage.getItem("suien_remake_loading_comics_read");
    const seen = [];
    const observer = new MutationObserver(records => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node.matches?.(".loading-gate, .vn-loading")) seen.push(node.className);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    await withSceneLoading(sleep(100), "短い読み込み");
    await withScenePreparation(Object.assign(sleep(650), { assetsReady: Promise.resolve() }));
    const quick = [...seen];
    const assets = new Promise(resolve => { window.finishSceneAssets = resolve; });
    window.sceneWait = withSceneLoading(assets, "場面を準備しています…").then(value => {
      observer.disconnect();
      return { value, seen, readBefore, readAfter: localStorage.getItem("suien_remake_loading_comics_read") };
    });
    return quick;
  });
  assert.deepEqual(quickNotices, [], "A cache hit or a long animation with ready art adds no loading UI");
  const notice = page.locator('.vn-loading[data-test="module-loading"]');
  await notice.waitFor({ state: "attached" });
  assert.equal(await notice.textContent(), "場面を準備しています…");
  assert.equal(await page.locator(".loading-gate").count(), 0);
  assert.equal(await page.locator("#stage > #screen").evaluate(node => node.inert), false);
  const result = await page.evaluate(() => { window.finishSceneAssets("ready"); return window.sceneWait; });
  assert.equal(result.value, "ready", "Continues without a tap");
  assert.deepEqual(result.seen, ["vn-loading"], "A scene wait shows only the inline notice");
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  assert.equal(result.readAfter, result.readBefore);
}, { mode: "always", entry: new URL("loading-preview.html", base).href });
await check("workbench-warm-and-slow-with-retry", async page => {
  await openTitle(page);
  // Real production bench loader, with deterministic asset response times at its boundary.
  await page.evaluate(async () => {
    const { prepareBenchEntry } = await import("./js/craft/loading.js");
    window.__waitBench = prepareBenchEntry;
    window.__benchCalls = [];
    new MutationObserver(records => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node.matches?.(".loading-gate, .vn-loading")) window.__benchCalls.push(node.className);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  for (let turn = 0; turn < 4; turn++) {
    assert.equal(await page.evaluate(() => window.__waitBench(Promise.resolve("warm"), 1)), "warm");
  }
  assert.deepEqual(await page.evaluate(() => window.__benchCalls), []);
  await page.evaluate(() => {
    const assets = new Promise((_, reject) => { window.__failBench = () => reject(new Error("offline")); });
    window.__benchDone = window.__waitBench(assets, 1).catch(error => error.message);
  });
  await page.waitForTimeout(1800);
  assert.deepEqual(await page.evaluate(() => window.__benchCalls), [], "In-game workbench entry does not open a loading comic gate");
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  await page.evaluate(() => window.__failBench());
  assert.equal(await page.evaluate(() => window.__benchDone), "offline");
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  assert.equal(await page.locator("#stage > #screen").evaluate(node => node.inert), false);
  await page.evaluate(() => {
    const assets = new Promise(resolve => { window.__finishBench = () => resolve("ready"); });
    window.__benchDone = window.__waitBench(assets, 1);
  });
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  await page.evaluate(() => window.__finishBench());
  assert.equal(await page.evaluate(() => window.__benchDone), "ready");
  assert.deepEqual(await page.evaluate(() => window.__benchCalls), []);
  // If the actual assets beat the optional comic download, do not keep the player on this gate.
  let releaseArt, startedArt;
  const holdArt = new Promise(resolve => { releaseArt = resolve; });
  const artRequested = new Promise(resolve => { startedArt = resolve; });
  await page.route("**/slow-optional-comic-*.webp", async route => {
    startedArt();
    await holdArt;
    await route.abort().catch(() => {});
  });
  try {
    await page.evaluate(async () => {
      const { withLoading } = await import("./js/core/loading.js");
      const assets = new Promise(resolve => { window.__finishWithoutComic = () => resolve("ready-without-comic"); });
      const panels = [1, 2].map(n => ({ src: new URL(`slow-optional-comic-${n}.webp`, location.href).href, alt: `panel ${n}` }));
      window.__withoutComic = withLoading(() => assets, {
        activity: true, comics: [{ id: "test-optional", title: "test", minChapter: 1, panels }],
      });
    });
    await page.locator(".loading-gate").waitFor({ state: "attached" });
    assert(await Promise.race([artRequested.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), 2000))]),
      "The slow activity starts fetching the comic");
    await page.evaluate(() => window.__finishWithoutComic());
    assert.equal(await page.evaluate(() => Promise.race([
      window.__withoutComic, new Promise(resolve => setTimeout(() => resolve("stuck"), 1000)),
    ])), "ready-without-comic");
    assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  } finally { releaseArt(); }

}, { mode: "always", touch: true, viewport: { width: 390, height: 844 } });
await check("automated-boot-stays-plain", async page => {
  await page.locator('[data-test="title-new"]').waitFor();
  assert.equal(await page.locator("#boot.has-comic").count(), 0, "No comic on the static boot screen for automated browsers");
  await page.locator("#boot").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_loading_comics_read")), null, "No comic was shown or recorded");
  // The old small notice and the old chapter wait stay for the existing checks.
  const old = await page.evaluate(async () => {
    const [{ loadingNotice, withChapterLoading }, { withLoadingNotice }] = await Promise.all([import("./js/core/ui.js"), import("./js/core/module-loading.js")]);
    const wait = withLoadingNotice(new Promise(resolve => setTimeout(resolve, 800)), loadingNotice("場面を準備しています…"));
    await new Promise(resolve => setTimeout(resolve, 600));
    const small = !!document.querySelector(".vn-loading[data-test='module-loading']") && !document.querySelector(".loading-gate");
    await wait;
    let gate = false;
    const observer = new MutationObserver(() => { if (document.querySelector(".loading-gate")) gate = true; });
    observer.observe(document.body, { subtree: true, childList: true });
    const value = await withChapterLoading(() => Promise.resolve(5), "第5章へ向かっています…");
    observer.disconnect();
    return { small, gone: !document.querySelector(".vn-loading"), value, gate };
  });
  assert.deepEqual(old, { small: true, gone: true, value: 5, gate: false });
});
await check("config-has-no-loading-comic-preference", async page => {
  // #4821: 設定「ロード画面の漫画」は廃止。プレイヤーには常時出すため、設定に項目自体が無い。
  // 自動ブラウザでは従来どおり localStorage の suien_loading_comics が検査用スイッチになる。
  const settings = page.locator('[data-test="vt-sheet-host"]');
  const config = page.locator('[data-test="vt-title-config"]');
  await config.click();
  assert.equal(await settings.locator('[data-test="cfg-loading-comics"]').count(), 0);
  await page.evaluate(() => localStorage.setItem("suien_loading_comics", "always"));
  await page.reload();
  await page.locator(".loading-gate.is-ready .loading-panels img").first().waitFor();
  assert.equal(await config.count(), 0);
  await page.keyboard.press("Enter");
  await config.click();
  assert.equal(await settings.locator('[data-test="cfg-loading-comics"]').count(), 0);
}, { entry: vertical });
await browser.close();
assert.equal(failed, 0, `loading-game: ${failed} failed case(s)`);
