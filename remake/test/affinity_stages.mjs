// Actual state/stats/public callers; VN and presentation are controlled ports, not browser acceptance.
// node --experimental-vm-modules remake/test/affinity_stages.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loverCallName } from '../js/core/romance-hesitation.js';
import { chapterFiveTalkIds } from '../js/chapters/ch5-talks.js';
const root = fileURLToPath(new URL('../js/', import.meta.url));
const sourceRoot = process.env.AFFINITY_SOURCE_ROOT || root;
const realPaths = ['daily/taste-distant.js', 'chapters/ch3-scenes.js',
  'core/story-context.js', 'core/tool-skins.js', 'core/recipe-book.js', 'chapters/ch5-shops.js','chapters/ch3-romance-entry.js','core/bond-after.js','core/chapter-data.js','core/cinema-discovery.js','core/travel-budget.js','daily/cinema.js','core/chapter-save.js', 'core/state.js', 'core/home-rig-pick.js', 'core/rules.js', 'core/growth-lessons.js', 'core/legacy-cast-save.js','core/portrait-style.js','core/gallery-progress.js','core/minto-cheki-data.js','core/stats.js','core/stat-step-tables.js','core/affinity-stages.js','core/condition.js','core/hiyori-route.js','daily/spots.js','daily/bonds.js','daily/phone.js','daily/lime-pacing.js','daily/invitations.js','core/chapter-clock.js','core/chapter-features.js','daily/samechan.js','daily/romance.js','daily/samechan-bonds.js','chapters/ch4-desert-progress.js','minigames/desert-ride-model.js'];
const scripts = ['ch1_sumi','ch1_tsumugi','ch1_minto','ch1_naru','ch1_adam','ch1_rio','ch1_bonds','samechan','hiyori','lover_events','confession','cinema','ch5_shops','ch3_mashiro'];
const data = scripts.map(name => JSON.parse(fs.readFileSync(new URL(`../../data/dialogue/${name}.json`, import.meta.url))));
const clone = value => JSON.parse(JSON.stringify(value));
const limeData = JSON.parse(fs.readFileSync(new URL('../../data/lime_messages.json', import.meta.url)));
const friendData = JSON.parse(fs.readFileSync(new URL('../data/friends.json', import.meta.url)));
const giftGear = JSON.parse(fs.readFileSync(new URL('../../data/equipment.json', import.meta.url))).equipment.filter(e => e.gift?.from);
// 採用されたスキン（#5922・全19人確定）。
const ADOPTED_SKIN_SUFFIX = { samechan: 'a', sumi: 'b', adam: 'a', tsumugi: 'a', ayatori: 'a', naru: 'b', minto: 'a', rio: 'a', kumicho: 'a', kuraudo: 'a', ageha: 'a', mashiro: 'a', noor: 'a', steve: 'a', volk: 'a', master_hookah: 'b', da_silva: 'a', sheikh: 'a', hiyori: 'a' };
function assertMouthpieces(state, from, received = true) {
  const legacy = giftGear.find(e => e.gift.from === from);
  assert(!state.owned.includes(legacy.id), `${from}: no extra bowl`);
  for (const suffix of ['a', 'b']) {
    const key = `bond_${from}_${suffix}`;
    assert.equal(state.flags._kuji_tool_skins?.unlocked?.[key] === true, received && ADOPTED_SKIN_SUFFIX[from] === suffix, key);
  }
}
async function fixture() {
  const memory = new Map(), events = [], plays = [], timers = new Map();
  let serial = 0, playImpl = async scene => ({ id: typeof scene === 'string' ? scene : scene.dialogue_id, visited: [] });
  let loadConfession = async () => { throw Error('Unexpected confession load'); };
  const db = { friends: clone(friendData), dialogues: Object.fromEntries(data.flatMap(d => d.dialogues || []).map(d => [d.dialogue_id,d])), equipById: Object.fromEntries(giftGear.map(e => [e.id, e])), flavorById: {}, characters: {}, lime: limeData.messages, limeTemplates: clone(limeData.templates) };
  const context = vm.createContext({ console, AbortController, setTimeout: fn => { timers.set(++serial,fn); return serial; }, clearTimeout: id => timers.delete(id), localStorage: { getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,v), removeItem: k => memory.delete(k) } });
  const known = {
    loverCallName,
    chapterFiveTalkIds, CH5_FIRST_TALKS: {}, consultLessons() {},
    // 柚ヶ谷の MELTY PUFF だけ（第5章の街の通い店の元。chapters/ch2-preparation.js と同じ形）
    PREPARATION_SPOTS: [{ id: 'ch2_ageha', charId: 'ageha', kind: 'rival', region: 'widehanga', label: 'MELTY PUFF', cost: 1500, stamina: -16, previewUrl: 'melty.png' }], chainVisitDue: () => null, recordChapterFiveTalk() {},
    MAX_MONEY: 999999, TOURNAMENT_DAY: 14, DB: db, callName: String, relationshipDayTotal: () => 8,
    priorRelationLime: item => !!item?.priorRelation,
    loadConfessionDialogue: () => loadConfession(),
    emit: (type,payload) => events.push({type,payload}),
    clamp: (v,a,b) => Math.max(a,Math.min(b,v)),
    play: async (...args) => { plays.push(args); return playImpl(...args); }, isPlaying: () => false,
    AXE_BAR: {id:'axe_bar'}, RAIN_SPOT_TEXTS: {}, isRainy: () => false,
    spotFollowupDue: () => null, syncMintoKnowledge() {}, meetHiyoriAtTonari: async () => false,
    maybeRecruitTrpgMember: async () => false, sharkSwim: async swap => swap(),
    withScenePreparation: task => task, imageReady: async () => false, toast() {}, setBg: async () => {}, sceneBg: () => ({}),
    hiyoriFirstMeetingReady: () => true,
    casualMessages: () => [], hooks: {}, giftOpen: async () => {},
    openingStatus: () => ({ok:true}), refreshPlaceCue() {}, playBgm() {}, hiyoriShopEncounterDue: () => false,
    receiveRioSample: () => events.push({ type: 'rioSample' }), loadCinemaDialogue: async () => {},
  };
  const modules = new Map(), required = new Map();
  for (const p of realPaths) {
    const source = fs.readFileSync(path.join(sourceRoot,p),'utf8');
    modules.set(p,new vm.SourceTextModule(source,{context,identifier:p}));
    for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(p),match[2]));
      if (realPaths.includes(target)) continue;
      if (!required.has(target)) required.set(target,new Set());
      for (const name of match[1].split(',')) required.get(target).add(name.trim().split(/\s+as\s+/)[0]);
    }
  }
  for (const [p,names] of required) modules.set(p,new vm.SyntheticModule([...names],function() {
    for (const name of names) this.setExport(name,Object.hasOwn(known,name) ? known[name] : () => { throw Error(`Unexpected port ${p}:${name}`); });
  },{context,identifier:p}));
  const entry = new vm.SourceTextModule(realPaths.map(p=>`export * as ${p.replace(/\W/g,'_')} from './${p}';`).join('\n'),{context,identifier:'entry.js'});
  await entry.link((s,ref) => { const p=path.posix.normalize(path.posix.join(path.posix.dirname(ref.identifier),s)); assert(modules.has(p),p); return modules.get(p); });
  await entry.evaluate();
  const ns = p => modules.get(p).namespace;
  // 起動中は DB.hiyori が無い。本番の遅延ローダと同じく評価後にルートを接続する。
  db.hiyori = clone(data[8]);
  Object.assign(db.hiyori.route, ns('daily/bonds.js').hiyoriBondDefinitions());
  const core=ns('core/state.js'), stats=ns('core/stats.js');
  const fresh=() => { const s=core.newGame(); Object.assign(s,{phase:'daily',day:8,slot:1}); return s; };
  fresh();
  return { core, stats, fresh, db, plays, events, memory, skins: ns('core/tool-skins.js'), stages: ns('core/affinity-stages.js'), hiyoriRoute: ns('core/hiyori-route.js'), spots: ns('daily/spots.js'), shops: ns('chapters/ch5-shops.js'), bonds: ns('daily/bonds.js'), phone: ns('daily/phone.js'), samechan: ns('daily/samechan.js'), romance: ns('daily/romance.js'), romanceEntry: ns('chapters/ch3-romance-entry.js'), sharkBond: ns('daily/samechan-bonds.js'), setPlay: fn => playImpl=fn,
    setConfessionLoader: fn => { loadConfession = fn; },
    tick: () => { for (const [id,fn] of [...timers]) { timers.delete(id); fn(); } },
    roundTrip: () => { core.save(); core.newGame(); assert(core.load()); return core.state; },
  };
}
let count=0;
async function check(name,run) {
  if (process.env.AFFINITY_CASE && !new RegExp(process.env.AFFINITY_CASE).test(name)) return;
  try { await run(await fixture()); count++; console.log(`PASS ${name}`); }
  catch (e) { console.error(`FAIL ${name}\n${e.stack}`); process.exitCode=1; }
}
const done = { id:'port-scene',visited:[] };

await check('♥5: each finale unlocks its adopted mouthpiece skin once (all 19 adopted, #5922), preserving equipment and previous gifts', async f => {
  const { BOND_FINALES, grantGift } = f.bonds;
  const { BOND_MOUTHPIECES, MOUTHPIECES, claimSkin, ownsSkin, equipSkin, equippedSkin } = f.skins;
  assert.deepEqual(Object.keys(BOND_MOUTHPIECES).sort(), Object.keys(ADOPTED_SKIN_SUFFIX).sort());
  assert.equal(Object.keys(BOND_FINALES).length, 19);
  const { flavors } = JSON.parse(fs.readFileSync(new URL('../../data/flavors.json', import.meta.url)));
  f.db.flavorById = Object.fromEntries(flavors.map(leaf => [leaf.id, leaf]));
  for (const [id, { gift }] of Object.entries(BOND_FINALES)) {
    const { from, flavor, leaf_grams: grams = 0 } = f.db.equipById[gift].gift;
    assert.equal(from, id);
    const skin = ADOPTED_SKIN_SUFFIX[id] ? `bond_${id}_${ADOPTED_SKIN_SUFFIX[id]}` : null;
    if (skin) assert.deepEqual(Array.from(BOND_MOUTHPIECES[id], tip => tip.id), [skin]);
    let s = f.fresh();
    const gear = clone(s.owned);
    claimSkin(s, 'lagoon');
    assert(equipSkin(s, 'mouthpiece', 'lagoon'));
    if (skin) {
      assert(!Object.hasOwn(MOUTHPIECES, skin), 'bond skins stay out of the lottery');
      assert(!equipSkin(s, 'mouthpiece', skin), 'unearned skins remain locked');
    }
    if (!skin) {
      // 作り直し待ちの人は贈り物なし（スキンは採用案と一緒に後で足す。オーナー決定 2026-12-22）
      assert(!grantGift(gift));
      assert.deepEqual(Object.keys(s.flags._kuji_tool_skins.unlocked), ['lagoon']);
      assert.deepEqual(clone(s.flavorStock), {});
      s.owned.push(gift);
      assert(!grantGift(gift), 'no skin to deliver, with or without the legacy bowl');
      continue;
    }
    assert(grantGift(gift));
    assertMouthpieces(s, id);
    assert.deepEqual(Object.keys(s.flags._kuji_tool_skins.unlocked).sort(), [skin, 'lagoon'].sort());
    s = f.roundTrip();
    assert.equal(equippedSkin(s, 'mouthpiece').id, 'lagoon', 'the player chooses when to switch');
    assert(!grantGift(gift), 'reloading cannot deliver the gift again');
    assert.deepEqual(clone(s.owned), gear);
    assert.deepEqual(clone(s.flavorStock), grams ? { [flavor]: grams } : {});
    if (grams) assert.equal(s.flavors.filter(leaf => leaf === flavor).length, 1);
    assert(equipSkin(s, 'mouthpiece', skin));
    assert.equal(equippedSkin(s, 'mouthpiece').id, skin);

    // 旧版で受け取った専用ハガルは使用中でも残す。同封の葉は配り直さない。
    s = f.fresh();
    s.owned.push(gift);
    s.equip.bowl = gift;
    s = f.roundTrip();
    assert(!grantGift(gift));
    assert.deepEqual(clone(s.flavorStock), {});
    assert(ownsSkin(s, skin));
    assert(equipSkin(s, 'mouthpiece', skin));
    s = f.roundTrip();
    assert.equal(equippedSkin(s, 'mouthpiece').id, skin);
    assert.equal(s.equip.bowl, gift);
    assert.equal(s.owned.filter(gearId => gearId === gift).length, 1);
  }
});

