// #694: isolated real-browser playtest. Existing Playwright + Chrome only; no downloads.
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const output = path.resolve(root, process.env.COAL_ARTIFACTS || ".codex/artifacts/coal-694");
fs.mkdirSync(output, { recursive: true });
const missing = new Set(), results = [];
const mime = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
// #2136: the default paper theme uses its own dialogue frame and gothic name font.
const vnAssets = ["/remake/img/ui/paper/dialogue.webp", "/remake/fonts/NotoSansJP-Core.woff2", "/remake/fonts/NotoSansJP-Bold.woff2"];
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const file = path.resolve(root, "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname));
  if (!file.startsWith(root + path.sep) || !mime[path.extname(file)]) { res.writeHead(404).end(); return; }
  try {
    const body = fs.readFileSync(file);
    // Exercise the legacy coal lesson on the same stage as the CI preview fixtures.
    const response = pathname === "/remake/" || pathname === "/remake/index.html"
      ? body.toString("utf8").replace("<html ", "<html data-source-stage-fixture ")
          .replace("</head>", '<link rel="stylesheet" href="test/browser/fixtures/source-stage.css"></head>')
      : body;
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] }).end(response);
  }
  catch { missing.add(pathname); res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true,
    ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
  for (const [label, viewport, touch, reducedMotion] of [
    ["pc", { width: 1280, height: 720 }, false, "no-preference"],
    ["touch", { width: 844, height: 390 }, true, "no-preference"],
    ["reduced", { width: 844, height: 390 }, true, "reduce"],
  ]) {
    if (process.env.CASE_FILTER && label !== process.env.CASE_FILTER) continue;
    console.log(`[coal browser] START ${label}`);
    const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, reducedMotion });
    await context.route("**/*", route => {
      const u = new URL(route.request().url());
      // Heat sprites and the adopted VN frame/font are local. Other media remains blocked.
      const allowed = /\.(html|m?js|css|json)$/.test(u.pathname) || /\/img\/ui\/making\/heat_[^/]+\.webp$/.test(u.pathname) || vnAssets.includes(u.pathname);
      return u.origin === origin && (allowed || u.pathname.endsWith("/")) ? route.continue() : route.abort();
    });
    const page = await context.newPage(), errors = [], vnResponses = new Map();
    // 選ぶ工程の初回説明（#3028）はこの検査の対象外（support.mjs を使わない単独ハーネスのため、ここでも既定オフに合わせる）
    await page.addInitScript(() => { try { localStorage.setItem("suien_step_intro", "off"); localStorage.setItem("suien_floor", "instant"); } catch {} });
    page.on("response", response => {
      const pathname = new URL(response.url()).pathname;
      if (vnAssets.includes(pathname)) vnResponses.set(pathname, response.status());
    });
    page.setDefaultTimeout(20000);
    page.on("pageerror", e => errors.push(e.message));
    // 旧URLを開いても、本編はレベル制のまま。
    await page.goto(origin + "/remake/?growth=0");
    await page.locator('[data-test="title-new"]').waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(async () => (await import("./js/core/growth-mode.js")).levelGrowth()), true);
    await page.evaluate(async () => {
      // スミさん♥2の炭の授業は旧5能力専用。通常プレイではシフト後に好感度不問で習える。
      (await import("./js/core/growth.js")).setGrowthPreview(false);
      const core = await import("./js/core/state.js"); core.newGame();
      window.Q = { core, vn: await import("./js/vn/engine.js"), tonari: await import("./js/daily/tonari.js"),
        lesson: await import("./js/daily/coal-lesson.js"), session: await import("./js/craft/session.js"),
        steps: await import("./js/craft/steps.js"), heat: await import("./js/craft/heat.js"),
        view: await import("./js/craft/heat_view.js"), kuji: await import("./js/daily/kuji.js"),
        data: await import("./js/core/data.js"), coals: await import("./js/craft/coals.js") };
      const intro = await import("./js/vn/intro.js");
      for (const id of Object.keys(Q.data.DB.characters)) intro.markIntroSeen(id);
      Q.core.config.textSpeed = 1;
      Q.core.config.skipSeenOnly = false; // 未読の台詞も SKIP で送る（既定は既読のみ・#4194）
      Q.core.state.owned.push("cube_charcoal"); Q.core.state.equip.charcoal = "cube_charcoal";
      Q.core.state.coalStock = { ...Q.core.state.coalStock, cube_charcoal: 36 }; // 炭は在庫の個数で持つ（COAL01）。キューブ炭を1箱
      Q.core.state.affinity.sumi = 0; Q.core.state.flags.ch1_sumi_training = true; // シフト後のスミとの会話で好感度が上がっても♥2（20）に届かない値（#2279 で会話の伸びが大きくなったので 9 → 0）
      Q.vn.vnTest.turbo = true;
      Q.shift = Q.tonari.doBaito();
    });
    // 店番（TFL62）はこの検査では回さない（support.mjs）。「今日の注文」は無い（TFL63）
    await page.evaluate(() => Q.shift);
    assert.equal(await page.locator('[data-test="after-cube-coals"]').count(), 0);
    assert.equal(await page.locator('[data-test="after-none"]').count(), 0);
    await page.evaluate(() => { Q.core.state.slot = 0; Q.core.state.affinity.sumi = 20; Q.shift = Q.tonari.doBaito(); });
    await page.locator('[data-test="after-cube-coals"]').waitFor();
    await page.evaluate(() => { Q.vn.vnTest.turbo = false; });
    await page.locator('[data-test="after-cube-coals"]').click();
    await page.locator("#vn.active").waitFor();
    const nameFontLoaded = await page.evaluate(async () => {
      if (document.documentElement.dataset.uiTheme !== 'paper') return false;
      await document.fonts.load('900 24px "Suien Gothic"');
      return document.fonts.check('900 24px "Suien Gothic"') && getComputedStyle(document.querySelector(".vn-name")).fontFamily.includes("Suien Gothic");
    });
    assert.equal(nameFontLoaded, true, "統合後の授業で採用済み会話UIの名前書体を使う");
    assert.equal(await page.evaluate(() => Q.coals.hasCoalTraining(Q.core.state.flags)), false);
    await page.locator('[data-test="vn-skip"]').click();
    await page.evaluate(() => Q.shift);
    console.log(`[coal browser] ${label}: shift menu and SKIP read complete`);
    assert.equal(await page.evaluate(() => Q.coals.hasCoalTraining(Q.core.state.flags)), true);
    await page.evaluate(() => { Q.core.load(); });
    assert.equal(await page.evaluate(() => Q.lesson.canStudyCubeCoals()), false);
    assert.equal(await page.evaluate(() => Q.session.newSession("drill").equip.charcoal), "cube_charcoal");

    // Real VN cancellation followed by rereading: no completion reward on abort.
    await page.evaluate(() => {
      delete Q.core.state.flags[Q.coals.COAL_UNLOCK.cube];
      Q.abort = new AbortController(); Q.read = Q.lesson.studySumiTraining(Q.lesson.COAL_LESSON, { signal: Q.abort.signal });
    });
    await page.locator("#vn.active").waitFor();
    await page.evaluate(() => Q.abort.abort());
    assert.equal(await page.evaluate(() => Q.read), false);
    assert.equal(await page.evaluate(() => Q.coals.hasCoalTraining(Q.core.state.flags)), false);
    await page.evaluate(() => { Q.read = Q.lesson.studySumiTraining(Q.lesson.COAL_LESSON); });
    await page.locator("#vn.active").waitFor();
    await page.locator('[data-test="vn-auto"]').click();
    await page.evaluate(() => Q.read);
    assert.equal(await page.evaluate(() => Q.coals.hasCoalTraining(Q.core.state.flags)), true);
    console.log(`[coal browser] ${label}: abort and AUTO reread complete`);

    // Existing snapshot survives the new data; replenishment switches only after exhaustion + three days.
    // The 500-yen box was retired when each store got a single kuji (KJ11), so the frozen prize list is put
    // into the home store's box (g1000): a box saved with other contents must still be honoured as saved.
    // Frozen pre-#694 data (remake/test/fixtures/kuji-legacy.json). Reading origin/main via git is not
    // possible in CI checkouts (no such ref) and drifts as main moves; the case guards that a snapshot
    // written against THIS old data survives, so the old data must be a fixed fixture.
    const oldKuji = JSON.parse(fs.readFileSync(path.join(root, "remake/test/fixtures/kuji-legacy.json"), "utf8"));
    await page.evaluate(async oldKuji => {
      Q.vn.vnTest.turbo = true;
      const old = oldKuji.grades.g500;
      const order = old.prizes.flatMap((p, i) => Array(p.count).fill(i));
      // 旧箱の売れるホースと、補充後のC賞に入るホース用スキンを区別する。
      Q.isLegacyHose = p => p.type === "goods" && p.name.includes("ホース");
      const hose = old.prizes.findIndex(Q.isLegacyHose);
      const index = order.indexOf(hose); [order[0], order[index]] = [order[index], order[0]];
      // price: the box keeps the price it was created with (KJ17). A box without it that was never drawn is swapped for the current box.
      Q.core.state.kuji.g1000 = { version: 2, price: 1000, order, drawn: 0, emptyDay: null, prizes: structuredClone(old.prizes), lastOne: structuredClone(old.lastOne) };
      Q.core.state.money = 30000; Q.core.state.goods = [{ name: "既所持ホース", sell: 800 }];
      const ui = await import("./js/core/ui.js"), util = await import("./js/core/util.js");
      Q.kujiRender = () => ui.showScreen("coal-kuji-test", util.el("div.shop", Q.kuji.kujiRows(Q.kujiRender)));
      Q.kujiRender();
    }, oldKuji);
    await page.locator('[data-test="kuji-g1000"]').click();
    await page.locator(".kuji-card.reveal").waitFor();
    await page.locator('[data-test="kuji-reveal"]').click();
    assert.equal(await page.evaluate(() => Q.core.state.goods.length), 2);
    assert.equal(await page.evaluate(() => Q.core.state.kuji.g1000.prizes.some(Q.isLegacyHose)), true);
    await page.evaluate(() => {
      const b = Q.core.state.kuji.g1000; b.drawn = b.order.length; b.emptyDay = Q.core.state.day;
      Q.core.state.day += 2; Q.kujiRender();
    });
    assert.equal(await page.locator('[data-test="kuji-g1000"]').isDisabled(), true);
    // 補充後の箱は今の data/kuji.json の中身。お試し（10g）ではないミントの賞（GCH28 で 25g → 50g）を先頭に入れて引く
    const mintGrams = JSON.parse(fs.readFileSync(path.join(root, "data/kuji.json"), "utf8")).grades.g1000.prizes
      .find(p => p.flavorId === "mint" && p.grams > 10)?.grams;
    assert(mintGrams > 10, "本店のくじにお試しではないミントの賞がある");
    const mintFound = await page.evaluate(grams => {
      Q.core.state.day++; Q.kujiRender();
      const b = Q.core.state.kuji.g1000;
      const mint = b.prizes.findIndex(p => p.flavorId === "mint" && p.grams === grams);
      if (mint < 0) return false;
      const index = b.order.indexOf(mint); [b.order[0], b.order[index]] = [b.order[index], b.order[0]];
      Q.stockBefore = Q.core.state.flavorStock.mint || 0;
      return true;
    }, mintGrams);
    assert.equal(mintFound, true, `補充した箱にミント${mintGrams}gの賞がある`);
    assert.equal(await page.evaluate(() => Q.core.state.kuji.g1000.order.length), 40);
    assert.equal(await page.evaluate(() => Q.core.state.kuji.g1000.prizes.some(Q.isLegacyHose)), false);
    await page.locator('[data-test="kuji-g1000"]').click();
    await page.locator(".kuji-card.reveal").waitFor();
    await page.locator('[data-test="kuji-reveal"]').click();
    assert.equal(await page.evaluate(() => Q.core.state.flavorStock.mint - Q.stockBefore), mintGrams);
    assert.equal(await page.evaluate(() => Q.core.state.goods.length), 2);
    await page.evaluate(() => Q.core.load());
    assert.equal(await page.evaluate(() => Q.core.state.flavorStock.mint - Q.stockBefore), mintGrams);
    console.log(`[coal browser] ${label}: old snapshot/hose, refill and actual ${mintGrams}g saved`);

    // The lesson unlocks cube, while four requires its own flag. A legacy mix flag cannot introduce a mixed batch.
    await page.evaluate(async () => {
      Q.cs = Q.session.newSession("drill");
      Q.session.openBench(Q.cs); await Q.session.waitBenchReady(Q.cs);
      Q.placement = Q.steps.stepPlace(Q.cs);
    });
    await page.locator('[data-test="opt-triangle"]').waitFor();
    assert.equal(await page.locator('[data-test="opt-four"], [data-test="opt-mixed"]').count(), 0);
    await page.locator('[data-test="opt-triangle"]').click(); await page.evaluate(() => Q.placement);
    await page.evaluate(() => { Q.core.state.flags._coal_four_unlocked = true; Q.cs.equip.charcoal = 'flat_charcoal'; Q.placement = Q.steps.stepPlace(Q.cs); });
    await page.locator('[data-test="opt-four"]').click(); await page.evaluate(() => Q.placement);
    assert.equal(await page.locator('[data-test="opt-mixed"]').count(), 0);
    assert.equal(await page.evaluate(() => Q.coals.coalCount(Q.cs)), 4);
    await page.evaluate(() => { Q.core.state.flags._coal_mix_unlocked = true; Q.cs.equip.charcoal = 'cube_charcoal'; Q.placement = Q.steps.stepPlace(Q.cs); });
    // キューブ炭は、浅いHMDには3個でいっぱい。口の広いリッドなら4個を選べる
    await page.locator('[data-test="opt-four"]:disabled').waitFor();
    await page.locator('[data-test="opt-triangle"]').click(); await page.evaluate(() => Q.placement);
    assert.deepEqual(await page.evaluate(() => Q.cs.coalTypes), Array(3).fill("cube_charcoal"));
    await page.evaluate(() => { Q.cs.equip.hms = 'tanukish_lid'; Q.placement = Q.steps.stepPlace(Q.cs); });
    await page.locator('[data-test="opt-four"]:enabled').click();
    await page.evaluate(() => Q.placement);
    assert.equal(await page.locator('[data-test="opt-mixed"]').count(), 0);
    assert.deepEqual(await page.evaluate(() => Q.cs.coalTypes), Array(4).fill("cube_charcoal"));

    await page.evaluate(async () => {
      Q.cs = Q.session.newSession("tournament"); Q.cs.equip.charcoal = "flat_charcoal";
      Q.cs.place = "triangle"; Q.cs.coalTypes = Array(3).fill("flat_charcoal");
      Q.session.openBench(Q.cs); await Q.session.waitBenchReady(Q.cs);
      const panel = Q.session.stepPanel("heat", "炭焼き", "縁の光を見て取り上げる");
      const view = Q.view.buildHeatView(Q.cs.coalTypes);
      panel.append(view.root); view.root.setAttribute("aria-busy", "false");
      for (const c of view.coals) { c.node.classList.add("pikan"); c.node.dataset.phase = "just";
        c.node.style.setProperty("--red", "1"); c.node.style.setProperty("--hot", ".6"); }
    });
    // Frozen pre-#694 sheet for the before/after screenshots; see the kuji fixture note above.
    const baseline = fs.readFileSync(path.join(root, "remake/test/fixtures/craft-css-legacy.css"), "utf8");
    // Disable the entire new sheet: layering the old sheet alone would leave new-only selectors active.
    // 本編 index.html は css/craft.css を css/bundle-craft-base.css にまとめている（#3631）。試遊ページは個別 link のまま。
    const craftCss = 'link[href$="css/craft.css"], link[href$="css/bundle-craft-base.css"]';
    await page.locator(craftCss).evaluate(n => { n.disabled = true; });
    const oldStyle = await page.addStyleTag({ content: baseline });
    await savePortrait(page.locator(".stove"), { path: path.join(output, label + "-before.png") });
    await oldStyle.evaluate(n => n.remove());
    await page.locator(craftCss).evaluate(n => { n.disabled = false; });
    // 戻したCSSは読み直しになるので、効いてから光を確かめる
    await page.waitForFunction(css => document.querySelector(css)?.sheet, craftCss);
    await savePortrait(page.locator(".stove"), { path: path.join(output, label + "-after.png") });
    const glow = await page.locator(".coal.pikan").first().evaluate(n => ({
      filter: getComputedStyle(n.querySelector(".coal-sprite")).filter,
      animation: getComputedStyle(n.querySelector(".coal-sprite")).animationName,
    }));
    assert.match(glow.filter, /drop-shadow/);
    assert.equal(glow.animation, reducedMotion === "reduce" ? "none" : "heat-flash");
    assert.equal(await page.locator(".coal-now").count(), 0, "炭の取り頃に文字ラベルを表示しない");
    assert.equal(await page.locator(".coal .c-hot").first().evaluate(n => getComputedStyle(n).opacity), "0.6");

    // Shared production burnCoals: actual pointer/touch, exchange counts 1..4, keyboard access and window edge.
    const timing = [];
    for (const count of [1, 2, 3, 4]) {
      await page.evaluate(async count => {
        Q.vn.vnTest.turbo = false; Q.core.state.goods = count === 1 ? [] : [{ name: "ステンレストング（上物）", sell: 1000 }];
        Q.cs.condition = { health: "green", slow: 1, window: 1, focus: 1 };
        Q.core.state.stats.sense = 10;
        const panel = Q.session.stepPanel("heat", "炭焼き", "縁の光を見て取り出す");
        Q.realNow = performance.now.bind(performance); Q.now = 1000;
        Q.realRandom = Math.random; Math.random = () => .5; performance.now = () => Q.now;
        Q.burn = Q.heat.burnCoals(Q.cs, panel, { count, compact: count !== 3 });
      }, count);
      await page.waitForFunction(() => document.querySelector('.heat[aria-busy="false"]'));
      // The silhouette glow begins and ends at the real timing band.
      await page.evaluate(() => { Q.now += 5799; });
      await page.waitForFunction(() => document.querySelector('[data-test="coal-0"]').dataset.phase === "pre");
      assert.equal(await page.locator(".coal.pikan").count(), 0);
      assert.equal(await page.locator(".coal .coal-sprite").first().evaluate(n => getComputedStyle(n).filter), "none");
      await page.evaluate(() => { Q.now += 2; });
      await page.waitForFunction(() => document.querySelector('[data-test="coal-0"]').dataset.phase === "just");
      // CRN09: 同じ秒に抽選された炭も、取り頃は readyGap ずつずれて開く。今光るのは最初の炭だけ
      assert.equal(await page.locator(".coal.pikan").count(), 1);
      assert.match(await page.locator(".coal .coal-sprite").first().evaluate(n => getComputedStyle(n).filter), /drop-shadow/);
      // .525 seconds into the ordinary just window: without tongs it has ended; with tongs it remains lit.
      await page.evaluate(() => { Q.now += 524; });
      await page.waitForFunction(expected => document.querySelector('[data-test="coal-0"]').dataset.phase === expected, count === 1 ? "hot" : "just");
      assert.equal(await page.locator(".coal.pikan").count(), count === 1 ? 0 : 1);
      assert.equal(await page.locator(".coal .coal-sprite").first().evaluate(n => getComputedStyle(n).filter.includes("drop-shadow")), count !== 1);
      const gap = await page.evaluate(async () => (await import("./js/craft/heat_logic.js")).HEAT_TUNING.readyGap);
      for (let i = 0; i < count; i++) {
        // 炭 i も、自分の取り頃の窓の同じ位置（開いてから .525 秒）で取る
        if (i > 0) await page.evaluate(({ i, gap }) => { Q.now = 1000 + (5.8 + i * gap + .525) * 1000; }, { i, gap });
        const node = page.locator(`[data-test="coal-${i}"]`);
        if (count === 4 && i === 3) { await node.focus(); await page.keyboard.press("Enter"); }
        else if (touch) await node.tap(); else await node.click();
      }
      const res = await page.evaluate(async () => {
        const { res } = await Q.burn; performance.now = Q.realNow; Math.random = Q.realRandom; return res;
      });
      assert.equal(res.picks.length, count); assert.equal(res.score, count === 1 ? 80 : 100);
      timing.push({ count, score: res.score, picks: res.picks });
      console.log(`[coal browser] ${label}: shared burn count=${count} score=${res.score}`);
    }
    const served = await page.evaluate(async () => {
      const conditions = await import("./js/craft/conditions.js");
      const pull = await import("./js/craft/pull.js");
      const cs = Q.session.newSession("tournament");
      Object.assign(cs, { equip: { ...cs.equip, charcoal: "flat_charcoal" }, place: "triangle", coalTypes: Array(3).fill("flat_charcoal"),
        mix: { double_apple: 10, mint: 2 }, pack: "normal", holes: { score: 100, total: 24, outer: 24, minimumComplete: true },
        steamSeconds: 480, environment: { rainy: false, ambientC: 23, humidityPercent: 52 } });
      cs.mixInfo = Q.steps.evaluateMix(cs);
      Q.session.craftTest.auto = "good";
      Q.session.openBench(cs); await Q.session.waitBenchReady(cs);
      await Q.heat.runHeat(cs);
      cs.steam = { score: 100, seconds: 480, temp: conditions.temperatureAfterSteam(cs, 480, 0) };
      await pull.runPull(cs);
      for (const round of [1, 2]) await pull.runCare(cs, { round });
      Q.session.craftTest.auto = null;
      return { failed: cs.failed || null, pull: cs.pull, careHistory: cs.careHistory };
    });
    assert.equal(served.failed, null);
    assert.equal(served.pull.inZone, true);
    assert.equal(served.careHistory.length, 2);
    assert(served.careHistory.every(care => !care.failed && care.inZone));
    assert.deepEqual(errors, []);
    assert.deepEqual(vnAssets.map(path => [path, vnResponses.get(path)]), vnAssets.map(path => [path, 200]), "紙テーマの会話枠・名前書体をローカルで読み込む");
    results.push({ label, status: "passed", glow, timing, served,
      scope: "real Chrome; touch and reduced-motion emulation; unrelated media intentionally omitted; steam outcome is a numerical fixture, not a dodge playthrough" });
    console.log(`[coal browser] PASS ${label}: boot, shift menu, real lesson SKIP/AUTO/abort, save, glow, production burn 1..4 and pointer/keyboard`);
    await context.close();
  }
} finally {
  await browser?.close(); await new Promise(resolve => server.close(resolve));
  fs.writeFileSync(path.join(output, "browser-results.json"), JSON.stringify({ results, missing: [...missing] }, null, 2) + "\n");
}
assert.equal(results.length, process.env.CASE_FILTER ? 1 : 3);
assert.deepEqual([...missing], [], "Missing text or heat sprites in the test checkout");
