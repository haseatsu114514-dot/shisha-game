// #442 / old #338. Real chapter-2 modules/VN/save fixtures; later-chapter reachability is not implemented.
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite, assertFits } from "./support.mjs";

function checkGift(state, received = true) {
  assert(!state.owned.includes("suyaki_samechan"));
  const unlocked = state.flags._kuji_tool_skins?.unlocked;
  // #5922/#5931: サメちゃんの贈り物は採用A「コロンブレ」1本だけが締めくくりで渡る（渡る前は未解錠）。
  assert.equal(unlocked?.bond_samechan_a, received ? true : undefined);
  assert.equal(unlocked?.bond_samechan_b, undefined);
}

async function setup(page, restore = false) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async restore => {
    window.K = {
      core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
      samechan: await import("./js/daily/samechan.js"), vn: await import("./js/vn/engine.js"),
      ch1: await import("./js/chapters/ch1.js"), data: await import("./js/core/data.js"),
      romance: await import("./js/daily/romance.js"), bonds: await import("./js/daily/bonds.js"),
      phone: await import("./js/daily/phone.js"), shop: await import("./js/daily/shop.js"),
      score: await import("./js/craft/score.js"),
    };
    if (restore) K.core.load();
    else {
      const s = K.core.newGame();
      Object.assign(s, { chapter: 2, phase: "daily", day: 1, slot: 0, money: 100000 });
      s.flags._intro_samechan = s.flags._samechan_nickname_known = true;
      s.flags._shishark_opened = true; // SHISHARK opens after the tasting night (#5293)
      s.met.samechan = true; s.contacts.push("samechan");
    }
    K.ch1.setupHooks(); K.vn.vnTest.turbo = true; K.vn.vnTest.choose = () => 0;
    K.snap = () => structuredClone(K.core.state);
    K.visit = async slot => {
      const s = K.core.state; s.day++; s.slot = slot; s.stamina = 100;
      const result = await K.stats.paidAction(() => K.samechan.visitSamechan(K.samechan.samechanSpot()));
      K.core.save(); return result.value;
    };
    // Focused fixtures model a genuinely recorded earlier answer, never derived from affinity/story.
    K.ready = (value = 1) => {
      const s = K.core.state; s.story.samechan = 6; s.affinity.samechan = 66; s.slot = 1;
      Object.assign(s.flags, { _samechan_quiet_seat_done: true, _samechan_closing_check_done: true,
        _samechan_bond_question_done: true, _samechan_heart4_done: true, _samechan_heart5_done: true });
      s.romanceChoices.bond_q1_samechan = { char: "samechan", value, day: s.day };
      s.romance.samechan = value; return s;
    };
  }, restore);
}

