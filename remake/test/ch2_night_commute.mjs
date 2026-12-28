// Actual commute/station/night-plan modules and calendar callback, with controlled VN/UI ports.
// No browser, player storage, or real LOAD.
import { hiyoriFirstMeetingReady } from "../js/core/axe-bar-discovery.js";
import { pickHomeRigId } from '../js/core/home-rig-pick.js';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const root = process.env.A1044_SOURCE_ROOT ? pathToFileURL(path.resolve(process.env.A1044_SOURCE_ROOT) + '/') : new URL('../../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const context = vm.createContext({});
let state, log, mode, saves, lastDialogue, morningChoice;
// #3097 PR-B: 行き帰りの電車の小品の台本。最後の節で入れるまでは空（従来の短い場面のまま）
const commuteDB = { dialogues: {} };
const reset = () => { state = { chapter: 2, day: 18, slot: 2, money: 1000, flags: { _ch2_region: 'widehanga', _ch2_preparation_started: true } }; log = []; mode = 'ok'; saves = 0; statePort.setExport('state', state); };
const statePort = new vm.SyntheticModule(['state','save'], function() { this.setExport('state', state); this.setExport('save', () => saves++); }, {context});
const ui = new vm.SyntheticModule(['setBg','modal','showScreen','toast'], function() {
  this.setExport('setBg', async () => { log.push('background'); });
  this.setExport('showScreen', () => {});
  this.setExport('toast', text => { log.push('toast:' + text); });
  this.setExport('modal', async options => {
    assert(morningChoice, 'Unexpected morning choice');
    return morningChoice(options);
  });
}, {context});
const playPort = new vm.SyntheticModule(['play'], function() { this.setExport('play', async d => {
  log.push(d.dialogue_id); lastDialogue = d;
  if (mode === 'throw') throw Error('controlled VN failure');
  if (mode === 'replace') { state = {...state, flags:{...state.flags}}; statePort.setExport('state', state); }
  return {cancelled: mode === 'cancel'};
}); }, {context});
const ports = new Map([['remake/js/core/state.js',statePort],['remake/js/core/ui.js',ui],['remake/js/vn/engine.js',playPort]]);
function fixed(names, values) { return new vm.SyntheticModule(names, function(){ for(const n of names) this.setExport(n,values[n]); },{context}); }
ports.set('remake/js/core/data.js', fixed(['bgUrl','DB'],{bgUrl:id=>id,DB:commuteDB}));
ports.set('remake/js/core/util.js', fixed(['el'],{el:node=>node}));
ports.set('remake/js/core/home-rig-pick.js',fixed(['pickHomeRigId'],{pickHomeRigId}));
ports.set('remake/js/core/city-locations.js',fixed(['CH2_CITY_NAME','HOME_CITY_NAME','HOME_CITY_READING'],{CH2_CITY_NAME:'柚ヶ谷',HOME_CITY_NAME:'地元',HOME_CITY_READING:'じもと'}));
ports.set('remake/js/core/rules.js',fixed(['TOURNAMENT_DAY'],{TOURNAMENT_DAY:99}));
ports.set('remake/js/core/chapter-clock.js',fixed(['chapterDay','atChapterFinalDay'],{chapterDay:s=>s.day,atChapterFinalDay:s=>s.day>=99}));
async function moduleAt(p) {
  if(ports.has(p)) return ports.get(p);
  assert(['remake/js/chapters/ch2-commute.js','remake/js/daily/station-travel.js','remake/js/core/travel-budget.js','remake/js/daily/night-events.js'].includes(p),p);
  const m=new vm.SourceTextModule(read(p),{context}); ports.set(p,m);
  await m.link(spec=>moduleAt(path.posix.normalize(path.posix.join(path.posix.dirname(p),spec)))); return m;
}
const commute=await moduleAt('remake/js/chapters/ch2-commute.js'); await commute.evaluate();
const nights=await moduleAt('remake/js/daily/night-events.js'); await nights.evaluate();
const prep=read('remake/js/chapters/ch2-preparation.js');
const hook=prep.match(/beforeNightEvent: ([\s\S]*?),\n    startNextDay:/);
const beforeNight=hook ? vm.runInNewContext('('+hook[1]+')',{allSpots:()=>[{id:'tonari'},{id:'naru'},{id:'adam'},{id:'minto'},{id:'ch2_c_station',region:'widehanga'}],returnCityHome:commute.namespace.returnCityHome}) : undefined;
const calendar=read('remake/js/daily/calendar.js');
const start=calendar.indexOf('async (ev) => {',calendar.indexOf('async function endDay('));
const end=calendar.indexOf('\n  });',start);
assert(start>0 && end>start);
const callbackContext=vm.createContext({ chapterDef:{beforeNightEvent:beforeNight}, bannersIdle:async()=>{}, rested:false, returnedToTonari:false, beat:async()=>log.push('beat') });
vm.runInContext('const callback = ('+calendar.slice(start,end)+'\n  });',callbackContext);
async function run(pin) {
  // Getter keeps LOAD owner replacement visible to the actual calendar callback.
  Object.defineProperty(callbackContext,'state',{configurable:true,get:()=>state});
  const ev={id:'fixture-'+pin,pin,schedule:'fixed',beat:'destination',run:async()=>{log.push('event:'+pin); assert.equal(state.flags._ch2_region,pin==='ch2_c_station'?'widehanga':'home');}};
  await nights.namespace.runNightPlan({[state.day]:ev},callbackContext.callback || vm.runInContext('callback',callbackContext));
}
reset(); await run('tonari'); assert(log.indexOf('__ch2_return_train')<log.indexOf('beat')); assert.equal(state.money,800); assert.equal(saves,2);
await commute.namespace.returnCityHome(); assert.equal(state.money,800); assert.equal(log.filter(x=>x==='__ch2_return_train').length,1);
reset(); await run('ch2_c_station'); assert.equal(state.money,1000); assert(!log.includes('__ch2_return_train')); await commute.namespace.returnCityHome(); assert.equal(state.money,800);
for(const failure of ['cancel','throw','replace']) { reset(); mode=failure; await assert.rejects(run('naru')); assert(!log.includes('event:naru')); assert(!state.flags._night_event_day); assert.equal(state.money,800); }
reset(); Object.assign(state, { money: 199, stamina: 80 });
await run('tonari');
const walkNotice = log.findIndex(entry => entry.startsWith('toast:歩いて'));
assert(walkNotice >= 0 && walkNotice < log.indexOf('event:tonari'));
assert(!log.includes('__ch2_return_train'));
assert.deepEqual([state.money, state.stamina, state.slot, state.flags._ch2_region], [199, 40, 2, 'home']);
assert.equal(await commute.namespace.returnCityHome(), true);
assert.equal(state.stamina, 40);
assert.equal(log.filter(entry => entry.startsWith('toast:歩いて')).length, 1);
for (const chapter of [3, 4, 5]) {
  reset(); Object.assign(state, { chapter, money: 0, stamina: 0 });
  if (chapter < 5) state.flags[`_ch${chapter}_prep`] = { startDay: state.day, departed: false };
  assert.equal(await commute.namespace.returnCityHome(), true);
  assert.deepEqual([state.money, state.stamina, state.slot, state.flags._ch2_region], [0, 0, 2, 'home']);
  assert.equal(saves, 1);
  assert(!log.includes('__ch2_return_train'));
}
const intro=JSON.parse(read('data/dialogue/remake_ch2.json')).dialogues.find(d=>d.dialogue_id==='remake_ch2_departure').lines.map(l=>l.text||'').join('\n');
assert.match(intro,/約束を果たしてから 数日がたった朝/); assert.doesNotMatch(intro,/優勝の翌朝|昨日の採点表|電車に乗った/);
console.log(JSON.stringify({groups:6,scope:'actual commute/station/night-plan modules + actual calendar callback; controlled VN/UI, no browser or real LOAD',passed:['home event after return','one fare after repeated return','city event stays in city until homecoming','cancel/throw/owner replacement stops event','insufficient fare walks home once, including at zero stamina in chapters 3–5','departure chronology']},null,2));

// Run the actual calendar entry, night, sleep and morning functions together.
// Chapter 2's delivery checkpoint and chapter 1's ordinary evening must use the same order.
const runDailySource = calendar.slice(calendar.indexOf('export async function runDaily('), calendar.indexOf('\nasync function morning()')).replace('export ', '');
const morningSource = calendar.slice(calendar.indexOf('async function morning()'), calendar.indexOf('\n/** HUD'));
const nightSource = calendar.slice(calendar.indexOf('async function endDay('));
// #2213 B01: 配達はその日の行動枠の後（帰り道）に確認する。実 dueDelivery で、第2章・配達期間外は割り込まないことを通す。
const dueDeliverySource = calendar.slice(calendar.indexOf('function dueDelivery('), calendar.indexOf('\nasync function deliver('));
for (const chapter of [1, 2]) for (const weather of ['sun', 'rain']) {
  const trace = [], snapshots = [];
  const fixture = { chapter, day: 15, slot: 2, stamina: 60, money: 1000, flags: { _morning_15: true }, visitedDay: {} };
  const stop = new Error('morning destination reached');
  const env = {
    state: fixture, config: {}, hiyoriFirstMeetingReady,
    chapterDay: s => s.day - 14, TOURNAMENT_DAY: 14, SLEEP_RECOVERY: 14, DELIVERY_LAST_DAY: 4,
    save: () => { snapshots.push(structuredClone(fixture)); trace.push('save:' + fixture.day); },
    showReelNow: async () => {}, syncSamechanKnowledge() {}, syncNightQueue() {}, expireInvitations() {},
    initHud() {}, showHud() {}, setPhoneBadge() {}, unreadCount: () => 0, phoneButton() {}, openStatus() {}, openMenu() {},
    briefDeliveryBatch: async () => true, reportDeliveryBatch: async () => null,
    restingToday: () => false, bannersIdle: async () => {},
    needsLowStaminaPrompt: () => false,
    runNightPlan: async () => { trace.push('night'); return 0; },
    maybeConfession: async () => { trace.push('confession'); return false; },
    strainMorning: () => 0, maybeStrainTalk: async () => false, maybeStrainReunion: async () => false, // すれ違い（恋人の裏の数値）は remake/test/lover_strain.mjs。この検査では動かない
    play: async id => { trace.push(id); return {}; }, beat() {},
    showSumiRigAtHome: async () => { trace.push('rig-homecoming'); return false; },
    runHomeShisha: async () => { trace.push('home-shisha'); return false; },
    presentNight: async () => { trace.push('night-growth'); return null; },
    takeChapterBoardNotice: () => null, chapterBoardCards: () => [], respecMapNotice: () => "", // 章はじめの盤の知らせ（#1801 C10）。盤が無効な時と同じく何もしない
    conditionForRatio: () => ({ health: 'healthy' }), staminaRatio: () => fixture.stamina / 100,
    addStamina: n => { fixture.stamina += n; trace.push('recovery'); },
    daysLeft: () => 28 - fixture.day, updateHud() {},
    refreshWeather: () => trace.push('weather:' + fixture.day),
    bgUrl: (id, time) => `${id}:${time}`, setBg: bg => trace.push(bg),
    dayTurn: async wake => { trace.push('dawn'); const data = await wake(); assert.equal(data.weather, weather); },
    fadeBlack: async wake => wake(), isRainy: () => weather === 'rain', weatherOf: () => weather, tomorrowForecast: () => null,
    presentSleepRecovery: async ({ before, after }) => { assert.equal(before, 60); assert.equal(after, 74); trace.push('recovery-ui'); },
    playBgm: bgm => trace.push(bgm), dayCard: async () => { throw Error('Duplicate morning DAY card'); },
    deliverMorning: () => { trace.push('lime'); return 1; }, pushNotice: () => trace.push('notice'),
  };
  const ctx = vm.createContext(env);
  vm.runInContext('let chapterDef, onQuit, queuedLimeSender, dawnShownDay; const fixedNight = () => false;\n' + runDailySource + dueDeliverySource + morningSource + nightSource, ctx);
  await assert.rejects(ctx.runDaily({ startNextDay: chapter === 2, untilDay: 28, nightEvents: {},
    beforeHomecoming: async () => trace.push('return-home'),
    morningDeparture: async () => { if (fixture.day === 16) throw stop; },
  }), error => error === stop);
  assert.equal(fixture.day, 16); assert.equal(fixture.slot, 0); assert.equal(fixture.stamina, 74); assert.equal(fixture.money, 1000);
  assert.deepEqual(trace.filter(x => !x.startsWith('save:')), [
    // 帰り道の前に店の曲を止めて街の曲へ（店の曲を家に持ち帰らない）
    // サメちゃんとの初対面は帰り道ではなく、第2章の地図の店先で読む（#5293）ので、帰り道に遭遇は挟まない
    'night', 'confession', 'return-home', chapter === 2 ? 'bgm_yuzugaya' : 'kansetsu_shomei_to_black_coffee', 'remake_homecoming_0', 'rig-homecoming', 'home-shisha',
    'night-growth', 'dawn', 'recovery', 'weather:16', 'bg_home:day', 'recovery-ui',
    'weather:16', chapter === 2 ? 'bgm_yuzugaya' : 'kansetsu_shomei_to_black_coffee', 'lime', 'notice', // 朝の曲: 第2章は柚ヶ谷
  ]);
  assert.equal(trace.filter(x => x === 'lime').length, 1);
  assert(snapshots.some(s => s.day === 15 && s.stamina === 60), 'Night checkpoint precedes sleep');
  assert(snapshots.some(s => s.day === 16 && !s.flags._morning_16 && s.stamina === 74), 'Sleep is saved before morning delivery');
  assert(snapshots.some(s => s.day === 16 && s.flags._morning_16 && s.stamina === 74), 'Morning completion is saved');
  if (chapter === 1 && weather === 'sun') {
    Object.assign(fixture, { day: 15, slot: 2, stamina: 60, flags: { _morning_15: true } });
    trace.length = 0;
    ctx.showSumiRigAtHome = async () => {
      ctx.state = structuredClone(fixture); // D03表示中に別のSAVEへ切替
      ctx.state.money = 4321;
      return false;
    };
    await ctx.runDaily({ untilDay: 16, nightEvents: {} });
    assert.equal(ctx.state.day, 15, 'LOAD後に旧日付を進めない');
    assert.equal(ctx.state.stamina, 60, 'LOAD後に旧日の睡眠回復を適用しない');
    assert(!trace.includes('home-shisha') && !trace.includes('dawn'));
  }
}
console.log('PASS: chapter 1 / chapter 2 actual calendar night → home → sleep → autosave → weather/BGM/LIME, once each (sun/rain)');

// Actual chapter controller: finish the mandatory report before entering the shared calendar.
const chapterSource = read('remake/js/chapters/ch2.js');
const dayOneSource = chapterSource.slice(chapterSource.indexOf('async function continueDayOne()'), chapterSource.indexOf('\nfunction greetingWithoutFarewell('));
for (const stage of ['tonari', 'complete']) {
  const scenes = [], progress = { stage }, fixture = { slot: 1, money: 1000, flags: { _ch2_deliveries: { accepted: true, reported: stage === 'complete' } } };
  const ctx = vm.createContext({
    session: {}, current: () => true, state: fixture, progress: () => progress,
    bgUrl: () => 'tonari:night', scene: async id => { scenes.push(id); return true; }, save() {},
    checkpoint: async stage => { progress.stage = stage; },
    continuePreparation: async () => { scenes.push('shared-calendar'); assert(fixture.flags._ch2_deliveries.reported); },
  });
  vm.runInContext(dayOneSource, ctx);
  await ctx.continueDayOne();
  assert.deepEqual(scenes, stage === 'tonari' ? ['remake_ch2_day1_night', 'shared-calendar'] : ['shared-calendar']);
  assert.equal(fixture.money, 1000);
}
console.log('PASS: initial report and legacy complete checkpoint automatically enter shared calendar');

// #1925: actual calendar invitation paths + actual commute/station/fare logic.
// UI, meeting VN and reward presentation are controlled; LOAD is owner replacement.
const invitations = new vm.SourceTextModule(read('remake/js/daily/invitations.js'), { context });
// 誘いの交通費（柚ヶ谷の映画）は実際の運賃を読む。ほかの依存は無い
await invitations.link(spec => spec === '../core/travel-budget.js' ? moduleAt('remake/js/core/travel-budget.js') : (() => { throw Error('Unexpected invitation import: ' + spec); })());
await invitations.evaluate();
const invitationHook = prep.match(/beforeInvitation: ([\s\S]*?),\n    mapOptions:/);
assert(invitationHook, 'Chapter 2 connects invitation travel');
// 第2章の面会の前の移動は ch2-commute.js の travelToLocalInvitation（地元の店なら帰路、柚ヶ谷の映画なら往路）
const beforeInvitation = vm.runInNewContext('(' + invitationHook[1] + ')', { returnCityHome: commute.namespace.returnCityHome, travelToLocalInvitation: commute.namespace.travelToLocalInvitation });
const takeSource = calendar.slice(calendar.indexOf('async function takeAction()'), calendar.indexOf('\nasync function performSpotAction('));
const invitationSource = calendar.slice(calendar.indexOf('function postponeUnaffordableInvitation('), calendar.indexOf('\nfunction cancelSamechanAppointment('));
const endSource = calendar.slice(calendar.indexOf('async function endDay('), calendar.indexOf('\nasync function advanceDay('));
const appointmentStop = new Error('appointment finished');
const rewardTrace = [];
const homeSpots = [{ id: 'tonari' }, { id: 'naru' }, { id: 'adam' }, { id: 'minto' }];
const citySpot = { id: 'ch2_ageha', charId: 'ageha', region: 'widehanga' };
let restedForInvite = false;
let meetingCancelled = false;
const invitationContext = vm.createContext({
  chapterDef: { nightEvents: {}, beforeInvitation, spotById: id => id === citySpot.id ? citySpot : null },
  ...Object.fromEntries(Object.keys(invitations.namespace).map(key => [key, invitations.namespace[key]])),
  DB: { lime: [] }, spotById: id => homeSpots.find(spot => spot.id === id),
  syncNightQueue() {}, expireInvitations() {}, fixedNight() {},
  invitationReadBeforeMeeting: () => null, staminaGuard: async () => true,
  spendableMoney: s => s.money - (s.flags._ch2_region === 'widehanga' ? 200 : 0),
  CHAR_STAT: { hiyori: 'charm', ageha: 'sense' },
  isFriendEvent: () => false, isFinaleEvent: () => false, afterStory: async () => {},
  gainAffinity: (id, amount) => rewardTrace.push(`affinity:${id}:${amount}`),
  play: async () => { log.push('meeting:' + state.flags._ch2_region); return { cancelled: false }; },
  addMoney: (n, { shishaShop = false } = {}) => {
    state.money += n;
    if (shishaShop) state.shishaShopSpend -= n;
  },
  addStamina: n => { state.stamina += n; },
  playHiyoriHangout: async () => { log.push('meeting:' + state.flags._ch2_region); return !meetingCancelled; },
  consultLessons: async () => [], // 心得の盤の授業の相談（SBD70）。盤が無効な時と同じく何もしない
  takeChapterBoardNotice: () => null, chapterBoardCards: () => [], respecMapNotice: () => "", // 章はじめの盤の知らせ（#1801 C10）
  bgRef: id => id, VISIT_BG: { hiyori: 'shop' },
  completeInvitation: inv => rewardTrace.push('complete:' + inv.sender),
  holdActionSave: () => () => {},
  paidAction: async fn => { rewardTrace.push('paidAction'); const value = await fn(); if (value) rewardTrace.push('reward'); return { value, spent: 1 }; },
  invitationExp: inv => ({ key: inv.sender, person: inv.sender }),
  afterAction: async () => { rewardTrace.push('afterAction'); },
  save: () => saves++, restingToday: () => restedForInvite,
  runNightPlan: async () => 0, bannersIdle: async () => {}, beat: async () => log.push('beat'),
  needsLowStaminaPrompt: () => false,
  maybeConfession: async () => { throw appointmentStop; },
  maybeStrainTalk: async () => false, maybeStrainReunion: async () => false,
});
Object.defineProperty(invitationContext, 'state', { configurable: true, get: () => state });
const invitationStats = fixed(['earnStat'], { earnStat: (key, amount) => rewardTrace.push(`stat:${key}:${amount}`) });
await invitationStats.link(() => {}); await invitationStats.evaluate();
vm.runInContext(takeSource + '\n' + invitationSource + '\n' + endSource, invitationContext, {
  importModuleDynamically: async spec => { assert.equal(spec, '../core/stats.js'); return invitationStats; },
});
function resetInvite({ region = 'widehanga', spot = 'minto', late = false } = {}) {
  reset(); rewardTrace.length = 0; restedForInvite = late === 'rest';
  meetingCancelled = false;
  Object.assign(state, { day: 22, slot: late ? 2 : 1, money: 10000, stamina: 80, visitedDay: {}, inbox: [], shishaShopSpend: 0 });
  state.flags._ch2_region = region;
  state.pendingInvite = { event: '__hiyori_shop__', sender: 'hiyori', visitSpot: spot, day: 22, slot: 1,
    ...(late === 'close' ? { afterClose: true, queuedAfterClose: true } : {}) };
}
for (const late of [false, 'close', 'rest']) {
  resetInvite({ region: 'home', late });
  const pending = state.pendingInvite, slot = state.slot;
  meetingCancelled = true;
  await (late ? invitationContext.endDay() : invitationContext.takeAction());
  assert.equal(state.pendingInvite, pending); assert.equal(state.slot, slot);
  assert.equal(state.money, 10000); assert.equal(state.stamina, 80);
  assert.equal(state.shishaShopSpend, 0);
  assert.deepEqual(rewardTrace, ['paidAction']);
  meetingCancelled = false;
  await runInvite(late);
  assert.equal(state.pendingInvite, null); assert.equal(state.money, 7000); assert.equal(state.stamina, 70);
  assert.equal(state.shishaShopSpend, 3000);
}
async function runInvite(late = false) {
  if (late) await assert.rejects(invitationContext.endDay(), error => error === appointmentStop);
  else await invitationContext.takeAction();
}
for (const late of [false, 'close', 'rest']) {
  resetInvite({ late });
  await runInvite(late);
  assert(log.indexOf('__ch2_return_train') < log.indexOf('meeting:home'));
  assert.equal(state.money, 6800); assert.equal(state.stamina, 70); assert.equal(state.slot, 2);
  assert.equal(state.visitedDay.minto, 22); assert.equal(state.pendingInvite, null);
  assert.equal(state.flags._invitation_visit_minto, '2:22');
  assert.deepEqual(rewardTrace, ['paidAction', 'stat:charm:1', 'complete:hiyori', 'reward', 'afterAction']);
  await commute.namespace.returnCityHome();
  assert.equal(state.money, 6800); assert.equal(log.filter(x => x === '__ch2_return_train').length, 1);
}
for (const [region, spot, expected] of [['home', 'minto', 'home']]) {
  resetInvite({ region, spot }); await runInvite();
  assert(!log.includes('__ch2_return_train')); assert(log.includes('meeting:' + expected));
  assert.equal(state.money, 7000); assert.equal(state.slot, 2); assert.equal(state.stamina, 70);
  assert.deepEqual(rewardTrace, ['paidAction', 'stat:charm:1', 'complete:hiyori', 'reward', 'afterAction']);
}
// The real after-close Ageha invitation has no store spot; do not infer a home venue.
resetInvite({ late: 'close' });
const agehaMessage = JSON.parse(read('data/lime_messages.json')).messages.find(m => m.id === 'lime_outing_ageha_1');
assert(agehaMessage?.after_close);
state.inbox.push({ id: agehaMessage.id, msg: agehaMessage });
state.pendingInvite = { originId: agehaMessage.id, sender: 'ageha', event: agehaMessage.accept_event,
  day: 22, slot: 1, afterClose: true, queuedAfterClose: true };
await runInvite('close');
assert(!log.includes('__ch2_return_train')); assert(log.includes('meeting:widehanga'));
assert.equal(state.money, 7000); assert.equal(state.slot, 2); assert.equal(state.stamina, 70);
assert.deepEqual(rewardTrace, ['paidAction', 'affinity:ageha:10', 'stat:sense:1', 'complete:ageha', 'reward', 'afterAction']);
resetInvite({ spot: citySpot.id });
await invitationContext.travelToInvitation(state.pendingInvite);
assert.equal(state.flags._ch2_region, 'widehanga'); assert.equal(state.money, 10000);
for (const late of [false, 'close', 'rest']) for (const failure of ['cancel', 'throw', 'replace']) {
  resetInvite({ late }); const old = state, pending = state.pendingInvite, slot = state.slot;
  mode = failure;
  await assert.rejects(late ? invitationContext.endDay() : invitationContext.takeAction(),
    error => /中断|controlled VN failure/.test(error.message));
  assert(!log.some(x => x.startsWith('meeting:'))); assert(!log.includes('beat'));
  assert.equal(old.slot, slot); assert.equal(old.stamina, 80); assert.equal(old.money, 9800);
  assert.equal(old.pendingInvite, pending); assert.equal(Object.keys(old.visitedDay).length, 0);
  assert(!old.flags._private_night_day); assert.deepEqual(rewardTrace, []);
  assert.equal(state.money, 9800); assert.equal(state.slot, slot); assert.equal(state.pendingInvite, pending);
  // Saved arrival keeps the promise pending; retry resumes without a second fare.
  mode = 'ok'; await runInvite(late);
  assert.equal(state.money, 6800); assert.equal(state.stamina, 70); assert.equal(state.pendingInvite, null);
  assert.equal(log.filter(x => x === '__ch2_return_train').length, 1);
  assert.deepEqual(rewardTrace, ['paidAction', 'stat:charm:1', 'complete:hiyori', 'reward', 'afterAction']);
}
resetInvite(); Object.assign(state, { money: 100, stamina: 20 });
const walkingAppointment = state.pendingInvite;
await invitationContext.travelToInvitation(walkingAppointment);
assert.deepEqual([state.money, state.stamina, state.slot, state.flags._ch2_region], [100, 0, 1, 'home']);
assert.equal(state.pendingInvite, walkingAppointment);
assert.deepEqual(rewardTrace, []);
assert.equal(saves, 1);
resetInvite(); const unknown = { event: 'private_unknown', sender: 'hiyori', slot: 1 };
state.pendingInvite = unknown;
await invitationContext.travelToInvitation(unknown);
assert.equal(state.flags._ch2_region, 'widehanga'); assert.equal(state.money, 10000);
console.log('PASS: #1925 actual normal/after-close/rest invitation paths return before meeting; home/city/unknown venues; one fare, one action/reward; cancel/error/LOAD stops meeting and retry avoids duplicate fare');

// #3097 PR-B: 行き帰りの電車の小品（実 ch2-commute.js）。朝の上り・夜の下りの順に交互に一本ずつ、一日一本まで。第2章だけ。
// 切符の一文はそのまま先頭に残し、運賃・保存の流れは変えない。台本の末尾の旗で次へ進む（ここでは再生の代わりに旗を立てる）。
{
  const cityScenes = JSON.parse(read('data/dialogue/ch2_city.json')).dialogues;
  const { COMMUTE_SCENES, commuteSceneDue } = commute.namespace;
  for (const scene of COMMUTE_SCENES) {
    const dlg = cityScenes.find(d => d.dialogue_id === scene.id);
    assert(dlg?.lines?.length, `${scene.id} exists`);
    assert(JSON.stringify(dlg).includes(`"${scene.flag}"`), `${scene.id} records ${scene.flag} at its end`);
    assert(!/大会|本番|県大会|優勝|審査|味/.test(JSON.stringify(dlg)), `${scene.id}: any day of the preparation, before or after the taste trouble`);
    commuteDB.dialogues[scene.id] = dlg;
  }
  assert.equal(COMMUTE_SCENES.map(scene => scene.leg).join(), 'morning,return,morning,return,morning,return,morning,return,morning,return');
  const { CH2_COMMUTE_IDS } = await import(new URL('remake/js/chapters/ch2-city-data.js', root));
  assert.equal(COMMUTE_SCENES.map(scene => scene.id).join(), CH2_COMMUTE_IDS.join(), 'the chapter 2 loader publishes every commute scene');
  const readTo = n => Object.fromEntries(COMMUTE_SCENES.slice(0, n).map(scene => [scene.flag, true]));
  // 朝: 並びの最初の一本。台本が無ければ出さない。第2章の外では出さない
  assert.equal(commuteSceneDue({ chapter: 2, day: 18, flags: {} }, 'morning', commuteDB.dialogues), 'ch2_commute_morning_regulars');
  assert.equal(commuteSceneDue({ chapter: 2, day: 18, flags: {} }, 'return', commuteDB.dialogues), null, 'the next one is a morning scene');
  assert.equal(commuteSceneDue({ chapter: 2, day: 18, flags: {} }, 'morning', {}), null);
  for (const chapter of [1, 3, 4, 5]) assert.equal(commuteSceneDue({ chapter, day: 18, flags: {} }, 'morning', commuteDB.dialogues), null, `chapter ${chapter}`);
  // 帰り: 実 returnCityHome。切符の一文の後に小品を読み、運賃は一回だけ
  reset(); Object.assign(state.flags, readTo(1));
  await commute.namespace.returnCityHome();
  assert.equal(lastDialogue.dialogue_id, 'ch2_commute_return_tonari');
  assert.match(lastDialogue.lines[0].text, /柚ヶ谷の駅で、地元へ戻る片道切符を200円で買った。/);
  assert.equal(lastDialogue.lines.length, commuteDB.dialogues.ch2_commute_return_tonari.lines.length + 1);
  assert.equal(state.money, 800); assert.equal(state.flags._ch2_commute_day, 18); assert.equal(state.flags._ch2_region, 'home');
  // 昼の約束へ向かうために地元へ戻る時（slot 0）は、夜の電車の小品を読まない
  reset(); Object.assign(state.flags, readTo(1)); state.slot = 0;
  await commute.namespace.returnCityHome(); assert.equal(lastDialogue.dialogue_id, '__ch2_return_train');
  assert.equal(state.flags._ch2_commute_day, undefined);
  // 同じ日の二本目は出さない（朝に読んだ日の帰りは、いつもの短い場面）
  reset(); Object.assign(state.flags, readTo(1), { _ch2_commute_day: 18 });
  await commute.namespace.returnCityHome();
  assert.equal(lastDialogue.dialogue_id, '__ch2_return_train');
  assert.equal(lastDialogue.lines.map(line => line.speaker).join(), ',hajime');
  assert.equal(commuteSceneDue({ ...state, day: 19 }, 'morning', commuteDB.dialogues), null, 'tonari scene is still next');
  // 八本を読み終えたら、いつもの短い場面に戻る。第5章の帰り道にも出さない
  reset(); Object.assign(state.flags, readTo(COMMUTE_SCENES.length));
  await commute.namespace.returnCityHome(); assert.equal(lastDialogue.dialogue_id, '__ch2_return_train');
  reset(); state.chapter = 5;
  await commute.namespace.returnCityHome(); assert.equal(lastDialogue.dialogue_id, '__ch2_return_train');
  assert.equal(state.flags._ch2_commute_day, undefined);
  // 小品の途中で閉じたら帰宅しない（従来と同じ）。台本の旗は立たないので、次の帰りに読み直す
  reset(); Object.assign(state.flags, readTo(1)); mode = 'cancel';
  assert.equal(await commute.namespace.returnCityHome(), false); mode = 'ok';
  assert(!state.flags._ch2_commute_tonari);
  // 地元の翌朝は選択なし。昼に駅から柚ヶ谷へ向かうと、確定済みの運賃を使って朝の小品を読む。
  reset(); state.slot = 0;
  Object.assign(state.flags, { _ch2_region: 'home', _ch2_stay_local_since: 17 });
  await commute.namespace.chooseMorningCity();
  assert.deepEqual(log, []); assert.equal(state.flags._ch2_morning_departed, 18);
  state.flags._ch2_region = 'widehanga'; state.money -= 200; // 駅で精算済み
  await commute.namespace.readMorningStationCommute({ to: 'widehanga' });
  await commute.namespace.readMorningStationCommute({ to: 'widehanga' });
  assert.deepEqual(log, ['ch2_commute_morning_regulars']);
  assert.match(lastDialogue.lines[0].text, /片道切符を200円で買い/);
  assert.equal(state.money, 800); assert.equal(state.slot, 0);
  // 窓の写真は、つむぎと連絡先を交換している時だけ送る。後日の LIME は送った時だけ届く
  const windowScene = commuteDB.dialogues.ch2_commute_return_window;
  const photo = windowScene.lines.find(line => line.type === 'condition');
  assert.equal(photo.condition_type, 'contact'); assert.equal(photo.char_id, 'tsumugi');
  assert(JSON.stringify(windowScene.branches[photo.next_true]).includes('"_ch2_commute_window_sent"'));
  assert(!JSON.stringify(windowScene.branches[photo.next_false]).includes('_ch2_commute_window_sent'));
  const limes = JSON.parse(read('data/lime_messages.json')).messages;
  for (const [id, sender, flag] of [['lime_ch2_sumi_commute_tonari', 'sumi', '_ch2_commute_tonari'], ['lime_ch2_tsumugi_train_window', 'tsumugi', '_ch2_commute_window_sent']]) {
    const lime = limes.find(m => m.id === id);
    assert.equal(lime?.sender, sender); assert.equal(lime.chapter, 2);
    assert.equal(lime.trigger_condition, 'flag'); assert.equal(lime.trigger_flag, flag);
  }
}
console.log('PASS: #3097 PR-B commute scenes alternate morning/return, one a day, chapter 2 only, after the ticket line with one fare; the photo LIME needs a contact');

// #3947: Confirm the shortcut at the actual choice boundary with the exact round-trip budget.
function repeatMorning(flags = {}) {
  reset();
  Object.assign(state, { slot: 0, money: 400 });
  for (const { flag } of commute.namespace.COMMUTE_SCENES) state.flags[flag] = true;
  Object.assign(state.flags, { _ch2_region: 'home', _ch2_last_yuzugaya_day: 17, ...flags });
}
const choose = commute.namespace.chooseMorningCity;
repeatMorning();
morningChoice = ({ body, options }) => {
  assert.match(body, /帰りの切符代も200円必要/);
  assert.equal(state.money, 400);
  const shortcut = options.find(option => option.test === 'ch2-morning-repeat');
  assert.match(shortcut.label, /前回と同じ街.*片道200円/);
  return shortcut.value;
};
await choose();
await choose();
assert.deepEqual(log, ['background']);
assert.equal(saves, 1);
assert.equal(state.flags._ch2_last_yuzugaya_day, 18);
assert.equal(state.flags._ch2_morning_departed, 18);
assert.equal(state.flags._ch2_region, 'widehanga');
assert.equal(state.money, 200);
assert.equal(state.slot, 0);

for (const [flags, notices, scene] of [
  [{ _ch2_last_yuzugaya_day: undefined }, [], '__ch2_morning_train'],
  [{ _ch2_last_yuzugaya_day: 16 }, [], '__ch2_morning_train'],
  [{}, ['今夜の予定は「試煙会」。'], '__ch2_morning_train'],
  [{ _ch2_commute_regulars: false }, [], 'ch2_commute_morning_regulars'],
]) {
  repeatMorning(flags);
  morningChoice = ({ body, options }) => {
    if (notices.length) assert(body.includes(notices[0]));
    assert(!options.some(option => option.test === 'ch2-morning-repeat'));
    return options.find(option => option.test === 'ch2-morning-city').value;
  };
  await choose(() => notices);
  assert.deepEqual(log, ['background', scene]);
  assert.equal(state.money, 200);
}
repeatMorning();
state.money = 399;
morningChoice = ({ options }) => {
  assert(!options.some(option => option.value === 'widehanga'));
  return 'home';
};
await choose();
assert.equal(state.money, 399);
assert.equal(state.flags._ch2_last_yuzugaya_day, 17);

repeatMorning();
morningChoice = () => {
  state = structuredClone(state);
  statePort.setExport('state', state);
  return 'widehanga';
};
await choose();
assert.equal(state.money, 400);
assert.equal(state.flags._ch2_region, 'home');
assert.equal(saves, 0);
console.log('PASS: #3947 repeat city confirms once, preserves the fare and slot, and keeps first visits and unread scenes on the ordinary route');
