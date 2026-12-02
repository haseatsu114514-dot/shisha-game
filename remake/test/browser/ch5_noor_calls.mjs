// 第5章、恋人のヌール（ドバイに住む）からのテレビ電話（#4640・chapters/ch5-noor-calls.js）を、実際の地図の「家」で確かめる。
// 地元の家で休むと、休む場面の代わりに電話を読む（昼＝ドバイの朝、夜＝ドバイの夕方）。読んだ日を記録し、休む場面の巡回は進めない。
// 同じ日の夜には続けて鳴らない。恋人でなければいつもの休む場面。電話の途中で別の保存に替わったら（LOAD）記録しない。
// 届く条件・台本の検査は remake/test/ch5_noor_calls.mjs。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const mapReady = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    // 新しく出た行き先の演出中は選べないので、終わるまで待つ
    && document.querySelector('.map:not(.done):not([data-revealing="true"])[data-region="home"] [data-test=pin-rest]')
    && !document.querySelector("#modal.show");
}, [day, slot], { timeout: 60000 });
const clearLog = page => page.evaluate(async () => (await import("./js/vn/engine.js")).clearLog());
const logText = page => page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text).join("\n"));
// 休む場面の巡回の回数（晴れの回と雨の回。daily/spots.js の quietTurn の鍵）
const restTurns = state => (Number(state.flags._spot_turn_rest) || 0) + (Number(state.flags._spot_turn_rest_rain) || 0);
async function rest(page) {
  await clearLog(page);
  await page.locator(dt("pin-rest")).click();
  await page.locator(dt("map-go")).click();
}
const MORNING = "ツアーのデスクを開ける前", DUSK = "ハジメの分の夕日", FATHER = "続きを聞きたい相手の前に";

async function seed(page, { lover = true, day = 51, slot = 0, flags = {} } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ lover, day, slot, flags }) => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 5, day, slot, phase: "daily", money: 50000, stamina: 60,
      weatherSeed: 5, lovers: lover ? ["noor"] : [], contacts: ["sumi", "noor"] });
    if (lover) Object.assign(value, { loveLevel: { noor: 2 }, lovePts: { noor: 40 }, loverSince: { noor: 40 } });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch4_cleared: true,
      _ch2_preparation_started: true, _ch2_region: "home", _lime_opened: true, _lime_tut: 1, _lime_contact_noor: true,
      _ch5: { startDay: 51, stage: 2, part: "free", titleSeen: true,
        read: { ch5_bridge_after_return: true, ch5_opening: true }, scheduleDecision: null, aftermath: 0, finale: 0,
        finaleScenes: null, won: null, secondCup: null },
      _ch5_match_scheduled: false, _ch5_match_started: false, _ch5_after_party: true, _ch5_region_started: true,
      ...(lover ? {} : { _friend_noor: true }), ...flags };
    Object.assign(value.met, { noor: true, sheikh: true });
    Object.assign(value.affinity, { noor: 66 });
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    // 辻占のオババが地図の演出を挟まないよう、第5章の出現は済んだことにする（ch5_full_flow と同じ）
    const fortunePlan = (await import("./js/daily/fortune-schedule.js")).fortunePlan({ seed: value.seed, chapter: 5 });
    value.flags._fortune_wander = { chapter: 5, shown: fortunePlan.map(() => null), used: fortunePlan.map(() => true) };
    core.saveConfig(); core.save();
  }, { lover, day, slot, flags });
  await page.reload();
  await page.locator(dt("title-load")).click();
  await page.evaluate(async () => {
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
  });
  await page.locator(dt("slot-0")).click();
}

