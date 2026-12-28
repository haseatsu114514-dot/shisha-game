// #431 / old #337: chapter-2 fixtures exercise the live VN and saves, not chapter reachability.
import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

async function setup(page, { restore = false } = {}) {
  page.setDefaultTimeout(30000);
  await page.locator('[data-test="title-new"]').waitFor();
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.evaluate(async restore => {
    window.K = {
      core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
      samechan: await import("./js/daily/samechan.js"), vn: await import("./js/vn/engine.js"),
      ch1: await import("./js/chapters/ch1.js"), data: await import("./js/core/data.js"),
      romance: await import("./js/daily/romance.js"), phone: await import("./js/daily/phone.js"),
    };
    if (restore) K.core.load();
    else {
      const s = K.core.newGame();
      Object.assign(s, { chapter: 2, phase: "daily", day: 1, slot: 0, money: 100000 });
      s.met.samechan = true; // The chapter-two shopfront encounter already introduced her (#5293).
      Object.assign(s.flags, { _intro_samechan: true, _samechan_first_encounter: true, _samechan_nickname_known: true,
        _shishark_opened: true }); // SHISHARK opens after the tasting night
    }
    K.ch1.setupHooks(); K.vn.vnTest.turbo = true;
    K.vn.vnTest.choose = () => 0;
    K.snapshot = () => structuredClone(K.core.state);
    K.visit = async (slot = 0) => {
      const s = K.core.state;
      s.day++; s.slot = slot; s.stamina = 100;
      return (await K.stats.paidAction(() => K.samechan.visitSamechan(K.samechan.samechanSpot()))).value;
    };
  }, restore);
}

