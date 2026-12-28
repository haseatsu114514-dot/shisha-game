// Portrait DJ booth in Chromium. Real Web Audio, two decks, tap-to-toggle effects,
// manual beat matching, 8-bar crossfader, track selection, crowd and scoring.
import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8123/remake/';
const url=new URL('previews/dj/index.html?set=1',base.endsWith('/')?base:base+'/').href;
const out=path.resolve(process.env.ARTIFACT_DIR||'docs/qa/dj-prototype-1064');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE_PATH?{executablePath:process.env.CHROME_EXECUTABLE_PATH}:{})});
const near=(a,b,e=.01)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);
const snap=p=>p.evaluate(async()=>(await import('./app.mjs')).snapshot());
const diagnostics=async(p,errors)=>({rafFrames:await p.evaluate(()=>window.__djTestFrames),clock:(await snap(p)).clock,errors});
const until=async(p,key,ready,errors,timeout=5000,step=50)=>{
 const deadline=Date.now()+timeout;let state;
 do{state=await snap(p);if(ready(state))return state;await p.waitForTimeout(step);}while(Date.now()<deadline);
 assert.fail(`Timed out waiting for ${key}: ${JSON.stringify({state,...await diagnostics(p,errors)})}`);
};
const hashWaves=p=>p.evaluate(()=>['wave-a','wave-b'].map(id=>{const c=document.getElementById(id);return c.getContext('2d').getImageData(0,0,c.width,c.height).data.reduce((h,b)=>(Math.imul(h,31)+b)>>>0,7);}));
const screens={pc:{width:432,height:880},touch:{width:390,height:844},reduced:{width:320,height:568}};
const tutorial='[data-test="activity-tutorial"][data-activity="dj"]';
// Time sensitive presses use the real audio clock in the page. A round trip
// to the browser driver can take longer than a beat's tolerance on CI.
async function pressIncomingAt(page,beat,touch=false) {
 await page.evaluate(async()=>{window.__djSnapshot=(await import('./app.mjs')).snapshot;});
 await page.waitForFunction(({beat,touch})=>{
  const s=window.__djSnapshot();
  if(s.phase!=='cue'||!s.running||s.beats[s.cue.from]<beat)return false;
  const play=document.querySelector(s.cue.to?'#play-b':'#play-a');
  if(touch)play.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:1}));
  else play.click();
  return true;
 },{beat,touch},{timeout:15000,polling:8});
}
function checkEntryTiming(s,head) {
 const {pressed}=s.cue;
 assert.equal(s.cue.start,head);
 assert.deepEqual(s.playing,[true,true]);
 assert.equal(s.lastPlay.at,pressed.at);
 near(s.beats[1],(s.clock-pressed.at)*s.bpms[1]/60,1e-6);
 near(s.beats[0]-s.beats[1],pressed.beat,1e-6);
 near(s.phase_error,Math.round(pressed.beat)-pressed.beat,1e-6);
 near(s.sync.error,s.phase_error,1e-6);
}
async function checkEntryWave(page,head){
 // Sample both canvases in one turn. The old ▶ badge hid over a beat of PCM.
 const lane=await page.evaluate(async head=>{
  const s=(await import('./app.mjs')).snapshot(),w=document.querySelector('#wave-b').width;
  // remaining is from the painted frame. The audio clock may already have
  // advanced by the time the test reads pixels on a busy browser.
  const painted=(s.phase==='cue'?s.cue.start:s.cue.end)-s.remaining;
  const x0=Math.round(w*.3),ppb=60/s.bpms[0]*(w/7),flag=x0+(head-painted)*ppb;
  const start=s.cue.pressed ? x0+(s.cue.pressed.beat-painted)*ppb : null;
  const rows=['a','b'].map(id=>{
   const cv=document.querySelector('#wave-'+id),ctx=cv.getContext('2d');
   const row=ctx.getImageData(0,Math.round(cv.height/2),w,1).data;
   const edge=ctx.getImageData(0,cv.height-2,w,1).data; // below the triangular pointer
   const gold=[],cyan=[];
   for(let x=0;x<w;x++){
    const [r,g,b]=row.subarray(x*4,x*4+3);
    if(edge[x*4]===255&&edge[x*4+1]===200&&edge[x*4+2]===87&&Math.abs(x-x0)>2)gold.push(x);
    if(b>120&&g>100&&g-r>42)cyan.push(x);
   }
   return {gold,first:cyan[0]??null,count:cyan.length};
  });
  return {flag,start,a:rows[0],b:rows[1]};
 },head);
 const {gold,first,count}=lane.b;
 assert.deepEqual(lane.a.gold,gold,'both lanes have the same entry line');
 assert(gold.length===4&&Math.abs(gold.at(-1)-lane.flag)<=.5,JSON.stringify(lane));
 if(lane.start==null)assert(count>0&&first>=lane.flag-8&&first>=gold.at(-1)&&first<=gold.at(-1)+7,`B begins on the flag: ${JSON.stringify(lane)}`);
 else assert(count>0&&first<gold[0]&&first>=lane.start-1&&first<=lane.start+8,`B follows the early press: ${JSON.stringify(lane)}`);
}
async function checkLibrary(page,press) {
 assert.equal(await page.locator('#master-tempo,#tempo-state').count(),0,'master tempo is automatic');
 const switchParty=async id=>{
  await press('change-course');
  const bills=page.locator('#party-list[open] .seam-bill');
  assert.equal(await bills.count(),4);
  await page.waitForFunction(()=>[...document.querySelectorAll('.seam-bill img')].every(img=>img.naturalWidth>0));
  await Promise.all([page.waitForNavigation(),page.locator(`#party-list [data-party="${id}"]`).click()]);
  await page.locator('#title-start').waitFor();
 };
 if(page.viewportSize().width===screens.pc.width) {
  await press('title-sound');
  for(const [id,name,first,n] of [['rush','RUSH','magpie',9],['after','AFTERGLOW','shenzhen',6],['festival','HEAT WAVE','coastLight',7],['mirror','MIRROR BALL','funkyHouse',8]]) {
   await switchParty(id);
   if(id==='rush'){
    assert.equal(await page.locator('#title-sound').getAttribute('data-state'),'silent','changing parties respects a manual BGM stop');
    await press('title-sound');
   }
   const s=await snap(page);
   assert.equal(s.party,name);assert.equal(s.tracks[0],first);
   assert((await page.locator('#party-name').innerText()).includes(name));
   await press('title-library');
   const crate=await page.evaluate(async name=>{
    const {PARTIES,TRACKS}=await import('./tracks.mjs');
    const party=PARTIES.find(p=>p.name===name);
    return [...document.querySelectorAll('.library-cover')].map(el=>party.genres.includes(TRACKS[el.dataset.track].genre));
   },name);
   assert.equal(crate.length,n);assert(crate.every(Boolean));
   await press('library-back');
  }
 }
 await press('title-library');
 assert.equal(await page.locator('#title-sound').getAttribute('data-state'),'silent','no title music under previews');
 const covers=page.locator('.library-cover');
 assert.equal(await covers.count(),8);
 assert.equal(await page.locator('.library-heading span').textContent(),'8曲');
 await page.waitForFunction(()=>[...document.querySelectorAll('.library-cover img')].every(el=>el.naturalWidth>0));
 assert.equal(new Set(await covers.locator('img').evaluateAll(els=>els.map(el=>el.src))).size,8);
 const apply=await page.locator('#library-apply').boundingBox();
 assert(apply.height>=44&&apply.y+apply.height<=page.viewportSize().height);
 if(await page.locator('#library-more').isVisible()){
  assert.equal(await page.locator('#library-more').innerText(),'続きを見る');
  await page.locator('#library-more').press('Enter');
  assert(await page.locator('#library-grid').evaluate(grid=>grid.scrollTop>0&&grid.contains(document.activeElement)));
  await page.keyboard.press('End');
  await page.locator('#library-more.at-end').waitFor();
  assert.equal(await page.locator('#library-more').innerText(),'先頭へ戻る');
  assert.deepEqual(await page.locator('#library-apply').boundingBox(),apply,'the actions stay put while the records scroll');
 }else assert(await page.locator('#library-grid').evaluate(grid=>grid.scrollHeight<=grid.clientHeight+1));
 await covers.last().click();
 assert.equal(await page.locator('#library-a strong').textContent(),await covers.last().locator('span').textContent());
 await press('library-reset');
 assert.equal(await page.locator('#library-grid').evaluate(grid=>grid.scrollTop),0);
 await page.locator('[data-track=electroSwing]').click();
 await page.locator('[data-track=keepMovin]').click();
 assert.equal(await page.locator('#library-b em').textContent(),'120→122 BPM');
 await press('library-apply');
 const pair=await snap(page);
 assert.deepEqual(pair.tracks,['electroSwing','keepMovin']);
 assert.deepEqual(pair.bpms,[122,122]);
 assert.equal(pair.state,'not-started');
 assert.equal(await page.locator('#master-tempo,#tempo-state').count(),0);
 if(page.viewportSize().width===screens.pc.width) {
  await switchParty('festival');
  assert.deepEqual((await snap(page)).tracks,['coastLight','highWire'],'same tier, separate opening');
  await switchParty('mirror');
  assert.deepEqual((await snap(page)).tracks,pair.tracks,'party recalls its own records');
 }
 await press('title-library');await press('library-reset');await press('library-back');
 assert.deepEqual((await snap(page)).tracks,pair.tracks,'back discards the draft');
 await press('title-library');await press('library-reset');await press('library-apply');
 assert.deepEqual((await snap(page)).tracks,['funkyHouse','sewerNightclub']);
}
async function checkScratch(page,kind,press,errors,done) {
 assert.equal(done.phase,'scratch');
 assert(await page.locator('#floor[data-action="scratch"] #action').isVisible());
 assert.equal(await page.locator('#action-text').textContent(),'左の皿をこすれ！');
 const ranks=await page.locator('#toast').boundingBox(),call=await page.locator('#action').boundingBox(),heat=await page.locator('.heat').boundingBox();
 assert(ranks.y+ranks.height<=call.y+1&&call.y+call.height<=heat.y,'scratch prompt fits between the rank and the floor meter');
 assert.equal(done.scratch.deck,0);assert.equal(done.scratch.points,0);
 assert.equal(await page.locator('#indicator-a').textContent(),'SCRATCH');
 assert(await page.locator('#pick').isHidden());assert(await page.locator('#crossfader').isDisabled());
 const platter=page.locator('#platter-a');
 if(kind==='touch'){
  const cdp=await page.context().newCDPSession(page),r=await platter.boundingBox();
  const slide=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x:r.x+r.width*x,y:r.y+r.height/2,id:1}]});
  await slide('touchStart',.2);
  for (const x of [.7,.3,.7,.3]) await slide('touchMove',x);
  assert((await snap(page)).scratch.sounding,'a real touch drives the scratch voice');
  await slide('touchEnd');
 } else if(kind==='pc'){
  await page.locator('#platter-b').press('ArrowRight');
  assert(!(await snap(page)).scratch.sounding,'the on-air desk never scratches');
  for(const key of ['ArrowRight','ArrowLeft','ArrowRight','ArrowLeft'])await platter.press(key);
 }
 const expected=kind==='reduced'?0:3;
 const played=await until(page,'back and forth',s=>s.scratchBonus===expected&&!s.scratch?.sounding,errors);
 assert.deepEqual(played.playing,[false,true]);near(played.mix,done.mix);assert(played.beats[1]>done.beats[1]);
 assert.equal(played.scratch.points,expected);
 await savePortrait(page, {path:path.join(out,'scratch-'+kind+'.png')});
 if(kind!=='reduced')await press('scratch-skip');
 const selected=await until(page,'choose after scratching',s=>s.phase==='select',errors,8000);
 assert.equal(selected.scratch,null);assert.equal(selected.scratchBonus,expected);
 await page.locator('#pick').waitFor(); // The skip changes phase before the next animation frame paints the empty deck.
 assert(await page.locator('#scratch-panel').isHidden());
}
async function dismissTutorial(page, touch = false) {
 const guide=page.locator(tutorial);
 await guide.waitFor();
 assert.equal(await guide.getAttribute('data-speaker'),'yoru');
 assert(await page.locator('#play-a').evaluate(el=>!!el.closest('[inert]')), 'tutorial blocks background controls');
 const skip=guide.locator('.activity-tutorial-skip');
 if (touch) await skip.tap(); else await skip.click();
 await guide.waitFor({state:'hidden'});
 assert(await page.locator('#play-a').evaluate(el=>!el.closest('[inert]')), 'leaving the tutorial enables the decks');
}

