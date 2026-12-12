// Isolated production session fixture; real gram/puff/help input, not NEW GAME coverage.
import assert from 'node:assert/strict';
import path from 'node:path';
import { suite, assertFits } from './support.mjs';
import { assertParkedThermometer } from './craft_temperature_assertions.mjs';
import { rotateThroughGuard } from './rotate_guard.mjs';
const shots = process.env.ARTIFACT_DIR || '.codex/artifacts/remake-browser';
const test = (page,id) => page.locator(`[data-test="${id}"]`);
async function setGuide(page, open, touch) {
  const summary = page.locator('.bench-guide summary');
  if (touch) await summary.tap(); else await summary.click();
  // Native details.toggle is queued after the input; wait for its pause handler.
  await page.waitForFunction(open => {
    const guide = document.querySelector('.bench-guide'), panel = document.querySelector('.bench-panel');
    return guide?.open === open && panel?.inert === open
      && guide.closest('.bench').dataset.helpPaused === String(open);
  }, open);
}
async function init(page, mode, load = false) {
  await page.evaluate(async ({mode, load}) => {
    const core = await import('./js/core/state.js');
    if (load) { if (!core.load() || !core.state.flags._qa703) throw new Error('Saved fixture was not restored'); }
    else { core.newGame(); core.state.flavorStock = {double_apple:50,mint:50}; core.state.flags._qa703 = true; }
    const session = await import('./js/craft/session.js');
    const steps = await import('./js/craft/steps.js'), pull = await import('./js/craft/pull.js');
    const steam = await import('./js/craft/steam.js');
    const cs = session.newSession(mode); cs.steamVariation={offset:0,transfer:1};
    await session.openBench(cs).ready;
    window.QA={core,session,steps,pull,steam,cs};
  }, {mode, load});
}
async function run(page, step) {
  await page.evaluate(step => { QA.run = step === 'mix' ? QA.steps.stepMix(QA.cs)
    : step === 'timer' ? QA.steps.stepSteamTime(QA.cs)
    : step === 'steam' ? QA.steam.runSteamDodge(QA.cs) : QA.pull.runPull(QA.cs); }, step);
  const ready = test(page, {mix:'mix-ok',timer:'timer-start',steam:'dodge-refresh',pull:'pull-stop'}[step]);
  // 練習の吸い出しは、操作の前に説明を一度読む（pack16・explainTutorialStep）。出たら閉じてから進む。
  if (step === 'pull') {
    const close = page.locator('.bench-guide[open] [data-test="bench-guide-close"]');
    await close.or(ready).first().waitFor();
    if (await close.isVisible()) await close.click();
  }
  await ready.waitFor();
}
async function overlap(page) {
  const result = await page.evaluate(() => {
    const stage=document.querySelector('.bench-worker-stage').getBoundingClientRect();
    const note=document.querySelector('.bench-audience').getBoundingClientRect();
    return {extends:stage.top<=note.top && stage.bottom>=note.bottom-1,
      front:document.elementFromPoint(note.x+note.width/2,note.y+note.height/2)?.closest('.bench-audience')!=null};
  });
  assert(result.extends && result.front, JSON.stringify(result));
  await assertFits(page,'.bench-audience, .audience-note');
}
async function fullRig(page) {
  await assertFits(page,'.worker-base, .worker-bowl');
  const result=await page.evaluate(async()=>{
    const stage=document.querySelector('.bench-worker-stage').getBoundingClientRect();
    const note=document.querySelector('.bench-audience').getBoundingClientRect();
    const parts=await Promise.all([...document.querySelectorAll('.worker-equipment > .art')].map(async n=>{
      const layers=[...n.querySelectorAll('.equipment-figure > img')];
      if(!layers.length){
        const image=new Image();image.src=n.style.backgroundImage.match(/^url\("([^"]+)"\)$/)?.[1];
        layers.push(image);
      }
      await Promise.all(layers.map(image=>image.decode()));
      const r=n.getBoundingClientRect();return {name:n.className,sources:layers.map(image=>image.src),
        decoded:layers.every(image=>image.naturalWidth>0 && image.naturalHeight>0),
        visible:getComputedStyle(n).visibility==='visible' && r.width>0 && r.height>0,
        contained:r.top>=stage.top-1 && r.bottom<=note.top+1,
        center:r.left+r.width/2,top:r.top,bottom:r.bottom,height:r.height};
    }));
    return {base:document.baseURI,equip:{bowl:QA.cs.equip.bowl,hms:QA.cs.equip.hms},parts};
  });
  assert.deepEqual(result.equip,{bowl:'silicone_bowl',hms:'lotos_hagal'});
  // ステム上の器とHMDは装備画面と同じ2枚で組み、台の中心からずらさない。
  assert.deepEqual(result.parts.map(({name,sources})=>({name,sources})),[
    {name:'art worker-base',sources:[new URL('img/ui/making/tournament_stand.webp',result.base).href]},
    {name:'art worker-bowl',sources:['silicone_bowl','lotos_hagal'].map(id=>new URL(`img/equipment-coordinated/${id}.webp`,result.base).href)},
  ]);
  for(const r of result.parts)assert(r.decoded && r.visible && r.contained,JSON.stringify(r));
  const [base,bowl]=result.parts;
  assert(Math.abs(bowl.center-base.center)<=1,'The bowl must be centered on the stand');
  assert(bowl.bottom>=base.top-1 && bowl.bottom<=base.top+base.height*.05,'The bowl must meet the stand without a gap');
}
await suite('craft-layout-703', async check => {
  // DS風（pc-ds・touch-ds）は廃止（横画面一本化）。
  for(const [name,options,portrait] of [
    ['pc',{}],['touch',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],
    // #2789: スマホの縦持ちは回転ガードで止める（#2794）。作業台を開いたまま縦（390×844）へ回すと、ガードが
    // 観客の札と操作を覆い、押しても一台は変わらない。横（844×390）へ戻すと同じ工程から続け、以下の配置を横で検査する。
    ['portrait-rotate',{viewport:{width:844,height:390},isMobile:true,hasTouch:true},{width:390,height:844}],
  ]) {
    await check(`layout-${name}`,async page=>{
      await init(page,'drill');await run(page,'mix');
      if(portrait)await rotateThroughGuard(page,{portrait,landscape:options.viewport,label:`${name}/mix`,
        targets:[page.locator('.bench-audience'),test(page,'mix-plus-double_apple'),test(page,'mix-ok'),page.locator('.bench-guide summary')],
        state:()=>page.evaluate(()=>({cs:JSON.stringify(QA.cs),step:document.querySelector('.bench')?.dataset.step??null,
          guide:document.querySelector('.bench-guide')?.open??null,inert:document.querySelector('.bench-panel')?.inert??null}))});
      await overlap(page);
      for(let i=0;i<9;i++)await test(page,'mix-plus-double_apple').click();
      for(let i=0;i<3;i++)await test(page,'mix-plus-mint').click();
      assert.equal(await page.locator('.mix-footer .mix-temperature-preview').count(),0);
      await assertFits(page,'.mix-temperature-preview, .mix-temperature-legend');
      const mixRect=await page.locator('.mix-temperature .thermo-housing').boundingBox();
      await page.screenshot({path:path.join(shots,`${name}-mix.png`)});
      const before=await page.evaluate(()=>JSON.stringify(QA.cs));
      await setGuide(page, true, options.hasTouch);
      assert(await page.locator('.bench-panel').evaluate(n=>n.inert));
      await setGuide(page, false, options.hasTouch);
      assert.equal(await page.locator('.bench-panel').evaluate(n=>n.inert), false);
      assert.equal(await page.evaluate(()=>JSON.stringify(QA.cs)),before);
      await page.evaluate(()=>{QA.cs.steam={temp:.54,score:100};});await run(page,'pull');
      const pullRect=await page.locator('.pull .thermo-housing').boundingBox();
      for(const key of ['x','y','width','height'])assert(Math.abs(mixRect[key]-pullRect[key])<1,`${key}: ${JSON.stringify({mixRect,pullRect})}`);
      await overlap(page);await fullRig(page);
      await page.screenshot({path:path.join(shots,`${name}-pull.png`)});
      await test(page,'pull-stop').waitFor({state:'visible'});
      await page.waitForFunction(()=>!document.querySelector('[data-test="pull-stop"]').disabled);
      // #2941: 吸い出しの針が動いている最中に縦へ回すと、ガードの間は針（時間で進む工程）が止まり、横へ戻すと動き出す。
      if(portrait)await rotateThroughGuard(page,{portrait,landscape:options.viewport,label:`${name}/pull`,
        targets:[test(page,'pull-stop')],ticking:{selector:'[data-test="pull-needle"]',attr:'data-pos'},
        state:()=>page.evaluate(()=>({step:document.querySelector('.bench')?.dataset.step??null,
          pulls:document.querySelector('[data-pulls]')?.dataset.pulls??null,draw:document.querySelector('.bench-worker')?.dataset.draw??null}))});
      if(options.hasTouch)await test(page,'pull-stop').tap();else await test(page,'pull-stop').click();
      await page.waitForFunction(()=>!!document.querySelector('.bench-worker').dataset.draw);
      await fullRig(page);
      assert.equal(await page.locator('.bench-worker').getAttribute('data-scene'),'inhale');
      await page.waitForFunction(()=>!document.querySelector('.bench-worker').dataset.draw);
      assert.equal(await page.locator('.bench-worker').getAttribute('data-scene'),'pull');
    },options);
  }
  for(const [name,options] of [['pc',{}],['touch',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}]]) {
    await check(`initial-and-resumed-lesson-${name}`,async page=>{
      await init(page,'tutorial');
      await page.evaluate(()=>QA.core.save());
      for (const phase of ['initial', 'loaded']) {
        if (phase === 'loaded') {
          await page.reload();
          await test(page, 'title-new').waitFor({timeout:30000});
          await page.locator('#boot').waitFor({state:'detached'});
          await init(page, 'tutorial', true);
        }
        for(const step of ['mix','timer','steam','pull']) {
          if(step!=='mix')await page.evaluate(()=>{QA.cs.mix={double_apple:9,mint:3};QA.cs.steamSeconds=300;QA.cs.steam={temp:.54,score:100};});
          await run(page,step);
          assert.equal(await page.locator('.mix-temperature-preview:visible').count(),step==='mix'?1:0,step);
          if (step==='mix') {
            assert.equal(await page.locator('.mix-temperature-preview .thermo:visible').count(),1);
            await assertParkedThermometer(page,{selected:false});
          } else {
            assert.equal(await page.locator('.thermo:visible').count(),1,step);
          }
          if(step==='timer') {
            assert.match(await page.locator('.bench-hint').textContent(),/温度計.*3〜10分/);
            await test(page,'timer-start').click(); await page.evaluate(()=>QA.run);
          }
          if(step==='steam') {
            await page.waitForFunction(() => document.querySelector('.bench-guide')?.open
              && document.querySelector('.bench-panel')?.inert);
            await setGuide(page, false, options.hasTouch);
            // Finish the real game before replacing its DOM with the next step.
            await test(page,'step-next').waitFor({timeout:30000});
            await test(page,'step-next').click(); await page.evaluate(()=>QA.run);
          }
          if(step==='pull') {
            await setGuide(page, true, options.hasTouch);
            assert.doesNotMatch(await page.locator('.bench-guide-tip').textContent(),/温度計|虹色/);
            await setGuide(page, false, options.hasTouch);
            assert.match(await page.locator('.audience-note').textContent(), /針を止めて温度を合わせ、2口での提供を目指す/);
          }
          await overlap(page);
        }
        await page.screenshot({path:path.join(shots,`${name}-lesson-${phase}-pull.png`)});
      }
    },options);
    await check(`timer-minimum-${name}`,async page=>{
      for(const mode of ['tutorial','drill','rehearsal','tournament']) {
        await init(page,mode);
        await page.evaluate(()=>{QA.cs.steamSeconds=1;});
        await run(page,'timer');
        assert(await test(page,'timer-start').isDisabled(),`${mode}: legacy one-second timer`);
        assert(await test(page,'steam-temperature').isVisible());
        await test(page,'timer-second-up').click();
        assert.equal(await test(page,'timer-start').isDisabled(),mode==='tutorial',mode);
        if(mode==='tutorial') {
          await test(page,'timer-minute-up').click();
          await test(page,'timer-minute-up').click();
          for(let i=0;i<4;i++)await test(page,'timer-second-up').click();
          assert.equal(await test(page,'timer-display').textContent(),'02:50');
          assert(await test(page,'timer-start').isDisabled());
          // A dispatched click must also honor the minimum in the handler.
          await test(page,'timer-start').dispatchEvent('click');
          assert.equal(await page.evaluate(()=>QA.cs.steamSeconds),1);
          await test(page,'timer-second-up').click();
          assert.equal(await test(page,'timer-display').textContent(),'03:00');
          assert(await test(page,'timer-start').isEnabled());
          await test(page,'timer-reset').click();
          assert.equal(await test(page,'timer-display').textContent(),'00:00');
          assert(await test(page,'timer-start').isDisabled());
          for(let i=0;i<10;i++)await test(page,'timer-minute-up').click();
          await test(page,'timer-minute-up').dispatchEvent('click');
          assert.equal(await test(page,'timer-display').textContent(),'10:00');
          assert(await test(page,'timer-minute-up').isDisabled());
        }
        await test(page,'timer-start').click(); await page.evaluate(()=>QA.run);
        assert.equal(await page.evaluate(()=>QA.cs.steamSeconds),mode==='tutorial'?600:10);
      }
    },options);
  }
  await check('missing-pull-scene-full-fallback',async page=>{
    await page.route('**/img/ui/making/hajime_craft_pull*.webp',r=>r.fulfill({status:200,contentType:'image/webp',body:'invalid test image'}));
    await init(page,'drill');await page.evaluate(()=>{QA.cs.mix={mint:12};QA.cs.steam={temp:.54};});await run(page,'pull');
    assert.equal(await page.locator('.bench-worker').getAttribute('data-scene'),'fallback');
    await fullRig(page);await overlap(page);
  });
});
