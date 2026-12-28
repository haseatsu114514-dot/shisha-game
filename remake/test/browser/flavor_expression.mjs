// 素材・予想・実際の味を読み分ける。葉の特徴は熟練度で分かっていく（買ったばかりはざっくり・FMI01〜03）ことを実画面で確認する。
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits } from "./support.mjs";

async function setupMix(page, mastered = false) {
  await page.evaluate(async mastered => {
    const core = await import("./js/core/state.js"), session = await import("./js/craft/session.js");
    const steps = await import("./js/craft/steps.js"), ui = await import("./js/core/ui.js");
    const s = core.newGame();
    s.flavorStock = { lemon: 50, mint: 50, double_apple: 50 };
    s.flavors = Object.keys(s.flavorStock);
    s.flavorMastery = mastered ? { lemon: 60, mint: 60, double_apple: 60 } : {};
    const cs = session.newSession("drill");
    await session.openBench(cs).ready;
    window.FE = { core, session, steps, ui, cs, run: steps.stepMix(cs) };
  }, mastered);
  await page.locator('[data-test="flavor-info-mint"]').waitFor();
}

async function add(page, id, grams) {
  for (let i = 0; i < grams; i++) await page.locator(`[data-test="mix-plus-${id}"]`).click();
}

async function forecast(page) {
  return page.locator('[data-test="mix-taste"]').locator('[data-test="mix-forecast"]');
}

async function readRanges(card) {
  return card.locator('[role="meter"]').evaluateAll(nodes => nodes.map(node => ({
    label: node.getAttribute("aria-label"), text: node.getAttribute("aria-valuetext"),
    low: parseFloat(node.style.getPropertyValue("--axis-low")),
    high: parseFloat(node.style.getPropertyValue("--axis-high")),
  })));
}

async function feature(page, closeTest, { level = 1 } = {}) {
  const card = page.locator('[data-test="flavor-feature-card"]');
  await card.waitFor();
  const bars = await card.locator('[role="meter"]').evaluateAll(nodes => nodes.map(node => ({
    label: node.getAttribute("aria-label"), text: node.getAttribute("aria-valuetext"),
    value: Number(node.getAttribute("aria-valuenow")),
  })));
  assert.deepEqual(bars.map(bar => bar.label), ["香りの主張", "清涼感", "酸味"]);
  assert.equal(await card.getAttribute("data-level"), String(level));
  const text = await card.innerText(), all = await card.textContent();
  if (level === 1) {
    // 使い始めの葉: 強さは「だいたい」の幅、熱の合わせ方・適温幅・温度帯・持ちはまだ分からない
    assert(bars.every(bar => /^.+：\d+(\.\d)?〜\d+(\.\d)? \/ 10（だいたい）$/.test(bar.text)), "New leaves show rough ranges, not exact strengths");
    assert.equal(await card.locator(".flavor-axes.is-rough").count(), 1);
    assert.match(text, /使い始めの葉/);
    assert.match(await card.locator('[data-test="flavor-heat-note"]').innerText(), /まだ分からない/);
    assert.match(await card.locator('[data-test="flavor-next"]').innerText(), /熟練度★2で：熱の合わせ方が分かる/);
    assert.match(all, /適温幅：熟練度★3で分かる/);
    assert.equal(await card.locator('[data-test="flavor-temp-band"], [data-test="flavor-life"]').count(), 0);
  } else {
    // 知り尽くした葉: 正確な強さ・熱の合わせ方・適温幅・得意な温度帯・葉の持ちまで
    assert(bars.every(bar => bar.value >= 0 && bar.value <= 10 && /10・/.test(bar.text)));
    assert.equal(await card.locator(".is-rough").count(), 0);
    assert.doesNotMatch(await card.locator('[data-test="flavor-heat-note"]').innerText(), /まだ分からない/);
    assert.match(await card.locator('[data-test="flavor-temp-band"]').innerText(), /耐熱/);
    assert.match(await card.locator('[data-test="flavor-next"]').innerText(), /ひととおり分かった/);
    assert.doesNotMatch(all, /熟練度★3で分かる/);
    assert.match(await card.locator('[data-test="flavor-life"]').textContent(), /^葉の持ち：/);
    assert.match(await card.locator('[data-test="flavor-effect"]').textContent(), /この葉だけで作ると、香りと大会での評価が大きく上がる/);
  }
  assert.match(text, /品質点ではありません/);
  assert.equal(await card.locator(".flavor-guide-more").evaluate(node => node.open), false, "Long explanations start collapsed");
  await assertFits(page, '[data-test="flavor-feature-card"] .flavor-axis');
  await assertFits(page, `[data-test="${closeTest}"]`);
  await page.locator(`[data-test="${closeTest}"]`).click();
  return bars;
}

