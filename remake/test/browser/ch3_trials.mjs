// 第3章の回復後の試作（#1654）を本番の場面カードから通す。制作→講評→カードへ戻り、本筋の予定は進めない。
import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

const t = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));

async function seed(page, sceneId) {
  await page.evaluate(async sceneId => {
    const core = await import("./js/core/state.js");
    const p = await import("./js/chapters/ch3-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 2, day: 25, /* 準備3日の後の東京DAY1が従来どおり通算29日 */ phase: "cleared", money: 20000, stamina: 80 });
    value.stats = { technique: 20, sense: 20, guts: 20, charm: 20, insight: 20 };
    value.flags = { _elapsed_calendar: true, _ch2_cleared: true,
      _ch2_read_ch2_tournament_ageha_heart: true, _ch2_tournament: { stage: "complete" } };
    if (!p.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
    // 出発前の準備3日（VOL02）を過ごした出発の朝から始める（準備の3日は ch3_departure_prep で遊ぶ）。
    value.day += 3;
    if (!p.departChapterThree(value)) throw new Error("Departure failed");
    value.flags._ch3_intro.routeVersion = 2; // 場面カードの東京（作業中の旧セーブの行程）を確かめる
    Object.assign(value.flags._ch3_intro, { titleSeen: true, prologueStep: 4 });
    for (;;) {
      const free = p.chapterThreeFreeTime(value);
      if (free) { p.completeChapterThreeFreeTime(value, free.id); continue; }
      const scene = p.chapterThreeScenes(value)[value.flags._ch3_intro.stage];
      if (scene.id === sceneId) break;
      if (!p.completeChapterThreeScene(value, scene.id)) throw new Error(`Blocked at ${scene.id}`);
    }
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save(); core.requestResumeOnBoot();
  }, sceneId);
  await page.reload();
  await page.locator(t("ch3-intro-scene")).waitFor();
}

/** 会話は通常の文字送りで読み、制作は自動操作に任せる。カードへ戻るまで続ける。 */
async function finishTrial(page) {
  await page.locator(t("ch3-intro-trial")).waitFor({ state: "detached" });
  for (let i = 0; i < 600; i++) {
    if (await page.locator(t("ch3-intro-scene")).count()) return;
    if (await page.locator("#vn.active").count()) await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
  }
  throw new Error("Trial did not return to the scene card");
}

await sourceStageSuite("ch3-trials", async check => {
  await check("before-recovery-has-no-trial", async page => {
    await seed(page, "ch3_ayatori_advice");
    assert.equal(await page.locator(t("ch3-intro-trial-open")).count(), 0);
  });

  for (const [id, auto] of [["steve", "good"], ["ayatori", "good"]]) await check(`trial-${id}-${auto}`, async page => {
    await seed(page, "ch3_volk_first");
    const before = await get(page);
    assert.match(await page.locator(t("ch3-intro-trial-open")).innerText(), /（2）/);
    await page.locator(t("ch3-intro-trial-open")).click();
    await page.locator(t(`ch3-intro-trial-${id}`)).waitFor();
    assert.deepEqual(await get(page), before, "Opening the workbench changed the save");
    await page.evaluate(async auto => { (await import("./js/craft/session.js")).craftTest.auto = auto; }, auto);
    await page.locator(t(`ch3-intro-trial-${id}`)).click();
    await finishTrial(page);
    const after = await get(page);
    const record = after.flags[`_ch3_trial_${id}`];
    assert.equal(record.practiceDone, true);
    assert.equal(record.feedbackRead, true);
    assert(["good", "rough", "failed"].includes(record.result));
    assert.equal(after.flags._ch3_intro.stage, before.flags._ch3_intro.stage, "A trial advanced the story");
    assert.equal(after.day, before.day); assert.equal(after.slot, before.slot);
    assert.equal(after.flags._craft_practice_runs.at(-1).kind, id === "steve" ? "ch3_trial_care" : "ch3_trial");
    assert.match(await page.locator(t("ch3-intro-trial-open")).innerText(), /（1）/, "A finished trial stayed on the card");
    await page.locator(t("ch3-intro-trial-open")).click();
    await page.locator(t(`ch3-intro-trial-${id === "ayatori" ? "steve" : "ayatori"}`)).waitFor();
    assert.equal(await page.locator(t(`ch3-intro-trial-${id}`)).count(), 0);
    await page.locator(t("ch3-intro-trial-back")).click();
    await page.locator(t("ch3-intro-scene")).waitFor();
  });

  for (const auto of ["good", "bad"]) await check(`mandatory-service-${auto}-finishes-without-private-resources`, async page => {
    await seed(page, "ch3_ayatori_mukai_visit");
    await page.evaluate(async auto => {
      const core = await import("./js/core/state.js");
      Object.assign(core.state, { money: 0, stamina: 1, flavorStock: {}, staffStock: {} });
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true; vn.vnTest.choose = () => 1;
      (await import("./js/craft/session.js")).craftTest.auto = auto;
    }, auto);
    const before = await get(page);
    await page.locator(t("ch3-intro-continue")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_intro.work?.service?.feedbackRead, null, { timeout: 60000 });
    const after = await get(page);
    assert.equal(after.flags._ch3_intro.work.service.order, "pace");
    assert.equal(after.flags._ch3_intro.work.service.careDone, true);
    assert.equal(after.flags._ch3_intro.work.service.result, auto === "bad" ? "rough" : "good");
    for (const key of ["money", "stamina", "flavorStock", "staffStock", "stats", "affinity", "flavorMastery"])
      assert.deepEqual(after[key], before[key], `Mandatory service changed ${key}`);
    assert.equal(after.flags._craft_practice_runs?.length, before.flags._craft_practice_runs?.length);
    assert.equal(after.flags._ch3_intro.stage, before.flags._ch3_intro.stage + 1);
  });

  await check("mandatory-service-feedback-reloads-without-repeating-the-adjustment", async page => {
    await seed(page, "ch3_ayatori_mukai_visit");
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
      (await import("./js/craft/session.js")).craftTest.auto = "good";
      const previous = vn.hooks.onEnter;
      vn.hooks.onEnter = (id, dialogue) => {
        previous?.(id, dialogue);
        if (id === "ch3_ayatori_mukai_served") vn.vnTest.turbo = false;
      };
    });
    await page.locator(t("ch3-intro-continue")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_intro.work?.service?.careDone, null, { timeout: 60000 });
    const before = await get(page);
    assert.equal(before.flags._ch3_intro.work.service.feedbackRead, undefined);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.save(); core.requestResumeOnBoot();
    });
    await page.reload();
    await page.locator(t("ch3-intro-scene")).waitFor();
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true;
      const previous = vn.hooks.onEnter; window.__serviceReads = [];
      vn.hooks.onEnter = (id, dialogue) => { window.__serviceReads.push(id); previous?.(id, dialogue); };
    });
    await page.locator(t("ch3-intro-continue")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_intro.work?.service?.feedbackRead);
    const after = await get(page);
    assert.deepEqual(after.flags._ch3_intro.work.service.adjustment, before.flags._ch3_intro.work.service.adjustment);
    assert.deepEqual(await page.evaluate(() => window.__serviceReads), ["ch3_ayatori_mukai_served"]);
    assert.equal(await page.locator(".bench:not(.done)").count(), 0);
  });
});
