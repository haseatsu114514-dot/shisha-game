// #577: 実VN・店舗入口・共通予定・実SAVE/LOADで新規と旧保存を分ける。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL, pickMapPin } from "./support.mjs";
const t = id => `[data-test="${id}"]`;
const touch = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };

async function setup(page, { rumor = false, legacy = false, met = false } = {}) {
  await page.evaluate(async ({ rumor, legacy, met }) => {
    window.A = {
      core: await import("./js/core/state.js"), vn: await import("./js/vn/engine.js"),
      daily: await import("./js/daily/hiyori.js"), route: await import("./js/core/hiyori-route.js"),
      bar: await import("./js/daily/axe-bar.js"), discovery: await import("./js/daily/axe-bar-discovery.js"),
      spots: await import("./js/daily/spots.js"), map: await import("./js/daily/map.js"),
      access: await import("./js/daily/spot-access.js"), people: await import("./js/daily/spot-people.js"),
      ui: await import("./js/core/ui.js"), bus: await import("./js/core/bus.js"), lines: [], result: null,
    };
    const s = A.core.newGame(); Object.assign(s, { phase: "daily", day: 5, slot: 1, money: 12000, stamina: 80, seed: 131 });
    // スミさんとBARのマキは本人が話す。既知の話し手として固定し、ひよりの面識だけを検査する。
    for (const id of ["sumi", "maki"]) { s.met[id] = true; s.flags[`_intro_${id}`] = true; }
    if (rumor) s.flags._axe_bar_rumor_done = true;
    if (met) { s.met.hiyori = true; s.flags._hiyori_meeting_done = true; }
    if (legacy) { s.schema = 15; A.core.save(); A.core.load(); }
    A.core.config.textSpeed = 4; A.core.config.bgmVolume = 0;
    A.core.config.skipSeenOnly = false; // 未読の台詞も SKIP で送る（既定は既読のみ・#4194）
    A.vn.vnTest.turbo = false;
    A.vn.hooks.onLine = (id, line) => A.lines.push({ id, text: line.text, speaker: line.speaker });
    A.core.save();
  }, { rumor, legacy, met });
}
const resources = page => page.evaluate(() => {
  const s = A.core.state;
  return structuredClone({ money: s.money, stamina: s.stamina, slot: s.slot, stats: s.stats, met: s.met,
    affinity: s.affinity, contacts: s.contacts, story: s.story, visitedDay: s.visitedDay,
    lovers: s.lovers, records: s.flags._axe_bar_records, encounter: s.flags._hiyori_encounter_day,
    formal: s.flags._hiyori_meeting_done, memories: s.relationshipMemories });
});
async function finishScene(page, mode = "normal") {
  // SKIP は場面をまたいで入ったまま（#4228）。前の場面から入っていれば、会話画面が見える前に読み終わることがあるので、
  // 読み終わりだけを待つ（続く検査が次の画面を待つ）
  if (mode === "skip" && await page.evaluate(() => !!document.querySelector('[data-test="vn-skip"].on'))) {
    await page.waitForFunction(() => !A.vn.isPlaying(), null, { timeout: 45000 });
    return;
  }
  await page.locator("#vn.active").waitFor();
  if (mode === "auto" || mode === "skip") {
    const button = page.locator(t(mode === "auto" ? "vn-auto" : "vn-skip"));
    if (!await button.evaluate(n => n.classList.contains("on"))) await button.click();
    await page.waitForFunction(() => !A.vn.isPlaying(), null, { timeout: 45000 });
    return;
  }
  const deadline = Date.now() + 30000;
  while (await page.evaluate(() => A.vn.isPlaying())) {
    assert(Date.now() < deadline, "VN normal input timed out");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(100);
  }
}
async function beginSighting(page) {
  await page.evaluate(() => { A.abort = new AbortController(); A.result = null; A.flow = A.bar.visitAxeBar({ signal: A.abort.signal }).then(r => A.result = r); });
  await page.locator("#vn.active").waitFor();
}

