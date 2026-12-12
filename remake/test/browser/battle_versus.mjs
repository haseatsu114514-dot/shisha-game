// 縦の対戦画面。章の入口から呼び、演出のあいだは制作・一台目の読了が進まないことも確かめる。
import assert from "node:assert/strict";
import { assertFits, baseURL, suite } from "./support.mjs";
import { seedChapterFive } from "./look_chapter_seeds.mjs";
import { TOURNAMENT_PANELS } from "../../js/core/judge-preferences.js";
import { TOURNAMENT_VENUE_BG } from "../../js/core/tournament-venues.js";

const tall = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const short = { ...tall, viewport: { width: 320, height: 568 } };
const vs = ".battle-vs";

async function eventTitle(page, chapter) {
  const event = page.locator(".battle-vs .vs-event");
  await event.waitFor({ timeout: 10000 });
  const name = TOURNAMENT_PANELS[chapter].event;
  assert.equal(await event.locator(".vs-lettering").getAttribute("aria-label"), name);
  assert.equal(await event.locator(".vs-letter path[d]").count(), name.replaceAll(" ", "").length);
  assert(await event.locator(".vs-arena").evaluate((n, id) => n.style.backgroundImage.includes(id), TOURNAMENT_VENUE_BG[chapter]));
  assert(await event.locator(".vs-crest").evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
}

async function lineup(page, ids) {
  await page.locator(`html[data-vt-interlude] ${vs}`).waitFor({ timeout: 20000 });
  assert.equal(await page.locator(".vs-event").count(), 0);
  const players = page.locator(`${vs} .vs-fighter`);
  assert.deepEqual(await players.evaluateAll(nodes => nodes.map(n => n.dataset.id)), ids);
  await page.waitForFunction(() => [...document.querySelectorAll(".battle-vs img")].every(img => img.naturalWidth > 0));
  assert.equal(await players.locator(".vs-art").count(), ids.length);
  assert.equal(await players.locator(".vs-shop").count(), ids.length);
  assert.doesNotMatch(await page.locator(vs).innerText(), /所属/);
  const panels = await players.evaluateAll(nodes => nodes.map(n => ({
    head: n.querySelector(".vs-head").offsetWidth,
    color: getComputedStyle(n).getPropertyValue("--tint"),
  })));
  assert(panels.every(p => p.head > 0 && p.head === panels[0].head && p.color));
  assert.equal(new Set(panels.map(p => p.color)).size, ids.length);
  assert.equal(await players.locator(".store-logo:not(.missing)").count(), ids.filter(id => !["sheikh", "shisha_9000"].includes(id)).length);
  assert(await page.locator(".vs-volts").isVisible());
  assert(await page.locator(".vs-mark").isVisible());
}

// 雷の枝は描画のたびに変わる。静止表示で名札と同じ範囲のキャンバスを直接調べる。
async function checkLightning(page) {
  const result = await page.locator(".vs-volts").evaluate(canvas => {
    const ctx = canvas.getContext("2d");
    const stage = canvas.getBoundingClientRect();
    const sx = canvas.width / stage.width, sy = canvas.height / stage.height;
    const painted = (x, y, w, h) => ctx.getImageData(x, y, w, h).data.some((v, i) => i % 4 === 3 && v);
    const overlaps = [], clipped = [];
    for (const label of canvas.parentElement.querySelectorAll(".vs-name, .vs-affiliation")) {
      const r = label.getBoundingClientRect();
      if (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1) {
        clipped.push(label.textContent);
      }
      const x = Math.ceil((r.left - stage.left) * sx), y = Math.ceil((r.top - stage.top) * sy);
      if (painted(x, y, Math.floor(r.width * sx) - 1, Math.floor(r.height * sy) - 1)) overlaps.push(label.textContent);
    }
    return { overlaps, clipped, top: painted(0, 0, canvas.width, 4), bottom: painted(0, canvas.height - 4, canvas.width, 4) };
  });
  assert.deepEqual(result, { overlaps: [], clipped: [], top: true, bottom: true });
}

await suite("battle-versus", async check => {
  await check("naru-before-bench", async page => {
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { day: 7, phase: "daily", slot: 2 });
      s.flags._ch1_mid = { naruMatch: true, inviteRead: true, stockDone: true };
      void (await import("./js/chapters/ch1.js")).NIGHT_EVENTS[7].run();
    });
    await lineup(page, ["hajime", "naru"]);
    assert.equal(await page.locator(".bench").count(), 0);
    await page.touchscreen.tap(100, 250);
    await page.locator(".bench").waitFor({ state: "attached" });
    assert.equal(await page.locator(vs).count(), 0);
  }, short);

  await check("four-after-entrance", async page => {
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      window.entranceDone = (await import("./js/chapters/tournament-entrance.js")).playEntrance(1);
    });
    await page.locator(".ent-card.me.in").waitFor({ timeout: 20000 });
    await eventTitle(page, 1);
    await page.locator(".vs-event").waitFor({ state: "detached" });
    await lineup(page, ["hajime", "naru", "adam", "minto"]);
    assert.equal(await page.locator(".ent-card").count(), 0);
    await page.evaluate(() => window.entranceDone);
    assert.equal(await page.locator(".entrance").count(), 0);
  }, tall);

  await check("skip-title-before-lineup", async page => {
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
      window.versusDone = playBattleVersus(["hajime", "naru", "master_hookah", "sheikh"], null, 4);
    });
    await eventTitle(page, 4);
    await page.touchscreen.tap(140, 300);
    await page.evaluate(() => window.versusDone);
    assert.equal(await page.locator(".entrance").count(), 0);
  }, short);

  await check("four-store-labels-on-small-screen", async page => {
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    for (const chapter of [1, 2, 3, 4]) {
      const ids = await page.evaluate(async chapter => {
        const { ENTRANCE_CARDS } = await import("./js/chapters/tournament-entrance.js");
        const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
        const ids = ["hajime", ...ENTRANCE_CARDS[chapter].filter(c => c.id !== "hajime").map(c => c.id)];
        window.versusDone = playBattleVersus(ids, null, chapter);
        return ids;
      }, chapter);
      await eventTitle(page, chapter);
      assert.equal(await page.locator(vs).evaluate(n => n.getAnimations({ subtree: true }).length), 0);
      await assertFits(page, ".vs-crest, .vs-venue");
      await page.locator(".vs-event").waitFor({ state: "detached" });
      await lineup(page, ids);
      await assertFits(page, ".battle-vs :is(.vs-shop, .vs-shield)");
      await checkLightning(page);
      // 店名の上下と店章の左右が全員同じ配置に戻っていないか、描画位置で確認する。
      const tags = await page.locator(".vs-caption").evaluateAll(nodes => nodes.map(node => {
        const rect = selector => node.querySelector(selector).getBoundingClientRect();
        const shop = rect(".vs-shop");
        return { above: shop.top < rect(".vs-name").top, right: rect(".vs-shield").left > shop.left };
      }));
      assert.equal(new Set(tags.map(t => t.above)).size, 2);
      assert.equal(new Set(tags.map(t => t.right)).size, 2);
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.versusDone);
      assert.equal(await page.locator(vs).count(), 0);
    }
  }, { ...short, reducedMotion: "reduce" });

  await check("machine-before-first-cup", async page => {
    await seedChapterFive(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state, { phase: "tournament", day: 52 });
      Object.assign(state.flags, { _ch5_match_started: true, _ch5_match_scheduled: true });
      Object.assign(state.flags._ch5, { part: "match", scheduleDecision: "decide" });
      Object.assign(state.flags._ch5.read, { ch5_schedule_contact: true, ch5_match_day_arrival: true });
      await (await import("./js/chapters/ch5.js")).resumeChapterFive();
    });
    await page.locator(".vt-shell").getByText("続きを読む", { exact: true }).tap();
    await lineup(page, ["hajime", "shisha_9000"]);
    assert.equal(await page.locator(vs).getAttribute("data-mode"), "still");
    assert.equal(await page.locator(vs).evaluate(n => n.getAnimations({ subtree: true }).length), 0);
    assert(!await page.evaluate(() => window.__remake.state.flags._ch5.read.ch5_copy_first_cup));
    await page.keyboard.press("Enter");
    await page.locator("#vn.active").waitFor({ state: "attached" });
    assert.equal(await page.locator(vs).count(), 0);
  }, { ...short, reducedMotion: "reduce" });
}, { entry: baseURL + "?look=vertical" });
