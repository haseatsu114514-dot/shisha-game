import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
// Registered by the existing quick suite, without adding or bypassing any CI checks.
await import('./affinity_visit_pacing.mjs');

const read = path => fs.readFile(new URL('../'+path,import.meta.url),'utf8');
const story = JSON.parse(await fs.readFile(new URL('../../data/dialogue/samechan.json',import.meta.url),'utf8'));
const characters = JSON.parse(await fs.readFile(new URL('../../data/characters.json',import.meta.url),'utf8'));
const samechanProfile = characters.find(c => c.id === 'samechan');
assert(samechanProfile);
const lime = JSON.parse(await fs.readFile(new URL('../../data/lime_messages.json',import.meta.url),'utf8'));
const manifest = JSON.parse(await read('data/manifest.json'));
const state = {chapter:1,day:8,phase:'daily',slot:0,flags:{},contacts:[],met:{},story:{},limeRead:[]};
const played=[], rewards=[];
const context=vm.createContext({AbortController,setTimeout,clearTimeout,Promise,Set,
  fetch:async path=>({ok:true,json:async()=>{
    if(path==='data/manifest.json')return manifest;
    if(path.endsWith('/dialogue/samechan.json'))return story;
    if(path.endsWith('/characters.json'))return characters;
    if(path.endsWith('/relationship_memories.json'))return {memories:[]};
    if(path.endsWith('/flavors.json'))return {flavors:[]};
    if(path.endsWith('/equipment.json'))return {equipment:[]};
    if(path.endsWith('/baito_events.json'))return {events:[]};
    if(path.endsWith('/lime_messages.json'))return lime;
    return {dialogues:[]};
  }})});
const dataModule=new vm.SourceTextModule(await read('js/core/data.js'),{context});
await dataModule.link(async spec => {
  if (spec === './portrait-resolver.js') {
    const module = new vm.SourceTextModule(await read('js/core/portrait-resolver.js'), { context });
    await module.link(() => { throw Error('unexpected portrait-resolver import'); });
    return module;
  }
  if (spec === './portrait-style.js') {
    const module = new vm.SourceTextModule(await read('js/core/portrait-style.js'), { context });
    await module.link(() => { throw Error('unexpected portrait-style import'); });
    return module;
  }
  if (spec === './dot-art.js') { // #4447 デバッグのドット絵（実物を読む。立ち絵の解決だけに依存）
    const module = new vm.SourceTextModule(await read('js/core/dot-art.js'), { context });
    await module.link(async inner => {
      assert.equal(inner, './portrait-resolver.js', 'unexpected dot-art import');
      const resolver = new vm.SourceTextModule(await read('js/core/portrait-resolver.js'), { context });
      await resolver.link(() => { throw Error('unexpected portrait-resolver import'); });
      return resolver;
    });
    return module;
  }
  throw new Error('Unexpected data import: ' + spec);
});
await dataModule.evaluate();
const data=dataModule.namespace;await data.loadAll();
assert.equal(data.DB.samechan.spot.label,'SHISHARK');assert.equal(data.DB.characters.samechan.id,'samechan');
const firstShop = story.dialogues.find(d=>d.dialogue_id==='samechan_shop_first');
assert.deepEqual(Object.keys(firstShop.branches).sort(),['familiar','met_at_tasting','new_guest','not_familiar'],'店先で会った／試煙会で会った／初めての客（#5293）');
for (const [name, lines] of Object.entries(firstShop.branches)) {
  if (lines.every(line=>line.type==='condition')) continue; // 分かれ道だけの枝
  const texts = lines.map(line=>line.text || '');
  const order = texts.findIndex(text=>text.includes('すっとする香りをお願いします'));
  const serving = texts.findIndex(text=>text.includes('一台を運んできた'));
  assert(order>=0 && serving>order,`${name}: 初回来店で注文の後に一台を飲む`);
  const farewell = texts.findIndex(text=>text.includes('一服を終えて'));
  if (farewell>=0) assert(farewell>serving,`${name}: 一服を終えた描写は提供後`);
}
assert.deepEqual(JSON.parse(JSON.stringify(data.DB.lime)),lime.messages);assert(data.DB.dialogues.samechan_first_encounter);
assert.equal(data.displayName('samechan',state),'？？？');
for(const face of ['normal','smile','surprise','serious'])assert.equal(data.portraitInfo('samechan',face,'classic').src,`img/sprites/characters/samechan/chr_samechan_${face}.webp`);
assert.equal(data.portraitInfo('samechan','normal').src,'img/sprites/character_variants/new/handdrawn/samechan/chr_samechan_normal.webp');
assert.equal(data.sceneBg('bg_shishark_preparing_night','night').tint,null);
assert.equal(data.sceneBg('bg_shishark_preparing_night','night').url,'img/backgrounds/bg_shishark_preparing_night.webp');
assert.equal(data.sceneBg('bg_shishark','night').tint,'night');

