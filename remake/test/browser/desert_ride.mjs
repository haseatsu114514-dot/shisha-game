// DESERT RIDE（第4章ドバイ・サンドボード）: 単体ページ（PCの鍵盤・スマホのタッチ・動き軽減）と、
// 第4章の本編接続（デスクで3日話す→砂丘へ→練習→本番→記録→夕日→同じ日は二度行けない→SAVE/LOAD→中断）。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";

// 第4章の本編は iframe の新コース。単体版の旧コースは従来どおり別に検査。
// ヌールとの勝敗を再現できるコースで、実ゲームの操作と時刻だけを自動化する。
async function chapterDunes(page) {
  await page.route("**/sandboard-astra/app.js*", async route => {
    const response = await route.fetch();
    const source = (await response.text())
      .replace('params.get("course")', '"left-bowl"')
      .replace("step(g,input,dt);", 'botStep(g, window.pilotSkill || "expert", {}, dt);')
      .replace("Math.min(.1,(now-last)/1000)", "Math.min(.1,(now-last)/1000)*8");
    await route.fulfill({ response, body: source + '\nimport { botStep } from "./race.js"; window.rideDistance = () => g?.z;' });
  });
  const frame = page.frameLocator(t("sandboard-frame"));
  const action = id => frame.locator(`[data-do="${id}"]`);
  const level = id => frame.locator(`[data-level="${id}"]`);
  async function finish(button, skill) {
    const start = action(button);
    await start.evaluate((node, value) => { window.pilotSkill = value; }, skill);
    await start.click();
    await frame.locator("#play").waitFor();
    await frame.locator(".outcome").waitFor({ timeout: 90000 });
  }
  return { frame, action, level, finish, result: () => frame.locator(".panel").innerText() };
}

const t = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const ride = (page, code) => page.evaluate(code);
const game = page => page.evaluate(() => { const g = window.__desertRide?.game; return g ? { z: g.z, x: g.x, air: g.air, airKind: g.airKind, t: g.t, score: g.score, falls: g.falls, finished: g.finished, hops: g.stats.hops, bigJumps: g.stats.bigJumps } : null; });
const phase = (page, value) => page.waitForFunction(value => document.querySelector('[data-test="desert-ride"]')?.dataset.phase === value, value, { timeout: 90000 });
const autoplayToResult = async (page, skill = "expert", speed = 8) => {
  await phase(page, "run"); // 初回/相手変更の画像準備が終わってから自動操縦を設定する。
  await page.evaluate(([skill, speed]) => { window.__desertRide.autoplay(skill); window.__desertRide.setSpeedUp(speed); }, [skill, speed]);
  await phase(page, "result");
};
const resultText = async page => (await page.locator(t("desert-result")).innerText()).replace(/\s+/g, " ");


// 速度メーター（2026-11-11 作り直し）: 左の針の文字盤と右の数字は重ならない。目盛り・弧・針は文字盤の絵と同じ中心。
// 弧の長さは描く弧と同じ。表示は現実寄りの km/h（出だし約30）。行（メーター・ゲージ・時計）は分かれたまま。
const assertSpeedo = async page => {
  const boxes = await page.locator(t("desert-speedo")).evaluate(node => {
    const rect = selector => node.querySelector(selector).getBoundingClientRect().toJSON();
    const path = node.querySelector(".dr-speedo-fill");
    return {
      box: node.getBoundingClientRect().toJSON(), dial: rect(".dr-speedo-dial"), gauge: rect(".dr-speedo-gauge"), read: rect(".dr-speedo-read"), kmh: rect(".dr-kmh"),
      length: path.getTotalLength(), dash: Number(path.getAttribute("stroke-dasharray")),
    };
  });
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  assert(boxes.read.left >= boxes.dial.right && boxes.kmh.left >= boxes.dial.right, "the number sits beside the dial, never over the needle or arc");
  assert(boxes.kmh.right <= boxes.box.right + 0.5 && boxes.kmh.top >= boxes.box.top - 0.5 && boxes.kmh.bottom <= boxes.box.bottom + 0.5, "the number stays inside the speedometer row");
  assert(mid(boxes.gauge).every((v, i) => Math.abs(v - mid(boxes.dial)[i]) < 1), "ticks, arc and needle share the dial art's centre");
  assert(Math.abs(boxes.length - boxes.dash) < 0.2, "full gauge uses the actual arc length");
  const rows = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    return { dial: rect(".dr-speedo"), bar: rect(".dr-boost-meter"), clock: rect(".dr-clock"), panel: rect(".dr-hud-right"), quit: rect(".dr-quit") };
  });
  assert(rows.dial.bottom <= rows.bar.top && rows.bar.bottom <= rows.clock.top, "dial, boost bar and clock have separate rows");
  assert(rows.quit.bottom <= rows.panel.top && rows.clock.bottom <= rows.panel.bottom, "quit sits above the HUD panel without overlapping the clock");
  const flameLoads = await page.evaluate(() => performance.getEntriesByType("resource").filter(entry => /boost-(aura|burst|spark)\.webp/.test(entry.name)).length);
  assert.equal(flameLoads, 0, "boost does not load the screen-obscuring flame effects");
};

