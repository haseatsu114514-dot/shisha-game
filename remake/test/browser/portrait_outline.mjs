// 会話の立ち絵の輪郭と影（#5095 実写背景×立ち絵の馴染ませB案・vn.css の --p-outline）。
// 輪郭は drop-shadow を9枚重ねて描くため、GPUのない自動操作のブラウザでは既定で外す（vn/engine.js の portraitOutlineAllowed）。
// 遊ぶ端末の見た目は変えない。ここでは localStorage の "suien_portrait_outline" を "on" にして輪郭そのものを確かめ、
// 既定（自動操作のブラウザ）では外れること、どちらでも話していない人だけ暗くすることを確かめる。
// 輪郭が掛かるのは横画面の会話の立ち絵（.vn-portraits > img.portrait）だけ。縦画面は人物を別の層（.vt-actor）に描き、
// 影は look-vertical.css の1枚なので、この切り替えの対象外。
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
    return { attr: document.documentElement.dataset.portraitOutline,
      portraits: Object.fromEntries(imgs.map(img => [img.dataset.speaker,
        { active: img.classList.contains("active"), filter: getComputedStyle(img).filter }])) };
  });
}

const shadows = (filter) => (filter.match(/drop-shadow\(/g) || []).length;

await suite("portrait-outline", async (check) => {
  await check("automation-default-off", async (page) => {
    const m = await twoPortraits(page);
    assert.equal(m.attr, "off", "自動操作のブラウザは既定で輪郭を外す");
    assert.equal(m.portraits.adam.active, true, "アダムが話し手");
    assert.equal(m.portraits.sumi.active, false, "すみは聞き手");
    for (const [who, p] of Object.entries(m.portraits)) assert.equal(shadows(p.filter), 0, `${who}: 輪郭と影を付けない ${p.filter}`);
    assert.match(m.portraits.sumi.filter, /brightness\(0\.74\) saturate\(0\.92\)/, "話していない人は暗くしたまま");
    assert.doesNotMatch(m.portraits.adam.filter, /brightness\(0\.74\)/, "話し手は暗くしない");
  }, VIEW);

  await check("opt-in-outline-on", async (page) => {
    await page.evaluate(() => localStorage.setItem("suien_portrait_outline", "on"));
    await page.reload({ waitUntil: "load" });
    await page.locator('[data-test="title-new"]').waitFor({ timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    const m = await twoPortraits(page);
    assert.equal(m.attr, "on", "localStorage で輪郭を明示できる");
    // 遊ぶ端末と同じ見た目: 8方向の輪郭＋足元の影＝9枚。話していない人は輪郭の前で暗くする。
    for (const [who, p] of Object.entries(m.portraits)) assert.equal(shadows(p.filter), 9, `${who}: 輪郭8枚と影1枚 ${p.filter}`);
    assert.match(m.portraits.sumi.filter, /^brightness\(0\.74\) saturate\(0\.92\) drop-shadow/, "聞き手は暗くしてから輪郭");
    assert.match(m.portraits.adam.filter, /^drop-shadow/, "話し手は輪郭だけ");
  }, VIEW);
});
