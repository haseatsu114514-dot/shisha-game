// 一台勝負は単体で遊ぶ。旧ルールの炭・葉・準備の検査に代えて、縦の対戦を最後の一口まで遊ぶ。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL, storageSnapshot } from "./support.mjs";
import { phone, trial, id, ui, hand, tap, phase, start, checkImages, checkBoxes, playRound } from "./ichidai_support.mjs";

await sourceStageSuite("ichidai", async check => {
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

  // 熱の卓では、手札・熱・予告・判定の表示だけを見て対戦する。
  const heatTrial = {
    ...phone, reducedMotion: "reduce", pageEntry: `${baseURL}ichidai.html?look=vertical&seed=5`,
    pageReadySelector: id("menu-quick"),
  };
  const turn = (page, round) => page.locator(
    `${id("board")}[data-round="${round}"][data-turn="0"][data-busy="false"][data-review="false"]`);
  const current = (page, name) => ui(page, name).getAttribute("data-current");
  const heats = page => Promise.all([current(page, "heat-0"), current(page, "heat-1")]);
  // seed=5 の初手は清涼・熱2〜3。配合と専属は毎回抽選され、客の審査は2枚目から。
  const openingPoints = async page => {
    const recipe = await ui(page, "mix").innerText();
    const opening = Number(recipe.includes("ミント"));
    const cooling = Number(recipe.includes("みんと"));
    const inspection = recipe.includes("りお") && opening ? 2 : 0;
    const base = 1 + 1 + 2; // 基本・清涼・仕上げ
    return { mint: base + opening + cooling + inspection, minto: base + cooling };
  };
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await check(`heat-touch-${width}x${height}`, async page => {
      const visible = async name => {
        const button = ui(page, name);
        await button.waitFor();
        const box = await button.boundingBox();
        assert(box && box.width >= 39 && box.height >= 39, `${name} を指で押せる`);
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        assert(x >= 0 && x < width && y >= 0 && y < height, `${name} の中心が画面内にある`);
      };
      await visible("menu-quick");
      const expected = await openingPoints(page);
      await tap(page, "menu-quick");
      await turn(page, 1).waitFor();
      for (const name of ["hand-0", "hand-3", "cool", "warm"]) await visible(name);
      assert.equal(await current(page, "heat"), "4");
      await tap(page, "hand-2");
      assert(await ui(page, "commit").isDisabled(), "熱4ではダブルアップルの適温に届かない");
      await tap(page, "warm");
      assert.equal(await current(page, "heat"), "5");
      assert.deepEqual(await heats(page), ["4", "4"], "加熱の予告はどちらの台にも反映しない");
      assert(await ui(page, "commit").isEnabled(), "熱5はダブルアップルの適温の下限");
      await tap(page, "cool");
      await tap(page, "cancel");
      await tap(page, "hand-1");
      assert(await ui(page, "commit").isDisabled(), "熱4はミントには高すぎる");
      await tap(page, "cool");
      assert.equal(await current(page, "heat"), "3");
      await visible("commit");
      assert(await ui(page, "commit").isEnabled(), "冷ますと選択中のミントを出せる");
      const preview = ui(page, "preview");
      assert.equal(await preview.getAttribute("data-points"), String(expected.mint));
      assert.equal(await preview.getAttribute("data-after"), "2");
      assert.deepEqual(await heats(page), ["4", "4"], "冷却と仕上がりの予告で確定した熱は変わらない");
      await tap(page, "warm");
      assert(await ui(page, "commit").isDisabled(), "熱を戻したら確定できない");
      await tap(page, "cancel");
      assert.equal(await current(page, "score-0"), "0", "予告は得点に加算しない");
      await tap(page, "help");
      await visible("close");
      await tap(page, "close");
      assert(await turn(page, 1).isVisible(), "説明を閉じても同じ手番で続けられる");
      await tap(page, "pause");
      await visible("resign");
      await tap(page, "resign");
      await ui(page, "menu-quick").waitFor();
      assert.equal(await ui(page, "board").isVisible(), false);
    }, { ...heatTrial, viewport: { width, height } });
  }

  await check("heat-trick-sheet", async page => {
    await tap(page, "decks");
    for (const [name, x] of [["ice_hose", "0.73%"], ["buyout", "50%"], ["add_coal", "99.27%"]]) {
      await tap(page, "read-" + name);
      const art = await page.locator(".library-card .note").evaluate(async node => {
        const style = getComputedStyle(node);
        const image = new Image();
        image.src = style.backgroundImage.match(/"([^"]+)"/)[1];
        await image.decode();
        return [new URL(image.src).pathname.split("/").pop(), image.naturalWidth, image.naturalHeight,
          style.backgroundPosition, style.backgroundSize];
      });
      assert.deepEqual(art, ["tricks.webp", 1024, 512, x + " 24.81%", "306% 102%"], name);
      await tap(page, "return");
    }
    const loaded = await page.evaluate(() => performance.getEntriesByType("resource")
      .some(entry => new URL(entry.name).pathname.endsWith("/blend/notes.webp")));
    assert.equal(loaded, false, "技札を見るために旧9コマのシートを読み込まない");
  }, heatTrial);

  await check("heat-drag-match-replay", async page => {
    const saved = await storageSnapshot(page);
    const expected = await openingPoints(page);
    await tap(page, "decks");
    for (const flavor of ["mint", "vanilla", "blueberry", "double_apple", "peach", "cardamom"]) {
      await checkImages(ui(page, "read-" + flavor).locator(`img[data-product-art="${flavor}"]`), 1);
    }
    await tap(page, "close");
    await tap(page, "menu-quick");
    await turn(page, 1).waitFor();
    assert.deepEqual(await heats(page), ["4", "4"]);
    const center = async name => {
      const box = await ui(page, name).boundingBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const a = await center("hand-0"), b = await center("seat-0-0");
    // ドラッグは pointer 経路をマウスで駆動する。CDP 合成タッチのドラッグ直後は
    // Chromium が次のタップの click を合成せず、実機の指操作では起きない取りこぼしになるため。
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    await page.locator(`${id("score-0")}[data-current="${expected.minto}"]`).waitFor();
    await turn(page, 1).waitFor();
    assert.equal(await current(page, "heat-0"), "3", "相手が札を出してもみんとで下げた自分の熱を保つ");

    // 自分の台の熱で出せる札を優先。なければ最寄りの適温まで動かす。
    let total = expected.minto, rival = 0;
    const play = async () => {
      const cards = page.locator('[data-test^="ichi-hand-"]');
      assert.equal(await cards.count(), 4, "出した札は手札に補充される");
      const ready = cards.and(page.locator(".ready-card"));
      const card = (await ready.count() ? ready : cards.and(page.locator('[data-reachable="true"]'))).first();
      const heat = Number(await current(page, "heat"));
      const lo = Number(await card.getAttribute("data-lo")), hi = Number(await card.getAttribute("data-hi"));
      const delta = Math.max(lo, Math.min(hi, heat)) - heat;
      const key = (await card.getAttribute("data-test")).slice("ichi-".length);
      for (let i = 0; i < Math.abs(delta); i++) await tap(page, delta < 0 ? "cool" : "warm");
      assert(await ui(page, key).evaluate(n => n.classList.contains("ready-card")));
      await tap(page, key);
      const points = Number(await ui(page, "preview").getAttribute("data-points"));
      assert.equal(await current(page, "score-0"), String(total), "注文が変わっても合計点を引き継ぐ");
      assert(points > 0);
      total += points;
      await tap(page, "commit");
      await page.locator(`${id("score-0")}[data-current="${total}"]`).waitFor({ state: "attached" });
    };
    for (let round = 1; round <= 5; round++) {
      if (round > 1) await play();
      await turn(page, round).waitFor();
      await play();
      await page.locator(`${id("board")}[data-review="true"][data-busy="false"]`).waitFor();
      const score = Number(await current(page, "score-1"));
      assert(score > rival, "相手の合計点も注文ごとに増える");
      rival = score;
      await tap(page, "next");
      if (round < 5) await turn(page, round + 1).waitFor();
    }
    const verdict = total === rival ? "引き分け" : total > rival ? "勝利" : "敗北";
    assert.equal(await ui(page, "result").locator("h2").innerText(), verdict, "5組の合計点だけで決着");
    await tap(page, "replay");
    await turn(page, 1).waitFor();
    assert.equal(await current(page, "heat"), "4");
    assert.deepEqual(await heats(page), ["4", "4"]);
    for (const side of [0, 1]) assert.equal(await current(page, `score-${side}`), "0");
    assert.deepEqual(await storageSnapshot(page), saved, "再戦まで本編の保存に触れない");
  }, heatTrial);
}, { readShopGreeting: false });
