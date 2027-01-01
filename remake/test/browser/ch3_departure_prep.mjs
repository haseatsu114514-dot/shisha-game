// 第3章の出発前の準備3日（VOL02・2026-11-02 オーナー「遠出する章は3日前に準備期間をあげたい」）。
// 第2章クリア後に第3章へ入った保存で、準備1日目の朝のtonari → 地元・柚ヶ谷の日常ループ3日
// （3日目の昼に耳鼻科、夜に出発前夜）→ 出発の朝の新幹線 → 東京DAY1の場面カード、を実UIで通す。
// 途中で保存→リロードし、同じ日・同じ時間帯から再開することも確認する。章頭の回想と章題は ch2_tournament が見る。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL, pickMapPin } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const arm = page => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
});
// 再開時に章の側が hooks を差し替えるので、地図が出てから仕掛ける（以後に読んだ会話を記録）。
const recordEntered = page => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  window.__entered ||= [];
  const previous = vn.hooks.onEnter;
  vn.hooks.onEnter = (id, dialogue) => { window.__entered.push(id); previous?.(id, dialogue); };
});
const entered = page => page.evaluate(() => window.__entered || []);
const mapReady = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    && document.querySelector(".map:not(.done) [data-test=pin-rest]") && !document.querySelector("#modal.show");
}, [day, slot], { timeout: 60000 });
async function go(page, pin) {
  await page.locator(dt(`pin-${pin}`)).click();
  await page.locator(dt("map-go")).click();
}
async function loadSlot(page) {
  await page.reload();
  await page.locator(dt("title-continue")).click();
  await arm(page);
}

async function seed(page, { regulars = false } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async regulars => {
    const core = await import("./js/core/state.js");
    const progress = await import("./js/chapters/ch3-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 2, day: 28, slot: 0, phase: "cleared", money: 30000, stamina: 100, weatherSeed: 5,
      contacts: ["sumi"] });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true,
      _ch2_preparation_started: true, _lime_opened: true, _lime_tut: 1,
      _ch2_tournament: { stage: "complete", attempts: 1, history: [{ rank: 1, total: 88 }] } };
    for (const who of ["ageha", "kumicho", "kuraudo", "hajime", "sumi"]) value.flags[`_intro_${who}`] = true;
    Object.assign(value.met, { ageha: true, kumicho: true, kuraudo: true });
    // 地元の常連（N3a）: 第1章でEDENに一度通った保存（初対面の固有会話の後。LIMEの交換前なので誘いは来ない）。
    // 好感度は2本目の段階会話（♥1）に届かない値にし、地図の「！」が送り出しの会話だけから付くようにする。
    if (regulars) {
      Object.assign(value.met, { adam: true });
      Object.assign(value.story, { adam: 1 });
      Object.assign(value.visits, { adam: 1 });
      value.affinity.adam = 4;
      value.flags._spot_guide_adam = true;
    }
    if (!progress.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
    // 章頭の回想・調べもの・章題は ch2_tournament が見る。ここは準備1日目の朝のtonariから。
    value.flags._ch3_prep.step = 3;
    value.flags._ch3_intro.titleSeen = true;
    // 出発の朝までを確かめる。東京の日常ループ（版3）の始まりは ch3_tokyo_daily が見るので、ここは東京DAY1の場面カードで止める。
    value.flags._ch3_intro.routeVersion = 2;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig();
    Object.assign(core.state, value);
    core.save();
  }, regulars);
}

