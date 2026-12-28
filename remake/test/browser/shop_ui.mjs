// #505: 本番UIから購入・案内・行動枠・セーブ境界を検証する。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { suite, assertFits, baseURL } from "./support.mjs";

async function setup(page, values = {}) {
  await page.evaluate(async values => {
    window.S = { core: await import("./js/core/state.js"), shop: await import("./js/daily/shop.js"),
      ui: await import("./js/core/ui.js"), data: await import("./js/core/data.js"),
      hud: await import("./js/daily/hud.js"), transitions: await import("./js/core/transitions.js") };
    const s = S.core.newGame(); Object.assign(s, { phase: "daily", day: 5, slot: 0, money: 12800, stamina: 100 }, values);
    s.flavorStock = { mint: 15, double_apple: 50, vanilla: 20 }; s.flavors = Object.keys(s.flavorStock);
    S.ui.clearScreen(); S.hud.initHud({}); S.hud.showHud();
    await S.ui.setBg(S.data.bgUrl("bg_osu_map_day"), { instant: true });
    S.open = (opts = {}) => { S.result = "pending"; S.promise = S.shop.openShop(opts).then(r => { S.result = r; }); };
  }, values);
}
async function open(page, opts = {}) {
  await page.evaluate(opts => S.open(opts), opts);
  if (!opts.errand) await page.locator('[data-test="shop-enter"]').click();
  await page.locator('.shop-tabs').waitFor();
}
const HEAVEN = ['mint', 'double_apple', 'blueberry', 'strawberry', 'pineapple', 'lemon', 'orange', 'grape', 'watermelon', 'cinnamon'];
const REMAINING = ['vanilla', 'coconut', 'mango', 'peach', 'melon', 'banana', 'rose', 'lychee'];
const ADOPTED = [...HEAVEN, ...REMAINING];
const CHARACTER_CARTONS = ['cola', 'raspberry', 'gum_cinnamon', 'bombshell'];
// 12/14採用の箱絵。商品IDごとに、売り場と詳細の両方を実際の配信先と照合する。
const CARTONS = {
  'af-master': [...HEAVEN, 'vanilla', 'coconut', 'mango', 'peach', 'banana', 'rose', 'cardamom', 'gum_cinnamon', 'grapefruit', 'chamomile'],
  dobaj: ['melon', 'lavender', 'cola', 'cotton_candy', 'honey'],
  afsahr: ['lychee', 'raspberry', 'bombshell'],
  fuwari: ['lemongrass'],
};
const cartonPaths = Object.fromEntries(Object.entries(CARTONS).flatMap(([folder, ids]) =>
  ids.map(id => [id, `/img/shop/${folder}/${id}.webp`])));
const HMD = ['tanukish_lid', 'amaburst_hms']; // 2026-11-11 オーナー採用の絵（#2741）。絵が無いときの「HMD」の札は equipment-art-fallback で見る
const artifacts = path.resolve(process.env.ARTIFACT_DIR || '.codex/artifacts/remake-browser');
fs.mkdirSync(artifacts, { recursive: true });
const capture = (page, name) => page.screenshot({ path: path.join(artifacts, `shop-art-${name}.png`) });
const tap = (page, test) => page.locator(`[data-test="${test}"]`).click();
const snapshot = page => page.evaluate(() => ({ money: S.core.state.money, stock: S.core.state.flavorStock, slot: S.core.state.slot, stamina: S.core.state.stamina }));