const close = (a,b) => assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
await check('night confession: load only when possible, keep the reservation on 503 and accept once on retry', async f => {
  const id = 'rio', scene = `confession_${id}`, s = f.core.state;
  s.slot = 2;
  s.finales[id] = { route: 'romance', chapter: 1, day: s.day };
  s.romanceChoices.bond_q1_rio = { char: id, value: 1 };
  s.flags._confession_due = id;
  const script = f.db.dialogues[scene];
  delete f.db.dialogues[scene];
  let requests = 0, beats = 0;
  f.setConfessionLoader(async () => {
    if (++requests === 1) throw Error('HTTP 503');
    f.db.dialogues[scene] = script;
  });
  f.setPlay(async input => {
    if (input === scene) f.romance.onDialogueEnter(`${scene}_accept`);
    else if (input.dialogue_id === `remake_confession_gate_${id}`) s.flags._confession_go = true;
    return done;
  });
  const beat = async () => { beats++; };
  assert.equal(await f.romance.maybeConfession(beat, { busyNight: true, companion: 'minto' }), false);
  s.flags._confession_wait = s.day + 1;
  assert.equal(await f.romance.maybeConfession(beat), false);
  assert.equal(requests, 0);
  assert.equal(s.flags._confession_due, id);
  s.day++;
  assert.equal(await f.romance.maybeConfession(beat), false);
  assert.equal(s.flags._confession_due, id);
  assert.equal(beats, 0);
  assert.deepEqual(await Promise.all([f.romance.maybeConfession(beat), f.romance.maybeConfession(beat)]), [true, false]);
  assert.equal(requests, 2);
  assert.equal(beats, 1);
  assert.equal(s.lovers.join(), id);
  assert.equal(s.flags._confession_due, undefined);
  assert.equal(await f.romance.maybeConfession(beat), false);
});
await check('night confession: personal deferrals, same-night companion and old reservations survive reload', async f => {
  let s = f.fresh();
  s.slot = 2;
  for (const id of ['rio', 'tsumugi', 'minto']) {
    s.finales[id] = { chapter: 1, day: s.day - 1, route: 'romance' };
    s.romanceChoices[`bond_q1_${id}`] = { char: id, value: 1 };
  }
  s.flags._minto_name_known = true;
  s.flags._confession_due = 'rio';
  s.flags._confession_wait = s.day + 2; // legacy reservation
  const offer = async (id, companion) => {
    const count = f.plays.length;
    assert.equal(await f.romance.maybeConfession(async () => {}, { busyNight: !!companion, companion }), !!id);
    assert.equal(f.plays.length, count + Number(!!id));
    if (id) assert.equal(f.plays.at(-1)[0].dialogue_id, `remake_confession_gate_${id}`);
  };
  await offer(null, 'rio');
  await offer('minto', 'minto');
  s = f.roundTrip();
  assert.equal(s.finales.minto.waitUntil, s.day + 2);
  assert.equal(s.finales.rio.waitUntil, s.day + 2);
  s.day++;
  await offer('tsumugi');
  s.day++;
  await offer('rio');
  s.day++;
  await offer('minto');
  s.day++;
  await offer('tsumugi');
});
await check('chapter 5: first-time bond visits ask the same romance question as earlier chapters (RMC01)', async f => {
  for (const id of ['tsumugi', 'minto', 'rio']) for (const value of [0, 1]) {
    const s = f.fresh();
    Object.assign(s, { chapter: 5, day: 72 });
    s.affinity[id] = 66;
    s.story[id] = f.spots.VISIT_SEQ[id].length;
    Object.assign(s.flags, { _minto_private_done: true, _minto_name_known: true, _minto_identity_revealed: true });
    assert(f.bonds.questionVisitDue(id));
    f.setPlay(async () => ({ cancelled: true }));
    assert(!await f.bonds.playQuestionVisit(id));
    assert(f.bonds.questionVisitDue(id), 'interrupted visit must retry');
    f.setPlay(async () => done);
    assert(!await f.bonds.playQuestionVisit(id), 'reading without the answer records nothing');
    const key = f.bonds.bondQuestion(id).choice;
    f.setPlay(async () => { f.bonds.recordRomanceChoice({ id: key, romance_char: id }, { romance: value }); return done; });
    assert(await f.bonds.playQuestionVisit(id));
    const script = f.plays.at(-1)[0];
    const lines = [...script.lines, ...Object.values(script.branches).flat()];
    assert(lines.some(line => line.type === 'choice' && line.id === key), `${id}: the chapter 5 visit keeps the question`);
    assert.equal(s.romanceChoices[key].value, value);
    assert(!f.bonds.questionVisitDue(id));
    assert.equal(f.bonds.romanceOpen(id), !!value, `${id}: the romance route stays open in chapter 5`);
    assert(f.bonds.finaleDue(id));
    const last = f.bonds.bondFinale(id).question;
    f.setPlay(async () => { if (value) f.bonds.recordRomanceChoice({ id: last, romance_char: id }, { romance: 1 }); return done; });
    assert(await f.bonds.playFinale(id));
    assert.equal(s.finales[id].route, value ? 'romance' : 'friend');
    assert.equal(s.flags._confession_due, value ? id : undefined, `${id}: a chapter 5 romance finale reserves the confession`);
    assertMouthpieces(s, id);
    assert.equal(f.bonds.settledFriend(id), !value);
  }
});
await check('Mashiro: an explicit friendship also blocks a stale accept or its set_romance metadata', async f => {
  const script = f.db.dialogues.confession_mashiro_accept;
  for (const target of ['bond_q1_mashiro', 'bond_q2_mashiro', 'friend', 'finale', 'unanswered']) {
    const s = f.fresh();
    s.chapter = 3;
    if (target === 'friend') s.flags._friend_mashiro = true;
    else if (target === 'finale') s.finales.mashiro = { chapter: 3, route: 'friend' };
    else if (target !== 'unanswered') s.romanceChoices[target] = { char: 'mashiro', value: 0 };
    f.romance.onDialogueEnter(script.dialogue_id, script);
    assert.equal(s.lovers.includes('mashiro'), target === 'unanswered');
  }
});
// RMC04（2026-12-13 オーナー「付き合うかどうかって好感度5のイベントの最後に発生するはず　だからタイミングは割と不問」）:
// 締めくくりは第5章でも始められる（第3章までだった区切りを外した）。第3章で迎えた締めくくりの告白も、第5章の地元へ持ち越せる
await check('Hiyori: the chapter 3 finale remains eligible at home in chapter 5, and the finale itself opens in chapter 5 too', async f => {
  let s = f.fresh();
  Object.assign(s, { chapter: 3, day: 41, slot: 1 });
  s.met.hiyori = true; s.affinity.hiyori = 66;
  const route = f.db.hiyori.route;
  for (const event of route.events) if (route.storyEvents.includes(event.id)) s.flags[event.flag] = true;
  s.flags[route.question.flag] = true;
  s.romanceChoices[route.question.choice] = { char: 'hiyori', value: 1 };
  s.chapter = 5;
  assert(f.bonds.finaleDue('hiyori'), 'RMC04: the finale is no longer limited to chapters 1-3');
  s.chapter = 4;
  assert(f.bonds.finaleDue('hiyori'), 'RMC04: no chapter limit in between either');
  s.chapter = 3;
  f.setPlay(async () => {
    f.bonds.recordRomanceChoice({ id: route.finale.question, romance_char: 'hiyori' }, { romance: 1 });
    return done;
  });
  assert(await f.bonds.playFinale('hiyori'));
  s = f.roundTrip();
  Object.assign(s, { chapter: 5, day: 75, slot: 2 });
  s.flags._ch2_region = 'home';
  assert(f.romance.romanceRouteOpen('hiyori'));
  assertMouthpieces(s, 'hiyori');
  f.setPlay(async input => {
    if (input.dialogue_id === 'remake_confession_gate_hiyori') s.flags._confession_go = true;
    if ((input?.dialogue_id ?? input) === 'confession_hiyori') {
      // #5259: 第3章の締めくくりから第5章へ持ち越した告白は「後日」の入り（さっきの続きにしない）
      assert.equal(input.lines?.[0]?.text, '『少し歩けますか』と送ると ひよりさんはいつもの通りで待っていてくれた');
      f.romance.onDialogueEnter('confession_hiyori_accept');
    }
    return done;
  });
  assert(await f.romance.maybeConfession(async () => {}));
  assert(s.lovers.includes('hiyori'));
  assert(!await f.romance.maybeConfession(async () => {}));
});
await check('five social shop routes: ordinary gains are independent of every unread stage', async f => {
  for (const [id,seq] of Object.entries(f.spots.VISIT_SEQ).filter(([id]) => id !== "sumi")) for (let stage=0;stage<seq.length;stage++) {
    const s=f.fresh(); s.story[id]=stage;
    const start=f.stats.AFFINITY_RANK_PTS[stage];s.affinity[id]=start;
    assert.equal(f.stats.gainAffinity(id,100),85);
    assert.equal(s.affinity[id],start+85,`${id}:${stage}`);
    assert.equal(f.stats.affinityPointCap(id),Infinity);
    assert.equal(s.story[id],stage,'Numeric gain cannot read a story');
    assert.equal(f.stats.releaseAffinity(id),0,'New gains create no deferred ordinary credit');
    assert.equal(s.flags[`_${id}_affinity_waiting_pts`]||0,0);
  }
});
await check('#2035 Row6/7: samechan の締めくくりIDは BOND_FINALES の単一の正本（保存互換の samechan_bond_finale）', async f => {
  // samechan.js は締めくくりの台本IDを二重定義せず BOND_FINALES.samechan.dialogue を参照する（挙動不変の正本化）。
  assert.equal(f.bonds.BOND_FINALES.samechan.dialogue, 'samechan_bond_finale');
  // 参照先が実在する台本であること（保存・台本IDの不変を保証）。
  assert.ok(f.db.dialogues['samechan_bond_finale'], 'finale dialogue exists in samechan.json');
  // samechanVisitDialogue が壊れていないこと（モジュールが読み込める）。
  assert.equal(typeof f.samechan.samechanVisitDialogue, 'function');
});
await check('Sumi lessons remain outside social heart caps', async f => {
  const s=f.fresh(); s.affinity.sumi=0;
  assert.equal(f.stages.pendingAffinityStage(s,'sumi'),null);
  assert.equal(f.stats.gainAffinity('sumi',100),85);
  assert.equal(s.affinity.sumi,85);
});
await check('PR970 saved story bank migrates and releases once', async f => {
  const s=f.fresh(); s.story.naru=6; s.affinity.naru=10;
  s.flags._naru_story_waiting_pts=17;
  assert.equal(f.stats.releaseStoryAffinity('naru'),17);
  assert.equal(s.affinity.naru,27);
  assert.equal(s.flags._naru_story_waiting_pts,undefined);
  assert.equal(f.stats.releaseStoryAffinity('naru'),0);
});
await check('legacy rescue history cannot consume independent PR970 pending earnings', async f => {
  const s=f.fresh(); s.story.naru=6; s.affinity.naru=33;
  s.flags._naru_affinity_waiting_pts=5; s.flags._naru_affinity_released_pts=15;
  s.flags._naru_story_waiting_pts=17;
  assert.equal(f.stats.releaseStoryAffinity('naru'),17);
  assert.equal(s.affinity.naru,50);
  assert.equal(s.flags._naru_affinity_released_pts,15);
  assert.equal(f.stats.releaseStoryAffinity('naru'),0);
});
for (const outcome of ['cancel','missing','throw','abort','load']) await check(`visitChar public caller: ${outcome} cannot complete/reward`, async f => {
  const s=f.core.state; s.affinity.naru=0;
  const controller=new AbortController();
  f.setPlay(async () => {
    if (outcome==='throw') throw Error('expected read failure');
    if (outcome==='load') f.core.newGame();
    if (outcome==='abort') controller.abort();
    return outcome==='missing' ? undefined : outcome==='cancel' ? {cancelled:true} : done;
  });
  const pending=f.spots.visitChar('naru',{signal:controller.signal});
  if(outcome==='throw') await assert.rejects(pending,/expected read failure/); else assert.equal(await pending,false);
  assert.equal(s.story.naru||0,0); assert.equal(s.affinity.naru||0,0); assert.equal(s.visits.naru||0,0);
  if(outcome==='load') assert.equal(f.core.state.affinity.naru||0,0);
});
await check('visitChar normal completion, same-owner concurrent entry and heart unlock', async f => {
  const s=f.core.state; let resolve;
  f.setPlay(() => new Promise(r=>resolve=r));
  const pending=f.spots.visitChar('naru'); assert.equal(await f.spots.visitChar('naru'),false);
  assert.equal(s.story.naru||0,0); resolve(done); assert.equal(await pending,true);
  assert.equal(s.story.naru,1); assert.equal(s.visits.naru,1); assert.equal(s.affinity.naru,9);assert.equal(s.affinityCarry.naru||0,0); // 初対面は♥1ちょうど
  assert.equal(f.stats.affinityLevel('naru'),1); assert.equal(f.spots.hasNewStory('naru'),true);
  f.setPlay(async()=>done); await f.spots.visitChar('naru'); // next visit reads only the newly eligible second scene
  assert.equal(s.story.naru,2); assert.equal(s.affinity.naru,21); assert.equal(f.stats.affinityLevel('naru'),2); assert.equal(f.spots.hasNewStory('naru'),true); // ♥2で3本目が開く
});
await check('question selected then cancelled: retain answer, resume reaction and complete once', async f => {
  const s=f.core.state; s.story.rio=3; s.affinity.rio=33;
  f.stats.gainAffinity('rio',40);
  f.setPlay(async () => { f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:0}); return {cancelled:true}; });
  assert.equal(await f.bonds.playQuestionVisit('rio'),false); assert.equal(f.stats.affinityGateWaiting('rio'),true);
  assert.equal(s.flags[f.stages.questionDoneKey('rio')],undefined); assert.equal(s.romanceChoices.bond_q1_rio.value,0);
  f.roundTrip(); f.setPlay(async scene => { assert(!scene.lines.some(l=>l.type==='choice'&&l.id==='bond_q1_rio')); return done; });
  assert.equal(await f.bonds.playQuestionVisit('rio'),true); assert.equal(f.stats.affinityGateWaiting('rio'),false);
  const after=clone(f.core.state); assert.equal(await f.bonds.playQuestionVisit('rio'),false);
  assert.deepEqual(clone(f.core.state),after); assert.equal(f.core.state.romance.rio||0,0);
});
for (const outcome of ['missing','abort','load','throw']) await check(`question public caller ${outcome} does not commit`, async f => {
  const s=f.core.state; s.story.rio=3;s.affinity.rio=33; const controller=new AbortController();
  f.setPlay(async()=> { if(outcome==='throw')throw Error('expected'); if(outcome==='load')f.core.newGame(); if(outcome==='abort')controller.abort(); return outcome==='missing'?undefined:done; });
  const p=f.bonds.playQuestionVisit('rio',{signal:controller.signal});
  if(outcome==='throw')await assert.rejects(p,/expected/); else assert.equal(await p,false);
  assert.equal(s.flags[f.stages.questionDoneKey('rio')],undefined);
});
await check('Rio third story at heart2 reaches heart3 and asks in the same visit, with one normal reward',async f=>{
  const s=f.core.state;s.story.rio=2;s.affinity.rio=21;s.met.rio=true;
  f.setPlay(async scene=>{
    if((typeof scene==='string'?scene:scene.dialogue_id)==='ch1_rio_bond_question') {
      assert.equal(s.affinity.rio,33,'ordinary story reward opens the question before it is played');
      f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:1});
    }
    return done;
  });
  assert.equal(await f.spots.visitChar('rio'),true);
  assert.equal(s.story.rio,3);assert.equal(s.affinity.rio,33);assert.equal(s.visits.rio,1);
  close(s.affinityCarry.rio,.75);
  assert.equal(f.bonds.questionVisitDue('rio'),false);
  assert(s.flags[f.stages.questionDoneKey('rio')]);
  assert.deepEqual(f.plays.map(([x])=>typeof x==='string'?x:x.dialogue_id),['ch1_rio_third','ch1_rio_bond_question']);
  const loaded=f.roundTrip();assert.equal(loaded.affinity.rio,33);assert.equal(loaded.romanceChoices.bond_q1_rio.value,1);
});
for(const lecture of [true,false]) await check(`Sumi second stage ${lecture?'swaps to the follow-up after the opening lecture':'keeps the lecture for saves that did not read it'} (#4878)`,async f=>{
  const s=f.core.state;s.story.sumi=1;s.met.sumi=true;s.affinity.sumi=12;
  if(lecture) s.flags._ch1_opening={introDone:true,nameLater:true,nicknameDone:true,lectureDone:true};
  f.setPlay(async()=>done);
  assert.equal(await f.spots.visitChar('sumi'),true);
  const expected=lecture?'ch1_sumi_basics_followup':'ch1_sumi_basics';
  assert.deepEqual(f.plays.map(([x])=>typeof x==='string'?x:x.dialogue_id),[expected]);
  assert.equal(s.story.sumi,2,'the stage count advances the same way either way');
  assert.equal(f.stages.visitStoryScene(s,'sumi','ch1_sumi_training'),'ch1_sumi_training','later stages are not swapped');
  assert.equal(f.stages.visitStoryScene(s,'naru','ch1_sumi_basics'),'ch1_sumi_basics','only Sumi\'s own stage is swapped');
});
for(const outcome of ['cancel','missing','throw','abort','load']) await check(`Rio joined question ${outcome}: no second story reward or invented answer`,async f=>{
  const s=f.core.state;s.story.rio=2;s.affinity.rio=21;s.met.rio=true;const controller=new AbortController();
  f.setPlay(async scene=>{
    const id=typeof scene==='string'?scene:scene.dialogue_id;
    if(id==='ch1_rio_third')return done;
    if(outcome==='throw')throw Error('expected joined failure');
    if(outcome==='abort')controller.abort();
    if(outcome==='load')f.core.newGame();
    return outcome==='missing'?undefined:outcome==='cancel'?{cancelled:true}:done;
  });
  const p=f.spots.visitChar('rio',{signal:controller.signal});
  if(outcome==='throw')await assert.rejects(p,/expected joined failure/);else assert.equal(await p,false);
  // The completed sample retains the existing afterStory boundary, also used by Tsumugi.
  assert.equal(s.story.rio,3);assert.equal(s.affinity.rio,33);close(s.affinityCarry.rio,.75);
  assert(!s.flags[f.stages.questionDoneKey('rio')]);assert(!s.romanceChoices.bond_q1_rio);assert.equal(s.visits.rio||0,0);
  if(outcome!=='load'){
    f.roundTrip();const before=f.core.state.affinity.rio;
    f.setPlay(async()=>{f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:0});return done;});
    assert.equal(await f.spots.visitChar('rio'),true);
    assert.equal(f.core.state.story.rio,3,'old unfinished question resumes without repeating the sample');
    assert.equal(f.core.state.affinity.rio-before,7,'the retry is the existing standalone talk, not another story reward');
    assert.equal(f.core.state.romanceChoices.bond_q1_rio.value,0);
  }
});
await check('Rio joined question: below heart3 waits, old completed question never reopens',async f=>{
  const s=f.core.state;s.story.rio=3;s.affinity.rio=32;
  assert.equal(await f.bonds.afterStory('ch1_rio_third'),true);assert.equal(f.plays.length,0);
  f.stats.gainAffinity('rio',2);assert.equal(f.bonds.questionVisitDue('rio'),true);
  s.flags[f.stages.questionDoneKey('rio')]=true;s.romanceChoices.bond_q1_rio={char:'rio',value:0};
  assert.equal(await f.bonds.afterStory('ch1_rio_third'),true);assert.equal(f.plays.length,0);
});
for(const value of [0,1]) await check(`Rio neutral route ${value}: six stories and finale take seven interactions`,async f=>{
  const s=f.core.state;s.met.rio=true;s.affinity.rio=9;s.stats.charm=10;
  f.setPlay(async scene=>{
    const id=typeof scene==='string'?scene:scene.dialogue_id;
    if(id==='ch1_rio_bond_question')f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:value});
    if(id==='ch1_rio_bond_finale')f.bonds.recordRomanceChoice({id:'bond_q2_rio',romance_char:'rio'},{romance:value});
    return done;
  });
  let visits=0;
  while(!s.finales.rio&&visits<10){s.day++;assert.equal(await f.spots.visitChar('rio'),true);visits++;}
  assert.equal(visits,7);assert.equal(s.story.rio,6);assert.equal(s.visits.rio,7);
  assert.equal(s.finales.rio.route,value?'romance':'friend');assertMouthpieces(s, 'rio');
  assert.equal(s.romanceChoices.bond_q1_rio.value,value);
});
await check('Rio actual shop: interrupted joined question keeps the visit boundary; next-day saved answer grants one sample',async f=>{
  let s=f.core.state;Object.assign(s,{phase:'daily',day:5,slot:1,money:10000,stamina:100});
  s.met.rio=true;s.story.rio=2;s.affinity.rio=21;
  const context=vm.createContext({console,visitChar:f.spots.visitChar,addStamina:f.stats.addStamina,cueTransition:()=>{},toast:()=>{},RIO_AWAY_DAY:1,FLAVOR_BOX_GRAMS:50});
  Object.defineProperty(context,'state',{get:()=>f.core.state});
  const hours=fs.readFileSync(path.join(sourceRoot,'daily/spot-hours.js'),'utf8');
  const a=hours.indexOf('export function rioUnavailable(save)'),b=hours.indexOf('export function spotTimeNote',a);
  vm.runInContext(hours.slice(a,b).replace('export ','').replace('rioUnavailable(save)','rioVisitReason(save)')+'\nthis.rioUnavailable=()=>rioVisitReason(state);',context);
  const source=fs.readFileSync(path.join(sourceRoot,'daily/shop.js'),'utf8');
  const stock=source.slice(source.indexOf('export function addFlavorStock('),source.indexOf('export const ownsFlavor'));
  const visit=source.slice(source.indexOf('export async function visitRio('));
  vm.runInContext((stock+visit).replace(/\bexport /g,'')+'\nthis.visit=visitRio;',context);
  f.setPlay(async scene=>{
    const id=typeof scene==='string'?scene:scene.dialogue_id;
    if(id==='ch1_rio_third'){s.flags._rio_sample=true;return done;}
    f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:0});return {cancelled:true};
  });
  assert.equal(await context.visit(),false);
  assert.equal(s.stamina,86);assert.equal(s.visitedDay.rio,5);assert.equal(s.story.rio,3);assert.equal(s.affinity.rio,33);
  assert.equal(s.romanceChoices.bond_q1_rio.value,0);assert(!s.flags._rio_sample_received);assert(!s.flavorStock.nightside_earlgrey);
  f.roundTrip();s=f.core.state;const saved=clone(s);
  assert.equal(await context.visit(),false);assert.deepEqual(clone(s),saved,'same-day retry is unavailable, not charged twice');
  s.day=6;
  f.setPlay(async scene=>{assert.equal(scene.dialogue_id,'ch1_rio_bond_question');assert(!scene.lines.some(x=>x.type==='choice'&&x.id==='bond_q1_rio'));return done;});
  assert.equal(await context.visit(),true);
  assert.equal(s.stamina,72);assert.equal(s.money,10000);assert.equal(s.story.rio,3);
  assert.equal(s.affinity.rio,40);assert(s.flags._rio_affinity_question_done&&s.flags._rio_sample_received);
  assert.equal(s.flavorStock.nightside_earlgrey,50);assert.equal(s.romanceChoices.bond_q1_rio.value,0);
  f.roundTrip();s=f.core.state;s.day=7;f.setPlay(async()=>done);
  assert.equal(await context.visit(),true);assert.equal(s.flavorStock.nightside_earlgrey,50,'later visits cannot refill the sample');
});
await check('legacy current/carry/history stay intact; deferred ordinary credit releases once without reading stages across SAVE/LOAD', async f => {
  let s=f.core.state;s.affinity.tsumugi=66;s.affinityCarry.tsumugi=.7;
  s.flags._tsumugi_affinity_waiting_pts=34;s.flags._tsumugi_affinity_waiting_released=true;s.flags._tsumugi_affinity_released_pts=15;
  assert.equal(f.stats.releaseAffinity('tsumugi'),19);assert.equal(s.affinity.tsumugi,85);
  assert.equal(s.story.tsumugi||0,0);assert.equal(s.flags[f.stages.questionDoneKey('tsumugi')],undefined);
  assert.equal(s.flags._tsumugi_affinity_waiting_pts,34);assert.equal(s.flags._tsumugi_affinity_released_pts,15);
  assert.equal(s.flags._tsumugi_affinity_stage_released_pts,19);close(s.affinityCarry.tsumugi,.7);
  s=f.roundTrip();assert.equal(f.stats.releaseAffinity('tsumugi'),0);assert.equal(s.affinity.tsumugi,85);
  close(s.affinityCarry.tsumugi,.7);assert.equal(s.story.tsumugi||0,0);
});
await check('LIME .75/carry crosses unread hearts; old credit releases once', async f => {
  const s=f.core.state;s.story.naru=0;s.affinity.naru=8;
  for(let i=0;i<2;i++) f.stats.gainAffinity('naru',1,{source:'lime'});
  close(s.affinityCarry.naru,.275);assert.equal(s.affinity.naru,9);assert.equal(s.flags._naru_affinity_waiting_pts||0,0);
  f.tick();assert.equal(f.events.filter(e=>e.type==='affinity-gain').length,1);
  s.flags._naru_affinity_waiting_pts=1;
  assert.equal(f.stats.releaseAffinity('naru'),1);assert.equal(f.stats.releaseAffinity('naru'),0);
  f.stats.gainAffinity('naru',2,{source:'lime'});assert.equal(s.affinity.naru,11);
  close(s.affinityCarry.naru,.55);
  f.stats.gainAffinity('naru',2,{remote:true});
  s.affinityCarry.naru=0;const metBefore=s.affinity.naru;
  f.stats.gainAffinity('naru',5);assert.equal(s.affinity.naru,metBefore+4);close(s.affinityCarry.naru,.25);
  assert.equal(s.story.naru,0);
});
await check('LIME reply feedback follows actual fractional progress without ordinary story caps, SAVE/LOAD and integer rollover', async f => {
  let s = f.core.state; s.story.naru = 1; s.affinity.naru = 9;
  const deltas = [], opts = { source: 'lime', onGain: delta => deltas.push(delta) };
  for (let i=0;i<5;i++) { f.stats.gainAffinity('naru',1,opts); s=f.roundTrip(); }
  assert.equal(deltas.length,5); deltas.forEach(delta=>close(delta,.6375));
  assert.equal(s.affinity.naru,12); close(s.affinityCarry.naru,.1875);
  f.tick(); assert.equal(f.events.filter(e=>e.type==='affinity-gain').length,0,'reply feedback must not also show a heart card');
  s.affinity.naru=19;
  f.stats.gainAffinity('naru',2,opts); assert.equal(deltas.length,6);close(deltas.at(-1),1.275);assert.equal(s.story.naru,1);
  s.affinity.naru=18; s.affinityCarry.naru=.9;
  f.stats.gainAffinity('naru',1,opts); close(deltas.at(-1),.6375); assert.equal(s.affinity.naru,19);close(s.affinityCarry.naru,.5375);
  const n=deltas.length; f.stats.gainAffinity('naru',0,opts); assert.equal(deltas.length,n);
  // Existing private bond formula is separate from ordinary LIME's scale.
  s.lovers=['tsumugi']; s.lovePts.tsumugi=9; s.loveLevel.tsumugi=1;
  f.stats.bond.private=true; f.stats.gainAffinity('tsumugi',3,opts); f.stats.bond.private=false;
  close(deltas.at(-1),1.5); assert.equal(s.lovePts.tsumugi,10); close(s.loveCarry.tsumugi,.5);
});
await check('samechan introduction: cancellation cannot grant846; normal read gives exactly heart1', async f => {
  const s=f.core.state;f.setPlay(async()=>({cancelled:true}));assert.equal(await f.samechan.playSamechanEncounter(),false);
  assert(!s.flags._samechan_first_encounter);assert.equal(f.stats.affinityLevel('samechan'),0);
  f.setPlay(async()=>done);assert.equal(await f.samechan.playSamechanEncounter(),true);assert.equal(f.stats.affinityLevel('samechan'),1);
  const pts=s.affinity.samechan;assert.equal(await f.samechan.playSamechanEncounter(),false);assert.equal(s.affinity.samechan,pts);
});
await check('samechan shop cancellation keeps receipt unpaid/unread, retry completes once', async f => {
  // 店は試煙会の次の日から開く（#5293）。開店後の来店で確かめる
  const s=f.core.state;s.chapter=2;s.flags._samechan_first_encounter=true;s.flags._shishark_opened=true;s.affinity.samechan=9;
  const spot={id:'shishark',cost:3000,stamina:-10};const money=s.money;
  f.setPlay(async()=>({cancelled:true}));assert.equal(await f.samechan.visitSamechan(spot),false);
  assert.equal(s.money,money);assert.equal(s.story.samechan||0,0);assert.equal(s.flags._samechan_visit.complete,false);
  f.setPlay(async()=>done);assert.equal(await f.samechan.visitSamechan(spot),true);assert.equal(s.money,money-3000);
  assert.equal(await f.samechan.visitSamechan(spot),true);assert.equal(s.money,money-3000);assert.equal(s.story.samechan,1);
});
await check('#2035 hiyori bond definitions match the released scenes and save keys', async f => {
  const { BOND_FINALES, BOND_QUESTIONS } = f.bonds;
  assert.deepEqual({ ...BOND_FINALES.hiyori }, {
    dialogue: 'hiyori_bond_finale', gift: 'suyaki_hiyori', question: 'bond_q2_hiyori',
    flag: '_hiyori_bond_finale_done', night: true,
  });
  const { dialogue, choice, host, when } = BOND_QUESTIONS.hiyori;
  assert.deepEqual({ dialogue, choice, host, when }, {
    dialogue: 'hiyori_bond_question', choice: 'bond_q1_hiyori', host: 'hiyori_work_talk', when: 'after',
  });
  const route = f.hiyoriRoute.hiyoriRoute();
  assert.deepEqual({ ...route.finale }, { ...BOND_FINALES.hiyori });
  assert.deepEqual({ ...route.question }, { dialogue, choice, host, flag: '_hiyori_bond_question_done' });
  assert.equal(BOND_QUESTIONS.hiyori.flag, route.question.flag);
  for (const def of [BOND_FINALES.hiyori, BOND_QUESTIONS.hiyori]) {
    assert(Object.values(Object.getOwnPropertyDescriptors(def)).every(field => 'value' in field));
  }
});

