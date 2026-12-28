import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import {sourceStageSuite, baseURL} from './support.mjs';
await sourceStageSuite('shopping-tutorial',async check=>{
 for(const touch of [false,true]) await check(touch?'touch':'pc',async page=>{
  await page.evaluate(async()=>{
   const core=await import('./js/core/state.js');const s=core.newGame();
   window.ST={core,shop:await import('./js/daily/shop.js')};window.left=false;
   void ST.shop.openShop({errand:'lemon',expense:true,expenseFlag:'_errand_lemon_expensed'}).then(()=>left=true);
  });
  const lemon=page.locator('[data-test="buy-lemon"]');await lemon.waitFor();
  assert.equal(await page.locator('.shop-row.product').first().locator('[data-test="buy-lemon"]').count(),1);
  const box=await lemon.boundingBox();assert(box.y>=0&&box.y+box.height< (touch?390:720));
  await page.locator('[data-test="shop-leave"]').click();
  assert.doesNotMatch(await page.locator('#toasts').innerText(),/スミ/);
  await savePortrait(page, {path:`/tmp/1081-shop-${touch?'touch':'pc'}.png`});
  const mint = page.locator('[data-test="buy-mint"]');
  await mint.click(); // 仕入れ前の注意と、直後の③は別の段なので待たずに出す。
  assert.match(await page.locator('#toasts').innerText(), /先に頼まれた.*レモン.*購入/);
  await lemon.click();
  // #5875: 初回のおつかいは1箱まで。「＋」が無効になり、案内どおり所持金は減らないままになる。
  assert.equal(await page.locator('[data-test="quantity-lemon"]').innerText(), "1");
  assert.equal(await lemon.isDisabled(), true);
  assert.match(await page.locator('.shop-errand').innerText(), /所持金は減らない/);
  const checkout=page.locator('[data-test="shop-checkout"]');
  assert.equal(await checkout.innerText(), "店の経費で受け取る");
  await checkout.click();
  assert.equal(await checkout.innerText(), "受け取り済み");
  assert.deepEqual(await page.evaluate(()=>({money:ST.core.state.money,stock:ST.core.state.flavorStock.lemon,paid:ST.core.state.flags._errand_lemon_expensed})),{money:30000,stock:50,paid:true});
  await mint.click();
  assert.match(await page.locator('#toasts').innerText(), /スミさんのところへ戻ろう/);
  assert.equal(await page.locator('[data-test="quantity-mint"]').innerText(), "0");
  assert.equal(await page.evaluate(()=>ST.core.state.money), 30000);
  await page.locator('[data-test="shop-leave"]').click();await page.waitForFunction(()=>left);
  assert.doesNotMatch(await page.locator('#toasts').innerText(),/仕入れ ご苦労/);
  const result=await page.evaluate(async()=>{
   const vn=await import('./js/vn/engine.js');vn.vnTest.turbo=true;
   await vn.play('remake_lemon_gift');const first=ST.core.state.flavorMastery.lemon;
   ST.core.save();ST.core.load();await vn.play('remake_lemon_gift');
   return {first,xp:ST.core.state.flavorMastery.lemon,stock:ST.core.state.flavorStock.lemon,money:ST.core.state.money};
  });
  assert.deepEqual(result,{first:12,xp:12,stock:50,money:30000});
 },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{});
 for(const touch of [false,true]) await check(`daily-return-${touch?'touch':'pc'}`,async page=>{
  await page.evaluate(async()=>{
   const core=await import('./js/core/state.js');const s=core.newGame();s.phase='daily';
   s.flags._morning_1=true;
   (await import('./js/vn/engine.js')).vnTest.turbo=true;
   void (await import('./js/daily/calendar.js')).runDaily({untilDay:2,nightEvents:[],onQuit(){}});
  });
  await page.locator('[data-test="pin-shop"]').click();
  await page.locator('[data-test="map-go"]').click();
  await page.locator('[data-test="buy-lemon"]').click();
  await page.locator('[data-test="shop-checkout"]').click();
  await page.locator('[data-test="shop-leave"]').click();
  await page.waitForFunction(()=>__remake.state.flags._lemon_gift_read);
  assert.deepEqual(await page.evaluate(()=>{const s=__remake.state;return {done:s.flags._errand_shop_done,read:s.flags._lemon_gift_read,xp:s.flavorMastery.lemon,stock:s.flavorStock.lemon,money:s.money};}),{done:true,read:true,xp:12,stock:50,money:30000});
  assert.doesNotMatch(await page.locator('#toasts').innerText(),/仕入れ ご苦労/);
  const gift = page.getByRole('dialog', { name: 'スミさんから受け取った' });
  await gift.waitFor();
  assert.match(await gift.innerText(), /(?<!AH )レモン[\s\S]*1箱（50g）/);
  await gift.getByRole('button', { name: '閉じる' }).click();
 },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{});

 await check('lemon-gift-portrait-resume', async page => {
  const openDaily = fresh => page.evaluate(async fresh => {
   const core = await import('./js/core/state.js');
   if (fresh) {
    const s = core.newGame();
    Object.assign(s, { phase: 'daily', flavorStock: { ...s.flavorStock, lemon: 50 } });
    s.flavors = [...new Set([...s.flavors, 'lemon'])];
    Object.assign(s.flags, { _morning_1: true, _errand_shop_done: true, _errand_lemon_expensed: true });
    core.save(); // 店で支払いが終わった保存から始める。
   } else {
    core.load();
   }
   (await import('./js/vn/engine.js')).vnTest.turbo = true;
   void (await import('./js/daily/calendar.js')).runDaily({ untilDay: 2, nightEvents: [], onQuit() {} });
  }, fresh);
  await openDaily(true);
  const close = page.locator('[data-test="sheet-lemon-gift-close"]');
  await close.waitFor();
  const sheet = page.locator('.vt-sheet-pane[data-kind="modal"]');
  assert.match(await sheet.innerText(), /(?<!AH )レモン[\s\S]*1箱（50g）/);
  const art = sheet.locator('img[src*="/shop/af-master/lemon.webp"]');
  await art.waitFor();
  await art.evaluate(img => img.decode());
  assert.equal(await art.isVisible(), true);
  const packageAspect = await art.evaluate(img => {
   const { width, height } = img.getBoundingClientRect();
   return { width, height, expected: img.naturalWidth / img.naturalHeight };
  });
  assert(Math.abs(packageAspect.width / packageAspect.height - packageAspect.expected) < .03,
   `the package art keeps its proportions: ${JSON.stringify(packageAspect)}`);
  assert(await close.evaluate(button => {
   const r = button.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
   return button === hit || button.contains(hit);
  }));
  if (process.env.ARTIFACT_DIR) await savePortrait(page, { path: process.env.ARTIFACT_DIR + '/sumi-lemon-gift-portrait.png' });
  await close.tap();
  await page.locator('[data-test="vt-map-guide"]').filter({ hasText: 'KEMURIYA' }).waitFor();
  await page.reload({ waitUntil: 'load' });
  await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
  await page.locator('#boot').waitFor({ state: 'detached' });
  await openDaily(false);
  await page.locator('[data-test="vt-map-guide"]').filter({ hasText: 'KEMURIYA' }).waitFor();
  assert.equal(await close.count(), 0);
  assert.deepEqual(await page.evaluate(() => {
   const s = window.__remake.state;
   return { read: s.flags._lemon_gift_read, stock: s.flavorStock.lemon, money: s.money };
  }), { read: true, stock: 50, money: 30000 });
 }, {
  viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  pageEntry: baseURL + (baseURL.includes('?') ? '&' : '?') + 'look=vertical',
  pageReadySelector: '[data-test="vt-title-new"]',
 });
});