await suite("shop-ui", async check => {
  const selected = process.env.TEST_CASES?.split(",");
  const run = (name, body, options = {}) => !selected || selected.includes(name) ? check(name, body, { reducedMotion: "reduce", ...options }) : Promise.resolve();
  await run("portrait-shop-without-hidden-counter", async page => {
    await page.evaluate(async () => {
      const { newGame } = await import("./js/core/state.js");
      const { openShop } = await import("./js/daily/shop.js");
      Object.assign(newGame(), { phase: "daily", chapter: 5, day: 5, slot: 0, money: 30000,
        flavorStock: { mint: 0 }, goods: [{ name: "くじの小物", sell: 6000 }] });
      void openShop();
    });
    const press = id => page.locator(`[data-test="sheet-${id}"]`).tap();
    const shop = page.locator("#screen > .shop-paper:not(.done)");
    const box = page.locator("#modal.show > .modal-box.shop-dialog");
    const noCopy = async marker => {
      assert.equal(await marker.evaluate(node => node.childElementCount), 0);
      assert.equal(await page.locator("#stage").evaluate(node => node.getClientRects().length), 0);
    };
    await page.locator('[data-test="sheet-shop-enter"]').waitFor();
    await noCopy(shop);
    await press("shop-enter");
    await page.locator('[data-test="sheet-buy-strawberry"]').waitFor();
    assert.equal(await page.locator('[data-test="sheet-buy-afsahr_strawberry"]').count(), 0);
    await page.locator(".s-shop-filter").filter({ hasText: "刺激" }).tap();
    await press("detail-mint");
    await page.locator(".s-flavor-guide-more button").tap();
    await page.locator('[data-test="sheet-shop-flavor-guide"]').waitFor();
    await noCopy(box);
    await press("shop-detail-close");
    await press("buy-mint");
    await page.locator('[data-test="sheet-quantity-mint"]').filter({ hasText: /^1$/ }).waitFor();
    await press("shop-summary");
    await page.locator('[data-test="vt-shop-clear"]').waitFor();
    await noCopy(box);
    assert.equal(await page.evaluate(() => window.__remake.state.money), 30000);
    await page.locator(".vt-choice").filter({ hasText: "一覧に戻る" }).tap();
    await press("shop-checkout");
    assert.deepEqual(await page.evaluate(() => {
      const { money, flavorStock } = window.__remake.state;
      return [money, flavorStock.mint];
    }), [28300, 50]);
    await press("shop-tab-kuji");
    const draw = page.locator('[data-test="sheet-kuji-g20000"]');
    assert(await draw.isEnabled());
    // タブを替えてから次の描画までの間に、まだ画面に残る旧売り場のボタンを押しても購入しない。
    assert.deepEqual(await draw.evaluate(button => {
      document.querySelector('[data-test="sheet-shop-tab-sell"]').click();
      button.click();
      const { money, kuji } = window.__remake.state;
      return [money, kuji.g20000.drawn];
    }), [28300, 0]);
    await page.locator(".s-shop-row").filter({ hasText: "くじの小物" }).getByRole("button").tap();
    await page.locator('[data-test="vt-shop-sell-confirm"]').tap();
    await page.locator('[data-test="sheet-shop-leave"]').waitFor();
    await noCopy(shop);
    assert.deepEqual(await page.evaluate(() => {
      const { money, goods } = window.__remake.state;
      return [money, goods.length];
    }), [34300, 0]);
    await press("shop-leave");
    await shop.waitFor({ state: "detached" });
  }, {
    pageEntry: baseURL + (baseURL.includes("?") ? "&" : "?") + "look=vertical&verticalOnly=1",
    pageReadySelector: '[data-test="vt-title-new"]',
    viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2,
  });

  for (const [width, height] of [[1280, 720], [844, 390], [740, 320]]) {
    const touch = width < 1280;
    await run(`catalog-scroll-${width}x${height}`, async page => {
      await setup(page);
      await open(page);
      const list = page.locator('.shop-body');
      const rows = list.locator('.shop-row.product');
      const checkout = page.locator('[data-test="shop-checkout"]');
      const footer = await checkout.boundingBox();

      for (const tab of ['flavor', 'equip']) {
        if (tab === 'equip') await page.locator('[data-tab="equip"]').click();
        const layout = await list.evaluate(list => {
          const view = list.getBoundingClientRect();
          const cards = [...list.querySelectorAll('.shop-row.product')];
          const fits = (inner, outer) => inner.left >= outer.left - 1 && inner.right <= outer.right + 1
            && inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
          const clipped = cards.flatMap(card => {
            const bounds = card.getBoundingClientRect();
            const parts = card.querySelectorAll('.shop-main b, .shop-feature-tags, .shop-stock, .shop-price, .shop-owned, .shop-quantity');
            return [...parts].filter(part => {
              if (!part.textContent.trim()) return false;
              const text = document.createRange();
              text.selectNodeContents(part);
              const box = part.getBoundingClientRect();
              const content = text.getBoundingClientRect();
              return !fits(box, bounds) || !fits(content, bounds)
                || content.left < box.left - 1 || content.right > box.right + 1;
            }).map(part => part.textContent);
          });
          return {
            visible: cards.filter(card => fits(card.getBoundingClientRect(), view)).length,
            vertical: list.scrollHeight > list.clientHeight,
            horizontal: list.scrollWidth > list.clientWidth + 1,
            clipped,
          };
        });
        assert(layout.visible >= 2 && layout.visible <= 3, `${tab}: ${layout.visible} complete cards at first`);
        assert(layout.vertical && !layout.horizontal, `${tab}: only vertical scrolling is needed`);
        assert.deepEqual(layout.clipped, [], `${tab}: all names, tags, stock, prices and quantities fit`);
        if (tab === 'flavor') {
          const view = await list.boundingBox();
          const x = view.x + view.width / 3;
          const y = view.y + view.height * .8;
          if (touch) {
            const input = await page.context().newCDPSession(page);
            await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            for (let step = 1; step <= 5; step++) {
              await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - view.height * .12 * step }] });
            }
            await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await input.detach();
          } else {
            await page.mouse.move(x, y);
            await page.mouse.wheel(0, view.height);
          }
          await page.waitForFunction(() => document.querySelector('.shop-body').scrollTop > 0);
        }
        await list.focus();
        await page.keyboard.press('End');
        await page.waitForFunction(() => {
          const list = document.querySelector('.shop-body');
          return list.scrollHeight - list.clientHeight - list.scrollTop <= 1;
        });
        await assertFits(page, '.shop-row.product:last-child');
        assert.deepEqual(await checkout.boundingBox(), footer, 'Checkout stays fixed on screen');
      }

      await page.locator('[data-tab="flavor"]').click();
      const last = rows.last();
      const add = last.locator('.shop-step.plus');
      const id = (await add.getAttribute('data-test')).slice('buy-'.length);
      await last.scrollIntoViewIfNeeded();
      const before = await snapshot(page);
      if (touch) await add.tap(); else await add.click();
      assert.equal((await snapshot(page)).money, before.money);
      if (touch) await checkout.tap(); else await checkout.click();
      const after = await snapshot(page);
      assert(after.money < before.money);
      assert.equal(after.stock[id], (before.stock[id] || 0) + 50);
    }, { viewport: { width, height }, isMobile: touch, hasTouch: touch });
  }
  await run('af-vanilla-stock-and-craft-art', async page => {
    await setup(page);
    await page.evaluate(() => { S.core.save(); S.core.newGame(); S.core.load(); });
    assert.equal((await snapshot(page)).stock.vanilla, 20, 'Saved vanilla stock keeps its ID and grams');
    await open(page);
    assert.match(await page.locator('[data-test="detail-vanilla"] b').innerText(), /^AH バニラ/);
    await tap(page, 'buy-vanilla'); await tap(page, 'shop-checkout');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    assert.equal(saved.flavorStock.vanilla, 70);
    assert.equal(saved.money, 11100);
    const source = await page.evaluate(async () => {
      const art = S.shop.flavorPackageArt('vanilla');
      S.ui.showScreen(art);
      const image = art.querySelector('img'); await image.decode();
      return { url: image.src, width: image.naturalWidth, maker: S.data.DB.flavorById.vanilla.maker };
    });
    assert(source.url.endsWith(cartonPaths.vanilla));
    assert.equal(source.width, 512); assert.equal(source.maker, 'af');
  });
  for (const [platform, options] of [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await run(`${platform}-product-art-legacy-save`, async page => {
      await setup(page);
      // A real pre-gram-inventory save: viewing art must not rewrite it.
      await page.evaluate(() => {
        const old = { schema: 5, chapter: 1, phase: "daily", day: 1, slot: 0,
          money: 12800, stamina: 100, seed: 1234, weatherSeed: 4,
          stats: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 },
          owned: ['silicone_bowl', 'lotos_hagal', 'flat_charcoal', 'hagal_80beat'],
          equip: { bowl: 'silicone_bowl', hms: 'lotos_hagal', charcoal: 'flat_charcoal' },
          flags: { _qa_art_legacy: true, _qa_unrelated_story: 'keep' }, flavors: ["mint", "lemon"] };
        S.legacyRaw = JSON.stringify(old);
        localStorage.setItem(S.core.SAVE_KEY, S.legacyRaw);
        S.core.load();
      });
      // #3491: 地元の店は入るたびに店頭の応対を読む（初対面の旧セーブでは凛想さんの名乗りと面識が付く）。
      // 応対を読み終えた入口で控えを取り、売り場で絵を見るだけでは状態もセーブも書き換えないことを確かめる。
      await page.evaluate(() => S.open());
      await page.locator('[data-test="shop-enter"]').waitFor();
      const before = await page.evaluate(() => JSON.stringify(S.core.state));
      await page.locator('[data-test="shop-enter"]').click();
      await page.locator('.shop-tabs').waitFor();
      const mapping = await page.evaluate(async () => Object.keys({ ...(await import('./js/daily/shop-art.js')).SHOP_ART,
        ...(await import('./js/daily/shop-art-remaining.js')).REMAINING_SHOP_ART }));
      assert.deepEqual(mapping.sort(), [...ADOPTED].sort());
      const decodeRows = async expected => {
        assert.equal(await page.locator('.shop-row.product').count(), expected);
        const rows = await page.locator('.shop-row.product .shop-product-art').evaluateAll(async nodes => Promise.all(nodes.map(async node => {
          const image = node.querySelector('img');
          const painted = [node, ...node.querySelectorAll('*')].find(n => getComputedStyle(n).backgroundImage !== 'none');
          const url = image?.src || painted && getComputedStyle(painted).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
          if (!url) return { id: node.dataset.productArt, text: node.textContent.trim() };
          const decoded = new Image(); decoded.src = url; await decoded.decode();
          return { id: node.dataset.productArt, url, width: decoded.naturalWidth, height: decoded.naturalHeight,
            kind: node.classList.contains('generated') ? 'generated' : node.classList.contains('botanical') ? 'botanical' : 'existing' };
        })));
        for (const row of rows.filter(row => row.url)) {
          assert(row.width > 0 && row.height > 0, JSON.stringify(row));
          assert.equal((await page.request.get(row.url)).status(), 200, row.url);
        }
        return rows;
      };
      const firstDay = await decodeRows(25);
      // 初売りを移した4品も第5章の地元店で同じ箱絵を使う。
      const later = await page.evaluate(async () => {
        const shelf = S.shop.homeShopFlavors({ chapter: 5, day: 1 });
        return Promise.all(["pineapple", "raspberry", "melon", "watermelon"].map(async id => {
          if (!shelf.includes(id)) throw new Error(id);
          const art = S.shop.flavorPackageArt(id);
          const image = art.querySelector("img");
          await image.decode();
          return { id, url: image.src, width: image.naturalWidth, height: image.naturalHeight,
            kind: art.classList.contains("generated") ? "generated" : "existing" };
        }));
      });
      const flavors = [...firstDay, ...later];
      const generatedIds = new Set(flavors.filter(row => row.kind === 'generated').map(row => row.id));
      for (const id of [...ADOPTED, ...CHARACTER_CARTONS]) assert(generatedIds.has(id), `${id} has generated carton art`);
      assert.deepEqual(flavors.filter(row => row.kind === 'botanical').map(row => row.id), []);
      assert.equal(new Set(flavors.filter(row => ADOPTED.includes(row.id)).map(row => row.url)).size, 18, 'Adopted flavor cartons remain distinct');
      assert.deepEqual([...generatedIds].sort(), Object.keys(cartonPaths).sort());
      for (const row of flavors) {
        assert(row.url.endsWith(cartonPaths[row.id]), row.url);
        assert.deepEqual([row.width, row.height], [512, 512], row.id);
      }
      for (const id of await page.evaluate(() => S.shop.homeShopFlavors(S.core.state))) {
        const button = page.locator(`[data-test="detail-${id}"]`);
        // 一覧では2社を略し、旧セーブでも商品IDと採用済みの絵はそのまま使う。
        const expectedName = await page.evaluate(id => {
          const item = S.data.DB.flavorById[id];
          return (item.short_name || item.name).replace(/^アフサール /, 'AS ');
        }, id);
        assert.equal(await button.locator('b').innerText(), `${expectedName} 1箱（50g）`);
        await button.scrollIntoViewIfNeeded();
        // Every carton is recorded in its real list and detail context.
        await capture(page, `${platform}-list-${id}`);
        await button.click();
        const detail = page.locator(`.shop-detail [data-product-art="${id}"]`);
        await detail.waitFor();
        assert((await detail.locator('img').getAttribute('src')).endsWith(cartonPaths[id]), id);
        if (id === 'mint' || id === 'lychee') {
          assert.equal(await page.locator('.modal-box.shop-dialog h3').innerText(),
            id === 'mint' ? 'アルファーヘブン ミント' : 'アフサール ライチ');
        }
        await page.waitForFunction(() => [...document.querySelectorAll('.shop-detail img')].every(n => n.complete && n.naturalWidth > 0));
        await page.locator('.modal-box.shop-dialog').evaluate(async box => Promise.all(box.getAnimations().map(a => a.finished)));
        const box = await detail.evaluate(node => ({ width: parseFloat(getComputedStyle(node).width), height: parseFloat(getComputedStyle(node).height) }));
        assert.equal(box.width, 112); assert.equal(box.height, 112);
        await assertFits(page, '.shop-detail .shop-product-art');
        if (ADOPTED.includes(id) || id === 'vanilla') await capture(page, `${platform}-detail-${id}`);
        await tap(page, 'shop-detail-close');
      }
      await page.locator('[data-tab="equip"]').click();
      const equipment = await decodeRows(9);
      assert.equal(equipment.filter(row => row.url).length, 9, 'All nine chapter-one equipment rows have illustrations');
      // 炭は一覧で形を見せ、詳細では購入する箱を見せる。HMDは両方で同じ単体レンダー。
      for (const [id, listSuffix, detailSuffix] of [['lotos_hagal', '/equipment-v2/lotos_hagal.webp', '/equipment-v2/lotos_hagal.webp'],
        ['amber_amaburst', '/equipment-v2/amaburst_hms.webp', '/equipment-v2/amaburst_hms.webp'],
        ['flat_charcoal', '/equipment-v2/flat_charcoal.webp', '/coal-boxes/flat_charcoal.webp'],
        ['cube_charcoal', '/equipment-v2/cube_charcoal.webp', '/coal-boxes/cube_charcoal.webp']]) {
        assert(equipment.find(row => row.id === id)?.url.endsWith(listSuffix), `${id} uses its selected list illustration`);
        await tap(page, `detail-${id}`);
        const image = page.locator('.shop-detail img');
        await image.evaluate(node => node.decode());
        assert((await image.getAttribute('src')).endsWith(detailSuffix), `${id} uses its selected detail illustration`);
        await page.locator('.modal-box.shop-dialog').evaluate(async box => Promise.all(box.getAnimations().map(a => a.finished)));
        await assertFits(page, '.shop-detail .shop-product-art');
        await capture(page, `${platform}-equipment-${id}`);
        await tap(page, 'shop-detail-close');
      }
      for (const id of HMD) {
        const suffix = `/equipment-v2/${id}.webp`;
        assert(equipment.find(row => row.id === id)?.url.endsWith(suffix), `${id} uses its adopted illustration`);
        await tap(page, `detail-${id}`);
        const image = page.locator('.shop-detail img');
        await image.evaluate(node => node.decode());
        assert((await image.getAttribute('src')).endsWith(suffix));
        await page.locator('.modal-box.shop-dialog').evaluate(async box => Promise.all(box.getAnimations().map(a => a.finished)));
        await assertFits(page, '.shop-detail .shop-product-art');
        await capture(page, `${platform}-equipment-${id}`);
        await tap(page, 'shop-detail-close');
      }
      assert.equal(await page.evaluate(() => JSON.stringify(S.core.state)), before);
      assert(await page.evaluate(() => localStorage.getItem(S.core.SAVE_KEY) === S.legacyRaw));
      await page.locator('[data-tab="flavor"]').click();
      if (platform === 'touch') {
        await page.locator('[data-test="buy-mint"]').tap();
        await page.locator('[data-test="shop-checkout"]').tap();
      } else {
        await tap(page, 'buy-mint'); await tap(page, 'shop-checkout');
      }
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
      assert.equal(saved.money, 11100); assert.equal(saved.flavorStock.mint, 100);
      assert.equal(saved.flavorStock.lemon, 50); assert.equal(saved.flags._qa_art_legacy, true);
      assert.deepEqual(saved.equip, { bowl: 'silicone_bowl', hms: 'lotos_hagal', charcoal: 'flat_charcoal' });
      assert.deepEqual(saved.owned, ['silicone_bowl', 'lotos_hagal', 'flat_charcoal', 'hagal_80beat']);
      assert.equal(saved.flags._qa_unrelated_story, 'keep');
      await capture(page, `${platform}-purchased-mint`);
      await page.locator('[data-tab="equip"]').click();
      await tap(page, 'detail-amaburst_hms');
      await page.locator('.modal-box.shop-dialog').evaluate(async box => {
        await Promise.all(box.getAnimations().map(animation => animation.finished));
      });
      await assertFits(page, '.shop-detail .shop-product-art');
    }, options);
    await run(`${platform}-equipment-art-fallback`, async page => {
      const aborted = new Set();
      const blocked = ['shop/equipment-v2/lotos_hagal.webp', 'shop/equipment-v2/flat_charcoal.webp', 'shop/equipment-v2/cube_charcoal.webp',
        'shop/coal-boxes/flat_charcoal.webp', 'shop/coal-boxes/cube_charcoal.webp'];
      for (const tail of blocked) {
        await page.route(`**/img/${tail}`, route => { aborted.add(tail); return route.abort('aborted'); });
      }
      await setup(page); await open(page);
      await page.locator('[data-tab="equip"]').click();
      for (const [id, label] of [['lotos_hagal', 'HMD'], ['flat_charcoal', '炭'], ['cube_charcoal', '炭']]) {
        const listFallback = page.locator(`[data-test="detail-${id}"] .shop-type-mark`);
        await listFallback.waitFor();
        assert.equal(await listFallback.innerText(), label);
        await tap(page, `detail-${id}`);
        const fallback = page.locator('.shop-detail .shop-type-mark');
        await fallback.waitFor();
        assert.equal(await fallback.innerText(), label);
        await tap(page, 'shop-detail-close');
      }
      assert.deepEqual([...aborted].sort(), [...blocked].sort(), "Both list renders and detail boxes must exercise their real image-error fallback");
      const before = await snapshot(page);
      const price = await page.evaluate(() => S.data.DB.equipById.cube_charcoal.buy_price);
      if (platform === 'touch') {
        await page.locator('[data-test="buy-cube_charcoal"]').tap();
        await page.locator('[data-test="shop-checkout"]').tap();
      } else {
        await tap(page, 'buy-cube_charcoal'); await tap(page, 'shop-checkout');
      }
      assert.equal((await snapshot(page)).money, before.money - price);
      assert(await page.evaluate(() => S.core.state.owned.includes('cube_charcoal')));
    }, options);
    await run(`${platform}-missing-art-fallback`, async page => {
      // Deliberate network abort exercises the real image error event (not a synthetic dispatch).
      let aborted = 0;
      await page.route('**' + cartonPaths.mint, route => { aborted++; return route.abort('aborted'); });
      await setup(page); await open(page);
      const mint = page.locator('[data-test="detail-mint"] .shop-product-art');
      await page.locator('[data-test="detail-mint"] .botanical img').waitFor();
      await page.waitForFunction(() => document.querySelector('[data-test="detail-mint"] img')?.naturalWidth > 0);
      assert.equal(await mint.locator('.shop-type-mark').count(), 0);
      assert(aborted > 0, 'Adopted delivery request was actually blocked');
      await capture(page, `${platform}-failed-delivery-sheet`);
      await tap(page, 'detail-mint');
      await page.locator('.shop-detail .botanical img').waitFor();
      await page.locator('.modal-box.shop-dialog').evaluate(async box => Promise.all(box.getAnimations().map(a => a.finished)));
      await capture(page, `${platform}-failed-delivery-detail`);
      await tap(page, 'shop-detail-close');
    }, options);
    await run(`${platform}-both-art-fallback`, async page => {
      // Fresh context: block both URLs BEFORE setup/open; decoded sheet cache cannot mask the failure.
      const aborted = new Set();
      for (const tail of [cartonPaths.mint, '/img/shop/flavors.webp']) {
        await page.route('**' + tail, async route => {
          aborted.add(tail); await route.abort('aborted');
        });
      }
      await setup(page); await open(page);
      const mint = page.locator('[data-test="detail-mint"] .shop-product-art');
      await mint.locator('.shop-type-mark').waitFor();
      assert.deepEqual([...aborted].sort(), [cartonPaths.mint, '/img/shop/flavors.webp']);
      assert.equal(await mint.innerText(), 'フレーバー');
      assert.equal(await mint.locator('img').count(), 0);
      await assertFits(page, '[data-test="detail-mint"] .shop-type-mark');
      await capture(page, `${platform}-failed-both-text`);
      await tap(page, 'detail-mint');
      await page.locator('.shop-detail .shop-type-mark').waitFor();
      assert.equal(await page.locator('.shop-detail .shop-type-mark').innerText(), 'フレーバー');
      assert.equal(await page.locator('.shop-detail img').count(), 0);
      await assertFits(page, '.shop-detail .shop-type-mark');
      await page.locator('.modal-box.shop-dialog').evaluate(async box => Promise.all(box.getAnimations().map(a => a.finished)));
      await capture(page, `${platform}-failed-both-detail`);
      await tap(page, 'shop-detail-close');
      await tap(page, 'buy-mint');
      assert.equal(await page.locator('.shop-row.selected [data-test="detail-mint"]').count(), 1);
      await tap(page, 'shop-checkout');
      assert.equal((await snapshot(page)).money, 11100);
      assert.equal((await snapshot(page)).stock.mint, 65);
    }, options);
    await run(`${platform}-entry`, async page => {
      await setup(page); const before = await snapshot(page);
      await page.evaluate(() => S.open());
      await page.locator('.shop-floor img').first().waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll('.shop-floor img')].every(n => n.complete && n.naturalWidth > 0));
      await assertFits(page, '.shop-floor, .shop-back, .shop-entry .shop-money');
      // 店の入口では左上の HUD の札を隠し、所持金は店のヘッダーに出す（#2958）。右上の LIME・MENU も店の中では出さず、
      // その分パネルを上まで広げる（上下左右 24px の余白。SUI01・オーナー指示 2026-11-11）。
      assert.equal(await page.locator('.hud-card').evaluate(n => getComputedStyle(n).visibility), 'hidden');
      assert.equal(await page.locator('[data-test="hud-menu"]').isVisible(), false);
      assert.equal(await page.locator('[data-test="hud-phone"]').isVisible(), false);
      const stageBox = sel => page.locator(sel).evaluate(n => ({ left: n.offsetLeft - n.offsetWidth / 2, top: n.offsetTop, width: n.offsetWidth, height: n.offsetHeight }));
      assert.deepEqual(await stageBox('.shop-entry'), { left: 24, top: 24, width: 1232, height: 672 });
      assert.match(await page.locator('.shop-entry .shop-money').innerText(), /所持金\s*¥12,800/);
      if (platform === 'touch') {
        // スマホ横持ちでは写真がカードの縦いっぱいに出て、細い帯にならない（#2858 の追加・オーナー指示）。
        const cards = await page.locator('.shop-floor').evaluateAll(nodes => nodes.map(n => ({
          card: n.getBoundingClientRect().height, picture: n.querySelector('.shop-floor-picture').getBoundingClientRect().height })));
        for (const { card, picture } of cards) assert(picture >= 100 && picture >= card * .9, `phone entry photo is tall: ${picture}/${card}`);
      }
      assert.equal(await page.locator('.shop-tabs').count(), 0);
      await tap(page, 'shop-entry-back');
      assert.equal(await page.evaluate(() => S.result), null);
      assert.deepEqual(await snapshot(page), before);
      await page.evaluate(() => S.ui.showScreen("map"));
      assert.equal(await page.locator('.hud-card').evaluate(n => getComputedStyle(n).visibility), 'visible', 'HUD の札は店を出ると戻る');
      assert.equal(await page.locator('[data-test="hud-menu"]').isVisible(), true, 'LIME・MENU も店を出ると戻る');
      assert.equal(await page.locator('[data-test="hud-phone"]').isVisible(), true);
      await page.evaluate(() => S.open());
      await page.locator('[data-test="shop-enter"]').click(); await page.locator('.shop-tabs').waitFor();
      assert.equal(await page.locator('[data-test="hud-menu"]').isVisible(), false, '1Fショップでも LIME・MENU は出さない');
      assert.deepEqual(await stageBox('.shop.shop-paper'), { left: 24, top: 24, width: 1232, height: 672 });
      await assertFits(page, '.shop.shop-paper .shop-head, .shop.shop-paper .shop-foot');
    }, options);
    await run(`${platform}-batch`, async page => {
      await setup(page); await open(page);
      assert.equal(await page.locator('.shop-row.product').count(), 29); // DAY5 は2回目の入荷まで
      assert.equal(await page.locator('[data-test="shop-upstairs"]').count(), 0);
      await tap(page, 'buy-mint'); await tap(page, 'buy-mint'); await tap(page, 'buy-blueberry');
      assert.deepEqual(await page.locator('.shop-summary > *').allTextContents(), ['合計', '¥5,100']);
      assert.equal((await snapshot(page)).money, 12800, 'Quantity selection spent money');
      await assertFits(page, '.shop-back, .shop-checkout, .shop-summary, .shop-tabs');
      await page.locator('[data-category="deep"]').click();
      assert.equal(await page.locator('.shop-row.product').count(), 6);
      await tap(page, 'shop-summary'); assert.match(await page.locator('.shop-order').innerText(), /AH ミント × 2/);
      await page.getByRole('button', { name: '一覧に戻る', exact: true }).click();
      await tap(page, 'shop-checkout');
      const after = await snapshot(page);
      assert.deepEqual(after, { money: 7700, stock: { mint: 115, double_apple: 50, vanilla: 20, blueberry: 50 }, slot: 0, stamina: 100 });
      assert(await page.locator('[data-test="shop-checkout"]').isDisabled());
      await page.evaluate(() => document.querySelector('[data-test="shop-checkout"]').click());
      assert.deepEqual(await snapshot(page), after);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
      assert.equal(saved.money, 7700); assert.equal(saved.flavorStock.mint, 115);
      await page.locator('[data-category="all"]').click();
      await tap(page, 'detail-mint'); assert.match(await page.locator('.shop-detail').innerText(), /115g/);
      await tap(page, 'shop-detail-close');
      await tap(page, 'buy-mint'); await tap(page, 'buy-blueberry');
    }, options);
  }
  await run('availability-and-cancel-cue', async page => {
    await setup(page, { day: 2 }); await page.evaluate(() => S.open());
    assert(await page.locator('[data-test="shop-upstairs"]').isDisabled());
    assert.match(await page.locator('.showroom').innerText(), /出張中/);
    await tap(page, 'shop-entry-back');
    await page.evaluate(() => { S.core.state.day = 5; S.core.state.slot = 1; S.core.state.visitedDay.rio = 5; S.open(); });
    assert(await page.locator('[data-test="shop-upstairs"]').isDisabled());
    assert.match(await page.locator('.showroom').innerText(), /訪問済み/);
    await tap(page, 'shop-entry-back');
    await page.evaluate(() => { delete S.core.state.visitedDay.rio; S.transitions.cueTransition('place', { spotId: 'shop' }); S.open(); });
    await tap(page, 'shop-entry-back');
    await page.evaluate(() => { S.curtain = S.transitions.createSceneCurtain(S.ui.layers.fx, {}); });
    assert.equal(await page.locator('[data-test="store-arrival"]').count(), 0, 'Cancelled entry leaked the arrival logo');
    await page.evaluate(() => S.curtain.release());
  });
  for (const touch of [false, true]) await run(`first-mint-tutorial-${touch ? 'touch' : 'pc'}`, async page => {
    await setup(page, { day: 1, money: 12800 });
    await page.evaluate(() => { S.core.state.flavorStock.mint = 0; });
    const press = async selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    const allState = () => page.evaluate(() => JSON.stringify(S.core.state));
    await open(page, { errand: 'mint', expense: true });
    await page.evaluate(() => S.ui.setBg(S.data.bgUrl('bg_shop'), { fast: true }));
    assert.equal(await page.locator('.shop-row.product').count(), 25, '他の商品を一覧から消さない');
    assert.equal(await page.locator('.shop-errand').getAttribute('data-guide-step'), 'select');
    assert.equal(await page.locator('[data-test="buy-mint"]').getAttribute('data-errand-target'), 'true');
    await assertFits(page, '.shop-errand, [data-test="buy-mint"], .shop-foot');
    await capture(page, `first-errand-${touch ? 'touch' : 'pc'}-select`);
    let before = await allState();
    await press('[data-test="buy-blueberry"]');
    assert.equal(await page.locator('[data-test="quantity-blueberry"]').innerText(), '0');
    assert.equal(await allState(), before, '他フレーバーの購入拒否で状態を変えない');
    assert.match(await page.locator('.toast.warn').last().innerText(), /先に頼まれた.*ミントを購入/);
    assert.doesNotMatch(await page.locator('.toast.warn').last().innerText(), /スミ/);
    await page.evaluate(() => { const b = document.querySelector('[data-test="buy-blueberry"]'); b.click(); b.click(); });
    assert.equal(await page.locator('.toast.warn').count(), 1, '連打で同じ注意が積み重ならない');
    assert.equal(await allState(), before);

    await press('[data-tab="equip"]');
    assert.equal(await page.locator('[data-test="detail-hagal_80beat"]').count(), 1, '機材は表示したまま');
    before = await allState(); await press('[data-test="buy-hagal_80beat"]');
    assert.equal(await allState(), before, '機材を購入させない');
    assert.equal(await page.locator('[data-test="quantity-hagal_80beat"]').innerText(), '0');
    assert.equal(await page.locator('[data-tab="flavor"]').getAttribute('data-errand-target'), 'true');
    await press('[data-tab="kuji"]');
    before = await allState(); await press('[data-test="kuji-g1000"]');
    assert.equal(await allState(), before, 'くじ料金・景品・箱順を購入入力で変えない');
    assert.equal(await page.locator('[data-test="kuji-reveal"]').count(), 0);

    await press('[data-tab="flavor"]'); await press('[data-category="fruit"]');
    assert.equal(await page.locator('.shop-errand').getAttribute('data-guide-step'), 'return-filter');
    assert.equal(await page.locator('[data-category="all"]').getAttribute('data-errand-target'), 'true');
    await press('[data-category="all"]'); await press('[data-test="buy-mint"]');
    assert.equal(await page.locator('.shop-errand').getAttribute('data-guide-step'), 'purchase');
    assert.equal(await page.locator('[data-test="shop-checkout"]').getAttribute('data-errand-target'), 'true');
    await capture(page, `first-errand-${touch ? 'touch' : 'pc'}-purchase`);

    // 選択だけでは購入を保存しない。LOAD後は選び直し、古い画面の入力は無効。
    await page.evaluate(() => { S.oldBuy = document.querySelector('[data-test="buy-mint"]'); S.core.save(); S.ui.clearScreen(); S.core.load(); });
    before = await allState(); await page.evaluate(() => S.oldBuy.click());
    assert.equal(await allState(), before);
    await open(page, { errand: 'mint', expense: true });
    assert.equal(await page.locator('[data-test="quantity-mint"]').innerText(), '0');
    await press('[data-test="buy-mint"]'); await press('[data-test="shop-checkout"]');
    assert.equal((await snapshot(page)).money, 12800); assert.equal((await snapshot(page)).stock.mint, 50);
    assert.equal(await page.locator('.shop-errand').getAttribute('data-guide-step'), 'leave');
    assert.equal(await page.locator('[data-test="shop-leave"]').getAttribute('data-errand-target'), 'true');
    await assertFits(page, '.shop-errand, .shop-foot');
    await capture(page, `first-errand-${touch ? 'touch' : 'pc'}-leave`);
    before = await allState(); await page.evaluate(() => document.querySelector('[data-test="shop-checkout"]').click());
    assert.equal(await allState(), before, '確定連打で経費や在庫を二重処理しない');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    assert.equal(saved.flavorStock.mint, 50); assert.equal(saved.flags._errand_mint_expensed, true);
    await press('[data-test="shop-leave"]');
    await page.evaluate(() => { S.core.state.flags._errand_shop_done = true; }); // calendarの買い出し完了後
    await open(page);
    await press('[data-test="buy-blueberry"]'); await press('[data-test="shop-checkout"]');
    assert.equal((await snapshot(page)).stock.blueberry, 50, '通常営業では他の商品を買える');
    assert.equal((await snapshot(page)).money, 12800 - await page.evaluate(() => S.data.DB.flavorById.blueberry.price));
  }, touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : {});

  await run('errand-expense-and-preparation', async page => {
    await setup(page, { money: 0, day: 1 });
    await page.evaluate(() => { S.core.state.flavorStock.mint = 0; });
    await open(page, { errand: 'mint', expense: true });
    assert.equal(await page.locator('.shop-entry').count(), 0);
    await assertFits(page, '.shop-row.errand .shop-price');
    await tap(page, 'shop-leave'); assert.equal(await page.evaluate(() => S.result), 'pending');
    await tap(page, 'buy-mint'); await tap(page, 'shop-checkout');
    assert.equal((await snapshot(page)).money, 0); assert.equal((await snapshot(page)).stock.mint, 50);
    assert(await page.evaluate(() => S.core.state.flags._errand_mint_expensed));
    await tap(page, 'buy-mint'); assert(await page.locator('[data-test="shop-checkout"]').isDisabled());
    await tap(page, 'minus-mint'); await tap(page, 'shop-leave');
    await page.evaluate(() => { S.core.state.flavorStock.mint = 0; });
    await open(page, { errand: 'mint', expense: true });
    await tap(page, 'buy-mint'); assert(await page.locator('[data-test="shop-checkout"]').isDisabled(), 'Reopening granted a second expense');
    // 入店中の店は二重に開かない（#3491）。ミントを手元に用意した扱いで店を出てから、大会準備の買い出しを開く。
    await tap(page, 'minus-mint');
    await page.evaluate(() => { S.core.state.flavorStock.mint = 50; });
    await tap(page, 'shop-leave'); await page.waitForFunction(() => S.result === null);
    await page.evaluate(() => { S.ui.clearScreen(); S.core.state.flavorStock.blueberry = 1; });
    await open(page, { errand: 'blueberry', expense: true, minStock: 12, expenseFlag: '_prep_flavor_expensed' });
    await tap(page, 'shop-leave'); assert.equal(await page.evaluate(() => S.result), 'pending');
    await tap(page, 'buy-blueberry'); await tap(page, 'shop-checkout'); await tap(page, 'shop-leave');
    assert.equal((await snapshot(page)).stock.blueberry, 51); assert.equal((await snapshot(page)).money, 0);
  });
  for (const [platform, options] of [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await run(`${platform}-goods-sell-confirm`, async page => {
      await setup(page);
      await page.evaluate(() => {
        S.core.state.owned.push('hagal_80beat');
        S.core.state.goods = [{ name: '限定コラボ・ガラスハガル', sell: 6000 }, { name: '小物B', sell: 20 }];
        S.core.save();
      });
      await open(page); await page.locator('[data-tab="sell"]').click();
      const goodsState = () => page.evaluate(() => ({ money: S.core.state.money, goods: S.core.state.goods,
        saved: localStorage.getItem(S.core.SAVE_KEY) }));
      const before = await goodsState();
      const sell = page.locator('.shop-row').filter({ hasText: '限定コラボ・ガラスハガル' }).getByRole('button');
      await sell.click();
      assert.match(await page.locator('.shop-dialog').innerText(), /限定コラボ・ガラスハガルを6,000円で売りますか？/);
      assert.deepEqual(await goodsState(), before);
      // 背後の別の行を強制クリックしても確認を差し替えない。
      await page.locator('.shop-row').filter({ hasText: '小物B' }).getByRole('button').evaluate(b => b.click());
      await page.locator('[data-test="sell-hagal_80beat"]').evaluate(b => b.click());
      assert.match(await page.locator('.shop-dialog').innerText(), /ガラスハガル/);
      await page.getByRole('button', { name: 'やめる', exact: true }).click();
      assert.deepEqual(await goodsState(), before);
      await sell.click(); await tap(page, 'shop-sell-confirm');
      const after = await goodsState();
      assert.equal(after.money, before.money + 6000);
      assert.deepEqual(after.goods, [{ name: '小物B', sell: 20 }]);
      assert.deepEqual(JSON.parse(after.saved).goods, after.goods);
      assert.equal(JSON.parse(after.saved).money, after.money);
      await page.evaluate(() => S.core.load());
      assert.deepEqual(await goodsState(), after, 'sale survives load');
      await page.evaluate(() => S.ui.clearScreen());
      await open(page); await page.locator('[data-tab="sell"]').click();
      await page.locator('.shop-row').filter({ hasText: '小物B' }).getByRole('button').click();
      await page.evaluate(() => S.core.newGame());
      const fresh = await goodsState();
      await tap(page, 'shop-sell-confirm');
      assert.deepEqual(await goodsState(), fresh, 'confirmation after new game must be inert');
    }, options);
  }
  await run('equipment-sell-kuji', async page => {
    await setup(page); await page.evaluate(() => { S.core.state.owned.push('suyaki_minto'); }); await open(page);
    await page.locator('[data-tab="equip"]').click();
    assert.equal(await page.locator('.shop-row.product').count(), 9);
    assert.equal(await page.locator('[data-test="buy-amber_amaburst"]').count(), 1);
    assert.deepEqual(await page.locator('.shop-price, .shop-stock').evaluateAll(ns => ns.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent)), []);
    assert.equal(await page.locator('[data-test="buy-suyaki_minto"]').count(), 0);
    assert.equal(await page.locator('[data-test="buy-silicone_bowl"]').count(), 0);
    await tap(page, 'detail-hagal_80beat'); assert.match(await page.locator('.shop-current').innerText(), /シリコンボウル/);
    await tap(page, 'shop-detail-close'); await tap(page, 'buy-hagal_80beat');
    assert(await page.locator('[data-test="buy-hagal_80beat"]').isDisabled());
    await page.locator('[data-tab="flavor"]').click(); await tap(page, 'buy-mint'); await tap(page, 'shop-checkout');
    assert.equal((await snapshot(page)).money, 7100);
    assert.equal(await page.evaluate(() => S.core.state.owned.filter(id => id === 'hagal_80beat').length), 1);
    await page.locator('[data-tab="sell"]').click();
    assert.equal(await page.locator('[data-test="sell-locked-suyaki_minto"]').count(), 1);
    assert.equal(await page.locator('[data-test="sell-silicone_bowl"]').count(), 0);
    await tap(page, 'sell-hagal_80beat'); await tap(page, 'shop-sell-confirm');
    assert.equal((await snapshot(page)).money, 9100);
    assert.equal(await page.evaluate(() => S.shop.sellEquipment('suyaki_minto')), false);
    await page.locator('[data-tab="kuji"]').click(); await tap(page, 'kuji-g1000');
    assert(await page.locator('[data-test="shop-checkout"]').isHidden());
    await page.locator('.kuji-card.reveal').waitFor(); await tap(page, 'kuji-reveal');
    assert.equal(await page.evaluate(() => S.core.state.kuji.g1000.drawn), 1);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    assert.equal(saved.kuji.g1000.drawn, 1);
  });
  // GCH19・GCH23: くじ券は、回数の段に券の形の札で枚数、お金のボタンの横に「くじ券で◯連」。
  // GCH25: 無料券とくじ券は同じ1つのくじ券で、どのくじにも1枚500円分（1回500円の本店のくじは1枚、1,000円の柚ヶ谷店のくじは2枚で1回）。
  // 最初の回数は券で引ける回数で、その分お金を使わずにまとめて引ける。足りない回数では押せない。使い切ると札とボタンが消える。
  // GCH22: 回数は − ＋ と「最大」で選ぶ（1・5・10回のボタンは無い）。
  await run('kuji-ticket-row', async page => {
    await setup(page, { chapter: 2, money: 500, kujiTickets: 4 }); await open(page);
    await page.locator('[data-tab="kuji"]').click();
    const pass = page.locator('[data-test="kuji-pass-g1000"]'), count = page.locator('[data-test="kuji-g1000-count"]');
    const ticket = page.locator('[data-test="kuji-g1000-ticket"]'), money = page.locator('[data-test="kuji-g1000"]');
    assert.match(await pass.innerText(), /くじ券\s*4枚/);
    assert.equal(await page.locator('[data-test="kuji-g1000-free"], .kuji-draw-free').count(), 0, "無料券のボタンは無い（くじ券と同じ）");
    assert.equal(await page.locator('[data-test="kuji-g1000-5"], [data-test="kuji-g1000-10"]').count(), 0, "5回・10回のボタンは無い");
    assert.equal(await count.innerText(), "4連", "最初の回数は券で引ける回数（1回500円のくじは1枚で1回）");
    assert.match(await ticket.innerText(), /くじ券で4連\s*4枚使う/);
    assert(await ticket.isEnabled());
    assert(await money.isDisabled(), "お金（500円）では4連は引けない");
    // 回数を1回に減らすと、お金でも引ける。1回より少なくはできない。「最大」で引ける一番多い回数（券の枚数）
    for (let i = 0; i < 3; i++) await tap(page, 'kuji-g1000-less');
    assert.equal(await count.innerText(), "1回");
    assert.match(await ticket.innerText(), /くじ券で1回\s*1枚使う/);
    assert(await money.isEnabled()); assert(await page.locator('[data-test="kuji-g1000-less"]').isDisabled());
    await tap(page, 'kuji-g1000-max');
    assert.equal(await count.innerText(), "4連");
    assert.equal(await page.locator('.kuji-row, .kuji-actions').evaluateAll(rows => rows.filter(r => r.scrollWidth > r.clientWidth + 1).length), 0, "横にはみ出さない");
    await capture(page, 'kuji-ticket-row');
    // 2連だけくじ券で引く。外れの玉から出るように並べ替える（S賞の見せ場を挟まない）。並びの配列はそのまま使う（買うボタンは箱と並びが同じかを見ている）
    for (let i = 0; i < 2; i++) await tap(page, 'kuji-g1000-less');
    assert.match(await ticket.innerText(), /くじ券で2連\s*2枚使う/);
    const cFirst = grade => page.evaluate(grade => { const b = S.core.state.kuji[grade]; b.order.sort((x, y) => (b.prizes[x].rank === 'C' ? 0 : 1) - (b.prizes[y].rank === 'C' ? 0 : 1)); }, grade);
    await cFirst('g1000');
    await ticket.click();
    await page.locator('.kuji-multi-panel.kj-complete').waitFor();
    assert.equal(await page.locator('.kuji-short').count(), 2);
    await page.locator('.kuji-multi-panel .kj-done').click();
    await page.locator('[data-test="kuji-multi-reveal"]').waitFor({ state: 'detached' });
    let saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    assert.equal(saved.money, 500, "くじ券で引くとお金は使わない");
    assert.equal(saved.kujiTickets, 2, "使った分だけ減る");
    assert(!("kujiFree" in saved), "無料券の別の枚数は持たない");
    assert.equal(saved.kuji.g1000.drawn, 2);
    assert.match(await pass.innerText(), /くじ券\s*2枚/);
    assert.equal(await count.innerText(), "2連", "券を使ったら、回数は残りの券で選び直し");
    // 同じくじ券を、柚ヶ谷店の機材くじ（1回1,000円）にも使える。1回に2枚
    await page.locator('[data-test="shop-leave"]').click();
    await page.evaluate(() => S.open({ branch: "widehanga" }));
    await page.locator('.shop-tabs').waitFor(); await page.locator('[data-tab="kuji"]').click();
    const ticket3 = page.locator('[data-test="kuji-g3000-ticket"]'), count3 = page.locator('[data-test="kuji-g3000-count"]');
    assert.match(await page.locator('[data-test="kuji-pass-g3000"]').innerText(), /くじ券\s*2枚/);
    assert.equal(await count3.innerText(), "1回", "2枚で1回");
    assert.match(await ticket3.innerText(), /くじ券で1回\s*2枚使う/);
    await tap(page, 'kuji-g3000-more');
    assert.match(await ticket3.innerText(), /くじ券で2連\s*4枚使う/);
    assert(await ticket3.isDisabled(), "2連には4枚要るので押せない");
    await tap(page, 'kuji-g3000-less');
    await cFirst('g3000');
    await ticket3.click();
    await page.locator('.kuji-card.reveal').waitFor();
    await page.locator('[data-test="kuji-reveal"]').click();
    await page.locator('[data-test="kuji-reveal"]').waitFor({ state: 'detached' });
    saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    assert.deepEqual([saved.money, saved.kujiTickets, saved.kuji.g3000.drawn], [500, 0, 1], "2枚使って1回。お金は使わない");
    assert.equal(await page.locator('[data-test="kuji-pass-g3000"]').count(), 0, "使い切ると札は消える");
    assert.equal(await ticket3.count(), 0, "使い切るとくじ券のボタンも消える");
  });
  // GCH27: Dr.fookah で買い物をすると、1回の会計の5,000円ごとにくじ券を1枚（サービス）。5,000円に届かない端数は次の会計へ持ち越さない。
  await run('shop-service-kuji-tickets', async page => {
    await setup(page, { chapter: 2, money: 30000, kujiTickets: 1 }); await open(page);
    const savedState = () => page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
    for (let i = 0; i < 6; i++) await tap(page, 'buy-vanilla'); // 1箱1,700円 × 6 = 10,200円
    await tap(page, 'shop-checkout');
    let saved = await savedState();
    assert.equal(saved.money, 30000 - 10200);
    assert.equal(saved.kujiTickets, 1 + 2, "10,200円の会計で2枚");
    assert.match(await page.locator('.toast.good').last().innerText(), /仕入れが完了しました。サービスで、くじ券を2枚もらった/);
    for (let i = 0; i < 2; i++) await tap(page, 'buy-vanilla'); // 3,400円
    await tap(page, 'shop-checkout');
    saved = await savedState();
    assert.equal(saved.money, 30000 - 13600);
    assert.equal(saved.kujiTickets, 3, "5,000円に届かない会計では増えない（前の端数も足さない）");
    assert.equal(await page.locator('.toast.good').last().innerText(), "仕入れが完了しました");
    // もらったくじ券は、くじのタブの券の札に出る
    await page.locator('[data-tab="kuji"]').click();
    assert.match(await page.locator('[data-test="kuji-pass-g1000"]').innerText(), /くじ券\s*3枚/);
  });
  // KJ11: くじは店ごとに1種類。章が進むと、新しい街の店に上位のくじがある（本店500円・柚ヶ谷店1,000円・東京店3,000円・ドバイ店5,000円。値段は KJ15 で1ランク下げた）。
  // GCH18・GCH24: バナーにS賞（大当たり）の絵と帯。GCH20・GCH22: その下に当たる物（A・B・C賞とラストワン賞を賞の玉の色ごとに1行。名前と残りの玉の数。ラストワン賞は中身を伏せる）。
  // KJ17・KJ18: 値段に合わせて中身を調整し、箱は40枚前後（本店・柚ヶ谷・東京40枚・ドバイ45枚・限定30枚）。
  // GCH28: B賞・C賞の葉は高いくじほど多い（本店のB賞は20g、C賞は各店順に5・10・20・30・50g）。
  for (const [platform, options] of [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await run(`${platform}-kuji-tiers-by-chapter`, async page => {
      // バナーの見出しのくじの名前と1回の値段（GCH18）
      const labels = () => page.locator('.kuji-row .kuji-banner-head').evaluateAll(ts => ts.map(t => `${t.querySelector('.kuji-name').textContent}（${t.querySelector('.kuji-price').textContent}）`));
      await setup(page, { chapter: 2, money: 500000 }); await open(page);
      await page.locator('[data-tab="kuji"]').click();
      assert.deepEqual(await labels(), ["シーシャくじ（1回 ¥500）"], "本店（地元）は第2章でもシーシャくじ1種類");
      assert.match(await page.locator('.kuji-row').first().innerText(), /大当たり[\s\S]*S賞[\s\S]*大会公式モデルの台[\s\S]*残り 1\/1[\s\S]*玉の残り\s*40\/40/);
      // S賞（大当たり）の絵は1つ。帯の印は引いた時の札と同じ「大当たり」（GCH24）
      assert.equal(await page.locator('[data-test="kuji-row-g1000"] .kuji-pickup-item').count(), 1);
      assert.equal(await page.locator('[data-test="kuji-row-g1000"] .kuji-top-tag').innerText(), "大当たり");
      // 当たる物: 賞ごとに1行。ラストワン賞は中身を出さず、条件だけ（括弧の説明は付けない）。横にはみ出さない。
      const prizes = page.locator('[data-test="kuji-prizes-g1000"] .kuji-prize');
      assert.deepEqual(await prizes.evaluateAll(items => items.map(n => [n.dataset.rank, n.querySelector('.kuji-prize-rank').textContent, n.querySelector('.kuji-prize-names').textContent, n.querySelector('.kuji-prize-left').textContent])), [
        ["A", "A賞", "各種機材・スキンセット", "10/10"], ["B", "B賞", "各種フレーバー 20g", "5/5"],
        ["C", "C賞", "お試しの葉 5g・単品スキン・炭", "24/24"], ["LAST", "ラストワン賞", "最後の1玉を引いた人にもう1つ", "1/1"]]);
      assert.equal(await prizes.locator('img.kuji-ball').count(), 4, "賞の玉の絵");
      assert.doesNotMatch(await page.locator('[data-test="kuji-row-g1000"]').innerText(), /ナイトサイド/, "ラストワン賞の中身は伏せる");
      assert.equal(await prizes.evaluateAll(items => items.filter(n => n.scrollWidth > n.clientWidth + 1).length), 0, "当たる物の行が横にはみ出さない");
      if (platform === 'touch') {
        const k = await page.locator('#stage').evaluate(stage => stage.getBoundingClientRect().width / stage.offsetWidth);
        const smallest = await page.locator('.kuji-row :is(.kuji-prize-rank, .kuji-prize-names, .kuji-prize-left, .kuji-top-tag, .kuji-top-left, .kuji-box-count, .kuji-draw-cost, .kuji-lastone b, .kuji-lastone small)').evaluateAll(nodes => Math.min(...nodes.map(n => parseFloat(getComputedStyle(n).fontSize))));
        assert(smallest * k >= 11.4, `くじの文字は実寸11.5px以上: ${smallest * k}`);
      }
      // 「?」は専用の行を作らず最初のくじの見出しの横に小さく置き、押せる範囲は透明な余白で広げる（#2958）。
      assert.equal(await page.locator('.kuji-help-row').count(), 0);
      assert.equal(await page.locator('.kuji-row').first().locator('[data-test="kuji-help"]').count(), 1);
      assert.equal(await page.locator('.hud-card').evaluate(n => getComputedStyle(n).visibility), 'hidden');
      const help = await page.locator('[data-test="kuji-help"]').evaluate(button => {
        const r = button.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const span = (dx, dy) => Array.from({ length: 121 }, (_, i) => i - 60).filter(d => document.elementFromPoint(x + d * dx, y + d * dy) === button).length;
        return { width: r.width, stage: button.offsetWidth, across: span(1, 0), down: span(0, 1) };
      });
      assert(help.stage <= 34 && help.width < 40, `「?」の見た目は文字ほどの小さな丸: ${JSON.stringify(help)}`);
      const reach = platform === 'touch' ? 38 : 44;
      assert(help.across >= reach && help.down >= reach, `「?」の押せる範囲は見た目より広い（${reach}px 以上）: ${JSON.stringify(help)}`);
      await tap(page, 'kuji-help');
      assert.match(await page.locator('.modal-box.shop-dialog').innerText(), /ガラガラを1回まわすと玉が1つ出て、色で賞が決まる。同じ賞の中でも、どの景品かは抽選で決まる。残りの玉の数と賞品は上に出ている/);
      assert.match(await page.locator('.kuji-detail-prizes').first().innerText(), /A賞.*琥珀アマバースト/);
      await page.locator('[data-test="kuji-help-close"]').click();
      await page.locator('[data-test="shop-leave"]').click();
      // 支店を開いて、その店のくじだけが並ぶことを見る。
      const branchLabels = async (chapter, branch) => {
        await page.evaluate(({ chapter, branch }) => { Object.assign(S.core.state, { chapter, money: 500000 }); S.open({ branch }); }, { chapter, branch });
        await page.locator('.shop-tabs').waitFor(); await page.locator('[data-tab="kuji"]').click();
        return labels();
      };
      // 第2章の柚ヶ谷店: 機材くじ（1回1,000円）だけ。
      assert.deepEqual(await branchLabels(2, "widehanga"), ["機材くじ（1回 ¥1,000）"]);
      assert.match(await page.locator('.kuji-row').first().innerText(), /S賞[\s\S]*ステンレス削り出しの台[\s\S]*玉の残り\s*40\/40/);
      assert.match(await page.locator('[data-test="kuji-prizes-g3000"]').innerText(), /A賞.*11\/11.*B賞.*3\/3.*3種セット 各15g.*C賞.*お試しの葉 10g/s, "柚ヶ谷店はB賞・C賞の葉が本店より多い");
      // 柚ヶ谷店はステンレスの抽選器
      assert.equal(await page.locator('[data-test="kuji-row-g3000"]').evaluate(n => n.classList.contains('kuji-look-steel')), true);
      // S賞の絵の足元が、重ねたS賞の帯に隠れない
      const sArt = await page.locator('[data-test="kuji-row-g3000"] .kuji-banner').evaluate(banner => {
        const art = banner.querySelector('.kuji-pickup-item').getBoundingClientRect(), ribbon = banner.querySelector('.kuji-top-prize').getBoundingClientRect();
        return art.bottom <= ribbon.top + 1;
      });
      assert(sArt, "S賞の絵が帯に隠れない");
      assert.equal(await page.locator('.kuji-row').first().locator('[data-test="kuji-help"]').count(), 1, "「?」はどの店でも最初のくじの横");
      await page.locator('[data-test="shop-leave"]').click();
      // 第3章の東京店: 上級機材くじ（1回3,000円）だけ。
      assert.deepEqual(await branchLabels(3, "tokyo"), ["上級機材くじ（1回 ¥3,000）"]);
      assert.match(await page.locator('.kuji-row').first().innerText(), /S賞[\s\S]*くるみ材と真鍮の台[\s\S]*玉の残り\s*40\/40/);
      assert.match(await page.locator('[data-test="kuji-prizes-g5000"]').innerText(), /A賞.*13\/13.*B賞.*3\/3.*3種セット 各40g.*C賞.*各種フレーバー 20g/s);
      await page.locator('[data-test="shop-leave"]').click();
      // 第4章のドバイ店: 特注台くじ（1回5,000円）だけ。S賞（特注台）を引くと持ち物に入る。
      assert.deepEqual(await branchLabels(4, "dubai"), ["特注台くじ（1回 ¥5,000）"]);
      const top = page.locator('.kuji-row').filter({ has: page.locator('[data-test="kuji-g10000"]') });
      assert.match(await top.innerText(), /S賞[\s\S]*職人仕立ての特注台[\s\S]*玉の残り\s*45\/45/);
      assert.match(await page.locator('[data-test="kuji-prizes-g10000"]').innerText(), /A賞.*10\/10.*B賞.*6\/6.*4種セット 各40g.*C賞.*各種フレーバー 30g/s);
      assert.doesNotMatch(await top.innerText(), /砂金ファンネル/, "ドバイのラストワン賞は伏せる");
      assert.equal(await page.evaluate(() => S.core.state.kuji.g3000.order.length), 40, "柚ヶ谷店の箱は、ほかの街へ行っても残る");
      assert.equal(await page.locator('.kuji-row').evaluateAll(rows => rows.filter(r => r.scrollWidth > r.clientWidth + 1).length), 0, "行が横にはみ出さない");
      // 箱の先頭を S賞・A賞（極光ロートスHMD）に並べ替え、極光ロートスHMDは持っておく（持っている機材は中古買い取りの額になる）。
      await page.evaluate(() => {
        const s = S.core.state, box = s.kuji.g10000;
        const first = ["stand_custom", "aurora_lotos"].map(id => box.prizes.findIndex(p => p.equipId === id));
        const rest = [...box.order]; for (const i of first) rest.splice(rest.indexOf(i), 1);
        box.order = [...first, ...rest]; s.owned.push("aurora_lotos");
      });
      await page.locator('[data-tab="sell"]').click(); await page.locator('[data-tab="kuji"]').click();
      await top.locator('[data-test="kuji-g10000"]').scrollIntoViewIfNeeded(); await tap(page, 'kuji-g10000');
      await page.locator('.kuji-card.reveal').waitFor();
      assert.match(await page.locator('.kuji-card.reveal').innerText(), /S賞[\s\S]*職人仕立ての特注台/);
      assert.equal(await page.locator('.kuji-card.reveal .kuji-dupe').count(), 0);
      await tap(page, 'kuji-reveal');
      let saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
      assert.equal(saved.money, 495000); assert(saved.owned.includes("stand_custom")); assert.equal(saved.kuji.g10000.drawn, 1);
      assert.equal(saved.kuji.g10000.price, 5000, "箱は作った時の1回の値段を持つ");
      assert.equal(saved.kuji.g10000.lastOne.skinId, "gensho", "ドバイのラストワンは玄晶スキン");
      // 当たったS賞は帯が「出た！」になり、絵が薄くなる
      const sTop = page.locator('[data-test="kuji-row-g10000"] .kuji-top-prize');
      assert(await sTop.evaluate(n => n.classList.contains('is-out')));
      assert.match(await sTop.innerText(), /出た！/);
      assert.equal(await page.locator('[data-test="kuji-row-g10000"] .kuji-pickup-item.is-out').count(), 1);
      assert.match(await page.locator('.kuji-row').first().innerText(), /玉の残り\s*44\/45/);
      await tap(page, 'kuji-g10000');
      await page.locator('.kuji-card.reveal').waitFor();
      assert.match(await page.locator('.kuji-card.reveal .kuji-dupe').innerText(), /持っているので、中古買い取りの8,000円を受け取った/);
      await capture(page, `kuji-tiers-dupe-${platform}`);
      await tap(page, 'kuji-reveal');
      saved = await page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
      assert.equal(saved.money, 495000 - 5000 + 8000);
      assert.equal(saved.owned.filter(id => id === "aurora_lotos").length, 1, "同じ機材を二つ持たない");
      // 売却タブ: くじで当たった台も、店で買った物と同じ中古買い取りの額（箱の総額は台と機材の売値より高く、買い切って売ってもお金は増えない）。
      await page.locator('[data-tab="sell"]').click();
      assert.match(await page.locator('.shop-row').filter({ has: page.locator('[data-test="sell-stand_custom"]') }).innerText(), /中古買い取り[\s\S]*150,000円で売る/);
      await page.locator('[data-tab="kuji"]').click();
      await capture(page, `kuji-tiers-${platform}`);
    }, options);
  }
  // 第5章の本店は限定台くじ（1回20,000円）に入れ替わる。持っている限定の台は
  // このくじ1回分のくじ券（40枚）に替わる。くじ券は1枚500円分。
  for (const [platform, options] of [["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await run(`${platform}-kuji-limited-ch5`, async page => {
      // バナーの見出しのくじの名前と1回の値段（GCH18）
      const labels = () => page.locator('.kuji-row .kuji-banner-head').evaluateAll(ts => ts.map(t => `${t.querySelector('.kuji-name').textContent}（${t.querySelector('.kuji-price').textContent}）`));
      const savedState = () => page.evaluate(() => JSON.parse(localStorage.getItem(S.core.SAVE_KEY)));
      await setup(page, { chapter: 4, money: 500000 }); await open(page);
      await page.locator('[data-tab="kuji"]').click();
      assert.deepEqual(await labels(), ["シーシャくじ（1回 ¥500）"]);
      assert.equal(await page.locator('[data-test="kuji-g20000"], .kuji-pass, .kuji-draw-ticket').count(), 0, "第4章には限定台くじもくじ券の札も無い");
      await page.locator('[data-test="shop-leave"]').click();
      await page.evaluate(() => { Object.assign(S.core.state, { chapter: 5, money: 500000, kujiTickets: 0 }); S.open(); });
      await page.locator('[data-test="shop-enter"]').click();
      await page.locator('.shop-tabs').waitFor(); await page.locator('[data-tab="kuji"]').click();
      assert.deepEqual(await labels(), ["限定台くじ（1回 ¥20,000）"], "第5章の本店は限定台くじ1種類");
      assert.deepEqual(await page.locator('[data-test="kuji-prizes-g20000"] .kuji-prize').evaluateAll(ns => ns.map(n => n.dataset.rank)), ["A", "B", "C", "LAST"], "A・B・C賞＋ラストワン賞");
      assert.match(await page.locator('[data-test="kuji-prizes-g20000"] .kuji-prize[data-rank="A"]').innerText(), /A賞.*14\/14/s);
      assert.match(await page.locator('[data-test="kuji-prizes-g20000"] .kuji-prize[data-rank="B"]').innerText(), /B賞.*3\/3.*5種セット 各60g/s);
      assert.match(await page.locator('[data-test="kuji-prizes-g20000"] .kuji-prize[data-rank="C"]').innerText(), /C賞[\s\S]*10\/10[\s\S]*各種フレーバー 50g/);
      assert.deepEqual(await page.locator('[data-test="kuji-row-g20000"] .kuji-pickup-name').allTextContents(), ["MELTY PUFF柄の特注台", "橙須限定色の特注台", "名入れの特注台（逢縁）"], "S賞はくじ限定の台3種（絵の下に名前）");
      assert.equal(await page.locator('[data-test="kuji-row-g20000"] [data-test="kuji-help"]').count(), 1);
      const row = page.locator('[data-test="kuji-row-g20000"]');
      const pass = page.locator('[data-test="kuji-pass-g20000"]');
      const ticket = page.locator('[data-test="kuji-g20000-ticket"]');
      assert.match(await row.innerText(), /S賞[\s\S]*くじ限定の台 3種[\s\S]*残り 3\/3[\s\S]*玉の残り\s*30\/30/);
      // くじ券（GCH19・GCH23）: 回数の段に券の形の札で枚数、お金のボタンの横に「くじ券で◯回」（0枚でも出し、押せない）
      const ticketCount = () => pass.innerText();
      assert.match(await ticketCount(), /くじ券\s*0枚/);
      assert.match(await ticket.innerText(), /くじ券で1回\s*40枚使う/);
      assert(await ticket.isDisabled(), "0枚では押せない");
      await ticket.scrollIntoViewIfNeeded();
      assert.equal(await page.locator('.kuji-row, .kuji-actions').evaluateAll(rows => rows.filter(r => r.scrollWidth > r.clientWidth + 1).length), 0, "行が横にはみ出さない");
      await assertFits(page, '[data-test="kuji-row-g20000"] .kuji-actions .btn');
      await capture(page, `kuji-limited-row-${platform}`);
      // S賞の限定の台3種の名前はバナーの絵の下に出る。「?」の案内で、名前とくじ券の決まりが読める（行を押す詳細は廃止・GCH18）。
      await tap(page, 'kuji-help');
      const detail = await page.locator('.modal-box.shop-dialog').innerText();
      assert.match(detail, /MELTY PUFF柄の特注台・橙須限定色の特注台・名入れの特注台（逢縁）/);
      assert.match(detail, /A賞.*天空ファンネル.*紅炎アマバースト（くじ券20枚付き）/s);
      assert.match(detail, /B賞.*南国リゾート 5種セット（各60g）（くじ券20枚付き）/s);
      assert.match(detail, /このくじ1回分のくじ券（40枚）に替わる/);
      assert.match(detail, /くじ券は、どのくじにも1枚500円分として使える（このくじは1回40枚）/);
      assert.match(detail, /Dr\.fookahで買い物をすると、5,000円ごとにサービスで1枚もらえる/);
      await tap(page, 'kuji-help-close');
      // 先頭は持っている限定台（40枚に替わる）、次は券の付かないC賞にして支払いだけを見る。
      await page.evaluate(() => {
        const s = S.core.state, box = s.kuji.g20000;
        const priority = box.prizes.map(p => p.equipId === "stand_custom_melty" ? 0 : p.rank === "C" ? 1 : p.mouthpieceId ? 2 : 3);
        box.order.sort((a, b) => priority[a] - priority[b]);
        s.owned.push("stand_custom_melty");
      });
      await page.locator('[data-tab="sell"]').click();
      assert.match(await page.locator('[data-test="sell-locked-stand_custom_melty"]').locator('..').innerText(), /くじ限定の台なので売れない/);
      await page.locator('[data-tab="kuji"]').click();
      await row.locator('[data-test="kuji-g20000"]').scrollIntoViewIfNeeded(); await tap(page, 'kuji-g20000');
      await page.locator('.kuji-card.reveal').waitFor();
      assert.match(await page.locator('.kuji-card.reveal').innerText(), /S賞[\s\S]*MELTY PUFF柄の特注台/);
      assert.match(await page.locator('.kuji-card.reveal .kuji-dupe').innerText(), /持っているので、くじ券を40枚受け取った/);
      await capture(page, `kuji-limited-dupe-${platform}`);
      await tap(page, 'kuji-reveal');
      let saved = await savedState();
      assert.equal(saved.money, 480000, "1回分だけ払い、買い取りのお金は無い");
      assert.equal(saved.kujiTickets, 40);
      assert.equal(saved.owned.filter(id => id === "stand_custom_melty").length, 1);
      assert.match(await ticketCount(), /くじ券\s*40枚/);
      assert.match(await ticket.innerText(), /くじ券で1回\s*40枚使う/);
      await ticket.scrollIntoViewIfNeeded(); await ticket.click();
      await page.locator('.kuji-card.reveal').waitFor(); await tap(page, 'kuji-reveal');
      saved = await savedState();
      assert.equal(saved.money, 480000, "くじ券で引くとお金は使わない");
      assert.equal(saved.kujiTickets, 0);
      assert.equal(saved.kuji.g20000.drawn, 2);
      assert(await ticket.isDisabled());
      await capture(page, `kuji-limited-${platform}`);
      // 1枚足りない場合と、上限の10連をちょうど引ける場合。残りのC賞9玉と独立したA賞のセット1玉を引く。
      const setTickets = async n => {
        await page.locator('[data-tab="sell"]').click();
        await page.evaluate(n => { S.core.state.kujiTickets = n; }, n);
        await page.locator('[data-tab="kuji"]').click();
      };
      await setTickets(39);
      assert.match(await ticketCount(), /くじ券\s*39枚/);
      assert.match(await ticket.innerText(), /くじ券で1回\s*40枚使う/);
      assert(await ticket.isDisabled(), "39枚では引けない");
      await setTickets(400);
      assert.match(await ticket.innerText(), /くじ券で10連\s*400枚使う/);
      assert.match(await row.locator('[data-test="kuji-g20000"]').innerText(), /10連引く\s*¥200,000/);
      await ticket.scrollIntoViewIfNeeded();
      await assertFits(page, '[data-test="kuji-row-g20000"] .kuji-actions .btn');
      await ticket.click();
      await page.locator('.kuji-multi-panel.kj-complete').waitFor();
      saved = await savedState();
      assert.deepEqual([saved.money, saved.kujiTickets, saved.kuji.g20000.drawn], [480000, 0, 12], "10連は400枚使い、所持金はそのまま");
    }, options);
  }
  await run('shortfall-scroll-discard-stale-state', async page => {
    await setup(page, { money: 1800 }); await open(page);
    await tap(page, 'buy-lychee'); const scroll = await page.locator('.shop-body').evaluate(n => n.scrollTop);
    assert(scroll > 0); await tap(page, 'buy-lychee');
    assert(Math.abs(await page.locator('.shop-body').evaluate(n => n.scrollTop) - scroll) < 2);
    assert(await page.locator('[data-test="shop-checkout"]').isDisabled());
    await tap(page, 'shop-leave'); await page.getByRole('button', { name: '買い物に戻る', exact: true }).click();
    assert.equal(await page.evaluate(() => S.result), 'pending');
    await tap(page, 'shop-summary'); await tap(page, 'shop-clear');
    await page.locator('[data-category="fresh"]').click(); await tap(page, 'buy-mint');
    // 表示後に資金が変わっても、古い表示価格のまま確定しない。
    await page.evaluate(() => { S.core.state.money = 0; document.querySelector('[data-test="shop-checkout"]').click(); });
    assert.equal((await snapshot(page)).stock.mint, 15);
    await page.evaluate(() => { S.core.state.money = 1800; S.oldButton = document.querySelector('[data-test="buy-mint"]'); S.oldCheckout = document.querySelector('[data-test="shop-checkout"]'); S.core.newGame(); });
    const fresh = await snapshot(page); await page.evaluate(() => { S.oldButton.click(); S.oldCheckout.disabled = false; S.oldCheckout.click(); });
    assert.deepEqual(await snapshot(page), fresh);
  });
  await run('delayed-entry-and-discard', async page => {
    await setup(page);
    await page.evaluate(() => { S.transitions.cueTransition('place', { spotId: 'shop', area: '問屋街' }); S.open(); });
    // #3491: 店に着いた演出（店ロゴ）は、入口より先の店頭の応対の場面で一度だけ出る。
    await page.locator('[data-test="store-arrival"][data-store="shop"]').waitFor();
    await page.locator('[data-test="shop-enter"]').waitFor();
    // 入口で待ってから入っても、売り場で二度目の演出を出さない。
    await page.waitForTimeout(3200);
    await tap(page, 'shop-enter');
    await page.locator('.shop-tabs').waitFor();
    assert.equal(await page.locator('[data-test="store-arrival"]').count(), 0);
    await tap(page, 'buy-mint'); await tap(page, 'shop-leave'); await tap(page, 'shop-discard-leave');
    assert.equal(await page.evaluate(() => S.result), null);
    assert.equal((await snapshot(page)).money, 12800); assert.equal((await snapshot(page)).stock.mint, 15);
  }, { reducedMotion: 'no-preference' });
  await run('calendar-shopping-and-showroom', async page => {
    page.setDefaultTimeout(45000);
    await setup(page);
    await page.evaluate(async () => {
      const s = S.core.state;
      Object.assign(s.flags, { _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true, _lime_tut: 1, _lime_opened: true });
      const vn = await import('./js/vn/engine.js'); vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
      (await import('./js/chapters/ch1.js')).setupHooks();
      S.error = null; (await import('./js/daily/calendar.js')).runDaily({ nightEvents: {} }).catch(e => S.error = e.stack);
    });
    const go = async () => {
      await page.locator('.map:not(.done):not([data-revealing="true"])').waitFor(); // #780: 解錠演出中は選択を受け付けない
      await page.locator('.map:not(.done) [data-test="pin-shop"]').click(); await tap(page, 'map-go');
    };
    await go(); await tap(page, 'shop-entry-back');
    await page.locator('.map:not(.done)').waitFor(); assert.equal((await snapshot(page)).slot, 0);
    await go(); await tap(page, 'shop-enter'); await tap(page, 'buy-mint'); await tap(page, 'shop-checkout'); await tap(page, 'shop-leave');
    await page.locator('.map:not(.done)').waitFor(); assert.equal((await snapshot(page)).slot, 0);
    await go();
    assert(await page.locator('[data-test="shop-upstairs"]').isDisabled(), 'The daytime showroom must stay closed');
    await tap(page, 'shop-entry-back'); await page.locator('.map:not(.done)').waitFor();
    await page.evaluate(() => { S.core.state.slot = 1; S.core.state.stamina = 5; });
    const beforeCancel = await snapshot(page);
    await go(); await tap(page, 'shop-upstairs');
    await page.getByRole('button', { name: 'やめておく', exact: true }).click();
    await page.locator('.map:not(.done)').waitFor();
    assert.deepEqual(await snapshot(page), beforeCancel, 'The cancelled night visit must preserve money, stock, stamina and its action');
    assert.equal((await snapshot(page)).slot, 1); assert.equal((await snapshot(page)).stamina, 5);
    await page.evaluate(() => { S.curtain = S.transitions.createSceneCurtain(S.ui.layers.fx, {}); });
    assert.equal(await page.locator('[data-test="store-arrival"]').count(), 0, 'Stamina cancellation leaked the showroom arrival');
    await page.evaluate(() => S.curtain.release());
    await page.evaluate(() => {
      S.core.state.stamina = 100;
      // Observe the real action save before the night is followed by sleep; never change its payload.
      const originalSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key === 'suien_remake_save') {
          const saved = JSON.parse(value);
          if (saved.day === 5 && saved.slot === 2 && saved.visitedDay.rio === 5 && !S.showroomSave) S.showroomSave = saved;
        }
        return originalSet.call(this, key, value);
      };
    });
    await go(); await tap(page, 'shop-upstairs');
    await page.waitForFunction(() => S.error || S.core.state.day === 6 && S.core.state.slot === 0 && document.querySelector('.map:not(.done)'));
    assert.equal(await page.evaluate(() => S.error), null);
    const saved = await page.evaluate(() => S.showroomSave);
    assert(saved, 'The completed showroom visit must save its cost and action before sleep');
    assert.equal(saved.slot, 2); assert.equal(saved.day, 5);
    assert.equal(saved.stamina, 86);
    assert.equal(saved.money, beforeCancel.money, 'The existing free consultation must not add a fee');
    assert.deepEqual(saved.flavorStock, beforeCancel.stock);
    assert.equal((await snapshot(page)).slot, 0); assert.equal((await snapshot(page)).stamina, 100);
    assert.equal(await page.evaluate(() => S.core.state.visitedDay.rio), 5);
    await go(); assert(await page.locator('[data-test="shop-upstairs"]').isDisabled());
  });
  await run('ch5-counter-direct-leave', async page => {
    // 第5章の本店スポットは階を選ばず1階へ直行する（ch5-daily.js の呼び方）。
    // errand: true の誤用で退出が永久に塞がれた事故の回帰（詳細を閉じた後に店を出られない）。
    await setup(page, { chapter: 5 });
    await page.evaluate(() => S.open({ direct: true }));
    await page.locator('.shop-tabs').waitFor();
    assert.equal(await page.locator('[data-test="shop-enter"]').count(), 0, '階の選択を出さず1階へ直行する');
    assert.equal(await page.locator('.shop-errand').count(), 0, '買い出しでない来店に案内は出ない');
    await tap(page, 'detail-mint');
    await tap(page, 'shop-detail-close');
    await tap(page, 'shop-leave');
    await page.waitForFunction(() => S.result !== "pending");
    assert.equal(await page.evaluate(() => S.result), null, '詳細を閉じた後も店を出られる');
  });
});
