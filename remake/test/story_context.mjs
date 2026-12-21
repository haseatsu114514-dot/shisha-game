// Actual native VN handler + shared dialogue data. No DOM, assets or player storage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { tournamentFinished } from '../js/core/story-context.js';
import { VISIT_SEQ } from '../js/core/affinity-stages.js';
const root = new URL('../../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const DB = {dialogues:{}};
for (const file of fs.readdirSync(new URL('data/dialogue/', root)).filter(f => f.endsWith('.json'))) {
  for (const scene of JSON.parse(read(`data/dialogue/${file}`)).dialogues || []) DB.dialogues[scene.dialogue_id] = scene;
}
const source = read('remake/js/vn/engine.js');
const start = source.indexOf('function handleCondition('), end = source.indexOf('\n}\n', start);
assert(start >= 0 && end > start);
const context = vm.createContext({DB, STAT_EN:{}, tournamentFinished, affinityLevel:()=>5,
  hooks:{evalCondition:line=>line.condition_type==='story_seen' ? context.storySeen(line.dialogue) : false}, jumpTo:()=>{throw Error('Unexpected cross-scene condition');}});
// VNの制作経験条件も、本番と同じ履歴判定を共有する（DOM・セーブ領域は使わない）。
vm.runInContext(read('remake/js/craft/practice-history.js').replace(/^import .*;\n/gm, '').replace(/^export /gm, ''), context);
vm.runInContext(source.slice(start,end+2),context);
const spotsSource=read('remake/js/daily/spots.js');
const seenStart=spotsSource.indexOf('function storySeen('), seenEnd=spotsSource.indexOf('\n}\n',seenStart);
Object.assign(context,{VISIT_SEQ,storyCount:id=>context.state.story?.[id] || 0});
vm.runInContext(spotsSource.slice(seenStart,seenEnd+2),context);
// Enumerate every choice, using the production condition handler for branch selection.
function paths(id, state, knownFlags = false) {
  const scene = DB.dialogues[id]; assert(scene, id);
  function run(queue, branches, value, out, budget=500) {
    assert(budget > 0, `Dialogue loop: ${id}`);
    if (!queue.length) return [out];
    const [line,...tail] = queue;
    if (line.type === 'condition') {
      const running = {queue:tail,branches};
      Object.assign(context,{running,state:value});context.handleCondition(line);
      return run(running.queue,branches,value,out,budget-1);
    }
    if (line.type === 'choice') return line.choices.flatMap(choice =>
      run([...(branches[choice.next] || []),...tail],branches,structuredClone(value),[...out,{text:choice.text}],budget-1));
    if (line.type === 'jump') {
      const target = DB.dialogues[line.next_id]; assert(target,line.next_id);
      return run(target.lines,target.branches || {},value,out,budget-1);
    }
    if (line.type === 'set_flag') value.flags[line.flag] = true;
    return run(tail,branches,value,[...out,line],budget-1);
  }
  const value = structuredClone(state);
  if (knownFlags) for (const row of JSON.stringify(scene).matchAll(/"flag":"([^"]+)"/g)) value.flags[row[1]]=true;
  return run(scene.lines,scene.branches || {},value,[]);
}
const state = (chapter,phase='daily',met={}) => ({chapter,phase,day:1,flags:{},met,stats:{},money:100000});
// なるへの電話。第2章で実際に選んだ返事を引き継ぎ、記録のない保存ではどちらの記憶も語らない。
{
  const responses = paths('ch2_naru_confrontation', state(2));
  assert.equal(responses.length, 2);
  for (const [index, response] of [...responses, []].entries()) {
    const save = state(3);
    for (const row of response) if (row.type === 'set_flag') save.flags[row.flag] = true;
    const [phone] = paths('ch3_naru_contact_before_tournament', save);
    const naru = phone.filter(row => row.speaker === 'naru').map(row => row.text).join('\n');
    assert.equal(naru.includes('スマホ伏せてくれた'), index === 0);
    assert.equal(naru.includes('教えなきゃよかった'), index === 1);
    assert.match(naru, /今、飯は食えてる/);
  }
}
// 施設の静かな回に、前の客との出会いを一度だけ返す。既読印のない旧保存も通常の本文を読む。
for (const [id, source, speaker] of [
  ['cafe_baked','cafe_master_quiz','master_cafe'], ['choizap_scenery','choizap_oldman','old_man'],
]) {
  const [usual] = paths(id,state(1));
  assert(!usual.some(row=>row.speaker===speaker));
  for (const chapter of [1,2,5]) {
    const save = state(chapter);
    const seen = '_spot_seen_'+source, done = '_spot_follow_'+source;
    assert(DB.dialogues[source].lines.some(row=>row.type==='set_flag' && row.flag===seen));
    save.flags[seen] = true;
    const [again] = paths(id,save);
    assert.equal(again.filter(row=>row.speaker===speaker).length,1);
    assert(again.some(row=>row.type==='set_flag' && row.flag===done));
    assert.deepEqual(again.slice(-usual.length),usual);
    save.flags[done] = true;
    assert.deepEqual(paths(id,save),[usual]);
  }
}
// 鉄の煙。借りた時だけ、どちらの来店経路でも返せる。選択による感想と報酬は変えない。
for (const phase of ['daily','aftermath']) for (const umbrella of [undefined,1,2]) {
  const value = state(3,phase,{volk:true});
  if (umbrella) value.flags._ch3_volk_umbrella = umbrella;
  for (const [id,phrase,show] of [
    ['ch3_volk_second','三人は、濡れずに帰った',!umbrella],
    ['ch3_outing_volk_visit_b','三人は、濡れずに帰った',!umbrella],
    ['ch3_volk_third','晴れの日も、来い',umbrella===1],
    ['ch3_outing_volk_visit_c','晴れの日も、来い',umbrella===1],
  ]) for (const rows of paths(id,value)) {
    assert.equal(rows.filter(row => row.text?.includes(phrase)).length, Number(show), id);
    assert.equal(rows.filter(row => row.type==='apply').length, Number(id.startsWith('ch3_volk_')), id);
  }
}
// てつこの膝。立とうとした方だけ引き留める。どちらも台本内で回復・時間消費・好感度付与をしない。
{
  const [stay,stand] = paths('ch3_outing_tetsuko_lap',state(3));
  assert(stay.some(row=>row.text==='もう少しいる') && !stay.some(row=>row.text==='……延長ですね'));
  assert(stand.some(row=>row.text==='そろそろ立つ') && stand.some(row=>row.text==='……延長ですね'));
  assert([...stay,...stand].every(row=>!row.type && !row.affinity && !row.stats));
}
// 再会後のtonari。店長就任はひよりの好感度や本人の訪問回数に依存しない。
for (const value of [state(1), state(2, 'aftermath'), state(5)]) {
  const [lines] = paths('hiyori_tonari_followup', value);
  const call = value.chapter === 5 ? '店長さん' : '新人くん';
  assert.deepEqual(lines.filter(row => row.text?.startsWith('お水、おかわり')).map(row => row.text), ['お水、おかわりください。' + call]);
}
// 静かな席を一緒に調整した後だけ、次の夜に二人で黙って座れる。どちらを選んでも思い出は一つ。
for (const value of [state(2), state(2, 'aftermath'), state(5)]) {
  const id = 'samechan_shop_closing_check';
  assert.equal(paths(id, value).length, 1);
  value.flags._samechan_quiet_seat_done = true;
  const [movie, quiet] = paths(id, value);
  assert(movie.some(row => row.text?.includes('映画の話')) && !movie.some(row => row.text?.includes('余は寝た')));
  assert(quiet.some(row => row.voice === 'korochan' && row.text === '余は寝た。返事は要らぬ'));
  for (const rows of [movie, quiet]) assert.deepEqual(rows.filter(row => row.type === 'remember').map(row => row.memory_id), ['samechan_notes']);
}
// 神崎の旧授業IDは既読互換用。現行の交流・授業・県大会で0分蒸らしを案内しない。
for (const value of [state(2), state(2, 'cleared'), state(3)]) {
  for (const id of ['ch2_kumicho_second', 'ch2_kumicho_fifth', 'lesson_kumicho_zero']) {
    for (const rows of paths(id, value)) {
      const text = rows.map(row => row.text).join('\n');
      assert.doesNotMatch(text, /0分立ち上げ|蒸らさず|蒸らさない|タイマーは00:00/, id);
      if (id === 'lesson_kumicho_zero') assert.match(text, /リフレッシュ.*2回/);
      if (id === 'ch2_kumicho_second') {
        assert.equal(rows.filter(row => row.memory_id === 'kumicho_welcome').length, 1);
        assert(!rows.some(row => row.flag === '_kumicho_zero_steam'));
      }
    }
  }
}
for (const id of ['tournament_craft_waiting_2', 'tournament_craft_waiting_2_guest']) {
  const text = DB.dialogues[id].lines.map(line => line.text).join('\n');
  assert.match(text, /ドラゴンフルーツ/);
  assert.doesNotMatch(text, /即、吸い出した|蒸らし0分/);
}
// #2056: 大会前・大会後・後続章でも、神崎の素性を公表済みとして扱わない。
for (const value of [state(2), state(2,'cleared'), state(3)]) {
  for (const id of ['ch2_tournament_entrance','ch2_kumicho_third','ch2_kumicho_fourth','ch2_kumicho_after_ch2']) {
    for (const rows of paths(id,value)) {
      const text=rows.map(row=>row.text || '').join('\n');
      assert.doesNotMatch(text,/昔は組を張って|昔の組|足は洗った|カタギの範囲|隠したまま同じ舞台|昔のことを自分から話して/,id);
      if(id==='ch2_tournament_entrance') assert.match(text,/今日は、いち職人として来た。文句なら、俺の煙に言いな/);
      // 素性を聞くかは2択（#5225）。聞いた時だけ、大会後は入場の名乗りを返す。聞かなければ問いそのものが出ない
      if(id==='ch2_kumicho_fourth' && rows.some(row=>row.text==='思い切って、聞いてみる')) {
        if (tournamentFinished(value,2)) {
          assert.match(text,/職人として来たって言ってましたね/);
          assert.match(text,/それ以上は、まだ分からない/);
        } else assert.match(text,/本当にヤクザなんですか/);
      }
      if(id==='ch2_kumicho_fourth' && rows.some(row=>row.text==='何も聞かずに、煙を吸う')) {
        assert.doesNotMatch(text,/ヤクザなんですか|職人として来たって/);
        assert.match(text,/煙だけでいい気がした/);
      }
    }
  }
}
for (let target=1;target<=5;target++) {
  for (const phase of ['opening','daily','tournament','aftermath','cleared']) {
    const value=state(target,phase), before=JSON.stringify(value);
    assert.equal(tournamentFinished(value,target),['aftermath','cleared'].includes(phase));
    assert.equal(JSON.stringify(value),before);
  }
  assert.equal(tournamentFinished(state(target+1),target),true);
  if(target>1)assert.equal(tournamentFinished(state(target-1,'cleared'),target),false);
}
for(const bad of [undefined,null,0,-1,1.5,'2',NaN])assert.equal(tournamentFinished(state(5,'cleared'),bad),false);
const sensitive = /大会前|本番、よろしく|いよいよ大会|大会が近い|大会の日の煙|大会の……お守り|君の大会、見に行けない|大会では、あの『可愛さ』|大会で戦うことになる|大会では焦り|大会の本番|今度の大会|大会出るの|大会のお願い|大会の日も描く|今回のSMOKE|大会ステージの準備|大会で使うん|参加登録はもう|大会に出す理由|SMOKE CROWN CUP、俺も出る|同じ卓で会おう|本番までに決めて/;
const effects = rows => rows.filter(r => ['remember','apply','set_flag','buy_keepsake','flavor_lesson'].includes(r.type)
  || r.text && /【.+】.*上がった/.test(r.text));
const fullRun = {scope:'full',success:true,served:true,kind:'practice'};
// 初めての会話（この場面は来店の段階列で一度だけ読む）では、制作経験の有無にかかわらず全文を見せる。
const sumiCases = [
  ['未体験', {}],
  ['未完了の手本', {_tutorial_requested:true}],
  ['旧スキップ', {_tutorial_done:true,_tutorial_skipped:true}],
  ['旧制作完了', {_tutorial_done:true}],
  ['制作1回', {_craft_practice_runs:[fullRun]}],
  ['制作複数回', {_craft_practice_runs:[fullRun,fullRun]}],
  ['吸い出し失敗', {_craft_practice_runs:[{...fullRun,success:false,served:false}]}],
  ['提供未完了', {_tutorial_done:true,_craft_practice_runs:[{...fullRun,kind:'tutorial',served:false}]}],
  ['調整練習だけ', {_craft_practice_runs:[{...fullRun,scope:'care'}]}],
];
const sumiFirst = paths('ch1_sumi_basics', state(1))[0];
assert(sumiFirst.some(row => row.speaker === 'tsumugi')); // 講座で質問するのはつむぎ（2026-12-14 オーナー C1D03）
assert(!sumiFirst.some(row => row.speaker === 'salaryman'));
assert(!sumiFirst.some(row => row.speaker === 'customer'));
assert.equal(paths('ch1_sumi_basics', state(1)).length, 1, 'スミの基礎説明は分岐しない');
for (const [label,flags] of sumiCases) for (const [chapter,phase] of [[1,'daily'],[1,'aftermath'],[2,'daily']]) {
  const value = {...state(chapter,phase),day:9,flags:structuredClone(flags)};
  const before = JSON.stringify(value);
  const rows = paths('ch1_sumi_basics', value)[0];
  assert.equal(rows.some(r=>r.type==='condition'), false, `${label}: 経験で短縮しない`);
  assert.deepEqual(rows.filter(r=>r.diagram).map(r=>r.diagram),
    ['show','heat','smoke','bubble','hose','hide'], label);
  assert(rows.some(r=>r.text?.includes('『燃やす』んじゃねえ。『蒸らす』んだ')), `${label}: 蒸らす説明を見せる`);
  assert(rows.some(r=>r.text?.includes('グリセリンと熱の仕事')), `${label}: 爆煙の説明を見せる`);
  assert.equal(effects(rows).filter(r=>r.text && /【技術】.*上がった/.test(r.text)).length, 1, `${label}: 技術報酬は1回`);
  assert.equal(rows.filter(r=>r.type==='remember' && r.memory_id==='sumi_heat').length, 1, `${label}: 記憶は1回`);
  assert(rows.some(r=>r.text?.includes('今ここにある一台を見ろ')), `${label}: 記憶が参照する言葉を保持`);
  assert.deepEqual(rows, sumiFirst, `${label}: 同じ全文`);
  assert.deepEqual(paths('ch1_sumi_basics', JSON.parse(before))[0], rows, `${label}: 保存復元後も同じ内容`);
  assert.equal(JSON.stringify(value), before, `${label}: 状態を変更しない`);
}
console.log(`PASS: スミの基礎説明 ${sumiCases.length * 3} 状態（制作履歴・旧セーブ・大会後で常に全文・保存復元・図解・報酬と記憶は各1回）`);
// #1253: the private finale is valid before/after chapter 1's tournament and in later chapters.
// Exercise friendship, the final romance question and already-lover branches with the real VN condition handler.
const originalEval = context.hooks.evalCondition;
for (const route of ['friend', 'romance', 'lover']) {
  context.hooks.evalCondition = line => line.condition_type === 'lover' ? route === 'lover'
    : line.condition_type === 'romance_open' ? route === 'romance' : originalEval(line);
  const before = paths('ch1_minto_bond_finale', state(1));
  for (const [chapter, phase] of [[1, 'aftermath'], [2, 'daily'], [3, 'daily'], [4, 'daily'], [5, 'daily']]) {
    const value = state(chapter, phase);
    const after = paths('ch1_minto_bond_finale', JSON.parse(JSON.stringify(value)));
    assert.deepEqual(after, before, `Minto ${route} ch${chapter}/${phase}: same dialogue, choices and effects`);
    for (const rows of after) assert.doesNotMatch(rows.map(r => r.text || '').join('\n'), sensitive);
  }
}
context.hooks.evalCondition = originalEval;
console.log('PASS: Minto finale friendship/romance/lover chronology before tournament, aftermath and chapters 2–5');
const changed = ['ch1_naru_first','ch1_naru_second','ch1_naru_third','ch1_naru_fifth','ch1_naru_bond_finale',
  'ch1_minto_second','ch1_adam_fifth','ch1_tsumugi_fifth','ch1_tsumugi_smoke_color','ch1_rio_third','ch2_kuraudo_first','ch2_kuraudo_fifth','remake_ch2_kumicho_chat'];
let count=0;
for (const id of changed) {
  const target=id.includes('ch2_')?2:1;
  const pre=paths(id,state(target));
  assert(pre.some(rows=>sensitive.test(rows.map(r=>r.text||'').join('\n'))),`${id}: original pre-match dialogue retained`);
  for (const [chapter,phase] of [[target,'aftermath'],[target,'cleared'],[target+1,'daily'],[5,'daily']]) {
    const post=paths(id,state(chapter,phase));
    assert.equal(post.length,pre.length,`${id}: choices preserved`);
    post.forEach((rows,i)=> {
      assert.doesNotMatch(rows.map(r=>r.text||'').join('\n'),sensitive,`${id} ch${chapter}/${phase}`);
      assert.deepEqual(effects(rows),effects(pre[i]),`${id}: reward/memory/flags preserved`);
      count++;
    });
  }
}
for(const seen of [false,true]) {
  const value=state(1,'tournament');value.story={naru:seen?VISIT_SEQ.naru.length:1};
  for(const rows of paths('ch1_naru_promise',value)) {
    const text=rows.map(r=>r.text||'').join('\n');
    if(seen)assert.match(text,/約束、覚えてたか/);
    else {assert.doesNotMatch(text,/約束、覚えてたか/);assert.match(text,/今日はお前の一台/);}
  }
}
// 第5章では、スタッフになったつむぎと帰国後の挨拶を済ませたみんと。昔の話を始め直さず、選択・記憶・贈り物は残す。
for (const id of [...VISIT_SEQ.tsumugi, 'ch1_tsumugi_pink_smoke', 'ch1_tsumugi_bond_finale', 'ch1_minto_first']) {
  const then = state(1), now = state(5);
  for (const v of [then,now]) Object.assign(v.flags,{_delivery_minto:true,_tsumugi_contest_research:true,_tsumugi_contest_art_seen:true});
  const earlier = paths(id,then), later = paths(id,now);
  assert.equal(earlier.length,later.length,id);
  later.forEach((rows,i) => {
    const text = rows.map(row => row.text || '').join('');
    assert.doesNotMatch(text,/常連のつむぎ|寡黙な常連客|応募の絵に入ってます|スミさんに断って|配達してくれた|初ご来店|初めてのお客様/,id);
    assert.deepEqual(effects(rows),effects(earlier[i]),id);
    if (id === 'ch1_tsumugi_fifth') assert.match(text,/前にも見せてもらった絵/);
  });
}
for (const rows of paths('ch1_tsumugi_second',state(5)))
  assert(!rows.some(line => line.flag === '_tsumugi_contest_research'), '取材の旗がない保存でも過去の応募を始め直さない');
// Audit every connected chapter-1 affinity stage, including choice branches and prior knowledge.
for (const id of Object.values(VISIT_SEQ).flat()) for(const known of [false,true]) {
  for(const rows of paths(id,state(3,'daily'),known)) {
    assert.doesNotMatch(rows.map(r=>r.text||'').join('\n'),sensitive,id);count++;
  }
}
for(const scene of Object.values(DB.dialogues).filter(s => s.dialogue_id.startsWith('interaction_') || s.dialogue_id.startsWith('outing_') || JSON.stringify(s).includes('tournament_finished'))) {
  for(const rows of paths(scene.dialogue_id,state(5)))assert.doesNotMatch(rows.map(r=>r.text||'').join('\n'),sensitive,scene.dialogue_id);
}
for(const [id,char] of [['ch1_minto_first','minto'],['ch2_kuraudo_first','kuraudo'],['ch2_kumicho_first','kumicho']]) {
  for(const rows of paths(id,state(3,'daily',{[char]:true}))) {
    assert.doesNotMatch(rows.map(r=>r.text||'').join('\n'),/はじめまして|初めまして|見ねえ顔|逢縁といいます|俺は神崎/,`${id}: already met`);
  }
}
for(const id of ['ch1_adam_after_ch1','ch1_minto_after_ch1','ch1_naru_after_return','ch2_kumicho_after_ch2']) {
  const expected=paths(id,state(3));
  assert.deepEqual(paths(id+'_firstshop',state(3)),expected,`${id}: old ID reaches same familiar aftermath, rewards once`);
}
// Every newly authored context condition must name its tournament and both local branches.
for(const scene of Object.values(DB.dialogues)) {
  function validate(node) {
    if(!node || typeof node!=='object')return;
    if(node.condition_type==='tournament_finished') {
      assert(Number.isInteger(node.tournament_chapter) && node.tournament_chapter>0,scene.dialogue_id);
      assert(scene.branches?.[node.next_true]?.length && scene.branches?.[node.next_false]?.length,scene.dialogue_id);
    }
    Object.values(node).forEach(validate);
  }
  validate(scene);
}
console.log(`PASS: shared tournament context chapters 1–5; ${count} dialogue paths, effects and familiar aftermath aliases`);
