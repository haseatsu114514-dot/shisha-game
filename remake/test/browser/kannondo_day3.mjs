import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const map = ".map:not(.done):not([data-revealing='true'])";
const board = `${t("growth-board")}[data-mode="light"]`;
const click = (page, touch) => async (sel) => touch ? page.locator(sel).first().tap() : page.locator(sel).first().click();

async function fixture(page, { day = 3, slot = 0, weatherSeed = 4, earned = 0, finished = false, config = {} } = {}) {
  await page.evaluate(async ({ day, slot, weatherSeed, earned, finished, config }) => {
    const core = await import("./js/core/state.js");
    const growth = await import("./js/core/growth.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", day, slot, money: 26000, stamina: 75, seed: 123, weatherSeed });
    Object.assign(s.flags, { [`_morning_${day}`]: true, _errand_scout_done: true,
      _c_station_registered: true, _ch1_day2_shift_done: true, _delivery_schedule_v2: true,
      _delivery_batch_started: true, _delivery_report_done: true,
      _delivery_adam_done: true, _delivery_minto_done: true, _ev_salaryman: true,
      _tsumugi_contest_research: true, _met_tsumugi: true, _lime_contact_tsumugi: true,
      _lime_tut: 1, _lime_opened: true, _intro_sumi: true });
    s.met.sumi = s.met.adam = s.met.naru = s.met.tsumugi = true;
    Object.assign(s.affinity, { tsumugi: 9 });
    s.contacts.push("tsumugi");
    if (finished) {
      Object.assign(s.flags, { _board_starter_given: true, _board_tutorial_done: true, _kannon_growth_intro_done: true });
      (s.visitedDay ||= {}).kannon = day; // 境内の小話を読み終えた旧保存。
    }
    if (day >= 4) Object.assign(s.flags, { _tsumugi_contest_progress: true, _ev_first_practice: true });
    Object.assign(growth.ensureGrowth(), { earned, starterAccounted: finished });
    if (finished) delete s.growth.levelVersion;
    Object.assign(core.config, { textSpeed: 4, seVolume: 0, bgmVolume: 0, voiceBlip: false }, config);
    core.saveConfig(); core.save();
    (await import("./js/scenes/title.js")).showTitle();
  }, { day, slot, weatherSeed, earned, finished, config });
}

async function load(page, press) {
  await press(t("title-continue"));

}

async function snapshot(page, saved = false) {
  return page.evaluate(async (saved) => {
    const core = await import("./js/core/state.js");
    const s = saved ? core.peekSave() : core.state;
    return { day: s.day, slot: s.slot, money: s.money, stamina: s.stamina, xp: s.growth.xp,
      fire: s.growth.hidane.any, earned: s.growth.earned, nodes: [...s.growth.nodes], stats: s.stats, reel: s.reel,
      ordinaryVisit: s.spotVisits?.kannon || 0, starter: !!s.flags._board_starter_given, taught: !!s.flags._board_tutorial_done,
      intro: !!s.flags._kannon_growth_intro_done, done: !!s.flags._ch1_day3_kannon_done };
  }, saved);
}

async function freeMap(page) {
  await page.locator(map).waitFor();
  assert.equal(await page.locator(t("pin-kannon")).count(), 0);
  assert.equal(await page.locator(board).count(), 0);
  assert.equal(await page.locator(t("board-tutorial")).count(), 0);
  assert.equal(await page.locator(t("pin-tonari")).count(), 1);
  assert.equal(await page.locator(t("pin-shop")).count(), 1);
}

