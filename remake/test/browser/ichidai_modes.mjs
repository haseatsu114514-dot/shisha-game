// 1対1の通しと本編からの独立は ichidai.mjs。遊び方・人数・デッキ・入門をここで確認する。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";
import { trial, id, ui, hand, tap, phase, start, settle, checkBoxes, playRound } from "./ichidai_support.mjs";

await suite("ichidai-modes", async check => {
  await check("setup-and-four-players", async page => {
    const values = name => ui(page, name).locator("option").evaluateAll(list => list.map(o => o.value));
    await tap(page, "menu-start");
    assert.deepEqual(await values("kit"), ["s1", "s2", "a", "b", "c", "d"]);
    assert.deepEqual(await values("tournament"), ["practice", "crown", "open_cloud", "national", "grand"]);
    assert.deepEqual(await values("level"), ["0", "1", "2"]);
    assert.deepEqual(await values("players"), ["2", "4"]);
    await tap(page, "setup-back");
    await tap(page, "menu-start");
    for (const [name, value] of Object.entries({ kit: "c", tournament: "grand", level: "2", players: "4" })) {
      await ui(page, name).selectOption(value);
      assert.equal(await ui(page, name).inputValue(), value);
    }
    await tap(page, "setup-start");
    const vs = ui(page, "vs");
    await vs.waitFor();
    assert.equal(await vs.getAttribute("data-count"), "4");
    assert.deepEqual(await vs.locator(".ichi-vs-player > b").allInnerTexts(), ["はじめ", "スミさん", "なる", "アダム"]);
    await vs.tap();
    await phase(page, "play");
    assert.equal(await ui(page, "game").getAttribute("data-players"), "4");
    const game = await page.evaluate(() => window.__ichidai.game);
    assert.deepEqual([game.seats[0].kit, game.tournament, game.level, game.seats.length], ["c", "grand", 2, 4]);
    await checkBoxes(page, page.locator('[data-test^="ichi-rival-"]'), 3);
    for (const [i, name] of ["スミさん", "なる", "アダム"].entries()) {
      const seat = ui(page, `rival-${i + 1}`);
      const text = await seat.innerText();
      assert(text.includes(name) && text.includes(game.hints[i + 1]), "相手ごとに名前と香りの手掛かり");
      const portrait = seat.locator("img").first();
      await portrait.evaluate(img => img.decode());
      assert(await portrait.isVisible());
    }
    for (let i = 0; i < 7; i++) await playRound(page, [i % 4]);
    const result = await page.evaluate(() => window.__ichidai.game.result);
    assert.deepEqual([result.players, result.rounds, result.tournament, result.kit, result.level], [4, 7, "grand", "c", 2]);
    assert.equal(result.rank, 1 + result.scores.filter(s => s > result.scores[0]).length);
    const board = await ui(page, "result").innerText();
    const scores = await ui(page, "result").locator(".ichi-podium strong").allInnerTexts();
    assert.deepEqual(scores, [...result.scores].sort((a, b) => b - a).map(score => score + "点"));
    assert.equal(await ui(page, "result").locator("h2").innerText(), result.winner === 0 ? "勝利" :
      result.rank === 1 ? "引き分け" : "第" + result.rank + "位");
    for (const name of ["スミさん", "なる", "アダム"]) assert(board.includes(name));
    await tap(page, "leave");
    await ui(page, "menu-result").waitFor();
  }, trial("seed=5"));

  await check("intro-three-rounds", async page => {
    await tap(page, "menu-intro");
    await ui(page, "help-close").waitFor();
    await tap(page, "help-close");
    await phase(page, "play");
    const game = await page.evaluate(() => window.__ichidai.game);
    assert.deepEqual([game.tournament, game.level, game.targets.length, game.seats.length], ["intro", 0, 3, 2]);
    assert.equal(game.seats[0].heat, 5);
    // アンコールで次回に加点を残し、熱入れ・冷却ホースで次の二口をぴたりと合わせる。
    for (const name of ["encore", "heat_in", "ice_hose"]) {
      const index = await hand(page).evaluateAll((nodes, id) => nodes.findIndex(c => c.dataset.card === id), name);
      assert(index >= 0);
      await playRound(page, [index]);
    }
    const { result, history } = await page.evaluate(() => window.__ichidai.game);
    assert.equal(result.rounds, 3);
    const mine = history.map(h => h.rows[0]);
    assert.deepEqual(mine.map(r => r.heat), [5, 6, 4]);
    assert.deepEqual(mine.map(r => r.bonus), [0, 2, 0]);
    assert.deepEqual(mine.map(r => r.aroma), [2, 2, 2]);
    assert.deepEqual(mine.map(r => r.skill), [0, 2, 2]);
    assert.equal(history[2].target.vote, 3, "入門でも最終の票は3点");
    assert.equal(history[2].rows[1].points, mine[2].points);
    assert.equal(mine[2].vote, 0, "同点では票が入らない");
    await tap(page, "leave");
    await ui(page, "menu-quick").waitFor();
  }, trial("seed=11&speed=6"));

  await check("intro-follows-exchange", async page => {
    await tap(page, "menu-intro");
    await tap(page, "help-close");
    assert.match(await ui(page, "preview").innerText(), /アンコール/);
    await hand(page).nth(3).tap();
    await tap(page, "swap");
    const preview = await ui(page, "preview").innerText();
    assert.doesNotMatch(preview, /アンコール/);
    const names = await hand(page).locator(".ichi-card-name").allInnerTexts();
    assert(names.some(name => preview.includes("「" + name + "」")), "交換後の手札から提案する");
  }, trial("seed=5&speed=6", { viewport: { width: 320, height: 568 } }));

  await check("guide-trial-and-pair-hints", async page => {
    await start(page, "menu-intro");
    const guide = ui(page, "help-sheet");
    await guide.waitFor();
    const before = await page.evaluate(() => window.__ichidai.game);
    await checkBoxes(page, guide.locator(".ichi-example-card"), 3);
    for (const [card, heat, points] of [["heat_in", 6, 3], ["ice_hose", 3, 1], ["encore", 5, 7]]) {
      const example = guide.locator(`[data-example="${card}"]`);
      await example.tap();
      assert.equal(await example.getAttribute("aria-pressed"), "true");
      const result = guide.locator(".ichi-example-result");
      assert((await result.innerText()).replace(/\s+/g, "").includes("熱5→" + heat));
      assert.equal(await result.locator("strong").innerText(), points + "点");
    }
    assert.match(await guide.locator(".ichi-example-result").innerText(), /次の一口に＋2点/);
    await tap(page, "help-close");
    assert(await ui(page, "commit").isDisabled(), "例を試しても対戦の手札は未選択");
    const hints = hand(page).locator(".ichi-value:visible");
    assert.deepEqual(await hints.allInnerTexts(), ["5点", "3点", "1点", "7点"]);
    await hand(page).nth(3).tap();
    const pairs = ["組で7点", "組で5点", "組で3点", "7点"];
    assert.deepEqual(await hints.allInnerTexts(), pairs, "選んだアンコール以外は2枚の合計点");
    for (const expected of [[], pairs]) {
      await tap(page, "help");
      await tap(page, "assist");
      await tap(page, "help-close");
      assert.deepEqual(await hints.allInnerTexts(), expected);
    }
    assert.deepEqual(await page.evaluate(() => window.__ichidai.game), before, "例とヒントの操作で対戦を進めない");
    await hand(page).nth(1).tap();
    assert.equal(await ui(page, "preview").getAttribute("data-points"), "5");
    await tap(page, "commit");
    await phase(page, "score");
    assert.equal(await ui(page, "score-row-0").getAttribute("data-points"), "5");
  }, trial("seed=11&speed=6", { viewport: { width: 320, height: 568 }, reducedMotion: "reduce" }));

  await check("inspect-pair-and-skip-reveal", async page => {
    await tap(page, "menu-quick");
    await tap(page, "vs");
    await phase(page, "play");
    const before = await page.evaluate(() => window.__ichidai.game);
    const sheet = ui(page, "inspect-sheet");
    const report = sheet.locator(".ichi-inspect-report b");
    await settle(page);
    const input = await page.context().newCDPSession(page);
    const card = await hand(page).nth(2).boundingBox();
    const touch = (type, x, y) => input.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
    await touch("touchStart", card.x + card.width / 2, card.y + card.height / 2);
    await sheet.waitFor();
    await touch("touchEnd");
    await settle(page);
    assert(await sheet.isVisible(), "長押しを離しても下の選択ボタンを押さない");
    assert.equal(await ui(page, "tab-2").getAttribute("aria-pressed"), "true", "長押しした札を開く");
    await checkBoxes(page, sheet.locator(".ichi-thumb"), 4);
    const area = await sheet.locator(".ichi-held").boundingBox();
    const x = area.x + area.width / 2, y = area.y + area.height / 2;
    await touch("touchStart", x, y);
    for (let i = 1; i <= 5; i++) await touch("touchMove", x - 14 * i, y);
    await touch("touchEnd");
    await settle(page);
    await input.detach();
    assert.equal(await ui(page, "tab-3").getAttribute("aria-pressed"), "true", "左に送ると次の札");
    assert.equal(await sheet.locator(".ichi-held .ichi-card").getAttribute("data-card"), "inner");
    assert.match(await report.innerText(), /^1枚で 熱 5 → 6/);
    assert.equal(await report.locator("strong").innerText(), "7点");
    assert.equal(await ui(page, "pick").innerText(), "この札を選ぶ");
    await tap(page, "pick");
    assert.equal(await sheet.count(), 0);
    assert.equal(await hand(page).nth(3).getAttribute("aria-pressed"), "true");
    assert.equal(await ui(page, "commit").innerText(), "1枚出す");

    await tap(page, "inspect");
    await settle(page);
    assert.equal(await ui(page, "tab-3").getAttribute("aria-pressed"), "true");
    assert.equal(await ui(page, "pick").innerText(), "選択を外す");
    await tap(page, "tab-1");
    await tap(page, "inspect-close");
    await sheet.waitFor({ state: "detached" });
    assert.equal(await hand(page).nth(3).getAttribute("aria-pressed"), "true");
    assert.equal(await ui(page, "preview").getAttribute("data-points"), "7");
    assert.deepEqual(await page.evaluate(() => window.__ichidai.game), before, "眺めて閉じるだけでは配札も相手の手も変えない");

    await tap(page, "inspect");
    await settle(page);
    await tap(page, "tab-0");
    assert.match(await report.innerText(), /^2枚で 熱 5 → 6/);
    assert.equal(await report.locator("strong").innerText(), "9点");
    assert.equal(await ui(page, "pick").innerText(), "2枚目に選ぶ");
    await tap(page, "pick");
    assert.equal(await ui(page, "commit").innerText(), "2枚出す");
    assert.equal(await ui(page, "preview").getAttribute("data-points"), "9");
    await tap(page, "commit");
    await phase(page, "reveal");
    const reveal = ui(page, "showdown");
    const shown = await reveal.locator(".ichi-played").evaluateAll(seats =>
      seats.map(seat => [...seat.querySelectorAll(".ichi-card")].map(card => card.dataset.card)));
    await reveal.tap();
    await phase(page, "score");
    assert.equal(await reveal.count(), 0);
    const { history, seats, round } = await page.evaluate(() => window.__ichidai.game);
    assert.deepEqual([history.length, round, seats[0].doubles], [1, 1, 1], "公開を飛ばしても一口分だけ採点");
    const [me, foe] = history[0].rows;
    assert.deepEqual(me.cards, ["inner", "windguard"]);
    assert.deepEqual(shown, [foe.cards, me.cards], "公開した札と判定が一致");
    assert.equal(me.points, 9);
    assert.equal(seats[0].score, me.total);
  }, trial("kit=b&seed=33&foe=a&speed=0.4", { reducedMotion: "no-preference" }));

  await check("assist-help-and-cancel", async page => {
    await tap(page, "menu-help");
    await tap(page, "help-close");
    await start(page);
    const before = await page.evaluate(() => window.__ichidai.game);
    const rival = ui(page, "rival-1");
    assert((await rival.innerText()).includes("スミさん"));
    const quote = page.locator(".ichi-say");
    await quote.waitFor();
    assert((await quote.innerText()).length > 0);
    assert.equal(await quote.getAttribute("data-line"), "ichidai_sumi_start");
    assert.equal(await rival.locator(".ichi-backs img").count(), 4);
    assert.equal(await hand(page).locator(".ichi-value:visible").count(), 4);
    await hand(page).first().tap();
    await tap(page, "help");
    assert(await page.locator(".ichi-page").evaluate(n => n.inert));
    assert.match(await ui(page, "help-sheet").innerText(), /熱[\s\S]+香り[\s\S]+2枚[\s\S]+一票/);
    const assist = ui(page, "assist");
    assert.equal(await assist.getAttribute("aria-pressed"), "true");
    await assist.tap();
    assert.equal(await assist.getAttribute("aria-pressed"), "false");
    await tap(page, "help-close");
    assert.equal(await hand(page).first().getAttribute("aria-pressed"), "true");
    assert.equal(await hand(page).locator(".ichi-value:visible").count(), 0);
    assert(await ui(page, "preview").isVisible(), "ヒントなしでも選んだ札の見込みが出る");
    await tap(page, "help");
    assert.equal(await assist.getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Escape");
    await ui(page, "help-sheet").waitFor({ state: "detached" });
    await tap(page, "quit");
    await tap(page, "quit-cancel");
    assert.deepEqual(await page.evaluate(() => window.__ichidai.game), before, "遊び方・ガイド設定・中断確認で手札や相手の手が変わらない");
    await tap(page, "quit");
    await tap(page, "quit-ok");
    await ui(page, "menu-quick").waitFor();
    assert.equal(await page.locator(id("game")).count(), 0);
  }, trial("kit=b&seed=33&foe=a"));

  await check("declare-once", async page => {
    await start(page);
    const call = ui(page, "call");
    assert(await call.isDisabled(), "1口目は宣言できない");
    await playRound(page, [0]);
    await hand(page).first().tap();
    const before = await page.evaluate(() => window.__ichidai.game);
    assert.equal(before.targets[1].vote, 2);
    await call.tap();
    assert.equal(await call.getAttribute("aria-pressed"), "true");
    await call.tap();
    assert.equal(await call.getAttribute("aria-pressed"), "false");
    assert.deepEqual(await page.evaluate(() => window.__ichidai.game), before, "宣言を取り消しても権利や一票は減らない");
    assert.equal(await hand(page).first().getAttribute("aria-pressed"), "true");
    await call.tap();
    await tap(page, "commit");
    await phase(page, "score");
    const entry = await page.evaluate(() => window.__ichidai.game.history.at(-1));
    assert.equal(entry.target.vote, 4, "勝負宣言は一票の点数を2倍に");
    const [me, foe] = entry.rows;
    assert.equal(me.vote, me.points > foe.points ? 4 : 0);
    assert.equal(foe.vote, foe.points > me.points ? 4 : 0);
    await tap(page, "next");
    assert(await call.isDisabled(), "勝負宣言は1回だけ");
  }, trial("kit=c&tournament=practice&seed=12&level=0&speed=6"));

  await check("query-four-players", async page => {
    await start(page);
    await tap(page, "help");
    assert.equal(await ui(page, "assist").getAttribute("aria-pressed"), "false");
    await tap(page, "help-close");
    const game = await page.evaluate(() => window.__ichidai.game);
    assert.deepEqual([game.seats.length, game.tournament, game.seats[0].kit, game.seats[1].kit, game.level], [4, "open_cloud", "s2", "a", 0]);
    await page.evaluate(() => window.__ichidai.autoplay(40));
    await phase(page, "end");
    assert.equal(await page.evaluate(() => window.__ichidai.game.result.players), 4);
  }, trial("kit=s2&foe=a&tournament=open_cloud&level=0&seed=5&players=4&assist=0&speed=6"));
}, { readShopGreeting: false });
