// Extra sampling study. Never install the full-size reference in the game.
const fs=require('node:fs');
const {chromium}=require('playwright');
const {prepare,compare,read,local}=require('./pixels.cjs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const tiles=fs.readFileSync(process.env.MAP_TILES || '/workspace/draft6304/patches.js');
const raw=require('./pixels.json');
const raster=require('./raster.json');
const server=new URL(process.env.MAP_BASE||'http://127.0.0.1:8320/remake/').origin;
async function tune(page,m){
  await prepare(page,['E','F'].includes(m)?'C':m);
  if(m==='G')await page.evaluate(async other=>{
    const {mountPatches}=await import(other);
    window.stopRegions=mountPatches(document.querySelector('.vt-map-img'));
    if(document.querySelectorAll('.shore canvas').length!==2) throw Error('No patches');
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())));
  },'data:text/javascript;base64,'+tiles.toString('base64'));
  if(m==='E'||m==='F')await page.evaluate(m=>{
    const scale=document.querySelector('.vt-map-img').offsetWidth/2048;
    for(const c of document.querySelectorAll('.shore canvas')){
      const x=c.dataset.x,y=c.dataset.y;
      Object.assign(c.style,{left:'0px',top:'0px',width:c.width+'px',height:c.height+'px',
       transformOrigin:'0 0',transform:'scale('+scale+') translate('+x+'px,'+y+'px)'});
      if(m==='F')c.style.imageRendering='pixelated';
    }
  },m);
}
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 const data={};
 try{
 for(const width of [320,390]){
  const height=width===390?844:568;
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await p.route('**/_display',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}.vt-map{position:absolute;inset:0;overflow:clip}.vt-map-pan{position:absolute;transform-origin:0 0;will-change:transform}.vt-map-img{width:100%;height:100%;mask-image:linear-gradient(#000 86%,transparent)}</style><div class="vt-map"><div class="vt-map-pan"><img class="vt-map-img"><span></span></div></div>'}));
  await p.goto(server+'/_display');
  const sheet=createCanvas(1494,2200),ctx=sheet.getContext('2d');
  ctx.fillStyle='#111d2a';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#d0deec';ctx.font='bold 24px "Noto Sans CJK JP"';ctx.fillText('原寸の縮小処理　'+width+' × '+height+'　DPR 1',24,41);
  ctx.font='bold 19px "Noto Sans CJK JP"';
  ['#6304　全面合成','G　#6304 部分補修','C　区画ごとに縮小','E　同じ倍率で縮小','F　同倍率＋最近傍'].forEach((t,i)=>ctx.fillText(t,24+294*i,82));
  let y=100;
  for(const [k,source]of Object.entries(raw.results)){
   const id=k+'-'+width+'-focus';
   const {samples,projected}=raster[id];
   const [x0,y0,w,h]=samples.A.bounds;
   const city=k.split('-')[0];
   await p.evaluate(async({x0,y0,w,h,src,city})=>{
     document.querySelector('.shore')?.remove();
     const box=document.querySelector('.vt-map-pan');
     box.style.cssText='width:'+w+'px;height:'+h+'px;transform:translate('+x0+'px,'+y0+'px)';
     box.querySelector('span').dataset.spot=city==='tokyo'?'ch5_tokyo_park':'ch5_dubai_creek';
     const img=box.querySelector('img');img.src=src;await img.decode();
   },{x0,y0,w,h,src:source.source,city});
   const images={},frames={};
   for(const mode of 'AGCEFD'){
     await tune(p,mode);
     const png=await p.screenshot();
     images[mode]=await read(png);
     frames[mode]=await loadImage(png);
   }
   const row=data[id]={bounds:samples.A.bounds,projected};
   for(const [a,b] of ['AC','AG','AE','AF'])row[a+b]=compare(images[a],images[b],width,projected);
   for(const [caption,cx,cy,cw,ch]of raw.crops[city]){
     if(caption.includes('駅前')||caption.includes('係員'))continue;
     const sx=Math.floor(x0+cx*w/2048),sy=Math.floor(y0+cy*h/2048);
     const sw=Math.ceil(x0+(cx+cw)*w/2048)-sx,sh=Math.ceil(y0+(cy+ch)*h/2048)-sy;
     const z=Math.min(Math.floor(191/sh),Math.floor(272/sw));
     const title={'tokyo-day':'東京 昼','tokyo-night':'東京 夜','dubai-day':'ドバイ 昼','dubai-dusk':'ドバイ 夕方'}[k];
     ctx.font='bold 18px "Noto Sans CJK JP"';ctx.fillText(title+'　'+caption+'　'+sw+'×'+sh+' px　'+z+'倍',24,y+24);
     ctx.imageSmoothingEnabled=false;
     row[caption]={};
     [...'DGCEF'].forEach((mode,i)=>{
        ctx.drawImage(frames[mode],sx,sy,sw,sh,24+i*294+Math.floor((272-sw*z)/2),y+39,sw*z,sh*z);
        let sum=0;
        for(let v=sy;v<sy+sh;v++)for(let u=sx;u<sx+sw;u++)for(let c=0;c<3;c++){
          const ix=(v*width+u)*4+c;
          sum+=Math.abs(images[mode][ix]-images.D[ix]);
        }
        row[caption][mode]=sum/(3*sw*sh);
     });
     y+=sh*z+54;
   }
   console.log(id,JSON.stringify(Object.entries(row).slice(-1)));
  }
  const out=createCanvas(sheet.width,y+14);out.getContext('2d').drawImage(sheet,0,0);
  fs.writeFileSync(local('fit-'+width+'.png'),out.toBuffer('image/png'));
  fs.writeFileSync(local('fit.json'),JSON.stringify(data,null,2)+'\n');
  await p.close();
 }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
