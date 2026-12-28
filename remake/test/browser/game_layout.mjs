// 縦画面での旧セーブ再開、自由練習からタイトルへの保存、会話と駅の操作。
import assert from "node:assert/strict";
import path from "node:path";
import { artifacts, openVerticalMapList, suite } from "./support.mjs";
import { savePortrait } from "./portrait.mjs";

const button = (page, id) => page.locator(`[data-test="${id}"]`);
const press = (page, id, touch = true) => touch ? button(page, id).tap() : button(page, id).click();
const small = { viewport: { width: 320, height: 568 } };
const state = page => page.evaluate(() => {
  const s = window.__remake.state;
  return { day: s.day, slot: s.slot, money: s.money, marker: s.flags._qa_ds,
    lovers: s.lovers, memory: s.relationshipMemories, runs: s.flags._craft_practice_runs || [] };
});

async function portrait(page) {
  const { width, height } = page.viewportSize();
  const shell = page.locator(':root[data-look="vertical"][data-vt-only="on"] .vt-shell');
  await shell.waitFor();
  assert.deepEqual(await shell.evaluate(n => [n.offsetWidth, n.offsetHeight, n.scrollLeft, n.scrollTop]),
    [width, height, 0, 0]);
  assert.equal(await page.locator("#stage").isVisible(), false);
  assert.equal(await page.locator("body.game-ds, .game-ds-panel, .game-layout-toolbar").count(), 0);
}

// 旧セーブの未読会話は画面のボタンで送る。地図が出た直後に決定を押さないよう会話中だけに絞る。
async function readToMap(page, touch) {
  const map = page.locator('.vt-shell[data-scene="map"] .vt-map');
  const next = page.locator('.vt-shell[data-scene="vn"]:has(.vt-next:not([hidden])) [data-test="vt-a"]');
  const choice = page.locator('.vt-shell[data-scene="vn"] .vt-choices:not([hidden]) .vt-choice:not([aria-disabled="true"])').first();
  const deadline = Date.now() + 90000;
  while (!await map.isVisible()) {
    const timeout = deadline - Date.now();
    assert(timeout > 0, "未読会話の後に地図へ進めない");
    await map.or(next).or(choice).first().waitFor({ timeout });
    if (await map.isVisible()) break;
    if (await choice.isVisible()) {
      // 決定後、次の描画までは押した札が残る。次の返事も同じセレクタを使うので、
      // この札が消えてから次の操作を探す。
      const selected = await choice.elementHandle();
      try {
        if (touch) await selected.tap();
        else await selected.click();
        await selected.waitForElementState("hidden");
      } finally {
        await selected.dispose();
      }
    } else {
      if (touch) await next.tap();
      else await page.keyboard.press("Enter");
      // 縦画面は次のフレームで送り印を外し、返事や地図に切り替える。
      // 更新前の送り印を見て、同じ台詞に続けて入力しない。
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
  }
  await portrait(page);
}

async function practice(page, device, touch) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const s = core.newState();
    Object.assign(s, { schema: 14, phase: "daily", day: 6, slot: 0, money: 45678, stamina: 90, weatherSeed: 4 });
    // 配布当時に最初の箱を受け取っていたセーブ。
    s.flavors = ["double_apple"];
    s.flavorStock = { double_apple: 50 };
    Object.assign(s.flags, { _morning_6: true, _lime_tut: 1, _lime_opened: true, _qa_ds: "preserved",
      _hiyori_meeting_done: true, _vertical_map_tutorial_done: true });
    s.owned.push("home_rig_set");
    s.lovers = ["hiyori"];
    s.affinity.hiyori = 66;
    s.relationshipMemories = ["actually-read"];
    localStorage.setItem(core.SAVE_KEY, JSON.stringify(s));
    localStorage.setItem("suien_remake_slot1", JSON.stringify(s));
  });
  await page.reload();
  await page.locator(".vt-tt-ready").waitFor({ timeout: 35000 });
  assert.equal(await page.locator('[data-test^="title-layout-"], [data-test^="game-layout-"]').count(), 0);
  await page.evaluate(async () => {
    window.__remake.vnTest.turbo = false;
    (await import("./js/core/state.js")).config.textSpeed = 4;
  });
  await press(page, "vt-title-continue", touch);
  await readToMap(page, touch);
  const before = await state(page);
  assert.equal(before.money, 45678);
  assert.equal(before.slot, 0);
  assert.deepEqual(before.lovers, ["hiyori"]);
  assert(before.memory.includes("actually-read"));
  await savePortrait(page, { path: path.join(artifacts, `game-layout-${device}-map.png`) });

  // 日常の1行動は消費せず、実際の練習で水・配合・詰め方を選ぶ。
  await page.evaluate(async () => {
    const { runFullPractice } = await import("./js/craft/practice.js");
    const { chooseSpot } = await import("./js/daily/map.js");
    void runFullPractice().then(() => chooseSpot());
  });
  await press(page, "vt-water-ok", touch);
  assert.equal(await button(page, "appearance-confirm").count(), 0);
  for (const [id, grams] of [["double_apple", 10], ["lemon", 2]]) {
    // 縦画面は棚を選んだ時点で最初の1gが入る。
    await press(page, `vt-mix-select-${id}`, touch);
    for (let i = 1; i < grams; i++) await press(page, `vt-mix-plus-${id}`, touch);
  }
  assert.equal(await button(page, "vt-mix-ok").isEnabled(), true);
  await savePortrait(page, { path: path.join(artifacts, `game-layout-${device}-mix.png`) });
  await press(page, "vt-mix-ok", touch);
  await press(page, "vt-pack-card-normal", touch);
  // 制限時間のある工程だけ、既存の自動操作に任せる。得点・調整・保存の結果は書き換えない。
  await page.evaluate(() => { window.__remake.craftTest.auto = "good"; });
  await press(page, "vt-pack-ok", touch);
  await readToMap(page, touch);
  const after = await state(page);
  assert.equal(after.day, 6);
  assert.equal(after.slot, 0);
  assert.equal(after.money, before.money);
  assert.equal(after.marker, "preserved");
  assert.deepEqual(after.lovers, before.lovers);
  assert.deepEqual(after.memory, before.memory);
  assert.equal(after.runs.length, before.runs.length + 1);
  const run = after.runs.at(-1);
  assert.equal(run.served, true);
  assert.equal(run.adjustments, 2);
  assert.equal(run.success, true);
  assert.deepEqual(run.mix, { double_apple: 10, lemon: 2 });

  await press(page, "vt-chip-menu", touch);
  await Promise.all([page.waitForEvent("load"), press(page, "sheet-menu-title", touch)]);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
  assert.equal(saved.slot, 0);
  assert.equal(saved.money, after.money);
  assert.deepEqual(saved.flags._craft_practice_runs, after.runs);
  await page.locator(".vt-tt-ready").waitFor({ timeout: 35000 });
  await press(page, "vt-title-continue", touch);
  await readToMap(page, touch);
  assert.deepEqual(await state(page), after);
}

