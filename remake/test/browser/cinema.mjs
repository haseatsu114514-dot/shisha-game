import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { baseURL, pickMapPin, sourceStageSuite, assertFits } from "./support.mjs";

const map = '[data-destination-selection]:not(.done)';
const t = id => `[data-test="${id}"]`;
const shots = process.env.COMPARISON_DIR;
if (shots) fs.mkdirSync(shots, { recursive: true });
// ポスター棚の絵は、新作はオーナーが選んだ9枚、定番は3枚だけを置く（他の案は入れない）。
assert.deepEqual(fs.readdirSync(new URL("../../img/cinema-posters/", import.meta.url)).sort(), [
  "poster_ch2_detective.webp", "poster_ch2_kungfu_A.webp", "poster_ch2_mascot_A.webp", "poster_ch2_monster.webp",
  "poster_ch2_shark_B.webp", "poster_ch2_space.webp",
  "poster_ch4_shark_C.webp", "poster_ch4_shisha_C.webp", "poster_ch4_zombie_A.webp",
  "poster_ch5_champ_C.webp", "poster_ch5_monster_A.webp", "poster_ch5_shark_B.webp",
]);
const capture = async (page, name) => { if (shots) await savePortrait(page, { path: `${shots}/${name}.png` }); };
async function setup(page, { introduced = false, run = false } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ introduced, run }) => {
    window.C = {
      core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
      samechan: await import("./js/daily/samechan.js"), cinema: await import("./js/daily/cinema.js"),
      spots: await import("./js/daily/spots.js"), map: await import("./js/daily/map.js"),
      vn: await import("./js/vn/engine.js"), data: await import("./js/core/data.js"),
    };
    const s = C.core.newGame();
    Object.assign(s, { chapter: 2, day: 16, slot: 0, phase: "daily", money: 12000, stamina: 80, weatherSeed: 7 });
    Object.assign(s.flags, { _morning_16: true, _intro_samechan: true, _samechan_quiet_seat_done: true, _shishark_opened: true,
      _lime_opened: true, _lime_tut: true, _ch2_preparation_started: true, _ch2_region: run ? "widehanga" : "home" });
    if (introduced) s.flags._samechan_cinema_introduced = true;
    s.flags._vertical_map_tutorial_done = true; // 縦の地図の初回の説明（スポットライト）は map_reveals.mjs の担当。ここでは出さない
    s.flags._award_tutorial = 4; // はじめてのアワードの案内は look_vertical.mjs の担当
    s.story.samechan = 4; s.met.samechan = true; s.affinity.samechan = 20;
    s.stats = { technique: 31, sense: 31, guts: 31, charm: 31, insight: 31 };
    C.core.config.bgmVolume = 0;
    // このスイートは現行（非ドット）背景の欠落ガードとURLを検証する。ドット差し替えの検証は dot_art.mjs の担当。
    C.core.config.dotBackgrounds = false;
    C.vn.vnTest.turbo = true; C.vn.vnTest.choose = () => 0;
    (await import("./js/chapters/ch1.js")).setupHooks();
    C.events = [];
    const enter = C.vn.hooks.onEnter;
    C.vn.hooks.onEnter = (id, scene) => { C.events.push(id); enter?.(id, scene); };
    C.snapshot = () => structuredClone(C.core.state);
    const route = (await import("./js/chapters/departure-prep.js")).departurePrepDefinition({ destination: "ドバイ" });
    window.reopenCinemaMap = async () => {
      if (C.flow) { C.map.interruptMap(null); await C.flow; }
      C.flow = C.map.chooseSpot(route.mapOptions());
    };
    if (run) void (await import("./js/daily/calendar.js")).runDaily({ mapOptions: route.mapOptions, performSpot: route.performSpot, nightEvents: {}, untilDay: 30 });
  }, { introduced, run });
  if (run) {
    if (await page.evaluate(() => document.documentElement.dataset.look === "vertical")) {
      await page.locator(t("vt-pin-rojiura_cinema")).waitFor({ state: "attached" });
    } else await page.locator(map).waitFor();
  }
}
async function settled(page) {
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
}
await sourceStageSuite("cinema", async check => {
  for (const [width, height, introduced] of [[320, 568, false], [390, 844, true]]) {
    await check(`save-data-${introduced ? "screening" : "introduction"}-retry`, async page => {
      let requests = 0;
      await page.route("**/dialogue/cinema.json", route => ++requests === 1
        ? route.fulfill({ status: 503, body: "temporary failure" }) : route.continue());
      await setup(page, { introduced, run: introduced });
      const snapshot = () => page.evaluate(() => {
        const s = C.core.state;
        return { day: s.day, slot: s.slot, money: s.money, stamina: s.stamina, receipt: s.flags._samechan_visit,
          ticket: s.flags._cinema_visit, introduced: s.flags._samechan_cinema_introduced, visits: s.spotVisits?.rojiura_cinema };
      });
      const before = await snapshot();
      if (introduced) {
        const enter = async () => {
          await pickMapPin(page, "rojiura_cinema");
          const pin = await page.locator(t("vt-pin-rojiura_cinema")).elementHandle();
          await page.locator(t("vt-a")).tap();
          await page.waitForFunction(pin => !pin.isConnected, pin);
          await page.locator(t("vt-pin-rojiura_cinema")).waitFor({ state: "attached" });
        };
        await enter();
        assert.deepEqual(await snapshot(), before);
        assert.equal(requests, 1);
        await enter();
        const after = await snapshot();
        assert.equal(after.slot, 1);
        assert.equal(after.money, before.money - 1000);
        assert.equal(after.visits, 1);
      } else {
        const visit = () => page.evaluate(() => C.samechan.visitSamechan(C.samechan.samechanSpot()));
        assert.equal(await visit(), false);
        assert.deepEqual(await snapshot(), before);
        assert.equal(requests, 1);
        assert.equal(await visit(), true);
        const after = await snapshot();
        assert.equal(after.introduced, true);
        assert.equal(after.money, before.money - 3000);
      }
      assert.equal(requests, 2);
    }, { viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
      pageEntry: new URL("?look=vertical&saveData=1", baseURL).href, pageReadySelector: t("vt-title-new"),
      ignoreFailedResource: failure => /^503 .*\/dialogue\/cinema\.json$/.test(failure) });
  }

  for (const [mode, options] of [["touch", {
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
  }]]) {
    const hit = async (page, selector) => options.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
    await check(`${mode}-introduction-map-and-load`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        C.core.state.flags._ch2_region = "widehanga";
        await reopenCinemaMap();
      });
      await page.locator(map).waitFor();
      assert.equal(await page.locator(t("pin-rojiura_cinema")).count(), 0);
      await hit(page, t("station-open"));
      await hit(page, t("station-destination-home"));
      await hit(page, t("station-confirm"));
      await page.locator(`${map}[data-station-arrived="home"]`).waitFor();
      const result = await page.evaluate(async () => {
        C.map.interruptMap(null); await C.flow; C.flow = null;
        const before = C.snapshot();
        const used = (await C.stats.paidAction(() => C.samechan.visitSamechan(C.samechan.samechanSpot()))).value;
        const after = C.snapshot();
        C.core.state.slot++; C.core.save();
        await reopenCinemaMap();
        return { before, after, used, events: C.events };
      });
      assert(result.used);
      assert(result.events.includes("samechan_cinema_introduction"));
      assert(result.after.flags._samechan_cinema_introduced);
      assert.equal(result.after.money, result.before.money - 3000);
      assert.equal(result.after.story.samechan, result.before.story.samechan + 1);
      assert.equal(await page.locator(t("pin-rojiura_cinema")).count(), 0, "the cinema is outside the home map");
      await hit(page, t("station-open"));
      await hit(page, t("station-destination-widehanga"));
      await hit(page, t("station-confirm"));
      await page.locator(t("pin-rojiura_cinema")).waitFor();
      assert.equal(await page.locator(map).getAttribute("data-region"), "widehanga");
      await page.locator('.map-unlock-notice').filter({ hasText: "サメちゃん" }).waitFor();
      await settled(page);
      await hit(page, t("pin-rojiura_cinema"));
      assert.equal(await page.locator(t("map-freshness")).textContent(), "初訪問ボーナス");
      await assertFits(page, t("map-go"));
      const art = await page.locator(t("pin-rojiura_cinema") + " img").evaluate(img => ({
        complete: img.complete, width: img.naturalWidth, src: img.src,
      }));
      assert(art.complete && art.width === 512 && art.src.endsWith("map-rojiura-cinema.webp"));
      await capture(page, mode + "-map");
      const loaded = await page.evaluate(async () => {
        C.map.interruptMap(null); await C.flow; C.flow = null;
        C.core.load(); await reopenCinemaMap();
        return C.snapshot();
      });
      assert(loaded.flags._samechan_cinema_introduced);
      assert.equal(await page.locator('.newly-revealed').count(), 0, "LOAD does not celebrate old unlocks");
      assert.equal(await page.locator(t("pin-rojiura_cinema") + " .pin-people").count(), 0, "no automatic companion");
    }, options);

    await check(`${mode}-evening-appointment-travel`, async page => {
      await setup(page, { introduced: true });
      const trip = await page.evaluate(async () => {
        const { travelToLocalInvitation } = await import("./js/chapters/ch2-commute.js");
        const { invitationTravelFare, invitationVisitSpot } = await import("./js/daily/invitations.js");
        const state = C.core.state;
        state.slot = 2;
        const invite = { event: "outing_samechan_1" };
        const cinema = C.spots.spotById(invitationVisitSpot(invite));
        const quotedFare = invitationTravelFare(invite.event, state);
        state.money = quotedFare - 1;
        const shortOnFare = await travelToLocalInvitation(cinema);
        const before = C.snapshot();
        state.money = quotedFare;
        const arrived = await travelToLocalInvitation(cinema);
        const after = C.snapshot();
        const retry = await travelToLocalInvitation(cinema);
        return { quotedFare, shortOnFare, before, arrived, after, retry, retryMoney: state.money, events: C.events };
      });
      assert.equal(trip.quotedFare, 400);
      assert.equal(trip.shortOnFare, false);
      assert.equal(trip.before.money, 399);
      assert.equal(trip.before.flags._ch2_region, "home");
      assert.equal(trip.arrived, true);
      assert.equal(trip.after.flags._ch2_region, "widehanga");
      assert.equal(trip.after.money, 200, "The return fare remains available");
      assert.equal(trip.after.slot, 2, "The train does not consume another action");
      assert.equal(trip.retry, true);
      assert.equal(trip.retryMoney, 200, "Resuming at the cinema does not buy another ticket");
      assert.deepEqual(trip.events, ["__cinema_train"]);
    }, options);

    await check(`${mode}-calendar-screening-and-poor`, async page => {
      await setup(page, { introduced: true, run: true });
      await settled(page);
      const before = await page.evaluate(() => ({ ...C.snapshot(), expectedStamina: C.stats.staminaAfter(-8) }));
      await hit(page, t("pin-rojiura_cinema"));
      await hit(page, t("map-go"));
      await page.waitForFunction(() => C.core.state.slot === 1);
      await page.locator(map).waitFor();
      const after = await page.evaluate(() => C.snapshot());
      assert.equal(after.money, before.money - 1000);
      assert.equal(after.stamina, before.expectedStamina, "existing condition adjustment applies to base cost 8");
      // レベル制では映画は経験値になる。旧しくみ（?growth=0）では洞察が伸びる
      if (await page.evaluate(async () => (await import("./js/core/growth-mode.js")).growthEnabled())) {
        assert.equal(after.growth.xp - (before.growth?.xp || 0), 119, "第2章初回の行動EXP44、初訪問50、上映の完読25");
        assert(after.growth.read.includes("cinema_first_screening"));
        assert(!after.growth.read.includes("cinema_select"));
        assert.deepEqual(after.stats, before.stats, "Level growth does not write the old stats");
      } else {
        assert.equal(after.stats.insight, before.stats.insight + 2);
        for (const stat of ["technique", "sense", "guts", "charm"]) assert.equal(after.stats[stat], before.stats[stat]);
      }
      assert.equal(after.spotVisits.rojiura_cinema, 1);
      assert.equal(after.visitedDay.rojiura_cinema, 16);
      assert.deepEqual(after.affinity, before.affinity);
      assert.equal(after.slot, 1); assert.equal(after.day, 16);
      await hit(page, t("pin-rojiura_cinema"));
      assert.equal(await page.locator(t("map-go")).count(), 0, "same day re-entry unavailable");
      await page.evaluate(async () => {
        C.core.state.money = 999; C.core.state.visitedDay = {};
        C.map.interruptMap("__lime__");
      });
      await page.locator(map).waitFor();
      await hit(page, t("pin-rojiura_cinema"));
      assert.equal(await page.locator(t("map-go")).count(), 0, "insufficient funds cannot enter");
      assert.equal(await page.evaluate(() => C.core.state.money), 999);
    }, options);

    await check(`${mode}-screening-art-cancel-and-missing`, async page => {
      await setup(page, { introduced: true });
      await page.evaluate(() => {
        C.vn.vnTest.turbo = false;
        C.abort = new AbortController();
        C.before = C.snapshot();
        C.screening = C.cinema.visitCinema({ signal: C.abort.signal });
      });
      await page.locator("#vn.active").waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll("#bg .bg-img")]
        .some(node => node.style.backgroundImage.includes("bg_rojiura_cinema")));
      await page.waitForFunction(() => document.querySelector("#vn .vn-text")?.textContent.includes("座った")
        && Number(getComputedStyle(document.querySelector("#vn .vn-box")).opacity) >= 0.99);
      await assertFits(page, "#vn .vn-controls button");
      await capture(page, mode + "-screening");
      const cancelled = await page.evaluate(async () => {
        C.abort.abort(); return { used: await C.screening, before: C.before, after: C.snapshot() };
      });
      assert.equal(cancelled.used, false); assert.deepEqual(cancelled.after, cancelled.before);
      await page.evaluate(async () => {
        const { createMapFacilityIcon } = await import("./js/daily/facility-icons.js");
        const icon = createMapFacilityIcon("rojiura_cinema");
        document.getElementById("screen").append(icon);
        icon.querySelector("img").dispatchEvent(new Event("error"));
      });
      assert.equal(await page.locator('.facility-icon-crop').textContent(), "映");
    }, options);

    await check(`${mode}-first-eligible-visit-and-interruption`, async page => {
      await setup(page);
      const sequence = await page.evaluate(async () => {
        const s = C.core.state;
        delete s.flags._samechan_quiet_seat_done; s.story.samechan = 3;
        const first = await C.samechan.visitSamechan(C.samechan.samechanSpot());
        const afterSeat = C.snapshot();
        s.day++; const beforeCancel = C.snapshot();
        const enter = C.vn.hooks.onEnter;
        C.abort = new AbortController();
        C.vn.hooks.onEnter = (id, scene) => {
          enter?.(id, scene);
          if (id === "samechan_cinema_introduction") C.abort.abort();
        };
        const canceled = await C.samechan.visitSamechan(C.samechan.samechanSpot(), { signal: C.abort.signal });
        const afterCancel = C.snapshot();
        C.vn.hooks.onEnter = enter;
        const retried = await C.samechan.visitSamechan(C.samechan.samechanSpot());
        const afterRetry = C.snapshot();
        const repeated = await C.samechan.visitSamechan(C.samechan.samechanSpot());
        return { first, afterSeat, beforeCancel, canceled, afterCancel, retried, afterRetry, repeated, final: C.snapshot() };
      });
      assert(sequence.first && sequence.afterSeat.flags._samechan_quiet_seat_done);
      assert(!sequence.afterSeat.flags._samechan_cinema_introduced, "quiet-seat completion does not introduce early");
      assert.equal(sequence.canceled, false);
      for (const key of ["money", "stamina", "story"]) assert.deepEqual(sequence.afterCancel[key], sequence.beforeCancel[key]);
      assert(!sequence.afterCancel.flags._samechan_cinema_introduced);
      assert.equal(sequence.afterCancel.flags._samechan_visit.complete, false);
      assert(sequence.retried && sequence.afterRetry.flags._samechan_cinema_introduced);
      assert.equal(sequence.afterRetry.money, sequence.beforeCancel.money - 3000);
      assert(sequence.repeated); assert.deepEqual(sequence.final, sequence.afterRetry);
    }, options);

    await check(`${mode}-introduction-load-and-missing-art`, async page => {
      await setup(page);
      const interrupted = await page.evaluate(async () => {
        const before = C.snapshot(), enter = C.vn.hooks.onEnter;
        C.abort = new AbortController();
        C.vn.hooks.onEnter = (id, scene) => {
          enter?.(id, scene);
          if (id === "samechan_cinema_introduction") { C.core.load(); C.abort.abort(); }
        };
        const used = await C.samechan.visitSamechan(C.samechan.samechanSpot(), { signal: C.abort.signal });
        C.vn.hooks.onEnter = enter;
        return { before, used, after: C.snapshot() };
      });
      assert.equal(interrupted.used, false);
      assert(!interrupted.after.flags._samechan_cinema_introduced);
      assert.equal(interrupted.after.money, interrupted.before.money);
      assert.equal(interrupted.after.flags._samechan_visit.complete, false);
      await page.route("**/bg_rojiura_cinema.webp", route => route.fulfill({
        status: 200, contentType: "image/webp", body: "invalid-image-fixture",
      }));
      const missing = await page.evaluate(async () => {
        C.core.state.flags._samechan_cinema_introduced = true;
        const before = C.snapshot();
        const used = await C.cinema.visitCinema();
        return { used, before, after: C.snapshot() };
      });
      assert.equal(missing.used, false); assert.deepEqual(missing.after, missing.before);
    }, options);

    // 選んだ作品の紙芝居が、客席のスクリーンに映る（BGU18 の screen 行）。
    await check(`${mode}-matching-film-screens`, async page => {
      await setup(page, { introduced: true });
      // 紙芝居はドット絵の客席（スクリーンを切り抜いた絵）に重ねる。この検査だけドット背景で見る
      await page.evaluate(() => { C.core.config.dotBackgrounds = true; });
      for (const [index, shot] of [
        [4, "cinema/screens/kungfu_alley.webp"],
        [5, "cinema/screens/mascot_threat.webp"],
      ]) {
        await page.evaluate(async index => {
          const s = C.core.state; s.day++; s.slot = 1;
          s.visitedDay = {}; delete s.flags._cinema_visit;
          C.vn.vnTest.turbo = false;
          C.vn.vnTest.choose = () => index;
          C.abort = new AbortController(); C.before = C.snapshot();
          C.screening = C.cinema.visitCinema({ signal: C.abort.signal });
        }, index);
        await page.locator("#vn.active").waitFor();
        // 送りを止めているので、ポスター棚で index 番目まで送って題名の札で決める。
        for (let i = 0; i < 40 && !await page.locator("#vn .vn-choices.posters.show").count(); i++) {
          if (options.hasTouch) await page.locator("#vn .vn-box").tap({ timeout: 2000 }).catch(() => {});
          else await page.keyboard.press("Enter");
          await page.waitForTimeout(150);
        }
        for (let i = 0; i < index; i++) await page.keyboard.press("ArrowRight");
        await page.locator(`.vn-poster-swipe[data-index="${index}"]`).waitFor({ state: "attached" });
        await page.waitForTimeout(450); // 出た直後の押下は受けない（poster-swipe.js POSTER_PICK_GUARD_MS）
        // 縦画面では棚が上の絵へ移り、決定は丸ボタン（ポスター棚の検査と同じ）
        const vertical = await page.evaluate(() => document.documentElement.dataset.look === "vertical");
        await hit(page, vertical ? t("vt-a") : "#vn .vn-poster-confirm");
        await page.waitForFunction(shot => [...document.querySelectorAll("svg.scene-art g.cinema-screen image")].some(node =>
          (node.getAttribute("href") || node.getAttribute("xlink:href") || "").includes(shot)), shot);
        await page.waitForFunction(() => document.querySelector("#vn .vn-next.show"));
        await capture(page, `${mode}-${shot.split("/").pop().replace(".webp", "")}-screening`);
        const result = await page.evaluate(async () => {
          C.abort.abort(); return { used: await C.screening, before: C.before, after: C.snapshot() };
        });
        assert.equal(result.used, false); assert.deepEqual(result.after, result.before);
      }
    }, options);

    // ポスター棚: その回に上映する作品だけを、上映順に横へ送る。見た作品には札が出て、もう一度選べる。
    for (const [chapter, ids] of [
      [2, ["ch2_shark", "ch2_space", "ch2_monster", "ch2_detective", "ch2_kungfu", "ch2_mascot"]],
      [4, ["ch4_shark", "ch4_zombie", "ch4_shisha"]],
      [5, ["ch5_shark", "ch5_monster", "ch5_champ", "ch2_shark", "ch2_space", "ch2_monster", "ch2_detective",
        "ch2_kungfu", "ch2_mascot", "ch4_shark", "ch4_zombie", "ch4_shisha"]],
    ]) {
      await check(`${mode}-ch${chapter}-poster-swipe-and-rewatch`, async page => {
        await setup(page, { introduced: true });
        const seenId = ids[1];
        await page.evaluate(({ chapter, seenId }) => {
          const s = C.core.state;
          s.chapter = chapter;
          if (chapter === 4) s.flags._ch4_prep = { startDay: 14, days: 5 };
          s.flags[`_cinema_seen_${seenId}`] = true;
          C.vn.vnTest.turbo = false; C.vn.vnTest.choose = null;
          C.before = C.snapshot();
          C.screening = C.cinema.visitCinema();
        }, { chapter, seenId });
        await page.locator("#vn.active").waitFor();
        for (let i = 0; i < 40 && !await page.locator("#vn .vn-choices.posters.show").count(); i++) {
          if (options.hasTouch) {
            const telop = await page.evaluate(() => document.documentElement.dataset.look === "vertical");
            await page.locator(telop ? t("vt-telop") : "#vn .vn-box").tap({ timeout: 2000 }).catch(() => {});
          }
          else await page.keyboard.press("Enter");
          await page.waitForTimeout(150);
        }
        await page.locator("#vn .vn-choices.posters.show").waitFor({ state: "attached" });
        // 縦画面（既定）では棚が上の絵へ移り、決定は右下の大きな札（vt-a）。横画面は棚の下の「決定」。
        const vertical = await page.evaluate(() => document.documentElement.dataset.look === "vertical");
        const shelf = vertical ? ".vt-pic" : "#vn .vn-choices.posters.show";
        const plate = vertical ? t("vt-a") : `${shelf} .vn-poster-confirm`;
        await page.locator(`${shelf} > .vn-poster-swipe`).waitFor();
        const cards = await page.locator(`${shelf} .vn-poster-card`).evaluateAll(nodes => nodes.map(node => ({
          id: node.dataset.posterId, seen: node.dataset.seen, badge: !!node.querySelector(".vn-poster-seen"),
          src: node.querySelector("img").getAttribute("src"),
        })));
        assert.deepEqual(cards.map(card => card.id), ids, "only this visit's films, in offer order");
        const posters = await page.evaluate(async () => Object.fromEntries(Object.values((await import("./js/core/cinema-discovery.js")).CINEMA_FILMS)
          .map(item => [item.id, item.poster])));
        for (const card of cards) {
          assert.equal(card.src, `img/cinema-posters/${posters[card.id]}.webp`, card.id);
          assert.equal(card.badge, card.id === seenId, `${card.id} watched badge`);
        }
        await page.waitForFunction(sel => [...document.querySelectorAll(`${sel} .vn-poster-img`)]
          .every(img => img.complete && img.naturalWidth === 864), shelf);
        const centre = () => page.locator(`${shelf} .vn-poster-swipe`).getAttribute("data-index");
        const titleOf = id => page.evaluate(async id => (await import("./js/core/cinema-discovery.js")).CINEMA_FILMS[id].title, id);
        const current = () => page.locator("#vn .vn-poster-confirm").getAttribute("data-title");
        assert.equal(await centre(), "0");
        assert.equal(await current(), await titleOf(ids[0]));
        assert.equal(await page.locator(`${shelf} ${t("poster-prev")}`).isDisabled(), true);
        // 操作は左右と決定だけ。題名の札・数・会話欄は出さず、隣のポスターも覗かせない。
        // 1枚だけを、切らずに（3:4 のまま）大きく、絵の中に丸ごと映す。
        const view = await page.evaluate(({ shelf, vertical }) => {
          const r = n => n.getBoundingClientRect();
          const area = r(vertical ? document.querySelector(".vt-pic") : document.getElementById("stage"));
          const card = document.querySelector(`${shelf} .vn-poster-card[data-offset="0"]`);
          const img = card.querySelector("img"), c = r(card), i = r(img);
          const shown = [...document.querySelectorAll(`${shelf} .vn-poster-card`)]
            .filter(node => getComputedStyle(node).visibility === "visible").length;
          const hiddenTalk = vertical
            ? [".vt-glass", ".vt-name", ".vt-choices"].every(q => getComputedStyle(document.querySelector(q)).display === "none")
            : ["#vn .vn-box", "#vn .vn-controls"].every(q => getComputedStyle(document.querySelector(q)).visibility === "hidden");
          const plate = document.querySelector("#vn .vn-poster-confirm");
          return {
            shown, hiddenTalk, count: document.querySelectorAll(".vn-poster-count").length,
            fit: getComputedStyle(img).objectFit, ratio: i.width / i.height,
            inside: c.left >= area.left - 1 && c.right <= area.right + 1 && c.top >= area.top - 1 && c.bottom <= area.bottom + 1,
            // 高さか幅のどちらかで、入る限り大きく（縦持ちのスマホは幅で決まる）
            share: Math.max(c.height / area.height, c.width / area.width), plate: plate.textContent.trim(),
            choices: [...document.querySelectorAll("#vn .vn-choices.show > .vn-choice")].length,
          };
        }, { shelf, vertical });
        assert.equal(view.shown, 1, "no peeking neighbours at rest");
        assert(view.hiddenTalk, "the dialogue box is hidden while choosing");
        assert.equal(view.count, 0, "no counter");
        assert.equal(view.fit, "contain");
        assert(Math.abs(view.ratio - 0.75) < 0.01, `whole 3:4 poster ${view.ratio}`);
        assert(view.inside, "the whole poster is on screen");
        assert(view.share > 0.72, `poster is large (${view.share.toFixed(2)} of the height or width)`);
        assert.equal(view.plate, "決定"); assert.equal(view.choices, 1, "one confirm control");
        if (!vertical) await assertFits(page, plate);
        else assert.equal(await page.locator(plate).isDisabled(), false);
        await capture(page, `${mode}-ch${chapter}-01-first`);
        // 指（またはマウス）で左へ送る。途中だけ隣が滑り込む。
        const box = await page.locator(`${shelf} .vn-poster-card[data-offset="0"]`).boundingBox();
        const y = box.y + box.height / 2, x = box.x + box.width / 2;
        await page.mouse.move(x, y); await page.mouse.down();
        for (let step = 1; step <= 6; step++) await page.mouse.move(x - step * box.width * 0.07, y);
        await capture(page, `${mode}-ch${chapter}-02-mid-swipe`);
        await page.mouse.up();
        assert.equal(await centre(), "1", "swipe left shows the next film");
        assert.equal(await current(), await titleOf(ids[1]));
        assert.equal(await page.evaluate(() => !!C.core.state.flags._cinema_visit), false, "swiping does not pick");
        await page.waitForTimeout(320);
        await capture(page, `${mode}-ch${chapter}-03-after-swipe-watched`);
        await page.mouse.move(x, y); await page.mouse.down();
        await page.mouse.move(x + box.width * 0.4, y, { steps: 6 }); await page.mouse.up();
        assert.equal(await centre(), "0", "swipe right goes back");
        for (let i = 1; i < ids.length; i++) await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        assert.equal(await centre(), String(ids.length - 1), "stops at the last film");
        assert.equal(await current(), await titleOf(ids.at(-1)));
        assert.equal(await page.locator(`${shelf} ${t("poster-next")}`).isDisabled(), true);
        await page.waitForTimeout(320);
        await capture(page, `${mode}-ch${chapter}-04-last`);
        // 視聴済みの作品（2番目）まで、矢印（縦画面は十字キーも）で戻ってもう一度見る。
        await hit(page, `${shelf} ${t("poster-prev")}`);
        await page.locator(`${shelf} .vn-poster-swipe[data-index="${ids.length - 2}"]`).waitFor();
        if (vertical && ids.length > 3) {
          await page.locator(t("vt-dp-left")).dispatchEvent("click"); // 十字キーの絵が押し位置を覆うので要素へ直接
          assert.equal(await centre(), String(ids.length - 3), "the d-pad left also moves");
        }
        while (Number(await centre()) > 1) await page.keyboard.press("ArrowLeft");
        assert.equal(await centre(), "1");
        assert.equal(await current(), await titleOf(seenId), "the confirm control follows the centre poster");
        await page.evaluate(() => { C.vn.vnTest.turbo = true; });
        await hit(page, plate);
        const result = await page.evaluate(async () => ({ used: await C.screening, after: C.snapshot(), events: C.events }));
        assert.equal(result.used, true, "a watched film can be watched again");
        const first = await page.evaluate(async id => (await import("./js/core/cinema-discovery.js")).CINEMA_FILMS[id].screenings[0], seenId);
        assert(result.events.includes(first), "the picked film plays");
        assert.equal(result.after.flags[`_cinema_seen_${seenId}`], true);
        assert.equal(result.after.money, await page.evaluate(() => C.before.money - 1000), "one ticket per visit");
      }, options);
    }
  }
}, { initScript: () => {
  if (new URLSearchParams(location.search).has("saveData")) Object.defineProperty(navigator.connection, "saveData", { value: true });
} });
