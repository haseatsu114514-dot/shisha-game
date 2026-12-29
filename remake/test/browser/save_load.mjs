// Existing production save APIs and save/load UI; no gameplay source changes.
import assert from "node:assert/strict";
import { suite, baseURL, storageSnapshot } from "./support.mjs";

const PORTRAIT = {
  pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href,
  pageReadySelector: '[data-test="vt-title-new"]',
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};

async function prepare(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    window.QA = { core, saves: await import("./js/scenes/saves.js") };
    const s = core.newGame();
    Object.assign(s, { phase: "daily", day: 6, slot: 1, money: 45678, stamina: 73, seed: 1234, weatherSeed: 4 });
    Object.assign(s.flags, { _morning_6: true, _vertical_map_tutorial_done: true, _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
      _ev_first_practice: true, _errand_scout_done: true, _delivery_adam_done: true,
      _delivery_minto_done: true, _lime_tut: 1, _qa_preserved: "keep" });
    s.stats.insight = 27; s.statXp.insight = 0.25;
    s.flavorStock.double_apple = 37;
    s.flavorMastery = { lemon: 6, mint: 60 };
    s.flavorLessons = ["remake_lemon_gift"];
    s.relationshipMemories = ["tsumugi_creature"];
    s.lovers = ["mashiro"]; s.lovePts.mashiro = 4; s.loveLevel.mashiro = 2;
    s.romance.mashiro = 2;
    s.romanceChoices.qa = { char: "mashiro", value: 1, day: 5 };
    s.finales.mashiro = { day: 5, chapter: 1, route: "lover" };
    s.reel.seed = 4321; s.reel.count = 3;
    s.keepsakes = ["qa_keepsake"];
    localStorage.setItem(core.CONFIG_KEY, JSON.stringify({ textSpeed: 4, bgmVolume: 0 }));
    localStorage.setItem("qa_unrelated", "keep");
    sessionStorage.setItem("qa_unrelated", "session-keep");
    QA.copy = value => {
      const copy = JSON.parse(JSON.stringify(value));
      delete copy.savedAt;
      return copy;
    };
  });
}

