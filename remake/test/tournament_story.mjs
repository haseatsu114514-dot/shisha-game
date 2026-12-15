import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DB } from '../js/core/data.js';
import { temperatureBands } from '../js/craft/temperature-model.js';
import { tournamentStoryDialogue } from '../js/craft/tournament-story-data.js';
import { feedbackLine, evaluationOf } from '../js/craft/feedback.js';
const dialogues = JSON.parse(fs.readFileSync(new URL('../../data/dialogue/tournament_craft.json',import.meta.url))).dialogues;
Object.assign(DB.dialogues,Object.fromEntries(dialogues.map(d=>[d.dialogue_id,d])));
DB.flavorById = { mint:{short_name:'ミント',heat_tolerance:1}, strawberry:{short_name:'ストロベリー',heat_tolerance:1.2} };
const cs={chapter:1,mix:{mint:8,strawberry:4},pack:'normal',tournamentStory:{servedAroma:85,seen:[]}};
const text=(event,c=cs,r=()=>0)=>tournamentStoryDialogue(c,event,r).lines.map(l=>l.text).join('\n');
for (const chapter of [1,2,3]) {
 const c={...cs,chapter}; assert.match(text('opening',c),chapter===1?/なる、アダム、みんと/:chapter===2?/ストロベリー/:/綾取、スティーブ、ヴォルク/);
 assert.match(text('waiting',c),chapter===1?/なる選手/:chapter===2?/あげは選手/:/綾取|スティーブ|ヴォルク/);
}
for (const event of ['opening','packed','waiting','tasting']) {
 const national=tournamentStoryDialogue({...cs,chapter:3,pull:{temp:.5},careHistory:[]},event,()=>.99);
 assert(!national.lines.some(line=>['uezono','naru','adam','minto','ageha','kumicho','kuraudo'].includes(line.speaker)),
  `Chapter 3 ${event} used an earlier rival or judge`);
}
// Audience/graphics import the browser audio module, so provide its visibility observer only.
globalThis.document={addEventListener(){}};
const [{audienceFor},{JUDGE_LOOK}]=await Promise.all([
 import('../js/craft/audience.js'),import('../js/craft/tournament-graphics.js'),
]);
delete globalThis.document;
assert.deepEqual(audienceFor('tournament',3),['sensu','emil','dr_charcoal']);
assert.equal(new Set(['sensu','emil','dr_charcoal'].map(id=>JUDGE_LOOK[id].color)).size,3);
assert.match(feedbackLine('emil','pull',evaluationOf(90)),/奥の味/);
const nationalBroadcast=JSON.parse(fs.readFileSync(new URL('../data/broadcast.json',import.meta.url))).chapter3;
assert(nationalBroadcast.rivalComments.length && nationalBroadcast.rivalFeed.length);
assert(!/なる選手|あげは|神崎|クラウド|アダム|みんと/.test(JSON.stringify(nationalBroadcast)));
for (const [pack,expected] of [['fluffy',/ふわっと/],['normal',/均等/],['firm',/しっかり/]]) {
 const lines=text('packed',{...cs,pack});assert.match(lines,expected);assert.match(lines,/ミント 8g、ストロベリー 4g/);
 assert(!/成功|失敗|完璧/.test(lines));
}
assert.match(text('packed',{...cs,mix:{mint:12,strawberry:0}}),/一本で/);
assert(!text('packed',{...cs,mix:{mint:12,strawberry:NaN}}).includes('NaN'));
for (const r of [0,.34,.99]) assert.equal(tournamentStoryDialogue(cs,'waiting',()=>r).lines.length,5);
const b=temperatureBands(cs),good={temp:b.center},hot={temp:b.ideal[1]+.01},cold={temp:b.ideal[0]-.01};
const base={...cs,pull:good,careHistory:[good,good]};
assert.match(text('tasting',base),/香りがすっと鼻に抜けた/);
// 試飲の感想は配合カードではなく葉の名前で言う（メーカー略称・g数を読み上げない。主役2種まで）
assert.match(text('tasting',base),/さっきのミントとストロベリーだねえ/);assert.doesNotMatch(text('tasting',base),/\d+g/);
{ const saved=DB.flavorById; DB.flavorById={...saved,lemon:{short_name:'AH レモン'},peach:{short_name:'ドバジ ピーチ'}};
  const three=text('tasting',{...base,mix:{lemon:3,peach:5,mint:4}});assert.match(three,/さっきのピーチとミントだねえ/);assert.doesNotMatch(three,/A[HF]|ドバジ|レモン/);
  DB.flavorById=saved; }
