import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceStageSuite, assertFits, baseURL } from './support.mjs';
const shots=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)),process.env.ARTIFACT_DIR||'.codex/artifacts/remake-browser');
fs.mkdirSync(shots,{recursive:true});

await sourceStageSuite('tournament-story',async check=>{
  for(const touch of [false,true]) await check(`${touch?'touch':'pc'}-dialogue-pause-cancel-and-json-resume`,async page=>{
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');core.newGame();
      // 大会の掛け合いの台本は、各章の大会の入口と同じく必要になった時に読む（#3500でタイトルの先読みから外れた）。
      await (await import('./js/core/data.js')).loadTournamentCraftDialogue();
      const vn=await import('./js/vn/engine.js');
      const session=await import('./js/craft/session.js');
      const story=await import('./js/craft/tournament-story.js');
      // 大会の掛け合いの台本は大会の入口で読む（タイトルの先読みはしない・#3500）。本編の入口と同じく先に読む
      await (await import('./js/core/data.js')).loadTournamentCraftDialogue();
      const cs=window.cs=session.newSession('tournament');
      cs.mix={mint:12};cs.pack='fluffy';cs.steam={temp:.52,score:85};
      for(const id of ['hajime','pakki','dr_charcoal','uezono'])core.state.flags[`_intro_${id}`]=true;
      Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});
      vn.vnTest.turbo=false;
      window.T={core,vn,session,story};
      session.openBench(cs);
      await session.waitBenchReady(cs);
      window.before=JSON.stringify(cs);
      window.controller=new AbortController();
      window.pending=story.playTournamentEvent(cs,'packed',{signal:controller.signal});
    });
    await page.locator('#vn.active').waitFor();
    await page.waitForFunction(()=>document.querySelector('.vn-text')?.textContent.includes('パッキング完了'));
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(()=>cs.steam.temp),.52,'Dialogue must not advance temperature');
    assert.equal(await page.evaluate(()=>cs.tournamentStory.seen.length),0,'Incomplete conversation is not read');
    // Record a representative VN screenshot before cancellation.
    await savePortrait(page, {path:path.join(shots,`tournament-story-packed-${touch?'touch':'pc'}.png`)});
    await page.evaluate(()=>controller.abort());
    assert.equal(await page.evaluate(()=>pending),false);
    assert.equal(await page.evaluate(()=>cs.tournamentStory.seen.length),0);
    await page.evaluate(async()=>{
      T.vn.vnTest.turbo=true;
      window.cs=JSON.parse(JSON.stringify(cs));
      if(!await T.story.playTournamentEvent(cs,'packed'))throw Error('Conversation did not complete');
      window.logCount=T.vn.backlog().length;
      await T.story.playTournamentEvent(cs,'packed');
    });
    assert.equal(await page.evaluate(()=>T.vn.backlog().length),await page.evaluate(()=>logCount));
    assert.deepEqual(await page.evaluate(()=>cs.tournamentStory.seen),['packed']);
    assert.equal(await page.locator('#vn.active').count(),0);
    assert.equal(await page.evaluate(()=>cs.steam.temp),.52);
    assert.equal(await page.locator('.bench').evaluate(n=>n.getBoundingClientRect().width>0),true);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{});

  // 会場の会話の中継の枠と合間のアイキャッチ（TSH04）: 会話の間だけ出て、読み終えたら片付く。台本・既読の記録は変えない。
  for(const touch of [false,true]) await check(`${touch?'touch':'pc'}-live-frame-and-eyecatch`,async page=>{
    await page.evaluate(async()=>{
      const core=await import('./js/core/state.js');core.newGame();
      const data=await import('./js/core/data.js');
      await data.loadTournamentCraftDialogue();
      const vn=await import('./js/vn/engine.js');
      const session=await import('./js/craft/session.js');
      const story=await import('./js/craft/tournament-story.js');
      const cs=window.cs=session.newSession('tournament');
      cs.mix={lemon:8,mint:4};cs.pack='fluffy';
      for(const id of ['hajime','pakki','naru','adam','minto'])core.state.flags[`_intro_${id}`]=true;
      Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});
      vn.vnTest.turbo=false;
      window.T={core,vn,story,data};
      const standings=[['adam',1,4],['hajime',1,4],['naru',3,1],['minto',3,1]].map(([id,rank,points])=>({id,rank,points,me:id==='hajime',face:data.faceIconUrl(id)}));
      window.pending=story.playTournamentEvent(cs,'interlude1',{bg:data.bgUrl('bg_tournament_stage'),
        live:{event:'SMOKE CROWN CUP',phase:'ROUND 1 終了',standings},
        card:{title:'INTERVAL',sub:'ROUND 1 → ROUND 2',note:'はじめ 現在1位 ・ 4pt',ms:5000}});
    });
    // アイキャッチ: 会話の前に一度。押すとすぐ開く。
    const card=page.locator('.ts-eyecatch.in');
    await card.waitFor();
    assert.equal(await card.locator('b').textContent(),'INTERVAL');
    assert.equal(await card.locator('.ts-eyecatch-sub').textContent(),'ROUND 1 → ROUND 2');
    assert.equal(await page.locator('#vn.active').count(),0,'The conversation waits for the eyecatch');
    await page.waitForTimeout(450);
    await savePortrait(page, {path:path.join(shots,`tournament-story-eyecatch-${touch?'touch':'pc'}.png`)});
    if(touch)await card.tap();else await card.click();
    await page.locator('.ts-eyecatch').waitFor({state:'detached'});
    // 中継の枠: LIVE の帯・場面・いまの順位（はじめの札に印）。光は立ち絵の後ろ、帯は立ち絵の手前。
    await page.locator('#vn.active').waitFor();
    const bug=page.locator('#vn .ts-live-front .ts-live-bug');
    await bug.waitFor();
    assert.equal(await bug.locator('b').textContent(),'SMOKE CROWN CUP');
    assert.equal(await bug.locator('span').textContent(),'ROUND 1 終了');
    assert.deepEqual(await page.locator('#vn .ts-live-chip').evaluateAll(chips=>chips.map(chip=>[chip.dataset.rank,chip.querySelector('i').textContent,chip.classList.contains('me')])),
      [['1','4pt',false],['1','4pt',true],['3','1pt',false],['3','1pt',false]]);
    const layer=await page.evaluate(()=>{const z=sel=>Number(getComputedStyle(document.querySelector(sel)).zIndex);
      return {back:z('#vn .ts-live-back'),portraits:z('#vn .vn-portraits'),front:z('#vn .ts-live-front'),box:z('#vn .vn-box')};});
    assert(layer.back<layer.portraits&&layer.portraits<layer.front&&layer.front<layer.box,`Unexpected layering ${JSON.stringify(layer)}`);
    assert.equal(await page.locator('#vn .ts-live').evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).pointerEvents==='none')),true,'The frame never takes input');
    await page.waitForTimeout(700);
    await assertFits(page,'#vn .ts-live-bug, #vn .ts-live-rank, .vn-box');
    await savePortrait(page, {path:path.join(shots,`tournament-story-live-${touch?'touch':'pc'}.png`)});
    // 読み終えたら枠は残らない（次の、大会ではない会話に持ち越さない）。
    await page.evaluate(()=>{T.vn.vnTest.turbo=true;});
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>pending),true);
    assert.deepEqual(await page.evaluate(()=>cs.tournamentStory.seen),['interlude1']);
    await page.waitForFunction(()=>!document.querySelector('.ts-live'));
    // 既読の掛け合いは、アイキャッチも出さずに通り過ぎる。
    assert.equal(await page.evaluate(()=>T.story.playTournamentEvent(cs,'interlude1',{card:{title:'INTERVAL'},live:{event:'SMOKE CROWN CUP'}})),true);
    assert.equal(await page.locator('.ts-eyecatch, .ts-live').count(),0);
  },touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{});

  // 第1章の二つの入口。タイトル先読みのない端末で台本だけが一度失敗しても、同じ一台を開始できる。
  async function seedColdTournament(page, phase) {
    await page.evaluate(async phase => {
      const core = await import('./js/core/state.js');
      const { TSUMUGI_STORY } = await import('./js/chapters/tsumugi-story.js');
      const s = core.newGame();
      Object.assign(s, { day: 14, phase, stamina: 93, flavorStock: { double_apple: 60, mint: 30, lemon: 30 } });
      for (const step of TSUMUGI_STORY) s.flags[step.flag] = true;
      s.flags._ev_last_night = true;
      Object.assign(core.config, { textSpeed: 4, mute: true });
      core.saveConfig();
      core.save();
    }, phase);
    await page.addInitScript(() => Object.defineProperty(navigator.connection, 'saveData', { value: true }));
  }

  for (const [phase, width, height] of [['daily', 320, 568], ['tournament', 390, 844]]) {
    await check(`chapter1-${phase}-cold-dialogue-retry`, async page => {
      await seedColdTournament(page, phase);
      let requests = 0;
      let resume;
      const delayed = new Promise(resolve => { resume = resolve; });
      await page.route('**/dialogue/tournament_craft.json', async route => {
        if (++requests === 1) return route.fulfill({ status: 503, body: 'Temporary failure' });
        await delayed;
        await route.continue();
      });
      await page.reload();
      await page.locator('#boot').waitFor({ state: 'detached' });
      const start = page.locator('[data-test="vt-title-continue"]:enabled');
      await start.waitFor();
      assert.equal(requests, 0, '大会に入るまで台本は不要');
      await start.tap();
      const retry = page.locator('[data-test="vt-tournament-retry"]');
      await retry.waitFor();
      const snapshot = () => page.evaluate(() => {
        const s = window.__remake.state;
        return [performance.timeOrigin, s.phase, s.tournament.attempts, s.stamina, s.flavorStock.mint];
      });
      const [origin, ...before] = await snapshot();
      assert.deepEqual(before, [phase, 0, 93, 30]);
      const retryRequest = page.waitForRequest('**/dialogue/tournament_craft.json');
      try {
        await retry.tap();
        await retryRequest;
        assert.deepEqual(await snapshot(), [origin, ...before], '再取得が完了する前に大会を始めない');
      } finally { resume(); }
      // 応援メッセージの見出しも「大会当日」。入場の地の文が出るまで待つ。
      await page.waitForFunction(() => document.querySelector('[data-test="vt-text"]')?.innerText === '大会当日');
      assert.deepEqual(await snapshot(), [origin, 'tournament', 1, 93, 30]);
      assert.equal(requests, 2, '初回と選択した再試行の2回だけ');
      assert.equal(await retry.count(), 0);
    }, {
      viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
      pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
      ignoreFailedResource: failure => /^503 .*\/dialogue\/tournament_craft\.json$/.test(failure),
    });
  }

  await check('chapter1-retry-opening-styles-after-arrival', async page => {
    await seedColdTournament(page, 'daily');
    let release, count = 0;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/css/bundle-tournament.css', async route => {
      if (++count > 1) return route.continue();
      await held;
      return route.fulfill({ status: 503 });
    });
    await page.reload();
    await page.locator('#boot').waitFor({ state: 'detached' });
    await page.evaluate(async () => {
      const { vnTest, hooks } = await import('./js/vn/engine.js');
      vnTest.turbo = true;
      vnTest.choose = () => 0;
      window.arrivalLines = 0;
      hooks.onLine = id => {
        if (id === 'ch1_tournament_arrival') window.arrivalLines++;
        if (id === 'ch1_tournament_opening') {
          window.openingStarted = true;
          vnTest.turbo = false;
        }
      };
    });
    await page.locator('[data-test="vt-title-continue"]:enabled').tap();
    try {
      await page.locator('[data-test="vt-cover-text"] .vt-cover-line', { hasText: '開会式を準備しています' }).waitFor({ state: 'attached' });
    } finally { release(); }
    const retry = page.locator('[data-test="vt-tournament-retry"]');
    await retry.waitFor();
    const snapshot = () => page.evaluate(() => {
      const { phase, tournament, stamina, flavorStock } = window.__remake.state;
      return { origin: performance.timeOrigin, arrival: window.arrivalLines, phase, attempts: tournament.attempts,
        vote: tournament.voteAttempt, entry: tournament.entryResources, stamina, flavorStock };
    });
    const before = await snapshot();
    assert.equal(before.phase, 'tournament');
    assert.equal(before.attempts, 1);
    assert(before.arrival > 0 && before.vote && before.entry);
    await retry.tap();
    await page.waitForFunction(() => window.openingStarted);
    assert.deepEqual(await snapshot(), before, '開会式の再試行では到着・試行・票・体力・在庫を二重処理しない');
    assert.equal(count, 2);
  }, {
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    pageEntry: new URL('?look=vertical', baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
    ignoreFailedResource: failure => /^503 .*\/css\/bundle-tournament\.css$/.test(failure),
  });

  await check('chapter1-four-events-in-real-tournament',async page=>{
    page.setDefaultTimeout(60000);
    // この会話テストでは、外部CONTINUE曲だけを同梱音源で代用する。
    await page.route('**/assets/audio/bgm/bgm_continue_urgent.mp3',route=>route.fulfill({
      path:new URL('../../../assets/audio/bgm/bgm_tournament_wait.mp3',import.meta.url).pathname,contentType:'audio/mpeg',
    }));
    // CDPへ動的importのPromiseを返さず、ブラウザ自身に依存moduleを読み込ませる。
    await page.addScriptTag({type:'module',content:`
      import * as core from './js/core/state.js';
      import * as chapter from './js/chapters/ch1.js';
      import * as story from './js/chapters/tsumugi-story.js';
      import * as data from './js/core/data.js';
      import * as vn from './js/vn/engine.js';
      import * as session from './js/craft/session.js';
      window.tournamentFixture={core,chapter,story,data,vn,session};
    `});
    await page.waitForFunction(() => !!window.tournamentFixture);
    await page.evaluate(()=>{
      const {core,chapter,story,data,vn,session}=window.tournamentFixture;
      const s=core.newGame();
      Object.assign(s,{day:14,phase:'tournament',stamina:100,flavorStock:{double_apple:60,mint:30,lemon:30}});
      s.stats={technique:42,sense:42,guts:42,charm:42,insight:42};
      for(const step of story.TSUMUGI_STORY)s.flags[step.flag]=true;
      for(const id of Object.keys(data.DB.characters))s.flags[`_intro_${id}`]=true;
      Object.assign(core.config,{textSpeed:4,bgmVolume:0,seVolume:0,voiceBlip:false});
      vn.vnTest.turbo=true;vn.vnTest.choose=()=>0;
      session.craftTest.auto='good';
      window.events=[];
      window.scenes=[];
      vn.hooks.onLine=(id,line)=>{if(id.startsWith('tournament_craft_')&&events.at(-1)!==id)events.push(id);if(/^(tournament_craft_1_preresult|ch1_tournament_judging)$/.test(id)&&scenes.at(-1)?.id!==id)scenes.push({id,first:line?.text});};
      window.tournamentRun=chapter.devTournament();
    });
    await page.waitForFunction(()=>events.includes('tournament_craft_1_tasting'),null,{timeout:60000});
    assert.deepEqual(await page.evaluate(()=>events),['prestart','opening','packed','waiting','serve','interlude1','interlude2','interlude3','tasting'].map(e=>`tournament_craft_1_${e}`));
    // #3060（オーナー 2026-11-10「全部推奨で」）: 結果発表前は勝敗どちらの流れでも読む。優勝の流れは会長の二口（judging）の後に、みんととアダムの待ち時間。
    await page.waitForFunction(()=>events.includes('tournament_craft_1_preresult'),null,{timeout:60000});
    const {rank,scenes}=await page.evaluate(()=>({rank:window.tournamentFixture.core.state.tournament.lastRank,scenes:window.scenes}));
    const craftScenes=JSON.parse(fs.readFileSync(new URL('../../../data/dialogue/tournament_craft.json',import.meta.url),'utf8')).dialogues;
    const first=id=>craftScenes.find(d=>d.dialogue_id===id).lines[0].text;
    if(rank===1)assert.deepEqual(scenes,[{id:'ch1_tournament_judging',first:scenes[0]?.first},{id:'tournament_craft_1_preresult',first:first('tournament_craft_preresult_1_win')}]);
    else assert.deepEqual(scenes,[{id:'tournament_craft_1_preresult',first:first('tournament_craft_preresult_1')}]);
  });
});
