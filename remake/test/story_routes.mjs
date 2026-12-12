import assert from 'node:assert/strict';
import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
const routes = JSON.parse(fs.readFileSync(new URL('data/story_routes.json', root)));
const source = fs.readFileSync(new URL('remake/js/core/story-routes.js', root), 'utf8');
const {selectStoryEvening, selectStoryEnding, selectPostEndingConflict, canReadOptionalStory, CONFLICT_REACTION_ORDER} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const sceneData = new Map(fs.readdirSync(new URL('data/dialogue/', root)).filter(f => f.endsWith('.json'))
  .flatMap(f => JSON.parse(fs.readFileSync(new URL(`data/dialogue/${f}`, root))).dialogues || []).map(s => [s.dialogue_id, s]));
const scenes = new Set(sceneData.keys());
const hasSceneControl = row => row.type && row.type !== 'sfx';
const all = routes.heroine_ids;
const context = {present: all, accepted: all};
assert.equal(selectStoryEvening(routes, {chapter: 4, affinity: Object.fromEntries(all.map(id => [id, 100]))}, context).kind, 'rest');
for (const id of all) {
  const state = {chapter: 4, lovers: [id], flags: {}};
  const ctx = {...context, selected: id};
  assert.equal(selectStoryEvening(routes, state, ctx).kind, 'date');
  assert.equal(selectStoryEvening(routes, state, {...ctx, present: []}).kind, 'rest');
  assert.equal(selectStoryEvening(routes, state, {...ctx, accepted: []}).kind, 'rest');
  assert.equal(selectStoryEvening(routes, state, {...ctx, unresolved: [id]}).kind, 'rest');
  assert.equal(selectStoryEvening(routes, {...state, flags: {_story_shuraba_unresolved: true}}, ctx).kind, 'rest');
  // 共通の賄い（ending.normal）は置き換えず、読んでからその人の後日談へ進む（全体講評 S11・STK11）。
  assert.deepEqual(selectStoryEnding(routes, state, ctx),
    [routes.ending.start, routes.ending.normal, routes.romance[id].epilogue, routes.ending.daily]);
  assert.deepEqual(selectStoryEnding(routes, state, {...ctx, present: []}),
    [routes.ending.start, routes.ending.normal, routes.ending.daily]);
  assert.deepEqual(selectStoryEnding(routes, {...state, flags: {_story_shuraba_unresolved: true}}, ctx),
    [routes.ending.start, routes.ending.normal, routes.ending.daily]);
  assert.equal(selectPostEndingConflict(routes, state, ctx).kind, 'none');
}
assert.equal(selectStoryEvening(routes, {chapter: 3, lovers: ['ageha']}, {...context, selected: 'ageha'}).kind, 'rest');
// 修羅場の反応は、弱い怒りから強い怒りへの固定順（2026-12-03 オーナー決定・Issue #4690）。恋人になった順には左右されない。
// その場にいる恋人だけを、この順で読む。participants・unresolved・talks は恋人になった順のまま。
const reactionOrder = ['rio', 'mashiro', 'noor', 'samechan', 'minto', 'ageha', 'hiyori', 'tsumugi'];
assert.deepEqual([...CONFLICT_REACTION_ORDER], reactionOrder);
assert.deepEqual([...reactionOrder].sort(), [...all].sort(), 'every heroine has a place in the order');
for (let mask = 0; mask < 1 << all.length; mask++) {
  const chosen = all.filter((_, i) => mask & (1 << i));
  if (chosen.length < routes.conflict.minimum_present_lovers) continue;
  for (const lovers of [chosen, [...chosen].reverse()]) {
    const result = selectPostEndingConflict(routes, {lovers}, {present: [...all, 'steve']});
    assert.equal(result.kind, 'conflict', chosen.join());
    assert.deepEqual(result.participants, lovers, 'the recorded order stays the lovers order');
    assert.deepEqual(result.scenes, [routes.conflict.open,
      ...reactionOrder.filter(id => chosen.includes(id)).map(id => routes.romance[id].conflict),
      routes.conflict.close, routes.conflict.pending_ending], `${lovers.join()}: present lovers only, in the fixed order`);
    assert.deepEqual(result.talks, lovers.map(id => routes.romance[id].talk), 'talks keep the lovers order');
  }
}
for (let n = 2; n <= all.length; n++) {
  const lovers = all.slice(0, n);
  const state = {chapter: 4, lovers};
  assert.equal(selectStoryEvening(routes, state, context).kind, 'overlap');
  const result = selectPostEndingConflict(routes, state, context);
  assert.equal(result.kind, 'conflict');
  assert.deepEqual(result.participants, lovers);
  assert.equal(result.scenes.length, n + 3);
  assert.deepEqual(result.scenes.slice(1, n + 1), reactionOrder.filter(id => lovers.includes(id)).map(id => routes.romance[id].conflict),
    'reactions in the fixed order');
  assert.deepEqual(result.unresolved, lovers);
  assert.deepEqual(result.talks, lovers.map(id => routes.romance[id].talk), 'one talk per hurt lover, in order');
  result.scenes.forEach(id => assert.ok(scenes.has(id), id));
  assert.equal(selectStoryEvening(routes, state, {present: [lovers[0]]}).kind, 'rest');
  assert.deepEqual(selectStoryEnding(routes, state, context), [routes.ending.start, routes.ending.normal, routes.ending.daily]);
  assert.equal(selectPostEndingConflict(routes, state, {present: [lovers[0]]}).kind, 'pending');

  const tokyo = {chapter: 3, lovers};
  const before = structuredClone(tokyo);
  const near = selectStoryEvening(routes, tokyo, {present: [...all, 'steve']});
  assert.equal(near.kind, 'near_conflict');
  assert(!near.participants.includes('ageha'), 'ageha only rejoins after Tokyo');
  assert.equal(near.unresolved, undefined, 'the joke must not settle the relationship dispute');
  const nearLines = near.scenes.flatMap(id => sceneData.get(id).lines);
  assert(nearLines.some(row => row.speaker === 'steve'));
  assert(!nearLines.some(row => row.flag === '_story_shuraba_unresolved'));
  assert.deepEqual(tokyo, before);
  assert.equal(selectStoryEvening(routes, tokyo, context).kind, 'overlap', 'no absent Steve');
  assert(!selectStoryEnding(routes, tokyo, context).includes(routes.conflict.open));
}
const pair = {chapter: 4, lovers: ['minto', 'rio']};
assert.equal(selectStoryEvening(routes, pair, {present: ['minto', 'rio', 'steve']}).kind, 'overlap', 'no Tokyo gag in Dubai');
const partial = selectPostEndingConflict(routes, {...pair, lovers: all}, {present: ['minto', 'rio', 'steve']});
assert.deepEqual(partial.participants, ['minto', 'rio'], 'only present lovers confront him');
assert(!partial.scenes.flatMap(id => sceneData.get(id).lines).some(row => row.speaker === 'steve'), 'no comic interruption after the ending');
// #1716: 各人の反応ははじめの個別の返答で閉じる。話し直しは一人ずつで、許しや未解決の解除を決めない。
// 縦画面のスチルの表示命令（portrait_only の show_cg / hide_cg。#4690）は台詞ではないので除いて見る。
for (const id of all) {
  const reply = sceneData.get(routes.romance[id].conflict).lines.filter(row => !row.portrait_only).at(-1);
  assert.equal(reply.speaker, 'hajime', id);
  const talk = sceneData.get(routes.romance[id].talk)?.lines;
  assert.ok(talk, `${id} talk`);
  assert(talk.some(row => row.speaker === id) && talk.some(row => row.speaker === 'hajime'), id);
  assert(!talk.some(row => hasSceneControl(row) || row.flag || ['steve', ...all.filter(x => x !== id)].includes(row.speaker)), id);
}
assert(!sceneData.get(routes.romance.hiyori.conflict).lines.some(row => row.text?.includes('付き合おう')), 'hiyori quotes her real confession');
assert.equal(selectPostEndingConflict(routes, {lovers: [], flags: {_story_shuraba_unresolved: true}}).kind, 'pending');
assert.equal(selectPostEndingConflict(routes, {}, context).kind, 'none');
assert.deepEqual(selectPostEndingConflict(routes, {}, context).talks, []);
// IR32: 先に修羅場を済ませた恋人（context.unresolved）は反応を繰り返さず、話し直しの決意と一人ずつの話し直しだけ。
{
  const done = selectPostEndingConflict(routes, {lovers: ['minto', 'rio'], flags: {_story_shuraba_unresolved: true}},
    {present: [], unresolved: ['minto', 'rio']});
  assert.deepEqual([done.kind, done.scenes, done.unresolved, done.talks],
    ['pending', [routes.conflict.pending_ending], ['minto', 'rio'], [routes.romance.minto.talk, routes.romance.rio.talk]]);
  const more = selectPostEndingConflict(routes, {lovers: ['minto', 'rio', 'ageha']}, {present: ['rio', 'ageha'], unresolved: ['minto']});
  assert.deepEqual(more.participants, ['rio', 'ageha']);
  assert.deepEqual(more.unresolved, ['minto', 'rio', 'ageha'], 'earlier hurt lovers stay unresolved first');
  assert.deepEqual(more.talks, ['minto', 'rio', 'ageha'].map(id => routes.romance[id].talk));
}
assert.equal(selectStoryEvening(routes, {chapter: 4, lovers: ['rio', 'rio', 'unknown']}, {present: ['rio']}).kind, 'rest');
assert.equal(selectStoryEvening(routes, {}).kind, 'rest');
const mintoCall = 'ch3_minto_small_lies';
const heard = {completedScenes: ['ch3_double_apple_incident', 'confession_minto']};
assert(!canReadOptionalStory(routes, {contacts: ['minto'], affinity: {minto: 100}}, mintoCall));
assert(!canReadOptionalStory(routes, {}, mintoCall, heard));
assert(canReadOptionalStory(routes, {contacts: ['minto']}, mintoCall, heard));
assert(!canReadOptionalStory(routes, {}, 'ch3_cigarman_trace', {completedScenes: ['ch3_cigarman_rumor']}));
assert(!canReadOptionalStory(routes, {}, 'unknown'));
// #3081: 第4章のヌールの物語は既存カフェに登録し、該当する段階を読む前に公開しない。
{
  const ids = routes.chapters['4'].optional.filter(id => id.startsWith('ch4_noor_story_'));
  assert.equal(ids.length, 16);
  for (const id of ids) {
    assert(scenes.has(id), id);
    const [stage] = routes.optional_requirements[id]?.seen || [];
    assert(stage?.startsWith('ch4_noor_'), id);
    assert(!canReadOptionalStory(routes, {}, id));
    assert(canReadOptionalStory(routes, {}, id, {completedScenes: [stage]}));
  }
}
// #3468 D案: ヌール×ファーリスの本場面と後日の一言も、カフェ・オアシスの任意場面として登録する（実行時の判定は ch4-desert-progress.js）。
{
  const ids = ['ch4_noor_faris_seat', 'ch4_noor_faris_seat_again'];
  assert.deepEqual(routes.chapters['4'].optional.filter(id => id.startsWith('ch4_noor_faris_')), ids);
  for (const id of ids) assert(scenes.has(id), id);
  assert.deepEqual(routes.optional_requirements[ids[0]].seen, ['ch4_noor_meet']);
  assert.deepEqual(routes.optional_requirements[ids[1]].seen, [ids[0]]);
}

