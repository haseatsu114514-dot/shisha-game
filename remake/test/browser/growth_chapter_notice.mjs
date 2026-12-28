// 旧盤で遊んだ第1章の保存を移行し、第2章の朝に盤の組み直しを案内しないことを本物の runDaily で確認。
import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

async function setup(page) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async () => {
    window.R = { core: await import("./js/core/state.js"), growth: await import("./js/core/growth.js"),
      board: await import("./js/core/growth-board.js"), data: await import("./js/core/growth-board-data.js"),
      ch1: await import("./js/chapters/ch1.js"), calendar: await import("./js/daily/calendar.js"),
      map: await import("./js/daily/map.js"), vn: await import("./js/vn/engine.js") };
    R.ch1.setupHooks(); R.vn.vnTest.turbo = true; R.vn.vnTest.choose = () => 0;
    // 第1章の盤を少し灯した保存を、第2章の最初の日常の朝へ進める（冒頭の強制イベントの後）
    const { growthRules } = await import("./js/core/growth-mode.js");
    growthRules.mode = "board";
    const s = R.core.newGame();
    Object.assign(s, { phase: "daily", day: 3, slot: 0, stamina: 100 });
    Object.assign(s.flags, { _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true, _lime_opened: true, _lime_tut: 1 });
    const g = R.growth.ensureGrowth(s);
    g.hidane.any = 20;
    R.board.commitPending(R.board.pathTo("B1", new Set(g.nodes)).path);
    g.chapterNotice = { key: `${s.cycleId || `cycle:${s.cycle || 1}`}:1`, ring: 1 };
    const level = 12;
    g.level = level;
    g.xp = g.settledXp = R.growth.totalExpFor(level);
    R.core.save();
    growthRules.mode = "level";
    R.core.load();
    R.core.state.chapter = 2; R.core.state.day = 17;
    R.growth.ensureGrowth();
    R.run = () => { R.failure = null; R.promise = R.calendar.runDaily({ nightEvents: {}, untilDay: 30 }).catch(e => R.failure = e.stack); };
  });
}

const failure = async page => { const f = await page.evaluate(() => window.R?.failure); assert(!f, f); };

await sourceStageSuite("growth-chapter-notice", async check => {
  for (const [label, options] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) await check(`ch2-first-morning-${label}`, async page => {
    await setup(page);
    await page.evaluate(() => R.run());
    const map = page.locator(".map:not(.done)");
    await map.waitFor();
    await failure(page);
    assert.equal(await page.locator(".gain-card", { hasText: /組み直せる|盤に新しい/ }).count(), 0);
    assert.doesNotMatch(await map.innerText(), /組み直し|火種|心得の盤/);
    assert.equal(await page.locator('[data-test="hud-hidane"]').isVisible(), false);
    const saved = await page.evaluate(() => {
      const g = R.core.state.growth;
      return [g.level, g.chapterStart.level, g.chapterStart.chapter, g.respec, R.growth.hidaneTotal(), g.nodes.includes("K04")];
    });
    assert.deepEqual(saved, [12, 12, 2, null, 0, true], "移行したレベル・習得技を維持し、新章の基準を記録");
  }, options);
});
