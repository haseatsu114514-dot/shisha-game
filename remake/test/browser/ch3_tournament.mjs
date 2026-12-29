// 全国大会の一台・四回投票・勝敗境界を本番UIで確認する。
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits } from "./support.mjs";

const t = name => `[data-test="ch3-tournament-${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));

async function seed(page, auto = "good", overrides = {}, { atPull = false } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ auto, overrides, atPull }) => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    const { CH3_INTRO_SCENES } = await import("./js/chapters/ch3-progress.js");
    Object.assign(value, { chapter: 3, day: 42, slot: 0, phase: "tournament", stamina: 100,
      money: 35000, flavorStock: { double_apple: 100, mint: 100, chocolate: 100 }, weatherSeed: 5 }, overrides);
    value.flags = { _elapsed_calendar: true, _ch2_cleared: true,
      _ch2_tournament: { stage: "complete", attempts: 1, history: [{ rank: 1, total: 88 }] },
      _ch3_intro: { startDay: 29, stage: CH3_INTRO_SCENES.length, titleSeen: true, routeVersion: 2 } };
    value.tournament.lastRank = 1; value.tournament.lastTotal = 88;
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    for (const who of ["hajime", "pakki", "ayatori", "steve", "volk", "dr_charcoal", "sensu"])
      value.met[who] = true;
    for (const who of Object.keys(value.met)) value.flags[`_intro_${who}`] = true;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save();
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
    const craft = await import("./js/craft/session.js"); craft.craftTest.auto = auto;
    if (atPull) {
      const { startAttempt, tournamentProgress, castVotes } = await import("./js/chapters/ch3-tournament-state.js");
      const cs = Object.assign(craft.newSession("tournament"), {
        mix: { chocolate: 8 }, steam: { temp: .84, score: 73, hits: 1 },
        tournamentStory: { seen: ["interlude_pull", "serve"] },
      });
      startAttempt(value, cs);
      const p = tournamentProgress(value);
      p.step = 8;
      castVotes(p, 0, 67);
      core.save();
    }
    void (await import("./js/chapters/ch3-tournament.js")).runChapterThreeTournament();
  }, { auto, overrides, atPull });
}

await sourceStageSuite("ch3-tournament", async check => {
  // IR19: 大会の朝、会場へ向かう前に恋人の応援のLIMEが届く（第1・2章と同じ形）。地元のつむぎは配信で見る側の文面、
  // 東京に住むましろはいつもの文面。返事をして閉じると朝のカードへ。もう一度入っても重ねて届かない。
  await check("lover-cheers-arrive-once-before-the-venue", async page => {
    await seed(page, "good", { lovers: ["tsumugi", "mashiro"], loveLevel: { tsumugi: 1, mashiro: 1 }, lovePts: { tsumugi: 9, mashiro: 9 },
      contacts: ["sumi", "tsumugi", "mashiro"] });
    await page.locator(".phone-overlay").waitFor();
    for (let n = 0; n < 2; n++) {
      await page.locator('[data-test="reply-0"]:not([disabled])').click();
      await page.locator('[data-test="phone-next"]').click();
    }
    await page.locator(t("entry")).waitFor();
    const lover = await page.evaluate(() => window.__remake.DB.lover);
    const state = await get(page);
    const cheer = id => state.inbox.find(item => item.id === `_lover_gameday_${id}_c3`);
    assert.deepEqual(cheer("tsumugi").msg.messages.map(line => line.text ?? line), lover.gameday_away.tsumugi[0].m);
    assert(lover.gameday.mashiro.some(v => JSON.stringify(v.m) === JSON.stringify(cheer("mashiro").msg.messages.map(line => line.text ?? line))));
    for (const id of ["tsumugi", "mashiro"]) {
      assert.equal(cheer(id).read, true);
      assert(state.limeRead.includes(`_lover_gameday_${id}_c3`));
    }
    assert(state.lovePts.tsumugi > 9, "Answering the cheer deepens the private bond");
    assert.equal(state.flags._ch3_tournament.stage, "entry", "The cheers do not start the tournament");
    await page.evaluate(() => { void import("./js/chapters/ch3-tournament.js").then(m => m.runChapterThreeTournament()); });
    await page.locator(t("entry")).waitFor();
    await page.waitForTimeout(600);
    assert.equal(await page.locator(".phone-overlay").count(), 0, "The same morning's cheers come once");
    assert.equal((await get(page)).inbox.filter(item => /^_lover_gameday_/.test(item.id)).length, 2);
  }, { reducedMotion: "reduce" });
  await check("abandoned-pull-keeps-the-vote-and-recovers-the-step", async page => {
    await seed(page);
    await page.locator(t("entry")).waitFor();
    await page.locator(t("start")).click();
    await page.locator(t("ready")).waitFor();
    await page.evaluate(async () => {
      const { hooks } = await import("./js/vn/engine.js");
      const { craftTest } = await import("./js/craft/session.js");
      hooks.onLine = id => { if (id === "tournament_craft_3_serve") craftTest.auto = null; };
    });
    await page.locator(t("craft-start")).click();
    await page.locator(".pull-play").waitFor();
    const before = await get(page);
    assert.equal(before.flags._ch3_tournament.step, 8);
    assert.equal(before.flags._ch3_tournament.voted, 1);
    assert.equal(await page.locator(t("votes")).count(), 0);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      state.stamina -= 7;
      state.flavorStock.double_apple -= 1;
      document.querySelector(".pull-play").remove();
    });
    await page.locator(t("error")).waitFor();
    const after = await get(page), p = after.flags._ch3_tournament;
    assert.equal(p.stage, "craft");
    assert.equal(p.step, 8);
    assert.equal(p.voted, 1);
    assert.equal(p.attempts, before.flags._ch3_tournament.attempts);
    assert.equal(after.day, before.day);
    assert.equal(after.slot, before.slot);
    assert.deepEqual(p.votes, before.flags._ch3_tournament.votes);
    assert(p.craft.tournamentStory.seen.includes("serve"));
    assert.deepEqual(p.craft, before.flags._ch3_tournament.craft);
    assert.equal(p.rollback, null);
    assert.equal(after.stamina, before.stamina);
    assert.deepEqual(after.flavorStock, before.flavorStock);
    assert.equal(p.result, null);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(saved.flags._ch3_tournament.step, 8);
    assert.equal(saved.flags._ch3_tournament.voted, 1);
    await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = "good"; });
    await page.locator(t("reload")).click();
    // 最終評価だけの試合（FVO02）は、吸い出しの後に途中の板を出さず、提供の回を票なしで進めて次の工程へ。
    // 提供後の掛け合いを読み終えた所で、提供の回が票なしで閉じて保存される。
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save"))?.flags?._ch3_tournament?.voted === 2);
    const retried = await get(page);
    assert.equal(retried.flags._ch3_tournament.step, 9);
    assert.equal(retried.flags._ch3_tournament.voted, 2);
    assert.equal(await page.locator(t("votes")).count(), 0, "No mid-round board in a final-only match");
    assert.deepEqual(retried.flags._ch3_tournament.votes, before.flags._ch3_tournament.votes, "No points before the final vote");
    assert.equal(retried.flags._ch3_tournament.attempts, before.flags._ch3_tournament.attempts);
    assert.deepEqual(retried.flavorStock, before.flavorStock);
  }, { reducedMotion: "reduce" });
  await check("arriving-with-no-chocolate-is-supplied-during-the-tournament", async page => {
    // 課題のチョコレートを一度も買わずに来ても、大会が本番中だけ無制限に支給するので、
    // ミックスで課題（4g以上）を満たして一台を仕上げられる（#1052）。支給分は在庫に足さず持ち越さない。
    await seed(page, "good", { flavorStock: { double_apple: 100, mint: 100 } });
    await page.locator(t("entry")).waitFor();
    const arrived = await get(page);
    assert.equal(arrived.flavorStock.chocolate ?? 0, 0,
      "Supply does not top up or add to the private stock before the craft");
    await page.locator(t("start")).click();
    await page.locator(t("ready")).waitFor();
    await page.locator(t("craft-start")).click();
    // 0gでも支給で課題量を満たし、最初の回（準備）を越えられる（決定ボタンが押せないまま詰まない）。
    // 最終評価だけの試合（FVO02）は途中の板を出さないので、保存の回の数で確かめる。
    await page.waitForFunction(() => window.__remake?.state?.flags?._ch3_tournament?.voted >= 1);
    const after = await get(page);
    assert(after.flags._ch3_tournament.voted >= 1,
      "The craft reaches the first round instead of dead-ending at the mix step");
    assert.equal(after.flavorStock.chocolate ?? 0, 0,
      "The supplied challenge leaf never lands in the private stock (no carry-over)");
  }, { reducedMotion: "reduce" });
  await check("burned-pull-keeps-result-until-continue", async page => {
    let releaseArt;
    const artGate = new Promise(resolve => { releaseArt = resolve; });
    await page.route(/\/ui\/continue\/backdrop_stage\.(?:png|webp)$/, async route => {
      await artGate;
      await route.continue();
    });
    try {
      await seed(page, "burn", {}, { atPull: true });
      await page.waitForFunction(() => window.__remake.state.flags._ch3_tournament?.stage === "defeat");
      assert.equal((await get(page)).flags._ch3_tournament.failure, "burnt");
      // 結果の「次へ」は自動操作が押す。以前は300msで札が消え、素材待ちの間に操作欄が現れた。
      await page.waitForTimeout(480);
      assert.equal(await page.locator(t("defeat")).count(), 0, "CONTINUE art is still pending");
      assert(await page.locator(".bench .result-card.show").isVisible(), "The failure result remains visible");
      assert(await page.locator(".bench .result-card").evaluate(card => card.inert));
      assert.equal(await page.locator('[data-test="pull-stop"]:visible,[data-test="pull-serve"]:visible').count(), 0);
    } finally { releaseArt(); }
    await page.locator(t("defeat")).waitFor();
    assert.equal(await page.locator(".bench,.result-card").count(), 0);
    await page.locator(t("retry")).click();
    await page.locator('[data-test="retry-assist-no"]').click();
    await page.locator(t("ready")).waitFor();
    assert.equal((await get(page)).flags._ch3_tournament.losses, 1);
  });
  await check("burned-pull-still-counts-as-a-loss", async page => {
    await seed(page, "burn");
    await page.locator(t("entry")).waitFor();
    await page.locator(t("start")).click();
    await page.locator(t("ready")).waitFor();
    await page.locator(t("craft-start")).click();
    for (let round = 0; round < 4; round++) {
      await page.locator(`${t("votes")}, ${t("defeat")}, ${t("result")}`).first().waitFor();
      if (await page.locator(t("defeat")).count()) break;
      assert.equal(await page.locator(t("result")).count(), 0);
      await page.locator(t("continue")).click();
    }
    await page.locator(t("defeat")).waitFor();
    const p = (await get(page)).flags._ch3_tournament;
    assert.equal(p.failure, "burnt", "A burned shisha must take the defeat path");
    assert.equal(p.losses, 1);
    assert.equal(p.history.length, 0);
    assert.equal(p.rollback, null);
  }, { reducedMotion: "reduce" });
  await check("four-person-craft-votes-and-win-boundary", async page => {
    await seed(page);
    await page.locator(t("entry")).waitFor();
    const before = await get(page);
    assert.equal(before.flags._ch3_tournament.stage, "entry");
    assert.equal(before.flags._ch3_tournament.history.length, 0);
    assert.equal(before.tournament.lastRank, 1);
    assert.match(await page.locator(t("entry")).innerText(), /千翠・チャコール博士・エミル・上園/);
    await page.locator(t("start")).click();
    await page.locator(t("ready")).waitFor();
    let state = await get(page);
    assert(state.met.emil, "Emil must be known after the announced judge scene");
    assert(state.met.uezono, "Uezono must be known after the announced judge scene");
    await page.evaluate(async () => {
      const { hooks } = await import("./js/vn/engine.js");
      const { craftTest } = await import("./js/craft/session.js");
      const prev = hooks.onLine;
      hooks.onLine = (id, line) => { prev?.(id, line); if (id === "tournament_craft_3_serve") craftTest.auto = null; };
    });
    await page.locator(t("craft-start")).click();
    // 最終評価だけの試合（FVO02）: 途中の板は出ない。準備の回（票なし）を越えた吸い出しの前で開き直しても、回は二重に進まない。
    await page.locator(".pull-play").waitFor();
    state = await get(page);
    assert.equal(state.flags._ch3_tournament.voted, 1);
    assert.equal(state.flags._ch3_tournament.history.length, 0);
    assert.equal(await page.locator(t("votes")).count(), 0, "No mid-round board in a final-only match");
    assert(Object.values(state.flags._ch3_tournament.votes).every(row => Object.values(row).every(n => n === 0)),
      "No points before the final vote");
    await page.reload();
    await page.locator('[data-test="title-continue"]').waitFor();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).flags._ch3_tournament);
    assert.equal(saved.voted, 1, "The first round must not run twice after LOAD");
    assert.deepEqual(saved.votes, state.flags._ch3_tournament.votes);
    await page.evaluate(async () => {
      // Capture the real auto-save immediately after final care, before tasting commentary.
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, raw) {
        if (key === "suien_remake_save" && !window.finalCareSave
          && JSON.parse(raw).flags?._ch3_tournament?.stage === "tasting") window.finalCareSave = raw;
        return setItem.call(this, key, raw);
      };
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
      (await import("./js/craft/session.js")).craftTest.auto = "good";
    });
    await page.locator('[data-test="title-continue"]').click();
    await page.locator(t("result")).waitFor({ timeout: 120000 });
    {
      const finalOnly = (await get(page)).flags._ch3_tournament;
      assert.deepEqual(finalOnly.roundVotes.slice(0, 3), [null, null, null], "Only the final round has votes");
      assert.deepEqual(await page.locator("[data-contestant]").evaluateAll(nodes =>
        [...new Set(nodes.map(node => node.dataset.contestant))].sort()), ["ayatori", "hajime", "steve", "volk"]);
      assert.deepEqual(await page.locator(".judge-chip").evaluateAll(nodes =>
        [...new Set(nodes.map(node => node.dataset.judge))].sort()), ["dr_charcoal", "emil", "sensu", "uezono"]);
      // 票の理由は最後の一回だけ。洞吹の直後に試喫した影響が出た審査員がいれば、それも言う。
      const explanation = await page.locator(t("vote-reason")).textContent();
      assert.match(explanation, /持ち点 \+\d+点|どの審査員の上位2人にも入らなかった/);
      assert.doesNotMatch(explanation, /今回 \+/);
      if (Object.values(finalOnly.lastVotes).some(vote => vote.tactic?.affected)) assert.match(explanation, /洞吹の直後/);
    }
    const continuous = await get(page);
    const reasons = await page.locator(".judge-deduction").allTextContents();
    assert.equal(reasons.length, 4);
    const finalCare = await page.evaluate(() => JSON.parse(window.finalCareSave));
    assert.equal(finalCare.flags._ch3_tournament.stage, "tasting");
    assert.deepEqual(finalCare.flags._ch3_tournament.craft.parts, continuous.flags._ch3_tournament.craft.parts,
      "Final care must save the finalized parts before tasting starts");
    assert.equal(finalCare.flags._ch3_tournament.craft.total, continuous.flags._ch3_tournament.craft.total);
    await page.evaluate(() => localStorage.setItem("suien_remake_save", window.finalCareSave));
    await page.reload();
    await page.locator('[data-test="title-continue"]').click();
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
      (await import("./js/craft/session.js")).craftTest.auto = "good";
    });
    await page.locator(t("result")).waitFor();
    assert.deepEqual(await page.locator(".judge-deduction").allTextContents(), reasons,
      "Loading the final-care save must preserve all four deduction reasons");
    state = await get(page);
    assert.deepEqual(state.flags._ch3_tournament.craft.parts, continuous.flags._ch3_tournament.craft.parts);
    assert.deepEqual(state.flags._ch3_tournament.votes, continuous.flags._ch3_tournament.votes);
    assert.deepEqual(state.flags._ch3_tournament.result, continuous.flags._ch3_tournament.result);
    const result = state.flags._ch3_tournament.result;
    assert.equal(state.flags._ch3_tournament.voted, 4);
    assert.equal(state.flags._ch3_tournament.history.length, 1);
    assert.deepEqual(result.careHistory.map(care => care.elapsedMinutes), [15, 30, 45]);
    assert.equal(state.flags._ch3_tournament.step, 12);
    assert.equal(state.flags._ch3_tournament.craft.mixInfo.total, 20);
    assert.equal(result.win, result.rank === 1);
    assert.equal(result.rank, 1, "A Chapter 2 level character should be able to win with a well-made craft");
    assert.equal(state.flags._ch3_tournament_won, undefined,
      "Winning result cannot clear the match before reading its result scene");
    const voteSum = Object.values(result.votes).map(row => Object.values(row).reduce((sum, points) => sum + points, 0));
    assert.deepEqual(voteSum, [10, 10, 10, 10], "Each judge must spend exactly ten points");
    const ch2 = structuredClone(state.flags._ch2_tournament);
    await page.locator(t("continue")).click();
    await page.locator(t("complete")).waitFor();
    state = await get(page);
    assert.equal(state.flags._ch3_tournament_won, true);
    assert.equal(state.flags._ch3_japan_first_representative, true);
    assert.match(await page.locator(t("complete")).textContent(), /日本第一代表/);
    assert.equal(state.phase, "aftermath");
    assert.equal(state.flags._ch3_tournament.history.length, 1);
    assert.deepEqual(state.flags._ch2_tournament, ch2);
    assert.equal(state.tournament.lastRank, before.tournament.lastRank);
    assert.equal(state.tournament.lastTotal, before.tournament.lastTotal);
    assert.equal(state.flags._ch3_cleared, undefined, "Post-win Tokyo scenes still remain");
    assert.match(await page.locator(t("prize")).textContent(), /優勝賞金 200,000円/);
    assert.equal(state.money, before.money + 200000, "Chapter 3 prize is paid once on the win");
    assert.deepEqual(state.lovers, before.lovers);
    await page.locator(t("aftermath")).click();
    const aftermath = scene => `[data-test="ch3-aftermath-scene"][data-scene="${scene}"]`;
    const scenes = ["ch3_abyss_hotel", "ch3_mashiro_recovery", "ch3_naru_reconcile", "ch3_enmaku_cleanup",
      "ch3_ageha_reunion", "ch3_tsumugi_result", "ch3_home_customer"]; // STK23: 帰郷した夜の最後が帰郷の客
    for (const [index, scene] of scenes.entries()) {
      // 全国優勝の翌日は、ましろの席の後に昼夜、なるへの報告を挟んで翌日にも昼夜の自由時間。
      if (index === 2 || index === 3) {
        for (const turn of index === 2 ? [0, 1] : [2, 3]) {
          const rest = page.locator('[data-test="ch3-aftermath-rest"]');
          await rest.waitFor();
          assert.equal((await get(page)).flags._ch3_aftermath.tokyoTurns, turn);
          await rest.click();
          await page.waitForFunction(n => window.__remake.state.flags._ch3_aftermath.tokyoTurns === n, turn + 1);
        }
        if (index === 3) await page.locator('[data-test="ch3-aftermath-cleanup"]').click();
      }
      await page.locator(aftermath(scene)).waitFor();
      if (index === 0) assert(await page.locator('#bg > .bg-img').last().evaluate(node =>
        node.style.backgroundImage.includes('bg_mukai_shop')),
      'The victory night is spent in the mukai back room, not a hotel (#1485, #1899)');
      await page.locator('[data-test="ch3-aftermath-continue"]').click();
      if (index === 0) {
        await page.locator(aftermath(scenes[1])).waitFor();
        await page.reload();
        await page.locator('[data-test="title-continue"]').click();
        await page.evaluate(async () => {
          const vn = await import("./js/vn/engine.js"); vn.vnTest.turbo = true;
        });

        await page.locator(aftermath(scenes[1])).waitFor();
        assert.equal((await get(page)).flags._ch3_aftermath.stage, 1,
          "Reload must resume after the hotel scene without replaying the win");
      }
    }
    // #1988: ♥3の分岐で恋愛寄りに答えていない保存には告白は起きず、再会のまま第3章完へ。
    await page.locator('[data-test="ch3-aftermath-complete"]').waitFor();
    assert.equal(await page.locator('[data-test="ch3-aftermath-ageha-confession"]').count(), 0,
      "Without the ♥3 romance answer the confession must not appear");
    state = await get(page);
    assert.equal(state.flags._friend_ageha, undefined, "Skipping the confession records no relationship");
    assert(!state.lovers.includes("ageha"));
    assert.equal(state.flags._ch3_cleared, true);
    assert.equal(state.phase, "cleared");
    assert.equal(state.flags._ch3_tournament.history.length, 1);
    await page.reload();
    // STK23: あげはの再会を帰郷した夜へ移したので、第3章は帰郷した夜（DAY 17）で終わる。
    assert.match(await page.locator('[data-test="title-continue"]').innerText(), /第3章\s*DAY 17/);
  }, { reducedMotion: "reduce" });
  // 結果発表（TSH10）: その場で優勝が決まると 10カウント → 板（票）→ CHAMPION → 板に紙吹雪。押す所へフォーカスが戻る。
  await check("result-reveal-champion-splash-and-confetti", async page => {
    // 自動操作（craftTest.auto）では演出を省くので、手で遊ぶ時と同じ状態で流す。
    await seed(page, null);
    await page.locator(t("entry")).waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const model = await import("./js/chapters/ch3-tournament-state.js");
      (await import("./js/vn/engine.js")).vnTest.turbo = false;
      const p = model.tournamentProgress(core.state);
      const craft = { holes: { score: 92 }, heat: { score: 92 }, mix: { chocolate: 6, mint: 6 }, careHistory: [{ score: 94 }, { score: 95 }],
        total: 93, parts: { holes: 92, heat: 92, shisha: 90, care1: 94, care2: 95 }, tournamentStory: { seen: ["tasting", "preresult"] } };
      Object.assign(p, { stage: "tasting", step: 11, voted: 4, attempts: 1, craft });
      p.votes = Object.fromEntries(model.JUDGES.map(judge => [judge, { hajime: 6, ayatori: 2, steve: 1, volk: 1 }]));
      p.lastVotes = Object.fromEntries(model.JUDGES.map(judge => [judge, { first: "hajime", second: "ayatori", points: { hajime: 2, ayatori: 1 } }]));
      p.quality = { hajime: 93, ayatori: 82, steve: 80, volk: 84 };
      const rows = model.standings(p);
      p.result = { attempt: 1, total: 93, rank: rows.find(row => row.id === "hajime").rank, win: true, rows, votes: structuredClone(p.votes), careHistory: craft.careHistory };
      p.history = [structuredClone(p.result)];
      core.state.met.emil = true;
      core.state.met.uezono = true;
      core.save();
      void (await import("./js/chapters/ch3-tournament.js")).runChapterThreeTournament();
    });
    await page.locator('[data-test="result-count"]').waitFor();
    await page.locator(t("result")).and(page.locator('[data-ceremony="done"]')).waitFor({ timeout: 30000 });
    const splash = page.locator('[data-test="result-splash"]');
    await splash.waitFor();
    assert.equal(await splash.locator("h2").textContent(), "CHAMPION");
    assert.match(await splash.locator(".ts-splash-eyebrow").textContent(), /HAZE: NATIONAL TOKYO/);
    await page.waitForTimeout(800);
    await assertFits(page, '[data-test="result-splash"] h2, [data-test="result-splash"] p');
    await splash.click();
    await splash.waitFor({ state: "detached" });
    await page.locator(`${t("result")} .ts-confetti`).waitFor({ state: "attached" });
    await page.locator(t("continue")).and(page.locator(":focus")).waitFor();
    await assertFits(page, `${t("continue")}`);
  });

  await check("actual-losing-rank-reads-defeat-and-retries-without-win", async page => {
    await seed(page);
    await page.locator(t("entry")).waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const model = await import("./js/chapters/ch3-tournament-state.js");
      const p = model.tournamentProgress(core.state);
      p.stage = "result"; p.step = 11; p.voted = 4; p.attempts = 1; p.rulesVersion = 3;
      p.votes = Object.fromEntries(model.judgesFor(p).map(judge => [judge,
        { hajime: 0, ayatori: 3, steve: 2, volk: 5 }]));
      p.quality = { hajime: 40, ayatori: 82, steve: 80, volk: 84 };
      const rows = model.standings(p);
      p.result = { attempt: 1, total: 40, rank: rows.find(row => row.id === "hajime").rank,
        win: false, rows, votes: structuredClone(p.votes), careHistory: [{ score: 40 }, { score: 40 }] };
      p.history = [structuredClone(p.result)];
      core.state.met.emil = true;
      core.save();
      void (await import("./js/chapters/ch3-tournament.js")).runChapterThreeTournament();
    });
    await page.locator(t("result")).waitFor();
    assert.equal(await page.locator(".judge-chip").count(), 3, "A saved result keeps its original judge panel");
    assert.equal((await get(page)).flags._ch3_tournament.result.rank, 4);
    await page.locator(t("continue")).click();
    await page.locator(t("defeat")).waitFor();
    let state = await get(page);
    assert.equal(state.flags._ch3_tournament.defeatRead, true);
    assert.equal(state.flags._ch3_tournament_won, undefined);
    assert.equal(state.flags._ch3_japan_first_representative, undefined);
    assert.equal(state.flags._ch3_tournament.losses, 1);
    await page.locator(t("retry")).click();
    await page.locator('[data-test="retry-assist-no"]').click();
    await page.locator(t("ready")).waitFor();
    await page.locator(t("craft-start")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_tournament.attempts === 2);
    state = await get(page);
    assert.equal(state.flags._ch3_tournament.history.length, 1);
    assert.equal(Object.keys(state.flags._ch3_tournament.votes).length, 4, "The next attempt uses all four judges");
    assert.equal(state.flags._ch3_tournament.voted, 0);
    assert.equal(state.flags._ch3_tournament_won, undefined);
  }, { reducedMotion: "reduce" });
  await check("first-loss-assist-sets-starting-craft-condition", async page => {
    await seed(page);
    await page.locator(t("entry")).waitFor();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const model = await import("./js/chapters/ch3-tournament-state.js");
      const p = model.tournamentProgress(core.state);
      p.stage = "defeat"; p.attempts = 1; p.losses = 0; p.lastLossAttempt = 0; p.failure = "burnt";
      p.entry = model.resources(core.state); p.entry.stamina = 25; core.state.stamina = 25;
      (await import("./js/craft/session.js")).craftTest.auto = null;
      core.save();
      void (await import("./js/chapters/ch3-tournament.js")).runChapterThreeTournament();
    });
    await page.locator(t("defeat")).waitFor();
    await page.locator(t("retry")).click();
    await page.locator('[data-test="retry-assist-yes"]').click();
    await page.locator(t("ready")).waitFor();
    await page.locator(t("craft-start")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch3_tournament.attempts === 2);
    const value = await get(page), p = value.flags._ch3_tournament;
    const maximum = await page.evaluate(async () => (await import("./js/core/stats.js")).maxStamina());
    assert.equal(value.stamina, maximum);
    assert.equal(p.entry.stamina, 25);
    assert.equal(p.craft.retryAssist, true);
    assert.equal(p.craft.condition.health, "green", "Recovery must precede the craft condition snapshot");
  }, { reducedMotion: "reduce" });
});
