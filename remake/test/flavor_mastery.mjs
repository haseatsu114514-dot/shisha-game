import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mixBase } from '../js/craft/mix-base.js';
import { masteryLabel, MASTERY_THRESHOLDS, gainFlavorExperience, gainPracticeMastery, gainBattleMastery, learnFlavorStory, masteryLevel, masteryBonus } from '../js/core/flavor-mastery.js';
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
const core = await import('../js/core/state.js');
const { DB } = await import('../js/core/data.js');
const flavors = JSON.parse(fs.readFileSync(new URL('../../data/flavors.json',import.meta.url))).flavors;
DB.flavorById = Object.fromEntries(flavors.map(f=>[f.id,f]));
DB.recipes=[];
const { addStamina } = await import('../js/core/stats.js');
const { SPOTS } = await import('../js/daily/spots.js');
const { applyHomeShisha } = await import('../js/daily/home-shisha.js');
const { regulationFor, REGULATION, mixFlavorIds, evaluateMix, isTournamentFlavorLegal } = await import('../js/craft/steps.js');
const { buildCarryPackage } = await import('../js/core/carry.js');
let s=core.newGame();
assert.equal(masteryLevel(s,'lemon'),1);
for(let i=0;i<MASTERY_THRESHOLDS.length;i++){s.flavorMastery.lemon=MASTERY_THRESHOLDS[i];assert.equal(masteryLevel(s,'lemon'),i+1);}
for (const [xp, stars] of [[0,1],[5.999,1],[6,2],[17.999,2],[18,3],[35.999,3],[36,4],[59.999,4],[60,5],[999,5]]) {
 s.flavorMastery.lemon=xp;
 assert.equal(masteryLabel(s,'lemon'),`熟練度 ${'★'.repeat(stars)}${'☆'.repeat(5-stars)}${stars===5?' MAX':''}`);
}
s.flavorMastery={};
gainFlavorExperience(s,{lemon:6,mint:6},6,DB.flavorById);
assert.deepEqual(s.flavorMastery,{lemon:3,mint:3},'6g + 6g splits experience equally');
s.flavorMastery={};
gainFlavorExperience(s,{lemon:9,mint:3},6,DB.flavorById);
assert.deepEqual(s.flavorMastery,{lemon:4.5,mint:1.5});
gainFlavorExperience(s,{cool_mint:12},6,DB.flavorById);assert.equal(masteryLevel(s,'mint'),2);
for(let i=0;i<30;i++)gainFlavorExperience(s,{lemon:12},6,DB.flavorById);
assert.equal(s.flavorMastery.lemon,60);assert.equal(masteryBonus(s,{lemon:12}),8);
assert(Math.abs(masteryBonus(s,{lemon:1,orange:11})-8/12)<1e-12,'tiny amount cannot confer full bonus');
// #5902: 戦いの勝利は使った量に応じて 0.2/g（合計の上限2.4）を配合比で配る。敗北・中断では決着点が呼ばない。
s.flavorMastery={};
gainBattleMastery(s,{lemon:8,mint:2},DB.flavorById);
assert.deepEqual(s.flavorMastery,{lemon:1.6,mint:0.4},'10g win: 0.2/g split by grams');
s.flavorMastery={};
gainBattleMastery(s,{lemon:9,mint:3},DB.flavorById);
assert.deepEqual(s.flavorMastery,{lemon:1.8,mint:0.6},'12g win: total reaches the 2.4 cap');
s.flavorMastery={};
gainBattleMastery(s,{lemon:20},DB.flavorById);
assert.deepEqual(s.flavorMastery,{lemon:2.4},'oversized mix stays capped at 2.4');
assert.deepEqual(gainBattleMastery(s,{},DB.flavorById),[]);
assert.deepEqual(gainBattleMastery(s,null,DB.flavorById),[]);
const d={dialogue_id:'lesson',metadata:{flavor_lesson:{orange:1}}};
learnFlavorStory(s,d);learnFlavorStory(s,d);assert.equal(s.flavorMastery.orange,12);
learnFlavorStory(s,{dialogue_id:'ordinary'});assert.equal(s.flavorMastery.orange,12);
const lemonGift=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/remake_ch1.json',import.meta.url))).dialogues.find(d=>d.dialogue_id==='remake_lemon_gift');
assert.deepEqual(lemonGift.metadata.flavor_lesson,{lemon:1});
s.flavorMastery={};s.flavorLessons=[];learnFlavorStory(s,lemonGift);assert.equal(s.flavorMastery.lemon,12);
for(let i=0;i<8;i++)gainFlavorExperience(s,{lemon:12},6,DB.flavorById);
assert.equal(s.flavorMastery.lemon,60,'lemon lesson plus eight old-rig practices reaches MAX');
s.flavorMastery={};for(let i=0;i<9;i++)gainFlavorExperience(s,{lemon:12},6,DB.flavorById);
assert.equal(masteryLevel(s,'lemon'),4);
gainFlavorExperience(s,{lemon:12},6,DB.flavorById);assert.equal(masteryLevel(s,'lemon'),5);
s.flavorMastery={};for(let i=0;i<7;i++)gainFlavorExperience(s,{lemon:12},7.5,DB.flavorById);
assert.equal(masteryLevel(s,'lemon'),4);
gainFlavorExperience(s,{lemon:12},7.5,DB.flavorById);assert.equal(masteryLevel(s,'lemon'),5);
s.flavorMastery={lemon:12};for(let i=0;i<6;i++)gainFlavorExperience(s,{lemon:12},7.5,DB.flavorById);
assert.equal(masteryLevel(s,'lemon'),4);
gainFlavorExperience(s,{lemon:12},7.5,DB.flavorById);assert.equal(masteryLevel(s,'lemon'),5);
{
 // #1466: アダムの味の話の熟練度は第4回（熱の攻め方）に付く。第3回で受け取った旧セーブには第4回で二重付与しない。
 const adam=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch1_adam.json',import.meta.url))).dialogues;
 const third=adam.find(d=>d.dialogue_id==='ch1_adam_third'),fourth=adam.find(d=>d.dialogue_id==='ch1_adam_fourth');
 assert.equal(third.metadata?.flavor_lesson,undefined);
 assert.deepEqual(fourth.metadata.flavor_lesson,{double_apple:1});
 let legacy=core.newGame();legacy.flavorLessons=['ch1_adam_third'];legacy.flavorMastery={double_apple:12};core.save();legacy=core.load();
 assert.deepEqual(learnFlavorStory(legacy,fourth,DB.flavorById),[]);assert.equal(legacy.flavorMastery.double_apple,12);
 let fresh=core.newGame();core.save();fresh=core.load();learnFlavorStory(fresh,fourth,DB.flavorById);
 assert.equal(fresh.flavorMastery.double_apple,12);assert.deepEqual(fresh.flavorLessons,['ch1_adam_fourth']);
 s=core.newGame();
}
{
 // #3509: dark_earlgrey は他のアールグレイと同じ系統（earlgrey）になった。旧セーブの dark_earlgrey の経験値は
 // 読み込み時に earlgrey へ移り、星が下がらない。両方にあれば大きい方を残す（二重に数えない）。
 assert.equal(DB.flavorById.dark_earlgrey.family,'earlgrey');
 let old=core.newGame();old.flavorMastery={dark_earlgrey:36,lemon:6};core.save();old=core.load();
 assert.deepEqual(old.flavorMastery,{earlgrey:36,lemon:6});
 assert.equal(masteryLevel(old,'dark_earlgrey',DB.flavorById),4);
 assert.equal(masteryLevel(old,'absal_earlgrey',DB.flavorById),4,'the shared family keeps the stars for other earl greys too');
 let both=core.newGame();both.flavorMastery={dark_earlgrey:18,earlgrey:40};core.save();both=core.load();
 assert.deepEqual(both.flavorMastery,{earlgrey:40});
 both=core.newGame();both.flavorMastery={dark_earlgrey:60,earlgrey:6};core.save();both=core.load();
 assert.deepEqual(both.flavorMastery,{earlgrey:60});
 core.save();both=core.load();assert.deepEqual(both.flavorMastery,{earlgrey:60},'migration is stable across re-saves');
 s=core.newGame();
}
{
 let old=core.newGame();
 old.flavorMastery={mint:12,cool_mint:18,nightside_blast_mint:36,dark_chocolate:12,ice_lemon:6};
 core.save();old=core.load();
 assert.deepEqual(old.flavorMastery,{mint:36,chocolate:12,lemon:6});
 for (const [id, family] of [["cool_mint","mint"],["nightside_blast_mint","mint"],["dark_chocolate","chocolate"],["ice_lemon","lemon"]]) {
   assert.equal(DB.flavorById[id].family,family);
   assert.equal(masteryLevel(old,id,DB.flavorById),masteryLevel(old,family,DB.flavorById));
 }
 s=core.newGame();
}
{
 // 第4回へ集約しても、既読の旧回で得た経験値を二重に受け取らず、未取得分は失わない。
 const naru=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch1_naru.json',import.meta.url))).dialogues;
 const first=naru.find(d=>d.dialogue_id==='ch1_naru_first');
 const third=naru.find(d=>d.dialogue_id==='ch1_naru_third');
 const fourth=naru.find(d=>d.dialogue_id==='ch1_naru_fourth');
 assert.equal(first.metadata?.flavor_lesson,undefined);
 assert.equal(third.metadata?.flavor_lesson,undefined);
 assert.deepEqual(fourth.metadata.flavor_lesson,{vanilla:1});
 let fresh=core.newGame();
 learnFlavorStory(fresh,fourth,DB.flavorById);
 assert.equal(fresh.flavorMastery.vanilla,24);
 learnFlavorStory(fresh,fourth,DB.flavorById);
 assert.equal(fresh.flavorMastery.vanilla,24);
 const loadOld=(changes)=>{
  const old={...core.newGame(),schema:22,...changes};
  storage.set(core.SAVE_KEY,JSON.stringify(old));
  return core.load();
 };
 let partial=loadOld({story:{naru:3},flavorLessons:['ch1_naru_first'],flavorMastery:{vanilla:12}});
 assert.equal(partial.flavorMastery.vanilla,12);
 learnFlavorStory(partial,fourth,DB.flavorById);
 assert.equal(partial.flavorMastery.vanilla,24);
 let read=loadOld({story:{naru:5},flavorLessons:['ch1_naru_first'],flavorMastery:{vanilla:12}});
 assert.equal(read.flavorMastery.vanilla,24);
 assert(read.flavorLessons.includes('ch1_naru_fourth'));
 core.save();read=core.load();assert.equal(read.flavorMastery.vanilla,24);
 let complete=loadOld({story:{naru:5},flavorLessons:['ch1_naru_first','ch1_naru_third'],flavorMastery:{vanilla:24}});
 assert.equal(complete.flavorMastery.vanilla,24);
 const kumicho=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch2_kumicho.json',import.meta.url))).dialogues;
 const kuraudo=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch2_rei.json',import.meta.url))).dialogues;
 for(const [dialogues,id,flavor,legacy] of [[kumicho,'ch2_kumicho','dragonfruit','ch2_kumicho_second'],[kuraudo,'ch2_kuraudo','rose','ch2_kuraudo_first']]){
  const fourth=dialogues.find(d=>d.dialogue_id===id+'_fourth');
  const currentFlavor = id === 'ch2_kuraudo' ? 'cassis' : flavor;
  assert.deepEqual(fourth.metadata.flavor_lesson,{[currentFlavor]:1});
  const fresh=core.newGame();
  learnFlavorStory(fresh,fourth,DB.flavorById);
  learnFlavorStory(fresh,fourth,DB.flavorById);
  assert.deepEqual(fresh.flavorMastery,{[currentFlavor]:12});
  let old=loadOld({flags:{['_ch2_read_'+id+'_fourth']:true},flavorLessons:[legacy],flavorMastery:{[flavor]:12}});
  assert.equal(old.flavorMastery[flavor],12);
  old=loadOld({flags:{['_ch2_read_'+id+'_fourth']:true},flavorLessons:[],flavorMastery:{}});
  assert.equal(old.flavorMastery[flavor],12);
  assert(old.flavorLessons.includes(id+'_fourth'));
  learnFlavorStory(old,fourth,DB.flavorById);
  assert.deepEqual(old.flavorMastery,{[flavor]:12});
 }
 const visitedCloud=loadOld({flavorLessons:['ch2_kuraudo_first'],flavorMastery:{rose:12}});
 learnFlavorStory(visitedCloud,kuraudo.find(d=>d.dialogue_id==='ch2_kuraudo_fourth'),DB.flavorById);
 assert.deepEqual(visitedCloud.flavorMastery,{rose:12,cassis:12});
 s=core.newGame();
}
{
 // 凛想の3つの味は第4回で一度だけ受け取る。旧第2回・反復回の受領分は差し引く。
 const rio=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch1_rio.json',import.meta.url))).dialogues;
 const second=rio.find(d=>d.dialogue_id==='ch1_rio_second');
 const repeat=rio.find(d=>d.dialogue_id==='ch1_rio_repeat');
 const fourth=rio.find(d=>d.dialogue_id==='ch1_rio_fourth');
 assert.equal(second.metadata?.flavor_lesson,undefined);
 assert.equal(repeat.metadata?.flavor_lesson,undefined);
 assert.deepEqual(fourth.metadata.flavor_lesson,{rose:1,lychee:1,blueberry:1});
 const fresh=core.newGame();
 learnFlavorStory(fresh,second,DB.flavorById);
 learnFlavorStory(fresh,repeat,DB.flavorById);
 assert.deepEqual(fresh.flavorMastery,{});
 learnFlavorStory(fresh,fourth,DB.flavorById);
 assert.deepEqual(fresh.flavorMastery,{rose:6,lychee:6,blueberry:12});
 learnFlavorStory(fresh,fourth,DB.flavorById);
 assert.deepEqual(fresh.flavorMastery,{rose:6,lychee:6,blueberry:12});
 const loadOld=(changes)=>{
  storage.set(core.SAVE_KEY,JSON.stringify({...core.newGame(),schema:23,...changes}));
  return core.load();
 };
 let unread=loadOld({story:{rio:3},flavorLessons:['ch1_rio_second'],flavorMastery:{rose:6,lychee:6}});
 assert.deepEqual(unread.flavorMastery,{rose:6,lychee:6});
 learnFlavorStory(unread,fourth,DB.flavorById);
 assert.deepEqual(unread.flavorMastery,{rose:6,lychee:6,blueberry:12});
 let read=loadOld({story:{rio:4},flavorLessons:['ch1_rio_second'],flavorMastery:{rose:6,lychee:6}});
 assert.deepEqual(read.flavorMastery,{rose:6,lychee:6,blueberry:12});
 assert(read.flavorLessons.includes('ch1_rio_fourth'));
 core.save();read=core.load();
 assert.deepEqual(read.flavorMastery,{rose:6,lychee:6,blueberry:12});
 read=loadOld({story:{rio:4},flavorLessons:['ch1_rio_second','ch1_rio_repeat'],flavorMastery:{rose:6,lychee:6,blueberry:12}});
 assert.deepEqual(read.flavorMastery,{rose:6,lychee:6,blueberry:12});
 read=loadOld({story:{rio:4},flavorLessons:[],flavorMastery:{}});
 assert.deepEqual(read.flavorMastery,{rose:6,lychee:6,blueberry:12});
 s=core.newGame();
}
for(const file of fs.readdirSync(new URL('../../data/dialogue/',import.meta.url)).filter(f=>f.endsWith('.json'))){
 for(const dlg of JSON.parse(fs.readFileSync(new URL('../../data/dialogue/'+file,import.meta.url))).dialogues||[])
  for(const id of Object.keys(dlg.metadata?.flavor_lesson||{}))assert(DB.flavorById[id],`${file}/${dlg.dialogue_id}: unknown flavor ${id}`);
}
// #6276: 県大会の基礎・中間は私物がなくても練習でき、通しだけで大会支給の苺を使う。
s.chapter=2;s.flavorStock={};
for (const practiceKind of ['early','midcheck']) {
 const cs = { mode:'rehearsal', practiceKind };
 assert.equal(regulationFor(cs),null);
 assert(mixFlavorIds(cs).includes('double_apple'));
 assert(!mixFlavorIds(cs).includes('afsahr_strawberry'));
 assert.equal(evaluateMix({...cs,mix:{double_apple:12}}).regOk,true);
}
assert.equal(regulationFor({mode:'rehearsal',practiceKind:'rehearsal'}).supply,'afsahr_strawberry');
{
 // #5751: 家シーシャで私物の最後の1gを使った時だけ知らせる。
 const { notifyPracticeLemon } = await import('../js/core/mastery-notice.js');
 const notices = [];
 const off = (await import('../js/core/bus.js')).on('notice', ({ text }) => notices.push(text));
 for (const [stock, grams, count] of [[0, 0, 0], [13, 12, 0], [12, 12, 1]]) {
   const owner=core.newGame();
   owner.phase='daily';
   owner.flavorStock={lemon:stock,double_apple:12};
   const result=applyHomeShisha(grams ? {lemon:grams} : {double_apple:12},{id:'home_rig_set'},owner);
   notifyPracticeLemon(owner, result.mix);
   assert.equal(notices.length, count);
 }
 off();
}
s=core.newGame();s.schema=20;s.flavorStock={mint:37};s.flavorMastery={lemon:Infinity,mint:-4};core.save();s=core.load();assert.deepEqual(s.flavorStock,{mint:37});assert.deepEqual(s.flavorMastery,{});
assert.equal(regulationFor({mode:'tournament'}).flavor,'lemon');assert.equal(regulationFor({mode:'tournament'}).supply,'lemon');
s.schema=20;s.phase='tournament';core.save();s=core.load();assert.equal(regulationFor({mode:'tournament'}).flavor,'mint');
// Spring Water is a purchasable blond flavor with its own persistent mastery family.
const spring=DB.flavorById.spring_water;
assert.equal(spring.maker,'afsahr');assert.equal(spring.leaf,'blond');
const { WIDEHANGA_FLAVORS,TOKYO_FLAVORS }=await import('../js/daily/shop-catalogs.js');
assert(WIDEHANGA_FLAVORS.includes(spring.id));assert(TOKYO_FLAVORS.includes(spring.id));
const samechan=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/samechan.json',import.meta.url)));
const lesson=samechan.dialogues.find(d=>d.dialogue_id==='samechan_shop_repeat_0');
s=core.newGame();s.chapter=2;s.day=4;s.flavorStock={spring_water:50};s.stamina=100;
learnFlavorStory(s,lesson,DB.flavorById);learnFlavorStory(s,lesson,DB.flavorById);
assert.equal(s.flavorMastery.spring_water,12);assert.equal(masteryLevel(s,'spring_water'),2);
assert(applyHomeShisha({spring_water:12},{id:'home_rig_set'},s));
assert.equal(s.flavorStock.spring_water,38);assert.equal(s.flavorMastery.spring_water,18);
core.save();s=core.load();assert.equal(s.flavorMastery.spring_water,18);
learnFlavorStory(s,lesson,DB.flavorById);assert.equal(s.flavorMastery.spring_water,18);
for(let i=0;i<7;i++)gainFlavorExperience(s,{spring_water:12},6,DB.flavorById);
assert.equal(masteryLevel(s,'spring_water'),5);assert.equal(masteryBonus(s,{spring_water:12},DB.flavorById),8);

