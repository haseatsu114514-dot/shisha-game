/** Controls outside the performance run. Actual taps and the #6321 boundary. */
const {chromium}=require('playwright');
const fs=require('fs'), scene=require('./scene.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const repeat=process.argv[2]==='repeat';
const write=data=>fs.writeFileSync(repeat?'repeat.json':'extra.json',JSON.stringify(data,null,1));
const pairs=[['tokyo','night'],['tokyo','day'],['dubai','day'],['dubai','dusk'],['dubai','day',4],['dubai','dusk',4]];
async function ready(p) {
  await p.waitForFunction(()=>document.querySelector('.vt-map.overview') && !document.querySelector('.vt-map-pan').getAnimations().some(a=>a.playState==='running'));
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
}
async function click(p,id,x,y){
 const a=await p.evaluate(({id,x,y})=>{
    const el=document.querySelector('[data-spot="'+id+'"] .vt-pin-hit');
    const r=el.getBoundingClientRect();
    const mx=x??r.x+r.width/2, my=y??r.y+r.height/2;
    const target=document.elementFromPoint(mx,my);
    window.tapping={mx,my,id,before:document.querySelector('.vt-pin[aria-current=true]')?.dataset.spot,
        element:target.className,spot:target.closest('.vt-pin')?.dataset.spot};
    return window.tapping;
 },{id,x,y});
 await p.touchscreen.tap(a.mx,a.my);
 await p.waitForFunction(()=>!document.querySelector('.vt-map.overview'),null,{timeout:1000}).catch(()=>{});
 await sleep(210);
 const result=await p.evaluate(()=>{
   const sel=document.querySelector('.vt-pin[aria-current=true]')?.dataset.spot;
   const overview=!!document.querySelector('.vt-map.overview');
   const out={...window.tapping,sel,overview,ok:!overview&&sel===window.tapping.id};
   if(!overview)document.querySelector('[data-test=vt-chip-wide]').click();
   return out;
 });
 await sleep(215);await ready(p);return result;
}
async function run(){
 const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
 const data=[];
 try {
 for(const width of (repeat ? [390] : [390,320])){
  const page=await b.newPage({viewport:{width,height:width===390?844:568},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  let result;
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.url())});page.on('pageerror',e=>result.errors.push(e.message));
  page.setDefaultTimeout(16000);
  for(const [city,time,ch=5] of pairs){
   if(repeat ? ch!==5 : city==='dubai'&&ch===5&&time==='dusk')continue;
   result={city,time,ch,width,errors:[],boundary:[],taps:[],sizes:[]};
   result.scene=await scene(page,city,time,ch,false,ch===5);
   data.push(result);
   await page.evaluate(async()=>{
     window.setup=async m=>{
       const {mountRegions}=await import('/experiments/map-regions-6320/regions.js');
       window.dispose?.();
       window.dispose=m!=='A'?mountRegions(document.querySelector('.vt-map-img'),m==='C'):undefined;
       return [m,document.querySelectorAll('.shore canvas').length];
     }
     addEventListener('pointerdown',event=>{
      if(window.tapping){window.tapping.down=event.target.className;window.tapping.downSpot=event.target.closest('.vt-pin')?.dataset.spot;}
     },true);
   });
   for(const m of 'ABC'){
     result.sizes.push(await page.evaluate(m=>setup(m),m));
     await ready(page);
     if(city==='tokyo'&&time==='night'&&width===390){
       for(const previous of ['ch5_tokyo_shop','ch5_to_dubai']){
         const r=await click(page,previous);
         const border=await click(page,'ch5_to_dubai',118.949,191.503);
         result.boundary.push({m,previous,setup:r,border});
       }
     }
     for(const id of result.scene.pins){
       if(ch===5&&!/saku|kumogama|noor/.test(id))continue;
       if(ch===4&&m==='B')continue;
       result.taps.push({m,...await click(page,id)});
     }
   }
   await page.evaluate(()=>setup('A'));
   await page.evaluate(()=>qaCloseMap());await sleep(550);
   result.detached=await page.locator('.vt-map-img').count()===0;
   await page.evaluate(()=>qaOpenMap());
   await page.locator('.vt-map:not(.map-loading) .vt-pin').first().waitFor({state:'attached'});
   await page.evaluate(()=>document.querySelector('.vt-map-img').decode());await sleep(470);
   result.remounted=await page.evaluate(()=>setup('C'));
   await page.evaluate(()=>setup('A'));
   write(data);console.log(city,time,ch,width,result.scene.pins.join(','),result.taps.filter(x=>!x.ok),result.boundary.map(x=>x.border.ok),result.errors);
  }
  await page.close();
 }
 }finally{await b.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});
