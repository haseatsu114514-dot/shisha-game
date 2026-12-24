// 心得の盤のはじめての案内（growth-board-tutorial.js・2026-11-02 オーナー）: キャラの台詞ではなく画面の部品を光らせて説明し、
// 最初の火種（手元が3つになるまでの火種。SBD153）で実際に灯す。観音堂は火種が0でも初回だけ開ける。済んだら二度と出さない。飛ばすこともできる。
import assert from "node:assert/strict";
import { legacyBoardSuite } from "./legacy-board.mjs";
import { baseURL } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const tutorial = ".vb-tut:not([hidden])";
const entry = `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`;
const CAP = 222; // 盤の火種の合計＝受け取りの上限（SBD163。growth.BOARD_TOTAL）

async function openKannon(page, earned = 0) {
  await page.evaluate(async (priorEarned) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", day: 3, slot: 1, stamina: 90 });
    s.met.adam = true; s.flags._spot_guide_adam = true;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    (await import("./js/vn/engine.js")).vnTest.turbo = true;
    window.T = { core, growth: await import("./js/core/growth.js") };
    if (priorEarned) window.T.growth.ensureGrowth().earned = priorEarned;
    window.T.run = window.T.growth.reflectAtSpot("kannon", { boardOnly: true });
  }, earned);
  await page.locator(t("vt-kannon-reflect")).click();
  await page.locator(t("vt-board-primary")).waitFor({ timeout: 60000 });
  assert.equal(await page.locator("#fx > .gboard, .gb-tutorial").count(), 0, "縦で開いた盤と案内を横の舞台に作らない");
}
const hidane = (page) => page.evaluate(() => window.T.core.state.growth.hidane.any);
const earned = (page) => page.evaluate(() => window.T.core.state.growth.earned);
const flags = (page) => page.evaluate(() => ({ starter: !!window.T.core.state.flags._board_starter_given,
  done: !!window.T.core.state.flags._board_tutorial_done }));

