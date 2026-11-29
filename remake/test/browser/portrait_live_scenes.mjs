// 縦試作の入口を経由せず、本編の操作・回転・終了コールバックを確かめる。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";
import { stanceAt, flickFromHandle } from "./axe_flick_input.mjs";

const tall = { width: 390, height: 844 }, wide = { width: 844, height: 390 };
const button = (page, id) => page.locator(`[data-test="${id}"]`);
const native = (page, name) => page.waitForFunction(name =>
  document.getElementById("stage").dataset.portraitScene === name &&
  getComputedStyle(document.getElementById("rotate-hint")).display === "none", name);
const options = { viewport: tall, hasTouch: true, isMobile: true, reducedMotion: "reduce" };
async function start(page, progress = {}) {
  await page.waitForFunction(() => window.__verticalLook?.scene() === "title");
  await page.evaluate(async progress => {
    const { newGame } = await import("./js/core/state.js");
    const { clearScreen } = await import("./js/core/ui.js");
    Object.assign(newGame(), { chapter: 2, phase: "daily", day: 18, slot: 1 }, progress);
    clearScreen();
  }, progress);
}
async function rotate(page, name) {
  await page.setViewportSize(wide);
  await page.waitForFunction(() => !document.getElementById("stage").dataset.portraitScene);
  await page.setViewportSize(tall);
  await native(page, name);
}