// --- #1176 GAP 3-B: 第3章の任意場面・前夜の配線（ch3-story-wiring.js）。ブラウザ不要の純粋ロジック。
const wiring = await import(new URL('remake/js/chapters/ch3-story-wiring.js', root));
const {newState} = await import(new URL('remake/js/core/state.js', root));
const progress = await import(new URL('remake/js/chapters/ch3-progress.js', root));
const clock = await import(new URL('remake/js/core/tokyo-clock.js', root));
const tokyoDefs = JSON.parse(fs.readFileSync(new URL('data/tokyo_visits.json', root)));
const fileScenes = file => new Set(JSON.parse(fs.readFileSync(new URL(`data/dialogue/${file}.json`, root))).dialogues.map(s => s.dialogue_id));
{
  // 台本のロード対象: routes の任意8場面と、第3章で再生しうる前夜の場面がすべて実在するファイルに載っている。
  const optional = routes.chapters['3'].optional;
  assert.deepEqual(Object.keys(wiring.CH3_OPTIONAL_SCENES).sort(), [...optional].sort());
  const loaded = new Map(Object.entries(wiring.CH3_STORY_DIALOGUE_FILES).flatMap(([file, ids]) => ids.map(id => [id, file])));
  for (const id of optional) {
    assert.equal(loaded.get(id), wiring.CH3_OPTIONAL_SCENES[id].file, id);
    assert(fileScenes(wiring.CH3_OPTIONAL_SCENES[id].file).has(id), `${id} is not in ${wiring.CH3_OPTIONAL_SCENES[id].file}`);
  }
  const eveningIds = [routes.near_conflict.open, routes.near_conflict.close, routes.near_conflict.overlap,
    ...all.filter(id => routes.romance[id].date_min_chapter <= 3).flatMap(id => [routes.romance[id].date, routes.romance[id].near_conflict])];
  for (const id of eveningIds) assert(loaded.has(id), `${id} is not loaded by chapter 3`);
  assert(!loaded.has(routes.romance.ageha.date), 'ageha date is chapter 4');
  for (const [file, ids] of Object.entries(wiring.CH3_STORY_DIALOGUE_FILES)) for (const id of ids) assert(fileScenes(file).has(id), `${id} missing in ${file}`);
  // 前夜デートは報酬・フラグを持たない。分岐は選択と、東京前夜／ドバイ前夜の帰り道を分ける大会の終了判定だけ（#1895）。
  for (const id of all) {
    const dateLines = [...sceneData.get(routes.romance[id].date).lines, ...Object.values(sceneData.get(routes.romance[id].date).branches || {}).flat()];
    assert(dateLines.every(row => !hasSceneControl(row) || row.type === 'choice'
      || ((row.type === 'show_cg' || row.type === 'hide_cg') && row.portrait_only === true) // 縦画面のスチルは見せるだけ（報酬・フラグなし。#4468 X3）
      || (row.type === 'condition' && row.condition_type === 'tournament_finished')), 'eve date must not apply rewards or flags');
    assert(!dateLines.some(row => row.stats || row.money || row.affinity || row.flag), `${id} date must not apply rewards or flags`);
  }
}
const tokyo = () => {
  const value = newState();
  Object.assign(value, {chapter: 2, day: 25, phase: 'cleared', lovers: [], contacts: ['sumi']});
  value.flags = {_ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true, _ch2_tournament: {stage: 'complete'}};
  assert(progress.advanceToChapterThree(value));
  // 出発前の準備3日（VOL02）を過ごした出発の朝。東京DAY1は従来どおり通算29日。
  value.day += 3;
  assert(progress.departChapterThree(value));
  value.flags._ch3_intro.routeVersion = 2; // 場面カードの東京（作業中の旧セーブの行程）を確かめる
  return value;
};
const readUntil = (value, sceneId) => {
  while (progress.chapterThreeScenes(value)[value.flags._ch3_intro.stage]?.id !== sceneId) {
    const scene = progress.chapterThreeScenes(value)[value.flags._ch3_intro.stage];
    assert(scene, `no scene ${sceneId}`);
    while (progress.chapterThreeFreeTime(value)) progress.completeChapterThreeFreeTime(value, progress.chapterThreeFreeTime(value).id);
    assert(progress.completeChapterThreeScene(value, scene.id), scene.id);
  }
};
const offered = (value) => wiring.availableOptionalScenes(routes, value).map(scene => scene.id);
{
  // 任意場面: 必須の進行と実際の記録だけが条件。好感度や所在から読めるようにしない。
  const value = tokyo();
  value.affinity = Object.fromEntries(all.map(id => [id, 100]));
  assert.deepEqual(offered(value), [], 'nothing before arrival');
  readUntil(value, 'ch3_mukai_intro');
  assert.deepEqual(offered(value), ['ch3_cigarman_rumor', 'ch3_mashiro_play_1']);
  readUntil(value, 'ch3_rest_before_recovery');
  assert(wiring.chapterThreeCompletedScenes(value).includes('ch3_double_apple_incident'));
  assert(!offered(value).includes('ch3_minto_small_lies'), 'no confession record: max affinity and a contact are not enough');
  value.contacts.push('minto');
  assert(!offered(value).includes('ch3_minto_small_lies'));
  const friend = structuredClone(value); friend.flags._friend_minto = true;
  assert(offered(friend).includes('ch3_minto_small_lies'), 'a declined confession was still heard');
  value.lovers.push('minto');
  assert.equal(offered(value)[0], 'ch3_minto_small_lies');
  assert(offered(value).includes('ch3_mashiro_practice'), 'practice follows the other-shop scene');
  assert(!offered(value).includes('ch3_mashiro_play_2'));
  const pos = {stage: value.flags._ch3_intro.stage, day: value.day, slot: value.slot, phase: value.phase};
  const closed = structuredClone(value.tokyoVisits);
  wiring.commitOptionalRead(value, 'ch3_mashiro_play_1');
  assert.equal(value.flags._ch3_read_ch3_mashiro_play_1, true);
  assert(!offered(value).includes('ch3_mashiro_play_1'), 'read once only');
  assert(offered(value).includes('ch3_mashiro_play_2'));
  assert.deepEqual({stage: value.flags._ch3_intro.stage, day: value.day, slot: value.slot, phase: value.phase}, pos, 'optional reads leave progress alone');
  assert.deepEqual(value.tokyoVisits, closed, 'optional reads leave the free-time windows alone');
  assert(!offered(value).includes('ch3_emil_workshop') && !offered(value).includes('ch3_cigarman_trace'));
  value.met.emil = true;
  assert(offered(value).includes('ch3_emil_workshop'), 'met judge may host the workshop');
  assert(!offered(value).includes('ch3_cigarman_trace'), 'needs the national result');
  value.flags._ch3_tournament_won = true;
  assert(wiring.chapterThreeCompletedScenes(value).includes('ch3_national_result'));
  value.flags._ch3_read_ch3_cigarman_rumor = true;
  assert(offered(value).includes('ch3_cigarman_trace'));
  assert.deepEqual(wiring.availableOptionalScenes(routes, {...value, chapter: 4}), []);
}
{
  // RLS10: 裏口の大きな影は、客席の噂話を読んだ後の大会前に一度だけ。正体を告げず、手元の癖も出さない（2026-10-30 オーナー決定）。
  const value = tokyo();
  readUntil(value, 'ch3_mukai_intro');
  assert(!offered(value).includes('ch3_cigarman_shadow'), 'needs the rumor first');
  wiring.commitOptionalRead(value, 'ch3_cigarman_rumor');
  assert(offered(value).includes('ch3_cigarman_shadow'));
  wiring.commitOptionalRead(value, 'ch3_cigarman_shadow');
  assert(!offered(value).includes('ch3_cigarman_shadow'), 'read once only');
  const shadow = sceneData.get('ch3_cigarman_shadow').lines.map(line => line.text || '').join('\n');
  assert.doesNotMatch(shadow, /正体|僕が、?シガーマン|角を|内側に向け|大会|味覚|舌/, 'no reveal, no hand tell, no tournament or taste');
}
{
  // MST01: ましろのスターサインティー。はじめのおひつじ座は作れない日の後・味が戻る前だけ、ましろのいて座は味の会話の後・前夜の前だけ。
  // 占い師ではない（当てない・意味を借りる）。味の回復の理由にしない。
  const value = tokyo();
  readUntil(value, 'ch3_rest_before_recovery');
  assert(!offered(value).includes('ch3_mashiro_star_tea'), 'not before the day he could not make one');
  readUntil(value, 'ch3_daily_cup_1');
  assert(offered(value).includes('ch3_mashiro_star_tea'));
  readUntil(value, 'ch3_abyss_recovery');
  assert(!offered(value).includes('ch3_mashiro_star_tea'), 'closed once the taste has come back');
  assert(!offered(value).includes('ch3_mashiro_star_tea_arrow'), 'the arrow waits for the taste conversation');
  readUntil(value, 'ch3_volk_first');
  assert(offered(value).includes('ch3_mashiro_star_tea_arrow'));
  wiring.commitOptionalRead(value, 'ch3_mashiro_star_tea_arrow');
  assert(!offered(value).includes('ch3_mashiro_star_tea_arrow'), 'read once only');
  const late = tokyo();
  readUntil(late, 'ch3_tournament_eve');
  assert(offered(late).includes('ch3_mashiro_star_tea_arrow'));
  progress.completeChapterThreeScene(late, 'ch3_tournament_eve');
  assert(!offered(late).includes('ch3_mashiro_star_tea_arrow'), 'closed after the eve');
  for (const id of ['ch3_mashiro_star_tea', 'ch3_mashiro_star_tea_arrow']) {
    const lines = sceneData.get(id).lines, text = lines.map(line => line.text || '').join('\n');
    assert.match(text, /占い/, `${id}: says she is not telling fortunes`);
    assert.match(text, /意味/, `${id}: borrows the meaning`);
    assert.doesNotMatch(text, /治|戻った|回復/, `${id}: the tea is not the reason the taste returns`);
    assert(lines.some(row => row.type === 'apply' && row.affinity?.mashiro > 0), id);
  }
  assert.match(sceneData.get('ch3_mashiro_star_tea').lines.map(line => line.text || '').join(''), /四月八日[\s\S]*おひつじ座[\s\S]*四月十三日/);
  assert.match(sceneData.get('ch3_mashiro_star_tea_arrow').lines.map(line => line.text || '').join(''), /いて座[\s\S]*十二月七日/);
}
{
  // RLS10: 猫のラテ（ムカイさん）は二日目の会場の下見の後、大会前に一度。大会・味覚に触れない。
  const value = tokyo();
  readUntil(value, 'ch3_mukai_intro');
  assert(!offered(value).includes('ch3_mukai_latte_cat'), 'not on the day the latte photo is first seen');
  readUntil(value, 'ch3_individuality_doubt');
  assert(!offered(value).includes('ch3_mukai_latte_cat'), 'not before the venue preview is read');
  readUntil(value, 'ch3_tokyo_shop_gap');
  assert(offered(value).includes('ch3_mukai_latte_cat'));
  wiring.commitOptionalRead(value, 'ch3_mukai_latte_cat');
  assert(!offered(value).includes('ch3_mukai_latte_cat'), 'read once only');
  assert(offered(value).includes('ch3_mukai_no_hat'), 'the hatless day follows the latte');
  wiring.commitOptionalRead(value, 'ch3_mukai_no_hat');
  assert(!offered(value).includes('ch3_mukai_no_hat'));
  assert.doesNotMatch(sceneData.get('ch3_mukai_no_hat').lines.map(line => line.text || '').join('\n'), /シガーマン|大会|味覚|舌/);
  const latte = sceneData.get('ch3_mukai_latte_cat').lines;
  assert(latte.filter(line => line.speaker === 'mukai_master').length >= 5, 'Mukai speaks');
  assert.doesNotMatch(latte.map(line => line.text || '').join('\n'), /大会|味覚|舌|屋根裏|鍵/);
}
{
  // RLS10: パン屋の紙袋（はじめと綾取の友情）は煙幕の初訪問の後、大会前に一度。ましろ・大会の策・嘘つきの話に触れない。
  const value = tokyo();
  readUntil(value, 'ch3_naru_work');
  assert(!offered(value).includes('ch3_ayatori_bakery'), 'not before the first Enmaku visit');
  readUntil(value, 'ch3_ayatori_mukai_visit');
  assert(offered(value).includes('ch3_ayatori_bakery'));
  wiring.commitOptionalRead(value, 'ch3_ayatori_bakery');
  assert(!offered(value).includes('ch3_ayatori_bakery'), 'read once only');
  const bakery = sceneData.get('ch3_ayatori_bakery').lines.map(line => line.text || '').join('\n');
  assert.doesNotMatch(bakery, /ましろ|大会|最初の一口|嘘つき|味覚|舌/, 'friendship only');
}
{
  // #1930: ましろの告白の入口。任意4場面の読了だけが条件で、好感度・面識からは開かない。返事で着地したら出さない。
  const entry = await import(new URL('remake/js/chapters/ch3-romance-entry.js', root));
  const value = tokyo();
  value.affinity = Object.fromEntries(all.map(id => [id, 100]));
  value.met.mashiro = true;
  readUntil(value, 'ch3_double_apple_incident');
  assert(!offered(value).includes('confession_mashiro'), 'max affinity alone does not open the confession');
  for (const id of ['ch3_mashiro_play_1', 'ch3_mashiro_play_2', 'ch3_mashiro_play_3']) wiring.commitOptionalRead(value, id);
  assert(!offered(value).includes('confession_mashiro'), 'needs the practice scene too');
  readUntil(value, 'ch3_rest_before_recovery');
  wiring.commitOptionalRead(value, 'ch3_mashiro_practice');
  assert(offered(value).includes('confession_mashiro'), 'four optional scenes open the confession');
  const confession = sceneData.get('confession_mashiro');
  const targets = confession.lines.find(row => row.type === 'choice').choices.map(choice => choice.next_id);
  assert.deepEqual(targets, ['confession_mashiro_accept', 'confession_mashiro_reject']);
  assert.equal(sceneData.get('confession_mashiro_accept').metadata.set_romance, 'mashiro');
  for (const id of targets) assert(wiring.CH3_STORY_DIALOGUE_FILES.confession.includes(id), `${id} loaded with the confession`);
  assert.equal(entry.confessionAnswer(['confession_mashiro', 'confession_mashiro_reject'], 'mashiro'), 'confession_mashiro_reject');
  assert.equal(entry.confessionAnswer(['confession_mashiro'], 'mashiro'), null, 'no answer when the choice was not reached');
  assert(!offered({...value, lovers: [...value.lovers, 'mashiro']}).includes('confession_mashiro'), 'lover already landed');
  assert(!offered({...value, flags: {...value.flags, _friend_mashiro: true}}).includes('confession_mashiro'), 'friend already landed');
  for (const key of ['bond_q1_mashiro', 'bond_q2_mashiro']) {
    const answer = n => ({...value, romanceChoices: {[key]: {char: 'mashiro', value: n}}});
    assert(!offered(answer(0)).includes('confession_mashiro'), `${key}: friendship closes the tea confession`);
    assert(offered(answer(1)).includes('confession_mashiro'), `${key}: a romantic answer keeps it open`);
  }
  assert(!offered({...value, finales: {mashiro: {route: 'friend'}}}).includes('confession_mashiro'), 'friend finale without legacy answer');
  wiring.commitOptionalRead(value, 'confession_mashiro');
  assert(!offered(value).includes('confession_mashiro'), 'read once only');
  // あげは（#1988）: 第3章の後日談を読み終え、♥3の分岐で恋愛寄り・♥5の保存だけ。未回答・友情・♥4・着地済み・第4章では出さない。
  const romance = {bond_q1_ageha: {char: 'ageha', value: 1, day: 20}};
  // STK23: 再会は帰郷した夜（優勝2日後）。第3章はその夜で終わる。
  const cleared = {chapter: 3, lovers: [], flags: {_ch3_cleared: true, _ch3_aftermath: {version: 4, winDay: 42, stage: 7}},
    romanceChoices: romance, affinity: {ageha: 66}, day: 44, slot: 1};
  assert.equal(entry.agehaConfessionDue(cleared), true);
  assert.equal(entry.agehaConfessionDue({...cleared, flags: {}}), false, 'not before the reunion');
  assert.equal(entry.agehaConfessionDue({...cleared, romanceChoices: {}}), false, 'no ♥3 answer: no confession');
  assert.equal(entry.agehaConfessionDue({...cleared, romanceChoices: {bond_q1_ageha: {char: 'ageha', value: 0, day: 20}}}), false, 'friendship answer');
  assert.equal(entry.agehaConfessionDue({...cleared, romanceChoices: {bond_q1_ageha: {char: 'minto', value: 1, day: 20}}}), false, 'another character\'s answer');
  assert.equal(entry.agehaConfessionDue({...cleared, affinity: {ageha: 65}}), false, '♥4 is not enough');
  assert.equal(entry.agehaConfessionDue({...cleared, affinity: {}}), false, 'max affinity is required even on the romance route');
  assert.equal(entry.agehaConfessionDue({...cleared, lovers: ['ageha']}), false);
  assert.equal(entry.agehaConfessionDue({...cleared, flags: {...cleared.flags, _friend_ageha: true}}), false);
  assert.equal(entry.agehaConfessionDue({...cleared, chapter: 4}), false);
  assert.equal(entry.AGEHA_ROUTE_CHOICE, 'bond_q1_ageha');
  // 告白は再会（帰郷した夜）の翌日の昼。進んだ時計は戻さず、条件を満たさない保存の時計には触れない。
  const timed = structuredClone(cleared);
  assert.equal(entry.beginAgehaConfessionDay(timed), true);
  assert.deepEqual([timed.day, timed.slot], [45, 0]);
  assert.equal(entry.beginAgehaConfessionDay(timed), false, 'idempotent');
  const late = {...structuredClone(cleared), day: 47, slot: 1};
  assert.equal(entry.beginAgehaConfessionDay(late), false);
  assert.deepEqual([late.day, late.slot], [47, 1], 'never rewinds');
  const friend = {...structuredClone(cleared), romanceChoices: {}};
  assert.equal(entry.beginAgehaConfessionDay(friend), false);
  assert.equal(friend.day, 44);
  assert.equal(sceneData.get('confession_ageha_accept').metadata.set_romance, 'ageha');
  for (const id of entry.AGEHA_CONFESSION_SCENES) assert(sceneData.get(id)?.lines?.length, id);
}
{
  // #3468 G案: ムカイさん×針間ヨル。mukaiの二日目の後、ヨルと面識がある時に mukai で一度だけ。
  const value = tokyo();
  const playlist = v => offered(v).includes('ch3_mukai_yoru_playlist');
  readUntil(value, 'ch3_mukai_intro');
  value.met.yoru = true;
  assert(!playlist(value), 'not before the second day at mukai');
  readUntil(value, 'ch3_rest_before_recovery');
  assert(playlist(value));
  assert(!playlist({...value, met: {}}), 'needs to have met yoru');
  assert.deepEqual(wiring.CH3_OPTIONAL_SCENES.ch3_mukai_yoru_playlist.location, 'mukai');
  wiring.commitOptionalRead(value, 'ch3_mukai_yoru_playlist');
  assert(!playlist(value), 'read once');
  const lines = sceneData.get('ch3_mukai_yoru_playlist').lines;
  assert(!lines.some(hasSceneControl), 'no affinity, stats, memory or flag rows');
  assert(lines.some(row => row.speaker === 'yoru') && lines.some(row => row.speaker === 'mukai_master'));
}
{
  // ひよりの tokyo_contact（#1434 決定B）: 仕事の相談を読んだ面識・連絡先のある相手だけ。恋人は要らず、東京に来ている間は出さない。
  const value = tokyo();
  readUntil(value, 'ch3_mukai_intro');
  value.met.hiyori = true; value.contacts.push('hiyori');
  assert(!offered(value).includes('hiyori_tokyo_contact'), 'needs the work talk');
  value.flags._hiyori_work_talk_done = true;
  assert(wiring.chapterThreeCompletedScenes(value).includes('hiyori_work_talk'));
  assert(offered(value).includes('hiyori_tokyo_contact'), 'a friend can call; no lover or meeting required');
  assert(!offered({...value, contacts: ['sumi']}).includes('hiyori_tokyo_contact'), 'needs the contact');
  assert(!offered({...value, met: {}}).includes('hiyori_tokyo_contact'), 'needs to have met');
  const visiting = structuredClone(value);
  visiting.tokyoVisits.plans.push({id: 'tokyo.hiyori.x', characterId: 'hiyori', status: 'staying', arrivalDay: value.day, returnDay: value.day + 2});
  assert(!offered(visiting).includes('hiyori_tokyo_contact'), 'no remote call while she is in Tokyo');
  wiring.commitOptionalRead(value, 'hiyori_tokyo_contact');
  assert.equal(value.flags._ch3_read_hiyori_tokyo_contact, true);
  assert(!offered(value).includes('hiyori_tokyo_contact'), 'read once only');
  // route.events と寄り道の既読を一本化する: 同じフラグで「既読」になる。
  const hiyoriRoute = JSON.parse(fs.readFileSync(new URL('data/dialogue/hiyori.json', root))).route;
  assert.equal(hiyoriRoute.events.find(e => e.id === 'tokyo_contact').flag, wiring.optionalReadFlag('hiyori_tokyo_contact'));
}
{
  // #2026: ヴォルクの再訪は初来店の後に second→third→fourth の順。思い出・能力・好感度は台本の行で付く。
  const value = tokyo();
  readUntil(value, 'ch3_volk_first');
  value.met.volk = true;
  assert(!offered(value).some(id => id.startsWith('ch3_volk_')), 'no revisit before the first visit');
  readUntil(value, 'ch3_strategy');
  assert(offered(value).includes('ch3_volk_second'));
  assert(!offered(value).includes('ch3_volk_third') && !offered(value).includes('ch3_volk_fourth'));
  assert(!offered({...value, met: {}}).includes('ch3_volk_second'), 'needs to have met volk');
  wiring.commitOptionalRead(value, 'ch3_volk_second');
  assert.deepEqual(offered(value).filter(id => id.startsWith('ch3_volk_')), ['ch3_volk_third']);
  wiring.commitOptionalRead(value, 'ch3_volk_third');
  assert.deepEqual(offered(value).filter(id => id.startsWith('ch3_volk_')), ['ch3_volk_fourth']);
  wiring.commitOptionalRead(value, 'ch3_volk_fourth');
  assert(!offered(value).some(id => id.startsWith('ch3_volk_')), 'each revisit is read once');
  const lines = id => sceneData.get(id).lines;
  assert(lines('ch3_volk_second').some(row => row.type === 'remember' && row.memory_id === 'volk_conditions'));
  assert(lines('ch3_volk_fourth').some(row => row.type === 'remember' && row.memory_id === 'volk_update'));
  for (const id of ['ch3_volk_second', 'ch3_volk_third', 'ch3_volk_fourth']) {
    assert(lines(id).some(row => row.type === 'apply' && row.affinity?.volk > 0 && Object.keys(row.stats || {}).length), id);
  }
}
{
  // #3468 F案: ヴォルク×スティーブ。初来店の後、二人と面識がある時に鉄の煙の挨拶→ Smoke & Glory の後日の一言。
  const value = tokyo();
  value.met.volk = value.met.steve = true;
  const pair = v => offered(v).filter(id => id.startsWith('ch3_rival_volk_steve'));
  readUntil(value, 'ch3_volk_first');
  assert.deepEqual(pair(value), [], 'not before the first visit to Iron Smoke');
  readUntil(value, 'ch3_strategy');
  assert.deepEqual(pair(value), ['ch3_rival_volk_steve_greeting']);
  assert.deepEqual(pair({...value, met: {volk: true}}), [], 'needs to have met steve');
  assert.deepEqual(pair({...value, met: {steve: true}}), [], 'needs to have met volk');
  const places = Object.fromEntries(['ch3_rival_volk_steve_greeting', 'ch3_rival_volk_steve_seat']
    .map(id => [id, wiring.CH3_OPTIONAL_SCENES[id].location]));
  assert.deepEqual(places, {ch3_rival_volk_steve_greeting: '鉄の煙', ch3_rival_volk_steve_seat: 'Smoke & Glory'});
  wiring.commitOptionalRead(value, 'ch3_rival_volk_steve_greeting');
  assert.deepEqual(pair(value), ['ch3_rival_volk_steve_seat']);
  wiring.commitOptionalRead(value, 'ch3_rival_volk_steve_seat');
  assert.deepEqual(pair(value), [], 'each is read once');
  for (const id of ['ch3_rival_volk_steve_greeting', 'ch3_rival_volk_steve_seat']) {
    assert(!sceneData.get(id).lines.some(hasSceneControl), `${id}: no affinity, stats, memory or flag rows`);
  }
}
{
  // #2026: つむぎの不調の通話。第2章の煙の線・水を読み、味が戻った後、つむぎが東京に来ていない間だけ。
  const value = tokyo();
  value.met.tsumugi = true; value.contacts.push('tsumugi');
  readUntil(value, 'ch3_abyss_recovery');
  assert(!offered(value).includes('ch3_tsumugi_slump'), 'needs the chapter-2 smoke-line scene');
  value.flags._ch2_read_ch2_tsumugi_color = true;
  assert(wiring.chapterThreeCompletedScenes(value).includes('ch2_tsumugi_color'));
  assert(offered(value).includes('ch3_tsumugi_slump'));
  assert(!offered({...value, contacts: ['sumi']}).includes('ch3_tsumugi_slump'), 'needs the contact');
  const early = tokyo();
  early.met.tsumugi = true; early.contacts.push('tsumugi'); early.flags._ch2_read_ch2_tsumugi_color = true;
  readUntil(early, 'ch3_rest_before_recovery');
  assert(!offered(early).includes('ch3_tsumugi_slump'), 'not while the taste is gone');
  const visiting = structuredClone(value);
  visiting.tokyoVisits.plans.push({id: 'tokyo.tsumugi.x', characterId: 'tsumugi', status: 'staying', arrivalDay: value.day, returnDay: value.day + 2});
  assert(!offered(visiting).includes('ch3_tsumugi_slump'), 'no video call while she is in Tokyo');
  wiring.commitOptionalRead(value, 'ch3_tsumugi_slump');
  assert(!offered(value).includes('ch3_tsumugi_slump'), 'read once only');
}
{
  // #2022: ましろとはmukai二日目の本編でLIMEを交換する（第5章のLIMEは連絡先が前提）。
  assert(sceneData.get('ch3_mukai_intro').lines.some(row => row.type === 'set_flag' && row.flag === '_lime_contact_mashiro'));
  // 味の会話は休みの日の配合メモの後、味覚が戻ってから。読むと好感度と熟練度が上がる。
  const value = tokyo();
  readUntil(value, 'ch3_rest_before_recovery');
  wiring.commitOptionalRead(value, 'ch3_mashiro_play_1');
  assert(!offered(value).includes('ch3_mashiro_black_tea'), 'not while the taste is gone');
  readUntil(value, 'ch3_abyss_recovery');
  assert(offered(value).includes('ch3_mashiro_black_tea'));
  assert(!offered({...value, flags: {...value.flags, _ch3_read_ch3_mashiro_play_1: false}}).includes('ch3_mashiro_black_tea'));
  const lesson = sceneData.get('ch3_mashiro_black_tea');
  assert.deepEqual(lesson.metadata.flavor_lesson, {black_tea: 1});
  for (const id of ['ch3_mashiro_play_1', 'ch3_mashiro_play_2', 'ch3_mashiro_play_3', 'ch3_mashiro_practice', 'ch3_mashiro_black_tea']) {
    assert(sceneData.get(id).lines.some(row => row.type === 'apply' && row.affinity?.mashiro > 0), `${id} raises Mashiro's affinity`);
  }
}
{
  // #3081: ましろの物語系は約束・練習・ブラックティーのあと、mukaiで一本ずつ。大会の言葉は足さない。
  const extras = [...wiring.MASHIRO_STORY_EXTRAS];
  assert.deepEqual(extras, ['ch3_mashiro_timer_side', 'ch3_mashiro_cup_warm', 'ch3_mashiro_glass_cloth',
    'ch3_mashiro_leaf_rest', 'ch3_mashiro_bench_tea', 'ch3_mashiro_toolbox', 'ch3_mashiro_doze', 'ch3_mashiro_heavy_room']);
  const value = tokyo();
  assert(!extras.some(id => offered(value).includes(id)), 'the existing visits stay ahead');
  for (const id of ['ch3_mashiro_play_3', 'ch3_mashiro_practice', 'ch3_mashiro_black_tea']) wiring.commitOptionalRead(value, id);
  assert.deepEqual(offered(value).filter(id => extras.includes(id)), [extras[0]]);
  for (const id of extras) {
    const place = wiring.CH3_OPTIONAL_SCENES[id];
    assert.equal(place.location, 'mukai', id);
    assert.equal(place.bg, 'bg_mukai_shop', id);
    assert.equal(place.file, 'ch3_mashiro', id);
    const text = sceneData.get(id).lines.map(row => row.text || '').join('');
    assert(!/大会|本番|いよいよ|明日|ましろさん|テツコ|ヤニ/.test(text), id);
    assert(sceneData.get(id).lines.some(row => row.type === 'apply' && row.affinity?.mashiro > 0), id);
    assert.deepEqual(offered(value).filter(item => extras.includes(item)), [id]);
    wiring.commitOptionalRead(value, id);
    assert.equal(value.flags[wiring.optionalReadFlag(id)], true);
    assert(!offered(value).includes(id), 'read once');
  }
  assert(!extras.some(id => offered(value).includes(id)));
}
{
  // 綾取とましろの任意場面: 煙幕の初訪問の後にましろ側、mukaiの客として来た後に綾取側。
  const value = tokyo();
  readUntil(value, 'ch3_ayatori_first');
  assert(!offered(value).some(id => id.startsWith('ch3_ayatori_mashiro_')), 'no childhood scenes before meeting ayatori');
  readUntil(value, 'ch3_ayatori_mukai_visit');
  assert(offered(value).includes('ch3_ayatori_mashiro_tea_tin'));
  assert(!offered(value).includes('ch3_ayatori_mashiro_soon_back'), 'ayatori talks after visiting mukai');
  readUntil(value, 'ch3_taste_return');
  assert(offered(value).includes('ch3_ayatori_mashiro_soon_back'));
}
{
  // #3468 H案: ましろ×ムカイさん。mukaiの二日目の後に棚整理、その後に札が残る後日の一言を一度ずつ。
  const value = tokyo();
  const shelf = v => offered(v).filter(id => id.startsWith('ch3_mashiro_mukai_'));
  readUntil(value, 'ch3_mukai_intro');
  assert.deepEqual(shelf(value), [], 'not before the second day at mukai');
  readUntil(value, 'ch3_rest_before_recovery');
  assert.deepEqual(shelf(value), ['ch3_mashiro_mukai_syrup_shelf'], 'the shelf comes before its follow-up');
  for (const id of ['ch3_mashiro_mukai_syrup_shelf', 'ch3_mashiro_mukai_shelf_tags']) {
    const place = wiring.CH3_OPTIONAL_SCENES[id];
    assert.deepEqual([place.file, place.location, place.bg], ['ch3_mashiro', 'mukai', 'bg_mukai_shop'], id);
    const lines = sceneData.get(id).lines;
    assert(!lines.some(hasSceneControl), `${id}: no affinity, stats, memory or flag rows`);
    assert(lines.some(row => row.speaker === 'mashiro') && lines.some(row => row.speaker === 'mukai_master'), id);
    assert(!/大会|優勝|本番|シガーマン|猫|写真|ましろさん|経費/.test(lines.map(row => row.text || '').join('')), id);
  }
  wiring.commitOptionalRead(value, 'ch3_mashiro_mukai_syrup_shelf');
  assert.deepEqual(shelf(value), ['ch3_mashiro_mukai_shelf_tags']);
  wiring.commitOptionalRead(value, 'ch3_mashiro_mukai_shelf_tags');
  assert.deepEqual(shelf(value), [], 'read once');
}
{
  // 前夜: location_contract どおり、実際に滞在中の人物と会う約束だけが根拠。
  const window = value => clock.tokyoTime(value, clock.TOKYO_FREE_TIMES.find(time => time.id === wiring.EVENING_WINDOW));
  const eve = (visitors, {lovers = visitors, met = ['steve'], status = 'staying', contacts = lovers} = {}) => {
    const value = tokyo();
    const start = value.flags._ch3_intro.startDay;
    Object.assign(value, {lovers: [...lovers], contacts: ['sumi', ...contacts], day: start + 12, slot: 1, phase: 'daily'});
    value.flags._ch3_intro.stage = progress.chapterThreeScenes(value).length;
    for (const who of met) value.met[who] = true;
    visitors.forEach(id => value.tokyoVisits.plans.push({id: `tokyo.${id}.${start + 11}`, characterId: id, status, met: true, dateDone: false,
      arrivalDay: start + 11, returnDay: start + 13, meetup: {id: 'd12-noon', day: start + 11, slot: 0}, date: {id: 'd13-night', day: start + 12, slot: 1}}));
    value.tokyoVisits.closedSlots.push('d12-noon');
    return value;
  };
  const pick = (value) => wiring.selectChapterThreeEvening(routes, value, tokyoDefs, window(value));
  let value = eve(['minto']);
  assert.equal(progress.chapterThreeFreeTime(value).id, wiring.EVENING_WINDOW);
  const date = pick(value);
  assert.equal(date.kind, 'date'); assert.deepEqual(date.scenes, ['tournament_date_minto']);
  assert.deepEqual(wiring.eveningRecord(date), {kind: 'date', participants: ['minto'], deferred: []});
  assert.equal(wiring.chapterThreeEveningContext(value, tokyoDefs, window(value)).unresolved.length, 0);
  assert.deepEqual(wiring.chapterThreeEveningContext(value, tokyoDefs, window(value)).present, ['minto', 'steve']);
  // 渡航予定だけ・好感度だけからは、到着も恋人も作らない。
  assert.equal(pick(eve(['minto'], {status: 'booked'})).kind, 'rest', 'booked but not arrived');
  assert.equal(pick(eve(['minto'], {lovers: []})).kind, 'rest', 'a friend is not a date');
  assert.equal(pick(eve(['minto'], {contacts: []})).kind, 'rest', 'no accepted invitation without a contact');
  value = eve(['minto']); value.flags._story_shuraba_unresolved = true;
  assert.equal(pick(value).kind, 'rest');
  value = eve([], {lovers: ['minto', 'rio']}); value.affinity = {minto: 100, rio: 100};
  assert.equal(pick(value).kind, 'rest', 'lovers who never arrived');
  // 二人以上が実際に同じ東京にいる前夜: スティーブに面識があれば茶化しで保留、なければ重なった予定。
  value = eve(['tsumugi', 'minto', 'ageha'], {lovers: ['minto', 'tsumugi', 'ageha']});
  const near = pick(value);
  assert.equal(near.kind, 'near_conflict');
  assert.deepEqual(near.participants, ['minto', 'tsumugi'], 'only lovers who actually arrived');
  assert.deepEqual(near.scenes, [routes.near_conflict.open, ...near.participants.map(id => routes.romance[id].near_conflict), routes.near_conflict.close]);
  assert(!near.participants.includes('ageha'));
  assert.deepEqual(wiring.eveningRecord(near).deferred, near.participants);
  assert.equal(near.unresolved, undefined);
  assert.equal(value.flags._story_shuraba_unresolved, undefined, 'the joke does not settle the dispute');
  value = eve(['tsumugi', 'minto'], {lovers: ['minto', 'tsumugi'], met: []});
  assert.equal(pick(value).kind, 'overlap', 'Steve has not been met');
  assert.deepEqual(pick(value).scenes, [routes.near_conflict.overlap]);
  // 仮置き: 東京在住のましろは、面識があればもう一人の恋人と並んで present になる。
  value = eve(['minto'], {lovers: ['minto', 'mashiro'], met: ['steve', 'mashiro']});
  assert.deepEqual(pick(value).participants, ['minto', 'mashiro']);
  assert.equal(pick(value).kind, 'near_conflict');
  assert.equal(pick(eve(['minto'], {lovers: ['minto', 'mashiro'], met: ['steve']})).kind, 'date', 'unmet Mashiro is not present');
  // 前夜の過ぎた朝（大会当日）は、滞在が終わっているので誰もいない。
  value = eve(['minto']); value.day += 1; value.slot = 0;
  assert.equal(pick(value).kind, 'rest');
}

