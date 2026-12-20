// Actual catering/model/daily modules, with rendering and unrelated chapter dependencies replaced.
// node --experimental-vm-modules remake/test/ch5_catering_integration.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../js');
const original = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch5_catering.json', import.meta.url), 'utf8'));
const origin = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch5_catering_origin.json', import.meta.url), 'utf8'));
const DB = { dialogues: Object.fromEntries([...original.dialogues, ...origin.dialogues].map(d => [d.dialogue_id, d])) };
const context = vm.createContext({ console });
const callbacks = new Map(), notices = [], messages = [], modals = [];
let current, choices = [], playing = [], saved = 0, scenes = [], onModal, onPlay;
const fresh = () => ({ chapter: 5, day: 42, slot: 0, phase: 'daily', money: 1000, stamina: 100, kujiTickets: 0,
  flags: { _intro_ch5_catering_business: true, _ch5: { startDay: 40, part: 'free' }, _ch2_region: 'home' }, inbox: [] });
const noop = () => {};
const reset = () => { current = fresh(); stateModule.setExport('state', current); choices = []; playing = []; messages.length = 0;
  notices.length = 0; modals.length = 0; saved = 0; scenes = []; onModal = onPlay = null; };
const values = {
  shishaStamina: (await import('../js/core/growth-effects.js')).shishaStamina,
  DB, save: () => saved++, timeOfDay: () => current.slot ? 'night' : 'day', sceneBg: ref => ({ url: ref }),
  modal: async data => { modals.push(data); onModal?.(); return choices.shift(); }, setBg: async () => {},
  toast: text => notices.push(text), play: async id => { scenes.push(id); onPlay?.(); return playing.length ? playing.shift() : {}; },
  readDialogues: async () => DB.dialogues,
  addMoney: n => { current.money = Math.min(9999999, current.money + n); },
  addStamina: n => { current.stamina += n; }, earnStat: noop,
  grantKujiTickets: n => (current.kujiTickets += n, n),
  registerLimeReplyAction: (name, fn) => callbacks.set(name, fn),
  deliverLimeMessage: msg => { messages.push(msg); current.inbox.push({ id: msg.id, day: current.day, msg, read: false, log: [] }); },
  chapterFiveFreeRemaining: () => [{ id: 'ch5_tsumugi_serving', location: 'tonari' }],
  chapterFiveRead: () => true, chapterFiveProgress: () => current.flags._ch5,
  chapterFivePrepPending: () => current.flags._ch5.read?.ch5_free_tonari_practice === true,
  canAffordChapterFivePrepTrial: () => true,
  chapterFiveTonariTalks: () => [], noteShopStamp: noop, allSpots: () => [], chapterFiveShops: () => [], chapterFiveTokyoPin: () => null, chapterFiveDubaiPin: () => null,
  inTokyo: () => current.flags._ch2_region === 'tokyo', inDubai: () => current.flags._ch2_region === 'dubai',
  tokyoNight: async () => {}, dubaiNight: async () => {}, returnCityHome: async () => {},
  TOKYO_SPOTS: [], DUBAI_SPOTS: [], CITY_SHOP: {}, MAP: {}, CH5_PREP_TRIALS: [],
};
const stateModule = new vm.SyntheticModule(['state', 'save', 'timeOfDay'], function () {
  this.setExport('state', current); this.setExport('save', values.save); this.setExport('timeOfDay', values.timeOfDay);
}, { context });
current = fresh();
const modules = new Map();
const real = new Set(['chapters/ch5-catering-origin.js', 'chapters/ch5-catering-model.js', 'chapters/ch5-catering.js', 'chapters/ch5-daily.js', 'daily/tsumugi-schedule.js']);
async function load(rel) {
  if (modules.has(rel)) return modules.get(rel);
  let source = fs.readFileSync(path.join(root, rel), 'utf8');
  if (rel === 'chapters/ch5-daily.js') source += '\nexport { contactDoctor, performChapterFiveSpot };';
  const mod = new vm.SourceTextModule(source, { context, identifier: rel });
  modules.set(rel, mod);
  await mod.link(async spec => {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
    if (target === 'core/state.js') return stateModule;
    if (real.has(target)) return load(target);
    const names = [...source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)]
      .find(m => m[2] === spec)?.[1].split(',').map(n => n.trim()).filter(Boolean) || [];
    return new vm.SyntheticModule(names, function () {
      for (const name of names) this.setExport(name, values[name] ?? noop);
    }, { context });
  });
  return mod;
}
const mod = await load('chapters/ch5-daily.js'); await mod.evaluate();
const M = modules.get('chapters/ch5-catering-model.js').namespace;
const C = modules.get('chapters/ch5-catering.js').namespace;
const D = mod.namespace;
const schedule = await load('daily/tsumugi-schedule.js'); await schedule.evaluate();
const reserve = (id = 'housewarming', delegate = false) => {
  M.recordCateringOffer(current, id, 'request');
  const item = { id: 'request', msg: { ch5Catering: id } };
  const note = callbacks.get(delegate ? 'ch5_catering_delegate' : 'ch5_catering_accept')(item, {}, M.CATERING_ADVICE[0]);
  return { entry: M.cateringRequestById(id), note };
};

