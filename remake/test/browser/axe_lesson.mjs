import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { baseURL, sourceStageSuite, storageSnapshot } from "./support.mjs";
import { assertAxeStuck, flickFromHandle } from "./axe_flick_input.mjs";

const game = page => page.locator('[data-test="axe-game"]');
const coach = (page, kind) => page.locator(`[data-test="axe-coach"][data-kind="${kind}"]`);
const phase = (page, expected) => page.waitForFunction(expected =>
  document.querySelector('[data-test="axe-game"]')?.dataset.phase === expected, expected);
const clocked = new WeakSet();
const output = process.env.COMPARISON_DIR;

async function capture(page, name) {
  if (!output) return;
  await fs.mkdir(output, { recursive: true });
  await page.waitForTimeout(350);
  await savePortrait(page, { path: `${output}/lesson-${name}.png` });
}
async function pauseClock(page) {
  if (!clocked.has(page)) { await page.clock.install(); clocked.add(page); }
  const now = await page.evaluate(() => Date.now());
  // A generous margin: the fake clock keeps running between the read and the pause, and a past target throws.
  await page.clock.pauseAt(new Date(now + 500));
}
async function hit(page, selector, touch = false) {
  if (touch) await page.locator(selector).tap(); else await page.locator(selector).click();
}
async function fits(page) {
  const checks = await game(page).locator(".axe-header, .axe-coach-card, .axe-coach-actions button, .axe-panel, .axe-total, .axe-live-score, .axe-result-card").evaluateAll(nodes =>
    nodes.map(node => {
      const r = node.getBoundingClientRect();
      return { text: node.textContent, visible: r.width > 0 && r.height > 0,
        fits: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
          && node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1 };
    }));
  for (const check of checks) if (check.visible) assert(check.fits, JSON.stringify(check));
}
async function guide(page, kind, touch = false, freeze = true) {
  await coach(page, kind).waitFor(); await fits(page);
  assert.equal(await game(page).getAttribute("data-paused"), "true");
  if (freeze) {
    const snapshot = () => game(page).evaluate(n => ({ phase: n.dataset.phase, timing: n.dataset.timing,
      x: n.dataset.aimX, y: n.dataset.aimY }));
    const before = await snapshot(); await page.clock.runFor(1000);
    assert.deepEqual(await snapshot(), before, `${kind} explanation freezes the game clock`);
  }
  await hit(page, '[data-test="axe-coach-next"]', touch);
}
async function action(page, touch = false) {
  await page.clock.runFor(300);
  await hit(page, '[data-test="axe-action"]:not([disabled])', touch);
}
async function gauge(page, target, cycle) {
  await page.clock.runFor(20);
  const current = Number(await game(page).getAttribute("data-timing"));
  assert(current < target, "Read the rising needle before its desired stop point");
  await page.clock.runFor(Math.ceil((target - current) * cycle / 2));
}
async function stop(page, target, cycle, next, touch = false) {
  await gauge(page, target, cycle); await hit(page, ".axe-target", touch); await phase(page, next);
}
async function start(page, options = {}) {
  await page.goto(new URL("axe-throw.html?input=gauges", page.url()).href);
  const before = await storageSnapshot(page);
  await page.evaluate(async options => {
    const { runAxeThrow } = await import("./js/minigames/axe.js");
    window.lessonAbort = new AbortController();
    window.lessonPromise = runAxeThrow({ inputMode: "gauges",  host: document.getElementById("axe-app"), signal: lessonAbort.signal, ...options });
  }, options);
  if (options.tutorial) await coach(page, "welcome").waitFor(); else await phase(page, "choice");
  await pauseClock(page);
  return before;
}
async function completeLesson(page, { touch = false, captureName = null, freeze = true } = {}) {
  assert.equal(await game(page).getAttribute("data-tutorial"), "true");
  await guide(page, "welcome", touch, freeze); await guide(page, "target", touch, freeze);
  await action(page, touch); await phase(page, "horizontal");
  await guide(page, "horizontal", touch, freeze);
  await stop(page, .5, 3600, "vertical", touch); await guide(page, "vertical", touch, freeze);
  await stop(page, .5, 3600, "power", touch); await guide(page, "power", touch, freeze);
  await action(page, touch); await phase(page, "flight"); await page.clock.runFor(1200);
  await coach(page, "result").waitFor();
  assert.match(await coach(page, "result").innerText(), /今回は6点/);
  if (captureName) await capture(page, `${captureName}-result-guide`);
  await guide(page, "result", touch, freeze); await phase(page, "result");
  const total = Number(await page.locator(".axe-total strong").textContent());
  assert.equal(total, 6); assert.match(await page.locator(".axe-result-label").textContent(), /BULL'S EYE/);
  assert.equal(await game(page).getAttribute("data-player-throws"), "1");
  await fits(page); await action(page, touch); await coach(page, "finish").waitFor();
  await guide(page, "finish", touch, freeze);
  const result = await page.evaluate(() => window.lessonPromise);
  assert(result.completed && !result.cancelled && result.tutorial);
  assert.equal(result.throwCount, 1); assert.equal(result.maximum, 8); assert.equal(result.total, total);
  assert.equal(result.throws.length, 1); assert.equal(result.throws[0].score, 6);
  return result;
}
// 本編は最初の説明を閉じると、そのまま実際の的で1投練習できる。
// 横・縦・スワイプ・今回の得点は操作に合わせてマキの吹き出しに出る。
async function completeTapPullLesson(page, first = false) {
  const root = game(page);
  const welcome = coach(page, "welcome");
  const text = async locator => (await locator.innerText()).replace(/\s+/g, "");
  const tip = async words => {
    const bubble = root.locator(".bubble");
    assert.equal(await bubble.locator("b").innerText(), "マキ");
    assert.match(await root.locator(".cut img").getAttribute("src"), /face_maki\.webp/);
    assert.match(await text(bubble.locator("p")), words);
    const fits = await bubble.evaluate(node => {
      const box = node.getBoundingClientRect(), line = node.querySelector("p");
      return box.left >= -1 && box.right <= innerWidth + 1 && box.top >= 0 && box.bottom <= innerHeight + 1
        && line.scrollWidth <= line.clientWidth + 1 && line.scrollHeight <= line.clientHeight + 1;
    });
    assert(fits, "Maki's instructions fit the portrait bubble");
  };
  assert.equal(await root.getAttribute("data-input-mode"), "tap-pull");
  assert.match(await text(welcome), first ? /斧は初めて/ : /お金も体力も使わない/);
  assert.match(await text(welcome), /上へスワイプして投げる/);
  assert.doesNotMatch(await text(welcome), /横縦回転/);
  assert.equal(await root.getAttribute("data-paused"), "true");
  await page.clock.runFor(800);
  assert.equal(await root.getAttribute("data-player-throws"), "0");
  await hit(page, '[data-test="axe-coach-next"]', first);
  await phase(page, "choice");
  assert.equal(await coach(page, "target").count(), 0, "the scoring talk waits until after the first throw");
  await action(page, first);
  for (const [axis, words] of [["horizontal", /左右に動く/], ["vertical", /次は縦/]]) {
    await phase(page, axis);
    await tip(words);
    assert.equal(await root.locator(".needle").isVisible(), true);
    // 吹き出しを読みながら遊び方を開いている間、針が動かないことも確かめる。
    await page.clock.runFor(100);
    await hit(page, ".axe-rush .tools [data-action=help]", first);
    assert.equal(await root.getAttribute("data-paused"), "true");
    const timing = await root.getAttribute("data-timing");
    await page.clock.runFor(800);
    assert.equal(await root.getAttribute("data-timing"), timing);
    await hit(page, ".axe-rush dialog [data-action=back]", first);
    assert.equal(await root.getAttribute("data-paused"), "false");
    // 中心を指す金色の三角が、横の時は上端、縦の時は左端に描かれる。
    const gold = await root.locator(".board canvas + canvas").evaluate((node, axis) => {
      const ctx = node.getContext("2d");
      const point = (axis === "horizontal" ? new DOMPoint(0, -166) : new DOMPoint(-166, 0)).matrixTransform(ctx.getTransform());
      const [r, g, b, a] = ctx.getImageData(point.x, point.y, 1, 1).data;
      return a > 200 && r > 225 && g > 180 && b < 65;
    }, axis);
    assert(gold, "the gold triangle shows where to stop");
    if (axis === "horizontal") await page.clock.runFor(250); // 構え直後は針が止まっている。
    await page.clock.runFor(800);
    await hit(page, ".axe-rush .board", first);
  }
  await phase(page, "power");
  await tip(/白い刃先/);
  assert((await root.locator(".bubble p").innerText()).split("\n").filter(Boolean).length <= 2, "at most two short lines while lining up the shot");
  assert.match(await text(root.locator(".advice")), /上へスワイプ/);
  assert(await root.locator('[data-test="axe-pull-handle"] svg').isVisible());
  const aim = () => root.evaluate(n => [n.dataset.aimX, n.dataset.aimY]);
  const locked = await aim();
  await page.clock.runFor(1000);
  assert.deepEqual(await aim(), locked, "reading the swipe instructions cannot change the locked aim");
  await flickFromHandle(page, { touch: first, rise: 45, duration: 1500 });
  await page.clock.runFor(1400);
  await phase(page, "result");
  await assertAxeStuck(page);
  await tip(/今回は6点.*刃が触れた一番高いところ/);
  assert.equal(await root.getAttribute("data-player-throws"), "1");
  await action(page, first);
  await phase(page, "summary");
  const farewell = await text(page.locator(".axe-rush .results .quote"));
  assert.match(farewell, first ? /ここからが本番/ : /いつでも無料で復習/);
  assert.doesNotMatch(farewell, /横縦回転/);
  await action(page, first);
  const result = await page.evaluate(() => window.lessonPromise);
  assert(result.completed && !result.cancelled && result.tutorial);
  assert.equal(result.inputVersion, "gauge-flick-v2");
  assert.equal(result.throws.length, 1); assert.equal(result.maximum, 8);
  assert.equal(result.throws[0].score, 6);
  return result;
}
async function previewMatchesModel(page) {
  const expected = await game(page).evaluate(async root => {
    const { resolveThrow } = await import("./js/minigames/axe-model.js");
    return resolveThrow({ x: Number(root.dataset.releaseX), y: Number(root.dataset.releaseY),
      called: root.dataset.called || null });
  });
  assert.equal(Number((await page.locator('[data-test="axe-live-score"] strong').textContent()).replace(/[^0-9]/g, "")), expected.score);
  return expected;
}

await sourceStageSuite("axe-lesson", async check => {
  for (const [label, options, touch] of [
    ["pc", { viewport: { width: 1280, height: 800 } }, false],
    ["touch-landscape", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, true],
  ]) await check(`${label}-guided-one-throw-and-no-save`, async page => {
    const before = await start(page, { tutorial: true });
    assert.match(await coach(page, "welcome").innerText(), /無料で1投/);
    await completeLesson(page, { touch, captureName: label });
    assert.equal(await game(page).count(), 0);
    assert.deepEqual(await storageSnapshot(page), before);
  }, options);

  await check("portrait-lesson-maki-spotlights-live-controls", async page => {
    const before = await storageSnapshot(page);
    await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js");
      const { showScreen } = await import("./js/core/ui.js");
      showScreen("none", null);
      window.lessonPromise = runAxeThrow({ host: document.getElementById("stage"), tutorial: true, lessonContext: "first" });
    });
    await coach(page, "welcome").waitFor();
    await pauseClock(page);
    const result = await completeTapPullLesson(page, true);
    assert.equal(result.lessonContext, "first");
    assert.deepEqual(await storageSnapshot(page), before);
  }, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: new URL("?look=vertical", baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
  });

  await check("normal-live-score-and-prominent-killshot-rules", async page => {
    const before = await start(page, { opponent: null });
    await page.locator('[data-test="axe-rules"]').click();
    const rules = page.locator('[data-test="axe-rules-panel"]');
    assert.equal(await rules.locator(".axe-rules-scroll > .axe-coach-diagram").count(), 1);
    // 詳しいルールは図解から切り替えて読む。
    assert.deepEqual(await rules.locator('[data-test="axe-how-card"] .axe-how-title').allTextContents(), ["ねらう", "投げる", "得点", "キルショット"]);
    assert.doesNotMatch(await rules.innerText(), /まずこれだけ/);
    await page.locator('[data-test="axe-rules-more"]').click();
    assert.match(await rules.innerText(), /まずこれだけ/); assert.match(await rules.innerText(), /キルショット（青）/);
    for (const explanation of [/外側の青は7点.*中心は8点/, /その青以外.*0点/, /宣言なしで青に刺さると1のリングの1点/, /1ゲーム2回/, /外れても1回/, /左右とも閉じ/, /落下.*宣言が1回増える/, /前半・後半/, /レク.*アマ.*プロ|部門/, /サドンデス/])
      assert.match(await rules.innerText(), explanation);
    await page.locator('[data-test="axe-rules-close"]').click();
    await action(page); await stop(page, .5, 3600, "vertical"); await stop(page, .5, 3600, "power");
    assert.equal((await previewMatchesModel(page)).score, 6);
    await page.clock.runFor(8000);
    assert.equal((await previewMatchesModel(page)).score, 6, "the blade's displayed score stays fixed after aiming");
    await page.locator('[data-test="axe-reaim"]').click(); await phase(page, "choice");
    await page.clock.runFor(300); await page.locator('[data-call="upper-left"]').click();
    assert.match(await page.locator('[data-test="axe-call-status"]').textContent(), /青以外0点/);
    await action(page); await stop(page, .5, 3600, "vertical"); await stop(page, .5, 3600, "power");
    assert.equal((await previewMatchesModel(page)).outcome, "killshot-miss");
    assert.equal((await previewMatchesModel(page)).score, 0);
    // 途中の Esc は、すぐやめずに「つづける／やめる」を確かめる（2026-11-26 から）。「やめる」を押して終える
    await game(page).focus(); await page.keyboard.press("Escape");
    await page.locator('[data-test="axe-quit-confirm"]').click();
    const result = await page.evaluate(() => window.lessonPromise);
    assert(result.cancelled && !result.completed); assert.equal(result.throws.length, 0);
    assert.deepEqual(await storageSnapshot(page), before);
  });

  await check("first-play-and-event-contexts-swap-greeting-and-send-off", async page => {
    for (const [context, greeting, farewell, ahead] of [["first", /斧は初めて/, /ここからが本番/, "本番へ"], ["event", /連れと一緒に/, /連れと楽しんで/, "投げに行く"]]) {
      if (clocked.has(page)) await page.clock.resume();
      const before = await start(page, { tutorial: true, opponent: null, lessonContext: context });
      assert.match(await coach(page, "welcome").innerText(), greeting);
      assert.equal(await page.locator('[data-test="axe-coach-skip"]').textContent(), "説明をとばす");
      await guide(page, "welcome", false, true); await guide(page, "target", false, true);
      assert.match(await page.locator('[data-test="axe-rules"]').textContent(), /ルール/);
      await action(page); await phase(page, "horizontal"); await guide(page, "horizontal", false, true);
      await stop(page, .5, 3600, "vertical"); await guide(page, "vertical", false, true);
      await stop(page, .5, 3600, "power"); await guide(page, "power", false, true);
      await action(page); await phase(page, "flight"); await page.clock.runFor(1200);
      await coach(page, "result").waitFor(); assert.match(await coach(page, "result").innerText(), /丸い窓/);
      await guide(page, "result", false, true); await phase(page, "result"); await action(page);
      await coach(page, "finish").waitFor();
      assert.match(await coach(page, "finish").innerText(), farewell);
      assert.equal(await page.locator('[data-test="axe-coach-next"]').textContent(), ahead);
      await guide(page, "finish", false, true);
      const result = await page.evaluate(() => window.lessonPromise);
      assert(result.completed && result.tutorial); assert.equal(result.lessonContext, context);
      assert.deepEqual(await storageSnapshot(page), before);
    }
    const refused = await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js"), host = document.getElementById("axe-app");
      return Promise.all([runAxeThrow({ inputMode: "gauges",  host, tutorial: true, opponent: null, lessonContext: "party" }), runAxeThrow({ inputMode: "gauges",  host, mode: "practice", lessonContext: "first" })]
        .map(p => p.then(() => false, e => e instanceof RangeError)));
    });
    assert.deepEqual(refused, [true, true], "an unknown context, or a context outside the lesson, is refused");
  });

  await check("skip-abort-and-host-removal-close-coach", async page => {
    for (const operation of ["skip", "abort", "host", "screen"]) {
      if (clocked.has(page)) await page.clock.resume();
      const before = await start(page, { tutorial: true });
      if (operation === "skip") await page.locator('[data-test="axe-coach-skip"]').click();
      if (operation === "abort") await page.evaluate(() => window.lessonAbort.abort());
      if (operation === "host") {
        await page.evaluate(() => document.getElementById("axe-app").remove()); await page.clock.runFor(50);
      }
      if (operation === "screen") {
        await page.evaluate(() => document.querySelector('[data-test="axe-game"]').remove()); await page.clock.runFor(50);
      }
      const result = await page.evaluate(() => window.lessonPromise);
      assert(result.cancelled && !result.completed && result.tutorial);
      assert.equal(result.throws.length, 0); assert.equal(await page.locator('[data-test="axe-coach"]').count(), 0);
      assert.deepEqual(await storageSnapshot(page), before);
    }
  });

  await check("free-store-lesson-ignores-cost-and-day-use-without-mutation", async page => {
    for (const restriction of ["poor", "played", "exhausted"]) {
      if (clocked.has(page)) await page.clock.resume();
      await page.goto(new URL("./", page.url()).href);
      await page.locator('[data-test="title-new"]').waitFor();
      await page.evaluate(async restriction => {
        window.lessonCore = await import("./js/core/state.js");
        const state = lessonCore.newGame();
        Object.assign(state, { chapter: 1, day: 5, slot: 1, phase: "daily", money: restriction === "poor" ? 0 : 12000, stamina: restriction === "exhausted" ? 0 : 80 });
        // 発見・無料目撃は済ませ、保存を伴う初回目撃とレッスンの不変検証を分ける。
        Object.assign(state.flags, { _axe_bar_rumor_done: true, _axe_bar_sighting_done: true,
          _axe_bar_sighting_day: state.day - 1, _axe_bar_sighting_chapter: state.chapter });
        if (restriction === "played") state.visitedDay.axe_bar = state.day;
        window.lessonGuardCalls = 0; window.lessonVisitSettled = false;
        // 初回の斧投げBARは、マキが名乗るまでの会話 → 登場カットイン → 決まりと案内を読む（#2605・VAR01）。会話は早送りで読む（その時間帯に話した印だけが付く）。
        (await import("./js/vn/engine.js")).vnTest.turbo = true;
        window.visitPromise = (await import("./js/daily/axe-bar.js")).visitAxeBar({
          staminaGuard: async () => { window.lessonGuardCalls++; return true; },
        });
        window.visitPromise.then(() => { window.lessonVisitSettled = true; });
      }, restriction);
      await page.locator('[data-test="axe-bar-menu"]').waitFor();
      assert(await page.locator('[data-test="axe-bar-practice"]').isDisabled());
      assert(!await page.locator('[data-test="axe-bar-lesson"]').isDisabled());
      const stateBefore = await page.evaluate(() => JSON.stringify(lessonCore.state));
      const storageBefore = await storageSnapshot(page);
      await page.locator('[data-test="axe-bar-lesson"]').click(); await coach(page, "welcome").waitFor();
      await page.evaluate(async () => { window.lessonPromise = (await import("./js/minigames/axe.js")).runAxeThrow({ host: document.getElementById("stage") }); });
      await pauseClock(page); await completeTapPullLesson(page);
      await page.clock.runFor(500); // 縦の舞台がレッスンから店のメニューへ戻るフレームを進める
      await page.locator('[data-test="axe-bar-menu"]').waitFor({ state: "visible" });
      assert.equal(await page.evaluate(() => window.lessonGuardCalls), 0);
      assert.equal(await page.evaluate(() => window.lessonVisitSettled), false);
      assert.equal(await page.locator('[data-test="axe-bar-menu"]').evaluate(n => n.inert), false);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.test), "axe-bar-lesson");
      // The only change is the record that the owner's lesson was taken, so the first paid game does not repeat it.
      const taught = JSON.parse(stateBefore); taught.flags._axe_lesson_done = true;
      assert.equal(await page.evaluate(() => JSON.stringify(lessonCore.state)), JSON.stringify(taught), restriction);
      // 端末に残るのは、タイトルの EXTRA を開く「斧投げを遊んだ」記録だけ（EXT01・2026-11-27 オーナー決定。2回目以降は変わらない）
      const storageAfter = structuredClone(storageBefore); storageAfter.local.suien_remake_extra_played = '["axe"]';
      assert.deepEqual(await storageSnapshot(page), storageAfter, restriction);
      assert(await page.locator('[data-test="axe-bar-practice"]').isDisabled());
      await page.locator('[data-test="axe-bar-back"]').click();
      assert.equal(await page.evaluate(() => window.visitPromise), false, "A lesson never completes a paid daily action");
      assert.equal(await page.evaluate(() => JSON.stringify(lessonCore.state)), JSON.stringify(taught));
    }
  });
await check("touch-portrait-rotate-hint", async page => {
    // 縦持ちスマホは本編と同じく横向き案内で止める（2026-11-09 オーナー決定・#3035／試遊ページ共通化 #3076）
    await page.goto(new URL("axe-throw.html?input=gauges", page.url()).href);
    await page.locator(".axe-menu").waitFor();
    assert.equal(await page.locator("#rotate-hint").isVisible(), true);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
});