await suite("ch5-noor-calls", async check => {
  await check("lover-rests-at-home-and-takes-the-dubai-morning-call-then-a-quiet-night", async page => {
    await seed(page);
    await mapReady(page, { day: 51, slot: 0 });
    const before = await get(page);
    await rest(page);
    await mapReady(page, { day: 51, slot: 1 });
    const afterCall = await get(page);
    const callLog = await logText(page);
    assert(callLog.includes(MORNING), "日本の昼の休みに、ドバイの朝のテレビ電話を読む");
    const seenCgs = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_gallery") || "[]"));
    assert(seenCgs.includes("cg_ch5_noor_dawn"), "朝食のスチルを出し、ギャラリーに記録する");
    assert.deepEqual(afterCall.flags._ch5_noor_calls, { ch5_noor_call_morning: 51 }, "読んだ日を記録する");
    assert.equal(restTurns(afterCall), restTurns(before), "休む場面の巡回は進めない");
    assert(afterCall.stamina > before.stamina, "休んだ体力は戻る");
    assert.deepEqual([afterCall.affinity.noor, afterCall.loveLevel.noor, afterCall.money], [before.affinity.noor, before.loveLevel.noor, before.money],
      "好感度・絆・お金は変わらない");
    // 同じ日の夜は、いつもの休む場面（続けて鳴らない）
    await rest(page);
    await mapReady(page, { day: 52, slot: 0 });
    const night = await get(page);
    const nightLog = await logText(page);
    assert(![MORNING, DUSK, FATHER].some(text => nightLog.includes(text)), "同じ日の夜には電話が来ない");
    assert.deepEqual(night.flags._ch5_noor_calls, { ch5_noor_call_morning: 51 });
    assert.equal(restTurns(night), restTurns(before) + 1, "いつもの休む場面を一本読んだ");
  });

  await check("after-the-gap-a-night-rest-brings-the-dubai-sunset-call", async page => {
    await seed(page, { day: 53, slot: 1, flags: { _ch5_noor_calls: { ch5_noor_call_morning: 51 } } });
    await mapReady(page, { day: 53, slot: 1 });
    await rest(page);
    await mapReady(page, { day: 54, slot: 0 });
    const state = await get(page);
    assert((await logText(page)).includes(DUSK), "日本の夜の休みに、ドバイの夕方のテレビ電話を読む");
    assert.deepEqual(state.flags._ch5_noor_calls, { ch5_noor_call_morning: 51, ch5_noor_call_dusk: 53 });
  });

  await check("not-a-lover-reads-the-usual-rest", async page => {
    await seed(page, { lover: false });
    await mapReady(page, { day: 51, slot: 0 });
    const before = await get(page);
    await rest(page);
    await mapReady(page, { day: 51, slot: 1 });
    const state = await get(page);
    assert.equal(state.flags._ch5_noor_calls, undefined, "記録しない");
    assert(!(await logText(page)).includes(MORNING), "友達のヌールからは電話が来ない");
    assert.equal(restTurns(state), restTurns(before) + 1);
  });

  await check("a-call-interrupted-by-another-save-is-not-recorded", async page => {
    await seed(page);
    await mapReady(page, { day: 51, slot: 0 });
    const r = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const vn = await import("./js/vn/engine.js");
      const spots = await import("./js/daily/spots.js");
      const { noorRestCall } = await import("./js/chapters/ch5-noor-calls.js");
      const owner = core.state;
      const call = await noorRestCall(owner, { night: false });
      let swapped = null;
      const previous = vn.hooks.onLine;
      vn.hooks.onLine = (id, line) => {
        previous?.(id, line);
        // 電話の途中で別の保存に替わる（LOAD と同じく state が入れ替わる）
        if (id === call?.id && !swapped) swapped = core.newGame();
      };
      try { await spots.restAtHome({ stamina: 10 }, { call }); } finally { vn.hooks.onLine = previous; }
      return { id: call?.id, owner: owner.flags._ch5_noor_calls ?? null, swapped: swapped?.flags?._ch5_noor_calls ?? null,
        ownerTurns: owner.flags._spot_turn_rest ?? null };
    });
    assert.equal(r.id, "ch5_noor_call_morning");
    assert.deepEqual([r.owner, r.swapped, r.ownerTurns], [null, null, null], "途中で替わった電話は、どちらの保存にも記録しない");
  });
});