await check('#2035 hiyori deferred route keeps questions and finales closed', async f => {
  const loaded = f.db.hiyori;
  const s = f.core.state;
  s.met.hiyori = true;
  s.flags._hiyori_work_talk_done = s.flags._hiyori_real_self_known = true;
  assert.equal(f.bonds.hiyoriQuestionReady(), true);
  for (const hiyori of [undefined, {}, { route: { ...loaded.route, enabled: false } }]) {
    f.db.hiyori = hiyori;
    const before = JSON.stringify(f.core.state);
    assert.equal(f.bonds.hiyoriQuestionReady(), false);
    assert.equal(f.hiyoriRoute.hiyoriFinaleReady(), false);
    assert.equal(f.bonds.finaleDue('hiyori'), false);
    assert.equal(await f.bonds.playQuestionVisit('hiyori'), false);
    assert.equal(await f.bonds.playFinale('hiyori'), false);
    assert.equal(await f.bonds.afterStory('hiyori_work_talk'), !hiyori?.route);
    assert.equal(f.bonds.isFinaleEvent('hiyori_bond_finale'), !!hiyori?.route);
    assert.equal(JSON.stringify(f.core.state), before);
    assert.equal(f.plays.length, 0);
  }
});

await check('hiyori numeric growth is independent while connected route/question prerequisites remain', async f => {
  const s=f.core.state;const route=f.db.hiyori.route;
  for(const e of route.events) if(e.id!=='axe_reveal'&&e.id!=='work_talk')s.flags[e.flag]=true;
  s.affinity.hiyori=33;assert.equal(f.stats.affinityPointCap('hiyori'),Infinity);
  assert.equal(f.stages.pendingAffinityStage(s,'hiyori',f.db).level,3);
  delete s.flags._hiyori_tonari_return_done;assert.equal(f.stats.affinityPointCap('hiyori'),Infinity);
  assert(f.stats.affinityGateWaiting('hiyori'));assert.equal(f.bonds.hiyoriQuestionReady(),false);
  f.stats.gainAffinity('hiyori',100);assert.equal(s.affinity.hiyori,118);assert(!s.flags._hiyori_tonari_return_done);assert(!s.flags._hiyori_work_talk_done);
  s.flags._hiyori_tonari_return_done=true;s.flags._hiyori_real_self_known=true;s.flags._hiyori_work_talk_done=true;
  assert.equal(f.stats.affinityPointCap('hiyori'),Infinity);
  s.flags._hiyori_bond_question_done=true;assert.equal(f.stats.affinityPointCap('hiyori'),Infinity);
});
await check('hiyori ♥4 peach talk and ♥5 promise (#2025) follow the ♥3 question and gate the finale; settled saves are not blocked', async f => {
  const s=f.fresh();const route=f.db.hiyori.route,R=f.hiyoriRoute,pts=f.stats.AFFINITY_RANK_PTS;
  const hearts=['peach_talk','promise'];
  assert.deepEqual(route.storyEvents.slice(-2),hearts);
  for(const id of hearts){const e=route.events.find(x=>x.id===id);assert(e.untilFinale,id);assert(f.db.dialogues[e.dialogue]?.lines?.length,id);}
  assert.deepEqual(f.db.dialogues.hiyori_peach_talk.metadata.flavor_lesson,{peach:1});
  s.chapter=1;s.slot=1;s.met.hiyori=true;s.contacts.push('hiyori');
  for(const e of route.events) if(!hearts.includes(e.id)&&!e.relationship&&!e.contact)s.flags[e.flag]=true;
  s.affinity.hiyori=pts[3];
  assert.equal(R.hiyoriEventStatus('peach_talk'),'prerequisites','question first');
  s.flags._hiyori_bond_question_done=true;
  assert.equal(R.hiyoriEventStatus('peach_talk'),'prerequisites','♥4 first');
  assert.deepEqual({...f.stages.pendingAffinityStage(s,'hiyori',f.db)},{level:4,scene:'hiyori_peach_talk',done:false});
  s.affinity.hiyori=pts[4];
  assert.equal(R.hiyoriEventStatus('peach_talk'),'ready');assert.equal(R.hiyoriEventStatus('promise'),'prerequisites');
  assert.equal(R.hiyoriStoriesDone(),false);assert.equal(R.hiyoriFinaleReady(),false);
  s.flags._hiyori_peach_talk_done=true;
  assert.deepEqual({...f.stages.pendingAffinityStage(s,'hiyori',f.db)},{level:5,scene:'hiyori_promise',done:false});
  assert.equal(R.hiyoriEventStatus('promise'),'prerequisites','♥5 first');
  s.affinity.hiyori=pts[5];assert.equal(R.hiyoriEventStatus('promise'),'ready');
  s.slot=0;assert.equal(R.hiyoriEventStatus('promise'),'time','night scene');s.slot=1;
  // 締めくくりは第3章まで。♥4・♥5も同じ範囲で読めないと、第3章で♥5に届いた保存が詰む。
  s.chapter=3;assert.equal(R.hiyoriEventStatus('promise'),'ready','chapter 3 finale window');s.chapter=4;assert.equal(R.hiyoriEventStatus('promise'),'chapter');s.chapter=1;
  assert.equal(R.hiyoriStoriesDone(),false);
  s.flags._hiyori_promise_done=true;assert.equal(R.hiyoriStoriesDone(),true);
  assert.equal(f.stages.pendingAffinityStage(s,'hiyori',f.db),null);
  // 追加前に締めくくりまで済んだ保存: 未読の♥4・♥5は出さず、締めくくり後の判定も止めない。既読は補完しない。
  for(const settle of [x=>{x.finales.hiyori={route:'friend'};},x=>{x.flags._friend_hiyori=true;},x=>{x.lovers.push('hiyori');}]){
    const old=f.fresh();old.chapter=1;old.slot=1;old.met.hiyori=true;old.contacts.push('hiyori');old.affinity.hiyori=pts[5];
    for(const e of route.events) if(!hearts.includes(e.id)&&!e.relationship&&!e.contact)old.flags[e.flag]=true;
    old.flags._hiyori_bond_question_done=true;settle(old);
    for(const id of hearts)assert.equal(R.hiyoriEventStatus(id),'relationship',id);
    assert.equal(R.hiyoriStoriesDone(),true);
    assert.equal(f.stages.pendingAffinityStage(old,'hiyori',f.db),null);
    assert(!old.flags._hiyori_peach_talk_done&&!old.flags._hiyori_promise_done,'no backfilled reads');
  }
});
await check('chapter2 actual flags: chat/followup/ageha three visits are independent completion evidence', async f => {
  for(const id of ['ageha','kumicho','kuraudo']) {
    const s=f.fresh();assert.equal(f.stats.affinityPointCap(id),Infinity);
    s.flags._ch2_talks={[id]:1};assert.equal(f.stats.affinityPointCap(id),Infinity);
    s.flags._ch2_followup_done={[id]:true};
    assert.equal(f.stats.affinityPointCap(id),Infinity);
    if(id==='ageha')for(const [i,key]of ['gyaru','newcomer','magazine'].entries()){
      s.flags[`_ch2_read_remake_ch2_ageha_${key}`]=true;
      assert.equal(f.stats.affinityPointCap(id),Infinity);
    }
  }
});
await check('chapter2 kumicho/kuraudo finale (#2027): after every visit story and ♥5 only, once, with the gift', async f => {
  for (const id of ['kumicho','kuraudo']) {
    assert.equal(f.bonds.BOND_FINALES[id].gift, id === 'kuraudo' ? 'suyaki_rei' : 'suyaki_kumicho');
    const s=f.core.state;s.chapter=2;s.met[id]=true;s.affinity[id]=66;
    f.db.dialogues[`ch2_${id}_bond_finale`]={dialogue_id:`ch2_${id}_bond_finale`,lines:[{speaker:'',face:'',text:'x'}]};
    assert.equal(f.bonds.finaleDue(id),false,'no visit story has been read');
    const entries=f.stages.CH2_VISIT_STORIES[id];
    const read=e=>{ if(e.done)(s.flags[e.done]||={})[id]=true; else s.flags[`_ch2_read_${e.scene}`]=true; };
    entries.slice(0,-1).forEach(read);
    assert.equal(f.bonds.finaleDue(id),false,'the ♥5 visit story is still unread');
    read(entries.at(-1));
    assert.equal(f.bonds.finaleDue(id),true);
    s.affinity[id]=65;assert.equal(f.bonds.finaleDue(id),false,'needs ♥5');s.affinity[id]=66;
    assert.equal(f.bonds.finaleAtVisit(id),true,'met at the shop, day or night');
    assert.equal(await f.bonds.playFinale(id),true);
    assertMouthpieces(s, id);
    assert.equal(s.finales[id].route,'friend','no romance question: friendship landing');
    assert.equal(f.bonds.finaleDue(id),false);
    assert.equal(await f.bonds.playFinale(id),false,'once');
    assertMouthpieces(s, id);
  }
});
await check('ageha ♥3 question (#1988): after the newcomer visit, once, recorded only by the actual answer', async f => {
  const s=f.core.state;s.chapter=2;s.met.ageha=true;s.affinity.ageha=33;
  f.db.dialogues.ch2_ageha_bond_question={dialogue_id:'ch2_ageha_bond_question',lines:[{type:'choice',id:'bond_q1_ageha',romance_char:'ageha',choices:[{text:'a',next:'r',romance:1},{text:'b',next:'f',romance:0}]}],branches:{r:[],f:[]}};
  assert.equal(f.stats.AFFINITY_GATE_CHOICES.ageha,'bond_q1_ageha');
  assert.equal(f.bonds.questionVisitDue('ageha'),false,'the newcomer visit has not been read');
  s.flags._ch2_talks={ageha:1};s.flags._ch2_followup_done={ageha:true};
  assert.equal(f.stages.pendingAffinityStage(s,'ageha').scene,'remake_ch2_ageha_gyaru');
  s.flags._ch2_read_remake_ch2_ageha_gyaru=true;s.flags._ch2_read_remake_ch2_ageha_newcomer=true;
  { const stage=f.stages.pendingAffinityStage(s,'ageha'); assert.equal(stage.level,3); assert.equal(stage.scene,'ch2_ageha_bond_question'); assert.equal(stage.done,false); }
  assert.equal(f.bonds.questionVisitDue('ageha'),true);
  s.affinity.ageha=32;assert.equal(f.bonds.questionVisitDue('ageha'),false,'needs ♥3');s.affinity.ageha=33;
  assert.equal(await f.bonds.playQuestionVisit('ageha'),false,'reading without the answer records nothing');
  assert(!s.flags._ageha_affinity_question_done);assert.equal(f.bonds.questionVisitDue('ageha'),true);
  f.setPlay(async()=>{f.bonds.recordRomanceChoice({id:'bond_q1_ageha',romance_char:'ageha'},{romance:1});return done;});
  assert.equal(await f.bonds.playQuestionVisit('ageha'),true);
  assert(s.flags._ageha_affinity_question_done);
  assert.equal(JSON.stringify(s.romanceChoices.bond_q1_ageha),JSON.stringify({char:'ageha',value:1,day:s.day}));
  assert.equal(f.bonds.questionVisitDue('ageha'),false);
  assert.equal(f.stages.pendingAffinityStage(s,'ageha').scene,'remake_ch2_ageha_magazine');
  assert.equal(await f.bonds.playQuestionVisit('ageha'),false,'asked once');
  assert.equal(f.bonds.recordRomanceChoice({id:'bond_q1_ageha',romance_char:'ageha'},{romance:0}),false,'re-reading cannot flip the answer');
  assert.equal(s.romanceChoices.bond_q1_ageha.value,1);
  // 恋愛寄りの答えで恋愛の方向は開くが、日常の告白予約（romanceRouteOpen）は開かず、第3章の入口（ch3-romance-entry.js）だけが読む。
  // 締めくくり（#2023）は♥5の会話まで読むまで出ない。
  s.affinity.ageha=66;assert.equal(f.bonds.romanceOpen('ageha'),true);assert.equal(f.romance.romanceRouteOpen('ageha'),false);
  assert.equal(f.bonds.finaleDue('ageha'),false);
  // 友情寄りの答えも一度で確定し、以後の質問は出ない。
  const t=f.fresh();t.chapter=2;t.affinity.ageha=33;t.flags._ch2_talks={ageha:1};t.flags._ch2_followup_done={ageha:true};
  t.flags._ch2_read_remake_ch2_ageha_gyaru=true;t.flags._ch2_read_remake_ch2_ageha_newcomer=true;
  f.setPlay(async()=>{f.bonds.recordRomanceChoice({id:'bond_q1_ageha',romance_char:'ageha'},{romance:0});return done;});
  assert.equal(await f.bonds.playQuestionVisit('ageha'),true);
  assert.equal(t.romanceChoices.bond_q1_ageha.value,0);assert.equal(f.bonds.questionVisitDue('ageha'),false);
  assert.equal(f.stages.pendingAffinityStage(t,'ageha').scene,'remake_ch2_ageha_magazine');
});
await check('ageha ♥5 gummy stage and MELTY PUFF finale (#2023): once, gift, route from the ♥3 answer, no chapter-2 confession', async f => {
  f.db.dialogues.ch2_ageha_bond_finale={dialogue_id:'ch2_ageha_bond_finale',lines:[{speaker:'ageha',face:'smile',text:'x'}]};
  const ready=(romance)=>{
    const s=f.fresh();s.chapter=2;s.met.ageha=true;s.affinity.ageha=48;s.flags._ch2_talks={ageha:1};s.flags._ch2_followup_done={ageha:true};
    for(const k of ['gyaru','newcomer','magazine'])s.flags[`_ch2_read_remake_ch2_ageha_${k}`]=true;
    s.romanceChoices.bond_q1_ageha={char:'ageha',value:romance,day:3};if(romance>0)s.romance.ageha=1;s.flags._ageha_affinity_question_done=true;
    return s;
  };
  for(const romance of [1,0]){
    const s=ready(romance);
    { const stage=f.stages.pendingAffinityStage(s,'ageha'); assert.equal(stage.level,5); assert.equal(stage.scene,'remake_ch2_ageha_gummy'); }
    s.affinity.ageha=66;assert.equal(f.bonds.finaleDue('ageha'),false,'the ♥5 talk is unread');
    s.flags._ch2_read_remake_ch2_ageha_gummy=true;assert.equal(f.stages.pendingAffinityStage(s,'ageha'),null);
    s.affinity.ageha=65;assert.equal(f.bonds.finaleDue('ageha'),false,'needs ♥5');s.affinity.ageha=66;
    assert.equal(f.bonds.finaleDue('ageha'),true);assert.equal(f.bonds.finaleAtVisit('ageha'),true);
    s.chapter=3;assert.equal(f.bonds.finaleDue('ageha'),false,'MELTY PUFF visits are chapter 2 only');
    // VOL02: 第3章でも東京へ発つ前の準備3日は柚ヶ谷へ通える。出発後は地図に無い。
    s.flags._ch3_prep={startDay:29,days:3,step:4,departed:false};assert.equal(f.bonds.finaleDue('ageha'),true,'MELTY PUFF before the Tokyo departure');
    s.flags._ch3_prep.departed=true;assert.equal(f.bonds.finaleDue('ageha'),false,'not after the departure');delete s.flags._ch3_prep;s.chapter=2;
    f.setPlay(async()=>({cancelled:true}));
    assert.equal(await f.bonds.playFinale('ageha',{deferSave:true}),false);assert(!s.finales.ageha);assertMouthpieces(s, 'ageha', false);
    f.setPlay(async()=>done);
    assert.equal(await f.bonds.playFinale('ageha',{deferSave:true}),true);
    assert.equal(s.finales.ageha.route,romance?'romance':'friend');assertMouthpieces(s, 'ageha');
    assert(!s.flags._confession_due,'the confession stays in chapter 3');assert.equal(f.romance.romanceRouteOpen('ageha'),false);
    assert.equal(f.bonds.settledFriend('ageha'),!romance,'only the friend route gets friend LIME');
    assert.equal(await f.bonds.playFinale('ageha',{deferSave:true}),false,'once');
    assertMouthpieces(s, 'ageha');
  }
});
for(const id of ['tsumugi','samechan']) for(const outcome of ['cancel','missing','load','abort','throw']) await check(`${id} lover public milestone ${outcome} stays unread/unrewarded`,async f=>{
  const s=f.core.state;s.chapter=2;s.lovers=[id];s.loveLevel[id]=1;s.lovePts[id]=9;const controller=new AbortController();
  f.setPlay(async()=>{if(outcome==='throw')throw Error('expected');if(outcome==='load')f.core.newGame();if(outcome==='abort')controller.abort();return outcome==='missing'?undefined:outcome==='cancel'?{cancelled:true}:done;});
  const p=f.romance.playLoverMilestone(id,{signal:controller.signal});
  if(outcome==='throw')await assert.rejects(p,/expected/);else assert.equal(await p,false);
  assert.equal(s.loverEventsSeen.length,0);assert.equal(s.lovePts[id],9);assert.equal(f.stats.bond.private,false);
});
await check('lover points wait for both connected scripts; private scale/carry and normal hearts remain separate', async f => {
  const s=f.core.state;s.chapter=2;s.lovers=['tsumugi'];s.loveLevel.tsumugi=1;s.lovePts.tsumugi=9;
  f.db.dialogues.lover_tsumugi_lv1_b={dialogue_id:'lover_tsumugi_lv1_b',lines:[{speaker:'',text:'port'}]};
  f.stats.gainAffinity('tsumugi',100);assert.equal(s.lovePts.tsumugi,9);
  f.stats.bond.private=true;f.stats.gainAffinity('tsumugi',100);f.stats.bond.private=false;
  assert.equal(s.lovePts.tsumugi,19);assert.equal(s.loveLevel.tsumugi,1);assert.equal(s.flags._tsumugi_love_waiting_pts,40);
  f.setPlay(async()=>done);assert.equal(await f.romance.playLoverMilestone('tsumugi'),true);
  assert.equal(s.lovePts.tsumugi,19);assert.equal(f.romance.loverMilestoneDue('tsumugi'),'lover_tsumugi_lv1_b');
  assert.equal(await f.romance.playLoverMilestone('tsumugi'),true);assert.equal(s.lovePts.tsumugi,32);assert.equal(s.loveLevel.tsumugi,2);
  assert.equal(f.stats.affinityLevel('tsumugi'),5);assert.equal(s.affinity.tsumugi,9);
  f.roundTrip();assert.equal(f.stats.releaseLoveAffinity('tsumugi'),0);assert.equal(f.core.state.lovePts.tsumugi,32);
});
await check('all romanceable casts: unread lover stage holds next level; normal completion releases to that next stage', async f => {
  for (const id of new Set([...f.stats.ROMANCEABLE,"mashiro"])) for (let level=1;level<5;level++) {
    const s=f.fresh();s.chapter=5;s.lovers=[id];s.loveLevel[id]=level;s.lovePts[id]=f.stats.AFFINITY_RANK_PTS[level];
    for(let n=1;n<level;n++) s.loverEventsSeen.push(`lover_${id}_lv${n}`,`lover_${id}_lv${n}_b`);
    f.stats.bond.private=true; f.stats.gainAffinity(id,100); f.stats.bond.private=false;
    assert.equal(s.loveLevel[id],level,`${id}:${level} skipped unread`);
    assert.equal(s.lovePts[id],f.stats.AFFINITY_RANK_PTS[level+1]-1);
    f.setPlay(async()=>done);
    assert.equal(await f.romance.playLoverMilestone(id),true,`${id}:${level} cannot read`);
    const extra = `lover_${id}_lv${level}_b`;
    // サメちゃんは本編の直後に _b を同じ対面で読む。既に読了していれば二度目は呼ばない。
    if (f.db.dialogues[extra] && !s.loverEventsSeen.includes(extra)) assert.equal(await f.romance.playLoverMilestone(id),true);
    assert.equal(s.loveLevel[id],level+1,`${id}:${level} did not unlock`);
    assert.equal(f.stats.releaseLoveAffinity(id),0);
  }
});
await check('hiyori lover Lv1-5 use the common ladder; the preview is not a stage',async f=>{
  const s=f.core.state;s.lovers=['hiyori'];s.loveLevel.hiyori=1;s.lovePts.hiyori=9;
  assert.equal(f.stages.pendingLoveStage(s,'hiyori',f.db),1);
  assert.equal(f.romance.loverMilestoneDue('hiyori'),'lover_hiyori_lv1');
  f.stats.bond.private=true;f.stats.gainAffinity('hiyori',30);f.stats.bond.private=false;
  assert.equal(s.loveLevel.hiyori,1,'unread Lv1 must hold the bond');
  f.setPlay(async()=>done);assert.equal(await f.romance.playLoverMilestone('hiyori'),true);
  assert.equal(s.loverEventsSeen.join(),'lover_hiyori_lv1');
  assert.equal(s.loveLevel.hiyori,1,'unread lv1_b holds the bond');
  assert.equal(f.romance.loverMilestoneDue('hiyori'),'lover_hiyori_lv1_b');
  assert.equal(await f.romance.playLoverMilestone('hiyori'),true);
  assert.equal(s.loverEventsSeen.join(),'lover_hiyori_lv1,lover_hiyori_lv1_b');
  assert.equal(s.loveLevel.hiyori,2);
  assert.ok(f.plays.every(([scene])=>!/preview/.test(typeof scene==='string'?scene:scene?.dialogue_id)));
});
await check('LOAD during old private scope cannot leak into new public gain or close new private scope',async f=>{
  const old=f.core.state;old.lovers=['tsumugi'];old.loveLevel.tsumugi=1;old.lovePts.tsumugi=9;
  let resolve; f.setPlay(()=>new Promise(r=>resolve=r));
  const pending=f.romance.playLoverMilestone('tsumugi');
  const s=f.fresh();s.lovers=['rio'];s.loveLevel.rio=1;s.lovePts.rio=9;
  f.stats.gainAffinity('rio',10);assert.equal(s.lovePts.rio,9,'old private context leaked across LOAD');
  const restore=f.stats.privateBondScope();resolve(done);assert.equal(await pending,false);
  assert.equal(f.stats.bond.private,true,'old finally closed new context');
  f.stats.gainAffinity('rio',10);assert.equal(s.lovePts.rio,14);restore();assert.equal(f.stats.bond.private,false);
});
await check('privateBondScope: nested scopes restore fully in LIFO order (#1361)',async f=>{
  assert.equal(f.stats.bond.private,false);
  const outer=f.stats.privateBondScope();assert.equal(f.stats.bond.private,true);
  const inner=f.stats.privateBondScope();
  inner();assert.equal(f.stats.bond.private,true,'inner close must keep the outer scope');
  outer();assert.equal(f.stats.bond.private,false,'outer close must restore the pre-scope value');
});
await check('privateBondScope: out-of-order close hands the restore target down (#1361)',async f=>{
  const outer=f.stats.privateBondScope();
  const inner=f.stats.privateBondScope();
  outer();assert.equal(f.stats.bond.private,true,'early outer close must not close the inner scope');
  inner();assert.equal(f.stats.bond.private,false,'last close must restore the pre-scope value');
});
await check('privateBondScope: sequential scopes, stale and double restores are inert (#1361)',async f=>{
  const first=f.stats.privateBondScope();first();assert.equal(f.stats.bond.private,false);
  const second=f.stats.privateBondScope();
  first();assert.equal(f.stats.bond.private,true,'stale restore must not close a live scope');
  second();second();assert.equal(f.stats.bond.private,false,'double restore must be a no-op');
  f.stats.bond.private=true;
  const third=f.stats.privateBondScope();third();
  assert.equal(f.stats.bond.private,true,'scope opened while private must restore to true');
  f.stats.bond.private=false;
});
await check('privateBondScope: LOAD-stale scope cannot close a scope on the new state (#1361)',async f=>{
  const stale=f.stats.privateBondScope();
  f.fresh();
  const live=f.stats.privateBondScope();
  stale();assert.equal(f.stats.bond.private,true,'stale restore must not close the new-state scope');
  live();assert.equal(f.stats.bond.private,false);
});
await check('question pending public caller rejects duplicate entry without a second play',async f=>{
  const s=f.core.state;s.affinity.rio=33;s.story.rio=3;let resolve;
  f.setPlay(()=>new Promise(r=>resolve=r));const p=f.bonds.playQuestionVisit('rio');
  assert.equal(await f.bonds.playQuestionVisit('rio'),false);assert.equal(f.plays.length,1);
  f.bonds.recordRomanceChoice({id:'bond_q1_rio',romance_char:'rio'},{romance:1});resolve(done);assert.equal(await p,true);
});
for (const chapter of [1,2]) for (const points of [32,33,34]) await check(`chapter-spanning visit at ${points} points in chapter${chapter}: one eligible stage or daily talk`,async f=>{
  const s=f.core.state;s.chapter=chapter;s.story.naru=3;s.affinity.naru=points;s.flags._cafe_introduced=true;
  assert.equal(f.spots.storyHeartReady('naru',3),points>=33);
  f.setPlay(async()=>done);assert.equal(await f.spots.visitChar('naru'),true);
  const normal=f.plays.filter(([scene])=>f.spots.VISIT_SEQ.naru.includes(typeof scene==='string'?scene:scene.dialogue_id));
  assert.equal(normal.length,points>=33?1:0);assert.equal(s.story.naru,points>=33?4:3);
});
await check('heart2.5 with heart2 seen uses daily talk and keeps the normal visit fee/action costs',async f=>{
  const s=f.core.state;s.chapter=2;s.story.naru=3;s.affinity.naru=26;s.affinityCarry.naru=.5;s.money=10000;s.flags._cafe_introduced=true;
  const stamina=f.stats.staminaAfter(-16);f.setPlay(async()=>done);
  assert.equal(await f.spots.visitRival({id:'naru',charId:'naru',cost:3000,stamina:-16}),true);
  assert.equal(s.money,7000);assert.equal(s.stamina,stamina);assert.equal(s.story.naru,3);assert.equal(s.visits.naru,1);
  assert(f.plays.some(([scene])=>String(scene).startsWith('remake_repeat_naru_')));
});
await check('LIME-only heart3 unlocks oldest unread; a visit never chains heart2 into heart3',async f=>{
  const s=f.core.state;s.chapter=2;s.story.naru=2;s.affinity.naru=25;s.flags._cafe_introduced=true;
  f.stats.gainAffinity('naru',13,{source:'lime'});assert.equal(s.affinity.naru,33);assert.equal(s.story.naru,2);
  f.setPlay(async()=>done);assert.equal(await f.spots.visitChar('naru'),true);assert.equal(s.story.naru,3);
  assert.deepEqual(f.plays.filter(([id])=>f.spots.VISIT_SEQ.naru.includes(id)).map(([id])=>id),['ch1_naru_third']);
  f.plays.length=0;assert.equal(await f.spots.visitChar('naru'),true);assert.equal(s.story.naru,4);
  assert.deepEqual(f.plays.filter(([id])=>f.spots.VISIT_SEQ.naru.includes(id)).map(([id])=>id),['ch1_naru_group_regulars']);
});
await check('readiness for a detached preview state uses that state and never changes save data',async f=>{
  const current=f.core.state;current.affinity.naru=0;const preview=clone(current);preview.chapter=2;preview.affinity.naru=33;
  assert.equal(f.spots.storyHeartReady('naru',3,preview),true);assert.equal(current.affinity.naru,0);assert.equal(preview.story.naru||0,0);
});
await check('ordinary stage and independent facility introduction remain separate in one visit',async f=>{
  const s=f.core.state;s.affinity.naru=33;s.story.naru=1;f.setPlay(async()=>done);
  assert(f.db.dialogues.ch1_naru_cafe_intro);assert.equal(await f.spots.visitChar('naru'),true);
  assert.equal(s.story.naru,2);assert(s.flags._cafe_introduced);
  assert.deepEqual(f.plays.map(([id])=>id),['ch1_naru_second','ch1_naru_cafe_intro']);
});
for (const outcome of ['cancel','missing','throw','abort','load']) await check(`high numeric affinity ${outcome} keeps oldest stage unread/unrewarded`,async f=>{
  const s=f.core.state;s.chapter=2;s.story.naru=2;s.affinity.naru=48;s.flags._cafe_introduced=true;
  const controller=new AbortController();
  f.setPlay(async()=>{if(outcome==='throw')throw Error('expected');if(outcome==='load')f.core.newGame();if(outcome==='abort')controller.abort();return outcome==='missing'?undefined:outcome==='cancel'?{cancelled:true}:done;});
  const p=f.spots.visitChar('naru',{signal:controller.signal});
  if(outcome==='throw')await assert.rejects(p,/expected/);else assert.equal(await p,false);
  assert.equal(s.story.naru,2);assert.equal(s.affinity.naru,48);assert.equal(s.visits.naru||0,0);
});