reset();
C.deliverCateringMorning();
assert(messages[0].messages.some(t => /手取りは25,000円/.test(t)));
assert(messages[0].messages.some(t => /つむぎに任せるなら.*12,500円/.test(t)));
assert(messages[0].replies.some(r => r.action === 'ch5_catering_delegate'));
assert.equal(current.money, 1000);

// 店内の受付。返事の保留・受注当日の担当変更・先約・二重予約・最終日。
reset();
C.deliverCateringMorning();
const desk = D.chapterFiveDailyDefinition({});
const action = desk.tonariTalks()[0];
assert.equal(action.id, C.CATERING_DESK_ID);
const pending = current.inbox[0];
choices = ['delegate', null];
assert.equal((await desk.performTonariTalk(action.id)).used, false);
assert.equal(pending.read, false);
assert.equal(M.cateringWaiting(current).msg, pending.id);
assert.equal(saved, 0);
choices = ['accept'];
await desk.performTonariTalk(action.id);
assert.equal(pending.replyState, 'replied');
assert.equal(M.cateringJob(current), null);
assert.equal(M.cateringState(current).offer.until, 45);
current.inbox.push({ day: 43, msg: { sender: 'tsumugi', type: 'invitation', time_slot: 'night' } });
current.trpg = { shifts: [{ id: 'tsumugi', chapter: 5, day: 44, slot: 1, busy: true }] };
choices = ['delegate', 'quiet'];
assert.equal((await desk.performTonariTalk(action.id)).used, false);
assert.match(modals.at(-1).body, /3日後の夜/);
assert.equal(M.cateringDelegation(current).jobDay, 45);
assert.equal(current.limeRead.filter(id => id === pending.id).length, 1);
assert.match(pending.log.at(-1).note, /輪の外/);
assert.equal(current.inbox[1].done, undefined);
assert.equal(current.trpg.shifts.length, 2);
assert.deepEqual([current.day, current.slot, current.money, current.stamina, saved], [42, 0, 1000, 100, 2]);
choices = [null];
await action.run();
assert(!modals.at(-1).options.some(o => o.value === 'delegate'));
assert.equal(current.trpg.shifts.length, 2);

reset(); reserve(); current.day += M.JOB_DAYS; current.slot = 1;
choices = [null];
await C.cateringDesk().run();
assert.match(modals.at(-1).body, /もう終わった/);
assert(modals.at(-1).options.find(o => o.value === 'delegate').disabled);
assert.equal(saved, 0);
current.flags._ch2_region = 'tokyo';
assert.equal(C.cateringDesk(), null);
current.flags._ch2_region = 'home'; current.flags._ch5.matchDay = 46;
assert.equal(C.cateringDesk(), null);

// 伝言の選択中にLOADした場合、どちらの保存にも書き込まない。
reset(); C.deliverCateringMorning();
const prior = current;
choices = ['delegate', 'quiet'];
onModal = () => { if (modals.length === 2) { current = fresh(); stateModule.setExport('state', current); } };
assert.equal(await C.cateringDesk().run(), false);
assert.equal(M.cateringDelegation(prior), null);
assert.equal(M.cateringDelegation(current), null);
assert.equal(prior.inbox[0].read, false);
assert.equal(saved, 0);

