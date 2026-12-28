// Repeat without rendering the full-canvas draft or reading from the image into 2D canvas.
const fs=require('node:fs');
const {chromium}=require('playwright');
const {prepare,compare,read,rects,scene,local}=require('./pixels.cjs');
const data={};
async function shot(page,city,w,zoom){
  await page.evaluate(({zoom,city})=>{
    const map=document.querySelector('.vt-map'), pan=map.querySelector('.vt-map-pan');
    if(zoom){
      // Keep the source layer's actual focus dimensions, but pan to show both patches.
      const size=pan.getBoundingClientRect().width/Number(getComputedStyle(pan).transform.slice(7).split(',')[0]);
      map.classList.remove('overview');
      const x=city==='dubai'? Math.ceil(map.clientWidth-size) : 0;
      const y=city==='dubai'? -Math.round(size*.12):0;
      pan.style.setProperty('transform','translate('+x+'px,'+y+'px)','important');
    }
  },{city,zoom});
  await page.waitForTimeout(550);
  const images={}, samples={};
  for(const mode of ['A','B','C','R']){
    await prepare(page,mode);
    const rect=await page.evaluate(()=>{
      const src=document.querySelector('.vt-map-img');
      const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
      return {bounds:box(src),tiles:[...document.querySelectorAll('.shore canvas')].map(box),alpha:getComputedStyle(src).opacity};
    });
    samples[mode]=rect;
    const png=await page.screenshot({type:'png'});
    images[mode]=await read(png);
  }
  const [x,y,width,height]=samples.A.bounds;
  const projected=rects[city].map(([a,b,c,d])=>{
    const x0=Math.floor(x+a*width/2048),y0=Math.floor(y+b*height/2048);
    return [x0,y0,Math.ceil(x+(a+c)*width/2048)-x0,Math.ceil(y+(b+d)*height/2048)-y0];
  });
  const tests=Object.fromEntries(['AB','AC','AR','BC','CR'].map(([a,b])=>[a+b,compare(images[a],images[b],w,projected)]));
  return {samples,projected,...tests};
}
async function main(){
  const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    for(const [city,time] of [['tokyo','night'],['tokyo','day'],['dubai','day'],['dubai','dusk']]){
      for(const [width,height] of [[390,844],[320,568]]){
        const key=city+'-'+time+'-'+width;
        const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
        p.setDefaultTimeout(18000);
        const map=await scene(p,city,time);
        if(map.width!==2048)throw Error('no image');
        await p.addStyleTag({content:`
          body * {visibility:hidden !important;animation:none !important; transition:none !important}
          .vt-map-pan img.vt-map-img,.vt-map-pan .shore,.vt-map-pan .shore canvas {visibility:visible !important}
          .shore::before,.shore::after{display:none!important}
        `});
        for(const zoom of [false,true]){
          const rec=data[key+(zoom?'-focus':'-full')]=await shot(p,city,width,zoom);
          console.log(key,zoom?'focus':'full',rec.samples.A.bounds,rec.AB[0].diff,rec.AC[0].diff,rec.AR[0].diff,rec.BC[0].diff,rec.CR[0].diff);
        }
        fs.writeFileSync(local('raster.json'),JSON.stringify(data,null,2)+'\n');
        await p.close();
      }
    }
  }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
