import assert from "node:assert/strict";
import path from "node:path";
import { assertFits, suite } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const map = ".map:not(.done):not([data-revealing='true'])";
const intro = "#vn.active .vn-text";
const board = `${t("growth-board")}[data-mode="light"]`;
const testScene = /bg_kannon_day\.(?:png|webp)/;
const rainScene = /bg_kannon_rain_day\.(?:png|webp)/;
const nightScene = /bg_kannon_night\.(?:png|webp)/;
const proof = process.env.EVIDENCE_DIR;
const click = (page, touch) => async (sel) => touch ? page.locator(sel).first().tap() : page.locator(sel).first().click();

async function screenshot(page, file) {
  if (proof) await page.screenshot({ path: path.join(proof, file), animations: "disabled" });
}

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
      (s.visitedDay ||= {}).kannon = day; // 旧式の訪問を終えていても盤専用の入口は開く
    }
    if (day >= 4) Object.assign(s.flags, { _tsumugi_contest_progress: true, _ev_first_practice: true });
    Object.assign(growth.ensureGrowth(), { earned, starterAccounted: finished });
    Object.assign(core.config, { textSpeed: 4, seVolume: 0, bgmVolume: 0, voiceBlip: false }, config);
    core.saveConfig(); core.save();
    (await import("./js/scenes/title.js")).showTitle();
  }, { day, slot, weatherSeed, earned, finished, config });
}

async function load(page, press) {
  await press(t("title-continue"));

}