// --- #1895: 第4章の前夜（ch4-story-wiring.js）と、前夜デートの帰り道。ブラウザ不要の純粋ロジック。
{
  const {tournamentFinished} = await import(new URL('remake/js/core/story-context.js', root));
  const ch4 = await import(new URL('remake/js/chapters/ch4-story-wiring.js', root));
  const ch4Progress = await import(new URL('remake/js/chapters/ch4-progress.js', root));
  const companion = await import(new URL('remake/js/core/overseas-companion.js', root));
  // 帰り道: 第3章の前夜（大会前）は mukai の裏口、第4章（第3章の大会後）は宿のロビー。あげはは第4章だけ。
  const eveTokyo = {chapter: 3, phase: 'daily'};
  const eveDubai = {chapter: 4, phase: 'daily'};
  for (const id of all) {
    const scene = sceneData.get(routes.romance[id].date);
    const stayLines = state => {
      const out = [];
      for (const row of scene.branches.stay) {
        if (row.type !== 'condition') { out.push(row.text); continue; }
        assert.equal(row.tournament_chapter, 3, id);
        out.push(...scene.branches[tournamentFinished(state, row.tournament_chapter) ? row.next_true : row.next_false].map(line => line.text));
      }
      return out.join('');
    };
    assert(!stayLines(eveDubai).includes('mukai'), `${id}: no mukai back door in Dubai`);
    assert(stayLines(eveDubai).includes('宿のロビー'), `${id}: back to the inn in Dubai`);
    if (routes.romance[id].date_min_chapter <= 3) assert(stayLines(eveTokyo).includes('mukaiの裏口'), `${id}: Tokyo eve keeps mukai`);
    else assert(!scene.branches.stay.some(row => row.type), `${id} only plays in Dubai`);
  }
  // 台本のロード対象: 第4章の前夜で再生しうる全員のデートと、重なった予定の保留が実在のファイルにある。
  const loaded = new Map(Object.entries(ch4.CH4_EVENING_DIALOGUE_FILES).flatMap(([file, ids]) => ids.map(id => [id, file])));
  for (const id of [...all.map(id => routes.romance[id].date), routes.near_conflict.overlap]) assert(loaded.has(id), `${id} is not loaded by chapter 4`);
  for (const [file, ids] of Object.entries(ch4.CH4_EVENING_DIALOGUE_FILES)) for (const id of ids) assert(fileScenes(file).has(id), `${id} missing in ${file}`);
  // 第3章を終えた保存から第4章へ進め、同行を選び、前夜（必須場面を読了）まで進めた保存。
  const dubaiEve = (lovers, pick, extra = {}) => {
    const value = newState();
    Object.assign(value, {chapter: 3, phase: 'cleared', day: 45, slot: 1, lovers});
    value.flags = {_ch3_cleared: true, _ch3_aftermath: {version: 2, winDay: 42, stage: 6}, _ch3_tournament_won: true};
    assert(ch4Progress.advanceToChapterFour(value));
    delete value.flags._ch4.routeVersion; // 旧行程（ドバイ5日）の前夜を組む
    assert(companion.chooseOverseasCompanion(value, pick));
    const p = value.flags._ch4;
    Object.assign(p, {part: 'eve', day: ch4Progress.CH4_EVE_DAY, stage: ch4Progress.CH4_PROLOGUE.length, firstDay: 1});
    for (const entry of ch4Progress.CH4_MANDATORY) p.read[entry.id] = true;
    for (const id of extra.arrived || []) p.read[routes.romance[id].arrival] = true;
    return value;
  };
  // あげは（date_min_chapter 4）は同行すれば第4章の前夜デートになる。第3章の東京前夜には出ない（上で確認済み）。
  let value = dubaiEve(['ageha'], 'ageha');
  assert.equal(ch4.selectChapterFourEvening(routes, value).kind, 'rest', 'no date without an invitation');
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'ageha');
  let result = ch4.selectChapterFourEvening(routes, value, 'ageha');
  assert.deepEqual(result, {kind: 'date', participants: ['ageha'], scenes: ['tournament_date_ageha']});
  assert.deepEqual(ch4.chapterFourEveningRecord(result), {kind: 'date', participants: ['ageha']});
  for (const id of all) {
    // ドバイに住むヌール（resident）は同行を選ばない。恋人なら前夜も同じ街にいる（DSR20）
    value = dubaiEve([id], routes.romance[id].resident ? null : id);
    assert.equal(ch4.chapterFourEveningPartner(routes, value), id, `${id} can be invited in Dubai`);
    assert.deepEqual(ch4.selectChapterFourEvening(routes, value, id).scenes, [routes.romance[id].date]);
  }
  // ヌールと同行の恋人がどちらもいれば、重なった予定の保留。恋人でなければ前夜にはいない
  value = dubaiEve(['noor', 'tsumugi'], 'tsumugi');
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, ['tsumugi', 'noor']);
  assert.equal(ch4.selectChapterFourEvening(routes, value).kind, 'overlap');
  assert.equal(ch4.chapterFourEveningPartner(routes, value), null);
  value = dubaiEve(['tsumugi'], 'tsumugi');
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, ['tsumugi'], 'Noor is not on the eve unless she is a lover');
  // 同行なし: 別便の恋人も、到着の記録が無ければその場にいない。到着場面を読み終えた人だけ。
  value = dubaiEve(['minto'], null);
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, []);
  assert.equal(ch4.chapterFourEveningPartner(routes, value), null, 'a separate-flight lover without an arrival record');
  assert.equal(ch4.selectChapterFourEvening(routes, value, 'minto').kind, 'rest');
  value = dubaiEve(['minto'], null, {arrived: ['minto']});
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'minto');
  // 前夜祭の日の到着（ch4-progress.js）: 前夜祭より前に到着を確定した別便の恋人が、前夜に誘える相手になる。
  // 友人版で来たましろ（視察の別行動）・つむぎ（tonariの常連・SPC17）はその場に数えない。
  value = dubaiEve(['minto'], null);
  for (const entry of ch4Progress.CH4_MANDATORY) delete value.flags._ch4.read[entry.id]; // 前夜祭の前の前夜
  assert.deepEqual(ch4Progress.chapterFourArrivalsDue(value).map(entry => entry.scene),
    ['ch4_tsumugi_dubai_friend', routes.romance.minto.arrival, 'ch4_mashiro_dubai_friend']);
  assert(ch4Progress.completeChapterFourScene(value, 'ch4_tsumugi_dubai_friend'));
  assert(ch4Progress.completeChapterFourScene(value, routes.romance.minto.arrival));
  assert(ch4Progress.completeChapterFourScene(value, 'ch4_mashiro_dubai_friend'));
  for (const entry of ch4Progress.CH4_MANDATORY) value.flags._ch4.read[entry.id] = true;
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, ['minto']);
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'minto');
  assert.deepEqual(ch4.selectChapterFourEvening(routes, value, 'minto').scenes, [routes.romance.minto.date]);
  // 友人として来るましろ（友人版の到着を読了）は恋人ではないので誘えず、その場の人数にも入らない。
  value = dubaiEve(['rio'], 'rio');
  value.flags._ch4.read.ch4_mashiro_dubai_friend = true;
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, ['rio']);
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'rio');
  // ♥5の男の友人（SPC21）も、到着を読んでいても前夜の人数に入らない。
  value.flags._overseas_companion.guests = ['adam', 'kumicho', 'kuraudo', 'ayatori', 'steve', 'volk'];
  for (const scene of ['ch4_adam_dubai', 'ch4_kumicho_dubai', 'ch4_kuraudo_dubai', 'ch4_ayatori_dubai', 'ch4_steve_dubai', 'ch4_volk_dubai']) value.flags._ch4.read[scene] = true;
  assert.deepEqual(ch4.chapterFourEveningContext(routes, value).present, ['rio']);
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'rio');
  // 同じ場所の恋人が二人以上: 第4章ではスティーブの茶化しを出さず、重なった予定を保留する。誘いの選択は出さない。
  value = dubaiEve(['tsumugi', 'ageha'], 'tsumugi', {arrived: ['ageha']});
  value.met = {steve: true};
  result = ch4.selectChapterFourEvening(routes, value);
  assert.deepEqual(result, {kind: 'overlap', participants: ['tsumugi', 'ageha'], scenes: [routes.near_conflict.overlap]});
  assert.equal(ch4.selectChapterFourEvening(routes, value, 'ageha').kind, 'overlap', 'choosing one does not hide the other');
  assert.equal(ch4.chapterFourEveningPartner(routes, value), null);
  assert.equal(value.flags._story_shuraba_unresolved, undefined, 'the overlap does not settle the dispute');
  // 到着前の別便の恋人は数えない: 同行者だけならデートになる。
  value = dubaiEve(['tsumugi', 'ageha'], 'tsumugi');
  assert.equal(ch4.chapterFourEveningPartner(routes, value), 'tsumugi');
  // エンディング後の未解決の修羅場がある保存では前夜デートにしない。
  value = dubaiEve(['ageha'], 'ageha'); value.flags._story_shuraba_unresolved = true;
  assert.equal(ch4.chapterFourEveningPartner(routes, value), null);
  assert.equal(ch4.selectChapterFourEvening(routes, value, 'ageha').kind, 'rest');
  // #5260: 前夜にヌールと過ごした記録（date・参加者ヌール）がある時だけ、大会後に「ミントティー、二つ」を返す。残る／帰るは問わない。
  const source = { dialogue_id: 'x', lines: [{ speaker: '', text: '最後の行。' }] };
  const noorEve = { flags: { _ch4_evening: { kind: 'date', participants: ['noor'] } } };
  assert.equal(ch4.chapterFourNoorEveDate(noorEve), true);
  for (const flags of [{}, { _ch4_evening: { kind: 'rest', participants: [] } }, { _ch4_evening: { kind: 'date', participants: ['ageha'] } },
    { _ch4_evening: { kind: 'overlap', participants: ['noor', 'ageha'] } }]) {
    assert.equal(ch4.chapterFourNoorEveDate({ lovers: ['noor'], flags }), false, JSON.stringify(flags));
    assert.equal(ch4.chapterFourNoorStarScript(source, { lovers: ['noor'], flags }, 'win'), source, 'no record, no scene');
  }
  const win = ch4.chapterFourNoorStarScript(source, noorEve, 'win').lines;
  assert.deepEqual(win.map(line => line.text).filter(Boolean), ['最後の行。', '地図を開く前に、カフェ・オアシスの前で手を振る人が見えた。',
    'おかえり、ハジメ。迷わなかった？', 'はい。星、一つで十分でした', 'グラスを二つ、軽く合わせた。ひと口飲んだら、やっと「ただいま」が出た。']);
  assert.equal(win[1].type, 'bg', 'a short cut to the café');
  assert.deepEqual(ch4.chapterFourNoorStarScript(source, noorEve, 'loss').lines.map(line => line.text),
    ['最後の行。', 'ヌールさんから写真が一枚届いた。湯気の立つグラスが二つ。', '……今、行きます']);
  assert.equal(source.lines.length, 1, 'the loaded dialogue is never modified');
  const ch4Source = fs.readFileSync(new URL('remake/js/chapters/ch4.js', root), 'utf8');
  assert.match(ch4Source, /id === "ch4_defeat" \? chapterFourNoorStarScript\(/);
  assert.match(ch4Source, /id === "ch4_sensu_old_rival" \? chapterFourNoorStarScript\(source, state, "win"\)/);
  const defeat = JSON.parse(fs.readFileSync(new URL('data/dialogue/ch4_main.json', root))).dialogues.find(row => row.dialogue_id === 'ch4_defeat');
  assert.equal(defeat.lines.at(-1).text, 'もう一度だけ結果を見てから、トングをケースにしまった。', 'the photo comes after the tongs are put away');
}

