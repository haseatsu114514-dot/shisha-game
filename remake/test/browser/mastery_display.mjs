import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import { sourceStageSuite, assertFits } from './support.mjs';
async function forecastSummary(page) {
 return page.locator('[data-test="mix-taste"]').locator('[data-test="mix-mastery-summary"]');
}
await sourceStageSuite('mastery-display', async check => {
 for (const touch of [false,true]) await check(touch?'touch':'pc', async page => {
  // 遅い端末でも2枚を読み終えるまで退場タイマーが進まないようにする。
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await page.evaluate(async()=>{
   const core=await import('./js/core/state.js'); const s=core.newGame();
   const m=await import('./js/core/flavor-mastery.js'); const n=await import('./js/core/mastery-notice.js');
   const {DB}=await import('./js/core/data.js'); window.MD={core,m,n,DB};
   s.flavorMastery={lemon:5,mint:59};
   n.notifyMastery(m.gainFlavorExperience(s,{lemon:6,mint:6},2,DB.flavorById));
  });
  await page.clock.runFor(32); // 表示開始のrequestAnimationFrame
  await page.locator('.gain-card').first().waitFor();
  assert.equal(await page.locator('.gain-card').count(),2);
  assert.match(await page.locator('#banners').innerText(),/熟練度アップ/);
  const notices = page.locator('.gain-card.mastery');
  assert.deepEqual(await notices.locator('.gc-mastery-stars').allTextContents(), ['★★☆☆☆', '★★★★★']);
  assert.deepEqual(await notices.locator('.gc-mastery').evaluateAll(rows => rows.map(row => row.getAttribute('aria-label'))),
    ['熟練度 2 / 5', '熟練度 5 / 5（最大）']);
  assert.equal(await notices.locator('.gc-mastery-label').innerText(), 'MAX');
  // 実際の加算量を示し、葉の特徴を解禁したという案内は出さない。
  assert.deepEqual(await notices.locator('.gc-points').allTextContents(), ['+1P', '+1P']);
  assert.equal(await notices.locator('.gc-sub').count(), 0);
  assert.doesNotMatch(await page.locator('#banners').innerText(), /熱の合わせ方|適温|葉の持ち|分かった/);
  for (const id of ['lemon', 'mint']) {
   const art = notices.locator(`[data-product-art="${id}"] img`);
   await art.evaluate(img => img.decode());
   assert.match(await art.getAttribute('src'), new RegExp(`/${id}\\.webp$`));
  }
  assert.doesNotMatch(await page.locator('#banners').innerText(),/次まで|あと\d/);
  await page.waitForTimeout(650); // 通知の入場アニメーション完了を待つ
  assert(await notices.evaluateAll(cards => cards.every(card => {
   const box = card.getBoundingClientRect();
   return [...card.children].every(child => {
    const r = child.getBoundingClientRect();
    return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
   });
  })));
  await savePortrait(page, {path:`/tmp/1081-mastery-${touch?'touch':'pc'}.png`});
  await page.evaluate(()=>{
   MD.n.notifyMastery(MD.m.gainFlavorExperience(MD.core.state,{mint:1},6,MD.DB.flavorById));
   MD.n.notifyMastery(MD.m.gainFlavorExperience(MD.core.state,{lemon:1},0,MD.DB.flavorById));
   MD.n.notifyMastery(MD.m.gainFlavorExperience(MD.core.state,{lemon:1},.1,MD.DB.flavorById));
   MD.core.save(); MD.core.load();
  });
  assert.equal(await page.locator('.gain-card').count(),2,'max, no gain, small gain and LOAD do not notify again');
  await page.clock.resume();
  await page.evaluate(()=>document.querySelector('#banners').replaceChildren());
  await page.evaluate(async()=>{
   // 能力の通知カード（STEP UP）は旧しくみ（?growth=0）の表示。心得の盤（通常プレイの既定・SBD97）では能力を直接伸ばさないので、この端末を旧しくみにして確かめる
   (await import('./js/core/growth.js')).setGrowthPreview(false);
   const s=MD.core.state;s.stats.charm=20;
   (await import('./js/core/stats.js')).gainStat('charm',1);
  });
  await page.locator('.gain-card.stat').waitFor();
  assert.match(await page.locator('.gain-card.stat').innerText(),/3段に上がった/); // 10段化（#1685 T2）: 内部値21は3段
  assert.equal(await page.locator('.gain-card.stat .gc-points').count(),0);
 },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{});
 await check('shared-family-and-art-fallback', async page => {
  let broken = 0;
  await page.route(url => url.pathname.endsWith('/img/shop/af-master/lemon.webp'), route => {
   broken++;
   return route.fulfill({ contentType: 'image/webp', body: 'broken image' });
  });
  await page.evaluate(async () => {
   const core = await import('./js/core/state.js');
   const { DB } = await import('./js/core/data.js');
   const { gainFlavorExperience } = await import('./js/core/flavor-mastery.js');
   const { notifyMastery } = await import('./js/core/mastery-notice.js');
   const s = core.newGame(); s.flavorMastery = { earlgrey: 5, lemon: 5 };
   const mix = { nightside_earlgrey: 6, dark_earlgrey: 2, lemon: 4 };
   notifyMastery(gainFlavorExperience(s, mix, 6, DB.flavorById), mix);
  });
  const notices = page.locator('.gain-card.mastery');
  assert.deepEqual(await notices.locator('.gc-mastery-stars').allTextContents(), ['★★☆☆☆', '★★☆☆☆']);
  const fallback = notices.locator('[data-product-art="lemon"] .shop-type-mark');
  await fallback.waitFor();
  assert.equal(await fallback.innerText(), 'フレーバー');
  assert(broken > 0);
  await notices.locator('[data-product-art="nightside_earlgrey"] img').evaluate(img => img.decode());
  assert.deepEqual(await page.evaluate(() => __remake.state.flavorMastery), { earlgrey: 9, lemon: 7 });
 }, { viewport: { width: 740, height: 320 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
 for (const touch of [false,true]) await check(`stars-without-experience-${touch?'touch':'pc'}`, async page => {
  for (const [xp,stars] of [[0,1],[5.999,1],[6,2],[17.999,2],[18,3],[35.999,3],[36,4],[59.999,4],[60,5]]) {
   await page.evaluate(async xp => {
    const core=await import('./js/core/state.js'), session=await import('./js/craft/session.js');
    const steps=await import('./js/craft/steps.js');
    const s=core.newGame();s.flavorStock={lemon:50};s.flavorMastery={lemon:xp};
    core.save();core.load();
    const cs=session.newSession('drill');
    await session.openBench(cs).ready;
    window.masteryMix={core,cs};void steps.stepMix(cs);
   },xp);
   for (let i=0;i<12;i++) await page.locator('[data-test="mix-plus-lemon"]').click();
   const summary=await forecastSummary(page);
   const expected=`${'★'.repeat(stars)}${'☆'.repeat(5-stars)}${stars===5?' MAX':''}`;
   assert.equal(await page.locator('[data-flavor="lemon"] .fr-mastery').innerText(),`熟練度 ${expected}`);
   assert.equal(await summary.innerText(),`熟練 ${expected} · 香りと予想に効く`);
   await summary.click();
   const masteryText=await page.locator('[data-flavor="lemon"] .fr-mastery').innerText()+' '+await summary.locator('..').innerText();
   assert.doesNotMatch(masteryText,/\d|経験値|次まで/,'Mastery details must show stages without numeric levels, XP or remaining XP');
   await summary.scrollIntoViewIfNeeded();await assertFits(page,'[data-test="mix-mastery-summary"]:visible');
   await page.locator('[data-test="mix-ok"]').scrollIntoViewIfNeeded();await assertFits(page,'[data-test="mix-ok"]');
   assert(await page.locator('[data-test="mix-ok"]').isEnabled());
   assert.deepEqual(await page.evaluate(()=>masteryMix.core.state.flavorMastery),{lemon:xp},'Viewing stars and SAVE/LOAD preserve fractional internal XP');
  }
  for (const [xp,mix,expected,level,bonus] of [
   [{lemon:60,mint:36},{lemon:9,mint:3},'★★★★☆ · 大会の評価が大きく上昇',4.75,7.5],
   [{lemon:60,mint:60,double_apple:60},{lemon:9,mint:2,double_apple:1},'★★★★★ MAX · 大会の評価が大きく上昇',4.999999999999999,8],
  ]) {
   await page.evaluate(async xp=>{
    const core=await import('./js/core/state.js'), session=await import('./js/craft/session.js');
    const steps=await import('./js/craft/steps.js'), m=await import('./js/core/flavor-mastery.js');
    const {DB}=await import('./js/core/data.js');
    const s=core.newGame();s.flavorStock=Object.fromEntries(Object.keys(xp).map(id=>[id,50]));s.flavorMastery=xp;
    const cs=session.newSession('tournament');
    // 9:2:1 の浮動小数点誤差を再現できる、規定量導入前の大会セーブ。
    delete cs.tournamentFormat;
    await session.openBench(cs).ready;
    window.masteryMix={core,cs,m,DB};void steps.stepMix(cs);
   },xp);
   for (const [id,grams] of Object.entries(mix)) for(let i=0;i<grams;i++) await page.locator(`[data-test="mix-plus-${id}"]`).click();
   const summary=await forecastSummary(page);
   assert.equal(await summary.innerText(),`熟練 ${expected}`,'Weighted mastery shows completed stages, including MAX despite floating-point error; the bonus is described in words');
   const profile=await page.evaluate(()=>masteryMix.m.mixMasteryProfile(masteryMix.core.state,masteryMix.cs.mix,masteryMix.DB.flavorById));
   assert.equal(profile.level,level,'Star formatting preserves the weighted calculation');
   assert.equal(Number(profile.bonus.toFixed(1)),bonus,'The actual tournament bonus stays the same');
   await summary.scrollIntoViewIfNeeded();
   await assertFits(page,'[data-test="mix-mastery-summary"]:visible');
   await page.locator('[data-test="mix-ok"]').scrollIntoViewIfNeeded();await assertFits(page,'[data-test="mix-ok"]');
   assert(await page.locator('[data-test="mix-ok"]').isEnabled());
  }
 },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{reducedMotion:'reduce'});
});
