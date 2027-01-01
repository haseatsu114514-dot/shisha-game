// 一章改修の回帰: 素材待ち、初期/解放済み炭、調整2回、準備・保存、発表画面。
import { portraitOptions, savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceStageSuite, assertFits, baseURL } from "./support.mjs";
import { assertCraftProgress } from "./craft_progress_assertions.mjs";
import { prepareAppearanceCatalog } from "./appearance_setup.mjs";
prepareAppearanceCatalog();
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const capture = async (page, name) => { if (shots) await savePortrait(page, { path: `${shots}/${name}.png` }); };

async function init(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame();
    window.T = { core,
      data: await import("./js/core/data.js"),
      session: await import("./js/craft/session.js"),
      steps: await import("./js/craft/steps.js"),
      heat: await import("./js/craft/heat.js"),
      pull: await import("./js/craft/pull.js"),
      score: await import("./js/craft/score.js"),
      result: await import("./js/craft/result.js"),
      broadcast: await import("./js/craft/broadcast.js"),
      preparation: await import("./js/daily/preparation.js"),
      practice: await import("./js/craft/practice.js"),
      chapter: await import("./js/chapters/ch1.js"),
      vn: await import("./js/vn/engine.js"),
      intro: await import("./js/vn/intro.js"),
      story: await import("./js/chapters/tsumugi-story.js"),
    };
    T.open = async (cs) => {
      const b = T.session.openBench(cs, { steps: T.practice.CRAFT_STEPS });
      while (!b.root.isConnected) await new Promise(requestAnimationFrame);
      await T.session.waitBenchReady(cs);
    };
  });
}