await sourceStageSuite("ch3-departure-prep", async check => {
  await check("three-prep-days-at-home-then-shinkansen-to-tokyo-day-one", async page => {
    await seed(page);
    await loadSlot(page);
    // 準備1日目の朝: スミさんの段取りの後、地元の地図（日常ループ）。
    await mapReady(page, { day: 29, slot: 0 });
    let state = await get(page);
    assert.deepEqual([state.chapter, state.phase, state.flags._ch3_prep.step, state.flags._ch3_prep.departed], [3, "daily", 4, false]);
    await recordEntered(page);
    let hud = await page.locator(".hud").innerText();
    assert.match(hud, /出発まで/);
    assert.match(hud, /あと3日/);
    assert.match(hud, /1\s*\/\s*3/);
    assert.equal(await page.locator(dt("pin-tonari")).count(), 1, "The home map is the hometown");
    // 1日目: 家で二度休む → 夜 → 翌朝。
    await go(page, "rest");
    await mapReady(page, { day: 29, slot: 1 });
    await go(page, "rest");
    await mapReady(page, { day: 30, slot: 0 });
    state = await get(page);
    assert.equal(state.flags._ch3_prep.departed, false);
    assert.match(await page.locator(".hud").innerText(), /あと2日/);
    // 2日目の昼で保存→リロード→同じ日・時間帯から再開（準備の地図のまま）。
    await loadSlot(page);
    await mapReady(page, { day: 30, slot: 0 });
    assert.equal((await get(page)).flags._ch3_prep.step, 4);
    await recordEntered(page);
    await go(page, "rest");
    await mapReady(page, { day: 30, slot: 1 });
    await go(page, "rest");
    // 3日目（東京へ発つ前の日）: 朝に耳鼻科で昼の行動を使い、夜の行動が一つ残る。
    await mapReady(page, { day: 31, slot: 1 });
    state = await get(page);
    assert.equal(state.flags._ch3_prep_clinic, true, "The clinic uses the last day's noon");
    assert((await entered(page)).includes("ch3_prep_clinic"));
    assert.match(await page.locator(".hud").innerText(), /あと1日/);
    await go(page, "rest");
    // 出発前夜のtonari → 出発の朝の新幹線 → 東京DAY1の場面カード。
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_opening"]').waitFor({ timeout: 60000 });
    state = await get(page);
    assert.equal(state.flags._ch3_prep_farewell, true);
    for (const id of ["ch3_prep_farewell", "ch3_train_departure", "ch3_train_arrival"]) assert((await entered(page)).includes(id), id);
    assert.equal((await entered(page)).filter(id => id === "ch3_childhood_opening").length, 0, "The childhood memory does not replay at departure");
    assert.deepEqual([state.day, state.slot, state.phase], [32, 0, "opening"]);
    assert.equal(state.flags._ch3_prep.departed, true);
    assert.equal(state.flags._ch3_intro.startDay, 32, "Tokyo DAY1 is the departure morning");
    assert.equal(state.flags._ch3_intro.stage, 0);
    assert.equal(state.flags._ch2_region, "home");
    assert.match(await page.locator('[data-test="ch3-intro-scene"]').innerText(), /DAY 1/);
  });

  await check("hiyori-tonari-before-tokyo-without-title-warmup", async page => {
    await seed(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.state;
      // 出発準備の2日目・夜。第2章までに仕事の相談と質問を読了、ピーチの話はまだ。
      Object.assign(s, { phase: "daily", day: 30, slot: 1, contacts: ["sumi", "hiyori"] });
      Object.assign(s.met, { hiyori: true, rio: true, sumi: true });
      s.flags._ch3_prep.step = 4;
      s.flags._ch3_intro.routeVersion = 3;
      Object.assign(s.flags, { _morning_30: true, _vertical_map_tutorial_done: true, _intro_hiyori: true,
        _hiyori_meeting_done: true, _hiyori_sumi_message_done: true, _hiyori_message_delivered: true,
        _hiyori_cracks_done: true, _hiyori_clockout_done: true, _hiyori_tonari_return_done: true,
        _hiyori_tonari_followup_done: true, _hiyori_tonari_afterwork_done: true, _hiyori_real_self_known: true,
        _hiyori_work_talk_done: true, _hiyori_bond_question_done: true });
      s.affinity.hiyori = 65;
      s.romanceChoices.bond_q1_hiyori = { char: "hiyori", value: 1 };
      core.save();
    });
    await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
    // 省データでもタイトルで台本を先読みする（#5636）。先読みが落ちた「温まっていない」状態を作ってから続ける。
    let requests = 0, titleRequests = 0, atTitle = true;
    await page.route("**/hiyori.json*", route => {
      if (atTitle) { titleRequests++; return route.fulfill({ status: 503 }); }
      requests++;
      return route.continue();
    });
    await page.reload();
    await page.locator(dt("vt-title-continue")).waitFor();
    for (let i = 0; i < 100 && !titleRequests; i++) await page.waitForTimeout(50);
    await page.waitForTimeout(300);
    assert.equal(titleRequests, 1, "タイトルの先読みは一度だけで、再取得しない");
    atTitle = false;
    await page.locator(dt("vt-title-continue")).tap();
    await arm(page);
    await pickMapPin(page, "tonari");
    assert.equal(await page.evaluate(() => !!window.__remake.DB.dialogues.hiyori_tokyo_contact?.lines.length), true);
    await page.locator(dt("vt-a")).tap();
    await page.locator(dt("vt-tonari-customer")).tap();
    await page.waitForFunction(() => window.__remake.state.slot !== 1 || window.__remake.state.day !== 30);
    const state = await get(page);
    assert.equal(state.flags._hiyori_peach_talk_done, true, "出発前の会話が通常の一服に化けない");
    assert.equal(state.flags._hiyori_bond_finale_done, true);
    assert.equal(requests, 1, "通話と出発前の相席で同じファイルを二度読まない");
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: `${baseURL}?look=vertical`, pageReadySelector: dt("vt-title-continue"),
    ignoreFailedResource: failure => /^503 .*\/hiyori\.json(?:\?|$)/.test(failure) });
  // N3a: 準備期間の来店で、地元の常連が一度だけ送り出しの会話をする（2回目はいつもの来店）。
  await check("hometown-regular-send-off-talk-once", async page => {
    await seed(page, { regulars: true });
    await loadSlot(page);
    await mapReady(page, { day: 29, slot: 0 });
    await recordEntered(page);
    assert.equal(await page.locator(`${dt("pin-adam")} .evt-badge.story`).count(), 1, "EDEN shows that there is something new");
    await go(page, "adam");
    await mapReady(page, { day: 29, slot: 1 });
    let state = await get(page);
    assert.equal(state.flags._talk_seen_ch3_prep_adam, true);
    assert((await entered(page)).includes("ch3_prep_adam"), "EDEN: the send-off talk");
    assert(!(await entered(page)).includes("venue_adam_day"), "The talk has its own arrival, so no shop greeting first");
    assert.equal(state.visits.adam, 2, "an ordinary paid visit");
    assert.equal(state.money, 30000 - 3000);
    // 一店に一日一回。次の日にもう一度通うと、送り出しの会話は読み直さない（段階会話などいつもの来店）。
    await go(page, "rest");
    await mapReady(page, { day: 30, slot: 0 });
    await go(page, "adam");
    await mapReady(page, { day: 30, slot: 1 });
    state = await get(page);
    assert.equal((await entered(page)).filter(id => id === "ch3_prep_adam").length, 1, "read once");
    assert.equal(state.visits.adam, 3);
  });
});