async function dialogue(page, touch, short) {
  await page.evaluate(async short => {
    const { play } = await import("./js/vn/engine.js");
    const core = await import("./js/core/state.js");
    core.newGame();
    core.config.textSpeed = 4;
    window.__remake.vnTest.turbo = false;
    (await import("./js/core/ui.js")).showScreen("none");
    window.layoutChoice = play({
      dialogue_id: "qa_display_choice",
      lines: [{ speaker: "sumi", face: "normal", text: "表示と操作を確認する。" },
        { type: "choice", prompt: "返事を選ぶ", choices: ["一つ目", "二つ目", "三つ目"].map(text => short ? { text } : { text, next: "done" }) }],
      branches: { done: [{ speaker: "sumi", face: "normal", text: "選択できた。" }] },
    }, { bg: "res://assets/backgrounds/bg_tonari_inside.png" });
  }, short);
  const next = page.locator('.vt-shell[data-scene="vn"] .vt-next:not([hidden])');
  await next.waitFor();
  await press(page, "vt-a", touch);
  const choices = page.locator(".vt-choices .vt-choice");
  await choices.first().waitFor();
  await portrait(page);
  assert.deepEqual(await choices.allTextContents(), ["一つ目", "二つ目", "三つ目"]);
  await choices.evaluateAll(nodes => Promise.allSettled(nodes.flatMap(n => n.getAnimations()).map(a => a.finished)));
  if (!short) {
    for (const theme of ["paper", "smoke", "smoke-purple", "cut-paper", "amber", "tissue", "classic"]) {
      const toolbar = await page.evaluate(async id => {
        (await import("./js/core/ui-theme.js")).applyUiTheme(id);
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const shell = rect(".vt-shell"), controls = rect(".vt-chips"), prompt = rect(".vt-prompt");
        const clear = r => controls.right <= r.left || controls.left >= r.right || controls.bottom <= r.top || controls.top >= r.bottom;
        return {
          inside: controls.width > 0 && controls.height > 0 && controls.left >= shell.left - 1 && controls.right <= shell.right + 1
            && controls.top >= shell.top - 1 && controls.bottom <= shell.bottom + 1,
          clearText: prompt.height > 0 && clear(prompt) && [...document.querySelectorAll(".vt-choice")].every(n => clear(n.getBoundingClientRect())),
        };
      }, theme);
      assert(toolbar.inside && toolbar.clearText, `${theme} 会話の補助ボタンと返事の位置 ${JSON.stringify(toolbar)}`);
    }
    const minTap = touch ? 39 : 44;
    const heights = await choices.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().height));
    assert(heights.every(h => h >= minTap), `choices keep ${minTap}px targets: ${heights}`);
  }
  await savePortrait(page, { path: path.join(artifacts, `game-layout-${short ? "small" : touch ? "touch" : "pc"}-conversation.png`) });
  await press(page, "vt-choice-2", touch);
  if (!short) {
    await next.waitFor();
    assert.equal(await button(page, "vt-text").textContent(), "選択できた。");
    await press(page, "vt-a", touch);
  }
  await page.waitForFunction(() => !document.body.classList.contains("vn-open"));
  await page.evaluate(() => window.layoutChoice);
  assert.deepEqual(await page.locator(".vt-shell").evaluate(n => [n.scrollLeft, n.scrollTop]), [0, 0]);
}