let saves=0, heart=0;
const deps={
 '../core/data.js':data,
 '../core/state.js':{state,save:()=>saves++,markMet:id=>state.met[id]=true,timeOfDay:()=> 'night'},
 '../core/ui.js':{withScenePreparation: task => task, imageReady:async()=>false,toast:()=>{},setBg:async()=>{}},
 '../core/travel-budget.js':{spendableMoney:s=>s.money||0},
 '../core/scene-motions.js':{sharkSwim:async swap=>{await swap();}},
 '../core/transitions.js':{refreshPlaceCue:()=>{}},
 '../core/stats.js':{gainAffinity:(...args)=>rewards.push(args),visitAffinity:kind=>({story:16,talk:8})[kind],affinityLevel:()=>heart,releaseAffinity:()=>0,ensureAffinityLevel:()=>{},earnStat:()=>{},earnSceneCompletion:()=>{},addMoney:()=>{},addStamina:()=>{},STAMINA_LOW:25},
 '../vn/engine.js':{play:async id=>{played.push(id);return {id,visited:[]};},isPlaying:()=>false},
 './bonds.js':{finaleAtVisit:()=>false,playFinale:async()=>false,BOND_FINALES:{samechan:{dialogue:"samechan_bond_finale"}}},
 './trpg.js':{maybeRecruitTrpgMember:async()=>false},
};
const samechanModule=new vm.SourceTextModule(await read('js/daily/samechan.js'),{context});
const modulePorts = new Map();
await samechanModule.link(async spec=>{
 if(modulePorts.has(spec))return modulePorts.get(spec);
 let mod;
 if(spec==='./tool-skins.js')mod=new vm.SourceTextModule(await read('js/core/tool-skins.js'),{context});
 else if(spec==='../daily/taste-distant.js'||spec==='../chapters/ch3-scenes.js')mod=new vm.SourceTextModule(await read(spec.replace('../','js/')),{context});
 else if(spec==='../core/cinema-discovery.js'||spec==='./cinema.js'||spec==='../core/affinity-stages.js'||spec==='../core/bond-after.js')mod=new vm.SourceTextModule(await read(spec==='./cinema.js'?'js/daily/cinema.js':spec.replace('../','js/')),{context});
 // ♥5後の会話（#3693）は実 bond-after.js。台本の読み込みだけ、手元の bond_after.json を返す
 else if(spec==='./chapter-data.js')mod=new vm.SyntheticModule(['readDialogues'],function(){this.setExport('readDialogues',async()=>Object.fromEntries(JSON.parse(await fs.readFile(new URL('../../data/dialogue/bond_after.json',import.meta.url),'utf8')).dialogues.map(d=>[d.dialogue_id,d])));},{context});
 else {const d=deps[spec];assert(d,spec);mod=new vm.SyntheticModule(Object.keys(d),function(){for(const[k,v]of Object.entries(d))this.setExport(k,v);},{context});}
 modulePorts.set(spec,mod);return mod;
});await samechanModule.evaluate();
const k=samechanModule.namespace;
// #5293: 第1章には出ない。第2章の地元に開店準備中の店先として出て、夜に訪ねると初対面を読む。試煙会を読んだ翌日から店になる。
assert.equal(k.samechanSpot(),null,'第1章には店先も出ない');assert.equal(k.samechanEncounterDue(),false,'第1章では出会わない');
assert.equal(k.samechanVisitDialogue(),null);
state.chapter=2;
const prep=k.samechanSpot();
assert.equal(prep.preparing,true);assert.equal(prep.preview,'bg_shishark_preparing_night');assert.equal(prep.cost,0);assert.equal(prep.stamina,0);
assert.equal(prep.unavailableTag,'昼は工事中','店先の絵は夜だけなので、昼は入れない');
assert.equal(k.samechanVisitDialogue(),'samechan_first_encounter','開店前は店先の初対面だけ（地図の印）');
assert.equal(await k.visitSamechan(prep),false);assert.deepEqual(played,[]);
state.slot=1;
const night=k.samechanSpot();assert.equal(night.unavailable,undefined);assert.equal(k.samechanEncounterDue(),true);
state.phase='tournament';assert.equal(k.samechanEncounterDue(),false);state.phase='daily';
state.flags._samechan_nickname_known=true;assert.equal(k.samechanEncounterDue(),false,'試煙会で先に知り合った保存には出さない');delete state.flags._samechan_nickname_known;
for(const scene of ['ch2_samechan_tasting_seats','remake_ch2_ageha_tasting']){
  state.flags[`_ch2_read_${scene}`]=true;
  assert.equal(k.samechanEncounterDue(),false,'do not play construction scene after opening');assert.equal(k.samechanSpot().preparing,undefined,scene);
  delete state.flags[`_ch2_read_${scene}`];
}
assert.equal(await k.visitSamechan(night),true);assert.deepEqual(played,['samechan_first_encounter']);
// 場所によらず、本人が登場した時にテーマを鳴らす。
for(const scene of story.dialogues){assert.equal(scene.metadata?.bgm,'sweets_or_sweets',scene.dialogue_id);assert.equal(scene.metadata?.bgm_on_speaker,'samechan');}
assert(manifest.bgm.includes('sweets_or_sweets.mp3'));assert.equal(saves,0,'地図の行動として読んだ初対面は、行動の精算と一緒に保存する');
assert(state.contacts.includes('samechan'));assert(state.met.samechan);assert.equal(data.displayName('samechan',state),'サメちゃん');
const waiting=k.samechanSpot();assert.equal(waiting.unavailableTag,'開店準備中');assert.equal(waiting.unavailable,'開店は試煙会の次の日');
assert.equal(k.samechanVisitDialogue(),null,'会った後は開店を待つ');
assert.equal(await k.visitSamechan(waiting),false);assert.equal(played.length,1);assert.equal(rewards.length,1);
assert.equal(await k.visitSamechan(null),false);
state.limeRead.push(k.SAMECHAN_NICKNAME_TOPIC);k.syncSamechanKnowledge();assert.equal(data.displayName('samechan',state),'サメちゃん');assert(state.met.samechan);
assert.equal(state.flags._shishark_opened,undefined,'試煙会までは開店しない');
state.flags._ch2_read_ch2_samechan_tasting_seats=true;state.slot=2;
k.syncSamechanKnowledge();const open=k.samechanSpot();assert.equal(open.unavailable,undefined);assert.equal(open.preview,'bg_shishark');assert.equal(state.flags._shishark_opened,true);
const contacts=state.contacts;state.contacts=[];delete state.flags._lime_contact_samechan;assert(k.samechanSpot(),'章2では未交換でも店が開く');state.contacts=contacts;
await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_first');assert.equal(state.story.samechan,1);
// 来店の好感度はほかの店と同じ（BLC01）: 初来店・段階の会話は16、いつもの来店・感想・不調は8。
assert.deepEqual([...rewards.at(-1)],['samechan',16],'初来店は段階の会話と同じ');
state.day++;
await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_repeat_0');assert.deepEqual([...rewards.at(-1)],['samechan',8],'いつもの来店は小会話と同じ');
// 路地裏シネマを観た後の来店で、感想を一度だけ聞く（#1718）。
state.day++;state.spotVisits={...(state.spotVisits||{}),rojiura_cinema:1};assert.equal(k.samechanVisitDialogue(),'samechan_shop_cinema_impression');
await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_cinema_impression');assert.equal(state.flags._samechan_cinema_impression_done,true);
assert.notEqual(k.samechanVisitDialogue(),'samechan_shop_cinema_impression','感想は一度だけ');
// 体力が少ない日の来店で一度だけ、本人の声で叱る（#1718）。
const staminaBefore=state.stamina;state.day++;state.stamina=10;assert.equal(k.samechanVisitDialogue(),'samechan_shop_unwell');
await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_unwell');assert.equal(state.flags._samechan_unwell_done,true);
state.stamina=10;assert.notEqual(k.samechanVisitDialogue(),'samechan_shop_unwell','不調の場面は一度だけ');state.stamina=staminaBefore;
// ♥4・♥5の来店会話（#2025）。♥3の問いかけの後に一本ずつ、ハートが届いた来店で一度だけ読む。
state.flags._samechan_cinema_introduced=true;state.flags._samechan_quiet_seat_done=true;state.flags._samechan_closing_check_done=true;heart=5;
assert.equal(k.samechanVisitDialogue(),'samechan_shop_bond_question','♥4・♥5は問いかけより先に出ない');
state.flags._samechan_bond_question_done=true;heart=3;assert.notEqual(k.samechanVisitDialogue(),'samechan_shop_heart4');
heart=4;assert.equal(k.samechanVisitDialogue(),'samechan_shop_heart4');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_heart4');assert.equal(state.flags._samechan_heart4_done,true);
assert.deepEqual([...rewards.at(-1)],['samechan',16],'♥4の来店会話は段階の会話');
assert.notEqual(k.samechanVisitDialogue(),'samechan_shop_heart5','♥5に届くまで待つ');assert.notEqual(k.samechanVisitDialogue(),'samechan_shop_heart4','♥4は一度だけ');
heart=5;assert.equal(k.samechanVisitDialogue(),'samechan_shop_heart5');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_heart5');assert.equal(state.flags._samechan_heart5_done,true);
assert(!/samechan_shop_heart/.test(k.samechanVisitDialogue()),'♥5は一度だけ');
// 締めくくり済み・恋人の旧セーブには後から出さない。
delete state.flags._samechan_heart4_done;delete state.flags._samechan_heart5_done;state.finales={samechan:{chapter:2,day:3,route:'friend'}};
assert(!/samechan_shop_heart/.test(k.samechanVisitDialogue()),'締めくくり後は出さない');delete state.finales;
state.lovers=['samechan'];assert(!/samechan_shop_heart/.test(k.samechanVisitDialogue()),'恋人には出さない');delete state.lovers;
state.flags._samechan_heart4_done=true;state.flags._samechan_heart5_done=true;heart=0;
// 片付けの夜のあと、優先イベントが無い来店で一度ずつ（#3081）。
assert.equal(k.samechanVisitDialogue(),'samechan_shop_own_seat');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_own_seat');
assert.equal(state.flags._samechan_own_seat_done,true);
assert.equal(k.samechanVisitDialogue(),'samechan_shop_look_away');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_look_away');
assert.equal(state.flags._samechan_look_away_done,true);assert.deepEqual([...rewards.at(-1)],['samechan',16],'一度きりの来店の話も段階の会話と同じ');
// 新しいソファの沈み具合（SPC08）: 静かな席の後、いつもの来店の代わりに一度だけ。好感度はいつもの来店と同じ。
assert.equal(k.samechanVisitDialogue(),'samechan_shop_sofa_test');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_sofa_test');
assert.equal(state.flags._samechan_sofa_test_done,true);assert.deepEqual([...rewards.at(-1)],['samechan',8],'ソファの話はいつもの来店と同じ');
assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'ソファの話は一度だけ');
// みんとの開店祝い（REL03）: みんとと面識がある時だけ、いつもの来店の代わりに一度。既読の旗は、ぺぱーみんとでの続きが読む。
state.met.minto=true;assert.equal(k.samechanVisitDialogue(),'samechan_shop_minto_gift');
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'samechan_shop_minto_gift');
assert.equal(state.flags._spot_seen_samechan_shop_minto_gift,true);assert.deepEqual([...rewards.at(-1)],['samechan',8],'開店祝いの話はいつもの来店と同じ');
assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'開店祝いの話は一度だけ');
// #3097 PR-I: 第2章の普段の会話。第2章の台本（ch2_home.json）が読み込まれた時だけ、いつもの来店の代わりに一度。好感度はいつもの来店と同じ
{
  const ch2Talk=JSON.parse(await fs.readFile(new URL('../../data/dialogue/ch2_home.json',import.meta.url),'utf8')).dialogues.find(d=>d.dialogue_id===k.SAMECHAN_CH2_TALK);
  assert(ch2Talk,'the chapter 2 talk exists in ch2_home.json');
  assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'台本が読み込まれていなければ出さない');
  data.DB.dialogues[k.SAMECHAN_CH2_TALK]=ch2Talk;
  state.chapter=3;assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'第2章だけ');state.chapter=2;
  assert.equal(k.samechanVisitDialogue(),k.SAMECHAN_CH2_TALK);
  state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),k.SAMECHAN_CH2_TALK);
  assert.equal(state.flags[`_talk_seen_${k.SAMECHAN_CH2_TALK}`],true);assert.deepEqual([...rewards.at(-1)],['samechan',8],'いつもの来店と同じ');
  assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'一度だけ');
  assert.equal(k.samechanVisitAffinityKind(k.SAMECHAN_CH2_TALK),'talk');
  for(const row of ch2Talk.lines){
    if(row.voice==='korochan')assert(!/じゃ|のう|おる/.test(row.text),'コロちゃんに本人の語尾が混ざらない');
    if(row.speaker==='samechan')assert(manifest.portraits.samechan.faces.includes(row.face));
    assert(!row.type,'命令（好感度・旗）は来店の処理が持つ');
  }
  assert(!/なぎさ|泳ぎ|恋人|告白|大会|手伝/.test(ch2Talk.lines.map(row=>row.text).join('\n')),'本名・泳ぎ・恋愛・大会・店の手伝いに触れない');
  const after=lime.messages.find(m=>m.id==='lime_ch2_samechan_resting_shark');
  assert.equal(after.trigger_flag,`_talk_seen_${k.SAMECHAN_CH2_TALK}`);assert.equal(after.chapter,2);
  // #3097 PR-C: 第2章の普段の会話を2本足した（コバンザメ席・予備のグラス）。ネムリブカの回の後、並びの順に一来店に一本ずつ
  assert.deepEqual([...k.SAMECHAN_CH2_TALKS],[k.SAMECHAN_CH2_TALK,'ch2_samechan_remora_seat','ch2_samechan_spare_teeth','ch2_samechan_poster','ch2_samechan_menu_letters']); // poster は #3097 第2弾、menu_letters は第3弾
  const ch2Home=JSON.parse(await fs.readFile(new URL('../../data/dialogue/ch2_home.json',import.meta.url),'utf8')).dialogues;
  for(const id of k.SAMECHAN_CH2_TALKS.slice(1)){
    const talk=ch2Home.find(d=>d.dialogue_id===id);assert(talk,`${id} exists in ch2_home.json`);
    data.DB.dialogues[id]=talk;
    for(const row of talk.lines){
      if(row.voice==='korochan')assert(!/じゃ|のう|おる/.test(row.text),'コロちゃんに本人の語尾が混ざらない');
      if(row.speaker==='samechan')assert(manifest.portraits.samechan.faces.includes(row.face));
      assert(!row.type,'命令（好感度・旗）は来店の処理が持つ');
    }
    assert(!/なぎさ|泳ぎ|恋人|告白|大会|手伝/.test(talk.lines.map(row=>row.text).join('\n')),`${id}: 本名・泳ぎ・恋愛・大会・店の手伝いに触れない`);
  }
  state.chapter=3;assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'第2章だけ');state.chapter=2;
  for(const id of k.SAMECHAN_CH2_TALKS.slice(1)){
    assert.equal(k.samechanVisitDialogue(),id);
    state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),id);
    assert.equal(state.flags[`_talk_seen_${id}`],true);assert.deepEqual([...rewards.at(-1)],['samechan',8],'いつもの来店と同じ');
    assert.equal(k.samechanVisitAffinityKind(id),'talk');
  }
  assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'三本とも一度だけ');
  for(const id of k.SAMECHAN_CH2_TALKS)delete data.DB.dialogues[id];
}
// #3693: 締めくくりを友人として迎えた後は、いつもの小会話の代わりに♥5後の場面を一度ずつ。素焼きが無ければ一本目を飛ばす。好感度はいつもの来店と同じ
state.finales={samechan:{chapter:2,day:3,route:'friend'}};state.owned=[];
state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'bond_after_samechan_2');
assert.deepEqual([...state.flags._bond_after.samechan],['bond_after_samechan_2']);assert.deepEqual([...rewards.at(-1)],['samechan',8]);
assert.match(k.samechanVisitDialogue(),/^samechan_shop_repeat_/,'新着の判定はいつもの小会話のまま');
state.owned=['suyaki_samechan'];state.day++;await k.visitSamechan(open);assert.equal(played.at(-1),'bond_after_samechan_1','素焼きを持てば一本目');
state.lovers=['samechan'];state.day++;await k.visitSamechan(open);assert.match(played.at(-1),/^samechan_shop_repeat_/,'恋人には出さない');
delete state.lovers;delete state.finales;delete state.flags._bond_after;state.owned=[];
for(const id of ['samechan_shop_first','samechan_shop_quiet_seat','samechan_shop_closing_check','samechan_shop_heart4','samechan_shop_heart5','samechan_shop_own_seat','samechan_shop_look_away','samechan_bond_finale'])assert.equal(k.samechanVisitAffinityKind(id),'story',id);
for(const id of ['samechan_shop_bond_question','samechan_shop_repeat_0','samechan_shop_repeat_1','samechan_shop_cinema_impression','samechan_shop_unwell','samechan_shop_minto_gift','samechan_shop_sofa_test','ch3_prep_samechan','ch4_prep_samechan'])assert.equal(k.samechanVisitAffinityKind(id),'talk',id);
for(const id of ['samechan_shop_heart4','samechan_shop_heart5']){const scene=story.dialogues.find(d=>d.dialogue_id===id);
 assert(scene.lines.some(l=>l.condition_type==='romance_open'&&l.char_id==='samechan'),`${id}: ♥3の答えで恋愛/友人の分岐`);
 assert(scene.branches.romance&&scene.branches.friend,id);
 const rows=[...scene.lines,...Object.values(scene.branches).flat()];
 assert(!rows.some(r=>r.type==='choice'&&r.romance_char),`${id}: 隠し恋愛値を増やす新しい問いは置かない`);
 assert(!JSON.stringify(scene).includes(samechanProfile.full_name)&&!JSON.stringify(scene).includes('なぎさ'),`${id}: 本名は恋人絆Lv4まで伏せる`);}