assert.match(text('tasting',base),/最後まで届けた/);
assert.match(text('tasting',{...base,pull:hot}),/提供時|立ち上がり/);
assert.match(text('tasting',{...base,pull:cold,careHistory:[hot,good]}),/最後の調整で戻した/);
assert.match(text('tasting',{...base,careHistory:[good,hot]}),/最後の調整は熱が強い/);
assert.match(text('tasting',{...base,careHistory:[good,cold]}),/最後の調整は熱が足りない/);
assert.match(text('tasting',{...base,tournamentStory:{servedAroma:20}}),/もう少し輪郭/);
assert.match(text('tasting',{...base,tournamentStory:undefined}),/最後まで味わわせて/);
assert.match(text('tasting',{...cs}),/提供後の変化/);
const saved=JSON.stringify(base);
for (const event of ['opening','packed','waiting','tasting']) {
 const d=tournamentStoryDialogue(base,event);
 assert(d.lines.length>=4&&d.lines.length<=7);assert(!JSON.stringify(d).match(/\{flavors\}|\{packing\}/));
 assert.deepEqual(tournamentStoryDialogue(JSON.parse(saved),event,()=>0),tournamentStoryDialogue(base,event,()=>0));
}
assert.equal(JSON.stringify(base),saved,'Dialogue must not alter craft/results');
// Interlude banter (#1290): scenes exist per chapter, stay within 4-7 lines,
// and Chapter 3 interludes use only the national cast.
for (const chapter of [1, 2, 3]) {
 const c={...cs,chapter};
 for (const event of ['interlude1','interlude2']) {
  const d=tournamentStoryDialogue(c,event,()=>0);
  assert(d.lines.length>=4&&d.lines.length<=7,`${event}_${chapter} line count`);
 }
}
assert(tournamentStoryDialogue(cs,'interlude3',()=>0).lines.length>=4);
// 第2章の大会当日（2026-10-28 ドラマ性）: 提供前の心の声と講評前の待ち時間は第2章の4人だけで、結果を言わない。
for (const event of ['interlude_pull','interlude3']) {
 const d=tournamentStoryDialogue({...cs,chapter:2},event,()=>0);
 assert(d.lines.length>=4&&d.lines.length<=7,`${event}_2 line count`);
 assert(d.lines.every(l=>['','pakki','hajime','ageha','kumicho','kuraudo'].includes(l.speaker)),`${event}_2 used another chapter's cast`);
 assert.doesNotMatch(d.lines.map(l=>l.text).join('\n'),/優勝|県代表|震え/,`${event}_2 must not reveal results or the secret`);
}
// サメちゃんの入った試合は、共用工程・提供・試飲・区切りもゲストの声を使う。
const guestCraft = { ...cs, chapter: 2, audienceIds: ["sensu", "samechan", "dr_charcoal"] };
for (const event of ["opening", "packed", "waiting", "serve", "tasting"]) {
  const dialogue = tournamentStoryDialogue(guestCraft, event, () => .99);
  assert(!dialogue.lines.some(line => line.speaker === "uezono" || /上園/.test(line.text)), event);
  if (event !== "serve") assert(dialogue.lines.some(line => line.speaker === "samechan"), event);
}
// #1649: 第2章の提供後の掛け合いは、実際に投入された票（castVotes の結果）と提供の実績から選ぶ。
{
 const T=await import('../js/chapters/ch2-tournament-state.js');
 const legacyJudges=["uezono","dr_charcoal","sensu"];
 const empty=()=>({votes:Object.fromEntries(legacyJudges.map(j=>[j,Object.fromEntries(T.CONTESTANTS.map(c=>[c,0]))])),voted:0});
 const agehaOf=progress=>legacyJudges.reduce((sum,j)=>sum+(progress.lastVotes[j].points.ageha||0),0);
 const banter=(progress,c={...cs,chapter:2})=>tournamentStoryDialogue(c,'interlude1',()=>0,{progress});
 const agehaText=d=>d.lines.filter(l=>l.speaker==='ageha').map(l=>l.text).join('\n');
 // 多数票: はじめが低い一台では、上園があげはを一番に推す。
 const many=empty(); for(const r of [0,1]) T.castVotes(many,r,40);
 assert(agehaOf(many)>=2); assert.match(agehaText(banter(many)),/一番に入れてくれた/);
 // はじめが全審査員の1位でも、あげはは上園の二番手として票を得る（上園の好み補正で神崎を上回る）。
 const strong=empty(); for(const r of [0,1]) T.castVotes(strong,r,98);
 assert.equal(agehaOf(strong),1); assert.equal(strong.lastVotes.uezono.second,'ageha');
 assert.match(agehaText(banter(strong)),/二番手/);
 // あげは0票（旧値で投じられた保存など）: 「票、入ってる」と言わない。
 const zero=empty(); for(const r of [0,1]) T.castVotes(zero,r,98);
 for(const j of legacyJudges){ zero.votes[j].kumicho+=zero.votes[j].ageha; zero.votes[j].ageha=0; }
 for(const j of legacyJudges){ const l=zero.lastVotes[j]; if(l.second==='ageha'){ l.second='kumicho'; l.points={[l.first]:l.points[l.first],kumicho:1}; } }
 assert.equal(agehaOf(zero),0); const zt=agehaText(banter(zero));
 assert.match(zt,/一点も入ってない/); assert.doesNotMatch(zt,/票、入ってる|一番に/);
 // 「一回目」とは言わない（この場面は提供後、2回目の投票の後）。票の記録が無ければ票に触れない。
 for(const d of [banter(many),banter(strong),banter(zero),banter(null)]){
  assert.doesNotMatch(d.lines.map(l=>l.text).join('\n'),/一回目/);
  assert(d.lines.length>=4&&d.lines.length<=7);
 }
 assert.doesNotMatch(agehaText(banter(null)),/票、入ってる|一点も/);
 // はじめの独白は提供の温度・香りに合わせる。
 const bands=temperatureBands({...cs,chapter:2});
 const mid=(bands.ideal[0]+bands.ideal[1])/2;
 const hajime=c=>banter(many,{...cs,chapter:2,...c}).lines.filter(l=>l.speaker==='hajime').map(l=>l.text).join('\n');
 assert.match(hajime({pull:{temp:mid}}),/起きてる/);
 assert.match(hajime({pull:{temp:bands.ideal[1]+.05}}),/熱を一段引き/);
 assert.match(hajime({pull:{temp:bands.ideal[0]-.05}}),/熱が足りなくて/);
 assert.match(hajime({pull:{temp:mid},tournamentStory:{servedAroma:40,seen:[]}}),/立ちきってない/);
}
const ch2Broadcast=JSON.parse(fs.readFileSync(new URL('../data/broadcast.json',import.meta.url))).chapter2;
for (const step of ['holes','heat','steam','pull','care']) for (const kind of ['perfect','great','good','miss'])
 assert(ch2Broadcast.completion[step][kind].length,`chapter2 completion ${step}.${kind}`);
