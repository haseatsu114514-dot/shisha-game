// #533: 見比べて確定・針穴の残留・目印と光の分離を本番の工程で操作する。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceStageSuite, assertFits, storageSnapshot, baseURL } from "./support.mjs";
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const capture = async (page, name) => { if (shots) await savePortrait(page, { path: `${shots}/${name}.png` }); };
const click = (page, selector, touch) => touch ? page.locator(selector).tap() : page.locator(selector).click();
async function demoKeyboardLoop(page) {
  await page.waitForFunction(() => document.activeElement?.classList.contains("bench-demo-skip"));
  await page.keyboard.press("Shift+Tab");
  assert.equal(await page.locator(".bench-demo-finish").evaluate(n => n === document.activeElement), true);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(".bench-demo-skip").evaluate(n => n === document.activeElement), true);
  // Include native video controls when present, the text disclosure, and both close buttons.
  for (const key of ["Tab", "Shift+Tab"]) for (let i = 0; i < 16; i++) {
    await page.keyboard.press(key);
    const focus = await page.locator(".bench-demo-sheet").evaluate(n => {
      const a = document.activeElement;
      return { inside: n.contains(a), at: a ? `${a.tagName}.${a.className}${a.closest?.(".bench") ? " (bench)" : ""}` : "none" };
    });
    assert.equal(focus.inside, true, `${key} #${i}: focus left the demo sheet to ${focus.at}`);
  }
}
// #3815: 穴あけのお手本は廃止。シート自体の検査は、残っている吸い出しのお手本（比較プレビューのリニューアル版の「?」）で行う。
async function setupPullDemo(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame(); core.config.craftVersion = "renewal";
    window.F = { core, session: await import("./js/craft/session.js"), demo: await import("./js/craft/demo.js") };
    F.cs = F.session.newSession("tournament");
    if (F.cs.craftVersion !== "sakurai") throw new Error("第1章大会は共通の作業台を使う");
    Object.assign(F.cs, { preview: true, craftVersion: "renewal" });
    await F.session.openBench(F.cs).ready;
    // 本番の吸い出しと同じく、工程の素材がそろってから札を出す（読み込み中の作業台は押せない）。
    await F.session.waitBenchReady(F.cs, "pull");
    F.session.stepPanel("pull", "吸い出し", "針を止めて吸い、温度を合わせる");
    F.pullCues = F.demo.STEP_DEMOS.pull.cues.map(c => c.text);
  });
  assert.equal(await page.locator(".bench").getAttribute("data-craft-version"), "renewal");
  await page.waitForFunction(() => { const bench = document.querySelector(".bench"); return !bench.inert && !bench.hasAttribute("aria-busy"); });
}
async function setup(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame();
    window.F = { core, session: await import("./js/craft/session.js"), steps: await import("./js/craft/steps.js"),
      holes: await import("./js/craft/holes.js"), common: await import("./js/craft/common.js") };
    F.cs = F.session.newSession("tutorial"); F.cs.mix = { double_apple: 10, mint: 2 };
    await F.session.openBench(F.cs).ready;
  });
}
await sourceStageSuite("craft-materials", async check => {
  for (const [device, touch, options] of [["pc", false, {}], ["touch", true,
    { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }]]) {
    await check(`${device}-foil-free-lid-shows-vent-guidance`, async page => {
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), session = await import("./js/craft/session.js");
        const { runHoles } = await import("./js/craft/holes.js");
        core.newGame();
        const cs = session.newSession("tournament");
        cs.equip.hms = "lotos_hagal";
        session.openBench(cs, { steps: [["holes", "穴あけ"]] });
        window.ventResult = runHoles(cs).then(() => ({ vent: cs.vent, skipped: cs.holes.skipped }));
      });
      const lid = page.locator('[data-test="vent-preview"]');
      const worker = page.locator('[data-test="worker-window"]');
      assert.equal(await lid.getAttribute("data-vent"), "open");
      assert.match(await page.locator('[data-test="craft-feedback"]').getAttribute("data-raw"), /蓋の通気/);
      assert.equal(await worker.locator(".bench-worker-caption").textContent(), "蓋の通気を選ぶ");
      assert.equal(await worker.getAttribute("data-step"), "vent");
      assert.notEqual(await worker.getAttribute("data-scene"), "holes");
      assert.equal(await page.locator(".bench-guide .bench-demo-link").count(), 0);
      const close = page.locator('[data-test="opt-closed"]');
      await close.focus();
      assert.equal(await lid.getAttribute("data-vent"), "closed");
      assert.match(await lid.getAttribute("aria-label"), /熱がこもる/);
      await click(page, '[data-test="opt-closed"]', touch);
      assert.deepEqual(await page.evaluate(() => window.ventResult), { vent: "closed", skipped: true });
    }, { ...options, reducedMotion: "reduce" });

    await check(`${device}-chapter-five-exact-12g`, async page => {
      for (const bowl of ["silicone_bowl", "hagal_80beat", "suyaki_hagal"]) {
        await page.evaluate(async bowl => {
          const core = await import("./js/core/state.js"), session = await import("./js/craft/session.js");
          const steps = await import("./js/craft/steps.js"), ui = await import("./js/core/ui.js");
          const s = core.newGame(); s.chapter = 5;
          s.owned.push("hagal_80beat", "suyaki_hagal");
          s.equip.bowl = bowl;
          ui.clearScreen(); session.craftTest.auto = null;
          window.F = { core, steps, session, cs: session.newSession("tournament") };
          F.cs.orderFlavorIds = ["double_apple"];
          session.openBench(F.cs, { steps: [["setup", "機材"], ["mix", "配合"]] });
          F.beforeStock = JSON.stringify(s.flavorStock);
          F.running = (async () => { await steps.stepSetup(F.cs); await steps.stepMix(F.cs); })();
        }, bowl);
        assert.equal(await page.locator(`[data-test="opt-${bowl}"]`).count(), 0);
        const plus = '[data-test="mix-plus-double_apple"]', minus = '[data-test="mix-minus-double_apple"]';
        const ok = page.locator('[data-test="mix-ok"]');
        await ok.waitFor();
        assert.equal(await page.locator('.flavor-row').count(), 1, "Only the supplied double apple is offered");
        for (let i = 0; i < 11; i++) await click(page, plus, touch);
        assert(await ok.isDisabled(), "11g is short");
        await click(page, plus, touch);
        assert(!(await ok.isDisabled()), "12g is valid");
        assert.match(await page.locator('.reg-line').innerText(), /^✓/);
        const cap = await page.evaluate(async () => (await import("./js/core/data.js")).DB.equipById[F.cs.equip.bowl].capacity);
        if (cap > 12) {
          for (let grams = 13; grams <= cap; grams++) {
            await click(page, plus, touch);
            assert(await ok.isDisabled(), `${grams}g must not commit`);
            assert.match(await page.locator('.reg-line').innerText(), /^✗/);
          }
          for (let grams = cap; grams > 12; grams--) await click(page, minus, touch);
        }
        assert(!(await ok.isDisabled()), "Returning to 12g restores confirmation");
        await click(page, '[data-test="mix-ok"]', touch);
        const result = await page.evaluate(async () => {
          await F.running;
          return { mix: F.cs.mix, regOk: F.cs.mixInfo.regOk, stock: JSON.stringify(F.core.state.flavorStock), beforeStock: F.beforeStock };
        });
        assert.deepEqual(result.mix, { double_apple: 12 }); assert.equal(result.regOk, true);
        assert.equal(result.stock, result.beforeStock, "The supplied match leaf does not consume private stock");
      }
    }, { ...options, reducedMotion: "reduce" });
    // 配合の種類や組み合わせだけでは点を下げず、確定前に黄金比の答えを見せない。
    const mixSetup = async (page, ids, golden = false) => {
      await page.evaluate(async ({ ids, golden }) => {
        const core = await import("./js/core/state.js"), session = await import("./js/craft/session.js");
        const steps = await import("./js/craft/steps.js"), ui = await import("./js/core/ui.js");
        const { DB } = await import("./js/core/data.js");
        core.newGame();
        if (golden) {
          // テスト内だけ「石段の白猫」に黄金比を設定。同じ材料の架空レシピを重ねない。
          const ratio = { mint: 1, vanilla: 1 };
          DB.recipes = DB.recipes.map(r => r.id === "mix_049" ? { ...r, ratio, golden: ratio } : r);
        }
        const cs = session.newSession("drill");
        cs.equip.bowl = "suyaki_tsumugi"; cs.orderFlavorIds = ids;
        await session.openBench(cs).ready;
        ui.layers.toasts.replaceChildren();
        window.MIX?.observer?.disconnect();
        const seen = [];
        const observer = new MutationObserver(records => {
          for (const r of records) for (const n of r.addedNodes) if (n.matches?.(".toast")) seen.push(n.textContent);
        });
        observer.observe(ui.layers.toasts, { childList: true });
        window.MIX = { core, cs, seen, observer, run: steps.stepMix(cs).then(() => "done", e => e.name) };
      }, { ids, golden });
      await page.locator(`[data-test="mix-plus-${ids[0]}"]`).waitFor();
    };
    const changeGrams = async (page, id, grams) => {
      for (let i = 0; i < Math.abs(grams); i++) await click(page, `[data-test="mix-${grams > 0 ? "plus" : "minus"}-${id}"]`, touch);
    };
    const notices = page => page.evaluate(() => MIX.seen);
    await check(`${device}-mix-family-confirmation`, async page => {
      for (const [mix, golden] of [
        [{ mint: 6, vanilla: 6 }, false],
        [{ cool_mint: 6, vanilla: 6 }, false],
        [{ mint: 2, cool_mint: 2, nightside_blast_mint: 2, vanilla: 6, coconut: 6 }, false],
        [{ double_apple: 6, coconut: 6 }, false],
        [{ vanilla: 6, coconut: 6 }, false],
        [{ nightside_blast_mint: 6, coconut: 6 }, false],
        [{ blueberry: 6, pineapple: 6 }, false],
        [{ pineapple: 6, double_apple: 6 }, false],
        [{ cool_mint: 6, vanilla: 6 }, true],
      ]) {
        await mixSetup(page, Object.keys(mix), golden);
        for (const [id, g] of Object.entries(mix)) await changeGrams(page, id, g);
        assert.deepEqual(await notices(page), [], "Changing grams must not reveal a golden ratio");
        assert.equal(await page.evaluate(() => MIX.cs.mixInfo), null);
        await click(page, '[data-test="mix-ok"]', touch);
        assert.equal(await page.evaluate(() => MIX.run), "done");
        const info = await page.evaluate(() => MIX.cs.mixInfo);
        assert.equal(info.score, 90);
        assert(!("ngReasons" in info));
        if (golden) {
          assert.equal(info.golden, "hit");
          assert.equal((await notices(page)).length, 1);
          assert(await page.locator("#toasts .toast").filter({ hasText: "黄金比！" }).isVisible());
        } else {
          assert.deepEqual(await notices(page), [], "No warnings for the choice of flavors");
        }
      }
    }, { ...options, reducedMotion: "reduce" });
    await check(`${device}-mix-withdraw-and-cancel`, async page => {
      await mixSetup(page, ["cool_mint", "vanilla", "lemon"]);
      await changeGrams(page, "cool_mint", 6); await changeGrams(page, "vanilla", 6);
      await changeGrams(page, "vanilla", -6); await changeGrams(page, "lemon", 6);
      assert.deepEqual(await notices(page), []);
      await click(page, '[data-test="mix-ok"]', touch);
      assert.equal(await page.evaluate(() => MIX.run), "done");
      assert.deepEqual(await page.evaluate(() => MIX.cs.mix), { cool_mint: 6, lemon: 6 }, "Only the final choice is confirmed");
      assert.deepEqual(await notices(page), []);

      await mixSetup(page, ["cool_mint", "vanilla"]);
      await changeGrams(page, "cool_mint", 6); await changeGrams(page, "vanilla", 6);
      const before = await storageSnapshot(page);
      await page.evaluate(() => { MIX.core.newGame(); MIX.afterLoad = JSON.stringify(MIX.core.state); });
      // Load/new game invalidates this pending step; a late confirmation cannot report its old mix.
      await click(page, '[data-test="mix-ok"]', touch);
      assert.equal(await page.evaluate(() => MIX.run), "AbortError");
      assert.deepEqual(await notices(page), []);
      assert.equal(await page.evaluate(() => JSON.stringify(MIX.core.state)), await page.evaluate(() => MIX.afterLoad));
      assert.deepEqual(await storageSnapshot(page), before);
      assert.equal(await page.evaluate(() => MIX.cs.mixInfo), null);
    }, { ...options, reducedMotion: "reduce" });
    await check(`${device}-packing`, async page => {
      await setup(page);
      // 心得の盤（通常プレイの既定・SBD97）ではデンスパックはスキル K18 で覚える。3種類の詰め方を比べるため覚えた状態にする
      // （覚える前に押せないことは growth_levelup.mjs の dense-pack-new-and-legacy が確かめる）
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js");
        if (g.growthEnabled() && !g.ensureGrowth().nodes.includes("K18")) g.ensureGrowth().nodes.push("K18");
      });
      for (const bowl of ["silicone_bowl", "hagal_80beat", "suyaki_tsumugi"]) {
        const before = await page.evaluate(bowl => {
          F.cs.equip.bowl = bowl; F.cs.pack = null;
          F.before = JSON.stringify(F.core.state); F.mix = JSON.stringify(F.cs.mix);
          F.running = F.steps.stepPack(F.cs);
          return { state: F.before, mix: F.mix };
        }, bowl);
        await page.locator('[data-test="pack-confirm"]').waitFor();
        const variants = [];
        for (const pack of ["normal", "fluffy", "firm"]) {
          await click(page, `[data-test="opt-${pack}"]`, touch);
          assert.equal(await page.locator(`[data-test="opt-${pack}"]`).getAttribute("aria-pressed"), "true");
          assert.equal(await page.locator('[data-test="pack-vessel"]').getAttribute("data-pack"), pack);
          assert.equal(await page.evaluate(() => F.cs.pack), null, "Comparing committed the choice");
          variants.push(await page.locator(".pack-vessel-art").evaluate(n => [...n.children].map(c => c.style.backgroundImage).join(" ")));
          await assertFits(page, ".pack-aroma, .pack-vessel-art, .pack-caption, .pack-choice, .pack-footer");
          if (bowl === "silicone_bowl" || pack === "normal") await capture(page, `${device}-pack-${bowl}-${pack}`);
        }
        assert.equal(new Set(variants).size, 3, "Leaf surfaces did not change");
        // Native keyboard confirmation also works; touch uses real pointer input.
        if (touch) await click(page, '[data-test="pack-confirm"]', true);
        else { await page.locator('[data-test="pack-confirm"]').focus(); await page.keyboard.press("Enter"); }
        await page.evaluate(() => F.running);
        assert.equal(await page.locator(".pack-choice:disabled").count(), 3, "Confirmed packing can still be changed on screen");
        const after = await page.evaluate(() => ({ pack: F.cs.pack, state: JSON.stringify(F.core.state), mix: JSON.stringify(F.cs.mix) }));
        assert.equal(after.pack, "firm"); assert.equal(after.state, before.state); assert.equal(after.mix, before.mix);
      }
    }, options);
    await check(`${device}-foil`, async page => {
      await setup(page);
      await page.evaluate(() => {
        F.clock = 1000;
        Object.defineProperty(performance, "now", { configurable: true, value: () => F.clock });
        const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = callback => raf(() => callback(F.clock));
        F.running = F.holes.runHoles(F.cs);
      });
      await click(page, '.bench-guide[open] [data-test="bench-guide-close"]', touch);
      await page.locator('[data-test="hole-template-outer12-middle12"]').waitFor();
      assert.equal(await page.locator(".bench-demo-sheet").count(), 0, "穴あけのお手本は廃止（#3815）");
      // 札は吸いの軽い順。大きな字は「軽くする・普通・重くする」、小さな字で穴の数（2026-12-09 オーナー指摘）。
      const initialTemplates = [
        // 保存済みのIDは維持し、現在の中心入り36穴は外周18＋中周12＋内周6。
        { id: "outer12-middle16-inner8", feel: "軽くする", label: "中心入り36穴", counts: { outer: 18, middle: 12, inner: 6 } },
        { id: "outer12-middle12", feel: "普通", label: "外周12穴＋中周12穴", counts: { outer: 12, middle: 12, inner: 0 } },
        { id: "outer12", feel: "重くする", label: "外周12穴", counts: { outer: 12, middle: 0, inner: 0 } },
      ];
      assert.equal(await page.locator('.ht-option').count(), 3);
      assert.deepEqual(await page.locator('.ht-option').evaluateAll(nodes => nodes.map(node => node.dataset.test)),
        initialTemplates.map(template => `hole-template-${template.id}`));
      assert.deepEqual(await page.locator('.ht-option .btn-label').allTextContents(), initialTemplates.map(template => template.feel));
      assert.deepEqual(await page.locator('.ht-option .ht-option-holes').allTextContents(), initialTemplates.map(template => template.label));
      for (const template of initialTemplates) {
        await click(page, `[data-test="hole-template-${template.id}"]`, touch);
        assert.equal(await page.locator(".ht-preview .foil-hole").count(), 0, `${template.id}: the preview has no punched holes`);
        const counts = await page.locator(".ht-preview .foil-marker").evaluateAll(nodes => nodes.reduce((counts, node) => {
          counts[node.dataset.ring]++;
          return counts;
        }, { outer: 0, middle: 0, inner: 0 }));
        assert.deepEqual(counts, template.counts, `${template.id}: the preview preserves every ring's planned holes`);
      }
      await click(page, '[data-test="hole-template-outer12-middle12"]', touch);
      assert.equal(await page.locator(".ht-preview .foil-hole").count(), 0, "Template already has punched holes");
      assert.equal(await page.locator(".ht-preview .foil-marker").count(), 24);
      assert.match(await page.locator(".ht-preview .foil-surface").evaluate(n => n.style.backgroundImage), /foil_interactive_top/);
      const center = await page.locator('.ht-preview').evaluate(n => {
        const disc=n.getBoundingClientRect(), plane=n.querySelector('.foil-target-plane').getBoundingClientRect();
        return ((plane.top+plane.bottom)/2-disc.top)/disc.height;
      });
      assert(Math.abs(center-.47)<.001, 'Foil targets must sit above the lower crimped rim');
      await capture(page, `${device}-foil-template`);
      await click(page, '[data-test="hole-start"]', touch);
      await page.locator(".countdown").waitFor(); await page.locator(".countdown").waitFor({ state: "detached" });
      await assertFits(page, ".foil, .hr-side, .hr-punch, .hr-row");
      // #2937: 凡例・集計・採点の説明は「?」へ。基本画面には置かない。
      assert.equal(await page.locator(".foil-legend, .hr-score, .hr-combo, .hr-role").count(), 0, "Foil base screen must stay uncluttered");
      const guideItems = page.locator('.bench-guide-extra[data-test="hole-guide"] li');
      assert.deepEqual(await guideItems.evaluateAll(items => items.map(item => item.querySelector("b")?.textContent)),
        ["狙う", "押し加減", "次へ", "吸い感", "採点", "外周", "中周"]);
      // リング開始時も一刺しの後も、目印の手前から中央まで通常400ms。3連続ごとに同じリングで加速する。
      const slow = await page.evaluate(() => F.common.skill.slow(F.cs) * 1.3);
      const centerMs = combo => 400 * slow / (1 + Math.min(4, Math.floor(combo / 3)) * 0.04);
      const advance = ms => page.evaluate(async ms => {
        F.clock += ms;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      }, ms);
      const position = selector => page.locator(selector).evaluate(n => [n.style.left, n.style.top]);
      const holdStill = async ms => {
        const needle = '[data-test="hole-needle"]';
        const start = await position(needle);
        await advance(ms);
        assert.deepEqual(await position(needle), start, "押している間は針がその位置で止まる");
      };
      const pressHold = async (selector, ms, key = false) => {
        if (touch) {
          await page.locator(selector).dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
          await holdStill(ms);
          await page.locator(selector).dispatchEvent("pointerup", { pointerType: "touch", isPrimary: true });
        } else if (key) {
          await page.keyboard.down("Space"); await holdStill(ms); await page.keyboard.up("Space");
        } else {
          const box = await page.locator(selector).boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down(); await holdStill(ms); await page.mouse.up();
        }
      };
      const pressAtMarker = async (target, keyboard, combo, hold = 180) => {
        await advance(centerMs(combo));
        assert.equal(await page.locator(".foil-markers .foil-marker.next").count(), 1);
        const gap = await page.evaluate(() => {
          const a = document.querySelector(".foil-markers .next").getBoundingClientRect(), b = document.querySelector("[data-test=foil] .foil-cursor").getBoundingClientRect();
          return Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2);
        });
        assert(gap < 1, `Next marker disagrees with the scoring target: ${gap}px`);
        await pressHold(target, hold, keyboard);
      };
      for (let k = 0; k < 12; k++) await pressAtMarker('[data-test="hole-punch"]', true, k);
      assert.equal(await page.locator(".foil-holes .foil-hole.perfect").count(), 12);
      assert.equal(await page.locator(".foil-holes .foil-hole.small").count(), 12, "A moderate press must leave the standard small hole");
      assert.equal(await page.locator('[data-test="hole-feedback"] .stamp').innerText(), "CLEAN", "A ring of aligned small holes has its own completion verdict");
      assert(await page.locator('[data-test="hole-punch"]').isDisabled());
      assert(await page.locator('[data-test="foil"] .foil-cursor').isHidden());
      const locations = await page.locator(".foil-holes .foil-hole").evaluateAll(ns => ns.map(n => [n.style.left, n.style.top]));
      await capture(page, `${device}-foil-outer-complete`);
      // #3795: 本編の桜井版は、リングが埋まってから自分で次へ進む。
      assert.equal(await page.locator(".bench").getAttribute("data-craft-version"), "sakurai");
      assert.equal(await page.locator('[data-test="hole-next"], [data-test="hole-done"]').count(), 2);
      await click(page, '[data-test="hole-next"]', touch);
      await page.waitForFunction(() => !document.querySelector('[data-test="hole-punch"]').disabled);
      assert.deepEqual(await page.locator(".foil-holes .foil-hole").evaluateAll(ns => ns.map(n => [n.style.left, n.style.top])), locations);
      // 中周は初速に戻る。最初の目印を見送り、端で休む間も同じ目印のまま。次の通過で刺し直す。
      const first = await position(".foil-markers .next");
      await advance(900 * slow);
      assert.equal(await page.locator('[data-test="hole-needle"].resting').count(), 1);
      assert.deepEqual(await position(".foil-markers .next"), first);
      assert.equal(await page.locator(".foil-holes .foil-hole").count(), 12);
      assert.equal(await page.locator(".worker-punch-dots ellipse").count(), 12);
      assert(await page.locator('[data-test="hole-done"]').isDisabled());
      await advance(100 * slow);
      for (let k = 0; k < 11; k++) await pressAtMarker('[data-test="foil"]', false, k);
      assert.deepEqual(await position(".foil-holes .foil-hole:nth-child(13)"), first, "見送った目印の位置に中周の最初の穴が開く");
      await capture(page, `${device}-foil-punches`);
      assert.equal(await page.locator(".foil-holes .foil-hole").count(), 23);
      assert.equal(await page.locator(".worker-punch-dots ellipse").count(), 23, "Hand illustration lost the real holes");
      assert.equal(await page.locator(".foil-markers .next").count(), 1);
      assert(await page.locator('[data-test="hole-done"]').isDisabled());
      // 最後だけ少し大きく開け、外周の CLEAN と通常の DONE をどちらも確認する。
      await pressAtMarker('[data-test="foil"]', false, 11, 270 * slow);
      assert.equal(await page.locator(".foil-holes .foil-hole").count(), 24);
      assert.equal(await page.locator(".foil-holes .foil-hole.perfect").count(), 24);
      assert.equal(await page.locator(".foil-holes .foil-hole.small").count(), 23);
      assert.equal(await page.locator(".foil-holes .foil-hole.wide").count(), 1);
      assert.equal(await page.locator(".worker-punch-dots ellipse").count(), 24);
      assert.equal(await page.locator('[data-test="hole-feedback"] .stamp').innerText(), "DONE");
      assert.equal(await page.locator(".foil-markers .next").count(), 0);
      assert(await page.locator('[data-test="hole-done"]').isEnabled());
      // 完成した時点で時間の帯は止まる。結果へ進むのも桜井版の完了ボタン。
      const bars = await page.evaluate(async () => {
        const before = document.querySelector('.hr-time-bar b').style.width;
        F.clock += 60000;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return [before, document.querySelector('.hr-time-bar b')?.style.width ?? before];
      });
      assert.equal(bars[1], bars[0]);
      await click(page, '[data-test="hole-done"]', touch);
      await page.waitForFunction(() => F.cs.holes !== null);
      // 桜井版は穴あけ操作を片付けてから結果を見せる。見送った目印も刺せば未入力に数えない。
      await page.locator(".result-card.show").waitFor();
      assert.equal(await page.locator('[data-test="foil"]').count(), 0);
      // 選んだ24穴は外周・中周の2リング。選ばなかった中心入り36穴の内周は混ざらない。
      const result = await page.evaluate(() => ({ template: F.cs.holes.templateId, outer: F.cs.holes.outer, middle: F.cs.holes.middle, inner: F.cs.holes.inner, miss: F.cs.holes.judges.miss }));
      assert.deepEqual(result, { template: "outer12-middle12", outer: 12, middle: 12, inner: 0, miss: 0 });
      await click(page, '[data-test="step-next"]', touch);
      await page.evaluate(()=>F.running);
    }, options);
    await check(`${device}-preview-isolated`, async page => {
      await page.evaluate(() => { localStorage.setItem("craft-preview-sentinel", "keep"); sessionStorage.setItem("craft-preview-sentinel", "keep"); });
      const before = await storageSnapshot(page);
      await page.goto(new URL("craft-preview.html", baseURL).href);
      await page.locator('[data-test="pack-confirm"]').waitFor();
      await click(page, '[data-test="opt-fluffy"]', touch);
      await click(page, '[data-test="pack-confirm"]', touch);
      // 練習の穴あけは、操作の前に説明を一度読む（pack16 C-系・explainTutorialStep）。読んでから穴あけが始まる。
      const holesReady = async () => {
        const close = page.locator('.bench-guide[open] [data-test="bench-guide-close"]');
        const start = page.locator('[data-test="hole-start"]');
        await close.or(start).first().waitFor();
        if (await close.isVisible()) await click(page, '.bench-guide[open] [data-test="bench-guide-close"]', touch);
        await start.waitFor();
      };
      await holesReady();
      assert.equal(await page.locator(".bench-demo-sheet").count(), 0, "穴あけのお手本は廃止（#3815）");
      await page.locator('[data-preview-step="holes"]').click();
      await holesReady();
      assert.equal(await page.locator(".bench-demo-sheet").count(), 0);
      assert.equal(await page.locator(".foil-cursor").count(), 0);
      await page.locator('[data-preview-step="pack"]').click();
      await page.locator('[data-test="pack-confirm"]').waitFor();
      assert.deepEqual(await storageSnapshot(page), before);
      await capture(page, `${device}-preview`);
    }, options);
  }
  await check("demo-reopen-keyboard-background", async page => {
    await page.route("**/media/demo-pull.mp4", route => route.fulfill({ contentType: "video/mp4", body: "invalid video fixture" }));
    await setupPullDemo(page);
    await page.locator(".bench-guide > summary").click();
    await page.locator(".bench-demo-link").click();
    await page.waitForFunction(() => document.activeElement?.classList.contains("bench-demo-skip"));
    await page.keyboard.press("Shift+Tab");
    const escaped = await page.evaluate(() => !document.querySelector(".bench-demo-sheet").contains(document.activeElement));
    const target = await page.evaluate(() => document.activeElement?.getAttribute("data-test"));
    if (escaped && target === "bench-guide-close") {
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => !document.querySelector(".bench-guide").open && !document.querySelector(".bench-panel").inert);
    }
    if (escaped) await page.locator(".bench-demo-skip").click();
    else {
      assert.equal(await page.locator(".bench-demo-finish").evaluate(n => n === document.activeElement), true);
      await page.keyboard.press("Enter");
    }
    await page.locator(".bench-demo-sheet").waitFor({ state: "detached" });
    const state = await page.evaluate(escaped => ({ escaped, guideOpen: document.querySelector(".bench-guide").open,
      panelInert: document.querySelector(".bench-panel").inert }), escaped);
    console.log("demo keyboard restoration", JSON.stringify({ target, ...state }));
    assert.equal(escaped, false, "Shift+Tab must not reach the background guide");
    assert.equal(state.guideOpen, true);
    assert.equal(state.panelInert, true, "The still-open guide keeps the work panel paused");
    await page.locator('[data-test="bench-guide-close"]').click();
    await page.waitForFunction(() => !document.querySelector(".bench-panel").inert);
  });
  // #2447: failure simulation is separate from verifying the packaged video's contents.
  for (const [device, touch, options] of [["pc", false, {}], ["touch", true,
    { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`demo-decode-error-${device}`, async page => {
      // Hold each invalid response until the keyboard checks reach the point where the video fails.
      let videoError = Promise.withResolvers();
      await page.route("**/media/demo-pull.mp4", async route => {
        await videoError.promise;
        await route.fulfill({ contentType: "video/mp4", body: "invalid video fixture" });
      });
      await setupPullDemo(page);
      // 自動では開かない。「?」の中の「お手本を見る」から開く。
      assert.equal(await page.locator(".bench-demo-sheet").count(), 0);
      await click(page, ".bench-guide > summary", touch);
      await click(page, ".bench-guide .bench-demo-link", touch);
      const sheet = page.locator(".bench-demo-sheet");
      const video = sheet.locator("video");
      try {
        await video.waitFor({ state: "visible" });
        await page.keyboard.press("Tab");
        assert.equal(await video.evaluate(node => node === document.activeElement), true);
      } finally {
        videoError.resolve();
      }
      await page.waitForFunction(() => document.querySelector(".bench-demo-stage")?.hidden);
      const summary = sheet.locator(".bench-demo-instructions summary");
      assert.equal(await summary.evaluate(node => node === document.activeElement), true,
        "the text instructions receive focus when the video fails");
      await page.keyboard.press("Tab");
      assert.equal(await sheet.evaluate(node => node.contains(document.activeElement)), true,
        "Tab stays in the demo after focus moves away from the failed video");
      await sheet.locator(".bench-demo-skip").focus();
      await demoKeyboardLoop(page);
      assert.match(await page.locator(".bench-demo-status").innerText(), /動画を再生できません/);
      assert.equal(await page.locator(".bench-demo-instructions").evaluate(n => n.open), true);
      const expected = await page.evaluate(() => F.pullCues);
      assert.deepEqual(await page.locator(".bench-demo-instructions li").allTextContents(), expected);
      const contrasts = await page.locator(".bench-demo-card").evaluate(card => {
        const luma = css => css.match(/[\d.]+/g).slice(0, 3).map(Number).map(n => {
          const c = n / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        }).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
        const bg = luma(getComputedStyle(card).backgroundColor);
        return [...card.querySelectorAll(".bench-demo-status, .bench-demo-instructions summary, .bench-demo-instructions li")].map(n => {
          const fg = luma(getComputedStyle(n).color);
          return { text: n.textContent, ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05) };
        });
      });
      assert.equal(contrasts.length, 2 + await page.evaluate(() => F.pullCues.length));
      assert(contrasts.every(row => row.ratio >= 4.5), JSON.stringify(contrasts));
      await page.locator(".bench-demo-instructions summary").scrollIntoViewIfNeeded();
      await assertFits(page, ".bench-demo-instructions summary");
      await capture(page, `2447-demo-error-${device}`);
      await click(page, ".bench-demo-finish", touch);
      await sheet.waitFor({ state: "detached" });
      assert.equal(await page.locator(".bench").getAttribute("data-demo-paused"), null);
      // 開いた元の「?」へ戻り、作業はその「?」が閉じるまで止まったまま。
      assert.equal(await page.locator(".bench-demo-link").evaluate(n => n === document.activeElement), true);
      assert.equal(await page.locator(".bench-guide").evaluate(n => n.open), true);
      assert.equal(await page.locator(".bench-panel").evaluate(n => n.inert), true);
      // Reopen through the real help entry; skipping remains available after another error.
      // ブラウザの再生ボタンは、動画が壊れると error の数ミリ秒前にフォーカスを失う。読み込み中の一周が終わってから失敗させる。
      videoError = Promise.withResolvers();
      await click(page, ".bench-guide .bench-demo-link", touch);
      await sheet.waitFor();
      try {
        await demoKeyboardLoop(page);
      } finally {
        videoError.resolve();
      }
      await page.waitForFunction(() => document.querySelector(".bench-demo-stage")?.hidden);
      assert.equal(await sheet.evaluate(node => node.contains(document.activeElement)), true,
        "focus stays in the demo when the reopened video fails");
      await click(page, ".bench-demo-skip", touch);
      await sheet.waitFor({ state: "detached" });
      assert.equal(await page.locator(".bench-demo-link").evaluate(n => n === document.activeElement), true);
      await click(page, '[data-test="bench-guide-close"]', touch);
      await page.waitForFunction(() => !document.querySelector(".bench-panel").inert);
    }, options);
    await check(`demo-stall-and-interrupt-${device}`, async page => {
      const pending = [];
      await page.route("**/media/demo-pull.mp4", route => { pending.push(route); });
      await setupPullDemo(page);
      await page.evaluate(async () => {
        F.beforeDemo = JSON.stringify(F.core.state);
        F.beforeDemoInert = [...document.querySelector(".bench").children].map(n => n.inert);
        F.plays = [];
        // Controlled promises/events test autoplay and delayed callbacks without relying on network timing.
        HTMLMediaElement.prototype.play = function () { return new Promise((resolve, reject) => F.plays.push({ resolve, reject })); };
        F.startDemo = () => F.demo.openDemoSheet(document.querySelector(".bench"), "pull");
        F.demoTask = F.startDemo();
      });
      await page.locator(".bench-demo-sheet").waitFor();
      await demoKeyboardLoop(page);
      assert.equal(await page.locator(".bench-demo-instructions li").count(), await page.evaluate(() => F.pullCues.length), "Instructions exist before any media event");
      await page.evaluate(() => F.plays[0].reject(new DOMException("fixture autoplay policy", "NotAllowedError")));
      await page.waitForFunction(() => document.querySelector(".bench-demo-status")?.textContent.includes("自動再生できません"));
      assert.equal(await page.locator(".bench-demo-stage").evaluate(n => n.hidden), false, "Manual video controls stay available");
      for (const type of ["stalled", "waiting"]) {
        await page.evaluate(type => document.querySelector(".bench-demo-stage video").dispatchEvent(new Event(type)), type);
        assert.match(await page.locator(".bench-demo-status").innerText(), /読み込みが止まっています/);
        assert.equal(await page.locator(".bench-demo-instructions").evaluate(n => n.open), true);
      }
      await page.evaluate(() => document.querySelector(".bench-demo-stage video").dispatchEvent(new Event("playing")));
      assert.match(await page.locator(".bench-demo-status").innerText(), /再生中/);
      await page.locator(".bench-demo-finish").scrollIntoViewIfNeeded();
      await assertFits(page, ".bench-demo-finish");
      await capture(page, `2447-demo-steps-${device}`);
      await page.evaluate(() => { F.oldFinish = document.querySelector(".bench-demo-finish"); });
      await click(page, ".bench-demo-finish", touch);
      assert.equal(await page.evaluate(() => F.demoTask), true);
      assert.deepEqual(await page.evaluate(() => [...document.querySelector(".bench").children].map(n => n.inert)),
        await page.evaluate(() => F.beforeDemoInert), "Restore every background element's previous inert state");
      await page.evaluate(() => { F.oldFinish.click(); F.oldFinish.click(); F.demoTask = F.startDemo(); });
      await page.locator(".bench-demo-sheet").waitFor();
      // Replacing the scene (as on LOAD) cancels the old sheet and its late promise safely.
      await page.evaluate(() => document.querySelector(".bench").remove());
      assert.equal(await page.evaluate(() => F.demoTask), false);
      await page.evaluate(() => F.plays[1].reject(new DOMException("late rejection", "NotAllowedError")));
      assert.equal(await page.locator(".bench-demo-sheet").count(), 0);
      assert.equal(await page.evaluate(() => JSON.stringify(F.core.state)), await page.evaluate(() => F.beforeDemo));
      for (const route of pending) await route.abort("aborted").catch(() => {});
    }, options);
  }
  await check("automatic-packing", async page => {
    await setup(page);
    await page.evaluate(async () => { F.session.craftTest.auto = "good"; await F.steps.stepPack(F.cs); F.session.craftTest.auto = null; });
    assert.equal(await page.evaluate(() => F.cs.pack), "normal");
  });
  await check("fixed-stage-packing-rows-3035", async page => {
    await setup(page);
    await page.evaluate(() => { F.running = F.steps.stepPack(F.cs); });
    await page.locator('[data-test="pack-confirm"]').waitFor();
    const layout = await page.evaluate(() => {
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, width: r.width, right: r.right };
      };
      return { wide: document.querySelector("#stage").hasAttribute("data-wide"),
        choice: rect(".pack-choices"), confirm: rect(".pack-confirm"),
        description: rect(".pack-caption p"), pane: rect(".bench-right") };
    });
    // 固定ステージ（2026-11-09 オーナー決定・#3035）: スマホ横持ちでもワイド拡張せず 1280×720 の構図で収まる。
    // 選択肢の説明文はボタン内ではなく、選んだ詰め方の説明としてキャプションに出る（craft-landscape.css）。
    assert(!layout.wide, "phone landscape must use the fixed 1280 stage");
    assert(layout.choice.bottom <= layout.confirm.top + 1, JSON.stringify(layout));
    assert(layout.description.width >= 65, JSON.stringify(layout));
    assert(layout.confirm.right <= layout.pane.right + 1, JSON.stringify(layout));
  }, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  // #2359: 実際の制作処理と素材で3サイズを撮影。縦長はデスクトップ窓で確認し、回転案内は改変しない。
  for (const viewport of [{ width: 1280, height: 720 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
    for (const step of ["pack", "holes", "heat"]) await check(`night-${step}-${viewport.width}x${viewport.height}`, async page => {
      await setup(page);
      await page.evaluate(async step => {
        F.cs.mode = "drill";
        const heat = await import("./js/craft/heat.js");
        F.running = step === "pack" ? F.steps.stepPack(F.cs) : step === "holes" ? F.holes.runHoles(F.cs) : heat.runHeat(F.cs);
      }, step);
      await page.locator(step === "pack" ? '[data-test="pack-confirm"]' : step === "holes" ? '[data-test="hole-start"]' : '.heat[aria-busy="false"]').waitFor();
      if (step === "pack") {
        const paint = await page.locator('[data-test="pack-confirm"]').evaluate(n => {
          const s = getComputedStyle(n); return { background: s.backgroundColor, clip: s.backgroundClip, image: s.borderImageSource, width: s.borderTopWidth };
        });
        // 金の地は画像が読めない時の下地。透明な枠の内側だけに塗り、丸い角の外へ四角く出さない（#2359 最終QA）。
        assert.deepEqual(paint, { background: "rgb(227, 189, 110)", clip: "padding-box", image: paint.image, width: "14px" });
        // 金のボタンの絵: 旧配置は夜紫の金の札、新しい配置（既定）は CSL18 ガラスと革の琥珀の鍵。
        assert.match(paint.image, /craft-night\/button-gold\.webp|craft-glass\/key-amber\.webp/);
        // 作業台の上の通知は日常の紙の札ではなく夜紫の窓で出す（#2359 最終QA）。
        const note = await page.evaluate(async () => {
          const { toast } = await import("./js/core/ui.js");
          toast("ステムが水に届いていない。煙が冷えないぞ", { ms: 60000, kind: "warn" });
          const n = document.querySelector("#toasts .toast.warn:last-child"), s = getComputedStyle(n);
          return { screen: document.body.dataset.screen, image: s.backgroundImage, color: s.color, border: s.borderImageSource };
        });
        assert.equal(note.screen, "bench");
        assert.match(note.image, /craft-night\/window\.webp/);
        assert.equal(note.border, "none");
        assert.equal(note.color, "rgb(255, 163, 172)");
      }
      if (step === "holes") {
        // 選んでいる型の字: 旧配置は白い札に濃い字、新しい配置（既定）は CSL18 の紫に灯るガラスの札に明るい字。
        const craftStage = await page.evaluate(() => document.body.classList.contains("craft-stage"));
        assert.equal(await page.locator('.ht-option[aria-pressed="true"]').evaluate(n => getComputedStyle(n).color), craftStage ? "rgb(246, 241, 250)" : "rgb(46, 29, 69)");
        // 白いボタン（選択中の型・穴あけ開始）も、地の色は透明な枠の内側だけ。
        for (const selector of ['.ht-option[aria-pressed="true"]', '[data-test="hole-start"]']) {
          assert.equal(await page.locator(selector).evaluate(n => getComputedStyle(n).backgroundClip), "padding-box", selector);
        }
      }
      assert.equal(await page.locator('.bench-worker-name').evaluate(n => getComputedStyle(n).backgroundImage), "none");
      // 外部画像が全て実画像としてデコード済みであることを確認する（placeholderは不可）。
      await page.waitForFunction(step => {
        const worker = document.querySelector('.bench-worker');
        const image = worker.querySelector('.worker-action:not([hidden])');
        return worker.dataset.scene === step && image?.complete && image.naturalWidth > 0
          && image.checkVisibility({ visibilityProperty: true });
      }, step);
      await capture(page, `night-${step}-${viewport.width}x${viewport.height}`);
    }, { viewport, reducedMotion: "reduce" });
  }

});
