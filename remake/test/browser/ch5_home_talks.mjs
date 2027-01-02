// 第5章の最初の来店で一度だけ読む会話（N3・chapters/ch5-first-talks.js）を、実際の地図の来店で確かめる。
// 柚ヶ谷: 侠煙堂の最初の来店は第2章の後日談（世界大会の後の版）→ 貴方ノ為ノ此ノ煙。 の最初の来店はクラウドの会話 → 次の日の神崎の店は
// 第5章の小会話（昼のあいさつ＋巡回）。地元: EDEN の最初の来店は任意場面「二つのダブルアップル」、次の日のEDENがアダムの会話。
// 代金・好感度（第5章の通い +5）・回数は元の店の来店と同じ。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL, pickMapPin } from "./support.mjs";
import { travelToCity } from "./station_helpers.mjs";

const enableDataSaver = () => Object.defineProperty(navigator.connection, "saveData", { value: true });
const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const mapReady = (page, { day, slot, region = "home" } = {}) => page.waitForFunction(([day, slot, region]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    // 新しく出た行き先の演出中は選べないので、終わるまで待つ
    && document.querySelector(`.map:not(.done):not([data-revealing="true"])[data-region="${region}"] [data-test=station-open], .map:not(.done):not([data-revealing="true"])[data-region="${region}"] [data-test=pin-tonari]`)
    && !document.querySelector("#modal.show");
}, [day, slot, region], { timeout: 60000 });
// 来店の会話の文（VNのログ）。来店の前にログを空にしてから読む。
const clearLog = page => page.evaluate(async () => (await import("./js/vn/engine.js")).clearLog());
const logText = page => page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text).join("\n"));
async function visit(page, pin) {
  await clearLog(page);
  await page.locator(dt(`pin-${pin}`)).click();
  await page.locator(dt("map-go")).click();
}

async function seed(page, { level = 1, region = "home", met = {}, read = {}, affinity = {}, flags = {}, romanceChoices = {}, finales = {} } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ level, region, met, read, affinity, flags, romanceChoices, finales }) => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 5, day: 51, slot: 0, phase: "daily", money: 50000, stamina: 100,
      weatherSeed: 5, lovers: [], contacts: ["sumi"] });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
      _ch2_preparation_started: true, _ch2_region: region, _lime_opened: true, _lime_tut: 1,
      _ch5: { startDay: 51, stage: 2, part: "free", titleSeen: true,
        read: { ch5_bridge_after_return: true, ch5_opening: true, ...read }, scheduleDecision: null, aftermath: 0, finale: 0,
        finaleScenes: null, won: null, secondCup: null },
      _ch5_match_scheduled: false, _ch5_match_started: false, _ch5_after_party: true, _ch5_region_started: true, ...flags };
    Object.assign(value.met, met);
    Object.assign(value.affinity, affinity);
    Object.assign(value.romanceChoices, romanceChoices);
    Object.assign(value.finales, finales);
    if (level > 1) {
      // Lv.60 は好感度＋20%。通いの5点は 5 × 1.2 × 0.85 = 5.1 の整数分が入る。
      const { ensureGrowth, totalExpFor } = await import("./js/core/growth.js");
      Object.assign(ensureGrowth(), { level, xp: totalExpFor(level), settledXp: totalExpFor(level) });
    }
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save();
  }, { level, region, met, read, affinity, flags, romanceChoices, finales });
  await page.reload();
  const portrait = new URL(page.url()).searchParams.get("look") === "vertical";
  await page.locator(dt(portrait ? "vt-title-continue" : "title-continue")).click();
  await page.evaluate(async () => {
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
  });

}

