// 家の一服を実DOMで操作し、葉・体力・能力端数と保存復帰を検証する。
// 起動: python3 remake/tools/serve_preview.py --port 8123 --test-no-cloud-save
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { suite, baseURL, storageSnapshot } from "./support.mjs";

const out = process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser";
fs.mkdirSync(out, { recursive: true });
const t = id => `[data-test="${id}"]`;
const pc = { viewport: { width: 390, height: 844 } };
const touch = { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true };
const devices = [["pc", pc], ["touch", touch]];
const menuBody = '.vt-sheet-pane[data-kind="menu"] .rs-body';
const entry = new URL(baseURL);
entry.searchParams.set("look", "vertical");
entry.searchParams.set("verticalOnly", "1");

async function assertFits(page, selector) {
  const boxes = await page.locator(selector).evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect(), shell = node.closest(".vt-shell").getBoundingClientRect();
    return { text: node.textContent.trim(), visible: box.width > 0 && box.height > 0,
      contained: box.top >= Math.max(0, shell.top) - 1 && box.bottom <= Math.min(innerHeight, shell.bottom) + 1 &&
        box.left >= Math.max(0, shell.left) - 1 && box.right <= Math.min(innerWidth, shell.right) + 1,
      fits: node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1 };
  }));
  assert(boxes.length, selector);
  for (const box of boxes) assert(box.visible && box.contained && box.fits, JSON.stringify(box));
}

async function openRecipes(page) {
  await page.locator(t("vt-chip-tab-items")).click();
  const book = page.locator(t("sheet-menu-group-recipes"));
  assert.equal((await book.textContent()).trim(), "レシピ帳");
  assert.equal(await book.locator(".s-dm-group-count").count(), 0);
  await book.click();
  await page.locator(t("sheet-menu-samples")).waitFor();
}
/** 葉の見出しを開いて、その葉のサンプルを出す。もう開いていればそのまま。 */
async function openLeaf(page, leaf) {
  const head = page.locator(t(`sheet-sample-leaf-${leaf}`));
  if (await head.getAttribute("aria-expanded") !== "true") await head.click();
}

// 横に回した時の案内越しに、タブや閉じるボタンを押しても届かない。
async function guardRecipeBook(page, viewport) {
  const state = async () => ({
    tab: await page.locator(".vt-chip[aria-pressed=true]").first().getAttribute("data-test"),
    closed: await page.evaluate(() => recipeClosed), state: await page.evaluate(() => JSON.stringify(__remake.state)),
    storage: await storageSnapshot(page),
  });
  const before = await state();
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await page.locator('html[data-rotate-guard=true] #rotate-hint .portrait-required').waitFor();
  for (const target of ["vt-chip-tab-items", "vt-a"]) {
    const hit = await page.locator(t(target)).evaluate(node => {
      const box = node.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
      const guard = document.getElementById("rotate-hint"), r = guard.getBoundingClientRect();
      // 横持ちでもゲーム用の body は中央の縦列。この列全体を案内が覆う。
      const game = document.body.getBoundingClientRect();
      return { x, y, covers: r.left <= game.left && r.right >= game.right && r.top <= 0 && r.bottom >= innerHeight,
        visible: box.width > 0 && box.height > 0, blocked: guard.contains(document.elementFromPoint(x, y)) };
    });
    assert(hit.covers && hit.visible && hit.blocked, `${target}: ${JSON.stringify(hit)}`);
    await page.touchscreen.tap(hit.x, hit.y);
  }
  assert.deepEqual(await state(), before);
  await page.setViewportSize(viewport);
  await page.locator("#rotate-hint").waitFor({ state: "hidden" });
  assert.deepEqual(await state(), before);
}

const recipes = JSON.parse(fs.readFileSync(new URL("../../../data/recipes.json", import.meta.url), "utf8")).recipes;
const samples = recipes.filter(recipe => recipe.leaf);
const samplesOf = leaf => samples.filter(recipe => recipe.leaf === leaf);
const flavors = JSON.parse(fs.readFileSync(new URL("../../../data/flavors.json", import.meta.url), "utf8")).flavors;
const flavorById = Object.fromEntries(flavors.map(flavor => [flavor.id, flavor]));
const leafName = id => {
  const flavor = flavorById[id] || flavors.find(f => f.family === id);
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
};
const snapshot = page => page.evaluate(() => {
  const s = __remake.state;
  return structuredClone({ owned: s.owned, equip: s.equip, money: s.money, stats: s.stats,
    statXp: s.statXp, flavorStock: s.flavorStock, stamina: s.stamina, slot: s.slot });
});
async function checkLeaf(page, id, grams, left) {
  const row = page.locator(`.vth-uses li[data-flavor="${id}"]`);
  const flavor = flavorById[id];
  assert.equal(await row.getAttribute("aria-label"), `${flavor.short_name || flavor.name}：${grams}g使用 → 残り${left}g`);
  assert.equal(await row.locator(":scope > span:not(.shop-product-art,.vth-tin)").innerText(), leafName(id));
  assert.equal(await row.locator(":scope > b").innerText(), `${grams}g`);
  assert.equal(await row.locator(":scope > small").innerText(), `残り${left}g`);
}

async function offer(page) {
  await page.evaluate(async () => {
    __remake.vnTest.turbo = false;
    window.homeDone = null;
    void (await import("./js/daily/home-shisha.js")).runHomeShisha().then(value => { homeDone = value; });
  });
  await page.locator(t("vt-home-shisha-mix")).waitFor();
  assert.equal(await page.locator("#modal.show > .home-shisha-dialog:empty").count(), 1);
}