await sourceStageSuite("flavor-expression", async check => {
  for (const [platform, options] of [["desktop", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`features-and-forecast-${platform}`, async page => {
      await setupMix(page);
      assert.match(await page.locator('[data-flavor="mint"] .fr-mastery').innerText(), /熟練度 ★☆☆☆☆/);
      const before = await page.evaluate(() => JSON.stringify(FE.core.state));
      await page.locator('[data-test="flavor-info-mint"]').click();
      await feature(page, "flavor-info-close");
      assert.equal(await page.evaluate(() => JSON.stringify(FE.core.state)), before, "Reading the leaf card neither spends leaves nor changes mastery");

      await add(page, "mint", 1);
      const mintOnly = await readRanges(await forecast(page));
      await add(page, "lemon", 11);
      const noviceCard = await forecast(page), novice = await readRanges(noviceCard);
      assert.equal(novice.length, 3);
      assert.deepEqual(novice.map(axis => axis.label), ["甘い印象", "清涼感", "煙の量"]);
      assert(novice.every(axis => /予想/.test(axis.text) && axis.low < axis.high));
      assert.notDeepEqual(novice, mintOnly, "Real gram controls update the blended forecast");
      assert.match(await noviceCard.innerText(), /仕上がりの目安/);
      assert.match(await noviceCard.innerText(), /低め/);
      assert.match(await noviceCard.innerText(), /高め/);
      assert.match(await noviceCard.innerText(), /予想幅：広い/);
      assert.equal(await noviceCard.getAttribute("data-expressive"), "true");
      assert(await noviceCard.locator('[role="meter"]').evaluateAll(nodes => nodes.every(node => node.getBoundingClientRect().width >= 48)), "Forecast bars need enough visible width to compare their ranges");
      await noviceCard.locator(".flavor-axes").scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="mix-forecast"]:visible .flavor-axis');
      await page.locator('[data-test="mix-ok"]').scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="mix-ok"]');

      await setupMix(page, true);
      await add(page, "mint", 1); await add(page, "lemon", 11);
      const masteredCard = await forecast(page), mastered = await readRanges(masteredCard);
      assert.match(await masteredCard.innerText(), /予想幅：絞れる/);
      assert(mastered.every((axis, i) => axis.high - axis.low < novice[i].high - novice[i].low), "Mastery narrows uncertainty for the same blend");
      assert(mastered.every(axis => axis.high > axis.low), "Even mastery leaves room for different heat expressions");
      await page.locator('[data-test="flavor-info-mint"]').click();
      await feature(page, "flavor-info-close", { level: 5 });
    }, { reducedMotion: "reduce", ...options });

    await check(`shop-basic-stats-${platform}`, async page => {
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), shop = await import("./js/daily/shop.js");
        const ui = await import("./js/core/ui.js"), hud = await import("./js/daily/hud.js");
        const s = core.newGame(); Object.assign(s, { phase: "daily", day: 5, slot: 0, money: 12800, stamina: 100 });
        ui.clearScreen(); hud.initHud({}); hud.showHud();
        window.FE = { core, run: shop.openShop() };
      });
      await page.locator('[data-test="shop-enter"]').click();
      await page.locator('[data-test="detail-mint"]').click();
      const before = await page.evaluate(() => JSON.stringify(FE.core.state));
      assert.match(await page.locator('[data-test="shop-flavor-mastery"]').innerText(), /熟練度 ★☆☆☆☆/);
      await feature(page, "shop-detail-close");
      assert.equal(await page.evaluate(() => JSON.stringify(FE.core.state)), before);
      assert.match(await page.locator('[data-test="detail-mint"] .shop-feature-tags').innerText(), /清涼/);
      // 使い込んだ系統の葉は、店でもよく分かる（熟練度は系統ごと）
      await page.evaluate(() => { FE.core.state.flavorMastery = { mint: 60 }; });
      await page.locator('[data-test="detail-mint"]').click();
      assert.match(await page.locator('[data-test="shop-flavor-mastery"]').innerText(), /熟練度 ★★★★★ MAX/);
      await feature(page, "shop-detail-close", { level: 5 });
      await page.locator('[data-tab="equip"]').click();
      await page.locator('[data-test="detail-flat_charcoal"]').click();
      const gear = page.locator(".shop-detail .equipment-guide");
      assert.match(await gear.innerText(), /得意/); assert.match(await gear.innerText(), /注意/);
      assert.equal(await gear.locator("details").evaluate(node => node.open), false);
      await gear.locator("summary").click();
      assert.match(await gear.innerText(), /3個の加熱/);
      await page.locator('[data-test="shop-detail-close"]').click();
    }, { reducedMotion: "reduce", ...options });

    await check(`actual-and-review-${platform}`, async page => {
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), session = await import("./js/craft/session.js");
        const result = await import("./js/craft/result.js"), score = await import("./js/craft/score.js");
        const model = await import("./js/craft/temperature-model.js");
        core.newGame();
        core.state.chapter = 2; // 2回目の調整で適温を外す試合。
        const cs = session.newSession("tournament");
        cs.mix = { mint: 15 }; cs.mixInfo = { total: 15, score: 80, intensity: 5 }; cs.pack = "normal"; cs.water = 0.5;
        const bands = model.temperatureBands(cs), low = bands.ideal[0] + .02;
        cs.holes = { total: 24, outerEven: .9, innerExcess: 0, score: 90 };
        cs.heat = { heatPower: 50, heatStability: 75, aromaRetention: 75, burnRisk: 15, score: 85 };
        cs.steam = { seconds: 300, score: 80 };
        cs.pull = { temp: low, pulls: 2, score: 100 }; cs.pullDone = true;
        cs.careHistory = [{ temp: bands.center, pulls: 1, score: 100 }, { temp: bands.ideal[0] - .04, pulls: 1, score: 50 }];
        score.finalize(cs);
        window.FE = { cs, run: result.resultTable(cs, 3) };
      });
      const actual = page.locator('[data-test="actual-flavor"]');
      await actual.waitFor();
      assert.equal(await actual.getAttribute("data-zone"), "low", "Result describes the actual first serving, not the later cold adjustment");
      assert.match(await actual.innerText(), /今回の仕上がり/);
      assert.match(await actual.innerText(), /強さと品質は別/);
      assert.equal(await actual.locator(".is-forecast").count(), 0, "Actual bars use a solid value rather than a prediction interval");
      assert.equal(await actual.locator('[role="meter"]').count(), 3);
      assert(!/予想/.test(await actual.innerText()));
      // GPR01: 適温で出した一口目を褒める（言い回しは制作ランクで変わる）。
      assert.match(await page.locator('[data-test="result-good-point"]').innerText(), /^今回よかったこと：一口目/);
      assert.match(await page.locator(".rt-next-tip").innerText(), /調整2回目は少し熱を戻して/);
      await actual.scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="actual-flavor"] .flavor-axis');
      await page.locator(".rt-next-tip").scrollIntoViewIfNeeded();
      await assertFits(page, '.rt-next-tip');
      await page.locator('[data-test="result-next"]').scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="result-next"]');
      assert.equal(await page.evaluate(() => {
        const tip = document.querySelector(".rt-next-tip").getBoundingClientRect();
        const button = document.querySelector('[data-test="result-next"]').getBoundingClientRect();
        return tip.left < button.right && tip.right > button.left && tip.top < button.bottom && tip.bottom > button.top;
      }), false, "The next-action button must not cover the advice");
    }, { reducedMotion: "reduce", ...options });
  }

  // 横持ちタッチ（DS風の折りたたみ予想は廃止・横画面一本化）: 温度帯の凡例と仕上がりの目安が画面に収まり、操作できる。
  await check("forecast-touch-landscape", async page => {
    await setupMix(page);
    assert.equal(await page.locator("body.game-ds").count(), 0);
    await add(page, "mint", 12);
    await assertFits(page, '.mix-temperature-preview .mix-temperature-legend');
    const card = await forecast(page);
    assert.equal((await readRanges(card)).length, 3);
    await card.locator(".flavor-axes").scrollIntoViewIfNeeded();
    await assertFits(page, '[data-test="mix-taste"] .flavor-axis');
    await page.locator('[data-test="mix-minus-mint"]').click();
    assert.equal((await readRanges(await forecast(page))).length, 3, "Changing grams keeps the preview");
    await page.locator('[data-test="flavor-info-mint"]').click();
    await feature(page, "flavor-info-close");
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
});
