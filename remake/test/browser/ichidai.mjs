// 一台勝負は単体で遊ぶ。旧ルールの炭・葉・準備の検査に代えて、縦の対戦を最後の一口まで遊ぶ。
import assert from "node:assert/strict";
import { suite, baseURL, storageSnapshot } from "./support.mjs";
import { phone, trial, id, ui, hand, tap, phase, start, checkImages, checkBoxes, playRound } from "./ichidai_support.mjs";

await suite("ichidai", async check => {
  await check("standalone-only", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    assert.equal(await page.locator('[data-test="debug-minigame-ichidai"]').count(), 0, "DBG に出ない");
    const ids = await page.evaluate(async () => {
      localStorage.setItem("suien_ichidai", "1");
      const { newGame } = await import("./js/core/state.js");
      Object.assign(newGame(), { phase: "daily", chapter: 1, day: 4, slot: 0 });
      void (await import("./js/daily/tonari.js")).tonariMenu();
      return (await import("./js/dev/minigame-launcher.js")).DEBUG_MINIGAMES.map(game => game.id);
    });
    assert(!ids.includes("ichidai"), "DBG のゲーム一覧にも登録しない");
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "menu");
    const choices = page.locator('[data-test="vt-menu-choices"]');
    await choices.waitFor();
    assert.match(await choices.innerText(), /一服/);
    assert.doesNotMatch(await choices.innerText(), /一台勝負/);
    assert.equal(await page.locator('[data-test="tonari-ichidai"]').count(), 0, "旧設定が残っていても tonari に出ない");
  }, { ...phone, pageEntry: `${baseURL}?look=vertical&ichidai=1&debug=1` });

  await check("touch-seven-rounds-and-rematch", async page => {
    const saved = await storageSnapshot(page);
    await start(page);
    await checkImages(ui(page, "hand").locator(".ichi-card img"), 4);
    assert.equal(await ui(page, "swap").isDisabled(), true);
    const initial = await page.evaluate(() => window.__ichidai.game.seats[0]);
    assert.deepEqual([initial.heat, initial.swaps, initial.doubles, initial.hand.length], [5, 2, 2, 4]);
    await hand(page).nth(0).tap();
    await hand(page).nth(1).tap();
    assert(await ui(page, "swap").isDisabled(), "2枚まとめて交換できない");
    await hand(page).nth(1).tap();
    await hand(page).nth(0).tap();
    assert(await ui(page, "commit").isDisabled(), "選び直してすべて外せる");
    for (const i of [0, 1]) {
      await hand(page).nth(i).tap();
      await tap(page, "swap");
      const { seats, round, hints } = await page.evaluate(() => window.__ichidai.game);
      assert.deepEqual([seats[0].swaps, seats[0].doubles, seats[0].hand.length, round], [1 - i, 2, 4, 0]);
      assert(hints[1]);
      assert(await ui(page, "commit").isDisabled(), "交換した時点では一口を確定しない");
    }
    await hand(page).nth(0).tap();
    assert(await ui(page, "swap").isDisabled(), "交換は2回まで");
    await hand(page).nth(0).tap();

    for (let i = 0; i < 7; i++) {
      await playRound(page, i < 2 ? [0, 1] : [i % 4]);
      if (i === 1) {
        await tap(page, "log");
        const entries = ui(page, "log-sheet").locator(".ichi-log-entry");
        assert.equal(await entries.count(), 2);
        assert.match(await entries.first().innerText(), /^2口目/);
        assert.match(await entries.last().innerText(), /^1口目/);
        assert(await page.locator(".ichi-page").evaluate(n => n.inert), "履歴の裏の札は押せない");
        await tap(page, "log-close");
        await hand(page).first().tap();
        await hand(page).nth(1).tap();
        assert.equal(await hand(page).evaluateAll(nodes => nodes.filter(c => c.getAttribute("aria-pressed") === "true").length), 1,
          "2回使ったあとは2枚出しできない");
        await hand(page).nth(1).tap();
      }
    }
    const { result, history } = await page.evaluate(() => window.__ichidai.game);
    assert.equal(history.length, 7);
    assert.equal(result.rounds, 7);
    assert.deepEqual(result.scores, history[6].rows.map(r => r.score));
    const text = await ui(page, "result").innerText();
    for (const score of result.scores) assert(text.includes(String(score)));
    await tap(page, "rematch");
    await phase(page, "play");
    assert.equal(await page.evaluate(() => window.__ichidai.game.history.length), 0);
    await tap(page, "quit");
    await tap(page, "quit-cancel");
    assert(await ui(page, "game").isVisible());
    await tap(page, "quit");
    await tap(page, "quit-ok");
    await ui(page, "menu-quick").waitFor();
    assert.equal(await ui(page, "game").count(), 0);
    assert(await page.evaluate(() => !window.__ichidai), "終了した対戦の操作は残らない");
    const record = await ui(page, "menu-result").innerText();
    assert(record.includes(result.winner === 0 ? "勝ち" : result.winner === null ? "引き分け" : "負け"));
    assert(record.includes(result.winner === 0 ? "1勝 0敗 0分" : result.winner === null ? "0勝 0敗 1分" : "0勝 1敗 0分"),
      "中断した再戦で勝敗が増えない");
    assert.deepEqual(await storageSnapshot(page), saved, "単体対戦の戦績は本編の保存に触れない");
  }, trial("kit=a&tournament=crown&level=1&seed=33&speed=6"));

  await check("cpu-and-seed", async page => {
    const saved = await storageSnapshot(page);
    const finish = async () => {
      await tap(page, "menu-quick");
      await phase(page, "end");
      assert.equal(await page.locator(".ichi-say").count(), 0, "自動対戦では台詞を重ねない");
      const { history, result } = await page.evaluate(() => window.__ichidai.game);
      assert.equal(history.length, 7);
      assert(result.scores.every(v => v > 0 && v < 200));
      await tap(page, "leave");
      await ui(page, "menu-result").waitFor();
      return history;
    };
    const first = await finish();
    await page.reload();
    assert.deepEqual(await finish(), first, "同じシードと同じ操作で対戦結果まで再現できる");
    assert.deepEqual(await storageSnapshot(page), saved);
  }, trial("kit=d&foe=b&tournament=national&pilot=cpu&level=2&speed=40&seed=641"));

  await check("versus-two-to-four", async page => {
    for (const [n, bolts] of [[2, 1], [3, 2], [4, 2]]) {
      await page.goto(trial(`versus=${n}&speed=0.5`).pageEntry);
      await tap(page, "menu-versus");
      const vs = ui(page, "vs");
      await vs.waitFor();
      assert.equal(await vs.getAttribute("data-count"), String(n));
      assert.equal(await vs.locator(".ichi-vs-player").count(), n);
      assert.equal(await vs.locator(".ichi-vs-bg").count(), n);
      assert.equal(await vs.locator(".ichi-vs-bolts polyline.is-core.is-main").count(), bolts);
      assert(await vs.locator(".ichi-vs-bolts .is-spark").count() >= 10);
      assert(await vs.locator(".ichi-vs-bolts .is-arc").count() >= 4);
      await checkImages(vs.locator(".ichi-vs-art"), n);
      assert.deepEqual(await vs.locator(".ichi-vs-player > b").allInnerTexts(), ["はじめ", "スミさん", "なる", "アダム"].slice(0, n));
      await page.locator(`${id("vs")}.is-clash`).waitFor();
      const boxes = await checkBoxes(page, vs.locator(".ichi-vs-player > b"), n);
      if (n === 2) {
        assert(boxes[1].bottom <= boxes[0].top, "縦の対面で上に相手、手前に自分");
        const mark = await vs.locator(".ichi-vs-mark").evaluate(n => parseFloat(getComputedStyle(n).fontSize));
        assert(mark >= phone.viewport.width * 0.25, "中央に大きな VS の文字");
        assert.deepEqual(await vs.locator(".ichi-vs-art").evaluateAll(list => list.map(i => i.src.split("/").slice(-2).join("/"))),
          ["graphic/hajime.webp", "graphic/sumi.webp"]);
        assert.match(await vs.locator(".ichi-vs-panel.p-1 .ichi-vs-bg").getAttribute("style"), /graphic\/bg_sumi\.webp/);
      }
      if (n === 4) {
        const { width, height } = phone.viewport;
        assert.deepEqual(boxes.map(b => (b.left + b.right < width ? "左" : "右") + (b.top + b.bottom < height ? "上" : "下")),
          ["左上", "右上", "左下", "右下"]);
      }
      const first = await vs.locator(".ichi-vs-bolts polyline.is-core").first().getAttribute("points");
      assert(first.split(" ").length > 6);
      await page.waitForFunction(was => {
        const points = document.querySelector(".ichi-vs-bolts polyline.is-core")?.getAttribute("points");
        return points && points !== was;
      }, first, { timeout: 3000 });
      if (n === 2) await vs.tap();
      else if (n === 3) await page.keyboard.press("Escape");
      await vs.waitFor({ state: "detached" });
    }
    await page.goto(trial("versus=hajime,tetsuko&speed=0.5").pageEntry);
    await tap(page, "menu-versus");
    const vs = ui(page, "vs");
    await vs.waitFor();
    assert.equal(await vs.locator(".ichi-vs-art").count(), 1);
    assert.equal(await vs.locator(".ichi-vs-player.no-art .ichi-vs-ring").count(), 1);
    await vs.tap();
    assert.equal(await vs.count(), 0);
  }, trial("versus=2"));
}, { readShopGreeting: false });