// #2089: 第1章の鉢合わせは保留（deferred）。大会後、その場にいた恋人だけが「朝の話」を一言返す。
{
  const ch1 = routes.ch1_near_conflict;
  assert.equal(ch1.chapter, 1); assert.equal(ch1.deferred, true);
  for (const id of ch1.scenes) assert(scenes.has(id), `ch1 near-conflict scene ${id}`);
  for (const [who, sceneId] of Object.entries(ch1.recall)) {
    const scene = sceneData.get(sceneId);
    assert(scene, `ch1 recall scene ${sceneId}`);
    const gates = [...scene.lines, ...Object.values(scene.branches || {}).flat()]
      .filter(row => row.type === 'condition' && row.flag === ch1.flag);
    const reached = gates.map(row => scene.branches?.[row.next_true]).filter(Boolean);
    assert(reached.length, `${sceneId} reads ${ch1.flag}`);
    if (who === 'defeat') continue;
    // 恋人の分岐は、その人が鉢合わせに居合わせた（=恋人）ときだけ開く。
    const lover = reached.flat().find(row => row.condition_type === 'lover' && row.char_id === who);
    assert(lover && scene.branches[lover.next_true]?.some(row => row.speaker === who), `${who} answers in ${sceneId}`);
  }
  // #2025: ひよりを含む3人以上の台本は、ひより以外の恋人の台詞を本人の恋人条件の分岐だけに置く。
  const allHiyori = sceneData.get('remake_shuraba_all_hiyori');
  assert(ch1.scenes.includes('remake_shuraba_all_hiyori') && allHiyori, 'chapter 1 shuraba with Hiyori and 2+ others');
  assert(allHiyori.lines.some(row => row.speaker === 'hiyori'), 'Hiyori always speaks');
  for (const who of ['minto', 'rio', 'tsumugi']) {
    assert(!allHiyori.lines.some(row => row.speaker === who), `${who} is not in the unconditional lines`);
    const gated = allHiyori.lines.filter(row => row.type === 'condition' && row.condition_type === 'lover' && row.char_id === who);
    const own = new Set(gated.map(row => row.next_true));
    assert(gated.length && [...own].every(key => allHiyori.branches[key]?.every(row => row.speaker === who)), `${who} speaks only in own lover branches`);
    for (const [key, rows] of Object.entries(allHiyori.branches)) if (rows.some(row => row.speaker === who)) assert(own.has(key), `${key} is gated by ${who}`);
  }
}

console.log('OK: eight routes, 0–8 lovers, Tokyo near-conflict, post-ending conflict, location, old saves, chapter 3 optional/eve wiring, chapter 4 eve wiring, chapter 1 shuraba recall');