// A delegated shift leaves the player's action free and removes Tsumugi only for its actual slot.
reset();
let { entry, note } = reserve('housewarming', true);
assert.match(note, /つむぎに任せた.*手取り7,500円/);
assert.match(C.chapterFiveCateringSpot().desc, /つむぎが担当。手取り7,500円/);
assert.equal(current.slot, 0); assert.equal(current.stamina, 100); assert.equal(current.money, 1000);
assert.match(C.chapterFiveCateringSpot().unavailable, /つむぎ/);
current.day++; current.slot = 0;
assert.equal(schedule.namespace.tsumugiAtTonari(current), false);
assert.equal(D.dueTonariScene(current), null);
const definition = D.chapterFiveDailyDefinition({});
assert.equal(definition.withLovers()[0], 'tsumugi');
definition.afterSpot({ id: 'rest' });
assert.equal(current.money, 1000 + entry.payout / 2); assert.equal(current.kujiTickets, 0);
assert.equal(current.stamina, 100); assert.equal(current.slot, 0);
assert.equal(messages.filter(m => /catering-done/.test(m.id)).length, 1);
assert(messages.find(m => /catering-done/.test(m.id)).messages.includes(M.CATERING_ADVICE[0].report));
assert(messages.find(m => /catering-done/.test(m.id)).messages.some(t => /手取りは7,500円/.test(t)));
definition.afterSpot({ id: 'rest' }); definition.mapOptions();
assert.equal(current.money, 1000 + entry.payout / 2);
current.slot = 1; assert.equal(schedule.namespace.tsumugiAtTonari(current), true);

// An existing reservation retains the former full amount in both its map entry and the final LIME.
reset(); reserve('wedding_party', true);
delete current.flags[M.CATERING_FLAG].offer.payout;
assert.match(C.chapterFiveCateringSpot().desc, /つむぎが担当。手取り25,000円/);
current.day++; current.slot = 2;
assert.equal(C.settleCateringWork().paid, 25000);
assert.equal(current.money, 26000);
assert(messages.find(m => /catering-done/.test(m.id)).messages.some(t => /手取りは25,000円/.test(t)));

// Personal outing: cancel and interrupted scenes charge nothing; successful completion pays once.
reset(); ({ entry } = reserve()); current.day++;
assert.match(C.chapterFiveCateringSpot().desc, /自分で行くと手取り15,000円.*つむぎに任せると7,500円/);
choices = [null];
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, false);
assert.equal(current.money, 1000); assert.equal(current.stamina, 100);
assert.match(modals[0].body, /15,000円.*くじ券を5枚か10枚もらえる。\nつむぎに任せると手取り7,500円/);
choices = ['go']; playing = [{ cancelled: true }];
await C.performCateringSpot({ id: M.CATERING_SPOT_ID });
assert.equal(current.money, 1000);
choices = ['go', entry.options.findIndex(o => o.fit === 'best')];
const done = await C.performCateringSpot({ id: M.CATERING_SPOT_ID });
assert.equal(done.used, true); assert.equal(current.money, 1000 + entry.payout);
assert.equal(current.kujiTickets, 10); assert.equal(current.stamina, 86);
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, false);
assert.equal(current.money, 1000 + entry.payout);

// 肩の力を抜いて。地図・注意・確定は同じ値。つむぎに任せる場合はこれまでどおり体力を使わない。
reset(); ({ entry } = reserve()); current.day++;
current.growth = { nodes: ['M-B5'] };
const ownJob = C.chapterFiveCateringSpot();
assert.equal(ownJob.stamina, M.CATERING_STAMINA * .85);
choices = ['go', entry.options.findIndex(o => o.fit === 'best')];
const receipt = await C.performCateringSpot(ownJob, { staminaGuard: async cost => { assert.equal(cost, ownJob.stamina); return true; } });
assert(receipt.used);
assert.equal(current.stamina, 100 + ownJob.stamina);
assert.equal(current.money, 1000 + entry.payout);
assert.equal(current.kujiTickets, 10);

reset(); reserve(); current.day++;
const abandoned = current;
choices = ['go'];
onModal = () => { current = fresh(); stateModule.setExport('state', current); };
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, false);
assert.equal(current.money, 1000); assert.equal(abandoned.money, 1000);

