// 縦の卓を実寸で検査する。札、審査の数字、案内、設定をすべて対象にする。
import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";
import { trial, ui, hand, tap, phase, start, settle, checkBoxes } from "./ichidai_support.mjs";

async function readable(page, scene) {
  await settle(page);
  const problems = await page.evaluate(() => {
    const stage = document.querySelector("#stage");
    const frame = stage.getBoundingClientRect();
    const issues = [];
    if (Math.abs(frame.width - stage.offsetWidth) > 1 || Math.abs(frame.height - stage.offsetHeight) > 1
        || frame.width > frame.height || frame.bottom > innerHeight + 1 || frame.right > innerWidth + 1) {
      issues.push("縦の卓が縮小または画面外");
    }
    const dialog = document.querySelector(".ichi-sheet");
    const visible = dialog || document.querySelector("#ichidai-app");
    if (!dialog && visible.querySelector('[data-phase="play"]')) {
      const box = selector => visible.querySelector(selector).getBoundingClientRect();
      if (box(".ichi-prize").bottom > box(".ichi-order").bottom) issues.push("一票の案内が注文の下枠を越える");
      if (box(".ichi-rival-name").top < box(".ichi-header").bottom) issues.push("相手の名前が記録ボタンに重なる");
      if (box(".ichi-actions").bottom > frame.bottom + 1) issues.push("手札を出すボタンが画面外");
      for (const card of visible.querySelectorAll(".ichi-card")) {
        if (card.getBoundingClientRect().bottom > box(".ichi-actions").top + 1) issues.push("手札が操作ボタンに重なる");
      }
    }
    for (const node of visible.querySelectorAll("*")) {
      if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const { width, height } = node.getBoundingClientRect();
      if (!width || !height) continue;
      const name = (node.dataset.test || node.className || node.tagName) + " " + node.textContent.trim().slice(0, 12);
      if (node.matches("button, select") && Math.min(width, height) < 39) issues.push(`${name} 押せる範囲 ${width}×${height}`);
      if (node.matches("option")) continue;
      for (const text of node.childNodes) {
        if (text.nodeType !== Node.TEXT_NODE || !text.textContent.trim()) continue;
        const size = parseFloat(getComputedStyle(node).fontSize);
        if (size < 11.4) issues.push(`${name} 小さい字 ${size}`);
        const range = document.createRange();
        range.selectNodeContents(text);
        for (const line of range.getClientRects()) {
          if (line.left < frame.left - 1 || line.right > frame.right + 1) issues.push(`${name} 横にはみ出し`);
          // 説明や履歴など縦に送れる箱は、中身が画面外に続いていても読み進められる。
          for (let p = node; p && p !== stage.parentElement; p = p.parentElement) {
            const css = getComputedStyle(p);
            const r = p.getBoundingClientRect();
            if (css.overflowX !== "visible" && (line.left < r.left - 1 || line.right > r.right + 1)) issues.push(`${name} 横が切れる`);
            if (/auto|scroll/.test(css.overflowY)) break;
            if ((css.overflowY !== "visible" || p === stage) && (line.top < r.top - 2 || line.bottom > r.bottom + 2)) issues.push(`${name} 縦が切れる`);
          }
        }
      }
    }
    return [...new Set(issues)];
  });
  assert.deepEqual(problems, [], scene);
}