await check('chapter 5: PEPPERMINT resumes at the unread story, with one charge and the real name invitation', async f => {
  const s = f.fresh();
  Object.assign(s, { chapter: 5, day: 76, slot: 0, money: 30000, stamina: 100 });
  s.met.minto = true;
  s.story.minto = 2;
  s.affinity.minto = 80;
  const shop = f.shops.chapterFiveShopById('minto');
  const visit = () => f.shops.performChapterFiveShop(shop);
  assert(f.shops.chapterFiveShopHasNew(shop));
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_minto_shop');
  assert(f.shops.chapterFiveShopHasNew(shop));
  f.setPlay(async () => ({ cancelled: true }));
  assert(!(await visit()).used);
  assert.deepEqual([s.story.minto, s.money, s.stamina], [2, 27000, 84]);
  f.setPlay(async scene => {
    if (scene === 'ch1_minto_identity_reveal') s.flags._minto_identity_revealed = true;
    return done;
  });
  for (const id of ['ch1_minto_identity_reveal', 'ch1_minto_third', 'ch1_minto_group_regulars', 'ch1_minto_fourth']) {
    assert((await visit()).used);
    assert.equal(f.plays.at(-1)[0], id);
  }
  assert.deepEqual([s.story.minto, s.money, s.stamina, s.flags._ch5_shop_talks.minto], [5, 15000, 20, 1]);
  const mail = () => f.phone.morningMessages().some(m => m.accept_event === 'ch1_minto_fifth');
  s.flags._ch2_region = 'tokyo';
  assert(!mail());
  s.flags._ch2_region = 'home';
  assert(mail());
  const msg = f.phone.morningMessages().find(m => m.accept_event === 'ch1_minto_fifth');
  s.flags[`_invited_${msg.id}`] = true;
  s.inbox.push({ id: msg.id, day: s.day, chapter: 5, msg, read: true, done: true, result: 'declined' });
  s.day++;
  assert(!mail());
  s.day++;
  assert(mail());
  s.flags._minto_name_known = true;
  assert(!mail());
  s.slot = 1;
  assert(f.bonds.questionVisitDue('minto'), 'a legacy save that knows her real name needs no duplicate introduction');
  // 第5章でも♥3の問いは恋愛・友情を選ぶ（RMC01）。答えを記録して読み終える
  f.setPlay(async scene => {
    if (scene?.dialogue_id === f.bonds.bondQuestion('minto').dialogue) f.bonds.recordRomanceChoice({ id: 'bond_q1_minto', romance_char: 'minto' }, { romance: 1 });
    return done;
  });
  assert((await visit()).used);
  assert.equal(s.romanceChoices.bond_q1_minto.value, 1);
  assert(s.flags._minto_affinity_question_done);
  s.stamina = 50;
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch1_minto_phantom_smell');
  assert.equal(s.story.minto, 6);
  s.lovers.push('minto');
  assert(!f.shops.chapterFiveShopHasNew(shop));
  s.stamina = 50;
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_minto_shop_b');
});

