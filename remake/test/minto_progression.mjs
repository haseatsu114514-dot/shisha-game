// 実際の訪問・LIME・固有会話・交友の締めくくりから、同じ夜の交際選択まで確認する。
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ headless: true,
  executablePath: process.env.CHROME_EXECUTABLE_PATH || "/usr/bin/chromium" });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
  await page.waitForSelector('[data-test="title-new"]');
  await page.evaluate(async () => {
    window.T = {
      core: await import("./js/core/state.js"),
      vn: await import("./js/vn/engine.js"),
      ch1: await import("./js/chapters/ch1.js"),
      spots: await import("./js/daily/spots.js"),
      phone: await import("./js/daily/phone.js"),
      bonds: await import("./js/daily/bonds.js"),
      romance: await import("./js/daily/romance.js"),
    };
    T.ch1.setupHooks(); T.vn.vnTest.turbo = true;
    T.fresh = () => {
      T.core.newGame();
      Object.assign(T.core.state, { phase: "daily", day: 3, slot: 1 });
      T.vn.backlog().length = 0;
      return T.core.state;
    };
  });

  const inviteGate = await page.evaluate(() => {
    const state = T.fresh();
    state.met.minto = true;
    state.contacts.push("minto");
    state.story.minto = 4;
    state.affinity.minto = 40; // ♥3には到達済みだが、正体イベントはまだ読んでいない
    const before = T.phone.morningMessages({ fixedNight: () => false }).some((m) => m.id === "lime_outing_minto_1");
    state.flags._minto_identity_revealed = true;
    const after = T.phone.morningMessages({ fixedNight: () => false }).some((m) => m.id === "lime_outing_minto_1");
    state.affinity.minto = 20; // 旧セーブで正体だけ早く知っていても♥3未満なら私的誘いは開かない
    const legacyLow = T.phone.morningMessages({ fixedNight: () => false }).some((m) => m.id === "lime_outing_minto_1");
    return { before, after, legacyLow };
  });
  assert.deepEqual(inviteGate, { before: false, after: true, legacyLow: false });
  console.log("[minto progression] PASS: first private outing waits for both ♥3 and the read identity reveal");

  const run = (friend) => page.evaluate(async (friend) => {
    const state = T.fresh();
    T.vn.vnTest.choose = (_, labels) => Math.max(0, labels.findIndex((l) =>
      friend ? /愚痴|友達/.test(l) : /二人|想いを伝え|付き合って/.test(l)));
    await T.spots.visitChar("minto");
    const first = T.vn.backlog().map((l) => l.text);
    const identity = { known: !!state.flags._minto_identity_revealed, full: !!state.flags._minto_name_known };
    await T.spots.visitChar("minto");
    const afterSecond = !!state.flags._minto_identity_revealed;
    await T.spots.visitChar("minto");
    const afterThird = !!state.flags._minto_identity_revealed;
    // #814: 次の会話は次のハートまで開かないので、♥3に届くまでは♥を待つ通常訪問が入る。
    // 通いの好感度を上げた #2279 からは3回の訪問で♥3に届くので、待つ訪問は入らない。
    for (let n = 0; T.spots.hearts("minto") < 3 && n < 3; n++) await T.spots.visitChar("minto");
    const heart3Waiting = {
      hearts: T.spots.hearts("minto"),
      known: !!state.flags._minto_identity_revealed,
      privateInvite: T.phone.morningMessages({ fixedNight: () => false }).some((m) => m.id === "lime_outing_minto_1"),
    };
    T.vn.backlog().length = 0;
    await T.spots.visitChar("minto");
    const commute = T.vn.backlog().map(l => l.text);
    const afterIdentity = !!state.flags._minto_identity_revealed;
    // 正体判明の日は通常回を消化しない。招待条件の固有会話5件まで実際に読む。
    for (let n = 0; (state.story.minto || 0) < 5 && n < 8; n++) await T.spots.visitChar("minto");
    const noSpoiler = !T.phone.morningMessages({ fixedNight: () => false }).some((m) => m.id === "rumor_minto_late_night");
    const invite = T.phone.morningMessages({ fixedNight: () => false }).find((m) => m.id === "lime_minto_first_holiday");
    T.vn.backlog().length = 0;
    await T.vn.play(invite.accept_event);
    await T.bonds.afterStory(invite.accept_event);
    const outing = T.vn.backlog().map((l) => l.text);
    const q1 = state.romanceChoices.bond_q1_minto;
    T.vn.backlog().length = 0;
    await T.vn.play("ch1_minto_private_1");
    await T.bonds.afterStory("ch1_minto_private_1");
    const secondOuting = T.vn.backlog().map((l) => l.text);
    const answerCount = Object.keys(state.romanceChoices).length;
    state.affinity.minto = 90; // #814: 最後の夜の会話は♥5で開く
    await T.spots.visitChar("minto"); // 夜の固有会話も読み終える
    Object.assign(state, { day: 12, slot: 0 });
    const finaleInvite = T.phone.morningMessages({ fixedNight: () => false }).find((m) => m.origin_id === "lime_minto_bond_finale");
    const workdayFinale = finaleInvite && { slot: finaleInvite.time_slot, after: finaleInvite.after_close };
    state.day = 13;
    const holidayFinale = T.phone.morningMessages({ fixedNight: () => false }).find((m) => m.origin_id === "lime_minto_bond_finale");
    // 夜の約束として保存済みの場合も、大会の前夜に同じ相手へ気持ちを伝えられる。
    state.slot = 2;
    await T.bonds.playFinale("minto");
    const before = state.finales.minto.route;
    const beats = [];
    const postponed = await T.romance.maybeConfession(async (t) => beats.push(t), { busyNight: true, companion: "tsumugi" });
    const confessed = await T.romance.maybeConfession(async (t) => beats.push(t), { busyNight: true, companion: "minto" });
    return { first, identity, afterSecond, afterThird, heart3Waiting, afterIdentity, commute, noSpoiler,
      invite: invite && { slot: invite.time_slot, after: invite.after_close }, outing, q1,
      secondOuting, answerCount, finaleInvite: workdayFinale,
      holidayFinale: holidayFinale && { slot: holidayFinale.time_slot, after: holidayFinale.after_close },
      before, postponed, confessed, lovers: state.lovers, beats,
      tips: state.flags._kuji_tool_skins?.unlocked, legacy: state.owned.includes("suyaki_minto") };
  }, friend);
  const romance = await run(false);
  assert(!romance.first.some(t => t.includes("出勤前") || t.includes("tonariに来てた")));
  assert.deepEqual(romance.identity, { known: false, full: false });
  assert.equal(romance.afterSecond, false);
  assert.equal(romance.afterThird, false);
  assert.deepEqual(romance.heart3Waiting, { hearts: 3, known: false, privateInvite: false });
  assert.equal(romance.afterIdentity, true);
  assert(romance.commute.some(t => t.includes("PEPPERMINT")), "Commute narration names the shop (store name in English since #1251; was #805 katakana)");
  assert(romance.commute.every(t => !t.includes("向かう道") && !t.includes("店の少し手前")));
  assert(romance.noSpoiler);
  assert.deepEqual(romance.invite, { slot: "night", after: true });
  assert(!romance.outing.some((t) => t.includes("お姉 さん") || t.includes("ばれた")), "Already-known identity was revealed again");
  assert.equal(romance.q1.value, 1);
  assert.equal(romance.answerCount, 1, "The private follow-up asked the relationship question twice");
  assert(!romance.secondOuting.some((t) => t.includes("あらためて 私 木成頼栞")), "Already-known real name was introduced again");
  assert.deepEqual(romance.finaleInvite, { slot: "night", after: true });
  assert.deepEqual(romance.holidayFinale, { slot: "noon", after: false });
  assert.equal(romance.before, "romance");
  assert.equal(romance.postponed, false, "Confession interrupted an evening with somebody else");
  assert.equal(romance.confessed, true, "Same-person finale on DAY13 postponed confession past the tournament");
  assert(romance.lovers.includes("minto")); assert.deepEqual(romance.tips ?? {}, {}, "finale grants no mouthpiece"); assert(!romance.legacy);
  assert(romance.beats[0].includes("別れ際"));
  console.log("[minto progression] PASS: ♥3 store recognition, workday invitation, remembered identity/name, one question, DAY13 same-night dating");
  const friend = await run(true);
  assert.equal(friend.q1.value, 0); assert.equal(friend.before, "friend");
  assert.equal(friend.confessed, false); assert.deepEqual(friend.lovers, []); assert.deepEqual(friend.tips ?? {}, {}, "finale grants no mouthpiece"); assert(!friend.legacy);
  console.log("[minto progression] PASS: friendship answer preserves friendship, and neither route grants a gift");
  const legacy = await page.evaluate(async () => {
    const state = T.fresh();
    state.story.minto = 4;
    state.affinity.minto = 66; // #814: 残り2本（♥4・♥5の会話）を開ける旧セーブ
    state.limeRead.push("rumor_minto_late_night");
    await T.spots.visitChar("minto");
    await T.spots.visitChar("minto");
    const known = { history: !!state.flags._minto_history_shared, phantom: !!state.flags._minto_phantom_shared };
    const lines = T.vn.backlog().map((l) => l.text);
    const fresh = T.fresh();
    fresh.story.minto = 4;
    fresh.affinity.minto = 66;
    fresh.inbox.push({ id: "rumor_minto_late_night", read: false });
    await T.spots.visitChar("minto");
    return { known, lines, unread: !!fresh.flags._minto_phantom_shared };
  });
  assert.deepEqual(legacy.known, { history: true, phantom: true });
  assert(legacy.lines.some((t) => /前に|話してくれ/.test(t)));
  assert(!legacy.lines.some((t) => t.includes("初めて") && t.includes("打ち明け")));
  assert.equal(legacy.unread, false, "Unread old LIME fabricated knowledge");
  assert.deepEqual(errors, []);
  console.log("[minto progression] PASS: read old-save LIME is remembered, unread LIME does not fabricate knowledge");
} finally { await browser.close(); }