await suite("portrait_live_scenes", async check => {
  await check("steam-tutorial-help-fits-and-closes", async page => {
    await start(page);
    await page.evaluate(async () => {
      localStorage.removeItem("suien_step_intro");
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { runSteamDodge } = await import("./js/craft/steam.js");
      const cs = newSession("tutorial");
      cs.onboarding = true;
      openBench(cs, {});
      window.dodgeDone = runSteamDodge(cs).then(() => cs.steam);
    });
    const field = page.locator(".vtc-dodge-arena .dodge");
    await field.waitFor();
    const guide = button(page, "vt-craft-tut");
    await guide.waitFor();
    const box = await guide.boundingBox();
    assert(box.width >= tall.width * .95 && box.x >= 0 && box.x + box.width <= tall.width + 1);
    const count = Number(await guide.getAttribute("data-count"));
    for (let index = 1; index < count; index++) {
      await guide.tap({ position: { x: 24, y: 24 } });
      await page.waitForFunction(i => document.querySelector(".vtc-tut").dataset.index === String(i + 1), index);
    }
    await button(page, "vt-craft-tut-go").tap();
    await guide.waitFor({ state: "hidden" });
    const pad = button(page, "dodge-pad");
    const arena = await field.boundingBox(), stick = await pad.boundingBox();
    assert(arena.width >= tall.width * .98 && arena.height > arena.width * .8);
    assert(stick.y >= arena.y + arena.height && stick.width > tall.width * .45);
    const warmup = button(page, "steam-warmup-start");
    await warmup.waitFor();
    await page.setViewportSize(wide);
    await page.locator("#screen .steam-play .dodge .steam-warmup").waitFor();
    await page.setViewportSize(tall);
    await field.waitFor();
    await warmup.tap();
    await button(page, "steam-clock").waitFor();
    const clock = await button(page, "steam-clock").boundingBox();
    assert(Math.abs((clock.y + clock.height / 2) - (arena.y + arena.height / 2)) < 4);
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    await button(page, "dodge-refresh").tap();
    assert.equal(await button(page, "dodge-refresh").getAttribute("data-remaining"), "0");
    const result = button(page, "vt-craft-result-next");
    await result.waitFor({ timeout: 30000 });
    await result.tap();
    assert.equal(await page.evaluate(async () => (await window.dodgeDone).refreshesUsed), 1);
  }, options);

  await check("short-screen-learned-dodge-actions", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { runSteamDodge } = await import("./js/craft/steam.js");
      state.flags._sumi_attack_learned = true;
      const cs = newSession("practice");
      openBench(cs, {});
      void runSteamDodge(cs);
    });
    const attack = button(page, "dodge-slash"), swap = page.locator(".vtc-dodge-swap");
    await attack.tap();
    assert.equal(await attack.getAttribute("data-uses"), "1");
    await swap.tap();
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    await swap.tap();
    assert(await attack.isVisible());
  }, { ...options, viewport: { width: 320, height: 568 } });

  await check("day-7-foil-choice-shows-complete-rig", async page => {
    await start(page, { chapter: 1, day: 7, slot: 2 });
    await page.evaluate(async () => {
      const { runFullPractice } = await import("./js/craft/practice.js");
      void runFullPractice({ kind: "midcheck", orderId: "naru_match" });
    });
    await native(page, "equipment");
    await button(page, "opt-true").waitFor();
    const equipment = await page.locator(".bench:not(.done) .bench-left").evaluate(left => {
      const frame = left.getBoundingClientRect();
      const speech = left.querySelector(".bench-audience").getBoundingClientRect();
      return ["bowl", "tray", "stem", "base"].map(part => {
        const art = left.querySelector(`.worker-${part}`);
        const { top, right, bottom, left: x, width, height } = art.getBoundingClientRect();
        return { part, visible: width > 0 && height > 0 && getComputedStyle(art).visibility === "visible",
          fits: x >= frame.left && right <= frame.right && top >= frame.top && bottom <= frame.bottom,
          clear: x >= speech.right || right <= speech.left || top >= speech.bottom || bottom <= speech.top };
      });
    });
    assert(equipment.every(part => part.visible && part.fits && part.clear), JSON.stringify(equipment));
    await button(page, "opt-true").tap();
    await button(page, "opt-true").waitFor({ state: "detached" });
    assert.equal(await page.locator(".naru-match-foil").count(), 0);
  }, options);

  await check("vent-and-charcoal-commit-the-tapped-choices", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { stepVent, stepPlace } = await import("./js/craft/steps.js");
      Object.assign(state.flags, { _coal_cube_learned: true, _coal_four_unlocked: true });
      const cs = newSession("practice");
      openBench(cs, {});
      window.craftChoices = (async () => {
        await stepVent(cs);
        await stepPlace(cs);
        return [cs.vent, cs.place];
      })();
    });
    await native(page, "equipment");
    await page.evaluate(async () => {
      const { eyecatch } = await import("./js/craft/tournament-show.js");
      void eyecatch(document.getElementById("fx"), { title: "ROUND 1", ms: 30000 });
    });
    await page.waitForFunction(() => window.__verticalLook.scene() === "tournament");
    await page.locator(".ts-eyecatch.in").tap();
    await native(page, "equipment");
    await button(page, "opt-closed").tap();
    await button(page, "opt-four").tap();
    assert.deepEqual(await page.evaluate(() => window.craftChoices), ["closed", "four"]);
  }, { ...options, reducedMotion: "no-preference" });

  for (const venue of ["tonari", "mukai", "dubai"]) await check(`floor-${venue}-settles-shift`, async page => {
    await start(page);
    await page.evaluate(async venue => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      window.shiftResult = runTonariFloor({ venue, seed: 4, chapter: 4 });
    }, venue);
    await native(page, "floor");
    assert.equal(await page.locator(".tonari-floor").getAttribute("data-venue"), venue);
    const tap = key => button(page, `tonari-floor-${key}`).tap();
    await tap("option-start");
    if (venue === "tonari") await rotate(page, "floor");
    await tap("pause");
    await tap("option-close");
    await tap("option-confirm-close");
    await tap("option-continue");
    assert.ok(await page.evaluate(() => window.shiftResult));
  }, options);

  await check("floor-orders-stay-readable-and-tappable", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { bgUrl } = await import("./js/core/data.js");
      const { floorTest, runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      Object.assign(state, { chapter: 1, day: 4 });
      floorTest.manual = true;
      void runTonariFloor({ seed: 7, chapter: 1, art: bgUrl("res://assets/backgrounds/bg_tonari_inside.png", "day") });
    });
    await native(page, "floor");
    await button(page, "tonari-floor-option-start").tap();
    await page.evaluate(async () => {
      const { floorTest } = await import("./js/daily/tonari-floor-view.js");
      // 1卓「フルーティ」残り3秒と2卓「刺激系」残り6秒の注文が並ぶ所まで進める。
      floorTest.api.tick(28);
    });
    await page.waitForFunction(() => document.querySelector(".tonari-floor")?.dataset.band === "false" && !document.querySelector(".tf-pop"));
    const orders = page.locator('.tf-spot[data-phase="order"] .tf-bubble');
    const cards = await orders.evaluateAll(nodes => nodes.map(card => {
      const rect = card.getBoundingClientRect();
      const parts = [".tf-tag-want", ".tf-wish > span:last-child", ".tf-tag-no", ".tf-tag-face b"].map(selector => {
        const node = card.querySelector(selector);
        const bounds = node.getBoundingClientRect();
        const { x, y, width, height } = bounds;
        return { text: node.textContent, visible: getComputedStyle(node).visibility === "visible" &&
          bounds.left >= rect.left - 1 && bounds.right <= rect.right + 1 && bounds.top >= rect.top - 1 && bounds.bottom <= rect.bottom + 1 &&
          card.contains(document.elementFromPoint(x + width / 2, y + height / 2)) };
      });
      return { rect: rect.toJSON(), parts };
    }));
    assert.deepEqual(cards.map(card => card.parts.map(part => part.text)), [
      ["注文", "フルーティ", "1", "3"], ["注文", "刺激系", "2", "6"],
    ]);
    const [{ rect: first }, { rect: second }] = cards;
    assert(first.bottom <= second.top || second.bottom <= first.top || first.right <= second.left || second.right <= first.left,
      `Order cards overlap: ${JSON.stringify([first, second])}`);
    assert(cards.every(card => card.parts.every(part => part.visible)), `An order field is covered: ${JSON.stringify(cards)}`);
    await page.screenshot({ path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/floor-two-orders.png` });
    const sheet = button(page, "tonari-floor-sheet");
    for (const id of [1, 2]) {
      await page.locator(`.tf-spot[data-id="${id}"] .tf-tag-box`).tap();
      assert.equal(await sheet.locator("h2 b").textContent(), String(id));
      await button(page, "tonari-floor-sheet-later").tap();
    }
    await button(page, "tonari-floor-table-1").focus();
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.locator(":focus").getAttribute("data-test"), "tonari-floor-table-2");
  }, options);

  await check("axe-aim-and-release", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js");
      void runAxeThrow({ autoAdvance: false });
    });
    await native(page, "axe");
    const phase = value => page.waitForFunction(v => document.querySelector(".axe-game")?.dataset.phase === v, value);
    await phase("choice");
    const cameras = await page.locator(".axe-target-art, .axe-target, .axe-hand-front").evaluateAll(nodes =>
      nodes.map(svg => {
        const { a, b, c, d, e, f } = svg.getScreenCTM();
        return [a, b, c, d, e, f];
      }));
    assert.equal(cameras.length, 3);
    for (const camera of cameras.slice(1)) assert.deepEqual(camera, cameras[0]);
    await stanceAt(page, { touch: true });
    await phase("power");
    await flickFromHandle(page, { touch: true });
    await phase("result");
  }, options);

  await check("desert-help-rotate-and-return", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runDesertRide } = await import("./js/minigames/desert-ride.js");
      window.ride = runDesertRide();
    });
    await native(page, "desert");
    await button(page, "desert-help").tap();
    await rotate(page, "desert");
    await button(page, "desert-help-close").tap();
    await button(page, "desert-leave").tap();
    assert.ok(await page.evaluate(() => window.ride));
  }, options);

  await check("camel-starts-its-live-race", async page => {
    await start(page);
    await page.evaluate(async () => { void (await import("./js/minigames/camel-race.js")).runCamelRace(); });
    await native(page, "camel");
    await button(page, "camel-tutorial-skip").tap();
    await page.waitForFunction(() => ["countdown", "racing", "race"].includes(document.querySelector(".camel-game")?.dataset.phase));
  }, options);

  await check("dj-rotates-the-running-set", async page => {
    await start(page);
    await page.evaluate(async () => {
      void (await import("./js/minigames/dj.js")).runDjSet({ host: document.getElementById("stage") });
    });
    await native(page, "dj");
    const frame = page.frameLocator(".dj-frame");
    await frame.locator('html[data-layout="portrait"]').waitFor();
    await frame.locator("#help").tap();
    await rotate(page, "dj");
    await frame.locator('html[data-layout="portrait"]').waitFor();
    assert.equal(await page.locator(".dj-frame").count(), 1);
  }, options);

  await check("trpg-turn-the-page", async page => {
    await start(page);
    await page.evaluate(async () => {
      (await import("./js/scenes/trpg-room.js")).openTrpgRoom(() => {});
    });
    await native(page, "trpg");
    const tab = button(page, "trpg-tab-ordinary-cup");
    await tab.tap();
    await page.waitForFunction(() => document.querySelector('[data-test="trpg-tab-ordinary-cup"]')?.getAttribute("aria-current") === "true");
    await rotate(page, "trpg");
    assert.equal(await tab.getAttribute("aria-current"), "true");
  }, options);

  await check("tetsuko-open-and-close-notebook", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state, { chapter: 3, day: 33 });
      void (await import("./js/minigames/tetsuko-time.js")).openTetsukoTime({ value: state, visitKey: "visit" });
    });
    await native(page, "tetsuko");
    await button(page, "tetsuko-book").tap();
    await rotate(page, "tetsuko");
    await button(page, "tetsuko-panel-close").tap();
    await button(page, "tetsuko-time-back").tap();
    await button(page, "tetsuko-quit-confirm").tap();
    await page.locator(".tetsuko-time").waitFor({ state: "detached" });
  }, options);
}, { entry: new URL("?look=vertical", baseURL).href, floorGame: true });
