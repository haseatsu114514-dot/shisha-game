// Actual authored puppet lines, including branches, must use the adopted face-covering pose.
import { savePortrait } from "./browser/portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { sourceStageSuite, assertFits } from "./browser/support.mjs";
const data = JSON.parse(await fs.readFile(new URL("../../data/dialogue/samechan.json", import.meta.url), "utf8"));
const lines = [];
function collect(value, scene) {
  if (Array.isArray(value)) return value.forEach(v => collect(v, scene));
  if (!value || typeof value !== "object") return;
  if (value.voice === "korochan") {
    assert.equal(value.speaker, "samechan"); assert.equal(value.face, "ventriloquism");
    lines.push({ scene, line: value });
  }
  Object.values(value).forEach(v => collect(v, scene));
}
data.dialogues.forEach(scene => collect(scene, scene.dialogue_id));
assert(lines.length >= 7, "Keep the original puppet passages and inspect every added line");
await sourceStageSuite("samechan-portrait", async check => {
  for (const [label, viewport] of [["desktop", { width: 1280, height: 720 }], ["mobile", { width: 844, height: 390 }]]) {
    await check(label, async page => {
      // Production asset readiness may wait 15 seconds; a cold CI cache needs that full budget.
      page.setDefaultTimeout(30000);
      await page.evaluate(async () => {
        window.K = { core: await import("./js/core/state.js"), data: await import("./js/core/data.js"), vn: await import("./js/vn/engine.js") };
        K.core.newGame(); K.core.state.met.samechan = true;
        Object.assign(K.core.state.flags, { _intro_samechan: true, _samechan_nickname_known: true });
        K.core.config.textSpeed = 4;
      });
      const before = await page.evaluate(() => JSON.stringify(K.core.state));
      for (const { scene, line } of lines) {
        await page.evaluate(({ scene, line }) => {
          const { add_affinity, ...metadata } = K.data.DB.dialogues[scene].metadata;
          K.scene = K.vn.play({ metadata, lines: [line,
            { speaker: "samechan", face: "normal", text: "分かっておる" }] });
        }, { scene, line });
        await page.waitForFunction(text => document.querySelector('.vn-text')?.textContent === text, line.text);
        await page.locator('#vn.active .vn-next.show').waitFor();
        const img = page.locator('img[data-speaker="samechan"]');
        assert.match(await img.getAttribute("src"), /chr_samechan_ventriloquism\.webp$/);
        assert.equal(await page.locator(".vn-name").textContent(), "コロちゃん");
        assert(await img.evaluate(i => i.complete && i.naturalWidth === 896 && i.naturalHeight === 1200));
        await assertFits(page, ".vn-box, .vn-text, .vn-controls");
        if (scene === "samechan_first_encounter" && line.text === lines[0].line.text) {
          if (process.env.COMPARISON_DIR) await savePortrait(page, { path: `${process.env.COMPARISON_DIR}/after-${label}.png` });
        }
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.querySelector('img[data-speaker="samechan"]')?.src.endsWith("chr_samechan_normal.webp"));
        await page.waitForFunction(() => document.querySelector('.vn-text')?.textContent === "分かっておる");
        await page.locator('#vn.active .vn-next.show').waitFor();
        assert.equal(await page.locator(".vn-name").textContent(), "サメちゃん");
        await page.keyboard.press("Enter"); await page.evaluate(() => K.scene);
      }
      assert.equal(await page.evaluate(() => JSON.stringify(K.core.state)), before, "Pose switches must not alter save data");
    }, { viewport, reducedMotion: "reduce" });
  }
});
