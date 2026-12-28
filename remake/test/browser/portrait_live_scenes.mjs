// 縦試作の入口を経由せず、本編の操作・回転・終了コールバックを確かめる。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";
import { assertAxeStuck, flick, flickFromHandle, stanceAt } from "./axe_flick_input.mjs";
import { turnToTrpgBook, waitForTrpgShelf } from "./trpg_start.mjs";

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
  const hint = page.locator('html[data-rotate-guard="true"] #rotate-hint');
  await hint.waitFor();
  assert.equal(await page.locator("#stage").getAttribute("data-portrait-scene"), name);
  assert(await hint.evaluate(node => node.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))));
  await page.setViewportSize(tall);
  await native(page, name);
  // 案内は CSS ですぐ消え、停止の印は次の描画で消える。描画が重い場面では、その間に見てしまうので待つ。
  await page.locator('html[data-rotate-guard="true"]').waitFor({ state: "detached" });
}

// AXE RUSH では斧の○を上へ弾く。○の左右も含めた画面下の全体がスワイプの開始領域。
async function swipeButton(page) {
  const handle = button(page, "axe-pull-handle");
  const guide = await handle.boundingBox();
  const mark = await handle.locator("svg").boundingBox();
  const stage = await button(page, "axe-game").boundingBox();
  assert(guide.width > stage.width * .85 && guide.height >= 44, "the swipe area reaches both thumbs");
  assert(Math.abs(guide.x + guide.width / 2 - (stage.x + stage.width / 2)) < 2, "the swipe area is centered");
  assert(guide.y + guide.height > stage.y + stage.height * .94 && guide.y + guide.height <= stage.y + stage.height + 1);
  assert(mark?.width > 0 && mark.height > 0 && mark.y >= guide.y && mark.y + mark.height <= guide.y + guide.height
    && mark.x >= guide.x && mark.x + mark.width <= guide.x + guide.width, "the axe mark to flick fits inside the swipe area");
  assert.match(await handle.innerText(), /上/);
  assert.equal(await page.locator(".axe-rush .swipe-cue").innerText(), "照準固定");
  return guide;
}