await suite("home-shisha", async check => {
  // 共通のシートが家シーシャの中身を描こうとしてエラーになり、画面の更新ごと止まって何も押せなくなっていた（PFM13）。
  await check("one-broken-frame-does-not-freeze-the-screen", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), ui = await import("./js/core/ui.js");
      Object.assign(core.newGame(), { day: 8, phase: "daily", slot: 2 });
      ui.clearScreen();
      const home = { mode: "setup", name: "卓上台", cost: "葉12g", rain: "" };
      void ui.modal({ title: "家の小窓", verticalSheet: { home }, options: [{ label: "閉じる", value: null, test: "broken-close" }] });
    });
    // 家の専用画面へ切り替わる前に共通のシートが先に見ても、エラーにしない（エラーはこの検査の失敗になる）。
    await page.waitForFunction(() => __verticalLook.scene() === "sheet");
    await page.waitForTimeout(400);
    // ほかの原因で1回エラーが出ても、次の確認で描き直す。中身だけを後から直し、画面の部品は触らない。
    await page.evaluate(async () => {
      window.brokenFrames = 0;
      addEventListener("error", event => { brokenFrames++; event.preventDefault(); });
      const ui = await import("./js/core/ui.js");
      void ui.modal({ title: "中身の無い小窓", verticalSheet: {}, options: [{ label: "閉じる", value: null, test: "broken-close" }] });
    });
    await page.waitForFunction(() => brokenFrames > 1);
    await page.evaluate(() => { document.querySelector("#modal.show > .modal-box").verticalSheet.tree = "もう一度描けた"; });
    await page.getByText("もう一度描けた").waitFor();
    await page.locator(t("sheet-broken-close")).tap();
    await page.waitForFunction(() => !document.querySelector("#modal.show"));
  }, touch);

  await check("arrange-at-home-then-enter-tournament", async page => {
    const hit = id => page.locator(t(id)).tap();
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { day: 8, phase: "daily", slot: 2, stamina: 100, flavorStock: { lemon: 20, double_apple: 20, mint: 20 } });
      s.owned.push("home_rig_set");
      (await import("./js/core/ui.js")).clearScreen();
    });
    await offer(page);
    await hit("vt-home-shisha-recipe");
    await hit("vt-home-recipe-sumi_basic");
    await hit("vt-home-recipe-edit");
    await hit("vt-home-leaf-double_apple"); // 満量なので選択だけ
    await hit("vt-home-minus");
    await hit("vt-home-minus");
    await hit("vt-home-leaf-lemon");
    await hit("vt-home-leaf-lemon");
    await page.evaluate(() => { __remake.vnTest.turbo = true; });
    await hit("vt-home-mix-ok");
    await page.waitForFunction(() => homeDone === true);
    const trial = { double_apple: 6, mint: 4, lemon: 2 };
    const saved = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.load();
      const { ensureGrowth } = await import("./js/core/growth.js");
      ensureGrowth(s).nodes = ["K02"];
      s.flavorStock = {}; // 試作の閲覧には在庫不要
      window.closedMenu = false;
      void (await import("./js/daily/menu.js")).openMenu().then(() => { closedMenu = true; });
      return { trials: s.growth.memory.homeTrials };
    });
    assert.deepEqual(saved.trials, [{ day: 8, mix: trial }]);
    await openRecipes(page);
    assert.match(await page.locator(t("sheet-menu-home-trials")).innerText(), /DAY 8.*ダブルアップル 6g.*ミント 4g.*レモン 2g/s);
    await savePortrait(page, { path: `${out}/home-trial-menu.png` });
    await hit("vt-a");
    await page.waitForFunction(() => closedMenu);
    await page.evaluate(async () => {
      const s = __remake.state;
      Object.assign(s, { day: 14, phase: "tournament", flavorStock: { double_apple: 10, mint: 10 } });
      (await import("./js/core/ui.js")).clearScreen();
      const { newSession, openBench } = await import("./js/craft/session.js");
      const cs = window.trialCraft = newSession("tournament");
      await openBench(cs, { steps: [["mix", "配合"]], entryStep: "mix" }).ready;
      window.mixDone = (await import("./js/craft/steps.js")).stepMix(cs);
    });
    await page.locator(".vtc-mix-recall summary").tap();
    await hit("vt-mix-recall-home-0");
    assert.deepEqual(await page.evaluate(() => trialCraft.mix), { double_apple: 5, mint: 3, lemon: 2 });
    assert.deepEqual(await page.evaluate(() => __remake.state.growth.memory.homeTrials[0].mix), trial);
    await page.locator(".vtc-mix-recall summary").tap();
    await savePortrait(page, { path: `${out}/home-trial-tournament.png` });
    await hit("vt-mix-ok");
    const result = await page.evaluate(async () => {
      await mixDone;
      const { mixInfo } = trialCraft;
      return [mixInfo.regOk, mixInfo.score, mixInfo.recipe, __remake.state.flavorStock];
    });
    assert.deepEqual(result, [true, 90, null, { double_apple: 5, mint: 7 }]);
  }, { ...touch, viewport: pc.viewport });

  // RCP01: 自分で組んだ一杯に名前をつけて、レシピ帳のオリジナルレシピに残す。残すのは任意で、同じ配合を聞き直さない
  await check("name-my-own-mix", async page => {
    const hit = id => page.locator(t(id)).tap();
    const own = () => page.evaluate(() => __remake.state.ownRecipes);
    const night = async leaves => {
      await offer(page); await hit("vt-home-shisha-mix");
      for (const [id, grams] of leaves) for (let i = 0; i < grams; i++) await hit(`vt-home-leaf-${id}`);
      await hit("vt-home-mix-ok");
      // 会話は実際に送る（ターボの検査では名前を聞かない）
      for (let i = 0; i < 80; i++) {
        if (await page.locator(t("sheet-own-recipe-ok")).count() || await page.evaluate(() => homeDone !== null)) break;
        const { width, height } = page.viewportSize(); await page.touchscreen.tap(width / 2, height * .62); await page.waitForTimeout(250);
      }
    };
    const nextDay = () => page.evaluate(() => { const s = __remake.state; s.day++; s.stamina = 100; s.coalStock = { flat_charcoal: 6 }; });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.newGame();
      Object.assign(s, { day: 6, phase: "daily", slot: 2, stamina: 100, flavorStock: { lemon: 40, vanilla: 30, mint: 30 } });
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      s.owned.push("home_rig_set");
      (await import("./js/core/ui.js")).clearScreen();
    });
    const mine = { lemon: 7, vanilla: 5 };
    await night(Object.entries(mine));
    const input = page.locator(`input${t("own-recipe-name")}`);
    assert.equal(await input.getAttribute("placeholder"), "レモンとバニラ");
    assert(parseFloat(await input.evaluate(node => getComputedStyle(node).fontSize)) >= 16, "iPhone does not zoom into the field");
    // 文字の入力中は、メニューや会話のキー操作に取られない
    await input.tap(); await page.keyboard.type("Memo 1 qe"); await page.keyboard.press("Enter");
    assert.equal(await input.inputValue(), "Memo 1 qe");
    await input.fill("<b>宿題</b>の夜");
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      const box = await page.locator(t("sheet-own-recipe-ok")).boundingBox();
      // キーボードが下半分を覆っても、入力欄と決定が見える
      assert(box.y + box.height < viewport.height * .52, `${viewport.width}px: ${JSON.stringify(box)}`);
    }
    await hit("sheet-own-recipe-ok");
    await page.waitForFunction(() => homeDone === true);
    assert.deepEqual(await own(), [{ id: "own_1", name: "<b>宿題</b>の夜", mix: mine, day: 6 }]);
    await page.evaluate(async () => { (await import("./js/core/state.js")).load(); });
    assert.equal((await own()).length, 1, "kept across LOAD");

    // 家のレシピ帳から同じ葉で作り直せる。その夜は名前を聞かない
    await nextDay(); await offer(page); await hit("vt-home-shisha-recipe");
    assert.equal(await page.locator(t("vt-home-recipe-trial-0")).count(), 0, "the named mix is not listed twice");
    await hit("vt-home-recipe-own_1");
    await checkLeaf(page, "lemon", 7, 26); await checkLeaf(page, "vanilla", 5, 20);
    await hit("vt-home-recipe-confirm-back"); await hit("vt-home-shisha-skip");
    await page.waitForFunction(() => homeDone === false);

    // 残さないを選んだ配合は、もう一度作っても聞かない。あとから MENU で名前をつけられる
    const other = [["lemon", 6], ["mint", 6]];
    await night(other); await hit("sheet-own-recipe-cancel"); await page.waitForFunction(() => homeDone === true);
    await nextDay(); await night(other);
    assert.equal(await page.locator(t("sheet-own-recipe-ok")).count(), 0);
    assert.equal((await own()).length, 1);

    await page.evaluate(async () => { void (await import("./js/daily/menu.js")).openMenu({ tab: "items" }); });
    await hit("sheet-menu-group-recipes");
    await hit("sheet-trial-keep-0"); await hit("sheet-own-recipe-ok");
    await page.locator(t("sheet-recipe-own_2")).waitFor();
    assert.equal(await page.locator(t("sheet-menu-home-trials")).count(), 0);
    // オリジナルとサンプルは別の欄。オリジナルは新しい順
    const mineRows = page.locator(`${t("sheet-menu-own-recipes")} .s-dm-recipe-row`);
    assert.deepEqual((await mineRows.allInnerTexts()).map(text => text.split("\n")[0]), ["レモンとミント", "<b>宿題</b>の夜"], "newest first");
    assert.deepEqual(await mineRows.locator('[data-test$="recipe-kind"]').allInnerTexts(), ["オリジナル", "オリジナル"], "RCE07");
    // サンプルは、手に入れた葉の見出しだけが並ぶ（後から手に入れた葉が上）。開くとその葉の5件
    assert.deepEqual(await page.locator(`${t("sheet-menu-samples")} button`).allInnerTexts(), ["ミント", "バニラ", "レモン"]);
    await openLeaf(page, "mint");
    assert.deepEqual(await page.locator(`${t("sheet-menu-samples")} [data-recipe]`).evaluateAll(rows => rows.map(row => row.dataset.recipe)), samplesOf("mint").map(r => r.id));
    await hit("sheet-recipe-own_1");
    assert.match(await page.locator(t("sheet-recipe-detail")).innerText(), /AH レモン 7g ／ AH バニラ 5g[\s\S]*レモン 7：バニラ 5[\s\S]*DAY 6/);
    await hit("sheet-own-recipe-rename");
    await page.locator(`input${t("own-rename-name")}`).fill("冬休み"); await hit("sheet-own-rename-ok");
    await page.locator(t("sheet-recipe-detail")).filter({ hasText: "冬休み" }).waitFor();
    // 外す前に確かめる。やめたら残る
    await hit("sheet-own-recipe-remove"); await page.locator(`[data-test$="own-remove-cancel"]`).tap();
    await page.locator(t("sheet-recipe-detail")).waitFor();
    assert.equal((await own()).length, 2);
    await hit("sheet-own-recipe-remove"); await page.locator(`[data-test$="own-remove-ok"]`).tap();
    await page.locator(t("sheet-recipe-own_2")).waitFor();
    assert.deepEqual((await own()).map(entry => entry.name), ["レモンとミント"]);
  }, touch);

  // 吸っている途中で、続きを組みたくなる夜（RCE06）。レシピは渡されず、今夜の一杯はそのままオリジナルレシピに残せる
  await check("something-comes-to-mind", async page => {
    const hit = id => page.locator(t(id)).tap();
    await page.evaluate(async () => {
      localStorage.setItem("suien_mix_ideas", "on"); // ほかの検査では support.mjs が止めている
      const core = await import("./js/core/state.js"), s = core.newGame(), vn = await import("./js/vn/engine.js");
      Object.assign(s, { day: 6, phase: "daily", slot: 2, stamina: 100, flavorStock: { orange: 20, vanilla: 20 } });
      Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
      s.owned.push("home_rig_set");
      window.said = []; vn.hooks.onLine = (scene, line) => said.push(line.text);
      (await import("./js/core/ui.js")).clearScreen();
    });
    await offer(page); await hit("vt-home-shisha-mix");
    for (const [id, grams] of [["orange", 7], ["vanilla", 5]]) for (let i = 0; i < grams; i++) await hit(`vt-home-leaf-${id}`);
    await hit("vt-home-mix-ok");
    for (let i = 0; i < 80 && !await page.locator(t("sheet-own-recipe-ok")).count(); i++) {
      const { width, height } = page.viewportSize(); await page.touchscreen.tap(width / 2, height * .62); await page.waitForTimeout(250);
    }
    const night = await page.evaluate(() => ({ said, flags: Object.keys(__remake.state.flags).filter(key => key.startsWith("_mix_idea")), day: __remake.state.flags._mix_idea_home_day }));
    assert.equal(night.flags.length, 2, `読んだ印は一つと日だけ: ${night.flags}`);
    assert.deepEqual([night.day, night.flags.some(key => key.startsWith("_mix_idea_read_home_"))], [6, true]);
    assert(night.said.filter(text => text.includes("オレンジ")).length >= 2 && !night.said.some(text => /[{}]/.test(text)), JSON.stringify(night.said));
    assert.match(night.said.at(-1), /今日は寝よう/, "the night still ends the same way");
    await hit("sheet-own-recipe-ok");
    await page.waitForFunction(() => homeDone === true);
    assert.deepEqual(await page.evaluate(() => __remake.state.ownRecipes.map(entry => entry.name)), ["オレンジとバニラ"]);
  }, touch);

  await check("every-leaf-has-the-same-five-samples", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), { DB } = await import("./js/core/data.js");
      core.newGame().flavors = DB.flavors.map(flavor => flavor.id);
      void (await import("./js/daily/menu.js")).openMenu();
    });
    await openRecipes(page);
    const heads = await page.locator('[data-test^="sheet-sample-leaf-"]').evaluateAll(nodes => nodes.map(node => node.dataset.test.slice("sheet-sample-leaf-".length)));
    const leaves = [...new Set(samples.map(recipe => recipe.leaf))];
    assert.deepEqual([...heads].sort(), leaves.sort(), "店に並ぶ葉は、どれもサンプルの見出しがある");
    for (const leaf of heads) {
      await openLeaf(page, leaf);
      const rows = page.locator("[data-recipe]");
      assert.deepEqual(await rows.evaluateAll(list => list.map(row => row.dataset.recipe)), samplesOf(leaf).map(recipe => recipe.id), leaf);
      const texts = await rows.allInnerTexts();
      for (const [i, recipe] of samplesOf(leaf).entries()) {
        const ratio = recipe.flavors.map(id => `${leafName(id)} ${recipe.ratio[id]}`).join("：");
        assert(texts[i].includes(recipe.name) && texts[i].includes(ratio) && texts[i].includes("サンプル"), `${recipe.id}: ${texts[i]}`);
      }
      // 葉ごとに一件、詳細を開く
      const recipe = samplesOf(leaf).at(-1);
      await page.locator(t(`sheet-recipe-${recipe.id}`)).click();
      const detail = await page.locator(t("sheet-recipe-detail")).innerText();
      for (const text of [recipe.name, recipe.impression, `材料：${recipe.flavors.map(leafName).join(" ／ ")}`, "評価は変わらない"]) assert(detail.includes(text), `${recipe.id}: ${text}`);
      assert.doesNotMatch(detail, /黄金比|発見|記帳日|DAY|undefined/, recipe.id);
      await page.locator(t("sheet-recipe-back")).click();
      await page.locator(t(`sheet-sample-leaf-${leaf}`)).click(); // 閉じる
    }
    await page.locator(t("vt-a")).click();
  }, pc);
  // #1906: サンプルレシピを、在庫や保存内容を変えずにレシピ帳で読み返す。
  for (const [label, options] of [...devices, ["portrait", { ...touch, viewport: pc.viewport }]]) {
    await check(`${label}-sample-recipe-details`, async page => {
      const before = await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        s.flavors = ["double_apple", "lime"]; s.flavorStock = {}; // 閲覧には材料の在庫を要求しない。
        core.save(); core.load();
        window.recipeClosed = false;
        void (await import("./js/daily/menu.js")).openMenu().then(() => { recipeClosed = true; });
        return JSON.stringify(core.state);
      });
      const storage = await storageSnapshot(page);
      await page.locator(t("sheet-menu-agenda")).waitFor();
      if (label === "portrait") await guardRecipeBook(page, options.viewport);
      await openRecipes(page);
      // 手に入れた葉の見出しだけが、閉じて並ぶ。後から手に入れた葉が上。件数や未入手の葉は出さない
      const card = page.locator(t("sheet-menu-samples"));
      assert.deepEqual(await card.locator("button").allInnerTexts(), ["ライム", "ダブルアップル"]);
      assert.equal(await page.locator("[data-recipe]").count(), 0);
      assert.match(await page.locator(t("sheet-menu-own-recipes")).innerText(), /名前をつけると ここに載る/);
      assert.doesNotMatch(await card.innerText(), /[0-9]+[／/][0-9]+|[?？]/);
      const search = page.getByRole("searchbox", { name: "レシピ名や葉の名前で検索" });
      const known = [...samplesOf("lime"), ...samplesOf("double_apple")];
      const unknown = samplesOf("peach")[0];
      await search.fill(unknown.name);
      assert.equal(await page.locator('[data-recipe]').count(), 0, "手に入れていない葉のサンプルは、名前で探しても出ない");
      const both = known.filter(recipe => ["lemon", "lime"].every(id => recipe.flavors.includes(id)));
      assert(both.some(recipe => recipe.id === "lime_second_puff"));
      await search.fill("れもん ライム");
      assert.deepEqual((await page.locator('[data-recipe]').evaluateAll(rows => rows.map(row => row.dataset.recipe))).sort(), both.map(recipe => recipe.id).sort());
      await page.locator(t("sheet-recipe-lime_second_puff")).scrollIntoViewIfNeeded();
      if (options.hasTouch) await page.locator(t("sheet-recipe-lime_second_puff")).tap();
      else {
        await page.locator(t("sheet-recipe-lime_second_puff")).focus();
        await page.keyboard.press("Enter");
      }
      const detail = page.locator(t("sheet-recipe-detail"));
      assert.match(await detail.innerText(), /材料：.*ライム.*レモン/);
      assert.match(await page.locator(t("sheet-recipe-ratio")).innerText(), /^割合の目安：ライム 1：レモン 3$/);
      assert.match(await detail.innerText(), /使っても使わなくても 評価は変わらない/);
      assert.doesNotMatch(await detail.innerText(), /黄金比|発見|記帳日|DAY/, "どこで知ったかは持たない（RCE08）");
      const text = detail.locator(".s-recipe-detail-text");
      const scroll = page.locator(menuBody);
      // 詳細全体を手帳の中でスクロール。各段落が横にはみ出さず、読める高さを確保する。
      const textBox = await text.evaluate(node => ({ client: node.closest(".rs-body").clientHeight, scroll: node.scrollHeight }));
      assert(await detail.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      assert(textBox.client >= Math.min(96, textBox.scroll), `詳細本文に読める高さを確保する（${label}: ${textBox.client}px / 内容${textBox.scroll}px）`);
      await assertFits(page, '[data-test="sheet-recipe-back"]');
      const paragraphs = await text.locator(":scope > div").all();
      assert(paragraphs.length >= 4);
      for (const paragraph of paragraphs) {
        await paragraph.scrollIntoViewIfNeeded();
        assert(await paragraph.evaluate(node => {
          const bounds = node.getBoundingClientRect(), frame = node.closest(".rs-body").getBoundingClientRect();
          return bounds.top >= frame.top - 1 && bounds.bottom <= frame.bottom + 1 &&
            bounds.left >= frame.left - 1 && bounds.right <= frame.right + 1 && node.scrollWidth <= node.clientWidth + 1;
        }), "材料・割合の目安・香りの連想・注記をスクロールして最後まで読める");
      }
      await scroll.evaluate(node => { node.scrollTop = 0; });
      await page.locator(t("sheet-recipe-back")).scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="sheet-recipe-back"]');
      await savePortrait(page, { path: `${out}/recipe-details-${label}.png` });
      assert.equal(await page.evaluate(() => recipeClosed), false, "詳細閲覧中もMENUの呼出元を再開しない");
      await page.locator(t("sheet-recipe-back")).click();
      await page.locator(t("sheet-recipe-lime_second_puff")).waitFor();
      assert.equal(await page.locator(t("vt-chip-tab-items")).getAttribute("aria-pressed"), "true");
      assert(await page.locator(t("sheet-recipe-lime_second_puff")).evaluate(node => node === document.activeElement));
      assert.equal(await search.inputValue(), "れもん ライム", "詳細から検索結果に戻る");
      // 検索を消すと、葉ごとの見出しに戻る。開いた葉は、詳細から戻っても開いたまま
      await search.fill("");
      await openLeaf(page, "double_apple");
      await page.locator(t("sheet-recipe-sumi_basic")).click();
      assert.match(await page.locator(t("sheet-recipe-ratio")).innerText(), /^割合の目安：ダブルアップル 2：ミント 1$/);
      await page.locator(t("sheet-recipe-back")).click();
      await page.locator(t("sheet-recipe-sumi_basic")).waitFor();
      assert.equal(await page.locator("[data-recipe]").count(), 5);
      assert.equal(await page.evaluate(() => JSON.stringify(__remake.state)), before);
      assert.deepEqual(await storageSnapshot(page), storage, "閲覧と戻る操作は保存も消費も行わない");
      await page.locator(t("vt-a")).click();
      await page.waitForFunction(() => recipeClosed);
      // 手に入れた葉が無くても帳面は開ける。葉が増えても、詳細先頭と元のスクロール位置へ戻れる。
      await page.evaluate(async () => {
        __remake.state.flavors = [];
        void (await import("./js/daily/menu.js")).openMenu();
      });
      await openRecipes(page);
      assert.equal(await page.locator('[data-test^="sheet-sample-leaf-"]').count(), 0);
      await page.locator(t("sheet-menu-group-recipes")).click();
      await page.evaluate(async () => {
        const { DB } = await import("./js/core/data.js");
        __remake.state.flavors = DB.flavors.map(f => f.id); // 先に手に入れた葉が末尾
      });
      await page.locator(t("vt-chip-tab-agenda")).click();
      await page.locator(t("sheet-menu-agenda")).waitFor();
      await openRecipes(page);
      const lastLeaf = page.locator('[data-test^="sheet-sample-leaf-"]').last();
      await lastLeaf.click();
      const last = page.locator("[data-recipe]").last();
      await last.scrollIntoViewIfNeeded();
      const scrollTop = await scroll.evaluate(node => node.scrollTop);
      assert(scrollTop > 0);
      await last.click();
      await page.locator(t("sheet-recipe-detail")).waitFor();
      assert.equal(await scroll.evaluate(node => node.scrollTop), 0);
      await page.locator(t("sheet-recipe-back")).click();
      await last.waitFor();
      assert.equal(await scroll.evaluate(node => node.scrollTop), scrollTop);
    }, options);
  }

  for (const [label, options] of devices) {
    await check(`${label}-mix-recipe-and-reload`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        Object.assign(s, { phase: "daily", day: 8, slot: 2, stamina: 80 });
        s.stats = { technique: 20, sense: 12, guts: 30, charm: 14, insight: 25 };
        (await import("./js/core/growth.js")).ensureGrowth();
        s.statXp = {}; s.flavorStock = { lemon: 20, mint: 20 };
        s.flags._ev_midcheck = true;
        core.config.bgmVolume = 0; core.config.voiceBlip = false;
        __remake.vnTest.turbo = true;
        const rig = await import("./js/daily/home-rig.js");
        await rig.giveSumiRig();
        window.secondRigGrant = await rig.giveSumiRig();
        const ui = await import("./js/core/ui.js");
        await ui.bannersIdle();
        ui.clearScreen();
        await ui.setBg((await import("./js/core/data.js")).bgUrl("bg_home", "night"), { fast: true });
      });
      assert.equal(await page.evaluate(() => secondRigGrant), false);
      const before = await snapshot(page);
      assert.equal(before.owned.filter(id => id === "home_rig_set").length, 1);
      assert.deepEqual(before.flavorStock, { lemon: 20, mint: 20 }, "The rig gift and repeated receipt must leave all private leaves unchanged");

      await offer(page);
      assert.match(await page.locator(".home-shisha-dialog").getAttribute("aria-label"), /寝る前の家シーシャ/);
      const cost = await page.locator(".vth-cost").getAttribute("aria-label");
      assert.match(cost, /体力を使う/);
      assert.doesNotMatch(cost + await page.locator(".vth").innerText(), /体力\s*[+＋−-]?\d|大きく減る/);
      assert.match(await page.locator(t("vt-home-shisha-mix")).innerText(), /葉を選んで吸う/);
      assert.match(await page.locator(t("vt-home-shisha-craft")).innerText(), /一から作る/);
      await hit("vt-home-shisha-mix");
      await hit("vt-home-leaf-lemon"); await hit("vt-home-mix-cancel"); await hit("vt-home-shisha-skip");
      await page.waitForFunction(() => homeDone === false);
      assert.deepEqual(await snapshot(page), before, "Cancelled mixing must not consume anything");

      await offer(page); await hit("vt-home-shisha-mix");
      for (let n = 0; n < 9; n++) await hit("vt-home-leaf-lemon");
      for (let n = 0; n < 2; n++) await hit("vt-home-leaf-mint");
      assert(await page.locator(t("vt-home-mix-ok")).isDisabled(), "11g is not a complete bowl");
      await hit("vt-home-leaf-mint");
      assert(await page.locator(t("vt-home-mix-ok")).isEnabled());
      assert.equal(await page.locator(".vth-legend .vth-chip-leaf").filter({ hasText: "レモン" }).locator("b").textContent(), "75%");
      assert.equal(await page.locator(".vth-legend .vth-chip-leaf").filter({ hasText: "ミント" }).locator("b").textContent(), "25%");
      await assertFits(page, ".vth-leaf, .vth-step, .vth-action");
      await savePortrait(page, { path: `${out}/home-shisha-${label}-mix.png` });
      // 画面操作は実入力。決定後の短い会話だけをturboで送る。
      await page.evaluate(() => { __remake.vnTest.turbo = true; });
      await hit("vt-home-mix-ok"); await page.waitForFunction(() => homeDone === true);
      const after = await snapshot(page);
      // レベル制では記録に残った旧根性の軽減を重ねず、ロードの前後で同じ24を消費する。
      assert.deepEqual(after, { ...before, flavorStock: { ...before.flavorStock, lemon: 11, mint: 17 }, stamina: 56, statXp: {} });
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"); core.load(); core.save(); core.load();
        window.repeatOffer = (await import("./js/daily/home-shisha.js")).homeShishaOffer();
      });
      assert.deepEqual(await snapshot(page), after, "Reload must preserve the half point and consumption");
      assert.equal(await page.evaluate(() => repeatOffer), null, "Same night cannot be smoked twice after LOAD");

      await page.evaluate(() => {
        __remake.state.day++;
      });
      // 試作はそのまま再現できる。編集をやめたら前の一台も在庫もそのまま。
      await offer(page); await hit("vt-home-shisha-recipe");
      await hit("vt-home-recipe-trial-0");
      await checkLeaf(page, "lemon", 9, 2);
      await checkLeaf(page, "mint", 3, 14);
      await assertFits(page, ".vth-action");
      await savePortrait(page, { path: `${out}/home-trial-${label}.png` });
      await hit("vt-home-recipe-edit");
      await hit("vt-home-minus");
      assert(await page.locator(t("vt-home-mix-ok")).isDisabled());
      await hit("vt-home-leaf-mint");
      assert(await page.locator(t("vt-home-mix-ok")).isEnabled());
      await hit("vt-home-mix-cancel"); await hit("vt-home-shisha-skip");
      await page.waitForFunction(() => homeDone === false);
      assert.deepEqual(await snapshot(page), after);
      assert.deepEqual(await page.evaluate(() => __remake.state.growth.memory.homeTrials),
        [{ day: 8, mix: { lemon: 9, mint: 3 } }]);
      await page.evaluate(() => {
        __remake.state.flavorStock.lime = 10; // 葉を手に入れると、その葉のサンプルから作れる
      });
      await offer(page); await hit("vt-home-shisha-recipe");
      await page.locator(t("vt-home-recipe-lime_second_puff")).waitFor();
      assert.doesNotMatch(await page.locator(".vth").innerText(), /配合/);
      await assertFits(page, ".vth-action");
      await page.evaluate(() => { __remake.vnTest.turbo = true; });
      await hit("vt-home-recipe-lime_second_puff");
      await page.locator(t("vt-home-recipe-confirm-ok")).waitFor();
      await checkLeaf(page, "lemon", 9, 2);
      await checkLeaf(page, "lime", 3, 7);
      await hit("vt-home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === true);
      assert.deepEqual(await snapshot(page), { ...after, flavorStock: { ...after.flavorStock, lemon: 2, lime: 7 }, stamina: 32,
        stats: before.stats, statXp: {} });
    }, options);
  }

  await check("recipe-consumption-confirmation", async page => {
    const hit = id => page.locator(t(id)).click();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.newGame();
      Object.assign(s, { phase: "daily", day: 9, slot: 2, stamina: 63 });
      s.stats.guts = 0; s.owned.push("home_rig_set");
      s.flavorStock = { double_apple: 20, mint: 10, cool_mint: 30 };
      Object.assign(core.config, { bgmVolume: 0, seVolume: 0, voiceBlip: false });
      (await import("./js/core/ui.js")).clearScreen();
      core.save();
    });
    const choose = async () => {
      await offer(page); await hit("vt-home-shisha-recipe"); await hit("vt-home-recipe-sumi_basic");
      await page.locator(t("vt-home-recipe-confirm-ok")).waitFor();
    };
    const before = await snapshot(page), storage = await storageSnapshot(page);
    await choose();
    assert.equal(flavorById.cool_mint.short_name, "AH クールミント");
    await checkLeaf(page, "cool_mint", 4, 26);
    await checkLeaf(page, "double_apple", 8, 12);
    assert.match(await page.locator(".vth-note").innerText(), /体調：好調 → 通常/);
    assert.doesNotMatch(await page.locator(".vth-note").innerText(), /\d/);
    await assertFits(page, ".vth-page p, .vth-uses li, .vth-action");
    await savePortrait(page, { path: `${out}/home-recipe-confirmation.png` });
    assert.deepEqual(await snapshot(page), before); assert.deepEqual(await storageSnapshot(page), storage);
    await page.keyboard.press("Escape"); await hit("vt-home-shisha-skip");
    await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), before); assert.deepEqual(await storageSnapshot(page), storage);

    await choose();
    await page.evaluate(() => { __remake.state.flavorStock.double_apple = 3; });
    const changed = await snapshot(page);
    await hit("vt-home-recipe-confirm-ok");
    await page.locator(t("vt-home-shisha-skip")).waitFor();
    assert.equal(await page.locator(t("vt-home-shisha-recipe")).count(), 0, "在庫不足になったレシピを提示しない");
    await hit("vt-home-shisha-skip"); await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), changed); assert.deepEqual(await storageSnapshot(page), storage);

    // 確認画面で実際のLOAD APIを通し、古い決定ボタンでは別のセーブを消費しない。
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      core.load(); core.saveToSlot("suien_remake_slot1");
    });
    await choose();
    await page.evaluate(async () => { (await import("./js/core/state.js")).loadFromSlot("suien_remake_slot1"); });
    const loaded = await snapshot(page), loadedStorage = await storageSnapshot(page);
    await hit("vt-home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), loaded); assert.deepEqual(await storageSnapshot(page), loadedStorage);

    await choose();
    await page.evaluate(() => { __remake.vnTest.turbo = true; });
    await hit("vt-home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === true);
    assert.deepEqual(await snapshot(page), { ...before, flavorStock: { double_apple: 12, mint: 10, cool_mint: 26 }, stamina: 39 });
  }, touch);

  // #1081 D04-D06: HUDの現在色・回復後・誘い中LOAD・単品の文言。
  for (const [label, options] of devices) {
    await check(`${label}-health-and-offer-load`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async () => {
        window.H = { core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
          hud: await import("./js/daily/hud.js"), home: await import("./js/daily/home-shisha.js") };
        const s = H.core.newGame(); Object.assign(s, {phase:"daily",day:8,slot:2,stamina:80});
        s.stats.guts = 0; s.flags._sumi_double_apple_received = true; s.flavorStock = {mint:30};
        H.hud.initHud({}); H.hud.showHud(); __remake.vnTest.turbo = false;
        s.flags._vertical_map_tutorial_done = true;
        void (await import("./js/daily/map.js")).chooseSpot();
      });
      await page.locator(".vt-bar.st").waitFor();
      assert.equal(await page.evaluate(() => H.home.homeShishaOffer()), null, "台なし");
      await page.evaluate(() => H.core.state.owned.push("home_rig_set"));
      for (const [before, after, health] of [[25,25,"red"],[50,50,"yellow"],[51,51,"green"],[80,45,"yellow"],[10,40,"yellow"],[40,70,"green"]]) {
        const result = await page.evaluate(({before,after}) => {
          H.core.state.stamina=before; H.stats.addStamina(after-before); H.hud.updateHud();
          return !!H.home.homeShishaOffer();
        }, {before,after});
        await page.locator(`.vt-bar.st[data-health="${health}"]`).waitFor();
        assert.equal(result, health === "green");
        if (health === "green") { await offer(page); await hit("vt-home-shisha-skip"); await page.waitForFunction(()=>homeDone===false); }
        else assert.equal(await page.evaluate(()=>H.home.runHomeShisha()),false);
      }
      // 実保存APIで黄色の別セーブをLOADし、緑の旧誘いを押しても消費しない。
      await page.evaluate(()=>{H.core.state.stamina=50;H.core.saveToSlot("suien_remake_slot1");H.core.state.stamina=80;});
      await offer(page);
      const loaded = await page.evaluate(()=>{H.core.loadFromSlot("suien_remake_slot1");return structuredClone(H.core.state);});
      await hit("vt-home-shisha-mix"); await page.waitForFunction(()=>homeDone===false);
      assert.deepEqual(await page.evaluate(()=>structuredClone(H.core.state)),loaded);
      assert.equal(await page.evaluate(()=>H.home.runHomeShisha()),false);
      await page.locator(t("vt-home-shisha-mix")).waitFor({ state: "detached" });
      assert.equal(loaded.owned.filter(id=>id==="home_rig_set").length,1);
      // 単品の葉の選択欄・感想に「配合」と表示しない（左上の工程名は共通の「配合」）。
      await page.evaluate(()=>{H.core.state.stamina=80;window.homeLines=[];
        __remake.vnTest.turbo=true;});
      await offer(page); await hit("vt-home-shisha-mix");
      await page.locator(t("vt-home-shelf")).waitFor();
      assert.doesNotMatch(await page.locator(".vth-panel").innerText(), /配合/);
      for(let i=0;i<12;i++) await hit("vt-home-leaf-mint");
      await page.evaluate(async()=>{const vn=await import("./js/vn/engine.js");vn.hooks.onLine=(_id,line)=>homeLines.push(line.text);__remake.vnTest.turbo=true;});
      await hit("vt-home-mix-ok"); await page.waitForFunction(()=>homeDone===true);
      assert.doesNotMatch((await page.evaluate(()=>homeLines)).join(" "),/配合/);
      assert.match((await page.evaluate(()=>homeLines)).join(" "),/この味の感触/);
    }, options);
  }

  // 実ページの再読み込み→CONTINUEを通し、一服の前・会話中・会話後を検査する。
  // 卓上台と大会台の両方で整数Pへの繰越しを含め、保存済み消費と報酬を照合する。
  for (const [label, rig, growth, options] of [
    ["pc", "home_rig_set", .5, pc],
    ["touch", "home_rig_pro", .75, touch],
  ]) for (const timing of ["before", "during", "after"]) {
    await check(`${label}-${timing}-dialogue-reload`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async rig => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        Object.assign(s, { phase: "daily", day: 8, slot: 2, stamina: 80 });
        s.stats = { technique: 20, sense: 12, guts: 30, charm: 14, insight: 25 };
        s.statXp = { sense: .75 }; s.flavorStock = { lemon: 20, lime: 20 };
        s.owned.push("home_rig_set", ...(rig === "home_rig_pro" ? [rig] : []));
        Object.assign(s.flags, { _ev_salaryman: true, _ev_first_practice: true, _ev_day5: true,
          _ev_midcheck: true, _sumi_double_apple_received: true, _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
          _hiyori_meeting_done: true, _hiyori_message_delivered: true, _lime_tut: true,
          _lime_opened: true, _morning_8: true, _home_tonight: true });
        Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
        core.saveConfig(); core.save();
      }, rig);
      const before = await snapshot(page);
      await offer(page); await hit("vt-home-shisha-recipe");
      await page.locator(t("vt-home-recipe-lime_second_puff")).waitFor();
      await hit("vt-home-recipe-lime_second_puff");
      await page.locator(t("vt-home-recipe-confirm-ok")).waitFor();
      if (timing !== "before") {
        if (timing === "after") await page.evaluate(() => { __remake.vnTest.turbo = true; });
        await hit("vt-home-recipe-confirm-ok");
        if (timing === "during") {
          await page.locator(".vt-shell[data-scene=vn] .vt-telop").waitFor();
          assert.equal(await page.evaluate(() => homeDone), null, "Reload while the home dialogue is still unfinished");
        } else await page.waitForFunction(() => homeDone === true);
      }
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      const expected = timing === "before" ? before : { ...before, stamina: 57,
        flavorStock: { lemon: 11, lime: 17 }, stats: before.stats, statXp: before.statXp };
      const savedResources = Object.fromEntries(Object.keys(before).map(key => [key, saved[key]]));
      const continueSave = async () => {
        await page.reload();
        await page.locator('.vt-tt-ready [data-test="vt-title-continue"]:enabled').waitFor({ timeout: 30000 });
        await page.locator("#boot").waitFor({ state: "detached" });
        await page.evaluate(() => { __remake.vnTest.turbo = true; });
        await hit("vt-title-continue");
        await page.waitForFunction(() => __remake.state?.day === 9 && __remake.state.slot === 0
          && document.querySelector(".vt-shell[data-scene=map] .vt-pin"), null, { timeout: 30000 });
      };
      await continueSave();
      // 一日の終わりを再開した最初のCONTINUEだけ、通常の就寝回復14を受ける。
      // 旧セーブで借りた台と自前の台を両方持っていた場合、読込時に借りた台だけを返す。
      const resumed = { ...expected, slot: 0, stamina: expected.stamina + 14,
        owned: rig === "home_rig_pro" ? expected.owned.filter(id => id !== "home_rig_set") : expected.owned };
      assert.equal(await page.evaluate(() => !!__remake.state.flags._sumi_rig_returned), rig === "home_rig_pro");
      assert.deepEqual(await snapshot(page), resumed, `${timing}: CONTINUE must preserve consumption and its full growth`);
      assert.deepEqual(savedResources, expected, `${timing}: consumption, completion and growth must share a save`);
      assert.equal(saved.flags._home_shisha_day, timing === "before" ? undefined : "1:8");
      assert.equal(await page.evaluate(() => __remake.state.flags._home_shisha_day), saved.flags._home_shisha_day);
      const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      await continueSave();
      assert.deepEqual(await snapshot(page), resumed, "A second CONTINUE must not grant growth or consume leaves again");
      assert.equal(await page.evaluate(() => __remake.state.flags._home_shisha_day), persisted.flags._home_shisha_day);
    }, options);
  }
}, { isMobile: false, hasTouch: false, entry: entry.href, readySelector: t("vt-title-new") });
