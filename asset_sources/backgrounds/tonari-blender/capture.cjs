// node capture.cjs OUT [candidate.webp] [--current]
// 57ff84066 (#6081 直前) は 8124、現行の仮当ては 8123。
// 各ツリーで python3 remake/tools/serve_preview.py --port PORT --test-no-cloud-save
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const current = process.argv.includes("--current");
const [out, candidate] = process.argv.slice(2).filter(arg => arg !== "--current");
const url = "http://127.0.0.1:" + (current ? 8123 : 8124) + "/remake/?look=vertical";
const room = new URL("img/backgrounds/bg_tonari_inside_day.webp", url).href;
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

async function capture(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  if (current) {
    // 現行で横絵を覆う tonari 昼の追加レイヤーだけ、ブラウザ内で外す。
    await page.route(/\/looks\/vertical\/frame\.js(?:\?.*)?$/, async route => {
      const response = await route.fetch();
      const original = await response.text();
      const body = original.replace(
        "if (interior) layer.append(tonariRoom(interior));",
        'if (interior && interior !== "tonari-day") layer.append(tonariRoom(interior));'
      );
      if (body === original) errors.push("frame.js の条件が変わっています");
      await route.fulfill({ response, body });
    });
  }
  if (candidate) await page.route(room, route => route.fulfill({ path: candidate, contentType: "image/webp" }));
  const received = page.waitForResponse(room).then(res => res.body()).then(hash);
  await page.goto(url);
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.waitForFunction(() => window.__remake?.DB.dialogues?.tonari_floor_first);
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, weatherSeed: 3 });
    s.met.sumi = s.flags._intro_sumi = true;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    (await import("./js/chapters/ch1.js")).setupHooks();
    (await import("./js/core/ui.js")).clearScreen();
    const { play } = await import("./js/vn/engine.js");
    void play("tonari_floor_first");
  });
  await page.waitForFunction(src => document.querySelector(".vt-bgimg")?.style.backgroundImage.includes(src), room);
  const loaded = await received;
  if (candidate && loaded !== hash(fs.readFileSync(candidate))) throw Error("WebP の応答と候補が不一致");
  const meta = { width, height, browser: browser.version(), url, sha256: loaded, dialogue: "tonari_floor_first", current };
  for (const stage of ["opening", "sumi"]) {
    if (stage === "sumi") {
      await page.locator('[data-test="vt-a"]').tap();
      await page.locator('.vt-actor.active[data-id="sumi"][data-face="normal"]:not(.enter)').waitFor();
    }
    await page.locator('.vt-shell[data-scene="vn"] .vt-next:not([hidden])').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(650);
    meta[stage] = await page.evaluate(() => {
      const frame = document.querySelector(".vt-shell");
      if (frame.querySelector(".vt-bg .atelier-shot")) throw Error("追加レイヤーが残っています");
      // 立ち絵の呼吸と送り記号を同じ瞬間で止める。
      for (const a of frame.getAnimations({ subtree: true })) {
        if (a.effect.getTiming().iterations !== Infinity) continue;
        a.pause();
        a.currentTime = 800;
      }
      const layer = frame.querySelector(".vt-bgimg");
      const style = getComputedStyle(layer);
      const image = frame.querySelector(".vt-amb");
      const avatar = frame.querySelector(".vt-actor.active");
      const r = layer.getBoundingClientRect();
      return {
        picture: [r.x, r.y, r.width, r.height].map(n => +n.toFixed(3)),
        image: style.backgroundImage, size: style.backgroundSize, position: style.backgroundPosition,
        source: [image.naturalWidth, image.naturalHeight], filter: style.filter,
        avatar: avatar && [avatar.getAttribute("src"), avatar.naturalWidth],
        line: frame.querySelector(".vt-text").innerText,
      };
    });
    const shot = (name, extra = {}) => page.screenshot({
      path: path.join(out, name + "-" + width + ".png"), scale: "css", ...extra,
    });
    await shot(stage);
    if (stage === "opening") {
      const hide = await page.addStyleTag({ content: ".vt-shell > :is(.vt-hud,.vt-body){visibility:hidden!important}" });
      await shot("background", { clip: await page.locator(".vt-pic").boundingBox() });
      await hide.evaluate(n => n.remove());
    }
  }
  if (errors.length) throw Error(errors.join("\n"));
  fs.writeFileSync(path.join(out, "capture-" + width + ".json"), JSON.stringify(meta, null, 2) + "\n");
  console.log(width, loaded, meta.opening.picture, meta.sumi.position);
  await page.close();
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || "/usr/bin/chromium" });
  try {
    for (const [w, h] of [[390, 844], [320, 568]]) await capture(browser, w, h);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
