import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {layoutSnapshot,settledPreview} from './trpg_layout.mjs';
import {TrpgSession} from '../../js/trpg/session.js';
import { assertTrpgChoiceFits, assertTrpgRerolls, revealTrpgSpot, rollTrpgCheck, startTrpgStory } from "./trpg_start.mjs";
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:8123/remake/';
const out=path.resolve(process.env.ARTIFACT_DIR||'docs/qa/trpg-roll-ui-issue596');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,
 ...(process.env.CHROME_EXECUTABLE_PATH?{executablePath:process.env.CHROME_EXECUTABLE_PATH}:{})});const results=[];
const phone={width:390,height:844};
const sizes=[[390,844],[320,568]];
const ctl=(p,id)=>p.locator(`[data-test="${id}"]`);
async function lines(p) {
  for (let n = 0; n < 60 && await ctl(p, "trpg-next").isVisible(); n++) {
    // Use the table's own skip button for long interludes between dice checks.
    const skip = ctl(p, "trpg-skip");
    await (await skip.isVisible() ? skip : ctl(p, "trpg-next")).click();
  }
  assert(!await ctl(p, "trpg-next").isVisible(), "Dialogue advances to the next action");
}

// New scenes: two questions for the story's character after the first roll, a twist after the guess.
async function interviewStep(page) {
  const snap = () => page.evaluate(() => window.__trpg?.snapshot?.() ?? null);
  if ((await snap())?.phase !== "interview" && !(await page.locator('[data-test="trpg-interview-done"], [data-test^="trpg-topic-"]').count())) return;
  for (let n = 0; n < 2; n++) {
    const topic = page.locator('[data-test^="trpg-topic-"]:not([disabled]):not(.selected)').first();
    if (!await topic.count()) break;
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await topic.tap(); else await topic.click();
    await lines(page);
  }
  const done = page.locator('[data-test="trpg-interview-done"]');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await done.tap(); else await done.click();
}
async function twistStep(page) {
  const option = page.locator('[data-test^="trpg-plan-tactic-"]').first();
  if (!await option.count()) return;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await option.tap(); else await option.click();
  const open = page.locator('[data-test="trpg-twist-open"]');
  if (touch) await open.tap(); else await open.click();
  const card = page.locator('[data-test^="trpg-approach-"]').first();
  if (touch) await card.tap(); else await card.click();
  await lines(page);
  await rollTrpgCheck(page); // 振り直せる出目は、劇場の中の「振り直す？」で「このまま続ける」
  const settle = page.locator('[data-test="trpg-settle"]');
  if (touch) await settle.tap(); else await settle.click();
  await lines(page);
}
// 劇場（と劇場の中で選ぶ札）が片付いて、結果の窓が出るまで待つ
async function settled(p){await p.waitForFunction(()=>document.querySelector('[data-test="trpg-settle"]')&&!document.querySelector('.trpg-roll-show'),null,{timeout:20000});}
// 劇場の中で選ぶ札（2026-11-27 オーナー決定: スキルは劇場の中で選ぶ）を、その画面の大きさで撮って、丸ごと見えて押せる 44px 以上の札かを見る
async function fitShow(p,label,tests){await settledPreview(p);await p.mouse.move(0,0);await assertTrpgChoiceFits(p,tests);await savePortrait(p, {path:path.join(out,label+'.png')});}
async function fitRerolls(p, label) {
  await ctl(p, 'trpg-show-keep').waitFor({ timeout: 20000 });
  const rerolls = await assertTrpgRerolls(p);
  await fitShow(p, label, [...rerolls, 'trpg-show-keep']);
  return ctl(p, rerolls[0]);
}
// 準備の札は、選ぶ前から絵・名前・説明が全部読めること。箱だけでなく改行後の文字の範囲も測る。
async function fitPreparation(p, label, tests) {
  assert.equal(tests.length, 3);
  for (const [width, height] of sizes) {
    const screen = `${label}-${width}x${height}`;
    await p.setViewportSize({ width, height });
    await settledPreview(p);
    await p.mouse.move(0, 0);
    await assertTrpgChoiceFits(p, tests);
    const failures = await p.evaluate(tests => {
      const errors = [];
      const tabs = document.querySelector('.trpg-choice-tabs').getBoundingClientRect();
      const footer = document.querySelector('[data-test="trpg-prepare-open"]').getBoundingClientRect();
      let previous;
      for (const test of tests) {
        const card = document.querySelector(`[data-test="${test}"]`);
        const box = card.getBoundingClientRect();
        if (previous && (box.left < previous.right - 1 || box.top >= previous.bottom))
          errors.push(`${test}: cards must be side by side`);
        previous = box;
        if (box.top < tabs.bottom - 1 || box.bottom > footer.top + 1)
          errors.push(`${test}: card overlaps the tabs or action button`);
        let bottom = box.top;
        for (const part of ['art', 'label', 'detail']) {
          const node = card.querySelector('.trpg-object-' + part);
          if (!node?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
            errors.push(`${test}: missing or hidden ${part}`);
            continue;
          }
          const range = document.createRange();
          range.selectNodeContents(node);
          const rect = part === 'art' ? node.getBoundingClientRect() : range.getBoundingClientRect();
          if (!rect.width || !rect.height || (part === 'art' ? getComputedStyle(node).backgroundImage === 'none' : !node.textContent.trim()))
            errors.push(`${test}: empty ${part}`);
          if (rect.top < bottom - 1) errors.push(`${test}: ${part} overlaps the preceding content`);
          bottom = rect.bottom;
          for (let parent = node; parent; parent = parent.parentElement) {
            const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
            const clipsX = parent === card || style.overflowX !== 'visible';
            const clipsY = parent === card || style.overflowY !== 'visible';
            if ((clipsX && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) ||
                (clipsY && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)))
              errors.push(`${test}: ${part} clipped by ${parent.className || parent.id}`);
          }
        }
      }
      return errors;
    }, tests);
    await savePortrait(p, { path: path.join(out, screen + '.png') });
    assert.deepEqual(failures, [], screen);
  }
}
async function declare(p){const card=p.locator('[data-test^="trpg-approach-"]').first();if(await card.count()&&await card.isVisible()){await card.click();await lines(p);}}
async function assertReducedDice(p){
 // The 40ms result render replaces rolling dice. Query and read styles in one
 // browser task so a selector handle cannot retain dice detached between awaits.
 const dice=await p.evaluate(()=>[...document.querySelectorAll('.trpg-die')].map(n=>({
   connected:n.isConnected,animationName:getComputedStyle(n).animationName,
 })));
 assert.deepEqual(dice.map(n=>n.connected),[true,true],'Both reduced-motion dice must be connected');
 assert.deepEqual(dice.map(n=>n.animationName),['none','none'],'Reduced motion keeps both actual dice still');
}
async function fit(p,label){
 try {
 // Keep a previous click from hovering the edge of a newly positioned result control.
 await p.mouse.move(0,0);
 await settledPreview(p);
 // Full rectangles must survive every clipping ancestor, not merely fit their own box.
 const visible=async (locator,frame=false)=>locator.evaluate((el,frame)=>{
   const r=el.getBoundingClientRect(), scale=document.getElementById('stage').getBoundingClientRect().width/640;
   const pad=frame?14*scale:0;
   const box={left:r.left-pad,top:r.top-pad,right:r.right+pad,bottom:r.bottom+pad};
   const clips=[{name:'viewport',left:0,top:0,right:innerWidth,bottom:innerHeight}];
   for(let a=el.parentElement;a;a=a.parentElement){const st=getComputedStyle(a),b=a.getBoundingClientRect();
     if(/hidden|clip|auto|scroll/.test(st.overflowX+' '+st.overflowY))clips.push({name:a.id||a.className,left:b.left,top:b.top,right:b.right,bottom:b.bottom});
   }
   const failures=clips.filter(c=>box.left<c.left-.1||box.top<c.top-.1||box.right>c.right+.1||box.bottom>c.bottom+.1);
   const hitTargets=[];
   const hits=frame||el.tagName==='H2'?[]:[[6,6],[r.width-6,6],[6,r.height-6],[r.width-6,r.height-6],[r.width/2,r.height/2]].map(([x,y])=>{const h=document.elementFromPoint(r.left+x,r.top+y);const ancestry=[];for(let n=h;n;n=n.parentElement){const s=getComputedStyle(n);ancestry.push({tag:n.tagName,id:n.id,classes:n.className,role:n.getAttribute('role'),pointerEvents:s.pointerEvents,inert:n.inert,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,transform:s.transform});}hitTargets.push({x:r.left+x,y:r.top+y,ancestry});return !!h&&(el===h||el.contains(h));});
   return {box,clips,failures,hits,hitTargets};
 },frame);
 const saveFailure=async v=>{
  if(v.failures.length||!v.hits.every(Boolean)){
   fs.writeFileSync(path.join(out,label+'-probe-failure.json'),JSON.stringify({probe:v,layout:await p.evaluate(layoutSnapshot)},null,2)+'\n');
   await savePortrait(p, {path:path.join(out,label+'-probe-failure.png')});
  }
 };
 const visibility=[];
 for(const [locator,frame] of [[p.locator('.trpg-roll-stage'),true],[p.locator('.trpg-roll-stage > h2'),false],...await p.locator('.trpg-modal-actions button').all().then(xs=>xs.map(x=>[x,false]))]){
   const v=await visible(locator,frame);await saveFailure(v);assert.deepEqual(v.failures,[],label+' clipped '+JSON.stringify(v));assert(v.hits.every(Boolean),label+' action corner obscured '+JSON.stringify(v));visibility.push(v);
 }
 // Scrollable body controls must become completely visible and operable.
 for(const control of await p.locator('.trpg-modal-body button:not(:disabled), .trpg-modal-body summary, label.trpg-aid').all()){
   if(!await control.isVisible())continue;
   await control.scrollIntoViewIfNeeded();const v=await visible(control);await saveFailure(v);assert.deepEqual(v.failures,[],label+' body control clipped '+JSON.stringify(v));assert(v.hits.every(Boolean),label+' body control obscured '+await control.getAttribute('class')+' '+JSON.stringify(v));
 }
 await p.locator('.trpg-modal-body').evaluate(n=>n.scrollTop=0);
 const metrics=await p.locator('.trpg-roll-stage').evaluate(n=>{
  const controls=[...n.querySelectorAll('button:not(:disabled),summary,label.trpg-aid')].filter(x=>x.checkVisibility());
  return {box:n.getBoundingClientRect().toJSON(),controls:controls.map(x=>{const r=x.getBoundingClientRect();return {text:x.textContent,width:r.width,height:r.height}}),overflow:n.querySelector(".trpg-modal-body").scrollWidth>n.querySelector(".trpg-modal-body").clientWidth+1};
 });
 assert(!metrics.overflow,label+' horizontal overflow '+JSON.stringify(metrics));assert(metrics.box.x>=0&&metrics.box.y>=0);assert(metrics.box.right<=await p.evaluate(()=>innerWidth)+1);assert(metrics.box.bottom<=await p.evaluate(()=>innerHeight)+1);
 for(const c of metrics.controls){assert(c.height>=43.9,`${label}: ${c.text} touch height ${c.height}`);assert(c.width>=44);}
 assert.equal(await p.locator('.trpg-die').count(),2);
 const dice=await p.locator('.trpg-die').evaluateAll(nodes=>nodes.map(n=>({
   label:n.getAttribute('aria-label'),role:n.getAttribute('role'),
   value:Number(n.querySelector('.trpg-d20-value')?.textContent),
   facets:n.querySelectorAll('svg polygon,svg path').length,
   faceOffset:(()=>{const die=n.getBoundingClientRect(),face=n.querySelector('.trpg-d20-value').getBoundingClientRect();return {
    x:face.left+face.width/2-die.left-die.width/2,y:face.top+face.height/2-die.top-die.height/2};})(),
   edges:['::before','::after'].map(x=>getComputedStyle(n,x).content),
 })));
 for(const d of dice){assert.equal(d.role,'img');assert.match(d.label,/^20面ダイス ([1-9]|1[0-9]|20)$/);
   assert.equal(d.value,Number(d.label.split(' ').at(-1)),'Numeric d20 face must match accessible value');
   assert.equal(d.facets,2,'D20 silhouette and facet edges are present');
   assert(Math.abs(d.faceOffset.x)<1&&Math.abs(d.faceOffset.y)<1,'Numeric result must be centered on its actual d20 face: '+JSON.stringify(d.faceOffset));
   assert(d.edges.every(c=>['none','""'].includes(c)),'Blank edges cannot imply another result');
 }
 const pending=(await p.evaluate(()=>__trpg.snapshot())).pending;
 const actor=ctl(p,'trpg-roll-actor');
 assert(await actor.locator('.trpg-roll-actor-face').isVisible(),label+' keeps the acting character visible');
 if(pending)assert.equal(await actor.getAttribute('data-actor'),pending.actor);
 assert.doesNotMatch(await p.locator('.trpg-heat').textContent(),/null|undefined/,'No placeholder text in the heat meter without momentum');
 const faceText=await p.locator('.trpg-roll-instruction,.trpg-d20-value,.trpg-dice-total > strong,.trpg-dice-grade').evaluateAll(nodes=>{
  const scale=document.getElementById('stage').getBoundingClientRect().width/640;
  return nodes.filter(n=>n.checkVisibility()).map(n=>({text:n.textContent,size:parseFloat(getComputedStyle(n).fontSize)*scale}));
 });
 for(const text of faceText)assert(text.size>=11.9,label+' roll text must remain readable: '+JSON.stringify(text));
 if(pending){assert.deepEqual(dice.map(d=>d.value),pending.dice,'Rendered dice must match actual model');
   if(await p.locator('.trpg-rerolls').count())await assertTrpgRerolls(p, false);
 }
 const prop=p.locator('.trpg-spare-kit');assert.equal(await prop.count(),1);
 assert.equal(await prop.getAttribute('aria-hidden'),'true');assert.equal(await prop.getAttribute('role'),'presentation');
 assert.equal(await prop.locator('button,input,a,[tabindex],.trpg-die').count(),0);
 const gear=await prop.evaluate(n=>{const s=getComputedStyle(n);return {display:s.display,pointer:s.pointerEvents,text:n.textContent,children:n.children.length,tab:n.tabIndex}});
 assert.equal(gear.pointer,'none');assert.equal(gear.text,'');assert.equal(gear.children,0);assert.equal(gear.tab,-1);
 assert.equal(gear.display,'none','A portrait phone hides spare gear');

 const aid=p.locator('.trpg-aid');if(await aid.count()){
   const textSize=await aid.locator('small').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)*document.getElementById('stage').getBoundingClientRect().width/640);
   assert(textSize>=11.9,label+' helper explanation must remain readable');
 }

 results.push({label,visibility,...metrics});await savePortrait(p, {path:path.join(out,label+'.png')});
 } catch(error) {
  fs.writeFileSync(path.join(out,label+'-failure.json'),JSON.stringify(await p.evaluate(layoutSnapshot),null,2)+'\n');
  await savePortrait(p, {path:path.join(out,label+'-failure.png')});
  throw error;
 }
}
try{
 for(const scenario of ['ordinary-cup','shark-last-order'])for(const [width,height] of sizes){
   const c=await browser.newContext({viewport:phone,hasTouch:true});const p=await c.newPage();
   await p.goto(base+`trpg-preview.html?harness=1&scenario=${scenario}&seed=9`);await startTrpgStory(p);await lines(p);await declare(p);
   await p.setViewportSize({width,height});await ctl(p,'trpg-details-toggle').press('Enter');await ctl(p,'trpg-roll').click();
   // 出目は劇場の中で「振り直す？」（2026-11-27 オーナー決定）。札はその画面の大きさでも丸ごと見えて押せる
   const target=await fitRerolls(p,`${scenario}-${width}x${height}-show-reroll`);
   await target.click();await settled(p);
   await fit(p,`${scenario}-${width}x${height}-rerolled-result`);
   await ctl(p,'trpg-settle').click();await p.setViewportSize(phone);await lines(p);assert.equal((await p.evaluate(()=>__trpg.snapshot())).phase,'interview','after the first roll the story character is interviewed');await c.close();
 }
 for(const scenario of ['ordinary-cup','shark-last-order']){
  const context=await browser.newContext({viewport:phone,hasTouch:true});const p=await context.newPage();
  await p.goto(base+`trpg-preview.html?harness=1&scenario=${scenario}&seed=9`);await startTrpgStory(p);await lines(p);await declare(p);await ctl(p,'trpg-roll').waitFor();
  await p.evaluate(async()=>{for(const name of ['walnut-brass-frame','deep-teal-felt','harbour-paper-stack','spare-polyhedral-kit']){const img=new Image();img.src='img/ui/trpg/'+name+'.webp';await img.decode();if(!img.naturalWidth)throw Error('Missing material '+name);}});
  const before=await p.evaluate(()=>__trpg.snapshot());
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});await fit(p,`${scenario}-${width}x${height}`);
   await ctl(p,'trpg-details-toggle').press('Enter');assert(await ctl(p,'trpg-forecast').isVisible());await fit(p,`${scenario}-${width}x${height}-details`);
   await ctl(p,'trpg-details-toggle').press('Space');
   assert.deepEqual(await p.evaluate(()=>__trpg.snapshot()),before,'Resize/details must not change model');
  }
  await p.setViewportSize(phone);
  await ctl(p,'trpg-check-back').focus();await p.keyboard.press('Shift+Tab');assert(await p.evaluate(()=>!!document.activeElement.closest('[role=dialog]')));
  await p.keyboard.press('Escape');assert.equal(await p.locator('[role=dialog]').count(),0);
  // Reopen through the real action, roll and verify committed keyboard guard.
  await ctl(p,'trpg-listen-open').click();await declare(p);await ctl(p,'trpg-roll').focus();await p.keyboard.down('Enter');await p.keyboard.down('Enter');await p.keyboard.up('Enter');
  await p.keyboard.press('Escape');assert.equal(await p.locator('[role=dialog]').count(),1);
  // seed 9 の最初の判定は成功しない: 劇場を閉じずに劇場の中で「振り直す？」。二度押しても振り直しは1回、選ぶ札はその場で片付く
  const target=await fitRerolls(p,scenario+'-show-reroll');
  assert.equal(await p.locator('button[data-test^="trpg-reroll-"]').count(),0,'The window offers no reroll card while the show asks');
  const teamwork=(await p.evaluate(()=>__trpg.snapshot())).teamwork;
  await target.dblclick();assert.equal(await p.locator('[data-test^="trpg-show-"]').count(),0);
  await settled(p);const rerolled=await p.evaluate(()=>__trpg.snapshot());assert.equal(rerolled.teamwork,teamwork-1);assert(rerolled.pending.rerolled);
  assert.equal(await p.locator('[role=status].trpg-dice-total').count(),1);await fit(p,scenario+'-result');
  assert.equal(await p.locator('button[data-test^="trpg-reroll-"]').count(),0,'A spent reroll is not offered again');
  await ctl(p,'trpg-settle').click();await lines(p);await interviewStep(p);assert.equal((await p.evaluate(()=>__trpg.snapshot())).phase,'explore');
  // Adopted table presentation: check real CSS/viewport separately from DOM ports.
  // The seat rail marks who is speaking, so it is measured during a line; idle choice screens hide it.
  assert(!await p.locator('.trpg-table').evaluate(n=>n.checkVisibility({visibilityProperty:true})),'Idle choice screens keep the rail out of the way');
  await p.locator('[data-test^="trpg-consult-"]').first().click();
  // The seat rail starts the transition from the hidden idle state on the next frame.
  await p.locator('.trpg-table').waitFor({state:'visible'});
  for (const [width,height] of sizes) {
   await p.setViewportSize({width,height});
   await settledPreview(p);
   const seats=await p.locator('.trpg-table').evaluate(n=>{
    const r=n.getBoundingClientRect(),stage=document.getElementById('stage'),style=getComputedStyle(n);return {box:r.toJSON(),stage:stage.getBoundingClientRect().toJSON(),scale:stage.style.getPropertyValue('--k'),viewport:{width:innerWidth,height:innerHeight,visualWidth:visualViewport?.width,visualHeight:visualViewport?.height},css:{width:style.width,height:style.height,gap:style.gap,font:style.fontSize,top:style.top,bottom:style.bottom,transform:style.transform},visible:n.checkVisibility({visibilityProperty:true}),
     inside:r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
     active:n.querySelectorAll('.trpg-table-person.active').length,
     speaking:n.querySelector('.trpg-table-person.active .trpg-seat-speaking')?.textContent};
   });
   assert(seats.visible&&seats.inside, 'Seat rail fits '+width+'x'+height+' '+JSON.stringify(seats));
   assert.equal(seats.active,1);assert.equal(seats.speaking,'話者');
   // The portrait rail opens the selected companion's sheet without advancing the dialogue.
   const speaker=p.locator('button.trpg-table-person[data-part="pl"]').last();
   const player=await speaker.locator('.trpg-seat-name').textContent();
   const line=await p.locator('.trpg-speech p').textContent();
   await speaker.tap();
   const selected=p.locator('.trpg-sheet-tabs button[aria-pressed="true"]');
   assert.equal(await selected.textContent(),player);
   await ctl(p,'trpg-sheets-close').tap();
   assert.equal(await p.locator('.trpg-speech p').textContent(),line);
  }
  await p.setViewportSize(phone);
  await lines(p);
  assert.equal(await p.locator('.trpg-table-clue').count(),0);
  // Reach the real preparation check, retaining canonical helper and scene.
  const scenarioData=await p.evaluate(async id=>{const cat=await (await fetch('../data/trpg_catalog.json')).json();return (await fetch('../data/'+cat.scenarios.find(x=>x.id===id).file)).json();},scenario);
  for(const [index,spot] of scenarioData.spots.slice(0,3).entries()){
   const target=await revealTrpgSpot(p,`[data-test="trpg-spot-${spot.id}"]`);
   await target.tap();await lines(p);
   assert.equal(await p.locator('.trpg-table-clue').count(),index+1);
   const beforeMemo=await p.evaluate(()=>__trpg.snapshot());
   await ctl(p,'trpg-compare-notes').tap();assert.equal(await p.locator('.trpg-note-card').count(),index+1+(await p.evaluate(()=>__trpg.snapshot())).asked.length);
   await ctl(p,'trpg-notes-close').press('Enter');assert.deepEqual(await p.evaluate(()=>__trpg.snapshot()),beforeMemo);
  }
  await ctl(p,'trpg-interpret').click();await ctl(p,'trpg-hypothesis-'+scenarioData.hypotheses[0].id).click();await lines(p);await twistStep(p);
  const fields = scenarioData.flow?.prepare || ['aroma', 'seat'];
  for (const field of fields) {
    const tests = scenarioData.options[field].map(option => `trpg-plan-${field}-${option.id}`);
    await fitPreparation(p, `${scenario}-prepare-${field}`, tests);
    await ctl(p, tests[0]).tap();
    if (field === fields.at(-1)) {
      assert.equal(await ctl(p, tests[0]).getAttribute('aria-pressed'), 'true');
      await fitPreparation(p, `${scenario}-prepare-${field}-selected`, tests);
    }
  }
  await p.setViewportSize(phone);
  await settledPreview(p);
  await ctl(p,'trpg-prepare-open').click();await declare(p);
  const helper=scenarioData.checks.prepare.helper;
  const lead=scenarioData.checks.prepare.approaches[0],leadBase=scenarioData.cast.find(c=>c.id===lead.actor).sheet.stats[lead.stat];
  // スキルは劇場の中で選ぶ（2026-11-27 オーナー決定）: 窓に助力の札は無い。振ると劇場の幕の上で「スキルを使う？」
  assert.equal(await ctl(p,'trpg-support-'+helper).count(),0,'The aid is chosen in the show, not in the window');
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});await fit(p,`${scenario}-aid-${width}x${height}`);
    await ctl(p,'trpg-details-toggle').press('Enter');await fit(p,`${scenario}-aid-${width}x${height}-details`);await ctl(p,'trpg-details-toggle').press('Space');
  }
  await p.setViewportSize(phone);
  const momentum=(await p.evaluate(()=>__trpg.snapshot())).momentum; // table excitement adds to the bonus
  await ctl(p,'trpg-roll').click();await ctl(p,'trpg-show-support').waitFor();
  assert.match(await p.locator('[data-test="trpg-show-support"] .trpg-rs-pick-face img').getAttribute('src'),new RegExp(helper));
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});await fitShow(p,`${scenario}-aid-show-${width}x${height}`,['trpg-show-support','trpg-show-nosupport']);
  }
  await p.setViewportSize(phone);
  // 札はキーでも押せる（焦点は最初の札。Space で使う）
  assert.equal(await p.evaluate(()=>document.activeElement?.dataset.test),'trpg-show-support');await p.keyboard.press('Space');
  await settled(p);
  const aided=await p.evaluate(()=>__trpg.snapshot());assert(aided.used[helper]);assert.equal(aided.pending.helper,helper);
  assert.equal(aided.pending.bonus,leadBase+7+momentum*4+aided.pending.hypothesisBonus,'The aid adds +7 to the roll (a matching hypothesis adds its own bonus)');
  assert.equal(await p.locator('[data-test^="trpg-show-"]').count(),0);
  assert.equal(await p.locator('button[data-test^="trpg-reroll-"]').count(),0,'Spent teamwork and used reroll cannot offer another reroll');
  await fit(p,scenario+'-help-used-result');
  await ctl(p,'trpg-settle').click();await lines(p);
  for(const field of scenarioData.flow?.serve||['approach'])await ctl(p,'trpg-plan-'+field+'-'+scenarioData.options[field][0].id).click();
  await ctl(p,'trpg-serve-open').click();await declare(p);assert.equal(await p.locator('.trpg-aid input').count(),0,'No teamwork means helper unavailable');
  await fit(p,scenario+'-help-unavailable');
  await context.close();
 }
 // Reduced motion uses the same actual dice and spare equipment in both stories.
 for(const scenario of ['ordinary-cup','shark-last-order']){
   const c=await browser.newContext({viewport:phone,reducedMotion:'reduce'});const p=await c.newPage();
   await p.goto(base+`trpg-preview.html?harness=1&scenario=${scenario}&seed=9`);await startTrpgStory(p);await lines(p);await declare(p);
   await ctl(p,'trpg-roll').click();
   await assertReducedDice(p);
   await ctl(p,'trpg-settle').waitFor();await assertReducedDice(p);await fit(p,scenario+'-reduced-motion-result');await c.close();
 }
 // Discover deterministic seeds with the unchanged real model, then roll in DOM.
 const scenarioData=JSON.parse(fs.readFileSync(new URL('../../../data/dialogue/trpg_ordinary.json',import.meta.url)));
 const seeds={};for(let seed=1;Object.keys(seeds).length<3&&seed<1000;seed++){const m=new TrpgSession(scenarioData,{seed});m.start();const r=m.beginCheck('listen');seeds[r.grade]??=seed;}
 assert.equal(Object.keys(seeds).length,3);
 for(const [grade,seed] of Object.entries(seeds)){
   const c=await browser.newContext({viewport:phone});const p=await c.newPage();await p.goto(base+`trpg-preview.html?harness=1&scenario=ordinary-cup&seed=${seed}`);await startTrpgStory(p);await lines(p);await declare(p);
   const shown=await rollTrpgCheck(p,{press:async selector=>{await p.locator(selector).click();if(selector==='[data-test="trpg-roll"]'){assert(await ctl(p,'trpg-roll').isDisabled());await savePortrait(p, {path:path.join(out,'rolling-'+grade+'.png')});}}});
   assert.equal(shown.reroll,grade!=='success','The show offers a reroll exactly when the roll does not succeed');
   await ctl(p,'trpg-settle').waitFor();assert.equal(await ctl(p,'trpg-roll-total').getAttribute('data-grade'),grade);await fit(p,'grade-'+grade);await c.close();
 }
 // Deliberately fail all decorative resources; live content stays usable.
 const c=await browser.newContext({viewport:phone});const p=await c.newPage();await p.route(/\/(walnut-brass-frame|deep-teal-felt|harbour-paper-stack|spare-polyhedral-kit)\.webp$/,r=>r.abort());
 await p.goto(base+'trpg-preview.html?harness=1&scenario=ordinary-cup&seed=9');await startTrpgStory(p);await lines(p);await declare(p);await fit(p,'missing-decoration');await rollTrpgCheck(p);await ctl(p,'trpg-settle').click();await lines(p);assert.equal((await p.evaluate(()=>__trpg.snapshot())).phase,'interview');await c.close();
}finally{await browser.close();fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(results,null,2)+'\n');}
console.log('PASS tabletop viewport, live input, state invariance and missing image checks');

