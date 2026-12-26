// Start the #6081 parent with python3 remake/tools/serve_preview.py --port 8124 --test-no-cloud-save
// node shoot.cjs  (stdin JSONL: [id, "img/backgrounds/foo.webp", outputDir, candidateOrNull, options])
// options: {focus:79, dialogue:"ch1_naru_first"}, {indoor:true}, {tint:"night"}.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { createHash } = require("node:crypto");

const entry = "http://127.0.0.1:8124/remake/?look=vertical";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n");

async function prepare(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: 2,
    isMobile: true, hasTouch: true, serviceWorkers: "block",
  });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // Every sync re-reads the conversation options. Supply the selected camera to
  // the game's own mirrorBackground without changing the script or the actor.
  await page.route(/\/looks\/vertical\/talk\.js(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    const source = await response.text();
    const body = source.replace("const background = dialogueBackgroundOptions();",
      "const background = Object.assign(dialogueBackgroundOptions(),window.__shotCamera);");
    if (body === source) errors.push("Missing dialogueBackgroundOptions in talk.js");
    await route.fulfill({ response, body });
  });
  await page.goto(entry);
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.waitForFunction(() => !!window.__remake?.DB.dialogues?.tonari_floor_first);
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
  const next = page.locator('.vt-shell[data-scene="vn"] .vt-next:not([hidden])');
  await next.waitFor();
  await page.locator('[data-test="vt-a"]').tap();
  await page.locator('.vt-actor.active[data-id="sumi"][data-face="normal"]:not(.enter)').waitFor();
  await next.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(650);
  await page.addStyleTag({ content: `
    .vt-shell[data-room-only] :is(.vt-actors,.vt-body,.vt-hud){visibility:hidden!important}
  ` });
  return { page, width, height, errors };
}