await sourceStageSuite("ch5-home-talks", async check => {
  for (const mode of ["customer", "work", "cat"]) await check(`vertical-mukai-${mode}`, async page => {
    await seed(page, { region: "tokyo", met: { mukai_master: true, mashiro: true },
      flags: { _ch5_tokyo_van: true, _ch5_tokyo_attic: true, _vertical_map_tutorial_done: true, _award_tutorial: 4,
        _intro_ch5_catering_business: true, _intro_sumi: true, _intro_mashiro: true, _intro_mukai_master: true,
        ...(mode === "cat" ? { _ch3_outings: { tetsuko: 5 }, _tetsuko_name_known: true } : {}) } });
    await pickMapPin(page, "ch5_tokyo_mukai");
    await page.locator(dt("vt-work")).waitFor();
    if (mode === "work") {
      await page.evaluate(() => localStorage.removeItem("suien_floor"));
      await page.locator(dt("vt-work")).tap();
      await page.locator(dt("vt-work-start")).tap();
      await page.locator('[data-test="vt-floor"] [data-venue="mukai"]').waitFor();
      return;
    }
    const before = await get(page);
    if (mode === "cat") {
      // 札の「てつこに会う」は行動も時間も使わず、来店にも数えない。その日のうちに客として入れる。
      await page.evaluate(() => localStorage.setItem("suien_activity_tutorial_tetsuko_time_portrait", "1"));
      await page.locator(dt("vt-shop-side")).tap();
      await page.locator(dt("tetsuko-start")).tap();
      await page.locator(dt("tetsuko-time-back")).tap();
      await page.locator(dt("tetsuko-quit-confirm")).tap();
      await pickMapPin(page, "ch5_tokyo_mukai");
      const after = await get(page);
      assert.deepEqual([after.day, after.slot, after.money, after.visitedDay.ch5_tokyo_mukai, after.flags._tetsuko_time.playedDay],
        [before.day, 0, before.money, undefined, before.day], "てつこに会っても行動は残り、今日の分は済む");
      assert.equal(await page.locator(dt("vt-shop-side")).isVisible(), false, "会うのは一日一回");
      assert.equal(await page.locator(dt("vt-a")).isEnabled(), true, "客として入れる");
      return;
    }
    await page.locator(dt("vt-a")).tap();
    // 店では選ばせず、そのままましろと話す（2026-12-26 オーナー）。次に出るのは帰りの裏口だけ
    await page.locator(dt("vt-tokyo-tetsuko-no")).tap();
    await page.locator(dt("vt-pin-ch5_tokyo_mukai")).waitFor();
    const after = await get(page);
    assert.deepEqual([after.slot, after.money, after.flags._mukai_shift_day, after.flags._ch5_tokyo_talks],
      [1, before.money, undefined, { ch5_tokyo_mashiro: 1 }], "客としての入店は、ましろと話して1行動。勤務の導入会話と日当を進めない");
  }, { pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href, pageReadySelector: dt("vt-title-new"),
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // 東京にいる保存を LOAD した直後（まだ何もしていない地図）から、♥5の洞吹・スティーブ・ヴォルクの店に「!」が付き、MENU の人間関係も
  // 「次に〜で会うと、特別なイベントへ。」と案内する（締めくくりの台詞は第5章の東京の台詞の中にあるので、再開の時に読んでおく）。
  await check("tokyo-load-shows-rival-finale-badges-and-menu-hints-before-any-action", async page => {
    await seed(page, { region: "tokyo", met: { ayatori: true, steve: true, volk: true, mukai_master: true }, affinity: { ayatori: 66, steve: 66, volk: 66 },
      flags: { _ch5_tokyo_van: true, _ch5_tokyo_attic: true } });
    await page.waitForFunction(() => document.querySelector('.map:not(.done):not([data-revealing="true"])[data-region="tokyo"] [data-test=pin-ch5_tokyo_steve]')
      && !document.querySelector("#modal.show"), null, { timeout: 60000 });
    const badges = await page.evaluate(() => Object.fromEntries(["ch5_tokyo_saku", "ch5_tokyo_steve", "ch5_tokyo_volk"].map(id =>
      [id, !!document.querySelector(`[data-test=pin-${id}] .evt-badge.story`)])));
    assert.deepEqual(badges, { ch5_tokyo_saku: true, ch5_tokyo_steve: true, ch5_tokyo_volk: true }, "the finale pins show '!' right after LOAD");
    await page.evaluate(async () => { void (await import("./js/daily/status.js")).openStatus(); });
    await page.locator('[data-tab="people"]').click();
    const hints = await page.evaluate(() => Object.fromEntries(["ayatori", "steve", "volk"].map(id =>
      [id, document.querySelector(`.pp-row[data-person="${id}"] .pp-next`)?.textContent || ""])));
    assert.deepEqual(hints, { ayatori: "次に煙幕で会うと 特別なイベントへ", steve: "次にSmoke & Gloryで会うと 特別なイベントへ", volk: "次に鉄の煙で会うと 特別なイベントへ" });
    await page.locator('[data-test="status-close"]').click();
    const state = await get(page);
    assert.deepEqual([state.day, state.slot, state.flags._ch5_tokyo_talks, state.finales?.steve, state.finales?.volk, state.finales?.ayatori],
      [51, 0, undefined, undefined, undefined, undefined], "nothing was done yet");
  });

  // ヌールに会った保存を LOAD した直後（カフェ・オアシスにも砂丘にもまだ行っていない地図）から、MENU の人間関係が♥5の締めくくり・
  // 告白を正しく案内する（締めくくり・告白の台詞は ch4_desert.json にあるので、再開の時に読んでおく。地元にいる時も同じ）。
  const noorSave = {
    met: { noor: true, sheikh: true },
    affinity: { noor: 66 },
    flags: { _ch5_dubai_guest: true, _ch5_dubai_dunes_again: true, _ch5_dubai_camel_again: true, _noor_affinity_question_done: true,
      _ch4_desert: { v: 2, talks: 6, chats: 1, lastTalkDay: 10, outings: 1, lastOutingDay: 9 } },
    romanceChoices: { bond_q1_noor: { char: "noor", value: 1, day: 9 } },
  };
  const dubaiMapReady = page => page.waitForFunction(() => document.querySelector('.map:not(.done):not([data-revealing="true"])[data-region="dubai"] [data-test=pin-ch5_dubai_sheikh]')
    && !document.querySelector("#modal.show"), null, { timeout: 60000 });
  const noorRow = async page => {
    await page.evaluate(async () => { void (await import("./js/daily/status.js")).openStatus(); });
    await page.locator('[data-tab="people"]').click();
    const row = await page.evaluate(() => {
      const el = document.querySelector('.pp-row[data-person="noor"]');
      return el && { label: el.querySelector(".pp-relation")?.textContent || "", next: el.querySelector(".pp-next")?.textContent || "" };
    });
    await page.locator('[data-test="status-close"]').click();
    return row;
  };
  const untouched = (state, region, finales = {}) => assert.deepEqual(
    [state.day, state.slot, state.flags._ch2_region, state.finales, state.affinity.noor, state.flags._ch4_desert, state.lovers],
    [51, 0, region, finales, 66, noorSave.flags._ch4_desert, []], "nothing was done yet");
  for (const region of ["dubai", "home"]) {
    await check(`${region}-load-shows-noor-finale-menu-hint-before-any-action`, async page => {
      await seed(page, { region, ...noorSave });
      await (region === "dubai" ? dubaiMapReady(page) : mapReady(page, { day: 51, slot: 0 }));
      assert.deepEqual(await noorRow(page), { label: "恋愛ルート", next: "次にカフェ・オアシスで会うと 特別なイベントへ" },
        "the ♥5 finale is announced right after LOAD");
      untouched(await get(page), region);
    });
  }
  await check("dubai-load-shows-noor-confession-menu-hint-before-any-action", async page => {
    const finales = { noor: { day: 12, chapter: 4, route: "romance" } };
    await seed(page, { region: "dubai", ...noorSave, finales,
      romanceChoices: { ...noorSave.romanceChoices, bond_q2_noor: { char: "noor", value: 1, day: 12 } } });
    await dubaiMapReady(page);
    assert.deepEqual(await noorRow(page), { label: "告白を選べる", next: "次の砂丘（ツアー代なし）で 滑ったあとの夕日の時間へ" },
      "the waiting confession is announced right after LOAD");
    untouched(await get(page), "dubai", finales);
  });

  await check("kanzaki-chapter-five-finale-after-reunion", async page => {
    await seed(page, { met: { kumicho: true }, affinity: { kumicho: 66 }, flags: { ch2_kumicho_after_ch2_done: true } });
    await mapReady(page, { day: 51, slot: 0 });
    await travelToCity(page, "widehanga");
    assert(await page.locator('[data-test="pin-ch2_kumicho"] .evt-badge.story').count(), "締めくくりの印");
    const before = await get(page);
    await visit(page, "ch2_kumicho");
    await mapReady(page, { day: 51, slot: 1, region: "widehanga" });
    const state = await get(page);
    assert.match(await logText(page), /兄弟の盃でさ/);
    assert.equal(state.money, before.money - 3000);
    assert.equal(state.finales.kumicho.route, "friend");
    assert(!state.owned.includes("suyaki_kumicho"));
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_kumicho_a, undefined, "finale grants no mouthpiece");
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_kumicho_b, undefined);
    assert.equal(state.flavorStock?.dragonfruit || 0, before.flavorStock?.dragonfruit || 0, "finale hands over no leaf either");
    assert(state.flags._lime_contact_kumicho);
    assert.equal(state.flags._ch2_read_ch2_kumicho_fifth, undefined, "過去の会話を既読にしない");
  });

  await check("yuzugaya-kanzaki-aftermath-and-kuraudo-talk-read-once", async page => {
    await seed(page, { level: 60, met: { kumicho: true, kuraudo: true }, affinity: { kumicho: 30, kuraudo: 30 } });
    await mapReady(page, { day: 51, slot: 0 });
    await travelToCity(page, "widehanga");
    // 1. 昼の侠煙堂: 第2章の後日談（世界大会の後の版）を一度だけ。代金・好感度は第5章の通いと同じ。
    let before = await get(page);
    await visit(page, "ch2_kumicho");
    await mapReady(page, { day: 51, slot: 1, region: "widehanga" });
    let state = await get(page);
    let text = await logText(page);
    assert.match(text, /炭より先に持ち点の表を見てなすった/, "Kanzaki says he saw through the Chapter 2 win");
    assert.match(text, /世界から よく戻りなすった/);
    assert.doesNotMatch(text, /昼の侠煙堂/, "the one-time talk has its own arrival, no day greeting");
    assert.equal(state.flags.ch2_kumicho_after_ch2_done, true);
    assert.equal(state.money, before.money - 3000, "the usual 3,000 yen");
    assert.equal(state.affinity.kumicho, before.affinity.kumicho + 5, "the Chapter 5 regular visit +5");
    assert.equal(state.flags._ch2_talks?.kumicho, (before.flags._ch2_talks?.kumicho || 0) + 1, "counted as a regular visit");
    assert.equal(state.visits.kumicho, (before.visits.kumicho || 0) + 1);
    assert.equal(state.flags._ch5.part, "free", "the talk does not move the Chapter 5 story");
    // 2. 夜の貴方ノ為ノ此ノ煙。: クラウドの第5章の会話を一度だけ。夜を越えると地元へ帰る。
    before = state;
    await visit(page, "ch2_rei");
    await mapReady(page, { day: 52, slot: 0 });
    state = await get(page);
    text = await logText(page);
    assert.match(text, /店で決勝の録画を流した/, "Cloud's Chapter 5 talk");
    assert.equal(state.flags._talk_seen_ch5_kuraudo_shop, true);
    assert.equal(state.affinity.kuraudo, before.affinity.kuraudo + 5);
    assert.equal(state.flags._ch2_talks?.kuraudo, (before.flags._ch2_talks?.kuraudo || 0) + 1);
    assert.equal(state.flags._ch2_region, "home", "the night ends at home");
    // 3. 次の日の侠煙堂は、昼のあいさつと第5章の小会話。後日談は読み直さない。
    await travelToCity(page, "widehanga");
    before = await get(page);
    await visit(page, "ch2_kumicho");
    await mapReady(page, { day: 52, slot: 1, region: "widehanga" });
    state = await get(page);
    text = await logText(page);
    assert.match(text, /昼の侠煙堂/, "back to the usual day greeting");
    assert.match(text, /そこのと座り比べてくんな/, "the first of the new recurring talks");
    assert.doesNotMatch(text, /持ち点の表|世界から よく戻りなすった/, "the aftermath is read once");
    assert.equal(state.money, before.money - 3000);
    assert.equal(state.flags._ch2_talks?.kumicho, (before.flags._ch2_talks?.kumicho || 0) + 1);
  });

  // 中断・LOAD: 後日談の途中で別の保存を読み込んだら、既読・代金・好感度・回数を残さない（次の来店で読み直せる）。
  await check("kanzaki-aftermath-left-by-load-is-not-read", async page => {
    await seed(page, { met: { kumicho: true }, affinity: { kumicho: 30 } });
    await mapReady(page, { day: 51, slot: 0 });
    const result = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), vn = await import("./js/vn/engine.js");
      const shops = await import("./js/chapters/ch5-shops.js"), prep = await import("./js/chapters/ch2-preparation.js");
      const owner = core.state, saved = structuredClone(owner);
      const spot = prep.cityRegularSpots(owner).find(entry => entry.charId === "kumicho");
      const enter = vn.hooks.onEnter;
      // 後日談が始まった瞬間に LOAD したことにする（読み込んだ保存が state に入る）
      vn.hooks.onEnter = (id, dlg) => {
        enter?.(id, dlg);
        if (id === "ch2_kumicho_after_ch2" && core.state === owner) core.setState(structuredClone(saved));
      };
      try {
        const visit = await shops.performChapterFiveShop(spot, { staminaGuard: async () => true });
        const pick = value => ({ read: !!value.flags.ch2_kumicho_after_ch2_done, money: value.money,
          affinity: value.affinity.kumicho, talks: value.flags._ch2_talks?.kumicho || 0, visits: value.visits.kumicho || 0 });
        return { visit, switched: core.state !== owner, owner: pick(owner), loaded: pick(core.state), saved: pick(saved) };
      } finally { vn.hooks.onEnter = enter; }
    });
    assert.equal(result.switched, true, "the save was replaced while the aftermath was playing");
    assert.deepEqual(result.visit, { used: false, exerted: false });
    assert.deepEqual(result.owner, result.saved, "nothing is settled on the save that started the visit");
    assert.deepEqual(result.loaded, result.saved, "the loaded save keeps the aftermath unread");
    assert.equal(result.saved.read, false);
  });

  await check("eden-adam-talk-follows-the-free-scene", async page => {
    await seed(page, { level: 60, met: { adam: true }, affinity: { adam: 30 } });
    await mapReady(page, { day: 51, slot: 0 });
    // 1. 最初のEDENは、第5章の任意場面「二つのダブルアップル」（代金なし・既存）。
    await visit(page, "adam");
    await mapReady(page, { day: 51, slot: 1 });
    let state = await get(page);
    assert.equal(state.flags._ch5.read.ch5_free_eden_adam, true);
    assert.notEqual(state.flags._talk_seen_ch5_adam_shop, true, "Adam's talk waits for the next visit");
    assert.doesNotMatch(await logText(page), /世界一の同志も吸ったダブルアップル/);
    // 同じ店は一日一度。夜は家で休んで、次の日の昼に。
    await visit(page, "rest");
    await mapReady(page, { day: 52, slot: 0 });
    // 2. 次のEDENで、アダムの第5章の会話を一度だけ。代金・好感度は通いと同じ。
    const before = await get(page);
    await visit(page, "adam");
    await mapReady(page, { day: 52, slot: 1 });
    state = await get(page);
    const text = await logText(page);
    assert.match(text, /世界一の同志も吸ったダブルアップル/, "Adam's Chapter 5 talk");
    assert.match(text, /吸う奴の今日も見る/);
    assert.doesNotMatch(text, /二つのダブルアップル|ラベルの違うタッパーを二つ/, "the free scene is not replayed");
    assert.equal(state.flags._talk_seen_ch5_adam_shop, true);
    assert.equal(state.money, before.money - 3000, "the usual 3,000 yen");
    assert.equal(state.affinity.adam, before.affinity.adam + 5);
    assert.equal(state.visits.adam, (before.visits.adam || 0) + 1);
  });

  // RMC04（2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」）: tonariで再会した後のひよりは、
  // 第5章の夜のtonariの「ひよりと相席する」で続きを一本ずつ読む。縦画面（390×844）のtonariのメニューから選ぶ
  await check("hiyori-seat-continues-after-the-tonari-reunion-vertical", async page => {
    page.setDefaultTimeout(30000);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 5, day: 60, slot: 1, phase: "daily", money: 50000, stamina: 100, weatherSeed: 5, lovers: [],
        contacts: ["sumi", "hiyori"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
        _ch2_preparation_started: true, _ch2_region: "home", _lime_opened: true, _lime_tut: 1, _vertical_map_tutorial_done: true,
        _award_tutorial: 4,
        _ch5: { startDay: 51, stage: 2, part: "free", titleSeen: true, read: { ch5_bridge_after_return: true, ch5_opening: true },
          scheduleDecision: null, aftermath: 0, finale: 0, finaleScenes: null, won: null, secondCup: null },
        _ch5_match_scheduled: false, _ch5_match_started: false, _ch5_after_party: true, _ch5_region_started: true,
        // 第1・2章で、出会い・スミさんへの報告・伝言・ひび・tonariでの再会までは読んだ
        _hiyori_meeting_done: true, _hiyori_sumi_message_done: true, _hiyori_message_delivered: true, _hiyori_cracks_done: true,
        _hiyori_tonari_return_done: true };
      value.met.hiyori = true; value.affinity.hiyori = 41; value.story.hiyori = 2;
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); core.save();
    });
    // 省データ環境でもタイトルで小さい台本を先読みする（#5636）。その先読みも入口の取得も落ちた時に、
    // 相席できるかを判定する前に再取得を促す。先読みの時機に左右されないよう、再試行の案内が出るまで落とし続ける。
    let hiyoriDown = true;
    await page.route("**/hiyori.json*", route => hiyoriDown ? route.fulfill({ status: 503 }) : route.continue());
    await page.addInitScript(enableDataSaver);
    await page.reload();
    await page.locator(dt("vt-title-continue")).click();
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
    });
    await page.locator(dt("vt-ch5-hiyori-retry")).waitFor();
    const before = await get(page);
    assert.deepEqual([before.day, before.slot, before.affinity.hiyori], [60, 1, 41]);
    assert(!before.flags._hiyori_tonari_followup_done);
    hiyoriDown = false;
    await page.locator(dt("vt-ch5-hiyori-retry")).tap();
    await page.locator(dt("vt-pin-tonari")).click();
    const seat = page.locator(dt("vt-ch5_tonari_hiyori"));
    await seat.waitFor();
    assert.match(await seat.innerText(), /新しい話/, "the seat is marked as new while her story continues");
    assert.equal(await page.locator(dt("vt-tonari-hiyori-axe")).count(), 0, "no separate axe button in chapter 5");
    await clearLog(page);
    await seat.evaluate(node => node.scrollIntoView({ block: "center" }));
    await seat.tap();
    await page.waitForFunction(() => window.__remake?.state?.flags?._hiyori_tonari_followup_done, null, { timeout: 60000 });
    await page.locator(dt("vt-pin-tonari")).waitFor({ timeout: 60000 });
    const text = await logText(page);
    assert.match(text, /消えかけの足でここまで来たの/, "the after-reunion talk at tonari (hiyori_tonari_followup)");
    const state = await get(page);
    assert.equal(state.flags._hiyori_encounter_day, "5:60", "one seat a night");
    assert(state.affinity.hiyori > 41, "the event's own affinity, as in chapters 1-2");
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    ignoreFailedResource: failure => /^503 .*\/hiyori\.json(?:\?|$)/.test(failure),
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`, pageReadySelector: dt("vt-title-continue") });

  // RMC06: tonariでの再会より前も、第1・2章と同じ道筋で進む。スミさんの話（「スミさんと話す」）→ 地元の夜の店の相席（伝言）
  await check("hiyori-before-the-reunion-continues-in-chapter-five-vertical", async page => {
    page.setDefaultTimeout(30000);
    await page.addInitScript(enableDataSaver);
    const continueGame = async () => {
      await page.reload();
      await page.locator(dt("vt-title-continue")).click();
      await page.evaluate(async () => {
        const vn = await import("./js/vn/engine.js");
        vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
      });
    };
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 5, day: 60, slot: 0, phase: "daily", money: 50000, stamina: 100, weatherSeed: 5, lovers: [],
        contacts: ["sumi", "hiyori"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
        _ch2_preparation_started: true, _ch2_region: "home", _lime_opened: true, _lime_tut: 1, _vertical_map_tutorial_done: true,
        _award_tutorial: 4,
        _ch5: { startDay: 51, stage: 2, part: "free", titleSeen: true, read: { ch5_bridge_after_return: true, ch5_opening: true },
          scheduleDecision: null, aftermath: 0, finale: 0, finaleScenes: null, won: null, secondCup: null },
        _ch5_match_scheduled: false, _ch5_match_started: false, _ch5_after_party: true, _ch5_region_started: true,
        // 第1・2章で出会ったが、スミさんにはまだ話していない
        _hiyori_meeting_done: true };
      // 昼のtonariで先に読む第5章の場面（ch5-daily.js の TONARI_SLOTS）は読み終えておき、いつものtonariのメニューを開く
      // （夜だけの閉店後の練習は、読むと試作が始まるので残す）
      for (const id of ["ch5_free_mashiro_visit", "ch5_free_first_visitor", "ch5_tsumugi_serving",
        "ch5_tsumugi_makes_for_hajime", "ch5_tsumugi_busy_night", "ch5_tsumugi_little_notes", "ch5_tsumugi_counsel",
        "ch5_tsumugi_menu_board"]) value.flags._ch5.read[id] = true;
      value.met.hiyori = true; value.met.naru = true; value.affinity.hiyori = 9; value.story.hiyori = 1;
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); core.save();
    });
    await continueGame();
    await page.locator(dt("vt-pin-tonari")).click();
    const sumi = page.locator(dt("vt-ch5_tonari_sumi"));
    await sumi.waitFor();
    assert.match(await sumi.innerText(), /新しい話/, "Sumi's talk is marked as new while her story about hiyori waits");
    assert.equal(await page.locator(dt("vt-ch5_tonari_hiyori")).count(), 0, "hiyori is not at tonari before the reunion");
    await clearLog(page);
    await sumi.evaluate(node => node.scrollIntoView({ block: "center" }));
    await sumi.tap();
    await page.waitForFunction(() => window.__remake?.state?.flags?._hiyori_sumi_message_done, null, { timeout: 60000 });
    await page.locator(dt("vt-pin-tonari")).waitFor({ timeout: 60000 });
    assert.match(await logText(page), /客の席もある/, "Sumi's story and message (hiyori_sumi_message)");
    // 夜。その夜ひよりが寄る店は、第1・2章と同じく保存の種で決まる。寄る夜になる種にしてから開き直す
    await page.waitForFunction(() => window.__remake?.state?.slot === 1);
    const spot = await page.evaluate(async () => {
      const { hiyoriShopLocation } = await import("./js/daily/hiyori.js");
      const core = await import("./js/core/state.js");
      const value = window.__remake.state;
      for (let i = 0; i < 500 && !hiyoriShopLocation(); i++) value.seed = (value.seed + 1) >>> 0;
      core.save();
      return hiyoriShopLocation();
    });
    assert(spot && spot !== "shop", `hiyori drops by a shop on the chapter 5 map: ${spot}`);
    await continueGame();
    // 縦地図は店主以外を「+1」にまとめる。実際に選べるピンの在店者を確認する。
    assert.match(await page.locator(dt(`vt-pin-${spot}`)).getAttribute("aria-label"), /在店：.*ひより/);
    await clearLog(page);
    await pickMapPin(page, spot);
    await page.locator(dt("vt-a")).tap();
    await page.waitForFunction(() => window.__remake?.state?.flags?._hiyori_message_delivered, null, { timeout: 60000 });
    await page.locator(dt("vt-pin-tonari")).waitFor({ timeout: 60000 });
    assert.match(await logText(page), /私の席 まだ残してくれてるんだ/, "the relay seat after the shop visit (hiyori_shop_message)");
    const state = await get(page);
    assert.equal(state.flags._hiyori_encounter_day, "5:60", "one seat a night");
    assert.equal(state.visitedDay?.[spot], 60, "the shop visit itself was made");
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`, pageReadySelector: dt("vt-title-continue") });
});