await check('chapter 5 (RMC02): the 2F showroom returns to Rio’s unread stories, question and finale after the first talk', async f => {
  const s = f.fresh();
  Object.assign(s, { chapter: 5, day: 76, slot: 1, money: 30000, stamina: 100 });
  s.met.rio = true;
  s.story.rio = 2;
  s.affinity.rio = 80;
  const shop = f.shops.chapterFiveShowroom(s);
  assert(shop, 'the 2F is open at night once Rio is known');
  const visit = () => f.shops.performChapterFiveShop(shop);
  assert(f.shops.chapterFiveShopHasNew(shop), 'an unread story marks the 2F');
  // 帰国後の最初の来店は、第5章の通いの小会話（おかえり）
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_rio_shop');
  assert.equal(s.story.rio, 2);
  f.setPlay(async scene => {
    const id = typeof scene === 'string' ? scene : scene?.dialogue_id;
    if (id === f.bonds.bondQuestion('rio').dialogue) f.bonds.recordRomanceChoice({ id: 'bond_q1_rio', romance_char: 'rio' }, { romance: 1 });
    if (id === 'ch1_rio_bond_finale') f.bonds.recordRomanceChoice({ id: 'bond_q2_rio', romance_char: 'rio' }, { romance: 1 });
    return done;
  });
  // 次の来店から、第1・2章の続き（段階の会話。♥3なら続けて問い）。代金は無く、体力は2階の分だけ
  s.stamina = 100;
  s.flags._rio_sample = true;
  const before = f.plays.length;
  assert((await visit()).used);
  const read = f.plays.slice(before).map(([scene]) => typeof scene === 'string' ? scene : scene?.dialogue_id);
  assert.deepEqual(read, ['ch1_rio_third', f.bonds.bondQuestion('rio').dialogue]);
  assert.deepEqual([s.story.rio, s.money, s.stamina], [3, 30000, 86]);
  assert.equal(s.romanceChoices.bond_q1_rio.value, 1, 'the chapter 5 question keeps the romance choice');
  assert(f.events.some(event => event.type === 'rioSample'), 'the sample hand-off is shared with the chapter 1-2 visit');
  // 残りの段階を読み終えた♥5で、締めくくりも第5章の2階で（恋愛を選べば告白の予約）
  s.story.rio = f.spots.VISIT_SEQ.rio.length;
  assert(f.bonds.finaleAtVisit('rio'));
  assert((await visit()).used);
  assert.deepEqual([s.finales.rio.chapter, s.finales.rio.route], [5, 'romance']);
  assertMouthpieces(s, 'rio');
  assert.equal(s.flags._confession_due, 'rio');
  assert.equal(f.romance.romanceRouteOpen('rio'), true);
  // 締めくくりの後は、第5章の通いの小会話に戻る
  assert((await visit()).used);
  assert(String(f.plays.at(-1)[0]).startsWith('ch5_rio_shop'));
});
await check('chapter 5 (RMC02): SHISHARK returns to Samechan’s relationship scenes after the first talk, without the opening-day visit', async f => {
  const s = f.fresh();
  Object.assign(s, { chapter: 5, day: 76, slot: 1, money: 30000, stamina: 100 });
  s.met.samechan = true;
  Object.assign(s.flags, { _samechan_nickname_known: true, _lime_contact_samechan: true, _shishark_opened: true });
  s.affinity.samechan = 80;
  f.db.samechan = { spot: JSON.parse(fs.readFileSync(new URL('../../data/dialogue/samechan.json', import.meta.url))).spot };
  const shop = f.shops.chapterFiveShopById('shishark');
  assert(shop);
  const cost = shop.cost || 0;
  const visit = async () => { s.day++; s.stamina = 100; return f.shops.performChapterFiveShop(shop); };
  // 第5章では開店の日の場面（samechan_shop_first）を読まない。最初は帰国後の小会話
  assert.equal(f.samechan.samechanRelationshipDue(), null);
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_samechan_shop');
  assert.equal(s.story.samechan || 0, 0);
  // その小会話を初来店の代わりに数え、段階の会話から続ける（代金と体力は SHISHARK の来店と同じ）
  assert.equal(f.samechan.samechanRelationshipDue(), 'samechan_shop_quiet_seat');
  assert(f.shops.chapterFiveShopHasNew(shop));
  const money = s.money;
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'samechan_shop_quiet_seat');
  assert(s.flags._samechan_quiet_seat_done);
  assert.equal(s.money, money - cost);
  f.setPlay(async scene => {
    const id = typeof scene === 'string' ? scene : scene?.dialogue_id;
    if (id === 'samechan_shop_bond_question') f.bonds.recordRomanceChoice({ id: 'bond_q1_samechan', romance_char: 'samechan' }, { romance: 1 });
    if (id === 'samechan_bond_finale') f.bonds.recordRomanceChoice({ id: 'bond_q2_samechan', romance_char: 'samechan' }, { romance: 1 });
    return done;
  });
  // 片付けの夜に♥3の問い、♥4・♥5の場面、締めくくりの順
  for (const scene of ['samechan_shop_closing_check', 'samechan_shop_heart4', 'samechan_shop_heart5']) {
    assert.equal(f.samechan.samechanRelationshipDue(), scene);
    assert((await visit()).used, scene);
  }
  assert.equal(s.romanceChoices.bond_q1_samechan.value, 1, 'the question follows the closing night');
  assert.equal(f.samechan.samechanRelationshipDue(), 'samechan_bond_finale');
  assert((await visit()).used);
  assert.deepEqual([s.finales.samechan.chapter, s.finales.samechan.route], [5, 'romance']);
  assertMouthpieces(s, 'samechan');
  assert.equal(s.flags._confession_due, 'samechan');
  assert.equal(f.romance.romanceRouteOpen('samechan'), true, 'a chapter 5 finale opens the confession (RMC01)');
  // 締めくくりの後は、第5章の通いの小会話に戻る
  assert.equal(f.samechan.samechanRelationshipDue(), null);
  assert((await visit()).used);
  assert(String(f.plays.at(-1)[0]).startsWith('ch5_samechan_shop'));
});

const agehaChapterFive = (f, affinity) => {
  const s = f.fresh();
  Object.assign(s, { chapter: 5, phase: 'daily', day: 76, slot: 0, money: 30000, stamina: 100 });
  s.met.ageha = true;
  s.affinity.ageha = affinity;
  const shop = f.shops.chapterFiveShopById('ch2_ageha');
  assert(shop?.ch5Shop);
  const visit = async () => { s.day++; s.stamina = 100; return f.shops.performChapterFiveShop(shop); };
  f.setConfessionLoader(async () => {});
  f.setPlay(async (scene, opts) => {
    const id = typeof scene === 'string' ? scene : scene?.dialogue_id;
    if (id === 'ch5_ageha_bond_question') f.bonds.recordRomanceChoice({ id: 'bond_q1_ageha', romance_char: 'ageha' }, { romance: f.answer ?? 1 });
    if (id === 'confession_ageha') f.romance.onDialogueEnter('confession_ageha_accept', f.db.dialogues.confession_ageha_accept);
    return { id, visited: [] };
  });
  return { s, shop, visit };
};

await check('chapter 5 (RMC03): MELTY PUFF asks Ageha’s question after the first talk, then her confession at ♥5', async f => {
  const { s, shop, visit } = agehaChapterFive(f, 40);
  const entry = f.romanceEntry;
  // 第2章で問いを受けなかった保存。帰国後の最初の小会話を先に読む
  assert.equal(entry.agehaChapterFiveRomanceScene(s), 'ch5_ageha_bond_question');
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_ageha_shop');
  // 次の来店で、第5章版の♥3の問い（選択肢は第2章と同じ bond_q1_ageha）。代金と体力は通いと同じ
  assert(f.shops.chapterFiveShopHasNew(shop));
  const money = s.money;
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0]?.dialogue_id || f.plays.at(-1)[0], 'ch5_ageha_bond_question');
  assert.equal(s.romanceChoices.bond_q1_ageha.value, 1);
  assert(f.stages.questionComplete(s, 'ageha'));
  assert.equal(s.money, money - shop.cost);
  assert.equal(s.flags._ch5_shop_talks.ch2_ageha, 1, 'the question does not advance the shop talks');
  // ♥5に届くまでは、いつもの小会話
  assert.equal(entry.agehaChapterFiveRomanceScene(s), null);
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_ageha_shop_b');
  // ♥5で、帰り際の告白（第3章と同じ台本の、世界大会の後の入り）
  s.affinity.ageha = 70;
  assert.equal(entry.agehaChapterFiveRomanceScene(s), 'confession_ageha');
  assert(f.shops.chapterFiveShopHasNew(shop));
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'confession_ageha');
  assert.equal(f.plays.at(-1)[1].romanceWarningGuilt, true);
  assert.deepEqual([...s.lovers], ['ageha']);
  // 恋人になった後は、恋人のあげはの店の場面へ
  assert.equal(entry.agehaChapterFiveRomanceScene(s), null);
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_ageha_lover_two_hands');
});

await check('chapter 5 (RMC03): a friendly answer, an earlier answer and chapter 3 keep their own routes', async f => {
  // 友情寄りに答えたら、告白は出ない
  let { s, visit } = agehaChapterFive(f, 70);
  f.answer = 0;
  assert((await visit()).used);
  assert((await visit()).used);
  assert.equal(s.romanceChoices.bond_q1_ageha.value, 0);
  assert.equal(f.romanceEntry.agehaChapterFiveRomanceScene(s), null);
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'ch5_ageha_shop_b');
  assert.deepEqual([...s.lovers], []);
  delete f.answer;
  // 第2章で恋愛寄りに答え、締めくくりまで読んだのに告白を受けずに来た保存も、第5章で告白に届く
  ({ s, visit } = agehaChapterFive(f, 70));
  s.romanceChoices.bond_q1_ageha = { char: 'ageha', value: 1 };
  s.flags._ageha_affinity_question_done = true;
  s.finales.ageha = { chapter: 2, route: 'romance' };
  s.flags._ch5_shop_talks = { ch2_ageha: 1 };
  assert((await visit()).used);
  assert.equal(f.plays.at(-1)[0], 'confession_ageha');
  assert.deepEqual([...s.lovers], ['ageha']);
  // 第3章では、この通いの入口を使わない（告白は帰郷後の再会の翌日だけ）
  s.chapter = 3; s.lovers = [];
  assert.equal(f.romanceEntry.agehaChapterFiveRomanceScene(s), null);
  // 第5章の台本は、世界大会の後の入りに分かれる（第3章の「昨日の続き」は大会前の分岐に残す）
  const confession = f.db.dialogues.confession_ageha;
  const gate = confession.lines.find(line => line.type === 'condition');
  assert.deepEqual([gate.condition_type, gate.tournament_chapter, gate.next_true, gate.next_false], ['tournament_finished', 4, 'after_world', 'next_day']);
  assert.equal(confession.branches.next_day[0].text, '昨日の続き してほしいこと 言う練習');
  assert(!confession.branches.after_world.some(line => /昨日/.test(line.text)));
  assert.equal(f.romanceEntry.AGEHA_HEART_QUESTION_PTS, f.stats.AFFINITY_RANK_PTS[3]);
});

await check('chapter 5 (RMC05): Mashiro’s question, finale and tea confession open in Tokyo without the chapter 3 side scenes', async f => {
  const s = f.fresh();
  Object.assign(s, { chapter: 5, day: 90, slot: 1 });
  s.flags._ch2_region = 'tokyo';
  s.met.mashiro = true;
  s.affinity.mashiro = 35;
  // 第3章の寄り道（閉店後の練習・任意4場面）を読んでいない保存でも、♥3で問いへ
  assert.equal(f.bonds.questionVisitDue('mashiro'), true);
  f.setPlay(async () => { f.bonds.recordRomanceChoice({ id: 'bond_q1_mashiro', romance_char: 'mashiro' }, { romance: 1 }); return done; });
  assert.equal(await f.bonds.playQuestionVisit('mashiro', { deferSave: true }), true);
  assert.equal(f.bonds.questionVisitDue('mashiro'), false);
  assert.equal(f.bonds.finaleDue('mashiro'), false, 'the finale waits for ♥5');
  s.affinity.mashiro = 70;
  assert.equal(f.bonds.finaleAtVisit('mashiro'), true);
  f.setPlay(async () => { f.bonds.recordRomanceChoice({ id: 'bond_q2_mashiro', romance_char: 'mashiro' }, { romance: 1 }); return done; });
  assert.equal(await f.bonds.playFinale('mashiro', { deferSave: true }), true);
  assert.deepEqual([s.finales.mashiro.chapter, s.finales.mashiro.route], [5, 'romance']);
  assert.equal(s.flags._confession_due, undefined, 'her own tea scene, not the night walk');
  // ♥5の締めくくりの後は、休日のお茶で付き合うかを決める（第5章の東京。ドバイの第4章では始めない）
  assert.equal(f.romance.romanceRouteEligible('mashiro'), true);
  s.chapter = 4;
  assert.equal(f.romance.romanceRouteEligible('mashiro'), false);
  // 第3章は今までどおり、寄り道（閉店後の練習）の後に問いを受ける
  const t = f.fresh();
  Object.assign(t, { chapter: 3, day: 30, slot: 1 });
  t.met.mashiro = true;
  t.affinity.mashiro = 35;
  assert.equal(f.bonds.questionVisitDue('mashiro'), false);
  t.flags._ch3_read_ch3_mashiro_practice = true;
  assert.equal(f.bonds.questionVisitDue('mashiro'), true);
});

// #1253: real delivery/expiry/save code, with controlled VN/presentation ports.
function readyMinto(f, chapter = 1, day = 13) {
  const s = f.fresh();
  Object.assign(s, { chapter, day, slot: 0, contacts: ['minto'] });
  s.met.minto = true;
  s.story.minto = f.spots.VISIT_SEQ.minto.length;
  s.affinity.minto = 90;
  Object.assign(s.flags, { _minto_identity_revealed: true, _minto_name_known: true, _minto_affinity_question_done: true });
  s.romanceChoices.bond_q1_minto = { char: 'minto', value: 1, day: 12 };
  return s;
}
const finaleMail = s => s.inbox.filter(i => i.originId === 'lime_minto_bond_finale');
await check('Minto finale invitation remains reachable after chapter advancement', async f => {
  for (const chapter of [1, 2, 3, 4, 5]) {
    const s = readyMinto(f, chapter, 13 + (chapter - 1) * 14);
    assert.equal(f.bonds.finaleDue('minto'), true);
    assert.equal(f.bonds.finaleAtVisit('minto'), false);
    f.phone.deliverMorning();
    assert.equal(finaleMail(s).length, 1, `chapter ${chapter}`);
    const item = finaleMail(s)[0];
    assert.equal(item.chapter, chapter);
    assert.equal(item.id, `lime_minto_bond_finale_c${chapter}_d${s.day}`);
    assert.equal(item.msg.time_slot, 'noon');
    assert(!JSON.stringify(item.msg.messages).includes('{private'));
    f.phone.deliverMorning();
    assert.equal(finaleMail(s).length, 1, 'no duplicate delivery');
  }
});

