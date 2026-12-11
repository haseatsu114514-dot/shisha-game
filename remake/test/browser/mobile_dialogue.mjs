import assert from "node:assert/strict";
import { suite, assertFits } from "./support.mjs";

// 会話の窓（紙の枠と紫の名札）を、縦画面の写し元の舞台（1280×720）で確かめる。
// スマホ横持ち（844×390・740×320）の検査は、横画面モードの廃止で外した（2026-12-11・VSO02。横持ちのスマホは回転案内になる）。

async function assertBody(page, rowCount) {
  const layout = await page.locator(".vn-text").evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rows = [...range.getClientRects()].filter(r => r.width > 0);
    const box = el.closest(".vn-box").getBoundingClientRect();
    const buttons = [...document.querySelectorAll(".vn-next.show, .vn-name.show, .vn-controls > .vn-ctl")]
      .filter(node => node.offsetHeight && getComputedStyle(node).visibility === "visible")
      .map(node => node.getBoundingClientRect());
    const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return {
      size: parseFloat(getComputedStyle(el).fontSize),
      rows: rows.length,
      top: rows[0].top - box.top,
      bottom: box.bottom - rows.at(-1).bottom,
      clear: rows.every(r => buttons.every(b => !overlaps(r, b))),
    };
  });
  assert.equal(layout.rows, rowCount, "body type must preserve the intended line breaks");
  assert(layout.clear && layout.top > 0 && layout.bottom > 0, "body text must fit away from the name, advance and controls");
  return layout.top;
}

await suite("mobile-dialogue", async check => {
  const longName = "シーシャ機材発明家チャコール博士";
  for (const [width, height] of [[1280, 720]]) {
    await check(`${width}x${height}`, async page => {
      await page.evaluate(async longName => {
        const [vn, core, ui, data] = await Promise.all([
          import("./js/vn/engine.js"), import("./js/core/state.js"),
          import("./js/core/ui.js"), import("./js/core/data.js"),
        ]);
        const state = core.newGame();
        state.met[longName] = true;
        state.met.hiyori = true;
        state.flags._intro_hiyori = true;
        core.config.textSpeed = 4;
        ui.showScreen("daily", document.createElement("div"));
        await ui.setBg(data.bgUrl("bg_tonari_inside_day"), { instant: true });
        void vn.play({
          dialogue_id: "qa_mobile_dialogue",
          lines: [
            { speaker: "hajime", face: "normal", text: "お疲れさまです。あ、さっきの常連さん、帰り際に『今日の、良かったよ』って" },
            { speaker: "hajime", face: "normal", text: "この行の後に、幅いっぱいの行を置く。\nPEPPERMINTからの帰り道。KEMURIYAの前で足が" },
            { speaker: longName, portrait: false, text: "長い名前でも、名札からはみ出さない。" },
            { speaker: "", text: "地の文と本文の窓枠はそのまま。" },
            { speaker: "hiyori", portrait: false, text: "うん、今日はそれでいいと思う。", inner: "本当は少しだけ期待したけど、それは言わなくていい。" },
            { type: "choice", choices: [{ text: "店に残る" }, { text: "帰る" }] },
          ],
        }, { previewProtagonist: true });
      }, longName);
      const name = page.locator(".vn-name");
      const box = page.locator(".vn-box");
      await page.waitForFunction(() => document.querySelector(".vn-name.show")?.textContent === "はじめ");
      await page.locator(".vn-next.show").waitFor();
      const frame = await box.evaluate(el => {
        const name = el.querySelector(".vn-name");
        const frame = getComputedStyle(el, "::before");
        const strip = getComputedStyle(el, "::after");
        const plate = getComputedStyle(name);
        return {
          frame: frame.backgroundImage, plate: plate.backgroundImage, strip: strip.content, clip: strip.clipPath,
          size: parseFloat(plate.fontSize),
        };
      });
      assert(frame.frame.includes("paper/dialogue.webp") && frame.plate.includes("paper/lavender.webp"), "retain the paper frame and purple nameplate");
      assert.equal(frame.strip, "none");
      assert.equal(frame.size, 22, "desktop name typography is unchanged");
      await assertFits(page, ".vn-box");
      const firstRowTop = await assertBody(page, 2);
      const advance = () => page.waitForFunction(async () => (await import("./js/vn/engine.js")).tapAdvance());
      await advance();
      await page.waitForFunction(() => document.querySelector(".vn-text").textContent.includes("PEPPERMINT"));
      await page.locator(".vn-next.show").waitFor();
      await assertBody(page, 2);
      await advance();
      await page.waitForFunction(name => document.querySelector(".vn-name.show")?.textContent === name, longName);
      await page.locator(".vn-next.show").waitFor();
      assert(await name.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const glyphs = range.getBoundingClientRect(), tag = el.getBoundingClientRect();
        return glyphs.left >= tag.left && glyphs.right <= tag.right && glyphs.top >= tag.top && glyphs.bottom <= tag.bottom;
      }), "a long speaker name stays in its nameplate");
      assert.equal(await assertBody(page, 1), firstRowTop, "a one-line speech starts at the same height as a two-line speech");
      await advance();
      await page.locator(".vn-box.narration").waitFor();
      assert.equal(await name.evaluate(el => getComputedStyle(el).display), "none");
      await page.locator(".vn-next.show").waitFor();
      await assertFits(page, ".vn-box");
      assert.equal(await assertBody(page, 1), firstRowTop, "a one-line narration starts at the same height as a two-line speech");
      await advance();
      await page.locator(".vn-inner:not([hidden])").waitFor();
      await page.locator(".vn-next.show").waitFor();
      await assertFits(page, ".vn-box");
      await advance();
      await page.locator(".vn-choice").first().waitFor();
      await assertFits(page, ".vn-choices.show .vn-choice");
    }, { viewport: { width, height } });
  }
});