// こはくで+30、観音堂は時間・体力とも消費なし。2コマ目に個人店、夜は通常回復+14。
const cafe=SPOTS.find(x=>x.id==='cafe'),temple=SPOTS.find(x=>x.id==='kannon'),shop=SPOTS.find(x=>x.id==='naru');
assert.deepEqual([cafe.stamina, temple.stamina], [30, 0]);
for(const [costs,delta] of [[[cafe.stamina,temple.stamina,shop.stamina],28],[[shop.stamina,shop.stamina],-18],[[cafe.stamina,temple.stamina,shop.stamina,-24],4]]){
 s=core.newGame();s.stamina=70;for(const cost of costs)addStamina(cost);addStamina(14);assert.equal(s.stamina,70+delta);
}
s=core.newGame();s.flavorStock={lemon:50};s.stamina=80;
assert(applyHomeShisha({lemon:12},{id:'home_rig_set'},s));assert.equal(s.stamina,56);assert.equal(s.flavorStock.lemon,38);assert.equal(masteryLevel(s,'lemon'),2);
const once=structuredClone(s);assert.equal(applyHomeShisha({lemon:12},{id:'home_rig_set'},s),null);assert.deepEqual(s,once);
core.save();s=core.load();assert.equal(applyHomeShisha({lemon:12},{id:'home_rig_set'},s),null);
console.log('PASS mastery levels, weighting, lessons once, valid flavor data, private stock and chapter practice, SAVE/LOAD, legacy tournament, daily budgets, home settlement once');

