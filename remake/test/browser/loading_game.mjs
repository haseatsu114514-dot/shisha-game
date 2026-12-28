// 本編の起動・章開始・再開にはフレーバー解説を一つ。実際の読み込みと操作可能な時間を分けて確かめる。
// 会話の短い待ち・作業台・自動操作の既定では解説を出さない。漫画は試遊用に残す。
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { LOADING_FLAVORS } from "../../js/core/loading-flavors.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const vertical = new URL("?look=vertical&verticalOnly=1", base).href;
const preview = new URL("loading-preview.html", base).href;
const titleButton = '[data-test="vt-title-new"]';
const flavorHistory = page => page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_loading_flavors_shown")));
let failed = 0;
async function check(label, body, { mode = null, viewport = { width: 1280, height: 720 }, touch = false, holdGame = false, entry = vertical, initScript } = {}) {
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
  await context.route(/\/cloud-save-config\.json(?:\?.*)?$/, route => route.fulfill({ json: {} }));
  if (mode) await context.addInitScript(value => localStorage.setItem("suien_loading_comics", value), mode);
  const page = await context.newPage();
  // Hold the game's entry module so the static boot screen (index.html) stays up long enough to look at.
  const gate = Promise.withResolvers();
  if (holdGame) await page.route("**/js/main.js*", async route => { await gate.promise; await route.continue(); });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(30000);
  try {
    if (initScript) await page.addInitScript(initScript);
    await page.goto(entry, { waitUntil: holdGame ? "domcontentloaded" : "load" });
    await body(page, gate.resolve);
    assert.deepEqual(errors, [], "Unexpected browser errors");
    console.log(`[loading-game] PASS: ${label}`);
  } catch (error) {
    failed++;
    console.error(`[loading-game] FAIL: ${label}\n${error.stack || error}`);
  } finally { gate.resolve(); await context.close(); }
}

// 実際に届いたパッケージから正本を引き、メーカー・品名・二行の内容を照合する。
async function checkFlavor(root) {
  assert.equal(await root.locator(".loading-flavor").count(), 1);
  assert.equal(await root.locator(".loading-panels").count(), 0);
  const image = root.locator("img.loading-package");
  assert.equal(await image.count(), 1);
  const url = await image.evaluate(img => img.complete && img.naturalWidth > 0 && img.currentSrc);
  const item = LOADING_FLAVORS.find(entry => url && new URL(url).pathname.endsWith("/img/" + entry.src));
  assert(item, `Expected a decoded package from the loading catalog, got ${url}`);
  assert.equal(await root.locator(".loading-flavor-name").textContent(), item.name);
  assert.equal(await root.locator(".loading-flavor-maker").textContent(), item.maker);
  assert.deepEqual(await root.locator(".loading-flavor-note span").allTextContents(), item.lines);
  assert.equal(await root.locator(".loading-coal, .loading-tongs, .loading-emblem").count(), 0,
    "The flavor footer has no coal, tongs or shisha");
  const { ready, offset, labelOffset, readable } = await root.evaluate(node => {
    const gate = node.getBoundingClientRect();
    const bar = node.querySelector(".loading-bar").getBoundingClientRect();
    const status = node.querySelector(".loading-status span").getBoundingClientRect();
    return {
      labelOffset: (status.left + status.right - gate.left - gate.right) / 2,
      ready: node.classList.contains("is-ready"),
      offset: (bar.left + bar.right - gate.left - gate.right) / 2,
      readable: bar.width >= Math.min(280, gate.width * .65) && bar.height === 2,
    };
  });
  assert(Math.abs(offset) <= 1, `The loading bar stays centered (offset ${offset}px)`);
  assert(Math.abs(labelOffset) <= 1, "The loading label stays centered without a trailing percentage");
  assert(readable && await root.locator(".loading-bar").isVisible(), "The loading bar remains visible and legible");
  assert.equal(await root.locator(".loading-status span").innerText(), ready ? "準備完了" : "読み込み中");
  const status = root.locator(".loading-status");
  const prompt = root.locator(".loading-proceed");
  assert.equal(await status.evaluate(el => getComputedStyle(el).opacity), ready ? "0" : "1",
    "The ready prompt replaces the loading label on screen");
  if (ready) {
    assert.equal(await status.getAttribute("aria-label"), "準備完了。10秒後に自動で進みます");
    assert.equal(await prompt.innerText(), "タップで進む");
    assert(await root.getByRole("button", { name: "タップで進む", exact: true }).isEnabled());
    assert(await prompt.evaluate(el => Number(getComputedStyle(el).opacity) > 0 && el.getBoundingClientRect().height >= 44),
      "The prompt is visible and keeps a full touch target");
    const spare = await prompt.evaluate(el => {
      const range = document.createRange(); range.selectNodeContents(el);
      return (parseFloat(getComputedStyle(el, "::before").width) - range.getBoundingClientRect().width) / 2 / parseFloat(getComputedStyle(el).fontSize);
    });
    assert(spare >= .5, `The prompt text keeps clear of the band edges (${spare}em)`);
  }
  return item.id;
}

