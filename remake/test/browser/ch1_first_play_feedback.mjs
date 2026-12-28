import { aimFoil, startFoil } from "./foil_input.mjs";
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits, baseURL } from "./support.mjs";

const id = (page, name) => page.locator(`[data-test="${name}"]`);
const touchOptions = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
// LIMEの導入は縦画面で確かめる（VSO01）。縦の画面は本編のLIMEを写して見せる（looks/vertical/sheet-mirror.js。写しの data-test は "sheet-" 付き）
const verticalOptions = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, pageEntry: new URL("?look=vertical", baseURL).href };
// 縦の地図が最初に開くまでは時間がかかる（読み込みしだいで10秒を超える）
const MAP_LOAD_MS = 40000;
const sheet = (page, name) => page.locator(`.vt-sheet-host [data-test="sheet-${name}"]`);
// 縦の写しは横の舞台（#stage）の外にあるので、assertFits ではなく画面の内に収まって文字が溢れないかで見る
async function fitsScreen(page, name) {
  const box = await sheet(page, name).evaluate(node => {
    const r = node.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, h: innerHeight,
      overflow: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1 };
  });
  assert(box.left >= -1 && box.top >= -1 && box.right <= box.w + 1 && box.bottom <= box.h + 1 && !box.overflow, `${name}: ${JSON.stringify(box)}`);
}

// #4823: スミさんの説明役の一通（旧L21）は削除。第1章の最初のLIMEは、DAY2の最初の自由行動から戻った夜の地図で、つむぎから届く。
async function startDaily(page, { day = 1, slot = 0, firstLimeFromDay = 0 } = {}) {
  await page.evaluate(async ({ day, slot, firstLimeFromDay }) => {
    const core = await import("./js/core/state.js");
    const { DB } = await import("./js/core/data.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", day, slot });
    s.flags[`_morning_${day}`] = true;
    s.flags._vertical_map_tutorial_done = true; // 縦の地図の操作説明はDAY1の最初の地図で済んでいる
    if (day > 1) {
      Object.assign(s.flags, { _errand_shop_done: true, _lemon_gift_read: true, _errand_scout_told: true, _errand_scout_done: true,
        _c_station_registered: true, _delivery_adam_done: true, _delivery_minto_done: true, _delivery_report_done: true });
      if (!s.contacts.includes("tsumugi")) s.contacts.push("tsumugi"); // DAY1の取材で交換済み
    }
    if (firstLimeFromDay) {
      const msg = DB.lime.find(m => m.id === "lime_tsumugi_first");
      s.inbox.push({ id: msg.id, msg, day: firstLimeFromDay, chapter: 1, read: false, done: false, replyState: "waiting", log: [] });
      s.flags._first_lime_sent = true;
    }
    (await import("./js/vn/engine.js")).vnTest.turbo = true;
    const calendar = await import("./js/daily/calendar.js");
    void calendar.runDaily({ untilDay: 4, nightEvents: {} });
  }, { day, slot, firstLimeFromDay });
}
const ledgers = page => page.evaluate(() => {
  const { money, stamina, slot, day } = __remake.state;
  return { money, stamina, slot, day };
});
const firstLime = page => page.evaluate(() => {
  const item = __remake.state.inbox.find(x => x.id === "lime_tsumugi_first");
  return item ? item.replyState : null;
});