// #6200: チャイは家シーシャで熟練度が増えたときだけ1回ずつ使う。
{
 let p = core.newGame();
 const gum = { bonus: 20, remaining: 2 };
 p.consumableEffects = { chai: { bonus: 10, remaining: 2 }, gum: { ...gum } };
 p.flavorStock = { lemon: 30, mint: 12 };
 const mix = { lemon: 9, mint: 3 }, rig = { id: 'home_rig_set' };
 learnFlavorStory(p, d);
 gainBattleMastery(p, { orange: 12 });
 gainFlavorExperience(p, { orange: 12 }, 2);
 assert.equal(p.flavorMastery.orange, 16.4, '会話・勝利・固定練習は対象外');
 assert(applyHomeShisha(mix, rig, p, { grantMastery: false }));
 core.save(); p = core.load();
 assert.deepEqual(p.consumableEffects, { chai: { bonus: 10, remaining: 2 }, gum }, '作りパートの中断でチャイを使い切らない');
 p.day++;
 const home = applyHomeShisha(mix, rig, p);
 assert.deepEqual(home.masteryGains.map(g => g.delta), [4.95, 1.65], '卓上台6×1.1を配合比で分ける');
 core.save(); p = core.load();
 assert.deepEqual(p.consumableEffects, { chai: { bonus: 10, remaining: 1 }, gum }, '一台目のあとで残り1回を保存');
 assert.deepEqual(gainPracticeMastery(p, mix, 4).map(g => g.delta), [3.3, 1.1], '二台目にも適用');
 assert.deepEqual(p.consumableEffects, { gum });
 assert.deepEqual(gainPracticeMastery(p, mix, 4).map(g => g.delta), [3, 1], '三台目は通常どおり');
 p.consumableEffects.chai = { bonus: 20, remaining: 1 };
 p.flavorMastery.orange = 60;
 assert.equal(gainPracticeMastery(p, { orange: 12 }, 4)[0].delta, 0);
 assert.deepEqual(p.consumableEffects.chai, { bonus: 20, remaining: 1 });
 assert.deepEqual(gainPracticeMastery(p, mix, 4).map(g => g.delta), [3.6, 1.2]);
 assert.deepEqual(p.consumableEffects, { gum });
}