await check("every-shop-package-decodes-at-the-registered-size", async page => {
  await page.locator('[data-demo="flavor"]').click();
  const sizes = await page.locator(".loading-gate.has-flavor").evaluate(async gate => {
    const { LOADING_FLAVORS } = await import("./js/core/loading-flavors.js");
    const { prepareFlavor, showFlavor } = await import("./js/core/loading-flavor-view.js");
    const stage = gate.getBoundingClientRect();
    const counter = stage.top + stage.height * parseFloat(getComputedStyle(gate).getPropertyValue("--counter-y")) / 100;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const shapes = { "af-master": "box", afsahr: "box", dobaj: "box", jibier: "box", nightside: "box", forcefect: "tin", fuwari: "pouch", onepan: "box" };
    return Promise.all(LOADING_FLAVORS.map(async item => {
      const prepared = await prepareFlavor([item]);
      showFlavor(gate, prepared);
      const { content } = prepared;
      const img = content.querySelector("img.loading-package");
      const shape = content.querySelector(".loading-still").dataset.shape;
      if (shape !== shapes[item.src.split("/")[1]]) throw new Error(`${item.id}: unexpected shape ${shape}`);
      // 透明な余白を除いた左・中央・右の底を測る。箱は奥の左角と手前の最下点も含める。
      ctx.clearRect(0, 0, 512, 512);
      ctx.drawImage(img, 0, 0);
      const rgba = ctx.getImageData(0, 0, 512, 512).data;
      const rect = img.getBoundingClientRect();
      const maker = content.querySelector(".loading-flavor-maker").getBoundingClientRect();
      for (const x of shape === "box" ? [115, 154, 256, 343, 358, 390] : [154, 256, 358]) {
        let y = 511;
        while (y >= 0 && rgba[(512 * y + x) * 4 + 3] < 128) y--;
        const bottom = rect.top + rect.height * (y + 1) / 512;
        if (!(y >= 0 && bottom > counter && bottom < maker.top)) {
          throw new Error(`${item.id} x=${x}: package bottom ${bottom} outside counter ${counter}–${maker.top}`);
        }
      }
      return [item.id, img.naturalWidth, img.naturalHeight];
    }));
  });
  assert.deepEqual(sizes, LOADING_FLAVORS.map(item => [item.id, 512, 512]));
  assert.equal(await flavorHistory(page), null);
}, { entry: preview, viewport: { width: 390, height: 844 }, touch: true });

