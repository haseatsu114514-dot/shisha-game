// 巻頭ポエム: 各章の詩は章タイトルの直前に、会話ウインドウではなく専用の読ませる画面（縦書きの詩が一行ずつ浮かぶ）で出る。
// 第1章の詩は序詩を兼ね、コールドオープンの後に出る（序詩は独立させない）。
// 台本・文書との一致と接続点の静的な検査は ../chapter_poems.mjs。ここでは実際の表示順・操作・再開を見る。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";

const POEM = '[data-test="chapter-poem"]';

/**
 * 表示の順序を記録する。会話の行（hooks）・章タイトルのカード・詩のカードを同じ時間軸に並べる。
 * 章の側が再開時に hooks を差し替えるので、代入を横取りして記録する。
 */
async function watch(page, { turbo = true } = {}) {
  await page.evaluate(async turbo => {
    const vn = await import("./js/vn/engine.js");
    const poem = await import("./js/scenes/chapter-poem.js");
    window.TL = [];
    const stamp = (kind, id, extra = {}) => window.TL.push({ kind, id, t: performance.now(), ...extra });
    const wrap = name => {
      let current = vn.hooks[name];
      const wrapped = (id, ...rest) => { stamp("vn", id); return current?.(id, ...rest); };
      Object.defineProperty(vn.hooks, name, { configurable: true, get: () => wrapped, set: fn => { current = fn; } });
    };
    // 同じ会話の連続した行・入場は1つにまとめる（onEnter と onLine のどちらでも拾う）
    wrap("onEnter");
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches('[data-test="chapter-poem"]')) {
          const s = window.__remake.state?.flags || {};
          stamp("poem", node.dataset.poem, { seen: !!(s._ch2_day1?.titleSeen || s._ch3_intro?.titleSeen) });
        } else if (node.matches(".ch1-title-motion")) stamp("title", "第一章");
        else if (node.matches(".chapter-card")) stamp("title", node.dataset.chapter);
        for (const found of node.querySelectorAll?.(".chapter-card") || []) stamp("title", found.dataset.chapter);
      }
    }).observe(document.getElementById("fx"), { childList: true, subtree: true });
    vn.vnTest.turbo = turbo; vn.vnTest.choose = () => 0;
    window.POEM_MODULE = poem;
  }, turbo);
}
const timeline = async page => (await page.evaluate(() => window.TL.slice().sort((a, b) => a.t - b.t)))
  .map(({ kind, id, seen }) => ({ token: `${kind}:${id}`, seen }));
const tokens = async page => (await timeline(page)).map(entry => entry.token).filter((token, i, all) => token !== all[i - 1]);