// #1279: 大会の候補と確定ゲートの両方で試作葉を拒否し、練習には残す。
const trial = 'nightside_earlgrey';
const { ownedFlavorIds } = await import('../js/daily/shop.js');
const { preparationFlavors } = await import('../js/daily/preparation.js');
const { recipeMix } = await import('../js/daily/home-shisha.js');
assert.equal(DB.flavorById[trial].competition_legal, false);
assert.equal(DB.flavorById[trial].serve_legal, false);
for (const [chapter, required] of [[1, 'lemon'], [2, 'afsahr_strawberry'], [3, 'chocolate']]) {
 s=core.newGame();s.chapter=chapter;s.flavorStock={[trial]:50,lemon:50,chocolate:50};
 assert(ownedFlavorIds().includes(trial), '共有在庫・一覧には試作葉が残る');
 const tournament={mode:'tournament',equip:{bowl:'silicone_bowl'}};
 for (const options of [{}, {orderFlavorIds:[trial,required]}]) {
  assert(!mixFlavorIds({...tournament,...options}).includes(trial), `第${chapter}章: 全候補経路で試作葉を除外`);
 }
 assert(mixFlavorIds(tournament).includes(required), '通常の課題葉・支給葉は使える');
 assert.equal(evaluateMix({...tournament,mix:{[required]:12}}).regOk,true,'フラグ欠損の葉は従来どおり許可');
 assert.equal(evaluateMix({...tournament,mix:{[required]:4,[trial]:8}}).regOk,false,
  '容量・課題量を満たしても、注入された試作葉を含む配合は確定不可');
 assert.equal(evaluateMix({...tournament,mix:{[required]:12,[trial]:0}}).regOk,true,'0gは配合に含めない');
 assert(mixFlavorIds({...tournament,mode:'rehearsal'}).includes(trial), '購入・所持済みの葉は準備葉に設定しなくてもリハーサルで選べる');
 s.flags._prep_flavor=trial;
 for (const options of [{}, {orderFlavorIds:[trial,required]}]) {
  const rehearsal={...tournament,mode:'rehearsal',...options,mix:{[required]:4,[trial]:8}};
  assert(mixFlavorIds(rehearsal).includes(trial),'リハーサル・指定練習では試作葉を選べる');
  assert.equal(evaluateMix(rehearsal).regOk,true,'練習では試作葉を理由に拒否しない');
 }
 assert(preparationFlavors().includes(trial),'preparationに試作葉が残る');
 assert.deepEqual(recipeMix({flavors:[DB.flavorById[trial].family||trial]}),{[trial]:12},'自宅でも試作葉を選べる');
}
s=core.newGame();s.chapter=4;s.flags._ch4_strategy='peach';s.flavorStock={};
assert(mixFlavorIds({mode:'rehearsal'}).includes('peach'), '第4章リハーサルも申請した方針葉を支給する');
const release = 'nightside_earlgrey_release';
assert.equal(DB.flavorById[release].chapter_min, 3);
assert.equal(isTournamentFlavorLegal(release, 2), false);
assert.equal(isTournamentFlavorLegal(release, 3), true);
assert.equal(isTournamentFlavorLegal(trial, 5), false);
assert.equal(isTournamentFlavorLegal('lemon', 1), true);
const tournament = {mode:'tournament',equip:{bowl:'silicone_bowl'}};
for (const [chapter, required] of [[1, 'lemon'], [2, 'afsahr_strawberry']]) {
 s=core.newGame();s.chapter=chapter;s.flavorStock={[release]:50,lemon:50,chocolate:50};
 for (const options of [{}, {orderFlavorIds:[release,required]}]) {
  assert(!mixFlavorIds({...tournament,...options}).includes(release), `第${chapter}章: 発売前の葉は大会候補から除外`);
 }
 assert.equal(evaluateMix({...tournament,mix:{[required]:4,[release]:8}}).regOk,false,`第${chapter}章: 発売前の葉を含む配合は不可`);
 assert.equal(evaluateMix({...tournament,mix:{[required]:12}}).regOk,true,`第${chapter}章: 課題葉のみの配合は可`);
}
s=core.newGame();s.chapter=3;s.flavorStock={[release]:50,lemon:50,chocolate:50};
assert(mixFlavorIds(tournament).includes(release),'第3章: 発売品を大会候補に表示');
assert.equal(evaluateMix({...tournament,mix:{chocolate:4,[release]:8}}).regOk,true,'第3章: 発売品を含む配合は可');