await sourceStageSuite("ch1-first-play-feedback", async check => {
  // 本編経路と同じ桜井版。軽く押すだけの穴と、中央でしっかり押す穴を区別する。
  for (const hold of [false, true]) await check(hold ? "hole-aim-and-hold" : "hole-all-shallow", async page => {
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      const session = await import("./js/craft/session.js");
      const { runHoles } = await import("./js/craft/holes.js");
      const { CRAFT_STEPS } = await import("./js/craft/practice.js");
      const cs = window.cs = session.newSession("tutorial");
      cs.holeTemplateId = "outer12-middle12";
      cs.availableHoleTemplateIds = ["outer12-middle12"];
      session.openBench(cs, { steps: CRAFT_STEPS });
      void runHoles(cs);
    });
    await page.locator('.bench-guide[open] [data-test="bench-guide-close"]').click();
    await id(page, "hole-start").waitFor();
    assert.equal(await page.locator(".bench-demo-sheet").count(), 0, "穴あけのお手本は廃止（#3815）");
    await startFoil(page);
    const stamp = id(page, "hole-feedback").locator(".stamp");
    const punch = async holdMs => {
      await aimFoil(page);
      const button = id(page, "hole-punch");
      await button.dispatchEvent("pointerdown");
      if (holdMs) await page.clock.runFor(holdMs);
      await button.dispatchEvent("pointerup");
    };
    // 標準の押し加減（0.07〜0.24 秒・再設計 P1）の真ん中あたり
    await punch(hold ? 180 : 0);
    assert.equal(await stamp.innerText(), hold ? "EXCELLENT" : "浅い穴。次は少し長く");
    for (let i = 1; i < 12; i++) await punch(0);
    assert.equal(await stamp.innerText(), "DONE");
    await id(page, "hole-next").click();
    for (let i = 0; i < 12; i++) await punch(0);
    assert.equal(await stamp.innerText(), "DONE");
    await id(page, "hole-done").click();
    await page.clock.resume();
    if (!hold) {
      await id(page, "step-next").waitFor();
      const comment = id(page, "craft-feedback");
      const initial = await comment.evaluate(note => note.querySelector('.audience-page[data-on="true"]')?.textContent ?? note.textContent);
      assert.equal(initial, "穴が浅いな。少し長く押せ", "The first visible page gives Sumi's correction");
    }
    await id(page, "step-details").click();
    assert.deepEqual(await page.evaluate(() => ({ perfect: cs.holes.tally.perfect, good: cs.holes.tally.good })),
      { perfect: hold ? 1 : 0, good: 0 }, "Timing verdicts still distinguish the first held press from shallow taps");
    // 工程点の根拠はタイミング精度と押下時間の揃い（FB §3・§4）。1/24だけ適正深さなら大きさの揃い4%、全て浅い場合は0%。
    assert.match(await page.locator(".rc-lines").innerText(), new RegExp(`タイミング精度 100%・大きさの揃い ${hold ? 4 : 0}%`));
    assert.match(await page.locator(".rc-lines").innerText(), new RegExp(`穴の大きさ：浅い ${hold ? 23 : 24}・小 ${hold ? 1 : 0}・少し大きい 0・大きい 0`));
    assert.match(await page.locator(".rc-lines").innerText(), new RegExp(`浅い穴：${hold ? 23 : 24}回`));
    if (!hold) assert.match(await page.locator(".rc-lines li").first().innerText(), /短いタップで穴が浅くなった。少し長く押してから離そう/);
  }, hold ? {} : touchOptions);

  await check("day1-map-has-no-lime", async page => {
    await startDaily(page);
    await page.locator('[data-test="vt-shell"][data-scene="map"]').waitFor({ state: "attached", timeout: MAP_LOAD_MS });
    await page.waitForTimeout(400);
    assert.equal(await id(page, "lime-notice").count(), 0, "DAY1のお使いの地図にLIMEの通知は出ない");
    assert.equal(await page.locator("#fx > .lime-coach").count(), 0);
    assert.deepEqual(await page.evaluate(() => __remake.state.inbox), []);
  }, verticalOptions);

  await check("day2-night-first-lime-tutorial", async page => {
    await startDaily(page, { day: 2, slot: 1 });
    await page.locator("#fx > .lime-coach").waitFor({ state: "attached", timeout: MAP_LOAD_MS });
    await page.getByRole("button", { name: /棘つむぎからメッセージが届いています/ }).waitFor({ state: "attached" });
    const before = await ledgers(page);
    assert.equal(await firstLime(page), "waiting");
    await sheet(page, "coach-lime-bubble").tap();
    await sheet(page, "lime-chat-tsumugi").waitFor();
    assert.equal(await sheet(page, "lime-tutorial-list").count(), 0, "一覧の上の説明は出さない（赤い丸と名前で分かる）");
    await sheet(page, "lime-chat-tsumugi").tap();
    await sheet(page, "lime-tutorial-thread").waitFor();
    await fitsScreen(page, "lime-tutorial-thread");
    await sheet(page, "reply-0").tap();
    await sheet(page, "phone-next").tap();
    await sheet(page, "phone-close").tap();
    await page.locator('[data-test="vt-shell"][data-scene="map"]').waitFor();
    assert.equal(await firstLime(page), "replied");
    assert.deepEqual(await ledgers(page), before, "LIMEは代金・体力・行動枠を使わない");
    assert.equal(await page.evaluate(() => __remake.state.inbox.length), 1, "最初のLIMEは一通だけ");
  }, verticalOptions);

  await check("first-lime-reply-hint-after-closing-list", async page => {
    await startDaily(page, { day: 2, slot: 1 });
    await sheet(page, "coach-lime-bubble").waitFor({ timeout: MAP_LOAD_MS });
    const before = await ledgers(page);
    await sheet(page, "coach-lime-bubble").tap();
    await sheet(page, "phone-close").tap();
    await page.locator('[data-test="vt-shell"][data-scene="map"]').waitFor();
    await id(page, "vt-chip-lime").tap();
    await sheet(page, "lime-chat-tsumugi").tap();
    await sheet(page, "reply-0").waitFor();
    const hint = sheet(page, "lime-tutorial-thread");
    assert.deepEqual(await hint.allTextContents(), ["雑談の返事は、届いた日のうちに。"]);
    await fitsScreen(page, "lime-tutorial-thread");
    await sheet(page, "lime-back").tap();
    await sheet(page, "lime-chat-tsumugi").tap();
    await sheet(page, "reply-0").waitFor();
    assert.equal(await hint.count(), 0, "返信前でも同じ案内は繰り返さない");
    await sheet(page, "reply-0").tap();
    await sheet(page, "phone-next").tap();
    await sheet(page, "phone-close").tap();
    await page.locator('[data-test="vt-shell"][data-scene="map"]').waitFor();
    assert.equal(await firstLime(page), "replied");
    assert.deepEqual(await ledgers(page), before);
  }, { ...verticalOptions, viewport: { width: 320, height: 568 },
    pageEntry: verticalOptions.pageEntry + "&verticalOnly=1", pageReadySelector: '.vt-tt-ready [data-test="vt-title-new"]' });

  await check("first-lime-reply-expires-next-day", async page => {
    await startDaily(page, { day: 3, firstLimeFromDay: 2 });
    await page.locator("#fx > .lime-coach").waitFor({ state: "attached", timeout: MAP_LOAD_MS });
    await sheet(page, "coach-lime-bubble").tap();
    await sheet(page, "lime-chat-tsumugi").tap();
    await page.locator(".vt-sheet-host").getByText("返しそびれた", { exact: true }).waitFor();
    assert.equal(await sheet(page, "lime-tutorial-thread").count(), 0, "期限切れのトークには返信案内を出さない");
    assert.equal(await sheet(page, "reply-0").count(), 0);
    assert.equal(await firstLime(page), "expired");
  }, verticalOptions);
});
