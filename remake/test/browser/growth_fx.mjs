// 心得の盤の演出（SBD102〜105・火種を灯す手応えの強化 SBD132〜137）、経験値が届いたその場のレベルアップ（SBD108〜110・SBD122）、
// 絵と数だけの画面と絵つきの「？」（SBD116〜119）を実DOMで確かめる。
// 飾りは規則を変えない: 火種の数・灯したマス・保存は今までどおりで、動きを減らす設定では待たずに閉じる。
import assert from "node:assert/strict";
import { legacyBoardSuite } from "./legacy-board.mjs";
import { baseURL, assertFits } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;

async function setupDaily(page, { chapter = 1 } = {}) {
  await page.evaluate(async (chapter) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", day: 3, slot: 1, stamina: 90, chapter });
    core.config.bgmVolume = 0; core.config.seVolume = 0; core.config.voiceBlip = false;
    const ui = await import("./js/core/ui.js"), data = await import("./js/core/data.js"), hud = await import("./js/daily/hud.js");
    ui.showScreen("map", document.createElement("div"));
    await ui.setBg(data.bgUrl("bg_home", "night"), { fast: true });
    hud.initHud({ phone() {}, status() {}, menu() {} });
    hud.showHud(true);
    (await import("./js/core/growth.js")).ensureGrowth().ringsOpen = chapter;
    s.growth.seenRing = chapter;
  }, chapter);
}
/** その場のレベルアップの札（押せない飾り。出て、少しして消える） */
const cutIn = (page) => page.locator(t("levelup"));
const shown = (page) => page.locator(`${t("levelup")}.show`).waitFor();
const gone = (page) => cutIn(page).waitFor({ state: "detached", timeout: 15000 });
/** 札の火種: [種類, 見える数] */
const fires = (page) => page.locator(`${t("levelup-rewards")} .lvup-fire`).evaluateAll((nodes) => nodes.map((n) => [n.className.match(/k-(\w+)/)[1], n.querySelector("b").textContent]));
/** 画面に見えている文字（読み上げ用の文を除く）。絵と数だけにした画面で、文が戻っていないことを見る */
const visibleText = (page, sel) => page.locator(sel).evaluate((node) => { const copy = node.cloneNode(true); copy.querySelectorAll(".lu-sr, .gb-sr").forEach((n) => n.remove()); return copy.textContent.replace(/\s+/g, ""); });
/** 盤の上に出てすぐ消える飾り（昇る札・光の輪・カットイン）を、出た瞬間に書き留める。後から読みに行くと、遅い機械では消えている */
const watchFx = (page) => page.evaluate((board) => {
  window.fxSeen = [];
  new MutationObserver((list) => {
    for (const { target, addedNodes } of list) for (const node of addedNodes) {
      const kind = ["gfx-pop", "gfx-ring", "gfx-cutin"].find((name) => node.classList?.contains(name));
      if (kind) window.fxSeen.push({ kind, onBoard: target.matches(".gb-fx"), text: node.innerText });
    }
  }).observe(document.querySelector(board), { childList: true, subtree: true });
}, t("growth-board"));
/** 灯したマスに火が入り、盤の光が全部消えるまで待つ。端の光は盤を動かせる範囲を広げていて、消えた時に盤が戻る。待たずに次を押すと、隣のマスに当たる */
const fxDone = async (page, node) => {
  await page.locator(`${node}.ignite-hit`).waitFor();
  await page.waitForFunction(() => !document.querySelector(".gb-fx > *, .gfx-fly, .gfx-pop"));
};