s=core.newGame();s.chapter=5;s.flavorStock={[release]:50,lemon:50,chocolate:50};
const pkg=buildCarryPackage(s);
assert.equal(pkg.flavorStock[release],50,'発売品の在庫は持ち越される');
s=core.newGame();assert.equal(s.chapter,1);s.flavorStock=pkg.flavorStock;
for (const [chapter, required] of [[1,'lemon'],[2,'afsahr_strawberry']]) {
 s.chapter=chapter;
 for (const options of [{}, {orderFlavorIds:[release,required]}]) {
  assert(!mixFlavorIds({...tournament,...options}).includes(release), `NG+ 第${chapter}章: 持ち越し在庫は大会候補から除外`);
 }
 assert.equal(evaluateMix({...tournament,mix:{[required]:4,[release]:8}}).regOk,false,`NG+ 第${chapter}章: 持ち越し在庫の注入配合は不可`);
}
s.chapter=3;
assert(mixFlavorIds(tournament).includes(release),'NG+ 第3章: 発売後は持ち越し在庫を大会候補に表示');
assert.equal(evaluateMix({...tournament,mix:{chocolate:4,[release]:8}}).regOk,true,'NG+ 第3章: 発売後は持ち越し在庫を使える');
for (const [chapter, reg] of Object.entries(REGULATION)) {
 assert.notEqual(DB.flavorById[reg.supply]?.competition_legal,false,`データ矛盾: 第${chapter}章の課題支給葉が大会使用不可`);
 if (reg.supply) assert.equal(isTournamentFlavorLegal(reg.supply,Number(chapter)),true,`データ矛盾: 第${chapter}章の課題支給葉が未発売`);
}
console.log('PASS #1279 tournament candidates and injected mixes reject trial and prerelease leaves, including NG+ carry; release in chapter 3; 課題支給葉のデータ矛盾なし');

