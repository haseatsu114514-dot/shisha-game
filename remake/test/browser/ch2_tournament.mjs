// DAY14朝の旧保存を入口とするfixture。自然なDAY13→14はch2_storyが別途検証する。
import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
const shots=process.env.SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const capture=async(page,name)=>{if(shots)await savePortrait(page, {path:`${shots}/${name}.png`});};
import { sourceStageSuite, assertFits } from './support.mjs';
import { onlyPart } from "./part.mjs";
import { assertCraftProgress } from './craft_progress_assertions.mjs';
import { confirmAppearanceSetup, prepareAppearanceCatalog } from './appearance_setup.mjs';
import { confirmWaterSetup } from './water_setup.mjs';
prepareAppearanceCatalog();
const t = name => `[data-test="ch2-tournament-${name}"]`;
const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(()=>structuredClone(window.__remake.state));
async function seed(page, { known = false, stage = '', auto = 'good', progress = null, strawberryTrial = null, lovers = ['minto'] } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async opts => {
    const core = await import('./js/core/state.js'); const s = core.newGame();
    Object.assign(s,{ chapter:2,day:28,slot:0,phase:'daily',money:23456,stamina:100,
      flavorStock:{double_apple:40,mint:12},lovers:opts.lovers,loverSince:{minto:10},lastDate:{minto:25},contacts:['sumi','minto'],
      keepsakes:['qa_memory'],relationshipMemories:['tsumugi_creature'] });
    // 予告1の自動再生は chapter_preview.mjs が専任で検証する。ここでは既読にして大会本体に集中する。
    s.flags = { _elapsed_calendar:true,_ch1_cleared:true,_ch2_day1:{startDay:15,stage:'complete'},_ch2_eve_done:true,_ch2_taste_distant:true,_ch2_preview_seen:true };
    if(opts.strawberryTrial) {
      s.schema=38;
      s.flags._ch2_strawberry_trial=opts.strawberryTrial;
    }
    s.stats={technique:42,sense:42,guts:42,charm:42,insight:42};
    s.inbox=[{id:'qa_old',originId:'qa_old',day:20,read:true,done:true,replyState:'none',log:[{text:'大切な約束'}],msg:{sender:'minto',type:'message',messages:['また会おうね']}}];
    s.tournament.lastRank=1; s.tournament.lastTotal=88;
    if(opts.known) for(const who of ['ageha','kumicho','kuraudo'])s.met[who]=true;
    for(const who of ['ageha','kumicho','kuraudo','pakki','samechan','dr_charcoal','sensu','hajime','sumi'])s.flags[`_intro_${who}`]=true;
    if(opts.stage) (await import('./js/chapters/ch2-tournament-state.js')).tournamentProgress(s).stage=opts.stage;
    if(opts.progress) Object.assign((await import('./js/chapters/ch2-tournament-state.js')).tournamentProgress(s),opts.progress);
    Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});core.saveConfig();core.save();
    if(opts.strawberryTrial && !core.load()) throw Error('旧保存の読込に失敗');
    const vn=await import('./js/vn/engine.js'); (await import('./js/chapters/ch1.js')).setupHooks();
    vn.vnTest.turbo=true; vn.vnTest.choose=()=>0;
    window.__texts=[];window.__trace=[];
    vn.hooks.onLine=(id,line)=>{if(window.__trace.at(-1)!==id)window.__trace.push(id);if(line.text)window.__texts.push(line.text);};
    (await import('./js/craft/session.js')).craftTest.auto=opts.auto;
    void (await import('./js/chapters/ch2.js')).resumeChapterTwo();
  }, {known,stage,auto,progress,strawberryTrial,lovers});
}
// 応援・祝福とスミさんの連絡を受信箱から読む（#4035 D3）。
async function phone(page,touch=false) {
  const press=sel=>touch?page.locator(sel).first().tap():page.locator(sel).first().click();
  for(;;){
    await page.locator(`${dt('phone-next')}, ${dt('reply-0')}, ${dt('phone-close')}`).first().waitFor();
    if(await page.locator(dt('phone-close')).count()){
      const sender=await page.evaluate(()=>{
        const s=window.__remake.state;
        const notice=s.inbox.find(i=>i.id===`ch2_tournament_sumi_${s.flags._ch2_tournament.stage==='morning'?'morning':'tokyo'}`);
        if(!notice)throw Error('Missing chapter 2 LIME group');
        const next=[...(notice.requiredMessageIds||[]),notice.id].map(id=>s.inbox.find(i=>i.id===id)).find(i=>!i.done);
        return next&&(next.account||next.msg.sender);
      });
      if(!sender){await press(dt('phone-close'));return;}
      await press(dt(`lime-chat-${sender}`));continue;
    }
    if(await page.locator(dt('reply-0')).count()){await press(dt('reply-0'));await page.locator(dt('phone-next')).waitFor();continue;}
    const last=(await page.locator(dt('phone-next')).first().innerText()).includes('閉じる');
    await press(dt('phone-next'));
    if(last)return;
    await page.locator(dt('phone-next')).first().waitFor({state:'detached'});
  }
}
async function playAttempt(page,touch=false,reloadCare=false) {
  const click=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
  if(reloadCare) await page.evaluate(async()=>{
    // 二度目の調整の前の掛け合いで自動操作を止め、そこで開き直す（一度目の調整と票が保存に残るか）。
    const vn=await import('./js/vn/engine.js'),{craftTest}=await import('./js/craft/session.js'),prev=vn.hooks.onLine;
    vn.hooks.onLine=(id,line)=>{prev?.(id,line);if(String(id).startsWith('tournament_craft_2_interlude2')){craftTest.auto=null;window.__care2Held=true;}};
  });
  await click(t('craft-start'));
  await page.waitForFunction(()=>window.__remake?.state?.flags?._ch2_tournament?.craft);
  // 最終評価だけの試合（FVO01）は、途中の票の板を出さずに最後まで作り、結果の板で一度だけ票を見せる。
  const finalOnly=await page.evaluate(()=>!!window.__remake.state.flags._ch2_tournament.finalOnly);
  if(finalOnly&&reloadCare){
    await page.waitForFunction(()=>window.__care2Held&&window.__remake?.state?.flags?._ch2_tournament?.step===10);
    const s=await get(page),p=s.flags._ch2_tournament;
    assert.equal(p.craft.careHistory.length,1);assert.equal(p.voted,3);
    assert(Object.values(p.votes).every(row=>Object.values(row).every(n=>n===0)),'No points before the final vote');
    assert.equal(await page.locator(t('votes')).count(),0,'No mid-round board');
    await page.reload();await page.locator(dt('title-continue')).waitFor();
    await page.evaluate(async()=>{window.__remake.vnTest.turbo=true;window.__remake.vnTest.choose=()=>0;
      (await import('./js/craft/session.js')).craftTest.auto='good';});
    await click(dt('title-continue'));
    await page.waitForFunction(()=>window.__remake?.state?.flags?._ch2_tournament?.craft);
    const loaded=await get(page);assert.deepEqual(loaded.flags._ch2_tournament.votes,p.votes);
    assert.deepEqual(loaded.flags._ch2_tournament.craft.careHistory,p.craft.careHistory);
  }
  for(let round=1;round<=3&&!finalOnly;round++) {
    await page.locator(t('votes')).waitFor();
    const s=await get(page);assert.equal(s.flags._ch2_tournament.voted,round);
    assert.deepEqual(await page.locator('[data-contestant]').evaluateAll(ns=>ns.map(n=>n.dataset.contestant).sort()),['ageha','hajime','kumicho','kuraudo']);
    for(const row of Object.values(s.flags._ch2_tournament.votes))assert(Object.values(row).reduce((a,b)=>a+b,0)<=10);
    await assertFits(page,'.ch2-contest .btn, .ch2-contest-rival, .ch2-contest-judges>div');
    // #909: 票が動いた理由。実際の「この回の票」と同じ点数・人を言う。
    const reason=await page.locator(t('vote-reason')).innerText();
    const last=s.flags._ch2_tournament.lastVotes,got=Object.values(last).reduce((a,v)=>a+(v.points.hajime||0),0);
    if(got)assert.match(reason,new RegExp(`今回 \\+${got}点`));else assert.match(reason, s.flags._ch2_tournament.comparisonBallot ? /本命票も比較票も入らなかった/ : /上位2人にも入らなかった/);
    assert.match(reason,/(アルミ穴あけ|炭の温度|蒸らしと吸い出し|一度目の調整)：[◎○△].*「.+」/);
    await assertFits(page,'.ch2-contest-reason p');
    if(reloadCare && round===3) {
      assert.equal(s.flags._ch2_tournament.craft.careHistory.length,1);
      const votes=structuredClone(s.flags._ch2_tournament.votes);
      await reload(page);await page.locator(t('votes')).waitFor();
      const loaded=await get(page);assert.deepEqual(loaded.flags._ch2_tournament.votes,votes);
      assert.deepEqual(loaded.flags._ch2_tournament.craft.careHistory,s.flags._ch2_tournament.craft.careHistory);
      await page.evaluate(async()=>{(await import('./js/craft/session.js')).craftTest.auto='good';});
    }
    await click(t('continue'));
  }
  await page.locator(t('result')).waitFor({timeout:finalOnly?90000:30000});
  if(finalOnly)assert.deepEqual(await page.evaluate(()=>window.__remake.state.flags._ch2_tournament.roundVotes.slice(0,3)),[null,null,null]);
  const remnants=await page.locator('#vn .vn-box, #vn .vn-controls').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).visibility));
  assert(remnants.length===2 && remnants.every(value=>value==='hidden'),'Finished dialogue remains visible over tournament result');
  await capture(page,touch?'touch-result':'pc-result');
  const s=await get(page),p=s.flags._ch2_tournament;
  assert.equal(p.craft.careHistory.length,2);assert.equal(p.result.careHistory.length,2);assert.equal(p.history.length,1);
  for(const row of Object.values(p.votes))assert.equal(Object.values(row).reduce((a,b)=>a+b,0),10);
  assert.equal(p.craft.chapter,2);
  assert.deepEqual(p.craft.tournamentStory.seen,['opening','packed','waiting','interlude_pull','serve','interlude1','interlude2','interlude3','tasting','preresult']);
  assert(Number.isFinite(p.craft.tournamentStory.servedAroma));
  assert(await page.locator('.ch2-contest-rival img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode()));return imgs.every(i=>i.naturalWidth>0);}));
  // 旧DAY14のセーブでも、投票を始めていなければ今の審査員で始まる（#4753）。
  const judges = ['dr_charcoal', 'samechan', 'sensu'];
  assert.deepEqual(Object.keys(p.votes).sort(), judges);
  assert.deepEqual(p.craft.audienceIds.slice().sort(), judges);
  // 同じ配分で計算された総合値がそのまま章2の記録に残る。
  assert.equal(p.result.total,p.craft.total);
  // 再設計FBの第2章配分を本編の採点関数と別に検算する。スキップした穴あけ・未採点の水入れは除外し、残りを正規化。
  const weights = { water: 0.20, holes: 0.30, heat: 0.25, shisha: 0.15, care1: 0.05, care2: 0.05 };
  if (p.craft.foilSkipped) {
    assert.equal(p.craft.parts.holes, undefined);
    delete weights.holes;
  }
  if (Number.isFinite(p.craft.waterResult?.score)) assert.equal(p.craft.parts.water, p.craft.waterResult.score);
  else delete weights.water;
  assert.deepEqual(Object.keys(p.craft.parts).sort(), Object.keys(weights).sort());
  const sumOfWeights = Object.values(weights).reduce((total, weight) => total + weight, 0);
  const weightedTotal = Object.entries(weights)
    .reduce((total, [part, weight]) => total + p.craft.parts[part] * (weight / sumOfWeights), 0);
  assert.equal(p.craft.gradeScore, Math.round(weightedTotal * 10) / 10, 'Modern Ch2 weights are applied before bonuses');
  const bonus = await page.evaluate(async () => {
    const { bonusOf } = await import("./js/craft/score.js");
    const { state } = await import("./js/core/state.js");
    return bonusOf(state.flags._ch2_tournament.craft).bonus;
  });
  const expected = Math.round(Math.max(0, Math.min(100, weightedTotal + bonus)) * 10) / 10;
  assert.equal(p.craft.total, expected, 'Saved total equals the independent Ch2 weighted score plus bonuses');
  return s;
}
async function reload(page,touch=false) {
  const press=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
  await page.reload();
  // タイトルが出るまで待つ（本体のモジュールは版の確認のあとに読むので、reload 直後は window.__remake がまだ無い）。
  await page.locator(dt('title-continue')).waitFor();
  await page.evaluate(()=>{window.__remake.vnTest.turbo=true;window.__remake.vnTest.choose=()=>0;});
  await press(dt('title-continue'));
}
// 第2章から入った新しい保存は、章頭の回想・章題の後に出発前の準備3日（VOL02）の地図が出る。
// 準備の3日は ch3_departure_prep スイートで遊ぶので、ここでは地図を確かめてから出発の朝の保存へ進め、東京DAY1まで読む。
// 準備期間の無い旧行程の保存は、そのまま東京DAY1の場面まで進む。
async function finishChapterThreePrologue(page) {
  await page.waitForFunction(()=>{
    const s=window.__remake?.state,prep=s?.flags?._ch3_prep;
    return !!document.querySelector('[data-test="ch3-intro-scene"][data-scene="ch3_opening"]')
      || !!(prep&&!prep.departed&&prep.step===4&&document.querySelector('.map:not(.done)'));
  },null,{timeout:60000});
  let reached=await get(page);
  if(reached.flags._ch3_prep&&!reached.flags._ch3_prep.departed){
    assert.equal(reached.flags._ch3_intro.titleSeen,true);
    assert.equal(reached.met.ayatori,undefined,'The anonymous prologue must not reveal Ayatori to Hajime');
    assert.equal(reached.phase,'daily');
    assert.match(await page.locator('.hud').innerText(),/出発まで/);
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js'),prep=core.state.flags._ch3_prep;
      core.state.day=prep.startDay+prep.days;core.state.slot=0;prep.step=5;
      core.state.flags._ch3_intro.routeVersion=2; // 東京の場面カード（旧行程）の案内を確かめる。東京の日常ループは ch3_tokyo_daily
      core.save();
    });
    await reload(page);
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_opening"]').waitFor({timeout:60000});
    reached=await get(page);
    assert.equal(reached.flags._ch3_prep.departed,true);
    assert.equal(reached.flags._ch3_intro.startDay,reached.day,'Tokyo DAY1 is the departure morning');
  } else {
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_opening"]').waitFor({timeout:60000});
    reached=await get(page);
    assert.equal(reached.flags._ch3_intro.prologueStep,4);
  }
  assert.equal(reached.flags._ch3_intro.titleSeen,true);
  assert.equal(reached.met.ayatori,undefined,'The anonymous prologue must not reveal Ayatori to Hajime');
}
// play() の入口で、実VNと同じ名乗り・カットインの副作用を作ってから制御を止める。
// onLine で throw すると非同期表示側の拒否となり、play() の失敗を再現できない。
async function installChapterThreeMeetingFault(page) {
  await page.route('**/js/vn/engine.js',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const marker='export function play(idOrDlg, opts = {}) {';
    assert(source.includes(marker),'VN play entry changed; update the interruption fixture');
    const injected=marker+`
  const fault=window.__ch3MeetingFault;
  const sceneId=typeof idOrDlg==='string'?idOrDlg:idOrDlg?.dialogue_id;
  if(fault?.scene===sceneId){
    window.__ch3MeetingFault=null;
    for(const who of fault.people){
      state.flags['_met_'+who]=true;
      markMet(who);
      markIntroSeen(who);
    }
    state.flags._ch3_unrelated_meeting_test=true;
    window.__ch3FaultTriggered=true;
    if(fault.mode==='throw')throw new Error('controlled VN interruption after meeting');
    if(fault.mode==='cancel')return Promise.resolve({id:sceneId,visited:[],cancelled:true});
    return new Promise(resolve=>{window.__ch3ResolveFault=()=>{
      resolve({id:sceneId,visited:[],cancelled:true});
      return new Promise(done=>setTimeout(done,0));
    };});
  }
`;
    await route.fulfill({response,body:source.replace(marker,injected)});
  });
  await page.reload();
  await page.locator(dt('title-new')).waitFor();
}
async function seedChapterThreeMeeting(page,sceneId,known=[]) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async({sceneId,known})=>{
    const core=await import('./js/core/state.js');
    const {CH3_INTRO_SCENES}=await import('./js/chapters/ch3-progress.js');
    const stage=CH3_INTRO_SCENES.findIndex(scene=>scene.id===sceneId);
    if(stage<0)throw new Error(`Unknown Chapter 3 scene: ${sceneId}`);
    const scene=CH3_INTRO_SCENES[stage],s=core.newGame();
    Object.assign(s,{chapter:3,day:28+scene.day,slot:scene.slot,phase:'daily'});
    s.flags={_elapsed_calendar:true,_ch3_intro:{startDay:29,stage,titleSeen:true,routeVersion:2}};
    for(const who of known){s.met[who]=true;s.flags['_met_'+who]=true;s.flags['_intro_'+who]=true;}
    Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});
    core.saveConfig();core.save();
    const vn=await import('./js/vn/engine.js');vn.vnTest.turbo=true;vn.vnTest.choose=()=>0;
    void (await import('./js/chapters/ch3.js')).resumeChapterThree();
  },{sceneId,known});
  await page.locator(`[data-test="ch3-intro-scene"][data-scene="${sceneId}"]`).waitFor();
}
await sourceStageSuite('ch2-tournament',async check=>{
  check = onlyPart(check);
  for (const result of [null, 'hot']) await check(`strawberry-stations-${result ?? 'old'}`, async page => {
    // 旧版で苺を試作済みでも同じ台詞で進み、再読込後は作業台の場面を繰り返さない。
    await seed(page, { known: true, stage: 'stations', strawberryTrial: result });
    await page.locator(t('craft-start')).waitFor();
    const before = await get(page);
    const trace = await page.evaluate(() => ({ lines: window.__texts.join('\n'), ids: window.__trace }));
    assert.equal(trace.ids.filter(id => id === 'ch2_tournament_stations').length, 1);
    assert.match(trace.lines, /舌は当てにならない/);
    assert.match(trace.lines, /同じ速さで作らなくていい/);
    assert.doesNotMatch(trace.lines, /青臭さ|炭は急がない|足りねえのは別だ/);
    assert.deepEqual([before.money, before.stamina, before.day, before.slot], [23456, 100, 28, 0]);
    assert.equal(before.flags._ch2_tournament.voted, 0);
    assert.equal(before.flags._ch2_strawberry_trial, undefined);
    await page.reload();
    // 読み込む前に記録の仕掛けを置く（つづきからで読み込んだ直後の場面も記録する）。
    await page.locator(dt('title-continue')).waitFor();
    await page.evaluate(async () => {
      const vn = await import('./js/vn/engine.js');
      vn.vnTest.turbo = true;
      window.__afterReloadScenes = [];
      vn.hooks.onLine = id => window.__afterReloadScenes.push(id);
    });
    await page.locator(dt('title-continue')).click();
    await page.locator(t('craft-start')).waitFor();
    assert(!await page.evaluate(() => window.__afterReloadScenes.includes('ch2_tournament_stations')));
    const after = await get(page);
    assert.deepEqual(after.flags._ch2_tournament.votes, before.flags._ch2_tournament.votes);
    assert.deepEqual([after.money, after.stamina], [before.money, before.stamina]);
    assert.equal(after.flags._ch2_strawberry_trial, undefined);
  }, { reducedMotion: 'reduce' });

  // #1922: 本番CONTINUEのMENUからのLOAD失敗で、旧画面の寿命を失わない。
  for (const outcome of ['retry', 'reload']) await check(`continue-load-failure-${outcome}`, async page => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 100));
    await seed(page, { stage: 'defeat', auto: null,
      progress: { attempts: 2, losses: 1, lastLossAttempt: 1, failure: 'cold' } });
    // 大会へ入る場面の幕（#2688 F1・enterScene）は時計で進むので、止めた時計を少しずつ進めて負けの画面を待つ
    const defeat = page.locator(t('defeat'));
    for (let ms = 0; !await defeat.isVisible(); ms += 50) {
      assert(ms < 30000, 'defeat screen did not appear');
      await page.clock.runFor(50);
    }
    await page.clock.runFor(1500);
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      window.loadQA = { core, owner: core.state, json: JSON.stringify(core.state),
        auto: localStorage.getItem(core.SAVE_KEY), root: document.querySelector('.gameover'),
        setItem: Storage.prototype.setItem };
      const selected = structuredClone(core.state);
      selected.money = 98765;
      selected.flags._ch2_tournament.stage = 'ready';
      localStorage.setItem(core.SAVE_SLOTS[1].key, JSON.stringify(selected));
      loadQA.manual = localStorage.getItem(core.SAVE_SLOTS[1].key);
      Storage.prototype.setItem = function(key, value) {
        if (this === localStorage && key === core.SAVE_KEY) throw new DOMException('QA quota', 'QuotaExceededError');
        return loadQA.setItem.call(this, key, value);
      };
    });
    const loadLegacy = () => page.evaluate(() => {
      const { core } = loadQA;
      return !!core.loadFromSlot(core.SAVE_SLOTS[1].key);
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.equal(await loadLegacy(), false);
      assert.deepEqual(await page.evaluate(() => ({
        owner: loadQA.core.state === loadQA.owner,
        state: JSON.stringify(loadQA.core.state) === loadQA.json,
        auto: localStorage.getItem(loadQA.core.SAVE_KEY) === loadQA.auto,
        manual: localStorage.getItem(loadQA.core.SAVE_SLOTS[1].key) === loadQA.manual,
        root: document.querySelector('.gameover') === loadQA.root,
      })), { owner: true, state: true, auto: true, manual: true, root: true });
    }
    // 移行で拒否されるデータも旧ownerと保存を維持し、通知しない。
    assert.equal(await page.evaluate(() => {
      const { core } = loadQA;
      localStorage.setItem("suien_remake_slot2", JSON.stringify({ day: 1, schema: core.SCHEMA + 1 }));
      return core.loadFromSlot("suien_remake_slot2");
    }), null);
    const count = Number(await page.locator('.go-count').textContent());
    await page.clock.runFor(2000);
    assert(Number(await page.locator('.go-count').textContent()) < count, '失敗後も元のカウントが進む');
    if (outcome === 'retry') {
      await page.locator(t('retry')).click();
      await page.locator(dt('retry-assist-no')).click();
      assert.equal(await page.locator(t('defeat')).getAttribute('data-phase'), 'reaction');
      await page.clock.runFor(10000);
      await page.locator(t('ready')).waitFor();
      assert.equal((await get(page)).flags._ch2_tournament.attempts, 2);
    } else {
      const manual = await page.evaluate(() => loadQA.manual);
      await page.evaluate(() => { Storage.prototype.setItem = loadQA.setItem; });
      await page.clock.resume();
      assert.equal(await loadLegacy(), true);
      await reload(page);
      await page.locator(t('ready')).waitFor();
      assert.equal((await get(page)).money, 98765);
      assert.equal(await page.evaluate(() => localStorage.getItem('suien_remake_slot1')), manual);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('suien_remake_save')).money), 98765);
    }
  });

  await check('complete-survives-missing-closed-shop-background', async page => {
    let failures = 0;
    await page.route('**/bg_ch2_ageha_closed_night.webp', route => {
      failures++;
      return route.fulfill({ status: 200, contentType: 'image/webp', body: 'invalid' });
    });
    await seed(page, { stage: 'complete' });
    await page.locator(t('complete')).waitFor();
    assert(failures > 0, 'The closing scene must have requested the broken asset');
    assert((await get(page)).flags._ch2_read_ch2_tournament_ageha_heart);
    const lines = await page.evaluate(() => window.__trace);
    assert.equal(lines.filter(id => id === 'ch2_tournament_ageha_heart').length, 1);
    await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      core.state.phase = 'cleared';
      core.state.flags._ch2_cleared = true;
      core.save();
    });
    await page.locator(t('chapter-three')).click();
    await page.waitForFunction(() => window.__remake.state.chapter === 3);
  }, { reducedMotion: 'reduce' });

  await check('chapter-three-prologue-resumes-anonymous-research',async page=>{
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js'),s=core.newGame();
      Object.assign(s,{chapter:3,day:29,slot:0,phase:'opening'});
      s.flags={_elapsed_calendar:true,_ch2_cleared:true,
        _ch3_intro:{startDay:29,stage:0,titleSeen:false,prologueStep:0,routeVersion:2}};
      Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});
      core.saveConfig();core.save();
      const vn=await import('./js/vn/engine.js');vn.vnTest.turbo=true;vn.vnTest.choose=()=>0;
      window.__texts=[];
      vn.hooks.onLine=(id,line)=>{
        if(line.text)window.__texts.push(line.text);
        if(id==='ch3_ayatori_research'&&line.text?.includes('机のパソコン'))vn.vnTest.turbo=false;
      };
      void (await import('./js/chapters/ch3.js')).resumeChapterThree();
    });
    const before=await get(page);
    await page.waitForFunction(()=>window.__remake.state.flags._ch3_intro?.prologueStep===1
      && document.querySelector('#vn.active .vn-text')?.textContent.includes('机のパソコン'));
    assert((await page.evaluate(()=>window.__texts)).some(line=>line.includes('友達だもん')));
    assert(await page.locator('#bg > .bg-img').last().evaluate(node=>node.style.backgroundImage.includes('bg_ch3_saku_video')));
    assert.equal((await get(page)).flags._ch3_intro.prologueStep,1);
    await page.reload();await page.locator(dt('title-continue')).waitFor();
    await page.evaluate(async()=>{
      const vn=await import('./js/vn/engine.js');vn.vnTest.turbo=true;vn.vnTest.choose=()=>0;
      window.__researchReplayLines=[];
      vn.hooks.onLine=(id,line)=>{
        if(line.text)window.__researchReplayLines.push({id,text:line.text});
        if(id==='ch3_ayatori_research'&&line.text?.includes('机のパソコン'))vn.vnTest.turbo=false;
      };
    });
    await page.locator(dt('title-continue')).click();
    await page.waitForFunction(()=>document.querySelector('#vn.active .vn-text')?.textContent.includes('机のパソコン'));
    assert.equal((await get(page)).flags._ch3_intro.prologueStep,1);
    assert.equal((await get(page)).met.ayatori,undefined);
    await page.evaluate(()=>{window.__remake.vnTest.turbo=true;});
    await page.keyboard.press('Enter');
    await finishChapterThreePrologue(page);
    const replay=await page.evaluate(()=>window.__researchReplayLines);
    assert(replay.every(line=>line.id!=='ch3_childhood_opening'),'Completed childhood memory must not replay');
    assert(replay.some(line=>line.text.includes('試したいことができた')),'The research must finish as story dialogue');
    const after=await get(page);
    for(const key of ['money','stamina','stats','flavorStock','lovers','relationshipMemories'])
      assert.deepEqual(after[key],before[key],`Prologue changed ${key}`);
  });
  // Chapter 3 guide uses existing story/save inputs; exercise normal user controls in both sizes.
  for(const touch of [false,true]) await check(`chapter-three-wayfinding-first-slice-${touch?'touch':'pc'}`,async page=>{
    const press=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
    const scene=id=>`[data-test="ch3-intro-scene"][data-scene="${id}"]`;
    const guide=dt('ch3-wayfinding'),next=dt('ch3-intro-continue'),menu=dt('ch3-intro-menu');
    const checkGuide=async()=>{
      // Scene visibility precedes the layout observer after LOAD/VN teardown.
      // Wait for the same containment contract that assertFits checks below.
      await page.waitForFunction(()=>{
        const stage=document.querySelector('#stage').getBoundingClientRect();
        return [...document.querySelectorAll('[data-test="ch3-intro-menu"], [data-test="ch3-intro-continue"]')].every(node=>{
          const r=node.getBoundingClientRect();
          return r.width>0&&r.height>0&&r.left>=stage.left-1&&r.top>=stage.top-1
            &&r.right<=stage.right+1&&r.bottom<=stage.bottom+1
            &&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
        });
      });
      await assertFits(page,`${guide}, ${guide} .ch3-wayfinding-stop, ${guide} small, ${guide} strong, ${guide} span, ${menu}, ${next}`);
      const separate=await page.locator(guide).evaluate(node=>{
        const r=node.getBoundingClientRect();
        return [...document.querySelectorAll('[data-test="ch3-intro-menu"], [data-test="ch3-intro-continue"]')].every(button=>{
          const b=button.getBoundingClientRect();
          return r.bottom<=b.top||b.bottom<=r.top||r.right<=b.left||b.right<=r.left;
        });
      });
      assert(separate,'The guide must not cover the original MENU or continue control');
    };
    await seed(page,{stage:'complete'});await page.locator(t('complete')).waitFor();
    await page.evaluate(async()=>{const c=await import('./js/core/state.js');c.state.phase='cleared';c.state.flags._ch2_cleared=true;c.save();});
    const before=await get(page);await press(t('chapter-three'));
    await finishChapterThreePrologue(page);
    await page.locator(scene('ch3_opening')).waitFor();await checkGuide();
    assert.match(await page.locator(guide).innerText(),/東京駅/);
    assert.doesNotMatch(await page.locator(guide).innerText(),/mukai|煙幕|鉄の煙/);
    if(touch)await press(next);
    else {
      // Reach the existing button through native keyboard focus, then activate it.
      for(let i=0;i<8;i++){
        if(await page.evaluate(()=>document.activeElement?.dataset.test==='ch3-intro-continue'))break;
        await page.keyboard.press('Tab');
      }
      assert.equal(await page.evaluate(()=>document.activeElement?.dataset.test),'ch3-intro-continue');
      await page.keyboard.press('Enter');
    }
    await page.locator(scene('ch3_registration')).waitFor();
    assert.match(await page.locator(scene('ch3_registration')).innerText(),/参加登録/);
    assert.equal((await get(page)).flags._ch3_opening_read,true);
    await reload(page,touch);
    await page.locator(scene('ch3_registration')).waitFor();
    assert.equal((await get(page)).flags._ch3_intro.stage,0,'登録前のロードで東京駅を再演しない');
    await press(next);
    await page.locator('[data-test="rule-sheet"]').waitFor();
    assert.equal((await get(page)).flags._ch3_registration_read,true);
    if(!touch){
      await reload(page);
      await page.locator(scene('ch3_registration')).waitFor();
      assert.match(await page.locator(next).innerText(),/競技規則を確認する/);
      await press(next);
      await page.locator('[data-test="rule-sheet"]').waitFor();
    }
    await press(dt('rule-sheet-close'));
    await page.locator(scene('ch3_mukai_arrival')).waitFor();await checkGuide();
    assert.match(await page.locator(guide).innerText(),/直前に読んだ場面[\s\S]*東京駅/);
    assert.match(await page.locator(guide).innerText(),/これから読む場面[\s\S]*mukai/);
    assert.equal((await get(page)).flags._ch3_intro.stage,1);
    await reload(page,touch);await page.locator(scene('ch3_mukai_arrival')).waitFor();await checkGuide();
    assert.equal((await get(page)).flags._ch3_intro.stage,1,'Real slot reload must resume the unread arrival');
    await press(next);await page.locator(scene('ch3_mukai_intro')).waitFor();await checkGuide();
    const after=await get(page);assert.equal(after.flags._ch3_intro.stage,2);
    assert.match(await page.locator(guide).innerText(),/新しい店の朝/);
    for(const key of ['money','stamina','stats','flavorStock','lovers','keepsakes'])
      assert.deepEqual(after[key],before[key],`Guide changed ${key}`);
    // #1740（e32120da）: ch3_mukai_arrival を読み終えると交流の記憶 mashiro_pace が残る（台詞側の remember）。案内は記憶を足さない。
    assert.deepEqual(after.relationshipMemories,[...before.relationshipMemories,'mashiro_pace'],'Guide changed relationshipMemories');
    await press(menu);await page.getByRole('button',{name:'閉じる',exact:true})[touch?'tap':'click']();
    await checkGuide();assert.equal((await get(page)).flags._ch3_intro.stage,2);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{});
  await check('abandoned-pull-keeps-the-vote-and-recovers-the-step',async page=>{
    await seed(page,{stage:'ready',auto:'good'});
    await page.locator(t('ready')).waitFor();
    await page.evaluate(async () => {
      const { hooks } = await import("./js/vn/engine.js");
      const { craftTest } = await import("./js/craft/session.js");
      hooks.onLine = id => { if (id === "tournament_craft_2_serve") craftTest.auto = null; };
    });
    await page.locator(t("craft-start")).click();
    await page.locator(".pull-play").waitFor();
    const before = await get(page);
    assert.equal(before.flags._ch2_tournament.step, 8);
    assert.equal(before.flags._ch2_tournament.voted, 1);
    assert.equal(await page.locator(t("votes")).count(), 0);
    await page.evaluate(async()=>{
      const {state}=await import('./js/core/state.js');
      state.stamina-=7;
      state.flavorStock.double_apple-=1;
      document.querySelector('.pull-play').remove();
    });
    await page.locator(t('error')).waitFor();
    const after=await get(page),p=after.flags._ch2_tournament;
    assert.equal(p.stage,'craft');
    assert.equal(p.step,8);
    assert.equal(p.voted,1);
    assert.equal(p.attempts,before.flags._ch2_tournament.attempts);
    assert.equal(after.day,before.day);
    assert.equal(after.slot,before.slot);
    assert.deepEqual(p.votes,before.flags._ch2_tournament.votes);
    assert(p.craft.tournamentStory.seen.includes("serve"));
    assert.deepEqual(p.craft, before.flags._ch2_tournament.craft);
    assert.equal(p.rollback,null);
    assert.equal(after.stamina,before.stamina);
    assert.deepEqual(after.flavorStock,before.flavorStock);
    assert.equal(p.result,null);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('suien_remake_save')));
    assert.equal(saved.flags._ch2_tournament.step,8);
    assert.equal(saved.flags._ch2_tournament.voted,1);
    await page.evaluate(async()=>{(await import('./js/craft/session.js')).craftTest.auto='good';});
    await page.locator(t('reload')).click();
    // 最終評価だけの試合（FVO01）は、吸い出しの後に途中の板を出さず、提供の回を票なしで進めて次の工程へ。
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('suien_remake_save'))?.flags?._ch2_tournament?.step===9);
    const retried=await get(page);
    assert.equal(retried.flags._ch2_tournament.step,9);
    assert.equal(retried.flags._ch2_tournament.voted,2);
    assert.equal(await page.locator(t('votes')).count(),0,'No mid-round board in a final-only match');
    assert.deepEqual(retried.flags._ch2_tournament.votes,before.flags._ch2_tournament.votes,'No points before the final vote');
    assert.equal(retried.flags._ch2_tournament.attempts,before.flags._ch2_tournament.attempts);
    assert.deepEqual(retried.flavorStock,before.flavorStock);
  },{reducedMotion:'reduce'});
  // 票が入る演出（TSH05）: 第2〜4章の持ち点の板。入れる前の値から始まり、板を押すと早送り。出そろうまで押す所は押せず、解説は伏せる。
  const contestPoints=page=>page.locator('.ch2-contest-rival').evaluateAll(rows=>Object.fromEntries(rows.map(row=>[row.dataset.contestant,parseInt(row.querySelector('strong').textContent,10)])));
  const seedVotes=(page,final)=>page.evaluate(async final=>{
    const core=await import('./js/core/state.js');
    const model=await import('./js/chapters/ch2-tournament-state.js');
    (await import('./js/vn/engine.js')).vnTest.turbo=false; // 早送りの検査設定を外し、演出を出す
    core.state.weatherSeed=0; // 当日の卓の調子を固定し、結果の票差を毎回同じにする。
    const p=model.startAttempt(core.state,{holes:{score:88},heat:{score:90},pack:'normal',mix:{afsahr_strawberry:8,mint:4},careHistory:[{score:90},{score:92}],
      total:90,parts:{holes:88,heat:90,shisha:86,care1:90,care2:92}});
    // 途中の板は、途中の票を持つ旧保存（FVO01より前に始めた試合）だけに出る。結果の板は最終評価だけの試合で見る。
    if(!final){delete p.finalOnly;p.comparisonBallot=true;}
    const sum=()=>Object.fromEntries(model.CONTESTANTS.map(id=>[id,(p.baseVotes?.[id]||0)+model.JUDGES.reduce((n,judge)=>n+p.votes[judge][id],0)]));
    for(let round=0;round<(final?3:1);round++)model.castVotes(p,round,90);
    const before=sum();
    model.castVotes(p,final?3:1,90);
    if(final){p.step=11;model.recordResult(core.state,90);p.stage='result';}else {p.step=9;p.stage='votes';}
    core.save();
    await (await import('./js/chapters/ch2-tournament.js')).runChapterTwoTournament();
    return {before,after:sum()};
  },final);
  for(const final of [false,true]) await check(`vote-ceremony-on-contest-board-${final?'result':'votes'}`,async page=>{
    await seed(page,{stage:'entry',auto:null});await page.locator(t('entry')).waitFor();
    const expected=await seedVotes(page,final);
    assert.notDeepEqual(expected.before,expected.after);
    const board=page.locator(t(final?'result':'votes')),next=page.locator(t('continue'));
    await board.waitFor();
    assert.equal(await board.getAttribute('data-ceremony'),'running');
    assert.deepEqual(await contestPoints(page),expected.before,'The board starts from the points before this round');
    assert.equal(await next.isDisabled(),true,'The action is locked while the votes are being cast');
    assert(await board.locator('.ch2-contest-reason.ts-wait').count()>0,'The explanation waits for the votes');
    if(final)assert.equal(await board.locator('.ch2-contest-description.ts-wait').count(),1,'The final rank is not told before the votes arrive');
    await page.locator('.judge-chip.ts-casting').first().waitFor();
    await page.waitForTimeout(700);
    await board.locator('.ch2-contest-header h1').click();
    await board.and(page.locator('[data-ceremony="done"]')).waitFor({timeout:1000});
    assert.deepEqual(await contestPoints(page),expected.after);
    assert.equal(await page.locator('.ts-token, .judge-chip.ts-casting, .ts-wait').count(),0,'No ceremony leftovers');
    if(final){
      const reason=board.locator(dt('tournament-result-reason'));
      const details=board.locator(t('vote-reason'));
      // 最終評価だけの試合（FVO01）: 票は最後の一回だけ。見せる票は接戦に詰めて配る（VBD04）。
      assert.match(await reason.textContent(),/^最後の投票で、2位に[1-3]点差をつけた。$/);
      assert(await reason.evaluate(node=>parseFloat(getComputedStyle(node).fontSize)>=24),'The result reason is displayed as a larger line');
      assert.equal(await details.evaluate(node=>node.open),false);
      assert.equal(await details.locator('p').first().isVisible(),false);
    }
    await next.and(page.locator(':enabled')).waitFor();
    assert.equal(await next.evaluate(button=>document.activeElement===button),true);
    // 押す所は、解説・振り返り・講評が重なっても枠の中に見えている（TSH06）。
    await page.waitForTimeout(450);
    assert(await next.evaluate(button=>{const r=button.getBoundingClientRect(),card=button.closest('.ch2-contest').getBoundingClientRect();
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return r.top>=card.top-1&&r.bottom<=card.bottom+1&&(hit===button||button.contains(hit));}),'The continue button must be visible inside the card');
    await assertFits(page,`${t('continue')}, .ch2-contest-rival`);
    await savePortrait(page, {path:`${process.env.ARTIFACT_DIR||'.codex/artifacts/remake-browser'}/ch2-vote-ceremony-${final?'result':'votes'}.png`});
  });

  // 結果発表（TSH10）: その場で結果が出た時だけ、板の前に10カウント、票が出そろった後に大見出し。開き直した時は流さない。
  await check('result-reveal-plays-once-countdown-board-and-splash',async page=>{
    await seed(page,{stage:'entry',auto:null});await page.locator(t('entry')).waitFor();
    const rank=await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      const model=await import('./js/chapters/ch2-tournament-state.js');
      (await import('./js/vn/engine.js')).vnTest.turbo=false;
      // 結果発表前の掛け合いは読み終えた扱い。負けの側（決着の間を挟まない）で流れだけを見る。
      const p=model.startAttempt(core.state,{holes:{score:40},heat:{score:40},pack:'normal',mix:{afsahr_strawberry:8,mint:4},careHistory:[{score:40},{score:40}],
        total:40,parts:{holes:40,heat:40,shisha:40,care1:40,care2:40},tournamentStory:{seen:['interlude3','tasting','preresult']}});
      for(let round=0;round<4;round++)model.castVotes(p,round,40);
      p.step=11;const result=model.recordResult(core.state,40);p.stage='tasting';core.save();
      void (await import('./js/chapters/ch2-tournament.js')).runChapterTwoTournament();
      return result.rank;
    });
    assert.notEqual(rank,1);
    await page.locator('[data-test="result-count"]').waitFor();
    assert.equal(await page.locator('.rc-card').count(),4);
    assert.equal(await page.locator('.rc-card').last().getAttribute('data-id'),'hajime','はじめは右端（光が最後に巡る位置）');
    const board=page.locator(t('result'));
    await board.waitFor({timeout:20000});
    await board.and(page.locator('[data-ceremony="done"]')).waitFor({timeout:15000});
    const splash=page.locator('[data-test="result-splash"]');
    await splash.waitFor();
    assert.equal(await splash.getAttribute('data-rank'),String(rank));
    assert.equal(await splash.locator('h2').textContent(),`${rank}位`);
    await splash.click();await splash.waitFor({state:'detached'});
    await page.locator(t('continue')).and(page.locator(':focus')).waitFor();
    // 開き直し（LOAD後の再表示と同じ）: 10カウントと大見出しは流さず、板だけ
    await page.evaluate(async()=>{void (await import('./js/chapters/ch2-tournament.js')).runChapterTwoTournament();});
    await board.waitFor();
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('[data-test="result-count"], [data-test="result-splash"]').count(),0,'Countdown and splash play only when the result is decided here');
  });

  await check('vote-reason-low-holes-uses-actual-step-label',async page=>{
    await seed(page,{stage:'entry',auto:null});await page.locator(t('entry')).waitFor();
    const before=await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      const model=await import('./js/chapters/ch2-tournament-state.js');
      const p=model.startAttempt(core.state,{holes:{score:20},heat:{score:90},pack:'normal',careHistory:[]});
      // 票の理由は途中の板だけ。途中の票を持つ旧保存（FVO01より前に始めた試合）で見る。
      delete p.finalOnly;p.comparisonBallot=true;
      model.castVotes(p,0,55);p.step=9;p.stage='votes';core.save();
      const snapshot=structuredClone(p),stamina=core.state.stamina;
      await (await import('./js/chapters/ch2-tournament.js')).runChapterTwoTournament();
      return {snapshot,stamina};
    });
    await page.locator(t('votes')).waitFor();
    const reason=await page.locator(t('vote-reason')).innerText();
    assert.match(reason,/アルミ穴あけ：△.*「.+」/);
    assert(!reason.includes('パッキング'));
    const after=await get(page);assert.deepEqual(after.flags._ch2_tournament,before.snapshot);
    assert.equal(after.stamina,before.stamina);
  });

  await check('pc-old-morning-win-complete-and-idempotent-load',async page=>{
    await seed(page);await page.locator(t('entry')).waitFor();const before=await get(page);
    await assertFits(page,'.ch2-contest .btn');await page.locator(t('start')).click();await phone(page);
    await page.locator(t('ready')).waitFor();
    const texts=await page.evaluate(()=>window.__texts.join('\n'));
    assert.match(texts,/名前を聞くのは初めて/);assert.match(texts,/「貴方ノ為ノ此ノ煙。」のクラウド/);
    assert.match(texts,/侠煙堂の神崎竜二でさ/);
    assert.match(texts,/今日は、いち職人として来た。文句なら、俺の煙に言いな/);
    assert.doesNotMatch(texts,/昔は組を張って|足は洗った/);
    const entryTrace=await page.evaluate(()=>window.__trace);
    const result=await playAttempt(page,false,true);assert.equal(result.flags._ch2_tournament.result.rank,1);
    // 最終票を確定した直後、講評の途中で離脱した保存を再現する。
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js'),p=core.state.flags._ch2_tournament;
      p.stage='tasting';p.craft.tournamentStory.seen=p.craft.tournamentStory.seen.filter(id=>id!=='tasting'&&id!=='preresult');core.save();
    });
    await reload(page);await page.locator(t('result')).waitFor();
    const resumed=await get(page);
    assert.equal(resumed.flags._ch2_tournament.history.length,1);
    assert.deepEqual(resumed.flags._ch2_tournament.votes,result.flags._ch2_tournament.votes);
    assert.equal(resumed.flags._ch2_tournament.result.total,result.flags._ch2_tournament.result.total);
    assert.deepEqual(resumed.flags._ch2_tournament.craft.tournamentStory.seen,['opening','packed','waiting','interlude_pull','serve','interlude1','interlude2','interlude3','tasting','preresult']);
    await page.locator(t('continue')).click();await phone(page);await page.locator(t('complete')).waitFor();
    let s=await get(page);assert(s.flags._ch2_tokyo_invitation);assert(s.flags._ch2_taste_distant);assert(!s.flags.ch2_taste_recovered);assert.equal(s.phase,'cleared');assert.equal(s.day,28);assert.equal(s.slot,1);
    assert.match(await page.locator(t('prize')).textContent(), /優勝賞金 100,000円/);
    // 初期所持金23,456円 + 第2章優勝賞金100,000円。
    for(const key of ['tournament','lovers','loverSince','lastDate','contacts','keepsakes','relationshipMemories','money','stats'])assert.deepEqual(s[key],key==='money'?before.money+100000:before[key],key);
    assert.deepEqual(s.inbox[0],before.inbox[0]);assert.equal(s.inbox.filter(i=>i.id.startsWith('ch2_tournament_sumi_')).length,2);
    assert.equal(await page.getByRole('button',{name:'第三章・東京へ'}).count(),1);
    assert.deepEqual(entryTrace,['ch2_tournament_lobby','ch2_tournament_entrance','ch2_tournament_stations','ch2_tournament_rules']);
    const afterText=await page.evaluate(async()=>(await import('./js/vn/engine.js')).backlog().map(l=>l.text).join('\n'));
    // #929: あげはは消えない。悔しさと祝福を両立し、店での次の一台を約束する
    assert.doesNotMatch(afterText,/理由は、聞かないで|扉の向こうへ消えた/);assert.match(afterText,/おめでと、ハジメっち/);assert.match(afterText,/次は、うちの店ね/);
    assert.match(afterText,/スジの通った一台/);
    // 味が遠いことの伏線（#5001 で2行を「煙は出ても、味も、苺の香りも少し遠い。」の1行に畳んだ）
    assert.match(afterText,/味も、苺の香りも少し遠い/);
    // #1653: 優勝時だけ、結果カードの前に決着の間を置く
    assert.match(afterText,/県代表の座は──/);assert(afterText.indexOf('県代表の座は──')<afterText.indexOf('スジの通った一台'));
    // #929: 章の最後に、はじめのいない店であげはの心の声。読了を記録し、再読込で繰り返さない
    assert.match(afterText,/こんなの、ずるいよ/);assert(s.flags._ch2_read_ch2_tournament_ageha_heart);
    assert(afterText.indexOf('こんなの、ずるいよ')>afterText.indexOf('味も、苺の香りも少し遠い'));
    assert.match(afterText,/おめでとうの文字が届いていた/);
    // #1653 ⑦: 祝福は実際のLIMEで届き、ありがとうは選んだ返信として履歴に残る。第1章の応援文は第2章で届かない
    const congrats=s.inbox.find(i=>i.id==='ch2_congrats_minto');
    assert(congrats?.read&&congrats.done);assert.deepEqual(congrats.log.filter(l=>l.me).map(l=>l.text),['……ありがとうございます']);
    assert(!s.inbox.some(i=>i.id==='encourage_minto'),'chapter-one cheer must not arrive in chapter two');
    assert(s.inbox.findIndex(i=>i.id==='ch2_congrats_minto')<s.inbox.findIndex(i=>i.id==='ch2_tournament_sumi_tokyo'));
    // #1653: 完了カードも閉店後のMELTY PUFFのまま（昼の大会ステージへ戻さない）
    assert.match(await page.locator('#bg > .bg-img').last().evaluate(node=>node.style.backgroundImage),/bg_ch2_ageha_closed_night/,'complete card must keep the closed MELTY PUFF background');
    await reload(page);await page.locator(t('complete')).waitFor();s=await get(page);
    assert.equal(s.flags._ch2_tournament.history.length,1);assert.equal(s.inbox.filter(i=>i.id.startsWith('ch2_tournament_sumi_')).length,2);
    // #4214 U-11: LOGは同一セーブの再読込で保持されるため、再読込後のLOGに結末の台詞が残るのは正しい。
    // 繰り返し再生されていないことは、出現回数が再読込前から増えていないことで確かめる。
    const reloadedText=await page.evaluate(async()=>(await import('./js/vn/engine.js')).backlog().map(l=>l.text).join('\n'));
    assert.equal((reloadedText.match(/ずるいよ/g)||[]).length,(afterText.match(/ずるいよ/g)||[]).length,'complete reload must not replay the ending');
    await assertFits(page,'.ch2-contest .btn');
    await capture(page,'pc-complete');
  });
  await check('touch-known-loss-retry-and-preserved-consumption',async page=>{
    await seed(page,{known:true,auto:'bad'});await page.locator(t('start')).tap();await phone(page,true);await page.locator(t('ready')).waitFor();
    const text=await page.evaluate(()=>window.__texts.join('\n'));assert.match(text,/神崎さんだ/);assert.match(text,/また会ったな/);assert(!text.includes('名前を聞くのは初めて'));
    assert.match(text,/侠煙堂の神崎竜二でさ/);
    assert.match(text,/今日は、いち職人として来た。文句なら、俺の煙に言いな/);
    assert.doesNotMatch(text,/昔は組を張って|足は洗った/);
    const before=await get(page);const loss=await playAttempt(page,true);assert(loss.flags._ch2_tournament.result.rank>1);
    await page.locator(t('continue')).tap();await page.locator(t('defeat')).waitFor();
    await page.locator(t('retry')).tap();await page.locator(dt('retry-assist-no')).tap();
    await page.evaluate(async()=>{(await import('./js/craft/session.js')).craftTest.auto='good';});
    await page.locator(t('craft-start')).tap();
    // 最終評価だけの試合（FVO01）は途中の板が無い。最初の回を吸い終えた瞬間の状態を、そのまま写して確かめる。
    const retried=await (await page.waitForFunction(()=>{const s=window.__remake?.state,p=s?.flags?._ch2_tournament;
      return p?.attempts===2&&p.voted>=1&&!p.result&&structuredClone(s);},null,{timeout:90000})).jsonValue();
    assert.equal(retried.flags._ch2_tournament.history.length,1);
    assert(Object.values(retried.flags._ch2_tournament.votes).every(row=>Object.values(row).every(n=>n===0)),'No points before the final vote');
    assert.equal(retried.flavorStock.double_apple,before.flavorStock.double_apple-11);
    assert.equal(retried.money,before.money);assert.deepEqual(retried.tournament,before.tournament);
    // 結果まで作り切ると、記録は負けた一台と再挑戦の一台の2つ。葉は再挑戦の一台分のまま、所持金は優勝賞金の分だけ動く。
    await page.locator(t('result')).waitFor({timeout:90000});const finished=await get(page),p=finished.flags._ch2_tournament;
    assert.equal(p.history.length,2);assert.equal(p.history[0].rank,loss.flags._ch2_tournament.result.rank);
    assert.equal(finished.flavorStock.double_apple,before.flavorStock.double_apple-11);
    assert.equal(finished.money,before.money+(p.prizeReceived||0));
    await assertFits(page,'.ch2-contest .btn, .ch2-contest-rival');
  },{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  for(const touch of [true]) await check(`${touch?'touch-':''}native-mix-manual-save-load-and-single-stock-cost`,async page=>{
    const press=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
    await seed(page,{stage:'ready',auto:null});await press(t('craft-start'));
    await confirmAppearanceSetup(page, { touch });
    await confirmWaterSetup(page, { touch });
    await page.locator(dt('mix-plus-afsahr_strawberry')).waitFor();
    assert.match(await page.locator('.bench-mode').textContent(),/HAZE: OPEN CLOUD/);
    assert.match(await page.locator(dt('mix-taste')).textContent(),/つかめない/);
    // #929: 課題の支給葉は試煙会で吸ったアフサールの新作。AHストロベリーの行は持ち込みが無ければ出さない
    assert.match(await page.locator('.flavor-row[data-flavor="afsahr_strawberry"]').textContent(),/アフサール ストロベリー[\s\S]*課題（支給）/);
    assert.equal(await page.locator('.flavor-row[data-flavor="strawberry"]').count(),0);
    assert.equal(await page.locator('.reg-line').getAttribute('data-flavor'), 'ストロベリー');
    assert.match(await page.locator('.worker-scene-tag').textContent(),/HAZE: OPEN CLOUD/);
    assert.deepEqual(await page.locator('.bench-phase-copy b').allTextContents(),['パッキング','炭焼き','蒸らし','吸い出し','提供','調整']);
    // 新しい配置（既定）では「外観を選ぶ」は機材を選ぶ工程だけ出るので、見えている部品で確かめる。
    await assertFits(page,'.bench-top > :visible');
    await assertCraftProgress(page);
    await capture(page,touch?'touch-mix-header':'pc-mix-header');
    for(let n=0;n<4;n++)await press(dt('mix-plus-afsahr_strawberry'));
    for(let n=0;n<10;n++)await press(dt('mix-plus-double_apple'));
    assert(await page.locator(dt('mix-ok')).isDisabled(), '14gでは県大会の規定量に届かない');
    await press(dt('mix-plus-double_apple'));
    assert(await page.locator(dt('mix-ok')).isEnabled(), '課題4gと持ち込み11gで規定量に達する');
    const before=await get(page);
    await page.clock.resume();
    await reload(page,touch);await page.locator(dt('mix-plus-afsahr_strawberry')).waitFor();
    let s=await get(page);assert.deepEqual(s.flavorStock,before.flavorStock);assert.equal(s.flags._ch2_tournament.step,1);
    for(let n=0;n<4;n++)await press(dt('mix-plus-afsahr_strawberry'));
    for(let n=0;n<10;n++)await press(dt('mix-plus-double_apple'));
    assert(await page.locator(dt('mix-ok')).isDisabled(), '14gでは県大会の規定量に届かない');
    await press(dt('mix-plus-double_apple'));
    assert(await page.locator(dt('mix-ok')).isEnabled(), '課題4gと持ち込み11gで規定量に達する');
    await assertFits(page,dt('mix-ok'));await page.evaluate(async()=>{(await import('./js/craft/session.js')).craftTest.auto='good';});
    // 最終評価だけの試合（FVO01）は途中の板が無いので、結果の板で票と葉の消費を確かめる。
    await press(dt('mix-ok'));await page.locator(t('result')).waitFor({timeout:90000});
    s=await get(page);assert.equal(s.flavorStock.double_apple,before.flavorStock.double_apple-11);
    const snapshot=structuredClone(s.flags._ch2_tournament.votes);
    await reload(page,touch);await page.locator(t('result')).waitFor();s=await get(page);assert.deepEqual(s.flags._ch2_tournament.votes,snapshot);
    assert.equal(s.flavorStock.double_apple,before.flavorStock.double_apple-11);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{});
  for (const touch of [true]) await check(`continue-menu-${touch?'touch':'pc'}`,async page=>{
    const press=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
    await seed(page,{stage:'defeat',auto:null,progress:{attempts:2,failure:'cold'}});
    await page.locator(t('defeat')).waitFor();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+100));
    const before=await get(page);
    await press(t('menu'));
    const count=await page.locator('.go-count').textContent();
    await page.clock.runFor(30000);
    assert.equal(await page.locator('.go-count').textContent(),count);
    assert.equal(await page.locator(t('defeat')).getAttribute('data-paused'),'true');
    await page.clock.resume();
    await reload(page,touch);
    await page.locator(t('defeat')).waitFor();
    const restored=await get(page);
    assert.equal(restored.flags._ch2_tournament.attempts,before.flags._ch2_tournament.attempts);
    assert.equal(restored.flags._ch2_tournament.losses,before.flags._ch2_tournament.losses);
    assert.deepEqual(restored.flags._ch2_tournament.votes,before.flags._ch2_tournament.votes);
    assert.deepEqual(restored.flavorStock,before.flavorStock);
    assert.equal(restored.stamina,before.stamina);
    await press(t('retry')); await press(dt('retry-assist-no')); await page.locator(t('ready')).waitFor();
    assert.equal((await get(page)).flags._ch2_tournament.attempts,2);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{});
  for (const step of ['pull','care']) for (const touch of [true]) await check(`burn-failure-waits-on-result-${step}-${touch?'touch':'pc'}`,async page=>{
    // 実際に吸い出し・調整で焦がして、CONTINUEの背景だけを保留する。結果承認後も作業台の操作欄へ戻らない。
    let releaseArt;
    const artGate = new Promise(resolve => { releaseArt = resolve; });
    await page.route(/\/ui\/continue\/backdrop_stage\.(?:png|webp)$/, async route => {
      await artGate;
      await route.continue();
    });
    try {
      await seed(page,{stage:'craft',auto:'burn',lovers:[],progress:{attempts:1,step:step==='pull'?8:9,craft:{
        mode:'tournament',chapter:2,eventTitle:'HAZE: OPEN CLOUD',equip:{bowl:'egyptian',charcoal:'cube_charcoal'},
        mix:{afsahr_strawberry:8},steam:{temp:.84,score:73,hits:1},tournamentStory:{seen:['interlude_pull','serve','interlude1']},
        ...(step==='care'?{pull:{temp:.87,score:65,pulls:2},pullDone:true}:{}),
      }}});
      await page.waitForFunction(()=>window.__remake.state.flags._ch2_tournament?.stage==='defeat');
      assert.equal((await get(page)).flags._ch2_tournament.failure,'burnt','温度で本当に敗北している');
      // 結果カードが以前は300msで取り除かれた。まだ次の画面が準備できていないフレームを確かめる。
      await page.waitForTimeout(480);
      assert.equal(await page.locator(t('defeat')).count(),0,'保留中の素材を待つ');
      await capture(page,`loss-held-${step}-${touch?'touch':'pc'}`);
      assert(await page.locator('.bench .result-card.show').isVisible(),'準備中は焦げた結果を表示し続ける');
      assert(await page.locator('.bench .result-card').evaluate(card=>card.inert),'結果カードは再操作できない');
      assert(await page.locator('.bench .result-card [data-test="step-next"]').isDisabled(),'結果の再確定はできない');
      assert.equal(await page.locator('[data-test="pull-stop"]:visible, [data-test="pull-serve"]:visible').count(),0,
        '前の吸い出し操作を再表示しない');
    } finally { releaseArt(); }
    await page.locator(t('defeat')).waitFor();
    assert.equal(await page.locator('.bench,.result-card').count(),0);
    const retry=page.locator(t('retry'));
    const normal=page.locator(dt('retry-assist-no'));
    if(touch) { await retry.tap(); await normal.tap(); }
    else { await retry.click(); await normal.click(); }
    await page.locator(t('ready')).waitFor();
    assert.equal((await get(page)).flags._ch2_tournament.losses,1);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{});
  await check('burn-failure-reload-and-retry',async page=>{
    await seed(page,{stage:'ready',auto:'burn'});await page.locator(t('craft-start')).click();
    // 初期温度で焦げる工程が変わる。最大でも同じ一台の2回の調整まで進め、失敗は必須とする。
    for(let round=0;round<4;round++) {
      await page.locator(`${t('votes')}, ${t('defeat')}, ${t('result')}`).first().waitFor();
      if(await page.locator(t('defeat')).count())break;
      assert.equal(await page.locator(t('result')).count(),0,'Overheating must fail before a complete result');
      await page.locator(t('continue')).click();
    }
    await page.locator(t('defeat')).waitFor();
    let s=await get(page);assert(s.flags._ch2_tournament.failure);assert.equal(s.flags._ch2_tournament.history.length,0);
    await reload(page);await page.locator(t('defeat')).waitFor();await page.locator(t('retry')).click();
    await page.locator(dt('retry-assist-no')).click();await page.locator(t('ready')).waitFor();
  });
  // WIN14: 1敗目からは、再挑戦を押した同じCONTINUE画面で難易度を選ぶ。名前だけ・カウントは止まる・別の窓は出ない。
  for (const touch of [true]) await check(`continue-difficulty-in-screen-${touch?'touch':'pc'}`,async page=>{
    const press=sel=>touch?page.locator(sel).tap():page.locator(sel).click();
    const attempts=touch?1:3;
    await seed(page,{stage:'defeat',auto:null,progress:{attempts,losses:attempts-1,lastLossAttempt:attempts-1,failure:'leaf'}});
    await page.locator(t('defeat')).waitFor();
    const before=await get(page);
    await press(t('retry'));
    await page.locator(dt('retry-difficulty')).waitFor();
    assert.equal(await page.locator(t('defeat')).getAttribute('data-phase'),'difficulty');
    assert.equal(await page.locator('#modal.show').count(),0,'難易度は別の窓ではなく、CONTINUE画面の中で選ぶ');
    assert.deepEqual(await page.locator(`${dt('retry-difficulty')} button`).allInnerTexts(),['イージー','ノーマル']);
    assert.equal(await page.locator(`${dt('retry-difficulty')} p`).innerText(),'難易度を下げる？');
    const count=await page.locator('.go-count').textContent();
    await page.waitForTimeout(1600);
    assert.equal(await page.locator('.go-count').textContent(),count,'選んでいる間はカウントが止まる');
    const during=await get(page);
    assert.equal(during.flags._ch2_tournament.attempts,attempts);
    assert.equal(during.flags._ch2_tournament.losses,attempts);
    assert.equal(during.flags._ch2_tournament.retryAssist,false);
    assert.equal(during.stamina,before.stamina);assert.deepEqual(during.flavorStock,before.flavorStock);
    await press(dt('retry-assist-no'));await page.locator(t('ready')).waitFor();
    const after=await get(page);
    assert.equal(after.flags._ch2_tournament.retryAssist,false);assert.equal(after.flags._ch2_tournament.retryAssistLevel,0);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{});
  // #590: 3敗目の再挑戦で第1章と同じ救済。選んだ挑戦だけ現在の最大体力へ、断れば大会開始時の体力。
  // レベル制では旧5能力の根性を体調基準へ重ねないため（基準100）、不調(red: <=25%)の開始体力は25で再現する。
  for(const assist of [true,false]) await check(`third-loss-retry-assist-${assist?'yes':'no'}`,async page=>{
    const entry={flavorStock:{double_apple:40,mint:12},stamina:25,equip:null,recipes:{},stats:{technique:42,sense:42,guts:42,charm:42,insight:42}};
    await seed(page,{stage:'defeat',auto:null,progress:{attempts:3,losses:2,lastLossAttempt:2,failure:'burnt',entry}});
    await page.evaluate(async e=>{const c=await import('./js/core/state.js');e.equip=structuredClone(c.state.equip);c.state.flags._ch2_tournament.entry=e;c.save();},entry);
    await page.locator(t('defeat')).waitFor();await page.locator(t('retry')).click();
    await page.locator(dt(assist?'retry-assist-yes':'retry-assist-no')).click();
    await page.locator(t('ready')).waitFor();
    let s=await get(page);assert.equal(s.flags._ch2_tournament.losses,3);assert.equal(s.flags._ch2_tournament.retryAssist,assist);
    await page.locator(t('craft-start')).click();
    await confirmAppearanceSetup(page,{touch:false});
    await page.waitForFunction(()=>window.__remake?.state?.flags?._ch2_tournament?.attempts===4);
    s=await get(page);
    const max=await page.evaluate(async()=>(await import('./js/core/stats.js')).maxStamina());
    assert.equal(s.stamina,assist?max:25,'assist recovers to the current maximum; declining keeps the entry stamina');
    assert.equal(s.flags._ch2_tournament.entry.stamina,25,'the entry snapshot is not rewritten');
    assert.equal(s.flags._ch2_tournament.craft.retryAssist,assist);
    assert.equal(s.flags._ch2_tournament.craft.condition.health,assist?'green':'red',
      'The craft condition must reflect the recovered starting stamina');
  });
  await check('missing-dialogue-preflight-retry-keeps-save',async page=>{
    let bad=true;await page.route('**/ch2_tournament.json',async route=>{
      if(!bad)return route.continue();const response=await route.fetch();const body=await response.json();body.dialogues=body.dialogues.filter(d=>d.dialogue_id!=='ch2_tournament_tasteless');await route.fulfill({response,json:body});
    });
    await seed(page);await page.locator(t('error')).waitFor();let s=await get(page);
    assert.equal(s.day,28);assert.equal(s.stamina,100);assert.equal(s.flavorStock.double_apple,40);assert(!s.flags._ch2_tournament);
    bad=false;await page.locator(t('reload')).click();await page.locator(t('entry')).waitFor();s=await get(page);assert.equal(s.flavorStock.double_apple,40);
  });
  await check('chapter-three-ayatori-entry-resume-and-day-spacing',async page=>{
    page.setDefaultTimeout(30000);
    await seed(page,{stage:'complete'});
    await page.locator(t('complete')).waitFor();
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      core.state.phase='cleared';core.state.flags._ch2_cleared=true;core.save();
    });
    const before=await get(page);
    await page.locator(t('chapter-three')).click();
    await finishChapterThreePrologue(page);
    const scene=id=>`[data-test="ch3-intro-scene"][data-scene="${id}"]`;
    const continueButton=dt('ch3-intro-continue');
    await page.locator(scene('ch3_opening')).waitFor();
    let s=await get(page);
    assert.equal(s.chapter,3);assert.equal(s.day,32);assert.equal(s.flags._ch3_intro.stage,0); // 準備3日の後の東京DAY1
    for(const key of ['money','stamina','stats','flavorStock','lovers','loverSince','keepsakes','relationshipMemories','tournament'])
      assert.deepEqual(s[key],before[key],`Chapter 3 entry changed ${key}`);
    await page.locator(continueButton).click();
    await page.locator(scene('ch3_registration')).waitFor();
    await page.locator(continueButton).click();
    await page.locator('[data-test="rule-sheet"]').waitFor();
    await page.locator(dt('rule-sheet-close')).click();
    await page.locator(scene('ch3_mukai_arrival')).waitFor();
    assert.equal((await get(page)).flags._ch3_intro.stage,1);
    // 1場面を確定後にロード。冒頭が再生されず、次の場面から続く。
    await page.reload();
    assert.match(await page.locator(dt('title-continue')).innerText(), /第3章\s*DAY 1(?!\d)/);
    await page.evaluate(async()=>{
      const vn=await import('./js/vn/engine.js');vn.vnTest.turbo=true;vn.vnTest.choose=()=>0;
      // 洞吹への一台（DAY9・必須の店仕事、#3158）の調整は、既存の制作の自動操作で一度だけ行う。
      (await import('./js/craft/session.js')).craftTest.auto='good';
      window.__chapterThreeTrace=[];
      window.__pausedChapterThree={};
      vn.hooks.onLine=(id,line)=>{
        if(window.__chapterThreeTrace.at(-1)!==id)window.__chapterThreeTrace.push(id);
        const key=id==='ch3_double_apple_incident'?'mukai'
          :id==='ch3_ayatori_first'&&line.speaker==='ayatori'?'ayatori'
          :id==='ch3_steve_low_heat'&&line.speaker==='steve'?'steve'
          :id==='ch3_volk_first'&&line.speaker==='volk'&&line.text?.includes('壁の計器')?'volk':null;
        if(key&&!window.__pausedChapterThree[key]){window.__pausedChapterThree[key]=true;vn.vnTest.turbo=false;}
      };
    });
    await page.locator(dt('title-continue')).click();
    await page.locator(scene('ch3_mukai_arrival')).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.__chapterThreeTrace),[]);
    const ordered=await page.evaluate(async()=>
      (await import('./js/chapters/ch3-progress.js')).CH3_INTRO_SCENES.map(({id,day,slot})=>({id,day,slot})));
    for(const {id,day,slot} of ordered.slice(1)) {
      // 東京の空き時間（#1655）は休んで次の場面へ。休養は体力だけを戻す。
      await page.locator(`${scene(id)}, ${dt('ch3-intro-free')}`).first().waitFor();
      while(await page.locator(dt('ch3-intro-free')).count()){
        const card=await page.locator(dt('ch3-intro-free')).elementHandle();
        await page.locator(dt('ch3-intro-visit-rest')).click();
        await card.waitForElementState('hidden');
        await page.locator(`${scene(id)}, ${dt('ch3-intro-free')}`).first().waitFor();
      }
      await page.locator(scene(id)).waitFor();
      s=await get(page);
      assert.equal(s.day,31+day,`Wrong elapsed day before ${id}`);
      assert.equal(s.slot,slot,`Wrong time slot before ${id}`);
      await page.locator(continueButton).click();
      // 洞吹への一台は、注文→一度だけの調整→反応まで読み終えてから次の場面へ進む（#3158）。
      if(id==='ch3_ayatori_mukai_visit'){
        await page.waitForFunction(()=>window.__remake.state.flags._ch3_intro.work?.service?.feedbackRead,null,{timeout:60000});
        assert.equal((await get(page)).flags._ch3_intro.work.service.careDone,true);
      }
      if(id==='ch3_double_apple_incident'){
        await page.waitForFunction(()=>window.__pausedChapterThree.mukai&&document.querySelector('#vn.active .vn-text')?.textContent.includes('mukai'));
        assert(await page.locator('#bg > .bg-img').last().evaluate(node=>node.style.backgroundImage.includes('bg_mukai_shop')),
          'Tokyo mukai must not show the old tonari interior');
        await page.evaluate(()=>{window.__remake.vnTest.turbo=true;});
        await page.keyboard.press('Enter');
      }
      if(id==='ch3_ayatori_first'){
        const portrait=page.locator('.vn-portraits img[data-speaker="ayatori"].active');
        await portrait.waitFor();
        await page.waitForFunction(()=>document.querySelector('#vn.active .vn-text')?.textContent.includes('いらっしゃい'));
        assert(await portrait.evaluate(async node=>{await node.decode();return node.naturalWidth>0;}),
          'Ayatori portrait must decode in his first conversation');
        assert.match(await page.locator('#vn.active .vn-name').textContent(),/洞吹/);
        assert(await page.locator('#bg > .bg-img').last().evaluate(node=>node.style.backgroundImage.includes('bg_yohaku_shop')),
          'Ayatori must appear inside 煙幕');
        assert.equal(await page.locator(dt('ch3-intro-menu')).count(),0,
          'Saving during Ayatori dialogue could commit his name before the first scene completes');
        await page.waitForTimeout(500);
        await capture(page,'ch3-ayatori-first');
        await page.evaluate(()=>{window.__remake.vnTest.turbo=true;});
        await page.keyboard.press('Enter');
      }
      if(id==='ch3_steve_low_heat'||id==='ch3_volk_first'){
        const who=id==='ch3_steve_low_heat'?'steve':'volk';
        await page.waitForFunction(who=>window.__pausedChapterThree[who],who);
        const portrait=page.locator(`.vn-portraits img[data-speaker="${who}"].active`);
        await portrait.waitFor();
        assert(await portrait.evaluate(async node=>{await node.decode();return node.naturalWidth>0;}),
          `${who} portrait must decode inside the rival's shop`);
        assert(await page.locator('#bg > .bg-img').last().evaluate((node,name)=>node.style.backgroundImage.includes(name),
          `bg_${who}_shop`),`${who} needs the matching shop background`);
        await page.evaluate(()=>{window.__remake.vnTest.turbo=true;});
        await page.keyboard.press('Enter');
      }
    }
    await page.locator(dt('ch3-intro-ready')).waitFor();
    s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,ordered.length);
    assert.equal(s.chapter,3);assert.equal(s.day,45);assert.equal(s.phase,'tournament');
    assert.equal(s.flags._ch3_cleared,undefined);
    assert(s.met.ayatori,'Ayatori must be known after the first visit');
    assert(s.met.steve,'Steve must be known after the low-heat visit');
    assert(s.met.volk,'Volk must be known after his shop visit');
    assert.equal(s.flags._ch3_strategy,'aroma','The chosen strategy must survive the eve checkpoint');
    assert(s.relationshipMemories.includes('volk_measure'),'Volk’s measured hospitality should be remembered');
    assert.deepEqual(await page.evaluate(()=>window.__chapterThreeTrace),ordered.slice(1).flatMap(scene=>
      scene.id === 'ch3_mukai_intro' ? [scene.id, 'ch3_delivery_offer', 'ch3_delivery_ayatori',
        'ch3_delivery_steve', 'ch3_delivery_volk', 'ch3_delivery_return']
        : scene.id === 'ch3_ayatori_mukai_visit' ? [scene.id, 'ch3_ayatori_mukai_served']
        // 大会前夜の本編からは参拝へ強制移動しない。最後に過ごし方を選ぶ（この検査は先頭の手順確認）。
        : scene.id === 'ch3_tournament_eve' ? [scene.id, 'ch3_night_plan', 'ch3_night_review']
        : [scene.id]));
    for (const who of ['ayatori', 'steve', 'volk']) assert.equal(s.flags[`_ch3_delivery_${who}`], true);
    assert.equal(await page.getByText(/全国大会・優勝|第三章・完/).count(),0,'The introduction cannot award a national win');
    for(const key of ['money','stats','flavorStock','lovers','loverSince','keepsakes','tournament'])
      assert.deepEqual(s[key],before[key],`Intro scene changed ${key}`);
  });
  await check('chapter-three-missing-dialogue-keeps-chapter-two-save',async page=>{
    let bad=true;
    await page.route('**/ch3_rivals.json',async route=>{
      if(!bad)return route.continue();
      const response=await route.fetch();const body=await response.json();
      body.dialogues=body.dialogues.filter(d=>d.dialogue_id!=='ch3_ayatori_advice');
      await route.fulfill({response,json:body});
    });
    await seed(page,{stage:'complete'});await page.locator(t('complete')).waitFor();
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      core.state.phase='cleared';core.state.flags._ch2_cleared=true;core.save();
    });
    const prior=await get(page);
    await page.locator(t('chapter-three')).click();
    await page.locator(dt('ch3-intro-error')).waitFor();
    assert.deepEqual(await get(page),prior,'Missing later Ayatori dialogue must not advance the chapter or consume resources');
    bad=false;await page.locator(dt('ch3-intro-reload')).click();
    await finishChapterThreePrologue(page);
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_opening"]').waitFor();
    const entered=await get(page);
    assert.equal(entered.chapter,3);assert.equal(entered.day,32);assert.equal(entered.flags._ch3_intro.stage,0);
  });
  await check('chapter-three-ayatori-throw-error-save-rolls-back-meeting',async page=>{
    await installChapterThreeMeetingFault(page);
    await seedChapterThreeMeeting(page,'ch3_ayatori_first');
    await page.evaluate(()=>{window.__ch3MeetingFault={scene:'ch3_ayatori_first',people:['ayatori'],mode:'throw'};});
    await page.locator(dt('ch3-intro-continue')).click();
    await page.locator(dt('ch3-intro-error')).waitFor();
    let s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,11);
    for(const value of [s.met.ayatori,s.flags._met_ayatori,s.flags._intro_ayatori])assert.equal(value,undefined);
    assert.equal(s.flags._ch3_unrelated_meeting_test,true,'Unrelated state must survive the local rollback');
    const saved=await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      if (!core.save()) throw new Error("Could not persist the isolated rollback checkpoint");
      return core.peekSave();
    });
    assert.equal(saved.flags._ch3_intro.stage,11,'The checkpoint must leave the scene unread');
    for(const value of [saved.met.ayatori,saved.flags._met_ayatori,saved.flags._intro_ayatori])assert.equal(value,undefined);
    assert.equal(saved.flags._ch3_unrelated_meeting_test,true);
    await page.locator(dt('ch3-intro-reload')).click();
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_ayatori_first"]').waitFor();
    await page.locator(dt('ch3-intro-continue')).click();
    // 初対面の夜は東京の空き時間（#1655）。休んで次の場面へ。
    await page.locator(dt('ch3-intro-free')).waitFor();
    await page.locator(dt('ch3-intro-visit-rest')).click();
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_ayatori_mukai_visit"]').waitFor();
    s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,12);
    for(const value of [s.met.ayatori,s.flags._met_ayatori,s.flags._intro_ayatori])assert.equal(value,true);
  });
  await check('chapter-three-real-vn-abort-rolls-back-ayatori-intro',async page=>{
    await seedChapterThreeMeeting(page,'ch3_ayatori_first');
    await page.evaluate(async()=>{
      const vn=await import('./js/vn/engine.js');
      vn.hooks.onLine=(id,line)=>{
        if(id==='ch3_ayatori_first'&&line.speaker==='hajime'&&line.text?.includes('今日は飲み物だけで'))vn.vnTest.turbo=false;
      };
    });
    await page.locator(dt('ch3-intro-continue')).click();
    await page.waitForFunction(()=>{
      const s=window.__remake.state;
      return s.met.ayatori&&s.flags._met_ayatori&&s.flags._intro_ayatori&&document.querySelector('#vn.active .vn-text')?.textContent.includes('今日は飲み物だけで');
    });
    await page.evaluate(async()=>{void (await import('./js/chapters/ch3.js')).resumeChapterThree();});
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_ayatori_first"]').waitFor();
    const s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,11);
    for(const value of [s.met.ayatori,s.flags._met_ayatori,s.flags._intro_ayatori])assert.equal(value,undefined);
  });
  await check('chapter-three-mukai-cancel-preserves-loaded-owner',async page=>{
    await installChapterThreeMeetingFault(page);
    await seedChapterThreeMeeting(page,'ch3_mukai_arrival',['mashiro']);
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js'),s=core.state;
      s.met.mukai_master=true;s.flags._met_mukai_master=true;s.flags._intro_mukai_master=true;
      s.flags._new_loaded_owner='keep';
      core.saveToSlot(core.SAVE_SLOTS[1].key);
      delete s.met.mukai_master;delete s.flags._met_mukai_master;delete s.flags._intro_mukai_master;
      delete s.flags._new_loaded_owner;core.save();
      window.__ch3MeetingFault={scene:'ch3_mukai_arrival',people:['mukai_master','mashiro'],mode:'cancel'};
    });
    await page.locator(dt('ch3-intro-continue')).click();
    await page.waitForFunction(()=>window.__ch3FaultTriggered);
    let s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,1);
    for(const value of [s.met.mukai_master,s.flags._met_mukai_master,s.flags._intro_mukai_master])assert.equal(value,undefined);
    for(const value of [s.met.mashiro,s.flags._met_mashiro,s.flags._intro_mashiro])assert.equal(value,true);
    await page.evaluate(async()=>{void (await import('./js/chapters/ch3.js')).resumeChapterThree();});
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_mukai_arrival"]').waitFor();
    await page.evaluate(()=>{
      window.__ch3FaultTriggered=false;
      window.__ch3MeetingFault={scene:'ch3_mukai_arrival',people:['mukai_master','mashiro'],mode:'defer'};
    });
    await page.locator(dt('ch3-intro-continue')).click();
    await page.waitForFunction(()=>typeof window.__ch3ResolveFault==='function');
    await page.evaluate(async()=>{void (await import('./js/chapters/ch3.js')).resumeChapterThree();});
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_mukai_arrival"]').waitFor();
    await page.evaluate(async()=>{await window.__ch3ResolveFault();window.__ch3ResolveFault=null;});
    s=await get(page);
    for(const value of [s.met.mukai_master,s.flags._met_mukai_master,s.flags._intro_mukai_master])assert.equal(value,undefined);
    for(const value of [s.met.mashiro,s.flags._met_mashiro,s.flags._intro_mashiro])assert.equal(value,true);
    await page.evaluate(()=>{
      window.__ch3FaultTriggered=false;
      window.__ch3MeetingFault={scene:'ch3_mukai_arrival',people:['mukai_master','mashiro'],mode:'defer'};
    });
    await page.locator(dt('ch3-intro-continue')).click();
    await page.waitForFunction(()=>typeof window.__ch3ResolveFault==='function');
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');
      if(!core.loadFromSlot(core.SAVE_SLOTS[1].key))throw new Error('manual LOAD failed');
      void (await import('./js/chapters/ch3.js')).resumeChapterThree();
    });
    await page.locator('[data-test="ch3-intro-scene"][data-scene="ch3_mukai_arrival"]').waitFor();
    await page.evaluate(async()=>{await window.__ch3ResolveFault();window.__ch3ResolveFault=null;});
    s=await get(page);
    assert.equal(s.flags._ch3_intro.stage,1);
    for(const value of [s.met.mukai_master,s.flags._met_mukai_master,s.flags._intro_mukai_master,
      s.met.mashiro,s.flags._met_mashiro,s.flags._intro_mashiro])assert.equal(value,true);
    assert.equal(s.flags._new_loaded_owner,'keep','The old owner must not revert a different LOAD state');
    assert.equal(s.flags._ch3_unrelated_meeting_test,undefined);
  });
});