await sourceStageSuite("samechan-entry", async check => {
  await check("name-and-portrait", async page => {
    await setup(page);
    const profile = await page.evaluate(() => {
      const s = K.core.state;
      const alias = K.data.displayName("samechan", s);
      s.flags._samechan_name_known = true;
      K.vn.vnTest.turbo = false;
      K.running = K.vn.play({ dialogue_id: "samechan_profile_display_test", lines: [
        { speaker: "samechan", face: "normal", text: "お主 サメは好きか？" },
      ] });
      return { alias, name: K.data.DB.characters.samechan.full_name };
    });
    assert.equal(profile.alias, "サメちゃん");
    assert.equal(profile.name, "暑海なぎさ");
    await page.waitForFunction(() => document.querySelector(".vn-name.show")?.textContent === "暑海なぎさ");
    const portrait = page.locator('.vn-portraits img[data-speaker="samechan"]');
    await portrait.waitFor({ state: "attached" });
    await page.waitForFunction(() => {
      const img = document.querySelector('.vn-portraits img[data-speaker="samechan"]');
      return img?.complete && img.naturalWidth > 0;
    });
    assert.match(await portrait.getAttribute("src"), /samechan\/chr_samechan_normal\.webp$/);
  });

  for (const [mode, options] of [["pc", {}], ["touch", {
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
  }]]) {
    for (const value of [1, 0]) {
      await check(`${mode}-${value ? "romance" : "friend"}-sequence`, async page => {
        await setup(page);
        const r = await page.evaluate(async value => {
          const s = K.core.state, events = []; s.affinity.samechan = 9; s.stats.charm = 10;
          const enter = K.vn.hooks.onEnter;
          K.vn.hooks.onEnter = (id, scene) => { events.push(id); enter?.(id, scene); };
          K.vn.vnTest.choose = id => id === "samechan_shop_bond_question" ? 1 - value : value;
          for (let i = 0; i < 2; i++) await K.visit();
          const afterSeat = K.snapshot();
          await K.visit(); // an afternoon cannot play the closing scene
          const beforeClosing = K.snapshot();
          await K.visit(1);
          const afterClosing = K.snapshot();
          K.stats.gainAffinity("samechan", 100);
          const capped = K.snapshot();
          await K.visit();
          const afterQuestion = K.snapshot();
          const replay = await K.samechan.visitSamechan(K.samechan.samechanSpot());
          const repeated = K.snapshot();
          K.core.save(); K.core.newGame(); K.core.load();
          const loaded = K.snapshot();
          const log = K.vn.backlog().map(x => x.text).join(" ");
          const confession = K.romance.romanceRouteOpen("samechan");
          return { events, afterSeat, beforeClosing, afterClosing, capped, afterQuestion,
            replay, repeated, loaded, log, confession, name: K.data.displayName("samechan", K.core.state) };
        }, value);
        assert.deepEqual(r.events.slice(0, 2), ["samechan_shop_first", "samechan_shop_quiet_seat"]);
        const closingAt = r.events.indexOf("samechan_shop_closing_check");
        assert.equal(r.events[closingAt + 1], "samechan_shop_bond_question", "question follows closing in the same visit");
        assert(r.afterSeat.flags._samechan_quiet_seat_done);
        assert(!r.beforeClosing.flags._samechan_closing_check_done);
        assert(r.afterClosing.flags._samechan_closing_check_done);
        assert(r.afterClosing.flags._samechan_bond_question_done, "closing and question complete together");
        assert.equal(r.capped.affinity.samechan, r.afterClosing.affinity.samechan + 85);
        assert.equal(r.capped.flags._samechan_affinity_waiting_pts || 0,0);
        assert(r.afterQuestion.flags._samechan_bond_question_done);
        assert.equal(r.afterQuestion.romanceChoices.bond_q1_samechan.value, value);
        assert.equal(r.afterQuestion.romance.samechan || 0, value);
        assert.equal(r.afterQuestion.flags._samechan_affinity_stage_released_pts || 0,0);
        assert(r.afterQuestion.affinity.samechan >= 48);
        assert.equal(r.afterQuestion.money, 100000 - 5 * 3000);
        assert(r.replay); assert.deepEqual(r.repeated, r.afterQuestion);
        assert.equal(r.loaded.affinity.samechan, r.afterQuestion.affinity.samechan);
        assert.deepEqual(r.loaded.romanceChoices, r.afterQuestion.romanceChoices);
        assert(!r.afterQuestion.flags._samechan_name_known && !r.afterQuestion.flags._friend_samechan);
        assert.equal(r.name, "サメちゃん");
        // 本名と「泳ぎが苦手」は私的な会話まで出さない。#1718（b5b8afdf）の映画の話「サメが泳ぎ出す」は秘密ではないので除く
        assert(!/暑海|泳ぐのは苦手|泳げ[なぬ]|泳ぎが苦手|泳がなくても/.test(r.log));
        assert(!r.confession); assert.deepEqual(r.afterQuestion.lovers, []);
        assert(!r.afterQuestion.flags._confession_due);
      }, options);
    }

    await check(`${mode}-legacy-progress-is-not-new-reading`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const saved = K.snapshot(); saved.schema = 5; saved.story.samechan = 40;
        saved.affinity.samechan = 66; saved.lovers = ["rio"]; saved.lovePts.rio = 40;
        delete saved.romanceChoices;
        localStorage.setItem(K.core.SAVE_KEY, JSON.stringify(saved)); K.core.load();
        // 恋人（凛想）がいるので、サメちゃんへの好意の答えの前に迷いが2段入る（#3475）。
        // 「いったん飲み込む」は元の質問へ戻るため、常に先頭を選ぶと同じ質問を繰り返し続ける。
        // 迷いでは「それでも〜」を選び、これまでどおり先頭の答えを確定させる。
        K.vn.vnTest.choose = (_, labels) => Math.max(0, labels.findIndex(label => label.startsWith("それでも")));
        const before = K.snapshot(), first = K.samechan.samechanVisitDialogue();
        await K.visit(); const afterSeat = K.snapshot();
        await K.visit(1); await K.visit(); const after = K.snapshot();
        return { before, first, afterSeat, after };
      });
      assert.equal(r.first, "samechan_shop_quiet_seat");
      assert.deepEqual(r.before.romanceChoices, {});
      assert(!r.before.flags._samechan_quiet_seat_done && !r.before.flags._samechan_closing_check_done);
      assert(!r.afterSeat.flags._samechan_closing_check_done && !r.afterSeat.flags._samechan_name_known);
      assert(r.after.affinity.samechan >= 66); assert.equal(r.after.lovePts.rio, 40);
      assert.deepEqual(r.after.lovers, ["rio"]);
      assert.equal(r.after.romanceChoices.bond_q1_samechan.value, 1);
      assert(!r.after.flags._confession_due);
    }, options);

    await check(`${mode}-interrupted-visit-is-billed-once`, async page => {
      await setup(page);
      const before = await page.evaluate(() => {
        const s = K.core.state; s.story.samechan = 3; s.affinity.samechan = 32; s.money = 3000; s.stamina = 12; K.core.save();
        K.vn.vnTest.turbo = false;
        K.running = K.samechan.visitSamechan(K.samechan.samechanSpot());
        return { money: s.money, affinity: s.affinity.samechan || 0, carry: s.affinityCarry.samechan || 0 };
      });
      await page.waitForFunction(() => K.vn.isPlaying());
      const concurrent = await page.evaluate(() => K.samechan.visitSamechan(K.samechan.samechanSpot()));
      assert.equal(concurrent, false);
      await page.reload({ waitUntil: "load" });
      await setup(page, { restore: true });
      const r = await page.evaluate(async () => {
        const before = K.snapshot();
        await K.samechan.visitSamechan(K.samechan.samechanSpot());
        const after = K.snapshot();
        await K.samechan.visitSamechan(K.samechan.samechanSpot());
        return { before, after, repeated: K.snapshot() };
      });
      assert.equal(r.before.money, before.money);
      assert(!r.before.flags._samechan_quiet_seat_done);
      assert.equal(r.after.money, before.money - 3000); assert.equal(r.after.stamina, 0);
      assert(r.after.flags._samechan_quiet_seat_done);
      assert.equal(r.after.story.samechan, 4);
      // 静かな席は段階の会話（15・pack18 71dda357 で16から変更・BLC01）。85%の伸びは端数の持ち越しも含めて一度だけ入る。
      const gain = (r.after.affinity.samechan || 0) + (r.after.affinityCarry.samechan || 0)
        - before.affinity - before.carry;
      assert(Math.abs(gain - 15 * 0.85) < 1e-9, `Visit reward applied ${gain / (15 * 0.85)} times`);
      assert.deepEqual(r.repeated, r.after);
    }, options);

    for (const receiptDialogue of ["samechan_shop_bond_question", "samechan_shop_closing_check"]) {
    await check(`${mode}-${receiptDialogue}-saved-answer-finishes-without-changing-relationship`, async page => {
      await setup(page);
      const r = await page.evaluate(async receiptDialogue => {
        const s = K.core.state;
        s.story.samechan = 5; s.affinity.samechan = 33; s.slot = 1;
        s.flags._samechan_quiet_seat_done = true;
        s.flags._samechan_closing_check_done = receiptDialogue !== "samechan_shop_closing_check";
        s.flags._samechan_affinity_waiting_pts = 40;
        // A choice really made before an interrupted question; completion is still unread.
        s.romanceChoices.bond_q1_samechan = { char: "samechan", value: 0, day: s.day };
        s.flags._samechan_visit = { stamp: `${s.chapter}:${s.day}:${s.slot}`,
          dialogue: receiptDialogue, complete: false };
        K.core.save(); K.core.load();
        // 片付けの休憩で過ごし方を選ぶのは別の質問。再開時に絆の返事をもう一度聞いてはいけない。
        // turbo のコールバック内で例外を投げると選択画面で止まるので、選択履歴を読了後に検査する。
        const prompts = [];
        K.vn.vnTest.choose = (id, labels) => { prompts.push({ id, labels }); return 0; };
        await K.samechan.visitSamechan(K.samechan.samechanSpot());
        return { prompts, state: K.snapshot(), log: K.vn.backlog().map(x => x.text).join(" ") };
      }, receiptDialogue);
      assert.deepEqual(r.prompts, receiptDialogue === "samechan_shop_closing_check"
        ? [{ id: receiptDialogue, labels: ["映画の話を聞く", "今日は静かに座る"] }] : [],
        "A saved answer must not be asked again");
      assert.equal(r.state.romanceChoices.bond_q1_samechan.value, 0);
      assert.equal(r.state.romance.samechan || 0, 0); assert(r.log.includes("友として"));
      assert(r.state.flags._samechan_bond_question_done);
      assert.equal(r.state.flags._samechan_affinity_stage_released_pts, 40);
      assert.deepEqual(r.state.lovers, []); assert(!r.state.flags._friend_samechan);
    }, options);

    }

    await check(`${mode}-chapter-missing-script-and-existing-relationship-boundaries`, async page => {
      await setup(page);
      const r = await page.evaluate(async () => {
        const s = K.core.state, spot = K.samechan.samechanSpot(); s.chapter = 1;
        const before = K.snapshot(), chapter1 = await K.samechan.visitSamechan(spot);
        const after = K.snapshot(); s.chapter = 2; s.story.samechan = 3;
        s.affinity.samechan = 32; const scene = K.data.DB.dialogues.samechan_shop_quiet_seat;
        delete K.data.DB.dialogues.samechan_shop_quiet_seat;
        const missingBefore = K.snapshot(), missing = await K.samechan.visitSamechan(spot);
        const missingAfter = K.snapshot(); K.data.DB.dialogues.samechan_shop_quiet_seat = scene;
        s.flags._samechan_quiet_seat_done = s.flags._samechan_closing_check_done = true;
        s.affinity.samechan = 66; s.flags._friend_samechan = true;
        const friend = K.samechan.samechanVisitDialogue(); delete s.flags._friend_samechan;
        s.lovers.push("samechan"); const lover = K.samechan.samechanVisitDialogue();
        return { before, after, chapter1, missingBefore, missingAfter, missing, friend, lover };
      });
      assert.equal(r.chapter1, false); assert.deepEqual(r.after, r.before);
      assert.equal(r.missing, false); assert.deepEqual(r.missingAfter, r.missingBefore);
      assert.notEqual(r.friend, "samechan_shop_bond_question");
      assert.notEqual(r.lover, "samechan_shop_bond_question");
    }, options);
  }
});