await suite("game-layout", async check => {
  for (const touch of [false, true]) {
    const device = touch ? "touch" : "pc";
    const input = { isMobile: touch, hasTouch: touch };
    await check(`${device}-dialogue-choice-geometry`, page => dialogue(page, touch, false), input);
  }
  await check("small-portrait-choice-and-return", page => dialogue(page, true, true), small);

  await check("small-portrait-station-arrival-shows-map", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.newGame();
      Object.assign(s, { chapter: 2, phase: "daily", day: 15, slot: 2, money: 36000, stamina: 100, weatherSeed: 7 });
      s.flags = { _ch1_cleared: true, _ch2_day1: { startDay: 15, stage: "complete", titleSeen: true },
        _ch2_city_visit_c_station: true, _lime_tut: 1, _lime_opened: true,
        _hiyori_meeting_done: true, _hiyori_message_delivered: true, _vertical_map_tutorial_done: true };
      s.stats = { technique: 31, sense: 31, guts: 31, charm: 31, insight: 31 };
      s.flavorStock = { mint: 21.5, double_apple: 6 };
      core.save();
      window.__remake.vnTest.turbo = true;
      (await import("./js/chapters/ch1.js")).setupHooks();
      void (await import("./js/chapters/ch2.js")).resumeChapterTwo();
    });
    // 初日完了後は共通の帰宅・就寝で翌朝へ進む。「翌日へ」ボタンはない。
    await button(page, "vt-ch2-morning-home").waitFor({ timeout: 40000 });
    const morning = await state(page);
    assert.deepEqual([morning.day, morning.slot], [16, 0]);
    assert.equal(await page.locator('[data-test="ch2-main-next-day"], [data-test="vt-ch2-main-next-day"]').count(), 0);
    await press(page, "vt-ch2-morning-home");
    await openVerticalMapList(page);
    await press(page, "vt-row-station");
    const actions = page.locator('.vt-map-actions:not([hidden]) .vt-choice');
    await actions.filter({ hasText: "柚ヶ谷" }).tap();
    const confirm = actions.filter({ hasText: "移動する" });
    const box = await confirm.boundingBox();
    assert(box && box.y >= 0 && box.y + box.height <= page.viewportSize().height, "乗車の決定が画面外にある");
    await confirm.tap();
    await page.locator('.vt-map[data-region="widehanga"] [data-test="vt-pin-ch2_rei"]').waitFor({ timeout: 30000 });
    const hud = await page.locator(".vt-hud").boundingBox();
    assert(hud && hud.y >= 0 && hud.y + hud.height <= page.viewportSize().height, "到着後のHUDが画面外にある");
    await portrait(page);
  }, small);

  // 以前の DS 風設定で自動ロードしても、旧設定だけ消えて進行は縦画面で引き継がれる。
  await check("legacy-ds-preference-auto-load-migrates", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.newState();
      Object.assign(s, { schema: 14, phase: "daily", day: 6, slot: 0, money: 45678, stamina: 90 });
      Object.assign(s.flags, { _morning_6: true, _lime_tut: 1, _qa_ds: "preserved" });
      s.affinity.hiyori = 22;
      s.relationshipMemories = ["actually-read"];
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(s));
      core.requestResumeOnBoot();
      localStorage.setItem("suien_title_layout", "ds");
    });
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached", timeout: 35000 });
    await page.locator('.vt-shell[data-scene="vn"] .vt-text:not(:empty)').waitFor({ timeout: 35000 });
    await portrait(page);
    assert.equal(await page.locator("body").getAttribute("data-screen"), "none");
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_title_layout")), null, "legacy display preference is cleared");
    const loaded = await state(page);
    assert.equal(loaded.money, 45678);
    assert.equal(loaded.slot, 0);
    assert.equal(loaded.marker, "preserved");
    assert.deepEqual(loaded.memory, ["actually-read"]);
    assert.equal(await page.evaluate(() => window.__remake.state.affinity.hiyori), 22);
  });

  for (const touch of [false, true]) {
    const device = touch ? "touch" : "pc";
    await check(`${device}-shared-practice-save-load`, page => practice(page, device, touch), { isMobile: touch, hasTouch: touch });
  }
});
