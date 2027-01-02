// シーシャくじのガチャ風の演出（2026-11-11 オーナー要望）。本編のショップから引いて、
// ガラガラ → 賞の札／連続の結果、SKIP、S賞の見せ場、ラストワン賞の続き、スマホ横持ち、動きを減らす設定を確かめる。
// 抽選・お金・保存の中身は kuji_purchase.mjs と shop_ui.mjs が見る。ここでは見せ方と、当たった機材を装備するまでの操作を確かめる。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";
import { MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, TOOL_SKINS } from "../../js/core/tool-skins.js";

async function setup(page, values = {}) {
  await page.evaluate(async values => {
    window.G = { core: await import("./js/core/state.js"), shop: await import("./js/daily/shop.js"), ui: await import("./js/core/ui.js"),
      data: await import("./js/core/data.js"), hud: await import("./js/daily/hud.js") };
    const s = G.core.newGame();
    Object.assign(s, { phase: "daily", chapter: 3, day: 5, slot: 0, money: 500000, stamina: 100 }, values);
    s.flags._kuji_seen = true;
    G.ui.clearScreen(); G.hud.initHud({}); G.hud.showHud();
    await G.ui.setBg(G.data.bgUrl("bg_osu_map_day"), { instant: true });
    // くじは店ごとに1種類（KJ11）。上級機材くじ（g5000）は第3章の東京店に置いてある
    G.shop.openShop({ branch: "tokyo" });
  }, values);
  await page.locator('.shop-tabs').waitFor();
  await page.locator('[data-tab="kuji"]').click();
  await page.locator('[data-test="kuji-g5000"]').waitFor();
}
// 箱の先頭に、指定の景品（機材ID・葉のID・スキンのID・B賞の葉）を順に並べる。配列は同じものを使う（買うボタンは箱と並びが同じかを見ている）
const stack = (page, grade, front, drawn = 0) => page.evaluate(([grade, front, drawn]) => {
  const box = G.core.state.kuji[grade], pool = box.order.slice(drawn), head = [];
  for (const key of front) {
    const at = pool.findIndex(i => {
      const p = box.prizes[i];
      if (key.startsWith("skin-")) return p.skinId === key.slice(5);
      if (key === "B") return p.rank === "B" && p.type === "flavor"; // 本店のB賞は単品で、C賞と同じ葉もある
      return (p.equipId || p.flavorId || p.rank) === key;
    });
    if (at < 0) throw new Error(`prize ${key} is not left in ${grade}`);
    head.push(...pool.splice(at, 1));
  }
  box.order.splice(drawn, box.order.length - drawn, ...head, ...pool);
  box.drawn = drawn;
}, [grade, front, drawn]);
const tap = (page, test) => page.locator(`[data-test="${test}"]`).click();
// 回数を選ぶ（GCH22: 1・5・10回のボタンは、回数の − ＋ と「最大」にまとめた）。表示は「1回」「5連」
async function setCount(page, grade, n) {
  const value = page.locator(`[data-test="kuji-${grade}-count"]`);
  for (let i = 0; i < 12; i++) {
    const now = Number((await value.innerText()).replace(/[^0-9]/g, ""));
    if (now === n) return;
    await tap(page, `kuji-${grade}-${now < n ? "more" : "less"}`);
  }
  throw new Error(`回数を ${n} にできない`);
}
const drawN = async (page, grade, n) => { await setCount(page, grade, n); await tap(page, `kuji-${grade}`); };
const gone = (page, test) => page.locator(`[data-test="${test}"]`).waitFor({ state: "detached" });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem(G.core.SAVE_KEY)));
// 東京の上級機材くじ。景品が増減しても、同じ台・機材・葉を指定する。
const S = "stand_walnut", A = "lotos_plus", B = "B", C = "lime";
const otherLeaves = ["cool_mint", "cool_mint", "pistachio", "mountain_mist"];
const tokyoTen = [S, B, C, "biscuit", B, "flare_amaburst", ...otherLeaves]; // 東京のB賞の葉は3口。6枚目はA賞の紅炎

// S賞の初回特典。通常の本店・柚ヶ谷は案内なし。限定台は3種で1つの特典を共有する。
const ramune = { id: "sugoi_ramune", name: "すごいラムネ", effect: "体力が少し回復" };
const bigRamune = { id: "totemo_sugoi_ramune", name: "とてもすごいラムネ", effect: "体力が回復" };
async function checkRamune(reward, item) {
  const note = await reward.innerText();
  assert(note.includes(item.name), note);
  assert.match(note, /×\s*1\b/);
  const art = reward.locator("img");
  await art.waitFor();
  assert(await art.evaluate(async (img, id) => {
    await img.decode();
    return img.naturalWidth > 0 && img.src.endsWith(`/items/${id}.webp`);
  }, item.id), `${item.name}の絵`);
}
async function checkFirstS(page, grade, item, claimed = false) {
  await tap(page, `sheet-kuji-${grade}-lineup-S`);
  const catalog = page.locator(".vt-sheet-pane .s-kuji-catalog.s-rank-S");
  await catalog.waitFor();
  const offer = catalog.locator(".s-kuji-first-s");
  if (!item) assert.equal(await offer.count(), 0, grade);
  else if (claimed) assert.match(await offer.innerText(), /受け取り済み/);
  else {
    const note = await offer.innerText();
    for (const word of ["S賞初回", item.effect]) assert(note.includes(word), `${grade}: ${note}`);
    assert.doesNotMatch(note, /受け取り済み/);
    await checkRamune(offer, item);
  }
  await tap(page, "sheet-kuji-lineup-close");
}

