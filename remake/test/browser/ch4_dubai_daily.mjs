// 第4章のドバイを日常ループで遊ぶ（VOL04・版2）。出発の朝（ドバイDAY1）の到着・宿の場面から、DAY1の昼の初日の街回り（強制）を経てドバイの地図へ。
// 夜にスークの初訪問（市場→最初の出会い）→ 翌朝、宿で休むと道具の手入れ → 夜に FESTA（一台6,000円）、を実UIで通す。
// もう一件は、DAY12の夜を越えると前夜祭の日（DAY13）の前夜の流れへ入り、必須の場面が並ぶこと。
// 別便の応援（恋人・ましろ）がいれば、前夜祭より先に到着の場面を読み、到着した恋人を前夜に誘えること。
// 到着したサメちゃん・ひよりとは、前夜祭の前に夕方を任意で一度過ごせること（IR18）。
// カフェでは現地のメニューから一台頼んで味わい、吸いながら現地の文化の話を聞く（2026-11-02 オーナー「カフェで吸えたりとかにしよう」）。
// 龍々水煙館（王煙楼の店）は最初から地図にあり、通うと段階の会話が進む。先に店で会っていれば前夜祭は顔見知りの分岐。
// 街の手触り（2026-11-02 オーナー「2以外は採用」）: 昼の屋外は暑さで体力を多めに使い、カフェ・専門店は夜がにぎわう（夜の一行・
// 初めての夜は短い場面）。スークの後は屋台で軽く買える（体力が少し戻る）。値段には約何ディルハムかを添える。
import assert from "node:assert/strict";
import { baseURL, checkMapActionLayout, openVerticalMapList, pickMapPin, sourceStageSuite } from "./support.mjs";
import { onlyPart } from "./part.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const backlog = page => page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(entry => entry.text));
const arm = page => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
});
const dubaiMap = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    && document.querySelector('.map:not(.done) [data-test="pin-ch4_dubai_inn"]') && !document.querySelector("#modal.show")
    // 新しく出た行き先のお披露目の間はピンを押せないので、終わるのを待つ
    && !document.querySelector(".map[data-revealing]");
}, [day, slot], { timeout: 60000 });
async function go(page, pin) {
  await page.locator(dt(`pin-${pin}`)).click();
  await page.locator(dt("map-go")).click();
}
// 水着回（強制・SPC25）: みんなで一本の場面を読み、解散のあと「誰か誘う？」が出たら invite（恋人の id か null）を選ぶ。
// invitees は「誰か誘う？」に並ぶはずの恋人（出ないなら空）。済ませた記録（{ cast, invited }）を返す。
async function playBeach(page, { invitees = [], invite = null } = {}) {
  const card = dt("ch4-beach-invite");
  await page.waitForFunction(selector => !!window.__remake.state.flags._ch4_beach || !!document.querySelector(selector), card, { timeout: 60000 });
  if (invitees.length) {
    await page.locator(card).waitFor();
    assert.match(await page.locator(card).innerText(), /誰か誘う？/);
    const shown = await page.locator(`${card} [data-test^="ch4-beach-invite-"]`).evaluateAll(nodes => nodes.map(node => node.dataset.test));
    assert.deepEqual(shown, [...invitees.map(id => `ch4-beach-invite-${id}`), "ch4-beach-invite-none"], "present lovers, one button each, and no");
    await page.locator(dt(`ch4-beach-invite-${invite || "none"}`)).click();
  }
  await page.waitForFunction(() => !!window.__remake.state.flags._ch4_beach, null, { timeout: 60000 });
  assert.equal(await page.locator(card).count(), 0);
  const record = (await get(page)).flags._ch4_beach;
  assert.equal(record.invited, invite);
  return record;
}
async function loadSlot(page) {
  await page.reload();
  await page.locator(dt("title-continue")).click();
  await arm(page);
  // 読み込みが済むまで待つ（直後に state を読む検査がある。reload 直後は state が null）
  await page.waitForFunction(() => !!window.__remake?.state);
}

/** 第3章クリアから第4章へ入り、準備3日と出発前の2場面を済ませた、出発の朝の保存。 */
async function seed(page, adjust = null) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async adjustSource => {
    const core = await import("./js/core/state.js");
    const progress = await import("./js/chapters/ch4-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 3, day: 45, slot: 1, phase: "cleared", money: 50000, stamina: 100, weatherSeed: 5,
      lovers: [], contacts: ["sumi"] });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch3_preview_seen: true,
      _friend_ageha: true, _ch3_tournament_won: true, _lime_opened: true, _lime_tut: 1 };
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    for (const who of ["naru", "da_silva", "hajime", "sumi", "pakki", "sensu", "dr_charcoal"]) value.flags[`_intro_${who}`] = true;
    Object.assign(value.met, { naru: true });
    if (!progress.advanceToChapterFour(value)) throw new Error("Chapter boundary failed");
    value.flags._overseas_companion = { decided: true, companion: null, supports: [] };
    value.flags._ch4.titleSeen = true;
    for (const id of progress.CH4_PREP_SCENES) if (!progress.completeChapterFourScene(value, id)) throw new Error(id);
    value.day += 3;
    if (!progress.departChapterFour(value)) throw new Error("Departure failed");
    if (adjustSource) (0, eval)(adjustSource)(value, progress);
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig();
    Object.assign(core.state, value);
    core.save();
  }, adjust ? adjust.toString() : null);
}