await sourceStageSuite("chapter-poems", async check => {
  await check("poem-fades-playing-and-outgoing-bgm", async page => {
    await page.mouse.click(4, 4);
    await page.evaluate(async () => {
      const audio = await import("./js/core/audio.js");
      const { playChapterPoem } = await import("./js/scenes/chapter-poem.js");
      const { vnTest } = await import("./js/vn/engine.js");
      const NativeAudio = window.Audio;
      const muted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted");
      const changes = [];
      let track;
      window.Audio = new Proxy(NativeAudio, { construct(target, args) {
        track = new target(...args);
        Object.defineProperty(track, "muted", { ...muted, set(value) {
          if (value) changes.push(this.volume);
          muted.set.call(this, value);
        } });
        return track;
      } });
      try {
        await audio.preloadBgm("tonari");
        audio.playBgm("tonari");
      } finally {
        window.Audio = NativeAudio;
      }
      vnTest.turbo = true;
      window.poemBgm = {
        track, changes,
        play: stopFirst => {
          changes.length = 0;
          if (stopFirst) audio.stopBgm();
          return playChapterPoem(2);
        },
      };
    });
    const audible = () => page.waitForFunction(() =>
      !poemBgm.track.paused && !poemBgm.track.muted && poemBgm.track.volume > 0.45);
    await audible();
    assert.equal(await page.evaluate(() => poemBgm.play(false)), true);
    assert.deepEqual(await page.evaluate(() => poemBgm.changes), [0], "the playing track fades before it is muted");
    await audible();
    assert.equal(await page.evaluate(() => poemBgm.play(true)), true);
    assert.deepEqual(await page.evaluate(() => poemBgm.changes), [], "an outgoing track finishes fading before silence");
    assert.equal(await page.evaluate(() => poemBgm.track.paused), true);
  });

  await check("portrait-poem-afterlight", async page => {
    await page.mouse.click(4, 4);
    await watch(page, { turbo: false });
    await page.evaluate(async () => {
      const audio = await import("./js/core/audio.js");
      const { config } = await import("./js/core/state.js");
      Object.assign(config, { bgmVolume: .35, seVolume: 0 });
      audio.applyVolumes();
      audio.playBgm("tonari");
      window.reader = {
        audio, config,
        start(key) {
          this.owner = {};
          this.done = window.POEM_MODULE.playChapterPoem(key, { owner: this.owner });
        },
      };
      reader.start(2);
    });
    const playing = () => page.waitForFunction(() => {
      const layer = document.querySelector(".chapter-poem audio");
      return layer && layer.src.endsWith("/bgm_afterlight.mp3") && !layer.paused && layer.currentTime > 0;
    });
    await playing();
    const layer = await page.locator(".chapter-poem audio").elementHandle();
    assert.deepEqual(await layer.evaluate(a => [a.volume, a.muted, a.loop]), [.35, false, true]);
    assert.deepEqual(await page.evaluate(() => [reader.audio.requestedBgm(), reader.audio.bgmDuckLevel()]), ["tonari", 0]);
    await page.evaluate(() => { reader.config.mute = true; reader.audio.applyVolumes(); });
    await page.waitForFunction(a => a.muted, layer);
    await page.evaluate(() => { reader.config.mute = false; reader.config.bgmVolume = .2; reader.audio.applyVolumes(); });
    await page.waitForFunction(a => !a.muted && a.volume === .2, layer);
    const rotate = locked => page.evaluate(locked => {
      document.documentElement.dataset.rotateGuard = String(locked);
      document.dispatchEvent(new Event("rotateguardchange"));
    }, locked);
    await rotate(true);
    assert.equal(await layer.evaluate(a => a.paused), true);
    await rotate(false);
    await playing();
    await page.keyboard.press("Control");
    assert.equal(await page.evaluate(() => reader.done), true);
    assert.equal(await layer.evaluate(a => a.paused && !a.hasAttribute("src")), true, "SKIPで残響を止める");
    assert.deepEqual(await page.evaluate(() => [reader.audio.requestedBgm(), reader.audio.bgmDuckLevel()]), ["tonari", 1]);

    await page.evaluate(() => reader.start(5));
    await playing();
    const second = await page.locator(".chapter-poem audio").elementHandle();
    await page.evaluate(() => {
      reader.audio.playBgm("bgm_dubai"); // 別の保存からの再開
      reader.owner.controller.abort();
    });
    assert.equal(await page.evaluate(() => reader.done), false);
    assert.equal(await second.evaluate(a => a.paused && !a.hasAttribute("src")), true, "章の中断で残響を止める");
    assert.equal(await page.evaluate(() => reader.audio.requestedBgm()), "bgm_dubai", "移動先の曲を上書きしない");
    await page.evaluate(() => { reader.config.mute = true; reader.audio.applyVolumes(); reader.start(1); });
    await page.locator(".chapter-poem .cp-line.on").first().waitFor();
    assert.equal(await page.locator(".chapter-poem audio").count(), 0, "ミュートなら残響も読み込まない");
    await page.evaluate(() => reader.owner.controller.abort());
    assert.equal(await page.evaluate(() => reader.done), false);
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, pageEntry: baseURL + "?look=vertical" });

  await check("portrait-poem-rotates-with-the-full-text", async page => {
    await page.evaluate(async () => {
      const poem = await import("./js/scenes/chapter-poem.js");
      window.reading = poem.playChapterPoem(1);
    });
    const card = page.locator(POEM);
    await card.locator(".cp-line.on").first().waitFor();
    // 第1章は先頭行から6行目までの自動表示に約10秒かかる。
    await page.locator(POEM + ':popover-open[data-phase="holding"]').waitFor({ timeout: 15000 });
    const lines = card.locator(".cp-line");
    assert.equal(await lines.count(), 6);
    const body = await card.locator(".cp-body").boundingBox();
    const panel = await card.locator(".cp-panel").boundingBox();
    assert.ok(body.x >= 0 && body.x + body.width <= 390 && body.y >= panel.y + panel.height && body.y + body.height < 800,
      `縦持ちで全文がコマ絵と送りの印の間に収まる: ${JSON.stringify(body)}`);
    const before = await lines.allTextContents();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator(POEM + ':not([popover])[data-phase="holding"]').waitFor();
    assert.deepEqual(await lines.allTextContents(), before);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.locator(POEM + ":popover-open").tap();
    assert.equal(await page.evaluate(() => window.reading), true);
    assert.equal(await card.count(), 0);
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", pageEntry: baseURL + "?look=vertical" });

  // 通常起動では外枠の背後の舞台を描かない。第2章以降の詩も、横書きの写しに替わらずコマと縦書きで読めること。
  await check("portrait-ch2-poem-to-title", async page => {
    const requests = new Set();
    page.on("request", request => {
      const file = new URL(request.url()).pathname.split("/").pop();
      if (/^ch2-title(?:-square)?\.webp$/.test(file)) requests.add(file);
    });
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { chapterTitleEntry } = await import("./js/core/chapter-title-art.js");
      const { chapterTitle } = await import("./js/core/ui.js");
      const { playChapterPoem } = await import("./js/scenes/chapter-poem.js");
      Object.assign(newGame(), { phase: "daily", chapter: 2, day: 15 });
      document.body.dataset.screen = "none";
      window.reading = playChapterPoem(2).then(read => read && chapterTitle(chapterTitleEntry(2)));
    });
    const card = page.locator(POEM + ":popover-open");
    const lines = card.locator(".cp-line.on");
    await lines.first().waitFor();
    assert.deepEqual([...requests], ["ch2-title-square.webp"], "詩の間に縦用の章絵を先読みする");
    assert.equal(await card.locator(".cp-body").evaluate(el => getComputedStyle(el).writingMode), "vertical-rl");
    assert.ok(await card.locator(".cp-panel img").evaluate(img => {
      const r = img.getBoundingClientRect();
      return img.naturalWidth > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === img;
    }), "漫画のコマが手前に表示される");
    for (let i = 1; i < 6; i++) {
      assert.equal(await lines.count(), i);
      await page.waitForTimeout(350); // 各行の誤タップ防止時間を待つ
      if (i % 2) await card.tap();
      else await page.keyboard.press("Enter");
      await lines.nth(i).waitFor();
    }
    await page.locator(POEM + '[data-phase="holding"]').waitFor();
    const panel = await card.locator(".cp-panel").boundingBox();
    const body = await card.locator(".cp-body").boundingBox();
    const next = await card.locator(".cp-next").boundingBox();
    assert.ok(body.x >= 0 && body.x + body.width <= 320 && body.y >= panel.y + panel.height && body.y + body.height <= next.y);
    await page.waitForTimeout(350);
    await card.tap();
    const title = page.locator('.vt-ct[data-chapter="2"][data-ready="1"]');
    await title.waitFor();
    assert.equal(await card.count(), 0);
    assert.deepEqual([...requests], ["ch2-title-square.webp"]);
    await page.waitForTimeout(2100);
    const art = await title.locator(".vt-ct-art").boundingBox();
    const copy = await title.locator(".vt-ct-copy").boundingBox();
    assert.equal(await title.locator(".vt-ct-name").textContent(), "才能の壁");
    assert.ok(art.height > 0 && art.y + art.height <= copy.y + 1 && copy.y + copy.height <= 568, "章絵と題字は重ならずに収まる");
    await page.evaluate(() => window.reading);
  }, { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true,
    pageEntry: baseURL + "?look=vertical&verticalOnly=1", pageReadySelector: '[data-test="vt-title-new"]' });

  await check("new-game-cold-open-then-ch1-poem-then-title", async page => {
    page.setDefaultTimeout(60000);
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    await watch(page);
    await page.evaluate(async () => {
      (await import("./js/chapters/ch1.js")).startNewGame().catch(error => { window.POEM_ERROR = error.stack; });
    });
    await page.waitForFunction(() => window.TL.some(entry => entry.id === "ch1_opening") || window.POEM_ERROR, null, { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.POEM_ERROR || null), null);
    // コールドオープン → 第1章の詩（序詩を兼ねる）→ 章タイトル → スミさんの場面。序詩は独立して出さない。
    const seq = await tokens(page);
    assert.deepEqual(seq.filter(token => !token.startsWith("vn:") || ["vn:ch1_cold_open", "vn:ch1_opening"].includes(token)).slice(0, 4),
      ["vn:ch1_cold_open", "poem:poem_ch1", "title:第一章", "vn:ch1_opening"]);
    assert.ok(!seq.includes("poem:poem_prologue"), "序詩は独立して出ない");
    assert.equal(await page.evaluate(() => window.POEM_MODULE.poemTest.shown.find(entry => entry.id === "poem_ch1").lines.length), 6);
  });

  // 第3章は新しく入る標準の経路（出発前の準備つき）。章頭の調べもの → 第3章の詩 → 章タイトル → 準備1日目のtonari。
  await check("ch3-poem-before-title-and-prep-opening", async page => {
    page.setDefaultTimeout(60000);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch3-progress.js");
      const value = core.newGame();
      Object.assign(value, { chapter: 2, day: 28, slot: 0, phase: "cleared", money: 30000, stamina: 100, weatherSeed: 5, contacts: ["sumi"] });
      value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true,
        _ch2_preparation_started: true, _lime_opened: true, _lime_tut: 1,
        _ch2_tournament: { stage: "complete", attempts: 1, history: [{ rank: 1, total: 88 }] } };
      for (const who of ["ageha", "kumicho", "kuraudo", "hajime", "sumi"]) value.flags[`_intro_${who}`] = true;
      Object.assign(value.met, { ageha: true, kumicho: true, kuraudo: true });
      if (!progress.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      core.saveConfig();
      Object.assign(core.state, value);
      core.save();
    });
    await page.reload();
    await page.locator('[data-test="title-continue"]').click();
    await watch(page);

    await page.waitForFunction(() => window.TL.some(entry => entry.id === "ch3_prep_opening"), null, { timeout: 90000 });
    const entries = await timeline(page);
    const seq = entries.map(entry => entry.token).filter((token, i, all) => token !== all[i - 1]);
    const at = token => seq.indexOf(token);
    assert.equal(seq.filter(token => token === "poem:poem_ch3").length, 1, "第3章の詩は一度だけ");
    assert.ok(at("vn:ch3_ayatori_research") < at("poem:poem_ch3"), "章頭の調べものの後に詩");
    assert.ok(at("poem:poem_ch3") < at("title:第三章"), "詩は章タイトルの前");
    assert.ok(at("title:第三章") < at("vn:ch3_prep_opening"), "章タイトルの後に準備の場面");
    assert.equal(entries.find(entry => entry.token === "poem:poem_ch3").seen, false, "詩を読んでいる間は titleSeen が立たない");
    assert.equal(await page.evaluate(() => window.__remake.state.flags._ch3_intro.titleSeen), true);
  });

  await check("ch2-poem-before-title-then-departure-and-not-repeated-on-resume", async page => {
    page.setDefaultTimeout(60000);
    await page.evaluate(async () => {
      const c = await import("./js/core/state.js");
      c.newGame(); c.state.phase = "cleared"; c.save();
    });
    await watch(page);
    await page.evaluate(async () => { await (await import("./js/chapters/ch1.js")).showClear(); });
    await page.locator('[data-test="end-chapter2"]').click();
    await page.waitForFunction(() => window.TL.some(entry => entry.id === "remake_ch2_departure"), null, { timeout: 90000 });
    // 詩 → 章タイトル → 出発の場面。詩を読んでいる間は titleSeen が立たず、章タイトルの後に立つ。
    const entries = await timeline(page);
    const seq = entries.map(entry => entry.token).filter((token, i, all) => token !== all[i - 1]);
    assert.deepEqual(seq.slice(0, 3), ["poem:poem_ch2", "title:第二章", "vn:remake_ch2_departure"]);
    assert.equal(entries[0].seen, false);
    await page.waitForFunction(() => window.__remake.state.flags._ch2_day1.titleSeen);

    // 読了済みの章の再開では、詩も章タイトルも繰り返さない。
    await page.reload();
    await page.locator('[data-test="title-continue"]').click();
    await watch(page);

    await page.waitForTimeout(1500);
    assert.equal(await page.locator(".chapter-card").count(), 0, "章タイトルを繰り返さない");
    assert.equal(await page.locator(POEM).count(), 0, "詩を繰り返さない");
    assert.ok(!(await tokens(page)).some(token => token.startsWith("poem:")), "詩を繰り返さない");
  });

  // 各行のフェード・縦書き・操作（タップ／Enter／Ctrl／中断）
  await check("poem-card-full-text-and-reading-controls", async page => {
    page.setDefaultTimeout(30000);
    await watch(page, { turbo: false });
    const start = (key, withOwner = false) => page.evaluate(async ([key, withOwner]) => {
      const poem = window.POEM_MODULE;
      window.OWNER = withOwner ? { controller: null } : null;
      window.RESULT = undefined;
      poem.playChapterPoem(key, withOwner ? { owner: window.OWNER, current: () => true } : {}).then(result => { window.RESULT = result; });
    }, [key, withOwner]);
    const closed = () => page.waitForFunction(() => window.RESULT !== undefined, null, { timeout: 8000 });
    const card = page.locator(POEM);
    const body = card.locator(".cp-body");
    const holding = () => page.waitForFunction(() => document.querySelector(".chapter-poem")?.dataset.phase === "holding");

    // 第2章の4行と2行が、一つの縦書き本文の中で右から順に浮かぶ。
    await start(2);
    await page.locator(`${POEM}[data-poem="poem_ch2"]`).waitFor();
    assert.equal(await body.count(), 1);
    assert.equal(await body.evaluate(node => getComputedStyle(node).writingMode), "vertical-rl");
    assert.equal(await body.locator(".cp-line").count(), 6);
    assert.equal(await body.locator(".cp-line.stanza-start").evaluate(node => [...node.parentElement.children].indexOf(node)), 4);
    assert.ok(await body.locator(".cp-line.stanza-start").evaluate(node => parseFloat(getComputedStyle(node).marginBlockStart) > 0));
    assert.equal(await body.locator(".cp-line").first().evaluate(node => getComputedStyle(node).opacity), "0");
    assert.equal(await body.locator("rt").count(), 0);
    // 詩の上に、横長のコマ絵（絵の比率のまま。4:1〜5.6:1）。細い枠つきで、詩より上に置く
    assert.equal(await page.locator(`${POEM}.has-panel`).count(), 1);
    const panel = page.locator(`${POEM} .cp-panel`);
    await panel.waitFor();
    assert.equal(await panel.locator("img").evaluate(img => img.complete && img.naturalWidth > 0), true, "絵が読み込まれている");
    assert.ok((await panel.locator("img").getAttribute("alt")).length > 5, "絵の説明がある");
    await page.waitForFunction(() => document.querySelector('[data-test="chapter-poem"] .cp-panel')?.classList.contains("on"), null, { timeout: 4000 });
    const box = await panel.boundingBox();
    const natural = await panel.locator("img").evaluate(img => img.naturalWidth / img.naturalHeight);
    assert.ok(natural >= 3.99 && natural <= 5.61, `絵が横長の範囲ではない: ${natural}`);
    assert.ok(Math.abs(box.width / box.height - natural) < 0.12, `枠が絵の比率になっていない: ${box.width}x${box.height} / 絵 ${natural}`);
    assert.equal(await panel.locator("img").evaluate(img => img.src.endsWith(".webp")), true, "本物の絵（WebP）");
    const stage = await page.locator(`${POEM} .cp-stage`).boundingBox();
    assert.ok(stage.y >= box.y + box.height - 1, "詩の領域はコマ絵の下");
    assert.ok(box.width <= 1280 * 0.62 && box.x > 150, "画面いっぱいではなく、余白のある横長の枠");
    // 絵の表示中にタップしても、詩は予定どおり一行ずつ浮かぶ。
    await page.mouse.click(640, 360);
    const visibleLines = body.locator(".cp-line.on");
    await visibleLines.first().waitFor();
    assert.equal(await visibleLines.count(), 1);
    assert.equal(await body.locator(".cp-line").nth(1).evaluate(node => getComputedStyle(node).opacity), "0");
    await visibleLines.nth(1).waitFor();
    assert.equal(await visibleLines.count(), 2);
    await holding();
    assert.equal(await visibleLines.count(), 6);
    await page.mouse.click(640, 360);
    await page.waitForTimeout(120);
    assert.equal(await card.getAttribute("data-phase"), "holding", "表示直後の誤タップは無視する");
    await page.waitForTimeout(300);
    await page.mouse.click(640, 360);
    await closed();
    assert.equal(await page.evaluate(() => window.RESULT), true);
    assert.equal(await card.count(), 0, "閉じたらカードを残さない");

    // Enterでも、全文が出た後に一度で先へ進める。
    await start(3);
    await holding();
    assert.equal(await body.locator(".cp-line").count(), 5);
    await page.waitForTimeout(300);
    await page.keyboard.press("Enter");
    await closed();
    assert.equal(await page.evaluate(() => window.RESULT), true);

    // 3) Control（SKIP）で一気に閉じる
    await start(4);
    await page.locator(`${POEM}[data-poem="poem_ch4"]`).waitFor();
    await page.keyboard.press("Control");
    await closed();
    assert.equal(await page.evaluate(() => window.RESULT), true);
    assert.equal(await page.locator(POEM).count(), 0);

    // 4) 章の離脱（owner.controller の abort）で止まり、読了にしない
    await start(5, true);
    await page.locator(`${POEM}[data-poem="poem_ch5"]`).waitFor();
    await page.waitForTimeout(800);
    await page.evaluate(() => window.OWNER.controller.abort());
    await closed();
    assert.equal(await page.evaluate(() => window.RESULT), false, "中断は読了にしない");
    assert.equal(await page.locator(POEM).count(), 0);
    assert.equal(await page.evaluate(() => window.OWNER.controller), null, "controller を残さない");

    // 5) 放置でも詰まらない: 全文を字数に応じた時間だけ見せてから閉じる
    await start(4);
    await page.locator(`${POEM}[data-poem="poem_ch4"]`).waitFor();
    await holding();
    assert.equal(await body.locator(".cp-line").count(), 4);
    await page.waitForFunction(() => window.RESULT !== undefined, null, { timeout: 30000 });
    assert.equal(await page.evaluate(() => window.RESULT), true);
  });

  // 横長の漫画は必ず出す（OSP20）: 回線が混んで絵が遅れても（以前は2.5秒で諦めて詩だけにしていた）、届くまで待って出す。
  // 待っている間は、ほかの待ちと同じロード表示（loadingNotice。自動操作のブラウザでは小さな案内）を出し、絵が出たら消す。
  await check("poem-panel-waits-for-slow-image", async page => {
    page.setDefaultTimeout(30000);
    await page.route("**/img/ui/poems/poem_ch4.webp", async route => {
      await new Promise(resolve => setTimeout(resolve, 4000));
      await route.continue();
    });
    await watch(page, { turbo: false });
    await page.evaluate(async () => { window.POEM_MODULE.playChapterPoem(4).then(result => { window.RESULT = result; }); });
    await page.locator('[data-test="module-loading"]', { hasText: "詩を準備しています" }).waitFor({ timeout: 3000 });
    await page.locator(`${POEM}[data-poem="poem_ch4"]`).waitFor({ timeout: 20000 });
    assert.equal(await page.locator(`${POEM}.has-panel`).count(), 1, "遅れて届いた絵も出す");
    assert.equal(await page.locator(`${POEM} .cp-panel img`).evaluate(img => img.complete && img.naturalWidth > 0), true);
    assert.equal(await page.locator('[data-test="module-loading"]').count(), 0, "絵が出たら案内を消す");
    await page.keyboard.press("Control");
    await page.waitForFunction(() => window.RESULT === true);
  });

  // 絵が読めない（壊れている）ときは、コマ絵なしで、詩だけを全面に出して最後まで読ませる
  await check("poem-card-without-panel-when-image-is-broken", async page => {
    page.setDefaultTimeout(30000);
    await page.route("**/img/ui/poems/poem_ch5.webp", route => route.fulfill({ status: 200, contentType: "image/webp", body: "not an image" }));
    await watch(page, { turbo: false });
    await page.evaluate(async () => { window.POEM_MODULE.playChapterPoem(5).then(result => { window.RESULT = result; }); });
    await page.locator(`${POEM}[data-poem="poem_ch5"]`).waitFor();
    assert.equal(await page.locator(`${POEM}.has-panel`).count(), 0, "コマ絵の枠を残さない");
    assert.equal(await page.locator(`${POEM} .cp-panel`).count(), 0);
    // 詩の領域は全面（コマ絵の分を空けない）
    const stage = await page.locator(`${POEM} .cp-stage`).boundingBox();
    assert.ok(stage.y < 5 && stage.height > 700, `詩の領域が全面ではない: ${JSON.stringify(stage)}`);
    await page.keyboard.press("Control");
    await page.waitForFunction(() => window.RESULT === true);
  });

  await check("poem-card-reduced-motion-shows-the-full-text", async page => {
    page.setDefaultTimeout(30000);
    await watch(page, { turbo: false });
    await page.evaluate(async () => { window.POEM_MODULE.playChapterPoem(3).then(result => { window.RESULT = result; }); });
    await page.locator(`${POEM}[data-poem="poem_ch3"]`).waitFor();
    const body = page.locator(`${POEM} .cp-body`);
    await body.locator(".cp-line.on").first().waitFor();
    assert.equal(await body.locator(".cp-line.on").count(), 1);
    await page.locator(POEM + '[data-phase="holding"]').waitFor();
    assert.equal(await body.locator(".cp-line").count(), 5);
    assert.equal(await body.locator(".cp-line.on").first().evaluate(node => getComputedStyle(node).filter), "none");
    await page.keyboard.press("Control");
    await page.waitForFunction(() => window.RESULT === true);
  }, { reducedMotion: "reduce" });
});