assert(!/なる選手|アダム|みんと|綾取|スティーブ|ヴォルク|エミル/.test(JSON.stringify(ch2Broadcast)),'chapter2 broadcast used another chapter cast');
const nationalInterludeSpeakers=[1,2].flatMap(n=>tournamentStoryDialogue({...cs,chapter:3},`interlude${n}`,()=>0).lines.map(l=>l.speaker));
assert(!nationalInterludeSpeakers.some(s=>['uezono','naru','adam','minto','ageha','kumicho','kuraudo'].includes(s)),
 'Chapter 3 interludes used an earlier rival or judge');
// #2213 DR-08: 第2章は提供・調整1・調整2の区切りに、合間の掛け合いの前でパッキーと審査員の実況を読む（第1章の r2_end〜round4_end に当たる）。
{
 const {tournamentStoryLeadIn}=await import('../js/craft/tournament-story-data.js');
 const c2={...base,chapter:2},before=JSON.stringify(c2);
 const expected={interlude1:/提供、全台完了/,interlude2:/一度目の調整、完了/,interlude3:/二度目の調整、そこまで/};
 for (const [event,opening] of Object.entries(expected)) {
  const lead=tournamentStoryLeadIn(c2,event);
  assert(lead,`chapter2 ${event} has a round-end call`);
  assert(lead.lines.length>=3&&lead.lines.length<=4,`chapter2 ${event} round-end line count`);
  assert.equal(lead.lines[0].speaker,'pakki');assert.match(lead.lines[0].text,opening);
  assert(lead.lines.some(l=>['sensu','uezono','dr_charcoal'].includes(l.speaker)),`chapter2 ${event} round-end has a judge`);
  assert(lead.lines.every(l=>['pakki','sensu','uezono','dr_charcoal'].includes(l.speaker)),`chapter2 ${event} round-end cast`);
  // 結果・点数・秘密は言わない（票の画面と講評に任せる）。
  assert.doesNotMatch(lead.lines.map(l=>l.text).join('\n'),/優勝|県代表に|\d+点|一位|1位|味がしない/,`chapter2 ${event} round-end must not reveal results`);
  // 合間の掛け合い本体の長さ（4〜7行）は変えない。
  const body=tournamentStoryDialogue(c2,event,()=>0);assert(body.lines.length>=4&&body.lines.length<=7);
 }
 for (const event of ['opening','packed','waiting','interlude_pull','tasting']) assert.equal(tournamentStoryLeadIn(c2,event),null,`chapter2 ${event} has no round-end call`);
 for (const chapter of [1,3]) for (const event of ['interlude1','interlude2','interlude3'])
  assert.equal(tournamentStoryLeadIn({...base,chapter},event),null,`chapter${chapter} keeps its own round-end scenes`);
 assert.equal(JSON.stringify(c2),before,'Round-end call must not alter craft/results');
}
// #2031: 第4章（世界大会）の制作中の掛け合い。審査員は千須・エミル・太陽、対戦相手はなる・王煙楼・シェイク。
{
 const c4={...cs,chapter:4},before=JSON.stringify(c4);
 const say=(event,context,c=c4)=>tournamentStoryDialogue(c,event,()=>0,context);
 const lines=(event,context,c)=>say(event,context,c).lines.map(l=>l.text).join('\n');
 const speakers=(event,context,c)=>say(event,context,c).lines.map(l=>l.speaker);
 const others=['uezono','dr_charcoal','adam','minto','ageha','kumicho','kuraudo','ayatori','steve','volk'];
 // tied: 先頭と2位が同じ持ち点（その回の出来の差で上に出ているだけ）。level: はじめも先頭と同じ持ち点。
 const naruLead={rank:2,leader:'naru',tied:false,level:false},naruTieMe={rank:2,leader:'naru',tied:true,level:true},
  naruTieOther={rank:3,leader:'naru',tied:true,level:false};
 const events=[['opening'],['packed'],['waiting'],['interlude1',{rank:1,leader:'hajime'}],['interlude1',{rank:3,leader:'sheikh'}],
  ['interlude1',naruLead],['interlude1',naruTieMe],['interlude1',naruTieOther],['interlude1',{rank:3}],['interlude1'],['interlude2'],
  ['interlude2',{rank:1,leader:'hajime'}],['interlude2',naruLead],['interlude2',naruTieMe],['interlude2',naruTieOther],['interlude2',{rank:2,leader:'sheikh'}]];
 // なるが先頭だと言う行。言ってよいのは、直前の途中順位で本当になるが先頭のときだけ（2026-11-02 なるを強くする）。
 // 持ち点が同じなら「先頭に並んだ」とだけ言い、単独の先頭とは言わない（盤には同じ持ち点が並んで見える）。
 const naruTop=/なる(選手)?が、?(先頭|トップ|リード|前)|先頭(は|に並ぶのは)、?なる|先頭に、?なる/,sole=/なる選手が先頭|先頭は、なる/,tie=/先頭に並/;
 for (const [event,context] of events) {
  const d=say(event,context),text=d.lines.map(l=>l.text).join('\n');
  assert(d.lines.length>=4&&d.lines.length<=7,`chapter4 ${event} line count`);
  assert(!d.lines.some(l=>others.includes(l.speaker)),`chapter4 ${event} used another chapter's cast`);
  // 点数や数字は言わない（配合カードのg数だけは読む）。
  assert.doesNotMatch(text.replace(/\d+g/g,''),/\d|点|一位/,`chapter4 ${event} must not state scores`);
  assert.equal(d.dialogue_id,`tournament_craft_4_${event}`);
  const why=`chapter4 ${event} ${JSON.stringify(context)}`;
  if (context?.leader!=='naru'||context?.rank===1) { assert.doesNotMatch(text,naruTop,`${why} must not claim naru leads`); continue; }
  assert.match(text,naruTop,`${why} must say naru is on top when he is`);
  if (context.tied) { assert.match(text,tie,why); assert.doesNotMatch(text,sole,`${why}: a tie is not a sole lead`); }
  else { assert.match(text,sole,why); assert.doesNotMatch(text,tie,why); }
  // はじめの焦り: 同じ持ち点なら「並ばれた」、なるの方が多ければ「前に」。
  if (event==='interlude1') assert.match(text,context.level?/並ばれた/:/なるが前に/,why);
  assert.doesNotMatch(text,context.level?/なるが前に/:/並ばれた/,why);
 }
 // なるが提供後の先頭に立ったら（同じ持ち点でも）、はじめが焦りかけ（パッキーの直後）、王煙楼の言葉のあとで落ち着く（正本「はじめが焦りそうになる」）。
 for (const context of [naruLead,naruTieMe,naruTieOther]) {
  const d=say('interlude1',context),who=d.lines.map(l=>l.speaker);
  assert.equal(who[0],'pakki');assert.equal(who[1],'hajime');assert.equal(who.at(-1),'hajime');
  assert(who.indexOf('master_hookah')<who.lastIndexOf('hajime'));
  assert.doesNotMatch(lines('interlude1',context),/追いかける展開/);
  // 調整1回目の後もなるが先頭なら、パッキーがそれだけを言い足す（ほかの行は同じ）。
  const two=say('interlude2',context).lines,base=say('interlude2').lines;
  assert.equal(two.length,base.length+1);assert.deepEqual(two.slice(1),base);assert.equal(two[0].speaker,'pakki');
 }
 assert.equal(lines('interlude2',{rank:2,leader:'sheikh'}),lines('interlude2'));
 // 最終評価だけの試合（FVO03）: 途中の票も順位も無い。順位・先頭・追う側は言わず、なるの一台の出来が上のときだけ
 // 客席の反応で焦りかけ、王煙楼の言葉のあとで落ち着く（正本「中盤、なるの甘い香りに客席が振り返り、はじめが焦りそうになる」）。
 for (const naruAhead of [false,true]) {
  const ctx={finalOnly:true,naruAhead};
  for (const event of ['interlude1','interlude2']) {
   const d=say(event,ctx),text=d.lines.map(l=>l.text).join('\n');
   assert(d.lines.length>=4&&d.lines.length<=7,`final-only ${event} line count`);
   assert.doesNotMatch(text,/\d|点|一位|順位|先頭|トップ|リード|追いかける展開|並ばれた|なるが前に/,`final-only ${event} has no standings`);
   assert.equal(/なる選手の卓/.test(text),naruAhead,`final-only ${event} naruAhead=${naruAhead}`);
  }
  const who=say('interlude1',ctx).lines.map(l=>l.speaker);
  assert.equal(who[0],'pakki');
  if (naruAhead) { assert.equal(who[1],'hajime'); assert(who.indexOf('master_hookah')<who.lastIndexOf('hajime')); }
  // 調整1回目の後は、なるの一台が上のときだけパッキーが一言足す（ほかの行は同じ）。
  const two=say('interlude2',ctx).lines,base=say('interlude2').lines;
  assert.equal(two.length,base.length+(naruAhead?1:0)); assert.deepEqual(two.slice(naruAhead?1:0),base);
 }
 // 最終評価だけの試合で順位の文脈が混ざっても、途中の票の台本へは戻らない。
 assert.equal(lines('interlude1',{finalOnly:true,naruAhead:true,rank:1,leader:'hajime'}),lines('interlude1',{finalOnly:true,naruAhead:true}));
 // 開幕は第4章の審査員3人がそろい、第3章のエミルの行を繰り返さない。
 assert.deepEqual(speakers('opening').filter(s=>s!=='pakki'),['sensu','emil','da_silva']);
 assert.match(lines('opening'),/誰のための一台/);assert.doesNotMatch(lines('opening'),/古い手順も新しい道具も/);
 // パッキングの講評は太陽、配合はエミル（第3章と同じ行）。詰め方の言葉は既存の判定と同じ。
 for (const [pack,expected] of [['fluffy',/ふわっと/],['normal',/均等/],['firm',/しっかり/]]) {
  const d=say('packed',undefined,{...c4,pack});
  assert(d.lines.some(l=>l.speaker==='da_silva')&&d.lines.some(l=>l.speaker==='emil'),'chapter4 packed uses its judges');
  assert.match(d.lines.map(l=>l.text).join('\n'),expected);assert.match(d.lines.map(l=>l.text).join('\n'),/ミント 8g、ストロベリー 4g/);
 }
 assert(!lines('packed',undefined,{...c4,mix:{mint:12,strawberry:NaN}}).includes('NaN'));
 // 蒸らしの間は、なる・王煙楼・シェイクの三人それぞれの待ち方を見せる。
 for (const r of [0,.34,.99]) {
  const d=tournamentStoryDialogue(c4,'waiting',()=>r),text=d.lines.map(l=>l.text).join('\n');
  assert(d.lines.some(l=>l.speaker==='naru')&&d.lines.some(l=>l.speaker==='master_hookah'),'chapter4 waiting shows naru and the master');
  assert.match(text,/シェイク/);assert(d.lines.length<=7);
 }
 // 提供後の掛け合いは、はじめの実際の順位で先頭か追う側かを分ける。順位が無ければ追う側。
 assert.notEqual(lines('interlude1',{rank:1}),lines('interlude1',{rank:3}));
 assert.match(lines('interlude1',{rank:1}),/先頭/);assert.match(lines('interlude1',{rank:3}),/追いかける展開/);
 assert.equal(lines('interlude1'),lines('interlude1',{rank:3}));assert.equal(lines('interlude1',{rank:null}),lines('interlude1',{rank:2}));
 // 調整前の独白は、次の問い（吸い心地を聞く／温度を見る）の答えを先に決めない。
 assert.doesNotMatch(lines('interlude1'),/吸い心地を聞|温度を見て/);
 // browser/ch4_full_flow.mjs が見る言い回し。文言を変えたら両方を直す（ch4-full-flow は台本だけの変更では動かない）。
 assert.match(lines('interlude1'),/客の呼吸は、まだ続いている/);assert.match(lines('interlude2'),/直した跡が、煙に出ている/);
 // 調整2回目の前には前夜の『出してくれ』の助言が続くので、シェイクの行で同じ言葉を重ねない。
 assert.doesNotMatch(lines('interlude2'),/出して/);
 // 第4章は試飲の講評を持たない（上園・博士の行を出さない）。
 assert.throws(()=>say('tasting'),/第4章/);
 assert.equal(JSON.stringify(c4),before,'Chapter 4 dialogue must not alter craft/results');
 // 客席のコメント: 第1〜3章の顔ぶれを出さず、工程×出来ごとに2本以上。調整のコメントは1回目・2回目のどちらでも出る。
 const world=JSON.parse(fs.readFileSync(new URL('../data/broadcast.json',import.meta.url))).chapter4;
 assert.doesNotMatch(JSON.stringify(world),/綾取|スティーブ|ヴォルク|あげは|神崎|クラウド|アダム|みんと|\d+点/);
 for (const step of ['holes','heat','steam','pull','care']) for (const kind of ['perfect','great','good','miss'])
  assert(world.completion[step][kind].length>=2,`chapter4 completion ${step}.${kind}`);
 for (const kind of ['perfect','good','miss']) assert(world.nico[kind].length>=5,`chapter4 nico ${kind}`);
 assert.doesNotMatch(Object.values(world.completion.care).flat().join('\n'),/二度目|最後/,'care comments must fit either adjustment');
 // 提供の失敗（焦げ・冷え）でも miss のコメントが出て、その場で大会が終わる。続きがあるとは言わない。
 assert.doesNotMatch(world.completion.pull.miss.join('\n'),/まだ|続く|調整/,'pull miss comments must also fit a failed serve');
}
// #3060: 大会の合間の掛け合い（開始前・審査員への提供開始・結果発表前）。第2章の開始前だけは既存の stations が受け持ち、台本を持たない。
// オーナー 2026-11-10 04:48「全部推奨で」: 第2章の提供開始（心の声の後の声）、第1章の優勝の流れの結果発表前、第3・4章の開始前を足す。
{
 const {TOURNAMENT_BANTER_EVENTS}=await import('../js/craft/tournament-story-data.js');
 assert.deepEqual([...TOURNAMENT_BANTER_EVENTS],['prestart','serve','preresult']);
 const cast={1:['naru','adam','minto','uezono','sensu','dr_charcoal'],2:['ageha','kumicho','kuraudo','sensu','uezono','dr_charcoal'],
  3:['ayatori','steve','volk','sensu','emil','dr_charcoal'],4:['naru','master_hookah','sheikh','sensu','emil','da_silva']};
 const banter={1:['prestart','serve','preresult'],2:['serve','preresult'],3:['prestart','serve','preresult'],4:['prestart','serve','preresult']};
  for (const chapter of [1,2,3,4]) {
  const c={...base,chapter},before=JSON.stringify(c);
  for (const event of TOURNAMENT_BANTER_EVENTS) {
   const scene=DB.dialogues[`tournament_craft_${event}_${chapter}`];
   if (!banter[chapter].includes(event)) { assert.equal(scene,undefined,`chapter${chapter} ${event} is covered by an existing scene`); continue; }
   for (const context of chapter===1&&event==='preresult'?[{},{win:true}]:[{}]) {
   const d=tournamentStoryDialogue(c,event,()=>0,context),text=d.lines.map(l=>l.text).join('\n');
   assert.equal(d.dialogue_id,`tournament_craft_${chapter}_${event}`);
   assert(d.lines.length>=4&&d.lines.length<=10,`chapter${chapter} ${event} line count`);
   assert(d.lines.every(l=>['','pakki','hajime',...cast[chapter]].includes(l.speaker)),`chapter${chapter} ${event} used another chapter's cast`);
   assert(d.lines.some(l=>cast[chapter].slice(0,3).includes(l.speaker)),`chapter${chapter} ${event} has a rival`);
   // 結果・順位・点数を先に言わない（旧名・退場キャラは check_legacy_terms が見る）。
   assert.doesNotMatch(text,/優勝|代表に|\d|(?<!持ち)点|一位|二位|先頭|震えの|勝った|負けた/,`chapter${chapter} ${event} must not reveal results`);
   // 台詞の行末に句点を付けない（地の文は付ける）。
   for (const l of d.lines) assert.equal(l.speaker===''?l.text.endsWith('。'):!l.text.endsWith('。'),true,`${event}_${chapter}: ${l.text}`);
   if (chapter===2) assert.doesNotMatch(text,/震え|指先を/,'chapter2 must not show the secret');
   if (chapter===4) assert.doesNotMatch(text,/なる(選手)?が、?(先頭|トップ|リード|前)/,'chapter4 must not claim naru leads');
   }
  }
  assert.equal(JSON.stringify(c),before,'Banter must not alter craft/results');
 }
 // 第1章の優勝の流れは、届かなかった流れとは別の台本で、みんととアダムが集計を待つ。
 {
  const c={...base,chapter:1};
  const lose=tournamentStoryDialogue(c,'preresult',()=>0,{}),win=tournamentStoryDialogue(c,'preresult',()=>0,{win:true});
  assert.notDeepEqual(win.lines,lose.lines);
  assert.deepEqual(win.lines,DB.dialogues.tournament_craft_preresult_1_win.lines);
  for (const who of ['minto','adam']) assert(win.lines.some(l=>l.speaker===who),`chapter1 win preresult has ${who}`);
  // 第2章の提供開始は、心の声（interlude_pull_2）とは別に声に出す掛け合い。括弧の独白だけにしない。
  const serve2=tournamentStoryDialogue({...base,chapter:2},'serve',()=>0,{});
  assert(serve2.lines.filter(l=>l.speaker&&l.speaker!=='pakki'&&!l.text.startsWith('（')).length>=4,'chapter2 serve is spoken banter');
  assert(DB.dialogues.tournament_craft_interlude_pull_2,'chapter2 inner voices stay');
 }
 // 各章の大会 runner が同じ名前のイベントを呼ぶ（第2章の stations／interlude_pull、第3・4章の当日の場面は既存のまま）。
 const src=name=>fs.readFileSync(new URL(`../js/chapters/${name}`,import.meta.url),'utf8');
 const ch1=src('ch1.js');
 for (const event of banter[1]) assert.match(ch1,new RegExp(`playTournamentEvent\\(cs, "${event}"`),`ch1 plays ${event}`);
 // 会長の試飲から開票に進むまで、中継にも直前までの公開票だけを使う。
 const judgingAt = ch1.indexOf('await playLive({ ...judging, lines: judgingLines }, venue(null, { standings: publishedStandings }))');
 const preResultAt = ch1.indexOf('await playTournamentEvent(cs, "preresult"', judgingAt);
 const revealAt = ch1.indexOf('await showCh1VoteResult(out.rank, owner.tournament, cs)', preResultAt);
 assert(judgingAt >= 0 && preResultAt > judgingAt && revealAt > preResultAt);
 assert.match(ch1.slice(preResultAt, revealAt), /standings: publishedStandings, context: \{ win: out\.rank === 1 \}/);
 // 第2〜4章の合間の掛け合いの前にアイキャッチ（TSH11）。中身は tournament-show.js の intervalCard。
 for (const file of ['ch2-tournament.js','ch3-tournament.js']) {
  // 最終評価だけで決める試合（FVO）は、結果発表まで順位の札を出さない。
  assert.match(src(file),/const rows = p\.step >= 9 && p\.voted && !p\.finalOnly && !p\.result \? standings\(p\) : \[\]/,file);
  assert.match(src(file),/card: intervalCard\(event, rows\)/,file);
 }
 assert.match(src('ch4-tournament.js'),/const publishedRows = p\.step >= 9 && p\.voted && !p\.finalOnly \? rows : \[\]/);
 assert.match(src('ch4-tournament.js'),/card: intervalCard\(event, publishedRows\)/);
 const show=fs.readFileSync(new URL('../js/craft/tournament-show.js',import.meta.url),'utf8');
 for (const event of ['interlude_pull','interlude1','interlude2','interlude3']) assert.match(show,new RegExp(`\\n  ${event}: \\["`),event);
 // 会場の会話は舞台の背景と中継の枠（TSH04）を venue() でそろえる。
 assert.match(ch1,/function venue\(scene = null, \{ standings = ch1LiveStandings\(state\.tournament\), \.\.\.extra \} = \{\}\) \{[\s\S]*?return \{ bg: STAGE, live: \{ event: "SMOKE CROWN CUP", phase: livePhase, standings \}, \.\.\.extra \};/);
 assert.match(src('ch2-tournament.js'),/commentary\(owner, "preresult"\)/);
 assert.match(src('ch2-tournament.js'),/commentary\(owner, interlude\)\) return;\s*\/\/[^\n]*\n\s*if \(p\.step === 8 && !await commentary\(owner, "serve"\)\) return;/,'ch2 serve follows interlude_pull');
 assert.match(src('ch3-tournament.js'),/p\.step === 0 \? "prestart" : p\.step === 8 \? "serve"/);assert.match(src('ch3-tournament.js'),/commentary\(owner, "preresult"\)/);
 assert.match(src('ch4-tournament.js'),/p\.step === 8 \? "serve"/);assert.match(src('ch4-tournament.js'),/p\.step === 0 \? \["prestart", stepEvent\]/);assert.match(src('ch4-tournament.js'),/playTournamentEvent\(p\.craft, "preresult"/);
}
// #3097 第2弾（2026-11-21 オーナー「大会中の途中の会話とかも厚くしたい」）: 第4章の心の声・区切りの一言・客席の声、第3章の手を離した後。
{
 const {tournamentStoryLeadIn,CH4_STANDS_IDS}=await import('../js/craft/tournament-story-data.js');
 const c4={...base,chapter:4},c3={...base,chapter:3},before=JSON.stringify([c3,c4]);
 const allText=d=>d.lines.map(l=>l.text).join('\n');
 const srcOf=name=>fs.readFileSync(new URL(`../js/chapters/${name}`,import.meta.url),'utf8');
 // 第4章: 吸い出しの前の4人の心の声（第2章の interlude_pull_2 に当たる）。4人だけで、声に出さない。
 const pull=tournamentStoryDialogue(c4,'interlude_pull',()=>0);
 assert(pull.lines.length>=4&&pull.lines.length<=7);
 assert.deepEqual(pull.lines.map(l=>l.speaker).filter(Boolean),['naru','master_hookah','sheikh','hajime']);
 assert(pull.lines.filter(l=>l.speaker).every(l=>/^（.*）$/.test(l.text)),'chapter4 interlude_pull is inner voice');
 assert.doesNotMatch(allText(pull),/\d|点|先頭|順位|優勝/);
 // 第4章: 提供後・調整1回目の後の審査員の一言（第2章の区切りの実況に当たる）。結果・点数は言わない
 const judges=['sensu','emil','da_silva'];
 for (const event of ['interlude1','interlude2']) {
  const lead=tournamentStoryLeadIn(c4,event);
  assert(lead&&lead.lines.length>=2&&lead.lines.length<=4,`chapter4 ${event} round-end`);
  assert(lead.lines.some(l=>judges.includes(l.speaker))&&lead.lines.every(l=>['',...judges].includes(l.speaker)));
  assert.doesNotMatch(allText(lead),/\d|点|先頭|順位|優勝|なる選手/);
 }
 for (const event of ['opening','packed','waiting','serve','interlude_pull','interlude3','preresult']) assert.equal(tournamentStoryLeadIn(c4,event),null);
 // 客席の声: 調整1回目の後は来てくれた人の一人目、提供後は二人目（いる時だけ）。朝の一言のある全員に台本があり、知らない人・来ていない時は出さない
 const plain=tournamentStoryLeadIn(c4,'interlude2').lines.length,plain1=tournamentStoryLeadIn(c4,'interlude1').lines.length;
 assert.equal(tournamentStoryLeadIn(c4,'interlude1',{supporters:['ageha']}).lines.length,plain1,'One supporter: only after the first adjustment');
 const two=tournamentStoryLeadIn(c4,'interlude1',{supporters:['ageha','adam']}).lines.slice(plain1);
 assert(two.length===2&&two.some(l=>l.speaker==='adam')&&!two.some(l=>l.speaker==='ageha'),'The second supporter calls after the serve');
 assert(tournamentStoryLeadIn(c4,'interlude2',{supporters:['ageha','adam']}).lines.slice(plain).some(l=>l.speaker==='ageha'));
 assert.equal(tournamentStoryLeadIn(c4,'interlude2',{supporters:['naru']}).lines.length,plain);
 assert.equal(tournamentStoryLeadIn(c4,'interlude2',{supporters:[]}).lines.length,plain);
 const morning=JSON.parse(fs.readFileSync(new URL('../../data/dialogue/ch4_morning.json',import.meta.url))).dialogues.map(d=>d.dialogue_id);
 assert.deepEqual([...CH4_STANDS_IDS].sort(),morning.filter(id=>id.startsWith('ch4_morning_cheer_')).map(id=>id.slice('ch4_morning_cheer_'.length)).sort());
 for (const who of CH4_STANDS_IDS) {
  const lead=tournamentStoryLeadIn(c4,'interlude2',{supporters:[who]});
  assert.equal(lead.lines.length,plain+2,`${who} calls from the stands`);
  const stands=lead.lines.slice(plain);
  assert(stands.every(l=>['','hajime',who].includes(l.speaker)),`${who}: only that person and Hajime`);
  assert.doesNotMatch(allText({lines:stands}),/\d|点|先頭|順位|優勝|勝っ|負け/,`${who}: no result or score`);
 }
 // 第3章: 最後の調整の後、手を離した四人の待ち時間。全国の4人と客席のましろ（地の文）だけ。結果・味の回復は言わない
 const wait3=tournamentStoryDialogue(c3,'interlude3',()=>0);
 assert(wait3.lines.length>=4&&wait3.lines.length<=7);
 assert(wait3.lines.every(l=>['','hajime','ayatori','steve','volk'].includes(l.speaker)));
 assert.match(allText(wait3),/ましろ/);
 assert.doesNotMatch(allText(wait3),/\d|点|優勝|代表|順位|味がしない|味が戻/);
 assert.equal(tournamentStoryLeadIn(c3,'interlude3'),null);
 assert.equal(JSON.stringify([c3,c4]),before,'New tournament talk must not alter craft/results');
 // 各章の runner が呼ぶ: 第3章は講評の前（講評を読んだ保存には出さない）、第4章は吸い出しの前（提供の掛け合いの前だけ）
 assert.match(srcOf('ch3-tournament.js'),/!owner\.cs\.tournamentStory\?\.seen\?\.includes\("tasting"\) && !await commentary\(owner, "interlude3"\)\) return;\s*if \(!await commentary\(owner, "tasting"\)\) return;/);
 assert.match(srcOf('ch4-tournament.js'),/p\.step === 8 \? \["interlude_pull", stepEvent\]/);
 assert.match(srcOf('ch4-tournament.js'),/supporters: chapterFourMorningCheers\(state\)\.cheers\.slice\(0, 2\)/);
}
console.log('PASS: four tournaments, judges, packings, mix, crowds, temperature/care callbacks, legacy saves and no score mutation');