await sourceStageSuite("kuji-gacha", async check => {
  const portrait = {
    pageReadySelector: '[data-test="vt-title-new"]',
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    pageEntry: baseURL + (baseURL.includes("?") ? "&" : "?") + "look=vertical",
  };
  await check("kuji-help-without-hidden-dialog", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      const state = newGame();
      Object.assign(state, { phase: "daily", chapter: 5, day: 5, slot: 0, money: 50000, kujiTickets: 120 });
      state.flags._kuji_seen = true;
      void openShop({ direct: true });
    });
    await tap(page, "sheet-shop-tab-kuji");
    await tap(page, "sheet-kuji-g20000-less");
    const count = page.locator('[data-test="sheet-kuji-g20000-count"]').filter({ hasText: "2連" });
    await count.waitFor();
    await tap(page, "sheet-kuji-help");
    const guide = page.locator(".vt-sheet-pane .s-kuji-detail");
    await guide.waitFor();
    const box = page.locator("#modal.show > .modal-box.shop-dialog");
    assert.equal(await box.evaluate(node => node.childElementCount), 0, "横の案内を作らない");
    assert.equal(await page.locator("#stage").evaluate(node => node.getClientRects().length), 0);
    assert.match(await guide.innerText(), /S賞.*MELTY PUFF柄の特注台/);
    const prizes = guide.locator(".s-kuji-detail-prizes");
    assert.deepEqual(await prizes.evaluateAll(rows => rows.map(row => row.textContent.slice(0, 2))), ["A賞", "B賞", "C賞"]);
    assert.match(await prizes.first().innerText(), /紅炎アマバースト（くじ券20枚付き）/);
    const tickets = guide.locator(":scope > :last-child");
    await tickets.scrollIntoViewIfNeeded();
    assert.match(await tickets.innerText(), /このくじは1回40枚/);
    await tap(page, "sheet-kuji-help-close");
    await count.waitFor();
    await tap(page, "sheet-kuji-g20000-lineup-A");
    const catalog = page.locator(".vt-sheet-pane .s-kuji-catalog");
    await catalog.waitFor();
    assert.equal(await box.evaluate(node => node.childElementCount), 0, "景品の明細を裏に作らない");
    assert.match(await catalog.innerText(), /紅炎アマバースト/);
    await tap(page, "sheet-kuji-catalog-B");
    await catalog.locator(".s-kuji-catalog-item").filter({ hasText: "南国リゾート" }).waitFor();
    assert.equal(await box.evaluate(node => node.childElementCount), 0);
    await tap(page, "sheet-kuji-lineup-close");
    await count.waitFor();
    assert.deepEqual(await page.evaluate(() => {
      const { money, kujiTickets, kuji } = window.__remake.state;
      return [money, kujiTickets, kuji.g20000.drawn];
    }), [50000, 120, 0], "案内を閉じてもお金・くじ券・玉は減らない");
  }, { ...portrait, pageEntry: portrait.pageEntry + "&verticalOnly=1", viewport: { width: 320, height: 568 } });

  await check("kuji-shop-lineup", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      const state = newGame();
      Object.assign(state, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 50000, kujiTickets: 3 });
      state.flags._kuji_seen = true;
      void openShop({ direct: true });
    });
    await tap(page, "sheet-shop-tab-kuji");
    await tap(page, "sheet-kuji-g1000-less");
    const count = page.locator('[data-test="sheet-kuji-g1000-count"]');
    await count.filter({ hasText: "2連" }).waitFor();
    const { prizes, lastOne } = await page.evaluate(() => window.__remake.state.kuji.g1000);
    const secret = lastOne.name.replace(/^ラストワン賞・/, "");
    const row = page.locator(".vt-sheet-pane .s-kuji-row");
    assert.match(await row.locator(".s-kuji-lastone").innerText(), /シークレット/);
    assert.equal(await row.locator(".s-rank-LAST button").count(), 0);
    assert(!(await row.innerText()).includes(secret), "ラストワン賞は中身を伏せる");
    for (const rank of ["S", "A", "B", "C"]) {
      const card = row.locator(`[data-test="sheet-kuji-g1000-lineup-${rank}"]`);
      if (rank !== "S") await card.locator(".s-kuji-lineup-art img").first().waitFor();
      if (rank === "B" || rank === "C") {
        const label = card.locator(".s-kuji-prize-names");
        assert.equal(await label.textContent(), rank === "B" ? "マウスピース4玉\n葉5種・20g" : "スキン4玉\n葉5g・炭2玉");
      }
      await card.tap();
      const catalog = page.locator(".vt-sheet-pane .s-kuji-catalog");
      await catalog.waitFor();
      const items = catalog.locator(".s-kuji-catalog-item");
      const expected = prizes.filter(p => p.rank === rank);
      assert.equal(await items.count(), expected.length);
      if (rank === "A") {
        const amber = items.filter({ hasText: "琥珀アマバースト" });
        assert.match(await amber.innerText(), /HMD.*定価 ¥5,000/s);
        await amber.locator(".s-kuji-lineup-art img").waitFor();
        assert.doesNotMatch(await catalog.innerText(), /詰め合わせ/);
      }
      for (const { name, count: total, flavorId, skinId, mouthpieceId, coalId } of expected) {
        const item = items.filter({ has: page.getByText(name, { exact: true }) });
        assert.match(await item.innerText(), new RegExp(`残り\\s*${total}/${total}`));
        const art = item.locator(".s-kuji-lineup-art");
        const selector = TOOL_SKINS[skinId] ? "svg" : flavorId || coalId || skinId ? "img" : ":is(img, .s-kj-gift)";
        await art.locator(selector).first().waitFor();
        if (mouthpieceId) await art.locator("img").first().waitFor();
      }
      assert(!(await catalog.innerText()).includes(secret));
      assert.doesNotMatch(await catalog.innerText(), /キャラクター特典|相当/);
      const next = rank === "S" ? "C" : "S";
      await tap(page, `sheet-kuji-catalog-${next}`);
      await catalog.locator(".s-kuji-catalog-item").filter({ hasText: prizes.find(p => p.rank === next).name }).waitFor();
      assert.equal(await items.count(), prizes.filter(p => p.rank === next).length);
      await tap(page, "sheet-kuji-lineup-close");
      assert.equal(await count.innerText(), "2連", "詳細を閉じても選んだ回数を保つ");
    }
    assert.deepEqual(await page.evaluate(() => {
      const { money, kujiTickets, kuji } = window.__remake.state;
      return [money, kujiTickets, kuji.g1000.drawn];
    }), [50000, 3, 0], "景品を見ただけではお金・くじ券・玉は減らない");
  }, portrait);

  await check("kuji-first-b-reward", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      window.G = { core: await import("./js/core/state.js"), shop: await import("./js/daily/shop.js") };
      const state = G.core.newGame();
      Object.assign(state, { phase: "daily", day: 5, slot: 0, money: 300000, ramuneStock: { sugoi_ramune: 2, totemo_sugoi_ramune: 1 } });
      state.met.rio = state.flags._intro_rio = true; // 入店時の初対面とB賞の経験値を分ける
      state.flags._kuji_seen = true;
      (await import("./js/core/growth.js")).ensureGrowth(state);
      document.body.dataset.screen = "daily";
    });
    const status = () => page.evaluate(() => {
      const { growth, ramuneStock } = G.core.state;
      return [growth.xp, growth.hidane.any, ramuneStock];
    });
    // 5種類のくじを同じセーブで巡る。B賞の葉ではスキンが増えず、B賞のキャラのマウスピースとC賞の単品をすべて装備できる。
    const unlocked = {}, knownOwners = { bond_sumi_b: "スミさん", bond_tsumugi_a: "つむぎ", bond_rio_a: "凛想" };
    for (const [chapter, branch, grade] of [[1, "home", "g1000"], [2, "widehanga", "g3000"], [3, "tokyo", "g5000"],
      [4, "dubai", "g10000"], [5, "home", "g20000"]]) {
      await page.evaluate(([chapter, branch]) => {
        G.core.state.chapter = chapter;
        G.done = G.shop.openShop({ direct: true, branch });
      }, [chapter, branch]);
      await tap(page, "sheet-shop-tab-kuji");
      const draw = `sheet-kuji-${grade}`, limited = grade === "g20000", multi = grade === "g5000";
      const [xp, hidane, ramune] = await status();
      const catalog = page.locator(".vt-sheet-pane .s-kuji-first-b");
      const tips = page.locator(".vt-sheet-pane .s-kuji-mouthpieces");
      const [characters, singles] = await page.evaluate(grade => ["B", "C"].map(rank => G.core.state.kuji[grade].prizes
        .filter(p => p.rank === rank && p.type === "skin").map(p => p.skinId)), grade);
      assert.equal(characters.length, limited ? 3 : 4, `${grade}: B賞のキャラのマウスピース`);
      await tap(page, draw + "-lineup-B");
      await page.locator(".s-kuji-catalog.s-rank-B").waitFor();
      assert.equal(await tips.count(), 0);
      if (limited) assert.equal(await catalog.count(), 0);
      else {
        const note = await catalog.innerText();
        for (const word of ["初回", "基本経験値", "40"]) assert(note.includes(word), `${grade}: ${note}`);
        assert.doesNotMatch(note, /受け取り済み|火種/);
      }
      await tap(page, "sheet-kuji-lineup-close");
      assert.deepEqual(await status(), [xp, hidane, ramune], `${grade}: 詳細を開いただけでは受け取らない`);

      // 東京はB・ライム・Bの3連。ほかの通常店は1回ずつ2度引き、どちらも初回の1枚だけに付く。
      await stack(page, grade, multi ? [B, C, B] : [B, B]);
      if (multi) {
        await tap(page, draw + "-more");
        await tap(page, draw + "-more");
        await page.locator(`[data-test="${draw}-count"]`).filter({ hasText: "3連" }).waitFor();
      }
      for (let i = 0; i < (multi || limited ? 1 : 2); i++) {
        await tap(page, draw);
        await tap(page, "kuji-skip");
        await page.locator(multi ? ".kuji-multi-panel.kj-complete" : ".kuji-card.reveal.rank-B").waitFor();
        const cards = page.locator(".kuji-card.rank-B");
        assert.equal(await cards.count(), multi ? 2 : 1);
        assert.deepEqual((await saved(page)).flags._kuji_tool_skins?.unlocked || {}, unlocked);
        const first = !limited && i === 0;
        assert.equal(await page.locator(".kuji-card .kuji-first-b").count(), first ? 1 : 0, grade);
        if (first) {
          const reward = await cards.first().locator(".kuji-first-b").innerText();
          assert.match(reward, /経験値\s*\+40/);
          assert.doesNotMatch(reward, /火種/);
        }
        if (multi) {
          const lime = page.locator(".kuji-card.rank-C");
          assert.match(await lime.innerText(), /ライム.*20g/s);
          assert.doesNotMatch(await lime.innerText(), /ラムネ/);
          await page.locator(".kj-done").tap();
        } else await tap(page, "kuji-close");
        assert.deepEqual(await status(), [xp + (limited ? 0 : 40), hidane, ramune], grade);
        if (first) {
          await tap(page, draw + "-lineup-B");
          assert.match(await catalog.innerText(), /受け取り済み/);
          assert.equal(await tips.count(), 0);
          await tap(page, "sheet-kuji-lineup-close");
        }
      }
      const skins = [...characters, ...singles];
      await stack(page, grade, skins.map(id => "skin-" + id), multi ? 3 : limited ? 1 : 2);
      for (let n = multi ? 3 : 1; n < skins.length; n++) await tap(page, draw + "-more");
      await tap(page, draw);
      await tap(page, "kuji-skip");
      await page.locator(".kuji-multi-panel.kj-complete").waitFor();
      assert.equal(await page.locator(".kuji-card.rank-B").count(), characters.length);
      assert.equal(await page.locator(".kuji-card.rank-C").count(), singles.length);
      const names = await page.locator(".kuji-card.rank-B .kuji-name").allInnerTexts();
      for (const [i, id] of characters.entries()) {
        // 名前を知っている人の物は誰の物かを、まだ会っていない人の物は柄の名前を出す。絵はその柄。
        assert.equal(names[i].replace(/\s/g, ""), knownOwners[id] ? knownOwners[id] + "のマウスピース" : BOND_MOUTHPIECE_BY_ID[id].name, id);
        assert(await page.locator(".kuji-card.rank-B .kj-art img").nth(i).evaluate(async (img, id) => {
          await img.decode();
          return img.naturalWidth > 0 && img.src.endsWith(`/mouthpieces/${id}.webp`);
        }, id), `${id}の絵`);
      }
      for (const id of skins) {
        assert(!unlocked[id], "スキンの単品は全店で1玉ずつ");
        unlocked[id] = true;
      }
      assert.deepEqual((await saved(page)).flags._kuji_tool_skins.unlocked, unlocked);
      await page.locator(".kj-done").tap();
      await tap(page, "sheet-shop-leave");
      await page.evaluate(() => G.done);
    }
    // A賞を引く前から、B賞とC賞の単品だけで着せ替えられる。
    await page.evaluate(async () => {
      void (await import("./js/daily/menu.js")).openMenu({ tab: "items", canSave: () => true });
    });
    const group = page.locator('[data-test="sheet-menu-group-shisha"]');
    if (await group.getAttribute("aria-expanded") !== "true") await group.tap();
    const selected = () => page.locator(".vt-mouthpieces [aria-pressed=true]").getAttribute("data-test");
    assert.equal(await selected(), "skin-mouthpiece-default");
    assert.equal(await page.locator(".vt-mouthpiece-options button").count(), 7 + 19);
    for (const id of Object.keys(unlocked).filter(id => MOUTHPIECES[id] || BOND_MOUTHPIECE_BY_ID[id])) {
      await tap(page, "skin-mouthpiece-" + id);
      assert.equal(await selected(), "skin-mouthpiece-" + id);
    }
    await tap(page, "skin-mouthpiece-taffy");
    assert.equal(await selected(), "skin-mouthpiece-taffy");
    await page.evaluate(() => G.core.flushPendingSave());
    assert.equal((await saved(page)).flags._kuji_tool_skins.mouthpiece, "taffy");
    await tap(page, "skin-mouthpiece-default");
    assert.equal(await selected(), "skin-mouthpiece-default");
  }, { ...portrait, pageEntry: portrait.pageEntry + "&verticalOnly=1" });

  await check("kuji-craft-equipment", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      window.G = { core: await import("./js/core/state.js") };
      const { openShop } = await import("./js/daily/shop.js");
      const state = G.core.newGame();
      Object.assign(state, { phase: "daily", chapter: 3, day: 5, slot: 0, money: 50000 });
      state.flags._kuji_seen = true;
      document.body.dataset.screen = "daily";
      G.done = openShop({ branch: "tokyo" });
    });
    await tap(page, "sheet-shop-tab-kuji");
    await tap(page, "sheet-kuji-g5000-lineup-A");
    const item = name => page.locator(".vt-sheet-pane .s-kuji-catalog-item").filter({ hasText: name });
    const bowl = item("月白ファンネル"), lid = item("金環リッド");
    for (const gear of [bowl, lid]) await gear.locator(".s-kuji-lineup-art img").waitFor();
    assert.match(await bowl.innerText(), /18g.*15%/s);
    assert.match(await bowl.innerText(), /定価 ¥22,000/);
    assert.match(await lid.innerText(), /熱安定\+6/);
    assert.match(await lid.innerText(), /定価 ¥26,000/);
    await tap(page, "sheet-kuji-catalog-B");
    const bundle = item("ピスタチオ菓子 3種セット");
    assert.match(await bundle.innerText(), /合計120g/);
    assert.doesNotMatch(await bundle.innerText(), /相当/);
    assert.match(await bundle.innerText(), /残り\s*1\/1/);
    assert.match(await bundle.innerText(), /ピスタチオ・チョコレート・ビスケット/);
    assert.equal(await item("3種セット").count(), 3);
    await tap(page, "sheet-kuji-catalog-C");
    // 切替前のB賞セットの内訳にも「ライム」がある。C賞の明細に替わってから単品を確認する。
    await page.locator(".vt-sheet-pane .s-kuji-catalog.s-rank-C").waitFor();
    const lime = item("ライム（20g）");
    assert.match(await lime.innerText(), /^ライム（20g）/m);
    await lime.locator(".s-kuji-lineup-art img").waitFor();
    assert.equal(await item("ラムネ").count(), 0);
    assert.equal(await page.locator(".s-kuji-catalog .s-kuji-ramune-art").count(), 0);
    await tap(page, "sheet-kuji-lineup-close");
    await stack(page, "g5000", ["moon_phunnel"]);
    await tap(page, "sheet-kuji-g5000");
    await tap(page, "kuji-skip");
    const win = page.locator(".kuji-card.reveal.rank-A");
    await win.locator(".kj-art-img img").waitFor();
    assert.match(await win.innerText(), /月白ファンネル/);
    await tap(page, "kuji-close");
    await tap(page, "sheet-kuji-g5000-lineup-A");
    assert.match(await bowl.innerText(), /残り\s*0\/1/);
    assert.match(await bowl.innerText(), /所持済み/);
    assert.match(await lid.innerText(), /残り\s*1\/1/);
    await tap(page, "sheet-kuji-lineup-close");
    await tap(page, "sheet-shop-leave");
    await page.evaluate(async () => {
      await G.done;
      void (await import("./js/daily/menu.js")).openMenu({ canSave: () => true });
    });
    await tap(page, "sheet-menu-loadout");
    await tap(page, "sheet-menu-change");
    await tap(page, "sheet-menu-slot-bowl");
    await tap(page, "sheet-opt-moon_phunnel");
    await page.locator(".vt-loadout-name").filter({ hasText: "月白ファンネル" }).waitFor();
    // 大会規定のある章では、器の最大量ではなく規定の量を出す（craft/flavor-guide.js の equipmentUse）
    assert.match(await page.locator(".vt-loadout-note").innerText(), /大会規定20g.*15%/s);
    await tap(page, "vt-loadout-ok");
    await page.locator('[data-test="sheet-menu-slot-bowl"]').filter({ hasText: "月白ファンネル" }).waitFor();
    await page.evaluate(() => G.core.flushPendingSave());
    const state = await saved(page);
    assert.deepEqual([state.money, state.kuji.g5000.drawn, state.equip.bowl], [47000, 1, "moon_phunnel"]);
  }, portrait);

  await check("kuji-first-a-reward", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      window.G = { core: await import("./js/core/state.js") };
      const { openShop } = await import("./js/daily/shop.js");
      const state = G.core.newGame();
      Object.assign(state, { phase: "daily", chapter: 3, day: 5, slot: 0, money: 50000 });
      state.flags._kuji_seen = true;
      document.body.dataset.screen = "daily";
      G.done = openShop({ direct: true, branch: "tokyo" });
    });
    await tap(page, "sheet-shop-tab-kuji");
    const catalog = page.locator(".vt-sheet-pane .s-kuji-catalog.s-rank-A");
    const sets = catalog.locator(".s-kuji-catalog-item").filter({ has: page.locator(".s-kj-skin") });
    await stack(page, "g5000", ["moon_phunnel", "skin-azure", "crown_lid", "skin-lime"]);
    for (const [i, name] of ["月白ファンネル", "宵藍セット", "金環リッド", "若草と黄蜂セット"].entries()) {
      await tap(page, "sheet-kuji-g5000-lineup-A");
      await sets.first().waitFor();
      assert.equal(await sets.count(), 4);
      assert.equal(await sets.locator("svg").count(), 8);
      assert.match(await catalog.innerText(), /宵藍セット.*波千鳥.*若草と黄蜂セット.*黄蜂/s);
      assert.equal(await sets.evaluateAll(rows => rows.filter(row => row.classList.contains("s-is-out")).length), Math.floor(i / 2));
      assert.equal(await catalog.locator(".s-kuji-skins").count(), 0);
      await tap(page, "sheet-kuji-lineup-close");
      await tap(page, "sheet-kuji-g5000");
      await tap(page, "kuji-skip");
      const win = page.locator(".kuji-card.reveal.rank-A");
      if (i % 2) {
        // 台の外観と吸い口を一枚の札で見せるセット。
        await win.locator('.kj-art-img img[src*="/served/"]').waitFor();
        await win.locator('.kj-art-img img[src*="/mouthpieces/"]').waitFor();
      } else {
        await win.locator(".kj-art-img img").waitFor();
      }
      assert.doesNotMatch(await win.innerText(), /特典/);
      assert.equal(await win.locator(".kuji-name").textContent(), name);
      assert.equal(await win.locator(".kuji-skin-reward").count(), 0, "機材とセットは別の玉");
      const state = await saved(page);
      assert.deepEqual(state.flags._kuji_tool_skins?.unlocked || {}, i === 0 ? {} : i < 3
        ? { azure: true, seigaiha: true }
        : { azure: true, seigaiha: true, lime: true, torque: true });
      assert.equal(state.owned.includes("moon_phunnel"), true);
      assert.equal(state.owned.includes("crown_lid"), i >= 2);
      await tap(page, "kuji-close");
    }
    await tap(page, "sheet-kuji-g5000-lineup-A");
    await sets.first().waitFor();
    assert.equal(await catalog.locator(".s-kuji-catalog-item.s-is-out .s-kj-skin").count(), 2);
    await tap(page, "sheet-kuji-lineup-close");
    await tap(page, "sheet-shop-leave");
    await page.evaluate(async () => {
      await G.done;
      void (await import("./js/daily/menu.js")).openMenu({ tab: "items", canSave: () => true });
    });

    const group = page.locator('[data-test="sheet-menu-group-shisha"]');
    if (await group.getAttribute("aria-expanded") !== "true") await group.tap();
    const pressed = test => page.locator(`[data-test="${test}"]`).getAttribute("aria-pressed");
    assert.equal(await pressed("skin-hose-default"), "true");
    assert.equal(await pressed("skin-tongs-default"), "true");
    assert.equal(await page.locator(".vt-skins .vt-skin-option").count(), 9, "ホース・トング・マウスピースの標準と所持分だけを並べる");
    await tap(page, "skin-hose-azure");
    assert.equal(await pressed("skin-hose-azure"), "true");
    assert.equal(await pressed("skin-tongs-default"), "true");
    await tap(page, "skin-tongs-lime");
    assert.equal(await pressed("skin-hose-azure"), "true");
    await tap(page, "skin-hose-default");
    assert.equal(await pressed("skin-hose-default"), "true");
    assert.equal(await pressed("skin-tongs-lime"), "true");
    await page.evaluate(() => G.core.flushPendingSave());
    const state = await saved(page);
    assert.deepEqual(state.flags._kuji_tool_skins, { unlocked: { azure: true, seigaiha: true, lime: true, torque: true }, hose: null, tongs: "lime" });
    assert.deepEqual([state.money, state.kuji.g5000.drawn], [38000, 4]);
  }, { ...portrait, pageEntry: portrait.pageEntry + "&verticalOnly=1", viewport: { width: 320, height: 568 } });

  await check("kuji-first-s-reward", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      window.G = { core: await import("./js/core/state.js"), shop: await import("./js/daily/shop.js") };
      const state = G.core.newGame();
      Object.assign(state, { phase: "daily", day: 5, slot: 0, money: 100000 });
      state.met.rio = state.flags._intro_rio = state.flags._kuji_seen = true;
      document.body.dataset.screen = "daily";
    });
    const stock = {};
    for (const [chapter, branch, grade, stands, bonus] of [
      [1, "home", "g1000", ["home_rig_pro"], null],
      [2, "widehanga", "g3000", ["stand_stainless"], null],
      [3, "tokyo", "g5000", [S], ramune],
      [4, "dubai", "g10000", ["stand_custom"], ramune],
      [5, "home", "g20000", ["stand_custom_melty", "stand_custom_tosu", "stand_custom_engraved"], bigRamune],
    ]) {
      await page.evaluate(([chapter, branch]) => {
        G.core.state.chapter = chapter;
        G.done = G.shop.openShop({ direct: true, branch });
      }, [chapter, branch]);
      await tap(page, "sheet-shop-tab-kuji");
      await checkFirstS(page, grade, bonus);
      assert.deepEqual(await page.evaluate(() => G.core.state.ramuneStock), stock, "詳細を見るだけでは受け取らない");
      await stack(page, grade, stands);
      for (const [i, id] of stands.entries()) {
        await tap(page, `sheet-kuji-${grade}`);
        await tap(page, "kuji-skip");
        const card = page.locator(".kuji-card.reveal.rank-S");
        await card.waitFor();
        const reward = card.locator(".kuji-first-s");
        if (bonus && i === 0) {
          await checkRamune(reward, bonus);
          stock[bonus.id] = (stock[bonus.id] || 0) + 1;
        } else assert.equal(await reward.count(), 0, id);
        const state = await saved(page);
        assert(state.owned.includes(id), id);
        assert.deepEqual(state.ramuneStock, stock, `${id}: 初回のみ1個を当選と同時に保存`);
        await tap(page, "kuji-close");
        if (bonus && i === 0) await checkFirstS(page, grade, bonus, true);
      }
      await tap(page, "sheet-shop-leave");
      await page.evaluate(() => G.done);
    }
  }, portrait);

  await check("kuji-top-prize-render-recovery", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      window.G = { core: await import("./js/core/state.js") };
      Object.assign(G.core.config, { mute: true, bgmVolume: 0, seVolume: 0 });
      const { openShop } = await import("./js/daily/shop.js");
      const state = G.core.newGame();
      Object.assign(state, { phase: "daily", chapter: 3, day: 5, slot: 0, money: 50000 });
      state.flags._kuji_seen = true;
      document.body.dataset.screen = "daily";
      G.done = openShop({ branch: "tokyo" });
    });
    await tap(page, "sheet-shop-tab-kuji");
    await page.locator('[data-test="sheet-kuji-g5000"]').waitFor();
    await checkFirstS(page, "g5000", ramune);
    await stack(page, "g5000", [S, C]);
    const { size, lastId, lastSkin } = await page.evaluate(async () => {
      // 残り2玉を金→白にし、必ず月食予告とS・ラストワンの両方の大札を通る。
      const box = G.core.state.kuji.g5000;
      box.order.push(...box.order.splice(0, 2));
      box.drawn = box.order.length - 2;
      const { warmKujiOptics } = await import("./js/motions/kuji-optics.js");
      await warmKujiOptics();
      // 通信失敗だけでなく、取得済みの光が描画時に使えず、粒子用の面も確保できない状態。
      const draw = CanvasRenderingContext2D.prototype.drawImage, get = HTMLCanvasElement.prototype.getContext;
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (this.canvas.classList.contains("kj-lens-film") && image.src?.includes("optical-caustic.webp")) {
          G.lensFailed = true;
          throw new DOMException("image unavailable", "InvalidStateError");
        }
        return draw.call(this, image, ...args);
      };
      HTMLCanvasElement.prototype.getContext = function (...args) {
        if (this.classList.contains("kj-fx-card")) { G.noFx = true; return null; }
        return get.apply(this, args);
      };
      return { size: box.order.length, lastId: box.lastOne.equipId, lastSkin: box.lastOne.skinId };
    });
    await tap(page, "sheet-kuji-g5000-more");
    await page.locator('[data-test="sheet-kuji-g5000-count"]').filter({ hasText: "2連" }).waitFor();
    await tap(page, "sheet-kuji-g5000");
    for (const rank of ["S", "LAST"]) {
      const win = page.locator(`.kj-showcase[data-rank="${rank}"] .kuji-card.rank-${rank}`);
      await win.waitFor({ timeout: 16000 });
      const reward = win.locator(".kuji-first-s");
      if (rank === "S") await checkRamune(reward, ramune);
      else assert.equal(await reward.count(), 0);
      await win.locator(".kuji-close").tap();
    }
    await page.locator(".kuji-multi-panel.kj-complete .kj-done").tap();
    await gone(page, "kuji-multi-reveal");
    assert.deepEqual(await page.evaluate(() => [G.lensFailed, G.noFx]), [true, true]);
    const state = await saved(page);
    assert.deepEqual([state.kuji.g5000.drawn, state.money], [size, 44000]);
    assert.deepEqual(state.ramuneStock, { sugoi_ramune: 1 }, "S賞とC賞の2連で初回特典は1個");
    for (const id of [S, lastId].filter(Boolean)) assert.equal(state.owned.filter(item => item === id).length, 1);
    if (lastSkin) assert.equal(state.flags._kuji_handle_skin?.unlocked?.[lastSkin], true, "ラストワンのハンドルスキンが解放されている");
    await tap(page, "sheet-shop-leave");
    await page.evaluate(() => G.done);
  }, portrait);

  await check("kuji-glass-single", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    for (const rank of ["C", "LAST"]) {
      await page.evaluate(rank => { window.__kuji = window.__remake.dev.motion("garagara-" + rank); }, rank);
      if (rank === "C") await page.locator('[data-test="kuji-crank"]').tap(); // ラストワンは自動で回る
      await page.locator('.mo-garagara[data-phase="spin"]').waitFor();
      assert.equal(await page.locator(".kj-marquee, .kj-call").count(), 0);
      const drum = page.locator(".mo-garagara canvas.kj-glass");
      // 胴の中心付近を縮小して読み、静止画や空の描画面のままになっていないか確かめる。
      const moving = await drum.evaluate(async canvas => {
        const small = document.createElement("canvas");
        small.width = small.height = 32;
        const ctx = small.getContext("2d");
        let before;
        for (let i = 0; i < 120 && canvas.closest('.mo-garagara[data-phase="spin"]'); i++) {
          ctx.clearRect(0, 0, 32, 32);
          ctx.drawImage(canvas, canvas.width / 4, canvas.height / 3, canvas.width / 2, canvas.height / 4, 0, 0, 32, 32);
          const pixels = ctx.getImageData(0, 0, 32, 32).data;
          if (before && pixels.some((v, i) => Math.abs(v - before[i]) > 30)) return true;
          before = pixels;
          await new Promise(requestAnimationFrame);
        }
        return false;
      });
      assert(moving, "回転中に胴の絵が変わる");
      await page.waitForFunction(() => document.querySelector('.mo-garagara[data-phase="drop"]'));
      await page.locator(`.mo-garagara[data-hit="${rank}"][data-count="1"]`).waitFor();
      await page.locator(`.kuji-card.reveal.rank-${rank}`).waitFor();
      await tap(page, "kuji-close");
      await page.evaluate(() => window.__kuji);
    }
  }, portrait);

  await check("kuji-glass-ten-draw", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(async () => {
      const { SE } = await import("./js/core/audio.js");
      window.__stops = 0;
      SE.reelStop = () => { window.__stops++; };
      window.__kuji = window.__remake.dev.motion("garagara-10S");
    });
    await page.locator('.mo-garagara[data-phase="spin"]').waitFor();
    const drum = await page.locator(".mo-garagara canvas.kj-glass").boundingBox();
    assert(Math.abs(drum.x) < 2 && Math.abs(drum.y) < 2 && Math.abs(drum.width - 320) < 2 && Math.abs(drum.height - 568) < 2,
      `縦の描画面が短い画面の四辺に合う ${JSON.stringify(drum)}`);
    const [body, light] = await page.locator(".kj-night-stage").evaluate(stage =>
      [".kj-glass", ".kj-light"].map(selector => stage.querySelector(selector).width));
    assert(Math.abs(body - 320 * 2) <= 1, `抽選器は表示先の画素数に合わせる ${body}`);
    assert(light > 0 && light <= 350, `背景の光は半分の解像度以内で描く ${light}`);
    const skip = page.locator('[data-test="kuji-skip"]');
    assert((await skip.boundingBox()).height >= 40);
    await page.waitForFunction(() => document.querySelector('.mo-garagara[data-hit="S"][data-count="10"]'), null, { timeout: 16000 });
    await skip.tap();
    assert.equal(await page.evaluate(() => window.__stops), 0, "スロットの停止音は使わない");
    await page.locator(".kuji-flip-all").tap();
    assert.equal(await page.locator(".kuji-short.kj-open").count(), 10);
    assert.equal(await page.locator(".kuji-short.rank-S").count(), 1);
    await page.locator(".kj-done").tap();
    await page.evaluate(() => window.__kuji);
    assert.equal(await page.locator("#vt-motion > *").count(), 0);
  }, { ...portrait, viewport: { width: 320, height: 568 } });

  await check("kuji-glass-eleven-cards", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(() => { window.__kuji = window.__remake.dev.motion("garagara-10LAST@g5000"); });
    await page.locator('[data-test="kuji-skip"]').tap();
    await page.locator(".kuji-flip-all").tap();
    const panel = page.locator(".kuji-multi-panel.kj-complete");
    await panel.waitFor();
    assert.equal(await panel.locator(".kuji-short.kj-open").count(), 11);
    assert.equal(await panel.locator(".kuji-short.rank-LAST").count(), 1);
    // 最後の横長の札も、めくっている途中から横スクロールが生じない。
    const excess = await panel.evaluate(async node => {
      let dx = 0;
      do {
        dx = Math.max(dx, node.scrollWidth - node.clientWidth);
        await new Promise(requestAnimationFrame);
      } while (node.getAnimations({ subtree: true }).some(a => a.animationName === "kj-tile-open" && a.playState === "running"));
      return dx;
    });
    assert(excess <= 1, `一覧の右端のはみ出し ${excess}px`);
    const box = await panel.locator(".kj-done").boundingBox();
    assert(box.height >= 40 && box.y + box.height <= 568);
    await panel.locator(".kj-done").tap();
    await page.evaluate(() => window.__kuji);
  }, { ...portrait, viewport: { width: 320, height: 568 } });

  await check("kuji-glass-reduced-motion", async page => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
    await page.evaluate(() => { window.__kuji = window.__remake.dev.motion("garagara-S"); });
    await page.locator(".mo-garagara canvas.kj-glass").waitFor();
    assert.equal(await page.locator('.kj-opening, .kj-fx, [data-test="kuji-crank"], [data-test="kuji-skip"]').count(), 0);
    await page.locator(".kuji-card.reveal.rank-S").waitFor();
    await tap(page, "kuji-close");
    await page.evaluate(() => window.__kuji);
    assert.equal(await page.locator("#vt-motion > *").count(), 0);
  }, { ...portrait, reducedMotion: "reduce" });

  await check("single-full-motion", async page => {
    await setup(page);
    await stack(page, "g5000", [C]);
    await tap(page, "kuji-g5000");
    // 回っているあいだ: 舞台と粒子の層と SKIP があり、札はまだ無い
    await page.locator('.mo-garagara[data-mode="single"]').waitFor();
    await page.locator(".mo-garagara canvas.kj-fx").waitFor();
    // 舞台は今いる店の背景を写したもの。道具は1つずつ別の部品で、描いた絵（#3228・remake/img/ui/kuji/）を使う
    assert.equal(await page.locator(".mo-garagara .kj-bg .kj-bg-img").count(), 1, "後ろにその店の背景");
    for (const part of ["drum", "frame", "base", "handle", "tray", "counter", "sign", "bell"]) {
      assert((await page.locator(`.mo-garagara .kj-part[data-part="${part}"]`).count()) >= 1, `部品 ${part}`);
    }
    // 絵が読み込めて、下絵に戻っていない（読み込めなかった部品は data-art="sketch" になる）
    await page.waitForFunction(() => [...document.querySelectorAll(".mo-garagara .kj-part img")].every((img) => img.complete), null, { timeout: 8000 });
    const art = await page.locator(".mo-garagara .kj-part").evaluateAll((parts) => parts.map((n) => ({ part: n.dataset.part, art: n.dataset.art,
      loaded: !!n.querySelector("img")?.naturalWidth })));
    for (const part of ["drum", "frame", "base", "handle", "tray", "counter", "sign", "bell"]) {
      const found = art.filter((x) => x.part === part);
      assert(found.length && found.every((x) => x.art === "painted" && x.loaded), `描いた絵の ${part}: ${JSON.stringify(found)}`);
    }
    // 脚の足先は、手前の2本も奥の2本も土台の天板に載っている（2026-11-11 オーナー「台と足の位置がズレてる」: 奥の足先が板の外に浮いていた）。
    // 絵の中の位置: 脚の足先は左右 8.2%〜91.7%・下端 99.1%、土台の天板は上から 72.8%（奥の辺は左右 7.5% ずつ内側）
    const rig = await page.evaluate(() => Object.fromEntries([["base", ".kj-base"], ["near", ".kj-frame:not(.kj-frame-far)"], ["far", ".kj-frame-far"]]
      .map(([key, sel]) => { const r = document.querySelector(`.mo-garagara ${sel}`).getBoundingClientRect(); return [key, { x: r.x, y: r.y, w: r.width, h: r.height }]; })));
    const face = rig.base.h * 0.728;
    for (const [name, leg] of [["手前の脚", rig.near], ["奥の脚", rig.far]]) {
      const foot = leg.y + leg.h * 0.991, depth = (foot - rig.base.y) / face; // 0＝天板の奥の辺、1＝手前の辺
      assert(depth > 0.1 && depth < 0.9, `${name}の足先が天板の上（奥0〜手前1 の ${depth.toFixed(2)}）`);
      const inset = rig.base.w * 0.075 * (1 - depth); // その奥行きでの天板の左右の端
      assert(leg.x + leg.w * 0.082 > rig.base.x + inset + 4, `${name}の左の足先が天板の内側`);
      assert(leg.x + leg.w * 0.917 < rig.base.x + rig.base.w - inset - 4, `${name}の右の足先が天板の内側`);
    }
    // 抽選器は店のくじごとの見た目（GCH16）。東京店の上級機材くじ＝マホガニーと真鍮（brass）。黒板にはそのくじの名前
    assert.equal(await page.locator(".mo-garagara").getAttribute("data-look"), "brass");
    assert.match(await page.locator('.mo-garagara .kj-part[data-part="drum"] img').getAttribute("src"), /garagara-drum-brass\.webp$/);
    assert.equal(await page.locator(".mo-garagara .kj-sign-title").innerText(), "上級機材くじ");
    // 後ろの光の層と、回転でぶれた胴の絵がある（GCH17）
    assert.equal(await page.locator(".mo-garagara canvas.kj-light").count(), 1, "後ろの光の層");
    assert.equal(await page.locator('.mo-garagara .kj-part[data-part="drum-blur"]').count(), 1, "回転のぶれ");
    assert.equal(await page.locator(".kuji-card.reveal").count(), 0, "札はガラガラのあとに開く");
    assert((await page.locator('[data-test="kuji-skip"]').boundingBox()).height >= 40);
    await page.locator(".kuji-card.reveal.rank-C").waitFor({ timeout: 9000 });
    assert.match(await page.locator(".kuji-card.reveal").innerText(), /C賞\s*ライム（20g）/);
    assert.equal(await page.locator(".kuji-card.reveal .kj-banner").count(), 0, "大当たりの帯はS賞だけ");
    assert((await page.locator(".kuji-card.reveal .kj-art").locator("img, .kj-gift").count()) >= 1, "景品の絵（無ければ包み）が載る");
    // 札の地は描いた絵（C賞は白い箔の札）
    assert.match(await page.locator(".kuji-card.reveal").evaluate((n) => getComputedStyle(n).backgroundImage), /img\/ui\/kuji\/card-c\.webp/);
    await page.locator(".mo-garagara").waitFor({ state: "detached" });
    assert.equal(await page.locator('[data-test="kuji-reveal"]').getAttribute("data-rank"), "C");
    await tap(page, "kuji-reveal");
    await gone(page, "kuji-reveal");
    const save = await saved(page);
    assert.equal(save.kuji.g5000.drawn, 1); assert.equal(save.money, 497000); // 東京店は1回3,000円（KJ15）
  });
  await check("single-skip-top-prize", async page => {
    await setup(page);
    await stack(page, "g5000", [S]);
    await tap(page, "kuji-g5000");
    await tap(page, "kuji-skip");
    // SKIP を押した同じタップで札まで閉じない
    await page.locator(".kuji-card.reveal.rank-S").waitFor({ timeout: 1500 });
    await page.locator(".mo-garagara").waitFor({ state: "detached" });
    await page.waitForTimeout(250);
    assert.equal(await page.locator('[data-test="kuji-reveal"]').count(), 1);
    const card = page.locator(".kuji-card.reveal");
    assert.match(await card.innerText(), /S賞[\s\S]*くるみ材と真鍮の台/);
    assert.equal(await card.locator(".kj-banner").innerText(), "大当たり");
    assert.equal(await card.locator(".kuji-dupe").count(), 0);
    assert.equal(await page.locator(".kuji-overlay canvas.kj-fx-card").count(), 1, "札の光の粒");
    await tap(page, "kuji-close");
    await gone(page, "kuji-reveal");
    assert((await saved(page)).owned.includes("stand_walnut"));
  });
  await check("last-one-follows", async page => {
    await setup(page);
    // 上級機材くじ（40枚）の最後の1枚: 札を閉じると、もう一度回ってラストワン賞
    await page.evaluate(() => { const box = G.core.state.kuji.g5000; box.drawn = box.order.length - 1; });
    await page.locator('[data-tab="sell"]').click(); await page.locator('[data-tab="kuji"]').click();
    await tap(page, "kuji-g5000");
    await tap(page, "kuji-skip");
    await page.locator(".kuji-card.reveal").waitFor();
    assert.equal(await page.locator(".kuji-card.reveal.rank-LAST").count(), 0);
    await tap(page, "kuji-reveal");
    await page.locator('.mo-garagara[data-mode="single"]').waitFor();
    await tap(page, "kuji-skip");
    await page.locator(".kuji-card.reveal.rank-LAST").waitFor();
    assert.match(await page.locator(".kuji-card.reveal.rank-LAST").innerText(), /ラストワン賞[\s\S]*宵環/);
    assert.equal(await page.locator(".kuji-card").count(), 1, "前の札は片付いている");
    await tap(page, "kuji-reveal");
    await gone(page, "kuji-reveal");
    assert.equal((await saved(page)).flags._kuji_handle_skin?.unlocked?.yoikan, true, "ラストワンで宵環が解放される");
  });
  // GCH16: 抽選器は店のくじごとに素材が変わる（上の店ほど豪華）。開発用のプレビュー（景品は渡さない）で5種類を順に見る
  await check("machine-look-per-kuji", async page => {
    await setup(page);
    const LOOKS = [["g1000", "walnut", "シーシャくじ"], ["g3000", "steel", "機材くじ"], ["g5000", "brass", "上級機材くじ"], ["g10000", "marble", "特注台くじ"], ["g20000", "lacquer", "限定台くじ"]];
    for (const [grade, look, title] of LOOKS) {
      await page.evaluate(async spec => { (await import("./js/daily/kuji.js")).previewReveal(spec); }, `C@${grade}`);
      const stage = page.locator(`.mo-garagara[data-look="${look}"]`);
      await stage.waitFor();
      assert.equal(await stage.locator(".kj-sign-title").innerText(), title, `${grade} の黒板`);
      await page.waitForFunction(() => [...document.querySelectorAll(".mo-garagara .kj-part img, .mo-garagara .kj-gem")].every((img) => img.complete), null, { timeout: 8000 });
      const parts = await stage.locator(".kj-part").evaluateAll((nodes) => nodes.map((n) => ({ part: n.dataset.part, art: n.dataset.art,
        src: n.querySelector("img")?.getAttribute("src") || "", loaded: !!n.querySelector("img")?.naturalWidth })));
      for (const part of ["drum", "drum-blur", "frame", "base", "handle", "tray"]) {
        const found = parts.filter((x) => x.part === part);
        assert(found.length && found.every((x) => x.art === "painted" && x.loaded), `${look} の ${part} が絵で出る: ${JSON.stringify(found)}`);
        // 本店（walnut）は元の絵、ほかは色替えした絵（garagara-<部品>-<見た目>.webp）
        const want = look === "walnut" ? new RegExp(`garagara-${part}\\.webp$`) : new RegExp(`garagara-${part}-${look}\\.webp$`);
        assert(found.every((x) => want.test(x.src)), `${look} の ${part} の絵: ${found.map((x) => x.src)}`);
      }
      // 軸の宝石は上の2つ（ドバイ店・限定台くじ）だけ
      const gems = await stage.locator(".kj-gem").evaluateAll((nodes) => nodes.map((n) => n.naturalWidth > 0));
      assert.deepEqual(gems, ["marble", "lacquer"].includes(look) ? [true] : [], `${look} の宝石`);
      await tap(page, "kuji-skip");
      await page.locator(".kuji-card.reveal.rank-C").waitFor();
      await page.locator(".mo-garagara").waitFor({ state: "detached" });
      await page.waitForTimeout(250);
      await tap(page, "kuji-reveal");
      await gone(page, "kuji-reveal");
    }
  });
  // GCH17: 玉が出る前の予告。蓋の光が、賞が上がるたびに一段ずつ色を上げる（A賞は 白 → 青 → 赤 で止まり、金までは上がらない）
  await check("tease-steps-up-to-the-rank", async page => {
    await setup(page);
    const colors = await page.evaluate(async () => {
      (await import("./js/daily/kuji.js")).previewReveal("A@g5000");
      const seen = [];
      await new Promise((done) => {
        const watch = () => {
          const stage = document.querySelector(".mo-garagara"), glow = stage?.querySelector(".kj-exit-glow");
          if (glow && Number(glow.style.opacity) > 0.05) { const c = glow.style.getPropertyValue("--kj-halo"); if (seen.at(-1) !== c) seen.push(c); }
          if (!stage && seen.length) done(); else requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      });
      return seen;
    });
    assert.deepEqual(colors, ["#ffffff", "#4f9bff", "#ff5a4e"], "A賞の予告は 白 → 青 → 赤");
    await page.locator(".kuji-card.reveal.rank-A").waitFor();
    await tap(page, "kuji-reveal");
    await gone(page, "kuji-reveal");
  });
  await check("ten-pull-showcase-and-grid", async page => {
    await setup(page, { owned: ["lotos_plus"] });
    await stack(page, "g5000", [B, S, A, C, "biscuit", B, ...otherLeaves]); // A＝ロートスプラスHMD（持っているので中古買い取り）
    await drawN(page, "g5000", 10);
    await page.locator('.mo-garagara[data-mode="multi"]').waitFor();
    assert.equal(await page.locator(".kuji-multi-panel.kj-wait").count(), 1, "結果はガラガラのあと");
    await tap(page, "kuji-skip");
    await page.locator(".kuji-multi-panel.kj-in").waitFor();
    assert.equal(await page.locator(".kuji-short").count(), 10);
    assert((await page.locator(".kuji-short.kuji-facedown").count()) >= 8, "玉の載った伏せた札から始まる");
    // 2枚目がS賞: 1枚ずつ大きく見せ、タップで一覧へ戻る
    const show = page.locator('[data-test="kuji-showcase"]');
    await show.waitFor({ timeout: 6000 });
    assert.match(await show.locator(".kuji-card.reveal.rank-S").innerText(), /大当たり[\s\S]*S賞[\s\S]*くるみ材と真鍮の台/);
    assert.equal(await page.locator(".kuji-short.rank-S.kuji-facedown").count(), 1, "見せ場のあいだ、一覧のS賞はまだ伏せている");
    await show.click({ position: { x: 24, y: 24 } });
    await show.waitFor({ state: "detached" });
    await page.locator(".kuji-multi-panel.kj-complete").waitFor({ timeout: 9000 });
    assert.equal(await page.locator(".kuji-short.kuji-facedown").count(), 0);
    assert.equal(await page.locator('[data-test="kuji-flip-all"]').count(), 0);
    assert.deepEqual(await page.locator(".kuji-short .kuji-rank").allTextContents(), ["B賞", "S賞", "A賞", "C賞", "C賞", "B賞", "C賞", "C賞", "C賞", "C賞"]);
    assert.match(await page.locator(".kuji-short.rank-A .kuji-dupe").innerText(), /同\s*7,000円/);
    assert.equal(await page.locator(".kuji-short .kj-art").locator("img, .kj-gift").count() >= 10, true);
    // 10枚がスクロールなしで一度に見える。札の開く動き（はね返りで一瞬大きくなる）が終わってから測る（CI の重い時に動きの途中を測らない）
    await page.locator(".kuji-multi-panel").evaluate(panel => Promise.all(panel.getAnimations({ subtree: true })
      .filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    const fits = await page.locator(".kuji-multi-panel").evaluate(panel => panel.scrollHeight <= panel.clientHeight + 1 && panel.scrollWidth <= panel.clientWidth + 1);
    assert(fits, "10枚の結果がパネルに収まる");
    await page.locator(".kuji-multi-panel .kj-done").click();
    await gone(page, "kuji-multi-reveal");
    const save = await saved(page);
    assert.equal(save.kuji.g5000.drawn, 10); assert.equal(save.money, 500000 - 30000 + 7000);
  });
  await check("ten-pull-flip-all", async page => {
    await setup(page);
    await stack(page, "g5000", tokyoTen);
    await drawN(page, "g5000", 10);
    await tap(page, "kuji-skip");
    // 結果のボタンは、くじの木と真鍮の見た目（共通の紙とラベンダーのボタンのままにしない。LK22）
    const ink = (selector) => page.locator(selector).evaluate((node) => getComputedStyle(node).color);
    assert.equal(await ink('[data-test="kuji-flip-all"]'), "rgb(246, 239, 224)", "すべてめくるは木の面に生成りの文字");
    assert.equal(await ink(".kuji-multi-panel .kj-done"), "rgb(47, 28, 17)", "結果を閉じるは真鍮の面に濃い茶の文字");
    await tap(page, "kuji-flip-all");
    await page.locator(".kuji-multi-panel.kj-complete").waitFor();
    assert.equal(await page.locator(".kuji-short.kuji-facedown").count(), 0);
    assert.match(await page.locator(".kuji-short.rank-A .kuji-name").innerText(), /紅炎アマバースト/);
    assert.equal(await page.locator('[data-test="kuji-showcase"]').count(), 0, "すべてめくるはS賞の見せ場も飛ばす");
    await page.locator(".kuji-multi-panel .kj-done").click();
    await gone(page, "kuji-multi-reveal");
  });
  await check("touch-sizes", async page => {
    await setup(page);
    const k = await page.locator("#stage").evaluate(stage => stage.getBoundingClientRect().width / stage.offsetWidth);
    const real = async (selector, read) => (await page.locator(selector).first().evaluate(read)) * k;
    // 連続（ラストワン賞込みで11枚）: SKIP と札の文字とボタンが実寸で小さすぎない
    await page.evaluate(() => { const box = G.core.state.kuji.g5000; box.drawn = box.order.length - 10; });
    await page.locator('[data-tab="sell"]').click(); await page.locator('[data-tab="kuji"]').click();
    await setCount(page, "g5000", 10);
    const ten = page.locator('[data-test="kuji-g5000"]');
    await ten.scrollIntoViewIfNeeded(); await ten.click();
    assert((await page.locator('[data-test="kuji-skip"]').boundingBox()).height >= 39.5, "SKIP は実寸40px以上");
    await tap(page, "kuji-skip");
    await tap(page, "kuji-flip-all");
    await page.locator(".kuji-multi-panel.kj-complete").waitFor();
    assert.equal(await page.locator(".kuji-short").count(), 11);
    assert((await real(".kuji-short .kuji-name", node => parseFloat(getComputedStyle(node).fontSize))) >= 11.9, "札の景品名は実寸12px以上");
    assert((await real(".kuji-short.rank-LAST .kuji-rank", node => parseFloat(getComputedStyle(node).fontSize))) >= 11.9);
    assert((await page.locator(".kj-done").boundingBox()).height >= 39.5);
    const sideways = await page.locator(".kuji-multi-panel").evaluate(panel => panel.scrollWidth <= panel.clientWidth + 1);
    assert(sideways, "横にはみ出さない");
    await page.locator(".kj-done").scrollIntoViewIfNeeded(); await page.locator(".kj-done").click();
    await gone(page, "kuji-multi-reveal");
    // 1回引き: 札が画面に収まり、説明はスマホでは出さない（#2729）。東京店のくじは1種類なので、引き切った箱を引く前へ戻して使う
    await stack(page, "g5000", [S]);
    await page.evaluate(() => { G.core.state.kuji.g5000.emptyDay = null; });
    await page.locator('[data-tab="sell"]').click(); await page.locator('[data-tab="kuji"]').click();
    await setCount(page, "g5000", 1); // 選んだ回数は画面を開き直しても残るので、1回へ戻す
    const one = page.locator('[data-test="kuji-g5000"]');
    await one.scrollIntoViewIfNeeded(); await one.click();
    await tap(page, "kuji-skip");
    const card = page.locator(".kuji-card.reveal");
    await card.waitFor();
    await page.waitForTimeout(900); // 札が開き切るまで
    const box = await card.boundingBox(), view = page.viewportSize();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height, `札が画面に収まる ${JSON.stringify(box)}`);
    assert(await card.locator(".kuji-desc").isHidden());
    assert((await real(".kuji-card.reveal .kuji-name", node => parseFloat(getComputedStyle(node).fontSize))) >= 13.9);
    assert((await page.locator('[data-test="kuji-close"]').boundingBox()).width >= 39.5);
    await tap(page, "kuji-close");
    await gone(page, "kuji-reveal");
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await check("reduced-motion", async page => {
    await setup(page);
    await stack(page, "g5000", tokyoTen);
    await tap(page, "kuji-g5000");
    // 止まった抽選器を短く見せてから札。粒子と SKIP は出さない
    await page.locator(".mo-garagara").waitFor();
    assert.equal(await page.locator("canvas.kj-fx").count(), 0);
    assert.equal(await page.locator('[data-test="kuji-skip"]').count(), 0);
    await page.locator(".kuji-card.reveal.rank-S").waitFor();
    assert.equal(await page.locator("canvas.kj-fx").count(), 0);
    await tap(page, "kuji-reveal");
    await gone(page, "kuji-reveal");
    await drawN(page, "g5000", 5);
    await page.locator(".kuji-multi-panel.kj-in").waitFor();
    await page.locator(".kuji-multi-panel.kj-complete").waitFor();
    assert.equal(await page.locator(".kuji-short").count(), 5);
    assert((await saved(page)).owned.includes("flare_amaburst"));
    await page.locator(".kuji-multi-panel .kj-done").click();
    await gone(page, "kuji-multi-reveal");
  }, { reducedMotion: "reduce" });
});