await suite("save-load", async check => {
  await check("published-update-resumes-autosave", async page => {
    const entry = new URL(baseURL);
    let latestBuild = "aaaaaaa";
    await page.route(url => url.origin === entry.origin && url.pathname === entry.pathname, async route => {
      const response = await route.fetch();
      const build = new URL(route.request().url()).searchParams.get("v") || "aaaaaaa";
      const body = (await response.text()).replace('content="dev" data-built', `content="${build}" data-built`);
      await route.fulfill({ response, body });
    });
    await page.route("**/build.json?*", route => route.fulfill({ json: { build: latestBuild } }));
    await page.reload();
    await page.locator(".vt-tt-ready").waitFor();
    await page.locator('[data-test="vt-title-new"]').click();
    await page.waitForFunction(() => document.body.dataset.screen !== "title" && !!localStorage.getItem("suien_remake_save"));
    assert.equal(await page.locator("#update-note").count(), 0, "更新を検出する前に帯を出さない");
    latestBuild = "bbbbbbb";
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    const update = page.locator('[data-test="update-go"]');
    await update.waitFor();
    assert.equal(await page.locator("#update-note").count(), 1, "更新帯は一枚だけ");
    assert.match(await update.textContent(), /オートセーブから再開/);
    await update.click();
    await page.waitForURL(url => url.searchParams.get("v") === latestBuild);
    await page.waitForFunction(() => !document.querySelector("#boot") &&
      !!document.body.dataset.screen && document.body.dataset.screen !== "title" && window.__remake?.state?.day === 1);
  }, { ...PORTRAIT, serviceWorkers: "block" });

  await check("removed-deployment-chunk-offers-autosave-recovery", async page => {
    const entry = new URL(baseURL);
    let published = "aaaaaaa";
    await page.route(url => url.origin === entry.origin && url.pathname === entry.pathname, async route => {
      const response = await route.fetch();
      const build = new URL(route.request().url()).searchParams.get("v") || "aaaaaaa";
      const body = (await response.text()).replace('content="dev" data-built', `content="${build}" data-built`);
      await route.fulfill({ response, body });
    });
    await page.route("**/build.json?*", route => route.fulfill({ json: { build: published } }));
    const oldChunk = new URL("js-aaaaaaa/bundle/chunk-removed.js", entry);
    await page.route(oldChunk.href, route => route.fulfill({ status: 404, body: "Previous deployment removed" }));
    await page.reload();
    await page.locator('[data-test="vt-title-new"]').click();
    await page.waitForFunction(() => document.body.dataset.screen !== "title" && !!localStorage.getItem("suien_remake_save"));
    assert.equal(await page.locator("#update-note").count(), 0, "新しい版の帯が無い状態から始める");
    const checkpoint = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      Object.assign(core.state, { phase: "daily", day: 4, slot: 1, money: 21345 });
      Object.assign(core.state.flags, { _morning_4: true, _c_station_registered: true, _errand_scout_done: true,
        _delivery_adam_done: true, _delivery_minto_done: true, _tsumugi_contest_progress: true, _ev_first_practice: true });
      core.save();
      core.state.money = 1;
      return { saved: localStorage.getItem(core.SAVE_KEY), timeOrigin: performance.timeOrigin };
    });
    published = "bbbbbbb";
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await page.locator('[data-test="update-go"]').waitFor();
    assert.equal(await page.locator("#update-note").count(), 1, "先に更新帯が出た状態を作る");
    const failure = page.waitForResponse(response => response.url() === oldChunk.href);
    await page.evaluate(url => { void import(url); }, oldChunk.href);
    assert.equal((await failure).status(), 404);

    const recovery = page.locator("#module-recovery");
    const retry = page.locator('[data-test="module-recovery-retry"]');
    await retry.waitFor();
    assert.match(await recovery.innerText(), /最後のオートセーブから再開/);
    assert.equal(await page.locator("#update-note").count(), 0, "復帰画面と更新帯を重ねない");
    assert.deepEqual(await page.evaluate(() => ({ saved: localStorage.getItem("suien_remake_save"), timeOrigin: performance.timeOrigin })), checkpoint,
      "The failed import preserves the checkpoint and waits for the player");

    assert.equal(await retry.evaluate(node => document.activeElement === node), true);
    await Promise.all([page.waitForURL(url => url.searchParams.get("v") === published), page.keyboard.press("Enter")]);
    await page.waitForFunction(() => !document.querySelector("#boot") && window.__remake?.state?.day === 4);
    assert.equal(await page.locator('meta[name="suien-build"]').getAttribute("content"), published);
    assert.equal(await recovery.isVisible(), false);
    assert.deepEqual(await page.evaluate(() => {
      const { day, slot, money } = window.__remake.state;
      return { day, slot, money };
    }), { day: 4, slot: 1, money: 21345 });
  }, { ...PORTRAIT, serviceWorkers: "block", hasTouch: false, isMobile: false,
    ignoreFailedResource: failure => /^404 .*\/js-aaaaaaa\/bundle\/chunk-removed\.js$/.test(failure) });

  // #5660: 東京DAY9夜の「客席の洞吹」。章側で catch するため unhandledrejection の案内には届かない。
  await check("chapter-retry-distinguishes-dialogue-503-from-stale-import", async page => {
    const entry = new URL(baseURL);
    let latest = "aaaaaaa", scripts = 0, modules = 0;
    const documents = [];
    await page.route(url => url.origin === entry.origin && url.pathname === entry.pathname, async route => {
      const response = await route.fetch();
      // 最新版への切替後も、版指定のない HTML だけは前の版がキャッシュされている。
      const build = new URL(route.request().url()).searchParams.get("v") || "aaaaaaa";
      documents.push(build);
      const body = (await response.text()).replace('content="dev" data-built', `content="${build}" data-built`);
      await route.fulfill({ response, body });
    });
    await page.route("**/build.json?*", route => route.fulfill({ json: { build: latest } }));
    await page.route("**/data/dialogue/ch3_prologue.json", route => ++scripts === 1
      ? route.fulfill({ status: 503, body: "Unavailable" }) : route.continue());
    await page.route("**/js/chapters/ch3-service.js", route => {
      modules++;
      if (new URL(page.url()).searchParams.get("v") === "bbbbbbb") return route.continue();
      latest = "bbbbbbb";
      return route.fulfill({ status: 404, body: "Previous deployment removed" });
    });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { CH3_INTRO_SCENES } = await import("./js/chapters/ch3-progress.js");
      const stage = CH3_INTRO_SCENES.findIndex(scene => scene.id === "ch3_ayatori_mukai_visit");
      const s = core.newGame();
      Object.assign(s, { chapter: 3, phase: "daily", day: 40, slot: 2, money: 145050, stamina: 114 });
      Object.assign(s.flags, { _elapsed_calendar: true, _ch3_intro: { startDay: 32, stage, titleSeen: true, routeVersion: 3 } });
      Object.assign(core.config, { bgmVolume: 0, seVolume: 0, textSpeed: 4 });
      localStorage.setItem("suien_save_timing", "bedtime");
      core.saveConfig(); core.save(); core.requestResumeOnBoot();
    });
    await page.reload();
    const retry = page.locator('[data-test="vt-ch3-intro-reload"]');
    await retry.waitFor();
    assert.deepEqual([scripts, modules], [1, 0]);
    const missing = page.waitForResponse(r => r.url().endsWith("/chapters/ch3-service.js") && r.status() === 404);
    await retry.tap();
    await missing;
    await retry.waitFor();
    assert.deepEqual(documents, ["aaaaaaa"], "台本の503ではページを開き直さない。404でも操作を待つ");
    assert.deepEqual([scripts, modules], [2, 1]);
    const checkpoint = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const saved = core.peekInterruptedSaveEntry()?.raw ?? localStorage.getItem(core.SAVE_KEY);
      core.state.money = 1; // 途中状態を save() してはならない
      return saved;
    });
    await retry.tap();
    await page.waitForURL(url => url.searchParams.get("v") === latest);
    await page.locator('[data-test="vt-text"]').filter({ hasText: "入口に洞吹がいた" }).waitFor();
    assert.deepEqual(documents, ["aaaaaaa", "aaaaaaa", "bbbbbbb"], "再読み込み後の版指定は一度だけ");
    assert.equal(modules, 2, "新しい文書でだけ再取得する");
    assert.deepEqual(await page.evaluate(async expected => {
      const core = await import("./js/core/state.js");
      const { chapter, day, slot, money, stamina } = core.state;
      return [window.SUIEN_BUILD, core.peekResumeOnBoot(), localStorage.getItem(core.SAVE_KEY) === expected,
        chapter, day, slot, money, stamina, core.config.bgmVolume, core.config.seVolume];
    }, checkpoint), ["bbbbbbb", false, true, 3, 40, 2, 145050, 114, 0, 0]);
  }, { ...PORTRAIT, serviceWorkers: "block",
    ignoreFailedResource: failure => /^(503 .*\/data\/dialogue\/ch3_prologue\.json|404 .*\/js\/chapters\/ch3-service\.js)$/.test(failure) });

  await check("title-sees-autosave-from-another-tab", async page => {
    await page.locator(".vt-tt-ready").waitFor();
    const resume = page.locator('[data-test="vt-title-continue"]');
    assert(await resume.isDisabled());
    const writer = await page.context().newPage();
    try {
      await writer.goto(page.url());
      await writer.locator('[data-test="vt-title-new"]').waitFor();
      const saved = await writer.evaluate(async () => {
        const core = await import("./js/core/state.js");
        Object.assign(core.newGame(), { day: 7, phase: "daily" });
        core.save();
        return localStorage.getItem(core.SAVE_SLOTS[0].key);
      });
      await page.locator('[data-test="vt-title-continue"]:enabled').waitFor();
      assert.match(await resume.locator(".vt-tt-note").innerText(), /DAY 7/);
      await page.locator('[data-test="vt-title-new"]').click();
      await page.locator('[data-test="vt-cancel-new"]').click();
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), saved);

      await page.locator('[data-test="vt-title-new"]').click();
      const newer = await writer.evaluate(async () => {
        const core = await import("./js/core/state.js");
        core.state.day = 8;
        if (!core.save()) throw new Error("The other tab could not save DAY 8");
        return localStorage.getItem(core.SAVE_SLOTS[0].key);
      });
      await page.locator('[data-test="vt-confirm-new"]').click();
      await page.locator('[data-test="vt-notices"]').getByText(/別のタブでオートセーブが更新されました/).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), newer);
    } finally {
      await writer.close();
    }
  }, PORTRAIT);

  await check("legacy-save-is-migrated-only-when-auto-is-empty", async page => {
    await prepare(page);
    const old = await page.evaluate(async () => {
      const { core } = QA;
      (await import("./js/vn/engine.js")).vnTest.turbo = true;
      const key = core.SAVE_SLOTS[1].key;
      const raw = JSON.stringify(core.state);
      localStorage.setItem(key, raw);
      localStorage.setItem(core.SAVE_SLOTS[2].key, JSON.stringify({ ...core.state, savedAt: 100, schema: core.SCHEMA + 1 }));
      (await import("./js/scenes/title.js")).showTitle();
      return raw;
    });
    const resume = page.locator('[data-test="vt-title-continue"]:enabled');
    await page.locator(".vt-tt-ready").waitFor();
    assert.match(await resume.locator(".vt-tt-note").innerText(), /DAY 6/);
    await resume.click();
    await page.locator('.vt-shell[data-scene="map"]').waitFor();
    assert.deepEqual(await page.evaluate(() => {
      const { core } = QA;
      return [core.readSlot(core.SAVE_KEY).money, localStorage.getItem(core.SAVE_SLOTS[1].key)];
    }), [45678, old]);
  }, PORTRAIT);

  await check("continue-prefers-auto-and-keeps-the-same-save-log", async page => {
    await prepare(page);
    const button = id => page.locator(`[data-test="${id}"]`);
    const map = page.locator('.vt-shell[data-scene="map"]');
    const text = "同じセーブの会話ログの検査行";
    const olderMoney = 12345;
    await page.evaluate(async olderMoney => {
      const { core } = QA;
      (await import("./js/vn/engine.js")).vnTest.turbo = true;
      const values = [
        [0, { savedAt: 1 }],
        [2, { money: olderMoney, savedAt: 2 }],
        [3, { day: 10, money: 11111, savedAt: 3 }],
      ];
      for (const [index, changes] of values) {
        localStorage.setItem(core.SAVE_SLOTS[index].key, JSON.stringify({ ...core.state, ...changes }));
      }
      (await import("./js/scenes/title.js")).showTitle();
    }, olderMoney);
    const resume = page.locator('[data-test="vt-title-continue"]:enabled');
    await page.locator(".vt-tt-ready").waitFor();
    assert.match(await resume.locator(".vt-tt-note").innerText(), /DAY 6/);
    await resume.click();
    await map.waitFor({ timeout: 30000 });
    assert.equal(await page.locator(".saveload-modal").count(), 0);
    assert.equal(await page.evaluate(() => QA.core.state.money), 45678);
    assert.equal(await page.evaluate(() => QA.core.state.day), 6);

    await page.evaluate(async text => {
      const { play } = await import("./js/vn/engine.js");
      await play({ dialogue_id: "qa_pack20_reload_log", lines: [{ text }] });
    }, text);
    const hasLogLine = () => page.evaluate(async text => {
      const { backlog } = await import("./js/vn/engine.js");
      return backlog().some(line => line.text === text);
    }, text);
    assert(await hasLogLine());

    const returnToTitle = async () => {
      await button("vt-chip-menu").click();
      await Promise.all([page.waitForEvent("load"), button("sheet-menu-title").click()]);
      await button("vt-title-new").waitFor({ timeout: 30000 });
      await page.locator("#boot").waitFor({ state: "detached" });
    };
    await returnToTitle();
    await resume.click();
    await map.waitFor({ timeout: 30000 });
    assert(await hasLogLine(), "continuing the active save preserves the conversation log");

    const loadMoney = index => page.evaluate(async index => {
      const core = await import("./js/core/state.js");
      return core.loadFromSlot(core.SAVE_SLOTS[index].key)?.money;
    }, index);
    assert.equal(await loadMoney(0), 45678);
    assert(await hasLogLine(), "the same autosave keeps the existing conversation log");
    assert.equal(await loadMoney(2), olderMoney);
    assert.equal(await hasLogLine(), false, "a different snapshot from the same cycle clears the conversation log");
  }, PORTRAIT);

  await check("all-slots-round-trip", async page => {
    await prepare(page);
    const result = await page.evaluate(() => {
      const { core, copy } = QA;
      const expected = {};
      for (const [index, slot] of core.SAVE_SLOTS.entries()) {
        core.state.money = 45678 + index;
        if (slot.auto) core.save(); else core.saveToSlot(slot.key);
        expected[slot.key] = copy(core.state);
      }
      expected[core.SAVE_KEY] = copy(core.state); // manual saves also refresh autosave
      const comparisons = core.SAVE_SLOTS.map(slot => {
        core.newGame();
        const loaded = slot.auto ? core.load() : core.loadFromSlot(slot.key);
        return { key: slot.key, expected: expected[slot.key], actual: copy(loaded) };
      });
      return { comparisons, config: localStorage.getItem(core.CONFIG_KEY),
        unrelated: localStorage.getItem("qa_unrelated"), session: sessionStorage.getItem("qa_unrelated") };
    });
    for (const { key, expected, actual } of result.comparisons) assert.deepEqual(actual, expected, key);
    assert.equal(JSON.parse(result.config).textSpeed, 4);
    assert.equal(result.unrelated, "keep"); assert.equal(result.session, "session-keep");
  }, PORTRAIT);

  await check("legacy-migration-auto-and-manual", async page => {
    await prepare(page);
    const result = await page.evaluate(() => {
      const { core, copy } = QA;
      // Representative pre-schema-6 save: no newer fields or gram inventory.
      const old = { schema: 5, chapter: 1, phase: "daily", day: 15, slot: 1, money: 1000000, stamina: 60,
        seed: 1234, weatherSeed: 4,
        stats: { technique: 10, sense: 30, guts: 50, charm: 70, insight: 90 },
        statXp: { technique: 0.5, sense: 0.75, guts: 1, charm: 1.5, insight: 2 },
        flags: { _confession_due: "mashiro", _confession_wait: "mashiro", _qa_preserved: true },
        story: { minto: 6, adam: 5 }, flavors: ["double_apple", "lemon"],
        lovers: ["mashiro"], lovePts: { mashiro: 4 }, loveLevel: { mashiro: 2 },
        tournament: { attempts: 2, lastRank: null },
        reel: { seed: 4321, count: 3, pending: [], introDone: true } };
      const raw = JSON.stringify(old);
      localStorage.setItem(core.SAVE_KEY, raw);
      localStorage.setItem("suien_remake_slot1", raw);
      const auto = copy(core.load());
      const automaticSourcePreserved = localStorage.getItem(core.SAVE_KEY) === raw;
      const manual = copy(core.loadFromSlot("suien_remake_slot1"));
      const manualSourcePreserved = localStorage.getItem("suien_remake_slot1") === raw;
      const persisted = copy(JSON.parse(localStorage.getItem(core.SAVE_KEY)));
      // cycleId is a per-cycle unique stamp issued on SCHEMA 22 migration
      // (state.js: issued only when missing). Two independent migrations of
      // the same legacy raw are two adoptions and receive different stamps,
      // so exclude it from the purity comparison — like savedAt in copy() —
      // and verify the issuance itself separately below.
      const cycleIds = { auto: auto.cycleId, manual: manual.cycleId, persisted: persisted.cycleId };
      delete auto.cycleId; delete manual.cycleId; delete persisted.cycleId;
      return { auto, manual, schema: core.SCHEMA, automaticSourcePreserved, manualSourcePreserved,
        persisted, cycleIds };
    });
    assert.deepEqual(result.auto, result.manual);
    assert.deepEqual(result.persisted, result.manual);
    for (const id of Object.values(result.cycleIds)) {
      assert.equal(typeof id, "string"); assert(id.length > 0, "migration must issue a cycleId");
    }
    assert.equal(result.cycleIds.persisted, result.cycleIds.manual,
      "manual load must refresh the autosave with the same cycleId");
    const s = result.auto;
    assert.equal(s.schema, result.schema); assert.equal(s.day, 14); assert.equal(s.money, 999999);
    assert.equal(s.tournament.attempts, 2); assert.equal(s.phase, "daily");
    assert.equal(s.story.minto, 5); assert.equal(s.story.adam, 4);
    assert(s.flags._minto_fifth_done && s.flags._adam_arcade_done && s.flags._qa_preserved);
    assert.equal(s.flags._confession_due, undefined); assert.equal(s.flags._confession_wait, undefined);
    assert.deepEqual(s.flavorStock, { double_apple: 50, lemon: 50 });
    assert.deepEqual(s.statXp, { technique: 0.5, sense: 0.5, guts: 0.5, charm: 0.5, insight: 0.5 });
    assert.deepEqual(s.lovers, ["mashiro"]); assert.equal(s.lovePts.mashiro, 4);
    assert.equal(s.growth.levelVersion, 1);
    assert(s.growth.learned.includes("M-B5"), "旧セーブの恋人の特技もAUTO書き込み前に復元する");
    assert.deepEqual(s.romance, {}); assert.deepEqual(s.relationshipMemories, []);
    assert(s.reel.installed); assert.equal(s.reel.seed, 4321);
    assert(result.automaticSourcePreserved && result.manualSourcePreserved);
  }, PORTRAIT);

  await check("missing-and-invalid-json", async page => {
    await prepare(page);
    const result = await page.evaluate(() => {
      const { core } = QA;
      const before = JSON.stringify(core.state);
      const outcomes = [];
      for (const raw of [null, "{broken", "null"]) {
        for (const key of [core.SAVE_KEY, "suien_remake_slot1"]) {
          if (raw === null) localStorage.removeItem(key); else localStorage.setItem(key, raw);
          outcomes.push(core.readSlot(key), key === core.SAVE_KEY ? core.load() : core.loadFromSlot(key));
        }
      }
      return { outcomes, unchanged: before === JSON.stringify(core.state) };
    });
    assert(result.outcomes.every(value => value === null)); assert(result.unchanged);
  }, PORTRAIT);

  await check("future-autosave-is-kept-and-legacy-is-not-selected", async page => {
    await prepare(page);
    await page.evaluate(async () => {
      const { core } = QA;
      localStorage.setItem(core.SAVE_SLOTS[1].key, JSON.stringify(core.state));
      localStorage.setItem(core.SAVE_KEY, JSON.stringify({ ...core.state, schema: core.SCHEMA + 1 }));
      (await import("./js/scenes/title.js")).showTitle();
    });
    const before = await storageSnapshot(page);
    await page.locator('[data-test="vt-title-continue"]').click();
    await page.getByText(/新しいバージョンのゲームで作られました/).waitFor();
    await page.locator('[data-test="vt-resume-load-error-close"]').click();
    assert.deepEqual(await storageSnapshot(page), before);
    assert.equal(await page.locator('[data-test="vt-title-load"], [data-test="title-load"], .save-slot, .s-save-slot').count(), 0);
  }, PORTRAIT);

  // #782: a valid DAY11 free-time checkpoint. Earlier fixed stories are read;
  // today's submission/done flags are deliberately absent. Only the normal daily
  // runner may complete them. All storage belongs to check()'s isolated context.
  for (const [device, options] of [
    ["pc", { ...PORTRAIT, hasTouch: false, isMobile: false }],
    ["touch", { ...PORTRAIT, viewport: { width: 320, height: 568 } }],
  ]) await check(`tonari-fixed-day11-${device}`, async page => {
    const press = async selector => {
      const target = page.locator(selector);
      if (device === "touch") await target.tap(); else await target.click();
    };
    const map = page.locator('.vt-shell[data-scene="map"]');
    const action = map.locator('[data-test="vt-a"]');
    // 全体表示の看板を実際に押す。選択中の看板の再タップはそのまま入店してしまう。
    const pin = async id => {
      const target = map.locator(`.vt-pin[data-spot="${id}"]`);
      await target.locator(".vt-pin-hit").waitFor();
      if (await target.getAttribute("aria-current") === "true") return;
      await press('[data-test="vt-chip-wide"]');
      await map.locator(".vt-map.overview").waitFor();
      await press(`[data-test="vt-pin-${id}"]`);
      await map.locator(`.vt-pin[data-spot="${id}"][aria-current="true"] .vt-pin-hit`).waitFor();
    };
    const blockReason = () => page.evaluate(async () => {
      const { fixedNightVisitBlock } = await import("./js/daily/night-events.js");
      const { NIGHT_EVENTS } = await import("./js/chapters/ch1.js");
      return fixedNightVisitBlock(NIGHT_EVENTS, { id: "tonari" })?.why ?? "";
    });
    const progress = () => page.evaluate(async () => {
      const { state: s } = await import("./js/core/state.js");
      return JSON.parse(JSON.stringify({ day: s.day, slot: s.slot, money: s.money, stamina: s.stamina,
        visitedDay: s.visitedDay, visits: s.visits, lovePts: s.lovePts, loveLevel: s.loveLevel }));
    });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { chapter: 1, phase: "daily", day: 11, slot: 0,
        money: 20000, stamina: 100, seed: 1234, weatherSeed: 4 });
      Object.assign(s.met, { sumi: true, tsumugi: true });
      Object.assign(s.flags, { _morning_11: true, _vertical_map_tutorial_done: true, _errand_scout_done: true,
        _delivery_adam_done: true, _delivery_minto_done: true, _delivery_report_done: true,
        _c_station_registered: true, _lime_tut: 1,
        _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
        _ev_first_practice: true, _ev_midcheck: true, _ev_salaryman: true,
        _ev_day5: true, _ev_meet_rivals: true, _ev_salaryman_change: true });
      const { vnTest } = await import("./js/vn/engine.js");
      vnTest.turbo = true; // existing dialogue acceleration, not event completion
      core.config.bgmVolume = 0;
      core.save();
      (await import("./js/scenes/title.js")).showTitle();
    });
    await press('[data-test="vt-title-continue"]');
    await map.waitFor();
    let before = await progress();
    const assertBlocked = async () => {
      const shop = map.locator('[data-test="vt-pin-tonari"]');
      await shop.waitFor();
      assert(await shop.isVisible(), "mandatory event must retain the store pin");
      assert.equal(await map.locator('.vt-pin[data-spot="tonari"] .vt-pin-faces').count(), 0, "all people are hidden");
      assert.doesNotMatch(await shop.getAttribute("aria-label"), /在店：/);
      await pin("tonari");
      assert.match(await blockReason(), /この後もtonari.*別のところ/);
      assert.match(await action.getAttribute("aria-label"), /この後 必須の予定あり/);
      assert(await action.isDisabled(), "no earlier paid visit can start");
      assert.deepEqual(await progress(), before, "blocked selection must not charge or consume time/visits");
      // 320×568 では tonari の「仕事」が全体表示の家に重なる。Dr.fookahを選んでから家の看板を押す。
      await pin("shop");
      await pin("rest");
      assert(await action.isEnabled(), "another destination remains selectable");
      assert.deepEqual(await progress(), before, "choosing another pin is also free");
    };
    await assertBlocked();
    await press('[data-test="vt-chip-menu"]');
    await page.locator('[data-test="sheet-menu-title"]').waitFor();
    assert.equal(await page.locator('[data-test="sheet-menu-save"], [data-test="sheet-menu-load"], [data-test="menu-save"], [data-test="menu-load"]').count(), 0);
    await Promise.all([page.waitForEvent("load"), press('[data-test="sheet-menu-title"]')]);
    await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = true; });
    await press('[data-test="vt-title-continue"]');
    await map.waitFor();
    await assertBlocked();
    // Actually spend both free actions at home through the map. The fixed night
    // scene must still run; no runNightPlan call or completion flag is injected.
    for (const slot of [0, 1]) {
      await pin("rest"); await press('[data-test="vt-a"]');
      if (slot === 0) {
        await map.locator('[data-test="vt-hud"]').filter({ hasText: "夜" }).waitFor();
        before = await progress();
        assert.equal(before.slot, 1);
        await assertBlocked();
      }
    }
    const stateHandle = await page.evaluateHandle(async () => (await import("./js/core/state.js")).state);
    // Observe the real fixed scene before its completion and overnight transition.
    // 提出の場面に一枚絵がある台本では完成画の演出を、無い間（新しい絵 #5690 待ち・TSG55）は
    // この場面だけの地の文が会話の記録に入ったことを、実際に始まった印にする（ターボでは台詞が自動で進むため）。
    const hasStill = await page.evaluate(async () => {
      const { DB } = await import("./js/core/data.js");
      const scene = DB.dialogues.ch1_tsumugi_sketch;
      if (!scene) throw new Error("ch1_tsumugi_sketch is not loaded");
      window.__vnEngine = await import("./js/vn/engine.js");
      return scene.lines.some(line => line.type === "show_cg");
    });
    if (hasStill) await page.locator('.mo[data-motion="sketch"]').waitFor();
    else await page.waitForFunction(() => window.__vnEngine.backlog()
      .some(entry => String(entry?.text ?? "").includes("カウンターの前でタブレットを開いた")));
    const sceneText = page.locator('.vt-shell[data-scene="vn"] [data-test="vt-text"]');
    const submitted = state => state.flags._ev_tsumugi_sketch && state.flags._tsumugi_contest_submitted;
    for (let i = 0; i < 120 && !await stateHandle.evaluate(submitted); i++) {
      if (await sceneText.isVisible()) await page.keyboard.press("Enter");
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(submitted, stateHandle);
    await page.waitForFunction(state => state.day === 12 && state.slot === 0
      && !!document.querySelector('.vt-shell[data-scene="map"]'), stateHandle);
    await stateHandle.dispose();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save"))?.day === 12);
    const finished = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return { sketch: state.flags._ev_tsumugi_sketch, submitted: state.flags._tsumugi_contest_submitted };
    });
    assert(finished.sketch && finished.submitted, "DAY11 fixed submission must actually finish");
    await pin("tonari");
    assert.equal(await blockReason(), "", "completed event must not permanently suppress visits");
    assert.doesNotMatch(await action.getAttribute("aria-label"), /この後 必須の予定あり/);
    assert(await action.isEnabled());
  }, options);

  await check("touch-portrait-rotation", async page => {
    const hint = page.locator("#rotate-hint");
    await page.locator(".vt-tt-ready").waitFor();
    assert.equal(await hint.isVisible(), false);
    const before = await storageSnapshot(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await hint.waitFor();
    await page.setViewportSize(PORTRAIT.viewport);
    await hint.waitFor({ state: "hidden" });
    await page.locator(".vt-tt-ready").waitFor();
    const rows = await page.locator(".vt-tt-item").evaluateAll(items => items.map(node => {
      const r = node.getBoundingClientRect();
      const shell = node.closest(".vt-shell").getBoundingClientRect();
      return r.width > 0 && r.height > 0 &&
        r.top >= Math.max(0, shell.top) - 1 && r.bottom <= Math.min(innerHeight, shell.bottom) + 1 &&
        r.left >= Math.max(0, shell.left) - 1 && r.right <= Math.min(innerWidth, shell.right) + 1 &&
        node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1;
    }));
    assert(rows.length && rows.every(Boolean), "all title rows fit after rotation");
    assert.deepEqual(await storageSnapshot(page), before);
  }, PORTRAIT);
});