await sourceStageSuite("portrait_live_scenes", async check => {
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
    // 現行の雑念よけは左右に1.2uずつ取り、盤の上に心境・残り時間・被弾を並べる。
    const frame = await page.locator(".vtc-dodge-arena").boundingBox();
    const margin = tall.width * 1.2 / 39;
    assert(Math.abs(frame.x - margin) < 1 && Math.abs(frame.width - (tall.width - 2 * margin)) < 1, JSON.stringify(frame));
    assert(arena.width >= frame.width * .98 && arena.height > arena.width * .8);
    assert(await button(page, "vt-craft-thermo").isHidden());
    const status = await page.locator(".vtc-dodge-status").boundingBox();
    assert(status && status.y >= 0 && status.y + status.height <= arena.y + 1, JSON.stringify({ status, arena }));
    assert(stick.y >= arena.y + arena.height && stick.width > tall.width * .45);
    const warmup = button(page, "steam-warmup-start");
    await warmup.waitFor();
    await page.setViewportSize(wide);
    await page.waitForFunction(() => document.documentElement.dataset.rotateGuard === "true");
    assert(await page.locator("#rotate-hint .portrait-required").isVisible());
    assert.equal(await page.locator("#screen .steam-play").count(), 0);
    await page.setViewportSize(tall);
    await field.waitFor();
    await warmup.tap();
    await button(page, "steam-clock").waitFor();
    const clock = await button(page, "steam-clock").boundingBox();
    assert(Math.abs((clock.x + clock.width / 2) - (arena.x + arena.width / 2)) < 4);
    assert(clock.y >= status.y - 1 && clock.y + clock.height <= status.y + status.height + 1, JSON.stringify({ clock, status }));
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    await button(page, "dodge-refresh").tap();
    assert.equal(await button(page, "dodge-refresh").getAttribute("data-remaining"), "0");
    const charging = button(page, "dodge-refresh").locator(".vtc-dodge-icon");
    assert(await charging.locator(".recharge-ring").isVisible());
    assert.match(await charging.locator(".action-recharge").textContent(), /^\d\.\d秒$/);
    assert(await charging.locator("svg").isHidden(), "秒数と絵を重ねない");
    const result = button(page, "vt-craft-result-next");
    await result.waitFor({ timeout: 30000 });
    // 結果の言葉は星盤の真ん中に出し、いちばん長い「雑念まみれ」でも輪の外へ出さない（#5948）。
    for (const word of await page.locator(".vtc-dodge-outcome").evaluate(node => {
      const ring = document.querySelector(".vtc-dodge-dial svg").getBoundingClientRect(), shown = node.textContent;
      const range = document.createRange();
      const measured = [shown, "雑念まみれ"].map(text => {
        node.textContent = text; range.selectNodeContents(node);
        const r = range.getBoundingClientRect();
        return { text, dx: r.x + r.width / 2 - ring.x - ring.width / 2, dy: r.y + r.height / 2 - ring.y - ring.height / 2, width: r.width, ring: ring.width };
      });
      node.textContent = shown;
      return measured;
    })) assert(Math.abs(word.dx) < 4 && Math.abs(word.dy) < 4 && word.width < word.ring * .8, JSON.stringify(word));
    assert(await page.locator(".dodge-heart").isHidden(), "結果の言葉に心の印を重ねない");
    await result.tap();
    assert.equal(await page.evaluate(async () => (await window.dodgeDone).refreshesUsed), 1);
  }, { ...options, pageReadySelector: '[data-test="vt-title-new"]', pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href });

  await check("short-screen-learned-dodge-actions", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const { newSession, openBench } = await import("./js/craft/session.js");
      const { runSteamDodge } = await import("./js/craft/steam.js");
      // アタックボタンを使っていた旧授業の操作を検査する。
      (await import("./js/core/growth-mode.js")).growthRules.mode = "board";
      state.flags._sumi_attack_learned = true;
      state.stats.guts = 90;
      const cs = newSession("practice");
      openBench(cs, {});
      void runSteamDodge(cs);
    });
    const attack = button(page, "dodge-slash");
    await attack.waitFor();
    assert(await attack.locator(".slash-count").isHidden(), "コンボがない時は×0を出さない");
    await attack.tap();
    assert.equal(await attack.getAttribute("data-uses"), "1");
    await button(page, "dodge-precision").tap();
    assert.equal(await button(page, "dodge-precision").getAttribute("aria-pressed"), "true");
    assert(await button(page, "dodge-precision").locator(".precision-state").isVisible());
    const refresh = button(page, "dodge-refresh");
    await refresh.tap();
    assert.equal(await refresh.getAttribute("data-remaining"), "2");
    assert.equal(await refresh.locator(".refresh-copy").textContent(), "リフレッシュ");
    assert.match(await refresh.getAttribute("aria-label"), /残り2回/);
    for (const action of [attack, button(page, "dodge-precision"), refresh]) {
      const box = await action.boundingBox(), label = await action.locator(".refresh-copy").boundingBox();
      // 丸いボタンなので、字のある高さでの円の幅と比べる。
      const reach = Math.max(...[label.y + label.height * .15, label.y + label.height * .85].map(y => Math.abs(y - box.y - box.height / 2)));
      const half = Math.sqrt((box.width / 2) ** 2 - reach ** 2), middle = box.x + box.width / 2;
      assert(label.x >= middle - half && label.x + label.width <= middle + half, `短い画面でもボタン名が丸の内側に収まる ${JSON.stringify({ box, label })}`);
    }
    assert(await attack.isVisible());
  }, { ...options, pageReadySelector: '[data-test="vt-title-new"]', pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href, viewport: { width: 320, height: 568 } });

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
    const cube = button(page, "sheet-opt-cube_charcoal");
    await cube.tap();
    assert.equal(await cube.getAttribute("aria-pressed"), "true");
    await button(page, "vt-loadout-ok").tap();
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
    // キューブ炭は、浅いHMDには3個でいっぱい。口の広いリッドなら4個を選べる
    assert(await button(page, "vt-coal-four").isDisabled());
    await button(page, "vt-coal-confirm").tap();
    assert.deepEqual(await page.evaluate(() => window.craftChoices), ["closed", "triangle", Array(3).fill("cube_charcoal")]);
    await page.evaluate(async () => {
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { stepPlace } = await import("./js/craft/steps.js");
      const cs = newSession("practice");
      Object.assign(cs.equip, { bowl: "hagal_80beat", hms: "tanukish_lid" });
      openBench(cs, {});
      window.craftChoices = stepPlace(cs).then(() => [cs.place, cs.coalTypes]);
    });
    await button(page, "vt-coal-four").tap();
    assert.equal(await page.locator("#screen .bench-panel > *").count(), 0, "no hidden stove or option grid");
    assert.equal(await stove.locator("img.vtc-c-cold[src*='heat_cube_cold']").count(), 4);
    await button(page, "vt-coal-triangle").tap();
    assert.equal(await stove.locator("img.vtc-c-cold").count(), 3);
    await button(page, "vt-coal-four").tap();
    await button(page, "vt-coal-confirm").tap();
    assert.deepEqual(await page.evaluate(() => window.craftChoices), ["four", Array(4).fill("cube_charcoal")]);
  }, { ...options, reducedMotion: "no-preference",
    pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href, pageReadySelector: '[data-test="vt-title-new"]' });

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

  // 精算2枚め（営業記録）の日当は、入金と同じ確定済みの手当を含めて出す（#5647）
  await check("floor-result-shows-allowances-in-pay", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      window.shiftResult = runTonariFloor({ venue: "tonari", seed: 4, chapter: 4, getAllowances: () => 6000 });
    });
    await floorOpen(page);
    await floorAct(page, "fl-start");
    await floorLive(page);
    await floorAct(page, "fl-pause");
    await floorAct(page, "fl-pause-pick", 2); // 早じまいにする
    await floorAct(page, "fl-pause-pick", 1); // 店を閉める
    await page.locator('[data-test="vt-floor"] [data-act="fl-result-next"]').waitFor({ timeout: 15000 });
    await floorAct(page, "fl-result-next"); // 2枚め（営業記録）へ
    const payText = (await page.locator('[data-test="vt-floor"] .fl-pay').innerText()).replace(/\s+/g, " ");
    await floorAct(page, "fl-result-next");
    const pay = await page.evaluate(async () => { const r = await window.shiftResult; return r?.pay; });
    const yen = (n) => `${n.toLocaleString("ja-JP")}円`;
    assert.equal(pay.allowances, 6000);
    assert.equal(pay.total, pay.base + pay.commission + 6000);
    // 縦の明細は入金額を先頭に、基本給・歩合・手当の順で内訳を出す。
    assert.equal(payText, [
      `日当合計 ${yen(pay.total)}`, `基本給 ${yen(pay.base)}`,
      `歩合 ${yen(pay.commission)}`, `手当 ${yen(6000)}`,
    ].join(" "));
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
    await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/floor-five-tables.png` });
  }, options);

  for (const legacy of [false, true]) await check(legacy ? "floor-delicious-lie-legacy" : "floor-delicious-lie", async page => {
    await start(page, { chapter: 3 });
    const floor = button(page, "vt-floor");
    await page.evaluate(async legacy => {
      const { state } = await import("./js/core/state.js");
      const { growthFloorPerks } = await import("./js/core/growth-effects.js");
      const { runTonariFloor } = await import("./js/daily/tonari-floor-view.js");
      if (legacy) (await import("./js/core/growth-mode.js")).growthRules.mode = "board";
      state.growth = { ...state.growth, nodes: ["M-B1", "M-B3", "M-B7"] };
      void runTonariFloor({ seed: 7, chapter: 3, level: 2, floorPerks: growthFloorPerks(state) });
    }, legacy);
    await floorOpen(page);
    assert.deepEqual(await floor.locator(".fl-perks li span").allTextContents(), ["呼び込み上手", "おいしい嘘", "入りやすい店"]);
    await floorAct(page, "fl-start");
    await floorLive(page);
    await page.evaluate(async () => {
      const { verticalFloorTest } = await import("./js/looks/vertical/floor.js");
      const scene = window.floorScene = verticalFloorTest.scene;
      scene.speed = 0;
      scene.s.hand = ["sakuratea", "jasminepeach", "lemonmint", "mint"];
      for (const guest of Object.values(scene.s.guests)) guest.order.wish = "fruit";
      scene.advance(12);
    });
    const table = floor.locator('.fl-table[data-need="order"]').first();
    const lie = floor.getByRole("button", { name: "おいしい嘘" });
    await table.tap();
    if (legacy) {
      await lie.tap();
      assert.equal(await lie.getAttribute("aria-pressed"), "true");
      await floorAct(page, "fl-back");
      await table.tap();
      assert.equal(await lie.getAttribute("aria-pressed"), "false");
      await lie.tap();
    } else assert.ok(await lie.isHidden(), "レベル制は注文に操作を増やさない");
    await floorAct(page, "fl-pick", 1); // ○、技は温存
    await table.tap();
    if (legacy) await lie.tap();
    else assert.ok(await lie.isHidden());
    await floorAct(page, "fl-pick", 0); // ×を○に
    if (!legacy) {
      assert.equal(await page.evaluate(() => floorScene.repGain), 1, "仕込み中は温存");
      await page.evaluate(() => floorScene.advance(13));
      assert.match(await floor.locator(".fl-notice").innerText(), /× → ○/);
    }
    assert.match(await floor.locator(".fl-notice").innerText(), /おいしい嘘/);
    assert.equal(await page.evaluate(() => floorScene.repGain), 2);
    await table.tap();
    assert.ok(await lie.isHidden(), "同じシフトの次の注文には使えない");
    await floorAct(page, "fl-back");
  }, { ...options, viewport: { width: 320, height: 568 } });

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
      await floor.locator('.fl-table[data-need="order"]').first().tap();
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
    await floor.locator('.fl-table[data-need="order"]').first().tap();
    await floor.locator('.fl-opt[data-rating="best"]').first().tap();
    await page.evaluate(() => {
      const scene = window.floorScene;
      scene.advance(scene.s.tables[scene.sel - 1].make.left);
    });
    await floorAct(page, "fl-fever");
    await floorLive(page);
    const effect = floor.locator(".fl-fever-fx"), status = floor.locator(".fl-chip-fever small");
    const checkFever = async seconds => {
      assert.equal(await floor.locator('.phone[data-fever="on"]').count(), seconds ? 1 : 0);
      assert.equal(await effect.isVisible(), seconds > 0, "フィーバー中だけ演出が見える");
      const text = await status.innerText();
      if (seconds) assert.equal(Number(text.match(/(\d+)\s*秒/)?.[1]), seconds, "フィーバー中は残り秒数が見える");
      else assert.ok(!/秒/.test(text), "フィーバーでない時は残り秒数を出さない");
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
    const next = floor.locator('.fl-table[data-need]:not([data-need=""])');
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
    const id = await page.evaluate(before => {
      const scene = window.floorScene, table = scene.s.tables[scene.sel - 1];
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
      return [...el.closest(".phone").querySelectorAll(".fl-table")].every(node => {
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
      { name: "ミント単", icons: ["attr-fresh.webp"], label: "刺激がメイン" },
      { name: "ピーチマンゴー", icons: ["attr-fruit.webp"], label: "フルーティがメイン" },
      { name: "スイカミント", icons: ["attr-fruit.webp", "attr-fresh-sub.webp"], label: "フルーティがメイン、刺激がサブ" },
      { name: "チョコミント", icons: ["attr-sweet.webp", "attr-fresh-sub.webp"], label: "スイートがメイン、刺激がサブ" },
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
      scene.s.hand[0] = "applemint"; // ダブルアップル入り・刺激がメイン（アダムの気分に◎）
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
    const phase = value => page.waitForFunction(v => document.querySelector('[data-test="axe-game"]')?.dataset.phase === v, value);
    await phase("choice");
    const layers = await page.locator(".axe-rush .board canvas").evaluateAll(nodes => nodes.map(canvas => {
      const { x, y, width, height } = canvas.getBoundingClientRect();
      const matrix = canvas.getContext("2d").getTransform();
      const project = (u, v) => {
        const p = new DOMPoint(u, v).matrixTransform(matrix);
        return { x: x + p.x * width / canvas.width, y: y + p.y * height / canvas.height };
      };
      return { x, y, width, height, points: [project(0, 0), project(-195, -195), project(195, 195)] };
    }));
    assert.equal(layers.length, 2);
    const [target, fx] = layers;
    // The flight canvas extends past the edges. Both projections must still
    // put the centre and opposite corners of the board at the same pixels.
    for (const [i, p] of target.points.entries()) {
      assert(Math.hypot(p.x - fx.points[i].x, p.y - fx.points[i].y) < .1, JSON.stringify(layers));
    }
    assert(fx.x <= target.x && fx.y <= target.y && fx.x + fx.width >= target.x + target.width);
    assert(target.width > 0 && Math.abs(target.height - target.width) < 1 && fx.height >= target.height);
    const action = button(page, "axe-action");
    const call = page.locator(".axe-rush [data-action=call]");
    const board = await page.locator(".axe-rush .board").boundingBox();
    const primary = await action.boundingBox();
    const kill = await call.boundingBox();
    assert(primary.height >= 44 && kill.height >= 44 && kill.y >= board.y + board.height, "the main controls are below the board with touch-size targets");
    await call.tap();
    await page.locator('[data-kill="upper-left"]').tap();
    assert.equal(await button(page, "axe-game").getAttribute("data-called"), "upper-left");
    await call.tap();
    await page.locator('[data-kill=""]').tap();
    assert.equal(await button(page, "axe-game").getAttribute("data-called"), "");
    for (const aiming of ["horizontal", "vertical"]) {
      await action.tap();
      await phase(aiming);
      assert(Math.abs((await action.boundingBox()).y - primary.y) < 2, "the aim button stays where the player started");
      await page.waitForTimeout(300); // allow the 250 ms double-tap guard to expire
      const close = await page.locator(".axe-rush .board").boundingBox();
      assert(close.width > board.width * 1.7, "both aiming axes use the close-up");
      assert.equal(await page.locator(".axe-rush .hand canvas:visible").count(), 0);
    }
    const aimed = await page.locator(".axe-rush .board").boundingBox();
    await action.tap();
    await phase("power");
    await page.locator(".axe-rush .play").evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const locked = await page.locator(".axe-rush .board").boundingBox();
    assert.deepEqual(locked, aimed, "the swipe keeps the aimed board at the same position and scale");
    assert(await page.locator(".axe-rush .hand .reach").isVisible());
    const guide = await swipeButton(page);
    const powerCall = await call.boundingBox();
    assert(powerCall.y >= board.y + board.height && powerCall.y + powerCall.height <= guide.y, "the kill-shot button remains below the board and above the swipe area");
    assert(guide.y <= primary.y + 1 && guide.y + guide.height >= primary.y + primary.height - 1, "the swipe area covers the button that stopped both axes");
    await flickFromHandle(page, { touch: true, x: guide.x + guide.width / 4, y: guide.y + guide.height * .8 });
    await phase("result");
    await assertAxeStuck(page);
  }, { ...options, viewport: { width: 360, height: 640 } });

  // #4867 PC ではマウスを振った後に手を止め、少し遅れてボタンを離しても投げられる。
  await check("axe-pc-mouse-swipe-keeps-its-speed", async page => {
    await start(page);
    await page.evaluate(async () => {
      const { runAxeThrow } = await import("./js/minigames/axe.js");
      void runAxeThrow({ autoAdvance: false });
    });
    await native(page, "axe");
    const game = page.locator('[data-test="axe-game"]');
    const phase = value => page.waitForFunction(v => document.querySelector('[data-test="axe-game"]')?.dataset.phase === v, value);
    await phase("choice");
    await stanceAt(page);
    await phase("power");
    const guide = await swipeButton(page), stage = await game.boundingBox();
    const cue = game.locator(".swipe-cue");
    const x = guide.x + guide.width / 2, y = guide.y + guide.height / 2;
    const aim = () => game.evaluate(node => [node.dataset.aimX, node.dataset.aimY]);
    const locked = await aim();
    await page.mouse.move(x, y); await page.mouse.down();
    assert.equal(await cue.innerText(), "そのまま上へ");
    await page.mouse.move(x, y - 40, { steps: 4 });
    assert.equal(await cue.innerText(), "離して投げる");
    await page.keyboard.press("Escape"); await page.mouse.up();
    assert.equal(await cue.innerText(), "照準固定");
    assert.equal(await game.getAttribute("data-phase"), "power");
    assert.equal(await game.getAttribute("data-player-throws"), "0");
    assert.deepEqual(await aim(), locked, "cancelling a swipe keeps the locked aim");
    await flick(page, { x, y, height: stage.height, hold: 250 });
    await phase("result");
    assert.equal(await game.getAttribute("data-player-throws"), "1");
    await assertAxeStuck(page);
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
    await frame.locator("#title-tutorial").tap();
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
    await frame.locator("#confirm-stop").tap();
    await page.locator(".dj-frame").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.djDone), { results: [] });
  }, options);

  await check("trpg-turn-the-page", async page => {
    await start(page);
    await page.evaluate(async () => {
      (await import("./js/scenes/trpg-room.js")).openTrpgRoom(() => {});
    });
    await native(page, "trpg");
    // 読み込み中も縦の卓になる。見開きが表示されてから、しおりと矢印を確かめる。
    await waitForTrpgShelf(page);
    // 縦は横開きの本（しおりは出さない）。本の下の矢印でめくって、その本を開く
    const tab = button(page, "trpg-tab-ordinary-cup");
    assert.equal(await tab.count(), 1);
    assert(!await tab.isVisible(), "the bookmark tabs are not shown on the vertical shelf");
    await turnToTrpgBook(page, "trpg-book-ordinary-cup");
    await page.waitForFunction(() => document.querySelector('[data-test="trpg-tab-ordinary-cup"]')?.getAttribute("aria-current") === "true");
    await rotate(page, "trpg");
    assert.equal(await tab.getAttribute("aria-current"), "true");
  }, options);

  async function startTetsuko(page, { guide = false } = {}) {
    await native(page, "tetsuko");
    await button(page, "tetsuko-title").waitFor();
    await button(page, guide ? "tetsuko-title-guide" : "tetsuko-start").tap();
    await page.locator('[data-test="tetsuko-time-screen"][data-title=""]').waitFor();
  }

  await check("tetsuko-title-back-keeps-visit-and-food", async page => {
    await start(page, { chapter: 3, day: 40, met: { minto: true } });
    const before = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      localStorage.setItem("suien_activity_tutorial_tetsuko_time_portrait", "1");
      state.flags._ch3_outings = { tetsuko: 5 };
      state.flags._tetsuko_time = { playedDay: 38, visitors: { visits: { calico: 1 }, foodDay: 39, servings: 3, meal: "bonito" } };
      return state.flags._tetsuko_time;
    });
    const open = () => page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const t = await import("./js/minigames/tetsuko-time.js");
      window.catVisit = t.openTetsukoTime({ value: state, visitKey: t.tetsukoVisitKey(state) });
    });
    await open();
    await native(page, "tetsuko");
    await button(page, "tetsuko-title").waitFor();
    assert(await button(page, "activity-tutorial").isHidden());
    await button(page, "tetsuko-title-back").tap();
    const after = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const t = await import("./js/minigames/tetsuko-time.js");
      const settlement = t.settleTetsukoTime(state, await window.catVisit);
      return { settlement, record: state.flags._tetsuko_time, available: !t.tetsukoPlayedToday(state) };
    });
    assert.deepEqual(after, { settlement: { committed: false }, record: before, available: true });

    // 既読でもタイトルで説明を選ぶと、ましろがもう一度案内する。
    await open();
    await startTetsuko(page, { guide: true });
    const tutorial = button(page, "activity-tutorial");
    await tutorial.waitFor();
    assert.equal(await tutorial.getAttribute("data-speaker"), "mashiro");
    await button(page, "activity-tutorial-skip").tap();
    await tutorial.waitFor({ state: "hidden" });
    assert(await button(page, "tetsuko-book").isHidden());
    await button(page, "tetsuko-more").tap();
    await button(page, "tetsuko-watch-view").tap();
    await button(page, "tetsuko-time-back").waitFor({ state: "hidden" });
    assert(await button(page, "tetsuko-rare-arrival").isHidden());
    assert(await page.locator('.tt-visitor[data-meal="true"] .tt-guest-name').isHidden(), "眺める時はレア猫の名札も隠す");
    // 眺めると庭が広がる。足元も庭と一緒に動き、足あとは2つとも欠けずに残る。
    const yard = await page.locator(".tt-yard").boundingBox();
    const visitor = await page.locator('.tt-visitor[data-meal="true"] img').boundingBox();
    assert(visitor && Math.abs(visitor.y + visitor.height - (yard.y + yard.height * .78)) < 3, "来客の足が路地に着く");
    const tracks = page.locator(".tt-visitor-tracks svg");
    assert.equal(await tracks.count(), 2);
    for (const paw of await tracks.all()) {
      const box = await paw.boundingBox();
      assert(box && box.width > 0 && box.x >= yard.x && box.x + box.width <= yard.x + yard.width &&
        box.y >= yard.y && box.y + box.height <= yard.y + yard.height);
    }
    await page.touchscreen.tap(160, 210);
    await button(page, "tetsuko-time-back").tap();
    await button(page, "tetsuko-quit-confirm").tap();
    await button(page, "tetsuko-time-screen").waitFor({ state: "detached" });
  }, { ...options, viewport: { width: 320, height: 568 } });

  await check("tetsuko-paws-rest-on-furniture", async page => {
    // ご機嫌ななめの朝は普段の座り姿でベンチにいる。誘う前から座布団に乗る。
    await start(page, { chapter: 3, day: 34, slot: 0 });
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const t = await import("./js/minigames/tetsuko-time.js");
      state.flags._ch3_outings = { tetsuko: 5 };
      state.flags._tetsuko_time = { props: { bench: "cushion", floor: "scratcher", bed: "box" } };
      window.catVisit = t.openTetsukoTime({ value: state, visitKey: t.tetsukoVisitKey(state) });
    });
    await startTetsuko(page, { guide: true });
    await button(page, "activity-tutorial").waitFor();
    for (const size of [tall, { width: 320, height: 568 }]) {
      await page.setViewportSize(size);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const rect = selector => page.locator(selector).boundingBox();
      const mat = await rect('.tt-slot[data-prop="cushion"] .tt-prop-back');
      const paws = await rect(".tt-cat");
      const board = await rect('.tt-slot[data-prop="scratcher"] .tt-prop-back');
      const box = await rect('.tt-slot[data-prop="box"] .tt-prop-back');
      const yard = await rect(".tt-yard");
      // tetsuko-art.js のベンチ用座布団は影まで含む。原画の高さ162のうち、120がベンチの座面、84が足元。
      const seat = (mat.y + mat.height * 120 / 162 - yard.y) / yard.height;
      assert(seat > .57 && seat < .60, "座布団の接地位置が裏口のベンチに合う");
      assert(Math.abs(paws.y + paws.height - (mat.y + mat.height * 84 / 162)) < 2, "てつこの足が座布団の上面に着く");
      const level = (paws.y + paws.height - mat.y) / mat.height;
      assert(level > .5 && level < .85 && Math.abs(paws.x + paws.width / 2 - mat.x - mat.width / 2) < 1,
        "てつこの足が座布団の中央に載り、下まで沈まない");
      assert(board.x >= yard.x && board.x + board.width <= box.x && box.x + box.width <= yard.x + yard.width,
        "爪とぎと箱が別々の足場になり、箱の端まで画面に収まる");
    }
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
      await startTetsuko(page);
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
      localStorage.setItem("suien_activity_tutorial_tetsuko_time_portrait", "1");
      Object.assign(state.flags, {
        _ch2_region: "tokyo", _ch3_outings: { tetsuko: 5 }, _tetsuko_name_known: true,
        _tetsuko_time: { playedDay: 38, visitors: { visits: { calico: 1 }, foodDay: 39, servings: 3, meal: "bonito" } },
      });
      const { performTokyoSpot, tokyoSpotsNow } = await import("./js/chapters/ch5-tokyo.js");
      window.mukaiTrip = performTokyoSpot(tokyoSpotsNow().find(spot => spot.id === "ch5_tokyo_mukai"));
    });
    const choice = button(page, "vt-tokyo-mukai-tetsuko");
    await choice.tap();
    await startTetsuko(page);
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
    await startTetsuko(page);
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
    await button(page, "tetsuko-more").tap();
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