// 支給の葉を入れてから1gずつ交換。手持ちと課題を越えず、判断中は元の配合を壊さない。
{
 const ids = ['lemon','rose','mint','honey','peach'];
 const family = id => DB.flavorById[id]?.family || id;
 const base = (chapter, shelf = ids, cap = 12, limit = id => id === 'rose' ? 1 : Infinity) =>
   mixBase(REGULATION[chapter], shelf, cap, 12, limit, family);
 assert.equal(base(1, ['mint']), null);
 assert.equal(base(1, ids, 10), null);
 assert.equal(base(1, ids, 12, () => 11), null);
 assert.equal(base(5, ['double_apple','mint']), null);
 const { exchange } = base(1, ids, 20);
 const original = {lemon:12};
 assert.equal(exchange(original, 'honey', -1), null);
 assert.equal(exchange(original, 'vanilla', 1), null);
 const rose = exchange(original, 'rose', 1);
 assert.deepEqual(rose, {lemon:11,rose:1});
 assert.deepEqual(original, {lemon:12});
 assert.equal(exchange(rose, 'rose', 1), null);
 let mix = exchange(rose, 'rose', -1);
 for (let i = 0; i < 10; i++) mix = exchange(mix, 'mint', 1);
 assert.deepEqual(mix, {lemon:2,rose:0,mint:10});
 assert.equal(exchange(mix, 'honey', 1), null);
 const citrus = base(1, ['lemon','ice_lemon','mint']);
 const both = citrus.exchange({lemon:2,mint:10}, 'ice_lemon', 1);
 assert.deepEqual(both, {lemon:1,ice_lemon:1,mint:10});
 assert.equal(citrus.exchange(both, 'mint', 1), null);
 assert.equal(citrus.exchange(both, 'ice_lemon', -1).lemon, 2);
 const berry = base(2, ['afsahr_strawberry','mint']);
 const minimum = berry.exchange({afsahr_strawberry:5,mint:7}, 'mint', 1);
 assert.deepEqual(minimum, {afsahr_strawberry:4,mint:8});
 assert.equal(berry.exchange(minimum, 'mint', 1), null);
 assert.equal(berry.exchange(minimum, 'strawberry', 1), null);
 const stocked = base(2, ['afsahr_strawberry','strawberry','mint']);
 const berries = stocked.exchange(minimum, 'strawberry', 1);
 assert.deepEqual(berries, {afsahr_strawberry:3,strawberry:1,mint:8});
 assert.equal(stocked.exchange(berries, 'mint', 1), null);
 assert.equal(stocked.exchange(berries, 'strawberry', -1).afsahr_strawberry, 4);
}
// #1924: Chapter 5 promises one leaf and exactly 12g, regardless of bowl capacity.
const equipment = JSON.parse(fs.readFileSync(new URL('../../data/equipment.json',import.meta.url))).equipment;
DB.equipById = Object.fromEntries(equipment.map(e=>[e.id,e]));
// #6276: 家で上げた★を次の大会の得点に使い、勝利・再読込を挟んでも2台目まで効果が残る。
{
 const { CONSUMABLES, useConsumable } = await import('../js/core/consumables.js');
 const { bonusOf } = await import('../js/craft/score.js');
 const mix = {lemon:12}, rig = {id:'home_rig_set'};
 for (const [id, xp] of [['chai', 6.6], ['super_chai', 7.2]]) {
  let p = core.newGame();
  p.flavorStock = {lemon:36};
  p.ramuneStock = {[id]:1};
  assert(useConsumable(CONSUMABLES.find(item => item.id === id)));
  assert.deepEqual(p.ramuneStock,{});
  assert.equal(applyHomeShisha(mix, rig, p).masteryGains[0].delta,xp);
  core.save(); p = core.load();
  assert.equal(p.consumableEffects.chai.remaining,1);
  const battle = {mode:'tournament',mix,careHistory:[{score:80},{score:80}]};
  assert.equal(bonusOf(battle).bonus - bonusOf({...battle,masteryAtStart:{}}).bonus,2);
  gainBattleMastery(p,mix,DB.flavorById);
  assert.equal(p.consumableEffects.chai.remaining,1);
  p.day++;
  assert.equal(applyHomeShisha(mix, rig, p).masteryGains[0].delta,xp);
  core.save(); p = core.load();
  assert.equal(p.consumableEffects.chai,undefined);
  p.day++;
  assert.equal(applyHomeShisha(mix, rig, p).masteryGains[0].delta,6);
 }
}
s=core.newGame();s.chapter=5;
for (const bowl of equipment.filter(e=>e.type==='bowl')) {
 for (const grams of [0,11,11.9,12,12.1,13,15,20]) {
  const cup={mode:'tournament',equip:{bowl:bowl.id},mix:{double_apple:grams}};
  assert.equal(evaluateMix(cup).regOk,grams===12,`${bowl.id}: ${grams}g`);
 }
}
// 同系統でも2銘柄なら単品とは扱わない。実在しない葉での失格と区別して検証。
DB.flavorById.apple_spice = { ...DB.flavorById.double_apple, id: 'apple_spice' };
for (const mix of [{double_apple:11,mint:1},{double_apple:12,mint:1},{mint:12},{double_apple:6,apple_spice:6}]) {
 assert.equal(evaluateMix({mode:'tournament',equip:{bowl:'suyaki_hagal'},mix}).regOk,false,'12g must be a single leaf');
}
delete DB.flavorById.apple_spice;
assert.equal(evaluateMix({mode:'tournament',mix:{double_apple:12,mint:0}}).regOk,true);
for (const [chapter,required,min] of [[1,'lemon',2],[2,'afsahr_strawberry',4],[3,'chocolate',4]]) {
 s.chapter=chapter;
 for(const grams of [min-1,min,12,13,20]) {
  assert.equal(evaluateMix({mode:'tournament',mix:{[required]:grams}}).regOk,grams>=min,`Chapter ${chapter} minimum unchanged`);
 }
}
s.chapter=5;
assert.equal(evaluateMix({mode:'practice',mix:{double_apple:20}}).regOk,true,'Free practice is not the fixed match');
console.log('PASS #1924: every bowl, exact 12g boundary, single leaf, zero entries, chapters 1–3 minimums and free practice');

