// Read-only comparison with the second, independently updated #6304 prototype.
const fs=require('node:fs'),{chromium}=require('playwright'),scene=require('./scene.cjs');
const tile=fs.readFileSync(process.env.MAP_TILES || '/workspace/draft6304/patches.js','utf8');
const hash=require('node:crypto').createHash('sha256').update(tile).digest('hex');
const times=['tokyo-day','tokyo-night','dubai-day','dubai-dusk'];
const order=['ABGCE','BCAEG','CEBGA','EGCAB','GAEBC'];
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try {
 const results={draft:'c858f0e10b4dfe8989df6402c07c095f135b8e76',sha256:hash,version:browser.version(),cases:{}};
 for(const [i,key] of times.entries()){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const row=results.cases[key]={errors:[],series:[],images:[]};
   page.on('pageerror',e=>row.errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400)row.errors.push(r.url())});
   row.scene=await scene(page,...key.split('-'));
   await page.waitForLoadState('networkidle');
   await page.evaluate(async other=>{
     const {mountRegions}=await import('/experiments/map-regions-6320/regions.js');
     const {mountPatches}=await import(other);
     const img=document.querySelector('.vt-map-img');
     let off;
     window.install=m=>{
        off?.();
        off=m==='G'?mountPatches(img):m==='A'?null:mountRegions(img,m==='C'||m==='E');
        const planes=[...document.querySelectorAll('.shore canvas')];
        if(planes.length!==(m==='A'?0:2))throw Error('Mount '+m);
        if(m==='E') {
          const scale=img.offsetWidth/2048;
          for (const c of planes) {
            const {x,y}=c.dataset;
            Object.assign(c.style,{left:'0px',top:'0px',width:c.width+'px',height:c.height+'px',
              transformOrigin:'0 0',transform:'scale('+scale+') translate('+x+'px,'+y+'px)'});
          }
        }
        return planes.map(c=>c.width*c.height);
     };
     window.timeWide=()=>new Promise(resolve=>{
        const frames=[];
        function tick(t){
          if(!document.querySelector('.vt-map.overview'))throw Error('Not overview');
          frames.push(t);
          if(t-frames[0]<3000)requestAnimationFrame(tick);
          else resolve({frames,fps:(frames.length-1)*1000/(t-frames[0])});
        }
        requestAnimationFrame(tick);
     });
   },'data:text/javascript;base64,'+Buffer.from(tile).toString('base64'));
   for (const m of 'ABCGE'){
     await page.evaluate(m=>install(m),m);await page.waitForTimeout(400);
   }
   page.on('request',r=>{if(r.resourceType()==='image')row.images.push(r.url())});
   for(let turn=0;turn<3;turn++){
     for(const m of order[(i+2*turn)%5]){
        const areas=await page.evaluate(m=>install(m),m);
        await page.waitForTimeout(470);
        row.series.push({m,areas,...await page.evaluate(()=>timeWide())});
        fs.writeFileSync('control.json',JSON.stringify(results));
     }
   }
   row.fps=Object.fromEntries([...'ABCGE'].map(m=>[m,row.series.filter(s=>s.m===m).reduce((a,b)=>a+b.fps,0)/3]));
   await page.evaluate(()=>install('A'));
   await page.close();
   fs.writeFileSync('control.json',JSON.stringify(results));
   console.log(key,row.fps,row.errors,row.images);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
