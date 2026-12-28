// Browser QA only. The full-size canvases below are measuring instruments, never part of regions.js.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const sharp = require('sharp');
const scene = require('../scene.cjs');
const local = (file) => path.join(__dirname,file);
const baseline = process.env.MAP_6304 || '/workspace/draft6304/flatten.js';
const draft = fs.readFileSync(baseline, 'utf8');
const modes = ['A','D','B','C'];
const labels = {tokyo:'東京',dubai:'ドバイ',day:'昼',night:'夜',dusk:'夕方'};
const rects = {tokyo:[[430,350,120,90],[720,850,144,144]],dubai:[[1786,288,87,72],[1560,940,324,372]]};
const crops = {
  tokyo:[['駐車場　窓と車輪',427,354,126,88,3],['駅前　白線とバス後方',697,837,189,170,2]],
  dubai:[['運河　花壇の縁',1780,293,96,67,4],['空港　係員と上端の柵',1702,963,128,96,3],['空港　街灯と下端の柵',1689,1178,192,132,2]],
};
const sha = (x)=>createHash('sha256').update(x).digest('hex');
const data = {revision:'f64ea779b6873e6c004ddf79e5853a020da5ed6e',draft:'7e17c1c2342f7bfabdd11cbfee8a815b0a346002',draftSha:sha(draft),rects,crops,results:{}};
function compare(bufA,bufB,width,areas) {
  if(bufA.length!==bufB.length || bufA.length%4) throw Error('Invalid RGBA buffer');
  const tally = Array.from({length:areas.length+1},()=>({total:0,diff:0,max:0}));
  for(let i=0; i<bufA.length; i+=4) {
    const x=(i/4)%width,y=Math.floor(i/4/width);
    const zone = areas.findIndex(([a,b,w,h])=>x>=a&&y>=b&&x<a+w&&y<b+h)+1;
    const d = Math.max(Math.abs(bufA[i]-bufB[i]),Math.abs(bufA[i+1]-bufB[i+1]),Math.abs(bufA[i+2]-bufB[i+2]),Math.abs(bufA[i+3]-bufB[i+3]));
    const bucket = tally[zone]; bucket.total++; if(d){ bucket.diff++;bucket.max=Math.max(bucket.max,d); }
  }
  return tally;
}
function compareAll(images,width,rectangles) {
  return Object.fromEntries(['AD','AB','AC','DC'].map(([a,b])=>[a+b,compare(images[a],images[b],width,rectangles)]));
}
const read = buf => sharp(buf).ensureAlpha().raw().toBuffer();
async function prepare(page,mode) {
  await page.evaluate(async () => {
    window.stopRegions?.();window.stopRegions=null;document.querySelector('.shore')?.remove();
  });
  if(mode==='D') await page.addScriptTag({content:draft});
  if(mode==='B'||mode==='C') await page.evaluate(async r => {
    const {mountRegions}=await import('/experiments/map-regions-6320/regions.js');
    window.stopRegions=mountRegions(document.querySelector('img.vt-map-img'),r);
    if(typeof window.stopRegions!=='function')throw Error('Missing disposer');
  },mode==='C');
  await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
}
async function atNative(page,mode,rects) {
  const result=await page.evaluate(({mode,rects})=>{
    const img=document.querySelector('img.vt-map-img');
    const list=Array.from(document.querySelectorAll('.shore canvas'));
    if(list.length!==({A:0,D:1,B:2,C:2})[mode])throw Error('Unexpected layer count '+mode+' '+list.length);
    let dest;
    if(mode==='D') dest=list[0];
    else {
      dest=document.createElement('canvas');dest.width=dest.height=2048;
      const g=dest.getContext('2d',{alpha:false});
      g.drawImage(img,0,0);
      list.forEach((c,i)=>{
        const r=rects[i],x=Number(c.dataset.x),y=Number(c.dataset.y);
        if(x!==r[0]||y!==r[1]||c.width!==r[2]||c.height!==r[3])throw Error('Canvas bounds '+ JSON.stringify([c.dataset,c.width,c.height]));
        g.drawImage(c,x,y);
      });
    }
    if(dest.width!==2048||dest.height!==2048)throw Error('Native size mismatch');
    window.qaPlanes??={};window.qaPlanes[mode]=dest;
    return dest.toDataURL('image/png').split(',')[1];
  },{mode,rects});
  return read(Buffer.from(result,'base64'));
}
async function panel(page, city, time) {
  return page.evaluate(({cuts,day})=>{
    const w=384,sep=18,outer=26;
    const p=document.createElement('canvas');
    p.width=outer*2+3*w+2*sep;p.height=cuts.reduce((h,[,,,,ch,n])=>h+ch*n+64,0);
    const g=p.getContext('2d');
    g.fillStyle='#101925';g.fillRect(0,0,p.width,p.height);g.imageSmoothingEnabled=false;
    let y=0;
    for(const [caption,x,z,cw,ch,n] of cuts){
      g.font='bold 20px "Noto Sans CJK JP"';g.fillStyle='#f1f5fc';
      g.fillText(day+'　'+caption,outer,y+36);
      g.font='16px "Noto Sans CJK JP"';g.fillStyle='#9fb4cb';
      g.textAlign='right';g.fillText('左上 ('+x+', '+z+')　'+cw+'×'+ch+' px　'+n+'倍',p.width-outer,y+35);g.textAlign='left';
      y+=52;
      for(const [i,mode] of ['A','D','C'].entries()){
        const origin=outer+i*(w+sep)+Math.floor((w-cw*n)/2);
        g.drawImage(window.qaPlanes[mode],x,z,cw,ch,origin,y,cw*n,ch*n);
      }
      y+=ch*n+12;
    }
    return p.toDataURL('image/png');
  },{cuts:crops[city],day:labels[time]});
}
async function sheet(page,city,panels) {
  const out=await page.evaluate(async({city,panels})=>{
    const rows=await Promise.all(panels.map(async src=>{const img=new Image();img.src=src;await img.decode();return img;}));
    const p=document.createElement('canvas');
    p.width=rows[0].width;p.height=rows[0].height+rows[1].height+180;
    const g=p.getContext('2d');g.fillStyle='#101925';g.fillRect(0,0,p.width,p.height);
    g.font='bold 29px "Noto Sans CJK JP"';g.fillStyle='#f1f5fc';
    g.fillText('第5章　'+city+'　原寸の描き込みを比較',26,46);
    g.font='bold 17px "Noto Sans CJK JP"';g.fillStyle='#85dbd3';g.textAlign='right';
    g.fillText('#6320     /     2048 × 2048',p.width-26,44);g.textAlign='left';
    ['A　現行の背景','D　#6304 全面合成','C　2区画だけ原寸合成'].forEach((label,i)=>{
      const x=26+402*i;
      g.fillStyle=i===2?'#194a4a':'#22334a';g.fillRect(x,72,384,42);
      g.fillStyle=i===2?'#a0f0df':'#eef3fb';g.font='bold 19px "Noto Sans CJK JP"';g.fillText(label,x+16,100);
    });
    let y=114;
    for(const img of rows){g.drawImage(img,0,y);y+=img.height;g.fillStyle='#33495f';g.fillRect(26,y,p.width-52,1);}
    g.fillStyle='#afc3d9';g.font='16px "Noto Sans CJK JP"';
    g.fillText('同じ原画座標を整数倍で表示。補間なし。原寸の色と線を比べるため、札・雨・水面の反射は除外。',26,y+38);
    return p.toDataURL('image/png').split(',')[1];
  },{city:labels[city],panels});
  fs.writeFileSync(local('detail-'+city+'.png'),Buffer.from(out,'base64'));
}
async function main(){
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
  data.browser=browser.version();
  try {
    for(const city of ['tokyo','dubai']) {
      const panels=[];
      for(const time of ['day',city==='tokyo'?'night':'dusk']){
        const key=city+'-'+time;
        const info=data.results[key]={};
        const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
        page.setDefaultTimeout(15000);
        const map=await scene(page,city,time);
        if(map.width!==2048||!map.src.includes('bg_'+city+'_map_tall_'+time+'.webp'))throw Error(JSON.stringify(map));
        info.source=new URL(map.src).pathname;
        info.sha256=sha(await (await page.request.get(map.src)).body());
        data.regionsSha=sha(await (await page.request.get('/experiments/map-regions-6320/regions.js'.replace(/^\//,new URL(page.url()).origin+'/'))).body());
        await page.addStyleTag({content:`
        body * {visibility:hidden !important;animation:none !important; transition:none !important}
        .vt-map-pan img.vt-map-img,.vt-map-pan .shore,.vt-map-pan .shore canvas {visibility:visible !important}
        img.vt-map-img:has(+.shore canvas:only-of-type) {visibility:hidden !important}
        `});
        for(const [w,h] of [[390,844],[320,568]]) {
          if(w!==390){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(500);}
          const native={},screen={};
          for(const mode of modes){
            await prepare(page,mode);
            if(w===390)native[mode]=await atNative(page,mode,rects[city]);
            if(mode==='C'&&w===390)panels.push(await panel(page,city,time));
            screen[mode]=await read(await page.screenshot({type:'png'}));
          }
          if(w===390){
            info.native=compareAll(native,2048,rects[city]);
            info.hashes=Object.fromEntries(Object.entries(native).map(([k,v])=>[k,sha(v)]));
          }
          const bounds=await page.evaluate(()=>{const r=document.querySelector('img.vt-map-img').getBoundingClientRect();return [r.x,r.y,r.width,r.height];});
          const [left,top,width,height]=bounds;
          if(!(width>250&&height>250))throw Error('Map not rendered');
          const projected=rects[city].map(([x,y,rw,rh])=>{
            const x0=Math.floor(left+x*width/2048),y0=Math.floor(top+y*height/2048);
            return [x0,y0,Math.ceil(left+(x+rw)*width/2048)-x0,Math.ceil(top+(y+rh)*height/2048)-y0];
          });
          info[w]={bounds,projected,...compareAll(screen,w,projected)};
          console.log(key,w,JSON.stringify({...info[w],native:info.native}));
        }
        if(panels.length===2)await sheet(page,city,panels);
        fs.writeFileSync(local('pixels.json'),JSON.stringify(data,null,2)+'\n');
        await page.close();
      }
    }
  } finally {await browser.close();}
}
if (require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={prepare,compare,read,rects,scene,local};