state.flags._samechan_name_known=true;assert.equal(data.displayName('samechan',state),'暑海なぎさ');
// 表示名は台詞の正本を参照し、名乗る前に本名を漏らさない。
const encounter=story.dialogues.find(d=>d.dialogue_id==='samechan_first_encounter');
const aliasAt=encounter.lines.findIndex(l=>l.text==='強いていうなら サメちゃんと呼ばれておる');
assert(aliasAt>=0);assert.equal(encounter.lines[aliasAt+1].flag,'_samechan_nickname_known');
assert(!JSON.stringify(encounter).includes(samechanProfile.full_name));
assert(!encounter.lines.some(l=>l.flag==='_samechan_name_known'));
const privateName=story.dialogues.find(d=>d.dialogue_id==='samechan_future_private_name');
assert.equal(privateName.metadata.future_only,false,'本名は恋人絆Lv4の正式原稿へ接続済み');
assert.equal(privateName.metadata.private_scene,true);
for(const scene of story.dialogues){
 const rows=[...scene.lines,...Object.values(scene.branches||{}).flat()];
 for(const row of rows)if(row.voice==='korochan')assert(!/じゃ|のう|おる/.test(row.text),`${scene.dialogue_id}: コロちゃんに本人の語尾が混ざった`);
 for(const row of rows){if(row.speaker==='samechan')assert(manifest.portraits.samechan.faces.includes(row.face));
  if(row.type==='choice')for(const choice of row.choices)assert(scene.branches[choice.next]);}
}
assert(story.dialogues[0].lines.some(l=>l.text==='お主 サメは好きか？'));
// #5293: 出会いは第2章。第1章のLIME（大会の応援・準備中のお礼）は残さない
assert(data.DB.lime.find(m=>m.id==='lime_samechan_preparing_thanks').chapter===2);
assert.equal(data.DB.lime.find(m=>m.id==='lime_samechan_preparing_thanks').exclude_flag,'_shishark_opened','開店の後に準備中のお礼を届けない');
assert(data.DB.lime.find(m=>m.id==='lime_naru_samechan_nickname').chapter===2);
assert(data.DB.lime.find(m=>m.id==='lime_samechan_opening').chapter===2);
assert(!data.DB.lime.some(m=>m.chapter===1&&(m.sender==='samechan'||JSON.stringify(m).includes('サメちゃん'))),'第1章のLIMEにサメちゃんを出さない');
assert(!/大会もおつかれさま/.test(JSON.stringify(data.DB.lime.find(m=>m.id==='lime_samechan_opening'))),'開店は県大会より前（試煙会の次の日）');
assert(!encounter.lines.some(l=>/帰り道|大会が終わ/.test(l.text||'')),'店先の初対面は第2章の夜の訪問（帰り道・大会後の開店ではない）');
assert(encounter.lines.some(l=>/試煙会の次の日/.test(l.text||'')),'開店の日（試煙会の次の日）を本人から聞く');
// 試煙会（ch2_main）: 店先で会っていれば顔見知り、会っていなければ名乗りとLIME交換（#5293）
{
  const tasting=JSON.parse(await fs.readFile(new URL('../../data/dialogue/ch2_main.json',import.meta.url),'utf8')).dialogues.find(d=>d.dialogue_id==='ch2_samechan_tasting_seats');
  const [head]=tasting.lines;
  assert.deepEqual([head.type,head.flag,head.next_true,head.next_false],['condition','_samechan_nickname_known','met_intro','new_intro']);
  const intro=tasting.branches.new_intro;
  assert(!intro.slice(0,intro.findIndex(l=>l.flag==='_samechan_nickname_known')).some(l=>!l.speaker&&/サメちゃん/.test(l.text||'')),'名乗る前の地の文で通称を使わない');
  const aliasRow=intro.findIndex(l=>l.text==='強いていうなら サメちゃんと呼ばれておる');
  assert(aliasRow>=0);assert.equal(intro[aliasRow+1].flag,'_samechan_nickname_known');
  const tail=tasting.lines.at(-1);
  assert.deepEqual([tail.type,tail.condition_type,tail.char_id,tail.next_true,tail.next_false],['condition','contact','samechan',undefined,'new_outro'],'連絡先が無い時だけLIMEを交わす');
  const outro=tasting.branches.new_outro;
  assert(outro.some(l=>l.flag==='_lime_contact_samechan')&&outro.some(l=>l.flag==='_met_samechan'));
  assert(!tasting.branches.met_intro.some(l=>/お名前|呼ばれておる/.test(l.text||'')),'顔見知りには名乗り直さない');
  assert(tasting.lines.some(l=>/明日開くSHISHARK/.test(l.text||'')),'開店は試煙会の次の日');
}
assert.equal(samechanProfile.romance_available,true);
console.log('[SHISHARK] live data load / 4 portraits / construction tint / chapter-2 shopfront encounter / tasting-night branches / opening after the tasting / name knowledge / visit branches / heart4-5 visits: PASS');