await sourceStageSuite("axe-bar-discovery", async check => {
  for (const [device, options, mode] of [["pc", {}, "normal"], ["touch", touch, "skip"], ["auto", {}, "auto"]]) {
    await check(`${device}-rumor-sighting-next-day`, async page => {
      if (device === "touch") {
        // 省データでもタイトルで小さい台本を先読みする（#5636）。その先読みが落ちた状態から、開始後の台本取得を確かめる。
        let titleRequests = 0;
        await page.route("**/hiyori.json*", route => { titleRequests++; return route.fulfill({ status: 503 }); });
        await page.reload();
        await page.locator(t("title-new")).waitFor();
        for (let i = 0; i < 100 && !titleRequests; i++) await page.waitForTimeout(50);
        await page.waitForTimeout(300);
        await page.unroute("**/hiyori.json*");
        assert.equal(titleRequests, 1, "省データでもタイトルでひよりの台本を一度だけ先読みする");
        assert.equal(await page.evaluate(() => !!window.__remake.DB.hiyori?.route), false, "先読みが落ちた時はタイトルでひよりを持たない");
      }
      await setup(page);
      const before = await resources(page);
      const locked = await page.evaluate(async () => {
        const spot = A.spots.spotById("axe_bar");
        A.flow = A.map.chooseSpot();
        return { unlocked: A.spots.isUnlocked(spot), why: A.access.spotAvailability(spot).why,
          direct: await A.bar.visitAxeBar(), location: A.daily.hiyoriShopLocation() };
      });
      assert.deepEqual(locked, { unlocked: false, why: "locked", direct: false, location: null });
      // chooseSpot は背景などの準備を待ってから地図を開く。地図が出てから確かめ、中断も成功したことを確かめる。
      await page.locator(".map:not(.done)").waitFor();
      // #780: 未発見の施設は「？？？」でも出さず、地図にピンを作らない。
      assert.equal(await page.locator(t("pin-axe_bar")).count(), 0);
      assert.equal(await page.evaluate(() => A.map.interruptMap("__lime__")), true, "LIME must interrupt the open map");
      await page.evaluate(() => { A.result = null; A.flow = A.daily.meetHiyoriAtTonari().then(r => A.result = r); });
      await finishScene(page, mode);
      assert.equal(await page.evaluate(() => A.result), true);
      assert.deepEqual(await resources(page), before, "噂だけで面識・関係・報酬を付けない");
      assert.equal(await page.evaluate(() => A.core.state.flags._axe_bar_rumor_done), true);
      // 地図の実ボタンから、無料のBAR入口へ接続。
      await page.evaluate(() => { A.result = null; A.flow = A.map.chooseSpot().then(id => id === "axe_bar" && A.bar.visitAxeBar()).then(r => A.result = r); });
      // #780: 新ピンの解錠演出中は選択を受け付けない。新ピンを含む地図の演出が終わるまで待つ。
      await page.locator(`.map:not(.done):not([data-revealing="true"]) ${t("pin-axe_bar")}`).waitFor();
      await page.locator(t("pin-axe_bar")).click(); await page.locator(t("map-go")).click();
      await finishScene(page, mode);
      await page.locator(t("axe-bar-back")).waitFor();
      assert.equal(await page.locator('.cutin[data-char="hiyori"]').count(), 0);
      assert.equal(await page.evaluate(() => A.lines.some(l => l.id === "axe_bar_sighting" && l.speaker === "hiyori")), false);
      assert.deepEqual(await resources(page), before, "無料目撃で料金・行動・能力・通常交流を進めない");
      const sameDay = await page.evaluate(async () => {
        const s = A.core.state;
        const saved = A.core.peekSave();
        return { sighting: s.flags._axe_bar_sighting_done, day: s.flags._axe_bar_sighting_day,
          chapter: s.flags._axe_bar_sighting_chapter, stored: saved.flags._axe_bar_sighting_done,
          meeting: A.route.hiyoriEventStatus("meeting"), location: A.daily.hiyoriShopLocation(),
          bypass: await A.daily.playHiyoriEvent("meeting") };
      });
      assert.deepEqual(sameDay, { sighting: true, day: 5, chapter: 1, stored: true, meeting: "prerequisites", location: null, bypass: false });
      await page.locator(t("axe-bar-back"))[device === "touch" ? "tap" : "click"]();
      await page.waitForFunction(() => A.result !== null);
      assert.equal(await page.evaluate(() => A.result), false, "無料帰還は有料プレイの完走ではない");
      await page.evaluate(async () => {
        A.core.saveToSlot("suien_remake_slot1"); A.core.newGame(); A.core.loadFromSlot("suien_remake_slot1"); A.core.save(); A.core.load();
        const s = A.core.state;
        s.day = 6; s.slot = 0;
        if (A.daily.hiyoriShopLocation()) throw Error("The first meeting appeared during the day");
        s.slot = 1;
        if (!A.daily.hiyoriShopLocation()) s.day++;
        const location = A.daily.hiyoriShopLocation();
        if (!location) throw Error("No first meeting was scheduled in the two nights after the sighting");
        const spot = A.spots.spotById(location);
        A.vn.vnTest.turbo = true;
        A.result = null; A.flow = A.daily.visitHiyoriAtShop(spot).then(r => A.result = r);
      });
      await page.waitForFunction(() => A.result !== null, null, { timeout: 30000 });
      assert.equal(await page.evaluate(() => A.result), true);
      assert.equal(await page.evaluate(() => A.core.state.flags._hiyori_meeting_done), true);
      assert.equal(await page.evaluate(() => A.core.state.met.hiyori), true);
      assert.equal(await page.evaluate(() => A.lines.some(l => l.id === "hiyori_meeting" && /どこかで見たような/.test(l.text))), true);
    }, device === "touch"
      ? { ...options, ignoreFailedResource: failure => /^503 .*\/hiyori\.json(?:\?|$)/.test(failure) } : options);
  }

  for (const reason of ["abort", "state", "day", "slot", "chapter", "screen", "pagehide"]) {
    await check(`sighting-${reason}-does-not-commit`, async page => {
      await setup(page, { rumor: true });
      const before = await resources(page);
      await beginSighting(page);
      const expected = await page.evaluate(reason => {
        A.oldOwner = A.core.state;
        if (reason === "abort") A.abort.abort();
        if (reason === "state") {
          const s = A.core.newGame(); Object.assign(s, { phase: "daily", day: 9, slot: 1, money: 7654 });
          A.core.saveToSlot("suien_remake_slot2"); A.core.loadFromSlot("suien_remake_slot2");
        }
        if (["day", "slot", "chapter"].includes(reason)) { A.core.state[reason]++; A.bus.emit("hud"); }
        if (reason === "screen") A.ui.showScreen("home", document.createElement("div"));
        if (reason === "pagehide") window.dispatchEvent(new Event("pagehide"));
        return JSON.stringify(A.core.state);
      }, reason);
      await page.waitForFunction(() => A.result !== null);
      assert.equal(await page.evaluate(() => A.result), false);
      assert.equal(await page.evaluate(() => A.oldOwner.flags._axe_bar_sighting_done), undefined);
      assert.equal(await page.evaluate(() => JSON.stringify(A.core.state)), expected, "破棄された目撃が現在の保存へ書き戻さない");
      if (!["state", "day", "slot", "chapter"].includes(reason)) assert.deepEqual(await resources(page), before);
    });
  }
  // 省データ・未キャッシュの「つづきから」。先読みが落ちても、地図で示した店と相席の精算を一致させる。
  for (const [chapter, sighted] of [[1, true], [2, true], [1, false]]) {
    await check(`ch${chapter}-resume-${sighted ? "first-meeting" : "before-sighting"}`, async page => {
      const day = chapter === 1 ? 6 : 16;
      await page.evaluate(async ({ chapter, sighted, day }) => {
        const core = await import("./js/core/state.js");
        const s = core.newGame();
        // 翌晩にEDENが相席先になる固定seed。目撃前の対照でも同じ行動を選ぶ。
        Object.assign(s, { chapter, day, slot: 1, phase: "daily", money: 42000, stamina: 80, weatherSeed: 5,
          seed: chapter === 1 ? 142 : 172, contacts: ["sumi"] });
        Object.assign(s.flags, { _vertical_map_tutorial_done: true, [`_morning_${day}`]: true, _errand_scout_done: true,
          _delivery_adam_done: true, _delivery_minto_done: true, _lime_tut: 1, _lime_opened: true, _c_station_registered: true,
          _axe_bar_rumor_done: true });
        if (sighted) Object.assign(s.flags, { _axe_bar_sighting_done: true, _axe_bar_sighting_day: day - 1, _axe_bar_sighting_chapter: chapter });
        if (chapter === 2) Object.assign(s.flags, { _ch1_cleared: true, _elapsed_calendar: true, _ch2_day1: { startDay: 15, stage: "complete" },
          _ch2_morning_departed: day, _ch2_region: "home", _ch2_preparation_started: true, _ch2_preview_seen: true });
        for (const id of ["sumi", "naru", "minto", "adam", "maki"]) {
          s.met[id] = s.flags[`_intro_${id}`] = s.flags[`_spot_guide_${id}`] = s.flags[`known_name_${id}`] = true;
        }
        Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false, fastDaily: true });
        core.saveConfig(); core.save();
      }, { chapter, sighted, day });
      // 省データでもタイトルで小さい台本を一度だけ先読みする（#5636）。その先読みが落ちた後の「つづきから」で、
      // 入口の最初の取得も落ちる場合を確かめる。先読みの時機に左右されないよう、先読みの失敗を待ってから続ける。
      let requests = 0, titleRequests = 0, atTitle = true;
      await page.route("**/hiyori.json*", route => {
        ++requests;
        if (atTitle) { titleRequests++; return route.fulfill({ status: 503 }); }
        return requests - titleRequests === 1 ? route.fulfill({ status: 503 }) : route.continue();
      });
      await page.reload();
      await page.locator(t("vt-title-continue")).waitFor();
      for (let i = 0; i < 100 && !titleRequests; i++) await page.waitForTimeout(50);
      await page.waitForTimeout(300);
      assert.equal(titleRequests, 1, "タイトルの先読みは一度だけで、再取得しない");
      atTitle = false;
      await page.locator(t("vt-title-continue")).tap();
      await page.evaluate(() => { window.__remake.vnTest.turbo = true; window.__remake.vnTest.choose = () => 0; });
      const retry = page.locator(t(`vt-ch${chapter}-hiyori-retry`)), pin = page.locator(t("vt-pin-adam"));
      await retry.or(pin).first().waitFor();
      // 先読み中なら同じ古い通信で失敗するので再試行。先読み失敗後なら、入口の再取得で成功する。
      if (await retry.isVisible()) {
        assert(sighted, "目撃前なら再取得の確認を出さない");
        await retry.tap();
      }
      await pickMapPin(page, "adam");
      assert.equal((await pin.getAttribute("aria-label")).includes("見知らぬ客"), sighted);
      const result = () => page.evaluate(() => {
        const s = window.__remake.state;
        return [s.day, s.slot, s.money, !!s.met.hiyori, !!s.flags._hiyori_meeting_done];
      });
      assert.deepEqual(await result(), [day, 1, 42000, false, false]);
      await page.locator(t("vt-a")).tap();
      await page.waitForFunction(() => window.__remake.state.slot === 2, null, { timeout: 30000 });
      assert.deepEqual(await result(), [day, 2, 39000, sighted, sighted]);
      assert.equal(requests - titleRequests, sighted ? 2 : 1, "必要な時だけ再取得する");
    }, { ...touch, viewport: chapter === 1 ? { width: 390, height: 844 } : { width: 320, height: 568 },
      pageEntry: `${baseURL}?look=vertical`, pageReadySelector: t("vt-title-continue"),
      ignoreFailedResource: failure => /^503 .*\/hiyori\.json(?:\?|$)/.test(failure) });
  }
  await check("no-money-free-sighting-and-reentry", async page => {
    await setup(page, { rumor: true });
    await page.evaluate(() => { A.core.state.money = 0; });
    const before = await resources(page);
    await beginSighting(page); await finishScene(page, "skip");
    await page.locator(t("axe-bar-back")).waitFor();
    assert.equal(await page.locator(t("axe-bar-practice")).isDisabled(), true);
    assert.equal(await page.locator(t("axe-bar-league")).isDisabled(), true);
    assert.deepEqual(await resources(page), before, "資金不足でも目撃は無料で完読できる");
    await page.locator(t("axe-bar-back")).click(); await page.waitForFunction(() => A.result !== null);
    await page.evaluate(() => { A.core.state.day++; A.result = null; A.flow = A.bar.visitAxeBar().then(r => A.result = r); });
    await page.locator(t("axe-bar-back")).waitFor();
    assert.equal(await page.evaluate(() => A.vn.isPlaying()), false);
    assert.equal(await page.evaluate(() => A.core.state.flags._axe_bar_sighting_day), 5, "再入店で目撃日を上書きしない");
    await page.locator(t("axe-bar-back")).click();
  });
  await check("rumor-abort-and-legacy-no-backfill", async page => {
    await setup(page);
    await page.evaluate(() => { A.abort = new AbortController(); A.result = null; A.flow = A.discovery.playAxeBarRumor({ signal: A.abort.signal }).then(r => A.result = r); });
    await page.locator("#vn.active").waitFor(); await page.evaluate(() => A.abort.abort());
    await page.waitForFunction(() => A.result !== null);
    assert.equal(await page.evaluate(() => A.core.state.flags._axe_bar_rumor_done), undefined);
    await setup(page, { legacy: true });
    assert.equal(await page.evaluate(() => A.spots.isUnlocked(A.spots.spotById("axe_bar"))), true);
    assert.equal(await page.evaluate(() => A.route.hiyoriEventStatus("meeting")), "ready");
    await page.evaluate(() => { A.vn.vnTest.turbo = true; A.result = null; A.flow = A.daily.playHiyoriEvent("meeting").then(r => A.result = r); });
    await page.waitForFunction(() => A.result !== null, null, { timeout: 30000 });
    assert.equal(await page.evaluate(() => A.result), true);
    assert.equal(await page.evaluate(() => A.lines.some(l => /どこかで見たような/.test(l.text))), false);
    assert.equal(await page.evaluate(() => A.core.state.flags._axe_bar_sighting_done), undefined);
    await page.evaluate(() => { A.result = null; A.flow = A.bar.visitAxeBar().then(r => A.result = r); });
    await page.locator(t("axe-bar-back")).waitFor();
    assert.equal(await page.evaluate(() => A.vn.isPlaying()), false, "対面済みの旧保存へ目撃を後付けしない");
    await page.locator(t("axe-bar-back")).click();
  });
}, {
  // タッチの実来店はタイトルの先読みなしで通し、開始後の台本取得から翌晩の初対面まで確かめる。
  initScript: () => {
    if (navigator.maxTouchPoints) Object.defineProperty(navigator.connection, "saveData", { value: true });
  },
});
