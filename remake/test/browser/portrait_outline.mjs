// 会話の立ち絵は絵のまま出す（POL01・2026-12-11 オーナー「やりすぎなぐらい周りが黒くなっててこれいらない」）。
// #5095 で付けた輪郭（drop-shadow 8方向）と足元の影を外した。どの端末でも輪郭と影を付けず、話していない人だけ少し暗くする。
// 横画面の会話の立ち絵（.vn-portraits > img.portrait）を測る。縦画面は人物を別の層（.vt-actor）に描き、影は look-vertical.css の1枚。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const VIEW = { viewport: { width: 1180, height: 740 } };

/** すみ→アダムの順に話させ、アダムの行（すみは聞き手）で止めて、2人の立ち絵の計算済み filter を返す。 */
async function twoPortraits(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), ui = await import("./js/core/ui.js");
    const data = await import("./js/core/data.js"), vn = await import("./js/vn/engine.js");
    const intro = await import("./js/vn/intro.js");
    core.newGame();
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    for (const id of ["sumi", "adam"]) { core.markMet(id); intro.markIntroSeen(id); }
    ui.clearScreen(); vn.vnTest.turbo = false;
    await ui.setBg(data.bgUrl("bg_tonari_inside"), { instant: true });
    await Promise.all(["sumi", "adam"].map(id => ui.imageReady(data.portraitInfo(id, "normal").src, 15000)));
    window.outlineScene = vn.play({ dialogue_id: "portrait-outline", lines: [
      { speaker: "sumi", text: "前の本文。" }, { speaker: "adam", text: "次の本文。" },
      { type: "choice", choices: [{ text: "終える" }] },
    ] });
  });
  await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent === "前の本文。" && document.querySelector(".vn-next.show"));
  await page.locator(".vn-box").click();
  await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent === "次の本文。" && document.querySelector(".vn-next.show"));
  // 話し手の切り替えの filter の移り変わり（0.25s）を待ってから測る。
  return page.evaluate(async () => {
    const imgs = [...document.querySelectorAll(".vn-portraits > img.portrait")];
    await Promise.all(imgs.flatMap(img => img.getAnimations()
      .filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    return { portraits: Object.fromEntries(imgs.map(img => [img.dataset.speaker,
        { active: img.classList.contains("active"), filter: getComputedStyle(img).filter }])) };
  });
}

const shadows = (filter) => (filter.match(/drop-shadow\(/g) || []).length;

await suite("portrait-outline", async (check) => {
  await check("portraits-drawn-as-is", async (page) => {
    const m = await twoPortraits(page);
    assert.equal(m.portraits.adam.active, true, "アダムが話し手");
    assert.equal(m.portraits.sumi.active, false, "すみは聞き手");
    for (const [who, p] of Object.entries(m.portraits)) assert.equal(shadows(p.filter), 0, `${who}: 輪郭と影を付けない ${p.filter}`);
    assert.equal(m.portraits.sumi.filter, "brightness(0.74) saturate(0.92)", "話していない人だけ少し暗くする");
    assert.equal(m.portraits.adam.filter, "none", "話し手は絵のまま");
  }, VIEW);
});
