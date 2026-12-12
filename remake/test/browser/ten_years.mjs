// 初回のスタッフロールと恋人との話し直しを終えた勝利データだけで読む。
import assert from "node:assert/strict";

export async function readTenYears(page) {
  const scene = page.locator('[data-test="ten-years"]');
  await scene.waitFor({ timeout: 30000 });
  const lines = await page.evaluate(async () => (await import("./js/core/data.js")).DB.dialogues.ending_ten_years.lines);
  const pictures = [];
  for (const [i, line] of lines.entries()) {
    const current = page.locator(`[data-test="ten-years"][data-page="${i}"]`);
    await current.waitFor();
    assert.equal(await current.locator(".ten-years-text").textContent(), line.text);
    if (line.cue) {
      pictures.push(await current.getAttribute("data-picture"));
      assert.equal(await current.locator("img").count(), 1);
      assert(await current.locator("img").evaluate(img => img.decode().then(() => img.naturalHeight > img.naturalWidth)));
    }
    await current.locator("button").click();
  }
  assert.deepEqual(pictures, ["tonari", "gallery", "mint", "sweets", "sea", "tonari", "park", "tonari"]);
  await page.locator('[data-test="ending-cycle"]').waitFor();
  assert.equal(await page.locator(".result-cycle-question").textContent(), "2周目に入りますか？");
}
