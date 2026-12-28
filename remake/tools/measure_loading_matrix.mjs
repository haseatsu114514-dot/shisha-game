// #609: first-use / cached scene on standard and small portrait screens, with optional CDP network limits.
// Uses disposable contexts and real scene/image/transition code; never a player's saved storage.
import { portraitOptions, savePortrait } from '../test/browser/portrait.mjs';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const { entry:base, readySelector, viewport:standard, ...touch }=portraitOptions;
const out=path.resolve(process.env.AUDIT_DIR||'.codex/artifacts/ch1-loading/matrix');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE_PATH?{executablePath:process.env.CHROME_EXECUTABLE_PATH}:{})});
const results=[];
try {
  for(const viewport of [standard,{width:320,height:568}])for(const limited of [false,true]){
    const label=`touch-${viewport.width}x${viewport.height}-${limited?'128k-150ms':'local'}`;
    const context=await browser.newContext({viewport,...touch});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const start=Date.now();await page.goto(base);
    await page.locator('#boot').waitFor({state:'detached',timeout:30000});
    await page.locator(readySelector).waitFor();
    const bootMs=Date.now()-start;
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js'),ui=await import('./js/core/ui.js'),data=await import('./js/core/data.js'),vn=await import('./js/vn/engine.js');
      core.newGame();
      // 縦画面は話者だけを描く。初登場の演出は計測に混ぜない。
      (await import('./js/vn/intro.js')).markIntroSeen('oneesan');
      core.config.textSpeed=4;ui.clearScreen();
      await ui.setBg(data.bgUrl('bg_tonari_inside_day'),{instant:true});
      window.M={core,ui,data,vn,rows:[]};
      vn.hooks.onLine=()=>{M.current.first=performance.now();};
      new MutationObserver(records=>{
        for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&n.matches('.vt-cover-line')){
          const event={text:n.textContent,start:performance.now()};M.current?.loading.push(event);
          const observer=new MutationObserver(()=>{if(!n.isConnected){event.end=performance.now();observer.disconnect();}});
          observer.observe(document.body,{subtree:true,childList:true});
        }
      }).observe(document.body,{subtree:true,childList:true});
    });
    if(limited){
      const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:128*1024,uploadThroughput:128*1024,connectionType:'cellular3g'});
    }
    for(const cache of ['first-use','warm']){
      await page.evaluate(cache=>{
        M.stop=new AbortController();M.current={cache,start:performance.now(),first:null,loading:[]};M.rows.push(M.current);
        M.play=M.vn.play({dialogue_id:'loading_matrix',lines:[{text:'画像を待ってから同じ場面を出す。',speaker:'oneesan',face:'ura_normal'}]},
          {bg:'bg_home_day',signal:M.stop.signal});
      },cache);
      // Same point during the intentional curtain, whether or not a loading notice is present.
      await page.waitForTimeout(700);
      await savePortrait(page,{path:path.join(out,`${label}-${cache}-700ms.png`)});
      await page.waitForFunction(()=>M.current.first!==null,null,{timeout:20000});
      await page.waitForFunction(()=>document.querySelector('.vt-shell[data-scene="vn"] [data-test="vt-text"]')?.textContent==='画像を待ってから同じ場面を出す。');
      await page.evaluate(()=>{M.current.readable=performance.now();});
      const actor='.vt-actors img.vt-actor[data-id="oneesan"]:not(.leave)';
      await page.locator(actor).evaluate(async img=>{
        await img.decode();
        M.current.portraitDecoded=img.complete&&img.naturalWidth>0;
        M.current.resources=performance.getEntriesByType('resource').filter(r=>r.startTime>=M.current.start).map(r=>({url:r.name,duration:r.duration,transferSize:r.transferSize,decodedBodySize:r.decodedBodySize,kind:r.initiatorType}));
      });
      // 読めた時刻と通信記録を確定してから、記録写真だけは立ち絵が現れきるまで待つ。
      await page.waitForFunction(selector=>{
        const img=document.querySelector(selector);
        return img?.naturalWidth>0 && !img.classList.contains('enter') && Number(getComputedStyle(img).opacity)>.98;
      },actor);
      await savePortrait(page,{path:path.join(out,`${label}-${cache}-ready.png`)});
      await page.evaluate(async()=>{M.stop.abort();await M.play;await M.ui.setBg(M.data.bgUrl('bg_tonari_inside_day'),{instant:true});});
    }
    results.push({label,base,viewport,mobile:touch.isMobile,limited,bootMs,errors,rows:await page.evaluate(()=>M.rows)});
    console.log(JSON.stringify(results.at(-1)));await context.close();
  }
}finally{
  await fs.writeFile(path.join(out,'matrix.json'),JSON.stringify({browser:browser.version(),results},null,2)+'\n');
  await browser.close();
}