// On the last day only the personal payout can be earned.
reset(); reserve(); current.day += M.JOB_DAYS;
assert.doesNotMatch(C.chapterFiveCateringSpot().desc, /つむぎ|7,500円/);
await C.performCateringSpot({ id: M.CATERING_SPOT_ID });
assert.doesNotMatch(modals[0].body, /つむぎ|7,500円/);
assert(!modals[0].options.some(option => option.value === 'delegate'));

// A personal acceptance can be changed into delegation without spending this slot.
reset(); reserve(); current.day++; choices = ['delegate', null];
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, false);
assert.equal(M.cateringDelegation(current), null);
choices = ['delegate', M.CATERING_ADVICE[1].id];
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, false);
assert.equal(M.cateringDelegation(current).jobDay, 44);
assert.equal(M.cateringDelegation(current).payout, 7500);
assert(notices.some(t => /手取り7,500円/.test(t)));
assert.equal(M.cateringDelegation(current).advice, M.CATERING_ADVICE[1].id);
assert.equal(current.money, 1000); assert.equal(current.slot, 0);

current.day = 45;
C.settleCateringWork();
assert(messages.find(m => /catering-done/.test(m.id)).messages.includes(M.CATERING_ADVICE[1].report));

// Arrival, rest and late LOAD all reconcile once, including while the player is far away.
reset(); ({ entry } = reserve('wedding_party', true)); current.day++; current.slot = 2;
current.flags._ch2_region = 'tokyo';
await D.chapterFiveDailyDefinition({}).beforeHomecoming();
assert.equal(current.money, 1000 + entry.payout / 2);
C.settleCateringWork(); assert.equal(current.money, 1000 + entry.payout / 2);
reset(); ({ entry } = reserve('wedding_party', true)); current.day += 8;
C.deliverCateringMorning(); assert.equal(current.money, 1000 + entry.payout / 2);
assert(!messages.some(m => /catering-lapse/.test(m.id)));

// Old unread invitations cannot invite Tsumugi back during her delegated slot.
reset(); reserve('housewarming', true); current.day++;
current.inbox.push({ id: 'date', day: current.day, msg: { sender: 'tsumugi', type: 'invitation', time_slot: 'noon' } });
C.deliverCateringMorning();
assert.equal(current.inbox.find(i => i.id === 'date').needsResend, true);
assert.equal(current.inbox.find(i => i.id === 'date').done, true);

// Closing the season returns a future booking, does not pay it early, and is idempotent.
reset(); reserve('wedding_party', true);
const io = { readAndCommit: async () => { current.flags._ch5.part = 'scheduled'; current.flags._ch5.matchDay = current.day + 1; return true; } };
await D.contactDoctor(io);
assert.equal(M.cateringState(current).offer, null); assert.equal(current.money, 1000);
assert.equal(messages.filter(m => /catering-close/.test(m.id)).length, 1);
C.finishCateringSeason(); assert.equal(messages.filter(m => /catering-close/.test(m.id)).length, 1);
console.log('ch5 catering integration: replies, delegation, personal action, cancellation/LOAD, hooks, presence and finale passed');

// 固有20件の後は、会場・条件・手取りを保って短い汎用会話へ。
const completeRound = () => { current.flags[M.CATERING_FLAG] = { offers: 20, next: 42, offer: null,
  served: Object.fromEntries(M.CATERING_REQUESTS.map(e => [e.id, 1])) }; };