await sourceStageSuite("kannondo-day3", async (check) => {
  for (const [label, options] of [
    ["pc", { viewport: { width: 1280, height: 720 } }],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) {
    await check(`day3-interactive-${label}`, async (page) => {
      const press = click(page, options.hasTouch);
      await fixture(page);
      const start = await snapshot(page, true);
      await load(page, press);
      await freeMap(page);
      assert.deepEqual(await snapshot(page, true), start, "朝の参拝や行動消費なしで地図へ");
      assert.equal(await page.locator(t("hud-hidane")).isVisible(), false);
      await press(t("hud-menu"));
      await press(t("menu-close"));
      await press(t("hud-phone"));
      await press(t("phone-close"));
      await page.reload();
      await load(page, press);
      await freeMap(page);
      assert.deepEqual(await snapshot(page, true), start);
    }, options);
  }

  await check("old-night-save-keeps-courtyard-history", async (page) => {
    const press = click(page, false);
    await fixture(page, { slot: 1, earned: 6, finished: true });
    const old = await snapshot(page, true);
    await load(page, press);
    await freeMap(page);
    assert.deepEqual(await snapshot(page, true), { ...old, earned: 0 }, "旧残高を廃止して夜の行動を保持");
  });

  await check("day3-rain-goes-straight-to-map", async (page) => {
    await fixture(page, { weatherSeed: 5, config: { dotBackgrounds: false } });
    const before = await snapshot(page, true);
    await load(page, click(page, false));
    await freeMap(page);
    assert.deepEqual(await snapshot(page, true), before);
  });

  await check("day4-old-save-goes-straight-to-normal-map", async (page) => {
    const press = click(page, false);
    await fixture(page, { day: 4, earned: 6, finished: true });
    await load(page, press);
    await page.locator(map).waitFor();
    assert.equal(await page.locator(board).count(), 0);
    assert.equal((await snapshot(page, true)).done, false, "Older saves are not backfilled as completed");
    await press(t("pin-shop"));
    assert.equal(await page.locator(t("map-go")).isVisible(), true);
    assert.equal(await page.locator(t("kannon-reflect")).count(), 0);
  });

  await check("day2-rest-leads-to-day3-map-and-keeps-day3-night-story", async (page) => {
    const press = click(page, false);
    await fixture(page, { day: 2, slot: 1 });
    // Within a real game loop: the existing VN helper reads the neighboring
    // rest/night story. It does not choose map or board controls for this test.
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      window.sceneTrace = [];
      vn.vnTest.turbo = true;
      window.rememberScene = () => {
        const orig = vn.hooks.onEnter;
        vn.hooks.onEnter = (id, info) => { sceneTrace.push(id); orig?.(id, info); };
      };
    });
    await load(page, press);
    await page.locator(map).waitFor();
    await page.evaluate(() => rememberScene());
    assert.equal(await page.locator(t("pin-kannon")).count(), 0, "DAY2 still starts on its normal map");
    await press(t("pin-rest")); await press(t("map-go"));
    const home = page.locator(t("home-shisha-skip"));
    await page.waitForFunction(() => document.querySelector('[data-test="home-shisha-skip"]') || __remake.state.day === 3, null, { timeout: 60000 });
    if (await home.isVisible()) await home.click();
    await page.waitForFunction(() => __remake.state.day === 3, null, { timeout: 30000 });
    await freeMap(page);
    const trace = await page.evaluate(() => sceneTrace.slice());
    const rest = trace.findIndex(id => id.startsWith("remake_rest"));
    const gift = trace.indexOf("ch1_sumi_home_rig");
    const show = trace.indexOf("ch1_sumi_home_rig_homecoming");
    assert(!trace.includes("kannon_growth_intro"));
    assert(rest >= 0 && rest < gift && gift < show, JSON.stringify(trace));
    assert.equal((await snapshot(page)).day, 3);
    assert.equal((await snapshot(page)).slot, 0);
    await page.locator(map).waitFor();
    assert.equal((await snapshot(page, true)).done, false);
    assert.equal((await snapshot(page, true)).slot, 0);
    // L21廃止後はDAY3の固定シフトの誘いが届く。休息で昼の返信期限を過ぎる前に、実際の確認を読んで進む。
    assert.deepEqual(await page.evaluate(() => {
      const item = __remake.state.inbox.find(item => item.id === "_sumi_baito_inv_d3");
      return item && { day: item.day, sender: item.msg.sender, event: item.msg.accept_event, time: item.msg.time_slot,
        read: item.read, done: item.done, replyState: item.replyState };
    }), { day: 3, sender: "sumi", event: "__sumi_baito__", time: "noon", read: false, done: false, replyState: "waiting" });
    await press(t("pin-rest")); await press(t("map-go"));
    const reminder = page.getByRole("dialog", { name: "LIMEのお誘い", exact: true });
    await reminder.waitFor();
    assert.equal(await reminder.locator(".modal-body").textContent(),
      "スミさんからの今日のお誘い、返事は今のうちだ。");
    await press(t("venue-invite-go"));
    await page.waitForFunction(() => __remake.state.day === 3 && __remake.state.slot === 1
      && document.querySelector(".map:not(.done)"));
    await press(t("pin-rest")); await press(t("map-go"));
    await page.waitForFunction(() => sceneTrace.includes("ch1_tsumugi_work_in_progress"));
  });
}, { boardTutorial: true, acknowledgeGrowth: false });
