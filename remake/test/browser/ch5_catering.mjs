// 第5章の出張シーシャの依頼（DLV・chapters/ch5-catering.js）を、実際の朝のLIME・地図・場面で確かめる。
// 1. 依頼のLIMEが届く → 「引き受けます」→ その日は地図に出ない → 翌日、決まった時間帯に「出張シーシャ」→ 葉の組み合わせを選ぶ
//    → ぴったりならくじ券+10、合うなら+5（くじ券は1枚500円分・GCH25。手取り入金・行動1回・体力を使う）。
// 2. 「今回は見送ります」→ 何も減らず、地図にも出ない。次の依頼は数日後。
// 3. 期限: 引き受けたまま日が過ぎたら、スミさんの「気にすんな」が届いて地図から消える。返事をしないまま締め切られた依頼は、返事のボタンが出ない。
// 4. 縦の地図の tonari から未返信の依頼をつむぎに任せ、再開後も予約を確かめる。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { artifacts, baseURL, checkMapActionLayout, pickMapPin, sourceStageSuite } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const mapReady = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    && document.querySelector('.map:not(.done):not([data-revealing="true"])[data-region="home"] [data-test=pin-tonari]')
    && !document.querySelector("#modal.show");
}, [day, slot], { timeout: 60000 });
const clearLog = page => page.evaluate(async () => (await import("./js/vn/engine.js")).clearLog());
const logText = page => page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text).join("\n"));
const model = page => page.evaluate(async () => {
  const m = await import("./js/chapters/ch5-catering-model.js");
  return { requests: structuredClone(m.CATERING_REQUESTS), gap: m.REQUEST_GAP_DAYS, job: m.JOB_DAYS, stamina: m.CATERING_STAMINA };
});

const START = 49; // 第5章の1日目。51日目＝第5章の3日目の朝に、最初の依頼が届く
/** 第5章の自由行動の保存を作って LOAD する（朝の LIME は LOAD の後に届く）。 */
async function seed(page, { day = 51, slot = 0, seedValue = 0, flags = {}, inbox = [], met = {}, turbo = true } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ day, slot, seedValue, flags, inbox, met, START }) => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 5, day, slot, phase: "daily", money: 50000, stamina: 100, weatherSeed: 5, seed: seedValue,
      lovers: [], contacts: ["sumi"], kujiTickets: 0 });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
      _ch2_preparation_started: true, _ch2_region: "home", _lime_opened: true, _lime_tut: 1,
      _ch5: { startDay: START, stage: 2, part: "free", titleSeen: true,
        read: { ch5_bridge_after_return: true, ch5_opening: true }, scheduleDecision: null, aftermath: 0, finale: 0,
        finaleScenes: null, won: null, secondCup: null },
      _ch5_match_scheduled: false, _ch5_match_started: false, _ch5_after_party: true, _ch5_region_started: true, ...flags };
    value.inbox = inbox;
    Object.assign(value.met, met);
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save();
  }, { day, slot, seedValue, flags, inbox, met, START });
  await reopen(page, { turbo });
}
async function reopen(page, { turbo = true } = {}) {
  await page.reload();
  const portrait = new URL(page.url()).searchParams.get("look") === "vertical";
  await page.locator(dt(portrait ? "vt-title-continue" : "title-continue")).click();
  await page.evaluate(async turbo => {
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = turbo; vn.vnTest.choose = () => 0;
  }, turbo);

}
/** 今の保存を書き換えて保存し、LOAD し直す（日を進める等）。 */
async function rewrite(page, change) {
  await page.evaluate(async change => {
    const core = await import("./js/core/state.js");
    new Function("s", change)(core.state);
    core.save();
  }, change);
  await reopen(page);
}
/** スミさんのトークを開いて、返事を一つ選び、スマホを閉じる。 */
async function replyToSumi(page, text, note, advice = null) {
  await page.locator(dt("hud-phone")).click();
  await page.locator(dt("lime-chat-sumi")).click();
  await page.getByRole("button", { name: text, exact: true }).click();
  if (advice) await page.getByRole("button", { name: advice, exact: true }).click();
  await page.locator(".lime-chat .lime-note", { hasText: note }).waitFor();
  await page.locator(dt("phone-next")).click();
  await page.locator(dt("phone-close")).click();
  await page.locator(".phone-overlay").waitFor({ state: "detached" });
}
const offerOf = state => state.flags._ch5_catering?.offer ?? null;

