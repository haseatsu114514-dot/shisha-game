// #2190 P02/P11/P21: horizontal desktop observations, using current UI/data.
import assert from "node:assert/strict";
import { suite, assertFits } from "./support.mjs";

const viewport = { width: 1180, height: 740 };
const inside = (inner, outer) => inner.left >= outer.left - 1 && inner.right <= outer.right + 1
  && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;

await suite("craft-layout-2190", async check => {
  await check("mix-recipe-and-classic-scrollbar", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      const session = await import("./js/craft/session.js");
      const steps = await import("./js/craft/steps.js");
      window.layoutSession = session;
      window.layoutSteps = steps;
    });
    for (const mode of ["tutorial", "rehearsal"]) {
      // The observed first mix is lemon + mint. The rehearsal uses a recipe already in the book
      // (lemon + lime, 二口目のライム; 氷レモネード was dropped on 2026-12-04, HSN07).
      const leaves = mode === "rehearsal" ? ["lemon", "lime"] : ["lemon", "mint"];
      await page.evaluate(async ({ mode, leaves }) => {
        if (mode === "rehearsal") window.__remake.state.recipes.lime_second_puff = { day: 1 }; // 旧セーブの記録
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
        assert.equal(await page.locator(".recipe-line").textContent(), "", "6:6 is too far from the 3:1 recipe");
        for (let n = 0; n < 2; n++) {
          await page.locator('[data-test="mix-minus-lime"]').click();
          await page.locator('[data-test="mix-plus-lemon"]').click();
        }
      }
      const name = await page.locator(".recipe-line").textContent();
      if (mode === "tutorial") assert.equal(name, "");
      else assert.match(name, /二口目のライム/);
      // Reserve the scrollbar width even on hosts using overlay scrollbars.
      await page.locator(".mix-side").evaluate(node => { node.style.scrollbarGutter = "stable"; });
      const layout = await page.locator(".mix-side").evaluate(side => {
        const recipe = side.querySelector(".recipe-line");
        const s = side.getBoundingClientRect(), r = recipe.getBoundingClientRect();
        return { side: s.toJSON(), recipe: r.toJSON(), scrollWidth: side.scrollWidth, clientWidth: side.clientWidth, scrollTop: side.scrollTop };
      });
      assert.equal(layout.scrollTop, 0);
      assert(layout.scrollWidth <= layout.clientWidth + 1, `${mode}: sideways overflow ${JSON.stringify(layout)}`);
      if (mode === "rehearsal") assert(inside(layout.recipe, layout.side), `${mode}: detected recipe hidden ${JSON.stringify(layout)}`);
      // Longer explanation remains reachable; fixing the recipe must not disable its scroll.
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
      if (mode === "tutorial") assert.deepEqual(await page.evaluate(() => window.__remake.state.recipes), {});
    }
  }, { viewport });

  // HSN10（2026-12-04 オーナー「大会でも近い比率で作ったら開放入れたい」）: 大会で割合の目安に近い配合を作ったら、その一台が
  // レシピ帳に載る（家シーシャと同じ ±10ポイントの幅）。練習（UXC04）・遠い割合・味覚不調の間は載らない。
  await check("tournament-ratio-discovery", async page => {
    const make = (setup) => page.evaluate(async ({ mode, grams, chapter, distant, fixture }) => {
      const core = await import("./js/core/state.js"), { DB } = await import("./js/core/data.js");
      const session = await import("./js/craft/session.js"), steps = await import("./js/craft/steps.js");
      const s = core.newGame(); Object.assign(s, { day: 6, chapter });
      if (distant) s.flags._ch2_taste_distant = true;
      // 第2章の課題（ストロベリー4g以上）に合う組み合わせのレシピは今は無いので、味覚不調の確認だけ fixture を足す
      window.realRecipes ||= DB.recipes;
      DB.recipes = fixture ? [...window.realRecipes, { id: "test_berry_lemon", name: "検査用の一台", flavors: ["strawberry", "lemon"], ratio: { strawberry: 1, lemon: 1 } }] : window.realRecipes;
      s.flavorStock = Object.fromEntries(Object.keys(grams).map((id) => [id, 50]));
      s.flavors = Object.keys(grams);
      session.craftTest.auto = null;
      const cs = session.newSession(mode);
      cs.orderFlavorIds = Object.keys(grams);
      session.openBench(cs);
      await session.waitBenchReady(cs);
      window.discoveryMix = steps.stepMix(cs);
    }, setup).then(async () => {
      if (setup.chapter === 2) assert.equal(await page.locator(".reg-line").getAttribute("data-flavor"), "ストロベリー");
      for (const [id, g] of Object.entries(setup.grams)) for (let n = 0; n < g; n++) await page.locator(`[data-test="mix-plus-${id}"]`).click();
      await page.locator('[data-test="mix-ok"]').click();
      return page.evaluate(async () => { await window.discoveryMix; return structuredClone(window.__remake.state.recipes); });
    });
    // 第4章の大会（自由課題）: ピーチ9・ミント3は「白桃ソルベ」（ピーチ3：ミント1）どおり
    assert.deepEqual(await make({ mode: "tournament", chapter: 4, grams: { peach: 9, mint: 3 } }),
      { peach_sorbet: { day: 6, tournament: true } });
    await page.locator(".toast").filter({ hasText: "レシピ帳に書き加えた「白桃ソルベ」" }).first().waitFor({ state: "attached" });
    assert.deepEqual(await make({ mode: "tournament", chapter: 4, grams: { peach: 8, mint: 4 } }),
      { peach_sorbet: { day: 6, tournament: true } }, "1g off is still close enough");
    assert.deepEqual(await make({ mode: "tournament", chapter: 4, grams: { peach: 6, mint: 6 } }), {}, "a distant ratio is not a find");
    assert.deepEqual(await make({ mode: "rehearsal", chapter: 4, grams: { peach: 9, mint: 3 } }), {}, "store practice stays UXC04");
    assert.deepEqual(await make({ mode: "tournament", chapter: 2, distant: true, fixture: true, grams: { afsahr_strawberry: 6, lemon: 6 } }), {},
      "no find while the taste is distant");
    assert.deepEqual(await make({ mode: "tournament", chapter: 2, fixture: true, grams: { afsahr_strawberry: 6, lemon: 6 } }),
      { test_berry_lemon: { day: 6, tournament: true } });
    // レシピ帳: 大会で見つけた一台は、まだ話を聞いていないので「PEPPERMINT仕込み」のメモを出さない（交流の時系列）
    await page.evaluate(async () => {
      const { DB } = await import("./js/core/data.js"); DB.recipes = window.realRecipes;
      const core = await import("./js/core/state.js"), s = core.newGame();
      s.recipes = { peach_sorbet: { day: 6, tournament: true } };
      void (await import("./js/daily/status.js")).openStatus();
    });
    await page.locator('.st-tab[data-tab="items"]').click();
    await page.locator('[data-test="recipe-peach_sorbet"]').click();
    const detail = await page.locator('[data-test="recipe-detail"]').innerText();
    assert.match(detail, /大会で作った配合が、そのまま一台になった。/);
    assert.match(detail, /割合の目安：ピーチ 3：ミント 1/);
    assert.doesNotMatch(detail, /PEPPERMINT/);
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
        title: "提供", summary: ["お客さんへシーシャを提供した。しばらく吸ってもらおう"],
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
      const state = core.newGame(); state.recipes.lime_second_puff = { day: 1 };
      const status = await import("./js/daily/status.js"); void status.openStatus();
    });
    // 心得の盤（通常プレイの既定・SBD97）のステータスは才能・感覚・理論の3行、旧しくみ（?growth=0）は5能力の行
    const board = await page.evaluate(async () => (await import("./js/core/growth-mode.js")).growthEnabled());
    const rows = board ? [["board-body", "才能"], ["board-sense", "感覚"], ["board-wisdom", "理論"]]
      : [["technique", "技術"], ["sense", "センス"], ["guts", "根性"], ["charm", "魅力"], ["insight", "洞察"]];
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