async function readLinesToBoard(page, press) {
  await page.locator(intro).filter({ hasText: /観音堂/ }).waitFor();
  // 新しい行の立ち絵が用意できるまで、前の本文が残る。▼が消えた時点で送りを受け付けたと見なし、次の行を飛ばさない。
  for (const line of [/観音堂まで来た/, /本当に勝てますかね/, /情けねえ顔してんな/, /大事なことの前/, /煙の匂いがしない/, /よみがえった/, /もう一度出すなら/]) {
    await page.locator(intro).filter({ hasText: line }).waitFor();
    await page.locator("#vn.active .vn-next.show").waitFor();
    const before = await page.locator(intro).textContent();
    for (let attempt = 0; ; attempt++) {
      await press("#vn.active .vn-box");
      try {
        await page.waitForFunction((text) => {
          const shown = document.querySelector("#vn.active .vn-text");
          return shown?.textContent !== text || !document.querySelector("#vn.active .vn-next.show");
        }, before, { timeout: 400 });
        break;
      } catch (error) {
        // 場面を開いた直後の誤送り防止にかかった時だけ、▼が出たままの同じ行をもう一度押す。
        if (error.name !== "TimeoutError" || attempt === 1) throw error;
      }
    }
  }
  await page.locator(board).waitFor();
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

async function displayedTemple(page, expectation) {
  // The exact rendered layer—not just the resolver or requested asset.
  await page.waitForFunction((pattern) => {
    const layer = [...document.querySelectorAll("#bg .bg-img.show")].at(-1);
    return new RegExp(pattern).test(layer?.dataset.sceneBg || "");
  }, expectation.source);
}

async function useTutorial(page, press, label) {
  const lesson = page.locator(t("board-tutorial"));
  await lesson.waitFor();
  await page.locator(`${board}[data-art]`).waitFor();
  await assertFits(page, ".gb-tutorial-bubble, " + t("board-tutorial-next"));
  await screenshot(page, `day3-${label}-tutorial.png`);
  for (let i = 0; i < 4; i++) await press(t("board-tutorial-next"));
  assert.match(await lesson.textContent(), /光っているマスを押す/);
  const eligible = await page.locator(".gb-node.s-available").first().getAttribute("data-test");
  await press(t(eligible));
  await page.locator(".gb-tutorial-bubble h3").filter({ hasText: /^灯す$/ }).waitFor();
  await assertFits(page, ".gb-tutorial-bubble, .gb-light");
  await screenshot(page, `day3-${label}-light.png`);
  await press(t("board-light"));
  // 灯すとその場で確定して保存する（SBD168）。案内は 続けて灯す・右のパネル・絵つきの見方
  await page.locator(`${t(eligible)}[data-status="unlocked"]`).waitFor();
  for (let i = 0; i < 2; i++) await press(t("board-tutorial-next"));
  await press(t("board-tutorial-done"));
  await press(t("board-decide"));
  // Lighting saved the node; the close boundary saves the visit.
  await page.locator(map).waitFor();
  return eligible.replace(/^board-node-/, "");
}

async function openVisit(page, press, courtyard = true) {
  await press(t("pin-kannon"));
  await press(t("map-go"));
  await page.locator(t("kannon-reflect")).waitFor();
  assert.deepEqual(await page.locator("#modal.show .modal-actions button").allTextContents(),
    courtyard ? ["盤を開く", "境内で過ごす（1行動）", "戻る"] : ["盤を開く", "戻る"]);
}

await suite("kannondo-day3", async (check) => {
  for (const [label, options] of [
    ["pc", { viewport: { width: 1280, height: 720 } }],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) {
    await check(`day3-interactive-${label}`, async (page) => {
      const press = click(page, options.hasTouch);
      await fixture(page);
      const start = await snapshot(page, true);
      await load(page, press);
      await page.locator(intro).filter({ hasText: /観音堂/ }).waitFor();
      assert.equal(await page.locator(map).count(), 0, "No free-action map before the first visit");
      await displayedTemple(page, testScene);
      await screenshot(page, `day3-${label}-day-arrival.png`);
      await readLinesToBoard(page, press);
      const grant = await snapshot(page, true);
      assert.equal(grant.intro, true);
      assert.equal(grant.starter, true);
      assert.equal(grant.taught, false);
      assert.equal(grant.done, false);
      // 最初の火種は「手元が3つになるまで」（SBD153。前は6つ）
      assert.equal(grant.earned, 3);
      assert.equal(grant.fire, 3);

      // Real document reload during the board instructions: grant is checkpointed,
      // the lesson remains pending, and no second trip/second reward is finalized.
      await page.reload();
      await load(page, press);
      await page.locator(board).waitFor();
      await displayedTemple(page, testScene);
      assert.equal(await page.locator(intro).count(), 0, "Completed introduction is not replayed");
      assert.deepEqual(await snapshot(page, true), grant);
      const node = await useTutorial(page, press, label);
      const after = await snapshot(page, true);
      assert.deepEqual(after, { ...start, fire: 2, earned: 3, nodes: [node], starter: true, taught: true, intro: true, done: true });

      await press(t("hud-menu"));
      await page.locator(t("menu-close")).waitFor();
      await press(t("menu-close"));
      await press(t("hud-phone"));
      await page.locator(t("phone-close")).waitFor();
      await press(t("phone-close"));
      await openVisit(page, press);
      await displayedTemple(page, testScene);
      await assertFits(page, ".modal-box, " + t("kannon-reflect") + ", " + t("kannon-back"));
      await screenshot(page, `day3-${label}-return-choices.png`);
      if (options.hasTouch) await press(t("kannon-back")); else await page.keyboard.press("Escape");
      await page.locator(map).waitFor();
      assert.deepEqual(await snapshot(page), after, "Back leaves the entire action untouched");

      await page.reload();
      await load(page, press);
      await page.locator(map).waitFor();
      assert.equal(await page.locator(board).count(), 0);
      assert.deepEqual(await snapshot(page, true), after);
    }, options);
  }

  await check("old-night-save-can-open-an-empty-board-and-return", async (page) => {
    const press = click(page, false);
    await fixture(page, { slot: 1, earned: 6, finished: true });
    const old = await snapshot(page, true);
    await load(page, press);
    await page.locator(map).waitFor();
    await openVisit(page, press, false);
    await displayedTemple(page, nightScene);
    await screenshot(page, "old-save-pc-night-arrival.png");
    await press(t("kannon-reflect"));
    await page.locator(board).waitFor();
    assert.equal(await page.locator(t("board-tutorial")).count(), 0);
    await page.keyboard.press("Escape");
    await page.locator(map).waitFor();
    assert.deepEqual(await snapshot(page, true), old);
    assert.equal(await page.locator(t("pin-tonari")).count(), 1);
    assert.equal(await page.locator(t("pin-shop")).count(), 1);
  });

  await check("day3-rain-and-escape-offer-unfinished-tutorial-on-revisit", async (page) => {
    const press = click(page, false);
    // 雨の初訪問と再訪では、雨天差分がある現行（非ドット）背景を検証する。
    await fixture(page, { weatherSeed: 5, config: { dotBackgrounds: false } });
    await load(page, press);
    await displayedTemple(page, rainScene);
    await readLinesToBoard(page, press);
    await page.keyboard.press("Escape");
    await page.locator(map).waitFor();
    const left = await snapshot(page, true);
    assert(left.done && left.starter && !left.taught);
    assert.equal(left.fire, 3);
    await openVisit(page, press);
    await displayedTemple(page, rainScene);
    await press(t("kannon-reflect"));
    await page.locator(t("board-tutorial")).waitFor();
    await press(t("board-tutorial-next"));
    assert.doesNotMatch(await page.locator(t("board-tutorial")).textContent(), /渡しておく/);
    await press(t("board-tutorial-skip"));
    await press(t("board-close"));
    await page.locator(map).waitFor();
    assert.deepEqual(await snapshot(page, true), { ...left, taught: true });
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

  await check("day2-rest-leads-to-day3-board-and-keeps-day3-night-story", async (page) => {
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
    // 休息・卓上台の受領とお披露目・夜明け・観音堂導入を通る。本編の複数場面に単一画面の10秒を流用しない。
    await home.or(page.locator(board)).first().waitFor({ timeout: 30000 });
    if (await home.isVisible()) await home.click();
    await page.locator(board).waitFor();
    await displayedTemple(page, testScene);
    const trace = await page.evaluate(() => sceneTrace.slice());
    const rest = trace.findIndex(id => id.startsWith("remake_rest"));
    const gift = trace.indexOf("ch1_sumi_home_rig");
    const show = trace.indexOf("ch1_sumi_home_rig_homecoming");
    const arrival = trace.indexOf("kannon_growth_intro");
    assert(rest >= 0 && rest < gift && gift < show && show < arrival, JSON.stringify(trace));
    assert.equal((await snapshot(page)).day, 3);
    assert.equal((await snapshot(page)).slot, 0);
    await press(t("board-tutorial-skip"));
    await press(t("board-close"));
    await page.locator(map).waitFor();
    assert.equal((await snapshot(page, true)).done, true);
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
      "このまま行くと、スミさんからの今日のお誘いに返事しそびれそうだ……");
    await press(t("venue-invite-go"));
    await page.waitForFunction(() => __remake.state.day === 3 && __remake.state.slot === 1
      && document.querySelector(".map:not(.done)"));
    await press(t("pin-rest")); await press(t("map-go"));
    await page.waitForFunction(() => sceneTrace.includes("ch1_tsumugi_work_in_progress"));
  });
}, { boardTutorial: true, acknowledgeGrowth: false });
