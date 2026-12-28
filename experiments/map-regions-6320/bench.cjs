const fs = require('node:fs'), {chromium} = require('playwright');
const scene=require('./scene.cjs');
const cases=['tokyo-day','tokyo-night','dubai-day','dubai-dusk'];
const base=process.env.BASE || '/experiments/map-regions-6320/regions.js';
const mode=process.argv[2];
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
async function prepare(page){
 await page.evaluate(async path=>{
  const {mountRegions}=await import(path);
  const q=s=>document.querySelector(s);
  window.regions=m=>{
    window.dispose?.();window.dispose=null;
    if(m!=='A') window.dispose=mountRegions(q('.vt-map-img'),m==='C'||m==='S');
    q('#no-glow')?.remove();
    if(m==='S'){
      const sty=document.createElement('style');sty.id='no-glow';
      sty.textContent='.shore::before,.shore::after{content:none!important}';
      document.head.append(sty);
    }
    return document.querySelectorAll('.shore canvas').length;
  };
  window.ripples=()=>q('.shore')?.getAnimations({subtree:true}).filter(a=>a.animationName==='shoreLight').length||0;
  window.geometry=()=>{
    const box=n=>{const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height]};
    const buttons=[...document.querySelectorAll('.vt-pin')].map(p=>({
      id:p.dataset.spot,origin:box(p),rect:box(p.querySelector('.vt-pin-hit')),
      pointer:getComputedStyle(p.querySelector('.vt-pin-body')).pointerEvents,
      hit:getComputedStyle(p.querySelector('.vt-pin-hit')).pointerEvents,
    }));
    const overlaps=[];
    for(const [i,b] of buttons.entries())for(const c of buttons.slice(i+1)){
      const [x,y,w,h]=b.rect,[u,v,s,t]=c.rect, l=Math.max(x,u),top=Math.max(y,v),right=Math.min(x+w,u+s),bottom=Math.min(y+h,v+t);
      if(l>=right||top>=bottom)continue;
      overlaps.push({ids:[b.id,c.id],probes:[.2,.5,.8].map(f=>{
        const a=l+(right-l)*f,b=top+(bottom-top)*f,target=document.elementFromPoint(a,b);
        return [a,b,target?.closest('.vt-pin')?.dataset.spot,target?.className];
      })})
    }
    return {buttons,overlaps,selected:q('.vt-pin[aria-current=true]')?.dataset.spot,lights:ripples()};
  }
  window.events=[];
  addEventListener('pointerdown',event=>{
    if(!window.record)return;
    const start=performance.now();
    const row={t:start,x:event.clientX,y:event.clientY,down:event.target.closest('.vt-pin')?.dataset.spot,target:event.target.className,frames:[]};
    window.record=false;events.push(row);
    let last;
    function frame(now){
      if(last!==undefined)row.frames.push(now-last);
      last=now;
      const dt=performance.now()-start;
      if(!q('.vt-map.overview') && !row.ms){
        row.ms=dt;row.id=q('.vt-pin[aria-current=true]')?.dataset.spot;
      }
      if(dt<265 || (!row.ms && dt<1200)) requestAnimationFrame(frame);
    }
    window.captureRow=row;
    requestAnimationFrame(frame);
  },true);
  addEventListener('click',e=>{
    if(!window.captureRow)return;
    const r=window.captureRow;r.click=performance.now()-r.t;r.to=e.target.closest('.vt-pin')?.dataset.spot;
    window.captureRow=null;
  },true);
  window.measure=duration=>new Promise(resolve=>{
    let last,first;const frames=[];
    function step(time){
      if(last!==undefined)frames.push(time-last);else first=time;
      last=time;
      if (last-first<duration) requestAnimationFrame(step);
      else resolve({frames,ms:last-first,fps:frames.length*1000/(last-first),lights:ripples(),overview:!!q('.vt-map.overview')});
    }
    requestAnimationFrame(step);
  })
 },base);
}
async function set(page,m,chapter){
 const n=await page.evaluate(m=>window.regions(m),m);
 if(n!==((m==='A'||chapter===4)?0:2)) throw Error('mount: '+m+' '+n);
}
async function tour(page,only){
 const result=[];
 const g=await page.evaluate(()=>geometry());
 for(const p of g.buttons){
   if(only&&!only.includes(p.id))continue;
   const [x,y,w,h]=p.rect;
   await page.evaluate(()=>window.record=true);
   await page.touchscreen.tap(x+w/2,y+h/2);
   await sleep(290);
   await page.waitForFunction(()=>!!events.at(-1)?.ms,undefined,{timeout:1200}).catch(()=>{});
   const r=await page.evaluate(()=>{
     const row=events.at(-1);
     return {...row,lights:ripples(),image:document.querySelector('.vt-map-img').naturalWidth,overview:!!document.querySelector('.vt-map.overview')};
   });
   result.push({...r,expected:p.id,ok:p.id===r.id&&!r.overview});
   if(!r.overview) await page.evaluate(()=>document.querySelector('[data-test=vt-chip-wide]').click());
   await sleep(260);
   await page.waitForFunction(()=>document.querySelector('.vt-map.overview') && !document.querySelector('.vt-map-pan').getAnimations().some(a=>a.playState==='running'),undefined,{timeout:1500});
 }
 return result;
}
async function run(b,city,time,chapter,width,expanded=false){
 const key=[mode,chapter,city,time,width,expanded?'all':'base'].join('-');
 const out={key,chromium:b.version(),errors:[],images:[]};
 function save(){fs.writeFileSync('runs/'+key+'.json',JSON.stringify(out,null,1))}
 const page=await b.newPage({viewport:{width,height:width===390?844:568},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 let stamp='entry';
 page.on('pageerror',e=>out.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)out.errors.push(r.url())});
 page.on('request',r=>{if(r.resourceType()==='image')out.images.push([stamp,r.url()])});
 page.setDefaultTimeout(15000);
 out.scene=await scene(page,city,time,chapter,false,expanded);
 await prepare(page);
 console.log('start',new Date().toISOString(),key,out.scene.pins.length);
 const order='ABCBCACAB';
 if (mode==='settled') {
    await page.waitForLoadState('networkidle');
    stamp='preload';
    // Warm all destination photographs and one complete trip round the pins.
    await set(page,'A',chapter);out.preload=await tour(page);await sleep(600);
 }
 const firstId=out.scene.pins[0];
 const target=city==='tokyo'?'ch5_tokyo_park':'ch5_dubai_creek';
 if(mode==='fps'){
   out.warm={};out.overview=[];out.focus=[];
   // First exposure and selection are separate from steady state.
   for(const m of 'ABC'){
     stamp=m+'-warm';await set(page,m,chapter);await sleep(470);
     out.warm[m]=await tour(page);save()
   }
   for(const m of order){
      stamp=m+'-fps';await set(page,m,chapter);await sleep(470);
      const f=await page.evaluate(()=>measure(3000));
      out.overview.push({m,...f});save(); console.log(key,'wide',m,f.fps.toFixed(2),f.overview)
   }
 }
 if(mode!=='water'){
   out.taps={};out.layout={};
   const sequence=cases.indexOf(city+'-'+time);
   for(const m of ['ABC','BCA','CAB','CBA'][sequence]){
      stamp=m+'-mounted';await set(page,m,chapter);await sleep(470);
      stamp=m+'-tap';
      // Last selected pin is matched for all geometry and overlap checks.
      await tour(page,[firstId]);
      out.layout[m]=await page.evaluate(()=>geometry());
      const data=await tour(page);
      out.taps[m]=data;
      save();console.log(key,m,data.length,'failed',data.filter(a=>!a.ok).map(d=>[d.expected,d.down,d.id]));
   }
 }
 if(mode==='water'||mode==='fps'){
   stamp='focus';await set(page,'A',chapter);
   await page.locator('.vt-pin[data-spot="'+target+'"] button').tap();
   await sleep(470);
   out.focus=[];
   for(const m of 'ASCSCACAS'){
     stamp=m+'-water';await set(page,m,chapter);await sleep(470);
     const f=await page.evaluate(()=>measure(7000));
     out.focus.push({m,...f});save(); console.log(key,'focus',m,f.fps.toFixed(2),f.lights)
   }
 }
 await page.evaluate(()=>regions('A'));
 out.broken=await page.evaluate(()=>[...document.images].filter(i=>i.src&&i.complete&&!i.naturalWidth).map(i=>i.src));
 console.log('end',key,out.errors,out.broken);
 save();await page.close()
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  for(const name of process.argv.length>3?process.argv.slice(3):cases){
    const [city,time]=name.split('-');
    if(mode==='small'||mode==='settled')await run(b,city,time,5,320);
    else if(mode==='ch4'){if(city==='dubai')for(const w of [320,390])await run(b,city,time,4,w)}
    else if(mode==='extra'){for(const w of [320,390])await run(b,city,time,5,w,true)}
    else await run(b,city,time,5,390)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
