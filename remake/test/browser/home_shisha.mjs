// 家の一服を実DOMで操作し、葉・熟練度・炭・体力・能力端数と保存復帰を検証する。
// 起動: python3 remake/tools/serve_preview.py --port 8123 --test-source-stage
// 原本の舞台を操作する回帰。通常プレビューの縦画面では、写しが原本のタブを覆う。
import assert from "node:assert/strict";
import fs from "node:fs";
import { suite, assertFits, storageSnapshot } from "./support.mjs";
import { rotateThroughGuard } from "./rotate_guard.mjs";

const out = process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser";
fs.mkdirSync(out, { recursive: true });
const t = id => `[data-test="${id}"]`;
const recipes = JSON.parse(fs.readFileSync(new URL("../../../data/recipes.json", import.meta.url), "utf8")).recipes;
const flavors = JSON.parse(fs.readFileSync(new URL("../../../data/flavors.json", import.meta.url), "utf8")).flavors;
const flavorById = Object.fromEntries(flavors.map(flavor => [flavor.id, flavor]));
const leafName = id => {
  const flavor = flavorById[id] || flavors.find(f => f.family === id);
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
};
const snapshot = page => page.evaluate(() => {
  const s = __remake.state;
  return structuredClone({ owned: s.owned, equip: s.equip, money: s.money, stats: s.stats,
    statXp: s.statXp, flavorStock: s.flavorStock, flavorMastery: s.flavorMastery,
    coalStock: s.coalStock, stamina: s.stamina, slot: s.slot });
});
async function offer(page) {
  await page.evaluate(async () => {
    __remake.vnTest.turbo = false;
    window.homeDone = null;
    void (await import("./js/daily/home-shisha.js")).runHomeShisha().then(value => { homeDone = value; });
  });
  await page.locator(t("home-shisha-mix")).waitFor();
  assert.equal(await page.locator(t("home-shisha-craft")).count(), 0, "作りパートへの入口はない");
  assert.doesNotMatch(await page.locator(".home-shisha-dialog").innerText(), /作りパート|適温|炭|体力/);
}