await legacyBoardSuite("board-tutorial", async (runCheck) => {
  const check = (label, body) => runCheck(label, body, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await check("first-board-explains-step-by-step-with-starter-fire", async (page) => {
    await openKannon(page);
    // 火種が0でも、はじめての観音堂では盤が開き、最初の火種を3つもらえる（SBD153「最初あるのは3個」。前は6つ）
    await page.locator(tutorial).waitFor();
    assert.equal(await hidane(page), 3);
    assert.equal(await earned(page), 3);
    assert.deepEqual(await flags(page), { starter: true, done: false });
    assert.match(await page.locator(tutorial).textContent(), /1 \/ 9/, "案内は9手順（マスの形・右のパネルを足した SBD116。「決定」の手順は無くした SBD168）");
    await page.locator(t("vt-board-tutorial-next")).click(); // 盤
    // 火種（#1801 U5）: 色のマス（旧 台座。SBD163）は色の火だけなので、火種は「ひし形のマスを除き」どの盤のマスにも使える
    const wallet = await page.locator(tutorial).textContent();
    assert.match(wallet, /火種は、ひし形のマスを除き、どの盤のマスにも使える。/);
    assert.match(wallet, /色つきの火は、ひし形の色のマスだけに使う。/);
    for (let n = 0; n < 3; n++) await page.locator(t("vt-board-tutorial-next")).click(); // 火種・3枚の盤・マスの形
    // 光っているマスを押す → 「灯す」を押す（どちらも押すと次へ進む）。灯すとその場で確定して保存する（SBD168）
    const target = await page.locator(".vb-node.s-available").first().getAttribute("data-test");
    await page.locator(t(target)).click();
    await page.locator(t("vt-board-primary")).click();
    await page.locator(`${t(target)}[data-status="unlocked"]`).waitFor();
    assert.equal(await page.evaluate(() => window.T.core.state.growth.nodes.length), 1, "灯したその場で確定する");
    assert.match(await page.locator(tutorial).textContent(), /ひとつ心得が身についた/);
    await page.locator(t("vt-board-tutorial-next")).click(); // 続けて灯す
    assert.match(await page.locator(tutorial).textContent(), /選ぶだけなら、火種は減らない/, "右のパネルの案内");
    await page.locator(t("vt-board-tutorial-next")).click(); // 右のパネル
    assert.match(await page.locator(tutorial).textContent(), /絵つきの見方/);
    await page.locator(t("vt-board-tutorial-done")).click(); // 絵つきの見方 → 灯しはじめる
    assert.equal(await page.locator(tutorial).count(), 0);
    assert.deepEqual(await flags(page), { starter: true, done: true });
    await page.locator(t("vt-chip-help")).click();
    const help = page.locator(".vt-board-modal");
    await help.locator(t("sheet-board-help-pages")).waitFor();
    assert.equal(await page.locator("#modal .gboard-help > *").count(), 0);
    await help.locator(t("sheet-board-help-tab-flow")).click();
    await help.locator(t("sheet-board-help-next")).click();
    assert.match(await help.locator(".s-gh-title").textContent(), /2\/8　火種/);
    await help.locator(t("sheet-board-help-tab-rules")).click();
    const rules = await help.locator(t("sheet-board-help-pages")).textContent();
    assert.match(rules, /再訪の基本EXP（直近4日）/);
    assert.match(rules, /4回目から基本EXPが減る。毎日1回ずつ通うと、4日目からは通常の80%/);
    await help.locator(t("sheet-board-help-close")).click();
    await help.waitFor({ state: "hidden" });
    await page.locator(t("vt-board-close")).click();
    await page.locator(t("vt-board")).waitFor({ state: "detached" });
    const after = await page.evaluate(() => ({ nodes: window.T.core.state.growth.nodes.length, fire: window.T.core.state.growth.hidane.any }));
    assert.equal(after.nodes, 1, "One square is lit through the tutorial");
    assert.equal(after.fire, 2, "The rest of the starter fire stays");
    assert.equal(await earned(page), 3, "支払後も累計獲得は3");
    // 二度目は案内も最初の火種も無い
    await page.evaluate(() => { window.T.run = window.T.growth.reflectAtSpot("kannon", { boardOnly: true }); });
    await page.locator(t("vt-kannon-reflect")).click();
    await page.locator(t("vt-board-primary")).waitFor();
    assert.equal(await page.locator(tutorial).count(), 0, "The tutorial runs once");
    assert.equal(await hidane(page), 2, "The starter fire is given once");
    assert.equal(await earned(page), 3);
  });

  await check("tutorial-can-be-skipped-and-keeps-the-starter-fire", async (page) => {
    await openKannon(page);
    await page.locator(t("vt-chip-tutorial-skip")).click();
    assert.equal(await page.locator(tutorial).count(), 0);
    assert.deepEqual(await flags(page), { starter: true, done: true });
    assert.equal(await hidane(page), 3);
    assert.equal(await earned(page), 3);
  });

  // #1801 U4: キーボードだけで案内を最後まで進められ、焦点が盤の外（背後の画面）へ落ちない
  await check("keyboard-only-walkthrough-keeps-focus-in-the-board", async (page) => {
    await openKannon(page);
    await page.locator(tutorial).waitFor();
    const focus = () => page.evaluate(() => {
      const a = document.activeElement;
      return { inBoard: !!a?.closest?.('[data-test="vt-board"]'), test: a?.dataset?.test || a?.tagName || null };
    });
    const expectFocus = async (re, label) => {
      const f = await focus();
      assert(f.inBoard, `${label}: focus left the board ${JSON.stringify(f)}`);
      assert.match(String(f.test), re, `${label}: ${JSON.stringify(f)}`);
    };
    // 縦の盤の初期焦点は盤全体。Enter で最初の案内を進め、次の手順の操作先まで追う。
    await expectFocus(/^vt-board$/, "opening");
    await page.keyboard.press("Enter");
    await page.locator(t("vt-board-tutorial-next")).filter({ hasText: "次へ" }).waitFor();
    await page.locator(t("vt-board-tutorial-next") + ":focus").waitFor();
    for (let n = 1; n < 4; n++) { await expectFocus(/^vt-board-tutorial-next$/, `step ${n + 1}`); await page.keyboard.press("Enter"); }
    // 光っているマスを押す手順: 焦点はそのマスへ。Enter で選ぶと、次の手順の「灯す」へ
    await expectFocus(/^vt-board-node-/, "pick: a lit square");
    await page.keyboard.press("Enter");
    await page.locator(t("vt-board-primary")).waitFor();
    await expectFocus(/^vt-board-primary$/, "light: the light button");
    await page.keyboard.press("Enter");
    await page.locator(tutorial).filter({ hasText: "続けて灯す" }).waitFor();
    // 続けて灯す・右のパネル → 絵つきの見方の「灯しはじめる」
    for (let n = 0; n < 2; n++) { await expectFocus(/^vt-board-tutorial-next$/, `after lighting ${n + 1}`); await page.keyboard.press("Enter"); }
    await expectFocus(/^vt-board-tutorial-done$/, "last step");
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(tutorial).count(), 0);
    assert.deepEqual(await flags(page), { starter: true, done: true });
    await expectFocus(/^vt-board-tab-/, "After the tutorial, focus goes back to the board tab");
    for (let n = 0; n < 5; n++) { await page.keyboard.press("Shift+Tab"); await expectFocus(/./, `Shift+Tab ${n + 1}`); }
    assert.equal(await page.evaluate(() => window.T.core.state.growth.nodes.length), 1, "The square lit by keyboard is confirmed at once");
  });

  await check("late-first-opening-respects-the-remaining-capacity", async (page) => {
    await openKannon(page, CAP - 1);
    await page.locator(tutorial).waitFor();
    assert.equal(await hidane(page), 1);
    assert.equal(await earned(page), CAP);
    assert.match(await page.locator(t("vt-board-tutorial-next")).first().textContent(), /次へ/);
    await page.locator(t("vt-board-tutorial-next")).click();
    assert.match(await page.locator(tutorial).textContent(), /火種を1つ渡しておく/);
    // 最後の1つで受け取りが上限に届いた: 火種で色のマスも灯せる（盤の「（火種も可）」と同じ決まり）
    assert.match(await page.locator(tutorial).textContent(), /火種は、色のマスにも、どの盤のマスにも使える。/);
  });

  await check("late-first-opening-at-cap-grants-nothing", async (page) => {
    await openKannon(page, CAP);
    await page.locator(tutorial).waitFor();
    assert.equal(await hidane(page), 0);
    assert.equal(await earned(page), CAP);
    await page.locator(t("vt-board-tutorial-next")).click();
    assert.match(await page.locator(tutorial).textContent(), /火種の獲得は上限に届いている/);
    assert.match(await page.locator(tutorial).textContent(), /火種は、色のマスにも、どの盤のマスにも使える。/);
    assert.doesNotMatch(await page.locator(tutorial).textContent(), /ひし形のマスを除き/);
    await page.locator(t("vt-board-tutorial-next")).click(); // 3枚の盤
    await page.locator(t("vt-board-tutorial-next")).click(); // マスの形
    await page.locator(t("vt-board-tutorial-next")).click(); // 操作待ちは挟まず、右のパネル
    await page.locator(t("vt-board-tutorial-next")).click(); // 絵つきの見方（「？」）
    await page.locator(t("vt-board-tutorial-done")).click();
    assert.equal(await page.locator(tutorial).count(), 0);
    assert.equal(await earned(page), CAP);
  });
}, { entry, readySelector: t("vt-title-new"), boardTutorial: true, acknowledgeGrowth: false }); // 盤を自分で操作する（自動で閉じない）