await sourceStageSuite("desert-ride", async check => {
  await check("sandboard-astra-menu-and-practice-audio", async page => {
    const mood = name => page.locator(`.noor[data-expression="${name}"] img`).waitFor();
    await mood("smile");
    await page.locator('[data-do="tip"]').tap();
    await mood("normal");
    assert.match(await page.locator(".talk").innerText(), /隙間/);
    await page.locator('[data-level="hard"]').tap();
    await mood("serious");
    await page.locator('[data-do="tip"]').tap();
    await mood("blush");
    assert.match(await page.locator(".talk").innerText(), /ブースト/);
    const warmed = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter(entry => entry.name.includes("/se/desert_ride/")).map(entry => entry.name));
    assert.deepEqual(warmed, [], "the title does not preload the race sound bank");
    await Promise.all([
      page.waitForRequest("**/assets/audio/se/desert_ride/slide_sand.bgm"),
      page.locator('[data-do="practice"]').tap(),
    ]);
    await page.locator("#lesson").waitFor();
    await page.locator('[data-do="pause"]').tap();
    await page.locator('[data-do="home"]').tap();
    await mood("serious");
  }, { pageEntry: new URL("previews/sandboard-astra/index.html?tier=easy", baseURL).href,
    pageReadySelector: ".conversation", viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  await check("sandboard-astra-cancel-stalled-art", async page => {
    // Hold a required race sheet. Back must cancel it, not just hide the loading screen.
    await page.clock.install();
    const gate = Promise.withResolvers();
    const props = "**/sandboard_astra/props.webp";
    await page.route(props, async route => {
      await gate.promise;
      await route.continue();
    }, { times: 2 });
    const practice = page.locator('[data-do="practice"]');
    try {
      const canceled = page.waitForEvent("requestfailed", req =>
        req.url().endsWith("/sandboard_astra/props.webp") && req.failure()?.errorText.includes("ERR_ABORTED"));
      await Promise.all([page.waitForRequest(props), practice.tap()]);
      await page.locator('.screen-loading [data-do="home"]').tap();
      await canceled;
      await practice.waitFor();

      // With no input, the same stall eventually offers a way back too.
      await Promise.all([page.waitForRequest(props), practice.tap()]);
      await page.clock.fastForward(30001);
      await page.locator('.screen-error [data-do="home"]').tap();
    } finally {
      gate.resolve();
    }
    await practice.tap();
    await page.locator("#lesson").waitFor();
  }, { pageEntry: new URL("previews/sandboard-astra/index.html?tier=easy", baseURL).href,
    pageReadySelector: ".conversation", viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  await check("sandboard-astra-high-refresh-course", async page => {
    await page.evaluate(async () => {
      const { config } = await import("./js/core/state.js");
      Object.assign(config, { bgmVolume: 0, seVolume: 0 });
    });
    await page.locator('[data-do="practice"]').tap();
    await page.locator("#lesson").waitFor();
    await page.locator('[data-do="pause"]').tap();
    const { draws, jump, idle } = await page.evaluate(() => {
      // 最初の砂丘から1秒間、120 Hzの端末と同じ間隔で描画の機会を与える。
      const ctx = document.querySelector("#dunes canvas").getContext("2d");
      const image = ctx.drawImage, raf = window.requestAnimationFrame;
      let next, count = 0;
      window.requestAnimationFrame = cb => { next = cb; return 1; };
      ctx.drawImage = function (source, ...args) {
        if (source.src?.endsWith("/dunes.webp")) count++;
        return image.call(this, source, ...args);
      };
      try {
        document.querySelector('[data-do="resume"]').click();
        const start = performance.now();
        next(start);
        count = 0;
        for (let i = 1; i <= 120; i++) next(start + i * 1000 / 120);
        const draws = count;
        // 次の物理更新より先にタップが届いた場合を再現。
        document.querySelector('[data-key="jump"]').click();
        next(start + 1000);
        const jump = count;
        next(start + 1000);
        return { draws, jump, idle: count };
      } finally {
        window.requestAnimationFrame = raf;
        ctx.drawImage = image;
      }
    });
    assert(draws >= 59 && draws <= 61, '60 Hzの物理更新に合わせて走路を描く: ' + draws);
    assert.equal(jump, draws + 1, "ジャンプ入力はすぐ描く");
    assert.equal(idle, jump, "入力後も同一の絵を描き直さない");
  }, { pageEntry: new URL("previews/sandboard-astra/index.html?tier=easy", baseURL).href,
    pageReadySelector: ".conversation", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  await check("standalone-se-warmup-and-boost-rejection", async page => {
    const requests = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.includes("/assets/audio/se/")) requests.push(path);
    });
    await Promise.all([
      page.waitForRequest("**/assets/audio/se/desert_ride/slide_sand.bgm"),
      page.locator(t("desert-page-start")).click(),
    ]);
    await page.locator(t("desert-practice")).click();
    await phase(page, "practice");
    assert(requests.every(path => path.includes("/assets/audio/se/desert_ride/")), "entering the ride only warms its own recordings");
    const pressBoost = gauge => page.evaluate(gauge => {
      const ride = window.__desertRide;
      ride.game.gauge = gauge;
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
      const frames = selector => document.querySelector(selector).getAnimations()
        .flatMap(animation => animation.effect.getKeyframes()).filter(frame => frame.outline || frame.outlineColor);
      return { meter: frames(".dr-gauge"), button: frames(".dr-touch.dr-boost"), cues: ride.soundLevels().cues, boosts: ride.game.stats.boosts };
    }, gauge);
    const normal = await pressBoost(0.249);
    for (const frames of [normal.meter, normal.button]) assert(frames.some(frame => frame.translate === "-4px"), "rejection shakes both controls");
    assert.equal(normal.boosts, 0);
    assert.deepEqual(normal.cues, ["boostShort"]);

    await page.emulateMedia({ reducedMotion: "reduce" });
    const reduced = await pressBoost(0.249);
    for (const frames of [reduced.meter, reduced.button]) {
      assert(frames.some(frame => frame.outline) && frames.every(frame => !frame.translate), "reduced motion only highlights each control");
    }
    assert.deepEqual(reduced.cues, ["boostShort", "boostShort"]);
    const accepted = await pressBoost(0.25);
    assert.equal(accepted.boosts, 1);
    assert.deepEqual(accepted.cues, reduced.cues);
  }, {
    pageEntry: new URL("desert-ride.html?course=ridge", baseURL).href,
    pageReadySelector: t("desert-page-start"),
  });

  for (const [suffix, options] of [
    ["", {}], ["-phone", { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }],
  ]) await check(`practice-captions-fit-between-hud-and-idle-finish-is-neutral${suffix}`, async page => {
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    await page.locator(t("desert-page-tutorial")).click();
    await phase(page, "practice");
    // 長いキーボード・タッチ用の案内も、左右の HUD と重ならず帯の中で折り返す。
    // 2026-11-25: 練習の説明はヌールの吹き出し（顔・名前・台詞）。キーボード・タッチ用の全部の台詞が、左右の HUD の間で折り返して収まる
    const lines = await page.evaluate(async () => [...(await import("./js/minigames/desert-ride.js")).TUTORIAL_LINES]);
    assert(lines.length >= 30 && lines.some(text => /砂が流れてる/.test(text)) && lines.some(text => /ハジメ/.test(text)), `the lesson lines are read from the game (${lines.length})`);
    assert(lines.every(text => !/[。、]/.test(text)), "Noor's lines have no 句読点");
    assert(await page.locator(t("desert-guide")).isVisible(), "Noor's bubble is shown in practice");
    assert.equal(await page.locator(".dr-guide-name").innerText(), "ヌール");
    for (const text of lines) {
      const fits = await page.locator(t("desert-caption")).evaluate((node, text) => {
        node.textContent = text;
        const box = node.getBoundingClientRect();
        const left = document.querySelector(".dr-hud-left").getBoundingClientRect();
        const right = document.querySelector(".dr-hud-right").getBoundingClientRect();
        return box.left >= left.right && box.right <= right.left
          && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight;
      }, text);
      assert(fits, `caption stays between the HUD panels: ${text}`);
    }
    // 何も操作せず終わっても習得・成功とは断定しない。再練習と本番の両方を選べる。
    await page.evaluate(() => window.__desertRide.setSpeedUp(8));
    await phase(page, "practiced");
    const tip = page.locator(t("desert-practice-tip"));
    assert(await tip.isVisible(), "the next-action hint is visible on desktop and phone");
    assert.match(await tip.innerText(), /ヌール「次は 砂の山の手前で「ジャンプ」を押してみて」/);
    const end = await page.locator(t("desert-practiced")).innerText();
    assert.doesNotMatch(end, /体が動きを覚えた|上手！/);
    assert(await page.locator(t("desert-start")).isVisible());
    await page.locator(t("desert-practice")).click();
    await phase(page, "practice");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-leave")).click();
  }, options);

  // Sラインに届いても敗北ならA。その理由だけを案内し、得点未達・勝利・単独走では出さない。
  await check("s-rank-requires-a-rival-win-result-guidance", async page => {
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    await page.locator(t("desert-page-start")).click();
    const sLine = await page.evaluate(async () => (await import("./js/minigames/desert-ride-model.js")).RANKS.find(([rank]) => rank === "S")[1]);
    for (const [score, won, expectedRank, needsWin] of [
      [sLine, false, "A", true], [sLine + 1000, false, "A", true],
      [sLine - 1, false, "A", false], [sLine, true, "S", false], [sLine, null, "S", false],
    ]) {
      await page.locator(t("desert-start")).click();
      await phase(page, "run");
      await page.evaluate(({ score, won }) => {
        const r = window.__desertRide, g = r.game;
        r.skipCountdown(); r.setSpeedUp(8);
        g.score = score; g.finished = true; g.finishTime = 60; g.z = g.course.length;
        g.race = won === null ? null : { who: "noor", won, gap: 1 };
        g.stats.recoveries = 1;
      }, { score, won });
      await phase(page, "result");
      assert.equal(await page.locator(t("desert-result")).getAttribute("data-rank"), expectedRank);
      assert.equal((await resultText(page)).includes("S評価にはライバルに勝つ必要がある"), needsWin);
      assert.equal(await page.locator(t("desert-next-rank")).count(), score < sLine ? 1 : 0);
      assert.match(await page.locator(t("desert-recoveries")).innerText(), /立て直し/);
      await page.locator(t("desert-choose-tier")).click();
      await phase(page, "menu");
    }
    await page.locator(t("desert-leave")).click();
  });

  await check("portrait-guard-holds-practice-countdown-and-race", async page => {
    await page.goto(new URL("desert-ride.html?course=ridge&seed=123", page.url()).href);
    await page.locator(t("desert-page-tutorial")).tap();
    const rotate = page.locator("#rotate-hint");
    const sample = () => page.evaluate(() => {
      const ride = window.__desertRide;
      const { t, x, z, score, falls, air, boostT } = ride.game;
      return { t, x, z, score, falls, air, boostT, countdown: ride.countdown, results: ride.results.length };
    });
    async function assertHeld() {
      await page.setViewportSize({ width: 390, height: 844 });
      await rotate.waitFor({ state: "visible" });
      const before = await sample();
      // あえてキーを送る。画面の案内を越えてジャンプ/舵/BOOSTを操作できないことも確認する。
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.down("ArrowRight");
      await page.waitForTimeout(450);
      assert.deepEqual(await sample(), before, "portrait blocks the clock, physics, and input");
      await page.setViewportSize({ width: 844, height: 390 });
      await rotate.waitFor({ state: "hidden" });
      await page.waitForFunction(before => {
        const ride = window.__desertRide;
        return ride.game?.t > before.t || ride.countdown < before.countdown;
      }, before);
      const after = await sample();
      await page.keyboard.up("ArrowRight");
      return { before, after };
    }
    await phase(page, "practice");
    // 案内が出る前に押したキーも、復帰後に押しっぱなしとして扱わない。
    await page.keyboard.down("ArrowRight");
    const practice = await assertHeld();
    assert(practice.after.t < practice.before.t + .25, "no catch-up on resume");
    await page.waitForTimeout(150);
    const later = await sample();
    assert(Math.abs(later.x - practice.after.x) < .15, "no stuck steering after a rotate interruption");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-start")).tap();
    await phase(page, "run");
    assert((await assertHeld()).before.countdown > 0, "start countdown is interrupted");
    await page.waitForFunction(() => window.__desertRide?.game?.t > 0);
    assert((await assertHeld()).before.t > 0, "the live race is interrupted");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-leave")).tap();
  }, { hasTouch: true, isMobile: true, reducedMotion: "reduce", viewport: { width: 844, height: 390 } });

  // 始める前のロード（2026-11-11 オーナー「加速すると処理重い。ゲーム開始前に漫画付きロードとか挟んでもいい」）:
  // 絵の読み込みが遅いと、作業台と同じ漫画つきのロード画面が出て、読み終えて進むと（テストは自動で読む）絵がそろった状態で走り出す。
  await check("slow-art-waits-behind-the-comic-loading-screen", async page => {
    await page.addInitScript(() => {
      window.__comicTitles = [];
      new MutationObserver(() => {
        for (const node of document.querySelectorAll(".loading-comic-title")) if (!window.__comicTitles.includes(node.textContent)) window.__comicTitles.push(node.textContent);
      }).observe(document, { childList: true, subtree: true });
    });
    await page.route(url => /\/img\/ui\/desert_ride\/.+\.webp/.test(url.href), async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href, { waitUntil: "domcontentloaded" });
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal((await page.evaluate(() => window.__comicTitles)).length, 1, "one comic was shown while the art loaded");
    assert.equal(await page.locator(".loading-gate").count(), 0, "the loading screen is gone");
    const missing = await page.evaluate(async () => {
      const { DESERT_ART } = await import("./js/minigames/desert-ride-art.js");
      const loaded = performance.getEntriesByType("resource").map(entry => entry.name);
      return Object.entries(DESERT_ART).filter(([key, def]) => def.file && !key.startsWith("naruRider") && !key.startsWith("naruSpin") && !loaded.some(name => name.includes(def.file))).map(([, def]) => def.file);
    });
    assert.deepEqual(missing, [], "all common and selected rival art finished loading before the run");
    // 2回目からは読み終わっているので、ロード画面を出さずにすぐ始まる。
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal((await page.evaluate(() => window.__comicTitles)).length, 1, "no second loading screen once the art is ready");
  });

  await check("standalone-page-keyboard-run-result-best-and-quit", async page => {
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    assert.equal(await page.locator(".dr-page-keys").count(), 0, "the page shows no keyboard key list (a phone game)");
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-menu")).waitFor();
    assert.match(await page.locator(t("desert-menu")).innerText(), /DESERT RIDE/);
    assert.equal(await page.locator(t("desert-best")).count(), 0, "no best yet");
    // 遊び方は常時出さず、「？」を開いた時だけ（#2838）
    assert.equal(await page.locator(t("desert-help-panel")).isVisible(), false, "the how-to is hidden until ? is pressed");
    await page.locator(t("desert-help")).click();
    // 2026-11-27 オーナー「文字で説明しすぎず、UIやボタンで視覚的に」: 開いた時は図解の6枚だけ（場面の絵・押すボタンの絵・短い見出しと一言）。
    // 文章の説明は「くわしく」を押した時だけ出て、「図解にもどる」で戻る
    const cards = await page.locator(t("desert-help-card")).evaluateAll(nodes => nodes.map(node => ({
      how: node.dataset.how, title: node.querySelector(".dr-how-title").textContent, note: node.querySelector(".dr-how-note").textContent,
      keys: node.querySelectorAll(".dr-how-key").length, scene: node.querySelector(".dr-how-scene").children.length,
      noteFits: node.querySelector(".dr-how-note").scrollWidth <= node.querySelector(".dr-how-note").clientWidth + 1,
      visible: node.getBoundingClientRect().height > 60,
    })));
    assert.deepEqual(cards.map(card => card.how), ["dodge", "jump", "spin", "boost", "carve", "flow"]);
    assert.deepEqual(cards.map(card => card.title), ["よける", "大ジャンプ", "スピン", "ブースト", "カーブ", "砂流れ"]);
    for (const card of cards) {
      assert(card.visible && card.scene > 0 && card.noteFits, `${card.how}: the card shows a scene and its one-line note fits`);
      assert(card.note.length <= 14, `${card.how}: the note stays short (${card.note})`);
    }
    assert(cards.filter(card => card.how !== "flow").every(card => card.keys > 0), "each action card shows the button to press");
    assert.equal(await page.locator(t("desert-help-detail")).isVisible(), false, "the written rules stay folded until asked");
    assert.doesNotMatch(await page.locator(t("desert-help-panel")).innerText(), /「ジャンプ」で大ジャンプ/);
    await page.locator(t("desert-help-more")).click();
    assert.equal(await page.locator(t("desert-help-cards")).isVisible(), false);
    assert.equal(await page.locator(t("desert-help-more")).innerText(), "図解にもどる");
    assert.match(await page.locator(t("desert-help-panel")).innerText(), /「ジャンプ」で大ジャンプ/);
    assert.doesNotMatch(await page.locator(t("desert-help-panel")).innerText(), /Space|Enter|Esc|キー/, "the written rules name on-screen buttons only");
    const help = await page.locator(t("desert-help-panel")).innerText();
    assert.match(help, /目印（25%）まで溜まったら/);
    assert.match(help, /360° 720°…と回り続ける/);
    assert.match(help, /半回転（180°）ごとの区切りに着地を合わせる/);
    assert.match(help, /ブースト中は岩にぶつかっても大丈夫/);
    assert.match(help, /ライバル戦のS評価は Sラインの得点に加えてライバルに勝つ必要がある/);
    await page.locator(t("desert-help-more")).click();
    assert.equal(await page.locator(t("desert-help-cards")).isVisible(), true, "the pictures come back");
    assert.equal(await page.locator(t("desert-help-detail")).isVisible(), false);
    await page.locator(t("desert-help-more")).click();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(t("desert-help-panel")).isVisible(), false, "Escape closes the how-to");
    assert.equal(await page.locator(t("desert-start")).isVisible(), true);
    // 開き直すと、図解から始まる
    await page.locator(t("desert-help")).click();
    assert.equal(await page.locator(t("desert-help-cards")).isVisible(), true, "reopening starts from the pictures");
    assert.equal(await page.locator(t("desert-help-detail")).isVisible(), false);
    await page.keyboard.press("Escape");
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    // 本番はスタートの合図（3・2・1・GO）から。合図の間は進まず、ヌールが左に並んでいる
    assert(await page.evaluate(() => window.__desertRide.countdown > 0), "the run starts with a countdown");
    await assertSpeedo(page);
    // スタートの合図の間は止まっている（2026-11-13 オーナー「スタートのカウントのときも30キロあるのおかしい」）。GO で約30 km/h へ跳ね上がる
    assert.equal(await page.locator(t("desert-kmh")).innerText(), "0", "standing still during the countdown");
    assert.equal(await page.locator(t("desert-race-gap")).innerText(), "VS ヌール");
    assert(await page.evaluate(() => window.__desertRide.rival.finishTime > 45), "Noor races the same course");
    // 下り坂の見え方は横にも当てる（2026-11-27）。人物の足元は、平らな作りと同じ画面の高さ（502px）のまま（下げるとボタンに近づく）
    const stance = await page.evaluate(() => { const r = window.__desertRide; r.redraw(); return r.fx; });
    assert.equal(stance.downhill, true, "the downhill view is on in landscape");
    assert(Math.abs(stance.riderGround - 502) < 0.5, `the rider stands where the flat view put him (${stance.riderGround})`);
    // PC: → を押し続けると慣性で右へ、Space はホップ（起伏が無い所）
    await page.keyboard.down("ArrowRight");
    await page.waitForFunction(() => window.__desertRide.game.x > 0.3);
    await page.keyboard.up("ArrowRight");
    let g = await game(page);
    assert(g.x > 0.3 && g.hops === 0);
    await page.keyboard.press("Space");
    g = await game(page);
    assert(g.hops === 1 || g.bigJumps === 1, "Space jumps");
    assert(await page.locator(t("desert-left")).isVisible() && await page.locator(t("desert-jump")).isVisible(), "touch buttons are shown on PC too");
    // Codex の採用画像（遠景の空・陸、主人公・ヌール・なるの背面、岩、旗、ゴール、砂煙）を読み込んで描いている。title_bg は入口の背景（2026-11-27 に生成・DSR98）
    const loaded = await page.evaluate(() => performance.getEntriesByType("resource").map(entry => entry.name).filter(name => name.includes("/img/ui/desert_ride/")).map(name => name.split("/").pop()).sort());
    assert.deepEqual(loaded, ["backdrop_day_land.webp", "backdrop_day_sky.webp", "backdrop_dusk_land.webp", "backdrop_dusk_sky.webp", "flag_pole.webp",
      "fx_bolts.webp", "fx_plume.webp", "fx_wake.webp", "fx_wave.webp", "goal_banner.webp", // fx_*: 派手なアクションの砂と稲妻の絵（DSR100）
      "logo.webp", // 入口の題字のロゴ（DSR108）
      "rider_brace.webp", "rider_fall.webp", "rider_jump.webp", "rider_lean_left.webp", "rider_lean_right.webp",
      "rider_noor_brace.webp", "rider_noor_fall.webp", "rider_noor_jump.webp", "rider_noor_lean_left.webp", "rider_noor_lean_right.webp", "rider_noor_ride.webp",
      "rider_ride.webp", "rock_large.webp", "rock_small.webp", "sand_puff.webp", "spin_hajime_045.webp", "spin_hajime_090.webp", "spin_hajime_135.webp", "spin_hajime_180.webp",
      "spin_noor_045.webp", "spin_noor_090.webp", "spin_noor_135.webp", "spin_noor_180.webp", "title_bg.webp",
      "valley_day.webp", "valley_dusk.webp"]); // valley_*: 坂の下の谷の遠景（下り坂の見え方。2026-11-27 に横にも当てた）
    // 空中トリックとブーストを使う理想の滑り: S、ヌールに勝つ。360 以上を決めるとカットインが走る
    await page.evaluate(() => {
      window.__cutins = [];
      const node = document.querySelector('[data-test="desert-cutin"]');
      new MutationObserver(() => { if (node.classList.contains("show")) window.__cutins.push(node.dataset.degrees); }).observe(node, { attributes: true, attributeFilter: ["class"] });
    });
    // 速度は現実寄りの表示: ブーストでも100未満（上手な人で約64・ギネス記録 82 km/h）
    await page.evaluate(() => {
      window.__kmh = [];
      const node = document.querySelector('[data-test="desert-kmh"]');
      new MutationObserver(() => window.__kmh.push(Number(node.textContent))).observe(node, { childList: true, characterData: true, subtree: true });
    });
    // メーターの針は描画フレームごとに追従する。ピークを測る走行は通常速度で流す。
    await autoplayToResult(page, "expert", 1);
    const shownKmh = await page.evaluate(() => Math.max(...window.__kmh));
    assert(shownKmh >= 85 && shownKmh <= 95, `boost tops out near 91 km/h on the meter (${shownKmh})`);
    const cutins = await page.evaluate(() => window.__cutins);
    assert(cutins.length >= 5 && cutins.includes("720"), `a cut-in for each big trick (${cutins.join(", ")})`);
    assert.equal(await page.locator(".dr-cutin-rider").count() <= 1, true);
    const text = await resultText(page);
    assert.match(text, /RESULT/); assert.match(text, /転倒 0 回/); assert.match(text, /自己ベスト更新/);
    // 2026-11-13 にコースを組み替えた（最初の起伏・連続起伏3つ → 2,000m・門・スラローム）ので、コースAの大ジャンプは 7 → 10 → 8 回
    assert.match(text, /大ジャンプ 8 回/);
    assert.match(text, /トリック 8 回（最高 720°）/);
    // 勝った時の加点は、結果のカードにも出る。S なので「次の評価まで」は出ない
    assert.equal(await page.locator(t("desert-race-points")).innerText(), "+600点");
    assert.equal(await page.locator(t("desert-next-rank")).count(), 0, "nothing above S to aim for"); assert.match(text, /ブースト ([2-9]|1[0-5]) 回/); // 2026-11-13 から減る前に使うので回数が増えた
    assert.equal(await page.locator(t("desert-race")).getAttribute("data-won"), "true");
    assert.match(await page.locator(t("desert-race")).innerText(), /ヌールに勝った！/);
    assert.equal(await page.locator(t("desert-result")).getAttribute("data-rank"), "S", "the ideal run is S on the fixed course");
    const total = Number((await page.locator(t("desert-total")).innerText()).replace(/[^\d]/g, ""));
    assert(total >= 16000, `S needs 16000+ (${total})`);
    assert.match(await page.locator(t("desert-time")).innerText(), /(4[5-9]|5\d)\.\d 秒/, "a run takes about a minute");
    // Esc で滑走を止め、もう一度 Esc で再開。離脱を確定したらメニューへ。
    await page.locator(t("desert-retry")).click();
    await phase(page, "run");
    await page.waitForFunction(() => window.__desertRide.game.z > 60);
    const runClock = () => page.evaluate(() => window.__desertRide.game.t);
    await page.keyboard.press("Escape");
    await page.locator(t("desert-pause")).waitFor();
    const held = await runClock();
    await page.waitForTimeout(200);
    assert.equal(await runClock(), held);
    await page.keyboard.press("Escape");
    await page.waitForFunction(t => window.__desertRide.game.t > t, held);
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    assert.match(await page.locator(t("desert-menu")).innerText(), /途中でやめた/);
    assert.match(await page.locator(t("desert-best")).innerText(), new RegExp(`自己ベスト ${total.toLocaleString("ja-JP")}点 ／ S`));
    assert.equal(await page.evaluate(() => window.__desertRide.results.length), 1, "the abandoned run is not a result");
    await page.locator(t("desert-leave")).click();
    await page.locator(t("desert-page-best")).first().waitFor();
    assert.equal(await page.locator(t("desert-ride")).count(), 0, "the game cleans itself up");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_desert_ride_preview")).rank), "S");
    // ヌールに勝ったので、単体ページでもなる（好敵手）と勝負できる
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_desert_ride_preview")).beatNoor), true);
    await page.locator(t("desert-page-naru")).waitFor();
    await page.locator(t("desert-page-start")).click();
    // なるは段の札の4枚目（DSR107）。開いた札を選んで「滑る」
    assert.equal(await page.locator(t("desert-tier-naru")).isDisabled(), false, "Naru's card is open after beating Noor on the preview page");
    assert.equal(await page.locator(t("desert-start-naru")).count(), 0, "no separate Naru button on the menu");
    await page.locator(t("desert-tier-naru")).click();
    assert.equal(await page.locator(t("desert-tier-naru")).getAttribute("aria-checked"), "true");
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal(await page.evaluate(() => window.__desertRide.raceWith), "naru");
    assert.equal(await page.locator(t("desert-race-gap")).innerText(), "VS なる");
    await autoplayToResult(page, "perfect");
    assert.equal(await page.locator(t("desert-race")).getAttribute("data-who"), "naru");
    assert.equal(await page.locator(t("desert-race")).getAttribute("data-won"), "false", "clean landings without spins lose to Naru");
    await page.locator(t("desert-leave")).click();
    await page.locator(t("desert-page-best")).first().waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), null, "the page never touches the real save");
  });

  // 三段階（#3779・2026-11-20 オーナー「各ミニゲームに三段階の難易度を追加」）: メニューの「初級／中級／上級」の札を押して滑り、結果のカードに段が出る。
  // 単体ページは3段とも開いている（?tier= で最初に選ぶ段）。札は PC でも横持ちタッチでもカードの中に収まり、文字がはみ出さず、指で押せる。
  const tierChip = (page, name) => page.locator(`${t("desert-tier")}[data-tier="${name}"]`);
  const assertTierLayout = async (page, { minTap, minFont }) => {
    const got = await page.evaluate(() => {
      const rect = node => node.getBoundingClientRect().toJSON();
      const inside = (inner, outer) => inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;
      const card = rect(document.querySelector('[data-test="desert-menu"]')), stage = rect(document.getElementById("stage"));
      const chips = [...document.querySelectorAll('[data-test="desert-tier"]')].map(node => ({ tier: node.dataset.tier, box: rect(node),
        textInside: [...node.children].every(child => inside(rect(child), rect(node))) && node.scrollWidth <= node.clientWidth + 1,
        font: Math.min(...[...node.children].map(child => parseFloat(getComputedStyle(child).fontSize))) }));
      const naruNode = document.querySelector('[data-test="desert-tier-naru"]');
      const naru = naruNode && { tier: "naru", box: rect(naruNode), textInside: [...naruNode.children].every(child => inside(rect(child), rect(naruNode))) && naruNode.scrollWidth <= naruNode.clientWidth + 1,
        font: Math.min(...[...naruNode.children].filter(child => child.tagName !== "IMG").map(child => parseFloat(getComputedStyle(child).fontSize))) };
      return { card, stage, chips: naru ? [...chips, naru] : chips, start: rect(document.querySelector('[data-test="desert-start"]')), cardInStage: inside(card, stage),
        chipsInCard: chips.every(chip => inside(chip.box, card)) && (!naru || inside(naru.box, card)) };
    });
    // 段の札3枚と、4枚目のなるの札（DSR107）
    assert.deepEqual(got.chips.map(chip => chip.tier), ["easy", "normal", "hard", "naru"]);
    assert(got.cardInStage && got.chipsInCard, "the chips stay inside the menu card, and the card inside the stage");
    for (const chip of got.chips) {
      assert(chip.textInside, `${chip.tier}: the label and the line under it fit in the chip`);
      assert(chip.box.width >= minTap && chip.box.height >= minTap, `${chip.tier}: big enough to press (${chip.box.width.toFixed(0)}x${chip.box.height.toFixed(0)})`);
      assert(chip.font >= minFont, `${chip.tier}: text is at least ${minFont}px on the stage (${chip.font})`);
      assert(chip.box.bottom <= got.start.top, `${chip.tier}: the chips sit above the start button`);
    }
    for (let i = 1; i < got.chips.length; i++) assert(got.chips[i].box.left >= got.chips[i - 1].box.right, "the chips do not overlap");
  };
  await check("tiers-pick-easy-and-hard-on-the-menu-and-show-the-tier-on-the-result", async page => {
    await page.goto(new URL("desert-ride.html?course=ridge&tier=easy", page.url()).href);
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-menu")).waitFor();
    await assertTierLayout(page, { minTap: 44, minFont: 14 });
    assert.deepEqual(await page.evaluate(() => window.__desertRide.tiers), ["easy", "normal", "hard"], "the preview opens all three tiers");
    assert.equal(await tierChip(page, "easy").getAttribute("aria-checked"), "true", "?tier=easy picks easy");
    assert.match(await tierChip(page, "hard").innerText(), /上級\s*手ごわい/);
    // 2026-11-27: 段の手触りは星の数で見せ、言葉（やさしい・ふつう・手ごわい）は読み上げ用に畳む。
    // 初級の「報酬対象外」の注記は出さない（同日オーナー「報酬対象外とかシステム的な説明は載せないようにしたり、読むので疲れさせないで」）
    const stars = await page.locator(`${t("desert-tier")} .dr-tier-stars`).evaluateAll(nodes => nodes.map(node => getComputedStyle(node, "::before").content.replace(/"/g, "").length));
    assert.deepEqual(stars, [1, 2, 3], "one, two and three stars");
    for (const tier of ["easy", "hard"]) {
      assert(await tierChip(page, tier).locator("small").evaluate(node => node.getBoundingClientRect().width <= 1.5 && node.dataset.kind === "word"), `${tier}: the word under the stars is kept for screen readers only`);
    }
    assert.doesNotMatch(await page.locator(t("desert-tiers")).evaluate(node => node.textContent), /報酬|対象外/, "no reward note on the tier chips, not even for screen readers");
    // なるの札（DSR107）: 開くまでは「？？？」と錠。名前も顔も、開き方の文も出さない
    const naruCard = page.locator(t("desert-tier-naru"));
    assert.equal(await naruCard.isDisabled(), true, "Naru's card is locked until she opens");
    assert.equal((await naruCard.innerText()).trim(), "？？？");
    assert.equal(await naruCard.locator("img").count(), 0, "no face before she opens");
    // 上級を選んで滑る: 岩が多い同じコース。HUD のコース名に段。回って決める滑りならヌールに勝てる
    await tierChip(page, "hard").click();
    assert.equal(await tierChip(page, "hard").getAttribute("aria-checked"), "true");
    assert.equal(await tierChip(page, "easy").getAttribute("aria-checked"), "false");
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    const run = await page.evaluate(async () => {
      const model = await import("./js/minigames/desert-ride-model.js");
      const g = window.__desertRide.game, rocks = course => course.features.filter(f => f.kind === "rock").length;
      return { tier: g.tier, id: g.course.id, rocks: rocks(g.course), normalRocks: rocks(model.buildCourse({ id: g.course.id })), rival: window.__desertRide.rival.tier };
    });
    assert.deepEqual({ tier: run.tier, id: run.id, rival: run.rival }, { tier: "hard", id: "ridge", rival: "hard" });
    assert(run.rocks > run.normalRocks, `hard has more rocks (${run.rocks} vs ${run.normalRocks})`);
    assert.equal(await page.locator(t("desert-course")).innerText(), "コースA · 上級");
    await autoplayToResult(page, "expert");
    assert.equal(await page.locator(t("desert-result-tier")).innerText(), "上級");
    assert.equal(await page.locator(t("desert-result-tier")).getAttribute("data-tier"), "hard");
    assert.equal(await page.locator(t("desert-race")).getAttribute("data-won"), "true");
    assert.match(await page.locator(t("desert-best")).innerText(), /^上級の自己ベスト更新/);
    // 段を替えるのはメニュー。前の段が選ばれたまま、その段の自己ベスト
    await page.locator(t("desert-choose-tier")).click();
    await phase(page, "menu");
    assert.equal(await tierChip(page, "hard").getAttribute("aria-checked"), "true");
    assert.match(await page.locator(t("desert-best")).innerText(), /^上級の自己ベスト .*／ S/);
    // 初級: 自己ベストは別（まだ無いので出さない）。着地が甘い滑りでも勝てる
    await tierChip(page, "easy").click();
    assert.equal(await page.locator(t("desert-best")).count(), 0, "easy has its own best");
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal(await page.evaluate(() => window.__desertRide.game.tier), "easy");
    assert.equal(await page.locator(t("desert-course")).innerText(), "コースA · 初級");
    await autoplayToResult(page, "good");
    assert.equal(await page.locator(t("desert-result-tier")).innerText(), "初級");
    assert.equal(await page.locator(t("desert-race")).getAttribute("data-won"), "true");
    assert.match(await page.locator(t("desert-best")).innerText(), /^初級の自己ベスト更新/);
    // 再挑戦は同じ段
    await page.locator(t("desert-retry")).click();
    await phase(page, "run");
    assert.equal(await page.evaluate(() => window.__desertRide.game.tier), "easy");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    assert.match(await page.locator(t("desert-best")).innerText(), /^初級の自己ベスト/);
    await page.locator(t("desert-leave")).click();
    await page.locator(t("desert-page-best")).first().waitFor();
    const saved = await page.evaluate(() => ({ main: JSON.parse(localStorage.getItem("suien_desert_ride_preview")), easy: JSON.parse(localStorage.getItem("suien_desert_ride_preview_easy")) }));
    assert.equal(saved.main.rank, "S"); assert.equal(saved.main.beatNoor, true, "a hard win brings Naru on the preview page");
    assert.equal(saved.easy.rulesVersion, 2); assert(saved.easy.score > 0);
    assert(saved.main.score !== saved.easy.score, "the easy best is kept apart");
  });

  await check("tiers-on-a-landscape-phone-chips-fit-and-the-result-buttons-wrap", async page => {
    // なると勝負できる状態（結果のボタンが4つ: もう一度・なると勝負・段を選ぶ・下りる）
    await page.evaluate(() => localStorage.setItem("suien_desert_ride_preview", JSON.stringify({ score: 9000, rank: "A", rulesVersion: 2, beatNoor: true })));
    await page.goto(new URL("desert-ride.html?course=left-bowl", page.url()).href);
    await page.locator(t("desert-page-start")).tap();
    await page.locator(t("desert-menu")).waitFor();
    await assertTierLayout(page, { minTap: 40, minFont: 24 });
    assert.equal(await tierChip(page, "normal").getAttribute("aria-checked"), "true", "the middle tier by default on the preview");
    await tierChip(page, "easy").tap();
    assert.equal(await tierChip(page, "easy").getAttribute("aria-checked"), "true");
    await page.locator(t("desert-start")).tap();
    await autoplayToResult(page, "good");
    assert.equal(await page.locator(t("desert-result-tier")).innerText(), "初級");
    await page.waitForTimeout(900); // 判の出る動きが終わってから測る
    const result = await page.evaluate(() => {
      const rect = node => node.getBoundingClientRect().toJSON();
      const stage = rect(document.getElementById("stage"));
      const buttons = [...document.querySelectorAll('[data-test="desert-result"] .dr-actions .dr-button')].map(node => ({ text: node.textContent, box: rect(node), fits: node.scrollWidth <= node.clientWidth + 1 }));
      const parts = ['[data-test="desert-result-tier"]', '[data-test="desert-best"]', '[data-test="desert-total"]', ".dr-rows"].map(selector => rect(document.querySelector(selector)));
      return { stage, buttons, parts, tierFont: parseFloat(getComputedStyle(document.querySelector('[data-test="desert-result-tier"]')).fontSize) };
    });
    assert.deepEqual(result.buttons.map(button => button.text), ["もう一度滑る", "なると勝負", "段を選ぶ", "砂丘を下りる"]);
    for (const box of [...result.buttons.map(button => button.box), ...result.parts]) {
      assert(box.left >= result.stage.left - 0.5 && box.right <= result.stage.right + 0.5 && box.top >= result.stage.top - 0.5 && box.bottom <= result.stage.bottom + 0.5, "the result stays on the stage");
    }
    for (const button of result.buttons) assert(button.fits && button.box.height >= 40, `${button.text}: the label fits and the button is big enough (${button.box.height.toFixed(0)})`);
    const rows = [...new Set(result.buttons.map(button => Math.round(button.box.top)))];
    assert.equal(rows.length, 2, "four buttons wrap into two rows of two");
    for (let i = 0; i < result.buttons.length; i++) for (let j = i + 1; j < result.buttons.length; j++) {
      const a = result.buttons[i].box, b = result.buttons[j].box;
      assert(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5, `${result.buttons[i].text} and ${result.buttons[j].text} do not overlap`);
    }
    assert(result.tierFont >= 24, "the tier badge is readable on the phone");
    await page.locator(t("desert-choose-tier")).tap();
    await phase(page, "menu");
    assert.equal(await tierChip(page, "easy").getAttribute("aria-checked"), "true");
    await page.locator(t("desert-leave")).tap();
    await page.locator(t("desert-page-best")).first().waitFor();
  }, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  await check("phone-touch-buttons-reduced-motion-and-tutorial", async page => {
    // タッチ端末でもブースト中の曲の速さは変えない。
    await page.addInitScript(() => {
      window.__rateWrites = [];
      const rate = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "playbackRate");
      Object.defineProperty(HTMLMediaElement.prototype, "playbackRate", { configurable: true, get() { return rate.get.call(this); },
        set(value) { window.__rateWrites.push(value); rate.set.call(this, value); } });
    });
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    await page.locator(t("desert-page-reduce")).check();
    await page.locator(t("desert-page-start")).tap();
    await page.locator(t("desert-help")).tap();
    // 図解の札にキーの名前を出さない（押すボタンの絵だけ）。札は指で読める大きさ
    const touchCards = await page.locator(t("desert-help-card")).evaluateAll(nodes => nodes.map(node => ({
      keycaps: node.querySelectorAll("kbd").length, keys: node.querySelectorAll(".dr-how-key").length,
      font: Math.min(...[".dr-how-title", ".dr-how-note"].map(selector => parseFloat(getComputedStyle(node.querySelector(selector)).fontSize))),
      noteFits: node.querySelector(".dr-how-note").scrollWidth <= node.querySelector(".dr-how-note").clientWidth + 1,
    })));
    assert.equal(touchCards.length, 6);
    assert(touchCards.every(card => card.keycaps === 0 && card.font >= 24 && card.noteFits), `touch cards use button art and readable text (${JSON.stringify(touchCards)})`);
    await page.locator(t("desert-help-more")).tap();
    const help = await page.locator(t("desert-help-panel")).innerText();
    assert.match(help, /空中で「左へ」か「右へ」を押し続けると 360° 720°…と回り続ける/);
    assert.match(help, /ブースト中は岩にぶつかっても大丈夫/);
    assert.match(help, /刻むたびにブーストが溜まる/);
    const sRule = page.locator(".dr-howto li").filter({ hasText: "ライバル戦のS評価" });
    await sRule.scrollIntoViewIfNeeded();
    assert(await sRule.isVisible(), "the longer touch help scrolls through the S requirement");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-practice")).tap();
    await phase(page, "practice");
    assert.equal(await page.locator(t("desert-ride")).getAttribute("data-reduced-motion"), "true");
    await assertSpeedo(page);
    // 動き軽減では放電の稲妻を出さない（満タンの光だけ）
    const calm = await page.evaluate(async () => {
      const r = window.__desertRide; r.game.gauge = 1; await new Promise(resolve => setTimeout(resolve, 90)); r.redraw();
      const lit = [...document.querySelectorAll(".dr-zap path.core")].filter(path => path.getAttribute("d")).length;
      const shown = [...document.querySelectorAll(".dr-zap")].some(node => getComputedStyle(node).display !== "none");
      r.game.gauge = 0; r.redraw();
      return { lit, shown, charge: document.querySelector('[data-test="desert-ride"]').dataset.charge };
    });
    assert.equal(calm.lit + Number(calm.shown), 0, "reduced motion: no flickering bolts");
    // タッチ端末ではキーの名前を出さず、画面のボタンの名前で言う（#2838）
    assert.equal(await page.locator(t("desert-caption")).innerText(), "ハジメ まずは「左へ」「右へ」で動いてみて");
    // ボタンは下辺の左右に分かれ、真ん中の視界を隠さない
    const stage = await page.locator("#stage").boundingBox();
    const left = await page.locator(t("desert-left")).boundingBox(), right = await page.locator(t("desert-right")).boundingBox(), jump = await page.locator(t("desert-jump")).boundingBox();
    const boostButton = await page.locator(t("desert-boost")).boundingBox();
    for (const box of [left, right, jump, boostButton]) {
      assert(box.width >= 100 * (stage.width / 1280) && box.height >= 80 * (stage.height / 720), "buttons are big enough for a thumb");
      assert(box.y > stage.y + stage.height * 0.7, "buttons sit at the bottom");
    }
    assert(right.x + right.width < stage.x + stage.width * 0.35 && jump.x > stage.x + stage.width * 0.7, "the middle of the view stays clear");
    // やめるは右上の ✕ の丸ボタン（#4131 共通標準）。指で押せる大きさ（実寸 38px 以上）で、HUD の上に収まり下辺のボタンとも重ならない
    const quitBox = await page.locator(t("desert-quit")).boundingBox(), hudRight = await page.locator(".dr-hud-right").boundingBox();
    assert.equal(await page.locator(t("desert-quit")).innerText(), "✕");
    assert(quitBox.width >= 38 && quitBox.height >= 38, `quit is big enough (${quitBox.width}x${quitBox.height})`);
    assert(quitBox.y >= stage.y && quitBox.y + quitBox.height <= hudRight.y && hudRight.y + hudRight.height <= jump.y, "quit sits at top-right above the HUD and clear of the touch buttons");
    await page.waitForFunction(() => [...document.querySelectorAll(".dr-touch")].every(button => button.classList.contains("art-ready")));
    // 2026-11-11 オーナー「スティックはいらない。左右ボタンを大きく。ジャンプとブーストも大きく」
    assert.equal(await page.locator(".dr-stick").count(), 0, "no stick: left/right are buttons only");
    const k = stage.width / 1280, size = box => Math.min(box.width, box.height) / k;
    assert(size(left) >= 160 && size(right) >= 160, `left/right are big (${size(left)}, ${size(right)})`);
    // 同日「ブーストとジャンプボタンサイズ統一したい」: どちらも 176
    assert(size(jump) >= 170 && Math.abs(size(jump) - size(boostButton)) < 1, `jump and boost are big and the same size (${size(jump)}, ${size(boostButton)})`);
    assert(right.x + right.width <= stage.x + stage.width * 0.3 && boostButton.x >= stage.x + stage.width * 0.7, "the big buttons keep the middle 40% of the view clear");
    // 右を押している間だけ右へ。離すと入力が消える
    const press = async (box, hold) => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(hold);
      await page.mouse.up();
    };
    await page.mouse.move(right.x + right.width / 2, right.y + right.height / 2);
    await page.mouse.down();
    try {
      await page.waitForFunction(() => window.__desertRide.game.x > 0.2);
    } finally {
      await page.mouse.up();
    }
    let g = await game(page);
    assert(g.x > 0.2, `held right moves right (${g.x})`);
    const inputs = await page.evaluate(() => { const b = document.querySelector('[data-test="desert-right"]'); return b.classList.contains("on"); });
    assert.equal(inputs, false, "released button is off");
    await press(jump, 60);
    g = await game(page);
    assert(g.hops + g.bigJumps >= 1, "the jump button jumps");
    // BOOST ボタン: 目印のすぐ下ではゲージが反応し、目印ちょうどで発動する。
    await page.evaluate(() => {
      const { game } = window.__desertRide;
      game.gauge = 0.249;
      game.chargedAt = game.t;
    });
    const meter = page.locator(t("desert-gauge"));
    assert.equal(await meter.locator(".dr-gauge-min").evaluate(node => node.style.left), "25%");
    await meter.evaluate(node => {
      document.querySelector('[data-test="desert-boost"]').addEventListener("pointerdown", () => {
        node.dataset.animatedOnBoost = String(node.getAnimations().length > 0);
      }, { once: true });
    });
    await press(boostButton, 60);
    assert.equal(await page.evaluate(() => window.__desertRide.game.stats.boosts), 0, "just below 25% does not boost");
    assert.equal(await page.evaluate(() => window.__desertRide.game.gauge), 0.249, "a rejected attempt keeps the charge");
    assert.equal(await meter.getAttribute("data-animated-on-boost"), "true", "the gauge reacts briefly");
    await page.evaluate(() => {
      const { game } = window.__desertRide;
      game.gauge = 0.25;
      game.chargedAt = game.t;
    });
    await page.waitForFunction(() => document.querySelector('[data-test="desert-ride"]').dataset.gauge === "full");
    await press(boostButton, 60);
    assert.equal(await page.evaluate(() => window.__desertRide.game.stats.boosts), 1, "exactly 25% boosts");
    assert.equal(await page.evaluate(() => window.__desertRide.game.gauge), 0, "the BOOST button consumes the stocked gauge");
    assert(await page.evaluate(() => window.__desertRide.game.boostT > 0), "the partial gauge gives boost time");
    await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => window.__rateWrites.filter(value => value !== 1)), [], "touch boost keeps the music at its normal tempo");
    // 練習は説明つきで（回転・ブーストまで）、終わると本番へ進むカード
    await page.evaluate(() => {
      window.__captions = [];
      new MutationObserver(() => { const text = document.querySelector('[data-test="desert-caption"]').textContent; if (text && !window.__captions.includes(text)) window.__captions.push(text); })
        .observe(document.querySelector('[data-test="desert-caption"]'), { childList: true, characterData: true, subtree: true });
      window.__desertRide.autoplay("expert"); window.__desertRide.setSpeedUp(4);
    });
    await phase(page, "practiced");
    const captions = await page.evaluate(() => window.__captions);
    assert(captions.some(text => /空中で「左へ」か「右へ」を押し続けて/.test(text)), `the lesson teaches the spin (${captions.join(" / ")})`);
    assert(captions.some(text => /ゲージが目印まで溜まったら「BOOST」で加速/.test(text)), `the lesson explains stocked boost (${captions.join(" / ")})`);
    // 2026-11-25: 壁の後にカーブ（切り込み）と砂流れの段。ヌールが話す
    assert(captions.some(text => /矢印の向きに合わせて「左へ」を押して 切り込んで/.test(text)), `the lesson teaches carving (${captions.join(" / ")})`);
    assert(captions.some(text => /砂が流れてる所に乗ってみて/.test(text)) && captions.some(text => /砂が運んでくれるの/.test(text)), `the lesson rides a sand flow (${captions.join(" / ")})`);
    assert.match(await page.locator(t("desert-practiced")).innerText(), /練習おわり/);
    await page.locator(t("desert-start")).tap();
    await phase(page, "run");
    await autoplayToResult(page, "none");
    assert.equal(await page.locator(t("desert-result")).getAttribute("data-rank"), "C", "dodging without any jump is a C");
    assert.match(await resultText(page), /大ジャンプ 0 回/);
    await page.locator(t("desert-leave")).tap();
    await page.locator(t("desert-page-best")).first().waitFor();
  }, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  // 2026-11-11: カーブの案内とカービング、ブースト中の曲の速さ、なるの名乗り
  // 2026-11-11 オーナー「ジャンプ中にタイミングよく押すと着地が決まる仕様が気づきづらい」「ブーストは溜まるとどんどん放電みたいな演出」
  await check("landing-cue-on-the-jump-button-and-boost-discharge-grows-with-the-gauge", async page => {
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    await ride(page, () => { const r = window.__desertRide; r.skipCountdown(); r.pause(true); });
    const cue = () => page.evaluate(() => {
      const r = window.__desertRide; r.redraw();
      const button = document.querySelector('[data-test="desert-jump"]'), tag = button.querySelector(".dr-land-tag"), ring = button.querySelector(".dr-land-ring");
      return { state: button.dataset.land, air: r.game.air, art: button.dataset.air, label: button.getAttribute("aria-label"),
        ring: Number(button.style.getPropertyValue("--land")), ringShown: getComputedStyle(ring).opacity === "1",
        tag: tag.textContent, tagShown: getComputedStyle(tag).opacity === "1" };
    });
    // 平地のホップは自動着地。大ジャンプの輪は出さず、任意の構えはできる。
    await ride(page, () => { const r = window.__desertRide; r.advance(1, {}); r.press(); r.advance(0.05, {}); });
    let c = await cue();
    assert(c.air > 0 && c.state === "hop" && c.tagShown && !c.ringShown, "a hop shows its own tag without a timing ring");
    assert.equal(c.tag, "自動着地");
    assert.equal(c.art, "");
    assert.equal(c.label, "着地の構え（任意）");
    assert(await ride(page, () => { const r = window.__desertRide; r.press(); r.redraw(); return r.game.landingPress !== null && r.fx.pose === "riderBrace"; }),
      "pressing during a hop can still brace the rider");
    // 大ジャンプ: 輪が外から縮み「重なったら押す」→ 完璧の窓で輪がボタンに重なり「今！」→ 押すと「構えた！」
    await ride(page, async () => {
      const r = window.__desertRide;
      const { nextBumpDistance } = await import("./js/minigames/desert-ride-model.js");
      while (r.game.air > 0) r.advance(1 / 60, {});
      while (nextBumpDistance(r.game) > r.game.speed * 0.1) r.advance(1 / 60, {});
      r.press(); r.advance(0.1, {});
    });
    c = await cue();
    assert.equal(c.state, "wait"); assert.equal(c.tag, "重なったら押す"); assert(c.tagShown && c.ringShown, "the ring and the tag show in the air");
    assert.equal(c.art, "true"); assert.equal(c.label, "着地");
    assert(c.ring > 0.5 && c.ring <= 1, `the ring starts wide (${c.ring})`);
    await ride(page, () => { const r = window.__desertRide; while (r.game.air > 0.45) r.advance(1 / 60, {}); });
    const soon = await cue();
    assert.equal(soon.state, "soon"); assert(soon.ring < c.ring, "the ring closes in");
    await ride(page, () => { const r = window.__desertRide; while (r.game.air > 0.25) r.advance(1 / 60, {}); });
    c = await cue();
    assert.equal(c.state, "now"); assert.equal(c.tag, "今！"); assert.equal(c.ring, 0, "the ring sits on the button in the perfect window");
    await ride(page, () => window.__desertRide.press());
    c = await cue();
    assert.equal(c.state, "set"); assert.equal(c.tag, "構えた！");
    await ride(page, () => { const r = window.__desertRide; while (r.game.air > 0) r.advance(1 / 60, {}); });
    c = await cue();
    assert(c.state === "" && !c.tagShown && !c.ringShown, "the cue leaves on landing");
    assert(await ride(page, () => window.__desertRide.game.stats.perfect >= 1), "pressing on the cue lands perfectly");
    // 放電: 溜まるほど BOOST ボタンとゲージの稲妻が増え、満タンで最大。ブースト中は止まる
    const zaps = level => page.evaluate(async level => {
      const r = window.__desertRide; r.game.gauge = level;
      await new Promise(resolve => setTimeout(resolve, 90)); r.redraw();
      const lit = selector => [...document.querySelectorAll(`${selector} path.core`)].filter(path => path.getAttribute("d")).length;
      return { charge: document.querySelector('[data-test="desert-ride"]').dataset.charge, button: lit(".dr-zap-button"), gauge: lit(".dr-zap-gauge") };
    }, level);
    assert.deepEqual(await zaps(0), { charge: "", button: 0, gauge: 0 }, "no discharge with an empty gauge");
    let most = { button: 0, gauge: 0 };
    for (let i = 0; i < 4; i++) { const z = await zaps(0.3); assert.equal(z.charge, "low"); most = { button: Math.max(most.button, z.button), gauge: Math.max(most.gauge, z.gauge) }; }
    assert(most.button <= 3 && most.gauge <= 3, `a little charge, a little discharge (${JSON.stringify(most)})`);
    const full = await zaps(1);
    assert.equal(full.charge, "max");
    assert(full.button >= 5 && full.gauge >= 5, `a full gauge discharges hard (${JSON.stringify(full)})`);
    assert(full.button > most.button, "more bolts as the gauge fills");
    await ride(page, () => { const r = window.__desertRide; r.game.fallT = 0; r.boost(); });
    await page.waitForTimeout(90);
    const during = await page.evaluate(() => { window.__desertRide.redraw(); return { charge: document.querySelector('[data-test="desert-ride"]').dataset.charge, lit: [...document.querySelectorAll(".dr-zap path.core")].filter(path => path.getAttribute("d")).length }; });
    assert.deepEqual(during, { charge: "", lit: 0 }, "the charge is spent by the boost");
    // 光は絵の形に沿う drop-shadow だけ。箱の形の光（box-shadow）は付けない（同日「うっすら水色の四角が見える」）
    await page.waitForFunction(() => document.querySelector('[data-test="desert-boost"]').classList.contains("art-ready"));
    assert.equal(await page.locator(t("desert-boost")).evaluate(node => getComputedStyle(node).boxShadow), "none", "no square glow while boosting");
    // 効果音（2026-11-11 オーナー「ビリビリなる効果音」→「わかりやすい雷みたいなビリビリ」「ブースト時も効果音、早そうな」）:
    // 溜まっている間は「ビリッ」が1発ずつ鳴り、鳴った瞬間にボタンとゲージが光る。ブースト中は鳴らず、風切りに替わる。
    // 音を出せない環境でも、鳴らすつもりの音（「ビリッ」の数・ループの音量）で確かめる
    await page.evaluate(() => {
      window.__bursts = 0;
      const root = document.querySelector('[data-test="desert-ride"]');
      new MutationObserver(() => { if (root.dataset.zap === "burst") window.__bursts += 1; }).observe(root, { attributes: true, attributeFilter: ["data-zap"] });
    });
    const zapsBefore = await page.evaluate(() => window.__desertRide.soundLevels().zaps);
    await ride(page, () => { const r = window.__desertRide; r.game.boostT = 0; r.game.fallT = 0; r.game.gauge = 1; r.pause(false); });
    await page.waitForFunction(before => window.__desertRide.soundLevels().zaps >= before + 3 && window.__bursts >= 2, zapsBefore, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__desertRide.soundLevels().boostLoop), 0, "no wind rush before the boost");
    await ride(page, () => { const r = window.__desertRide; r.game.fallT = 0; r.boost(); });
    await page.waitForFunction(() => window.__desertRide.soundLevels().boostLoop > 0);
    const zapsDuring = await page.evaluate(() => window.__desertRide.soundLevels().zaps);
    await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => window.__desertRide.soundLevels().zaps), zapsDuring, "the zaps stop while boosting");
  });

  // 2026-11-25 オーナー「砂流れ（通ると加速するゾーン）をたまに入れたい」「体勢崩した時とかブーストで立て直すとか文字が出るのは無くしたい」
  await check("sand-flow-speeds-up-and-run-falls-show-no-text", async page => {
    // キャンバスに描いた文字を記録する（立て直しの札は練習だけ）
    await page.addInitScript(() => {
      window.__drawn = [];
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) { window.__drawn.push(String(text)); return fill.call(this, text, ...rest); };
    });
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    await ride(page, () => window.__desertRide.skipCountdown());
    const flows = await ride(page, () => window.__desertRide.course.flows);
    assert(flows.length >= 2, `the course has a few sand flows (${flows.length})`);
    // 帯に乗ると、通常の最高速を超えて速くなる。文字は出さず、砂色の輪で知らせる
    const flow = flows[0];
    await page.evaluate(flow => { const g = window.__desertRide.game; g.z = flow.z - 4; g.x = flow.x; g.vx = 0; g.speed = 34; g.fallT = 0; }, flow);
    await page.waitForFunction(() => !!window.__desertRide.game.inFlow && window.__desertRide.fx.rings.includes("flow")); // 乗った瞬間に砂色の輪
    await page.waitForFunction(() => window.__desertRide.game.speed > 36);
    assert.equal(await page.locator(t("desert-guide")).isVisible(), false, "no guide bubble in the run");
    // 岩に当たっても「転倒…」「BOOST で立て直せ！」「リカバリー」の文字は出さない。BOOST のボタンが光るだけ
    await ride(page, () => { window.__drawn.length = 0; });
    const rock = await ride(page, () => { const g = window.__desertRide.game; return g.course.features.find(f => f.kind === "rock" && f.z > g.z + 120 && !g.course.flows.some(w => f.z > w.z - 20 && f.z < w.z + w.length + 40)); });
    await page.evaluate(rock => { const g = window.__desertRide.game; g.z = rock.z - 3; g.x = rock.x; g.vx = 0; g.gauge = 0.6; g.chargedAt = g.t; g.boostT = 0; g.speed = 30; }, rock);
    // 立て直せるフレームで表示を読み、同じフレームで BOOST を押す（本番の受付は0.45秒）。
    const fallFrame = await page.waitForFunction(() => {
      const ride = window.__desertRide;
      if (ride.game.falls !== 1 || document.querySelector('[data-test="desert-ride"]').dataset.recover !== "ready") return false;
      const text = { pop: document.querySelector(".dr-pop").textContent, drawn: window.__drawn.join(" ") };
      ride.boost();
      return text;
    });
    const fallen = await fallFrame.jsonValue();
    assert.doesNotMatch(fallen.pop, /転倒|回り切れず/, "no fall label");
    assert.doesNotMatch(fallen.drawn, /立て直/, "no recover banner on the canvas");
    await page.waitForFunction(() => window.__desertRide.game.stats.recoveries === 1);
    await page.waitForTimeout(200);
    const recovered = await ride(page, () => ({ pop: document.querySelector(".dr-pop").textContent, drawn: window.__drawn.join(" ") }));
    assert.doesNotMatch(`${recovered.pop} ${recovered.drawn}`, /リカバリー|立て直/, "no recovery label");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    // 練習では、ヌールの説明と一緒に立て直しの札を出す
    await page.locator(t("desert-practice")).click();
    await phase(page, "practice");
    await ride(page, async () => { const { PRACTICE_WALL } = await import("./js/minigames/desert-ride-model.js"); window.__drawn.length = 0; const g = window.__desertRide.game; g.z = PRACTICE_WALL - 4; g.x = 0; g.vx = 0; g.gauge = 0.6; g.chargedAt = g.t; g.boostT = 0; g.speed = 20; });
    await page.waitForFunction(() => window.__desertRide.game.falls >= 1);
    await page.waitForFunction(() => window.__drawn.some(text => /立て直せ/.test(text)));
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-leave")).click();
  });

  await check("curve-tip-carving-boost-tempo-and-the-hidden-boss-banner", async page => {
    await page.evaluate(() => localStorage.setItem("suien_desert_ride_preview", JSON.stringify({ score: 1, rank: "C", rulesVersion: 2, beatNoor: true })));
    await page.goto(new URL("desert-ride.html?course=left-bowl", page.url()).href);
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-menu")).waitFor();
    await page.locator(t("desert-help")).click();
    assert.equal(await page.locator(`${t("desert-help-card")}[data-how="carve"] .dr-how-note`).innerText(), "矢印の向きへ切り込む");
    await page.locator(t("desert-help-more")).click();
    assert.match(await page.locator(t("desert-help-panel")).innerText(), /カーブでは外へ流される 曲がる向きへ切り込むほど熱が高まり 金の残像と砂しぶきが出る 刻むたびにブーストが溜まる/);
    await page.locator(t("desert-help-close")).click();
    // なるとの勝負: スタートの合図の間だけ、人物と数字に重ならない画面の下に名乗りが出る（なるは段の札の4枚目・DSR107）
    await page.locator(t("desert-tier-naru")).click();
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal((await page.locator(t("desert-versus")).innerText()).replace(/\s+/g, " "), "好敵手 VS なる"); // 2026-11-13 オーナー「裏ボスなる　とかシステム的な書き方はしないで」
    await page.waitForFunction(() => {
      const node = document.querySelector('[data-test="desert-versus"]');
      return window.__desertRide.countdown > 0 && node.classList.contains("show") && Number(getComputedStyle(node).opacity) > 0;
    });
    const banner = await page.evaluate(() => {
      const node = document.querySelector('[data-test="desert-versus"]'), root = document.querySelector('[data-test="desert-ride"]').getBoundingClientRect(), box = node.getBoundingClientRect();
      return { shown: node.classList.contains("show") && getComputedStyle(node).opacity !== "0", top: (box.top - root.top) / root.height, counting: window.__desertRide.countdown > 0 };
    });
    assert(banner.counting && banner.shown, "the boss banner shows during the countdown");
    assert(banner.top > 0.7, `the banner sits below the riders (${banner.top})`);
    await page.waitForFunction(() => window.__desertRide.countdown <= 0);
    assert.equal(await page.locator(t("desert-versus")).evaluate(node => node.classList.contains("show")), false, "the banner leaves at GO");
    assert(await ride(page, () => window.__desertRide.rival.samples.some(s => s.boostT > 0) && window.__desertRide.rival.samples.some(s => Math.abs(s.rot) > 0.25)), "Naru's boosts and spins are in the playback");
    // なるの滑る絵（#3222）を読みに行っている（読めない時は図形で描く）
    assert(await page.evaluate(() => performance.getEntriesByType("resource").some(entry => /\/rider_naru_ride\.webp$/.test(entry.name))), "Naru's rider art is requested");
    // カーブ（2026-11-13 オーナー「カービングの説明が長い。文字で説明するよりエフェクトで」）: 文字の案内は出さない。
    // 切り込んでいない間は人物の横に切り込む向きの矢印、切り込むと「+30」とゲージへ飛ぶ光の粒、粒が届くとゲージが光る
    await ride(page, () => { const r = window.__desertRide; while (r.game.z < 470) r.advance(1 / 60, {}); r.game.x = 0; r.game.vx = 0; });
    await page.waitForFunction(() => window.__desertRide.fx.curveCue);
    assert.equal(await page.locator(t("desert-caption")).innerText(), "", "no text tip in the curve");
    assert.equal(await ride(page, () => window.__desertRide.fx.orbs), 0, "no orbs before anything is earned");
    await ride(page, () => window.__desertRide.setInput(true, false)); // 左カーブへ左へ切り込む
    await page.waitForFunction(() => document.querySelector('[data-test="desert-ride"]').dataset.carve === "on");
    await page.waitForFunction(() => window.__desertRide.fx.orbs > 0, null, { timeout: 5000 });
    assert.equal(await ride(page, () => window.__desertRide.fx.curveCue), false, "the arrows go away once carving");
    await page.waitForFunction(() => document.querySelector('[data-test="desert-gauge"]').dataset.gain === "on", null, { timeout: 5000 });
    // 1回目の加点は0.4秒でゲージ約0.04。0.05を超えることは2回目の加点後に確かめる。
    await page.waitForFunction(() => { const g = window.__desertRide.game; if (Math.abs(g.x) > 0.6) { g.x = 0; g.vx = 0; } return g.stats.carves >= 2; });
    const carved = await ride(page, () => { const g = window.__desertRide.game; window.__desertRide.setInput(false, false); return { gauge: g.gauge, event: g.events.some(e => e.kind === "carve" && e.points > 0), falls: g.falls }; });
    // カービングの演出（2026-11-25）: 切り込むほど熱が上がり、刻みごとに上がっていく音と金の輪
    const carveFx = await ride(page, () => ({ heat: window.__desertRide.fx.carveHeat, chain: window.__desertRide.fx.carveChain, cues: window.__desertRide.soundLevels().cues }));
    assert(carveFx.heat > 0.2, `carving heats up the effects (${carveFx.heat})`);
    assert(carveFx.chain >= 1 && carveFx.cues.includes("carve"), `each carve tick chimes (${carveFx.cues.join(",")})`);
    assert(carved.event && carved.gauge > 0.05, `carving charges the gauge (${carved.gauge})`);
    // 一度切り込めたら、もう矢印は出ない
    await ride(page, () => { const g = window.__desertRide.game; g.x = 0; g.vx = 0; });
    await page.waitForTimeout(150);
    assert.equal(await ride(page, () => window.__desertRide.fx.curveCue), false, "no arrows after the first carve");
    await page.waitForFunction(() => document.querySelector('[data-test="desert-ride"]').dataset.carve === "");
    // ブースト中・終了後・メニューへ戻った後も曲は通常の速さ
    const audioUrl = new URL("js/core/audio.js", page.url()).href;
    await page.evaluate(async url => { window.__audio = await import(url); }, audioUrl);
    assert.equal(await page.evaluate(() => window.__audio.bgmPlaybackRate()), 1, "normal tempo outside a boost");
    await ride(page, () => { const r = window.__desertRide; r.game.x = 0; r.game.vx = 0; r.game.fallT = 0; r.game.gauge = 1; r.boost(); });
    await page.waitForFunction(() => document.querySelector('[data-test="desert-ride"]').dataset.boost === "on");
    assert.equal(await page.evaluate(() => window.__audio.bgmPlaybackRate()), 1, "boost keeps the music at its normal tempo");
    await ride(page, () => { window.__desertRide.game.boostT = 0.02; });
    await page.waitForFunction(() => window.__desertRide.game.boostT === 0);
    assert.equal(await page.evaluate(() => window.__audio.bgmPlaybackRate()), 1, "boost end keeps normal tempo");
    await ride(page, () => { const r = window.__desertRide; r.game.fallT = 0; r.game.gauge = 1; r.boost(); });
    await page.waitForFunction(() => window.__desertRide.game.boostT > 0);
    assert.equal(await page.evaluate(() => window.__audio.bgmPlaybackRate()), 1, "a second boost also keeps normal tempo");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    assert.equal(await page.evaluate(() => window.__audio.bgmPlaybackRate()), 1, "quitting mid-boost restores the tempo");
    // 次の滑走では、一度切り込めたので案内は出ない。入口ではなるの札が選ばれたまま（DSR107）なので、段の札を選び直してヌールと滑る
    assert.equal(await page.locator(t("desert-tier-naru")).getAttribute("aria-checked"), "true", "the menu keeps the last opponent");
    await page.locator(`${t("desert-tier")}[data-tier="${await page.evaluate(() => window.__desertRide.tier)}"]`).click();
    await page.locator(t("desert-start")).click();
    await phase(page, "run");
    assert.equal(await page.evaluate(() => window.__desertRide.raceWith), "noor");
    assert.equal(await page.locator(t("desert-versus")).evaluate(node => node.classList.contains("show")), false, "no boss banner against Noor");
    await ride(page, () => window.__desertRide.skipCountdown());
    await ride(page, () => { const r = window.__desertRide; while (r.game.z < 420) r.advance(1 / 60, {}); r.game.x = 0; r.game.vx = 0; });
    await page.waitForFunction(() => window.__desertRide.game.z > 470);
    assert.equal(await page.locator(t("desert-caption")).innerText(), "", "the curve tip is shown once");
    await page.keyboard.press("Escape");
    await page.locator(t("desert-quit-confirm")).click();
    await phase(page, "menu");
    await page.locator(t("desert-leave")).click();
    await page.locator(t("desert-page-start")).waitFor();
  });
  await check("chapter-four-desk-talks-outing-record-sunset-day-use-save-load-and-interrupt", async page => {
    const { frame, action, level, finish, result } = await chapterDunes(page);
    page.setDefaultTimeout(30000);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 4, day: 46, slot: 0, phase: "daily", money: 50000, stamina: 100, lovers: [], contacts: ["sumi"] });
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch3_preview_seen: true,
        _overseas_companion: { decided: true, companion: null, supports: [] }, _ch4_sheikh_revealed: false, _ch4_strategy: "sakura",
        _ch4: { startDay: 46, day: 1, stage: 4, part: "free", titleSeen: true, resolution: 0, attempts: 0, firstDay: null,
          read: { ch4_sumi_training: true, ch4_strategy: true, ch4_opening: true, ch4_arrival_inn: true } } };
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); core.save(); core.requestResumeOnBoot();
    });
    const arm = () => page.evaluate(async () => { const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true; vn.vnTest.choose = () => 0; });
    await page.reload();
    await page.locator(t("ch4-free")).waitFor({ timeout: 60000 });
    await arm();
    const before = await get(page);
    const freeDay = day => page.locator(t("ch4-free")).getByRole("heading", { name: new RegExp(`^DAY ${day}・`) }).waitFor();
    const talksDone = n => page.waitForFunction(n => window.__remake.state.flags._ch4_desert?.talks === n, n);
    // DAY1: デスクをのぞく → 名乗り → 登場カットイン。同じ日は二度話せない。
    assert.match(await page.locator(t("ch4-go-tour_desk")).innerText(), /カフェ/);
    assert.equal(await page.locator(t("ch4-go-dunes")).count(), 0, "the dunes wait for the invitation");
    await page.locator(t("ch4-go-tour_desk")).click();
    await talksDone(1);
    await freeDay(1);
    let value = await get(page);
    // 立ち絵があるので、登場カットインは会話エンジンが名乗りの直後に出す（このテストは早送りなので既読の印だけが付く）
    assert.equal(value.met.noor, true); assert.equal(value.flags._intro_noor, true, "the guide's intro cut-in is marked as seen");
    assert(await page.locator(t("ch4-go-tour_desk")).isDisabled(), "one talk per day");
    assert.equal(value.flags._ch4.day, 1, "talking does not advance the day");
    // DAY2・DAY3: 続きの会話 → 誘い → 砂丘が地図に出る
    await page.locator(t("ch4-go-inn")).click(); await freeDay(2);
    await page.locator(t("ch4-go-tour_desk")).click(); await talksDone(2); await freeDay(2);
    await page.locator(t("ch4-go-inn")).click(); await freeDay(3);
    // 旧カードの地図（5日）は以前と同じ3回目で誘う（店の3つ目は飛ばして、段階は全部読んだ扱い）
    await page.locator(t("ch4-go-tour_desk")).click(); await talksDone(4);
    await page.locator(".toast", { hasText: "ヌールと砂丘へ" }).waitFor();
    await freeDay(3);
    value = await get(page);
    assert(value.affinity.noor > 0, "talking at the café raises Noor's affinity");
    assert.equal(await page.locator(t("ch4-go-tour_desk")).count(), 0, "the desk gives way to the dunes");
    assert.match(await page.locator(t("ch4-go-dunes")).innerText(), /ヌールと砂丘へ/);
    assert.match(await page.locator(t("ch4-free")).innerText(), /昼の行動を1つ使う/);
    // 砂丘へ: 到着の場面 → 外出を確定 → 練習 → 本番 → 記録
    await page.locator(t("ch4-go-dunes")).click();
    await frame.locator("#play").waitFor({ timeout: 90000 });
    assert.match(await page.locator("#bg .bg-img").last().evaluate(node => node.style.backgroundImage), /bg_dubai_dunes_day/, "the arrival scene uses the adopted dunes background");
    value = await get(page);
    assert.equal(value.slot, 1, "the trip spends the daytime action (shared with the camel race)");
    assert.deepEqual(value.flags._ch4_desert, { v: 2, talks: 4, chats: 0, lastTalkDay: 3, outings: 1, lastOutingDay: 3 }, "the outing is spent when the trip starts");
    assert.equal(value.money, before.money, "the first trip is free");
    assert.equal(value.desert, undefined);
    await frame.getByText("練習完了").waitFor({ timeout: 90000 });
    await action("home").click();
    assert.equal(await level("easy").getAttribute("aria-pressed"), "true");
    for (const id of ["normal", "hard"]) assert.equal(await level(id).getAttribute("data-do"), "tier-lock");
    const speech = frame.locator(".talk");
    assert.match(await speech.innerText(), /ヌール[\s\S]*初級/);
    await action("tip").click();
    assert.match(await speech.innerText(), /隙間/);
    await level("hard").click();
    assert.match(await speech.innerText(), /中級で私に勝/);
    assert.equal(await level("easy").getAttribute("aria-pressed"), "true", "a locked tier changes the advice, not the selection");
    assert.match(await action("race").innerText(), /初級/);
    await action("intro").click();
    assert.match(await speech.innerText(), /初級/);
    await action("help").click();
    assert.match(await frame.locator(".guide").innerText(), /空中で左か右を長押しして回転！/);
    await action("home").click();
    await finish("race", "good");
    await page.locator(".toast", { hasText: "ヌール「" }).waitFor();
    await page.locator(".toast", { hasText: "初めての完走" }).waitFor();
    assert.match(await result(), /初級/);
    assert.match(await result(), /VICTORY/);
    assert.match(await result(), /初級をクリア 中級が開いた/);
    assert.match(await result(), /NEW BEST!/);
    value = await get(page);
    // 初級は自己ベスト・評価のご褒美・勝ち数（なるが来る・初勝利の場面）に数えない。完走の数と初回の報酬は数える
    assert.equal(value.desert.runs, 1); assert.equal(value.desert.best, null); assert.equal(value.desert.bestRank, null);
    assert.equal(value.desert.wins, 0); assert.equal(value.desert.easyBest.tier, "easy"); assert.equal(value.desert.easyBest.race.won, true);
    assert.deepEqual(value.growth.playTiers.desert.cleared, ["easy"]);
    assert.deepEqual(value.desert.firstClear, { chapter: 4, day: 48 }); assert.equal(value.desert.rewarded, true);
    assert.deepEqual(value.stats, before.stats, "no direct stat gain"); assert.equal(value.money, before.money);
    await action("home").click();
    assert.equal(await level("normal").getAttribute("data-do"), "normal");
    assert.equal(await level("hard").getAttribute("data-do"), "tier-lock");
    assert.equal(await level("hard").getAttribute("aria-label"), "上級（まだ選べません）", "開き方は書かない（2026-12-19 オーナー）");
    assert.match(await level("easy").innerText(), /✓/);
    await level("normal").click();
    assert.equal(await level("normal").getAttribute("aria-pressed"), "true");
    assert.match(await speech.innerText(), /中級/);
    await action("tip").click();
    assert.match(await speech.innerText(), /着地/);
    assert.match(await action("race").innerText(), /中級/);
    // 選択は iframe から postMessage で届く。親の段の記録に反映されてから検査する。
    await page.waitForFunction(() => window.__remake.state.growth.playTiers.desert.last === "normal");
    assert.equal((await get(page)).growth.playTiers.desert.last, "normal", "the chosen tier is remembered in the save");
    await finish("race", "good");
    assert.match(await result(), /中級/);
    assert.doesNotMatch(await result(), /クリア|開いた/);
    value = await get(page);
    assert.equal(value.desert.runs, 2); assert.equal(value.desert.best.rank, "B"); assert.equal(value.desert.bestRank, "B");
    assert.equal(value.desert.wins, 0); assert.equal(value.desert.best.race.won, false); assert.equal(value.desert.best.tier, "normal");
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem("suien_remake_save"))).desert.bestRank, "B", "recorded to the autosave");
    // 同じ外出の中の再挑戦（同じ段）: 行動は増えず、記録だけ増える。自己ベストは点数で更新。回ってブーストすればヌールに勝つ（勝ちのひとこと）
    await finish("retry", "expert");
    await page.locator(".toast", { hasText: "ヌール「悔しいけど 今日は私の負け 次は負けないからね」" }).waitFor();
    assert.match(await result(), /中級をクリア 上級が開いた/);
    assert.match(await frame.locator(".panel > small").innerText(), /中級/);
    value = await get(page);
    assert.equal(value.desert.runs, 3); assert.equal(value.desert.bestRank, "S"); assert.equal(value.flags._ch4_desert.outings, 1);
    assert.equal(value.desert.wins, 1);
    assert.match(await result(), /NEW BEST!/);
    // 上級を初めてクリアすると経験値（各ゲーム一度だけ・growth.js が精算）
    const beforeHard = value.growth;
    await action("home").click();
    assert.equal(await level("extra").getAttribute("data-do"), "locked");
    assert.equal((await level("extra").innerText()).trim(), "???");
    await level("extra").click();
    const guide = await frame.locator(".guide").innerText();
    assert.match(guide, /上級の初クリアで経験値/);
    // 隠しレースの開き方は書かない（2026-12-19 オーナー「解放条件とか書かなくていい」）。ヌールの台詞だけ
    assert.doesNotMatch(guide, /隠しレース|ヌールに勝つと/);
    assert.match(guide, /私に勝ったら紹介するね/);
    await action("home").click();
    await level("hard").click();
    assert.match(await speech.innerText(), /上級/);
    await action("tip").click();
    assert.match(await speech.innerText(), /ブースト/);
    await finish("race", "expert");
    assert.match(await frame.locator(".panel > small").innerText(), /上級/);
    assert.match(await result(), /サンドボードの上級をクリア！/);
    assert.match(await result(), /なるとの勝負が解放された/);
    value = await get(page);
    assert.deepEqual(value.growth.playTiers.desert.cleared, ["easy", "normal", "hard"]);
    assert.equal(value.growth.rewards["desert-hard"], true);
    assert.equal(value.growth.earned, beforeHard.earned);
    const extra = await page.evaluate(async level => (await import("./js/core/level-skills.js")).levelPerks(level).exp, beforeHard.level);
    const hardXp = 120 + 1.5 * (beforeHard.level - 1);
    assert.equal(value.growth.xp - beforeHard.xp, Math.round(hardXp * (1 + extra / 100)), "first hard clear respects the current level and XP bonus");
    assert.equal(value.desert.runs, 4); assert.equal(value.desert.wins, 2, "a hard win counts like a middle-tier win");
    // 初めて勝った日は、夕日の前に旗の下で短く話す
    await page.evaluate(async () => {
      const { hooks } = await import("./js/vn/engine.js");
      window.__played = [];
      const previous = hooks.onEnter;
      hooks.onEnter = (id, dlg) => { window.__played.push(id); return previous?.(id, dlg); };
    });
    // 砂丘を下りる → （初勝利の会話）→ 夕日の場面（大会前の分岐）→ 地図。今日はもう行けない。
    await action("exit").click();
    await freeDay(3);
    const played = await page.evaluate(() => window.__played);
    assert(played.indexOf("ch4_desert_race_first_win") >= 0 && played.indexOf("ch4_desert_race_first_win") < played.indexOf("ch4_desert_sunset_first"),
      `the first win talk comes before the sunset (${played.join(", ")})`);
    assert(await page.locator(t("ch4-go-dunes")).isDisabled(), "no second trip on the same day");
    assert.match(await page.locator(t("ch4-free")).innerText(), /今日はもう砂丘へ行った/);
    value = await get(page);
    assert.equal(value.flags._ch4.day, 3); assert.equal(value.day, 48, "the trip itself does not advance the calendar");
    // SAVE → LOAD: 記録と行動の消費が残る
    await page.reload();
    await page.locator(t("title-continue")).click();
    await arm();
    await page.locator(t("ch4-free")).waitFor({ timeout: 60000 });
    value = await get(page);
    assert.equal(value.desert.bestRank, "S"); assert.equal(value.desert.runs, 4);
    assert.deepEqual(value.flags._ch4_desert, { v: 2, talks: 4, chats: 0, lastTalkDay: 3, outings: 1, lastOutingDay: 3 });
    assert(await page.locator(t("ch4-go-dunes")).isDisabled());
    // 翌日はまた行ける。2回目の外出は短い到着 → 練習なしで本番。途中で中断（再読込）しても外出の消費だけ残り、記録は増えない。
    await page.locator(t("ch4-go-inn")).click(); await freeDay(4);
    assert(!(await page.locator(t("ch4-go-dunes")).isDisabled()));
    assert.match(await page.locator(t("ch4-free")).innerText(), /自己ベスト/);
    assert.match(await page.locator(t("ch4-free")).innerText(), /6,000円/, "the second trip shows the tour fee");
    const moneyBefore = (await get(page)).money;
    await page.locator(t("ch4-go-dunes")).click();
    await action("race").waitFor({ timeout: 90000 });
    assert.equal(await level("naru").getAttribute("data-do"), "naru");
    assert.equal(await level("naru").innerText(), "EX");
    value = await get(page);
    assert.equal(value.desert.naruMet, true);
    // 段は保存から: 3段とも開いていて、前に選んだ上級が選ばれている（上級はクリア済み）
    for (const id of ["easy", "normal", "hard"]) assert.equal(await level(id).getAttribute("data-do"), id);
    assert.equal(await level("hard").getAttribute("aria-pressed"), "true");
    assert.match(await level("hard").innerText(), /✓/);
    await action("race").click();
    await page.waitForFunction(() => document.querySelector('[data-test="sandboard-frame"]')?.contentWindow?.rideDistance?.() > 40);
    value = await get(page);
    assert.equal(value.flags._ch4_desert.outings, 2);
    assert.equal(value.money, moneyBefore - 6000, "from the second trip, the tour fee is paid when the trip starts");
    await page.evaluate(async () => { (await import("./js/core/state.js")).requestResumeOnBoot(); });
    await page.reload();
    await page.locator(t("ch4-free")).waitFor({ timeout: 60000 });
    value = await get(page);
    assert.equal(value.desert.runs, 4, "an interrupted run leaves no record");
    assert.deepEqual(value.flags._ch4_desert, { v: 2, talks: 4, chats: 0, lastTalkDay: 3, outings: 2, lastOutingDay: 4 });
    assert(await page.locator(t("ch4-go-dunes")).isDisabled(), "the interrupted trip still used the day");
    assert.equal(await page.locator(t("sandboard-frame")).count(), 0);
  });

  // 14日のドバイ（版2・日常ループ）でも同じ寄り道: 地図のデスク→誘い→砂丘（昼の行動を使う・体力と能力は変えない）→夜の地図。
  await check("chapter-four-daily-route-desk-and-dunes-on-the-dubai-map", async page => {
    const { frame, action, finish } = await chapterDunes(page);
    page.setDefaultTimeout(30000);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch4-progress.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 3, day: 45, slot: 1, phase: "cleared", money: 50000, stamina: 100, weatherSeed: 5, lovers: [], contacts: ["sumi"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch3_preview_seen: true,
        _friend_ageha: true, _ch3_tournament_won: true, _lime_opened: true, _lime_tut: 1 };
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      for (const who of ["naru", "da_silva", "hajime", "sumi", "pakki", "sensu", "dr_charcoal", "noor"]) value.flags[`_intro_${who}`] = true;
      Object.assign(value.met, { naru: true, noor: true });
      if (!progress.advanceToChapterFour(value)) throw new Error("Chapter boundary failed");
      value.flags._overseas_companion = { decided: true, companion: null, supports: [] };
      value.flags._ch4.titleSeen = true;
      // 三段階（#3779）: 初級はクリア済み（中級が開いていて、既定は開いている中でいちばん上＝中級。中級は前と同じ遊び）
      value.growth = { ...(value.growth || {}), playTiers: { desert: { cleared: ["easy"] } } };
      for (const id of progress.CH4_PREP_SCENES) if (!progress.completeChapterFourScene(value, id)) throw new Error(id);
      value.day += 3;
      if (!progress.departChapterFour(value)) throw new Error("Departure failed");
      value.flags._ch4_desert = { v: 2, talks: 3, chats: 0, lastTalkDay: null, outings: 0, lastOutingDay: null }; // カフェで3つ話した後
      value.flags._ch4_tour = { with: "naru" }; // 初日の街回り（DAY1の昼の強制イベント・SPC28）は済ませた。ここでは昼の行動を確かめる
      value.affinity = { ...(value.affinity || {}), noor: 33 }; // ♥3
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); Object.assign(core.state, value); core.save(); core.requestResumeOnBoot();
    });
    const arm = () => page.evaluate(async () => { const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true; vn.vnTest.choose = () => 0; });
    await page.reload();
    await arm();
    for (const id of ["ch4_opening", "ch4_arrival_inn"]) {
      await page.locator(`[data-test="ch4-scene"][data-scene="${id}"]`).waitFor({ timeout: 60000 });
      await page.locator(t("ch4-continue")).click();
    }
    const dubaiMap = slot => page.waitForFunction(slot => window.__remake.state.slot === slot
      && document.querySelector('.map:not(.done) [data-test="pin-ch4_dubai_inn"]') && !document.querySelector("#modal.show"), slot, { timeout: 60000 });
    // 新しく現れた行き先は地図の登場演出の間は選べないので、ここへ行くボタンが出るまで選び直す
    const go = async pin => {
      for (let i = 0; i < 40 && !(await page.locator(t("map-go")).isVisible().catch(() => false)); i++) {
        await page.locator(t(`pin-${pin}`)).click();
        await page.waitForTimeout(250);
      }
      await page.locator(t("map-go")).click();
    };
    await dubaiMap(0);
    let value = await get(page);
    assert.equal(value.flags._ch4.routeVersion, 2);
    assert.equal(await page.locator(t("pin-ch4_dubai_tour_desk")).count(), 1, "the café is on the Dubai map");
    assert.equal(await page.locator(t("pin-ch4_dubai_dunes")).count(), 0, "the dunes appear after the invitation");
    // ♥3 でカフェに寄ると誘い。一台頼む来店なので 3,000円と行動を1つ使い、好感度も上がる。カフェは地図に残り、砂丘が加わる
    const cafeBefore = await get(page);
    await go("ch4_dubai_tour_desk");
    await page.waitForFunction(() => window.__remake.state.flags._ch4_desert.talks === 4);
    await dubaiMap(1);
    value = await get(page);
    assert.equal(value.money, cafeBefore.money - 3000, "a shisha at the café costs 3,000円");
    assert(value.affinity.noor > cafeBefore.affinity.noor, "talking at the café raises Noor's affinity");
    assert(value.flags._noor_story_seat_edge && value.flags._noor_story_second_cup && value.flags._noor_story_map_corner,
      "three unread Noor café stories are read and saved after the staged talk");
    assert.equal(value.flags._noor_story_water_glass, undefined, "the remaining stories wait for another visit");
    await page.locator(t("pin-ch4_dubai_dunes")).waitFor();
    assert.match(await page.locator(t("pin-ch4_dubai_dunes")).getAttribute("aria-label"), /サンドボード集合場所/);
    assert.equal(await page.locator(t("pin-ch4_dubai_tour_desk")).count(), 1, "the café stays on the map");
    // 砂丘は昼だけ。宿で夜を越して翌日の昼に出かける
    await go("ch4_dubai_inn");
    await dubaiMap(0);
    const before = await get(page);
    await go("ch4_dubai_dunes");
    await frame.locator("#play").waitFor({ timeout: 90000 });
    value = await get(page);
    assert.equal(value.slot, 1, "the trip spends the daytime action once");
    assert.equal(value.money, before.money, "the first outing is free");
    assert.equal(value.flags._ch4_desert.outings, 1);
    await frame.getByText("練習完了").waitFor({ timeout: 90000 });
    await finish("race", "expert");
    assert.match(await frame.locator(".panel > small").innerText(), /中級/, "the highest open tier by default");
    await page.evaluate(() => {
      window.__bgs = [];
      new MutationObserver(() => { for (const node of document.querySelectorAll("#bg .bg-img")) if (!window.__bgs.includes(node.style.backgroundImage)) window.__bgs.push(node.style.backgroundImage); })
        .observe(document.getElementById("bg"), { childList: true, subtree: true, attributes: true });
    });
    await action("exit").click();
    // 夕日の会話のあと、夜の地図へ（日常ループが追加で行動を進めない）
    await dubaiMap(1);
    value = await get(page);
    assert.equal(value.day, before.day); assert.equal(value.slot, 1);
    assert.equal(value.desert.bestRank, "S", "spinning clean landings are an S"); assert.equal(value.desert.rewarded, true);
    assert.equal(value.desert.wins, 1, "spins, clean landings and the boost beat Noor");
    assert.equal(value.stamina, before.stamina, "the trip uses no stamina");
    assert.deepEqual(value.stats, before.stats, "no direct stat gain");
    assert.match(await page.locator(t("pin-ch4_dubai_dunes")).getAttribute("class"), /\boff\b/, "no second trip tonight (the pin stays, disabled)");
    assert(await page.locator(".hud").isVisible(), "the daily HUD comes back");
    assert((await page.evaluate(() => window.__bgs)).some(url => /bg_dubai_dunes_dusk/.test(url)), "the sunset talk uses the adopted dusk background");
  });
  await check("legacy-preview-best-is-separate-from-the-new-landing-rules", async page => {
    await page.evaluate(() => localStorage.setItem("suien_desert_ride_preview", JSON.stringify({ score: 99999, rank: "S", beatNoor: true })));
    await page.goto(new URL("desert-ride.html?course=ridge", page.url()).href);
    assert.match(await page.locator(t("desert-page-legacy-best")).innerText(), /旧ルール.*99,999/);
    assert.equal(await page.locator(t("desert-page-best")).count(), 0);
    await page.locator(t("desert-page-start")).click();
    await page.locator(t("desert-menu")).waitFor();
    assert.match(await page.locator(t("desert-legacy-best")).innerText(), /99,999/);
    assert.equal(await page.locator(t("desert-best")).count(), 0, "the old score is not the target for the new rules");
    await page.locator(t("desert-start")).click();
    await autoplayToResult(page, "perfect");
    // 2026-11-25（DSR89）に境目を上げたので、回らず着地を決める滑りはこのコースで B
    assert.equal(await page.locator(t("desert-result")).getAttribute("data-rank"), "B");
    assert.match(await page.locator(t("desert-best")).innerText(), /自己ベスト更新/);
    await page.locator(t("desert-leave")).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_desert_ride_preview")));
    assert.equal(saved.rulesVersion, 2); assert(saved.score < 99999);
    assert.deepEqual(saved.legacyBest, { score: 99999, rank: "S" });
    assert.equal(saved.beatNoor, true);
    await page.reload();
    assert.match(await page.locator(t("desert-page-legacy-best")).innerText(), /99,999/);
    assert.match(await page.locator(t("desert-page-best")).innerText(), /自己ベスト.*B/);
  });

  await check("legacy-main-records-survive-real-auto-and-slot-save-load", async page => {
    const got = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch4-desert-progress.js");
      const value = core.newGame();
      const old = { finished: true, score: 30000, rank: "S", time: 48, maxCombo: 20, falls: 0 };
      value.desert = { runs: 7, best: old, bestRank: "S", rewarded: true, wins: 2, naruMet: true, naruWins: 1, firstClear: { chapter: 4, day: 46 } };
      const saved = progress.recordDesertResult(value, { ...old, score: 3500, rank: "B", rulesVersion: 2 });
      core.save();
      const auto = structuredClone(core.load().desert);
      const slotSaved = core.saveToSlot("suien_remake_slot1");
      core.state.desert = null;
      const loaded = core.loadFromSlot("suien_remake_slot1");
      return { newBest: saved.newBest, auto, slotSaved, slot: structuredClone(loaded?.desert), unlocked: progress.desertRivals(loaded) };
    });
    assert.equal(got.newBest, true); assert.equal(got.slotSaved, true);
    assert.equal(got.auto.best.score, 3500); assert.equal(got.auto.best.rulesVersion, 2);
    assert.equal(got.auto.legacyBest.score, 30000); assert.equal(got.auto.bestRank, "S");
    assert.equal(got.auto.runs, 8); assert.equal(got.auto.rewarded, true);
    assert.equal(got.auto.wins, 2); assert.equal(got.auto.naruWins, 1); assert.equal(got.auto.naruMet, true);
    assert.deepEqual(got.slot, got.auto);
    assert.deepEqual(got.unlocked, ["noor", "naru"]);
  });

  // DSR20: 段階の会話と♥3の問いを読んだ♥5の来店で、締めくくり（マウスピース二本・最後の問い）。恋愛を選ぶと次の砂丘はツアー代なしで、
  // 滑ったあと夕日の砂丘でヌールから告白され、付き合う。
  await check("chapter-four-daily-noor-finale-then-sunset-confession", async page => {
    const { action, level } = await chapterDunes(page);
    page.setDefaultTimeout(30000);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch4-progress.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 3, day: 45, slot: 1, phase: "cleared", money: 50000, stamina: 100, weatherSeed: 5, lovers: [], contacts: ["sumi"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch3_preview_seen: true,
        _friend_ageha: true, _ch3_tournament_won: true, _lime_opened: true, _lime_tut: 1 };
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      for (const who of ["naru", "da_silva", "hajime", "sumi", "pakki", "nagumo", "dr_charcoal", "noor"]) value.flags[`_intro_${who}`] = true;
      Object.assign(value.met, { naru: true, noor: true });
      if (!progress.advanceToChapterFour(value)) throw new Error("Chapter boundary failed");
      value.flags._overseas_companion = { decided: true, companion: null, supports: [] };
      value.flags._ch4.titleSeen = true;
      for (const id of progress.CH4_PREP_SCENES) if (!progress.completeChapterFourScene(value, id)) throw new Error(id);
      value.day += 3;
      if (!progress.departChapterFour(value)) throw new Error("Departure failed");
      // カフェの段階を全部読み、♥3の問いに恋愛寄りで答え、砂丘へも一度行った♥5
      value.flags._ch4_desert = { v: 2, talks: 6, chats: 0, lastTalkDay: null, outings: 1, lastOutingDay: null };
      value.flags._ch4_tour = { with: "naru" }; // 初日の街回り（DAY1の昼の強制イベント・SPC28）は済ませた
      value.flags._noor_affinity_question_done = true;
      value.romanceChoices = { bond_q1_noor: { char: "noor", value: 1, day: value.day } };
      value.affinity = { ...(value.affinity || {}), noor: 66 };
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); Object.assign(core.state, value); core.save(); core.requestResumeOnBoot();
    });
    const arm = () => page.evaluate(async () => { const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true; vn.vnTest.choose = () => 0; });
    await page.reload();
    await arm();
    for (const id of ["ch4_opening", "ch4_arrival_inn"]) {
      await page.locator(`[data-test="ch4-scene"][data-scene="${id}"]`).waitFor({ timeout: 60000 });
      await page.locator(t("ch4-continue")).click();
    }
    const dubaiMap = slot => page.waitForFunction(slot => window.__remake.state.slot === slot
      && document.querySelector('.map:not(.done) [data-test="pin-ch4_dubai_inn"]') && !document.querySelector("#modal.show"), slot, { timeout: 60000 });
    const go = async pin => {
      for (let i = 0; i < 40 && !(await page.locator(t("map-go")).isVisible().catch(() => false)); i++) {
        await page.locator(t(`pin-${pin}`)).click();
        await page.waitForTimeout(250);
      }
      await page.locator(t("map-go")).click();
    };
    await dubaiMap(0);
    // ♥5の来店: 締めくくり。最後の問いで「二人で」（choose=0）→ マウスピース二本、恋愛ルート。一台の代金と行動を1つ使う
    const cafeBefore = await get(page);
    await go("ch4_dubai_tour_desk");
    await page.waitForFunction(() => window.__remake.state.finales?.noor);
    await page.locator(".toast", { hasText: "次の砂丘で ヌールが待っている" }).waitFor();
    await dubaiMap(1);
    let value = await get(page);
    assert.equal(value.finales.noor.route, "romance");
    assert.equal(value.romanceChoices.bond_q2_noor.value, 1);
    assert(!value.owned.includes("suyaki_noor"));
    assert.equal(value.flags._kuji_tool_skins?.unlocked?.bond_noor_a, undefined, "finale grants no mouthpiece");
    assert.equal(value.flags._kuji_tool_skins?.unlocked?.bond_noor_b, undefined);
    assert.equal(value.money, cafeBefore.money - 3000);
    assert.equal(value.flags._confession_due, undefined, "no night-walk reservation");
    // 翌日の昼、約束の砂丘（ツアー代なし）。滑らずに下りても、夕日の場面で告白され、付き合う（choose=0）
    await go("ch4_dubai_inn");
    await dubaiMap(0);
    const before = await get(page);
    await page.evaluate(() => {
      window.__bgs = [];
      new MutationObserver(() => { for (const node of document.querySelectorAll("#bg .bg-img")) if (!window.__bgs.includes(node.style.backgroundImage)) window.__bgs.push(node.style.backgroundImage); })
        .observe(document.getElementById("bg"), { childList: true, subtree: true, attributes: true });
    });
    await go("ch4_dubai_dunes");
    await action("race").waitFor({ timeout: 90000 });
    assert.equal(await level("naru").count(), 0, "a day for the two of them");
    assert.equal(await level("extra").getAttribute("data-do"), "locked", "Naru does not come on the confession day");
    await action("exit").click();
    await page.waitForFunction(() => (window.__remake.state.lovers || []).includes("noor"));
    await dubaiMap(1);
    value = await get(page);
    assert.equal(value.money, before.money, "Noor's invitation: no tour fee");
    assert.deepEqual(value.lovers, ["noor"]);
    assert.equal(value.loveLevel.noor, 1);
    assert(value.loverEventsSeen.includes("lover_noor_lv1"), "the first dunes milestone follows the accepted confession");
    assert(value.flags._lime_contact_noor && value.contacts.includes("noor"), "they exchange LIME when they start dating");
    assert.equal(value.flags._noor_confession_other_lover, undefined, "the temporary flag is cleared");
    assert((await page.evaluate(() => window.__bgs)).some(url => /bg_dubai_dunes_dusk/.test(url)), "the confession is on the sunset dunes");
    // 告白は一度だけ。次の砂丘は相場のツアー代
    await go("ch4_dubai_inn");
    await dubaiMap(0);
    const price = await page.evaluate(async () => {
      const desert = await import("./js/chapters/ch4-desert-progress.js");
      return desert.desertOutingStatus(window.__remake.state, 99).price;
    });
    assert.equal(price, 6000);
  });

  // ドバイの日常の保存を LOAD した直後（カフェ・オアシスにも砂丘にもまだ行っていない地図）から、MENU の人間関係がヌールの♥5の締めくくり・
  // 告白を正しく案内する（締めくくり・告白の台詞は ch4_desert.json にあるので、日常へ戻る時に読んでおく。ch4-dubai-daily.js）。
  for (const [variant, expected] of [
    ["finale", { label: "恋愛ルート", next: "次にカフェ・オアシスで会うと 特別なイベントへ" }],
    ["confession", { label: "告白を選べる", next: "次の砂丘（ツアー代なし）で 滑ったあとの夕日の時間へ" }],
  ]) await check(`chapter-four-load-shows-noor-${variant}-menu-hint-before-any-action`, async page => {
    page.setDefaultTimeout(30000);
    await page.evaluate(async variant => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch4-progress.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 3, day: 45, slot: 1, phase: "cleared", money: 50000, stamina: 100, weatherSeed: 5, lovers: [], contacts: ["sumi"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true, _ch3_preview_seen: true,
        _friend_ageha: true, _ch3_tournament_won: true, _lime_opened: true, _lime_tut: 1 };
      value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
      for (const who of ["naru", "da_silva", "hajime", "sumi", "pakki", "sensu", "dr_charcoal", "noor"]) value.flags[`_intro_${who}`] = true;
      Object.assign(value.met, { naru: true, noor: true, da_silva: true });
      if (!progress.advanceToChapterFour(value)) throw new Error("Chapter boundary failed");
      value.flags._overseas_companion = { decided: true, companion: null, supports: [] };
      value.flags._ch4.titleSeen = true;
      for (const id of progress.CH4_PREP_SCENES) if (!progress.completeChapterFourScene(value, id)) throw new Error(id);
      value.day += 3;
      if (!progress.departChapterFour(value)) throw new Error("Departure failed");
      // 到着の場面と最初の出会いまでを済ませたドバイ7日目の昼。カフェの段階を全部読み、♥3の問いに恋愛寄りで答えた♥5
      const p = value.flags._ch4;
      for (const id of ["ch4_opening", "ch4_arrival_inn"]) progress.completeChapterFourScene(value, id);
      for (const id of ["ch4_festa", "ch4_dubai_souq", "ch4_stranger_first", "ch4_stranger_second", "ch4_dubai_cafe", "ch4_inn_tool_care"]) p.read[id] = true;
      p.firstDay = 1; p.secondDay = 3;
      value.day = p.startDay + 6; value.slot = 0; p.day = 7;
      value.flags._ch4_desert = { v: 2, talks: 6, chats: 1, lastTalkDay: 5, outings: 1, lastOutingDay: 4 };
      value.flags._noor_affinity_question_done = true;
      value.romanceChoices = { bond_q1_noor: { char: "noor", value: 1, day: 3 } };
      value.affinity = { ...(value.affinity || {}), noor: 66 };
      if (variant === "confession") { // 締めくくりで「二人で」と答え、約束の砂丘を待っている
        value.romanceChoices.bond_q2_noor = { char: "noor", value: 1, day: 6 };
        value.finales = { noor: { day: 6, chapter: 4, route: "romance" } };
      }
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig(); Object.assign(core.state, value); core.save();
    }, variant);
    const before = await get(page);
    await page.reload();
    await page.locator(t("title-continue")).click();
    await page.evaluate(async () => { const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true; vn.vnTest.choose = () => 0; });

    await page.waitForFunction(() => document.querySelector('.map:not(.done) [data-test="pin-ch4_dubai_inn"]') && !document.querySelector("#modal.show")
      && !document.querySelector(".map[data-revealing]"), null, { timeout: 60000 });
    await page.evaluate(async () => { void (await import("./js/daily/status.js")).openStatus(); });
    await page.locator('[data-tab="people"]').click();
    const row = await page.evaluate(() => {
      const el = document.querySelector('.pp-row[data-person="noor"]');
      return el && { label: el.querySelector(".pp-relation")?.textContent || "", next: el.querySelector(".pp-next")?.textContent || "" };
    });
    await page.locator('[data-test="status-close"]').click();
    assert.deepEqual(row, expected, "Noor's next step is announced right after LOAD");
    const value = await get(page);
    assert.deepEqual([value.day, value.slot, value.flags._ch4.day, value.finales, value.affinity.noor, value.flags._ch4_desert, value.lovers],
      [before.day, 0, 7, before.finales, 66, before.flags._ch4_desert, []], "nothing was done yet");
  });
});


