import { savePortrait } from "./portrait.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sourceStageSuite, assertFits } from './support.mjs';
import { onlyPart } from './part.mjs';
import { travelToCity, stationFares, recordReturnFare } from './station_helpers.mjs';
const evidence = (process.env.COMPARISON_DIR || fileURLToPath(new URL('../../../docs/qa/ch2-daily/', import.meta.url))).replace(/\/?$/, '/');
fs.mkdirSync(evidence, { recursive: true });
const t = name => `[data-test="${name}"]`;
const map = '[data-destination-selection]:not(.done)';
async function setup(page, { money = 36000, unknown = false, reel = false, guest = null, stamina = 100, weatherSeed = 7, morning = null, flags = {}, level = 1 } = {}) {
  page.setDefaultTimeout(30000);
  const seeded = await page.evaluate(async ({ money, unknown, reel, guest, stamina, weatherSeed, morning, flags, level }) => {
    const core = await import('./js/core/state.js');
    const value = core.newGame();
    // These map-flow cases start the morning after a recent shift; the optional shift invite has its own coverage.
    Object.assign(value, { chapter: 2, phase: 'daily', day: 15, slot: 2, money, stamina, weatherSeed, lastBaitoDay: 15 });
    value.flags = { _kuraudo_trpg_introduced: true, _ch1_cleared: true, _ch2_day1: { startDay: 15, stage: 'complete', titleSeen: true },
      _ch2_city_visit_c_station: true, _lime_tut: 1, _lime_opened: true,
      _hiyori_meeting_done: true, _hiyori_message_delivered: true, ...flags };
    value.stats = { technique: 31, sense: 31, guts: 31, charm: 31, insight: 31 };
    if (level > 1) {
      const { ensureGrowth, totalExpFor } = await import('./js/core/growth.js');
      Object.assign(ensureGrowth(), { level, xp: totalExpFor(level), settledXp: totalExpFor(level) });
      ensureGrowth(); // レベルに応じた技も取得済みにする。
    }
    value.flavorStock = { mint: 21.5, double_apple: 6 }; value.keepsakes = ['qa_old_keepsake'];
    value.relationshipMemories = ['qa_old_memory']; value.loverSince = { minto: 10 }; value.lastDate = { minto: 13 };
    value.met = { hajime: true, sumi: true, naru: true, adam: true, minto: true, tsumugi: true,
      ageha: !unknown, kumicho: !unknown, kuraudo: !unknown, volk: !unknown };
    value.contacts = ['sumi', 'naru'];
    value.reel.installed = reel;
    if (reel) Object.assign(value.reel, { introDone: true, settingGuideDone: true });
    for (const id of ['ageha', 'kumicho', 'kuraudo']) value.flags[`_intro_${id}`] = !unknown;
    if (morning) {
      Object.assign(value, { day: morning.day, slot: 0, lastBaitoDay: morning.day - 1 });
      Object.assign(value.flags, {
        [`_morning_${morning.day}`]: true, _ch2_commute_v1: true, _ch2_region: 'home',
        _ch2_last_yuzugaya_day: morning.day - 1,
        _ch2_talks: { ageha: 2, kumicho: 1, kuraudo: 1 }, _ch2_followup_done: { ageha: true },
        _ch2_visited_ch2_c_station: true, _intro_sai: true, _ch2_prep_midcheck_done: true,
        _ageha_aquarium_introduced: true, _kumicho_sento_introduced: true,
        _ch2_visited_ch2_aquarium: true, _ch2_visited_ch2_sento: true,
        _ch2_commute_regulars: true, _ch2_read_remake_ch2_ageha_badday: true, _ch2_night_7_done: true,
        _ch2_read_ch2_naru_lunch: true, ...morning.flags,
      });
      if (morning.message) value.inbox.push(morning.message);
    }
    if (guest) {
      const { trainPassengers } = await import('./js/motions/train-passengers.js');
      for (let weatherSeed = 0; weatherSeed < 10000; weatherSeed++) {
        if (trainPassengers({ ...value, day: 16, slot: 0, weatherSeed }, { from: 'widehanga', to: 'home' }).cameo === guest) {
          value.weatherSeed = weatherSeed; break;
        }
      }
    }
    core.save();
    for (let i=1;i<=3;i++) localStorage.setItem(`suien_remake_slot${i}`, JSON.stringify({ ...value, money: 1000+i }));
    window.__remake.vnTest.turbo = true;
    (await import('./js/chapters/ch1.js')).setupHooks();
    window.__dailyTrace = [];
    const vn = await import('./js/vn/engine.js');
    vn.hooks.onLine = (id,line) => {
      if(window.__dailyTrace.at(-1)!==id) window.__dailyTrace.push(id);
    };
    const before = structuredClone(value);
    void (await import('./js/chapters/ch2.js')).resumeChapterTwo();
    return before;
  }, { money, unknown, reel, guest, stamina, weatherSeed, morning, flags, level });
  await page.locator(`${t('ch2-morning-home')}, ${t('ch2-main-error')}`).first().waitFor();
  return seeded;
}
async function begin(page) { await page.locator(t('ch2-morning-home')).click(); await page.locator(map).waitFor(); }
async function value(page) { return page.evaluate(() => structuredClone(window.__remake.state)); }
async function settled(page) { await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]')); } // #780: 新ピンの解錠演出中は選択を受け付けない
async function wide(page, touch = false) {
  await travelToCity(page, 'widehanga', { touch });
}
async function go(page, id, touch = false) {
  await settled(page);
  const pin = page.locator(t(`pin-${id}`));
  if(touch) await pin.tap(); else await pin.click();
  await settled(page);
  const button=page.locator(t('map-go'));
  if (touch) {
    assert(await page.locator('.map-info.spot-selected .mi-preview').isVisible());
    assert.equal(await page.locator('.map-info .mi-desc, .map-info .mi-go').count(), 0);
  }
  if(touch) await button.tap(); else await button.click();
}
async function act(page,id,{touch=false, confirmReducedExp=false}={}) {
  const before = await value(page);
  await go(page,id,touch);
  if (confirmReducedExp) {
    const proceed = page.locator(t('visit-exp-go'));
    await proceed.waitFor();
    assert(await page.locator(t('visit-exp-cancel')).isVisible());
    const notice = await page.locator('#modal').innerText();
    assert.match(notice, /注意\s*基本EXP\s*−20%/);
    assert.match(notice, /直近4日で4回目の訪問です。\s*今回の基本経験値は通常の80%。/);
    assert.doesNotMatch(notice, /明日|日後|待てば|100%に戻/);
    const pending = await value(page);
    assert.equal(pending.money, before.money);
    assert.equal(pending.slot, before.slot);
    assert.deepEqual(pending.growth.fresh, before.growth.fresh, '確認中はまだ訪問に数えない');
    await proceed.click();
  }
  if (id === 'ch2_ageha' && before.flags._ageha_first_purikura) {
    if (!confirmReducedExp) {
      await page.locator(`${t('visit-exp-go')}, ${t('purikura-skip')}`).first().waitFor();
      assert.equal(await page.locator(t('visit-exp-go')).count(), 0, '満額の訪問に減額確認は出ない');
    }
    await page.locator(t('purikura-skip')).click();
  }
  await page.waitForFunction(old => window.__remake.state.day > old.day || window.__remake.state.slot > old.slot,
    { day: before.day, slot: before.slot });
  if (before.slot === 1) await page.waitForFunction(day => __remake.state.day > day, before.day);
  const after = await value(page);
  if (after.day > before.day) {
    await page.locator(`${map}, ${t('ch2-morning-home')}, ${t('ch2-tournament-entry')}`).first().waitFor();
    if (await page.locator(t('ch2-morning-home')).isVisible()) await page.locator(t('ch2-morning-home')).click();
    recordReturnFare(page, before, await value(page));
  }
  await page.locator(`${map}, ${t('ch2-tournament-entry')}`).first().waitFor();
}
async function reloadSave(page) {
  await page.reload(); await page.locator(t('title-continue')).click();
  await page.locator(`${map}, ${t('ch2-tournament-entry')}`).first().waitFor();
  await page.evaluate(() => { window.__remake.vnTest.turbo = true; });
}
async function capture(page,file) { await page.waitForTimeout(700); await savePortrait(page, {path:evidence+file}); }

