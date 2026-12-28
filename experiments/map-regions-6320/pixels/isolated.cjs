// Isolate and inspect the scaled map planes with no game HUD, particles, timers or transitions.
const fs=require('node:fs');
const {chromium}=require('playwright');
const {prepare,compare,read,rects,local}=require('./pixels.cjs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const raw=require('./pixels.json');
const server=new URL(process.env.MAP_BASE||'http://127.0.0.1:8320/remake/').origin;
const metrics={};
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [320,390]){
  const height=width===390?844:568;
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await p.route('**/_pixel-check',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}.vt-map{position:absolute;inset:0;overflow:clip}.vt-map-pan{position:absolute;transform-origin:0 0;will-change:transform}.vt-map-img{width:100%;height:100%;mask-image:linear-gradient(#000 86%,transparent)}</style><div class="vt-map"><div class="vt-map-pan"><img class="vt-map-img"><span></span></div></div>'}));
  await p.goto(server+'/_pixel-check');
  const sheet=createCanvas(1200,2500),ctx=sheet.getContext('2d');
  ctx.fillStyle='#101925';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#f1f5fc';ctx.font='bold 27px "Noto Sans CJK JP"';ctx.fillText('第5章　拡大表示の比較　'+width+' × '+height+'　DPR 1',24,42);
  ctx.font='bold 20px "Noto Sans CJK JP"';
  ['A　現行の背景','D　#6304 全面合成','C　2区画だけ原寸合成'].forEach((t,i)=>{ctx.fillStyle=i===2?'#85dbd3':'#b9cce1';ctx.fillText(t,24+393*i,85);});
  let y=100;
  for(const [k,source]of Object.entries(raw.results)){
   const id=k+'-'+width+'-focus';
   const all=JSON.parse(fs.readFileSync(local("raster.json")));const {samples,projected}=all[id];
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
   for(const mode of ['A','B','C','R','D']){
     await prepare(p,mode);
     const png=await p.screenshot({type:'png'});
     images[mode]=await read(png);
     if('ACD'.includes(mode))frames[mode]=await loadImage(png);
   }
   const row={bounds:samples.A.bounds,projected};
   for(const [a,b]of ['AB','AC','AR','BC','CR','DC'])row[a+b]=compare(images[a],images[b],width,projected);
   console.log(id,row.AC.map(t=>t.diff),row.AR[0].diff,row.BC[0].diff);
   metrics[id]=row;
   const title={'tokyo-day':'東京 昼','tokyo-night':'東京 夜','dubai-day':'ドバイ 昼','dubai-dusk':'ドバイ 夕方'}[k];
   for(const [caption,cx,cy,cw,ch]of raw.crops[city]){
     if(caption.includes('駅前'))continue;
     const sx=Math.floor(x0+cx*w/2048),sy=Math.floor(y0+cy*h/2048);
     const sw=Math.ceil(x0+(cx+cw)*w/2048)-sx,sh=Math.ceil(y0+(cy+ch)*h/2048)-sy;
     const z=Math.min(Math.floor(228/sh),Math.floor(365/sw));
     ctx.fillStyle='#eaf4ff';ctx.font='bold 18px "Noto Sans CJK JP"';ctx.fillText(title+'　'+caption+'　'+sw+'×'+sh+' px　'+z+'倍',24,y+26);
     ctx.imageSmoothingEnabled=false;
     ['A','D','C'].forEach((mode,i)=>ctx.drawImage(frames[mode],sx,sy,sw,sh,24+i*393+Math.floor((365-sw*z)/2),y+39,sw*z,sh*z));
     y+=sh*z+56;
   }
  }
  ctx.font='16px "Noto Sans CJK JP"';ctx.fillStyle='#b9cce1';ctx.fillText('拡大時の地図面を単独描画したDPR 1の画面を整数倍で表示。札や反射は含まない。',24,y+24);
  if(y+45>sheet.height)throw Error('Sheet too short');
  const out=createCanvas(sheet.width,y+45);out.getContext('2d').drawImage(sheet,0,0);
  fs.writeFileSync(local('focus-'+width+'.png'),out.toBuffer('image/png'));
  fs.writeFileSync(local('isolated.json'),JSON.stringify(metrics,null,2)+'\n');
  await p.close();
 }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
