// 単体版「一台勝負」の実際のボタンと、縦持ち端末での表示を調べる。
import assert from "node:assert/strict";
import { baseURL } from "./support.mjs";

export const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
export const id = name => `[data-test="ichi-${name}"]`;
export const ui = (page, name) => page.locator(id(name));
export const hand = page => ui(page, "hand").locator("button.ichi-card");
export const tap = (page, name) => ui(page, name).tap();
export const phase = (page, name) => page.locator(`${id("game")}[data-phase="${name}"]`).waitFor();
export const trial = (query = "", options = {}) => ({
  ...phone, pageEntry: `${baseURL}ichidai.html?look=vertical&mode=classic&${query}`, pageReadySelector: id("menu-quick"), ...options,
});

export async function start(page, button = "menu-quick") {
  await tap(page, button);
  await phase(page, "play");
  await hand(page).first().waitFor();
}

export async function checkImages(locator, count) {
  assert.equal(await locator.count(), count);
  const failed = await locator.evaluateAll(async images => {
    await Promise.allSettled(images.map(image => image.decode()));
    return images.filter(image => !image.naturalWidth).map(image => image.src);
  });
  assert.deepEqual(failed, [], "画像の読み込み");
}

// 場面の切り替えが止まってから測る。呼吸や光などの常時アニメーションは待たない。
export async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.getElementById("ichidai-app").getAnimations({ subtree: true }).some(
    animation => animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime)));
}

// ボタンや対戦相手の札など、並んでいるはずの物が重なったり画面端で切れたりしない。
export async function checkBoxes(page, locator, count) {
  const boxes = await locator.evaluateAll(list => list.map(n => {
    const { left, top, right, bottom } = n.getBoundingClientRect();
    return { left, top, right, bottom };
  }));
  assert.equal(boxes.length, count);
  const { width, height } = page.viewportSize();
  for (const [i, a] of boxes.entries()) {
    assert(a.left >= -1 && a.right <= width + 1 && a.top >= -1 && a.bottom <= height + 1
      && a.right > a.left && a.bottom > a.top, `画面内に収まる ${JSON.stringify(a)}`);
    for (const b of boxes.slice(i + 1)) {
      assert(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1,
        `重なり ${JSON.stringify([a, b])}`);
    }
  }
  return boxes;
}

// 見えている数字・手札と、相手との比較前の見込みを、実際に確定した点と照合する。
export async function playRound(page, indices) {
  const before = await page.evaluate(() => {
    const { seats, targets, round } = window.__ichidai.game;
    return { seats, round, target: targets[round], next: targets[round + 1] };
  });
  const { seats, round, target, next } = before, me = seats[0];
  const number = async (name, key) => {
    const raw = await ui(page, name).getAttribute(`data-${key}`);
    assert.match(raw, /^\d+$/, `${name} の ${key}`);
    return Number(raw);
  };
  assert.equal(await number("game", "round"), round + 1);
  assert.equal(await number("game", "players"), seats.length);
  assert.equal(await number("heat", "heat"), me.heat);
  assert.equal(await number("target", "heat"), target.heat);
  assert.equal(await ui(page, "target").getAttribute("data-suit"), target.suit);
  if (next) {
    const text = await ui(page, "next-target").innerText();
    assert(text.includes(String(next.heat)) && text.includes(next.suit), "次の一口のお題も先に見える");
  }
  assert.deepEqual(await hand(page).evaluateAll(cards => cards.map(c => c.dataset.card)), me.hand);
  assert(await ui(page, "commit").isDisabled(), "札を選ぶ前は出せない");
  for (const i of indices) await hand(page).nth(i).tap();
  assert.deepEqual(await hand(page).evaluateAll(cards => cards.map(c => c.getAttribute("aria-pressed"))),
    me.hand.map((_, i) => String(indices.includes(i))));
  const forecast = await page.evaluate(async selected => {
    const { preview } = await import("./js/minigames/ichidai-duel.js");
    return preview(window.__ichidai.game, 0, selected);
  }, indices);
  assert.equal(await number("preview", "points"), forecast.points);
  assert.equal(await number("preview", "heat"), forecast.heat);
  const shown = (await ui(page, "preview").innerText()).replace(/\s+/g, "");
  assert(shown.includes(`熱${me.heat}→${forecast.heat}`) && shown.includes(`見込み${forecast.points}点`));
  assert(shown.includes(`熱${forecast.base}香り${forecast.aroma}技${forecast.skill}`));
  if (forecast.nextBonus) assert(shown.includes(`次回+${forecast.nextBonus}`));
  await tap(page, "commit");
  await phase(page, "score");
  const after = await page.evaluate(() => {
    const { history, seats } = window.__ichidai.game;
    return { rows: history.at(-1).rows, length: history.length, seats };
  });
  assert.equal(after.length, round + 1);
  assert.equal(after.rows.length, seats.length);
  assert.deepEqual(after.rows[0].cards, indices.map(i => me.hand[i]));
  assert.equal(after.seats[0].doubles, me.doubles - (indices.length - 1));
  for (const key of ["base", "heat", "aroma", "skill", "bonus", "points", "nextBonus"]) {
    assert.equal(after.rows[0][key], forecast[key], `見込みと結果の ${key} が一致`);
  }
  const best = Math.max(...after.rows.map(r => r.points));
  const tied = after.rows.filter(r => r.points === best).length > 1;
  for (const [i, row] of after.rows.entries()) {
    const vote = !tied && row.points === best ? target.vote : 0;
    assert.equal(row.vote, vote, "得点がいちばん高い1人に票が入る");
    assert.equal(row.points, row.base + row.aroma + row.skill + row.bonus);
    assert.equal(row.total, row.points + vote);
    assert.equal(row.score, seats[i].score + row.total);
    assert.equal(row.score, after.seats[i].score);
    assert.equal(row.heat, after.seats[i].heat);
    for (const key of ["points", "vote", "total", "score"]) assert.equal(await number(`score-row-${i}`, key), row[key]);
    const line = (await ui(page, `score-row-${i}`).innerText()).replace(/\s+/g, "");
    assert(line.includes(`熱${row.base}香り${row.aroma}技${row.skill}`));
    assert(line.includes(`+${row.total}計${row.score}点`));
    assert.equal(line.includes("一票"), Boolean(row.vote));
  }
  await settle(page);
  await checkBoxes(page, page.locator('[data-test^="ichi-score-row-"]'), seats.length);
  await tap(page, "next");
  await phase(page, next ? "play" : "end");
}