await legacyBoardSuite("growth-fx", async (check) => {
  for (const [label, options] of [
    ["pc", { viewport: { width: 1331, height: 760 } }],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) {
    // 経験値が届いて上がったその場で、短い札が出る（SBD122）。まとめて見せる画面・寝る前の演出・ためておく印は無い
    await check(`${label}-levelup-on-the-spot`, async (page) => {
      await setupDaily(page);
      await page.evaluate(async () => { const g = await import("./js/core/growth.js"); g.gainExp(g.totalExpFor(3)); });
      assert.deepEqual(await page.evaluate(() => ({ level: __remake.state.growth.level, fire: __remake.state.growth.hidane.any })), { level: 3, fire: 4 }, "レベルと火種はその場で入る");
      await shown(page);
      const card = cutIn(page);
      assert.deepEqual(await card.evaluate((node) => ({ ...node.dataset })), { test: "levelup", kind: "level", line: "LEVEL UP Lv.3　火種 ＋4", from: "1", to: "3" });
      assert.deepEqual(await fires(page), [["any", "×4"]]);
      assert.equal(await visibleText(page, t("levelup")), "LEVELUPLv.1→Lv.3×4", "見えるのは見出し・レベル・粒の数だけ");
      assert.equal(await card.evaluate((node) => getComputedStyle(node).pointerEvents), "none", "押せない飾り（操作を止めない）");
      assert.equal(await page.locator(".lvup-fire .hidane-icon.has-img").count() > 0, true, "火種の粒は盤と同じ絵");
      await assertFits(page, ".lvup-plate");
      await page.locator(".gain-card", { hasText: "火種を手に入れた" }).waitFor();
      assert.match(await page.locator(t("hud-exp")).innerText(), /Lv\.3/);
      assert.doesNotMatch(await page.locator(t("hud-exp")).innerText(), /Lv UP/, "ためておく印は出さない");
      assert.equal(await page.locator(t("hud-hidane")).innerText(), "4");
      assert.equal(await page.locator(".levelup-backdrop, .levelup-band, [data-test=\"levelup-ok\"], [data-test=\"stock-chip\"]").count(), 0, "止めて見せる画面は無い");
      await gone(page);
      // 寝る前の区切りでは何も出ない（もう上がっている）
      const night = await page.evaluate(async () => { const r = await (await import("./js/core/growth.js")).presentNight(); await new Promise((done) => setTimeout(done, 400)); return { from: r.from, to: r.to, card: !!document.querySelector('[data-test="levelup"]') }; });
      assert.deepEqual(night, { from: 3, to: 3, card: false });

      // 続けて入った経験値は一つの札にまとまる。節目（Lv.10）は色の火1＋火種1で、札が大きく光る
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js"), gr = g.ensureGrowth();
        g.gainExp(g.totalExpFor(8) - gr.xp, { key: "sumi" });
        g.gainExp(g.totalExpFor(10) - gr.xp + 10, { key: "kannon" });
      });
      assert.equal(await page.evaluate(() => __remake.state.growth.level), 10);
      await shown(page);
      assert.deepEqual(await card.evaluate((node) => [node.dataset.from, node.dataset.to, node.classList.contains("milestone")]), ["3", "10", true]);
      const got = await fires(page);
      assert.deepEqual(got[0], ["any", "×15"], "Lv.3→10 の火種14＋節目の火種1");
      assert.deepEqual(got.slice(1).map((f) => f[1]), ["×1"], `節目の色の火は1つ: ${JSON.stringify(got)}`);
      assert.match(await card.getAttribute("data-line"), /^LEVEL UP Lv\.10　火種 ＋15　(紅火|蒼火|翠火) ＋1$/);
      await assertFits(page, ".lvup-plate");
      await gone(page);
      assert.equal(await page.locator(t("levelup")).count(), 0, "一つにまとめて出し、二つ目は出さない");

      // ご褒美の火種（♥5）も同じ形で、その場に出る。贈り主は顔（絵が読めない時は短い名札）
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js");
        __remake.state.affinity.minto = 999; __remake.state.flags._met_minto = true;
        window.heart = g.giftAtMaxHeart("minto");
      });
      assert.deepEqual(await page.evaluate(() => window.heart), [{ kind: "body", n: 1 }, { kind: "any", n: 1 }], "♥5は色の火1＋火種1（SBD109）");
      await shown(page);
      assert.equal(await card.getAttribute("data-kind"), "gift");
      assert.equal(await card.locator(".lvup-head").innerText(), "HIDANE");
      assert.deepEqual(await fires(page), [["any", "×1"], ["body", "×1"]]);
      assert.equal(await card.locator(":is(.lvup-face, .lvup-tag)").count(), 1);
      assert.match(await card.getAttribute("data-line"), /　火種 ＋1　紅火 ＋1$/);
      await gone(page);
    }, options);
  }

  // 観音堂で振り返る: 内省の場面 → 盤（灯せる）。レベルアップをまとめて見せる画面は挟まない
  await check("reflection-opens-the-board", async (page) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const g = await import("./js/core/growth.js");
      __remake.state.flags._board_starter_given = true; __remake.state.flags._board_tutorial_done = true;
      g.gainExp(g.totalExpFor(4) + 5);
    });
    await shown(page);
    await gone(page);
    await page.evaluate(async () => {
      (await import("./js/vn/engine.js")).vnTest.turbo = true;
      window.lit = (await import("./js/daily/reflection.js")).reflectAt("kannon");
    });
    await page.locator(`${t("growth-board")}[data-mode="light"]`).waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("levelup")).count(), 0);
    assert.match(await page.locator(t("board-wallet")).innerText(), /火種\s*6/);
    await page.locator(t("board-close")).click();
    await page.locator(t("growth-board")).waitFor({ state: "detached" });
    // 火種を使い切れば、内省の入口は出ない（見せるためだけの内省は無い）
    assert.equal(await page.evaluate(async () => { __remake.state.growth.hidane.any = 0; return (await import("./js/daily/reflection.js")).canReflect(); }), false);
  }, { viewport: { width: 1331, height: 760 } });

  // 受け取りの上限に届いた後のレベルアップは、火種が増えない理由を札の中に一言で出す
  await check("capped-levelup-explains", async (page) => {
    await setupDaily(page);
    await page.evaluate(async () => {
      const g = await import("./js/core/growth.js"), gr = g.ensureGrowth();
      Object.assign(gr, { level: 70, xp: g.totalExpFor(70), settledXp: g.totalExpFor(70), earned: g.BOARD_TOTAL });
      gr.hidane.any = 9;
      g.gainExp(g.totalExpFor(72) + 5 - gr.xp);
    });
    await shown(page);
    assert.equal(await page.locator(t("levelup-none")).innerText(), "火種は受け取り済み");
    assert.equal(await page.locator(t("levelup-rewards")).count(), 0);
    assert.equal(await cutIn(page).getAttribute("data-line"), "LEVEL UP Lv.72　火種は受け取り済み");
    assert.equal(await page.evaluate(() => __remake.state.growth.hidane.any), 9, "上限の後は増えない");
    await gone(page);
  }, { viewport: { width: 1331, height: 760 } });

  // 動きを減らす設定: 札は動かさずに出して消す（知らせは残す）。LOAD で入れ替わった前のセーブの分は出さない
  await check("levelup-still-and-stale", async (page) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setupDaily(page);
    await page.evaluate(async () => { const g = await import("./js/core/growth.js"); g.gainExp(g.totalExpFor(2)); });
    await shown(page);
    assert.equal(await cutIn(page).evaluate((node) => node.classList.contains("still")), true);
    assert.equal(await page.locator(".lvup-rays").evaluate((node) => getComputedStyle(node).display), "none");
    assert.equal(await page.locator("#fx .gfx-ring, #fx .gfx-fly, #fx .gfx-spark").count(), 0, "光・飛ぶ粒は出さない");
    await gone(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), g = await import("./js/core/growth.js");
      g.gainExp(g.totalExpFor(3) - g.ensureGrowth().xp);
      core.newGame(); // 札を出す前に別のセーブへ
    });
    await page.waitForTimeout(600);
    assert.equal(await page.locator(t("levelup")).count(), 0, "前のセーブのレベルアップを、新しいセーブの画面に出さない");
  }, { viewport: { width: 1331, height: 760 } });

  for (const [label, options] of [
    ["pc", { viewport: { width: 1331, height: 760 } }],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) {
    await check(`${label}-board-light-and-commit`, async (page) => {
      const tap = (sel) => !options.hasTouch ? page.locator(sel).click() : page.locator(sel).tap();
      await setupDaily(page, { chapter: 2 });
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js"), gr = g.ensureGrowth();
        __remake.state.flags._board_starter_given = true; __remake.state.flags._board_tutorial_done = true;
        Object.assign(gr, { hidane: { any: 20, body: 2, sense: 0, wisdom: 0 }, earned: 22 });
        window.boardDone = g.openGrowthBoard({ place: "kannon" });
      });
      const board = page.locator(t("growth-board"));
      await page.locator(`${t("growth-board")}[data-art]`).waitFor();
      await watchFx(page);
      // 近くのスキル: 3つまで。まだ分からない人のマスは出さない
      await page.locator(t("board-node-K07")).evaluate((node) => node.blur());
      await tap(t("board-tab-sense"));
      const goals = page.locator(`${t("board-goals")} .gb-goal`);
      assert.equal(await goals.count(), 3);
      // 行は絵と短い名前だけ。長い名前（誰のスキルか）は説明（title）と読み上げに残す
      const names = await goals.locator(".gb-goal-name").allInnerTexts(), titles = await goals.evaluateAll((rows) => rows.map((row) => row.title));
      assert(names.includes("蒸らしアタック") && titles.some((title) => /スミさんのスキル「蒸らしアタック」/.test(title)), `会っている人の近い授業が出る: ${names} / ${titles}`);
      assert(![...names, ...titles].some((name) => /？？？|龍の煙|炭の声/.test(name)), `伏せている中身は出さない: ${names} / ${titles}`);
      assert.equal(await goals.locator(".gb-goal-icon").count(), 3, "どの行にも絵");
      assert.equal(await goals.locator(".gb-goal-cost").count(), await goals.locator(".gb-goal.ready").count(), "今灯せる行にだけ「今」が出る（火種の数は出さない。2026-12-13 の改修）");
      await assertFits(page, t("board-goals"));
      // 右の横棒はアイコンと棒だけ（数字は出さない。2026-12-13 の改修）。押すと名前と説明が一行で出て、もう一度押すと閉じる（SBD117）
      assert.equal(await page.locator(`${t("board-bars")} .gb-bar-sum`).count(), 0, "横棒に数字は出さない");
      assert.equal(await page.locator(t("board-bar-note")).count(), 0);
      await tap(t("board-bar-heat"));
      assert.match(await page.locator(t("board-bar-note")).innerText(), /火加減[\s\S]*ちょうどいい熱に当てやすくなる/);
      await assertFits(page, t("board-bar-note"));
      await tap(t("board-bar-heat"));
      assert.equal(await page.locator(t("board-bar-note")).count(), 0);
      // 画面の文は短い札と絵だけ: 「灯せる」の札、財布は粒と数、凡例は「？」へ
      assert.equal(await page.locator(`${t("board-place")} .gb-place-chip`).innerText(), "灯せる");
      assert.equal(await page.locator(".gb-legend").count(), 0, "凡例は「？」の見方へ寄せた");
      assert.match(await visibleText(page, t("board-wallet")), /^\d+\d+\d+\d+$/, "財布は粒と数だけ");
      // 「？」: 絵つきの見方（何も選んでいない時は「ながれ」から）。ページを送れて、閉じると盤に戻る
      await tap(t("board-help"));
      const help = page.locator(t("board-help-pages"));
      await help.waitFor();
      assert.equal(await help.locator(".gh-page").getAttribute("data-page"), "flow");
      assert.equal(await help.locator(".gh-flow > li").count(), 4);
      assert.match(await help.innerText(), /1\/8[\s\S]*その場でレベルアップ[\s\S]*観音堂などで振り返る/);
      await tap(t("board-help-next"));
      assert.equal(await help.locator(".gh-page").getAttribute("data-page"), "fire");
      assert.match(await help.innerText(), /2\/8[\s\S]*火種[\s\S]*色のマス[\s\S]*節目（Lv\.10ごと）[\s\S]*大会で優勝/);
      const gains = help.locator(".gh-gain-label");
      assert.equal(await help.locator(".gh-gain").count(), 7, "火種と色の火をもらえる時は7つ");
      assert.deepEqual((await gains.allInnerTexts()).slice(-2), ["通常くじのB賞（各店で初回）", "遊びのご褒美・ラストワン賞"]);
      await page.waitForFunction(() => { const imgs = [...document.querySelectorAll(".gh-page .gh-pic")]; return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0); }, null, { timeout: 10000 }); // 見本は盤と同じ絵が読めている
      await tap(t("board-help-next"));
      assert.equal(await help.locator(".gh-page").getAttribute("data-page"), "kinds");
      assert.equal(await help.locator(".gh-row").count(), 6, "マスの種類は6つ（極みは SBD162 で無くした）");
      await tap(t("board-help-tab-perks"));
      const perks = await help.locator("[data-perk]").evaluateAll((rows) => rows.map((row) => [row.dataset.perk, row.querySelector("b").textContent, row.querySelector(".gh-text span").textContent]));
      assert.equal(perks.length, 17, "能力は店番・勘・学びを含め 才能5・感覚6・理論6（SBD160）");
      assert.deepEqual(perks.filter(([key]) => key.startsWith("floor")).map(([key]) => key), ["floorRare", "floorTop", "floorMatch"]);
      assert(perks.every(([key, name, text]) => key && name && text), `どの能力にも名前と一言がある: ${JSON.stringify(perks)}`);
      // 人のマスのページ（SBD140・SBD155・SBD163）: ながれの3手順と、札の下の印4つ（相談は無くした）
      await tap(t("board-help-tab-lesson"));
      assert.deepEqual(await help.locator(".gh-row .gh-text b").allInnerTexts(), ["出会う", "♥5まで仲良くなる", "盤で灯す", "ライバルは勝負", "条件の見方", "今灯せる"]);
      assert.deepEqual(await help.locator(".gh-tag").allInnerTexts(), ["今"]);
      for (const id of ["flow", "fire", "kinds", "lesson", "perks", "states", "how", "rules"]) {
        await tap(t(`board-help-tab-${id}`));
        await assertFits(page, t("board-help-pages"));
        await assertFits(page, t("board-help-next"));
        await assertFits(page, t("board-help-close"));
      }
      assert.equal(await page.locator(t("board-help-next")).isDisabled(), true, "最後のページでは「次へ」を押せない");
      await tap(t("board-help-close"));
      await help.waitFor({ state: "detached" });
      const first = await goals.first().getAttribute("data-test");
      await goals.first().click();
      assert.equal(await page.locator(`.gb-node.selected`).getAttribute("data-test"), first.replace("board-goal-", "board-node-"));

      await tap(t("board-tab-body"));
      // 今灯せるマスは、選んでからもう一度押すと灯る（SBD133）。灯したマスは火の入った姿になり（暗い面に沈まない。SBD132）、
      // マスから獲得の数字、財布から払った数が昇る（SBD134）。灯すとその場で確定して保存する（SBD168。仮置き・取り消すは無い）
      const near = await page.locator(".gb-node.stat.s-available").first().getAttribute("data-test");
      const nearId = near.replace("board-node-", "");
      await tap(t(near));
      assert.equal(await page.locator(`${t(near)}.s-unlocked`).count(), 0, "一度目は選ぶだけ");
      assert.equal(await page.locator(t("board-wallet")).getAttribute("data-ready"), "1", "灯せるマスがある間、財布が息づく");
      await tap(t(near));
      await page.locator(`${t(near)}.s-unlocked`).waitFor();
      assert.equal(await page.evaluate(async (id) => (await import("./js/core/state.js")).peekSave()?.growth?.nodes?.includes(id) ?? null, nearId), true, "選んだマスをもう一度押すと灯り、その場で保存される");
      await fxDone(page, t(near));
      const pops = await page.evaluate(() => window.fxSeen.filter((fx) => fx.kind === "gfx-pop"));
      const popText = pops.find((fx) => fx.onBoard)?.text || "";
      assert(popText.trim().length > 0 && !/\d/.test(popText), `マスから獲得の名前が昇る（数字は出さない。2026-12-13 の改修）: ${popText}`);
      assert.match(pops.find((fx) => !fx.onBoard)?.text || "", /^−1$/, "財布から払った数が昇る");
      const face = await page.locator(`${t(near)} .gb-face`).evaluate((node) => { const cs = getComputedStyle(node); return { bg: cs.backgroundColor, glow: cs.boxShadow }; });
      assert(face.glow !== "none", `灯したマスは火の入った面: ${JSON.stringify(face)}`);
      assert.equal(await page.locator(".gb-path.pending").count(), 0, "組み直しの外では、仮置きの道は出ない");
      assert.equal(await page.locator(t("board-reset")).count(), 0, "「取り消す」は無い");

      // 空気を読むまで、道を1マスずつ灯す: 火種が飛び、盤の中に光が出る。道のマスはその場で灯る
      await page.evaluate(() => { window.fxSeen = []; });
      for (const id of ["B3", "B6", "B9", "BG1", "K07"]) {
        const node = t(`board-node-${id}`);
        await tap(node); await tap(node);
        await fxDone(page, node);
      }
      assert(await page.evaluate(() => window.fxSeen.some((fx) => fx.kind === "gfx-ring" && fx.onBoard)), "盤の中に光の輪が出る");
      // 「空気を読む」は v14（SBD149）で色のマスのすぐ隣: 能力3＋色のマス1＋スキル1
      for (const id of ["B3", "B6", "B9", "BG1", "K07"]) assert.equal(await page.locator(`${t(`board-node-${id}`)}.s-unlocked`).count(), 1, `紋から K07 まで5マス（${id}）`);
      assert.match(await page.locator(t("board-wallet")).innerText(), /火種\s*11[\s\S]*紅火\s*1/, "先の1マスと合わせて火種9・紅火1を払う");
      await page.waitForFunction(() => !document.querySelector(".gfx-fly"));

      // 閉じる: 保存は灯した時に済んでいる。まとめの札（この盤で灯した数と増えた能力。押すと先へ。SBD136）、
      // 続けてスキル・色のマス・金のマスをカットインで出し、押すと次へ進む
      assert.equal(await page.locator(t("board-decide")).innerText(), "閉じる");
      // まとめの札は、押さなくても1.7秒で先へ進む。確かめている途中で進まないよう、押すまで待たせる
      await page.evaluate(async () => { (await import("./js/daily/growth-fx.js")).FX.bannerMs = 60000; });
      await tap(t("board-decide"));
      const banner = page.locator(t("board-commit-banner"));
      await banner.waitFor();
      assert.equal(await page.evaluate(async () => (await import("./js/core/state.js")).peekSave()?.growth?.nodes?.includes("K07") ?? null), true, "演出の前に保存済み");
      assert.match((await banner.innerText()).replace(/\s+/g, ""), /^LIGHTUP火を6つ灯した/);
      const rows = await banner.locator(".gfx-banner-row").evaluateAll((nodes) => nodes.map((node) => node.querySelector("em").textContent));
      assert(rows.length >= 2 && rows.every((name) => name), `増えた能力を名前と横棒ゲージで: ${JSON.stringify(rows)}`);
      assert.equal(await banner.locator(".gfx-banner-row .gfx-banner-gauge").count(), rows.length, "増えた能力は横棒ゲージで見せる（数字は出さない）");
      await assertFits(page, ".gfx-banner");
      await banner.dispatchEvent("pointerdown");
      // カットインも、押さなくても1枚1.15秒で次へ進む。文は出た瞬間に書き留めた物で確かめ、押して進むことは続けて押して確かめる
      const cutin = page.locator(t("board-cutin"));
      await cutin.waitFor();
      await assertFits(page, ".gfx-cutin");
      await page.evaluate((veil) => { for (let i = 0; i < 3; i++) document.querySelector(veil)?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })); }, t("board-cutin"));
      assert.equal(await cutin.count(), 0, "押すと次へ進み、最後まで押すと閉じる");
      const cards = await page.evaluate(() => window.fxSeen.filter((fx) => fx.kind === "gfx-cutin").map((fx) => fx.text));
      assert.equal(cards.length, 3);
      assert.match(cards[0], /SKILL[\s\S]*空気を読む[\s\S]*1\/3/);
      assert.match(cards[1], /色のマス[\s\S]*紅火で灯した[\s\S]*2\/3/);
      assert.match(cards[2], /金のマス[\s\S]*人懐こい/);
      await board.waitFor({ state: "detached" });
      const result = await page.evaluate(async () => ({ lit: (await window.boardDone).map((n) => n.id), g: __remake.state.growth }));
      assert.equal(result.lit.length, 6, "この盤で灯した6マス（先の1マス＋空気を読むまでの5マス）");
      assert(result.lit.includes(nearId) && result.lit.includes("K07") && result.lit.includes("BG1"));
      assert.deepEqual(result.g.hidane, { any: 11, body: 1, sense: 0, wisdom: 0 });
      await page.locator(".gain-card", { hasText: "空気を読む" }).waitFor();
    }, options);

    // スキルの漫画のコマ（SBD129）は絵の欄いっぱいに敷き、中央で切り抜く。
    // 欄は grid なので、height: 100% だけではコマが元の比の高さのまま上に寄り、スマホ横で顔の上半分しか見えなかった（2026-11-13 オーナー「漫画の位置ズレてました」）
    await check(`${label}-skill-manga-fills-the-art`, async (page) => {
      await setupDaily(page, { chapter: 4 });
      await page.evaluate(async () => {
        __remake.state.flags._board_starter_given = true; __remake.state.flags._board_tutorial_done = true;
        void (await import("./js/core/growth.js")).openGrowthBoard({ place: "kannon" });
      });
      await page.locator(`${t("growth-board")}[data-art]`).waitFor();
      for (const [tab, id] of [["body", "K12"], ["sense", "K15"], ["wisdom", "K02"]]) {
        await page.locator(t(`board-tab-${tab}`)).click();
        await page.locator(t(`board-node-${id}`)).click({ force: true });
        const art = page.locator(".gb-art.has-skill-art");
        await art.waitFor();
        await page.waitForFunction(() => document.querySelector(".gb-skill-art")?.complete && document.querySelector(".gb-skill-art").naturalWidth > 0);
        const box = await art.evaluate((node) => {
          const outer = node.getBoundingClientRect(), img = node.querySelector(".gb-skill-art").getBoundingClientRect(), cs = getComputedStyle(node);
          const inner = { top: outer.top + parseFloat(cs.borderTopWidth), bottom: outer.bottom - parseFloat(cs.borderBottomWidth),
            left: outer.left + parseFloat(cs.borderLeftWidth), right: outer.right - parseFloat(cs.borderRightWidth) };
          const style = getComputedStyle(node.querySelector(".gb-skill-art"));
          return { gaps: [img.top - inner.top, inner.bottom - img.bottom, img.left - inner.left, inner.right - img.right].map((v) => Math.round(v * 10) / 10),
            fit: style.objectFit, position: style.objectPosition };
        });
        assert(box.gaps.every((gap) => Math.abs(gap) <= 1), `${id}: コマは絵の欄の内側いっぱい（上下左右のずれ 1px 以内） ${JSON.stringify(box)}`);
        assert.equal(box.fit, "cover", `${id}: コマは欄に合わせて切り抜く`);
        assert.equal(box.position, "50% 50%", `${id}: 切り抜きは中央（顔と動きは原画の高さの 25〜75% に描いてある）`);
      }
    }, options);
  }

  // 人のマスの仕組みが見て分かる（SBD139・SBD140・SBD163）: 右のパネルに「出会う → ♥5（ライバルは1対1で勝つ）→ 灯す」の進み具合、盤の札の下に今の状態の印。
  // 灯したらその場で身につくので ✓（相談の印は無い）
  for (const [label, options] of [
    ["pc", { viewport: { width: 1331, height: 760 } }],
    ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) {
    await check(`${label}-lesson-flow-and-tags`, async (page) => {
      await setupDaily(page, { chapter: 2 });
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js"), stats = await import("./js/core/stats.js"), gr = g.ensureGrowth(), s = __remake.state;
        s.flags._board_starter_given = true; s.flags._board_tutorial_done = true;
        s.met = { ...(s.met || {}), adam: true };
        s.affinity = { ...(s.affinity || {}), adam: 60 };
        window.adamHeart = stats.affinityLevel("adam");
        gr.hidane.any = 6;
        gr.nodes.push("M-S1", "M-W4");
        s.flags._ch5_cleared = true;
        window.boardDone = g.openGrowthBoard({ place: "kannon" });
      });
      await page.locator(`${t("growth-board")}[data-art]`).waitFor();
      const flow = page.locator(t("board-lesson-flow"));
      const steps = () => flow.locator("li").evaluateAll((rows) => rows.map((row) => [row.querySelector(".gb-lf-label").textContent, row.className.match(/done|now|todo/)[0], row.querySelector(".gb-lf-detail")?.textContent || ""]));
      const pick = (id) => page.locator(t(`board-node-${id}`)).evaluate((node) => node.click());
      await page.locator(t("board-tab-sense")).click();
      // 灯した人のマス: ✓ が付き、印は無い。ながれは全部済み（スミさんは♥の手順が無い）
      const lit = page.locator(t("board-node-M-S1"));
      assert.equal(await lit.locator(".gb-node-state").innerText(), "✓");
      assert.equal(await lit.locator(".gb-lesson-tag").count(), 0, "相談の印は無い");
      await pick("M-S1");
      assert.deepEqual(await steps(), [["出会う", "done", ""], ["灯す", "done", ""]], "スミさんの人のマスは♥の手順が無い");
      assert.equal(await flow.getAttribute("data-now"), "done");
      assert.match(await page.locator(".gb-p-state").innerText(), /灯して身についた/);
      await assertFits(page, t("board-lesson-flow"));
      // ライバルの人のマス: 道がまだ届いていないので札の印は無い（「勝負」の印は道が届いてから。phase-looks で見る）。
      // ながれは勝負の手順が今で、勝つと開くことが見える（2026-12-13 の改修で♥から1対1の勝利へ）
      const sealed = page.locator(t("board-node-M-S2"));
      assert.equal(await sealed.locator(".gb-lesson-tag").count(), 0, "道が届いていないライバルのマスに印は無い");
      await pick("M-S2");
      assert.deepEqual((await steps()).map((row) => row.slice(0, 2)), [["出会う", "done"], ["1対1で勝つ", "now"], ["灯す", "todo"]]);
      assert.equal((await steps())[1][2], "バトルで勝つと開く");
      assert.match(await page.locator(".gb-p-state").innerText(), /^つぎ：アダムと1対1のバトルで勝つ$/);
      await assertFits(page, t("board-lesson-flow"));
      // 「？」は人のマスのページから開く
      await page.locator(t("board-help")).click();
      await page.locator(`${t("board-help-pages")} .gh-page[data-page="lesson"]`).waitFor();
      await assertFits(page, t("board-help-pages"));
      await page.locator(t("board-help-close")).click();
      // まだ出会っていない人のマス: 「?」の印のまま、ながれは「出会う」が今
      await pick("M-S4");
      assert.equal(await flow.getAttribute("data-now"), "meet");
      assert.equal(await page.locator(t("board-node-M-S4")).locator(".gb-lesson-tag").count(), 0);
      assert.match(await page.locator(".gb-p-state").innerText(), /物語が進んで出会うと/);
      await page.locator(t("board-tab-wisdom")).click();
      const learned = page.locator(t("board-node-M-W4"));
      assert.equal(await learned.locator(".gb-node-state").innerText(), "✓");
      await pick("M-W4");
      assert.equal(await flow.getAttribute("data-now"), "done");
      // 道が届いていない人のマス（♥は要らない）: 「灯す」が今で、このマスの火種が出る
      await pick("M-W9");
      const far = await steps();
      assert.equal(await flow.getAttribute("data-now"), "light");
      const left = far.find((row) => row[0] === "灯す")[2];
      assert.match(left, /^火種\d+$/);
      assert.equal(await page.locator(".gb-p-state").innerText(), "つぎ：盤の道をここまでつなぐ");
    }, options);

    // 授業の札は段階で見た目が変わる（SBD155「授業マスもそこまで開けたら見た目を変えたい。あとは好感度だけって状態とかでも見た目が変わるといい」）:
    // 道は届いた・あとは勝負だけ（ライバル）＝紫に脈打つ光と「勝負」／♥は足りた・あとは道だけ＝金の点線の輪と「あとは道」／
    // ♥を問わない人のマスで道がまだ＝細い輪だけ／今灯せる＝「今」／灯した＝身についた（✓。SBD163 で相談は無くした）
    await check(`${label}-lesson-phase-looks`, async (page) => {
      await setupDaily(page, { chapter: 2 });
      await page.evaluate(async () => {
        const g = await import("./js/core/growth.js"), b = await import("./js/core/growth-board.js"), stats = await import("./js/core/stats.js"), gr = g.ensureGrowth(), s = __remake.state;
        s.flags._board_starter_given = true; s.flags._board_tutorial_done = true;
        s.met = { ...(s.met || {}), adam: true, tsumugi: true, naru: true };
        s.affinity = { ...(s.affinity || {}), adam: 60, tsumugi: 999, naru: 0 };
        gr.hidane.any = 6;
        const lit = new Set();
        const reach = (id) => { for (const n of b.pathTo(id, lit).path) lit.add(n); };
        reach("K06");                                                  // アダムの授業（M-S2）の手前のスキルまで道をつなぐ
        s.flags._ch5_cleared = true;
        for (const n of b.pathTo("M-W9", lit).path.slice(0, -1)) lit.add(n);
        gr.nodes.push(...lit, "M-W4");
        window.boardDone = g.openGrowthBoard({ place: "kannon" });
      });
      await page.locator(`${t("growth-board")}[data-art]`).waitFor();
      const look = (id) => page.locator(t(`board-node-${id}`)).evaluate((node) => {
        const halo = getComputedStyle(node, "::before"), face = node.querySelector(".gb-face");
        return { phase: [...node.classList].filter((name) => name.startsWith("lp-")).join(" "), status: node.dataset.status,
          tag: node.querySelector(".gb-lesson-tag")?.textContent || "", tagClass: node.querySelector(".gb-lesson-tag")?.className || "",
          halo: halo.content !== "none" && halo.display !== "none", anim: halo.animationName, face: face ? Number(getComputedStyle(face).opacity) : null };
      });
      await page.locator(t("board-tab-sense")).click();
      // 道は届いた・あとは勝負だけ（ライバルは♥でなく1対1の勝利で開く。2026-12-13 の改修）
      const only = await look("M-S2");
      assert.equal(only.status, "sealed");
      assert.equal(only.phase, "lp-battle", JSON.stringify(only));
      assert.equal(only.tag, "勝負");
      assert.match(only.tagClass, /\bt-battle\b/);
      assert(only.halo && only.anim === "gb-lp-heartbeat", `紫の光が脈打つ: ${JSON.stringify(only)}`);
      assert.equal(only.face, 1, "道が届いた授業の顔は沈めない");
      await page.locator(t("board-node-M-S2")).evaluate((node) => node.click());
      assert.match(await page.locator(".gb-p-state").innerText(), /^つぎ：アダムと1対1のバトルで勝つ。盤の道はもう届いている$/);
      await assertFits(page, t("board-lesson-flow"));
      // ♥は足りた・あとは道だけ
      const road = await look("M-S3");
      assert.equal(road.status, "far");
      assert.equal(road.phase, "lp-road", JSON.stringify(road));
      assert.equal(road.tag, "あとは道");
      assert(road.halo && road.anim === "gb-lp-turn", `金の点線の輪が回る: ${JSON.stringify(road)}`);
      // ♥を問わない授業で、道がまだ: 細い輪だけ（印は無い）
      const open = await look("M-S1");
      assert.deepEqual([open.phase, open.tag, open.halo, open.anim], ["lp-open", "", true, "none"], JSON.stringify(open));
      // 今灯せる・灯した（身についた）
      await page.locator(t("board-tab-wisdom")).click();
      const ready = await look("M-W9"), done = await look("M-W4");
      assert.deepEqual([ready.status, ready.phase, ready.tag], ["available", "lp-ready", "今"], JSON.stringify(ready));
      assert.deepEqual([done.status, done.phase, done.tag], ["unlocked", "lp-done", ""], JSON.stringify(done));
      // まだ遠い（♥も道もまだ）は、印なし（♥の進み具合は盤の札に出さない。2026-12-13 の改修）で、顔を沈める
      const far = await look("M-W3");
      assert.deepEqual([far.status, far.phase, far.tag, far.halo], ["sealed", "lp-far", "", false], JSON.stringify(far));
      assert(far.face < 1, "まだ遠い授業の顔は沈める");
    }, options);
  }

  // 地図の「相談」の印は無くした（SBD163。人のマスは灯したその場で身につくので、会いに行く先が無い）
  await check("map-has-no-lesson-badge", async (page) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { phase: "daily", chapter: 1, day: 6, slot: 1, stamina: 90, money: 30000 });
      core.config.bgmVolume = 0; core.config.seVolume = 0; core.config.voiceBlip = false;
      const g = await import("./js/core/growth.js"), gr = g.ensureGrowth();
      s.flags._board_starter_given = true; s.flags._board_tutorial_done = true; s.flags._kannon_growth_intro_done = true;
      s.met = { ...(s.met || {}), adam: true, naru: true };
      s.affinity = { ...(s.affinity || {}), adam: 999 };
      gr.nodes.push("M-S2", "M-S1");
      window.pick = (await import("./js/daily/map.js")).chooseSpot({});
    });
    await page.locator(t("pin-adam")).waitFor();
    assert.equal(await page.locator(".lesson-badge").count(), 0, "どの店にも相談の印を出さない");
    assert.equal(await page.evaluate(async () => (await import("./js/core/growth.js")).lessonLearned("M-S2")), true, "灯した人のマスは身についている");
    assert.deepEqual(await page.evaluate(async () => (await import("./js/daily/map.js")).spotLessons({ kind: "rival", charId: "adam" })), []);
  }, { viewport: { width: 1331, height: 760 } });

  // 動きを減らす設定: 光もカットインも出さず、待たずに閉じる。灯した結果は同じ
  await check("reduced-motion-skips-effects", async (page) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setupDaily(page, { chapter: 2 });
    await page.evaluate(async () => {
      const g = await import("./js/core/growth.js"), gr = g.ensureGrowth();
      __remake.state.flags._board_starter_given = true; __remake.state.flags._board_tutorial_done = true;
      Object.assign(gr, { hidane: { any: 20, body: 2, sense: 0, wisdom: 0 }, earned: 22 });
      window.cutins = 0;
      new MutationObserver(() => { if (document.querySelector('[data-test="board-cutin"], [data-test="board-commit-banner"], .gfx-ring, .gfx-fly, .gfx-fly-tail, .gfx-spark, .gfx-flash, .gfx-flame, .gfx-pop, .gfx-edge')) window.cutins++; }).observe(document.body, { childList: true, subtree: true });
      window.boardDone = g.openGrowthBoard({ place: "kannon" });
    });
    await page.locator(`${t("growth-board")}[data-art]`).waitFor();
    assert.equal(await page.locator(".gb-embers").evaluate((node) => getComputedStyle(node).display), "none");
    for (const id of ["B3", "B6", "B9", "BG1", "K07"]) { await page.locator(t(`board-node-${id}`)).click(); await page.locator(t(`board-node-${id}`)).click(); }
    const started = Date.now();
    await page.locator(t("board-decide")).click();
    await page.locator(t("growth-board")).waitFor({ state: "detached" });
    assert(Date.now() - started < 1500, "演出の待ちを作らない");
    assert.equal(await page.evaluate(() => window.cutins), 0, "光・数字・まとめの札・カットインを出さない");
    assert.equal(await page.evaluate(async () => (await window.boardDone).length), 5);
  }, { viewport: { width: 1331, height: 760 } });
}, { entry: `${baseURL}?growth=1`, acknowledgeGrowth: false });