const screens = [["pc", {}], ["phone-touch", { viewport: { width: 390, height: 844 }, touch: true }]];
for (const [label, options] of screens) {
  await check(`boot-shows-one-flavor-${label}`, async page => {
    const gate = page.locator(".loading-gate.has-flavor.is-ready");
    await gate.waitFor();
    const id = await checkFlavor(gate);
    const lights = gate.locator(".loading-city-lights");
    assert(await lights.isVisible(), "The city lights are visible behind the package");
    assert.equal(await lights.evaluate(el => new Set(el.getAnimations({ subtree: true })
      .map(a => a.effect.getTiming().duration)).size), 2, "The two sides of the skyline glow at different rates");
    const scene = gate.locator(".loading-city-scene");
    assert(await scene.isVisible(), "The Ferris wheel is visible");
    const { wheel, cabin, offsets } = await scene.evaluate(svg => {
      const timing = el => el.getAnimations()[0].effect.getTiming();
      return {
        wheel: timing(svg.querySelector(".loading-wheel")),
        cabin: timing(svg.querySelector(".loading-gondola")),
        offsets: [...svg.querySelectorAll(".loading-office")].map(el => timing(el).delay),
      };
    });
    assert.equal(wheel.duration, cabin.duration);
    assert.equal(wheel.delay, cabin.delay);
    assert.notEqual(wheel.direction, cabin.direction, "Each cabin counter-rotates to stay upright");
    assert.equal(new Set(offsets).size, 6, "The office lights switch at different times");
    const { beacon, lift, rim } = await scene.evaluate(svg => {
      // 各アニメーションの異なる時点を直接測り、起動の速さや撮影のタイミングに左右されないようにする。
      const sample = (selector, read) => {
        const el = svg.querySelector(selector);
        const [animation] = el.getAnimations();
        const { delay, duration } = animation.effect.getTiming();
        const original = animation.currentTime;
        // 起動時刻を引いた負の遅延を補い、往復のうち次の上りを時刻0以降で測る。
        const start = delay + Math.ceil(-delay / (2 * duration)) * 2 * duration;
        const values = [.25, .75].map(phase => {
          animation.currentTime = start + duration * phase;
          return read(el);
        });
        animation.currentTime = original;
        return values;
      };
      return {
        beacon: sample(".loading-beacon", el => Number(getComputedStyle(el).opacity)),
        lift: sample(".loading-lift", el => el.getScreenCTM().f),
        rim: sample(".loading-oasis", el => getComputedStyle(el.lastElementChild).strokeDashoffset),
      };
    });
    assert(beacon[0] > beacon[1], "The red beacon fades between pulses");
    assert(lift[0] > lift[1], "The lift rises toward the observation deck");
    assert.notEqual(rim[0], rim[1], "The glow travels around the glass roof");
    assert.equal(await page.locator(titleButton).count(), 0, "The title waits until the reader moves on");
    const music = await page.evaluateHandle(() => window.bootTitleAudio);
    assert(await music.evaluate(a => a?.paused && a.currentTime === 0), "The loading screen prepares title music silently");
    assert(await page.evaluate(() => window.bootDataReadyAtTitleAudio), "Title music starts loading after the boot data is ready");
    if (options.touch) await page.locator(".loading-gate").tap();
    else await page.keyboard.press("Enter");
    await page.locator(titleButton).waitFor();
    await page.waitForFunction(a => !a.paused && a.currentTime > 0, music);
    await page.locator("#boot").waitFor({ state: "detached" });
    assert.deepEqual(await flavorHistory(page), [id], "Only the displayed flavor counts, once");
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_loading_comics_read")), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_loading_comics_shown")), null);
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
// #boot から本編に渡す前後を別々に測る。絵が移動した後の空枠を測ってもずれは分からない。
// 小数のまま比べる。整数に丸めると、ちょうど .5 の所にある説明文（パソコンの幅で68品中5品）が、0.02px の差で 1px ずれて見える。
const stack = root => root.evaluate(node => {
  const parts = [".loading-logo", ".loading-card", ".loading-package", ".loading-flavor-name", ".loading-flavor-note",
    ".loading-bar", ".loading-status", ".loading-proceed"];
  return Object.fromEntries(parts.map(selector => {
    const { left, top, width, height } = node.querySelector(selector).getBoundingClientRect();
    return [selector, [left, top, width, height]];
  }));
});
for (const [label, options] of [...screens, ["small-phone", { viewport: { width: 320, height: 568 }, touch: true }]]) {
  await check(`static-boot-keeps-the-same-flavor-${label}`, async (page, startGame) => {
    const boot = page.locator("#boot.has-flavor:not(.is-preparing)");
    await boot.waitFor();
    const id = await checkFlavor(boot);
    const before = await stack(boot);
    const { width, height } = page.viewportSize();
    for (const [part, [x, y, w, h]] of Object.entries(before)) {
      assert(x >= -1 && y >= -1 && x + w <= width + 1 && y + h <= height + 1, `${part} fits before the stage is fitted`);
    }
    startGame();
    const gate = page.locator(".loading-gate.has-flavor.is-ready");
    await gate.waitFor();
    assert.equal(await checkFlavor(gate), id, "The loading screen keeps the same package and text");
    const after = await stack(gate);
    for (const [part, box] of Object.entries(before)) {
      assert(box.every((value, i) => Math.abs(value - after[part][i]) < .1),
        `The loading screen takes over at the same place: ${part} ${box} → ${after[part]}`);
    }
    await page.keyboard.press("Space");
    await page.locator(titleButton).waitFor();
  }, { mode: "always", holdGame: true, ...options });
}
await check("missing-boot-package-opens-the-title-without-input", async page => {
  let failedPackage = false;
  await page.route(url => LOADING_FLAVORS.some(item => url.pathname.endsWith("/img/" + item.src)), route => {
    failedPackage = true;
    return route.abort();
  });
  await page.goto(vertical);
  await page.locator(titleButton).waitFor();
  assert(failedPackage, "The boot screen requested a package");
  assert.equal(await page.locator(".loading-gate").count(), 0);
  assert.equal(await flavorHistory(page), null, "Missing art must not count as shown");
}, { mode: "always", entry: preview });
await check("preview-selects-a-flavor-without-changing-history", async page => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => localStorage.setItem("suien_remake_loading_flavors_shown", '["lemon"]'));
  await page.locator("#flavor").selectOption("cassis");
  await page.locator('[data-demo="flavor"]').click();
  const gate = page.locator(".loading-gate.has-flavor.is-ready");
  await gate.waitFor();
  assert.equal(await checkFlavor(gate), "cassis");
  assert.equal(await gate.locator(".loading-city-lights").evaluate(el => el.getAnimations({ subtree: true }).length), 0,
    "Reduced motion keeps the city lights still");
  assert.equal(await gate.locator(".loading-city-scene").evaluate(el => el.getAnimations({ subtree: true }).length), 0,
    "Reduced motion keeps the original skyline without the wheel or window animations");
  assert.equal(await gate.locator(".loading-bar-fill").evaluate(el => getComputedStyle(el, "::after").animationName), "none");
  assert.equal(await gate.locator(".loading-proceed").evaluate(el => getComputedStyle(el).animationName), "none");
  await gate.locator(".loading-proceed").tap();
  await page.locator(".loading-gate").waitFor({ state: "detached" });
  assert.match(await page.locator("#result").textContent(), /準備完了/);
  assert.deepEqual(await flavorHistory(page), ["lemon"]);
}, { mode: "always", entry: preview, touch: true, viewport: { width: 390, height: 844 } });
const openTitle = async page => {
  await page.locator(".loading-gate.is-ready").waitFor();
  await page.keyboard.press("Enter");
  await page.locator(titleButton).waitFor();
  await page.locator("#boot").waitFor({ state: "detached" });
  // Past the gap in which a follow-up gate shows progress only (core/loading.js FIXED_GAP_MS).
  await page.waitForTimeout(2100);
};
await check("chapter-start-and-resume-show-a-new-flavor", async page => {
  await openTitle(page);
  await page.evaluate(() => {
    window.__chapter = import("./js/core/ui.js").then(ui => ui.withChapterLoading(() => Promise.resolve({ chapter: 2 }), "第2章の街へ向かっています…"));
  });
  await page.locator(".loading-gate.is-ready").waitFor();
  const id = await checkFlavor(page.locator(".loading-gate"));
  const history = await flavorHistory(page);
  assert.equal(history.length, 2);
  assert.notEqual(history[0], id, "The chapter avoids repeating the boot flavor");
  assert.equal(history[1], id);
  assert.equal(await page.evaluate(() => Promise.race([window.__chapter.then(() => "settled"), new Promise(r => setTimeout(() => r("waiting"), 300))])),
    "waiting", "The chapter waits until the reader moves on");
  await page.keyboard.press("Enter");
  assert.deepEqual(await page.evaluate(() => window.__chapter), { chapter: 2 });
  await page.locator(".loading-gate").waitFor({ state: "detached" });
}, { mode: "always" });
await check("flavor-advances-ten-seconds-after-ready", async page => {
  await page.clock.install();
  await page.evaluate(async () => {
    const { newGame } = await import("./js/core/state.js");
    const { withMinigameLoading } = await import("./js/minigames/minigame-loading.js");
    newGame();
    const host = document.querySelector("#loading-demo");
    window.run = withMinigameLoading(({ report }) => new Promise(resolve => {
      window.reportProgress = report;
      window.finishPreparation = () => resolve("prepared");
    }), { host });
  });
  const gate = page.locator(".loading-gate.has-flavor:not(.is-preparing)");
  await gate.waitFor();
  await page.waitForFunction(() => typeof window.finishPreparation === "function");
  const id = await checkFlavor(gate);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
  await page.keyboard.press("Enter");
  await page.clock.runFor(11000);
  assert.equal(await checkFlavor(gate), id, "A slow preparation keeps the same flavor and ignores early input");
  const progress = done => gate.evaluate((root, value) => {
    window.reportProgress(value, 2);
    const fill = root.querySelector(".loading-bar-fill");
    return Math.round(100 * fill.getBoundingClientRect().width / fill.parentNode.getBoundingClientRect().width);
  }, done);
  assert.equal(await progress(1), 50);
  assert.equal(await progress(2), 99, "Do not display a full bar while input is blocked");
  await gate.evaluate(root => {
    const observer = new MutationObserver(() => {
      if (!root.classList.contains("is-ready")) return;
      window.readyAt = performance.now();
      const fill = root.querySelector(".loading-bar-fill");
      window.fullAtReady = fill.getBoundingClientRect().width === fill.parentNode.getBoundingClientRect().width;
      observer.disconnect();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    window.finishPreparation();
  });
  await page.clock.runFor(1000);
  const elapsed = await page.evaluate(() => performance.now() - window.readyAt);
  assert(Number.isFinite(elapsed), "The gate must accept input after preparation and the input guard");
  assert(await page.evaluate(() => window.fullAtReady), "The bar reaches the end on the first ready frame");
  assert.equal(await progress(1), 100, "Late progress cannot undo the ready state");
  await page.clock.runFor(9999 - elapsed);
  assert.equal(await page.locator(".loading-gate.is-ready").count(), 1, "Still open 9,999 ms after ready");
  assert.equal(await checkFlavor(gate), id);
  await page.clock.runFor(1);
  assert.equal(await page.locator(".loading-gate").count(), 0, "Closed 10,000 ms after ready");
  assert.equal(await page.evaluate(() => window.run), "prepared");
  assert.deepEqual(await flavorHistory(page), [id]);
}, { mode: "always", viewport: { width: 320, height: 568 }, touch: true, entry: preview });
// 縦専用では短い通知も縦の幕に出る。旧舞台の通知や全面のゲートは重ねない。
const noticeLine = page => page.locator('[data-test="vt-cover-text"] .vt-cover-line');
// 本編より先にタイトルを開く起動（main.js の opensTitleFirst・#6012）。残りがそろう前に押しても、そろってから始まる。
// 読めなければ知らせてタイトルに残り、もう一度押せば続けられる。待っている間は保存に触れない。
await check("title-opens-first-and-early-taps-wait-for-the-story", async page => {
  const saved = () => page.evaluate(() => localStorage.getItem("suien_remake_save"));
  const line = page.locator('[data-test="vt-text"]').filter({ hasText: /\S/ });
  let answer = route => route.fulfill({ status: 503 });
  await page.route("**/data/relationship_memories.json*", route => answer(route));
  // 押しても、残りを放すまではタイトルのまま。放したら進む。
  const tapEarly = async (row, save) => {
    const held = Promise.withResolvers();
    answer = async route => { await held.promise; await route.continue(); };
    if (row === "vt-title-continue") await page.reload();
    await page.locator(`[data-test="${row}"]:enabled`).tap();
    await noticeLine(page).filter({ hasText: "本編を読み込んでいます…" }).waitFor();
    assert.equal(await page.evaluate(() => window.__remake.state), null, "Nothing starts before the story data is complete");
    assert.equal(await saved(), save);
    held.resolve();
  };
  await page.goto(vertical);
  await page.locator(titleButton).tap();
  await page.locator(".vt-notice").filter({ hasText: "本編を読み込めませんでした" }).waitFor();
  assert.equal(await page.locator(".vt-shell").getAttribute("data-scene"), "title");
  await tapEarly("vt-title-new", null);
  await line.waitFor();
  const save = await saved();
  assert(save, "The new game is saved as usual");
  await tapEarly("vt-title-continue", save);
  await line.waitFor();
  assert.equal(await page.evaluate(() => window.__remake.state.chapter), 1);
}, { entry: preview, viewport: { width: 390, height: 844 }, touch: true, initScript: () => localStorage.setItem("suien_boot", "title") });
async function checkNoticeClosed(page) {
  assert(await page.evaluate(async () => (await import("./js/core/portrait-cover.js")).portraitCover()?.kind !== "loading"));
  await noticeLine(page).waitFor({ state: "hidden" });
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
}
await check("scene-waits-stay-compact", async page => {
  await openTitle(page);
  const wait = await page.evaluate(async () => {
    const [{ loadingNotice }, { withLoadingNotice }] = await Promise.all([import("./js/core/ui.js"), import("./js/core/module-loading.js")]);
    const seen = { small: 0, full: 0, legacy: 0 };
    const observer = new MutationObserver(records => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node.matches?.(".loading-gate")) seen.full++;
        if (node.matches?.(".vn-loading")) seen.legacy++;
        if (node.matches?.(".vt-cover-line") && node.textContent === "場面を準備しています…") seen.small++;
      }
    });
    observer.observe(document.body, { subtree: true, childList: true });
    await withLoadingNotice(new Promise(resolve => setTimeout(resolve, 100)), loadingNotice("場面を準備しています…"));
    const quick = { ...seen };
    const result = await withLoadingNotice(new Promise(resolve => setTimeout(() => resolve("prepared"), 1200)), loadingNotice("場面を準備しています…"));
    observer.disconnect();
    return { quick, seen, result, gone: !document.querySelector(".vn-loading") };
  });
  assert.deepEqual(wait, {
    quick: { small: 0, full: 0, legacy: 0 }, seen: { small: 1, full: 0, legacy: 0 }, result: "prepared", gone: true,
  });
  await checkNoticeClosed(page);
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
  await checkNoticeClosed(page);
  // The gallery's picture wait (not a change of scene) keeps the small inline notice.
  await page.evaluate(async () => {
    const { loadingNotice } = await import("./js/core/ui.js");
    const notice = loadingNotice("画像を読み込んでいます…", { inline: true });
    notice.onShow();
    window.hidePictureNotice = () => notice.onHide();
  });
  await noticeLine(page).waitFor();
  assert.equal(await noticeLine(page).innerText(), "画像を読み込んでいます…");
  assert.equal(await page.locator(".loading-gate, .vn-loading").count(), 0);
  await page.evaluate(() => window.hidePictureNotice());
  await checkNoticeClosed(page);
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
}, { mode: "always", entry: preview });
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
  assert.deepEqual(await page.evaluate(() => window.__benchCalls), [], "In-game workbench entry does not open a loading gate");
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
  await page.locator(titleButton).waitFor();
  assert.equal(await page.locator("#boot.has-comic, #boot.has-flavor").count(), 0);
  assert.equal(await flavorHistory(page), null, "No flavor presentation recorded for automated browsers");
  await page.locator("#boot").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_loading_comics_read")), null, "No comic was shown or recorded");
  // 自動起動でも短い待ちの案内だけは縦画面に出る。
  const old = await page.evaluate(async () => {
    const [{ loadingNotice, withChapterLoading }, { withLoadingNotice }] = await Promise.all([import("./js/core/ui.js"), import("./js/core/module-loading.js")]);
    const wait = withLoadingNotice(new Promise(resolve => setTimeout(resolve, 800)), loadingNotice("場面を準備しています…"));
    await new Promise(resolve => setTimeout(resolve, 600));
    const line = document.querySelector('[data-test="vt-cover-text"] .vt-cover-line');
    const small = line?.textContent === "場面を準備しています…" && line.getClientRects().length > 0
      && !document.querySelector(".loading-gate, .vn-loading");
    await wait;
    let gate = false;
    const observer = new MutationObserver(() => { if (document.querySelector(".loading-gate")) gate = true; });
    observer.observe(document.body, { subtree: true, childList: true });
    const value = await withChapterLoading(() => Promise.resolve(5), "第5章へ向かっています…");
    observer.disconnect();
    return { small, gone: !document.querySelector(".vn-loading"), value, gate };
  });
  assert.deepEqual(old, { small: true, gone: true, value: 5, gate: false });
  await checkNoticeClosed(page);
});
await check("config-has-no-loading-comic-preference", async page => {
  // #4821: 設定「ロード画面の漫画」は廃止。フレーバー版でも復活させない。
  // 自動ブラウザでは従来どおり localStorage の suien_loading_comics が検査用スイッチになる。
  const settings = page.locator('[data-test="vt-sheet-host"]');
  const config = page.locator('[data-test="vt-title-config"]');
  await config.click();
  assert.equal(await settings.locator('[data-test="cfg-loading-comics"]').count(), 0);
  await page.evaluate(() => localStorage.setItem("suien_loading_comics", "always"));
  await page.reload();
  await page.locator(".loading-gate.is-ready img.loading-package").waitFor();
  assert.equal(await config.count(), 0);
  await page.keyboard.press("Enter");
  await config.click();
  assert.equal(await settings.locator('[data-test="cfg-loading-comics"]').count(), 0);
}, { entry: vertical });
await browser.close();
assert.equal(failed, 0, `loading-game: ${failed} failed case(s)`);
