import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

async function setup(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), vn = await import("./js/vn/engine.js");
    const chapter = await import("./js/chapters/ch1.js");
    const story = await import("./js/chapters/tsumugi-story.js");
    const ui = await import("./js/core/ui.js");
    const s = core.newGame(); s.day = 11; s.slot = 2;
    s.met.tsumugi = s.met.sumi = true;
    Object.assign(s.flags, { _intro_tsumugi: true, _intro_sumi: true, _tsumugi_contest_research: true,
      _tsumugi_contest_progress: true, _lime_contact_tsumugi: true });
    // このスイートは未読の場面もSKIPで進める前提。SKIP既定が既読のみ（#4214 U-08）になったため、検査では「全部」に設定する。
    core.config.textSpeed = 4; core.config.skipSeenOnly = false; vn.vnTest.turbo = false;
    ui.clearScreen(); chapter.setupHooks();
    const { DB } = await import("./js/core/data.js");
    // 完成画（一枚絵）がある時だけ描く演出が入る。旧い完成画は新しい絵（#5690）が届くまで出さない（2026-12-19 オーナー）。
    const still = DB.dialogues.ch1_tsumugi_sketch.lines.some(line => line.type === "show_cg");
    window.T = { core, vn, chapter, story, still, done: false, cgs: [], motionStarts: [] };
    const onCg = vn.hooks.onCg;
    vn.hooks.onCg = id => { T.cgs.push(id); onCg?.(id); };
    new MutationObserver(() => {
      if (document.querySelector(".mo-sketch") && !T.motionStarts.length)
        T.motionStarts.push(vn.backlog().map(l => l.text));
    }).observe(document.getElementById("fx"), { childList: true });
    T.task = story.playTsumugiStory(11, { sketch: () => story.playTsumugiSketch("ch1_tsumugi_sketch",
      "res://assets/backgrounds/bg_tonari_inside_night.png") }).then(() => { T.done = true; });
  });
}

await sourceStageSuite("tsumugi-sketch-timing", async check => {
  for (const mode of ["normal", "skip", "auto", "reduced", "load"]) {
    await check(mode, async page => {
      await setup(page);
      await page.waitForFunction(() => document.querySelector(".vn-next.show"));
      assert.equal(await page.locator(".mo-sketch").count(), 0, "no drawing before the introduction");
      if (mode === "skip") await page.locator(".vn-controls button").filter({ hasText: "SKIP" }).click();
      const auto = page.locator('[data-test="vn-auto"]');
      if (mode === "auto") {
        await auto.click();
        assert.equal(await auto.getAttribute("aria-pressed"), "true");
        // #1846: ボタンにフォーカスしたままEnterを押すとAUTOを操作する。
        await auto.evaluate(button => button.blur());
      }
      const still = await page.evaluate(() => T.still);
      for (let i = 0; i < 180; i++) {
        if (await page.evaluate(() => T.done)) break;
        if (await page.locator(".mo-sketch").count()) {
          if (mode === "load") {
            await page.evaluate(() => { T.core.newGame(); T.core.state.chapter = 2; });
          } else {
            // 連打でも本編・応募処理が演出の裏で進まない。
            await page.keyboard.press("Enter");
            await page.locator(".mo-sketch").click({ force: true });
            assert.equal(await page.evaluate(() => !!T.core.state.flags._tsumugi_contest_submitted), false);
          }
          await page.locator(".mo-sketch").waitFor({ state: "detached", timeout: 15000 });
          if (mode === "auto") {
            await auto.click();
            assert.equal(await auto.getAttribute("aria-pressed"), "false");
            await auto.evaluate(button => button.blur());
          }
        } else if (!["skip", "auto"].includes(mode) || (mode === "auto" && !still)
          || await page.evaluate(() => T.motionStarts.length > 0)) {
          await page.keyboard.press("Enter");
        }
        await page.waitForTimeout(100);
      }
      await page.waitForFunction(() => T.done, null, { timeout: 15000 });
      const result = await page.evaluate(() => ({ starts: T.motionStarts, cgs: T.cgs,
        submitted: !!T.core.state.flags._tsumugi_contest_submitted,
        lines: T.vn.backlog().map(l => l.text) }));
      assert.equal(await page.locator("[data-sketch-still], .mo-sketch").count(), 0);
      if (!await page.evaluate(() => T.still)) {
        // 一枚絵がない間は、描く演出も一枚絵もなく、提出まで一度で読む（途中で読み込む隙もない）。
        assert.deepEqual([result.cgs.length, result.starts.length, result.submitted], [0, 0, true]);
        assert.equal(result.lines.filter(t => t === "「提出完了」。短い文字を、二人で確かめた。").length, 1);
        return;
      }
      assert.equal(result.submitted, mode !== "load");
      assert.equal(result.cgs.length, mode === "load" ? 0 : 1);
      assert.equal(result.starts.length, mode === "reduced" ? 0 : 1);
      if (result.starts.length) assert(result.starts[0].includes("……できました。出す、絵"));
      if (mode !== "load") assert.equal(result.lines.filter(t => t === "「提出完了」。短い文字を、二人で確かめた。").length, 1);
    }, { reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
  }
});