async function capture({ page, width, height, errors }, { url, dest, candidate, options }) {
  const override = route => route.fulfill({ body: candidate, contentType: "image/webp" });
  if (candidate) await page.route(url, override);
  try {
    const [response] = await Promise.all([
      page.waitForResponse(url, { timeout: 10000 }),
      page.evaluate(async ({ src, options }) => {
        const { setBg } = await import("./js/core/ui.js");
        const { state } = await import("./js/core/state.js");
        window.__shotCamera = {};
        if (options.dialogue) window.__shotCamera.dialogueId = options.dialogue;
        if (options.focus != null) window.__shotCamera.focusX = options.focus;
        // DAY5: seed 2 gives rain, 3 sunshine. The game draws the window layer itself.
        state.weatherSeed = options.indoor ? 2 : 3;
        const load = setBg(src, { instant: true, tint: options.tint || null });
        await load;
        if (!load.isShown() || !(await load.assetsReady).every(Boolean)) {
          throw Error("Background or scene prop could not load: " + src);
        }
      }, { src: url, options }),
    ]);
    const sha256 = hash(await response.body());
    if (candidate && sha256 !== hash(candidate)) throw Error("Response differs from candidate");
    await page.waitForFunction(src => {
      const layer = document.querySelector(".vt-bgimg");
      return layer?.style.backgroundImage.includes(src)
        || layer?.querySelector("svg.scene-art image")?.getAttribute("href") === src;
    }, url, { timeout: 5000 });
    const state = await page.evaluate(async ({ src, options }) => {
      const frame = document.querySelector(".vt-shell");
      const host = frame.querySelector(".vt-bg");
      const layer = frame.querySelector(".vt-bgimg");
      const style = getComputedStyle(layer);
      const svg = layer.querySelector("svg.scene-art");
      const amb = frame.querySelector(".vt-amb");
      const image = new Image();
      image.src = src;
      await image.decode();
      if (!amb.hidden) {
        if (amb.src !== src) throw Error("Ambient source is stale");
        // The blurred lower panel always uses the unshifted room in the game.
        if (options.indoor || options.dialogue) amb.src = src.split("?")[0];
        await amb.decode();
      }
      const actor = frame.querySelector(".vt-actor.active");
      await actor.decode();
      const rain = host.querySelector(".vt-weather");
      if (options.indoor && document.body.dataset.weather !== "indoor") throw Error("No indoor weather");
      for (const a of frame.getAnimations({ subtree: true })) {
        if (a.effect.getTiming().iterations !== Infinity) continue;
        a.pause();
        a.currentTime = 800;
      }
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      if (!layer.isConnected) throw Error("Camera reset by the game");
      const r = layer.getBoundingClientRect();
      const w = image.naturalWidth, h = image.naturalHeight;
      const view = svg?.viewBox.baseVal;
      const focus = view && view.width < 1280 ? 100 * view.x / (1280 - view.width) : 50;
      const position = svg ? focus.toFixed(3) + "% 50%" : style.backgroundPosition;
      const [px, py] = position.split(" ").map(v => parseFloat(v) / 100);
      if (options.focus != null && Math.abs(px * 100 - options.focus) > 0.01) throw Error("Camera mismatch");
      // CSS cover or the game's 1280×720 SVG with a centered <image> and overlaid props.
      const scale = Math.max(r.width/w, r.height/h);
      let x = (w - r.width/scale)*px, y = (h - r.height/scale)*py;
      let cw = r.width/scale, ch = r.height/scale;
      if (svg) {
        const scale = Math.min(1280/w, 720/h);
        const matrix = svg.getScreenCTM().inverse();
        const center = new DOMPoint(r.x + r.width/2, r.y + r.height/2).matrixTransform(matrix);
        cw = r.width*matrix.a/scale;
        ch = r.height*matrix.d/scale;
        x = w/2 + (center.x-640)/scale - cw/2;
        y = h/2 + (center.y-360)/scale - ch/2;
      }
      const round = values => values.map(n => +n.toFixed(3));
      return {
        picture: round([r.x, r.y, r.width, r.height]),
        source: [w, h], size: svg ? svg.getAttribute("preserveAspectRatio") : style.backgroundSize,
        position, crop: round([x, y, x + cw, y + ch]),
        weather: document.body.dataset.weather, windows: rain?.querySelectorAll(".window").length || 0,
        camera: layer.classList.contains("kemuriya") ? "kemuriya" : "normal",
        props: svg ? [...svg.querySelectorAll("image")].slice(1).map(n => n.getAttribute("href")) : [],
        filter: style.filter, avatar: actor.getAttribute("src"), line: frame.querySelector(".vt-text").innerText,
      };
    }, { src: url, options });
    const shot = (name, extra = {}) => page.screenshot({
      path: path.join(dest, name + "-" + width + ".png"), scale: "css", ...extra,
    });
    await shot("sumi");
    const clip = await page.evaluate(() => {
      document.querySelector(".vt-shell").setAttribute("data-room-only", "");
      const { x, y, width, height } = document.querySelector(".vt-pic").getBoundingClientRect();
      return { x, y, width, height };
    });
    await shot("background", { clip });
    const end = await page.evaluate(() => getComputedStyle(document.querySelector(".vt-bgimg")).backgroundPosition);
    if (state.size === "cover" && end !== state.position) throw Error("Background changed during capture");
    if (errors.length) throw Error(errors.splice(0).join("\n"));
    const result = { width, height, sha256, ...state };
    json(path.join(dest, "capture-" + width + ".json"), result);
    return result;
  } finally {
    if (candidate) await page.unroute(url, override);
    await page.evaluate(() => document.querySelector(".vt-shell").removeAttribute("data-room-only"));
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || "/usr/bin/chromium" });
  try {
    const pages = await Promise.all([prepare(browser, 390, 844), prepare(browser, 320, 568)]);
    let serial = 0;
    const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of input) {
      if (!line.trim()) continue;
      let id, relative, dest, file, options;
      try {
        [id, relative, dest, file, options = {}] = JSON.parse(line);
        const start = Date.now();
        const url = new URL(relative, entry);
        if (url.origin !== new URL(entry).origin) throw Error("Only local game URLs are supported");
        url.searchParams.set("qaShop", String(++serial));
        fs.mkdirSync(dest, { recursive: true });
        const job = { url: url.href, dest, candidate: file ? fs.readFileSync(file) : null, options };
        const results = await Promise.allSettled(pages.map(page => capture(page, job)));
        const failure = results.find(r => r.status === "rejected");
        if (failure) throw failure.reason;
        const views = results.map(r => r.value);
        if (views[0].sha256 !== views[1].sha256) throw Error("Mismatched game resources");
        const meta = { id, relative, entry, browser: browser.version(), candidate: !!file,
          dialogue: "tonari_floor_first", line: 2, options, views };
        json(path.join(dest, "meta.json"), meta);
        console.log(JSON.stringify({ ok: true, id, sha256: views[0].sha256, ms: Date.now() - start }));
      } catch (error) {
        console.log(JSON.stringify({ ok: false, id, error: String(error.stack || error) }));
      }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