await check('Minto unanswered/declined/lost appointment expires and is re-offered across chapters and SAVE/LOAD', async f => {
  for (const outcome of ['unanswered', 'declined', 'accepted', 'lost']) {
    let s = readyMinto(f);
    f.phone.deliverMorning();
    const item = finaleMail(s)[0];
    if (outcome !== 'unanswered') {
      Object.assign(item, { read: true, done: true, result: outcome === 'declined' ? 'declined' : 'accepted' });
      s.limeRead.push(item.id);
    }
    if (outcome === 'accepted') s.pendingInvite = { day: s.day, slot: 0, sender: 'minto', event: item.msg.accept_event, originId: item.originId };
    s.chapter = 2; s.day = 14; s.slot = 0;
    s = f.roundTrip();
    f.phone.deliverMorning();
    assert.equal(finaleMail(s).length, 1, 'two-day resend interval survives chapter change');
    assert.equal(s.pendingInvite, null);
    if (outcome !== 'declined') assert.equal(finaleMail(s)[0].result, 'expired');
    s.day = 15;
    f.phone.deliverMorning();
    const retry = finaleMail(s)[1];
    assert(retry, outcome);
    assert.equal(retry.id, 'lime_minto_bond_finale_c2_d15');
    assert.equal(retry.msg.time_slot, 'night');
    assert.equal(retry.msg.after_close, true);
    assert(retry.msg.messages[0].includes('この前は都合が合わなかった'));
    assert(!JSON.stringify(retry.msg.messages).includes('{private'));
    f.phone.deliverMorning();
    assert.equal(finaleMail(s).length, 2);
  }
});
await check('Minto finale invitations keep prerequisites, tournament and non-daily exclusions in later chapters', async f => {
  for (const blocked of ['name', 'identity', 'question', 'story', 'affinity', 'seen', 'phase', 'tournament', 'pending']) {
    const s = readyMinto(f, 2, 27);
    if (blocked === 'name') delete s.flags._minto_name_known;
    if (blocked === 'identity') delete s.flags._minto_identity_revealed;
    if (blocked === 'question') delete s.flags._minto_affinity_question_done;
    if (blocked === 'story') s.story.minto--;
    if (blocked === 'affinity') s.affinity.minto = 0;
    if (blocked === 'seen') s.finales.minto = { chapter: 1, day: 13, route: 'friend' };
    if (blocked === 'phase') s.phase = 'aftermath';
    if (blocked === 'pending') s.pendingInvite = { event: 'ch1_minto_bond_finale' };
    assert.equal(f.bonds.bondInvites({ tournamentDay: blocked === 'tournament' }).length, 0, blocked);
  }
});
await check('Minto later-chapter finale grants gift and romance reservation once (a chapter 5 finale too, RMC01), friendship remains available', async f => {
  for (const chapter of [1, 2, 3, 4, 5]) for (const value of [0, 1]) {
    let s = readyMinto(f, chapter, 13 + (chapter - 1) * 14);
    f.setPlay(async () => {
      assert.equal(f.bonds.romanceOpen('minto'), true, `chapter ${chapter}: the last question is open`);
      f.bonds.recordRomanceChoice({ id: 'bond_q2_minto', romance_char: 'minto' }, { romance: value });
      return done;
    });
    assert.equal(await f.bonds.playFinale('minto'), true);
    s = f.roundTrip();
    assert.equal(s.finales.minto.chapter, chapter);
    const confession = !!value;
    assert.equal(s.finales.minto.route, confession ? 'romance' : 'friend');
    assert.equal(f.bonds.settledFriend('minto'), !confession, 'only the friendship answer settles as a friend');
    assert.equal(s.flags._confession_due, confession ? 'minto' : undefined);
    assert.equal(f.romance.romanceRouteOpen('minto'), confession);
    assertMouthpieces(s, 'minto');
    assert.equal(await f.bonds.playFinale('minto'), false);
    assert.equal(f.bonds.bondInvites().length, 0);
    assertMouthpieces(s, 'minto');
  }
});
await check('Mashiro (#2022): chapter 3 optional reads are the ladder, ♥3 question after practice, ♥5 finale gives both mouthpieces without reserving a confession', async f => {
  const mashiro = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_mashiro.json', import.meta.url))).dialogues;
  for (const d of mashiro) f.db.dialogues[d.dialogue_id] = d;
  const s = f.core.state; s.chapter = 3; s.met.mashiro = true;
  const read = id => { s.flags[`_ch3_read_${id}`] = true; };
  assert.equal(f.stats.AFFINITY_GATE_CHOICES.mashiro, 'bond_q1_mashiro');
  assert.deepEqual(clone(f.stages.pendingAffinityStage(s, 'mashiro')), { level: 0, scene: 'ch3_mashiro_play_1', done: false });
  s.affinity.mashiro = 66;
  assert.equal(f.bonds.questionVisitDue('mashiro'), false, 'max affinity alone does not open the question');
  assert.equal(f.bonds.finaleDue('mashiro'), false, 'nor the finale');
  ['ch3_mashiro_play_1', 'ch3_mashiro_play_2'].forEach(read);
  assert.equal(f.stages.pendingAffinityStage(s, 'mashiro').scene, 'ch3_mashiro_practice');
  read('ch3_mashiro_practice');
  s.affinity.mashiro = 32; assert.equal(f.bonds.questionVisitDue('mashiro'), false, 'needs ♥3');
  s.affinity.mashiro = 33; assert.equal(f.bonds.questionVisitDue('mashiro'), true);
  s.chapter = 4; assert.equal(f.bonds.questionVisitDue('mashiro'), false, 'only on the chapter 3 cards'); s.chapter = 3;
  assert.equal(await f.bonds.playQuestionVisit('mashiro'), false, 'reading without the answer records nothing');
  f.setPlay(async () => { f.bonds.recordRomanceChoice({ id: 'bond_q1_mashiro', romance_char: 'mashiro' }, { romance: 1 }); return done; });
  assert.equal(await f.bonds.playQuestionVisit('mashiro'), true);
  assert.equal(await f.bonds.playQuestionVisit('mashiro'), false, 'once');
  assert(f.stages.questionComplete(s, 'mashiro'));
  s.affinity.mashiro = 66;
  assert.equal(f.bonds.finaleDue('mashiro'), false, 'the remaining optional scenes come first');
  ['ch3_mashiro_play_3', 'ch3_mashiro_black_tea'].forEach(read);
  assert.equal(f.stages.pendingAffinityStage(s, 'mashiro'), null);
  s.affinity.mashiro = 65; assert.equal(f.bonds.finaleDue('mashiro'), false, 'needs ♥5'); s.affinity.mashiro = 66;
  assert.equal(f.bonds.finaleAtVisit('mashiro'), true);
  f.setPlay(async () => { f.bonds.recordRomanceChoice({ id: 'bond_q2_mashiro', romance_char: 'mashiro' }, { romance: 1 }); return done; });
  assert.equal(await f.bonds.playFinale('mashiro'), true);
  const after = f.roundTrip();
  assert.equal(after.finales.mashiro.route, 'romance');
  assert.equal(after.flags._confession_due, undefined, 'the chapter 3 detour owns the confession');
  assertMouthpieces(after, 'mashiro');
  assert.equal(await f.bonds.playFinale('mashiro'), false);
  // IR20: 告白（休日の部屋）は寄り道だけ。恋愛ルートでも、日常の夜の帰り道（maybeConfession）では拾わない。
  const confessions = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/confession.json', import.meta.url))).dialogues;
  for (const d of confessions) f.db.dialogues[d.dialogue_id] = d;
  assert.equal(f.romance.romanceRouteOpen('mashiro'), true, 'the relationship status still reads the open route');
  Object.assign(after, { phase: 'daily', slot: 2 });
  let beat = null;
  assert.equal(await f.romance.maybeConfession(async text => { beat = text; }), false, 'no night-walk confession for mashiro');
  assert.equal(beat, null);
  assert.equal(after.flags._confession_due, undefined);
  after.flags._confession_due = 'mashiro';
  assert.equal(await f.romance.maybeConfession(async text => { beat = text; }), false, 'a stray reservation is dropped');
  assert.equal(after.flags._confession_due, undefined);
  assert.equal(beat, null);
});
await check('Ayatori (#2028): chapter 3 finale after the LIME detour and the answer outing, friendship only, mouthpiece skin once, then friend LIME', async f => {
  const rivals = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_rivals.json', import.meta.url))).dialogues;
  for (const d of rivals) f.db.dialogues[d.dialogue_id] = d;
  const gear = f.db.equipById.suyaki_saku;
  assert.equal(gear.gift.from, 'ayatori');
  f.db.flavorById.absal_earlgrey = { id: 'absal_earlgrey' };
  assert.equal(f.bonds.BOND_FINALES.ayatori.gift, 'suyaki_saku');
  // IR22: 煙幕に何度でも通えて♥5に届く（AFB02）ので、仮の♥1をやめてほかの人物と同じ♥5
  assert.equal(f.bonds.finaleHeart('ayatori'), 5, 'the same ♥5 gate as everyone else');
  assert.equal(f.bonds.BOND_FINALES.ayatori.heart, undefined);
  const s = f.core.state; s.chapter = 3; s.met.ayatori = true; s.affinity.ayatori = 66;
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'affinity alone does not open the finale');
  s.flags._lime_contact_ayatori = true; s.flags._ch3_read_ch3_ayatori_lime = true;
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'the answer outing comes first');
  s.flags._ch3_outings = { enmaku_answer: 1 };
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'the later Enmaku visits come first');
  for (const scene of ['ch3_ayatori_missed', 'ch3_ayatori_cleanup', 'ch3_ayatori_liar', 'ch3_ayatori_first_reply']) s.flags[`_ch3_read_${scene}`] = true;
  for (const pts of [9, 33, 48, 65]) {
    s.affinity.ayatori = pts;
    assert.equal(f.bonds.finaleDue('ayatori'), false, `${pts}pt (below ♥5) keeps the finale closed`);
    assert.equal(f.bonds.finaleAtVisit('ayatori'), false);
  }
  s.affinity.ayatori = 66; assert.equal(f.bonds.finaleAtVisit('ayatori'), true, '♥5 opens it on the next visit');
  s.chapter = 4; assert.equal(f.bonds.finaleDue('ayatori'), false, 'only on the chapter 3 cards');
  assert.equal(await f.bonds.playFinale('ayatori'), false); s.chapter = 3;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await f.bonds.playFinale('ayatori'), false, 'cancel records nothing');
  assert(!s.finales?.ayatori); assertMouthpieces(s, 'ayatori', false);
  f.setPlay(async () => done);
  assert.equal(await f.bonds.playFinale('ayatori'), true);
  const after = f.roundTrip();
  assert.equal(after.finales.ayatori.route, 'friend');
  assert.equal(after.flags._confession_due, undefined);
  assertMouthpieces(after, 'ayatori');
  assert.equal(after.flavorStock.absal_earlgrey, 50);
  assert.equal(await f.bonds.playFinale('ayatori'), false, 'once');
  assert.equal(f.bonds.settledFriend('ayatori'), true);
  after.day += 10;
  const lime = f.bonds.friendMessages({ sceneChapter: true });
  assert.deepEqual(clone(lime.map(m => [m.sender, m.type])), [['ayatori', 'chat']], 'chat only on the scene-card chapters');
});
for (const [id, reunion] of [
  ['naru', { _ch5_shop_talks: { naru: 1 } }],
  ['kumicho', { ch2_kumicho_after_ch2_done: true }],
  ['kuraudo', { _talk_seen_ch5_kuraudo_shop: true }],
]) await check(id + ': fifth chapter reunion opens a standalone finale without completing old visits', async f => {
  const scene = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch5_shops.json', import.meta.url))).dialogues
    .find(row => row.dialogue_id === 'ch5_' + id + '_bond_finale');
  assert.equal(scene?.metadata?.bond_finale, id);
  f.db.dialogues[scene.dialogue_id] = scene;
  assert.equal(f.db.equipById[f.bonds.BOND_FINALES[id].gift].gift.from, id);

  const s = f.fresh();
  s.chapter = 5; s.met[id] = true; s.affinity[id] = 66;
  assert(!f.bonds.finaleAtVisit(id));
  assert(!await f.bonds.playFinale(id));
  Object.assign(s.flags, reunion);
  s.affinity[id] = 65;
  assert(!f.bonds.finaleAtVisit(id));
  s.affinity[id] = 66;
  assert(f.bonds.finaleAtVisit(id));
  assert(await f.bonds.playFinale(id));
  assert.equal(f.plays.at(-1)[0], scene.dialogue_id);
  const after = f.roundTrip();
  assertMouthpieces(after, id);
  assert(f.bonds.settledFriend(id));
  assert(!await f.bonds.playFinale(id));
});
await check('Ayatori: fifth chapter Tokyo recovers a missed finale, without repeating an earlier gift', async f => {
  const scene = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch5_tokyo.json', import.meta.url))).dialogues
    .find(row => row.dialogue_id === 'ch5_ayatori_bond_finale');
  assert.equal(scene?.metadata?.bond_finale, 'ayatori');
  f.db.dialogues[scene.dialogue_id] = scene;
  const s = f.fresh();
  s.chapter = 5; s.met.ayatori = true; s.affinity.ayatori = 66;
  assert(!f.bonds.finaleReachable('ayatori'));
  s.flags._ch2_region = 'tokyo';
  s.finales.ayatori = { day: 40, chapter: 3, route: 'friend' };
  assert(!f.bonds.finaleAtVisit('ayatori'));
  delete s.finales.ayatori;
  s.affinity.ayatori = 65;
  assert(!f.bonds.finaleAtVisit('ayatori'));
  s.affinity.ayatori = 66;
  assert(f.bonds.finaleAtVisit('ayatori'));
  assert(await f.bonds.playFinale('ayatori'));
  assert.equal(f.plays.at(-1)[0], scene.dialogue_id);
  assertMouthpieces(f.roundTrip(), 'ayatori');
  assert(f.bonds.settledFriend('ayatori'));
  assert(!await f.bonds.playFinale('ayatori'));
});
await check('Steve (#2028): ♥5 finale after the LIME detour and the timer outing, only while he can be met in Tokyo, mouthpiece pair once, then friend LIME', async f => {
  const rivals = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_rivals.json', import.meta.url))).dialogues;
  for (const d of rivals) f.db.dialogues[d.dialogue_id] = d;
  const gear = f.db.equipById.suyaki_steve;
  assert.deepEqual([gear.gift.from, gear.gift.flavor, gear.type, gear.not_for_sale], ['steve', 'mountain_mist', 'bowl', true]);
  f.db.flavorById.mountain_mist = { id: 'mountain_mist' };
  assert.equal(f.bonds.BOND_FINALES.steve.gift, 'suyaki_steve');
  assert.equal(f.bonds.finaleHeart('steve'), 5, 'the same ♥5 gate as Ayatori');
  const s = f.core.state; s.chapter = 3; s.met.steve = true; s.affinity.steve = 66;
  assert.equal(f.bonds.finaleDue('steve'), false, 'affinity alone does not open the finale');
  s.flags._lime_contact_steve = true; s.flags._ch3_read_ch3_steve_lime = true;
  assert.equal(f.bonds.finaleDue('steve'), false, 'the timer outing comes first');
  s.flags._ch3_outings = { steve_timer: 1 };
  assert.equal(f.bonds.finaleDue('steve'), false, 'the later Smoke & Glory visits come first');
  for (const scene of ['ch3_steve_two_timers', 'ch3_steve_empty_seat', 'ch3_steve_tongs', 'ch3_steve_watch']) s.flags[`_ch3_read_${scene}`] = true;
  for (const pts of [9, 33, 48, 65]) {
    s.affinity.steve = pts;
    assert.equal(f.bonds.finaleDue('steve'), false, `${pts}pt (below ♥5) keeps the finale closed`);
  }
  s.affinity.steve = 66; assert.equal(f.bonds.finaleAtVisit('steve'), true, '♥5 opens it on the next visit, day or night');
  // Smoke & Glory で会える間だけ: 東京へ発つ前・後日談で東京を発つ支度の朝から・第3章の後は開かず、MENU も約束しない。
  s.flags._ch3_prep = { departed: false };
  assert.equal(f.bonds.finaleDue('steve'), false, 'not before leaving for Tokyo');
  s.flags._ch3_prep.departed = true;
  assert.equal(f.bonds.finaleDue('steve'), true);
  s.flags._ch3_aftermath = { version: 3, winDay: 40, stage: f.bonds.STEVE_LAST_AFTERMATH_STAGE };
  assert.equal(f.bonds.finaleDue('steve'), true, 'the day after the win, before the cleanup morning');
  // なるへの報告の後にピザとシーシャの夜が開く時、その夜の画面には寄り道が無いので、締めくくりも MENU の約束も出さない。
  s.flags._ch3_naru_party_ready = true;
  assert.equal(f.bonds.finaleDue('steve'), false, 'the party night has no detour to Smoke & Glory');
  assert.equal(f.bonds.finaleReachable('steve'), false);
  delete s.flags._ch3_naru_party_ready;
  s.flags._ch3_aftermath.stage += 1;
  assert.equal(f.bonds.finaleDue('steve'), false, 'from the cleanup morning he cannot be met');
  assert.equal(f.bonds.finaleReachable('steve'), false);
  // 洞吹も同じ窓（煙幕の片づけの朝からは店を畳む）。ヴォルクだけは鉄の煙の寄り道と同じく、片づけの朝まで会える。
  assert.equal(f.bonds.finaleReachable('ayatori'), false, 'Ayatori shares the window: packing the shop that morning');
  assert.equal(f.bonds.finaleReachable('volk'), true, 'Volk can still be met at Iron Smoke on the cleanup morning');
  delete s.flags._ch3_aftermath;
  s.flags._ch3_cleared = true; assert.equal(f.bonds.finaleDue('steve'), false); delete s.flags._ch3_cleared;
  for (const chapter of [1, 2, 4, 5, '3']) {
    s.chapter = chapter;
    assert.equal(f.bonds.finaleDue('steve'), false, `chapter ${chapter}`);
    assert.equal(f.bonds.finaleReachable('steve'), false);
  }
  assert.equal(await f.bonds.playFinale('steve'), false); s.chapter = 3;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await f.bonds.playFinale('steve'), false, 'cancel records nothing');
  assert(!s.finales?.steve); assertMouthpieces(s, 'steve', false);
  f.setPlay(async () => done);
  assert.equal(await f.bonds.playFinale('steve'), true);
  const after = f.roundTrip();
  assert.equal(after.finales.steve.route, 'friend');
  assert.equal(after.flags._confession_due, undefined);
  assertMouthpieces(after, 'steve');
  // 2026-11-13 オーナー訂正: 看板のマウンテンミストの葉は付けない（data/equipment.json の leaf_grams: 0）
  assert.equal(after.flavorStock?.mountain_mist || 0, 0, 'no box of the signature Mountain Mist comes with the mouthpieces');
  assert.equal(await f.bonds.playFinale('steve'), false, 'once');
  assert.equal(f.bonds.settledFriend('steve'), true);
  after.day += 10;
  const lime = f.bonds.friendMessages({ sceneChapter: true });
  assert.deepEqual(clone(lime.map(m => [m.sender, m.type])), [['steve', 'chat']], 'chat only on the scene-card chapters');
  assert.deepEqual(clone(lime[0].messages), f.db.friends.friends.steve.chats[0].m);
});
await check('Volk (#2028): ♥5 finale after the three Iron Smoke visits and the LIME detour, until the cleanup morning, mouthpiece pair once, then friend LIME', async f => {
  const volk = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_volk.json', import.meta.url))).dialogues;
  for (const d of volk) f.db.dialogues[d.dialogue_id] = d;
  const gear = f.db.equipById.suyaki_volk;
  assert.deepEqual([gear.gift.from, gear.gift.flavor, gear.gift.leaf_grams, gear.type, gear.not_for_sale, gear.chapter_min],
    ['volk', 'nightside_blast_mint', 50, 'bowl', true, 99]);
  f.db.flavorById.nightside_blast_mint = { id: 'nightside_blast_mint' };
  assert.equal(f.bonds.BOND_FINALES.volk.gift, 'suyaki_volk');
  assert.equal(f.bonds.finaleHeart('volk'), 5, 'the same ♥5 gate as Ayatori and Steve');
  const s = f.core.state; s.chapter = 3; s.met.volk = true; s.affinity.volk = 66;
  assert.equal(f.bonds.finaleDue('volk'), false, 'affinity alone does not open the finale');
  s.flags._lime_contact_volk = true; s.flags._ch3_read_ch3_volk_lime = true;
  for (const scene of ['ch3_volk_second', 'ch3_volk_third', 'ch3_volk_fourth', 'ch3_volk_fifth', 'ch3_volk_revisit']) {
    assert.equal(f.bonds.finaleDue('volk'), false, `${scene} comes first`);
    s.flags[`_ch3_read_${scene}`] = true;
  }
  delete s.flags._lime_contact_volk;
  assert.equal(f.bonds.finaleDue('volk'), false, 'the LIME exchange comes first');
  s.flags._lime_contact_volk = true;
  for (const pts of [9, 33, 48, 65]) {
    s.affinity.volk = pts;
    assert.equal(f.bonds.finaleDue('volk'), false, `${pts}pt (below ♥5) keeps the finale closed`);
  }
  s.affinity.volk = 66; assert.equal(f.bonds.finaleAtVisit('volk'), true, '♥5 opens it on the next visit, day or night');
  assert.equal(f.bonds.finaleReachable('volk'), true);
  s.flags._ch3_prep = { departed: false };
  assert.equal(f.bonds.finaleDue('volk'), false, 'not before leaving for Tokyo');
  s.flags._ch3_prep.departed = true;
  // 大会後: なるへの報告の夜（ピザとシーシャの夜を開く時は寄り道が無い）を除き、煙幕の片づけの朝まで。
  s.flags._ch3_aftermath = { version: 3, winDay: 40, stage: 1 };
  assert.equal(f.bonds.finaleDue('volk'), true, 'the day after the win');
  s.flags._ch3_aftermath.stage = 2; s.flags._ch3_naru_party_ready = true;
  assert.equal(f.bonds.finaleDue('volk'), false, 'the party night has no detour to Iron Smoke');
  assert.equal(f.bonds.finaleReachable('volk'), false);
  s.flags._ch3_aftermath.stage = f.bonds.VOLK_LAST_AFTERMATH_STAGE;
  assert.equal(f.bonds.finaleDue('volk'), true, 'the cleanup morning after the party night: Iron Smoke is open again');
  delete s.flags._ch3_naru_party_ready;
  s.flags._ch3_aftermath.stage += 1;
  assert.equal(f.bonds.finaleDue('volk'), false, 'back home from that night');
  assert.equal(f.bonds.finaleReachable('volk'), false, 'the MENU does not promise a visit that cannot happen');
  delete s.flags._ch3_aftermath;
  s.flags._ch3_cleared = true; assert.equal(f.bonds.finaleDue('volk'), false); delete s.flags._ch3_cleared;
  for (const chapter of [1, 2, 4, 5, '3']) {
    s.chapter = chapter;
    assert.equal(f.bonds.finaleDue('volk'), false, `chapter ${chapter}`);
    assert.equal(f.bonds.finaleReachable('volk'), false);
  }
  assert.equal(await f.bonds.playFinale('volk'), false); s.chapter = 3;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await f.bonds.playFinale('volk'), false, 'cancel records nothing');
  assert(!s.finales?.volk); assertMouthpieces(s, 'volk', false);
  f.setPlay(async () => done);
  assert.equal(await f.bonds.playFinale('volk'), true);
  const after = f.roundTrip();
  assert.equal(after.finales.volk.route, 'friend');
  assert.equal(after.flags._confession_due, undefined);
  assertMouthpieces(after, 'volk');
  assert.equal(after.flavorStock.nightside_blast_mint, 50);
  assert.equal(await f.bonds.playFinale('volk'), false, 'once');
  assert.equal(f.bonds.settledFriend('volk'), true);
  after.day += 10;
  const lime = f.bonds.friendMessages({ sceneChapter: true });
  assert.deepEqual(clone(lime.map(m => [m.sender, m.type])), [['volk', 'chat']], 'chat only on the scene-card chapters');
  assert.deepEqual(clone(lime[0].messages), f.db.friends.friends.volk.chats[0].m);
});
// 2026-11-07 オーナー指示「ヴォルク♥5エンディングも第5章東京『鉄の煙』で出す（スティーブと揃える）」。スティーブ（#2705）と同じく、
// 第5章の東京では第3章の再訪・LIME交換を求めず♥5だけで、第5章用の書き出しを一度だけ。第3章で見た人には出さない。
await check('Volk and Steve (#2705・2026-11-07): chapter 5 Tokyo finale on ♥5 alone, only while in Tokyo, chapter 5 text, once', async f => {
  const scripts = name => JSON.parse(fs.readFileSync(new URL(`../../data/dialogue/${name}.json`, import.meta.url))).dialogues;
  for (const name of ['ch5_tokyo', 'ch3_volk', 'ch3_rivals']) for (const d of scripts(name)) f.db.dialogues[d.dialogue_id] = d;
  f.db.flavorById.nightside_blast_mint = { id: 'nightside_blast_mint' };
  f.db.flavorById.mountain_mist = { id: 'mountain_mist' };
  const { bonds } = f;
  assert.equal(bonds.BOND_FINALES.volk.tokyoDialogue, 'ch5_volk_bond_finale');
  assert.equal(bonds.isFinaleEvent('ch5_volk_bond_finale'), true);
  assert.equal(f.db.dialogues.ch5_volk_bond_finale?.metadata?.bond_finale, 'volk');
  // 第3章の再訪・LIME交換の寄り道を一つも読んでいない保存。東京にいない間は開かず、MENU も約束しない
  let s = f.core.state; s.chapter = 5; s.met.volk = true; s.affinity.volk = 66;
  for (const region of [undefined, 'home', 'dubai']) {
    s.flags._ch2_region = region;
    assert.equal(bonds.finaleDue('volk'), false, `not while away from Tokyo (${region})`);
    assert.equal(bonds.finaleReachable('volk'), false, `no MENU promise of Iron Smoke (${region})`);
  }
  s.flags._ch2_region = 'tokyo';
  assert.equal(bonds.finaleReachable('volk'), true);
  for (const pts of [48, 65]) {
    s.affinity.volk = pts;
    assert.equal(bonds.finaleDue('volk'), false, `${pts}pt (below ♥5) keeps the finale closed`);
  }
  s.affinity.volk = 66;
  for (const slot of [0, 1]) { s.slot = slot; assert.equal(bonds.finaleAtVisit('volk'), true, `slot ${slot}: day or night`); }
  // 第5章用の台詞が読み込まれていなければ始めない
  const tokyoScene = f.db.dialogues.ch5_volk_bond_finale;
  delete f.db.dialogues.ch5_volk_bond_finale;
  assert.equal(bonds.finaleDue('volk'), false, 'the chapter 5 text has to be loaded');
  f.db.dialogues.ch5_volk_bond_finale = tokyoScene;
  // 第3章の条件はそのまま（再訪三つとLIME交換の寄り道が要る）
  s.chapter = 3;
  assert.equal(bonds.finaleDue('volk'), false, 'chapter 3 still needs the three revisits and the LIME detour');
  s.chapter = 5;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await bonds.playFinale('volk'), false, 'cancel records nothing');
  assert(!s.finales?.volk); assertMouthpieces(s, 'volk', false);
  f.setPlay(async () => done);
  assert.equal(await bonds.playFinale('volk'), true);
  assert.equal(f.plays.at(-1)[0], 'ch5_volk_bond_finale', 'the chapter 5 text, not the chapter 3 one');
  const after = f.roundTrip();
  assert.deepEqual([after.finales.volk.chapter, after.finales.volk.route], [5, 'friend']);
  assert.equal(after.flags._confession_due, undefined);
  assertMouthpieces(after, 'volk');
  assert.equal(after.flavorStock.nightside_blast_mint, 50);
  assert.equal(await bonds.playFinale('volk'), false, 'once');
  assert.equal(bonds.finaleAtVisit('volk'), false);
  // 友人のLIMEは #2705 と同じくLIMEを交換した人だけ（第3章の寄り道か、第5章の締めくくりのその場で）。第5章の朝は雑談だけ
  after.day += 10; after.phase = 'daily';
  assert.deepEqual(clone(bonds.friendMessages()), [], 'no friend LIME without a LIME exchange');
  after.flags._lime_contact_volk = true;
  assert.deepEqual(clone(bonds.friendMessages().map(m => [m.sender, m.type])), [['volk', 'chat']], 'chapter 5 mornings: chats only');
  // 第3章で締めくくりを見た保存には、第5章の東京でも二度は出さない
  s = f.fresh(); s.chapter = 5; s.met.volk = true; s.affinity.volk = 66; s.flags._ch2_region = 'tokyo';
  s.finales.volk = { day: 40, chapter: 3, route: 'friend' };
  assert.equal(bonds.finaleAtVisit('volk'), false, 'seen in chapter 3');
  // スティーブも同じ形のまま（ch5-tokyo.js の締めくくりの分岐を二人で共有する）
  s.met.steve = true; s.affinity.steve = 66;
  assert.equal(bonds.finaleAtVisit('steve'), true, 'Steve: ♥5 alone in chapter 5 Tokyo');
  assert.equal(await bonds.playFinale('steve'), true);
  assert.equal(f.plays.at(-1)[0], 'ch5_steve_bond_finale');
  assert.equal(s.finales.steve.chapter, 5);
  assertMouthpieces(s, 'steve');
  // 第5章の締めくくりの文と連絡先をそろえる。第5章は第3章のLIME交換を前提にしないので、まだ交換していない人だけがその場で交換する
  // （contact の分岐の中だけで交換を記録する）。スティーブは「顔の知らせをくれ」に「送ります」と答える前に、ヴォルクは「書いたら、送れ」と
  // 頼まれて「また来い」の前に（2026-11-07 オーナー判断「ヴォルクの第5章♥5エンディングでの LIME 即時交換は付与する」）。
  for (const [id, before] of [['steve', /送ります/], ['volk', /また来い/]]) {
    const scene = f.db.dialogues[`ch5_${id}_bond_finale`];
    const contactAt = scene.lines.findIndex(l => l.type === 'condition' && l.condition_type === 'contact' && l.char_id === id);
    assert(contactAt >= 0, `${id}: the finale branches on the LIME contact`);
    assert(contactAt < scene.lines.findIndex(l => before.test(l.text || '')), `${id}: the exchange comes before ${before}`);
    assert(scene.branches?.[scene.lines[contactAt].next_false]?.some(l => l.type === 'set_flag' && l.flag === `_lime_contact_${id}`),
      `${id}: no LIME yet: exchange it on the spot`);
    assert.equal(scene.lines[contactAt].next_true, undefined, `${id}: already exchanged: straight on`);
    assert(!scene.lines.some(l => l.type === 'set_flag'), `${id}: never re-exchanged in the main text`);
    assert.doesNotMatch(scene.lines.map(l => l.text || '').join('\n'), /LIME|連絡先/, `${id}: the main text reads the same with a chapter 3 LIME`);
  }
  // 友人のLIMEは交換した後だけ（第5章の朝は雑談だけ）
  s.day += 10; s.phase = 'daily';
  assert.deepEqual(clone(bonds.friendMessages()), [], 'no friend LIME from Steve or Volk without a LIME contact');
  s.flags._lime_contact_steve = true;
  assert.deepEqual(clone(bonds.friendMessages().map(m => [m.sender, m.type])), [['steve', 'chat']]);
});
await check('Ayatori (#2028): the finale and the MENU promise only while 煙幕 can be visited', async f => {
  const rivals = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_rivals.json', import.meta.url))).dialogues;
  for (const d of rivals) f.db.dialogues[d.dialogue_id] = d;
  const s = f.core.state; s.chapter = 3; s.met.ayatori = true; s.affinity.ayatori = 66;
  Object.assign(s.flags, { _lime_contact_ayatori: true, _ch3_read_ch3_ayatori_lime: true, _ch3_read_ch3_ayatori_missed: true, _ch3_read_ch3_ayatori_cleanup: true, _ch3_read_ch3_ayatori_liar: true, _ch3_read_ch3_ayatori_first_reply: true, _ch3_outings: { enmaku_answer: 1 } });
  assert.equal(f.bonds.finaleDue('ayatori'), true);
  assert.equal(f.bonds.finaleReachable('ayatori'), true);
  s.flags._ch3_prep = { departed: false };
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'not before leaving for Tokyo');
  s.flags._ch3_prep.departed = true;
  s.flags._ch3_aftermath = { version: 3, winDay: 40, stage: f.bonds.AYATORI_LAST_AFTERMATH_STAGE };
  assert.equal(f.bonds.finaleDue('ayatori'), true, 'the day after the win');
  s.flags._ch3_naru_party_ready = true;
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'the party night has no detour');
  delete s.flags._ch3_naru_party_ready;
  s.flags._ch3_aftermath.stage += 1;
  assert.equal(f.bonds.finaleDue('ayatori'), false, 'the cleanup morning: packing the shop');
  assert.equal(f.bonds.finaleReachable('ayatori'), false);
  delete s.flags._ch3_aftermath;
  for (const chapter of [4, 5]) {
    s.chapter = chapter;
    assert.equal(f.bonds.finaleReachable('ayatori'), false, `chapter ${chapter}: no MENU promise of 煙幕`);
  }
  // 日常ループでは昼にも夜にも読むので、LIME交換と締めくくりの入りで時間帯を言わない。
  const texts = ['ch3_ayatori_lime', 'ch3_ayatori_bond_finale'].flatMap(id => {
    const d = f.db.dialogues[id]; return [...d.lines, ...Object.values(d.branches || {}).flat()];
  }).map(line => line.text || '').join('\n');
  assert.doesNotMatch(texts, /今夜|閉店後の煙幕/, 'no time of day in the openings');
});
await check('Noor (DSR20): chapter 4 cafe finale after the cafe stages and the ♥3 question, then her own sunset confession', async f => {
  const desert = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch4_desert.json', import.meta.url))).dialogues;
  for (const d of desert) f.db.dialogues[d.dialogue_id] = d;
  const gear = f.db.equipById.suyaki_noor;
  assert.equal(gear.gift.from, 'noor');
  assert.equal(gear.gift.flavor, 'double_apple');
  f.db.flavorById.double_apple = { id: 'double_apple' };
  const { bonds, romance } = f;
  assert.equal(bonds.BOND_FINALES.noor.gift, 'suyaki_noor');
  assert.equal(bonds.BOND_FINALES.noor.question, 'bond_q2_noor');
  assert.equal(bonds.BOND_FINALES.noor.ownConfession, true);
  const s = f.core.state; s.chapter = 4; s.met.noor = true; s.affinity.noor = 66;
  assert.equal(bonds.finaleDue('noor'), false, 'the cafe stages come first');
  s.flags._ch4_desert = { v: 2, talks: 6, chats: 0, lastTalkDay: 3, outings: 1, lastOutingDay: 2 };
  assert.equal(bonds.finaleDue('noor'), false, 'the ♥3 question comes first');
  s.romanceChoices.bond_q1_noor = { char: 'noor', value: 1, day: 3 };
  s.flags._noor_affinity_question_done = true;
  s.affinity.noor = 65; assert.equal(bonds.finaleDue('noor'), false, 'needs ♥5');
  s.affinity.noor = 66; assert.equal(bonds.finaleDue('noor'), true);
  s.chapter = 5; assert.equal(bonds.finaleDue('noor'), true, 'Cafe Oasis is on the chapter 5 Dubai map too (owner 2026-11-07)');
  s.chapter = 3; assert.equal(bonds.finaleDue('noor'), false, 'no Cafe Oasis outside chapters 4-5');
  assert.equal(await bonds.playFinale('noor'), false); s.chapter = 4;
  assert.equal(bonds.romanceOpen('noor'), true, 'the last question is asked only while every answer leans romantic');
  // 最後の問いで「二人で」を選ぶ（engine の onChoice → recordRomanceChoice）
  f.setPlay(async () => { bonds.recordRomanceChoice({ id: 'bond_q2_noor', romance_char: 'noor' }, { romance: 1 }); return done; });
  assert.equal(await bonds.playFinale('noor'), true);
  assert.equal(s.finales.noor.route, 'romance');
  assert.equal(s.flags._confession_due, undefined, 'no night-walk reservation: the sunset dunes carry the confession');
  assertMouthpieces(s, 'noor');
  assert.equal(romance.romanceRouteOpen('noor'), true);
  // 告白の返事は選択肢の next_id で入る場面（romance.js の onDialogueEnter が confession_<id>_accept で付き合う）
  const choice = f.db.dialogues.confession_noor.lines.find(line => line.type === 'choice');
  assert.deepEqual(clone(choice.choices.map(c => c.next_id)), ['confession_noor_accept', 'confession_noor_reject']);
  assert.equal(f.db.dialogues.confession_noor_accept.metadata.set_romance, 'noor');
  s.lovers.push('noor');
  assert.equal(romance.romanceRouteOpen('noor'), false);
  assert.equal(await bonds.playFinale('noor'), false, 'once');
  // 友情寄りに答えた相手は、最後の問いを出さず友人の着地
  const g = f.fresh(); g.chapter = 4; g.affinity.noor = 66;
  g.flags._ch4_desert = { v: 2, talks: 6, chats: 0, lastTalkDay: 3, outings: 0, lastOutingDay: null };
  g.romanceChoices.bond_q1_noor = { char: 'noor', value: 0, day: 3 }; g.flags._noor_affinity_question_done = true;
  assert.equal(bonds.romanceOpen('noor'), false);
  f.setPlay(async () => done);
  assert.equal(await bonds.playFinale('noor'), true);
  assert.equal(g.finales.noor.route, 'friend');
  assertMouthpieces(g, 'noor');
  assert.equal(romance.romanceRouteOpen('noor'), false);
});