// 新規大会とそのリハーサルは、器の通常容量を問わず同じ規定量。途中保存の旧規則は上で確認する。
{
 const { applyTournamentFormat } = await import('../js/craft/tournament-format.js');
 const { resizeMix } = await import('../js/craft/mix-base.js');
 for (const [chapter, grams, leaf, min] of [[1,10,'lemon',2],[2,15,'afsahr_strawberry',4],[3,20,'chocolate',4],[4,20,'black_tea',0]]) {
  s=core.newGame(); s.chapter=chapter; s.flavorStock={};
  for (const mode of ['tournament','rehearsal']) {
   for (const {id:bowl} of equipment.filter(e=>e.type==='bowl')) {
    const cs=applyTournamentFormat({mode,chapter,equip:{bowl}});
    const valid=mix=>evaluateMix({...cs,mix}).regOk;
    assert(mixFlavorIds(cs).includes(leaf), '支給だけでも確定できる');
    assert.equal(valid({[leaf]:grams}),true);
    for (const delta of [-1,1]) assert.equal(valid({[leaf]:grams+delta}),false);
    assert.equal(valid({[leaf]:grams-0.5,mint:0.5}),false);
    assert.equal(valid({[leaf]:min,mint:grams-min}),true);
    if (min) assert.equal(valid({[leaf]:min-1,mint:grams-min+1}),false);
   }
  }
 }
 const previous={lemon:7,mint:3};
 assert.deepEqual(resizeMix(previous,10),{lemon:7,mint:3});
 assert.deepEqual(resizeMix(previous,15),{lemon:11,mint:4});
 assert.deepEqual(resizeMix(previous,20),{lemon:14,mint:6});
 assert.deepEqual(previous,{lemon:7,mint:3});
 assert.deepEqual(resizeMix({lemon:9,mint:3},10),{lemon:8,mint:2});
 assert.equal(resizeMix(undefined,10),null);
 assert.equal(resizeMix(Object.fromEntries(Array.from({length:11},(_,i)=>[i,1])),10),null);
}
console.log('PASS tournament exact grams, integer weights, free supply, recipe resizing');