async function checkReverseTutorial(page, errors) {
 const guide=page.locator(tutorial), next=()=>guide.locator('.vtc-tut-next').tap();
 await page.locator('#help').tap();
 const paused=await until(page,'tutorial pause',s=>!s.running,errors);
 for(const [id,side] of [['play-b','右'],['play-a','左']]){
  await next();
  assert((await guide.locator('.vtc-tut-say').innerText()).includes(side));
  await page.waitForFunction(id=>{
   const button=document.getElementById(id).getBoundingClientRect();
   const hole=document.querySelector('.vtc-tut-hole').getBoundingClientRect();
   return hole.left<=button.left+1&&hole.right>=button.right-1&&hole.top<=button.top+1&&hole.bottom>=button.bottom-1;
  },id);
 }
 await next();
 assert.match(await guide.innerText(),/ゆっくり左へ/);
 await next();
 await page.locator('#jog-arrows-a').waitFor();
 await next();await next();
 assert(await page.locator('#platter-b.scratch-example').isVisible());
 assert.deepEqual((await snap(page)).beats,paused.beats);
 await dismissTutorial(page,true);
 const resumed=await until(page,'tutorial resume',s=>s.running,errors);
 assert.deepEqual(resumed.cue,paused.cue);
 assert.deepEqual(resumed.playing,[false,true]);
}

async function checkBooth(page) {
 const boxes=await page.evaluate(async()=>{
  await document.fonts.ready;
  const selectors=['#dj-stage','.floor','.console','.navi','.mixer','#crossfader','#fx-flanger','#fx-echo',
   ...['a','b'].flatMap(key=>['#deck-'+key,'#deck-'+key+' .lcd','#platter-'+key,'#play-'+key])];
  return Object.fromEntries(selectors.map(selector=>[selector,document.querySelector(selector).getBoundingClientRect().toJSON()]));
 });
 const {width,height}=page.viewportSize(),stage=boxes['#dj-stage'],floor=boxes['.floor'],booth=boxes['.console'];
 assert(stage.height>stage.width,'portrait stage without a layout argument');
 assert.equal(await page.locator('#dj-stage').evaluate(e=>getComputedStyle(e).transform),'none','no scaled landscape stage');
 for(const [selector,r] of Object.entries(boxes)){
  assert(r.width>0&&r.height>0&&r.top>=-1&&r.left>=-1&&r.bottom<=height+1&&r.right<=width+1,
    selector+' inside '+width+'×'+height+': '+JSON.stringify(r));
 }
 assert(floor.height>=stage.height*.21&&floor.bottom<=booth.top+1,'crowd above the booth');
 assert(booth.height<=stage.width*1.41,'the compact booth leaves the top of the screen to the crowd');
 if(width===390&&height===844)assert(floor.height>=295,'room for the lights and both rows of dancers');
 const waves=boxes['.navi'],mixer=boxes['.mixer'],fader=boxes['#crossfader'];
 assert(waves.top>=booth.top-1&&mixer.bottom<=booth.bottom+1,'guidance and mixer in the booth');
 assert(fader.width>=stage.width*.8&&fader.height>=50&&fader.width>fader.height*3,'wide horizontal crossfader');
 for(const key of ['a','b']){
  assert.equal(await page.locator('#indicator-'+key).textContent(),'STANDBY');
  const deck=boxes['#deck-'+key],lcd=boxes['#deck-'+key+' .lcd'],jog=boxes['#platter-'+key],play=boxes['#play-'+key];
  assert(jog.width>=stage.width*.37&&Math.abs(jog.width-jog.height)<1,'large circular turntable on '+key);
  assert(play.width>=stage.width*.18&&Math.abs(play.width-play.height)<1,'large round play pad on '+key);
  assert(lcd.top>=waves.bottom-1&&lcd.bottom<=jog.top+1,'track info between waves and platter');
  assert(play.top>=jog.bottom-1&&play.bottom<=mixer.top+1,'play pad between platter and mixer');
  for (const r of [lcd,jog,play]) assert(r.left>=deck.left-1&&r.right<=deck.right+1&&r.top>=deck.top-1&&r.bottom<=deck.bottom+1,'controls inside deck '+key);
 }
 assert(boxes['#platter-a'].right<=boxes['#platter-b'].left,'both platters visible side by side');
 const pads=['#play-a','#fx-flanger','#fx-echo','#play-b'].map(key=>boxes[key]);
 for (const [i,r] of pads.entries()){
  assert(r.width>=44&&r.height>=44,'play and effect pads are at least 44px');
  if(i) assert(pads[i-1].right<=r.left+1,'pads are separate targets');
 }
}