// IR23: ヴォルク・シェイク・太陽も通って♥5に届く（授業 M-W5・M-W8・M-B6 の♥5は下げない）。値は各行き先と同じ
// visitAffinity（第4章 +8、第5章は1回目 +12・2回目から +7）と、第3章の鉄の煙の任意の場面の台本の報酬（2×6）。魅力は最低で数える。
await check('IR23: Volk, the Sheikh and Taiyo reach ♥5 by visiting, with the shared visit values', async f => {
  const s = f.core.state, { gainAffinity, visitAffinity, affinityLevel } = f.stats;
  s.stats.charm = 0;
  const visitsTo5 = id => { let n = 0; while (affinityLevel(id) < 5 && n < 99) gainAffinity(id, visitAffinity(n++ ? 'talk' : 'story')); return n; };
  assert.deepEqual([3, 4, 5].map(chapter => (s.chapter = chapter, [visitAffinity('story'), visitAffinity('talk')])), [[15, 8], [15, 8], [12, 7]]);
  // シェイク: 第4章は名を伏せていて好感度が付かない。第5章のドバイの屋敷だけで（客間は無料・好きなだけ泊まれる）
  s.chapter = 5;
  assert.equal(visitsTo5('sheikh'), 11, 'the Sheikh: 11 visits to the residence from zero');
  // 太陽: 第4章の FESTA に5回（来店ごとに +8）通ってから、第5章の屋敷の中庭
  s.chapter = 4; for (let i = 0; i < 5; i++) gainAffinity('da_silva', visitAffinity('talk'));
  assert.equal(affinityLevel('da_silva'), 3, 'five FESTA visits in chapter 4 reach ♥3');
  s.chapter = 5; assert.equal(visitsTo5('da_silva'), 5, 'then 5 visits in the courtyard');
  // ヴォルク: 第3章の鉄の煙の任意の場面4本（二度目・七年分・頷く順番・大会のあとの記録）を読んでから、第5章の鉄の煙
  s.chapter = 3; for (let i = 0; i < 4; i++) gainAffinity('volk', 2 * 6);
  assert.equal(affinityLevel('volk'), 3, "Volk's four optional scenes in chapter 3 reach ♥3");
  s.chapter = 5; assert.equal(visitsTo5('volk'), 4, 'then 4 visits to Iron Smoke in chapter 5');
});