// レベルで覚える配合の技。熟練度の素の補正はLv.8/9で＋6%、Lv.59/60で＋24%。
{
 const { gainExp, totalExpFor } = await import('../js/core/growth.js');
 const player = (level, xp) => {
  const p = core.newGame();
  gainExp(totalExpFor(level), {silent:true});
  assert.equal(p.growth.level,level);
  p.flavorMastery = xp;
  return p;
 };
 const gain = (p,mix,options) => gainFlavorExperience(p,mix,6,DB.flavorById,options);
 for (const [level,delta] of [[8,3.18],[9,4.77]]) {
  const p = player(level,{mint:18});
  const gains = gain(p,{mint:3,cool_mint:3,lemon:6});
  assert.deepEqual(gains.map(g=>g.delta),[3.18,delta],'★3の同系統をまとめ、★1だけにブレンドノート');
 }
 for (const mix of [{mint:6,lemon:6},{lemon:6,mint:6}]) {
  const p = player(9,{mint:17});
  gain(p,mix);
  assert.deepEqual(p.flavorMastery,{mint:20.18,lemon:3.18},'今回★3になった味はまだ教えない');
 }
 const blend = {mint:5,cool_mint:4,lemon:2,orange:1};
 const before = player(59,{mint:60,lemon:6});
 gain(before,blend);
 assert.deepEqual(before.flavorMastery,{mint:60,lemon:7.24,orange:.93},'香りの継承を覚えるまでは★5の取り分を移さない');
 for (const mix of [blend,Object.fromEntries(Object.entries(blend).reverse())]) {
  const p = player(60,{mint:60,lemon:6,orange:5.5});
  const gains = gainBattleMastery(p,mix,DB.flavorById);
  assert.deepEqual(p.flavorMastery,{mint:60,lemon:7.19,orange:6.393},'★5の取り分が大きくても元の取り分まで。★1だけさらに1.5倍');
  assert.deepEqual(gains.find(g=>g.id==='orange'),{id:'orange',before:1,level:2,delta:.893});
 }
 const tiny = player(60,{mint:60});
 assert.equal(gain(tiny,{mint:11,lemon:1})[1].delta,2.232,'1gの葉には1g分まで上乗せ');
 const half = player(60,{mint:60});
 assert.equal(gain(half,{mint:6,lemon:6})[1].delta,10.044,'同量なら★5の取り分の半分を引き継ぐ');
 const capped = player(60,{mint:60,lemon:59.9,orange:6});
 assert.deepEqual(gain(capped,blend).map(g=>g.delta),[0,.1,1.488],'今回★5に届いた分の端数は回さない');
 assert.deepEqual(gain(capped,{cool_mint:4,lemon:8}).map(g=>g.delta),[0,0]);
 const plain = player(60,{mint:60});
 assert.equal(gain(plain,{mint:6,lemon:6},{growth:false})[1].delta,3);
 const lesson = {dialogue_id:'mix_story',metadata:{flavor_lesson:{mint:1,orange:1}}};
 assert.equal(learnFlavorStory(plain,lesson,DB.flavorById)[1].delta,8.928,'会話は従来の熟練度倍率だけ');
 assert.deepEqual(learnFlavorStory(plain,lesson,DB.flavorById),[]);
 const { growthRules } = await import('../js/core/growth-mode.js');
 growthRules.mode = 'board';
 assert.equal(gain(plain,{mint:6,grape:6})[1].delta,3.6,'旧盤の配合は従来の1.2倍だけ');
 growthRules.mode = 'level';
}
console.log('PASS ブレンドノート・香りの継承の習得前後、同系統、配合順、上限と会話');
