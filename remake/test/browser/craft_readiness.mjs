// #503: 無関係な画像の待機をなくし、必要素材/表示画像の準備と時計の順序を守る。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { suite } from "./support.mjs";

const metrics = [];
async function init(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame();
    window.T = { core, session: await import("./js/craft/session.js"),
      heat: await import("./js/craft/heat.js"), common: await import("./js/craft/common.js"),
      readiness: await import("./js/craft/readiness.js"), data: await import("./js/core/data.js") };
  });
}

await suite("craft-readiness", async check => {
  await check("unrelated-art-and-cached-reopen", async page => {
    // main.warmUp() ends with this image: since #3500 the title warm-up is one bounded job at a time
    // (fonts, dialogues, UI art, then the chapter-1 backgrounds), and bg_home_day is the last of them.
    // It no longer loads the craft art (hookah_base, stove_coil, portraits) or the tournament stage,
    // so those are not warm-up traffic any more. Wait for the tail so no warm-up request is
    // attributed to the bench that this case has not opened yet. Slower than before: two UI-art
    // workers instead of one parallel batch, hence the longer limit.
    await page.waitForFunction(() => performance.getEntriesByType("resource")
      .some(entry => /\/backgrounds\/(?:(?:dot|photo|photo2)\/)?bg_home_day\.(png|webp)(\?|$)/.test(entry.name)), null, { timeout: 45000 });
    await init(page);
    const scope = await page.evaluate(() => {
      const { DB, img, makingUrl, faceIconUrl, portraitInfo, bgUrl } = T.data;
      window.cs = T.session.newSession("tournament");
      const current = T.readiness.craftAssetUrls(cs.mode, { step: "heat", cs });
      const allowed = new Set([...current, ...T.readiness.craftAssetUrls(cs.mode, { cs }),
        ...["normal", "sad", "surprise"].map(face => portraitInfo("hajime", face, "classic")?.src)]);
      const people = ["hajime", "pakki", "sensu", "uezono", "dr_charcoal", "naru", "adam", "minto"];
      const oldMaking = DB.manifest.making.filter(name => !name.startsWith("heat_"));
      const previous = [...new Set([
        ...oldMaking.map(makingUrl), img("ui/continue/backdrop_stage.png"), bgUrl("bg_tournament_stage"),
        ...people.flatMap(id => [faceIconUrl(id), ...DB.manifest.portraits[id].faces.map(face => portraitInfo(id, face)?.src)]),
      ].filter(Boolean))];
      return { beforeCount: previous.length, currentCount: current.length,
        includesLegacyStove: current.includes(makingUrl("stove_coil.png")),
        assemblies: current.filter(url => url.includes("/equipment-coordinated/")),
        expectedAssembly: ["silicone_bowl", "lotos_hagal"].map(id => new URL(`img/equipment-coordinated/${id}.webp`, document.baseURI).href),
        unrelated: previous.filter(url => !allowed.has(url)).map(url => new URL(url, document.baseURI).href) };
    });
    assert.equal(scope.includesLegacyStove, false, "現在の炭焼き準備が無関係なコンロ画像に依存した");
    assert.deepEqual(scope.assemblies, scope.expectedAssembly, "表示中の装着レンダーだけを炭焼きの開始前に用意する");
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const blocked = [];
    await page.route("**/*", async route => {
      if (scope.unrelated.includes(route.request().url())) { blocked.push(route.request().url()); await held; }
      await route.continue();
    });
    try {
      await page.evaluate(() => {
        T.session.craftTest.auto = "good";
        const started = performance.now();
        T.session.openBench(cs);
        window.preparing = T.session.waitBenchReady(cs, "heat").then(() => { window.preparationMs = performance.now() - started; });
        window.heatRun = T.heat.runHeat(cs);
      });
      await page.waitForFunction(() => window.preparationMs != null);
      assert.deepEqual(blocked, [], "別工程/全員の表情を今の開始条件にした");
      assert(scope.currentCount < scope.beforeCount / 2);
      const initialMs = await page.evaluate(() => preparationMs);
      const heldAtStart = blocked.length;
      await page.evaluate(() => heatRun);
      const requests = [];
      page.on("request", request => {
        // warmUp がアイドル時へ遅らせた大会ステージの先読みがこの窓に着くことがある。
        // 工程素材の再通信ではないので数えない（ステージ自体は初回の準備で読み込み済み）。
        // Loading-comic art is prepared on every bench open by design; it is not a craft material.
        if (/\.(webp|png)(\?|$)/.test(request.url()) && !/bg_tournament_stage\./.test(request.url())
          && !/\/img\/loading\//.test(request.url())) requests.push(request.url());
      });
      await page.evaluate(async () => {
        window.loadingAdded = 0;
        const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(n => {
          if (n.nodeType === 1 && (n.matches('[data-test="craft-loading"]') || n.querySelector('[data-test="craft-loading"]'))) loadingAdded++;
        })));
        observer.observe(document.getElementById("screen"), { subtree: true, childList: true });
        const cached = T.session.newSession("tournament");
        const started = performance.now();
        T.session.openBench(cached);
        await T.session.waitBenchReady(cached, "heat");
        window.cachedMs = performance.now() - started;
        await new Promise(resolve => setTimeout(resolve, 250));
        observer.disconnect();
      });
      assert.equal(await page.evaluate(() => loadingAdded), 0, "キャッシュ済み工程で準備中の幕が点滅した");
      assert.deepEqual(requests, [], "同じ素材を再通信した");
      metrics.push({ case: "scoped-and-cached", beforeCount: scope.beforeCount, currentCount: scope.currentCount,
        preparationMs: Math.round(initialMs), cachedMs: Math.round(await page.evaluate(() => cachedMs)),
        unrelatedAtStart: heldAtStart, laterBackgroundRequests: blocked.map(url => new URL(url).pathname),
        repeatedRequests: requests.length, cachedLoadingScreens: 0 });
    } finally { release(); }
  });

  await check("next-step-prefetch-does-not-block", async page => {
    await init(page);
    // 初回の必要素材/背景準備を済ませ、保留する次工程だけが開始を止めないことを測る。
    await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      const bench = T.session.openBench(cs, { steps: [["heat", "炭焼き"], ["place", "炭の配置"]] });
      await Promise.all([bench.ready, T.readiness.warmCraftAssets(cs.mode, { cs, step: "heat" }), bench.worker.prepare("heat")]);
    });
    let release;
    const held = new Promise(resolve => { release = resolve; });
    let requested = false;
    await page.route("**/img/ui/making/coal_just.png", async route => { requested = true; await held; await route.continue(); });
    // 圧縮対象の名前がWebP化されても同じ挙動を検証する。
    await page.route("**/img/ui/making/coal_just.webp", async route => { requested = true; await held; await route.continue(); });
    try {
      await page.evaluate(() => {
        window.preparing = T.session.waitBenchReady(cs, "heat").then(() => { window.currentReady = true; });
      });
      await page.waitForFunction(() => window.currentReady);
      await page.waitForTimeout(50);
      assert(requested, "次の配置素材を裏で読み始めていない");
      assert.equal(await page.locator(".bench").evaluate(n => n.inert), false);
      assert.equal(await page.locator('[data-test="craft-loading"]').count(), 0);
    } finally { release(); }
    await page.evaluate(() => T.session.waitBenchReady(cs, "place"));
  });

  await check("vertical-water-props-prefetch-during-setup", async page => {
    await init(page);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const sink = /\/ui\/vertical-craft\/ui-sink-faucet\.webp$/;
    await page.route(sink, async route => { await held; await route.continue(); });
    try {
      const requested = page.waitForRequest(sink);
      await page.evaluate(() => {
        document.documentElement.dataset.vt = "on";
        window.cs = T.session.newSession("rehearsal");
        T.session.openBench(cs, { steps: [["setup", "SETUP"], ["mix", "MIX"]] });
        window.setupReady = T.session.waitBenchReady(cs, "setup");
      });
      await requested;
      await page.evaluate(() => setupReady);
      assert.equal(await page.locator(".bench").evaluate(node => node.inert), false);
      const assets = await page.evaluate(() => ["setup", "water"].map(step => T.readiness.craftAssetUrls(cs.mode, { cs, step })));
      assert(!assets[0].some(url => sink.test(url)), "水入れの絵が機材選びを止めた");
      assert(assets[1].some(url => sink.test(url)), "縦画面の水入れ素材が準備対象にない");
    } finally { release(); }
  });

  await check("ready-waits-for-workbench-behind-scene-curtain", async page => {
    await init(page);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route(/[?]bench-slow-background=1$/, async route => { await held; await route.continue(); });
    try {
      const connectedWhileHeld = await page.evaluate(async () => {
        const { setBg } = await import("./js/core/ui.js");
        const home = T.data.bgUrl("bg_home");
        await setBg(home, { instant: true });
        const previous = new URL(home, document.baseURI);
        previous.searchParams.set("bench-slow-background", "1");
        void setBg(previous.href);
        const bench = T.session.openBench(T.session.newSession("drill"));
        window.connectedWhenReady = bench.ready.then(() => bench.root.isConnected);
        await bench.ready.assetsReady;
        return bench.root.isConnected;
      });
      assert.equal(connectedWhileHeld, false);
    } finally { release(); }
    assert.equal(await page.evaluate(() => connectedWhenReady), true, "作業台を表示する前に工程の開始を許可した");
    assert.equal(await page.locator(".bench").evaluate(node => node.inert), false);
  });

  await check("cube-coals-keyboard-and-automatic-removal", async page => {
    await init(page);
    // Resume a legacy mixed plan. The chosen cube shape must cover every coal, including the basket.
    await page.evaluate(() => {
      Object.assign(T.core.state.flags, { _coal_cube_learned: true, _coal_mix_unlocked: true });
      T.core.state.owned.push("cube_charcoal");
      T.core.state.coalStock = { ...T.core.state.coalStock, cube_charcoal: 36 }; // 炭は在庫の個数で持つ（COAL01）。キューブ炭を1箱
    });
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route("**/img/ui/making/heat_cube_lit.webp", async route => { await held; await route.continue(); });
    try {
      await page.evaluate(() => {
        window.coalClock = 1000;
        Object.defineProperty(performance, "now", { configurable: true, value: () => coalClock });
        const raf = requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => raf(() => fn(coalClock));
        Math.random = () => .5;
        window.cs = T.session.newSession("tournament");
        cs.equip.charcoal = "cube_charcoal";
        cs.coalTypes = ["cube_charcoal", "flat_charcoal", "cube_charcoal"];
        window.before = JSON.stringify(T.core.state);
        T.session.openBench(cs);
        window.heatRun = T.heat.runHeat(cs);
      });
      await page.locator('[data-test="craft-loading"]').waitFor();
      assert.equal(await page.locator(".countdown, .stove .coal").count(), 0, "必須画像より先に時計が始まった");
      assert.equal(await page.evaluate(() => cs.heat), null);
    } finally { release(); }
    // 必須画像の既存15秒上限と、その後の3秒カウントダウンを含む。
    await page.waitForFunction(() => document.querySelector('.heat')?.getAttribute('aria-busy') === "false", null, { timeout: 20000 });
    const shapes = await page.locator(".stove .coal").evaluateAll(nodes => nodes.map(n => ({
      image: n.querySelector(".c-cold").style.backgroundImage,
      height: parseFloat(n.querySelector(".coal-sprite").style.height),
    })));
    assert.match(shapes[0].image, /heat_cube_cold/);
    assert(shapes.every(shape => /heat_cube_cold/.test(shape.image) && shape.height === shapes[0].height), "旧混合の台も同じ形で焼き始める");
    // CRN09: 同じ秒に抽選された炭も、取り頃の開き始めは決まった間隔ずつ後ろへずれる（0→5.8秒、1→5.8+間隔、2→5.8+間隔×2）
    const gap = await page.evaluate(async () => (await import("./js/craft/heat_logic.js")).HEAT_TUNING.readyGap);
    await page.evaluate(() => { coalClock = 1000 + (5.8 + .5 * T.common.skill.window(cs) / 2) * 1000; });
    await page.locator('[data-test="coal-0"]').focus(); await page.keyboard.press("Space");
    await page.evaluate(gap => { coalClock = 1000 + (5.8 + gap + .5 * T.common.skill.window(cs) / 2) * 1000; }, gap);
    await page.locator('[data-test="coal-1"]').focus(); await page.keyboard.press("Enter");
    assert.equal(await page.locator('[data-test="coal-count"]').textContent(), "2 / 3");
    assert.match(await page.locator('[data-test="stored-coal-0"] .c-cold').getAttribute("style"), /heat_cube_cold/);
    assert.match(await page.locator('[data-test="stored-coal-1"] .c-cold').getAttribute("style"), /heat_cube_cold/);
    // 3個目は放っておくと灰になって落ちる（取り頃の1.75倍）
    await page.evaluate(gap => { coalClock = 1000 + (5.8 + 2 * gap) * 1.8 * 1000; }, gap);
    await page.locator('[data-test="step-summary"]').waitFor();
    // 自動落下の炭は段階スコアではなく autoDropScore（14）で数える（pack16判断分で導入）。
    // 合計は (100 + 100 + 14) / 3 = 71。
    assert.deepEqual(await page.evaluate(() => ({ phases: cs.heat.picks, score: cs.heat.score, automatic: cs.heat.timings.map(t => t.automatic) })),
      { phases: ["just", "just", "over"], score: 71, automatic: [false, false, true] });
    assert.equal(await page.locator('[data-test="coal-count"]').textContent(), "3 / 3");
    assert.equal(await page.evaluate(() => JSON.stringify(T.core.state)), await page.evaluate(() => before));
  });
}, {
  // Observe the final boot resource even when startup exceeds the default 250 entries.
  initScript: () => performance.setResourceTimingBufferSize(2048),
});

if (metrics.length) {
  const out = process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser";
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "craft-readiness-metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
  console.log(JSON.stringify(metrics));
}