// #2028: 第3章のヴォルクのLIME交換（♥2）と締めくくり（♥5）に、実際の報酬で届くか。好感度を直接書かず、初対面の♥1、
// 台本の報酬（apply の volk×6。vn/engine.js と同じ）、居合わせる会話（visitAffinity('talk')）、ピザの夜で数える。魅力は最低。
// 鉄の煙の場面をすべて読むだけでは♥4で止まる（PRのオーナー判断）。居合わせる会話1回か、ピザの夜で♥5に届く。
await check('#2028: Volk reaches the LIME scene (♥2) and the finale (♥5) in chapter 3 with the real rewards', async f => {
  const { gainAffinity, visitAffinity, affinityLevel } = f.stats;
  const engine = fs.readFileSync(path.join(root, 'vn/engine.js'), 'utf8');
  assert.match(engine, /if \(line\.affinity\) for \(const \[id, n\] of Object\.entries\(line\.affinity\)\) dialogueAffinity\(running, id, n \* 6\)/);
  const party = Number(fs.readFileSync(path.join(root, 'chapters/ch3-party-progress.js'), 'utf8').match(/PARTY_AFFINITY = (\d+);/)?.[1]);
  const scripts = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch3_volk.json', import.meta.url))).dialogues
    .map(d => [d.dialogue_id, d]));
  const reward = id => scripts[id].lines.filter(line => line.type === 'apply' && line.affinity?.volk)
    .reduce((sum, line) => sum + line.affinity.volk * 6, 0);
  const run = ({ roams = 0, withParty = false } = {}) => {
    const g = f.fresh(); g.chapter = 3; g.stats.charm = 0;
    gainAffinity('volk', 1, { firstMeeting: true });
    assert.equal(affinityLevel('volk'), 1, 'the first visit to Iron Smoke is exactly ♥1');
    for (let i = 0; i < roams; i++) gainAffinity('volk', visitAffinity('talk'));
    for (const id of ['ch3_volk_second', 'ch3_volk_third', 'ch3_volk_fourth']) gainAffinity('volk', reward(id));
    const atLime = affinityLevel('volk');
    for (const id of ['ch3_volk_lime', 'ch3_volk_after_ch3']) gainAffinity('volk', reward(id));
    if (withParty) gainAffinity('volk', party);
    return { atLime, end: affinityLevel('volk'), pts: f.core.state.affinity.volk };
  };
  const alone = run();
  assert(alone.atLime >= 2, `the LIME scene (♥2) opens right after the fourth visit (♥${alone.atLime})`);
  assert.equal(alone.end, 4, `every Iron Smoke scene alone stops at ♥4 at the lowest charm (${alone.pts}pt)`);
  assert.equal(run({ roams: 1 }).end, 5, 'one roaming talk with Volk closes the gap');
  assert.equal(run({ withParty: true }).end, 5, 'so does the pizza night');
});

// #2025: 凛想の♥4・♥5。既存4本の後ろに足し、♥3の質問の後・締めくくりの前に一本ずつ読む。
const RIO_LATE = ['ch1_rio_fifth', 'ch1_rio_sixth'];
const rioAt = (f, story, heart = 5) => {
  const s = f.fresh(); s.story.rio = story; s.affinity.rio = f.stats.AFFINITY_RANK_PTS[heart]; s.met.rio = true;
  s.flags[f.stages.questionDoneKey('rio')] = true; s.flags._spot_seen_ch1_rio_prototype_night = true;
  s.romanceChoices.bond_q1_rio = { char: 'rio', value: 1, day: 5 };
  return s;
};
const sceneIds = f => f.plays.map(([scene]) => typeof scene === 'string' ? scene : scene.dialogue_id);
await check('Rio #2025: heart4/5 follow the fourth, one per visit, before the finale', async f => {
  assert.deepEqual(Array.from(f.spots.VISIT_SEQ.rio).slice(4), RIO_LATE);
  for (const [story, scene] of [[4, RIO_LATE[0]], [5, RIO_LATE[1]], [6, null]]) {
    const s = rioAt(f, story);
    assert.equal(f.stages.pendingAffinityStage(s, 'rio')?.scene ?? null, scene);
    assert.equal(f.bonds.finaleDue('rio'), story === 6, `finale at story ${story}`);
  }
  const s = rioAt(f, 4);
  assert.equal(await f.spots.visitChar('rio'), true); assert.deepEqual(sceneIds(f), [RIO_LATE[0]]);
  assert.equal(s.story.rio, 5); assert.equal(f.bonds.finaleDue('rio'), false);
  assert.equal(await f.spots.visitChar('rio'), true); assert.deepEqual(sceneIds(f), RIO_LATE);
  assert.equal(s.story.rio, 6); assert.equal(f.bonds.finaleDue('rio'), true);
  assert.equal(f.roundTrip().story.rio, 6);
});
await check('Rio #2025: heart4 needs ♥4 and heart5 needs ♥5; the ♥3 question still comes first', async f => {
  for (const [story, heart, reads] of [[4, 3, false], [4, 4, true], [5, 4, false], [5, 5, true]]) {
    f.plays.length = 0; const s = rioAt(f, story, heart);
    assert.equal(f.spots.hasNewStory('rio'), reads, `story ${story} heart ${heart}`);
    assert.equal(await f.spots.visitChar('rio'), true);
    assert.equal(sceneIds(f).some(id => RIO_LATE.includes(id)), reads); assert.equal(s.story.rio, story + Number(reads));
  }
  const s = rioAt(f, 4); delete s.flags[f.stages.questionDoneKey('rio')]; delete s.romanceChoices.bond_q1_rio;
  assert.equal(f.stages.pendingAffinityStage(s, 'rio').scene, 'ch1_rio_bond_question');
  assert.equal(f.bonds.questionVisitDue('rio'), true, 'unanswered question is offered before the new stages');
});
await check('Rio #2025: a cancelled heart4/5 read keeps the stage for the next visit', async f => {
  for (const story of [4, 5]) {
    const s = rioAt(f, story); f.setPlay(async () => ({ cancelled: true }));
    assert.equal(await f.spots.visitChar('rio'), false);
    assert.equal(s.story.rio, story); assert.equal(s.visits.rio || 0, 0);
  }
});
await check('Rio #2025: saves already landed (finale, friend, lover) are not sent back to heart4/5', async f => {
  for (const settle of [s => { s.finales.rio = { day: 9, chapter: 1, route: 'friend' }; s.flags._friend_rio = true; },
    s => { s.finales.rio = { day: 9, chapter: 1, route: 'lover' }; s.lovers = ['rio']; }, s => { s.flags._friend_rio = true; }]) {
    f.plays.length = 0; const s = rioAt(f, 4); settle(s);
    assert.equal(f.stages.pendingAffinityStage(s, 'rio'), null);
    assert.equal(f.spots.hasNewStory('rio'), false);
    assert.equal(await f.spots.visitChar('rio'), true);
    assert(!sceneIds(f).some(id => RIO_LATE.includes(id)), JSON.stringify(sceneIds(f)));
    assert.equal(s.story.rio, 4, 'the skipped stages are not written back');
  }
});
await check('Rio #2025: heart4/5 branch on the ♥3 answer and carry no new romance question', async f => {
  for (const id of RIO_LATE) {
    const scene = f.db.dialogues[id], rows = [...scene.lines, ...Object.values(scene.branches).flat()];
    assert.equal(scene.metadata.flavor_lesson, undefined, 'the taste talk stays in ch1_rio_fourth');
    const cond = rows.find(l => l.type === 'condition');
    assert.equal(cond.condition_type, 'romance_open'); assert.equal(cond.char_id, 'rio');
    assert(scene.branches[cond.next_true]?.length && scene.branches[cond.next_false]?.length);
    assert(rows.filter(l => l.type === 'choice').every(l => !l.romance_char && l.choices.every(c => c.romance === undefined)));
    assert(!rows.some(l => l.type === 'set_flag'), 'read state stays in the story counter');
  }
});

await check('Rio #3081: seven story scenes follow the blueberry report, once each, at the showroom', async f => {
  const scenes = f.spots.RIO_STORY_EXTRAS;
  assert.deepEqual([...scenes], [
    'ch1_rio_lot_return', 'ch1_rio_name_blank', 'ch1_rio_unsigned',
    'ch1_rio_practice_note', 'ch1_rio_strip_spill', 'ch1_rio_tired_nose', 'ch1_rio_recheck',
  ]);
  const early = rioAt(f, 6);
  assert.equal(f.spots.rioStoryExtraDue(), null, 'the blueberry report stays ahead of the new scenes');
  assert.equal(f.spots.rioBlueberryDue(), true);
  early.flags._spot_seen_ch1_rio_blueberry_report = true;
  early.finales.rio = { day: 9, chapter: 1, route: 'friend' };
  early.flags._friend_rio = true;
  assert.equal(f.spots.rioStoryExtraDue(), scenes[0]);
  assert.equal(f.spots.hasNewStory('rio'), true);
  for (const id of scenes) {
    f.plays.length = 0;
    assert.equal(await f.spots.visitChar('rio'), true);
    assert.deepEqual(sceneIds(f), [id]);
    assert.equal(f.db.dialogues[id].metadata.bg.includes('bg_fookah_showroom'), true);
    assert.equal(early.flags[`_spot_seen_${id}`], true);
  }
  f.plays.length = 0;
  assert.equal(f.spots.rioStoryExtraDue(), null);
  assert.equal(f.spots.hasNewStory('rio'), false);
  assert.equal(await f.spots.visitChar('rio'), true);
  // 物語系を読み終えたら、いつもの小会話（訪問数で巡回。SPC09 で ch1_rio_repeat_d を2番目に足した）へ戻る
  assert.equal(sceneIds(f)[0], 'ch1_rio_repeat_c');
  const cancelled = rioAt(f, 6);
  cancelled.flags._spot_seen_ch1_rio_blueberry_report = true;
  cancelled.finales.rio = { day: 9, chapter: 1, route: 'friend' };
  f.plays.length = 0;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await f.spots.visitChar('rio'), false);
  assert.equal(cancelled.flags._spot_seen_ch1_rio_lot_return, undefined);
  assert.equal(f.spots.rioStoryExtraDue(), scenes[0]);
});


await check('Tsumugi #3081/#4568: six story scenes follow the finale, once each, at tonari', async f => {
  const scenes = f.spots.TSUMUGI_STORY_EXTRAS;
  assert.deepEqual([...scenes], [
    'ch1_tsumugi_one_ear', 'ch1_tsumugi_short_tail',
    'ch1_tsumugi_window_line', 'ch1_tsumugi_pen_down', 'ch1_tsumugi_low_water',
    'ch1_tsumugi_steam_color', // #4568 共感覚: 湯気の色の一度きり
  ]);
  const early = f.fresh();
  early.met.tsumugi = true;
  early.story.tsumugi = 6;
  early.affinity.tsumugi = 90;
  early.day = 12;
  early.slot = 0;
  early.flags._tsumugi_contest_submitted = true;
  early.flags[f.stages.questionDoneKey('tsumugi')] = true;
  // 煙がピンク（SPC13）: 煙の色を打ち明けた固有会話まで読んだあと、新しい話の無い来店で一度だけ（締めくくりの前でも）。
  assert.equal(f.spots.tsumugiPinkDue(), true);
  assert.equal(f.spots.hasNewStory('tsumugi'), true, 'the pink smoke is offered once after the color talk');
  f.plays.length = 0;
  assert.equal(await f.spots.visitChar('tsumugi'), true);
  assert.deepEqual(sceneIds(f), ['ch1_tsumugi_pink_smoke']);
  assert.equal(early.flags._tsumugi_pink_smoke_done, true);
  assert.equal(f.spots.tsumugiPinkDue(), false, 'the pink smoke is read once');
  early.slot = 0;
  assert.equal(f.spots.tsumugiStoryExtraDue(), null, 'the finale stays ahead of the new scenes');
  assert.equal(f.bonds.finaleAtVisit('tsumugi'), false, 'the finale stays a night visit');
  assert.equal(f.spots.hasNewStory('tsumugi'), false, 'noon before the finale does not offer the extras');
  early.slot = 1;
  assert.equal(f.spots.hasNewStory('tsumugi'), true, 'night still offers the finale first');
  assert.equal(f.spots.tsumugiStoryExtraDue(), null);
  early.finales.tsumugi = { day: 12, chapter: 1, route: 'friend' };
  early.flags._friend_tsumugi = true;
  assert.equal(f.spots.tsumugiStoryExtraDue(), scenes[0]);
  assert.equal(f.spots.hasNewStory('tsumugi'), true);
  for (const id of scenes) {
    f.plays.length = 0;
    assert.equal(await f.spots.visitChar('tsumugi'), true);
    assert.deepEqual(sceneIds(f), [id]);
    assert.equal(String(f.plays[0][1]?.bg || '').includes('bg_tonari_inside'), true);
    assert.equal(early.flags[`_spot_seen_${id}`], true);
    assert.equal(f.db.dialogues[id].lines.some(line => line.speaker === 'tsumugi'), true);
    // 恋人／友人の出し分けは bonds.js の bondCondition が char_id で判定する。欠けると常に友人側になる
    assert(f.db.dialogues[id].lines.filter(line => line.condition_type === 'lover').every(line => line.char_id === 'tsumugi'), `${id}: lover の条件に char_id`);
  }
  f.plays.length = 0;
  assert.equal(f.spots.tsumugiStoryExtraDue(), null);
  assert.equal(f.spots.hasNewStory('tsumugi'), false);
  assert.equal(await f.spots.visitChar('tsumugi'), true);
  // 訪問数で巡回する小会話へ戻る（spots.js の pool[visits % 4]。ピンク1回＋一度きり6回＝7回目の来店の後なので 7 % 4 = 3）
  assert.equal(sceneIds(f)[0], 'remake_repeat_tsumugi_3');
  const cancelled = f.fresh();
  cancelled.met.tsumugi = true;
  cancelled.story.tsumugi = 6;
  cancelled.finales.tsumugi = { day: 12, chapter: 1, route: 'friend' };
  f.plays.length = 0;
  f.setPlay(async () => ({ cancelled: true }));
  assert.equal(await f.spots.visitChar('tsumugi'), false);
  assert.equal(cancelled.flags._spot_seen_ch1_tsumugi_one_ear, undefined);
  assert.equal(f.spots.tsumugiStoryExtraDue(), scenes[0]);
});

await check('Issue #2750: known characters begin at ♥1 and excluded characters never earn hearts', async f => {
  const s = f.core.newGame();
  for (const id of ['sumi', 'tsumugi']) {
    assert.equal(s.met[id], true);
    assert.equal(s.affinity[id], 9);
    assert.equal(f.stats.affinityLevel(id), 1);
  }
  const before = f.events.filter(event => event.type === 'affinity-gain').length;
  for (const id of ['sensu', 'uezono', 'dr_charcoal', 'emil', 'mukai_master', 'uranaishi']) {
    f.core.markMet(id);
    assert.equal(f.stats.gainAffinity(id, 100, { firstMeeting: true }), undefined);
    assert.equal(f.stats.ensureAffinityLevel(id, 5), 0);
    assert.equal(f.stats.affinityLevel(id), 0);
    assert.equal(s.affinity[id], undefined);
  }
  assert.equal(f.events.filter(event => event.type === 'affinity-gain').length, before);
  assert.equal(f.stats.affinityLevel('hiyori'), 0);
  assert.equal(f.stats.gainAffinity('hiyori', 1, { firstMeeting: true }), 9);
  assert.equal(f.stats.affinityLevel('hiyori'), 1);
});

await check('Issue #2750: schema 26 save migrates without losing earned hearts', async f => {
  const old = f.core.newGame();
  old.schema = 26;
  old.met = { sensu: true, mukai_master: true, hiyori: true };
  old.affinity = { sumi: 48, sensu: 33, mukai_master: 20, hiyori: 9 };
  old.affinityCarry = { sensu: 0.5, hiyori: 0.25 };
  old.flags._affinity_first_meeting_pending_tsumugi = true;
  old.flags._affinity_first_meeting_pending_sensu = true;
  old.flags._fortune_choice_sight = { char: 'sensu', chapter: 1, from: 1, until: 3 };
  old.fortune = { char: 'sensu' };
  f.memory.set(f.core.SAVE_KEY, JSON.stringify(old));
  assert(f.core.load());
  const s = f.core.state;
  assert.equal(s.affinity.sumi, 48);
  assert.equal(s.affinity.tsumugi, 9);
  assert.equal(s.affinity.hiyori, 9);
  assert.equal(s.affinity.sensu, undefined);
  assert.equal(s.affinity.mukai_master, undefined);
  assert.equal(s.affinityCarry.sensu, undefined);
  assert.equal(s.affinityCarry.hiyori, 0.25);
  assert.equal(s.met.tsumugi, true);
  assert.equal(s.flags._affinity_first_meeting_pending_tsumugi, undefined);
  assert.equal(s.flags._affinity_first_meeting_pending_sensu, undefined);
  assert.equal(s.flags._fortune_choice_sight, undefined);
  assert.equal(s.fortune, undefined);
});

await check('schema 29 removes retired contacts, effects and mail while keeping the visit and the other thread', async f => {
  const old = f.core.newGame();
  Object.assign(old, { schema: 29, day: 9, slot: 1, money: 9200, fortuneDay: 9,
    contacts: ['sumi', 'tsumugi', 'uranaishi'], visits: { fortune: 2, tonari: 4 },
    limeRead: ['lime_tsumugi_fortune_rumor', 'lime_tsumugi_hello'],
    inbox: ['lime_tsumugi_fortune_rumor', 'lime_tsumugi_hello'].map(id => ({ id, day: 8, msg: { id, sender: 'tsumugi' } })) });
  Object.assign(old.flags, { _fortune_wander: { day: 9 }, _intro_uranaishi: true, _ev_tsumugi_sketch: true });
  f.memory.set(f.core.SAVE_KEY, JSON.stringify(old));
  assert(f.core.load());
  const s = f.core.state;
  assert.deepEqual([s.day, s.slot, s.money, s.visits.tonari], [9, 1, 9200, 4]);
  assert.deepEqual([...s.contacts], ['sumi', 'tsumugi']);
  assert.deepEqual([...s.limeRead], ['lime_tsumugi_hello']);
  assert.deepEqual(Array.from(s.inbox, item => item.id), ['lime_tsumugi_hello']);
  assert.equal(s.flags._ev_tsumugi_sketch, true);
  assert([s.fortuneDay, s.flags._fortune_wander, s.flags._intro_uranaishi, s.visits.fortune].every(value => value === undefined));
});

console.log(`affinity stages: ${count} PASS; browser/real LOAD not executed`);

