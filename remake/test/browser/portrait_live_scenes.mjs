// 縦試作の入口を経由せず、本編の操作・回転・終了コールバックを確かめる。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";
import { flick, flickFromHandle, stanceAt } from "./axe_flick_input.mjs";

const tall = { width: 390, height: 844 }, wide = { width: 844, height: 390 };
const button = (page, id) => page.locator(`[data-test="${id}"]`);
const native = (page, name) => page.waitForFunction(name =>
  document.getElementById("stage").dataset.portraitScene === name &&
  getComputedStyle(document.getElementById("rotate-hint")).display === "none", name);
const options = { viewport: tall, hasTouch: true, isMobile: true, reducedMotion: "reduce" };
async function start(page, progress = {}) {
  await page.waitForFunction(() => window.__verticalLook?.scene() === "title");
  await page.evaluate(async progress => {
    const { newGame } = await import("./js/core/state.js");
    const { clearScreen } = await import("./js/core/ui.js");
    Object.assign(newGame(), { chapter: 2, phase: "daily", day: 18, slot: 1 }, progress);
    clearScreen();
  }, progress);
}
async function rotate(page, name) {
  await page.setViewportSize(wide);
  await page.waitForFunction(() => !document.getElementById("stage").dataset.portraitScene);
  await page.setViewportSize(tall);
  await native(page, name);
}

/** 縦画面の○: 台の真ん中の下にあり、中に投げる斧の絵が収まっている（#4867「○の中に斧マーク」） */
async function puckHoldsTheAxe(page, guide) {
  const puck = await page.locator('[data-test="axe-flick-puck"]').evaluate(node => {
    const box = node.getBoundingClientRect(), art = node.querySelector("img"), drawn = art.getBoundingClientRect();
    return { x: box.x, width: box.width, height: box.height, loaded: art.complete && art.naturalWidth > 0,
      inside: drawn.top >= box.top && drawn.bottom <= box.bottom && drawn.left >= box.left && drawn.right <= box.right };
  });
  assert(puck.loaded && puck.inside, "the axe art is drawn inside the ○");
  assert(Math.abs(puck.x + puck.width / 2 - (guide.x + guide.width / 2)) < 2, "the ○ sits in the middle of the swipe area");
  assert(puck.width >= 56 && Math.abs(puck.width - puck.height) < 1, `the ○ is a round target big enough to grab: ${puck.width}px`);
}