await sourceStageSuite("samechan-confession", async check => {
  const run = check;
  check = (...args) => !process.env.TEST_CASES || args[0].includes(process.env.TEST_CASES) ? run(...args) : Promise.resolve();
  await check("samechan-confession-bgm", async page => {
    await setup(page);
    await page.mouse.click(4, 4);
    const result = await page.evaluate(async () => {
      const audio = await import("./js/core/audio.js");
      await K.data.loadConfessionDialogue();
      const seen = [];
      K.vn.hooks.onLine = (id, line) => {
        if (line.text) seen.push([id, audio.requestedBgm()]);
      };
      const tracks = [];
      for (const reply of [0, 1]) {
        audio.playBgm("bgm_yuzugaya");
        K.vn.vnTest.choose = () => reply;
        await K.vn.play("confession_samechan");
        tracks.push(audio.requestedBgm());
      }
      return { seen, tracks };
    });
    for (const id of ["confession_samechan", "confession_samechan_accept", "confession_samechan_reject"]) {
      assert(result.seen.some(([scene, key]) => scene === id && key === "bgm_detour"), id);
    }
    assert.deepEqual(result.tracks, ["bgm_yuzugaya", "bgm_yuzugaya"]);
  }, { pageEntry: new URL("?look=vertical", baseURL).href, pageReadySelector: '[data-test="vt-title-new"]', viewport: { width: 390, height: 844 } });
  const modes = [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]];
  for (const [mode, opts] of modes) {
    const options = { ...opts, reducedMotion: "reduce" };
    for (const [label, q1, q2, reply] of [["early-friend", 0, 0, 0], ["final-friend", 1, 0, 0],
      ["accept", 1, 1, 0], ["reject", 1, 1, 1]]) {
      await check(`${mode}-${label}-sequence`, async page => {
        await setup(page);
        const r = await page.evaluate(async ({ q1, q2, reply }) => {
          const s = K.core.state; s.story.samechan = 3; s.affinity.samechan = 66;
          const events = [], original = K.vn.hooks.onEnter;
          K.vn.hooks.onEnter = (id, scene) => { events.push(id); original?.(id, scene); };
          K.vn.vnTest.choose = id => id === "samechan_shop_bond_question" ? 1 - q1
            : id === "samechan_bond_finale" ? 1 - q2 : id === "confession_samechan" ? reply : 0;
          const start = K.samechan.samechanVisitDialogue();
          await K.visit(0); await K.visit(1);
          // The closing visit now includes the question before the free cinema introduction.
          // ♥4・♥5の来店会話（#2025）を読んでから締めくくり。
          const beforeHearts = K.samechan.samechanVisitDialogue(); await K.visit(0); await K.visit(0);
          const beforeFinale = K.snap();
          const noon = K.samechan.samechanVisitDialogue(); await K.visit(1);
          const finale = K.snap(), sameVisit = await K.samechan.visitSamechan(K.samechan.samechanSpot());
          const repeated = K.snap(); s.slot = 2;
          const confessed = await K.romance.maybeConfession(async () => {}, { busyNight: true, companion: "samechan" });
          const again = await K.romance.maybeConfession(async () => {});
          // 別の保存を読み込むと会話LOGは消える（#4194 のLOG保持）ので、読んだ台詞はロードの前に控える
          const final = K.snap(), log = K.vn.backlog().map(x => x.text).join(" ");
          K.core.save(); K.core.newGame(); K.core.load();
          return { start, beforeHearts, noon, beforeFinale, finale, sameVisit, repeated, confessed, again,
            final, loaded: K.snap(), events, log };
        }, { q1, q2, reply });
        assert.equal(r.start, "samechan_shop_quiet_seat");
        assert.deepEqual(r.events.slice(0, 7), ["samechan_shop_quiet_seat", "samechan_shop_closing_check",
          "samechan_shop_bond_question", "samechan_cinema_introduction", "samechan_shop_heart4",
          "samechan_shop_heart5", "samechan_bond_finale"]);
        assert.equal(r.beforeHearts, "samechan_shop_heart4");
        assert(r.beforeFinale.flags._samechan_heart4_done && r.beforeFinale.flags._samechan_heart5_done);
        // ♥3の答えで分岐。友人寄りでも恋愛の新しい問いは増えない。
        assert.equal(/国家機密/.test(r.log), !!q1); assert.equal(/王国最高のサメ仲間/.test(r.log), !q1);
        assert.equal(r.beforeFinale.romanceChoices.bond_q1_samechan.value, q1);
        assert(!r.beforeFinale.finales.samechan); assert.notEqual(r.noon, "samechan_bond_finale");
        assert.equal(r.finale.finales.samechan.route, q1 && q2 ? "romance" : "friend");
        assert.equal(r.finale.romanceChoices.bond_q2_samechan?.value ?? null, q1 ? q2 : null);
        assert(r.sameVisit); assert.deepEqual(r.repeated, r.finale);
        assert.equal(r.finale.money, 100000 - 5 * 3000);
        checkGift(r.final);
        assert.equal(r.confessed, !!(q1 && q2)); assert.equal(r.again, false);
        const lover = !!(q1 && q2 && !reply);
        assert.equal(r.final.lovers.includes("samechan"), lover);
        assert.equal(!!r.final.flags._friend_samechan, !!(q1 && q2 && reply));
        if (lover) {
          assert.equal(r.final.loveLevel.samechan, 1); assert.equal(r.final.lovePts.samechan, 12);
          assert(r.final.loverEventsSeen.includes("lover_samechan_lv1"));
          assert.equal(r.final.loverSince.samechan, 20); // One fewer visit/day before the same-night confession.
        }
        checkGift(r.loaded);
        assert.deepEqual(r.loaded.lovers, r.final.lovers);
        assert.deepEqual(r.loaded.finales, r.final.finales);
        assert.deepEqual(r.loaded.romanceChoices, r.final.romanceChoices);
        assert(!/暑海|泳/.test(r.log)); assert(!r.final.flags._samechan_name_known);
      }, options);
    }

    await check(`${mode}-defer-busy-night-and-multiple-relationships`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const s = K.ready(); await K.visit(1); s.slot = 2;
        const busy = await K.romance.maybeConfession(async () => {}, { busyNight: true, companion: "minto" });
        K.vn.vnTest.choose = () => 1;
        const defer = await K.romance.maybeConfession(async () => {}), deferred = K.snap();
        s.day++; const wait = await K.romance.maybeConfession(async () => {});
        s.day++; s.lovers.push("rio"); s.loveLevel.rio = 3; s.lovePts.rio = 34;
        s.loverSince.rio = 4; s.loveCarry.rio = 0.5;
        // 恋人がいる時は、交際の答えを選んだ直後に迷いが2段入る（#3475。夜の旧一段警告「今は目の前の人を大切にする」の
        // 3日保留はこの共通の流れへまとめた）。1回目は「いったん、言葉を飲み込む」で元の質問へ戻り、
        // 断りや友情を勝手に確定しないこと・罪悪感が増えないことを確かめてから、「それでも〜」で交際を確定する。
        const asked = []; let cancelled = false, reasked = null;
        K.vn.vnTest.choose = (_, labels) => {
          asked.push(labels.slice());
          const back = labels.indexOf("いったん 言葉を飲み込む");
          if (back >= 0 && !cancelled) { cancelled = true; return back; }
          if (cancelled && !reasked && labels[0]?.startsWith("「好きです")) reasked = { guilt: s.guilt || 0, lovers: s.lovers.slice() };
          return Math.max(0, labels.findIndex(label => label.startsWith("それでも")));
        };
        const accept = await K.romance.maybeConfession(async () => {}), accepted = K.snap();
        const shuraba = await K.romance.maybeShuraba();
        const afterShuraba = K.snap();
        // Existing chapter-1 participating pair still has its original scene; shark alone never supplies a pair.
        s.lovers.push("tsumugi"); const ch1Pair = await K.romance.maybeShuraba();
        const ch1Guilt = s.guilt, repeat = await K.romance.maybeShuraba();
        K.core.save(); K.core.load();
        return { busy, defer, deferred, wait, asked, cancelled, reasked, accept, accepted, shuraba, afterShuraba,
          ch1Pair, ch1Guilt, repeat, loaded: K.snap() };
      });
      assert(!r.busy && r.defer && !r.wait && r.accept);
      assert.equal(r.deferred.flags._confession_due, "samechan"); assert.deepEqual(r.deferred.lovers, []);
      // 迷いの1段目で飲み込むと、同じ告白の質問へ戻る（その時点で罪悪感も恋人も変わらない）
      assert(r.cancelled, `hesitation was not offered: ${JSON.stringify(r.asked)}`);
      assert.deepEqual(r.reasked, { guilt: 0, lovers: ["rio"] });
      assert(r.asked.some(labels => labels.includes("それでも 付き合うと伝える")), JSON.stringify(r.asked));
      assert.deepEqual(r.accepted.lovers, ["rio", "samechan"]); assert.equal(r.accepted.guilt, 3);
      assert.equal(r.accepted.loveLevel.rio, 3); assert.equal(r.accepted.lovePts.rio, 34);
      assert.equal(r.accepted.loveCarry.rio, 0.5); assert.equal(r.accepted.loverSince.rio, 4);
      assert(!r.shuraba); assert.deepEqual(r.afterShuraba, r.accepted);
      assert(r.ch1Pair && !r.repeat); assert.equal(r.ch1Guilt, 4);
      assert.deepEqual(r.loaded.lovers, ["rio", "samechan", "tsumugi"]);
    }, options);

    await check(`${mode}-legacy-and-existing-relationship-preservation`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const out = [];
        for (const kind of ["unanswered", "friend", "lover"]) {
          const saved = K.core.newState(); Object.assign(saved, { schema: 5, chapter: 2, phase: "daily", day: 1, slot: 1 });
          saved.story.samechan = 40; saved.affinity.samechan = 72; saved.affinityCarry.samechan = 0.6;
          saved.flags._intro_samechan = saved.flags._samechan_nickname_known = true;
          // 試煙会（DAY9）を読み終えた旧セーブ。SHISHARKはその次の日から開く（#5293）
          saved.flags._ch2_read_remake_ch2_ageha_tasting = true;
          if (kind === "friend") saved.flags._friend_samechan = true;
          if (kind === "lover") {
            saved.lovers = ["samechan"]; saved.lovePts.samechan = 49; saved.loveLevel.samechan = 4;
            saved.loverSince.samechan = 9; saved.loveCarry.samechan = 0.5;
          }
          delete saved.romanceChoices; delete saved.finales;
          localStorage.setItem(K.core.SAVE_KEY, JSON.stringify(saved)); K.core.load();
          const before = K.snap(), first = K.samechan.samechanVisitDialogue();
          await K.visit(0); await K.visit(1); const next = K.samechan.samechanVisitDialogue();
          // 未回答の旧セーブは片付けの同訪問で問いかけ、その後♥4→♥5を読んでから締めくくり。着地済みには出さない。
          if (kind === "unanswered") { await K.visit(0); await K.visit(0); }
          await K.visit(1); out.push({ kind, before, first, next, after: K.snap() });
        }
        return out;
      });
      for (const x of r) {
        assert.deepEqual(x.before.romanceChoices, {}); assert.deepEqual(x.before.finales, {});
        assert.equal(x.first, "samechan_shop_quiet_seat"); assert(x.after.affinity.samechan >= 72);
        assert.equal(x.next, x.kind === "unanswered" ? "samechan_shop_heart4" : "samechan_bond_finale");
        checkGift(x.after);
        assert.equal(x.after.finales.samechan.route, x.kind === "unanswered" ? "romance" : x.kind);
        if (x.kind !== "unanswered") assert.deepEqual(x.after.romanceChoices, {});
        if (x.kind === "friend") assert(x.after.flags._friend_samechan && !x.after.lovers.length);
        if (x.kind === "lover") {
          assert.deepEqual(x.after.lovers, ["samechan"]); assert.equal(x.after.lovePts.samechan, 49);
          assert.equal(x.after.loveLevel.samechan, 4); assert.equal(x.after.loveCarry.samechan, 0.5);
          assert.equal(x.after.loverSince.samechan, 9); assert.equal(x.after.affinityCarry.samechan, 0.6);
        }
      }
    }, options);

    await check(`${mode}-saved-final-answer-payment-and-gift-once`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const s = K.ready(); s.money = 3000; s.stamina = 12;
        s.romanceChoices.bond_q2_samechan = { char: "samechan", value: 1, day: s.day }; s.romance.samechan = 2;
        s.flags._samechan_visit = { stamp: `${s.chapter}:${s.day}:${s.slot}`, dialogue: "samechan_bond_finale", complete: false };
        K.core.save(); K.core.load(); K.vn.vnTest.choose = () => { throw Error("A saved final answer was asked again"); };
        await K.samechan.visitSamechan(K.samechan.samechanSpot());
        const after = K.snap(), persistedBeforeAction = JSON.parse(localStorage.getItem(K.core.SAVE_KEY));
        await K.samechan.visitSamechan(K.samechan.samechanSpot()); const repeated = K.snap();
        K.core.save(); K.core.load(); const loaded = K.snap();
        // Further encounters never give a duplicate gift.
        const finaleAgain = await K.bonds.playFinale("samechan");
        return { after, persistedBeforeAction, repeated, loaded, finaleAgain,
          sellable: K.shop.sellable(K.data.DB.equipById.suyaki_samechan),
          bonus: K.score.giftBowlEffect({ equip: { bowl: "suyaki_samechan" }, mix: { mint: 12 } }) };
      });
      assert.equal(r.after.money, 0); assert.equal(r.after.stamina, 0); assert.equal(r.after.story.samechan, 7);
      assert.equal(r.after.romance.samechan, 2); assert.equal(r.after.finales.samechan.route, "romance");
      assert.equal(r.after.flags._confession_due, "samechan");
      checkGift(r.after);
      assert.equal(r.persistedBeforeAction.money, 3000); assert(!r.persistedBeforeAction.finales.samechan);
      checkGift(r.persistedBeforeAction, false);
      assert.deepEqual(r.repeated, r.after); assert.equal(r.loaded.money, 0);
      checkGift(r.loaded);
      assert(!r.finaleAgain && !r.sellable); assert.equal(r.bonus, null);
    }, options);

    await check(`${mode}-chapter-data-lime-and-friend-boundaries`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const s = K.ready(); const scene = K.data.DB.dialogues.samechan_bond_finale;
        s.chapter = 1; const chapter1 = K.bonds.finaleDue("samechan"); s.chapter = 2;
        s.flags._samechan_bond_question_done = false; const unread = K.bonds.finaleDue("samechan");
        s.flags._samechan_bond_question_done = true;
        delete K.data.DB.dialogues.samechan_bond_finale; const missing = K.bonds.finaleDue("samechan");
        K.data.DB.dialogues.samechan_bond_finale = scene;
        await K.visit(1); s.slot = 2; await K.romance.maybeConfession(async () => {});
        const before = K.snap(); s.day = 8; s.slot = 0;
        const sharkLime = K.romance.loverMessages().filter(m => m.sender === "samechan");
        s.lovers.push("tsumugi"); s.loveLevel.tsumugi = 1; s.lovePts.tsumugi = 9;
        s.loverSince.tsumugi = 18; s.limeRead.push("_lover_private_account_tsumugi");
        // つむぎが通常の誘いを送れるように、初デートの節目（Lv1）を読了済みにする。
        s.loverEventsSeen.push("lover_tsumugi_lv1");
        const otherLime = K.romance.loverMessages().filter(m => m.sender === "tsumugi");
        s.lovers = []; s.flags._friend_samechan = true;
        K.romance.onDialogueEnter("confession_samechan_accept", K.data.DB.dialogues.confession_samechan_accept);
        const friend = K.snap(); delete s.flags._friend_samechan;
        // IR36: 第2〜4章で迎えた締めくくりの告白は持ち越す。判断は締めくくりの章で、第5章まで開く（SMC05・RMC01）。
        // 出会う前の第1章に記録された締めくくり（ありえない記録）は閉じる
        s.chapter = 4; const heldLater = K.romance.romanceRouteOpen("samechan");
        const finale = s.finales.samechan; s.finales.samechan = { ...finale, chapter: 4 };
        const chapterFour = K.romance.romanceRouteOpen("samechan");
        s.chapter = 5; s.finales.samechan = { ...finale, chapter: 5 };
        const chapterFive = K.romance.romanceRouteOpen("samechan");
        s.finales.samechan = { ...finale, chapter: 1 };
        const tooLate = K.romance.romanceRouteOpen("samechan"); s.finales.samechan = finale;
        s.chapter = 2; delete s.romanceChoices.bond_q1_samechan;
        const fabricated = K.romance.romanceRouteOpen("samechan");
        return { chapter1, unread, missing, before, sharkLime, otherLime, friend, heldLater, chapterFour, chapterFive, finaleChapter: finale?.chapter, tooLate, fabricated };
      });
      assert(!r.chapter1 && !r.unread && !r.missing && !r.tooLate && !r.fabricated);
      assert.equal(r.finaleChapter, 2); assert(r.heldLater, "第2章で迎えた締めくくりの告白は第4章でも持ち越す（IR36）");
      assert(r.chapterFour, "第4章の準備期間に迎えた締めくくりも告白へ進める（SMC05）");
      assert(r.chapterFive, "第5章で迎えた締めくくりも告白へ進める（RMC01）");
      assert.deepEqual(r.before.lovers, ["samechan"]);
      assert.equal(r.sharkLime.length, 1); assert.equal(r.sharkLime[0].id, "_lover_private_account_samechan");
      assert(r.otherLime.some(m => m.accept_event === "date_tsumugi"));
      assert.deepEqual(r.friend.lovers, []); assert(r.friend.flags._friend_samechan);
    }, options);

    await check(`${mode}-interrupted-final-choice-reloads-without-reasking`, async page => {
      await setup(page);
      await page.evaluate(() => {
        const s = K.ready(); s.money = 3000; s.stamina = 12;
        K.vn.vnTest.turbo = false; K.running = K.samechan.visitSamechan(K.samechan.samechanSpot());
      });
      const press = selector => opts.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
      await page.waitForFunction(() => K.vn.isPlaying());
      for (let i = 0; i < 80 && !await page.locator(".vn-choice").count(); i++) {
        await press(".vn-box"); await page.waitForTimeout(90);
      }
      await assertFits(page, ".vn-choice"); await press(".vn-choice:nth-child(2)");
      const interrupted = await page.evaluate(() => {
        K.core.save(); return K.snap(); // actual manual save after selecting friendship, before reading its reply
      });
      assert.equal(interrupted.romanceChoices.bond_q2_samechan.value, 0);
      assert.equal(interrupted.money, 3000); assert(!interrupted.finales.samechan);
      checkGift(interrupted, false);
      await page.reload({ waitUntil: "load" });
      await page.locator('[data-test="title-new"]').waitFor();
      await page.locator("#boot").waitFor({ state: "detached" });
      await setup(page, true);
      const r = await page.evaluate(async () => {
        K.vn.vnTest.choose = () => { throw Error("The interrupted real choice was asked again"); };
        await K.samechan.visitSamechan(K.samechan.samechanSpot());
        K.core.save(); K.core.load(); return { state: K.snap(), log: K.vn.backlog().map(x => x.text).join(" ") };
      });
      assert.equal(r.state.money, 0); assert.equal(r.state.stamina, 0);
      assert.equal(r.state.romanceChoices.bond_q2_samechan.value, 0); assert.equal(r.state.romance.samechan, 1);
      assert.equal(r.state.finales.samechan.route, "friend"); assert(!r.state.flags._confession_due);
      checkGift(r.state);
      assert(r.log.includes("友として")); assert.deepEqual(r.state.lovers, []);
    }, options);

    await check(`${mode}-actual-final-choice-and-confession-controls`, async page => {
      await setup(page);
      await page.evaluate(() => {
        K.ready(); K.vn.vnTest.turbo = false;
        K.flowDone = false;
        K.running = K.samechan.visitSamechan(K.samechan.samechanSpot()).finally(() => { K.flowDone = true; });
      });
      const press = selector => opts.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
      // 会話が一瞬止まっても（CGの読み込みや次の場面への切り替え）、流れ全体が終わるまで進める。
      // 告白の後には恋人イベントが続くため、isPlaying だけで終わりと見なすと続きを誰も進めず止まる。
      async function finishChoices(selected) {
        let choices = 0;
        for (let i = 0; i < 200; i++) {
          if (await page.locator(".vn-choice").count()) {
            await assertFits(page, ".vn-choice");
            await press(`.vn-choice:nth-child(${selected + 1})`); choices++;
          } else if (await page.evaluate(() => !K.vn.isPlaying() && K.flowDone !== false)) break;
          else await press(".vn-box");
          await page.waitForTimeout(90);
        }
        return choices;
      }
      await page.waitForFunction(() => K.vn.isPlaying());
      assert.equal(await finishChoices(0), 1);
      await page.evaluate(async () => { await K.running; K.core.save(); K.core.state.slot = 2;
        K.flowDone = false;
        K.confessing = K.romance.maybeConfession(async () => {}).finally(() => { K.flowDone = true; }); });
      await page.waitForFunction(() => K.vn.isPlaying());
      assert.equal(await finishChoices(0), 2); // intention gate, then accept/reject
      const r = await page.evaluate(async () => { await K.confessing; return K.snap(); });
      assert.deepEqual(r.lovers, ["samechan"]); assert.equal(r.lovePts.samechan, 12);
      assert(r.loverEventsSeen.includes("lover_samechan_lv1"));
    }, options);
  }
});