await sourceStageSuite("ichidai-phone-text", async check => {
  for (const [width, height, players] of [[390, 844, 2], [320, 568, 2], [320, 568, 4], [430, 932, 4]]) {
    await check(`portrait-${width}x${height}-${players}`, async page => {
      assert.equal(await page.locator("#rotate-hint").isVisible(), false);
      await readable(page, "メニュー");
      await tap(page, "menu-start");
      await ui(page, "tournament").selectOption("national");
      await ui(page, "kit").selectOption("c");
      await readable(page, "長い大会名とデッキ名");
      await tap(page, "setup-back");
      await start(page);
      await readable(page, "手札と対戦相手");
      await hand(page).nth(3).tap();
      await readable(page, "選んだ1枚の効果と見込み");
      await hand(page).nth(3).tap();
      await tap(page, "help");
      await readable(page, "遊び方");
      await ui(page, "assist").tap();
      await tap(page, "help-close");
      await hand(page).nth(0).tap();
      await hand(page).nth(2).tap();
      await readable(page, "2枚選択時");
      await checkBoxes(page, hand(page), 4);
      const labels = await hand(page).evaluateAll(nodes => nodes.map(card => {
        const boxes = [".ichi-card-name", ".ichi-gem", ".ichi-skill"].map(selector => {
          const node = card.querySelector(selector);
          const range = document.createRange();
          range.selectNodeContents(node);
          return range.getBoundingClientRect();
        });
        const r = card.getBoundingClientRect();
        return boxes.every((a, i) => a.width > 0 && a.height > 0 && a.left >= r.left - 1 && a.right <= r.right + 1
          && a.top >= r.top - 1 && a.bottom <= r.bottom + 1 && boxes.slice(i + 1).every(b =>
            a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1));
      }));
      assert.deepEqual(labels, [true, true, true, true], "すべての手札で名前・熱・効果が重ならない");
      await tap(page, "commit");
      await phase(page, "score");
      await readable(page, "審査結果");
      await tap(page, "next");
      await hand(page).nth(0).tap();
      if (await ui(page, "call").isEnabled()) await tap(page, "call");
      await readable(page, "2口目の一票と宣言");
      await hand(page).nth(0).tap();
      await tap(page, "log");
      await readable(page, "履歴");
      await tap(page, "log-close");
      await tap(page, "quit");
      await readable(page, "中断");
      await tap(page, "quit-cancel");
      await page.evaluate(() => window.__ichidai.autoplay(40));
      await phase(page, "end");
      await readable(page, "最終順位");
      await tap(page, "leave");
      await ui(page, "menu-quick").waitFor();
    }, trial(`kit=b&tournament=practice&seed=33&speed=6&players=${players}`, {
      viewport: { width, height }, reducedMotion: "reduce",
    }));
  }

  await check("long-name-vs", async page => {
    await tap(page, "menu-quick");
    const vs = ui(page, "vs");
    await vs.waitFor();
    assert(await vs.evaluate(n => n.classList.contains("is-still")));
    const labels = vs.locator(".ichi-vs-player > b");
    assert.match(await labels.nth(1).innerText(), /ロングネームの対戦相手/);
    await checkBoxes(page, labels, 2);
    await vs.tap();
    await phase(page, "play");
    await readable(page, "長い対戦相手名");
  }, trial("kit=a&seed=33&speed=0.5&face=sumi&name=" + encodeURIComponent("†黒羅雨℃† ロングネームの対戦相手"), {
    viewport: { width: 320, height: 568 }, reducedMotion: "reduce",
  }));

  await check("desktop-keeps-portrait", async page => {
    try {
      await page.setViewportSize({ width: 1366, height: 768 });
      await ui(page, "menu-quick").click();
      await phase(page, "play");
      await readable(page, "PCでも縦のまま");
      const box = await page.locator("#stage").boundingBox();
      assert(Math.abs(box.x + box.width / 2 - 683) < 1, "卓は中央");
      assert(box.width < box.height);
      assert.equal(await page.locator("#rotate-hint").isVisible(), false);
      await hand(page).nth(0).click();
      await ui(page, "commit").click();
      await phase(page, "score");
    } finally {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await ui(page, "next").click();
    await readable(page, "PCの縦長ウィンドウ");
  }, trial("kit=c&seed=9&speed=6", { isMobile: false, hasTouch: false }));

  await check("rotation-keeps-selection", async page => {
    await start(page);
    await hand(page).nth(1).tap();
    const game = await page.evaluate(() => window.__ichidai.game);
    try {
      await page.setViewportSize({ width: 844, height: 390 });
      const hint = page.locator("#rotate-hint");
      await hint.waitFor();
      assert.match(await hint.innerText(), /縦向き/);
      assert(await hint.evaluate(n => n.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))));
    } finally {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.locator("#rotate-hint").waitFor({ state: "hidden" });
    assert.equal(await hand(page).nth(1).getAttribute("aria-pressed"), "true");
    assert.deepEqual(await page.evaluate(() => window.__ichidai.game), game);
    await tap(page, "commit");
    await phase(page, "score");
    await tap(page, "next");
    await readable(page, "縦に戻った次の一口");
  }, trial("seed=7&speed=6"));
}, { readShopGreeting: false });