await suite("portrait_live_scenes", async check => {
  await check("steam-tutorial-help-fits-and-closes", async page => {
    await start(page);
    await page.evaluate(async () => {
      localStorage.removeItem("suien_step_intro");
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { runSteamDodge } = await import("./js/craft/steam.js");
      const cs = newSession("tutorial");
      cs.onboarding = true;
      openBench(cs, {});
      window.dodgeDone = runSteamDodge(cs).then(() => cs.steam);
    });
    const field = page.locator(".vtc-dodge-arena .dodge");
    await field.waitFor();
    const guide = button(page, "vt-craft-tut");
    await guide.waitFor();
    const box = await guide.boundingBox();
    assert(box.width >= tall.width * .95 && box.x >= 0 && box.x + box.width <= tall.width + 1);
    const count = Number(await guide.getAttribute("data-count"));
    for (let index = 1; index < count; index++) {
      await guide.tap({ position: { x: 24, y: 24 } });
      await page.waitForFunction(i => document.querySelector(".vtc-tut").dataset.index === String(i + 1), index);
    }
    await button(page, "vt-craft-tut-go").tap();
    await guide.waitFor({ state: "hidden" });
    const pad = button(page, "dodge-pad");
    const arena = await field.boundingBox(), stick = await pad.boundingBox();
    // #5134 で右の 7.8u は温度計用。盤は残りの枠を満たし、温度計には重ならない。
    const frame = await page.locator(".vtc-dodge-arena").boundingBox();
    const thermo = await button(page, "vt-craft-thermo").boundingBox();
    assert(Math.abs(frame.width - tall.width * (39 - 7.8) / 39) < 1, JSON.stringify(frame));
    assert(arena.width >= frame.width * .98 && arena.height > arena.width * .8);
    assert(thermo && arena.x + arena.width <= thermo.x && thermo.x + thermo.width <= tall.width + 1,
      JSON.stringify({ arena, thermo }));
    assert(stick.y >= arena.y + arena.height && stick.width > tall.width * .45);
    const warmup = button(page, "steam-warmup-start");
    await warmup.waitFor();
    await page.setViewportSize(wide);
    await page.locator("#screen .steam-play .dodge .steam-warmup").waitFor();
    await page.setViewportSize(tall);
    await field.waitFor();
    await warmup.tap();
    await button(page, "steam-clock").waitFor();
    const clock = await button(page, "steam-clock").boundingBox();
    assert(Math.abs((clock.y + clock.height / 2) - (arena.y + arena.height / 2)) < 4);
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    await button(page, "dodge-refresh").tap();
    assert.equal(await button(page, "dodge-refresh").getAttribute("data-remaining"), "0");
    const result = button(page, "vt-craft-result-next");
    await result.waitFor({ timeout: 30000 });
    await result.tap();
    assert.equal(await page.evaluate(async () => (await window.dodgeDone).refreshesUsed), 1);
  }, options);

  await check("short-screen-learned-dodge-actions", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { runSteamDodge } = await import("./js/craft/steam.js");
      state.flags._sumi_attack_learned = true;
      const cs = newSession("practice");
      openBench(cs, {});
      void runSteamDodge(cs);
    });
    const attack = button(page, "dodge-slash");
    await attack.tap();
    assert.equal(await attack.getAttribute("data-uses"), "1");
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    assert(await attack.isVisible());
  }, { ...options, viewport: { width: 320, height: 568 } });

  await check("day-7-match-opens-standard-water-step", async page => {
    await start(page, { chapter: 1, day: 7, slot: 2 });
    await page.evaluate(async () => {
      const { runFullPractice } = await import("./js/craft/practice.js");
      void runFullPractice({ kind: "midcheck", orderId: "naru_match" });
    });
    await button(page, "vt-water-ok").waitFor();
    assert.equal(await button(page, "opt-false").count(), 0);
  }, options);

  await check("vent-and-charcoal-commit-the-tapped-choices", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state.flags, { _coal_cube_learned: true, _coal_four_unlocked: true });
      state.coalStock = { flat_charcoal: 6, cube_charcoal: 4 };
      void (await import("./js/daily/menu.js")).openMenu({ tab: "items" });
    });
    const sheet = page.locator(".vt-sheet-pane");
    const group = sheet.getByRole("button", { name: "シーシャ用品" });
    await group.waitFor();
    if (await group.getAttribute("aria-expanded") === "false") await group.tap();
    await sheet.getByRole("button", { name: /炭.*フラット/ }).tap();
    await sheet.getByRole("button", { name: /キューブ炭/ }).tap();
    await sheet.getByRole("button", { name: /炭.*キューブ/ }).waitFor();
    await page.locator(".vt-a").filter({ hasText: "ゲームへ戻る" }).tap();
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { stepVent, stepSetup, stepPlace } = await import("./js/craft/steps.js");
      const tutorial = newSession("tutorial");
      await stepSetup(tutorial);
      window.tutorialCoal = [tutorial.equip.charcoal, tutorial.coalTypes, state.equip.charcoal];
      const cs = newSession("practice");
      openBench(cs, {});
      window.craftChoices = (async () => {
        await stepVent(cs);
        await stepSetup(cs);
        await stepPlace(cs);
        return [cs.vent, cs.place, cs.coalTypes];
      })();
    });
    await native(page, "equipment");
    await page.evaluate(async () => {
      const { eyecatch } = await import("./js/craft/tournament-show.js");
      void eyecatch(document.getElementById("fx"), { title: "ROUND 1", ms: 30000 });
    });
    await page.waitForFunction(() => window.__verticalLook.scene() === "tournament");
    await page.locator(".ts-eyecatch.in").tap();
    await native(page, "equipment");
    await button(page, "opt-closed").tap();
    assert.deepEqual(await page.evaluate(() => window.tutorialCoal), ["flat_charcoal", Array(3).fill("flat_charcoal"), "cube_charcoal"]);
    const stove = page.locator(".vtc-stove");
    assert.equal(await button(page, "vt-coal-cube_charcoal").count(), 0);
    await button(page, "vt-coal-four").tap();
    assert.equal(await stove.locator("img.vtc-c-cold[src*='heat_cube_cold']").count(), 4);
    await button(page, "vt-coal-triangle").tap();
    assert.equal(await stove.locator("img.vtc-c-cold").count(), 3);
    await button(page, "vt-coal-four").tap();
    await button(page, "vt-coal-confirm").tap();
    assert.deepEqual(await page.evaluate(() => window.craftChoices), ["closed", "four", Array(4).fill("cube_charcoal")]);
  }, { ...options, reducedMotion: "no-preference" });

  // 店番は、縦画面の試作と同じ画面（2026-12-02 #4639・looks/vertical/floor.js）。画面は Shadow DOM の中（Playwright の locator はそのまま届く）
  const floorOpen = (page) => page.waitForSelector('[data-test="vt-floor"]');
  // 開店の帯（約1.5秒）が出ている間は、休止などを受けない
  const floorLive = (page) => page.waitForFunction(() => {
    const phone = document.querySelector('[data-test="vt-floor"]')?.shadowRoot?.querySelector(".phone");
    return phone?.dataset.flMode === "live" && phone.dataset.band !== "true";
  }, null, { timeout: 15000 });
  const floorAct = (page, act, i = null) => page.locator(`[data-test="vt-floor"] [data-act="${act}"]${i === null ? "" : `[data-i="${i}"]`}`).first().tap();
  for (const venue of ["tonari", "mukai", "dubai"]) await check(`floor-${venue}-settles-shift`, async page => {
    await start(page);
    await page.evaluate(async venue => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      window.shiftResult = runTonariFloor({ venue, seed: 4, chapter: 4 });
    }, venue);
    await floorOpen(page);
    assert.equal(await page.locator('[data-test="vt-floor"] .fl-table').count(), 5, "five tables");
    await floorAct(page, "fl-start");
    await floorLive(page);
    if (venue === "tonari") {
      // 横に持つと回転案内が出て店の時間が止まり、縦に戻すと同じ営業が続く
      await page.setViewportSize(wide);
      await page.waitForFunction(() => document.documentElement.dataset.rotateGuard === "true");
      await page.setViewportSize(tall);
      await page.waitForFunction(() => document.documentElement.dataset.rotateGuard !== "true");
      assert.equal(await page.locator('[data-test="vt-floor"]').count(), 1, "the shift survives the rotation");
    }
    await floorAct(page, "fl-pause");
    await floorAct(page, "fl-pause-pick", 2); // 早じまいにする
    await floorAct(page, "fl-pause-pick", 1); // 店を閉める
    await page.locator('[data-test="vt-floor"] [data-act="fl-result-next"]').waitFor({ timeout: 15000 });
    await floorAct(page, "fl-result-next");
    await floorAct(page, "fl-result-next");
    const result = await page.evaluate(async () => {
      const r = await window.shiftResult;
      const { state } = await import("./js/core/state.js");
      return { sales: r?.sales, rank: r?.rank, venue: r?.venue, rep: state.flags._floor_rep, host: !!document.querySelector('[data-test="vt-floor"]') };
    });
    assert.equal(result.venue, venue);
    assert.ok(Number.isInteger(result.sales) && typeof result.rank === "string", JSON.stringify(result));
    assert.equal(result.host, false, "the floor screen is removed after the shift");
  }, options);

  await check("floor-five-tables-and-the-lower-screen", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ seed: 7, chapter: 1, level: 2, dusk: true });
    });
    await floorOpen(page);
    await floorAct(page, "fl-start");
    await floorLive(page);
    // 最初の5人の到着を今にそろえ、5卓すべてに客を座らせる
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      Object.values(scene.s.guests).slice(0, 5).forEach((guest) => { guest.arrive = scene.s.t + 1; });
      scene.advance(3);
      // 動きを減らしても、空席の大きな番号から着席中の番号へ0.01秒で切り替わる。
      await Promise.all([...scene.el.querySelectorAll(".fl-no")].flatMap(el => el.getAnimations().map(a => a.finished)));
    });
    const cards = await page.locator('[data-test="vt-floor"] .fl-table').evaluateAll(nodes => nodes.map(node => {
      const box = node.querySelector(".fl-box").getBoundingClientRect();
      for (const selector of [".fl-who", ".fl-no"]) {
        const r = node.querySelector(selector).getBoundingClientRect();
        if (!r.width || !r.height || r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom)
          throw new Error(`${node.dataset.id}卓の${selector}が枠外: ${JSON.stringify({ box, r })}`);
      }
      return { id: node.dataset.id, phase: node.dataset.phase, box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom } };
    }));
    assert.equal(cards.filter(card => card.phase !== "empty").length, 5, JSON.stringify(cards));
    for (const [i, a] of cards.entries()) for (const b of cards.slice(i + 1)) {
      assert(a.box.right <= b.box.left || b.box.right <= a.box.left || a.box.bottom <= b.box.top || b.box.bottom <= a.box.top,
        `table cards overlap: ${JSON.stringify([a, b])}`);
    }
    // 卓を押すと、下画面がその卓の客に替わる
    for (const id of ["4", "2"]) {
      await page.locator(`[data-test="vt-floor"] .fl-table[data-id="${id}"]`).tap();
      await page.waitForFunction(id => {
        const root = document.querySelector('[data-test="vt-floor"]').shadowRoot;
        return root.querySelector('.fl-table[data-sel="true"]')?.dataset.id === id && root.querySelector(".fl-guest")?.textContent.includes(id);
      }, id);
    }
    await page.screenshot({ path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/floor-five-tables.png` });
  }, options);

  await check("floor-board-mix-slots-through-shuffle", async page => {
    await start(page, { chapter: 1 });
    const floor = button(page, "vt-floor");
    for (const nodes of [[], ["K27"], ["K27", "K28"]]) {
      await page.evaluate(async nodes => {
        const { state } = await import("./js/core/state.js");
        const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
        state.growth = { ...state.growth, nodes };
        window.floorAbort = new AbortController();
        void runTonariFloor({ seed: 7, chapter: 1, level: 2, signal: window.floorAbort.signal });
      }, nodes);
      await floorOpen(page);
      await page.evaluate(async () => {
        const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
        window.floorScene = verticalFloorTest.scene;
        window.floorScene.speed = 0;
      });
      await floorAct(page, "fl-start");
      await floorLive(page);
      await page.evaluate(() => window.floorScene.advance(window.floorScene.s.guests.g1.arrive));
      await floor.locator('.fl-next[data-act="fl-table"]').tap();
      const hand = async () => {
        const choices = floor.locator('.fl-opt[data-act="fl-pick"]:visible:enabled');
        const locked = floor.locator(".fl-opt-locked:visible");
        assert.equal(await floor.locator(".fl-rows > .fl-opt").count(), 6);
        assert.equal(await choices.count(), 4 + nodes.length);
        assert.equal(await locked.count(), 2 - nodes.length);
        for (let slot = 5 + nodes.length; slot <= 6; slot++) {
          const label = floor.getByRole("img", { name: new RegExp(`${slot}枠目.*未解放`) });
          assert.equal(await locked.and(label).count(), 1, `${slot}枠目は読み上げで未解放と分かる`);
        }
        assert.ok(await locked.evaluateAll(list => {
          const lock = document.createElement("template");
          lock.innerHTML = window.floorScene.kit.icon("lock");
          return list.every(el => {
            const icon = el.querySelector(":scope > svg:only-child");
            return !el.innerText.trim() && icon?.isEqualNode(lock.content.firstElementChild) &&
              icon.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
              el.tabIndex < 0 && !el.matches("[data-act], :enabled, :has([data-act], :enabled)");
          });
        }), "未解放の枠には鍵の印だけが見え、押せない");
        return choices.evaluateAll(cards => cards.map(card => {
          const name = card.querySelector(".fl-opt-text b").textContent;
          const box = card.getBoundingClientRect(), rate = card.querySelector(".fl-opt-rate").getBoundingClientRect();
          const inset = Math.min(rate.left - box.left, box.right - rate.right, rate.top - box.top, box.bottom - rate.bottom);
          if (!rate.width || !rate.height || inset < 5)
            throw new Error(`${name}の判定が枠に近すぎる: ${JSON.stringify({ box, rate, inset })}`);
          const [main, sub] = [...card.querySelectorAll(".fl-attr img")].map(el => el.getBoundingClientRect());
          if (sub && main.right > sub.left) throw new Error(`${name}の2つの属性の印が重なる`);
          for (const el of card.querySelectorAll(".fl-opt-text b, .fl-attr, .fl-attr img, .fl-opt-note")) {
            const r = el.getBoundingClientRect();
            if (rate.left < r.right && r.left < rate.right && rate.top < r.bottom && r.top < rate.bottom)
              throw new Error(`${name}の判定が名前か属性に重なる: ${JSON.stringify({ rate, r })}`);
          }
          return name;
        }));
      };
      const before = await hand();
      await floorAct(page, "fl-shuffle");
      await page.evaluate(() => {
        const scene = window.floorScene;
        scene.advance(scene.s.shuffleAt - scene.s.t);
      });
      assert.notDeepEqual(await hand(), before, "ミックスだけが入れ替わる");
      await page.evaluate(() => window.floorAbort.abort());
    }
  }, { ...options, viewport: { width: 320, height: 568 } });

  await check("floor-fever-effect-and-remaining-seconds", async page => {
    await start(page, { chapter: 1 });
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ seed: 7, chapter: 1, level: 2 });
    });
    await floorOpen(page);
    const floor = button(page, "vt-floor");
    const duration = await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const { floorFeverCost, floorFeverLength, FLOOR_TICK_MS } = await import("./js/daily/tonari-floor-model.js");
      const scene = window.floorScene = verticalFloorTest.scene;
      scene.speed = 0;
      scene.s.fever = floorFeverCost;
      return Math.ceil(floorFeverLength * FLOOR_TICK_MS / 1000);
    });
    await floorAct(page, "fl-start");
    await floorLive(page);
    await page.evaluate(() => window.floorScene.advance(window.floorScene.s.guests.g1.arrive));
    await floor.locator('.fl-next[data-act="fl-table"]').tap();
    await floor.locator('.fl-opt[data-rating="best"]').first().tap();
    await page.evaluate(() => {
      const scene = window.floorScene;
      scene.advance(scene.s.tables[scene.sel - 1].make.left);
    });
    await floorAct(page, "fl-fever");
    await floorLive(page);
    const effect = floor.locator(".fl-fever-fx"), status = floor.locator(".fl-fever-status");
    const checkFever = async seconds => {
      assert.equal(await floor.locator('.phone[data-fever="on"]').count(), seconds ? 1 : 0);
      assert.equal(await effect.isVisible(), seconds > 0, "フィーバー中だけ演出が見える");
      assert.equal(await status.isVisible(), seconds > 0, "フィーバー中だけ残り秒数が見える");
      if (seconds) assert.equal(Number((await status.innerText()).match(/(\d+)\s*秒/)?.[1]), seconds);
    };
    await checkFever(duration);
    const seat = floor.locator(".fl-guest");
    const face = await seat.locator(".fl-guest-face").boundingBox();
    for (const selector of [".fl-guest-no", ".fl-guest-mood"]) {
      const mark = await seat.locator(selector).boundingBox();
      assert.ok(mark && face && mark.x + mark.width <= face.x, `${selector}が顔に重ならない`);
    }
    await page.evaluate(() => window.floorScene.advance(window.floorScene.s.feverLeft - 1));
    await checkFever(1);
    await page.evaluate(() => window.floorScene.advance(1));
    await checkFever(0);
  }, { ...options, viewport: { width: 320, height: 568 }, reducedMotion: "no-preference" });

  await check("floor-guest-conversation-through-checkout", async page => {
    await start(page, { chapter: 1 });
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ seed: 7, chapter: 1, level: 2, kind: "usual" });
    });
    await floorOpen(page);
    const floor = button(page, "vt-floor");
    const next = floor.locator('.fl-next[data-act="fl-table"]');
    const quote = floor.locator(".fl-quote");
    const checkBand = async title => {
      const band = floor.locator('.fl-band[data-on="true"]');
      assert.ok((await band.textContent()).includes(title), title);
      assert.ok(await band.evaluate(el => el.getAnimations({ subtree: true }).length > 0), `${title}の演出`);
    };
    const lines = await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const { floorSmallTalk } = await import("./js/daily/floor-small-talk.js");
      const scene = window.floorScene = verticalFloorTest.scene;
      scene.speed = 0;
      scene.s.upcoming = ["g1"]; // この一人を見送ると、そのまま精算になる
      const guest = scene.s.guests.g1;
      return { order: guest.order.quote, welcome: floorSmallTalk(scene.s, guest, "welcome"),
        relax: floorSmallTalk(scene.s, guest, "relax"), bye: floorSmallTalk(scene.s, guest, "bye") };
    });
    await floorAct(page, "fl-start");
    await checkBand("営業開始！");
    await floorLive(page);
    assert.equal(await floor.locator(".fl-history, .fl-journal, [data-act=fl-history]").count(), 0);
    await page.evaluate(() => window.floorScene.advance(window.floorScene.s.guests.g1.arrive));
    assert.ok(lines.welcome && (await quote.textContent()).includes(lines.welcome));
    await next.tap();
    assert.ok((await quote.textContent()).includes(lines.order));
    await floor.locator('.fl-opt[data-rating="best"]').first().tap();
    const mood = await page.evaluate(() => {
      const scene = window.floorScene;
      const table = () => scene.s.tables[scene.sel - 1];
      scene.advance(table().make.left);
      return table().mood;
    });
    const recent = await floor.locator(".fl-recent").textContent();
    assert.ok(recent.includes(lines.welcome) && recent.includes(lines.order), "直近の声を店内で読める");
    await floor.locator(".fl-check-in").tap();
    assert.ok(lines.relax && (await quote.textContent()).includes(lines.relax));
    assert.equal(await floor.locator('[data-act="fl-check-in"]:enabled').count(), 0);
    const id = await page.evaluate(before => {
      const scene = window.floorScene, table = scene.s.tables[scene.sel - 1];
      if (table.mood <= before) throw new Error("声をかけると機嫌がよくなる");
      // 閉店11秒前に話しかけてもらい、残り1秒で会計する。
      scene.s.length = scene.s.t + 23;
      table.stayEnd = scene.s.length - 1;
      table.nextCall = scene.s.t + 1;
      table.wants = [{ type: "chatty", at: table.nextCall }];
      scene.advance(1);
      return table.id;
    }, mood);
    await next.tap();
    assert.deepEqual(await floor.locator(".fl-opt-text b").allTextContents(), ["温度", "お水", "吸い方", "会話"]);
    await floor.getByRole("button", { name: "会話する", exact: true }).tap();
    const reply = await page.evaluate(() => window.floorScene.s.log.find(e => e.type === "care")?.reply);
    await floorLive(page);
    assert.ok(reply && (await floor.locator(".fl-recent").textContent()).includes(reply), "会話の返事が残る");
    const countdown = floor.locator(".fl-countdown b");
    await page.evaluate(() => window.floorScene.advance(2));
    assert.ok(await countdown.isVisible());
    assert.equal(await countdown.textContent(), "10");
    const dial = floor.locator(".fl-countdown");
    assert.equal(await dial.getAttribute("data-last"), "false");
    assert.ok(await dial.evaluate(el => {
      const d = el.getBoundingClientRect();
      return [...el.closest(".phone").querySelectorAll(".fl-table, .fl-service")].every(node => {
        const box = node.getBoundingClientRect();
        return d.right <= box.left || d.left >= box.right || d.bottom <= box.top || d.top >= box.bottom;
      });
    }), "残り秒が卓や操作の列に重ならない");
    await page.evaluate(() => window.floorScene.advance(19));
    assert.equal(await countdown.textContent(), "1");
    assert.equal(await dial.getAttribute("data-last"), "true");
    await floor.locator(`.fl-table[data-id="${id}"][data-need="bill"]`).tap();
    await checkBand("営業終了！");
    await floor.locator('[data-act="fl-result-next"]').waitFor();
    assert.equal(await floor.locator(".fl-result").getAttribute("data-rank"), "S");
    assert.ok(lines.bye && (await floor.locator(".fl-farewell").textContent()).includes(lines.bye));
    assert.equal(await floor.locator('[data-act="fl-history"], [data-act="fl-read"]').count(), 0);
  }, { ...options, viewport: { width: 320, height: 568 }, reducedMotion: "no-preference" });

  await check("floor-guest-frames-follow-guest-type-and-acquaintance", async page => {
    await start(page, { chapter: 1 });
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      const { state } = await import("./js/core/state.js");
      state.met = { adam: true, tetsuko: true };
      state.story.tsumugi = 0;
      state.flags._floor_rep = { tonari: 10 };
      void runTonariFloor({ seed: 7, chapter: 1, level: 2, visitor: "adam" });
    });
    await floorOpen(page);
    // 開店前に来客を用意し、ブラウザの実時間に依存せず営業の刻みで着席させる。
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      const guests = scene.s.guests;
      if (guests.g3.charId !== "adam") throw new Error("アダムが来店する営業が必要");
      Object.assign(guests.g2, { art: "buzzcut_senpai", name: "坊主の先輩" });
      // 実際の来店抽選の都合に依存せず、面識前とカットインなしの表示も確かめる。
      Object.assign(guests.g4, { art: null, charId: "tsumugi", name: "つむぎ" });
      Object.assign(guests.g5, { art: null, charId: "tetsuko", name: "てつこ" });
      scene.speed = 0;
      scene.s.upcoming = Object.keys(guests);
      Object.values(guests).forEach((g, i) => { g.arrive = i < 5 ? 1 : 20; });
    });
    await floorAct(page, "fl-start");
    await floorLive(page);
    const cards = await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      scene.advance(1);
      return Object.fromEntries(scene.s.tables.map(({ id, guestId }) => [guestId, id]));
    });
    assert.deepEqual(Object.keys(cards).sort(), ["g1", "g2", "g3", "g4", "g5"]);
    const host = page.locator('[data-test="vt-floor"]');
    const cases = [
      ["g1", "normal", "rgb(255, 255, 255)"], // 通常モブ
      ["g2", "rare", "rgb(255, 216, 77)"], // 変わった客
      ["g3", "cutin", "rgb(255, 90, 99)"], // 面識あり・カットインあり
      ["g4", "normal", "rgb(255, 255, 255)"], // 面識前・カットインあり
      ["g5", "normal", "rgb(255, 255, 255)"], // 面識あり・カットインなし
    ];
    for (const [guest, frame, color] of cases) {
      const card = host.locator(`.fl-table[data-id="${cards[guest]}"]`);
      assert.equal(await card.getAttribute("data-guest-frame"), frame, guest);
      assert.ok((await card.locator(".fl-who").evaluate((node) => getComputedStyle(node).boxShadow)).startsWith(color), guest);
      await card.tap();
      assert.equal(await host.locator(".fl-guest").getAttribute("data-guest-frame"), frame, guest);
      assert.ok((await host.locator(".fl-guest-face").evaluate((node) => getComputedStyle(node).boxShadow)).startsWith(color), guest);
    }
    // つむぎは既存の面識判定で story の進行も見る。上・下とも赤に変わる。
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      state.story.tsumugi = 1;
    });
    // 最後に開いた注文パネルは別の卓。実際に卓を押して、つむぎの卓へ切り替える。
    const tsumugiCard = host.locator(`.fl-table[data-id="${cards.g4}"]`);
    await tsumugiCard.tap();
    assert.equal(await tsumugiCard.getAttribute("data-guest-frame"), "cutin");
    assert.equal(await host.locator(".fl-guest-no").textContent(), String(cards.g4));
    assert.equal(await host.locator(".fl-guest").getAttribute("data-guest-frame"), "cutin");
    // 動きを減らす設定でも CSS の共通ルールで 0.01 秒の遷移が残る。上下の実際の枠色が揃うまで、描画を待つ。
    const red = "rgb(255, 90, 99)";
    await page.waitForFunction(({ id, color }) => {
      const root = document.querySelector('[data-test="vt-floor"]')?.shadowRoot;
      const upper = root?.querySelector(`.fl-table[data-id="${id}"] .fl-who`);
      const lower = root?.querySelector(".fl-guest-face");
      return !!upper && !!lower && [upper, lower].every((face) => getComputedStyle(face).boxShadow.startsWith(color));
    }, { id: cards.g4, color: red }, { timeout: 1500 });
    for (const [area, face] of [["上の卓", tsumugiCard.locator(".fl-who")], ["下の客欄", host.locator(".fl-guest-face")]]) {
      const shadow = await face.evaluate((node) => getComputedStyle(node).boxShadow);
      assert.ok(shadow.startsWith(red), `${area}のつむぎは赤枠: ${shadow}`);
    }
  }, options);

  await check("floor-mix-card-attribute-icons", async page => {
    await start(page, { chapter: 1 });
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      void runTonariFloor({ seed: 7, chapter: 1, level: 2 });
    });
    await floorOpen(page);
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      scene.speed = 0;
      scene.s.hand.splice(0, 4, "mint", "peachmango", "watermelonmint", "chocomint");
    });
    await floorAct(page, "fl-start");
    await floorLive(page);
    const cards = await page.locator('[data-test="vt-floor"] .fl-opt[data-act="fl-pick"]').evaluateAll((nodes) => nodes.slice(0, 4).map((card) => ({
      name: card.querySelector(".fl-opt-text b").textContent,
      icons: [...card.querySelectorAll(".fl-attr img")].map((img) => new URL(img.src).pathname.split("/").at(-1)),
      label: card.querySelector(".fl-attr").getAttribute("aria-label"),
    })));
    assert.deepEqual(cards, [
      { name: "ミント単", icons: ["attr-fresh.webp"], label: "刺激系がメイン" },
      { name: "ピーチマンゴー", icons: ["attr-fruit.webp"], label: "フルーティがメイン" },
      { name: "スイカミント", icons: ["attr-fruit.webp", "attr-fresh-sub.webp"], label: "フルーティがメイン、刺激系がサブ" },
      { name: "チョコミント", icons: ["attr-sweet.webp", "attr-fresh-sub.webp"], label: "スイートがメイン、刺激系がサブ" },
    ]);
  }, options);

  // 本編の人物は推しフレーバーを名指ししない。推しの入った一台をたまたま出せたら、店の評判に＋3（◎＋2に足す）と知らせが出る（#5048）
  await check("floor-favorite-flavor-adds-reputation", async page => {
    await start(page, { chapter: 1 });
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      const { state } = await import("./js/core/state.js");
      state.met = { adam: true };
      state.flags._floor_rep = { tonari: 10 };
      void runTonariFloor({ seed: 7, chapter: 1, level: 2, visitor: "adam" });
    });
    await floorOpen(page);
    // アダムだけを先に座らせる（ほかの客は後で来る）
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      if (scene.s.guests.g3.charId !== "adam") throw new Error("アダムが来店する営業が必要");
      scene.speed = 0;
      Object.values(scene.s.guests).forEach((g) => { g.arrive = g.id === "g3" ? 1 : 100; });
      scene.s.upcoming = ["g3", ...Object.keys(scene.s.guests).filter((id) => id !== "g3")];
    });
    await floorAct(page, "fl-start");
    await floorLive(page);
    const got = await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = verticalFloorTest.scene;
      scene.advance(1);
      const tableId = scene.s.tables.find((t) => t.guestId === "g3").id;
      const quote = scene.s.guests.g3.order.quote;
      scene.select(tableId);
      scene.doShuffle();
      scene.advance(scene.s.shuffleAt - scene.s.t);
      const hand = [...scene.s.hand];
      const before = scene.repGain;
      scene.s.hand[0] = "applemint"; // ダブルアップル入り・刺激系がメイン（アダムの気分に◎）
      scene.perform({ type: "order", tableId, mix: "applemint" });
      const root = document.querySelector('[data-test="vt-floor"]').shadowRoot;
      return { quote, hand, gain: scene.repGain - before, logs: [...scene.logs], notice: root.querySelector(".fl-notice").textContent };
    });
    assert.doesNotMatch(got.quote, /ダブルアップル|林檎/, "注文ではフレーバーを名指ししない");
    assert.equal(new Set(got.hand).size, got.hand.length, "アダムの注文でも通常どおり別々の一台が並ぶ");
    assert.equal(got.gain, 5, "◎＋2に、推しの一台の＋3");
    assert.ok(got.logs.some((l) => l.includes("アダムの推しの一台！")), JSON.stringify(got.logs));
    assert.match(got.notice, /推しの一台！.*評判 ＋3/);
  }, options);

  await check("floor-howto-and-tutorial-return-to-the-game", async page => {
    await start(page);
    // 開店前の札の「遊び方」は、本編にチュートリアルを開かせる（同じ一日をやり直す）
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      window.howto = runTonariFloor({ seed: 3, chapter: 1, level: 1, dusk: true, offerTutorial: true });
    });
    await floorOpen(page);
    await floorAct(page, "fl-howto");
    assert.deepEqual(await page.evaluate(() => window.howto), { again: "tutorial" });
    // チュートリアルは、飛ばすと { tutorial: true, skipped: true } で閉じる
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      window.lesson = runTonariFloor({ tutorial: true, chapter: 1 });
    });
    await floorOpen(page);
    await floorAct(page, "fl-start");
    await page.locator('[data-test="vt-floor"] [data-act="fl-pause"]').first().tap();
    await floorAct(page, "fl-pause-pick", 1); // 説明を飛ばす
    assert.deepEqual(await page.evaluate(() => window.lesson), { tutorial: true, skipped: true });
    assert.equal(await page.locator('[data-test="vt-floor"]').count(), 0);
  }, options);

  await check("floor-venue-tutorial-spotlights-and-replay", async page => {
    await start(page, { chapter: 4, slot: 0, money: 5000, stamina: 100 });
    await page.evaluate(async () => {
      const { runVenueFloorShift } = await import("./js/daily/floor-shift.js");
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      window.floorScene = () => verticalFloorTest.scene;
      window.floorAbort = new AbortController();
      window.venueShift = runVenueFloorShift({ venue: "dubai", signal: window.floorAbort.signal });
    });
    const floor = page.locator('[data-test="vt-floor"]');
    const coach = floor.locator(".fl-coach");
    const next = () => floor.locator('.fl-acts [data-act="fl-coach"]').tap();
    const table = (id) => floor.locator(`.fl-table[data-id="${id}"]`);
    const step = (id) => page.waitForFunction(id => window.floorScene()?.coach?.step.id === id, id);
    const advance = () => page.evaluate(() => window.floorScene().advance(50));
    const assertSpot = (selector) => page.waitForFunction(selector => {
      const scene = window.floorScene();
      const rect = scene?.el.querySelector(".fl-spotlight rect").getBoundingClientRect();
      const node = scene?.el.querySelector(selector)?.getBoundingClientRect();
      return rect && node && rect.width > 0 && rect.left <= node.left && rect.top <= node.top && rect.right >= node.right - 1 && rect.bottom >= node.bottom - 1;
    }, selector);
    await floorOpen(page);
    await floorAct(page, "fl-start");
    assert.equal(await coach.getAttribute("data-speaker"), "cafe_staff");
    assert.match(await coach.textContent(), /店員.*段取り/s);
    await next();
    await advance();
    await step("wish");
    await assertSpot('.fl-table[data-id="1"]');
    await next();
    await table(2).tap(); // 光っていない卓では進まない
    await step("open");
    await table(1).tap();
    const choiceSelector = '.fl-opt[data-coach="true"]';
    const choice = () => floor.locator(choiceSelector).first();
    await assertSpot(choiceSelector);
    await choice().tap();
    await advance();
    await step("shuffle");
    await next();
    await assertSpot(".fl-chip-shuffle");
    await floorAct(page, "fl-shuffle");
    await advance();
    await step("quick");
    await choice().tap();
    await advance();
    await step("care");
    await table(1).tap();
    await assertSpot(choiceSelector);
    await choice().tap();
    await step("tend");
    await floor.locator('.phone[data-fl-mode="live"]').waitFor();
    await table(2).tap();
    await step("bill");
    await table(1).tap();
    await step("fever");
    await next();
    await floorAct(page, "fl-fever");
    await floorLive(page);
    await next();
    await advance();
    await step("done");
    await next();

    // 練習の会計では歩合や評判は入らず、同じシフトの開店前に進む
    await floor.locator(".fl-forecast-today").waitFor();
    assert.equal(await page.evaluate(async () => (await import("./js/core/state.js")).state.money), 5000);
    await floorAct(page, "fl-howto");
    await floor.locator(".fl-forecast").filter({ hasText: "店員と、一通りやってみる" }).waitFor();
    await page.evaluate(() => window.floorAbort.abort());
    const outcome = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return { result: await window.venueShift, stamina: state.stamina, progress: state.flags._dubai_floor ?? null };
    });
    assert.deepEqual(outcome, { result: null, stamina: 100, progress: null });
  }, options);

  await check("axe-aim-and-release", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js");
      void runAxeThrow({ autoAdvance: false });
    });
    await native(page, "axe");
    const phase = value => page.waitForFunction(v => document.querySelector(".axe-game")?.dataset.phase === v, value);
    await phase("choice");
    const cameras = await page.locator(".axe-target-art, .axe-target, .axe-hand-front").evaluateAll(nodes =>
      nodes.map(svg => {
        const { a, b, c, d, e, f } = svg.getScreenCTM();
        return [a, b, c, d, e, f];
      }));
    assert.equal(cameras.length, 3);
    for (const camera of cameras.slice(1)) assert.deepEqual(camera, cameras[0]);
    const action = button(page, "axe-action");
    const call = button(page, "axe-call-picker");
    const board = await page.locator(".axe-board-pane").boundingBox();
    const primary = await action.boundingBox();
    const kill = await call.boundingBox();
    assert(primary.height >= 44 && kill.height >= 44 && kill.y >= board.y + board.height, "the main controls are below the board with touch-size targets");
    await call.tap();
    assert(await call.getAttribute("data-target"));
    await button(page, "axe-call-cancel").tap();
    for (const aiming of ["horizontal", "vertical"]) {
      await action.tap();
      await phase(aiming);
      assert(Math.abs((await action.boundingBox()).y - primary.y) < 2, "the aim button stays where the player started");
    }
    await action.tap();
    await phase("power");
    const guide = await button(page, "axe-pull-handle").boundingBox();
    const grip = await button(page, "axe-flick-puck").boundingBox();
    const powerCall = await call.boundingBox();
    assert(guide.width > page.viewportSize().width * .85, "the flick area reaches both thumbs");
    assert(grip.y >= guide.y && grip.y + grip.height <= guide.y + guide.height, "the ○ stays inside the guide");
    assert(powerCall.y >= board.y + board.height && powerCall.y + powerCall.height <= guide.y, "the kill-shot button remains below the board and above the flick area");
    // #4867「下半分が寂しい」: 操作の列のすぐ下から画面の下までを、○をスワイプする台にする
    assert(guide.y - (powerCall.y + powerCall.height) < 24 && guide.y + guide.height > page.viewportSize().height * .94, "the swipe area fills the lower screen");
    await puckHoldsTheAxe(page, guide);
    await flickFromHandle(page, { touch: true, x: guide.x + guide.width / 4, y: guide.y + guide.height * .8 });
    await phase("result");
  }, { ...options, viewport: { width: 360, height: 640 } });

  // #4867（オーナー「PC（マウス）だとフリックの勢いが付かない。飛ばないことがある」）: PC の縦画面で、マウスで○を上へスワイプする。
  // マウスは振ってから止まり、少し遅れてボタンを離す（その間は動きの入力が来ない）。止まっても、振った速さで投げる。
  await check("axe-pc-mouse-swipe-keeps-its-speed", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js");
      void runAxeThrow({ autoAdvance: false });
    });
    await native(page, "axe");
    const game = page.locator('[data-test="axe-game"]');
    const phase = value => page.waitForFunction(v => document.querySelector(".axe-game")?.dataset.phase === v, value);
    await phase("choice");
    await stanceAt(page);
    await phase("power");
    const guide = await button(page, "axe-pull-handle").boundingBox(), stage = await game.boundingBox();
    await puckHoldsTheAxe(page, guide);
    const puck = button(page, "axe-flick-puck"), rest = await puck.boundingBox();
    const x = rest.x + rest.width / 2, y = rest.y + rest.height / 2;
    // ○はマウスについて同じだけ上がり、取り消すと元へ戻る
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x, y - 40, { steps: 4 });
    const held = await puck.boundingBox();
    assert(Math.abs(rest.y - held.y - 40) < 3, `the ○ follows the mouse: ${rest.y - held.y}px`);
    await page.keyboard.press("Escape"); await page.mouse.up();
    await page.waitForFunction(top => Math.abs(document.querySelector('[data-test="axe-flick-puck"]').getBoundingClientRect().top - top) < 1, rest.y);
    assert.equal(await game.getAttribute("data-phase"), "power");
    // 振って 250ms 止まってから離す
    await flick(page, { x, y, height: stage.height, hold: 250 });
    await phase("result");
    assert.equal(await game.locator(".axe-impacts > g").count(), 1, "a mouse swipe still sticks after waiting before release");
  }, { viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });

  await check("desert-help-rotate-and-return", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runDesertRide } = await import("./js/minigames/desert-ride.js");
      window.ride = runDesertRide();
    });
    await native(page, "desert");
    await button(page, "desert-help").tap();
    await rotate(page, "desert");
    await button(page, "desert-help-close").tap();
    await button(page, "desert-practice").tap();
    const guide = button(page, "activity-tutorial").filter({ hasText: "ヌール" });
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-speaker"), "noor");
    assert.equal(await page.evaluate(() => window.__desertRide.game.t), 0);
    const count = Number(await guide.getAttribute("data-count"));
    for (let i = 1; i < count; i++) {
      await button(page, "activity-tutorial-next").tap();
      if (i === 2) assert.equal(await button(page, "desert-jump").getAttribute("data-land"), "now");
    }
    await button(page, "activity-tutorial-go").tap();
    await page.waitForFunction(() => window.__desertRide.game.t > 0);
    await button(page, "desert-quit").tap();
    await button(page, "desert-quit-confirm").tap();
    await button(page, "desert-leave").tap();
    assert.ok(await page.evaluate(() => window.ride));
  }, options);

  await check("camel-starts-its-live-race", async page => {
    await start(page);
    await page.evaluate(async () => { void (await import("./js/minigames/camel-race.js")).runCamelRace(); });
    await native(page, "camel");
    const guide = button(page, "activity-tutorial").filter({ hasText: "ファーリス" });
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-speaker"), "faris");
    const spot = await button(page, "activity-tutorial-hole").boundingBox();
    const voice = await button(page, "camel-voice").boundingBox();
    assert(spot.height >= voice.height && spot.y <= voice.y && spot.y + spot.height >= voice.y + voice.height);
    assert.equal(await page.evaluate(() => window.__camelRace.fx.phase), "tutorial");
    await button(page, "activity-tutorial-skip").tap();
    await page.waitForFunction(() => ["countdown", "racing", "race"].includes(document.querySelector(".camel-game")?.dataset.phase));
  }, options);

  await check("dj-rotates-the-running-set", async page => {
    await start(page);
    await page.evaluate(async () => {
      window.djDone = (await import("./js/minigames/dj.js")).runDjSet({ host: document.getElementById("stage") });
    });
    await native(page, "dj");
    const frame = page.frameLocator(".dj-frame");
    const expectPortrait = async () => {
      const bounds = await frame.locator('html[data-layout="portrait"] #dj-stage').boundingBox();
      const { width, height } = page.viewportSize();
      assert(bounds.height > bounds.width && bounds.x >= -1 && bounds.y >= -1 &&
        bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= height + 1, JSON.stringify(bounds));
    };
    const guide = frame.locator('[data-test="activity-tutorial"][data-activity="dj"]');
    const skip = guide.locator('[data-test="activity-tutorial-skip"]');
    const playing = frame.locator('#deck-a[data-playing="true"]');
    await guide.waitFor();
    await expectPortrait();
    assert.equal(await guide.getAttribute("data-speaker"), "yoru");
    await skip.tap();
    await frame.locator("#play-a").tap();
    await playing.waitFor({ timeout: 30000 });
    // 縦持ちを促す画面の裏でセットが進まない。戻したら同じ位置から ▶ で再開できる。
    const snapshot = () => frame.locator("#dj-stage").evaluate(async () => (await import("./app.mjs")).snapshot());
    let paused;
    await page.setViewportSize(wide);
    try {
      await page.locator("#rotate-hint").waitFor();
      await frame.locator('#deck-a[data-playing="false"]').waitFor({ state: "attached" });
      paused = await snapshot();
      assert.equal(paused.running, false);
    } finally {
      await page.setViewportSize(tall);
    }
    await native(page, "dj");
    await expectPortrait();
    assert.deepEqual((await snapshot()).beats, paused.beats);
    await frame.locator("#play-a").tap();
    await playing.waitFor();
    assert((await snapshot()).beats[0] >= paused.beats[0]);
    await frame.locator("#help").tap();
    await guide.waitFor();
    await playing.waitFor({ state: "hidden" });
    const next = guide.locator('[data-test="activity-tutorial-next"]');
    await next.tap();
    await rotate(page, "dj");
    await guide.waitFor();
    await expectPortrait();
    assert.equal(await guide.getAttribute("data-index"), "2");
    await skip.tap();
    await playing.waitFor();
    assert.equal(await page.locator(".dj-frame").count(), 1);
    await page.setViewportSize({ width: 320, height: 568 });
    await expectPortrait();
    await frame.locator("#exit").tap();
    await page.locator(".dj-frame").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.djDone), { results: [] });
  }, options);

  await check("trpg-turn-the-page", async page => {
    await start(page);
    await page.evaluate(async () => {
      (await import("./js/scenes/trpg-room.js")).openTrpgRoom(() => {});
    });
    await native(page, "trpg");
    const tab = button(page, "trpg-tab-ordinary-cup");
    await tab.tap();
    await page.waitForFunction(() => document.querySelector('[data-test="trpg-tab-ordinary-cup"]')?.getAttribute("aria-current") === "true");
    await rotate(page, "trpg");
    assert.equal(await tab.getAttribute("aria-current"), "true");
  }, options);

  await check("tetsuko-stock-between-daily-visits", async page => {
    await start(page, { chapter: 3, day: 34, money: 1000, met: { minto: true } });
    const tap = id => button(page, "tetsuko-" + id).tap();
    const visit = async days => {
      await page.evaluate(async days => {
        const { state } = await import("./js/core/state.js");
        const t = await import("./js/minigames/tetsuko-time.js");
        state.day += days;
        window.catVisit = t.openTetsukoTime({ value: state, visitKey: t.tetsukoVisitKey(state) });
      }, days);
      await native(page, "tetsuko");
    };
    const leave = async () => {
      await tap("time-back");
      await tap("quit-confirm");
      return page.evaluate(async () => {
        const { state } = await import("./js/core/state.js");
        const { settleTetsukoTime } = await import("./js/minigames/tetsuko-time.js");
        const result = await window.catVisit;
        const settlement = settleTetsukoTime(state, result);
        const duplicate = settleTetsukoTime(state, result);
        const { servings, visits } = state.flags._tetsuko_time.visitors;
        return { money: state.money, slot: state.slot, day: state.day, servings, visits, settlement, duplicate };
      });
    };
    await visit(0);
    await button(page, "activity-tutorial-skip").tap();
    await tap("pantry-open");
    assert(await button(page, "tetsuko-food-tuna").isDisabled());
    await tap("food-fish");
    await tap("pantry-close");
    await tap("pantry-open");
    assert(await button(page, "tetsuko-leave-food").isChecked());
    await tap("food-bonito");
    await tap("pantry-confirm");
    assert.match(await button(page, "tetsuko-pantry-open").innerText(), /あと4食/);
    await tap("pantry-open");
    assert.match(await button(page, "tetsuko-pantry-stock").innerText(), /あと4回分/);
    await tap("pantry-close");
    const first = await leave();
    assert.equal(first.money, 200);
    assert.equal(first.servings, 4);
    assert.equal(first.day, 34);
    assert.equal(first.slot, 1);
    assert.deepEqual(first.settlement, { committed: false, memoriesSaved: true });
    assert.deepEqual(first.duplicate, { committed: false });
    // 日常を何日進めても、次にのぞく時の一食だけ。知っているみんとに似た子と会える。
    await visit(6);
    const guest = button(page, "tetsuko-guest-mint");
    await guest.waitFor();
    assert.equal(await guest.getAttribute("data-meal"), "true");
    assert.match(await guest.innerText(), /ハッカ/);
    await guest.tap();
    await page.locator('.tt-visitor[data-meal="true"][data-trick]').waitFor();
    const second = await leave();
    assert.equal(second.visits.mint, 1);
    assert.equal(second.servings, 3);
    assert.equal(second.money, 200);
    assert.equal(second.day, 40);
    assert.equal(second.slot, 1);
    assert.deepEqual(second.duplicate, { committed: false });
  }, { ...options, viewport: { width: 320, height: 568 } });

  await check("tetsuko-ch5-mukai-keeps-ch3-stock", async page => {
    await start(page, { chapter: 5, day: 80, money: 2000, met: { minto: true, mashiro: true } });
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      localStorage.setItem("suien_activity_tutorial_tetsuko_time", "1");
      Object.assign(state.flags, {
        _ch2_region: "tokyo", _ch3_outings: { tetsuko: 5 }, _tetsuko_name_known: true,
        _tetsuko_time: { playedDay: 38, visitors: { visits: { calico: 1 }, foodDay: 39, servings: 3, meal: "bonito" } },
      });
      const { performTokyoSpot, tokyoSpotsNow } = await import("./js/chapters/ch5-tokyo.js");
      window.mukaiTrip = performTokyoSpot(tokyoSpotsNow().find(spot => spot.id === "ch5_tokyo_mukai"));
    });
    const choice = button(page, "vt-tokyo-mukai-tetsuko");
    await choice.tap();
    await native(page, "tetsuko");
    await button(page, "tetsuko-guest-mint").tap();
    await button(page, "tetsuko-time-back").tap();
    await button(page, "tetsuko-quit-confirm").tap();
    const after = await page.evaluate(async () => {
      const result = await window.mukaiTrip;
      const { state } = await import("./js/core/state.js");
      const visitors = state.flags._tetsuko_time.visitors;
      return { result, money: state.money, slot: state.slot, servings: visitors.servings, visits: visitors.visits.mint };
    });
    assert.deepEqual(after, { result: { used: false, exerted: false }, money: 2000, slot: 1, servings: 2, visits: 1 });
  }, options);

  await check("tetsuko-open-and-close-notebook", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { BOND_GIFTS, JOY_MAX } = await import("./js/minigames/tetsuko-model.js");
      Object.assign(state, { chapter: 3, day: 33 });
      state.flags._tetsuko_time = { affection: JOY_MAX, gifts: BOND_GIFTS.map(gift => gift.id), peaks: 13 };
      void (await import("./js/minigames/tetsuko-time.js")).openTetsukoTime({ value: state, visitKey: "visit" });
    });
    await native(page, "tetsuko");
    await page.setViewportSize({ width: 390, height: 664 });
    // 初回は ましろ の説明が先に出る（他のミニゲームの検査と同じく、読み飛ばしてから操作する）。
    const guide = button(page, "activity-tutorial").filter({ hasText: "ましろ" });
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-speaker"), "mashiro");
    await button(page, "activity-tutorial-skip").tap();
    await guide.waitFor({ state: "hidden" });
    await button(page, "tetsuko-help").tap();
    const closeHelp = button(page, "tetsuko-panel-close").filter({ visible: true });
    const help = await page.locator(".tt-help-groups").boundingBox();
    const close = await closeHelp.boundingBox();
    assert(help.y + help.height <= close.y + 1 && close.y + close.height <= 664, "the help text and close button have separate space");
    await closeHelp.tap();
    await button(page, "tetsuko-book").tap();
    const book = button(page, "tetsuko-book-panel");
    assert.match(await book.locator(".tt-book-spread").evaluate(spread => getComputedStyle(spread).backgroundImage), /linear-gradient/,
      "the paper stays opaque while the notebook image loads");
    const photo = await book.locator(".tt-polaroid").boundingBox();
    const hint = await book.locator(".tt-detail-memo").boundingBox();
    const seek = await button(page, "tetsuko-seek").boundingBox();
    assert(photo.x + photo.width <= seek.x && hint.y + hint.height <= seek.y, "the search button is below the hint and clear of the photo");
    const cards = await book.locator(".tt-card").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
    assert.equal(cards.length, 12);
    assert(cards.every(height => height >= 43.5), "all three rows have roughly 44 px tap targets on a short phone");
    await rotate(page, "tetsuko");
    await button(page, "tetsuko-panel-close").tap();

    await page.setViewportSize({ width: 320, height: 568 });
    await button(page, "tetsuko-book").tap();
    const compactTargets = await book.locator(".tt-card").evaluateAll(nodes => nodes.map(node => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return width >= 43.5 && height >= 43.5 && node.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    }));
    assert.equal(compactTargets.length, 12);
    assert(compactTargets.every(Boolean), "all twelve cards remain tappable on the smallest portrait screen");
    const lastCard = book.locator(".tt-card").last();
    await lastCard.tap();
    assert.equal(await lastCard.getAttribute("aria-pressed"), "true");
    await button(page, "tetsuko-book-bond").tap();
    const gifts = button(page, "tetsuko-book-gift-detail").locator('[data-got="true"]');
    assert.equal(await gifts.count(), 3);
    assert(await gifts.last().evaluate(gift => gift.getBoundingClientRect().bottom <= gift.closest(".tt-page").getBoundingClientRect().bottom + 1),
      "the lower page fits all the earned gifts");
    await button(page, "tetsuko-panel-close").tap();

    await button(page, "tetsuko-time-back").tap();
    await button(page, "tetsuko-quit-confirm").tap();
    await page.locator(".tetsuko-time").waitFor({ state: "detached" });
  }, options);
}, { entry: new URL("?look=vertical", baseURL).href, floorGame: true });