async function checkPlaySignal(page,deck) {
 const lit=await page.locator('.deck-play').evaluateAll(buttons=>buttons.filter(button=>{
  const style=getComputedStyle(button);
  return style.backgroundImage.includes('play-go.webp')&&style.boxShadow!=='none';
 }).map(button=>button.id));
 assert.deepEqual(lit,deck?['play-'+deck]:[],'only the play button for this cue glows');
}

// A tap includes pointer-up. The effect must keep playing until a second tap
// without moving the fader or either deck's position on the beat grid.
async function toggleEffects(page,press,errors) {
 for(const name of ['flanger','echo']){
  const id='fx-'+name,pad=page.locator('#'+id);
  assert.equal(await pad.textContent(),name.toUpperCase());
  assert.equal(await pad.evaluate(el=>getComputedStyle(el,'::before').content),name==='flanger'?'"フランジャー"':'"エコー"');
  assert(await pad.evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+' fits the pad');
  const before=await snap(page);
  assert.equal(before.effect,null);
  await press(id);
  await until(page,name+' on',s=>s.effect===name,errors);
  await page.waitForTimeout(320);
  const active=await snap(page);
  assert.equal(active.effect,name);
  assert.equal(await page.locator('.decks').getAttribute('data-effect'),name);
  assert.equal(await pad.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#fx-name').textContent(),name.toUpperCase()+' ON');
  assert.equal(await page.locator('#fx-sound').textContent(),name==='flanger'?'ジェット音を重ねる':'半拍ずつ音を返す');
  assert.equal(await page.locator('#fx-decks[data-fx-warning]').count(),0);
  assert.deepEqual(await page.locator('.platter').evaluateAll(nodes=>nodes.map(e=>Number(e.style.getPropertyValue('--fx-level')))),[1,0]);
  assert(active.beats[0]>before.beats[0]&&active.beats[1]===0,'music advances with deck B still waiting');
  assert.equal(active.cue.start,before.cue.start);
  assert.equal(active.mix,before.mix);
  await press(id);
  await until(page,name+' off',s=>s.effect===null,errors);
  assert.equal(await pad.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('.decks').getAttribute('data-effect'),name==='echo'?'tail':null);
  if(name==='echo'){
   assert.equal(await page.locator('#fx-name').textContent(),'ECHO OFF');
   assert.equal(await page.locator('#fx-sound').textContent(),'余韻');
  }
 }
}
async function checkLayouts(){
 const results=[];
 for(const kind of ['pc','touch','reduced']){
  const context=await browser.newContext({viewport:screens[kind],hasTouch:kind!=='pc',isMobile:kind!=='pc',reducedMotion:kind==='reduced'?'reduce':'no-preference'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__djTestFrames=0;const count=()=>{window.__djTestFrames++;requestAnimationFrame(count);};requestAnimationFrame(count);});
  const press=async id=>{if(kind==='pc')await page.locator('#'+id).click();else await page.locator('#'+id).tap();};
  await page.goto(kind==='reduced'?url.split('?')[0]:url);
  if(kind==='reduced') {
   const list=page.locator('#party-list[open]');
   await list.waitFor();
   assert(await list.evaluate(el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1),'all four flyers fit at 320 × 568');
   await list.locator('[data-party=mirror]').tap();
   assert(await page.locator('#party-list').isHidden());
  }
  await page.locator('#title-start').waitFor();
  assert(await page.locator(tutorial).isHidden(),'the player chooses whether to take the tutorial');
  assert.equal(await page.locator('#title-set').textContent(),'SET 1');
  assert.equal(await page.locator('#title-label').textContent(),'初級・判定は広め');
  assert.equal(await page.locator('#title-best').textContent(),'');
  assert(await page.locator('#title-exit').isHidden(),'only embedded sets can exit to the host');
  assert.equal((await snap(page)).state,'not-started');
  for(const selector of ['#play-a','#crossfader','#help','#restart']) {
   assert(await page.locator(selector).evaluate(el=>!!el.closest('[inert]')),selector+' is blocked behind the title');
  }
  await savePortrait(page, {path:path.join(out,`title-${kind}.png`),animations:'disabled'});
  const line=page.locator('#yoru-line'),portrait=page.locator('#yoru-face');
  const welcome=await line.textContent(),face=await portrait.getAttribute('src');
  await press('yoru');
  assert.notEqual(await line.textContent(),welcome);
  assert.notEqual(await portrait.getAttribute('src'),face);
  assert.equal((await snap(page)).state,'not-started','asking Yoru for a tip leaves both decks idle');
  const sound=page.locator('#title-sound');
  if(await sound.getAttribute('data-state')==='waiting')await press('title-sound');
  await page.locator('#title-sound[data-state="playing"]').waitFor({timeout:5000});
  await press('title-sound');
  assert.equal(await sound.getAttribute('data-state'),'silent');
  await press('title-sound');
  await page.locator('#title-sound[data-state="playing"]').waitFor({timeout:5000});
  await checkLibrary(page,press);
  await page.locator('#title-sound[data-state="playing"]').waitFor({timeout:5000});
  const openerRequests = [];
  page.on('request', request => {
   if (new URL(request.url()).pathname.endsWith('/assets/audio/dj/funkyHouse.mp3')) openerRequests.push(request.url());
  });
  await press('title-start');
  assert.equal(await sound.getAttribute('data-state'),'silent');
  assert(await page.locator('#dj-title').isHidden());
  assert(await page.locator(tutorial).isHidden());
  assert(await page.locator('#play-a').evaluate(el=>!el.closest('[inert]')));
  // No tempo faders or manual EQ. Nudge buttons correct a slip alongside the jog wheels.
  assert.equal(await page.locator('.stage-btn,header,[data-nudge],[data-nudge-ms],#judge-btn,#offset,#volume,#cue-a,#cue-b,#start,#pause,#mute,#sync,#pitch-a,#pitch-b,.pitch-col,#lock-a,#lock-b').count(),0);
  assert.equal(await page.locator('input[type=range]').count(),1,'the crossfader is the only fader');
  assert(await page.locator('#exit').isHidden(),'← 戻る only when opened from the game (?embed=1 in a frame)');
  assert.equal(await page.locator('.eq input').count(),0,'EQ knobs are decorative');
  assert.equal(await page.locator('#track-a').textContent(),'Funky House');assert.equal(await page.locator('#track-b').textContent(),'Sewer Nightclub');
  assert((await page.locator('main').textContent()).includes('CC0 1.0'));
  assert.equal((await snap(page)).state,'not-started');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await checkBooth(page);
  await checkPlaySignal(page,'a');
  // The common tutorial explains the same four actions as the step lamps.
  assert.equal(await page.locator('#steps li').count(),4);
  assert.match(await page.locator('#coaching').textContent(),/左の ▶ を押して/);assert.equal(await page.locator('#steps li.now').getAttribute('data-step'),'1');
  assert(await page.locator('#point-play-a').isVisible(),'gold arrow on ▶ A');assert(await page.locator('#point-play-b').isHidden());assert.deepEqual((await snap(page)).points,['play-a']);
  assert.equal(await page.locator('#mood').textContent(),'様子見');assert.equal(await page.locator('.floor').getAttribute('data-mood'),'2');
  // The floor is the DJ's own view (DJS28/DJS32): the empty room behind, the silhouette guests' band in front (both cut from the same 3:1 picture,
  // so they line up), cut into strips that move on the beat. The guests fill the floor from its upper half down past its bottom edge.
  assert.equal(await page.locator('#band .strip').count(),7);assert(await page.evaluate(()=>{const r=document.querySelector('.floor-art .room').getBoundingClientRect(),b=document.getElementById('band').getBoundingClientRect(),f=document.querySelector('.floor').getBoundingClientRect();
   return r.top<=f.top+1&&r.bottom>=f.bottom-1&&r.width>=f.width-1&&b.width>=f.width-1&&b.bottom>=f.bottom-1&&b.top<=f.top+f.height/2&&Math.abs(r.width/r.height-3)<.05;}),'room covers the floor, the guests fill it from the upper half down');
  assert(await page.evaluate(()=>[...document.querySelectorAll('#band .strip,#band .base')].every(e=>!e.style.transform)),'nobody moves before the music starts');
  await press('help');await dismissTutorial(page,kind!=='pc');
  const ready=await snap(page);assert.deepEqual(ready.playing,[false,false]);assert.equal(ready.voices,0);assert.deepEqual(ready.bpms,[120,120],'SET 1 needs no pitch match');assert.equal(ready.phase,'idle');near(ready.floor,.5);
  assert.equal(await page.locator('#beat').getAttribute('data-state'),'idle','the beat meter is idle until two tracks play');assert(await page.locator('#jog-arrows-a').isHidden());assert(await page.locator('#jog-arrows-b').isHidden());
  // The platters turn under the finger / the arrow keys, but with nothing out of time they move nothing in the music (DJG).
  for(const deck of [0,1]){
   const jog=page.locator('#platter-'+(deck?'b':'a')),before=await snap(page);await jog.focus();await jog.press('ArrowRight');await jog.press('ArrowRight');
   const spin=await jog.evaluate(e=>parseFloat(e.style.getPropertyValue('--spin')));assert(spin>0,'the picture turns clockwise');
   if(kind==='pc'){const r=await jog.boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2,R=r.width/2*.5;   // anywhere on the platter, not only the rim
    await page.mouse.move(cx,cy-R);await page.mouse.down();for(let t=1;t<=6;t++){const a=t*10*Math.PI/180;await page.mouse.move(cx+R*Math.sin(a),cy-R*Math.cos(a));}await page.mouse.up();
    assert(await jog.evaluate(e=>parseFloat(e.style.getPropertyValue('--spin')))>spin+40,'dragging the middle of the platter turns it too');}
   await page.waitForTimeout(120);const after=await snap(page);assert.deepEqual(after.bpms,before.bpms);assert.deepEqual(after.beats,before.beats);assert.deepEqual(after.playing,[false,false]);assert.equal(after.fx.fixes,0);
  }
  // ▶ A starts the set. The waiting B recording is drawn at the next 4-bar line (beat 16 in SET 1).
  const retry = page.locator('#retry-audio');
  assert(await retry.isHidden());
  if (kind === 'pc') {
   // A came from the title; exercise a failed decode and retry on the other deck.
   const track = '**/assets/audio/dj/sewerNightclub.mp3';
   await page.route(track, route => route.fulfill({contentType:'audio/mpeg', body:'invalid audio'}), {times:1});
   await press('play-a');
   await retry.waitFor();
   assert.equal(await page.locator('#coaching').innerText(),'音源を読み込めませんでした');
   assert(await page.locator('#point-play-a').isHidden());
   await press('retry-audio');
  } else await press('play-a');
  await until(page,'audio',s=>s.running&&s.rms>1e-5&&s.navi.includes('次は右の ▶'),errors);
  assert.deepEqual(openerRequests, [], 'deck A reuses its decoded title recording, including on deck B retry');
  // Capture the initial message before gestures and waveform checks: on
  // beat 2 the optional FLANGER countdown takes over these two lines.
  const intro=await page.locator('#coaching, #coach-sub').allTextContents();
  assert.match(intro[0],/次は右の ▶/);assert.match(intro[1],/あと \d 小節/);
  await checkPlaySignal(page,null);
  assert(await retry.isHidden());
  let started=await snap(page);assert.deepEqual(started.playing,[true,false]);assert.equal(started.phase,'cue');assert.deepEqual([started.cue.from,started.cue.to,started.cue.start],[0,1,16]);assert.equal(started.grid,16);
  await until(page,'deck A DOM',()=>true,errors);
  assert.equal(await page.locator('#indicator-a').textContent(),'ON AIR');assert.equal(await page.locator('#deck-a').getAttribute('data-playing'),'true');
  assert(await page.locator('#play-a').isDisabled(),'▶ only starts: a deck on air cannot be stopped by ▶');
  // …but pressing it still answers (no dead buttons): it shakes its head, and the track keeps playing
  {const r=await page.locator('#play-a').boundingBox();if(kind==='pc')await page.mouse.click(r.x+r.width/2,r.y+r.height/2);else await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
   const s=await until(page,'nope',x=>x.fx.nopes===1,errors);assert.deepEqual(s.playing,[true,false]);assert(await page.locator('#play-a').evaluate(e=>e.classList.contains('nope')));}
  const a=await hashWaves(page);let b;await until(page,'deck A waveform',()=>true,errors);
  // DJS29: both lanes scroll on one bar grid (the deck on air); the stopped deck B itself never advances.
  for(let i=0;i<40;i++){b=await hashWaves(page);if(b[0]!==a[0]&&b[1]!==a[1])break;await page.waitForTimeout(50);}assert.notEqual(a[0],b[0]);assert.notEqual(a[1],b[1],'B lane scrolls with the shared bar grid');
  {const s=await snap(page);assert.equal(s.beats[1],0,'Stopped deck B cannot advance');assert.equal(s.playing[1],false);}
  // Started: the tutorial is gone, step 2 is lit, and no arrow yet (pressing ▶ B now would be early).
  await page.locator(tutorial).waitFor({state:'hidden'});assert.equal(await page.locator('#steps li.now').getAttribute('data-step'),'2');
  assert(await page.locator('#point-play-a').isHidden());assert(await page.locator('#point-play-b').isHidden(),'no arrow on ▶ B until the count');
  // #2456 §4: ▶ B long before the count is not taken. It shakes its head, the navi says when it will be, and nothing changes (no penalty).
  {const pre=await snap(page);assert(pre.remaining>5,`still well before the line: ${pre.remaining}`);const floor=pre.floor;await press('play-b');
   const s=await until(page,'refused',x=>x.fx.refusals===1,errors);assert.deepEqual(s.playing,[true,false]);assert.equal(s.phase,'cue');assert.equal(s.cue.pressed,null);assert.equal(s.fx.nopes,2,'the same head shake and thud as a ▶ that cannot play');
   assert(Math.abs(s.floor-floor)<.02,'no penalty');assert(await page.locator('#play-b').evaluate(e=>e.classList.contains('nope')));await until(page,'refused navi',x=>/まだ早い！ カウントが出たら右の ▶/.test(x.navi),errors);}
  if(kind==='pc'){
   // Moving the fader away before the entry fades the playing track out: the navi warns and the arrows point back to A.
   await page.locator('#crossfader').focus();await page.locator('#crossfader').press('End');
   await until(page,'away',s=>s.away===true,errors);assert.match(await page.locator('#coaching').textContent(),/音が消える！ 横フェーダーを左へ戻そう/);
   assert(await page.locator('#fader-arrows').isVisible());assert(await page.locator('#fader-arrows').evaluate(e=>e.classList.contains('left')),'arrows point back to the left (A)');
   await page.locator('#crossfader').press('Home');await until(page,'back',s=>s.away===false&&s.mix===0,errors);assert(await page.locator('#fader-arrows').isHidden());
   // An interruption (tab hidden) pauses the set. The navi points at the playing deck's ▶, and that one press brings the set back where it stopped.
   await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
   const paused=await until(page,'paused',s=>!s.running&&s.state==='suspended',errors);assert.equal(paused.phase,'cue');assert.deepEqual(paused.playing,[false,false]);
   await until(page,'paused navi',s=>/一時停止中 左の ▶ で続きから/.test(s.navi),errors);assert(await page.locator('#point-play-a').isVisible());assert.deepEqual((await snap(page)).points,['play-a']);
   await page.evaluate(()=>{delete document.hidden;});
   await press('play-a');const resumed=await until(page,'resumed',s=>s.running,errors);assert.deepEqual(resumed.playing,[true,false]);assert.equal(resumed.cue.start,16);
   assert(resumed.beats[0]>=paused.beats[0]-.01&&resumed.beats[0]<paused.beats[0]+2,'the track continues from where it stopped');
  }
  await toggleEffects(page,press,errors);
  // The light on the floor moves while playing, and is static with reduced motion.
  const crowdHash=()=>page.evaluate(()=>{const c=document.getElementById('crowd');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.reduce((h,b)=>(Math.imul(h,31)+b)>>>0,7);});
  const c1=await crowdHash();await page.waitForTimeout(260);const c2=await crowdHash();
  // 様子見: the guests only sway a little while the track plays (they bounce once the room warms up); with reduced motion they stay put.
  const moved=()=>page.evaluate(()=>[...document.querySelectorAll('#band .strip')].filter(e=>e.style.transform).length);
  if(kind==='reduced')assert.equal(await moved(),0,'reduced motion: the guests do not move');else{let n=0;for(let i=0;i<20&&!n;i++){n=await moved();await page.waitForTimeout(60);}assert(n>0,'the guests sway with the music');}
  if(kind==='reduced')assert.equal(await page.locator('#platter-a').evaluate(e=>e.style.getPropertyValue('--rotation')),'0deg','reduced motion: the platter does not spin');else assert.notEqual(c1,c2,'crowd bobs on the beat');
  // Countdown numbers show for the last 4 beats. A well-timed press needs no correction.
  await until(page,'countdown',s=>s.phase==='cue'&&s.remaining<=4&&s.remaining>0,errors,19000,20);
  const count=await page.locator('#count').textContent();assert(['4','3','2','1'].includes(count),`countdown digit, got ${JSON.stringify(count)}`);
  assert(await page.locator('#play-b').evaluate(e=>e.classList.contains('cue-soon')||e.classList.contains('cue-open')),'▶ B highlighted before the entry');
  assert(await page.locator('#point-play-b').isVisible(),'gold arrow on ▶ B during the count');
  await checkPlaySignal(page,'b');
  // DJS29: the waiting track is drawn from the entry flag on (nothing before it), so the player sees where B comes in.
  await checkEntryWave(page,16);
  assert(await page.locator('#action').isHidden(),'countdown has priority over FX');
  assert.match(await page.locator('#coaching').textContent(),/カウント 0 で 右の ▶/);
  // Touch must start the track on contact without waiting for a click on release.
  await pressIncomingAt(page,15.96,kind==='touch');
  const entered=await until(page,'entry',s=>s.phase==='mix'&&s.sync,errors);
  checkEntryTiming(entered,16);
  assert.equal(entered.lastPlay.grade,'PERFECT');
  assert.equal(entered.sync.off,false);
  assert.equal(await page.locator('.nudge:visible').count(),0,'in time, no correction prompt');
  // DJF01/02/10: the press answers at once where it was made (a ring in the grade's colour on the button, a sound), the count-in clicked on the beats before it,
  // and a good entry holds the floor for a blink and then drops it (no hold, no shake animation with reduced motion).
  {const g=entered.lastPlay.grade,good=g==='PERFECT'||g==='GOOD';
   assert(await page.locator('#burst-b').evaluate((e,c)=>e.classList.contains('go')&&e.classList.contains(c),g.toLowerCase()),'ring on ▶ B in the grade colour');assert(await page.locator('#burst-a').evaluate(e=>!e.classList.contains('go')));
   assert(entered.fx.ticks>=1&&entered.fx.ticks<=4,`count-in clicks: ${entered.fx.ticks}`);assert(entered.fx.sfx>entered.fx.ticks,'the entry has its own sound');
   const landed=await until(page,'entry feel',s=>!s.fx.held&&s.beats[1]>=0,errors);
   if(good){assert.equal(landed.fx.lastShake,'drop');assert.equal(landed.fx.holds,kind==='reduced'?0:1,'a good entry is held once (never with reduced motion)');assert.equal(await page.locator('#drop').textContent(),'DROP!');
    assert.equal(await page.locator('#floor-art').evaluate(e=>e.classList.contains('shake-drop')),kind!=='reduced');}
   else{assert.equal(landed.fx.holds,0,'OK is not held');assert.equal(landed.fx.shakes,0);}
   assert(await page.locator('#floor-art').evaluate(e=>!e.classList.contains('hold')),'the hold is over');}
  await until(page,'B audible',s=>s.beats[1]>=0,errors);
  near((await snap(page)).phase_error,entered.phase_error,1e-6);
  assert.equal(await page.locator('#judge').textContent(),entered.lastPlay.grade);
  // The guests answer the entry: a voice in a bubble, and the heat meter says why it moved.
  assert(await page.locator('#voices .voice').count()>=1,'a guest reacts to the entry');assert.equal(await page.locator('#voices .voice').last().getAttribute('data-kind'),entered.lastPlay.grade);
  if(entered.lastPlay.grade!=='OK')assert.match(await page.locator('#heat-delta').textContent(),/^\+\d+　/,'the heat meter shows the step and its reason');
  assert.equal(await page.locator('#steps li.now').getAttribute('data-step'),'3');assert.match(await page.locator('#coaching').textContent(),/横フェーダーを右へ/);assert(await page.locator('#point-play-b').isHidden());
  assert.equal(await page.locator('#indicator-b').textContent(),'ON AIR');
  await checkPlaySignal(page,null);
  // Switching pads replaces the effect without grading a release. Use the
  // eight-bar mix below to exercise the reminder without adding a timed wait.
  await press('fx-flanger');
  const firstFx=await snap(page);
  assert.equal(firstFx.effect,'flanger');
  await press('fx-echo');
  const switched=await snap(page);
  assert.equal(switched.effect,'echo');
  assert.deepEqual(switched.lastFx,firstFx.lastFx);
  assert.equal(await page.locator('.pads [aria-pressed=true]').getAttribute('id'),'fx-echo');
  // 8-bar mix: the guide band shows where the fader should be on every beat; ride it toward B (keyboard / tap = genuine native input).
  // The four-beat count stays visible in place of technical status lamps.
  const fader=page.locator('#crossfader'),fr=await fader.boundingBox(),thumb=await fader.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--thumb')));
  assert(thumb>0&&thumb<fr.width,'thumb width used by the guide and touch input');
  assert(await page.locator('#guide').isVisible(),'guide band during the mix');
  if(kind==='pc')await fader.focus();
  // Leave the fader at A until the band has moved on a little: the gold arrows appear between the cap and the band and point to B (still inside the ±0.14 band, so no beat is missed).
  const behind=await until(page,'behind',s=>s.phase==='mix'&&s.guide>.09,errors,8000,20);assert.equal(behind.mix,0);
  assert(await page.locator('#fader-arrows').isVisible(),'arrows toward the band');assert(!(await page.locator('#fader-arrows').evaluate(e=>e.classList.contains('left'))),'they point right, toward B');
  assert.match(await page.locator('#fader-hint').textContent(),/右へ動かそう/,'untouched: asked to move it, never praised (DJR02)');
  let mixed=null,comboText='',onLine=false;
  for(let i=0;i<600;i++){
   const s=await snap(page);if(s.phase!=='mix')break;
   // hint and arrows are read in the same snapshot (the same frame): asking the page again a moment later raced the moving band on slow CI machines
   if(!onLine&&s.hint==='いい感じ そのまま'){onLine=true;assert.equal(s.arrows,false,'no arrows while the cap rides the band');}
   const target=s.guide==null?s.mix:s.guide,diff=target-s.mix;
   if(kind==='pc'){
    // PageUp advances 0.1 while a single arrow key only moves 0.005 per browser round trip.
    // Land on B as the final beat approaches, even when a busy renderer slows the input loop.
    if(target>.95&&s.mix<1)await fader.press('End');
    else if(Math.abs(diff)>.03)await fader.press(diff>0?(diff>.08?'PageUp':'ArrowRight'):(diff<-.08?'PageDown':'ArrowLeft'));
   }
   else if(Math.abs(diff)>.06)await page.touchscreen.tap(fr.x+thumb/2+Math.min(1,target+.02)*(fr.width-thumb),fr.y+fr.height/2);
   if(!mixed&&s.mix>.8){
    mixed=s;
    assert.equal(s.effect,'echo','riding the fader never switches FX off');
    assert(await page.locator('#fx-decks[data-fx-warning] #fx-sound').isVisible());
    assert.equal(await page.locator('#fx-sound').textContent(),'かけっぱなし！');
    assert.equal(await page.locator('#fx-name').textContent(),'ECHO ON');
    assert.equal(await page.locator('#pad-label').textContent(),'再タップでOFF');
    assert.equal(await page.locator('#led-autoeq,#led-quantize,#auto-low').count(),0);
    assert.equal(await page.locator('#pulse i.lit').count(),1);
    assert(await page.locator('#pulse').isVisible());
   }
   if(!comboText&&s.fader?.combo>=4){await page.waitForTimeout(40);comboText=await page.locator('#combo').textContent();}
   await page.waitForTimeout(40);
  }
  assert(mixed,'the fader rode past 0.8 during the 8 bars');assert.match(comboText,/^COMBO \d+$/,'combo counter on the fader');assert(onLine,'the hint said the cap was on the band');
  // Transition end: scored toast, A leaves the air and empties, then the 選曲 cards appear over deck A.
  const done=await until(page,'transition',s=>s.transitions.length>=1,errors,20000,100);
  const t=done.transitions[0];assert.equal(t.to,'sewerNightclub');assert.equal(t.parts[0],100,'no spontaneous slips throughout the mix');assert.equal(t.fixes,0);near(mixed.phase_error,entered.phase_error,1e-6);assert(t.parts[2]>=85,`fader ${t.parts[2]} follow ${t.follow}`);assert(t.combo>=16,`combo ${t.combo}`);assert(['S','A'].includes(t.rank),t.rank);
  assert.deepEqual(done.playing,[false,true]);assert.equal(done.master,1);assert.equal(done.cue,null);assert.equal(done.phase,'scratch');assert.equal(done.tracks[0],null);assert(done.floor>.5);
  assert.equal(done.effect,'echo','the effect survives the handover');
  assert.equal(await page.locator('#toast').evaluate(e=>e.textContent.length>0),true,'transition toast');assert.equal(await page.locator('#toast .medal.stamp').count(),1,'the rank is stamped on (DJF05)');assert.equal(done.fx.lastSfx,'transition');
  await checkScratch(page,kind,press,errors,done);
  assert.equal((await snap(page)).effect,'echo');
  const pickFx=page.locator('#pick-fx-off');
  assert(await pickFx.isVisible(),'the effect can be stopped with the decks covered');
  assert.match(await pickFx.innerText(),/ECHO ON\s+かけっぱなし！\s+タップでOFF/);
  assert((await pickFx.boundingBox()).height>=44,'the FX switch remains a full-size touch target');
  if(kind==='touch'){
   await press('pick-fx-off');
   assert.equal((await snap(page)).effect,null);
   assert(await pickFx.isHidden());
   assert.equal(await page.locator('#fx-decks[data-fx-warning]').count(),0);
  }
  assert.equal(await page.locator('#indicator-a').textContent(),'EMPTY');assert.equal(await page.locator('#track-a').textContent(),'— 選曲中 —');assert.equal(await page.locator('#set-progress').textContent(),'2 / 3');
  assert(await page.locator('#guide').isHidden(),'no guide band outside the mix');
  await page.locator('#pick').waitFor();assert.equal(await page.locator('#pick').getAttribute('data-side'),'a');assert.equal(await page.locator('.pick-card').count(),2);
  assert.match(await page.locator('#request').textContent(),/^お客さんの声「.+」$/);assert.equal(await page.locator('#steps li.now').getAttribute('data-step'),'4');
  assert.match(await page.locator('#pick-party').textContent(),/House \/ Disco.*勢い 4/);
  assert.equal(await page.locator('.pick-genre').count(),2);
  assert.equal(await page.locator('.pick-fit').count(),2);
  assert(await page.locator('#pick-go').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  await savePortrait(page, {path:path.join(out,'pick-'+kind+'.png')});
  assert.doesNotMatch(await page.locator('#pick').innerText(),/[◎○△]/);
  assert.equal(await page.locator('#pick-current').textContent(),'Sewer Nightclub');
  const routes=await page.locator('.pick-card').evaluateAll(cards=>cards.map(c=>c.dataset.route));
  assert.deepEqual([...routes].sort(),['challenge','floor']);
  assert.equal(await page.locator('[data-route=floor] .pick-perk').textContent(),'リクエスト');
  assert.match(await page.locator('[data-route=floor] strong').textContent(),/FLOOR \+8/);
  assert.equal(await page.locator('[data-route=challenge] .pick-perk').textContent(),'チャレンジ');
  assert.match(await page.locator('[data-route=challenge] strong').textContent(),/PERFECT で ＋2点/);
  assert.match(await page.locator('.pick-tip').textContent(),/FLOOR が80以上なら ＋5点/);
  assert(await page.locator('.pick-card').evaluateAll(cards=>cards.every(card=>{
   const feel=card.querySelector('.pick-sound').innerText;
   return feel&&feel!=='undefined'&&card.scrollWidth<=card.clientWidth+1;
  })),'both options describe their sound and fit the cards');
  const selected=await snap(page);assert(done.mood>=2,'a clean transition never cools the room');assert.equal(await page.locator('#mood').textContent(),['帰りそう','しらけ気味','様子見','ノってきた','最高潮'][selected.mood]);assert.equal(await page.locator('.floor').getAttribute('data-mood'),String(selected.mood));
  for(const [i,key] of done.select.options.entries())assert.match(await page.locator('#pick-'+i).textContent(),new RegExp(await page.evaluate(async k=>(await import('./tracks.mjs')).TRACKS[k].title.replace(/[()]/g,'.'),key)));
  // 試聴 (DJK06・#2456 §3): a tap listens to a card for a few seconds (the music dips), nothing is loaded yet; another card switches.
  assert(await page.locator('#pick-go').isDisabled(),'この曲にする waits for a card');
  const route=kind==='touch'?'challenge':'floor', choice=routes.indexOf(route), other=1-choice;
  const listen=async (index,previousEnd=0)=>{
   await press('pick-'+index);
   const heard=await until(page,'listen '+index,s=>s.preview?.key===done.select.options[index]&&s.preview.until>previousEnd,errors);
   assert.equal(heard.phase,'select');assert.equal(heard.pickIndex,index);assert.equal(heard.tracks[0],null,'listening loads nothing');
   assert.deepEqual(heard.played,selected.played);
   await page.locator('#pick-'+index+'.chosen.listening[aria-pressed=true]').waitFor();
   assert.equal(await page.locator('.pick-card.chosen').count(),1);
   assert(await page.locator('#pick-go').isEnabled());assert.match(await page.locator('#pick-hint').textContent(),/試聴中/);
   return heard;
  };
  await listen(other);
  const heard=await listen(choice);
  // A second tap restarts the same sample, even if it has not finished yet.
  await until(page,'time in the sample',s=>s.clock>heard.clock+.2,errors);
  const replay=await listen(choice,heard.preview.until);
  assert.equal(replay.fx.listens,selected.fx.listens+3);
  await press('pick-go');
  const picked=await until(page,'pick',s=>s.phase==='cue',errors);
  assert.equal(picked.effect,kind==='touch'?null:'echo','choosing a record keeps the FX setting');
  assert.equal(picked.tracks[0],done.select.options[choice]);assert.deepEqual(picked.bpms,[120,120]);assert.deepEqual([picked.cue.from,picked.cue.to],[1,0]);assert.equal(picked.played.length,3);
  assert(await page.locator('#pick').isHidden());assert.equal(await page.locator('#indicator-a').textContent(),'STANDBY');assert.equal(picked.preview,null,'the pick stops the preview');
  assert.equal(await page.locator('#toast .toast-label').textContent(),route==='floor'?'リクエストに応えた！':'次の入りが PERFECT で＋2点');
  assert.doesNotMatch(await page.locator('#toast').textContent(),/[◎○△]/);
  near(picked.floor,Math.min(1,replay.floor+(route==='floor'?.08:0)));
  assert.equal(await page.locator('#score-result').evaluate(e=>e.children.length),0,'set result only after the last transition');
  if(kind!=='pc')await checkReverseTutorial(page,errors);
  // Back to the title stops the music and clears the old performance. The tutorial is available again.
  await press('restart');await press('confirm-stop');const fresh=await until(page,'restart',s=>!s.running&&s.transitions.length===0,errors);assert.deepEqual(fresh.playing,[false,false]);assert.equal(fresh.voices,0);near(fresh.floor,.5);
  assert.equal(fresh.effect,null);
  assert(await page.locator('#dj-title').isVisible());assert(await page.locator(tutorial).isHidden());
  assert.equal(fresh.state,'not-started');assert.equal(fresh.mix,0);assert.equal(fresh.result,null);assert.deepEqual(fresh.fx,ready.fx);
  await press('title-tutorial');await dismissTutorial(page,kind!=='pc');
  assert(await page.locator('#dj-title').isHidden());
  assert.equal((await snap(page)).state,'not-started');
  assert.match(await page.locator('#coaching').textContent(),/左の ▶ を押して/);
  assert.deepEqual(errors,[]);
  await savePortrait(page, {path:path.join(out,`visual-${kind}.png`),fullPage:true});
  results.push({kind,ready,started,entered,mixed,done,picked,passed:true,limits:'Real WebAudio/UI only; physical listening/capture excluded'});await context.close();
 }
 return results;
}
async function checkPerformance(){
 const results=[];
 // Tap the suggested effect off on the signal, then deliberately miss the
 // first entry. The next count, clicks and recording must aim at beat 32.
 {
  const context=await browser.newContext({viewport:screens.touch}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('#title-start').click();await page.locator('#play-a').click();
  await page.locator('#floor[data-action="ready"] #action').waitFor();
  assert.equal(await page.locator('#action-type').textContent(),'FLANGER　フランジャー');
  assert.equal(await page.locator('#action-text').textContent(),'光ったらタップ');
  assert.equal(await page.locator('#pad-label').textContent(),'もうすぐ');
  assert.equal(await page.locator('.pads .ready').getAttribute('id'),'fx-flanger');
  assert.equal(await page.locator('.pads .go').count(),0);
  assert.match(await page.locator('#coaching').textContent(),/左の FLANGER に指を構えよう/);
  await page.locator('#floor[data-action="press"] #action').waitFor();
  assert.equal(await page.locator('#action-text').textContent(),'タップでON！');
  assert.equal(await page.locator('#pad-label').textContent(),'タップでON！');
  assert.equal(await page.locator('#coaching').textContent(),'左の FLANGER をタップ！');
  assert.equal(await page.locator('.pads .go').getAttribute('id'),'fx-flanger');
  await page.locator('#fx-flanger').press('Space');
  await page.locator('#floor[data-action="hold"] #action-text',{hasText:'０で再タップ！'}).waitFor();
  assert.equal((await snap(page)).effect,'flanger','the key can be released before the next downbeat');
  assert.equal(await page.locator('#pad-label').textContent(),'再タップでOFF');
  assert.equal(await page.locator('#coaching').textContent(),'０で同じボタンをタップしよう');
  assert.match(await page.locator('#action-beats').textContent(),/^[1-4]$/);
  assert(await page.locator('.fx-timeline').isVisible());
  await page.waitForFunction(()=>document.querySelector('#floor[data-action="release"] #action-text')?.textContent==='今 再タップ！'
   &&document.querySelector('#action-beats').textContent==='0'&&document.querySelector('#pad-label').textContent==='今 タップでOFF！'
   &&document.querySelector('#coaching').textContent==='今 同じボタンをタップ！');
  await page.keyboard.press('Enter');
  const accent=await until(page,'FX on the first beat',s=>s.cue.accent,errors);
  assert.equal(accent.effect,null);
  assert(['GOOD','PERFECT'].includes(accent.lastFx.grade));
  assert(accent.lastFx.awarded);
  await page.locator('#floor[data-action="ok"] #action-text',{hasText:accent.lastFx.grade==='PERFECT'?'１拍目ぴったり！':'１拍目に近い！'}).waitFor();
  const missed=await until(page,'first entry missed',s=>s.beats[0]>21,errors,12000);
  assert.equal(missed.cue.pressed,null);assert.match(missed.navi,/入りを逃した/);
  await until(page,'second count-in',s=>s.beats[0]>28.5&&s.fx.ticks>missed.fx.ticks,errors,8000);
  await checkEntryWave(page,32);
  // Start more than two beats before the next line. B must already be
  // advancing, and its recording must have moved away from the shared flag.
  await pressIncomingAt(page,29.7);
  const early=await until(page,'early entry',s=>s.phase==='mix'&&s.beats[1]>.45,errors);
  checkEntryTiming(early,32);
  assert(early.beats[0]<32&&early.sync.off&&early.sync.error>0);
  assert.equal(await page.locator('#indicator-b').textContent(),'ON AIR');
  assert(await page.locator('#play-b').isDisabled());
  assert.match(early.navi,/直せ！.*「戻す」/);
  await checkEntryWave(page,32);
  const afterLine=await until(page,'past the line',s=>s.beats[0]>32.5,errors);
  near(afterLine.sync.error,early.sync.error,1e-6);
  assert(afterLine.sync.off);
  assert.deepEqual(errors,[]);results.push({kind:'cue',passed:true});await context.close();
 }
 // SET 2. A late press leaves B behind. Its offset must stay put until the
 // player turns the incoming platter (scripted fader, real mouse on the jog).
 {
  const context=await browser.newContext({viewport:screens.pc}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__djTestFrames=0;const count=()=>{window.__djTestFrames++;requestAnimationFrame(count);};requestAnimationFrame(count);});
  await page.goto(url.replace('set=1','set=2'));
  assert.equal(await page.locator('#title-set').textContent(),'SET 2');
  assert.equal(await page.locator('#title-label').textContent(),'中級・判定は標準');
  await page.locator('#title-start').click();assert.equal(await page.locator('#set-name').textContent(),'SET 2');await page.locator('#play-a').click();
  const ride=s=>page.evaluate(v=>{const f=document.getElementById('crossfader');f.value=String(v);f.dispatchEvent(new Event('input',{bubbles:true}));},s.progress>=.97?1:s.guide??0);
  await pressIncomingAt(page,16.22);
  const slip=await until(page,'late entry',s=>s.phase==='mix'&&s.sync,errors);
  checkEntryTiming(slip,16);
  assert(slip.cue.pressed.beat>16&&slip.sync.off&&slip.sync.error<0);
  assert.equal(await page.locator('#judge').textContent(),'','the fix takes priority over the entry grade');
  assert.equal(await page.locator('#burst-b.go').count(),0);
  const ahead=slip.sync.error>0;assert.equal(slip.sync.deck,1);assert.equal(slip.jog,ahead?'b-ccw':'b-cw');
  const nudge=ahead?'戻す':'進める';
  assert.equal(slip.navi,`ズレを直せ！ 「${nudge}」で点を中央へ`);
  assert.equal(slip.sub,`右の皿を${ahead?'左回り':'右回り'}に回しても直せるよ`);assert(slip.points.includes('jog-b'));
  assert.equal(await page.locator('#floor').getAttribute('data-action'),ahead?'back':'forward');
  assert.equal(await page.locator('#action-type').textContent(),ahead?'右の曲が早い！':'右の曲が遅い！');
  assert.equal(await page.locator('#action-text').textContent(),`「${nudge}」を長押し！`);
  assert.equal(await page.locator('.nudge.go:visible').textContent(),nudge);
  assert.equal(await page.locator('.nudge.go').getAttribute('id'),ahead?'nudge-back':'nudge-fwd');
  assert.equal(await page.locator('#beat').getAttribute('data-state'),'off');assert.match(await page.locator('#beat-label').textContent(),/ズレ/);
  assert(await page.locator('#jog-arrows-b').isVisible(),'arrows on the platter to turn');assert.equal(await page.locator('#jog-arrows-b').evaluate(e=>e.classList.contains('ccw')),ahead);assert(await page.locator('#jog-arrows-a').isHidden());
  assert(await page.locator('#platter-b').evaluate(e=>e.classList.contains('off')));assert(await page.locator('#voices .voice[data-kind=slip]').count()>=1,'a guest notices');
  const dot=await page.locator('#beat-dot').evaluate(e=>Number(e.style.getPropertyValue('--x')));assert(ahead?dot>.1:dot<-.1,`the dot is out of the frame on the side the track ran to: ${dot}`);
  // the playing deck's platter moves nothing
  await page.locator('#platter-a').focus();for(let n=0;n<4;n++)await page.locator('#platter-a').press(ahead?'ArrowLeft':'ArrowRight');await page.waitForTimeout(120);
  let s=await snap(page);assert(s.sync.off&&s.fx.fixes===0,'turning the other platter fixes nothing');
  await ride(await until(page,'two beats after entry',x=>x.beats[1]>=2,errors));
  s=await snap(page);
  near(s.sync.error,slip.sync.error,1e-6);
  assert(s.mix>0&&s.sync.off&&s.fx.fixes===0,'moving the fader does not correct the offset');
  assert.deepEqual(s.rates,[1,1]);
  // Turn the incoming platter along its rim until the beat is caught.
  const r=await page.locator('#platter-b').boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2,R=r.width/2*.8,dir=ahead?-1:1;
  await page.mouse.move(cx,cy-R);await page.mouse.down();
  for(let t=1;t<=40&&!s.fx.fixes;t++){const a=dir*t*6*Math.PI/180;await page.mouse.move(cx+R*Math.sin(a),cy-R*Math.cos(a));await page.waitForTimeout(40);s=await snap(page);await ride(s);}
  await page.mouse.up();
  const fixed=await until(page,'fixed',x=>x.fx.fixes===1&&x.sync&&!x.sync.off,errors);assert(Math.abs(fixed.sync.error)<.01,'snapped onto the beat');assert.equal(fixed.fader.fixes,1);
  assert.equal(await page.locator('#action-text').textContent(),'拍がそろった！');
  assert.equal(await page.locator('.nudge.go').count(),0);
  assert.equal(await page.locator('#beat').getAttribute('data-state'),'lock');assert(await page.locator('#jog-arrows-b').isHidden());assert(await page.locator('#platter-b').evaluate(e=>!e.classList.contains('off')));
  assert.match(await page.locator('#heat-delta').textContent(),/^\+3　ズレを直した$/);assert(await page.locator('#voices .voice[data-kind=fix]').count()>=1);assert.deepEqual(fixed.bpms,slip.bpms,'manual correction preserves tempo');
  for(;;){s=await snap(page);if(s.phase!=='mix')break;near(s.sync.error,0,1e-6);await ride(s);await page.waitForTimeout(20);}
  const t=s.transitions[0];assert.equal(t.fixes,1);assert(t.parts[0]>=60,`ビート ${t.parts[0]} (${t.sync})`);assert.match(await page.locator('#toast').textContent(),/ビート/);
  await savePortrait(page, {path:path.join(out,'visual-slip.png')});assert.deepEqual(errors,[]);results.push({kind:'slip',slip:slip.sync,transition:t,passed:true});await context.close();
 }
 // DJF06〜08: one whole SET 1 to the end (PC; the fader is driven by script here, native input is covered above). The afterglow, the result card
 // that counts up and is stamped, the next goal, and 「もう一度」 putting the first track straight back on.
 {
  const context=await browser.newContext({viewport:screens.pc}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.__djTestFrames=0;const count=()=>{window.__djTestFrames++;requestAnimationFrame(count);};requestAnimationFrame(count);});
  await page.goto(url+'&best=70&feel=afterglow.ms:6000,afterglow.countUp:500');
  assert.match(await page.locator('#title-best').innerText(),/^BEST\s+70$/);
  await page.locator('#title-start').click();await page.locator('#play-a').click();
  await page.locator('#fx-flanger').click();
  assert.equal((await snap(page)).effect,'flanger');
  let s,warned=false;const deadline=Date.now()+110000;
  for(;;){
   s=await snap(page);assert(Date.now()<deadline,`the set did not finish: ${JSON.stringify({phase:s.phase,transitions:s.transitions.length})}`);
   if(s.phase==='done')break;
   assert.equal(s.effect,'flanger','a latched effect persists until the end of the set');
   // Both entries are PERFECT (±0.5 beat), but outside the SET 1 sync band (±0.14).
   if(s.phase==='cue'&&s.cue&&!s.cue.pressed&&s.remaining<=1)await pressIncomingAt(page,s.cue.start+.24);
   if(s.phase==='mix'&&s.sync?.off&&s.sub.includes('フロアの熱が下がる'))warned=true;
   if(s.phase==='mix'){const g=s.progress>=.97?1:s.guide??0;await page.evaluate(v=>{const f=document.getElementById('crossfader');f.value=String(v);f.dispatchEvent(new Event('input',{bubbles:true}));},s.cue.to===1?g:1-g);}
   else if(s.phase==='scratch'){
    await page.locator('#platter-a').press('ArrowUp');
    await page.locator('#platter-a').press('ArrowDown');
    await page.locator('#scratch-skip').click();
   }
   else if(s.phase==='select'){await page.locator('.pick-card[data-route=challenge]').click();await page.locator('#pick-go').click();}
   await page.waitForTimeout(15);
  }
  // the record is fixed the moment the set ends; the card waits while the room cheers
  assert.equal(s.effect,null,'the results screen restores the clean signal');
  assert.equal(s.result.scratchBonus,1);assert(s.result&&s.result.transitions.length===2);assert.equal(s.fx.afterglow,true);assert.equal(s.fx.lastSfx,'finish');assert.equal(await page.locator('#result-card').count(),0,'no result card during the afterglow');
  const last=s.result.transitions[1];
  assert.equal(last.pick,'challenge');
  assert.equal(s.result.challengeBonus,last.grade==='PERFECT'?2:0);
  assert.equal(await page.locator('#drop').textContent(),'SET COMPLETE!');assert(await page.locator('#drop').evaluate(e=>e.classList.contains('finish')));assert.equal(await page.locator('#toast').textContent(),'','the last transition is answered by the finish, not a toast');
  assert.equal(s.best,Math.max(70,s.result.total));
  // …and never holds the player: a click moves on (6 s of afterglow were asked for)
  await page.waitForTimeout(450);assert.equal(await page.locator('#result-card').count(),0);await page.locator('#floor').click();
  await page.locator('#result-card').waitFor({timeout:1500});assert(await page.locator('#again').isVisible(),'the buttons work from the start');
  assert(warned,'continuing to play out of sync explains why the floor cools');
  assert(s.result.transitions.every(t=>t.grade==='PERFECT'&&t.parts[0]<t.parts[2]));
  assert(s.result.floor<50);
  await page.locator('#result-card.settled').waitFor({timeout:3000});const total=String(s.result.total);
  assert.equal(await page.locator('#result-num').textContent(),total);assert(await page.locator('#result-medal').evaluate(e=>e.classList.contains('stamp')&&!e.classList.contains('wait')));
  await page.locator('#result-more').click();
  await page.locator('#result-info').waitFor();
  assert((await page.locator('.result-mood').innerText()).includes('フロアの熱 50 → '+s.result.floor));
  assert.match(await page.locator('.advice').innerText(),/入りは満点 2曲の拍がズレて熱が下がった.*戻す.*進める.*長押し/s);
  assert.match(await page.locator('.scratch-earned').innerText(),/スクラッチ \+1点/);
  if(s.result.challengeBonus)assert.match(await page.locator('.challenge-earned').innerText(),/挑戦 \+2点/);
  const goal=await page.locator('#result-goal').textContent();assert.match(goal,s.result.rank==='S'?/最高ランク S に届いた/:/次のランク [SAB] まで あと \d+点/);
  assert.match(goal,s.result.total>70?/自己ベスト更新！（これまで 70点）/:s.result.total===70?/自己ベストに並んだ/:/自己ベスト 70点 まで あと \d+点/);
  assert.equal((await snap(page)).fx.lastSfx,'stamp');
  assert(await page.locator('#result-title').isVisible());
  assert.equal(await page.locator('.result-mixes li').count(),s.result.transitions.length);
  for(const [i,t] of s.result.transitions.entries()){
   const row=page.locator('.result-mixes li').nth(i);
   assert.deepEqual(await row.locator('.result-parts b').allTextContents(),t.parts.map(String));
   assert.match(await row.locator('.result-notes').innerText(),new RegExp('入り '+t.grade));
  }
  const card=await page.locator('#result-card').boundingBox();
  assert(card.x>=-1&&card.y>=-1&&card.x+card.width<=screens.pc.width+1&&card.y+card.height<=screens.pc.height+1,'score card fits the portrait stage');
  await page.locator('#result-more').click();
  await page.locator('#result-info').waitFor({state:'hidden'});
  await savePortrait(page, {path:path.join(out,'visual-result.png')});
  // 「もう一度」: the first track is back on at once, no tutorial, the best carries over
  await page.locator('#again').click();const again=await until(page,'again',x=>x.running&&x.phase==='cue',errors);
  assert.deepEqual(again.playing,[true,false]);assert.equal(again.transitions.length,0);assert.equal(again.cue.start,16);assert.equal(again.best,Math.max(70,s.result.total));near(again.floor,.5);
  assert(await page.locator('#dj-title').isHidden());
  assert(await page.locator(tutorial).isHidden());assert.equal(await page.locator('#score-result').evaluate(e=>e.children.length),0);
  await page.locator('#restart').click();await page.locator('#confirm-stop').click();
  assert.equal((await page.locator('#title-best').innerText()).replace(/\s+/g,' '),'BEST '+again.best);
  await page.goto(url+'&party=festival');
  assert.equal((await snap(page)).party,'HEAT WAVE');
  await page.locator('#title-start').click();
  await page.locator('#play-a').click();
  const fest=await until(page,'festival Web Audio',x=>x.running&&x.beats[0]>.2,errors,15000);
  assert.deepEqual(fest.tracks,['coastLight','highWire']);
  assert.deepEqual(fest.bpms,[125.58,125.58]);
  assert.equal(await page.locator('#native-a').textContent(),'');
  assert.equal(await page.locator('#native-b').textContent(),'130.73→');
  assert.equal(await page.locator('#bpm-b').textContent(),'125.58');
  assert.equal(await page.locator('#master-tempo').count(),0);
  await until(page,'festival entry',x=>x.remaining<=1.5,errors,12000);
  await page.locator('#play-b').click();
  const blend=await until(page,'festival mix',x=>x.beats[1]>0,errors);
  assert.deepEqual(blend.rates,[1,1]);
  await page.goto(url+'&shot=1');
  assert(await page.locator('#dj-title').isHidden());assert(await page.locator(tutorial).isHidden());
  assert(await page.locator('#play-a').evaluate(el=>!el.closest('[inert]')));
  assert.match(await page.locator('#coaching').innerText(),/左の ▶ を押して/);
  assert.deepEqual(errors,[]);results.push({kind:'whole-set',result:s.result,goal,passed:true});await context.close();
 }
 return results;
}
try{
 // Each case owns its browser context, audio clock and capture files. Run
 // two at a time to keep six real-time sets within the three-minute limit.
 const results=(await Promise.all([checkLayouts(),checkPerformance()])).flat();
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({url,results},null,2));console.log('DJ set PC/touch/reduced WebAudio/UI PASS; no physical listening/video claim');
}catch(error){
 const detail=String(error.stack||error).replaceAll('%','%25').replaceAll('\r','%0D').replaceAll('\n','%0A');
 console.error(`::error title=DJ browser failure::${detail}`);throw error;
}finally{await browser.close();}