await sourceStageSuite("ch5-catering", async check => {
  await check("business-origin-skip-and-save-load-once", async page => {
    // 第5章ではスミさんの初登場は通過済み。未見だとカットインがSKIPを止める（#4875）。
    await seed(page, { day: START, turbo: false, flags: { _intro_sumi: true } });
    await page.locator(".vn-text", { hasText: "申込用紙" }).waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      core.config.skipSeenOnly = false;
    });
    await page.locator(dt("vn-skip")).click();
    await mapReady(page, { day: START, slot: 0 });
    let value = await get(page);
    assert.equal(value.flags._intro_ch5_catering_business, true, "SKIP完読も相談は一度だけ確定する");
    assert.equal(value.money, 50000); assert.equal(value.stamina, 100); assert.equal(value.slot, 0);
    assert.equal(value.flags._ch5_catering?.offers || 0, 0, "相談だけで依頼日を前倒ししない");
    assert.match(await logText(page), /ちゃっかりしてますね/);
    assert.match(await logText(page), /俺も乗ったんです/);
    await clearLog(page);
    await reopen(page);
    await mapReady(page, { day: START, slot: 0 });
    value = await get(page);
    assert.equal(value.flags._intro_ch5_catering_business, true);
    assert.doesNotMatch(await logText(page), /申込用紙|ちゃっかり|俺も乗った/);
    assert.equal(value.money, 50000); assert.equal(value.stamina, 100); assert.equal(value.slot, 0);
  });

  for (const fit of ["best", "ok"]) await check(`request-accept-then-serve-${fit}`, async page => {
    // 地元の店の行き先がそろった地図で、ピンの重なりも見る（昼の会・夜の会の両方）
    await seed(page, { seedValue: fit === "best" ? 0 : 3, met: { naru: true, adam: true, minto: true }, flags: { _kannon_growth_intro_done: true } });
    await mapReady(page, { day: 51, slot: 0 });
    const { requests, job, stamina } = await model(page);
    let state = await get(page);
    const offer = offerOf(state);
    assert(offer && offer.accepted === null, "a request arrived this morning");
    const entry = requests.find(r => r.id === offer.id);
    const item = state.inbox.find(i => i.id === offer.msg);
    assert.equal(item?.msg?.sender, "sumi", "Sumi forwards the shop's request");
    assert(item.msg.messages.some(line => line.includes(`手取りは${entry.payout.toLocaleString("ja-JP")}円`)));
    assert(item.msg.messages.some(line => line.includes(`取り分は${(entry.payout / 2).toLocaleString("ja-JP")}円`)));
    assert.equal(item.read, false);
    assert.equal(await page.locator(dt("pin-ch5_catering")).count(), 0, "not on the map before accepting");

    await replyToSumi(page, "引き受けます", "引き受けた");
    state = await get(page);
    assert.deepEqual([offerOf(state).accepted, offerOf(state).until], [51, 51 + job]);
    assert.equal(await page.locator(dt("pin-ch5_catering")).count(), 0, "the job starts tomorrow");

    // 翌日、その依頼の時間帯（昼の会・夜の会）に地図から向かう
    await rewrite(page, `s.day = 52; s.slot = ${entry.slot}; s.flags._morning_52 = true;`);
    await mapReady(page, { day: 52, slot: entry.slot });
    const before = await get(page);
    const pin = page.locator(dt("pin-ch5_catering"));
    assert.equal(await pin.count(), 1, "the job is on the home map");
    // ほかの行き先のピンと、右下の案内の枠に重ならない
    const layout = await page.evaluate(() => {
      const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom }; };
      const map = document.querySelector(".map:not(.done) .map-pins"), mine = map.querySelector('[data-spot="ch5_catering"]');
      return { mine: box(mine), info: box(document.querySelector(".map:not(.done) .map-info")),
        others: [...map.querySelectorAll(".spot-pin")].filter(node => node !== mine).map(node => ({ id: node.dataset.spot, ...box(node) })) };
    });
    const apart = (a, b) => a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y;
    for (const other of [...layout.others, { id: "map-info", ...layout.info }]) assert(apart(layout.mine, other), `ch5_catering と ${other.id} が重なる`);
    await clearLog(page);
    await pin.click();
    await page.locator(dt("map-go")).click();
    await page.locator(dt("catering-go")).click();
    const index = entry.options.findIndex(o => o.fit === fit);
    await page.locator(dt(`catering-option-${index}`)).click();
    // 夜の会なら、そのまま夜が明けて翌日の昼の地図へ
    await (entry.slot === 0 ? mapReady(page, { day: 52, slot: 1 }) : mapReady(page, { day: 53, slot: 0 }));
    state = await get(page);
    const text = await logText(page);
    assert.match(text, /道具を返しに tonariへ寄った/, "back at tonari with Sumi after the job");
    assert.equal(state.kujiTickets, fit === "best" ? 10 : 5, `${fit} → tickets`);
    assert.equal(state.money, before.money + entry.payout, "the contract take-home pay is credited once");
    assert.equal(offerOf(state), null, "the request is done");
    assert.equal(state.flags._ch5_catering.served[entry.id], 1);
    assert.deepEqual(state.flags._ch5_catering.last, { id: entry.id, day: 52, performer: "hajime", fit, tickets: fit === "best" ? 10 : 5, payout: entry.payout, paid: entry.payout });
    assert.equal(state.visitedDay.ch5_catering, 52, "one action on the map");
    // 体力は mukai のシフトと同じだけ使う（盤の恩恵で少し軽くなることがある）。夜の会は、そのあと眠って戻る
    if (entry.slot === 0) assert(state.stamina < before.stamina && state.stamina >= before.stamina + stamina,
      `the job uses stamina like a shift (${before.stamina} → ${state.stamina})`);
    assert.equal(state.flags._ch5.part, "free", "the story does not move");
    assert.equal(await page.locator(dt("pin-ch5_catering")).count(), 0, "gone from the map");
  });

  const portrait = { isMobile: true, hasTouch: true, pageReadySelector: dt("vt-title-new"),
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1` };
  const deskFlags = { _vertical_map_tutorial_done: true, _award_tutorial: 4, _intro_ch5_catering_business: true, _intro_sumi: true };
  const selectTonari = async page => {
    const pin = page.locator('.vt-pin[data-spot="tonari"]');
    await page.waitForFunction(() => window.__verticalLook?.scene() === "map" && !document.querySelector("#modal.show"));
    if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
    await page.locator(dt("vt-work")).waitFor();
  };

  await check("tonari-work-from-portrait-map", async page => {
    // 本編の昼の訪問が残っていても、仕事を選んだ日は店番ゲームが起動する。
    await seed(page, { flags: deskFlags });
    await selectTonari(page);
    const tap = name => page.locator(dt(name)).tap();
    const before = await get(page);
    await checkMapActionLayout(page, "tonari", "vt-work");
    await pickMapPin(page, "rest");
    assert.equal(await page.locator('.vt-map-place button:visible').count(), 0, "前の店の仕事ボタンは残らない");
    await selectTonari(page);
    await tap("vt-work");
    await page.locator(dt("vt-work-dispatch")).waitFor();
    assert.equal(await page.locator(dt("vt-work-shift") + " b").innerText(), "店に立つ");
    assert.equal(await page.locator(dt("vt-work-dispatch") + " b").innerText(), "出張シーシャ");
    await savePortrait(page, { path: `${artifacts}/shop-tonari-work-menu.png` });
    await tap("vt-work-back");
    await selectTonari(page);
    await tap("vt-work");
    await tap("vt-work-shift");
    await page.locator(dt("vt-work-start")).waitFor();
    assert.match(await page.locator(".vt-telop").innerText(), /昼〜夜（2コマ）/);
    await tap("vt-work-cancel");
    await selectTonari(page);
    const progress = s => [s.day, s.slot, s.money, s.stamina, s.visitedDay, s.baitoCount, offerOf(s)];
    assert.deepEqual(progress(await get(page)), progress(before));
    await page.evaluate(() => localStorage.removeItem("suien_floor"));
    await tap("vt-work");
    await tap("vt-work-shift");
    await tap("vt-work-start");
    await page.locator('[data-test="vt-floor"] [data-venue="tonari"]').waitFor();
    const working = await get(page);
    assert.equal(working.visitedDay.tonari_baito, before.day);
    assert.equal(working.visitedDay.tonari_customer, undefined);
    assert.deepEqual(working.flags._ch5.read, before.flags._ch5.read);
    assert.deepEqual(offerOf(working), offerOf(before));
  }, { ...portrait, viewport: { width: 320, height: 568 } });

  await check("tonari-customer-and-dispatch-are-separate", async page => {
    // 夜は客席と会話へ。地図の出張受付からは昼の会でも予約できる。
    await seed(page, { slot: 1, seedValue: 3, flags: deskFlags });
    const tap = name => page.locator(dt(name)).tap();
    await selectTonari(page);
    const before = await get(page);
    await tap("vt-work");
    const shift = page.locator(dt("vt-work-shift"));
    assert(await shift.isDisabled(), "夜は店番を始められない");
    assert.match(await shift.innerText(), /昼から/);
    assert(await page.locator(dt("vt-work-dispatch")).isEnabled(), "夜でも出張を選べる");
    await tap("vt-work-back");
    await selectTonari(page);
    await tap("vt-a");
    await page.locator(dt("vt-tonari-customer")).waitFor();
    assert.equal(await page.locator(dt("vt-tonari-baito")).count(), 0);
    assert.equal(await page.locator(dt("vt-tonari-dispatch")).count(), 0);
    await tap("vt-chip-back");
    await selectTonari(page);
    await tap("vt-work");
    await tap("vt-work-dispatch");
    await tap("vt-catering-accept");
    await selectTonari(page);
    assert.equal(offerOf(await get(page)).accepted, before.day);
    await tap("vt-work");
    await tap("vt-work-dispatch");
    await tap("vt-catering-delegate");
    await tap("vt-catering-advice-taste");
    await selectTonari(page);
    const after = await get(page);
    const booking = offerOf(after);
    assert.deepEqual([booking.id, booking.assigned, booking.jobDay, booking.advice], ["housewarming", "tsumugi", 52, "taste"]);
    assert.deepEqual([after.day, after.slot, after.stamina, after.money, after.visitedDay],
      [before.day, before.slot, before.stamina, before.money, before.visitedDay]);
    assert.match(await page.locator(dt("vt-dest")).innerText(), /明日の昼・つむぎが担当/);
  }, { ...portrait, viewport: { width: 390, height: 844 } });

  await check("tonari-dispatch-from-portrait-map", async page => {
    await seed(page, { flags: deskFlags });
    const tap = name => page.locator(dt(name)).tap();
    await selectTonari(page);
    const before = await get(page), offer = offerOf(before);
    assert.equal(offer.accepted, null);
    assert.equal(before.inbox.find(item => item.id === offer.msg).read, false);
    await tap("vt-work");
    await tap("vt-work-dispatch");
    await tap("vt-catering-delegate");
    await tap("vt-catering-advice-quiet");
    await selectTonari(page);
    const booked = await get(page), item = booked.inbox.find(item => item.id === offer.msg);
    assert.deepEqual([item.read, item.done, item.replyState], [true, true, "replied"]);
    assert.equal(booked.limeRead.filter(id => id === item.msg.id).length, 1);
    assert.equal(await page.locator(dt("vt-chip-lime")).getAttribute("aria-label"), "LIME");
    assert.equal(await page.locator(dt("vt-map-unlock")).isVisible(), false);
    const booking = offerOf(booked);
    assert.deepEqual([booking.assigned, booking.jobDay, booking.advice], ["tsumugi", 52, "quiet"]);
    const progress = s => [s.day, s.slot, s.stamina, s.money, s.kujiTickets, s.visitedDay];
    assert.deepEqual(progress(booked), progress(before));

    await reopen(page);
    await selectTonari(page);
    await tap("vt-work");
    await tap("vt-work-dispatch");
    await page.locator(dt("vt-catering-cancel")).waitFor();
    const text = await page.locator(".vt-telop").innerText();
    assert.match(text, /つむぎ/);
    assert.match(text, /明日|1日後/);
    assert.match(text, /夜/);
    assert.equal(await page.locator(dt("vt-catering-delegate")).count(), 0);
    await tap("vt-catering-cancel");
    await selectTonari(page);
    const after = await get(page);
    assert.deepEqual(offerOf(after), booking);
    assert.deepEqual(progress(after), progress(before));
  }, { ...portrait, viewport: { width: 320, height: 568 } });

  await check("delegate-keeps-player-free-and-survives-load", async page => {
    await seed(page, { seedValue: 3 }); // 昼の引っ越し祝い
    await mapReady(page, { day: 51, slot: 0 });
    const before = await get(page);
    const { requests } = await model(page);
    const entry = requests.find(r => r.id === offerOf(before).id);
    await replyToSumi(page, "つむぎに任せます", "つむぎに任せた", "輪の外にいる人にも声をかけてみて");
    let value = await get(page);
    assert.equal(offerOf(value).assigned, "tsumugi");
    assert.equal(offerOf(value).advice, "quiet");
    assert.equal(offerOf(value).jobDay, 52);
    assert.equal(offerOf(value).payout, entry.payout / 2);
    assert.deepEqual([value.money, value.stamina, value.slot], [before.money, before.stamina, 0]);
    await rewrite(page, "s.day = 52; s.slot = 0; s.flags._morning_52 = true;");
    await mapReady(page, { day: 52, slot: 0 });
    assert.equal(await page.evaluate(async () => (await import("./js/daily/tsumugi-schedule.js")).tsumugiAtTonari(window.__remake.state)), false);
    // 依頼のピンは担当の案内だけ。プレイヤーは家で休むなど別の行動を選べる。
    const spot = await page.evaluate(async () => (await import("./js/chapters/ch5-catering.js")).chapterFiveCateringSpot());
    assert.match(spot.unavailable, /つむぎ/);
    // 行動済みの夜の保存から再開。朝処理に依存せず一度だけ入金・復帰する。
    await rewrite(page, "s.slot = 1;");
    await mapReady(page, { day: 52, slot: 1 });
    value = await get(page);
    assert.equal(value.money, before.money + entry.payout / 2);
    assert.equal(value.kujiTickets, 0);
    assert.equal(offerOf(value), null);
    assert.equal(value.flags._ch5_catering.last.performer, "tsumugi");
    assert.match(JSON.stringify(value.inbox.find(item => item.id.startsWith("ch5-catering-done:")).msg.messages), /初めてだそうで/);
    assert.equal(await page.evaluate(async () => (await import("./js/daily/tsumugi-schedule.js")).tsumugiAtTonari(window.__remake.state)), true);
    await reopen(page);
    await mapReady(page, { day: 52, slot: 1 });
    assert.equal((await get(page)).money, before.money + entry.payout / 2);
  });

  await check("completed-round-uses-short-repeat-scenes", async page => {
    const { requests } = await model(page);
    const served = Object.fromEntries(requests.map(entry => [entry.id, 1]));
    await seed(page, { seedValue: 3, flags: { _ch5_catering: { next: 51, offers: 20, offer: null, served } } });
    await mapReady(page, { day: 51, slot: 0 });
    const before = await get(page), booking = offerOf(before);
    assert.equal(booking.repeat, true);
    const entry = requests.find(r => r.id === booking.id);
    assert(before.inbox.find(i => i.id === booking.msg).msg.messages.some(t => /また出張の予約/.test(t)));
    await replyToSumi(page, "引き受けます", "引き受けた");
    await rewrite(page, `s.day = 52; s.slot = ${entry.slot}; s.flags._morning_52 = true;`);
    await mapReady(page, { day: 52, slot: entry.slot });
    await clearLog(page);
    await page.locator(dt("pin-ch5_catering")).click();
    await page.locator(dt("map-go")).click();
    await page.locator(dt("catering-go")).click();
    await page.locator(dt(`catering-option-${entry.options.findIndex(o => o.fit === "best")}`)).click();
    await (entry.slot === 0 ? mapReady(page, { day: 52, slot: 1 }) : mapReady(page, { day: 53, slot: 0 }));
    const after = await get(page), text = await logText(page);
    assert.match(text, /予約ありがとうございます/);
    assert.doesNotMatch(text, /道具を返しに tonariへ寄った/, "リピートでは固有の帰還会話を繰り返さない");
    assert.equal(after.money, before.money + entry.payout);
    assert.equal(after.flags._ch5_catering.last.repeat, true);
    await reopen(page);
    await mapReady(page);
    assert.equal((await get(page)).money, after.money, "リピートもLOADで二重入金しない");
  });

  await check("request-decline-changes-nothing", async page => {
    await seed(page);
    await mapReady(page, { day: 51, slot: 0 });
    const { gap } = await model(page);
    const before = await get(page);
    assert(offerOf(before));
    await replyToSumi(page, "今回は見送ります", "今回は見送った");
    const state = await get(page);
    assert.equal(offerOf(state), null);
    assert.equal(state.flags._ch5_catering.next, 51 + gap, "the next request comes a few days later");
    assert.deepEqual([state.money, state.kujiTickets, state.slot, state.affinity.sumi || 0],
      [before.money, 0, 0, before.affinity.sumi || 0], "declining costs nothing");
    assert.equal(await page.locator(dt("pin-ch5_catering")).count(), 0);
    const item = state.inbox.find(i => i.msg?.ch5Catering);
    assert(item.log.some(entry => entry.me && entry.text === "今回は見送ります"));
  });

  await check("expired-job-and-unanswered-request", async page => {
    // 引き受けたまま期限（50日目）が過ぎた → 51日目の朝にスミさんの一言が届き、地図から消える
    await seed(page, { flags: { _ch5_catering: { next: 0, offers: 1, served: {}, last: null,
      offer: { id: "festival_rest", msg: "ch5-catering:festival_rest:d46", day: 46, accepted: 47, until: 50 } } } });
    await mapReady(page, { day: 51, slot: 0 });
    const { gap } = await model(page);
    let state = await get(page);
    assert.equal(offerOf(state), null);
    assert.equal(state.flags._ch5_catering.next, 50 + gap);
    const lapse = state.inbox.find(i => /^ch5-catering-lapse:/.test(i.id));
    assert(lapse && lapse.msg.sender === "sumi" && !lapse.read, "Sumi says it is fine");
    assert.equal(await page.locator(dt("pin-ch5_catering")).count(), 0);
    assert.equal(state.kujiTickets, 0);

    // 返事をしないまま締め切られた依頼: 返事のボタンを出さず、締め切りの一言だけ
    const msg = { id: "ch5-catering:wedding_party:d49", sender: "sumi", type: "chat", ch5Catering: "wedding_party",
      messages: ["店のLIMEに、出張の頼みが来てる。お前に回すぞ"],
      replies: [{ text: "引き受けます", action: "ch5_catering_accept", response: "おう", affinity: 0 },
        { text: "今回は見送ります", action: "ch5_catering_decline", response: "わかった", affinity: 0 }] };
    await seed(page, { day: 51, flags: { _ch5_catering: { next: 0, offers: 1, served: {}, last: null,
      offer: { id: "wedding_party", msg: msg.id, day: 49, accepted: null, until: 50 } } },
      inbox: [{ id: msg.id, originId: msg.id, day: 49, chapter: 5, msg, read: false, done: false, replyState: "waiting", log: [] }] });
    await mapReady(page, { day: 51, slot: 0 });
    state = await get(page);
    assert.equal(offerOf(state), null);
    const item = state.inbox.find(i => i.id === msg.id);
    assert.deepEqual([item.done, item.replyState], [true, "expired"]);
    await page.locator(dt("hud-phone")).click();
    await page.locator(dt("lime-chat-sumi")).click();
    await page.locator(".lime-chat .lime-note", { hasText: "返事をしないまま、締め切りを過ぎてしまった" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "引き受けます", exact: true }).count(), 0, "no reply buttons after the deadline");
    await page.locator(dt("phone-next")).click();
    await page.locator(dt("phone-close")).click();
  });
});