await suite("home-shisha", async check => {
  await check("all-discovered-recipe-details", async page => {
    assert.equal(recipes.length, 39, "21 existing recipes and 18 scene recipes");
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { DB } = await import("./js/core/data.js");
      const state = core.newGame();
      state.recipes = Object.fromEntries(DB.recipes.map(recipe => [recipe.id, { day: 8 }]));
      void (await import("./js/daily/status.js")).openStatus();
    });
    await page.locator('[data-tab="items"]').click();
    assert.equal(await page.locator('[data-recipe]').count(), recipes.length);
    for (const recipe of recipes) {
      await page.locator(t(`recipe-${recipe.id}`)).click();
      const detail = await page.locator(t("recipe-detail")).innerText();
      assert(detail.includes(recipe.name), `${recipe.id}: name`);
      assert(detail.includes(`材料：${recipe.flavors.map(leafName).join(" ／ ")}`), `${recipe.id}: ingredients`);
      // どのレシピにも割合の目安がある（HSN05・HSN08）。黄金比はオーナー確定分だけで、無いレシピには行を出さない（HSN07）
      const table = weights => recipe.flavors.map(id => `${leafName(id)} ${weights[id]}`).join("：");
      assert(detail.includes(`割合の目安：${table(recipe.ratio)}`), `${recipe.id}: ratio`);
      if (recipe.golden) assert(detail.includes(`黄金比：${table(recipe.golden)}（割合）`), `${recipe.id}: golden ratio`);
      else assert(!detail.includes("黄金比"), `${recipe.id}: no golden line`);
      assert(detail.includes("発見日：DAY 8"), `${recipe.id}: discovery day`);
      await page.locator(t("recipe-back")).click();
    }
    await page.locator(t("status-close")).click();
  });
  // #1906: 家で発見した配合を、在庫や保存内容を変えずにレシピ帳で読み返す。
  // portrait は縦持ちから始める（#2789・#2794: スマホの縦持ちは回転ガードで止める）。ガードがレシピ帳の操作を
  // 止め、保存も変えないことを確かめてから、横（844×390）へ戻して同じ帳面を読み返す。
  for (const [label, options] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
    ["portrait", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    await check(`${label}-discovered-recipe-details`, async page => {
      const before = await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        s.recipes = { lime_second_puff: { day: 3, home: true }, sumi_basic: true, secret_probe: { day: 1 } };
        s.flavorStock = {}; // 閲覧には材料の在庫を要求しない。
        core.save(); core.load();
        window.recipeClosed = false;
        void (await import("./js/daily/status.js")).openStatus().then(() => { recipeClosed = true; });
        return JSON.stringify(core.state);
      });
      const storage = await storageSnapshot(page);
      if (label === "portrait") await rotateThroughGuard(page, { portrait: options.viewport, landscape: { width: 844, height: 390 },
        label: "portrait/recipe-book", targets: [page.locator('[data-tab="items"]'), page.locator(t("status-close"))],
        state: async () => ({ tab: await page.locator(".st-tabs .on").getAttribute("data-tab"), closed: await page.evaluate(() => recipeClosed),
          state: await page.evaluate(() => JSON.stringify(__remake.state)), storage: await storageSnapshot(page) }) });
      await page.locator('[data-tab="items"]').click();
      assert.equal(await page.locator('[data-recipe]').count(), 2);
      assert.equal(await page.locator(t("recipe-peach_sorbet")).count(), 0, "未発見は名前も操作も出さない");
      assert.equal(await page.locator(t("recipe-secret_probe")).count(), 0, "未知・裏レシピの保存IDを露出しない");
      await page.locator(t("recipe-lime_second_puff")).scrollIntoViewIfNeeded();
      if (options.hasTouch) await page.locator(t("recipe-lime_second_puff")).tap();
      else {
        await page.locator(t("recipe-lime_second_puff")).focus();
        await page.keyboard.press("Enter");
      }
      const detail = page.locator(t("recipe-detail"));
      assert.match(await detail.innerText(), /材料：.*レモン.*ライム/);
      // 家で見つけた一台（HSN05）: 割合の目安を書く。黄金比の無いレシピに「黄金比」の行は出さない（HSN07）
      assert.match(await page.locator(t("recipe-ratio")).innerText(), /^割合の目安：レモン 3：ライム 1$/);
      assert.doesNotMatch(await detail.innerText(), /黄金比/);
      assert.match(await detail.innerText(), /発見日：DAY 3/);
      assert.match(await detail.innerText(), /発見時のグラム数は記録していない/);
      // まだスティーブから話を聞いていないので「スティーブ直伝」のメモは出さず、家で見つけたことだけ書く（交流の時系列）
      assert.match(await detail.innerText(), /寝る前の家シーシャで、組み合わせを試していて見つけた一台。/);
      assert.doesNotMatch(await detail.innerText(), /スティーブ/);
      assert.doesNotMatch(await detail.innerText(), /白桃ソルベ|secret_probe/);
      await assertFits(page, '[data-test="recipe-detail"]');
      const text = detail.locator('.recipe-detail-text');
      // 詳細本文に読める高さ（#1906）。DS風は廃止したので、どの横画面でも同じ基準で測る。
      const textBox = await text.evaluate(node => ({ client: node.clientHeight, scroll: node.scrollHeight }));
      assert(textBox.client >= Math.min(96, textBox.scroll), `詳細本文に読める高さを確保する（${label}: ${textBox.client}px / 内容${textBox.scroll}px）`);
      await assertFits(page, '[data-test="recipe-back"]');
      for (const paragraph of await text.locator('p').all()) {
        await paragraph.scrollIntoViewIfNeeded();
        assert(await paragraph.evaluate(node => {
          const bounds = node.getBoundingClientRect(), frame = node.parentElement.getBoundingClientRect();
          return bounds.top >= frame.top - 1 && bounds.bottom <= frame.bottom + 1;
        }), "材料・割合の目安・発見日・メモをスクロールして最後まで読める");
      }
      await text.evaluate(node => { node.scrollTop = 0; });
      await page.locator(t("recipe-back")).scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="recipe-back"]');
      await page.screenshot({ path: `${out}/recipe-details-${label}.png` });
      assert.equal(await page.evaluate(() => recipeClosed), false, "詳細閲覧中もSTATUSの呼出元を再開しない");
      await page.locator(t("recipe-back")).click();
      assert.equal(await page.locator('[data-tab="items"].on').count(), 1);
      assert(await page.locator(t("recipe-lime_second_puff")).evaluate(node => node === document.activeElement));
      await page.locator(t("recipe-sumi_basic")).click();
      assert.match(await page.locator(t("recipe-ratio")).innerText(), /^割合の目安：ダブルアップル 2：ミント 1$/);
      assert.doesNotMatch(await detail.innerText(), /黄金比/);
      assert.match(await detail.innerText(), /最初の稽古でスミさんが見せた型/, "店で載せた旧セーブの記録はメモをそのまま出す");
      assert.match(await detail.innerText(), /発見日：記録なし/);
      assert.equal(await page.evaluate(() => JSON.stringify(__remake.state)), before);
      assert.deepEqual(await storageSnapshot(page), storage, "閲覧と戻る操作は保存も消費も行わない");
      await page.locator(t("status-close")).click();
      await page.waitForFunction(() => recipeClosed);
      // 旧セーブの未知IDだけでは、空の帳面に名前を作らない。
      await page.evaluate(async () => {
        __remake.state.recipes = { secret_probe: { day: 1 } };
        void (await import("./js/daily/status.js")).openStatus();
      });
      await page.locator('[data-tab="items"]').click();
      assert.equal(await page.locator('[data-recipe]').count(), 0);
      assert.doesNotMatch(await page.locator('.st-items').innerText(), /レシピ帳|まだ白紙/);
      // 持ち物・発見数が増えても、詳細先頭と元のスクロール位置へ戻れる。
      const lastId = await page.evaluate(async () => {
        const { DB } = await import("./js/core/data.js");
        __remake.state.flavorStock = Object.fromEntries(DB.flavors.map(f => [f.id, 50]));
        __remake.state.recipes = Object.fromEntries(DB.recipes.map(r => [r.id, { day: 8 }]));
        return DB.recipes.at(-1).id;
      });
      await page.locator('[data-tab="items"]').click();
      const last = page.locator(t(`recipe-${lastId}`));
      await last.scrollIntoViewIfNeeded();
      const scrollTop = await page.locator('.status-modal .modal-body').evaluate(node => node.scrollTop);
      assert(scrollTop > 0);
      await last.click();
      assert.equal(await page.locator('.status-modal .modal-body').evaluate(node => node.scrollTop), 0);
      await page.locator(t("recipe-back")).click();
      assert.equal(await page.locator('.status-modal .modal-body').evaluate(node => node.scrollTop), scrollTop);
    }, options);
  }

  for (const [label, options] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`${label}-mix-recipe-and-reload`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        Object.assign(s, { phase: "daily", day: 8, slot: 2, stamina: 80 });
        s.stats = { technique: 20, sense: 12, guts: 30, charm: 14, insight: 25 };
        s.statXp = {}; s.flavorStock = { lemon: 20, mint: 20 };
        s.flags._ev_midcheck = true;
        core.config.bgmVolume = 0; core.config.voiceBlip = false;
        __remake.vnTest.turbo = true;
        const rig = await import("./js/daily/home-rig.js");
        await rig.giveSumiRig();
        window.secondRigGrant = await rig.giveSumiRig();
        const ui = await import("./js/core/ui.js");
        await ui.bannersIdle();
        ui.showScreen("home", document.createElement("div"));
        await ui.setBg((await import("./js/core/data.js")).bgUrl("bg_home", "night"), { fast: true });
      });
      assert.equal(await page.evaluate(() => secondRigGrant), false);
      const before = await snapshot(page);
      assert.equal(before.owned.filter(id => id === "home_rig_set").length, 1);
      assert.deepEqual(before.flavorStock, { lemon: 20, mint: 20 }, "The rig gift and repeated receipt must leave all private leaves unchanged");

      await offer(page);
      assert.match(await page.locator(".home-shisha-dialog").innerText(), /寝る前の家シーシャ/);
      assert.match(await page.locator(t("home-shisha-cost")).innerText(), /12g.*熟練度/);
      assert.equal(await page.locator(t("home-shisha-craft-cost")).count(), 0);
      await hit("home-shisha-mix");
      await hit("home-plus-lemon"); await hit("home-mix-cancel"); await hit("home-shisha-skip");
      await page.waitForFunction(() => homeDone === false);
      assert.deepEqual(await snapshot(page), before, "Cancelled mixing must not consume anything");

      await offer(page); await hit("home-shisha-mix");
      for (let n = 0; n < 9; n++) await hit("home-plus-lemon");
      for (let n = 0; n < 2; n++) await hit("home-plus-mint");
      assert(await page.locator(t("home-mix-ok")).isDisabled(), "11g is not a complete bowl");
      await hit("home-plus-mint");
      assert(await page.locator(t("home-mix-ok")).isEnabled());
      assert.equal(await page.locator(t("home-ratio-lemon")).textContent(), "75%");
      assert.equal(await page.locator(t("home-ratio-mint")).textContent(), "25%");
      assert.equal(await page.locator(t("home-mix-mastery")).textContent(), "レモン +4.5 ／ ミント +1.5");
      assert.deepEqual(await snapshot(page), before, "見込みの表示中はまだ消費も成長もない");
      await assertFits(page, ".home-mix-row button, .home-shisha-dialog .modal-actions button");
      await page.screenshot({ path: `${out}/home-shisha-${label}-mix.png` });
      // 画面操作は実入力。決定後の短い会話だけをturboで送る。
      await page.evaluate(() => { __remake.vnTest.turbo = true; });
      await hit("home-mix-ok"); await page.waitForFunction(() => homeDone === true);
      const after = await snapshot(page);
      assert.deepEqual(after, { ...before, flavorStock: { ...before.flavorStock, lemon: 11, mint: 17 },
        flavorMastery: { lemon: 4.5, mint: 1.5 } });
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js"); core.load(); core.save(); core.load();
        window.repeatOffer = (await import("./js/daily/home-shisha.js")).homeShishaOffer();
      });
      assert.deepEqual(await snapshot(page), after, "Reload must preserve mastery and consumption");
      assert.equal(await page.evaluate(() => repeatOffer), null, "Same night cannot be smoked twice after LOAD");

      // レモン＋ミントはどのレシピの組み合わせでもない（氷レモネードは没・HSN07）。レシピ帳にも研究ノートにも載らない
      assert.deepEqual(await page.evaluate(() => __remake.state.recipes), {}, "レシピに無い組み合わせはレシピ帳に載らない");
      assert.equal(await page.evaluate(() => __remake.state.flags._home_research), undefined);
      await page.evaluate(() => {
        __remake.state.day++;
        __remake.state.flavorStock.lime = 10;
        __remake.state.recipes.lime_second_puff = { day: 1 }; // 旧セーブの記録からは再現できる
      });
      await offer(page); await hit("home-shisha-recipe");
      await page.locator(t("home-recipe-lime_second_puff")).waitFor();
      assert.doesNotMatch(await page.locator(".home-shisha-dialog").innerText(), /配合/);
      await assertFits(page, ".home-shisha-dialog .modal-actions button");
      await page.evaluate(() => { __remake.vnTest.turbo = true; });
      await hit("home-recipe-lime_second_puff");
      await page.locator(t("home-recipe-confirm")).waitFor();
      assert.match(await page.locator(t("home-recipe-leaf-lemon")).innerText(), /9g使用 → 残り2g/);
      assert.match(await page.locator(t("home-recipe-leaf-lime")).innerText(), /3g使用 → 残り7g/);
      await hit("home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === true);
      assert.deepEqual(await snapshot(page), { ...after, flavorStock: { ...after.flavorStock, lemon: 2, lime: 7 },
        flavorMastery: { lemon: 9, mint: 1.5, lime: 1.5 } });
    }, options);
  }

  await check("recipe-consumption-confirmation-1180", async page => {
    const hit = id => page.locator(t(id)).click();
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), s = core.newGame();
      Object.assign(s, { phase: "daily", day: 9, slot: 2, stamina: 63 });
      s.stats.guts = 0; s.owned.push("home_rig_set");
      s.flavorStock = { double_apple: 20, mint: 10, absal_mint: 30 };
      s.recipes.sumi_basic = { day: 1 };
      Object.assign(core.config, { bgmVolume: 0, seVolume: 0, voiceBlip: false });
      (await import("./js/core/ui.js")).showScreen("home", document.createElement("div"));
      core.save();
    });
    const choose = async () => {
      await offer(page); await hit("home-shisha-recipe"); await hit("home-recipe-sumi_basic");
      await page.locator(t("home-recipe-confirm")).waitFor();
    };
    const before = await snapshot(page), storage = await storageSnapshot(page);
    await choose();
    assert.match(await page.locator(t("home-recipe-leaf-absal_mint")).innerText(), /アフサール ミント：4g使用 → 残り26g/);
    assert.match(await page.locator(t("home-recipe-leaf-double_apple")).innerText(), /8g使用 → 残り12g/);
    assert.match(await page.locator(t("home-recipe-mastery")).innerText(), /熟練度.*ダブルアップル\s*\+4.*ミント\s*\+2/);
    assert.doesNotMatch(await page.locator(t("home-recipe-confirm")).innerText(), /体力|体調|炭/);
    await assertFits(page, '[data-test="home-recipe-confirm"] p, [data-test="home-recipe-confirm"] li, .home-shisha-dialog .modal-actions button');
    await page.screenshot({ path: `${out}/home-recipe-confirmation-1180.png` });
    assert.deepEqual(await snapshot(page), before); assert.deepEqual(await storageSnapshot(page), storage);
    await page.keyboard.press("Escape"); await hit("home-shisha-skip");
    await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), before); assert.deepEqual(await storageSnapshot(page), storage);

    await choose();
    await page.evaluate(() => { __remake.state.flavorStock.double_apple = 3; });
    const changed = await snapshot(page);
    await hit("home-recipe-confirm-ok");
    await page.locator(t("home-shisha-skip")).waitFor();
    assert.equal(await page.locator(t("home-shisha-recipe")).count(), 0, "在庫不足になったレシピを提示しない");
    await hit("home-shisha-skip"); await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), changed); assert.deepEqual(await storageSnapshot(page), storage);

    // 確認画面で実際のLOAD APIを通し、古い決定ボタンでは別のセーブを消費しない。
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      core.load(); core.saveToSlot("suien_remake_slot1");
    });
    await choose();
    await page.evaluate(async () => { (await import("./js/core/state.js")).loadFromSlot("suien_remake_slot1"); });
    const loaded = await snapshot(page), loadedStorage = await storageSnapshot(page);
    await hit("home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === false);
    assert.deepEqual(await snapshot(page), loaded); assert.deepEqual(await storageSnapshot(page), loadedStorage);

    await choose();
    await page.evaluate(() => { __remake.vnTest.turbo = true; });
    await hit("home-recipe-confirm-ok"); await page.waitForFunction(() => homeDone === true);
    assert.deepEqual(await snapshot(page), { ...before, flavorStock: { double_apple: 12, mint: 10, absal_mint: 26 }, flavorMastery: { double_apple: 4, mint: 2 } });
  }, { viewport: { width: 1180, height: 740 } });

  // #1081 D04-D06: HUDの現在色・回復後・誘い中LOAD・単品の文言。
  for (const [label, options] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`${label}-health-and-offer-load`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async () => {
        window.H = { core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
          hud: await import("./js/daily/hud.js"), home: await import("./js/daily/home-shisha.js") };
        const s = H.core.newGame(); Object.assign(s, {phase:"daily",day:8,slot:2,stamina:80});
        s.stats.guts = 0; s.flags._sumi_double_apple_received = true; s.flavorStock = {mint:30};
        H.hud.initHud({}); H.hud.showHud(); __remake.vnTest.turbo = false;
      });
      assert.equal(await page.evaluate(() => H.home.homeShishaOffer()), null, "台なし");
      await page.evaluate(() => H.core.state.owned.push("home_rig_set"));
      for (const [before, after, health] of [[25,25,"red"],[50,50,"yellow"],[51,51,"green"],[80,45,"yellow"],[10,40,"yellow"],[40,70,"green"]]) {
        const result = await page.evaluate(({before,after}) => {
          H.core.state.stamina=before; H.stats.addStamina(after-before); H.hud.updateHud();
          return { health: document.querySelector('.hud-stamina').dataset.health, offered: !!H.home.homeShishaOffer() };
        }, {before,after});
        assert.deepEqual(result, { health, offered: true });
        await offer(page);
        await hit("home-shisha-skip"); await page.waitForFunction(()=>homeDone===false);
      }
      // 実保存APIで黄色の別セーブをLOADし、緑の旧誘いを押しても消費しない。
      await page.evaluate(()=>{H.core.state.stamina=50;H.core.saveToSlot("suien_remake_slot1");H.core.state.stamina=80;});
      await offer(page);
      const loaded = await page.evaluate(()=>{H.core.loadFromSlot("suien_remake_slot1");return structuredClone(H.core.state);});
      await hit("home-shisha-mix"); await page.waitForFunction(()=>homeDone===false);
      assert.deepEqual(await page.evaluate(()=>structuredClone(H.core.state)),loaded);
      assert.equal(await page.locator(t("home-shisha-mix")).count(), 0, "LOAD前の誘いは閉じる");
      assert.equal(await page.evaluate(() => H.home.homeShishaOffer()?.id), "home_rig_set", "LOAD先も体力不問");
      assert.equal(loaded.owned.filter(id=>id==="home_rig_set").length,1);
      const loadedResources = await snapshot(page);
      // 体力・炭ともゼロでも一服できる。単品の選択画面・感想に「配合」と表示しない。
      await page.evaluate(()=>{H.core.state.stamina=0; H.core.state.coalStock={}; window.homeLines=[];
        __remake.vnTest.turbo=true;});
      await offer(page); await hit("home-shisha-mix");
      assert.doesNotMatch(await page.locator(".home-shisha-dialog").innerText(),/配合/);
      for(let i=0;i<12;i++) await hit("home-plus-mint");
      await page.evaluate(async()=>{const vn=await import("./js/vn/engine.js");vn.hooks.onLine=(_id,line)=>homeLines.push(line.text);__remake.vnTest.turbo=true;});
      await hit("home-mix-ok"); await page.waitForFunction(()=>homeDone===true);
      assert.doesNotMatch((await page.evaluate(()=>homeLines)).join(" "),/配合/);
      assert.match((await page.evaluate(()=>homeLines)).join(" "), /肩の力が抜けた.*ミント.*清涼感.*寝よう/);
      assert.deepEqual(await snapshot(page), { ...loadedResources, stamina: 0, coalStock: {}, flavorStock: { mint: 18 }, flavorMastery: { mint: 6 } });
    }, options);
  }

  // 実ページの再読み込み→CONTINUEを通し、一服の前・会話中・会話後を検査する。
  // 卓上台と大会台の両方で熟練度の端数を含め、保存済み消費と報酬を照合する。
  for (const [label, rig, mastery, options] of [
    ["pc", "home_rig_set", 6, {}],
    ["touch", "home_rig_pro", 7.5, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }],
  ]) for (const timing of ["before", "during", "after"]) {
    await check(`${label}-${timing}-dialogue-reload`, async page => {
      const hit = async id => label === "touch" ? page.locator(t(id)).tap() : page.locator(t(id)).click();
      await page.evaluate(async rig => {
        const core = await import("./js/core/state.js"), s = core.newGame();
        Object.assign(s, { phase: "daily", day: 8, slot: 2, stamina: 80 });
        s.stats = { technique: 20, sense: 12, guts: 30, charm: 14, insight: 25 };
        s.statXp = { sense: .75 }; s.flavorStock = { lemon: 20, lime: 20 };
        s.owned.push("home_rig_set", ...(rig === "home_rig_pro" ? [rig] : []));
        s.recipes.lime_second_puff = { day: 3 };
        Object.assign(s.flags, { _ev_salaryman: true, _ev_first_practice: true, _ev_day5: true,
          _ev_midcheck: true, _sumi_double_apple_received: true, _tsumugi_contest_research: true, _tsumugi_contest_progress: true,
          _hiyori_meeting_done: true, _hiyori_message_delivered: true, _lime_tut: true,
          _lime_opened: true, _morning_8: true, _home_tonight: true });
        Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
        core.saveConfig(); core.save();
      }, rig);
      const before = await snapshot(page);
      await offer(page); await hit("home-shisha-recipe");
      await page.locator(t("home-recipe-lime_second_puff")).waitFor();
      await hit("home-recipe-lime_second_puff");
      await page.locator(t("home-recipe-confirm")).waitFor();
      if (timing !== "before") {
        if (timing === "after") await page.evaluate(() => { __remake.vnTest.turbo = true; });
        await hit("home-recipe-confirm-ok");
        if (timing === "during") {
          await page.locator("#vn.active .vn-box").waitFor();
          assert.equal(await page.evaluate(() => homeDone), null, "Reload while the home dialogue is still unfinished");
        } else await page.waitForFunction(() => homeDone === true);
      }
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      const expected = timing === "before" ? before : { ...before, flavorStock: { lemon: 11, lime: 17 },
        flavorMastery: { lemon: mastery * .75, lime: mastery * .25 } };
      const savedResources = Object.fromEntries(Object.keys(before).map(key => [key, saved[key]]));
      const continueSave = async () => {
        await page.reload();
        await page.locator(t("title-continue")).waitFor({ timeout: 30000 });
        await page.locator("#boot").waitFor({ state: "detached" });
        await page.evaluate(() => { __remake.vnTest.turbo = true; });
        await hit("title-continue");
        await page.waitForFunction(() => __remake.state?.day === 9 && __remake.state.slot === 0
          && document.querySelector('[data-destination-selection]:not(.done)'), null, { timeout: 30000 });
      };
      await continueSave();
      // 一日の終わりを再開した最初のCONTINUEだけ、通常の就寝回復14を受ける。
      const resumed = { ...expected, slot: 0, stamina: expected.stamina + 14 };
      // 旧保存に借り物と自前の台が両方あると、LOAD時にスミさんの卓上台だけを返す。
      if (rig === "home_rig_pro") {
        assert(before.owned.includes("home_rig_set") && before.owned.includes(rig));
        resumed.owned = expected.owned.filter(id => id !== "home_rig_set");
        assert.equal(await page.evaluate(() => __remake.state.flags._sumi_rig_returned), true);
      }
      assert.deepEqual(await snapshot(page), resumed, `${timing}: CONTINUE must preserve consumption and its full growth`);
      assert.deepEqual(savedResources, expected, `${timing}: consumption, completion and growth must share a save`);
      assert.equal(saved.flags._home_shisha_day, timing === "before" ? undefined : "1:8");
      assert.equal(await page.evaluate(() => __remake.state.flags._home_shisha_day), saved.flags._home_shisha_day);
      const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      assert.deepEqual(persisted.owned, resumed.owned, "The next morning's save keeps the correct rig");
      if (rig === "home_rig_pro") assert.equal(persisted.flags._sumi_rig_returned, true);
      await continueSave();
      assert.deepEqual(await snapshot(page), resumed, "A second CONTINUE must not grant growth or consume leaves again");
      assert.equal(await page.evaluate(() => __remake.state.flags._home_shisha_day), persisted.flags._home_shisha_day);
    }, options);
  }
});
