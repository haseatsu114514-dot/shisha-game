import { savePortrait } from "./browser/portrait.mjs";
import { useLegacyBoard } from './browser/legacy-board.mjs';
import { installSteamGeometry } from './browser/steam_geometry.mjs';
// 8秒リチャージ式の範囲消去、初期の回復なし、成長による範囲・1段階回復、根性★とK06で増えるストック（SB01）。
// PC／横持ちタッチ。BASE_URL=<プレビューURL> node remake/test/steam_refresh.mjs （SHOTS=<フォルダ>）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { installLoadingComicReader } from './browser/loading_reader.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({headless:true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? {executablePath:process.env.CHROME_EXECUTABLE_PATH}:{}),
});
const shots=process.env.SHOTS;
if(shots) fs.mkdirSync(shots,{recursive:true});
async function checkRefresh(name, viewport, mobile) {
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile}),errors=[];
  await installLoadingComicReader(page);
  await page.addInitScript(installSteamGeometry);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8123/remake/');
  await page.waitForSelector('[data-test="title-new"]');
  const levelStocks = await page.evaluate(async () => {
    const core = await import('./js/core/state.js'), growth = await import('./js/core/growth.js');
    const steam = await import('./js/craft/steam.js');
    return [17, 18].map(level => {
      const s = core.newGame();
      s.stats.guts = 100;
      s.growth = { ...growth.newGrowth(), level, xp: growth.totalExpFor(level) };
      growth.ensureGrowth();
      return steam.refreshStock();
    });
  });
  assert.deepEqual(levelStocks, [1, 2], '旧根性を重ねず、Lv.18で返し風の1回が増える');
  await useLegacyBoard(page); // 旧根性の10段と盤のK06の組み合わせ。
  await page.evaluate(async()=>{
    const core=await import('./js/core/state.js'), steam=await import('./js/craft/steam.js'),session=await import('./js/craft/session.js');
    core.newGame(); window.T={core,steam,session};
    // CSS内の移動量はフィールド座標なので、画面の縮尺に左右されない。
    window.enemies=()=>{
      const h=new DOMMatrix(document.querySelector('.dodge-heart').style.transform),hx=h.e+14,hy=h.f+14;
      return [...document.querySelectorAll('.dodge-word,.dodge-object')].map(n=>{
        const {x,y,w,h}=steamBulletRect(n),cx=Math.max(x,Math.min(hx,x+w)),cy=Math.max(y,Math.min(hy,y+h));
        return {node:n,distance:Math.hypot(hx-cx,hy-cy)};
      });
    };
    window.startSteam=guts=>{
      T.core.state.stats.guts=guts; __remake.craftTest.auto=null;
      window.cs=T.session.newSession('drill');cs.steamSeconds=600;
      T.session.openBench(cs);window.running=T.steam.runSteamDodge(cs);
    };
    window.consume=key=>{
      const radius=T.steam.refreshEffect().radius,before=enemies();
      const mental=document.querySelector('[data-test="mental-trace"]'),thermo=document.querySelector('[data-test="steam-temperature"]');
      const level=mental.dataset.level,misses=mental.dataset.hits,temp=thermo.getAttribute('aria-valuenow'),shieldBefore=document.querySelector('.dodge-heart').classList.contains('shield');
      window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      return {radius,near:before.filter(b=>b.distance<=radius).length,far:before.filter(b=>b.distance>radius).length,
        // E11: 旧Lv1（180px）なら消えていた弾が、新Lv1の外側に残る。
        oldRangeKept:before.filter(b=>b.distance>radius&&b.distance<=180&&b.node.isConnected).length,
        correctlyRemoved:before.every(b=>b.node.isConnected===(b.distance>radius)),
        remaining:enemies().length,shieldBefore,levelBefore:level,levelAfter:mental.dataset.level,missesUnchanged:misses===mental.dataset.hits,tempUnchanged:temp===thermo.getAttribute('aria-valuenow')};
    };
  });
  const perks=await page.evaluate(()=>[10,20,30,40,50,60,70,80,90,100].map(guts=>{
    T.core.state.stats.guts=guts;const effect=T.steam.refreshEffect();
    return {radius:Number.isFinite(effect.radius)?effect.radius:'all',recovery:effect.mentalRecovery,stock:T.steam.refreshStock()};
  }));
  assert.deepEqual(perks,[{radius:90,recovery:false,stock:1},{radius:120,recovery:false,stock:1},{radius:150,recovery:false,stock:1},{radius:185,recovery:false,stock:1},{radius:220,recovery:true,stock:1},{radius:265,recovery:true,stock:1},{radius:310,recovery:true,stock:1},{radius:360,recovery:true,stock:1},{radius:420,recovery:true,stock:1},{radius:'all',recovery:true,stock:1}].map((p,i)=>({...p,stock:[1,1,1,1,1,1,2,2,3,3][i]})));
  // SB01: 根性★4（61〜）・★5（81〜）の分と、盤のK06の1回を合算する。境界の60/61・80/81も確かめる。
  const stocks=await page.evaluate(async()=>{
    const growth=await import('./js/core/growth.js');growth.setGrowthPreview(true);const g=growth.ensureGrowth();
    const at=(guts,k06)=>{g.nodes=k06?['K06']:[];g.learned=[];T.core.state.stats.guts=guts;return T.steam.refreshStock();};
    const out=[48,60,61,80,81].map(v=>[at(v,false),at(v,true)]);g.nodes=[];growth.setGrowthPreview(false);return out;
  });
  assert.deepEqual(stocks,[[1,2],[1,2],[2,3],[2,3],[3,4]],`refresh stock (guts★ + K06) ${JSON.stringify(stocks)}`);
  const finish=async()=>{
    // The 20-second simulation caps RAF dt at 50ms; slow frames take longer in
    // wall time, then the result needs another 400ms and a presentation frame.
    await page.waitForSelector('.result-card.show',{timeout:60000});
    await page.locator('[data-test="step-details"]').click();
    const result=await page.locator('.rc-lines').textContent();
    const stats=await page.evaluate(()=>({...cs.steam}));
    assert.equal(stats.score,Math.max(0,100-stats.hits*14),'Dodge score must depend only on avoided hits');
    assert.equal(await page.locator('.dodge-word,.dodge-object,.dodge-line').count(),0,'End cleanup left active bullets');
    await page.locator('[data-test="step-next"]').click();await page.evaluate(()=>window.running);
    return {result,stats};
  };

  await page.evaluate(()=>startSteam(10));
  const button=page.locator('[data-test="dodge-refresh"]');await button.waitFor();
  const field=await page.locator('.dodge').evaluate(n=>({width:parseFloat(n.style.width),height:parseFloat(n.style.height),radius:Number(n.dataset.refreshRadius)}));
  assert.deepEqual(field,{width:784,height:414,radius:90});
  assert(field.radius/Math.min(field.width,field.height)<.25,'Lv1 radius must be less than a quarter of the short side');
  assert(await button.isDisabled());assert.equal(await button.getAttribute('data-remaining'),'1');
  await page.waitForFunction(()=>!document.querySelector('[data-test="dodge-refresh"]').disabled);
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'x',repeat:true,bubbles:true})));
  assert.equal(await button.getAttribute('data-remaining'),'1','Repeated key spent the only refresh');
  if(shots) await savePortrait(page, {path:`${shots}/${name}-refresh-medium-before.png`});
  const medium=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const deadline=performance.now()+8000;
    const box = document.querySelector('.dodge');
    // 冒頭の左右対称な結晶列の左側へ寄る。中央で待つと、後続のランダムな弾幕次第で
    // 次の射出直前に近距離と中距離の弾がそろわず、消去範囲を比べられない。
    const area = box.getBoundingClientRect();
    box.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse',
      clientX: area.left + area.width * .3, clientY: area.top + area.height * .5 }));
    let lastPair = 0, pairPeriod = 0;
    const pairs = new MutationObserver(list => {
      const crystals = list.filter(m => m.target === box)
        .flatMap(m => [...m.addedNodes]).filter(n => n.matches?.('.dodge-object.crystal'));
      if (crystals.length !== 2) return;
      const now = performance.now();
      if (lastPair) pairPeriod = now - lastPair;
      lastPair = now;
    });
    pairs.observe(box, {childList:true});
    const attempt=()=>{
      const radius=T.steam.refreshEffect().radius,b=enemies();
      const untilPair = lastPair + pairPeriod - performance.now();
      // Use refresh just before a known beat so its normal rest can never look like a postponed spawn.
      if(untilPair > 0 && untilPair < 600 && !document.querySelector('.dodge-heart').classList.contains('shield')&&
          b.some(b=>b.distance<=radius)&&b.some(b=>b.distance>radius&&b.distance<=180)) {
        pairs.disconnect();
        const times=window.spawnTimes={at:performance.now(),next:0};
        const observer=new MutationObserver(list=>{
          if(list.some(m=>[...m.addedNodes].some(n=>n.matches?.('.dodge-formation,.dodge-object,.dodge-line')))) {
            times.next=performance.now();observer.disconnect();
          }
        });observer.observe(document.querySelector('.dodge'),{childList:true,subtree:true});
        // Observe and consume in one task: bullets cannot move between them.
        resolve(consume('x'));return;
      }
      if(performance.now()>=deadline) {pairs.disconnect();reject(new Error('No unshielded near/far refresh opportunity before a firing beat'));return;}
      requestAnimationFrame(attempt);
    };
    attempt();
  }));
  assert(medium.near>0&&medium.far>0,JSON.stringify(medium));assert(medium.correctlyRemoved);
  assert.equal(medium.remaining,medium.far,'Refresh removed bullets outside its radius');
  assert(medium.oldRangeKept>0,'Lv1 must preserve real bullets inside the old 180px radius but outside the new radius');
  console.log(`[refresh] PASS: ${name} Lv1 90px / short side 414px = ${(field.radius/field.height*100).toFixed(1)}%; ${medium.oldRangeKept} real bullets in the old range survived`);
  assert.equal(medium.levelAfter,medium.levelBefore,'Base refresh healed mental state');
  assert(medium.missesUnchanged&&medium.tempUnchanged);
  assert.equal(await button.getAttribute('data-remaining'),'0');assert(await button.isDisabled());assert.equal(await page.locator('.dodge-refresh-fx').count(),1);
  const shield=await page.evaluate(async()=>{
    const mental=document.querySelector('[data-test="mental-trace"]'),hit=mental.dataset.hits;
    await new Promise(requestAnimationFrame);
    return {same:hit===mental.dataset.hits,shield:document.querySelector('.dodge-heart').classList.contains('shield')};
  });
  if(shield.same&&!medium.shieldBefore) assert(!shield.shield,'Base refresh granted invulnerability');
  if(shots) await savePortrait(page, {path:`${shots}/${name}-refresh-medium-after.png`});
  await page.waitForFunction(()=>spawnTimes.next,null,{timeout:1500});
  assert(await page.evaluate(()=>spawnTimes.next-spawnTimes.at)<800,'Refresh postponed the spawning schedule');
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'x',repeat:true,bubbles:true})));
  await page.keyboard.press('Space');assert.equal(await button.getAttribute('data-remaining'),'0');assert(await button.isDisabled());
  await page.waitForSelector('.dodge-word,.dodge-object');
  const empty=await page.evaluate(()=>{
    const before=enemies().map(b=>b.node);window.dispatchEvent(new KeyboardEvent('keydown',{key:'x',bubbles:true}));
    return before.every(n=>n.isConnected);
  });assert(empty,'Empty stock still cleared bullets');
  assert(Number(await button.getAttribute('data-cooldown')) > 6, 'Refresh recharged immediately');
  const chargeStarted=performance.now();
  await page.waitForFunction(()=>!document.querySelector('[data-test="dodge-refresh"]').disabled,null,{timeout:10000});
  assert(performance.now()-chargeStarted>6000, 'Recharge bypassed the 8-second wait');
  assert.equal(await button.getAttribute('data-remaining'),'1');
  assert.equal(await button.locator('.action-recharge').textContent(),'');
  // 規則弾の通り道が空く瞬間にもリチャージは完了する。範囲に実弾が入ったフレームで使う。
  const second=await (await page.waitForFunction(()=>{
    const radius=T.steam.refreshEffect().radius;
    return enemies().some(b=>b.distance<=radius) && consume('x');
  },null,{timeout:5000})).jsonValue();
  assert(second.near>0&&second.correctlyRemoved,'Recharged refresh did not clear real bullets');
  assert.equal(await button.getAttribute('data-remaining'),'0');assert(await button.isDisabled());
  const baseResult=await finish();assert.equal(baseResult.stats.refreshesUsed,2);
  assert.match(baseResult.result,/リフレッシュで2回/);
  console.log('[refresh] PASS: actual 8-second recharge and second use, small range, no base healing/invulnerability/spawn delay, repeat/cooldown guards and hit-based score');

  await page.evaluate(()=>startSteam(41));
  // 新しい作業台は素材decode後に蒸らし画面を作る。未生成のtraceを参照しない。
  await page.locator('[data-test="mental-trace"]').waitFor();
  await page.waitForFunction(()=>{
    if (document.querySelector('[data-test="mental-trace"]').dataset.level === 'shaken') return true;
    const target = steamInterceptPoint();
    if (target) {
      const box = document.querySelector('.dodge'), r = box.getBoundingClientRect();
      box.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse',
        clientX: r.left + target.x / parseFloat(box.style.width) * r.width,
        clientY: r.top + target.y / parseFloat(box.style.height) * r.height }));
    }
    return false;
  },null,{timeout:10000});
  const recovered=await page.evaluate(()=>consume('x'));
  assert.equal(recovered.levelBefore,'shaken');assert.equal(recovered.levelAfter,'unsteady','Growth refresh must recover exactly one mental level');
  assert(recovered.missesUnchanged&&recovered.tempUnchanged&&recovered.correctlyRemoved);
  if(shots) await savePortrait(page, {path:`${shots}/${name}-refresh-grown-recovery.png`});
  await finish();

  await page.evaluate(()=>startSteam(100));
  await page.locator('[data-test="mental-trace"]').waitFor();
  await page.waitForFunction(()=>enemies().length>=3);
  const full=await page.evaluate(()=>consume('x'));
  assert(full.near>=3&&full.correctlyRemoved);assert.equal(full.remaining,0);
  // 根性★5は3回持てる。K06が無いので最後の1回も全範囲。
  assert.equal(await button.getAttribute('data-remaining'),'2');assert(await button.isEnabled());
  assert.match(await button.textContent(),/リフレッシュ ×2/);
  await button.click();await button.click();
  assert.equal(await button.getAttribute('data-remaining'),'0');assert(await button.isDisabled());
  assert.equal(await page.locator('.dodge-refresh-fx').last().evaluate(n=>parseFloat(n.style.getPropertyValue('--reach'))),Math.hypot(784,414),'Guts-granted last refresh must keep full range');
  await finish();
  // 実際のfocusとkeydown/keyupを使う。windowへの合成dispatchだけでは、
  // Spaceが精密ボタンの既定clickに奪われる不具合を検出できない。
  await page.evaluate(()=>startSteam(10));
  await button.waitFor();
  await page.waitForFunction(()=>!document.querySelector('[data-test="dodge-refresh"]').disabled);
  const precision=page.locator('[data-test="dodge-precision"]');
  await precision.focus();
  await page.keyboard.press('Enter');
  assert.equal(await precision.getAttribute('aria-pressed'),'true','Enter must activate the focused precision control');
  await page.keyboard.down('Space');
  await page.keyboard.down('Space'); // repeat must neither spend twice nor toggle precision
  await page.keyboard.up('Space');
  assert.equal(await button.getAttribute('data-remaining'),'0','Focused action swallowed Space refresh');
  assert.equal(await precision.getAttribute('aria-pressed'),'true','Space also activated the focused button');
  await page.keyboard.press('x');
  assert.equal(await button.getAttribute('data-remaining'),'0');
  await page.waitForFunction(()=>!document.querySelector('[data-test="dodge-refresh"]').disabled,null,{timeout:10000});
  await precision.focus(); await page.keyboard.press('X');
  assert.equal(await button.getAttribute('data-remaining'),'0','Focused action swallowed X refresh');
  await page.waitForFunction(()=>!document.querySelector('[data-test="dodge-refresh"]').disabled,null,{timeout:10000});
  if(mobile) await button.tap(); else await button.click();
  assert.equal(await button.getAttribute('data-remaining'),'0','Pointer refresh failed after keyboard use');
  const focusedResult=await finish();
  assert.equal(focusedResult.stats.refreshesUsed,3,'Focus/native click or repeat caused duplicate/missing uses');
  console.log('[refresh] PASS: focused Space/X, Enter activation, repeat/cooldown guards and pointer recharge; exactly three uses');
  assert.deepEqual(errors,[]);
  console.log('[refresh] PASS: one base charge, guts★4/★5 and K06 add charges; growth expands range, adds one-step mental recovery, and unlocks full-field clearing');
  await page.close();
}
try {
  for (const [name,viewport,mobile] of [['desktop',{width:1280,height:720},false],['mobile',{width:844,height:390},true]]) {
    await checkRefresh(name,viewport,mobile);
  }
} finally {await browser.close();}