reset(); completeRound();
C.deliverCateringMorning();
assert(messages[0].messages.some(t => /また出張の予約/.test(t)));
assert(!messages[0].messages.some(t => M.CATERING_REQUESTS.some(e => e.lime.includes(t))));
reset(); completeRound(); ({ entry } = reserve('housewarming')); current.day++;
choices = ['go', entry.options.findIndex(o => o.fit === 'best')];
assert.equal((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used, true);
assert.equal(scenes[0], 'ch5_catering_repeat_intro');
assert.equal(scenes[1].dialogue_id, 'ch5_catering_repeat_best');
assert.deepEqual(Array.from(scenes[1].lines.slice(1)), DB.dialogues.ch5_catering_repeat_best.lines, '待ち描写に続けて短い汎用会話を読む');
assert.equal(current.money, 1000 + entry.payout);
assert.equal(M.cateringState(current).last.repeat, true);
for (const repeat of [false, true]) for (const fit of ['best', 'ok', 'off']) {
  reset();
  if (repeat) completeRound();
  ({ entry } = reserve('housewarming'));
  current.day++;
  choices = ['go', entry.options.findIndex(o => o.fit === fit)];
  assert((await C.performCateringSpot({ id: M.CATERING_SPOT_ID })).used);
  assert.equal(current.money, 1000 + entry.payout);
  assert.equal(current.kujiTickets, { best: 10, ok: 5, off: 0 }[fit]);
  const key = repeat ? 'repeat' : entry.id;
  const resultId = M.cateringSceneId(key, fit);
  assert.equal(scenes.length, 2);
  assert.equal(scenes[0], M.cateringSceneId(key, 'intro'));
  assert.equal(scenes[1].dialogue_id, resultId);
  const [wait, ...rest] = scenes[1].lines;
  assert.equal(wait.speaker, '');
  assert.equal(wait.text, '炭を起こして載せ、葉に熱が回るのを待った。');
  assert.deepEqual(rest, [...DB.dialogues[resultId].lines, ...(repeat ? [] : DB.dialogues[M.cateringCloseId(fit, 0)].lines)]);
  assert(!rest.some(line => line.text === wait.text), '同じ再生で待ち描写を繰り返さない');
}
reset(); completeRound(); ({ entry } = reserve('housewarming', true)); current.day++; current.slot = 1;
C.settleCateringWork();
const report = messages.find(m => /catering-done/.test(m.id));
assert.equal(report.sender, 'tsumugi');
assert(report.messages.some(t => /また呼んで/.test(t)));
assert(report.messages.some(t => /楽しんで/.test(t)));
assert(!report.messages.some(t => entry.report.includes(t)));
assert.equal(report.replies[0].affinity, 0);
assert.equal(current.money, 1000 + entry.payout / 2);
C.settleCateringWork();
assert.equal(messages.filter(m => /catering-done/.test(m.id)).length, 1);
console.log('ch5 catering integration: generic repeat replaces unique conversations only after all 20 passed');

// First-ever offers wait for the business conversation; existing offers/delegation still settle above.
reset(); delete current.flags._intro_ch5_catering_business;
assert.equal(C.deliverCateringMorning(), 0); assert.equal(messages.length, 0);
assert.equal(current.flags._ch5_catering?.offers || 0, 0);
await D.runChapterFiveDaily({});
assert.equal(scenes[0], 'ch5_catering_business'); assert.equal(current.flags._intro_ch5_catering_business, true);
assert.equal(C.deliverCateringMorning(), 1);
assert.equal(messages.length, 1); assert.equal(current.slot, 0); assert.equal(current.stamina, 100);
// Abroad LOAD does not replay or relocate. Returning to tonari places the free consultation before its next story.
reset(); delete current.flags._intro_ch5_catering_business; current.flags._ch5_region_started = true;
current.flags._ch2_region = 'tokyo';
await D.runChapterFiveDaily({}); assert.equal(scenes.length, 0); assert.equal(C.deliverCateringMorning(), 0);
current.flags._ch2_region = 'home';
const order = [];
onPlay = () => order.push('business');
await D.performChapterFiveSpot({ id: 'tonari' }, { readAndCommit: async id => { order.push(id); return true; } });
assert.deepEqual(order, ['business', 'ch5_tsumugi_serving']);
assert.equal(current.flags._intro_ch5_catering_business, true);
console.log('ch5 catering integration: business consultation before first offer, overseas LOAD and returning tonari story order passed');

// 「仕事」では未完の試作を再開しない。次の通常入店で続きを選べる。
reset();
current.flags._ch5.read = { ch5_free_tonari_practice: true };
assert.equal(await D.performChapterFiveSpot({ id: 'tonari' }, {}, { work: true }), null);
assert.equal(modals.length, 0);
assert.equal((await D.performChapterFiveSpot({ id: 'tonari' }, {}, { work: false })).used, false);
assert.equal(modals[0].title, '閉店後の試作');