await sourceStageSuite("ch1-tournament", async check => {
  await check("morning-cheers-reload", async page => {
    await init(page);
    await page.evaluate(() => {
      const s = T.core.state;
      Object.assign(s, { phase: "daily", day: 14, contacts: ["tsumugi", "rio"], stamina: 49 });
      for (const ev of Object.values(T.chapter.NIGHT_EVENTS)) for (const key of ev.doneKeys || []) s.flags[key] = true;
      for (const step of T.story.TSUMUGI_STORY) s.flags[step.flag] = true;
      s.flags._ev_last_night = true;
      void T.chapter.devTournament();
    });
    const next = page.locator('[data-test="phone-next"]');
    await next.waitFor();
    assert.equal(await page.locator(".phone-status span").first().textContent(), "AM 7:40");
    const ids = await page.evaluate(() => T.core.state.inbox.find(i => i.requiredMessageIds).requiredMessageIds);
    assert.deepEqual([...ids].sort(), ["encourage_rio", "encourage_tsumugi"]);
    await next.click();
    await page.reload(); // the first cheer is saved, the other is still unread
    await page.locator('[data-test="title-continue"]').click();

    await next.waitFor();
    assert.deepEqual(await page.evaluate(() => window.__remake.state.limeRead), ids);
    assert.equal(await page.evaluate(() => window.__remake.state.tournament.attempts), 0);
    await next.click();
    await page.locator('[data-test="phone-close"]').click();
    await page.waitForFunction(() => window.__remake.state?.tournament.attempts === 1);
    const result = await page.evaluate(() => {
      const s = window.__remake.state;
      return { ids: s.inbox.filter(i => i.done && i.read).map(i => i.id), read: s.limeRead,
        stamina: s.tournament.entryResources.stamina };
    });
    assert.deepEqual(result, { ids, read: ids, stamina: 49 });
    assert.equal(await page.locator(".phone-overlay").count(), 0);
  });

  for (const touch of [true]) await check(`completion-comments-${touch ? "touch" : "pc"}`, async page => {
    await init(page);
    await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      await T.open(cs);
      T.broadcast.block(cs, "foil");
      T.session.stepPanel("holes", "穴あけ");
    });
    await page.waitForTimeout(2900);
    assert.equal(await page.locator('.nico').count(), 0, "Comments appeared during play");
    await page.evaluate(async () => {
      cs.holes = { score: 95 };
      const { resultCard } = await import("./js/craft/common.js");
      window.confirmResult = resultCard(document.querySelector(".bench-panel"), { title: "穴あけ 結果" });
    });
    await page.locator('.nico').first().waitFor();
    // 機械的な工程ラベルは廃止。先頭コメントは穴あけ工程の視聴者コメント（専用プール）から出る。
    const holesPerfect = await page.evaluate(() => T.data.DB.broadcast.completion.holes.perfect);
    assert(holesPerfect.includes(await page.locator('.nico').first().textContent()), "first comment is not a holes reaction");
    await page.locator('[data-test="step-next"]').click();
    await page.evaluate(async () => {
      await window.confirmResult;
      T.session.stepPanel("place", "炭の配置");
    });
    assert.equal(await page.locator('.nico').count(), 0, "Visible comments survived next step");
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('.nico').count(), 0, "Pending comments survived next step");
    // Result reactions still match a lower score; fast AUTO-style transitions cancel all timers.
    await page.evaluate(() => {
      T.session.stepPanel("holes", "穴あけ");
      cs.holes.score = 20;
      T.session.presentBenchResult(document.querySelector(".bench-panel"), "穴あけ 結果");
    });
    const holesMiss = await page.evaluate(() => T.data.DB.broadcast.completion.holes.miss);
    assert(holesMiss.includes(await page.locator('.nico.miss').first().textContent()), "first miss comment is not a holes reaction");
    assert.equal(await page.locator('.nico:not(.miss)').count(), 0);
    await page.evaluate(() => T.session.stepPanel("heat", "炭焼き"));
    await page.waitForTimeout(1800);
    assert.equal(await page.locator('.nico').count(), 0);
  }, touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : {});

  await check("completion-comment-variety", async page => {
    await init(page);
    const groups = await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      await T.open(cs);
      const before = JSON.stringify(cs), groups = [];
      for (const step of ["holes", "heat", "steam", "pull", "care"]) {
        for (const [kind, score] of [["perfect", 95], ["great", 80], ["good", 65], ["miss", 20]]) {
          const pool = T.data.DB.broadcast.completion[step][kind];
          const seen = [];
          for (let i = 0; i < 5; i++) {
            T.broadcast.completed(cs, step, score);
            // 工程ラベルは廃止したので、先頭コメントはそのまま専用プールの一文になる。
            seen.push(document.querySelector('.nico').textContent);
          }
          groups.push({ step, kind, seen, pool });
        }
      }
      return { groups, before, after: JSON.stringify(cs) };
    });
    assert.equal(groups.after, groups.before, "Comment history changed saved craft state");
    for (const { step, kind, seen, pool } of groups.groups) {
      // #5550: 工程の候補数。画面に同時に流す10本とは別で、蒸らしは特に多い。
      assert.equal(pool.length, step === "steam" ? 14 : 12, `${step}/${kind}: missing variants`);
      assert.equal(new Set(pool).size, pool.length);
      assert(seen.every(text => pool.includes(text)), `${step}/${kind}: wrong reaction`);
      assert.equal(new Set(seen).size, 5, `${step}/${kind}: recent reaction repeated`);
    }
    await page.waitForTimeout(2800);
    const visible = await page.locator('.nico').allTextContents();
    assert.equal(visible.length, 10);
    assert.equal(new Set(visible).size, 10, "Duplicate comments within one result");
    await page.evaluate(() => T.session.stepPanel("heat", "炭焼き"));
    assert.equal(await page.locator('.nico').count(), 0);
  });

  await check("completion-comment-rates-and-rival", async page => {
    await init(page);
    const rates = await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      await T.open(cs);
      const original = Math.random, red = [], big = [];
      try {
        // 毎回先頭の通常コメントを調べる。直前の結果の遅延表示が残らないことも確認する。
        for (let i = 0; i < 100; i++) {
          Math.random = () => i / 100;
          T.broadcast.completed(cs, "steam", 95);
          const first = document.querySelector(".bc-lane .nico");
          if (first.classList.contains("red")) red.push(i);
          if (first.classList.contains("big")) big.push(i);
        }
      } finally { Math.random = original; }
      T.broadcast.completed(cs, "holes", 20);
      return { red, big };
    });
    assert.deepEqual(rates, { red: [0, 1, 2, 3, 4], big: [0, 1, 2, 3, 4, 5, 6, 7] });
    await page.waitForFunction(() => document.querySelectorAll(".bc-lane .nico").length === 10);
    assert.equal(await page.locator(".bc-lane .nico:not(.miss)").count(), 0, "A previous result leaked");
    // 通常画面では縦画面より行が高い。大文字を最下段にも出して表示帯に収まることを確認。
    await page.evaluate(() => {
      const original = Math.random;
      try {
        Math.random = () => 0.01;
        T.broadcast.completed(cs, "steam", 95);
      } finally { Math.random = original; }
    });
    await page.waitForFunction(() => document.querySelectorAll(".bc-lane .nico.big.red").length === 9);
    assert(await page.locator(".bc-lane").evaluate(lane => {
      const box = lane.getBoundingClientRect();
      return [...lane.children].every(n => n.getBoundingClientRect().bottom <= box.bottom);
    }), "Large comments clipped in the desktop lane");

    for (const mode of ["rehearsal", "tournament"]) {
      await page.evaluate(mode => {
        T.broadcast.clearComments();
        Object.assign(cs, { mode, practiceKind: "rival_battle" });
        T.broadcast.completed(cs, "steam", 95);
        T.broadcast.burst(cs, "perfect");
      }, mode);
      await page.waitForTimeout(800);
      assert.equal(await page.locator(".nico").count(), 0, `Rival battle broadcast in ${mode}`);
    }
  });

  // VCP19: 温度計の目安が出ているときも、コメントの表示域は工程・ランクの下、温度計の左に収める。
  for (const [label, width, height, reduced] of [
    ["vertical-comment-clearance", 320, 568, false],
    ["vertical-comment-clearance-tall", 390, 844, false],
    ["vertical-comment-clearance-reduced", 320, 568, true],
  ]) await check(label, async page => {
    await init(page);
    await page.evaluate(async () => {
      Object.assign(T.core.state, { phase: "tournament", chapter: 1, day: 14 });
      (await import("./js/core/ui.js")).clearScreen();
      window.cs = T.session.newSession("tournament");
      await T.open(cs);
      void (await import("./js/craft/timer.js")).runSteamTimer(cs);
    });
    await page.locator('.vtc[data-step="timer"]').waitFor();
    await page.locator('.vtc-intro').waitFor({ state: "hidden" });
    await page.locator('[data-test="vt-timer-preset-3"]').tap();
    await page.locator('.vtc-thermo').waitFor();
    await page.evaluate(async () => {
      const { resultCard } = await import("./js/craft/common.js");
      cs.steam = { score: 95 };
      const original = Math.random;
      try {
        Math.random = () => 0.45; // 予約がないと先頭が停止用の4行目を先取りする抽選。
        window.confirmResult = resultCard(document.querySelector(".bench-panel"), { title: "蒸らし 結果" });
      } finally { Math.random = original; }
    });
    await page.waitForFunction(() => document.querySelectorAll(".vtc-comments .nico").length === 10);
    const hud = await page.evaluate(() => {
      const box = name => document.querySelector(".vtc-" + name).getBoundingClientRect();
      const lane = box("comments");
      const stop = document.querySelector(".vtc-comments .nico.special");
      const motion = stop.getAnimations()[0];
      // 通常は停止区間の両端を測る。動き軽減の縦画面はアニメが終了した静止表示。
      const at = ms => {
        if (motion) motion.currentTime = ms;
        const rect = stop.getBoundingClientRect();
        return { x: rect.left + rect.width / 2 - (lane.left + lane.width / 2), width: rect.width, opacity: Number(getComputedStyle(stop).opacity) };
      };
      const original = motion?.currentTime, positions = motion ? [at(1200), at(3100)] : [at()];
      if (motion) motion.currentTime = original;
      return {
        duration: motion?.effect.getTiming().duration, lifetime: stop.style.animationDuration, positions, stopRow: stop.dataset.row,
        top: lane.top, right: lane.right, width: lane.width, header: Math.max(box("steps").bottom, box("rank").bottom),
        thermo: box("thermo").left,
        comments: [...document.querySelectorAll(".vtc-comments .nico")].map(node => ({
          row: node.dataset.row, inside: node.getBoundingClientRect().top >= lane.top && node.getBoundingClientRect().bottom <= lane.bottom,
          special: node.classList.contains("special"), red: node.classList.contains("red"),
          color: getComputedStyle(node).color, animation: getComputedStyle(node).animationName,
        })),
      };
    });
    assert(hud.top >= hud.header && hud.right < hud.thermo, JSON.stringify(hud));
    // 先頭も低確率で赤になる。特別な停止コメント1本と通常の各行を別々に検査する。
    assert.equal(hud.comments.length, 10);
    assert.equal(new Set(hud.comments.map(c => c.row)).size, 10);
    assert(hud.comments.every(c => c.inside), JSON.stringify(hud.comments));
    assert.equal(hud.comments.filter(c => c.special).length, 1);
    assert.equal(hud.stopRow, "4");
    assert.equal(hud.lifetime, "3.8s");
    if (!reduced) assert.equal(hud.duration, 3800);
    assert(hud.positions.every(p => Math.abs(p.x) < 1 && p.width <= hud.width && (reduced ? p.opacity > 0 : p.opacity === 1)), JSON.stringify(hud.positions));
    for (const { special, red, color, animation } of hud.comments) {
      assert.equal(color, special ? "rgb(255, 56, 56)" : red ? "rgb(255, 82, 82)" : "rgb(255, 255, 255)");
      if (special) assert.equal(animation, reduced ? "nico-hold" : "nico-stop");
      else if (!reduced) assert.equal(animation, "nico-fly");
      else assert.notEqual(animation, "nico-fly");
    }
    if (reduced) await page.locator(".vtc-comments .nico.special").waitFor({ state: "detached", timeout: 4500 });
  }, { viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: reduced ? "reduce" : "no-preference",
    pageEntry: baseURL + "?look=vertical&verticalOnly=1", pageReadySelector: '[data-test="vt-title-new"]' });

  await check("delayed-assets-gate", async page => {
    await init(page);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route("**/img/ui/making/heat_flat_lit.webp", async route => { await held; await route.continue(); });
    try {
      await page.evaluate(() => {
        T.session.craftTest.auto = "good";
        window.cs = T.session.newSession("tournament");
        T.session.openBench(cs, { steps: T.practice.CRAFT_STEPS });
        window.running = T.heat.runHeat(cs);
      });
      await page.locator('[data-test="craft-loading"]').waitFor();
      await page.waitForTimeout(350);
      assert.equal(await page.locator('.bench').evaluate(n => n.inert), true);
      assert.equal(await page.locator('[data-test="coal-0"]').count(), 0, "Game started before its images decoded");
      assert.equal(await page.evaluate(() => cs.heat), null);
    } finally { release(); }
    await page.evaluate(() => window.running);
    assert.equal(await page.locator('[data-test="craft-loading"]').count(), 0);
    assert.equal(await page.locator('.bench').evaluate(n => n.inert), false);
    assert.equal(await page.evaluate(() => cs.heat.picks.length), 3);
  });

  await check("failed-image-fallback", async page => {
    await init(page);
    // 読み込み自体は成功、画像デコードは失敗。必須操作はDOMなので先に進める。
    await page.route("**/img/ui/making/heat_flat_lit.webp", route => route.fulfill({ status: 200, contentType: "image/png", body: "broken image" }));
    await page.evaluate(async () => {
      T.session.craftTest.auto = "good";
      window.cs = T.session.newSession("tournament");
      await T.open(cs); await T.heat.runHeat(cs);
    });
    assert.equal(await page.evaluate(() => cs.heat.score), 100);
    assert.equal(await page.locator('[data-test="craft-loading"]').count(), 0);
  });

  for (const variant of ["current-unread", "current-read", "baseline-unread"]) await check(`real-vn-skip-with-delayed-tournament-art-${variant}`, async page => {
    await init(page);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route("**/img/ui/making/ui_craft_panel.webp", async route => { await held; await route.continue(); });
    try {
      // module初期化は画像を保留する前に完了し、本番の開始は同期で呼ぶ。
      const baselineArrival = variant === "baseline-unread" ? JSON.parse(fs.readFileSync(new URL("../../../docs/qa/issue508-theme/baseline-scenes.json", import.meta.url))).scenes.ch1_tournament_arrival : null;
      await page.evaluate(({ variant, baselineArrival }) => {
        const { chapter, vn, intro } = T;
        const { TSUMUGI_STORY } = T.story;
        const { state } = T.core;
        // U-08で既読のみSKIPが既定になったため、未読前提のこの測定では全行SKIPへ明示的に切り替える。
        T.core.config.skipSeenOnly = false;
        Object.assign(state, { phase: "tournament", day: 14, flavors: ["double_apple", "mint", "blueberry"], flavorStock: { double_apple: 50, mint: 50, blueberry: 50, lemon: 50 } });
        for (const step of TSUMUGI_STORY) state.flags[step.flag] = true;
        if (variant === "current-read") state.flags._ev_first_practice = true;
        if (baselineArrival) T.data.DB.dialogues.ch1_tournament_arrival = baselineArrival;
        // 初登場カットインは3.6秒固定。既読セーブを想定し、会話のSKIPだけを検証する。
        for (const id of ["sumi", "pakki", "sensu", "uezono", "dr_charcoal", "naru", "adam", "minto"]) intro.markIntroSeen(id);
        vn.vnTest.turbo = false;
        window.openingRead = false;
        window.skipTrace = [];
        window.skipStarted = performance.now();
        vn.hooks.onLine = (id, line) => {
          skipTrace.push({ id, text: line.text, ms: Math.round(performance.now() - skipStarted) });
          if (id === "ch1_tournament_opening") openingRead = true;
        };
        window.tournamentRun = chapter.devTournament();
      }, { variant, baselineArrival });
      // 本番のSKIPボタンで各会話を送る。制作のテスト自動操作は使わない。
      const deadline = Date.now() + 15000;
      while (!(await page.evaluate(() => openingRead && !document.querySelector('#vn.active')))) {
        assert(Date.now() < deadline, `Tournament opening did not finish under SKIP: ${JSON.stringify(await page.evaluate(() => ({ elapsedMs: Math.round(performance.now() - skipStarted), trace: skipTrace })))}`);
        const skip = page.locator('#vn.active [data-test="vn-skip"]:not(.on)');
        if (await skip.count()) await skip.click();
        await page.waitForTimeout(60);
      }
      const timing = await page.evaluate(() => ({ elapsedMs: Math.round(performance.now() - skipStarted), trace: skipTrace }));
      if (process.env.ARTIFACT_DIR) fs.writeFileSync(`${process.env.ARTIFACT_DIR}/tournament-skip-${variant}.json`, JSON.stringify(timing, null, 2) + "\n");
      console.log("Tournament SKIP measurement:", JSON.stringify({ variant, elapsedMs: timing.elapsedMs, lines: timing.trace.length }));
      // 15秒を超えると入場演出は代替表示で続行できるが、作業台の時計はまだ開始しない。
      assert.equal(await page.locator('.foil-cursor, [data-test="coal-0"], [data-test="dodge"]').count(), 0, "SKIP started a minigame before preparation");
      if (await page.locator('.bench').count()) assert.equal(await page.locator('.bench').evaluate(n => n.inert), true);
    } finally { release(); }
    const deadline = Date.now() + 15000;
    while (!(await page.locator('.bench .opt-grid, [data-test="mix-ok"]').count())) {
      assert(Date.now() < deadline, "Tournament did not resume after the image arrived");
      // 漫画の読書ホールドと水入れを本番入力で進め、機材/配合への到達を検査する。
      if (await page.locator('.loading-gate.is-ready').isVisible()) {
        await page.keyboard.press("Enter");
      }
      // SKIP中でも名乗りの自動送りは通常速。最後の1枚だけタップして、続くVSを別の入力で閉じる。
      const last = page.locator('.entrance .ent-card.me.in');
      if (await last.isVisible()) {
        await last.click({ timeout: Math.max(1, deadline - Date.now()) });
        await last.waitFor({ state: "detached", timeout: Math.max(1, deadline - Date.now()) });
      }

      const versus = page.locator('.entrance.battle-vs');
      if (await versus.isVisible()) await versus.click({ timeout: Math.max(1, deadline - Date.now()) });
      // 一度押した水入れは、配合へ移るまで押せない姿で残る。それをもう一度押しに行かない。
      const water = page.locator('.bench [data-test="water-confirm"]:enabled');
      if (await water.isVisible()) {
        await water.click({ timeout: Math.max(1, deadline - Date.now()) });
        const accept = page.locator('[data-test="water-empty-accept"]');
        if (await accept.isVisible()) await accept.click();
      }
      const skip = page.locator('#vn.active [data-test="vn-skip"]:not(.on)');
      if (await skip.count()) await skip.click();
      await page.waitForTimeout(60);
    }
    assert.equal(await page.locator('.loading-gate').count(), 0);
    assert.equal(await page.locator('[data-test="craft-loading"]').count(), 0);
    assert.equal(await page.locator('.bench').evaluate(n => n.inert), false);
  });

  await check("coals-two-care-and-comments", async page => {
    await init(page);
    await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      delete cs.tournamentFormat; // 旧規定の12g・調整2回。新規試合の1回調整は ch1_vote_style で確認。
      await T.open(cs);
      await T.steps.stepPlace(cs);
    });
    assert.equal(await page.locator('[data-test="opt-triangle"]').count(), 0);
    assert.equal(await page.locator('[data-test="opt-four"]').count(), 0);
    assert.equal(await page.locator('[data-test="opt-mixed"]').count(), 0);
    assert.deepEqual(await page.evaluate(() => cs.coalTypes), Array(3).fill("flat_charcoal"));
    await page.evaluate(() => {
      Object.assign(T.core.state.flags, { _coal_cube_learned: true, _coal_four_unlocked: true, _coal_mix_unlocked: true });
      T.core.state.owned.push("cube_charcoal");
      T.core.state.coalStock = { ...T.core.state.coalStock, cube_charcoal: 36 }; // 炭は在庫の個数で持つ（COAL01）。キューブ炭を1箱
      // キューブ炭を4個載せられるのは、口の広いリッドだけ
      Object.assign(cs.equip, { charcoal: "cube_charcoal", bowl: "hagal_80beat", hms: "tanukish_lid" });
      window.placement = T.steps.stepPlace(cs);
    });
    await page.locator('[data-test="opt-four"]').click();
    await page.evaluate(() => window.placement);
    assert.equal(await page.locator('[data-test="opt-mixed"]').count(), 0);
    assert.deepEqual(await page.evaluate(() => cs.coalTypes), Array(4).fill("cube_charcoal"));
    await page.evaluate(async () => {
      T.session.craftTest.auto = "good";
      await T.heat.runHeat(cs);
      cs.mix = { blueberry: 9, mint: 3 }; cs.mixInfo = T.steps.evaluateMix(cs); cs.pack = "normal"; cs.water = 0.5;
      cs.holes = { score: 95, outerEven: .95, innerExcess: 0, outer: 24, middle: 0, inner: 0 };
      cs.steam = { score: 100, seconds: 480, temp: .54 }; cs.steamSeconds = 480;
      await T.pull.runPull(cs);
      await T.pull.runCare(cs, { round: 1 });
      window.firstCare = JSON.stringify(cs.careHistory[0]);
      await T.pull.runCare(cs, { round: 2 });
      T.session.craftTest.auto = null;
      T.score.finalize(cs);
      T.broadcast.clearComments();
      T.broadcast.burst(cs, "perfect", 4);
    });
    const data = await page.evaluate(() => ({ picks: cs.heat.picks.length, history: cs.careHistory, first: firstCare,
      parts: cs.parts, arcade: cs.arcade.parts, failed: cs.failed }));
    assert.equal(data.picks, 4);
    assert.equal(data.history.length, 2);
    assert.equal(JSON.stringify(data.history[0]), data.first, "Second care overwrote first care");
    const cubeCooling = .92, lidCooling = .74; // キューブ炭と、冷めにくいファンネル＋リッド
    assert(Math.abs(data.history[1].startTemp - Math.max(.14, data.history[0].temp - .075 * cubeCooling * lidCooling)) < 1e-9);
    assert.equal(data.parts.care1, data.history[0].score);
    assert.equal(data.parts.care2, data.history[1].score);
    assert(data.arcade.care1 && data.arcade.care2);
    assert(!data.failed);
    await page.waitForTimeout(800);
    const lane = await page.locator('.bc-lane').evaluate(n => {
      const r = n.getBoundingClientRect(), stage = document.getElementById("stage").getBoundingClientRect();
      return { width: r.width / stage.width, pointer: getComputedStyle(n).pointerEvents, count: n.children.length };
    });
    assert(lane.width > .95 && lane.count > 0 && lane.count <= 4);
    assert.equal(lane.pointer, "none");
    // 工程間の矢印はセル外へ描く。ラベル自体とヘッダー全体の収まりを確認する。
    await assertCraftProgress(page);
    await page.evaluate(() => { T.broadcast.clearComments(); T.broadcast.burst(cs, "perfect", 4); T.broadcast.clearComments(); });
    await page.waitForTimeout(900);
    assert.equal(await page.locator('.nico').count(), 0, "Old comments leaked after fast transition");
  });

  // #3558 項目3: 吸い出しの結果確認で流れるコメントが、ゾーンラベル（上げ吸い／下げ吸い）に重ならない。
  // コメントは .bc-lane の clip-path で切り取られるので、ラベル矩形（帯座標）が多角形の外にあることを幾何で確かめる。
  await check("pull-label-comment-clearance", async page => {
    await init(page);
    await page.evaluate(async () => {
      window.cs = T.session.newSession("tournament");
      await T.open(cs);
      cs.mix = { blueberry: 9, mint: 3 }; cs.mixInfo = T.steps.evaluateMix(cs); cs.pack = "normal"; cs.water = 0.5;
      cs.holes = { score: 95, outerEven: .95, innerExcess: 0, outer: 24, middle: 0, inner: 0 };
      cs.steam = { score: 100, seconds: 480, temp: .54 }; cs.steamSeconds = 480;
      window.pullPromise = T.pull.runPull(cs); // 入力待ちのままにしてラベルを表示させ続ける
    });
    await page.locator(".pull-zone-label.l-up").waitFor();
    await page.evaluate(() => T.broadcast.completed(cs, "pull", 95));
    await page.locator('.nico[data-row="0"]').waitFor();
    const geo = await page.evaluate(() => {
      const lane = document.querySelector(".bc-lane");
      const lr = lane.getBoundingClientRect();
      const rel = (r) => ({ x: r.x - lr.x, y: r.y - lr.y, w: r.width, h: r.height });
      return {
        lane: { w: lr.width, h: lr.height },
        clip: getComputedStyle(lane).clipPath,
        up: rel(document.querySelector(".pull-zone-label.l-up").getBoundingClientRect()),
        down: rel(document.querySelector(".pull-zone-label.l-down").getBoundingClientRect()),
        row0: rel(document.querySelector('.nico[data-row="0"]').getBoundingClientRect()),
      };
    });
    assert(geo.clip.startsWith("polygon("), `bc-lane has no clip polygon: ${geo.clip}`);
    const coord = (token, dim) => {
      const calc = token.match(/^calc\(100% - ([\d.]+)px\)$/);
      if (calc) return dim - Number(calc[1]);
      if (token.endsWith("%")) return dim * Number(token.slice(0, -1)) / 100;
      return Number(token.replace("px", ""));
    };
    const poly = geo.clip.slice("polygon(".length, -1).split(",").map((point) => {
      const tokens = point.trim().match(/calc\([^)]*\)|\S+/g);
      return [coord(tokens[0], geo.lane.w), coord(tokens[1], geo.lane.h)];
    });
    const inside = (x, y) => {
      let isIn = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) isIn = !isIn;
      }
      return isIn;
    };
    // 前提: 1行目のコメント帯はラベルの高さ帯と重なっている（重ならないなら検査自体が無意味）
    assert(geo.row0.y < geo.up.y + geo.up.h && geo.row0.y + geo.row0.h > geo.up.y, "row0 does not cross the label band");
    for (const [name, r] of [["l-up", geo.up], ["l-down", geo.down]]) {
      const samples = [
        [r.x + 1, r.y + 1], [r.x + r.w - 1, r.y + 1], [r.x + 1, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1],
        [r.x + r.w / 2, r.y + r.h / 2], [r.x + r.w / 2, r.y + 1], [r.x + r.w / 2, r.y + r.h - 1],
      ];
      for (const [x, y] of samples) assert(!inside(x, y), `${name} label point (${x}, ${y}) is inside the comment lane clip`);
    }
  });

  await check("preparation-reserves-price-and-practices-announced-mix", async page => {
    await init(page);
    await page.evaluate(() => {
      T.core.state.money = 1700; T.core.state.day = 7;
      window.preparing = T.preparation.prepareFlavorStock();
    });
    const button = id => page.locator(`[data-test="${id}"]`);
    await button("prep-flavor-blueberry").click();
    await page.locator('[data-tab="kuji"]').click();
    assert(await button("kuji-g1000").isDisabled(), "くじで指定品代を使わない");
    await page.locator('[data-tab="flavor"]').click();
    await button("buy-mint").click();
    assert(await button("shop-checkout").isDisabled(), "ほかの葉で指定品代を使わない");
    await button("minus-mint").click();
    await button("buy-blueberry").click(); await button("shop-checkout").click(); await button("shop-leave").click();
    await page.evaluate(() => window.preparing);
    assert.equal(await page.evaluate(() => T.core.state.money), 0, "所持金で足りるときは経費にしない");
    await page.evaluate(async () => {
      window.cs = T.session.newSession("rehearsal"); cs.practiceKind = "midcheck"; await T.open(cs);
      window.mixing = T.steps.stepMix(cs);
    });
    await button("mix-ok").click(); await page.evaluate(() => window.mixing);
    assert.deepEqual(await page.evaluate(() => cs.mix), { blueberry: 10, mint: 2 });
  });

  await check("preparation-low-money-stock-and-save", async page => {
    await init(page);
    await page.evaluate(() => {
      T.core.state.money = 0; T.core.state.day = 7;
      T.core.state.flavorStock.lemon = 1;
      T.core.state.flavors.push("lemon");
      window.preparing = T.preparation.prepareFlavorStock();
    });
    // #2213 B08: レモンの立て替えは無くなった。練習用の香りとして自分で選んで仕入れる。
    await page.locator('[data-test="prep-flavor-lemon"]').click();
    await page.locator('[data-test="shop-leave"]').click();
    assert.equal(await page.locator('.shop').count(), 1, "Insufficient stock could leave preparation");
    await page.locator('.shop-row.errand [data-test="buy-lemon"]').click();
    await page.locator('[data-test="shop-checkout"]').click();
    await page.locator('[data-test="shop-leave"]').click();
    await page.evaluate(() => window.preparing);
    const prepared = await page.evaluate(() => ({ money: T.core.state.money, stock: T.core.state.flavorStock.lemon, flavor: T.core.state.flags._prep_flavor }));
    assert.deepEqual(prepared, { money: 0, stock: 51, flavor: "lemon" });
    await page.evaluate(async () => {
      window.cs = T.session.newSession("rehearsal"); await T.open(cs);
      window.mixing = T.steps.stepMix(cs);
    });
    await page.locator('[data-test="mix-ok"]').click();
    await page.evaluate(() => window.mixing);
    assert.deepEqual(await page.evaluate(() => cs.mix), { lemon: 10, mint: 2 });
    assert.equal(await page.evaluate(() => T.core.state.flavorStock.lemon), 51);
    await page.evaluate(async () => {
      T.session.craftTest.auto = "good";
      await T.practice.runCarePractice({ kind: "midweek" }); T.core.save();
    });
    await page.reload(); await page.locator('[data-test="title-new"]').waitFor();
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.load(); });
    const record = await page.evaluate(() => __remake.state.flags._craft_practice_runs.at(-1));
    assert.equal(record.day, 7); assert.equal(record.kind, "midweek");
    assert.equal(record.scope, "care"); assert.equal(record.success, true); assert.equal(record.served, false);
    assert.deepEqual(record.mix, { lemon: 10, mint: 2 }); assert.equal(record.adjustments, 2);
    assert.deepEqual(record.scores, {}); assert.equal(record.careScores.length, 2);
  });

  for (const [label, viewport, mobile] of [
    ["desktop", { width: 1280, height: 720 }, false],
    ["landscape", { width: 844, height: 390 }, true],
    ["portrait", { width: 390, height: 844 }, true],
  ]) await check(`results-${label}`, async page => {
    await init(page);
    await page.evaluate(() => {
      ["naru", "adam", "minto", "sensu", "uezono", "dr_charcoal"].forEach(T.core.markMet);
      window.cs = { mix: { blueberry: 10, mint: 2 }, total: 84.4, parts: { holes: 95, heat: 100, shisha: 78, care1: 86, care2: 91 }, arcade: { total: 92340 }, bonusNotes: ["前日リハーサルの手応え"] };
    });
    if (label === "desktop") {
      await page.evaluate(() => { window.countdown = T.result.resultCountdown(cs, "premium"); });
      await page.locator('[data-test="result-count"]').waitFor();
      await assertFits(page, '.count-screen .tournament-heading, .rc-ring, .rc-pray, .rc-card');
      await capture(page, "result-count");
      await page.evaluate(async () => { await countdown; (await import("./js/core/ui.js")).retireScreen(); });
    }
    await page.evaluate(() => {
      window.standingsDone = false;
      window.standings = T.result.showStandings(3, 88).then(() => { window.standingsDone = true; });
    });
    await page.locator('[data-test="standings"].show').waitFor();
    await assertFits(page, '.standings, .sd-row, .sd-status, [data-test="standings-next"]');
    const interim = await page.locator('[data-test="standings"]').evaluate(board => ({
      judges: Object.fromEntries([...board.querySelectorAll('.judge-chip')].map(chip =>
        [chip.dataset.judge, {spent:Number(chip.dataset.spent),left:chip.querySelector('.judge-left').textContent}])),
      points: Object.fromEntries([...board.querySelectorAll('.sd-row')].map(row =>
        [row.dataset.id, parseInt(row.querySelector('.sd-points').textContent,10)])),
    }));
    assert.deepEqual(interim.judges, {
      uezono:{spent:7,left:'投入 7 ／ 残り 3'},
      dr_charcoal:{spent:6,left:'投入 6 ／ 残り 4'},
      sensu:{spent:0,left:'10点を保留中'},
    });
    assert.deepEqual(interim.points,{adam:5,naru:3,minto:2,hajime:3});
    // The second feed line starts after a 0.5s delay and slides in for 0.5s.
    // Measure its settled layout, not its temporarily translated overflow.
    await page.waitForTimeout(1100);
    await assertFits(page,'.standings .judge-panel, .standings .judge-chip, .standings .judge-left, .standings .sd-feed-lines');
    if (label !== "portrait") {
      await page.waitForTimeout(3100); // Past the former 3.6s automatic dismissal.
      assert.equal(await page.evaluate(() => window.standingsDone), false);
      assert(await page.locator('[data-test="standings"].show:not(.out)').isVisible());
      assert.equal(await page.locator('.sd-feed-lines > div').count(), 2);
    }
    const paint = await page.locator('.standings .rank-medal').evaluateAll(nodes => nodes.map(n => {
      const s = getComputedStyle(n); return { image: s.backgroundImage, size: s.backgroundSize,
        position: s.backgroundPosition, repeat: s.backgroundRepeat, clip: s.clipPath };
    }));
    assert(paint.length > 0);
    for (const medal of paint) {
      assert.match(medal.image, /medal-(gold|silver|bronze|plain)\.webp/);
      assert.equal(medal.size, 'contain'); assert.equal(medal.position, '50% 50%');
      assert.equal(medal.repeat, 'no-repeat'); assert.equal(medal.clip, 'none');
    }
    assert.equal(await page.locator('.standings .sd-board').evaluate(n => getComputedStyle(n).backgroundImage), 'none');
    const decorations = await page.locator('.standings .sd-row').evaluateAll(nodes => nodes.map(n => {
      const s = getComputedStyle(n); return [s.borderTopColor, s.boxShadow];
    }));
    assert(decorations.every(([border, shadow]) => border === 'rgba(0, 0, 0, 0)' && shadow === 'none'));
    assert(await page.locator('.standings .sd-board').evaluate(n => {
      const legend = n.querySelector('.judge-legend').getBoundingClientRect();
      return legend.bottom <= n.querySelector('.sd-rows').getBoundingClientRect().top;
    }), 'Judge legend overlaps the ranking rows');
    await capture(page, `standings-${label}`);
    await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/night-standings-${viewport.width}x${viewport.height}.png` });
    if (label === "portrait") {
      // Keep the portrait layout checks, then follow the guide to rotate before tapping.
      assert(await page.locator("#rotate-hint").isVisible());
      await page.setViewportSize({ width: 844, height: 390 });
      await page.locator("#rotate-hint").waitFor({ state: "hidden" });
    }
    if (mobile) await page.locator('[data-test="standings-next"]').tap();
    else await page.locator('[data-test="standings-next"]').click();
    await page.evaluate(() => window.standings);
    assert.equal(await page.locator('[data-test="standings"], .fx-dim').count(), 0);
    if (label === "portrait") await page.setViewportSize(viewport);
    await page.evaluate(() => { window.cut = T.result.sensuCutin(1); });
    await page.locator('.nc-cut.show').waitFor();
    await page.waitForTimeout(550);
    await assertFits(page, '.sui-cut, .nc-row, .nc-cut');
    await capture(page, `sensu-${label}`);
    await page.evaluate(() => window.cut);
    await page.evaluate(() => { window.finalResult = T.result.resultTable(cs, 1); });
    await page.locator('[data-test="result-next"]').waitFor();
    await page.waitForTimeout(550);
    await assertFits(page, '.result-table, .rt-layout, .rt-row, .rt-detail, [data-test="result-next"]');
    await capture(page, `result-${label}-top`);
    const scroll = page.locator('.rt-detail-scroll');
    assert.equal(await scroll.getAttribute("tabindex"), "0");
    const deductions = page.locator('.rt-judge-deduction');
    assert.equal(await deductions.count(), 3);
    for (const line of await deductions.all()) {
      await line.scrollIntoViewIfNeeded();
      await assertFits(page, `.rt-judge-deduction[data-judge="${await line.getAttribute("data-judge")}"]`);
      assert(await line.evaluate(node => {
        const card = node.closest('.rt-detail-scroll').getBoundingClientRect();
        const text = node.getBoundingClientRect();
        return text.top >= card.top - 1 && text.bottom <= card.bottom + 1;
      }), "Each deduction must be readable inside the scroll area");
    }
    await page.locator('.rt-detail-scroll button').last().scrollIntoViewIfNeeded();
    await assertFits(page, '.rt-detail, .rt-detail-scroll button');
    await capture(page, `result-${label}-bottom`);
    const labels = await page.locator('.rt-part > span').allTextContents();
    assert.deepEqual(labels, ["穴あけ", "炭焼き", "完成品", "調整1回目", "調整2回目", "総合"]);
    assert.match(await page.locator('.rt-judge-comment').innerText(), /上園「.+」/);
    assert.equal(await page.locator('.arcade-score, [data-test="result-score"], .rt-meter').count(), 0);
    assert.equal(await page.locator('.rt-row.me .rt-rank').textContent(), "1位");
    const finalVotes = await page.locator('.rt-row').evaluateAll(rows => Object.fromEntries(rows.map(row =>
      [row.dataset.id,{points:parseInt(row.querySelector('.rt-pt').textContent,10),votes:row.querySelector('.rt-votes').textContent}])));
    assert.deepEqual(finalVotes,{
      naru:{points:5,votes:'上園 2 · 博士 3 · 千翠 0'},
      adam:{points:5,votes:'上園 2 · 博士 3 · 千翠 0'},
      minto:{points:3,votes:'上園 2 · 博士 1 · 千翠 0'},
      hajime:{points:17,votes:'上園 4 · 博士 3 · 千翠 10'},
    });
    for(const [id,points] of Object.entries(interim.points))assert(finalVotes[id].points>=points,`${id}: displayed allocated points returned`);
    await assertFits(page,'.rt-name, .rt-votes, .rt-pt');
  }, { viewport, isMobile: mobile, hasTouch: mobile });

  for (const [round, key] of [[1, "Enter"], [2, "Space"]]) await check(`standings-round${round}-${key}`, async page => {
    await init(page);
    await page.evaluate(async round => {
      T.core.markMet("uezono");
      // Build the real VN controls without starting a scene, then use their
      // normal handlers to leave AUTO/SKIP enabled while reading the board.
      await T.vn.play({ dialogue_id: "__standings_controls", lines: [] }, { signal: AbortSignal.abort() });
      T.core.config.autoSpeed = 3;
      T.standingsMode = round === 1 ? "vn-auto" : "vn-skip";
      document.querySelector(`[data-test="${T.standingsMode}"]`).click();
      T.beforeStandings = JSON.stringify(T.core.state);
      T.standingsDone = false;
      T.standings = T.result.showStandings(round, 60).then(() => { T.standingsDone = true; });
    }, round);
    const next = page.locator('[data-test="standings-next"]');
    await next.waitFor({ state: "visible" });
    // 票が入る演出（TSH02）の間は「次へ」を押せない。会話の AUTO/SKIP は演出も板も飛ばさない。
    assert.equal(await next.isDisabled(), true, "次へ is locked while the votes are being cast");
    await page.locator('[data-test="standings"][data-ceremony="done"]').waitFor();
    await page.waitForTimeout(4200);
    assert.equal(await page.evaluate(() => T.standingsDone), false, "VN AUTO/SKIP cannot dismiss standings");
    assert.equal(await page.evaluate(() => document.querySelector(`[data-test="${T.standingsMode}"]`).getAttribute("aria-pressed")), "true");
    assert.equal(await next.evaluate(button => document.activeElement === button), true);
    assert.equal(await next.evaluate(button => getComputedStyle(button).pointerEvents), "auto");
    await assertFits(page, '[data-test="standings"], .sd-feed-lines, [data-test="standings-next"]');
    await page.keyboard.press(key);
    await page.evaluate(() => T.standings);
    assert.equal(await page.locator('[data-test="standings"], .fx-dim').count(), 0);
    assert(await page.evaluate(() => JSON.stringify(T.core.state) === T.beforeStandings));
    await page.evaluate(() => document.querySelector(`[data-test="${T.standingsMode}"]`).click());
  });

  // 票が入る演出（TSH02）: 入れる前の値から始まり、審査員ごとに票が入って、入れた後の値で終わる。板を押すと早送り。
  const startVoteBoard = page => page.evaluate(async () => {
    const votes = await import("./js/craft/ch1-votes.js");
    // 順位表は大会のCSS（遅延バンドル）を読んでから板を組む。先に読んでおき、開いた瞬間を同期で確かめる
    await (await import("./js/minigames/minigame-styles.js")).withMinigameStyles("tournament");
    ["naru", "adam", "minto", "sensu", "uezono", "dr_charcoal"].forEach(T.core.markMet);
    window.cs = { mix: { lemon: 8, mint: 4 }, holes: { score: 93 }, heat: { score: 95 },
      stats: { aroma: 88, taste: 86, heatStability: 84, burnRisk: 14, draw: 82, smoke: 85, craftQuality: 88, duration: 80 },
      pull: { score: 92, attack: true }, careHistory: [{ score: 99, attack: true }, { score: 104, attack: true }], care: { score: 99 },
      parts: { holes: 93, heat: 95, shisha: 88, care1: 99, care2: 96 }, total: 92 };
    window.attempt = { rulesVersion: 2 };
    votes.beginCh1Votes(attempt, { style: "sakurai" });
    votes.castCh1Votes(attempt, 0, cs);
    const sum = table => Object.fromEntries(votes.CH1_CONTESTANTS.map(id =>
      [id, attempt.voteAttempt.baseVotes[id] + votes.CH1_JUDGES.reduce((n, judge) => n + table[judge][id], 0)]));
    const spent = table => Object.fromEntries(votes.CH1_JUDGES.map(judge => {
      const n = Object.values(table[judge]).reduce((sum, points) => sum + points, 0);
      return [judge, [n, n, `投入 ${n} ／ 残り ${10 - n}`]];
    }));
    const before = sum(attempt.voteAttempt.votes), beforeSpent = spent(attempt.voteAttempt.votes);
    window.standingsDone = false;
    // 票は showStandings の先頭で同期して確定する。
    window.standings = T.result.showStandings(2, 90, cs, attempt).then(() => { window.standingsDone = true; });
    return { before, beforeSpent, after: sum(attempt.voteAttempt.votes), afterSpent: spent(attempt.voteAttempt.votes),
      opensWithSting: !!document.querySelector(".ts-sting") };
  });
  const boardPoints = page => page.locator('[data-test="standings"] .sd-row').evaluateAll(rows =>
    Object.fromEntries(rows.map(row => [row.dataset.id, parseInt(row.querySelector('.sd-points').textContent, 10)])));
  const boardSpent = page => page.locator('[data-test="standings"] .judge-chip').evaluateAll(chips =>
    Object.fromEntries(chips.map(chip => [chip.dataset.judge, [Number(chip.dataset.spent), chip.querySelectorAll('.judge-pips .on').length, chip.querySelector('.judge-left').textContent]])));
  for (const mode of ["plays-through", "tap-skips", "key-skips", "reduced-motion"]) await check(`vote-ceremony-${mode}`, async page => {
    await init(page);
    const expected = await startVoteBoard(page);
    assert.notDeepEqual(expected.before, expected.after, "The round must move points");
    const board = page.locator('[data-test="standings"]');
    const next = page.locator('[data-test="standings-next"]');
    await board.and(page.locator('.show')).waitFor();
    assert.equal(expected.opensWithSting, mode !== "reduced-motion", "The heading band is created when the vote opens");
    if (mode === "reduced-motion") {
      // 動きを減らす設定では、票の動き・見出しの帯を出さず、最後の値をすぐ出す。
      await board.and(page.locator('[data-ceremony="done"]')).waitFor({ timeout: 1000 });
      assert.equal(await page.locator('.ts-sting, .ts-token, .ts-plus').count(), 0);
    } else {
      assert.equal(await board.getAttribute("data-ceremony"), "running");
      assert.deepEqual(await boardPoints(page), expected.before, "The board starts from the points before this round");
      assert.deepEqual(await boardSpent(page), expected.beforeSpent);
      assert.equal(await next.isDisabled(), true);
      if (mode === "plays-through") {
        // 審査員の番が来ると札が前に出て、票の粒が飛ぶ。
        await page.locator('.judge-chip.ts-casting').first().waitFor();
        await page.locator('.ts-token').first().waitFor({ state: "attached" });
      } else {
        await page.waitForTimeout(1500);
        assert.equal(await board.getAttribute("data-ceremony"), "running");
        if (mode === "tap-skips") await board.locator('.tournament-heading h1').click();
        else await page.keyboard.press("Enter");
      }
      await board.and(page.locator('[data-ceremony="done"]')).waitFor({ timeout: mode === "plays-through" ? 12000 : 1000 });
      assert.equal(await page.evaluate(() => window.standingsDone), false, "Skipping the ceremony does not dismiss the board");
    }
    assert.deepEqual(await boardPoints(page), expected.after);
    assert.deepEqual(await boardSpent(page), expected.afterSpent);
    assert.equal(await page.locator('.ts-token, .judge-chip.ts-casting, .ts-wait').count(), 0, "No ceremony leftovers");
    // 並びは点の多い順。「次へ」は出そろってから押せる。
    const order = await board.locator('.sd-row').evaluateAll(rows => rows
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(row => parseInt(row.querySelector('.sd-points').textContent, 10)));
    assert.deepEqual(order, order.slice().sort((a, b) => b - a));
    await next.and(page.locator(':enabled')).waitFor();
    assert.equal(await next.evaluate(button => document.activeElement === button), true);
    await assertFits(page, '.standings, .sd-row, .sd-status, [data-test="standings-next"], .standings .judge-chip');
    await capture(page, `vote-ceremony-${mode}`);
    await page.keyboard.press("Enter");
    await page.evaluate(() => window.standings);
    assert.equal(await page.locator('[data-test="standings"], .fx-dim, .ts-token').count(), 0);
  }, mode === "reduced-motion" ? { reducedMotion: "reduce" } : {});

  // 同率首位の選手だけで決選。タップ、通常停止、動きを減らす設定で、同じ確定順位を発表する。
  for (const mode of ["spin", "skip", "still", "normal"]) await check(`final-runoff-${mode}`, async page => {
    const saved = await page.evaluate(async mode => {
      const core = await import("./js/core/state.js"), votes = await import("./js/craft/ch1-votes.js");
      const result = await import("./js/craft/result.js");
      core.newGame();
      ["naru", "adam", "minto"].forEach(core.markMet);
      const [a, b, c, d, e] = mode === "normal" ? [90, 90, 90, 90, 90] : mode === "spin" ? [100, 73, 89, 100, 99] : [67, 83, 100, 88, 86];
      const cs = { holes: { score: a }, heat: { score: b }, stats: { craftQuality: c },
        careHistory: [{ score: d }, { score: e }], total: (a + b + c + d + e) / 5 };
      window.attempt = { rulesVersion: 2 };
      const p = votes.beginCh1Votes(attempt, { closeRace: mode !== "still" });
      for (let i = 0; i < 4; i++) votes.castCh1Votes(attempt, i, cs);
      const before = JSON.stringify(attempt);
      window.countdown = result.resultCountdown(cs, result.outcomeOf(cs.total, p.result.rank).kind, attempt);
      return { before, winner: p.result.rows[0].id };
    }, mode);
    const wheel = page.locator('[data-test="result-count"].rf');
    if (mode !== "still") {
      await wheel.and(page.locator('[data-reveal="spin"]')).waitFor();
      const full = mode === "normal";
      assert.equal(await wheel.getAttribute("data-kind"), full ? "tournament" : "runoff");
      assert.equal(await wheel.locator(".rf-seat img").count(), full ? 12 : 8);
      for (const id of full ? ["naru", "adam", "minto", "hajime"] : ["adam", "hajime"]) {
        assert.equal(await wheel.locator(`.rf-seat[data-id="${id}"]`).count(), full ? 3 : 4);
      }
      if (mode === "skip") await wheel.locator(".rf-skip").tap();
    }
    await wheel.and(page.locator('[data-reveal="winner"]')).waitFor();
    assert.equal(await wheel.getAttribute("data-winner"), saved.winner);
    const hit = wheel.locator(".rf-hit");
    assert.equal(await hit.count(), 1);
    assert.equal(await hit.getAttribute("data-id"), saved.winner);
    const face = await hit.locator(".rf-face").boundingBox(), pointer = await wheel.locator(".rf-pointer").boundingBox();
    assert(Math.abs(face.x + face.width / 2 - pointer.x - pointer.width / 2) < 1.5 && pointer.y + pointer.height < face.y);
    await capture(page, `runoff-${mode}`);
    await page.keyboard.press("Enter");
    await page.evaluate(() => window.countdown);
    assert.equal(await page.evaluate(() => JSON.stringify(attempt)), saved.before);
  }, { viewport: mode === "skip" ? { width: 320, height: 568 } : { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: mode === "still" ? "reduce" : "no-preference",
    pageEntry: baseURL + "?look=vertical&verticalOnly=1", pageReadySelector: '[data-test="vt-title-new"]' });

  // 本編のなる戦の引き分け・旧記録・失敗は発表しない。地図の常連投票は同数も決選で決める。
  for (const small of [true, false]) await check(`duel-wheel-${small ? "touch" : "still"}`, async page => {
    const saved = await page.evaluate(async small => {
      const core = await import("./js/core/state.js"), map = await import("./js/daily/rival-battle.js");
      const { playDuelResult } = await import("./js/chapters/battle-versus.js");
      const { judgeNaruMatch, NARU_MATCH_BASELINE } = await import("./js/chapters/naru-match.js");
      core.newGame();
      const before = JSON.stringify(core.state), current = () => true;
      const craft = score => ({ holes: { score }, heat: { score }, careHistory: [{ score }, { score }] });
      for (const diff of [-3, 0, 3]) {
        const story = judgeNaruMatch(craft(NARU_MATCH_BASELINE.total + diff));
        if (story.result !== "draw") throw Error("本編のなる戦の引き分け判定が変化");
        await playDuelResult("naru", story, current);
      }
      for (const who of Object.keys(map.RIVAL_BATTLE_BASE)) {
        for (const diff of [-3, 0, 3]) {
          const score = map.rivalBaseline(who) + diff;
          const m = map.judgeRivalBattle(craft(score), { craftQuality: score }, who);
          const { hajime, rival, abstain } = m.counts;
          if (abstain < 2 || m.runoff !== (hajime === rival) || !["win", "lose"].includes(m.result)
            || (!m.runoff && (m.result === "win") !== (hajime > rival))) throw Error(`常連投票の決着が不正: ${who}`);
        }
        await playDuelResult(who, { result: "draw" }, current);
        await playDuelResult(who, map.judgeRivalBattle({ failed: true }, null, who), current);
        await playDuelResult(who, { result: "win" }, () => false);
        if (document.querySelector(".rf")) throw Error("勝者のない試合で発表画面を表示");
      }
      const who = small ? "master_hookah" : "naru", score = map.rivalBaseline(who) + (small ? -4 : 4);
      const match = map.judgeRivalBattle(craft(score), { craftQuality: score }, who);
      window.duelResult = playDuelResult(who, match, current);
      return { before, who, winner: small ? who : "hajime" };
    }, small);
    const wheel = page.locator('.rf[data-kind="duel"]');
    if (small) {
      await page.locator('.rf[data-reveal="spin"]').waitFor();
      await wheel.locator(".rf-skip").tap();
    }
    await page.locator('.rf[data-reveal="winner"]').waitFor();
    assert.equal(await wheel.locator(".rf-hit").getAttribute("data-id"), saved.winner);
    assert.equal(await wheel.locator("h1").innerText(), "勝者発表");
    assert.equal(await wheel.locator(".rf-banner span").innerText(), "勝者");
    for (const id of [saved.who, "hajime"]) assert.equal(await wheel.locator(`.rf-seat[data-id="${id}"]`).count(), 4);
    await wheel.locator("img").evaluateAll(images => Promise.all(images.map(i => i.decode())));
    await capture(page, `duel-win-${saved.winner}`);
    await page.touchscreen.tap(140, 215);
    await page.evaluate(() => window.duelResult);
    assert.equal(await wheel.count(), 0);

    const tied = await page.evaluate(async small => {
      const { judgeRivalBattle, rivalBaseline } = await import("./js/daily/rival-battle.js");
      const { playDuelResult } = await import("./js/chapters/battle-versus.js");
      const match = chapter => {
        // 常連は甘い香り・軽さ・一口目の3人になる。一口目82点は好みの加減なしで、出来が並べば見送る（#6292）
        const state = { chapter, day: 8, growth: { level: 5 }, weatherSeed: 1272 };
        const score = rivalBaseline("naru", state);
        const cs = { holes: { score }, heat: { score }, careHistory: [{ score }, { score }],
          pull: { score: 82, impression: { sweetness: small ? 1 : 4.5 } } };
        return judgeRivalBattle(cs, { craftQuality: score, drawFeel: small ? "軽い" : "普通" }, "naru", state);
      };
      // 第1章のなるは出来の差だけで決まる（#5938）。出来が並べば、好みで票は割れず3人とも見送る
      const first = match(1).counts;
      if (first.hajime || first.rival || first.abstain !== 3) throw Error(`第1章のなるの同点で票が割れた: ${JSON.stringify(first)}`);
      const m = match(3);
      window.duelResult = playDuelResult("naru", m, () => true).then(() => m);
      return m;
    }, small);
    assert.equal(tied.runoff, true);
    assert.deepEqual(tied.counts, small ? { hajime: 1, rival: 1, abstain: 1 } : { hajime: 0, rival: 0, abstain: 3 });
    if (small) await wheel.locator(".rf-skip").tap();
    await page.locator('.rf[data-reveal="winner"]').waitFor();
    assert.equal(await wheel.locator("h1").innerText(), "決選ルーレット");
    assert.equal(await wheel.locator(".rf-hit").getAttribute("data-id"), tied.result === "win" ? "hajime" : "naru");
    await capture(page, `duel-runoff-${small ? "touch" : "still"}`);
    await wheel.tap();
    assert.deepEqual(await page.evaluate(() => window.duelResult), tied);
    assert.equal(await page.evaluate(async () => JSON.stringify((await import("./js/core/state.js")).state)), saved.before);
  }, { viewport: small ? { width: 320, height: 568 } : { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: small ? "no-preference" : "reduce",
    pageEntry: baseURL + "?look=vertical&verticalOnly=1", pageReadySelector: '[data-test="vt-title-new"]' });

  // 第1章の縦の結果発表。4人のルーレット、最後の投票、優勝演出、順位表を同じ試合で照合する。
  await check("final-vote-and-splash-touch", async page => {
    await init(page);
    await startVoteBoard(page);
    const skip = page.locator('dialog.judge-ballot[open] .ballot-skip');
    await skip.tap();
    await page.locator('[data-test="standings-next"]:enabled').tap();
    const { result, lastRound } = await page.evaluate(async () => {
      await window.standings;
      const votes = await import("./js/craft/ch1-votes.js");
      for (const round of [2, 3]) votes.castCh1Votes(attempt, round, cs);
      window.countdown = T.result.resultCountdown(cs, "win", attempt);
      return { result: attempt.voteAttempt.result, lastRound: attempt.voteAttempt.finalVotes };
    });
    assert.equal(result.rank, 1);
    const wheel = page.locator('[data-test="result-count"].rf');
    await wheel.locator('.rf-skip').tap();
    await wheel.and(page.locator('[data-reveal="winner"]')).waitFor();
    assert.equal(await wheel.getAttribute("data-kind"), "tournament");
    assert.equal(await wheel.locator(".rf-seat img").count(), 12);
    for (const { id } of result.rows) assert.equal(await wheel.locator(`.rf-seat[data-id="${id}"]`).count(), 3);
    assert.equal(await wheel.locator(".rf-hit").count(), 1);
    assert.equal(await wheel.locator(".rf-hit").getAttribute("data-id"), result.rows[0].id);
    await capture(page, "count-finalists-touch");
    await wheel.tap();
    await page.evaluate(async () => { await countdown; (await import("./js/core/ui.js")).retireScreen(); window.cut = T.result.sensuCutin(1, attempt); });
    const final = page.locator('[data-test="final-vote"]');
    await final.and(page.locator('.show')).waitFor();
    // 縦専用では、背後の集計表はすでに千翠の最後の1点を除いた状態。
    // 実際に表示される投票ダイアログで最終審査の開始点と審査員を確認する。
    const ballot = page.locator("dialog.judge-ballot[open]");
    const opening = await ballot.locator(".ballot-lane").evaluateAll(rows => Object.fromEntries(
      rows.map(row => [row.dataset.contestant, Number(row.querySelector(".ballot-score").textContent)])));
    const before4 = Object.fromEntries(result.rows.map(row => [row.id, row.points
      - ["uezono", "dr_charcoal", "sensu"].reduce((n, judge) => n + (lastRound[judge]?.[row.id] || 0), 0)]));
    assert.deepEqual(opening, before4, "The final board starts before the last round's votes");
    assert.deepEqual(await ballot.locator(".ballot-progress li").evaluateAll(nodes => nodes.map(n => n.dataset.judge)),
      ["uezono", "dr_charcoal", "sensu"]);
    await skip.tap();
    await final.tap();
    await page.evaluate(() => window.cut);
    assert.equal(await page.locator('[data-test="final-vote"], .ts-token').count(), 0);
    await page.evaluate(() => { window.finalResult = T.result.resultTable(cs, 1, attempt); });
    const splash = page.locator('[data-test="result-splash"]');
    await splash.and(page.locator('.show')).waitFor();
    assert.equal(await splash.locator('h2').textContent(), "CHAMPION");
    assert.equal(await splash.locator('.ts-crest img').count(), 1);
    assert.equal(await splash.locator('.ts-splash-bust img').count(), 1);
    await page.waitForTimeout(900);
    // 縦の金文字は行の高さより書体の上下余白が大きい。見出し全体の中で文字の実寸を測る。
    await assertFits(page, '[data-test="result-splash"] p, .ts-splash-tap');
    assert(await splash.locator("h2").evaluate(title => {
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect(), box = title.closest(".winner-lockup").getBoundingClientRect();
      return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
        && text.width > 0 && text.height > 0 && text.left >= box.left - 1 && text.right <= box.right + 1
        && text.top >= box.top - 1 && text.bottom <= box.bottom + 1 && title.scrollWidth <= title.clientWidth + 1;
    }), "CHAMPION fits the portrait heading");
    await capture(page, "champion-splash-touch");
    await splash.tap();
    await splash.waitFor({ state: "detached" });
    await page.locator('.result-table.ts-revealed').waitFor();
    await page.locator('[data-tab="standings"]').tap();
    assert.deepEqual(await page.locator('.rt-row').evaluateAll(rows => rows.map(row => [row.dataset.id, parseInt(row.querySelector('.rt-pt').textContent, 10)])),
      result.rows.map(row => [row.id, row.points]));
    // 順位表は左から入る。全員が定位置に着いてから収まりを測る。
    await page.locator(".rt-row").evaluateAll(rows => Promise.allSettled(rows.flatMap(row => row.getAnimations()).map(a => a.finished)));
    await assertFits(page, '.result-table, .vtr-review, .vtr-tabs, .rt-row, [data-test="result-next"]');
    await capture(page, "final-ranking-touch");
    await page.locator('.review-more').tap();
    const review = page.locator('dialog.review[open]');
    await review.locator('.rt-judge-comment').first().waitFor();
    await review.getByRole('button', { name: '閉じる' }).tap();
    await page.locator('[data-test="result-next"]').tap();
    await page.evaluate(() => window.finalResult);
  }, { viewport: portraitOptions.viewport, isMobile: true, hasTouch: true,
    pageEntry: portraitOptions.entry, pageReadySelector: portraitOptions.readySelector });

  await check("standings-load-cancels-old-tournament", async page => {
    await init(page);
    await page.evaluate(() => {
      T.standingsContinued = false;
      T.standings = T.result.showStandings(1, 60).then(() => { T.standingsContinued = true; return null; }, error => error.name);
    });
    await page.locator('[data-test="standings-next"]').waitFor({ state: "visible" });
    await page.evaluate(() => T.core.setState(T.core.newState()));
    assert.equal(await page.evaluate(() => T.standings), "AbortError");
    assert.equal(await page.evaluate(() => T.standingsContinued), false);
    assert.equal(await page.locator('[data-test="standings"], .fx-dim').count(), 0);
  });
});
