// 鉄仮面さんの登場カットインは、冒頭（ch1_opening）では出さず、お姉さんへの一台の後に仕事帰りでもう一度来店した所で
// スミさんが通り名を教える所（ch1_salaryman_nickname。続けてスミさんの講座・#4878）で出す（#4716 OPF06・2026-12-04 オーナー「鉄仮面さんのカットインは途中で出したい
// 彼の登場もすみさんのシーシャ講座あたりで」→「冒頭に居るが名前とカットインは後」）。
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // 新しいゲームで dialogueId を流す（はじめ・スミさんの登場は見た扱い）
  const start = async (dialogueId) => {
    await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
    await page.waitForSelector('[data-test="title-new"]');
    await page.evaluate(async (id) => {
      const core = await import("./js/core/state.js");
      const vn = await import("./js/vn/engine.js");
      (await import("./js/core/ui.js")).clearScreen();
      core.newGame();
      core.config.portraitStyle = "new";
      core.config.introArtStyle = "graphic";
      core.config.textSpeed = 4;
      core.state.met.sumi = true;
      core.state.flags._intro_sumi = true;
      core.state.flags._intro_hajime = true;
      window.T = { core, vn };
      window.sceneDone = false;
      window.shown = [];
      vn.hooks.onLine = (_id, line) => window.shown.push(`${line.speaker || ""}|${line.text || ""}`);
      vn.play(id).then(() => { window.sceneDone = true; });
    }, dialogueId);
  };
  await start("ch1_opening");

  // 冒頭: 奥の席の常連は出るが、名前（鉄仮面さん）もカットインも出さないまま、大会の返事の選択まで進む
  let reachedChoice = false;
  for (let i = 0; i < 200; i++) {
    assert.equal(await page.locator('.cutin[data-char="salaryman"]').count(), 0, "no salaryman cut-in in the opening");
    if (await page.locator(".vn-choices button").count()) { reachedChoice = true; break; }
    assert.equal(await page.evaluate(() => window.sceneDone), false, "the opening ended before its first choice");
    if (await page.locator(".vn-next.show").count()) await page.locator(".vn-box").click();
    else await page.waitForTimeout(100);
  }
  assert(reachedChoice, "the opening reached the tournament choice");
  const opening = await page.evaluate(() => ({ shown: window.shown, seen: !!T.core.state.flags._intro_salaryman }));
  assert(!opening.shown.some(line => line.includes("鉄仮面") || line.startsWith("salaryman|")), `the opening keeps his name back: ${opening.shown.join(" / ")}`);
  assert(opening.shown.some(line => line.includes("今日の、[pause]良かったよ")), "the regular still says it on his way out");
  assert.equal(opening.seen, false);

  // 講座の後: スミさんが通り名を教える所でカットイン
  await start("ch1_salaryman_nickname");
  let found = false;
  for (let i = 0; i < 100; i++) {
    if (await page.locator('.cutin.in[data-char="salaryman"]').count()) { found = true; break; }
    assert.equal(await page.evaluate(() => window.sceneDone), false, "scene ended before salaryman cut-in");
    if (await page.locator(".vn-next.show").count()) await page.locator(".vn-box").click();
    else await page.waitForTimeout(100);
  }
  assert(found, "salaryman cut-in appears when Sumi tells his nickname");
  const media = await page.evaluate(() => {
    const portrait = document.querySelector('.cutin[data-char="salaryman"] img.ci-portrait');
    const background = document.querySelector('.cutin[data-char="salaryman"] img.ci-art-background');
    return { portrait: portrait?.getAttribute("src"), portraitReady: !!portrait?.naturalWidth,
      background: background?.getAttribute("src"), backgroundReady: !!background?.naturalWidth,
      seen: !!T.core.state.flags._intro_salaryman };
  });
  assert.match(media.portrait, /character_intros\/graphic\/salaryman\.webp$/);
  assert.match(media.background, /character_intros\/graphic\/bg_salaryman\.webp$/);
  assert(media.portraitReady && media.backgroundReady && media.seen, JSON.stringify(media));
  assert.deepEqual(errors, []);
  console.log("salaryman_intro: no name or cut-in in the opening; the graphic cut-in comes when Sumi tells his nickname after the lesson");
} finally {
  await browser.close();
}
