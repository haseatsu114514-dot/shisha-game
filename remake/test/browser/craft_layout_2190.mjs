// #2190 P02/P11/P21: horizontal desktop observations, using current UI/data.
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits } from "./support.mjs";

const viewport = { width: 1180, height: 740 };
const inside = (inner, outer) => inner.left >= outer.left - 1 && inner.right <= outer.right + 1
  && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;

await sourceStageSuite("craft-layout-2190", async check => {
  await check("mix-recipe-and-classic-scrollbar", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      const session = await import("./js/craft/session.js");
      const steps = await import("./js/craft/steps.js");
      window.layoutSession = session;
      window.layoutSteps = steps;
    });
    for (const mode of ["tutorial", "rehearsal"]) {
      // The rehearsal follows a sample recipe (lime + lemon); nothing on this screen says so (RCE08).
      const leaves = mode === "rehearsal" ? ["lemon", "lime"] : ["lemon", "mint"];
      await page.evaluate(async ({ mode, leaves }) => {
        if (mode === "rehearsal") window.__remake.state.flavors.push("lime"); // その葉のサンプルはレシピ帳に載っている
        window.layoutCS = layoutSession.newSession(mode);
        // Use real controls for its quantities.
        layoutCS.orderFlavorIds = leaves;
        layoutSession.openBench(layoutCS);
        await layoutSession.waitBenchReady(layoutCS);
        window.layoutMixDone = layoutSteps.stepMix(layoutCS);
      }, { mode, leaves });
      await page.locator('[data-test="mix-plus-lemon"]').waitFor();
      for (const id of leaves) {
        for (let n = 0; n < 6; n++) await page.locator(`[data-test="mix-plus-${id}"]`).click();
      }
      if (mode === "rehearsal") {
        for (let n = 0; n < 2; n++) {
          await page.locator('[data-test="mix-minus-lime"]').click();
          await page.locator('[data-test="mix-plus-lemon"]').click();
        }
      }
      assert.doesNotMatch(await page.locator(".mix").innerText(), /📖|追いかけるライム/, `${mode}: a matching sample is not announced`);
      // Reserve the scrollbar width even on hosts using overlay scrollbars.
      await page.locator(".mix-side").evaluate(node => { node.style.scrollbarGutter = "stable"; });
      const layout = await page.locator(".mix-side").evaluate(side => {
        return { scrollWidth: side.scrollWidth, clientWidth: side.clientWidth, scrollTop: side.scrollTop };
      });
      assert.equal(layout.scrollTop, 0);
      assert(layout.scrollWidth <= layout.clientWidth + 1, `${mode}: sideways overflow ${JSON.stringify(layout)}`);
      // Longer explanation remains reachable.
      await page.locator('.mix-taste [data-test="mix-mastery-summary"]').click();
      await page.locator(".mix-side").evaluate(node => { node.scrollTop = node.scrollHeight; });
      const explanation = await page.locator(".mix-taste .flavor-guide-more p").last().evaluate(node => {
        const r = node.getBoundingClientRect(), s = node.closest(".mix-side").getBoundingClientRect();
        return { text: node.textContent, rect: r.toJSON(), scroller: s.toJSON() };
      });
      assert.match(explanation.text, /使い込んだ葉ほど/);
      assert(inside(explanation.rect, explanation.scroller), `${mode}: last explanation unreachable`);
      await page.locator('[data-test="mix-ok"]').click();
      await page.evaluate(() => window.layoutMixDone);
    }
  }, { viewport });

  // RCE08（2026-12-22）: 大会でサンプルレシピどおりに作っても、発見の通知は出ず、点も変わらない。
  await check("tournament-sample-mix-is-not-announced", async page => {
    const make = (setup) => page.evaluate(async ({ mode, grams, chapter, distant }) => {
      const core = await import("./js/core/state.js");
      const session = await import("./js/craft/session.js"), steps = await import("./js/craft/steps.js");
      const s = core.newGame(); Object.assign(s, { day: 6, chapter });
      if (distant) s.flags._ch2_taste_distant = true;
      s.flavorStock = Object.fromEntries(Object.keys(grams).map((id) => [id, 50]));
      s.flavors = Object.keys(grams);
      session.craftTest.auto = null;
      const cs = window.sampleCs = session.newSession(mode);
      cs.orderFlavorIds = Object.keys(grams);
      session.openBench(cs);
      await session.waitBenchReady(cs);
      window.sampleMix = steps.stepMix(cs);
    }, setup).then(async () => {
      if (setup.chapter === 2) assert.equal(await page.locator(".reg-line").getAttribute("data-flavor"), "ストロベリー");
      for (const [id, g] of Object.entries(setup.grams)) for (let n = 0; n < g; n++) await page.locator(`[data-test="mix-plus-${id}"]`).click();
      await page.locator('[data-test="mix-ok"]').click();
      return page.evaluate(async () => { await window.sampleMix; return { score: window.sampleCs.mixInfo.score, recipe: window.sampleCs.mixInfo.recipe, toasts: [...document.querySelectorAll(".toast")].map(node => node.textContent).filter(text => /レシピ|発見/.test(text)) }; });
    });
    const quiet = { score: 90, recipe: null, toasts: [] };
    const { recipes } = await page.evaluate(async () => ({ recipes: (await import("./js/core/data.js")).DB.recipes.filter(r => r.leaf) }));
    assert(recipes.some(r => r.id === "peach_sorbet"), "ピーチ3：ミント1 のサンプルがある");
    assert.deepEqual(await make({ mode: "tournament", chapter: 4, grams: { peach: 15, mint: 5 } }), quiet, "on the sample ratio");
    assert.deepEqual(await make({ mode: "tournament", chapter: 4, grams: { peach: 10, mint: 10 } }), quiet, "far from it");
    for (const id of ["strawberry", "afsahr_strawberry"]) {
      assert.deepEqual(await make({ mode: "tournament", chapter: 2, grams: { [id]: 8, cotton_candy: 2, lemon: 5 } }), quiet);
    }
  }, { viewport });

  // #3521: 吸い出しを提供した後、下端に出る結果カードが「針の現在位置」の札に重ならない。
  await check("pull-result-card-no-zone-overlap", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      const session = await import("./js/craft/session.js");
      const pull = await import("./js/craft/pull.js");
      const cs = session.newSession("tutorial");
      Object.assign(cs, { mix: { lemon: 6, mint: 6 }, water: .5 });
      session.openBench(cs); await session.waitBenchReady(cs);
      session.stepPanel("pull", "吸い出し", "");
      void pull.runPull(cs);
    });
    await page.locator('.bench-guide[open] [data-test="bench-guide-close"]').click();
    for (let n = 0; n < 2; n++) {
      await page.locator('[data-test="pull-stop"]:not([disabled])').click();
      await page.waitForFunction(pulls => document.querySelector('[data-test="pull-count"]')?.dataset.pulls === String(pulls), n + 1);
    }
    await page.locator('[data-test="pull-serve"]:not([disabled])').click();
    await page.locator('[data-test="step-next"]').waitFor();
    const hits = await page.evaluate(() => {
      const card = document.querySelector(".result-card").getBoundingClientRect();
      const zone = document.querySelector('[data-test="pull-current-zone"]');
      const z = zone.getBoundingClientRect();
      const shown = getComputedStyle(zone).display !== "none" && z.width > 0;
      return { shown, overlap: shown && z.bottom > card.top && z.top < card.bottom && z.right > card.left && z.left < card.right };
    });
    assert.equal(hits.overlap, false, `針の現在位置が結果カードに重なる ${JSON.stringify(hits)}`);
  }, { viewport: { width: 1280, height: 720 } });

  await check("result-full-flavor-body", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      const session = await import("./js/craft/session.js");
      const common = await import("./js/craft/common.js");
      const { actualExpressionCard } = await import("./js/craft/flavor-guide.js");
      const cs = session.newSession("tournament");
      Object.assign(cs, { mix: { lemon: 6, mint: 6 }, water: .5, pull: { score: 90, temp: .54, pulls: 5 } });
      session.openBench(cs); await session.waitBenchReady(cs);
      const panel = session.stepPanel("pull", "提供", "提供の温度を見よう");
      window.layoutResultDone = false;
      void common.resultCard(panel, {
        title: "提供", summary: ["お客さんへシーシャを提供した"],
        lines: ["適温で、味の表情を整えて提供できた", actualExpressionCard(cs, .54), "水量は標準、吸いやすい重さ", "5回吸った"],
      }).then(() => { window.layoutResultDone = true; });
    });
    const details = page.locator('[data-test="step-details"]');
    await details.focus(); await page.keyboard.press("Enter");
    await assertFits(page, ".rc-details .rc-lines, .rc-details .rc-lines > li, .rc-details .flavor-axis, [data-test='step-next']");
    const layout = await page.locator(".rc-lines").evaluate(list => {
      const right = list.closest(".bench-right").getBoundingClientRect();
      const points = [...list.querySelectorAll("li")].map(node => {
        const r = node.getBoundingClientRect(), x = r.left + 2, y = r.bottom - 2;
        return { visible: node.contains(document.elementFromPoint(x, y)), rect: r.toJSON() };
      });
      return { right: right.toJSON(), points };
    });
    for (const point of layout.points) {
      assert(inside(point.rect, layout.right) && point.visible, `Result text covered ${JSON.stringify(point)}`);
    }
    const snapshot = await page.locator(".rc-details").ariaSnapshot();
    assert.match(snapshot, /listitem: 5回吸った/);
    assert.match(snapshot, /今回の仕上がり/);
    assert.match(snapshot, /meter.*甘い印象/);
    await page.locator('[data-test="step-next"]').click();
    await page.waitForFunction(() => window.layoutResultDone);
  }, { viewport });

  await check("status-selected-explanation", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const state = core.newGame(); state.flavors.push("lime");
      const status = await import("./js/daily/status.js"); void status.openStatus();
    });
    const automatic = await page.evaluate(async () => (await import("./js/core/growth-mode.js")).levelGrowth());
    if (automatic) {
      const chart = page.locator('[data-test="level-chart"]');
      await chart.waitFor();
      assert.match(await chart.getAttribute("aria-label"), /レベル 1 → 1.*レベルで覚えた技 0 → 0.*交流で覚えた技 0 → 0/);
      assert.doesNotMatch(await page.locator(".st-me").innerText(), /才能|感覚|理論|火種/);
      await assertFits(page, '[data-test="level-chart"]');
      assert.match(await page.locator(".st-me .st-note").textContent(), /育成/);
    }
    const rows = automatic ? [] : [["technique", "技術"], ["sense", "センス"], ["guts", "根性"], ["charm", "魅力"], ["insight", "洞察"]];
    for (const [key, label] of rows) {
      await page.locator(`[data-test="st-${key}"]`).click();
      const layout = await page.locator(".st-note").evaluate(note => ({
        rect: note.getBoundingClientRect().toJSON(), body: note.closest(".modal-body").getBoundingClientRect().toJSON(),
        selected: note.textContent, visible: note.contains(document.elementFromPoint(note.getBoundingClientRect().left + 5, note.getBoundingClientRect().top + 5)),
      }));
      assert(layout.selected.startsWith(`【${label}】`) && layout.selected.length > label.length + 2,
        `${key}: wrong selected explanation ${layout.selected}`);
      assert(inside(layout.rect, layout.body) && layout.visible, `Selected explanation clipped ${JSON.stringify(layout)}`);
    }
    await page.locator('.st-tab[data-tab="items"]').click();
    const itemNotes = await page.locator(".st-items .st-note").evaluateAll(notes => notes.map(note => getComputedStyle(note).position));
    // レシピ帳の「名前をタップすると…」の注記は消した（2026-12-19 TRIM05）。フレーバーの注記で流れの中に置かれることを見る
    assert(itemNotes.length >= 1, "Missing the flavor note");
    assert(itemNotes.every(position => position === "static"), "Other status-tab notes must remain in normal flow");
    await page.locator('[data-test="recipe-lime_second_puff"]').click();
    assert.equal(await page.locator(".recipe-detail .st-note").evaluate(note => getComputedStyle(note).position), "static",
      "The recipe detail note must remain in normal flow");
    await page.locator('[data-test="recipe-back"]').click();
    await assertFits(page, '[data-test="status-close"]');
    await page.locator('[data-test="status-close"]').click();
    assert.equal(await page.locator(".status-modal").count(), 0);
  }, { viewport });
});
