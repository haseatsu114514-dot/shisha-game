const fs=require('fs'),scene=require('../scene.cjs'),{chromium}=require('playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cases=[['tokyo','night'],['dubai','dusk'],['tokyo','day'],['dubai','day'],['tokyo','day',5,true],['dubai','day',4],['dubai','dusk',4]];
const save=(name,x)=>fs.writeFileSync(name,JSON.stringify(x,null,2));
async function sample(p){
 return p.evaluate(()=>{
 const r=el=>{let {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height]};
 const shore=document.querySelector('.shore');
 const animations=shore?.getAnimations({subtree:true})?.map(a=>[a.animationName,a.currentTime,a.effect.getTiming().delay,a.effect.getTiming().duration]);
 return {current:document.querySelector('.vt-pin[aria-current=true]')?.dataset.spot,map:r(document.querySelector('.vt-map-img')),overview:!!document.querySelector('.vt-map.overview'), reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  canvas:[...document.querySelectorAll('.shore canvas')].map(r),
  layers:shore?[...['::before','::after']].map(k=>{let s=getComputedStyle(shore,k);return [s.animationName,s.left,s.top,s.width,s.height,s.transform,s.opacity]}):[],
  animations:animations||[], pins:Object.fromEntries([...document.querySelectorAll('.vt-pin')].map(el=>[el.dataset.spot,{anchor:r(el),body:r(el.querySelector('.vt-pin-body')),hit:r(el.querySelector('.vt-pin-hit'))}]))};
 })
}
async function show(p,mode){return p.evaluate(async m=>{
 if(window.release)window.release();
 const {mountRegions}=await import('/experiments/map-regions-6320/regions.js');
 window.release=mountRegions(document.querySelector('.vt-map-img'),m==='C');
 },mode)}
async function tap(p,spot) {
 const box=await p.locator('.vt-pin[data-spot="'+spot+'"] .vt-pin-hit').boundingBox();
 await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await p.waitForSelector('.vt-map:not(.overview) .vt-pin[aria-current=true][data-spot="'+spot+'"]',{state:'attached',timeout:2000});
}
async function record(p,file,spot) {
 const c=await p.context().newCDPSession(p);
 const frames=[]; const dir=process.env.FRAMES||'/workspace/scratch/map-recording';
 fs.mkdirSync(dir+'/'+file,{recursive:true});
 c.on('Page.screencastFrame',({data,metadata,sessionId})=>{
   c.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
   fs.writeFileSync(dir+'/'+file+'/'+frames.length+'.jpg',Buffer.from(data,'base64'));
   frames.push(metadata.timestamp);
 });
 await c.send('Page.startScreencast',{format:'jpeg',quality:97,everyNthFrame:2});
 await sleep(400);await tap(p,spot);await sleep(500);
 const samples=[await sample(p)];
 for(let i=0;i<10;i++){await sleep(720);samples.push(await sample(p));}
 await c.send('Page.stopScreencast');await c.detach();
 save(file+'-recording.json',{frames,samples});
 console.log(file,frames.length,frames.at(-1)-frames[0]);
}
let shared;
async function run(b,width,city,time,chapter=5,rain=false) {
 const height=width===390?844:568;
 const file=chapter+'-'+city+'-'+time+'-'+width+(rain?'-rain':'');
 if(process.env.RESUME && fs.existsSync(file+'.json'))return;
 const p=shared || await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 if(shared) {
    await p.evaluate(async()=>{window.release?.();window.release=null;await qaCloseMap()});
    await sleep(500);await p.setViewportSize({width,height});
 }
 const bad=[];p.on('response',r=>{if(r.status()===404)bad.push(r.url())});
 try {
 const scenePage=shared?new Proxy(p,{get(t,k){if(k==='goto')return async()=>{};if(k==='locator')return (...a)=>a[0]==='[data-test="vt-title-new"]'?{waitFor:async()=>{}}:p.locator(...a);return typeof t[k]==='function'?t[k].bind(t):t[k];}}):p;
 const info=await scene(scenePage,city,time,chapter,rain);
 const out={file,info,bad};
 const snap=async label=>{out[label]=await sample(p);await p.screenshot({path:file+'-'+label+'.png'})};
 await snap('A');
 await show(p,'B');await sleep(120);out.B=await sample(p);
 await show(p,'C');await sleep(160);await snap('C');
 if(chapter===5) {
 const spot=city==='tokyo'?'ch5_tokyo_park':'ch5_dubai_creek';
 if(time!=='day'&&width===390)await record(p,file,spot);
 else {await tap(p,spot);await sleep(500);}
 await snap('focus');
 await p.emulateMedia({reducedMotion:'reduce'});await sleep(150);out.reduced=await sample(p);
 await p.emulateMedia({reducedMotion:'no-preference'});await sleep(180);out.resumed=await sample(p);
 await p.locator('[data-test="vt-chip-wide"]').tap();await sleep(390);out.returned=await sample(p);
 await tap(p,info.pins.find(id=>id!==spot));await sleep(390);out.other=await sample(p);
 }
 save(file+'.json',out);console.log(file,out.C.canvas.length,out.focus?.animations,out.reduced?.animations,bad.length);
 shared=p;
 }catch(e){shared=null;await p.close();throw e}
}
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{for (const w of [390,320])for(const args of cases){if(w===320&&args[2]===4)continue;
if(process.argv[2]&&!((args.join('')+w).includes(process.argv[2])))continue;
try{await run(b,w,...args)}catch(e){console.error(w,args,e)}}}finally{await b.close()}})();
