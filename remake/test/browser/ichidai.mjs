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

  // 新しい卓は画面の操作と表示だけで検査する。最初の一服から相手の手番までを通す。
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await check(`blend-touch-${width}x${height}`, async page => {
      const visible = async name => {
        const button = ui(page, name);
        await button.waitFor({ state: "visible" });
        const box = await button.boundingBox();
        assert(box && box.width >= 39 && box.height >= 39, `${name} を指で押せる`);
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        assert(x >= 0 && x < width && y >= 0 && y < height, `${name} の中心が画面内にある`);
      };
      await visible("menu-quick");
      await tap(page, "menu-quick");
      await ui(page, "board").waitFor();
      for (const name of ["hand-0", "seat-0-1", "foe", "end-turn"]) await visible(name);
      assert.equal(await ui(page, "energy").getAttribute("data-current"), "2");
      assert.equal(await ui(page, "foe").getAttribute("data-hp"), "18");
      await tap(page, "hand-0");
      await tap(page, "seat-0-1");
      await page.locator(`${id("energy")}[data-current="0"]`).waitFor();
      assert.match(await ui(page, "seat-0-1").getAttribute("aria-label"), /みんと/);
      await tap(page, "seat-0-1");
      await tap(page, "foe");
      await page.locator(`${id("foe")}[data-hp="16"]`).waitFor();
      await tap(page, "end-turn");
      const next = page.locator(`${id("board")}[data-turn="0"][data-round="2"]`);
      await next.waitFor();
      assert.equal(await ui(page, "energy").getAttribute("data-current"), "3", "次の自分の手番で炭が増える");
      await tap(page, "help");
      await visible("close");
      await tap(page, "close");
      assert(await next.isVisible(), "説明を閉じても同じ手番で続けられる");
      await tap(page, "pause");
      await visible("resign");
      await tap(page, "resign");
      await ui(page, "menu-quick").waitFor();
      assert.equal(await ui(page, "board").isVisible(), false);
    }, {
      ...phone, viewport: { width, height }, reducedMotion: "reduce",
      pageEntry: `${baseURL}ichidai.html?look=vertical&seed=33`, pageReadySelector: id("menu-quick"),
    });
  }

  await check("blend-drag-skill-victory", async page => {
    // みんとを指で席へ運び、はじめの奥義、味比べ、決着、再戦まで同じ配札で追う。
    const touch = await page.context().newCDPSession(page);
    const center = async name => {
      const box = await ui(page, name).boundingBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const drag = async (from, to) => {
      const a = await center(from), b = await center(to);
      const send = (type, touchPoints) => touch.send("Input.dispatchTouchEvent", { type, touchPoints });
      await send("touchStart", [a]);
      for (let i = 1; i <= 8; i++) {
        await send("touchMove", [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }]);
      }
      await send("touchEnd", []);
    };
    const takeTurn = async round => {
      await page.locator(`${id("board")}[data-turn="0"][data-round="${round}"]`).waitFor();
    };
    const pair = async (from, to) => {
      await tap(page, from);
      await ui(page, "inspect").waitFor();
      await tap(page, to);
      await ui(page, "inspect").waitFor({ state: "detached" });
    };
    const play = (i, target) => pair(`hand-${i}`, `seat-0-${target}`);
    const serve = (i, target = "foe") => pair(`seat-0-${i}`, target);
    await tap(page, "menu-quick");
    await takeTurn(1);
    await drag("hand-0", "seat-0-1");
    await page.locator(`${id("energy")}[data-current="0"]`).waitFor();
    await serve(1);
    await tap(page, "end-turn");
    await takeTurn(2);
    await tap(page, "hand-0");
    const seat = ui(page, "seat-0-1");
    assert.match(await seat.innerText(), /相性抜群/);
    assert.equal(await seat.locator(".aroma").innerText(), "3");
    await tap(page, "cancel");
    assert.equal(await seat.locator(".aroma").innerText(), "2");
    await play(0, 1);
    assert.equal(await page.locator(".held").count(), 4, "ミントで1枚引く");
    await play(0, 0);
    await serve(1);
    await tap(page, "end-turn");
    await takeTurn(3);
    await play(0, 2);
    await tap(page, "skill");
    await tap(page, "fire");
    await page.locator(`${id("energy")}[data-current="2"]`).waitFor();
    assert.match(await ui(page, "skill").innerText(), /発動済/);
    await play(0, 0);
    await serve(1, "seat-1-0");
    await serve(0);
    await tap(page, "end-turn");
    await takeTurn(4);
    await play(3, 0);
    await play(0, 0);
    await play(2, 1);
    await serve(1);
    await serve(2);
    await tap(page, "end-turn");
    await takeTurn(5);
    await serve(0);
    await ui(page, "result").waitFor();
    assert.match(await ui(page, "result").innerText(), /勝利/);
    await tap(page, "replay");
    await takeTurn(1);
    assert.equal(await ui(page, "foe").getAttribute("data-hp"), "18");
    assert.equal(await page.locator(".seat.taken").count(), 0);
  }, {
    ...phone, reducedMotion: "reduce", pageEntry: `${baseURL}ichidai.html?look=vertical&seed=5`,
    pageReadySelector: id("menu-quick"),
  });
}, { readShopGreeting: false });
