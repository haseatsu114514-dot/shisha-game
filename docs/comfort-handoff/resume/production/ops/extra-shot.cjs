const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright'),pixel=require('./native.cjs')
const [version,group,sizes='390x1,320x1',only='all']=process.argv.slice(2),base=version==='original'
const ids=group.split(','),root=process.env.SCREEN_ROOT?process.env.SCREEN_ROOT+'/'+version:process.env.INSTALLED?'checks/final-chapter/'+version:'checks/chapter/'+version
fs.mkdirSync(root,{recursive:true})
const finishing=version==='refined'
const catalog=finishing?require('../ledger/finish-map.cjs'):require('../ledger/other-faces.json')
const items=ids.flatMap(id=>catalog.filter(r=>r.id===id&&(only==='all'||only.split(',').includes(r.face))).sort((a,b)=>Number(b.face==='normal')-Number(a.face==='normal')))
const local=finishing?'finishing':'extras/'+version
const finish=items.every(r=>(r.id==='pakki'?['compact','2']:['compact','medium','2','3']).every(t=>fs.existsSync(local+'/remake/img/sprites/character_variants/dot/comfort/'+r.id+'/'+r.face+'-'+t+'.webp')))
if(sizes.includes('x2')&&!finish)throw Error('Complete the size set before high-DPR QA.')
const lines=items.map(r=>({speaker:r.id,face:r.face,text:r.line.text}))
assert(lines.length)
const host='http://127.0.0.1:'+(base?'3141':'3142')+'/remake/?look=vertical'
async function capture(){
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--num-raster-threads=2']})
 try{
 for(const views of Object.values(Object.groupBy(sizes.split(','),s=>s.split('x')[1]))){
 const size=views[0]
  const [w,d]=size.split('x').map(Number),h=w===390?844:568
  const p=await b.newPage({viewport:{width:w,height:h},locale:'ja-JP',hasTouch:true,isMobile:true,serviceWorkers:'block',deviceScaleFactor:d})
  const errors=[],records=[]
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(175000)
  try{
   if(finishing&&!process.env.INSTALLED){
    await p.route('**/character_variants/dot/**/*.webp*',route=>{
     const f=path.resolve(local,new URL(route.request().url()).pathname.slice(1))
     return fs.existsSync(f)?route.fulfill({path:f}):route.continue()
    })
   }else if(!base&&!process.env.INSTALLED){
    const source=fs.readFileSync('work/remake/js/core/dot-art.js','utf8')
    const script=require('./add-expressions.cjs')(source,items)
    if(finish){
     const sizes=JSON.stringify(Object.fromEntries(ids.map(id=>[id,items.filter(r=>r.id===id).map(r=>r.face)])))
     const code=fs.readFileSync('work/remake/js/core/comfort-art.js','utf8').replace('export function mainPortrait', 'Object.assign(storySizes,'+sizes+');\nexport function mainPortrait')
     await p.route('**/core/comfort-art.js*',r=>r.fulfill({body:code,contentType:'application/javascript'}))
    }
    await p.route('**/core/dot-art.js*',route=>route.fulfill({body:script,contentType:'application/javascript'}))
    await p.route('**/character_variants/dot/**/*.webp*',route=>{
     const relative=new URL(route.request().url()).pathname.slice(1),file=path.resolve('extras',version,relative)
     return fs.existsSync(file)?route.fulfill({path:file}):route.continue()
    })
   }
   await p.goto(host,{waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>window.__remake?.DB?.dialogues&&window.__verticalLook?.scene()==='title')
   await p.evaluate(async({ids,lines})=>{
    const core=await import('./js/core/state.js'),data=await import('./js/core/data.js'),vn=await import('./js/vn/engine.js')
    core.newGame();core.config.textSpeed=4;Object.assign(core.state,{phase:'daily',day:12,slot:0})
    for(const id of ids)core.state.met[id]=true
    document.getElementById('screen').replaceChildren()
    data.setDotArtSource(()=>({portraits:true,backgrounds:true}))
    await (await import('./js/core/ui.js')).setBg(data.bgUrl('bg_tonari_inside_day'),{instant:true})
    window.advance=vn.tapAdvance
    window.done=vn.play({dialogue_id:'craft_qa_comparison',metadata:{},lines},{bg:'res://assets/backgrounds/bg_tonari_inside_day.png'})
   },{ids,lines:views.flatMap(()=>lines)})
   const dev=await p.context().newCDPSession(p)
   for(const [index,tag] of views.entries()){
    const [w,d]=tag.split('x').map(Number),h=w===390?844:568,size=tag
    records.length=0
    if(index){
     await p.setViewportSize({width:w,height:h})
     await p.waitForFunction(([w,h,d])=>innerWidth===w&&innerHeight===h&&devicePixelRatio===d,[w,h,d],{timeout:20000})
     await p.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));window.advance()})
    }
   for(const [i,r] of items.entries()){
    const {id,face}=r
    await p.waitForFunction(({id,face})=>[...document.querySelectorAll('.vt-actor:not(.leave)')].some(a=>a.dataset.id===id&&a.naturalWidth&&(a.src.includes('_'+face)||a.src.includes('/'+face+'-'))),{id,face},{timeout:85000})
    const src=await p.evaluate(id=>document.querySelector('.vt-actor[data-id="'+id+'"]:not(.leave)')?.src.split('/remake/')[1],id)
    const density=src.split('/').at(-1)?.match(/-(2|3|compact|medium)\.webp$/)?.[1]
    if(density&&finish)assert.equal(src,'img/sprites/character_variants/dot/comfort/'+id+'/'+face+'-'+density+'.webp')
    else assert.equal('remake/'+src,base?r.source:r.output,id+' '+face+' source')
    await p.waitForFunction(t=>document.querySelector('.vt-text')?.innerText.replace(/\s/g,'').includes(t.replace(/\s/g,'')),lines[i].text,{timeout:85000})
    const info=await p.evaluate(async id=>{
     const a=document.querySelector('.vt-actor[data-id="'+id+'"]:not(.leave)')
     await a.decode();await document.fonts.ready
     for(const m of a.getAnimations()){m.pause();m.currentTime=m.animationName==='comfort-rise'?0:2800}
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     return {src:a.src.split('/remake/')[1],width:a.naturalWidth,frame:a.getBoundingClientRect().toJSON(),sampling:getComputedStyle(a).imageRendering,animation:getComputedStyle(a).animationName}
    },id)
    const file=root+'/'+id+'-'+face+'-'+size+'.png'
    console.log(version,size,id,face,info.width,info.sampling)
    await pixel(p,file,w,d)
    records.push({file,id,face,w,h,d,...info})
    if(i+1<items.length)await p.evaluate(()=>{document.querySelectorAll('.vt-actor').forEach(a=>a.getAnimations().forEach(m=>m.play()));window.advance()})
    fs.writeFileSync(root+'/'+group+'-'+size+'.json',JSON.stringify({records,errors},null,1))
   }
   }
   assert(!errors.length,errors.join('\n'))
  }catch(e){
   console.error(e,errors.slice(0,2),await p.evaluate(()=>[document.body.innerText.slice(-144),document.querySelector('.vt-actor')?.src]))
   throw e
  }finally{await p.close()}
 }
 }finally{await b.close()}
}
capture().catch(e=>{console.error(String(e));process.exitCode=1})