await sourceStageSuite('ch2-daily',async check=>{
  check=onlyPart(check);
  // #1045 B02: DAY8の柚ヶ谷。実際のスポットと地図を使い、画像失敗でも入店できる。
  for (const failImage of [false, true]) await check(`boardgame-preview-${failImage ? 'failed' : 'normal'}`, async page => {
    let imageRequests = 0;
    await page.route('**/assets/backgrounds/bg_yuzugaya_trpg.webp', route => {
      imageRequests++;
      // 意図した通信失敗だけをsupport.mjsのリソース監視から除外する。
      return failImage ? route.abort('aborted') : route.continue();
    });
    const spot = await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      const ui = await import('./js/core/ui.js');
      const hud = await import('./js/daily/hud.js');
      const map = await import('./js/daily/map.js');
      const trpg = await import('./js/daily/trpg.js');
      const { MAP } = await import('./js/chapters/ch2-city-data.js');
      const s = core.newGame();
      Object.assign(s, { chapter: 2, phase: 'daily', day: 22, slot: 0, money: 30000 });
      s.trpg.club.founded = { chapter: 2, day: 15 };
      Object.assign(s.flags, { _kuraudo_trpg_introduced: true, _intro_sai: true,
        _ch2_day1: { startDay: 15, stage: 'complete', titleSeen: true } });
      // #3135 以降、未設立の入店は設立会話が先に立つ。この検査は地図プレビューなので、既に設立済みにする。
      s.trpg.club.founded = { chapter: 2, day: 1 };
      hud.initHud({}); hud.showHud(true); await ui.warmUiArt();
      const destination = trpg.trpgSpot();
      window.__b02 = { selected: null, before: JSON.stringify(s) };
      window.__b02.flow = map.chooseSpot({ regionId: 'widehanga', regions: [
        { id: 'widehanga', label: '柚ヶ谷', background: MAP.day, spots: [destination] },
      ] }).then(id => {
        window.__b02.selected = id;
        if (id === 'trpg_bar') return trpg.openTrpgBar();
      });
      return destination;
    });
    await page.locator(t('pin-trpg_bar')).click();
    const preview = page.locator('.map-info .mi-preview');
    await page.waitForFunction(() => {
      const node = document.querySelector('.map-info .mi-preview');
      return node && !node.classList.contains('loading');
    });
    assert(imageRequests > 0, 'プレビュー画像の実リクエストがない');
    assert(await preview.isVisible());
    assert.doesNotMatch(await page.locator('.map-info').innerText(), /画像を表示できませんでした|読込失敗|読み込みに失敗/);
    if (failImage) {
      assert.equal(await preview.innerText(), '');
      assert.match(await preview.getAttribute('aria-label'), /写真を表示できませんでした/);
      assert.equal(await preview.evaluate(node => getComputedStyle(node).backgroundImage), 'none');
    } else {
      assert.equal(await preview.innerText(), '');
      assert.match(await preview.evaluate(node => getComputedStyle(node).backgroundImage), /bg_yuzugaya_trpg\.webp/);
      assert(await page.evaluate(async url => {
        const image = new Image(); image.src = url;
        await image.decode(); return image.naturalWidth > 0;
      }, spot.previewUrl));
    }
    assert.equal(await page.locator('.map-info .mi-banner').innerText(), spot.label);
    assert.equal(await page.locator('.map-info .mi-desc, .map-info .mi-go, .map-info .mi-note').count(), 0);
    assert.equal(await page.evaluate(() => JSON.stringify(window.__remake.state)), await page.evaluate(() => __b02.before));
    const enter = page.locator(t('map-go'));
    assert(await enter.isVisible() && await enter.isEnabled());
    await savePortrait(page, { path: evidence + `boardgame-preview-${failImage ? 'failed' : 'normal'}.png` });
    await enter.click();
    await page.locator(t('trpg-campaign-close')).waitFor();
    assert.equal(await page.evaluate(() => __b02.selected), 'trpg_bar');
    await page.locator(t('trpg-campaign-close')).click();
    await page.evaluate(() => __b02.flow);
  });
  await check('city-guest-paid-visit-and-reload',async page=>{
    await setup(page,{guest:'ageha'}); await begin(page); await settled(page);
    const guestNames=await page.locator(t('pin-minto')).locator('.pin-person').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('title')));
    assert(guestNames.some(name=>name?.includes('あげは')||name?.includes('あげは')), `Missing guest marker: ${guestNames}`);
    const before=await value(page);
    // 通常の初回訪問には有料チェキの選択もある。今回は見送り、基本の一服だけを比較する。
    await page.evaluate(()=>{ window.__remake.vnTest.choose=(_id,choices)=>Math.max(0,choices.indexOf('今日は見送る')); });
    await act(page,'minto');
    const after=await value(page);
    assert((await page.evaluate(()=>window.__dailyTrace)).includes('ch2_city_guest_ageha_first'));
    assert.equal(after.flags._city_guest_seen_ageha,true); assert.equal(after.flags._city_guest_day,'2:16');
    assert.equal(after.money,before.money-3000); assert.equal(after.slot,before.slot+1);
    assert.equal(after.affinity.ageha,before.affinity.ageha);
    await reloadSave(page);
    const loaded=await value(page); assert.equal(loaded.flags._city_guest_seen_ageha,true);
    assert.equal(loaded.flags._city_guest_day,'2:16'); assert.equal(loaded.money,after.money);
  });
  for (const weatherSeed of [0, 4]) await check(`first-night-auto-sleep-once-weather-${weatherSeed}`, async page => {
    const seeded = await setup(page, { stamina: 60, weatherSeed });
    assert.equal(await page.locator(t('ch2-main-next-day')).count(), 0);
    const before = await value(page);
    const preserved = ['trpg', 'contacts', 'met', 'story', 'visits', 'affinity', 'loverSince', 'lastDate', 'relationshipMemories', 'flavorStock'];
    for (const key of preserved) assert.deepEqual(before[key], seeded[key], `Initial sleep changed ${key}`);
    assert.equal(before.day, 16); assert.equal(before.slot, 0); assert.equal(before.stamina, 74);
    assert.equal(before.money, 36000); assert.equal(before.flags._ch2_region, 'home');
    const trace = await page.evaluate(() => window.__dailyTrace);
    assert.equal(trace.filter(id => id === 'remake_homecoming_0').length, 1);
    assert(!trace.includes('__ch2_return_train'), 'Initial delivery route already returned to tonari');
    assert(before.flags._morning_16);
    assert.equal(new Set(before.inbox.map(item => item.id)).size, before.inbox.length);
    assert.equal(await page.evaluate(async () => (await import('./js/daily/weather.js')).isRainy()), weatherSeed === 4);
    assert.match(await page.locator('#bg > .bg-img').last().getAttribute('style'), /bg_home/);
    assert.equal(await page.evaluate(async () => (await import('./js/core/audio.js')).currentBgm()), 'bgm_yuzugaya'); // 第2章の朝は柚ヶ谷の曲
    await begin(page);
    await reloadSave(page);
    const after = await value(page);
    for (const key of ['day', 'slot', 'stamina', 'money', 'inbox', 'weatherSeed', ...preserved]) assert.deepEqual(after[key], before[key], key);
    assert.equal(after.flags._ch2_region, 'home');
  }, { reducedMotion: 'reduce' });
  await check('next-day-region-switch-and-autosave',async page=>{
    await setup(page,{reel:true}); await begin(page);
    let v=await value(page); assert.equal(v.day,16); assert.equal(v.slot,0); assert.equal(v.stamina,100); // Lv.1の体力上限。旧保存の根性31は加算しない。
    assert.match(await page.locator('.dc-day').textContent(),/^2\/14$/); assert.doesNotMatch(await page.locator('.dc-row').allTextContents().then(a=>a.join(' ')),/あと\d+日/, '大会までの残り日数は左上カードに出さない（#3033）');
    await capture(page,'day2-home.png'); await wide(page);
    await assertFits(page,'.spot-pin');
    const overlaps=await page.evaluate(()=>{
      const station=document.querySelector('[data-test="station-open"]').getBoundingClientRect();
      return [...document.querySelectorAll('.spot-pin:not([data-test="station-open"]), .hud-card, .hud-stamina, .hud-level, .hud-lime, .hud-menu, .reel-widget')].map(n=>{
        const r=n.getBoundingClientRect();return {name:n.className,area:Math.max(0,Math.min(station.right,r.right)-Math.max(station.left,r.left))*Math.max(0,Math.min(station.bottom,r.bottom)-Math.max(station.top,r.top))};
      });
    });
    for(const overlap of overlaps)assert(overlap.area<1,`Station covers another control: ${JSON.stringify(overlap)}`);
    // 既存3店舗と用品店、県大会ホール、C.STATION、紹介済みTRPGバー。
    assert.equal(await page.locator('.spot-pin[data-test^="pin-ch2_"]').count(),6);
    assert.deepEqual((await page.locator('.spot-pin').evaluateAll(nodes=>nodes.map(n=>n.dataset.test))).sort(),
      ['pin-ch2_ageha','pin-ch2_kumicho','pin-ch2_rei','pin-ch2_shop','pin-ch2_c_station','pin-ch2_tournament_hall','pin-trpg_bar','station-open'].sort());
    await settled(page);
    const hall = page.locator(t('pin-ch2_tournament_hall'));
    const [venue, ageha] = await Promise.all([hall.boundingBox(), page.locator(t('pin-ch2_ageha')).boundingBox()]);
    assert(ageha.x + ageha.width <= venue.x || ageha.y >= venue.y + venue.height, '県大会ホールがMELTY PUFFの操作を遮らない');
    await hall.dblclick();
    assert.equal(await page.locator(t('map-why')).textContent(), '今は用がない');
    assert.equal(await page.locator('.map-info .mi-go:enabled').count(), 0);
    await page.locator(t('pin-ch2_rei')).click();
    await page.locator('.mi-preview:not(.loading)').waitFor();
    const preview=await page.locator('.mi-preview').evaluate(async node=>{
      const src=node.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
      const image=new Image();image.src=src;await image.decode();return {src,width:image.naturalWidth,height:image.naturalHeight};
    });
    assert.match(preview.src,/bg_ch2_rei_entry.webp/);assert.equal(preview.width,1280);assert.equal(preview.height,720);
    await capture(page,'day2-widehanga.png');
    v=await value(page);assert.equal(v.money,36000-stationFares(page));assert.equal(v.slot,0);assert(Object.values(v.stats).every(n=>n===31));
    await reloadSave(page);
    v=await value(page);assert.equal(v.day,16);assert.equal(v.slot,0);assert.equal(v.flags._ch2_region,'widehanga');
    assert.deepEqual(v.flavorStock,{mint:21.5,double_apple:6});assert.deepEqual(v.relationshipMemories,['qa_old_memory']);assert.deepEqual(v.loverSince,{minto:10});
    const slots=await page.evaluate(()=>[1,2,3].map(i=>JSON.parse(localStorage.getItem(`suien_remake_slot${i}`)).money));assert.deepEqual(slots,[1001,1002,1003]);
  });
  await check('paid-city-talk-repeat-and-contact',async page=>{
    // Lv.14の「聞き上手」と好感度＋5%で、4日連続で段階が上がる条件を整える。
    const initial = await setup(page,{level:14});await begin(page);await wide(page);await act(page,'ch2_ageha');
    let v=await value(page);assert.equal(v.money,33000-stationFares(page));assert.equal(v.slot,1);assert.equal(v.stamina,96); // 上限112から訪問で16消費。
    assert.equal(v.flags._ch2_talks.ageha,1);assert.equal(v.visits.ageha,1);assert(v.contacts.includes('ageha'));
    // レベル制の通いは経験値を得て、旧能力値は書き換えない。
    const board=await page.evaluate(async()=>(await import('./js/core/growth-mode.js')).growthEnabled());
    if(board){assert.equal(Object.values(v.stats).reduce((a,b)=>a+b,0),155);assert(v.growth.xp>initial.growth.xp,'The paid talk earns EXP');}
    else assert.equal(Object.values(v.stats).reduce((a,b)=>a+b,0),157); // 2 normal points, not old 4-point amounts
    await settled(page);await page.locator(t('pin-ch2_ageha')).click();assert.match(await page.locator('.map-info').getAttribute('aria-label'),/今日はもう行った/);
    assert.equal(await page.locator(t('map-go')).count(),0);
    await travelToCity(page,'home');await act(page,'rest');
    v=await value(page);assert.equal(v.day,17);assert.equal(v.slot,0);
    assert.equal(await page.locator(t('ch2-morning-home')).count(),0,'The next morning opens the local map directly');
    assert.equal(v.flags._ch2_region,'home');
    const unread = v.inbox.filter(i=>i.id==='lime_ch2_ageha_after_visit');
    assert.equal(unread.length,1);assert.equal(unread[0].read,false);
    await wide(page);
    assert.equal((await value(page)).flags._ch2_commute_regulars,true,'The morning train scene remains available through the station');
    await act(page,'ch2_ageha');v=await value(page);assert.equal(v.money,30000-stationFares(page));assert.equal(v.flags._ch2_talks.ageha,2);
    assert((await page.evaluate(()=>window.__dailyTrace)).includes('remake_ch2_ageha_followup'));
    assert.equal(v.flags._ch2_followup_done.ageha,true);
    await reloadSave(page);v=await value(page);assert.equal(v.day,17);assert.equal(v.slot,1);assert.equal(v.flags._ch2_talks.ageha,2);
    await page.evaluate(async()=>{
      window.__dailyTrace=[];
      (await import('./js/vn/engine.js')).hooks.onLine=(id)=>{
        if(window.__dailyTrace.at(-1)!==id)window.__dailyTrace.push(id);
      };
    });
    await travelToCity(page,'home');await act(page,'rest');
    await wide(page);await act(page,'ch2_ageha');v=await value(page);
    assert.equal(v.money,27000-stationFares(page));assert.equal(v.flags._ch2_talks.ageha,3);
    // 続編のあとは、あげはの店に通う回を順に読む（#626）。続編で♥2に届くので、3回目は最初の回（台帳 AFB01）。
    // いつもの会話の巡回とあいさつ（VOL13）は、店に通う回を読み終えた後に出る
    assert((await page.evaluate(()=>window.__dailyTrace)).includes('remake_ch2_ageha_gyaru'));assert(v.flags._ch2_read_remake_ch2_ageha_gyaru);
    assert.equal(v.day,18);assert.equal(v.slot,1);
    // あげはの欄には、両日とも「通いの発見」13と好感度の段階上昇38が入る。完読分は別欄。
    if (board) {
      assert.equal(v.growth.today.learned.ageha, 38 + 13 + 38, '3回目は基本EXP満額（30×1.25）');
      // 完読は初回＋20%とレベルの獲得経験値＋2.5%（20×1.25×1.2×1.025）。
      assert.equal(v.growth.today.learned['scene:remake_ch2_ageha_gyaru'], 31);
    }
    await travelToCity(page,'home');await act(page,'rest');
    await wide(page);await act(page,'ch2_ageha',{confirmReducedExp:board});v=await value(page);
    assert.equal(v.day,19);assert.equal(v.slot,1);
    assert.equal(v.money,24000-stationFares(page));assert.equal(v.flags._ch2_talks.ageha,4);
    assert.equal(v.visits.ageha,4);
    const scenes = ['remake_ch2_ageha_gyaru', 'remake_ch2_ageha_newcomer', 'ch2_ageha_bond_question'];
    assert.deepEqual((await page.evaluate(()=>window.__dailyTrace)).filter(id => scenes.includes(id)), scenes);
    if (board) {
      assert.deepEqual(v.growth.fresh.recent.filter(visit => visit.key === 'ageha').map(visit => visit.day), [16, 17, 18, 19]);
      assert.equal(v.growth.today.learned.ageha, 31 + 13 + 38, '4回目は基本EXPだけ80%（30×0.8×1.25×1.025）');
      assert.equal(v.growth.today.learned['scene:remake_ch2_ageha_newcomer'], 31);
      assert.equal(v.growth.today.learned['scene:ch2_ageha_bond_question'], 31);
    }
  });
  await check('installed-reel-preserves-draw-on-reload',async page=>{
    await setup(page,{reel:true});await begin(page);await wide(page);await act(page,'ch2_rei');
    let v=await value(page);assert(v.reel.count>0);assert.equal(v.reel.lastChapter,2);assert.equal(v.slot,1);assert.equal(v.flags._ch2_talks.kuraudo,1);
    const drawn=structuredClone(v); // リプレイで複数回転する場合も、確定した抽選と報酬をそのまま保存する。
    await reloadSave(page);v=await value(page);assert.equal(v.reel.count,drawn.reel.count,'Loading must not reroll the same visit');
    assert.equal(v.money,drawn.money);assert.deepEqual(v.stats,drawn.stats);
    assert.equal(v.slot,1);assert.equal(v.flags._ch2_talks.kuraudo,1);
  });
  await check('touch-three-owners-and-fixed-day3-night',async page=>{
    await setup(page,{unknown:true});await begin(page);await wide(page,true);
    for(const id of ['ageha','kumicho','kuraudo']) {
      if ((await value(page)).flags._ch2_region === 'home') await wide(page, true);
      await act(page,id === 'kuraudo' ? 'ch2_rei' : `ch2_${id}`,{touch:true}); // 店IDは ch2_rei（人物IDと分離）
    }
    await travelToCity(page,'home',{touch:true}); await act(page,'rest',{touch:true});
    let v=await value(page);assert.equal(v.day,18);assert.equal(v.slot,0);assert.equal(v.money,27000-stationFares(page));
    assert(v.flags._ch2_naru_warm_done);for(const id of ['ageha','kumicho','kuraudo'])assert.equal(v.flags._ch2_talks[id],1);
    const trace=await page.evaluate(()=>window.__dailyTrace);assert.equal(trace.filter(id=>id==='ch2_naru_warm').length,1);
    // 旧しくみは店主3人の訪問の分（6P）だけで、固定のなるの夜は伸ばさない。心得の盤は能力を書き換えず、訪問の経験値だけ
    if(await page.evaluate(async()=>(await import('./js/core/growth-mode.js')).growthEnabled())){
      assert.equal(Object.values(v.stats).reduce((a,b)=>a+b,0),155,'The board does not write the old stats');assert((v.growth?.xp||0)>0,'The owner visits earn EXP');
    } else assert.equal(Object.values(v.stats).reduce((a,b)=>a+b,0),161,'Fixed Naru night must not award growth');
    await capture(page,'touch-day4-home.png');await reloadSave(page);v=await value(page);assert.equal(v.day,18);assert.equal(v.money,27000-stationFares(page));
    assert.equal(await page.locator(t('ch2-main-next-day')).count(),0);
  },{viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await check('preparation-json-failure-keeps-day1-and-retries',async page=>{
    let bad=true;await page.route('**/ch2_preparation.json',r=>bad?r.fulfill({status:200,body:'bad json'}):r.continue());
    await setup(page);await page.locator(t('ch2-main-error')).waitFor();
    let v=await value(page);assert.equal(v.day,15);assert.equal(v.slot,2);assert(!v.flags._ch2_preparation_started);
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('suien_remake_save')));assert.equal(saved.day,15);
    bad=false;await page.locator(t('ch2-main-retry')).click();await page.locator(t('ch2-morning-home')).click();await page.locator(map).waitFor();v=await value(page);assert.equal(v.day,16);assert.equal(v.money,36000);
  });
  await check('reload-unread-paid-room-keeps-last-action-point',async page=>{
    await setup(page);await begin(page);await wide(page);
    await page.evaluate(()=>{window.__remake.vnTest.turbo=false;});await go(page,'ch2_kumicho');await page.locator('#vn.active .vn-box').waitFor();
    assert.equal((await value(page)).money,36000-stationFares(page), 'Unread conversations do not charge');
    await reloadSave(page);const v=await value(page);assert.equal(v.day,16);assert.equal(v.slot,0);assert.equal(v.money,36000-stationFares(page));assert.equal(v.flags._ch2_talks?.kumicho,undefined);
    assert.equal(Object.values(v.stats).reduce((a,b)=>a+b,0),155);
    await act(page,'ch2_kumicho');assert.equal((await value(page)).money,33000-stationFares(page));
  });
  await check('unaffordable-city-visit-spends-nothing',async page=>{
    await setup(page,{money:2000});await begin(page);await wide(page);await settled(page);await page.locator(t('pin-ch2_rei')).click();
    assert.match(await page.locator('.map-info').getAttribute('aria-label'),/お金が足りない/);assert.equal(await page.locator(t('map-go')).count(),0);
    const before = await value(page); await page.locator('.map-info').click(); assert.deepEqual(await value(page), before);
    const v=await value(page);assert.equal(v.money,2000-stationFares(page));assert.equal(v.slot,0);assert(Object.values(v.stats).every(n=>n===31));
  });
  await check('room-image-failure-preserves-cost-and-action',async page=>{
    let bad=true;await page.route('**/bg_ch2_rei_entry.webp',r=>bad?r.fulfill({status:200,contentType:'image/webp',body:'bad image'}):r.continue());
    await setup(page);await begin(page);await wide(page);await go(page,'ch2_rei');
    await page.locator(map).waitFor();let v=await value(page);assert.equal(v.money,36000-stationFares(page));assert.equal(v.slot,0);assert.equal(v.flags._ch2_talks?.kuraudo,undefined);
    bad=false;await act(page,'ch2_rei');v=await value(page);assert.equal(v.money,33000-stationFares(page));assert.equal(v.slot,1);
  });
  for (const [id, flag, cost, recovery] of [
    ['ch2_aquarium', '_ageha_aquarium_introduced', 1000, -8],
    ['ch2_sento', '_kumicho_sento_introduced', 800, 40],
  ]) await check(`${id}-completion-cost-and-no-stat-reward`, async page => {
    await setup(page, { stamina: 40 });
    await page.evaluate(flag => { __remake.state.flags[flag] = true; }, flag);
    await begin(page); await wide(page);
    const before = await value(page);
    const expectedStamina = await page.evaluate(async delta => (await import('./js/core/stats.js')).staminaAfter(delta), recovery);
    await act(page, id);
    const after = await value(page);
    assert.equal(after.money, before.money - cost);
    assert.equal(after.slot, 1); assert.equal(after.day, before.day);
    assert.deepEqual(after.stats, before.stats);
    assert.equal(after.stamina, expectedStamina);
    if (await page.evaluate(async () => (await import('./js/core/growth-mode.js')).growthEnabled())) {
      assert(after.growth.firsts.places.includes(id));
      assert(after.growth.read.includes(`remake_${id}_visit`));
      assert.equal(after.growth.xp - (before.growth?.xp || 0), id === 'ch2_aquarium' ? 119 : 113,
        '第2章の行動EXP、初訪問と完読。入浴EXPの重複なし');
    }
    assert(after.flags[`_ch2_visited_${id}`]);
    await reloadSave(page);
    assert((await value(page)).flags[`_ch2_visited_${id}`]);
  });

  await check('morning-city-choice-and-reserved-return-money', async page => {
    await setup(page, { money: 2100 });
    await page.evaluate(() => { __remake.state.flags._kumicho_sento_introduced = true; });
    await page.locator(t('ch2-morning-city')).waitFor();
    assert.equal(await page.locator(t('ch2-morning-repeat')).count(), 0);
    assert.match(await page.locator('.modal-body').innerText(), /所持金.*駅での移動は時間消費なし。\s*帰りの切符代も200円必要。/);
    await capture(page, 'morning-city-choice.png');
    assert.equal((await value(page)).flags._ch2_region, 'home');
    await page.locator(t('ch2-morning-city')).click();
    await page.locator('.map[data-region="widehanga"]').waitFor();
    assert((await page.evaluate(() => window.__dailyTrace)).includes('ch2_commute_morning_regulars'));
    let v = await value(page); assert.equal(v.money, 1900); assert.equal(v.slot, 0);
    await go(page, 'ch2_shop'); await page.locator(t('buy-strawberry')).click();
    await page.locator(t('shop-checkout')).click();
    assert.equal((await value(page)).money, 200);
    await page.locator(t('buy-strawberry')).click();
    assert(await page.locator(t('shop-checkout')).isDisabled(), 'The reserved return fare cannot be spent');
    await page.locator(t('shop-leave')).click(); await page.locator(t('shop-discard-leave')).click(); await page.locator(map).waitFor();
    await settled(page); await page.locator(t('pin-ch2_sento')).click();
    assert.equal(await page.locator(t('map-go')).count(), 0, 'Paid outings cannot use the return fare');
    await reloadSave(page); assert.equal((await value(page)).money, 200);
    assert.equal((await value(page)).flags._ch2_region, 'widehanga');
  });
  for (const [label, viewport] of [['pc', {}], ['touch', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`morning-repeat-city-${label}`, async page => {
      await setup(page, { morning: { day: 22 } });
      const shortcut = page.locator(t('ch2-morning-repeat'));
      assert.match(await shortcut.innerText(), /前回と同じ街.*柚ヶ谷.*片道200円/);
      assert.match(await page.locator('.modal-body').innerText(), /帰りの切符代も200円必要/);
      await assertFits(page, t('ch2-morning-repeat'));
      assert.equal((await value(page)).money, 36000);
      await capture(page, `morning-repeat-city-${label}.png`);
      // Disable VN auto-advance on the synthetic ticket scene so an extra confirmation cannot pass unnoticed.
      await page.evaluate(async () => {
        const { hooks } = await import('./js/vn/engine.js');
        hooks.onEnter = id => { if (id === '__ch2_morning_train') __remake.vnTest.turbo = false; };
      });
      if (label === 'touch') await shortcut.tap();
      else await shortcut.click();
      await page.locator('.map[data-region="widehanga"]').waitFor();
      const after = await value(page);
      assert.equal(after.money, 35800);
      assert.equal(after.slot, 0);
      assert.equal(after.flags._ch2_last_yuzugaya_day, 22);
      assert(!(await page.evaluate(() => window.__dailyTrace)).includes('__ch2_morning_train'));
      if (label === 'pc') {
        await reloadSave(page);
        assert.equal((await value(page)).money, 35800);
      }
    }, viewport);
  }
  for (const [label, morning, notice, scene] of [
    ['fixed-night', { day: 23 }, /今夜の予定.*アフサール新作の試煙会/, '__ch2_morning_train'],
    ['unread-store', { day: 22, flags: { _ch2_read_remake_ch2_ageha_badday: false } }, /新しい話.*MELTY PUFF/, '__ch2_morning_train'],
    ['first-visit', { day: 22, flags: { _ch2_visited_ch2_c_station: false } }, /初めての利用.*C\.STATION/, '__ch2_morning_train'],
    ['unread-commute', { day: 22, flags: { _ch2_commute_regulars: false } }, /帰りの切符代も200円必要/, 'ch2_commute_morning_regulars'],
    ['day-story', { day: 22, flags: { _ch2_read_ch2_naru_lunch: false } }, /帰りの切符代も200円必要/, 'ch2_naru_lunch'],
    ['unread-lime', { day: 22, message: { id: 'qa_morning_lime', day: 22, chapter: 2, read: false,
      msg: { id: 'qa_morning_lime', sender: 'sumi', type: 'chat', messages: ['確認を頼む'], important: true } } },
    /LIMEに未読の用件/, '__ch2_morning_train'],
  ]) {
    await check(`morning-repeat-keeps-${label}`, async page => {
      await setup(page, { morning });
      assert.equal(await page.locator(t('ch2-morning-repeat')).count(), 0);
      assert.match(await page.locator('.modal-body').innerText(), notice);
      assert.equal((await value(page)).money, 36000);
      if (label === 'day-story') assert.equal((await value(page)).slot, 1);
      await page.locator(t('ch2-morning-city')).click();
      await page.locator('.map[data-region="widehanga"]').waitFor();
      assert((await page.evaluate(() => window.__dailyTrace)).includes(scene));
      assert.equal((await value(page)).money, 35800);
      if (label === 'fixed-night') {
        // Dismissing the daytime actions through ordinary rest still reaches the fixed city scene.
        await travelToCity(page, 'home');
        await act(page, 'rest');
        await go(page, 'rest');
        await page.waitForFunction(() => window.__dailyTrace.includes('ch2_kemuri_thermometer'));
      }
    });
  }
  await check('outbound-needs-both-fares-at-morning-choice-and-station', async page => {
    await setup(page, { money: 399 });
    assert.equal(await page.locator(t('ch2-morning-city')).count(), 0);
    assert.match(await page.locator('.modal-body').innerText(), /往復分が足りない/);
    await begin(page); await settled(page);
    await page.locator(t('station-open')).click();
    await page.locator(t('station-destination-widehanga')).click();
    assert.match(await page.locator('.map-info').innerText(), /片道 200円[\s\S]*帰りも200円必要（往復分が不足）/);
    assert(await page.locator(t('station-confirm')).isDisabled());
    assert.equal((await value(page)).money, 399);
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  await check('city-night-buys-one-return-ticket-and-wakes-at-home', async page => {
    await setup(page, { money: 5000 });
    await page.evaluate(() => Object.assign(__remake.state.flags, { _ageha_aquarium_introduced: true, _kumicho_sento_introduced: true }));
    await page.locator(t('ch2-morning-city')).click();
    await page.locator('.map[data-region="widehanga"]').waitFor();
    await act(page, 'ch2_aquarium');
    await go(page, 'ch2_sento');
    await page.locator(t('ch2-morning-home')).waitFor();
    const v = await value(page);
    assert.equal(v.day, 17); assert.equal(v.slot, 0); assert.equal(v.flags._ch2_region, 'home');
    assert.equal(v.money, 2800, '5000 - outbound 200 - aquarium 1000 - sento 800 - return 200');
    assert.equal((await page.evaluate(() => window.__dailyTrace)).filter(id => id === '__ch2_return_train').length, 1);
    assert(await page.evaluate(() => [...document.querySelectorAll('#bg > div.show')].some(n => n.style.backgroundImage.includes('bg_home'))));
    await page.locator(t('ch2-morning-home')).click(); await page.locator('.map[data-region="home"]').waitFor();
    await reloadSave(page); assert.equal((await value(page)).money, 2800, 'Reload does not buy a second return ticket');
  });
  // #5293: 第2章の SHISHARK は試煙会（DAY9）まで開店準備中の店先。昼は工事中で入れず、料金もかからない。
  await check('chapter-two-home-city-shishark-is-a-preparing-front-by-day', async page => {
    await setup(page); await begin(page); await settled(page);
    const before = await value(page);
    await page.locator(t('pin-shishark')).click();
    assert.equal(await page.locator(`${t('pin-shishark')}.off`).count(), 1, 'the preparing front is closed by day');
    assert.match(await page.locator('.map-info').getAttribute('aria-label'), /工事中/);
    assert.equal(await page.locator(t('map-go')).count(), 0, 'no map-go action before the night');
    const after = await value(page);
    assert.equal(after.money, before.money); assert.equal(after.slot, before.slot); assert(!after.met.samechan);
  });
  await check('chapter-two-home-city-shishark-is-visitable', async page => {
    // 試煙会を読んで店が開いた後（#5293）
    await setup(page, { flags: { _shishark_opened: true } }); await begin(page);
    await page.locator(t('pin-shishark')).waitFor();
    const before = await value(page);
    await act(page, 'shishark');
    const after = await value(page);
    assert.equal(after.money, before.money - 3000); assert.equal(after.slot, 1);
    assert(after.met.samechan); assert.equal(after.story.samechan, 1);
    assert((await page.evaluate(() => window.__dailyTrace)).includes('samechan_shop_first'));
  });

});