await sourceStageSuite("ch4-dubai-daily", async check => {
  check = onlyPart(check);
  for (const [width, height, file] of [[390, 844, "ch4_tour"], [320, 568, "ch4_companion"]]) {
    await check(`cold-retry-${file}`, async page => {
      await seed(page, (value, progress) => {
        value.flags._vertical_map_tutorial_done = true;
        value.lovers = ["tsumugi"];
        value.contacts.push("tsumugi");
        value.met.tsumugi = value.flags._intro_tsumugi = true;
        value.affinity.tsumugi = 80;
        value.flags._overseas_companion = { decided: true, companion: "tsumugi", supports: [] };
        for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      });
      if (file === "ch4_companion") await page.evaluate(async () => {
        const { state, save } = await import("./js/core/state.js");
        const g = state.flags._ch4;
        g.day = 3;
        state.day = g.startDay + 2;
        state.slot = 0;
        state.flags._ch4_tour = { with: "tsumugi" };
        for (const id of ["ch4_inn_tool_care", "ch4_festa", "ch4_dubai_souq", "ch4_stranger_first"]) g.read[id] = true;
        g.firstDay = 1;
        save();
      });
      await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
      let requests = 0;
      await page.route(`**/${file}.json*`, route => ++requests === 1 ? route.fulfill({ status: 503 }) : route.continue());
      await page.reload();
      await arm(page);
      await page.locator("#boot").waitFor({ state: "detached" });
      await page.locator(dt("vt-title-continue")).tap();
      const pin = page.locator(dt("vt-pin-ch4_dubai_inn"));
      if (file === "ch4_tour") {
        const retry = page.locator(dt("vt-ch4-retry"));
        await retry.waitFor();
        const before = await get(page);
        assert.equal(before.slot, 0);
        assert.ok(!before.flags._ch4_tour);
        assert.equal(requests, 1);
        await retry.tap();
        await pin.waitFor();
        const after = await get(page);
        assert.deepEqual([after.day, after.slot, after.flags._ch4_tour.with], [before.day, 1, "tsumugi"]);
      } else {
        await pin.waitFor();
        const before = await get(page);
        for (let i = 0; i < 2; i++) {
          await pickMapPin(page, "ch4_dubai_inn");
          await page.locator(dt("vt-a")).tap();
          const choice = page.locator(dt("vt-ch4-inn-companion"));
          await choice.waitFor();
          assert.equal(requests, i, "The inn menu must not fetch the dialogue");
          await choice.tap();
          await choice.waitFor({ state: "hidden" });
          await pin.waitFor();
          const after = await get(page);
          assert.deepEqual([after.day, after.slot, after.money, after.stamina], [before.day, i, before.money, before.stamina]);
          assert.deepEqual(after.flags._ch4_companion_time?.read || [], i ? ["ch4_companion_tsumugi_1"] : []);
        }
      }
      assert.equal(requests, 2);
    }, { viewport: { width, height }, isMobile: true, hasTouch: true,
      pageEntry: baseURL + "?look=vertical", pageReadySelector: dt("vt-title-continue"),
      ignoreFailedResource: failure => failure.startsWith("503 ") && failure.includes(`/${file}.json`) });
  }

  await check("vertical-dubai-night-bgm", async page => {
    await page.mouse.click(4, 4);
    const ids = ["ch4_story_sumi_call", "ch4_story_yosegaki", "ch4_story_bench"];
    const result = await page.evaluate(async ids => {
      const core = await import("./js/core/state.js");
      const audio = await import("./js/core/audio.js");
      const vn = await import("./js/vn/engine.js");
      const { readDialogues } = await import("./js/core/chapter-data.js");
      const { CH4_DEFAULT_BGM } = await import("./js/chapters/ch4-progress.js");
      const scenes = await readDialogues("ch4_dubai_story", ids);
      Object.assign(core.newGame(), { chapter: 4, slot: 2 });
      (await import("./js/chapters/ch1.js")).setupHooks();
      vn.vnTest.turbo = true;
      vn.vnTest.choose = () => 0;
      audio.playBgm(CH4_DEFAULT_BGM);
      const tracks = [];
      for (const id of ids) {
        const during = new Set();
        vn.hooks.onLine = () => during.add(audio.requestedBgm());
        await vn.play(scenes[id]);
        tracks.push({ id, during: [...during], after: audio.requestedBgm() });
      }
      // 中断前に別の場面が曲を変えたら、古い会話を閉じても街の曲へ戻さない。
      vn.vnTest.turbo = false;
      const controller = new AbortController();
      const firstLine = new Promise(resolve => { vn.hooks.onLine = () => resolve(audio.requestedBgm()); });
      const call = vn.play(scenes.ch4_story_sumi_call, { signal: controller.signal });
      const before = await firstLine;
      audio.playBgm("bgm_yuzugaya");
      controller.abort();
      return { tracks, before, cancelled: (await call).cancelled, after: audio.requestedBgm() };
    }, ids);
    assert.deepEqual(result.tracks, ids.map(id => ({ id, during: ["bgm_window"], after: "bgm_dubai" })));
    assert.equal(result.before, "bgm_window");
    assert.equal(result.cancelled, true);
    assert.equal(result.after, "bgm_yuzugaya");
  }, { pageEntry: new URL("?look=vertical", baseURL).href, pageReadySelector: '[data-test="vt-title-new"]', viewport: { width: 390, height: 844 } });

  for (const [device, options] of [
    ["pc", {}],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) await check(`revisit-new-markers-${device}`, async page => {
    const spots = ["ch4_dubai_souq", "ch4_dubai_festa", "ch4_dubai_cafe", "ch4_dubai_alley"];
    const prepare = (completed, chains = null) => seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_festa", "ch4_dubai_souq", "ch4_stranger_first", "ch4_stranger_second", "ch4_dubai_cafe", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1; p.secondDay = 3;
      value.day = p.startDay + 4; value.slot = 0; p.day = 5;
      value.met.da_silva = true;
    }).then(async () => {
      if (completed) await page.evaluate(async chains => {
        const core = await import("./js/core/state.js");
        // 一巡＝各行き先の再訪の会話を全部読んだ回数。#3097 で通いの小会話が増えるたびに数え直さないよう、
        // 実際に読み込む台本の一覧（初回の再訪 ch4_main の1本＋ch4_dubai_daily の追加分）から数える。
        const { DUBAI_DAILY_IDS } = await import("./js/chapters/ch4-dubai-daily.js");
        const pool = pattern => 1 + DUBAI_DAILY_IDS.filter(id => pattern.test(id)).length;
        core.state.flags._ch4_dubai_talks = { souq: pool(/^ch4_souq_talk_/), festa: pool(/^ch4_festa_talk_/),
          center_cafe: pool(/^ch4_cafe_(talk|culture)_/), alley_cafe: pool(/^ch4_alley_(talk|culture)_/) };
        if (chains) core.state.flags._visit_chains = chains;
        core.save();
      }, chains);
    });
    await prepare(false);
    await loadSlot(page);
    await dubaiMap(page);
    for (const id of spots)
      assert.equal(await page.locator(`${dt(`pin-${id}`)} .evt-badge.story`).count(), 1, `${id}: new revisit after first scene`);
    // カフェ・ランタン（#2020 D）とスーク（#3745 のスパイスの段）は、再訪の会話を一巡した後に通いの続き
    // （chapters/visit-chains.js）の段が新しく出る
    const chained = ["ch4_dubai_cafe", "ch4_dubai_souq"];
    await prepare(true);
    await loadSlot(page);
    await dubaiMap(page);
    for (const id of spots)
      assert.equal(await page.locator(`${dt(`pin-${id}`)} .evt-badge.story`).count(), chained.includes(id) ? 1 : 0,
        `${id}: after all revisits, only the visit chains (cafe, souq) are new`);
    // 通いの続きも読み終えたら、一巡した行き先に「！」は残らない
    await prepare(true, { ch4_second_bowl: { done: 3, day: 1, picks: {} }, ch4_spice_blend: { done: 3, day: 1, picks: {} } });
    await loadSlot(page);
    await dubaiMap(page);
    for (const id of spots)
      assert.equal(await page.locator(`${dt(`pin-${id}`)} .evt-badge.story`).count(), 0, `${id}: no marker after all revisits`);
  }, options);

  await check("day-three-inn-trial", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_festa", "ch4_dubai_souq", "ch4_stranger_first", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 2; value.slot = 0; p.day = 3; value.stamina = 80;
      value.stats.guts = 10; // 根性の軽減なしで、試作の基本消費16を確かめる。
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 51, slot: 0 });
    const before = await get(page);
    await go(page, "ch4_dubai_inn");
    await page.locator(dt("ch4-inn-trial")).waitFor();
    assert.equal((await get(page)).flags._ch4_inn_trial, undefined);
    await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = "good"; });
    await page.locator(dt("ch4-inn-trial")).click();
    await dubaiMap(page, { day: 51, slot: 1 });
    const after = await get(page);
    assert.equal(after.flags._ch4_inn_trial?.feedbackRead, true);
    assert(["good", "rough"].includes(after.flags._ch4_inn_trial.result));
    assert.equal(after.flags._craft_practice_runs.at(-1).kind, "ch4_inn_trial");
    assert.equal(after.stamina, before.stamina - 16);
    assert.equal(after.money, before.money);
    await loadSlot(page);
    await dubaiMap(page, { day: 51, slot: 1 });
    const due = await page.evaluate(async () => {
      const { innTrialDue } = await import("./js/chapters/ch4-inn-trial.js");
      return innTrialDue(window.__remake.state);
    });
    assert.equal(due, false);
  });

  await check("dubai-days-run-on-the-daily-loop", async page => {
    await seed(page);
    await loadSlot(page);
    // 到着と宿（プロローグの残り2場面）は今までどおりのカード。
    for (const id of ["ch4_opening", "ch4_arrival_inn"]) {
      await page.locator(`[data-test="ch4-scene"][data-scene="${id}"]`).waitFor({ timeout: 60000 });
      await page.locator(dt("ch4-continue")).click();
    }
    // DAY1の昼は初日の街回り（強制・SPC28 4-1）。同行の恋人がいないので選択肢は出ず、なると回って昼の行動を一つ使う。
    await dubaiMap(page, { day: 49, slot: 1 });
    let state = await get(page);
    assert.deepEqual(state.flags._ch4_tour, { with: "naru" }, "the first-day walk is with Naru");
    const walk = await backlog(page);
    assert(walk.includes("門前払いだ 通行証は 今夜の説明会で配るんだと"), "Naru comes back from the venue");
    assert(walk.includes("それが今日の下見だ 合格だな"), "the walk is read to the end");
    assert.equal(state.flags._ch4.routeVersion, 2);
    assert.equal(state.flags._ch4.part, "free");
    assert.equal(state.flags._ch2_region, "dubai");
    const hud = await page.locator(".hud").innerText();
    assert.match(hud, /DUBAI|ドバイ/);
    assert.match(hud, /1\s*\/\s*14/, "Dubai DAY1 of 14");
    for (const pin of ["ch4_dubai_souq", "ch4_dubai_festa", "ch4_dubai_cafe", "ch4_dubai_longlong", "ch4_dubai_practice", "ch4_dubai_creek", "ch4_dubai_shop", "ch4_dubai_naru"])
      assert.equal(await page.locator(dt(`pin-${pin}`)).count(), 1, `${pin} is on the Dubai map`);
    assert.equal(await page.locator(dt("pin-ch4_dubai_alley")).count(), 0, "The alley appears after the market meeting");
    // DAY1の夜: スーク（市場→最初の出会い）。街回りでは金のスークを歩いただけなので、初訪問の場面はここで読む。
    await go(page, "ch4_dubai_souq");
    // スークの後は屋台（買わなくてもよい）
    await page.locator(dt("stall-none")).click();
    await dubaiMap(page, { day: 50, slot: 0 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_dubai_souq, true);
    assert.equal(state.flags._ch4.read.ch4_stranger_first, true);
    assert.equal(state.flags._ch4.firstDay, 1);
    assert.deepEqual(state.flags._ch4_tour, { with: "naru" }, "the walk is not offered again");
    assert.equal(state.flags._ch4.day, 2, "The chapter day follows the calendar");
    assert.equal(state.flags._ch2_region, "dubai", "The night is spent at the inn in Dubai");
    // 2日目の昼: 宿で休むと、最初の一回は道具の手入れ（本筋）。
    await go(page, "ch4_dubai_inn");
    await dubaiMap(page, { day: 50, slot: 1 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_inn_tool_care, true);
    // 保存→リロード→同じ時間帯のドバイの地図から再開。路地裏はまだ（出会いの2日後から）。
    await loadSlot(page);
    await dubaiMap(page, { day: 50, slot: 1 });
    assert.equal(await page.locator(dt("pin-ch4_dubai_alley")).count(), 0);
    // 2日目の夜: FESTA（ドバイの専門店の一台6,000円）。
    const money = (await get(page)).money;
    await go(page, "ch4_dubai_festa");
    await dubaiMap(page, { day: 51, slot: 0 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_festa, true);
    assert.equal(state.money, money - 6000, "FESTA charges the Dubai lounge price of one shisha");
    assert.deepEqual(state.flags._ch4_dubai_nights, { festa: 1 }, "The first night at FESTA reads its night scene before the meeting");
    assert((await backlog(page)).some(text => text.startsWith("夜のFESTAは 人でいっぱいだった ")));
  });

  // #3097 第2弾（VOL20）: 昼に宿で休むと、日本（夜）の地元の人から電話が来る（休む場面の代わり・休む巡回は進めない）。
  // LIMEの連絡先にいて、今ドバイにいない人だけ。
  await check("a-daytime-rest-at-the-inn-brings-a-call-from-home", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_festa", "ch4_dubai_souq", "ch4_stranger_first", "ch4_stranger_second", "ch4_dubai_cafe", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1; p.secondDay = 3;
      value.day = p.startDay + 4; value.slot = 0; p.day = 5; value.stamina = 40;
      value.met.da_silva = true;
      value.contacts = ["sumi", "adam"];
      value.flags._spot_turn_ch4_dubai_inn = 1; // 初回の休み（部屋の場面）は済んでいる
      value.flags._ch4_inn_trial = { result: "good", feedbackRead: true, day: 3 }; // 宿の試作の選択肢を出さない
    });
    await loadSlot(page);
    const day = (await get(page)).day;
    await dubaiMap(page, { day, slot: 0 });
    await go(page, "ch4_dubai_inn");
    await dubaiMap(page, { day, slot: 1 });
    const state = await get(page);
    assert.deepEqual(state.flags._ch4_home_calls, { ch4_home_call_adam_apple: true }, "Adam calls from Japan");
    assert.equal(state.flags._spot_turn_ch4_dubai_inn, 1, "the call does not advance the rest rotation");
    assert(state.stamina > 40, "the call is still a rest");
    assert((await backlog(page)).includes("夜の八時だ ちょうど一台 作るところだ"), "the call is read in the real game");
  });

  // 初日の街回り（SPC28 4-1）: 同じ便で来た恋人がいれば、恋人となるのどちらと回るかを選ぶ（恋人が先）。
  // 恋人を選ぶと、なるは一人で走りに行き、恋人と回る。昼の行動を一つ使い、好感度・お金は変えない。
  await check("first-day-walk-with-the-lover-who-came-along", async page => {
    await seed(page, value => {
      value.lovers = ["tsumugi"]; value.contacts = ["sumi", "tsumugi"];
      Object.assign(value.met, { tsumugi: true }); value.flags._intro_tsumugi = true;
      value.affinity = { ...(value.affinity || {}), tsumugi: 80 };
      value.flags._overseas_companion = { decided: true, companion: "tsumugi", supports: ["mashiro"], guests: [] };
    });
    await loadSlot(page);
    for (const id of ["ch4_opening", "ch4_arrival_inn"]) {
      await page.locator(`[data-test="ch4-scene"][data-scene="${id}"]`).waitFor({ timeout: 60000 });
      await page.locator(dt("ch4-continue")).click();
    }
    await dubaiMap(page, { day: 49, slot: 1 });
    const state = await get(page);
    assert.deepEqual(state.flags._ch4_tour, { with: "tsumugi" }, "the first choice is the lover");
    assert.equal(state.affinity.tsumugi, 80, "the walk gives no affinity");
    assert.equal(state.money, 50000, "the walk is free");
    const log = await backlog(page);
    for (const text of ["……はじめさん 街 見に行きませんか", "……誘いが二つ来たな お前が決めろ", "つむぎと回る",
      "だろうな 俺は走ってくる 説明会 遅れんなよ", "……今のは 描かないで 覚えておきます"])
      assert(log.includes(text), `the walk with Tsumugi: ${text}`);
    assert(!log.includes("それが今日の下見だ 合格だな"), "not the walk with Naru");
  });

  await check("festa-deadline-label-clears-after-a-daytime-visit", async page => {
    await seed(page, (value, progress) => {
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      value.day = value.flags._ch4.startDay + 5;
      value.flags._ch4.day = 6;
      value.flags._vertical_map_tutorial_done = true;
      value.flags._spot_turn_dubai_creek_night = 1;
    });
    await page.reload();
    await page.locator(dt("vt-title-continue")).tap();
    await dubaiMap(page, { day: 54, slot: 0 });
    await arm(page);
    const visit = async id => {
      await pickMapPin(page, id);
      await page.locator(dt("vt-a")).tap();
    };
    const festa = page.locator(dt("pin-ch4_dubai_festa"));
    const cafe = page.locator(dt("pin-ch4_dubai_cafe"));
    assert.equal(await festa.locator(".pin-status").innerText(), "今夜の予定");
    assert.match(await festa.getAttribute("aria-label"), /今夜の予定.*今日が期限/);
    assert.equal(await page.locator(dt("pin-ch4_dubai_souq")).getAttribute("data-objective"), "DAY 8まで");
    // 「用事」の札は地図の再編（#4729）で無くなった。期限は一覧の並び・行・名前の札で届く。
    await pickMapPin(page, "ch4_dubai_festa");
    assert.match(await page.locator(dt("vt-map-name")).innerText(), /FESTA.*今日が期限/s);
    assert.equal(await cafe.locator(".evt-badge.story").innerText(), "!");
    await page.evaluate(() => {
      window.visitCurtains = [];
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.matches?.(".scene-curtain[data-transition]")) window.visitCurtains.push(node.dataset.transition);
        }
      }).observe(document.getElementById("fx"), { childList: true });
    });
    await visit("ch4_dubai_festa");
    await dubaiMap(page, { day: 54, slot: 1 });
    assert.doesNotMatch(await festa.getAttribute("aria-label"), /今夜の予定|今日が期限/);
    assert.equal(await festa.getAttribute("data-objective"), null);
    assert.equal(await cafe.locator(".evt-badge.story").innerText(), "!");
    const meetingCount = async () => (await backlog(page)).filter(line => line.startsWith("FESTAのブースに入ると")).length;
    assert.equal(await meetingCount(), 1);
    { const festaCurtains = await page.evaluate(() => window.visitCurtains); assert(festaCurtains.includes("move-zoom"), `初回のFESTAは地図の寄りを使う: ${festaCurtains}`); }
    await page.evaluate(() => { window.visitCurtains.length = 0; });
    await visit("ch4_dubai_creek");
    await dubaiMap(page, { day: 55, slot: 0 });
    const creekCurtains = await page.evaluate(() => window.visitCurtains);
    assert(!creekCurtains.includes("move-zoom") && creekCurtains.some(kind => ["smoke", "fade"].includes(kind)),
      `クリーク沿いの再訪は短い幕を使う: ${creekCurtains}`);
    assert.equal((await get(page)).flags._spot_turn_dubai_creek_night, 2);
    assert.equal(await meetingCount(), 1, "昼の出会いを夜に二重再生しない");
    assert.equal((await get(page)).flags._ch4.read.ch4_festa, true);
  }, { pageEntry: new URL("?look=vertical", baseURL).href, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check("vertical-deadline-visits-first", async page => {
    await seed(page, (value, progress) => {
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      value.day += 5;
      value.flags._ch4.day = 6;
      value.flags._vertical_map_tutorial_done = true;
    });
    await page.reload();
    await page.locator(dt("vt-title-continue")).tap();
    await dubaiMap(page, { day: 54, slot: 0 });
    await arm(page);
    await openVerticalMapList(page); // 一覧は十字キーの下で開く（「一覧」の札はセーブに替えた・#4716）
    const rows = page.locator(".vt-rows .vt-row");
    assert.deepEqual(await rows.evaluateAll(items => items.slice(0, 2).map(row => row.dataset.test)),
      ["vt-row-ch4_dubai_festa", "vt-row-ch4_dubai_souq"]);
    assert.match(await rows.first().innerText(), /今日が期限/);
    assert.match(await rows.nth(1).innerText(), /DAY 8まで/);
    await rows.first().tap();
    assert.match(await page.locator(dt("vt-map-name")).innerText(), /FESTA.*今日が期限/s);
  }, { pageEntry: new URL("?look=vertical", baseURL).href, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // FESTA（審査員の太陽と会う場面）に寄らないまま DAY6 の夜を迎えると、その夜に会場の出張ブースで読む。
  await check("festa-is-read-on-its-deadline-night-if-skipped", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      p.read.ch4_inn_tool_care = true;
      value.day = p.startDay + 5; value.slot = 1; p.day = 6;
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 54, slot: 1 });
    let state = await get(page);
    assert.notEqual(state.flags._ch4.read.ch4_festa, true);
    await go(page, "ch4_dubai_creek");
    await dubaiMap(page, { day: 55, slot: 0 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_festa, true, "FESTA is read on the deadline night");
    assert.notEqual(state.flags._ch4.read.ch4_stranger_first, true, "The market meeting waits for its own deadline");
  });

  for (const mode of ["customer", "work"]) await check(`vertical-cafe-${mode}`, async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_dubai_cafe"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 2; value.slot = 0; p.day = 3;
      Object.assign(value.flags, { _vertical_map_tutorial_done: true, _award_tutorial: 4 });
    });
    if (mode === "work") await page.evaluate(async () => {
      const { state, save } = await import("./js/core/state.js");
      state.money = 2999; // 一台分を持っていなくても働ける
      save();
    });
    await page.reload();
    await page.locator(dt("vt-title-continue")).tap();
    await arm(page);
    await pickMapPin(page, "ch4_dubai_cafe");
    await page.locator(dt("vt-work")).waitFor();
    const before = await get(page);
    if (mode === "work") {
      // 幅 320 の「カフェ・ランタン」は余りが 1px 弱。店名の書体が届く前は代わりの書体で組まれ、その間だけ「…」が付く。
      await page.evaluate(() => document.fonts.ready);
      await checkMapActionLayout(page, "cafe-lantern", "vt-work");
      assert.equal(before.money, 2999);
      assert(await page.locator(dt("vt-a")).isDisabled(), "所持金不足の日は客として入店できない");
      await page.evaluate(() => localStorage.removeItem("suien_floor"));
      await page.locator(dt("vt-work")).tap();
      await page.locator(dt("vt-work-start")).tap();
      await page.locator('[data-test="vt-floor"] [data-venue="dubai"]').waitFor();
      assert.equal((await get(page)).money, before.money, "勤務時は一台分を支払わない");
      return;
    }
    await page.locator(dt("vt-a")).tap();
    await page.locator(dt("vt-cafe-order-grape_mint")).tap();
    await page.locator(dt("vt-pin-ch4_dubai_cafe")).waitFor();
    const after = await get(page);
    assert.deepEqual(after.flags._ch4_cafe_orders, { grape_mint: 1 });
    assert.deepEqual([after.slot, after.money, after.visitedDay?.dubai_cafe_shift],
      [1, before.money - 3000, undefined], "再訪でも直接一台注文。店番の記録はつかない");
  }, { pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href, pageReadySelector: dt("vt-title-new"),
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  // カフェ・ランタン: 最初の場面の後に現地のメニューから一台（グレープミント）。路地裏のカフェ: 吸いながら聞く文化の話は、
  // 先に一台（ミント）頼んでから。翌日のカフェ・ランタン: 再訪の会話の後におまかせ（まだ頼んでいないダブルアップル）。
  // カフェはどちらも一台3,000円（同じ行き先は一日一度）。
  await check("cafes-serve-a-local-shisha-and-talk-about-local-culture", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second", "ch4_alley_cafe_quiet"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 2; value.slot = 0; p.day = 3;
      value.money = 50000;
      value.flags._ch4_dubai_talks = { alley_cafe: 1 }; // 次の路地裏の再訪は、素焼きのボウルの話（吸いながら聞く）
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 51, slot: 0 });
    let state = await get(page);
    const money = state.money;
    // 昼: カフェ・ランタン（初めて）。最初の場面 → メニュー → グレープミント。
    await go(page, "ch4_dubai_cafe");
    await page.locator(dt("cafe-order-grape_mint")).click();
    await dubaiMap(page, { day: 51, slot: 1 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_dubai_cafe, true);
    assert.deepEqual(state.flags._ch4_cafe_orders, { grape_mint: 1 });
    assert((await backlog(page)).some(line => line.startsWith("グレープミントを頼み")), "指名した時は自分で注文する");
    assert(state.flavorLessons.includes("ch4_dubai_taste_grape_mint"), "The first grape mint teaches the leaves a little");
    assert.equal(state.money, money - 3000, "One shisha at the central cafe is 3,000 yen");
    // 夜: 路地裏のカフェ。文化の話（素焼きのボウル）は、先に一台頼んでから読む。
    await go(page, "ch4_dubai_alley");
    await page.locator(dt("cafe-order-mint")).click();
    await dubaiMap(page, { day: 52, slot: 0 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_cafe_orders, { grape_mint: 1, mint: 1 });
    assert.equal(state.flags._ch4_dubai_talks.alley_cafe, 2, "The clay bowl talk was read");
    assert.equal(state.money, money - 6000, "One shisha at the alley cafe is 3,000 yen too");
    // 翌日の昼: もう一度カフェ・ランタン。再訪の会話（窓際の席）の後に、おまかせ → まだ頼んでいないダブルアップル。
    await go(page, "ch4_dubai_cafe");
    await page.locator(dt("dubai-cafe-customer")).click();
    await page.locator(dt("cafe-order-omakase")).click();
    await dubaiMap(page, { day: 52, slot: 1 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_cafe_orders, { grape_mint: 1, mint: 1, double_apple: 1 }, "Omakase serves one not yet tried");
    const log = await backlog(page);
    assert(log.includes("選ばれたのは ダブルアップルだった"));
    assert(!log.some(line => line.includes("ダブルアップルを頼み")), "おまかせの後に二台目を注文しない");
    assert.equal(state.flags._ch4.read.ch4_dubai_cafe_revisit, true);
    assert.equal(state.flags._ch4_dubai_talks.center_cafe, 1);
    assert.equal(state.money, money - 9000, "Three cafe visits at 3,000 yen");
  });

  // 昼のスーク: 暑さで体力を多めに使い（-15）、屋台でシャワルマ（500円・体力+12）。夜のカフェ・ランタン: 初めての夜は短い場面
  // （スポット固有の場面の経験値）→ 店員の「マルハバ」→ 一台。翌日の昼のクリーク沿いは夜ほど休まらず（+12）、二度目の夜は一行だけ。
  await check("daytime-heat-souq-stall-and-lively-cafe-nights", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_dubai_cafe"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 2; value.slot = 0; p.day = 3;
      value.money = 50000; value.stamina = 60;
      value.stats.guts = 10; // 根性の軽減なし（体力の増減をそのまま確かめる）
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 51, slot: 0 });
    for (const pin of ["ch4_dubai_souq", "ch4_dubai_creek", "ch4_dubai_festa", "ch4_dubai_cafe"]) {
      await page.locator(dt(`pin-${pin}`)).click();
      assert.equal(await page.locator(".map-info .mi-desc").count(), 0);
      assert(await page.locator(".map-info .mi-banner").isVisible());
    }
    let state = await get(page);
    const money = state.money;
    // 昼のスーク → 屋台
    await go(page, "ch4_dubai_souq");
    await page.locator(dt("stall-shawarma")).waitFor();
    assert.deepEqual(await page.locator(".ch4-souq-stall .modal-actions button").allInnerTexts(),
      ["カラクチャイ 100円（約2ディルハム）", "シャワルマ 500円（約10ディルハム）", "ルカイマット 500円（約10ディルハム）", "何も買わない"]);
    assert.match(await page.locator(".ch4-souq-stall .modal-body").innerText(), /「マルハバ」/);
    assert.equal(await page.locator(".toast", { hasText: "昼の暑さで いつもより体力を使った" }).count(), 1, "The heat is shown");
    await page.locator(dt("stall-shawarma")).click();
    await dubaiMap(page, { day: 51, slot: 1 });
    state = await get(page);
    assert.equal(state.money, money - 500, "A shawarma is 500 yen");
    assert.equal(state.stamina, 60 - 15 + 12, "The midday souq takes 15, the shawarma gives back 12");
    assert((await backlog(page)).some(text => text.startsWith("回る肉の塊を")));
    // 夜のカフェ・ランタン（初めての夜）
    await go(page, "ch4_dubai_cafe");
    await page.locator(dt("dubai-cafe-customer")).click();
    await page.locator(dt("cafe-order-grape_mint")).click();
    await dubaiMap(page, { day: 52, slot: 0 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_dubai_nights, { center_cafe: 1 });
    assert.equal(state.money, money - 500 - 3000);
    let lines = await backlog(page);
    const nightLine = "夜のカフェ・ランタンは テラスの席までほとんど埋まっていた";
    const nightMore = "客の入りは 日付が変わるころまで途切れないらしい 店員が 空いた席を探して回っている";
    assert(lines.includes(nightLine) && lines.includes(nightMore), "The first night is the short night scene");
    assert(lines.includes("マルハバ 前と同じ 窓際のお席でよろしいですか"), "The staff greets with marhaba");
    assert(state.growth?.read?.includes("ch4_dubai_night_center_cafe"), "The first night counts as a spot scene (level progression)");
    // 翌日の昼のクリーク沿い（夜ほど休まらない）
    const max = await page.evaluate(async () => (await import("./js/core/stats.js")).maxStamina());
    const before = state.stamina;
    await go(page, "ch4_dubai_creek");
    await dubaiMap(page, { day: 52, slot: 1 });
    state = await get(page);
    assert.equal(state.stamina, Math.min(max, before + 12), "The midday creek walk restores 12");
    // 二度目の夜は一行だけ
    await go(page, "ch4_dubai_cafe");
    await page.locator(dt("dubai-cafe-customer")).click();
    await page.locator(dt("cafe-order-mint")).click();
    await dubaiMap(page, { day: 53, slot: 0 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_dubai_nights, { center_cafe: 2 });
    lines = await backlog(page);
    assert.equal(lines.filter(text => text === nightLine).length, 2, "The night line is read on every night visit");
    assert.equal(lines.filter(text => text === nightMore).length, 1, "The rest of the night scene only on the first night");
  });

  await check("the-night-of-day-twelve-leads-to-the-eve-of-the-world-tournament", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      p.read.ch4_stranger_second = true;
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    assert.equal(await page.locator(dt("pin-ch4_dubai_alley")).count(), 1, "The alley is open after the promise");
    await go(page, "ch4_dubai_inn");
    // DAY12 の宿では前日リハーサルの申し出が先に出る。このケースは受けずに「いつもの宿」を選び、従来どおり前夜へ進む。
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    // DAY12 の夜を越えると DAY13（前夜祭の日）の前夜の流れ。前夜祭の繋ぎ場面から。
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    const state = await get(page);
    assert.equal(state.flags._ch4_rehearsal, undefined, "Skipping the rehearsal leaves no rehearsal record");
    assert.equal(state.flags._ch4.part, "eve");
    assert.equal(state.flags._ch4.day, 13);
    assert.equal(state.day, 61);
    assert.match(await page.locator(dt("ch4-eve")).innerText(), /DAY 13・前夜/);
    // 龍々水煙館で会っていなければ、前夜祭は今までどおりの初登場（名前だけ聞いていた）。
    await page.locator(dt("ch4-continue")).click();
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_stranger_third"]`).waitFor({ timeout: 60000 });
    const lines = await backlog(page);
    assert(lines.some(text => text.includes("名前だけは 聞いたことがあった")), "first sight at the reception");
    assert(!lines.some(text => text.includes("店の時より")), "No shop acquaintance without a visit");
    const after = await get(page);
    assert.equal(after.met.master_hookah, true);
    // 前夜祭や強制イベントでは好感度は上がらない。初対面の♥1（#2615）も通常の出会いだけに付く（2026-11-06 オーナー決定）。
    assert.equal(after.affinity.master_hookah || 0, 0, "The reception itself gives no affection");
  });

  // 店の仕事と期限の出会いを先に読んだ経路。DAY12の買い出し後にだけ、スミさんの電話を任意で聞ける。
  for (const answer of [true, false]) await check(`day-twelve-delayed-sumi-call-${answer ? "answer" : "rest"}`, async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_stranger_first", "ch4_festa", "ch4_stranger_second", "ch4_story_briefing", "ch4_story_venue"]) p.read[id] = true;
      p.firstDay = 8;
      value.flags._ch4_dubai_talks = { naru: 3 };
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    await go(page, "ch4_dubai_creek");
    const takeCall = page.locator(dt("ch4-last-night-call-answer"));
    const rest = page.locator(dt("ch4-last-night-call-rest"));
    await takeCall.waitFor();
    const before = await get(page);
    assert(before.flags._ch4.read.ch4_story_market);
    assert.equal(before.slot, 2);
    assert(!before.flags._ch4.read.ch4_story_sumi_call);
    if (answer) {
      await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = false; });
      await takeCall.click();
      await page.locator("#vn.active").waitFor();
      assert.equal(await page.evaluate(async () => (await import("./js/core/audio.js")).requestedBgm()), "bgm_window");
      await loadSlot(page);
      await takeCall.waitFor();
      assert(!(await get(page)).flags._ch4.read.ch4_story_sumi_call, "Interrupted call is not read and can be chosen again");
      await takeCall.click();
    } else {
      await rest.click();
    }
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    const after = await get(page);
    assert.equal(after.flags._ch4.day, 13);
    assert.equal(after.flags._ch4.part, "eve");
    assert.equal(after.flags._ch4.read.ch4_story_sumi_call === true, answer);
    assert(!after.flags._ch4.read.ch4_story_press && !after.flags._ch4.read.ch4_story_yosegaki);
    assert.equal(after.flags._ch4_sheikh_revealed, false);
    assert.equal(after.money, before.money);
    assert.deepEqual(after.affinity, before.affinity);
  });

  // DAY12 の宿の前日リハーサルを受ける側: 本番と同じ一台（20g・調整3回）を作って講評まで読むと記録が残り、
  // 1行動・体力16を使う。お金は減らない。宿は一日一度きりなので、夜は別の行き先で一日を終えて前夜祭へ進む。
  await check("day-twelve-inn-rehearsal-runs-a-full-practice-into-the-eve", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 0; p.day = 12;
      p.read.ch4_stranger_second = true;
      value.stats.guts = 10; // 根性の軽減なしで、リハーサルの基本消費16を確かめる。
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 0 });
    const before = await get(page);
    await go(page, "ch4_dubai_inn");
    await page.locator(dt("ch4-rehearsal")).waitFor();
    await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = "good"; });
    await page.locator(dt("ch4-rehearsal")).click();
    await dubaiMap(page, { day: 60, slot: 1 });
    const state = await get(page);
    assert.equal(state.flags._ch4_rehearsal?.feedbackRead, true, "The rehearsal feedback was read");
    assert(["great", "good", "rough", "burnt"].includes(state.flags._ch4_rehearsal?.result), "The rehearsal result is recorded");
    const rehearsal = state.flags._craft_practice_runs.at(-1);
    assert.equal(rehearsal.kind, "rehearsal");
    assert.equal(Object.values(rehearsal.mix).reduce((a, b) => a + b, 0), 20);
    assert.equal(rehearsal.adjustments, 3);
    assert.equal(rehearsal.careScores.length, 3);
    assert.deepEqual(state.flavorStock, before.flavorStock);
    assert.equal(state.stamina, before.stamina - 16, "The rehearsal costs 16 stamina");
    assert.equal(state.money, before.money, "The rehearsal is free");
    // 宿は一日一度きり（リハーサルで使ったので夜は「今日はもう行った」）。別の行き先で一日を終えると前夜祭の流れへ。
    await go(page, "ch4_dubai_creek");
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    const eve = await get(page);
    assert.equal(eve.flags._ch4.part, "eve");
    assert.equal(eve.flags._ch4.day, 13);
  });

  // 龍々水煙館: 最初から地図にあり、初来店で王煙楼が名乗る（面識・一台6,000円・好感度）。SAVE/LOAD をはさんでも
  // 段階は増えも減りもせず、翌日の来店で次の段階（水烟袋）へ進む（同じ行き先は一日一度）。
  await check("longlong-shop-is-open-from-the-start-and-advances-like-a-rival-shop", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      p.read.ch4_inn_tool_care = true;
      value.day = p.startDay + 1; value.slot = 0; p.day = 2;
      value.money = 50000;
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 50, slot: 0 });
    let state = await get(page);
    const money = state.money;
    assert.equal(state.met.master_hookah, undefined, "Not met before the shop");
    await go(page, "ch4_dubai_longlong");
    await dubaiMap(page, { day: 50, slot: 1 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_longlong, { read: { ch4_longlong_first: true }, talks: 0 });
    assert.equal(state.met.master_hookah, true, "Wang introduces himself at his shop");
    assert.equal(state.flags._intro_master_hookah, true, "The intro cut-in was shown at the shop");
    assert(state.flavorLessons.includes("ch4_longlong_first"));
    assert.equal(state.money, money - 6000, "One shisha at the Longlong shop is 6,000 yen (Dubai lounge price)");
    const firstHeart = state.affinity.master_hookah;
    assert(firstHeart >= 9, `The first visit reaches one heart (${firstHeart})`);
    assert((await backlog(page)).some(text => text.includes("王煙楼だ この店の主をしている")));
    // SAVE/LOAD: 同じ時間帯から再開しても、記録・好感度は増えない。次の来店は水烟袋の段階。
    await loadSlot(page);
    await dubaiMap(page, { day: 50, slot: 1 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_longlong, { read: { ch4_longlong_first: true }, talks: 0 });
    assert.equal(state.affinity.master_hookah, firstHeart);
    assert(await page.locator(`${dt("pin-ch4_dubai_longlong")}.off`).count(), "Once a day, like the other shops");
    await go(page, "ch4_dubai_creek");
    await dubaiMap(page, { day: 51, slot: 0 });
    await go(page, "ch4_dubai_longlong");
    await dubaiMap(page, { day: 51, slot: 1 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_longlong.read, { ch4_longlong_first: true, ch4_longlong_second: true });
    assert(state.affinity.master_hookah >= 20, "Two stage talks reach two hearts");
    assert(!(await backlog(page)).filter(text => text.includes("王煙楼だ ")).slice(1).length, "No second self-introduction");
  });

  // 無料の締めくくりは所持金に関係なく読める。翌日の普通の一台は6,000円に戻る。
  for (const money of [0, 5999]) await check(`longlong-free-finale-with-${money}-yen`, async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      p.read.ch4_inn_tool_care = true;
      value.day = p.startDay + 1; value.slot = 0; p.day = 2;
      value.met.master_hookah = true; value.affinity.master_hookah = 66;
      value.flags._intro_master_hookah = true;
      value.flags._ch4_longlong = { read: Object.fromEntries([
        "ch4_longlong_first", "ch4_longlong_second", "ch4_longlong_third", "ch4_longlong_fourth", "ch4_longlong_fifth",
      ].map(id => [id, true])), talks: 0 };
    });
    await page.evaluate(async money => {
      const core = await import("./js/core/state.js"); core.state.money = money; core.save();
    }, money);
    await loadSlot(page);
    await dubaiMap(page, { day: 50, slot: 0 });
    await page.locator(dt("pin-ch4_dubai_longlong")).click();
    assert.equal(await page.locator(dt("map-go")).isEnabled(), true, "map lets a free finale through the affordability gate");
    await page.locator(dt("map-go")).click();
    await dubaiMap(page, { day: 50, slot: 1 });
    let state = await get(page);
    assert.equal(state.money, money);
    assert(state.finales.master_hookah, "actual bonds runner recorded the completed finale");
    assert(!state.owned.includes("suyaki_master_hookah"));
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_master_hookah_a, undefined);
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_master_hookah_b, undefined, "finale grants no mouthpiece");
    assert.equal(state.flags._ch4_longlong.talks, 0, "a free finale is not an ordinary paid revisit");
    await loadSlot(page);
    await dubaiMap(page, { day: 50, slot: 1 });
    state = await get(page);
    assert.equal(state.money, money); assert(state.finales.master_hookah);
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_master_hookah_a, undefined);
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.bond_master_hookah_b, undefined, "finale grants no mouthpiece");
    await go(page, "ch4_dubai_creek");
    await dubaiMap(page, { day: 51, slot: 0 });
    await page.locator(dt("pin-ch4_dubai_longlong")).click();
    assert.equal(await page.locator(`${dt("pin-ch4_dubai_longlong")}.off`).count(), 1, "the next ordinary visit is unavailable");
    assert.match(await page.locator(".map-info").getAttribute("aria-label"), /お金が足りない.*6,000/, "blocked by the restored 6,000-yen price, not a daily visit lock");
    assert.equal(await page.locator(dt("map-go")).count(), 0, "unavailable destinations do not expose the map-go action");
    assert.equal((await get(page)).money, money);
  });

  // 先に龍々水煙館で会っていれば（面識）、前夜祭の王煙楼は顔見知りとして迎え、初対面の地の文・名乗りを繰り返さない。
  await check("eve-reception-greets-wang-as-an-acquaintance-after-the-shop", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      // 龍々水煙館に一度通った（初来店で名乗った）保存
      value.flags._ch4_longlong = { read: { ch4_longlong_first: true }, talks: 0 };
      value.flags._met_master_hookah = true; value.flags._intro_master_hookah = true;
      value.met.master_hookah = true;
      value.affinity.master_hookah = 13;
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    await go(page, "ch4_dubai_inn");
    // 前日リハーサルは受けずに「いつもの宿」で前夜へ進む（DAY12 の宿の申し出）。
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    await page.locator(dt("ch4-continue")).click();
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_stranger_third"]`).waitFor({ timeout: 60000 });
    const lines = await backlog(page);
    assert(lines.some(text => text.includes("店の時より 客が多いだろう")), "Wang greets a familiar face");
    assert(!lines.some(text => text.includes("名前だけは 聞いたことがあった") || text.includes("県大会のモニターで見た技")), "No first-sight narration");
    const state = await get(page);
    assert.equal(state.affinity.master_hookah, 13, "The reception does not add affection");
    assert.equal(state.flags._ch4.read.ch4_wang_reception, true);
  });

  // 同行なしで、凛想（恋人）とましろ（第3章クリア）が別便で応援に来る。前夜祭の日に凛想→ましろちゃんの到着を読み、
  // 前夜祭の後、到着した凛想を前夜に誘える。到着の場面を読む途中でロードしても、同じ到着から読み直し二重に確定しない。
  // 2人目の到着カードは「もう一人」の文になる。到着の後・前夜祭の前は、二人と夕方を過ごせる（#3097）。
  await check("a-separate-flight-lover-arrives-on-the-festival-day-and-can-be-invited", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      value.lovers = ["rio"]; value.met.rio = true; value.contacts.push("rio");
      value.flags._overseas_companion = { decided: true, companion: null, supports: ["rio", "mashiro"] };
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    await go(page, "ch4_dubai_inn");
    // 前日リハーサルは受けずに「いつもの宿」で前夜へ進む（DAY12 の宿の申し出）。
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    const arrival = id => `${dt("ch4-arrival")}[data-scene="${id}"]`;
    await page.locator(arrival("ch4_rio_dubai_girlfriend")).waitFor({ timeout: 60000 });
    assert.match(await page.locator(dt("ch4-arrival")).innerText(), /DAY 13・前夜祭の日/);
    assert.match(await page.locator(dt("ch4-arrival")).innerText(), /ドバイに着いたらしい/);
    assert.equal((await get(page)).flags._ch4.part, "eve");
    // 到着の場面を読んでいる途中（自動送りを止めて会話が開いた所）でロードする。
    await page.evaluate(async () => { (await import("./js/vn/engine.js")).vnTest.turbo = false; });
    await page.locator(dt("ch4-continue")).click();
    await page.locator("#vn.active").waitFor();
    await loadSlot(page);
    await page.locator(arrival("ch4_rio_dubai_girlfriend")).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch4.read.ch4_rio_dubai_girlfriend, undefined, "A read cut off by LOAD commits nothing");
    await page.locator(dt("ch4-continue")).click();
    await page.locator(arrival("ch4_mashiro_dubai_friend")).waitFor();
    assert.equal((await get(page)).flags._ch4.read.ch4_rio_dubai_girlfriend, true);
    assert.match(await page.locator(dt("ch4-arrival")).innerText(), /もう一人着いたらしい/);
    await page.locator(dt("ch4-continue")).click();
    // 到着の後は、必ず砂浜へ（水着回は強制イベント・SPC25）。凛想・ましろちゃん・なるみんなで遊び、解散のあと恋人の凛想を誘う。
    assert.deepEqual((await playBeach(page, { invitees: ["rio"], invite: "rio" })).cast, ["rio", "mashiro", "naru"]);
    assert((await backlog(page)).some(text => text.includes("さっきのデータの続き")), "Rio's moment for two after the group");
    // #3097: 到着した凛想（恋人版）と、視察で来たましろちゃん（友人版）とも、前夜祭の前に夕方を一度ずつ過ごせる。
    const eveCard = `${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`;
    await page.locator(eveCard).waitFor({ timeout: 60000 });
    assert.equal(await page.locator(dt("ch4-arrival-evening-rio")).innerText(), "凛想と夕方を過ごす");
    assert.equal(await page.locator(dt("ch4-arrival-evening-mashiro")).innerText(), "ましろと夕方を過ごす");
    await page.locator(dt("ch4-arrival-evening-mashiro")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch4.read.ch4_mashiro_dubai_friend_evening === true, null, { timeout: 60000 });
    await page.locator(eveCard).waitFor({ timeout: 60000 });
    assert.equal(await page.locator(dt("ch4-arrival-evening-mashiro")).count(), 0, "The friend evening is read once");
    assert.equal(await page.locator(dt("ch4-arrival-evening-rio")).count(), 1, "Rio's evening stays optional");
    assert((await backlog(page)).some(text => text.includes("食べ物の写真が多い")), "The friend evening scene was played");
    assert.equal((await get(page)).flags._ch4.read.ch4_mashiro_dubai_evening, undefined, "No lover evening for a friend");
    await page.locator(dt("ch4-continue")).click();
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_stranger_third"]`).waitFor();
    assert.equal(await page.locator(dt("ch4-arrival-evening-rio")).count(), 0, "The evening ends when the festival starts");
    await page.locator(dt("ch4-continue")).click();
    await page.locator(dt("ch4-evening")).waitFor();
    assert.match(await page.locator(dt("ch4-evening")).innerText(), /と過ごす時間がある/);
    await page.locator(dt("ch4-evening-date")).click();
    await page.waitForFunction(() => !!window.__remake.state.flags._ch4_evening, null, { timeout: 60000 });
    const state = await get(page);
    assert.deepEqual(state.flags._ch4_evening, { kind: "date", participants: ["rio"] }, "The friend evening is not the eve date");
    assert.equal(state.flags._ch4.read.ch4_mashiro_dubai_friend, true);
    assert.equal(state.flags._ch4.read.ch4_rio_dubai_evening, undefined, "An unread evening stays unread");
  });

  // 「みんな来ちゃった」（SPC28 4-2）: 同じ便のひよりと、別便の栞さん。到着を読み終えたら、砂浜の前に一度、はじめの内心と、
  // 二人に返した六時の約束が重なるプチ修羅場（core/petit-shuraba.js の dubai）。ごまかして、そのまま砂浜へ。好感度・お金は変えない。
  await check("two-lovers-in-dubai-inner-voice-and-six-oclock-clash-before-the-beach", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      value.flags._ch4_tour = { with: "hiyori" };
      value.lovers = ["minto", "hiyori"]; Object.assign(value.met, { minto: true, hiyori: true }); value.contacts.push("minto", "hiyori");
      value.flags._minto_name_known = true;
      value.flags._overseas_companion = { decided: true, companion: "hiyori", supports: ["tsumugi", "minto", "mashiro"], guests: [] };
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    const before = await get(page);
    await go(page, "ch4_dubai_inn");
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    // 別便の到着（つむぎ・栞さん・ましろちゃん）を順に読む
    for (let i = 0; i < 3; i++) {
      await page.locator(dt("ch4-arrival")).waitFor({ timeout: 60000 });
      await page.locator(dt("ch4-continue")).click();
      await page.waitForFunction(n => Object.keys(window.__remake.state.flags._ch4.read).filter(id => /_dubai_(girlfriend|friend)$/.test(id)).length === n, i + 1);
    }
    // 恋人が二人（栞さん・ひよりさん）: 誘えるのは一人だけ。ここでは誰も誘わない。
    const beach = await playBeach(page, { invitees: ["minto", "hiyori"], invite: null });
    assert.deepEqual(beach.cast, ["tsumugi", "minto", "mashiro", "hiyori", "naru"]);
    assert(!(await backlog(page)).some(text => text.includes("……誘うの 遅い")), "declining skips the moment for two");
    const state = await get(page);
    assert.equal(state.flags._ch4_lovers_inner, true, "the inner voice is read once before the beach");
    assert.equal(state.flags._petit_seen_dubai, true, "the six o'clock clash counts as a petit shuraba");
    assert.equal(state.flags._petit_count, 1);
    assert.deepEqual(state.lovers, before.lovers, "nobody is dumped or reconciled");
    assert.deepEqual({ minto: state.affinity.minto, hiyori: state.affinity.hiyori }, { minto: before.affinity.minto, hiyori: before.affinity.hiyori });
    assert.equal(state.money, before.money);
    const log = await backlog(page);
    for (const text of ["（栞さん ひよりさん……みんな 来てくれた）", "（二人とも この宿の この廊下のどこかにいる）", "夕方の六時の欄に 約束が二つ並んでいる",
      "はじめくん 六時にロビーでお茶しよ 前夜祭の前に ちょっとだけ", "六時にロビーで 前夜祭の案内を説明するね 全部読んでおいたから",
      "…砂浜！ みんなで砂浜に行こうって ちょうど言いに来たところで！"])
      assert(log.includes(text), `the lovers scene: ${text}`);
    // 前夜祭の前の地図へ。読み直しはしない（LOADしても出ない）
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    await loadSlot(page);
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._petit_count, 1, "not read again after LOAD");
  });

  // IR18: 別便で着いたサメちゃん（恋人）とは、到着の後、前夜祭の前に夕方を任意で一度過ごせる。読むと同じカードに戻り、
  // 前夜祭へ進める。読んだ後は出ない。前夜は到着した恋人として誘える。
  await check("an-arrived-lover-can-spend-the-festival-day-evening-once", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      value.lovers = ["samechan"]; value.met.samechan = true; value.contacts.push("samechan");
      value.flags._overseas_companion = { decided: true, companion: null, supports: ["samechan"] };
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    await go(page, "ch4_dubai_inn");
    // 前日リハーサルは受けずに「いつもの宿」で前夜へ進む（DAY12 の宿の申し出）。
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    await page.locator(`${dt("ch4-arrival")}[data-scene="ch4_samechan_dubai_girlfriend"]`).waitFor({ timeout: 60000 });
    const evening = dt("ch4-arrival-evening-samechan");
    assert.equal(await page.locator(evening).count(), 0, "The arrival comes first");
    await page.locator(dt("ch4-continue")).click();
    // 到着の後は、必ず砂浜へ（強制・SPC25）。サメちゃんとなるで遊び、解散のあと恋人のサメちゃんを誘う。
    assert.deepEqual((await playBeach(page, { invitees: ["samechan"], invite: "samechan" })).cast, ["samechan", "naru"]);
    assert.equal(await page.locator(evening).count(), 0, "The beach comes before the evening");
    const eveCard = `${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`;
    await page.locator(eveCard).waitFor({ timeout: 60000 });
    assert.match(await page.locator(dt("ch4-eve")).innerText(), /前夜祭の日/);
    assert.match(await page.locator(dt("ch4-eve")).innerText(), /夕方になった/);
    await page.locator(evening).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch4.read.ch4_samechan_dubai_evening === true, null, { timeout: 60000 });
    await page.locator(eveCard).waitFor({ timeout: 60000 });
    assert.equal(await page.locator(evening).count(), 0, "The evening is read once");
    // 夕方の場面を読み終えたので、前夜のカードは夜に戻る（砂浜は済ませた・SPC25）。
    assert.match(await page.locator(dt("ch4-eve")).innerText(), /夜になった/);
    assert.equal(await page.locator(dt("ch4-go-beach")).count(), 0, "No optional beach button any more");
    assert((await backlog(page)).some(text => text.includes("印をつけておいた 夕飯はここ")), "The evening scene was played");
    let state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_wang_reception, undefined, "The evening does not move the eve");
    assert.equal(state.flags._ch4.part, "eve");
    for (const id of ["ch4_wang_reception", "ch4_stranger_third"]) {
      await page.locator(`${dt("ch4-eve")}[data-scene="${id}"]`).waitFor();
      await page.locator(dt("ch4-continue")).click();
    }
    await page.locator(dt("ch4-evening")).waitFor();
    await page.locator(dt("ch4-evening-date")).click();
    await page.waitForFunction(() => !!window.__remake.state.flags._ch4_evening, null, { timeout: 60000 });
    state = await get(page);
    assert.deepEqual(state.flags._ch4_evening, { kind: "date", participants: ["samechan"] });
    assert.deepEqual(state.flags._ch4_beach, { cast: ["samechan", "naru"], invited: "samechan" }, "The forced beach was recorded");
  });
  // 水着回（SPC18・Issue #3657）: 前夜祭の日の夕方、到着した人たちと砂浜へ。砂浜にいる人から3人まで選んで遊ぶ。
  // 恋人でも友人でも同じ台本。最後まで読んだ時だけ遊んだ相手を確定し、好感度・お金は動かさない。一度だけ。
  await check("the-festival-day-beach-with-the-people-who-arrived", async page => {
    await seed(page, (value, progress) => {
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_dubai_souq", "ch4_stranger_first", "ch4_festa", "ch4_inn_tool_care", "ch4_stranger_second"]) p.read[id] = true;
      p.firstDay = 1;
      value.day = p.startDay + 11; value.slot = 1; p.day = 12;
      value.lovers = ["rio"]; value.met.rio = true; value.contacts.push("rio");
      // ♥5の男の友人（SPC21）のスティーブも別便で来る。到着を読めば、なると一緒に砂浜の男の枠に入る（SPC24）。
      value.flags._overseas_companion = { decided: true, companion: null, supports: ["tsumugi", "rio", "mashiro"], guests: ["steve"] };
    });
    await loadSlot(page);
    await dubaiMap(page, { day: 60, slot: 1 });
    await go(page, "ch4_dubai_inn");
    await page.locator(dt("ch4-rehearsal-rest")).waitFor();
    await page.locator(dt("ch4-rehearsal-rest")).click();
    for (const scene of ["ch4_tsumugi_dubai_friend", "ch4_rio_dubai_girlfriend", "ch4_mashiro_dubai_friend", "ch4_steve_dubai"]) {
      await page.locator(`${dt("ch4-arrival")}[data-scene="${scene}"]`).waitFor({ timeout: 60000 });
      assert.equal(await page.locator(dt("ch4-beach")).count(), 0, "Arrivals come before the beach");
      await page.locator(dt("ch4-continue")).click();
    }
    const eveCard = `${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`;
    // 水着回は強制イベント（SPC25）。到着を読み終えると、ボタンを押さずに砂浜へ。来た人みんなで一本の場面（「〜と遊ぶ」の札は無い）。
    const before = await get(page);
    await page.locator(dt("ch4-beach-invite")).waitFor({ timeout: 60000 });
    assert.equal(await page.locator(eveCard).count(), 0, "The beach comes before the eve card");
    assert((await backlog(page)).some(line => line.includes("それは考えてなかった")), "Steve's arrival was read");
    assert.equal((await get(page)).flags._ch4_beach, undefined, "Nothing is committed until the end");
    for (const id of ["tsumugi", "mashiro", "naru", "steve"]) assert.equal(await page.locator(dt(`ch4-beach-invite-${id}`)).count(), 0, `${id} is not a lover`);
    const record = await playBeach(page, { invitees: ["rio"], invite: "rio" });
    await page.locator(eveCard).waitFor({ timeout: 60000 });
    const state = await get(page);
    assert.deepEqual(record, { cast: ["tsumugi", "rio", "mashiro", "naru", "steve"], invited: "rio" });
    assert.deepEqual([state.money, state.affinity, state.stats, state.day, state.flags._ch4.part],
      [before.money, before.affinity, before.stats, before.day, "eve"], "The beach pays nothing and keeps the day");
    assert.equal(await page.locator(dt("ch4-go-beach")).count(), 0, "The beach is once");
    const lines = await backlog(page);
    for (const text of ["裸足では熱いくらいだ", "使用感のテスト", "猫です 丸くなって 寝てるところ", "雲ごしの夕日も 悪くない", "ひとまず解散だ", "さっきのデータの続き", "前夜祭の時間だ"])
      assert(lines.some(line => line.includes(text)), text);
    for (const text of ["……誘うの 遅い", "ヌールさんが", "温度計を", "首まで砂に"]) assert(!lines.some(line => line.includes(text)), `absent: ${text}`);
  });
});

