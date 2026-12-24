// 第1〜5章の大会リザルトと第1章クリアから、フレーバーカードを保存・共有できる（#4997）。
// 縦・横画面で、入口の位置、PNG保存、Web Share API、保存＋X投稿画面の代替経路、旧保存との互換性を確かめる。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}), chromiumSandbox: false });
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const shots = process.env.FLAVOR_CARD_SHOTS || "/tmp";
const inside = (box, viewport) => box && box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1;
const apart = (a, b) => a.y + a.height <= b.y || a.y >= b.y + b.height || a.x + a.width <= b.x || a.x >= b.x + b.width;
const pngSize = png => [png.readUInt32BE(16), png.readUInt32BE(20)];

try {
  for (const { name, viewport, query } of [
    { name: "vertical", viewport: { width: 390, height: 844 }, query: "?look=vertical&verticalOnly=1" },
    { name: "landscape", viewport: { width: 1280, height: 720 }, query: "" },
  ]) {
    // 縦だけの時（本番の縦画面）、小窓は横の部品を作らず縦のシートに直接描かれ、押せるのはシートの側（data-test の頭に sheet- が付く・#5702）。
    let sheet = "";
    const fc = id => page.locator(`[data-test="${sheet}flavor-card-${id}"]:visible`);
    const context = await browser.newContext({ viewport, acceptDownloads: true, hasTouch: name === "vertical" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base + query);
    await page.locator('[data-test="title-new"], [data-test="vt-title-new"]').first().waitFor({ state: "attached", timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js"); newGame();
      const { resultTable } = await import("./js/craft/result.js");
      window.cardSession = { mode: "tournament", chapter: 1, total: 72,
        mix: { double_apple: 9.5, mint: 2.5 }, holes: { score: 72 }, parts: { holes: 72, heat: 72, shisha: 72, care1: 72, care2: 72 } };
      window.beforeCard = JSON.stringify(cardSession);
      window.cardResult = resultTable(cardSession, 1);
      document.querySelector("#boot")?.remove();
    });
    const open = page.locator('[data-test="flavor-card-open"]:visible').first();
    await open.waitFor({ timeout: 15000 });
    // 結果の大見出しを送って順位表を出す。
    await page.waitForFunction(() => document.querySelector(".result-table.ts-revealed"), null, { timeout: 15000 }).catch(() => {});
    await page.locator(".ts-splash").click({ timeout: 2000 }).catch(() => {});
    await open.scrollIntoViewIfNeeded();
    const save = page.locator('[data-test="result-save"]:visible').first(), next = page.locator('[data-test="result-next"]:visible').first();
    const [openBox, saveBox, nextBox] = [await open.boundingBox(), await save.boundingBox(), await next.boundingBox()];
    assert(inside(openBox, viewport), `${name}: card button on screen`);
    assert(apart(openBox, saveBox) && apart(openBox, nextBox), `${name}: card button does not cover save/next`);
    await page.screenshot({ path: `${shots}/flavor-card-result-${name}.png` });

    // 小窓を開く時点で端末の共有機能の有無からボタンを決める。
    await page.evaluate(() => {
      window.shared = [];
      navigator.canShare = data => Array.isArray(data.files) && data.files[0] instanceof File;
      navigator.share = async data => { window.shared.push({ type: data.files[0].type, name: data.files[0].name, size: data.files[0].size, text: data.text }); };
    });
    await open.click();
    await page.locator('[data-test="flavor-card"], [data-test="sheet-flavor-card"]').first().waitFor({ state: "attached", timeout: 15000 });
    await page.waitForTimeout(300);
    sheet = await page.locator('[data-test="sheet-flavor-card"]').count() ? "sheet-" : "";
    const dialog = page.locator(`[data-test="${sheet}flavor-card"]`).first();
    await dialog.waitFor({ timeout: 15000 });
    if (name === "vertical") assert.equal(await page.locator("#modal .flavor-card-modal *").count(), 0, "vertical: no hidden landscape card");
    const preview = fc("preview").first();
    await page.waitForFunction(() => [...document.querySelectorAll('[data-test="flavor-card-preview"], [data-test="sheet-flavor-card-preview"]')].some(img => img.src.startsWith("data:image/png")));
    const firstSrc = await preview.getAttribute("src");
    const chips = fc("template");
    assert.equal(await chips.count(), 0, `${name}: single template, no template chips`);
    assert(inside(await preview.boundingBox(), viewport), `${name}: preview on screen`);
    await page.screenshot({ path: `${shots}/flavor-card-dialog-${name}-paper.png` });

    // 端末へ保存（PNG 1200×760）。
    const requests = [];
    page.on("request", request => requests.push(request.url()));
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }),
      fc("save").first().click()]);
    assert.match(download.suggestedFilename(), /^suien-flavor-card-\d{8}-\d{6}\.png$/);
    const png = await readFile(await download.path());
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.deepEqual(pngSize(png), [1200, 760]);
    await fc("status").filter({ hasText: "画像のダウンロードを開始しました" }).waitFor();

    // 本命: Web Share API に画像ファイルと共有文を渡す。
    await fc("share").first().click();
    await page.waitForFunction(() => window.shared.length === 1);
    const shared = await page.evaluate(() => window.shared[0]);
    assert.equal(shared.type, "image/png");
    assert.match(shared.name, /^suien-flavor-card-.*\.png$/);
    assert(shared.size > 1000);
    assert.match(shared.text, /SMOKE CROWN CUPで作った一台をフレーバーカードにしました。/);
    assert.match(shared.text, /#水煙前線/);
    assert.match(shared.text, /https:\/\/haseatsu114514-dot\.github\.io\/shisha-game\/remake\//);

    // 代わりの経路: 画像を保存して X の投稿画面を開く。
    await page.evaluate(() => {
      delete navigator.canShare; navigator.canShare = undefined;
      window.opened = []; window.open = (url, target) => { window.opened.push({ url, target }); return null; };
    });
    const [fallback] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }),
      fc("share").first().click()]);
    assert.match(fallback.suggestedFilename(), /^suien-flavor-card-.*\.png$/);
    await page.waitForFunction(() => window.opened.length === 1);
    const intent = new URL(await page.evaluate(() => window.opened[0].url));
    assert.equal(intent.origin + intent.pathname, "https://twitter.com/intent/tweet");
    assert.match(intent.searchParams.get("text"), /#水煙前線/);
    await page.waitForFunction(() => [...document.querySelectorAll('[data-test="flavor-card-status"], [data-test="sheet-flavor-card-status"]')].some(status => /Xの投稿画面/.test(status.textContent)));
    assert(!requests.some(url => !url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith(new URL(base).origin)), "no external request");

    await fc("close").first().click();
    await dialog.waitFor({ state: "detached" });
    assert(await page.evaluate(() => JSON.stringify(cardSession) === beforeCard), "the session is not changed");
    await next.click();
    await page.evaluate(() => cardResult);

    const checkCardDialog = async (trigger, expectedLead, label) => {
      await trigger.scrollIntoViewIfNeeded();
      assert(inside(await trigger.boundingBox(), viewport), `${name}: ${label} card button on screen`);
      await page.evaluate(() => {
        window.shared = [];
        navigator.canShare = () => true;
        navigator.share = async data => { window.shared.push({ type: data.files[0].type, text: data.text }); };
      });
      await trigger.click();
      sheet = name === "vertical" ? "sheet-" : "";
      const cardDialog = page.locator(`[data-test="${sheet}flavor-card"]:visible`).first();
      await cardDialog.waitFor({ timeout: 15000 });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-test="flavor-card-preview"], [data-test="sheet-flavor-card-preview"]')].some(img => img.src.startsWith("data:image/png")));
      await fc("share").first().click();
      await page.waitForFunction(() => window.shared.length === 1);
      const shared = await page.evaluate(() => window.shared[0]);
      assert.equal(shared.type, "image/png", `${name}: ${label} shares png`);
      assert.match(shared.text, expectedLead, `${name}: ${label} share text`);
      await fc("close").first().click();
      await cardDialog.waitFor({ state: "detached", timeout: 15000 });
    };

    // 第1章クリアの節目: 優勝の一台が残っていれば入口を出し、旧保存（記録なし）では出さない。
    const clear = async mix => page.evaluate(async mix => {
      const { state } = await import("./js/core/state.js");
      state.tournament = mix ? { winningMix: mix } : {};
      const { showClear } = await import("./js/chapters/ch1.js");
      await showClear();
    }, mix);
    await clear(null);
    await page.locator('[data-test="end-chapter2"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, "old saves without a mix show no card button");
    await clear({ double_apple: 9.5, mint: 2.5 });
    const end = page.locator('[data-test="end-flavor-card"]:visible').first();
    await end.waitFor({ timeout: 15000 });
    assert(inside(await end.boundingBox(), viewport), `${name}: clear-screen card button on screen`);
    await page.screenshot({ path: `${shots}/flavor-card-clear-${name}.png` });
    await checkCardDialog(end, /^第1章クリア。SMOKE CROWN CUPで作った一台を/, "ch1-clear");

    // 第2章: 県大会のリザルト。配合が無い旧保存と、配合が残る章クリアでは入口を出さない。
    const openCh2 = async (stage, mix) => page.evaluate(async ({ stage, mix }) => {
      const stateMod = await import("./js/core/state.js");
      const { layers } = await import("./js/core/ui.js");
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      stateMod.newGame();
      const state = stateMod.state;
      state.chapter = 2;
      state.phase = stage === "complete" ? "cleared" : "tournament";
      const votes = {
        samechan: { hajime: 5, ageha: 2, kumicho: 2, kuraudo: 1 },
        dr_charcoal: { hajime: 5, ageha: 2, kumicho: 2, kuraudo: 1 },
        sensu: { hajime: 5, ageha: 2, kumicho: 2, kuraudo: 1 },
      };
      const rows = [
        { id: "hajime", rank: 1, points: 15 }, { id: "ageha", rank: 2, points: 6 },
        { id: "kumicho", rank: 3, points: 6 }, { id: "kuraudo", rank: 4, points: 3 },
      ];
      state.flags._ch2_cleared = stage === "complete";
      state.flags._ch2_read_ch2_tournament_ageha_heart = true;
      state.flags._ch2_tournament = {
        version: 1, stage, attempts: 1, step: 11, rollback: null,
        craft: stage === "result" && mix ? { mode: "tournament", chapter: 2, total: 90, mix,
          parts: { holes: 90, heat: 90, shisha: 90, care1: 90, care2: 90 } } : null,
        ...(stage === "complete" && mix ? { winningMix: mix } : {}),
        votes, voted: 4, lastVotes: null, roundVotes: [], result: { rank: 1, rows, win: true },
        history: [], entry: null, prizePaid: true, prizeReceived: 100000,
      };
      const { runChapterTwoTournament } = await import("./js/chapters/ch2-tournament.js");
      await runChapterTwoTournament();
    }, { stage, mix });

    await openCh2("result", null);
    await page.locator('[data-test="ch2-tournament-continue"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="flavor-card-open"]').count(), 0, `${name}: ch2 result without mix shows no card button`);
    await openCh2("result", { double_apple: 8, mint: 4 });
    const ch2Open = page.locator('[data-test="flavor-card-open"]:visible').first();
    const ch2Next = page.locator('[data-test="ch2-tournament-continue"]:visible').first();
    await ch2Open.waitFor({ timeout: 15000 });
    await ch2Open.scrollIntoViewIfNeeded();
    await ch2Next.scrollIntoViewIfNeeded();
    assert(apart(await ch2Open.boundingBox(), await ch2Next.boundingBox()), `${name}: ch2 result card button does not cover continue`);
    await checkCardDialog(ch2Open, /^HAZE: OPEN CLOUDで作った一台をフレーバーカードにしました。/, "ch2-result");

    await openCh2("complete", { double_apple: 8, mint: 4 });
    await page.locator('[data-test="ch2-tournament-chapter-three"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, `${name}: ch2 clear with saved mix shows no card button`);

    // 第3章: 全国大会のリザルトと、配合が残る章クリア。
    const openCh3Result = async mix => page.evaluate(async mix => {
      const stateMod = await import("./js/core/state.js");
      const { layers } = await import("./js/core/ui.js");
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      stateMod.newGame();
      const state = stateMod.state;
      state.chapter = 3;
      state.phase = "tournament";
      const votes = Object.fromEntries(["emil", "dr_charcoal", "sensu", "uezono"].map(judge =>
        [judge, { hajime: 5, ayatori: 2, steve: 2, volk: 1 }]));
      const rows = [
        { id: "hajime", rank: 1, points: 20 }, { id: "ayatori", rank: 2, points: 8 },
        { id: "steve", rank: 3, points: 8 }, { id: "volk", rank: 4, points: 4 },
      ];
      state.flags._ch3_tournament = {
        version: 1, rulesVersion: 4, stage: "result", attempts: 1, step: 11, rollback: null,
        craft: mix ? { mode: "tournament", chapter: 3, total: 90, mix,
          parts: { holes: 90, heat: 90, shisha: 90, care1: 90, care2: 90 } } : null,
        votes, voted: 4, lastVotes: null, roundVotes: [], result: { rank: 1, rows, win: true },
        history: [], entry: null, prizePaid: true, prizeReceived: 200000, tastingSeed: 1, tastingPlan: null,
      };
      const { runChapterThreeTournament } = await import("./js/chapters/ch3-tournament.js");
      await runChapterThreeTournament();
    }, mix);

    await openCh3Result(null);
    await page.locator('[data-test="ch3-tournament-continue"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="flavor-card-open"]').count(), 0, `${name}: ch3 result without mix shows no card button`);
    await openCh3Result({ double_apple: 7, mint: 5 });
    const ch3Open = page.locator('[data-test="flavor-card-open"]:visible').first();
    const ch3Next = page.locator('[data-test="ch3-tournament-continue"]:visible').first();
    await ch3Open.waitFor({ timeout: 15000 });
    await ch3Open.scrollIntoViewIfNeeded();
    await ch3Next.scrollIntoViewIfNeeded();
    assert(apart(await ch3Open.boundingBox(), await ch3Next.boundingBox()), `${name}: ch3 result card button does not cover continue`);
    await checkCardDialog(ch3Open, /^HAZE: NATIONAL TOKYOで作った一台をフレーバーカードにしました。/, "ch3-result");

    await page.evaluate(async () => {
      const stateMod = await import("./js/core/state.js");
      const { layers } = await import("./js/core/ui.js");
      const { CH3_AFTERMATH_SCENES } = await import("./js/chapters/ch3-aftermath-progress.js");
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      stateMod.newGame();
      const state = stateMod.state;
      state.chapter = 3;
      state.phase = "cleared";
      state.day = 45;
      state.flags._ch3_cleared = true;
      state.flags._ch3_tournament_won = true;
      state.flags._ch3_aftermath = { version: 4, winDay: 42, stage: CH3_AFTERMATH_SCENES.length };
      state.flags._ch3_tournament = {
        version: 1, rulesVersion: 4, stage: "complete", attempts: 1, step: 11, craft: null, rollback: null,
        votes: {}, voted: 4, result: { rank: 1, rows: [], win: true }, history: [], entry: null, prizePaid: true,
        winningMix: { double_apple: 7, mint: 5 },
      };
      const { runChapterThreeAftermath } = await import("./js/chapters/ch3-aftermath.js");
      await runChapterThreeAftermath();
    });

    await page.locator('[data-test="ch3-aftermath-chapter-four"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, `${name}: ch3 clear with saved mix shows no card button`);

    // 第4章: 世界大会のリザルト（カードを閉じると結果モーダルへ戻る）と、配合が残る章クリア。
    const openCh4Result = async mix => {
      await page.evaluate(async mix => {
        const stateMod = await import("./js/core/state.js");
        const { layers } = await import("./js/core/ui.js");
        const { CH4_TOURNAMENT_DAY, CH4_PROLOGUE } = await import("./js/chapters/ch4-progress.js");
        layers.modal.classList.remove("show");
        layers.modal.replaceChildren();
        stateMod.newGame();
        const state = stateMod.state;
        state.chapter = 4;
        state.phase = "tournament";
        state.flags._ch4_sheikh_revealed = true;
        const votes = Object.fromEntries(["sensu", "da_silva", "emil", "dr_charcoal"].map(judge =>
          [judge, { hajime: 5, naru: 2, master_hookah: 2, sheikh: 1 }]));
        const rows = [
          { id: "hajime", rank: 1, points: 20 }, { id: "naru", rank: 2, points: 8 },
          { id: "master_hookah", rank: 3, points: 8 }, { id: "sheikh", rank: 4, points: 4 },
        ];
        const parts = { water: 90, holes: 90, heat: 90, shisha: 90, care1: 90, care2: 90 };
        state.flags._ch4 = {
          startDay: 49, day: CH4_TOURNAMENT_DAY, stage: CH4_PROLOGUE.length, part: "tournament",
          titleSeen: true, read: { ch4_tournament_start: true }, firstDay: 1, resolution: 0, attempts: 1,
          match: {
            version: 1, rulesVersion: 5, step: 11, rollback: null, entry: null,
            craft: { mode: "tournament", chapter: 4, total: 90, mix: mix || {}, parts,
              tournamentStory: { seen: ["preresult"] } },
            votes, voted: 4, result: { rank: 1, win: true, total: 90, parts, rows, votes }, history: [],
          },
        };
        const { resumeChapterFour } = await import("./js/chapters/ch4.js");
        await resumeChapterFour();
      }, mix);
      const start = page.locator(name === "vertical" ? '[data-test="vt-ch4-start"]:visible' : '[data-test="ch4-start"]:visible').first();
      await start.waitFor({ timeout: 15000 });
      await start.click();
      await page.locator('[data-test="ch4-verdict-continue"]:visible').first().waitFor({ timeout: 15000 });
    };

    await openCh4Result(null);
    assert.equal(await page.locator('[data-test="flavor-card-open"]').count(), 0, `${name}: ch4 result without mix shows no card button`);
    await openCh4Result({ double_apple: 6, mint: 6 });
    const ch4Open = page.locator('[data-test="flavor-card-open"]:visible').first();
    const ch4Next = page.locator('[data-test="ch4-verdict-continue"]:visible').first();
    await ch4Open.waitFor({ timeout: 15000 });
    await ch4Open.scrollIntoViewIfNeeded();
    await ch4Next.scrollIntoViewIfNeeded();
    assert(apart(await ch4Open.boundingBox(), await ch4Next.boundingBox()), `${name}: ch4 result card button does not cover continue`);
    await checkCardDialog(ch4Open, /^HAZE: GRAND SMOKEで作った一台をフレーバーカードにしました。/, "ch4-result");
    // フレーバーカードを閉じたあと、世界大会の結果モーダルが再表示される。
    await page.locator('[data-test="ch4-verdict-continue"]:visible').first().waitFor({ timeout: 15000 });
    await page.locator('[data-test="flavor-card-open"]:visible').first().waitFor({ timeout: 15000 });

    await page.evaluate(async () => {
      const stateMod = await import("./js/core/state.js");
      const { layers } = await import("./js/core/ui.js");
      const { CH4_TOURNAMENT_DAY, CH4_PROLOGUE, CH4_RESOLUTION } = await import("./js/chapters/ch4-progress.js");
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      stateMod.newGame();
      const state = stateMod.state;
      state.chapter = 4;
      state.phase = "cleared";
      state.flags._ch4_cleared = true;
      state.flags._ch4 = {
        startDay: 49, day: CH4_TOURNAMENT_DAY, stage: CH4_PROLOGUE.length, part: "cleared",
        titleSeen: true, read: {}, firstDay: 1, resolution: CH4_RESOLUTION.length, attempts: 1,
        match: null, winningMix: { double_apple: 6, mint: 6 },
      };
      const { resumeChapterFour } = await import("./js/chapters/ch4.js");
      await resumeChapterFour();
    });

    await page.locator('[data-test="ch4-chapter-five"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, `${name}: ch4 clear with saved mix shows no card button`);

    // 第5章: SHISHA-9000 戦のリザルト（二台分の挙手）と、配合が残る章クリア。
    const openCh5 = async (part, mix) => page.evaluate(async ({ part, mix }) => {
      const stateMod = await import("./js/core/state.js");
      const { layers } = await import("./js/core/ui.js");
      const { CH5_LEGACY_PROLOGUE, CH5_AFTERMATH } = await import("./js/chapters/ch5-progress.js");
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      stateMod.newGame();
      const state = stateMod.state;
      state.chapter = 5;
      state.phase = part === "cleared" ? "cleared" : "tournament";
      state.flags._ch5_match_scheduled = true;
      state.flags._ch5_match_started = true;
      state.flags._ch5_cleared = part === "cleared";
      const finaleScenes = ["ending_start", "ending_normal", "ending_daily_smoke", "ending_salaryman_name"];
      state.flags._ch5 = {
        startDay: 55, stage: CH5_LEGACY_PROLOGUE.length, part, titleSeen: true,
        read: { ch5_match_day_arrival: true, ch5_copy_first_cup: true, ch5_relationship_before_second_cup: true },
        scheduleDecision: "decide",
        aftermath: part === "cleared" ? CH5_AFTERMATH.length : 0,
        finale: part === "cleared" ? finaleScenes.length : 0,
        finaleScenes: part === "cleared" ? finaleScenes : null,
        won: part === "cleared" ? true : null,
        secondCup: { total: 90, category: "steady", votes: { hajime: 23, machine: 17 }, ...(mix ? { mix } : {}) },
      };
      const { resumeChapterFive } = await import("./js/chapters/ch5.js");
      await resumeChapterFive();
    }, { part, mix });

    await openCh5("match", null);
    await page.locator('[data-test="ch5-continue"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="flavor-card-open"]').count(), 0, `${name}: ch5 result without mix shows no card button`);
    await openCh5("match", { double_apple: 12 });
    const ch5Open = page.locator('[data-test="flavor-card-open"]:visible').first();
    const ch5Next = page.locator('[data-test="ch5-continue"]:visible').first();
    await ch5Open.waitFor({ timeout: 15000 });
    await ch5Open.scrollIntoViewIfNeeded();
    await ch5Next.scrollIntoViewIfNeeded();
    assert(apart(await ch5Open.boundingBox(), await ch5Next.boundingBox()), `${name}: ch5 result card button does not cover continue`);
    await checkCardDialog(ch5Open, /^EXHIBITION MATCHで作った一台をフレーバーカードにしました。/, "ch5-result");

    await openCh5("cleared", { double_apple: 12 });
    await page.locator('[data-test="ch5-complete-credits"]').first().waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await page.locator('[data-test="end-flavor-card"]').count(), 0, `${name}: ch5 clear with saved mix shows no card button`);

    if (name === "vertical") {
      // 独立した試遊ページでもカードの小窓を開き、画像を保存して最終順位に戻れる。
      await page.goto(new URL("tournament-result-preview.html", base).href);
      const result = page.locator(".result-table.ts-revealed");
      await result.waitFor({ timeout: 30000 });
      const previewEntry = result.getByRole("button", { name: "フレーバーカード", exact: true });
      assert(inside(await previewEntry.boundingBox(), viewport), "the preview has a visible flavor card button");
      await previewEntry.click();
      const previewDialog = page.getByRole("dialog", { name: "カードを作る" });
      await previewDialog.locator('[data-test="flavor-card-preview"][src^="data:image/png"]').waitFor({ timeout: 15000 });
      const savePreview = previewDialog.getByRole("button", { name: "画像を保存", exact: true });
      const sharePreview = previewDialog.getByRole("button", { name: "Xで共有", exact: true });
      const compact = { width: 320, height: 568 };
      for (const size of [viewport, compact]) {
        await page.setViewportSize(size);
        assert(inside(await previewDialog.boundingBox(), size), `preview dialog fits ${size.width}px`);
        assert(inside(await savePreview.boundingBox(), size), `preview save button fits ${size.width}px`);
        assert(inside(await sharePreview.boundingBox(), size), `preview share button fits ${size.width}px`);
      }
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        savePreview.click(),
      ]);
      assert.deepEqual(pngSize(await readFile(await download.path())), [1200, 760]);
      await previewDialog.getByRole("button", { name: "閉じる", exact: true }).click();
      await previewDialog.waitFor({ state: "detached" });
      assert(await result.isVisible(), "closing the card returns to the preview standings");
    }

    assert.deepEqual(errors, []);
    console.log(`PASS flavor card ${name} ${viewport.width}x${viewport.height}`);
    await context.close();
  }
} finally {
  await browser.close();
}
