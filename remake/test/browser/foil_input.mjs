import assert from "node:assert/strict";

// 目印は一度通り過ぎると MISS になる。CI の描画間隔に左右されず、実際の針を
// 1フレームずつ追う。ゲームの速度・判定窓・自動確定の処理はそのまま動かす。
export async function startFoil(page) {
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));
  await page.locator('[data-test="hole-start"]').click();
  await finishCountdown(page);
}

export async function finishCountdown(page) {
  const portrait = page.locator('[data-test="vt-craft-count"]:not([hidden])');
  const countdown = await portrait.count() ? portrait : page.locator(".countdown");
  await countdown.waitFor();
  for (let i = 0; i < 30 && await countdown.textContent() !== "GO!"; i++) await page.clock.runFor(100);
  assert.equal(await countdown.textContent(), "GO!");
  for (let i = 0; i < 30 && await countdown.count(); i++) await page.clock.runFor(16);
  assert.equal(await countdown.count(), 0);
}

export async function aimFoil(page) {
  const marker = page.locator(".foil-marker.next");
  const target = await marker.evaluate(node => [parseFloat(node.style.left), parseFloat(node.style.top)]);
  for (let frame = 0; frame < 100; frame++) {
    const distance = await page.evaluate(([x, y]) => {
      const needle = document.querySelector('[data-test="hole-needle"]');
      return Math.hypot(parseFloat(needle.style.left) - x, parseFloat(needle.style.top) - y);
    }, target);
    if (distance <= 0.5) return;
    await page.clock.runFor(16);
  }
  throw new Error("needle did not cross the marker");
}
