// #3693 好感度MAX（♥5）の締めくくりの後の会話: 対象（友人ルートだけ）・順番・前提の持ち物・短い汎用の巡回・台本の揃い。
// 実際の来店は、店の来店 visitChar が first_meeting_affinity.mjs、スミさんのバイト上がりが after_shift_b05_b06.mjs、
// 柚ヶ谷の店（第2〜4章の visitPreparationSpot・第5章の visitCityRegular）が remake/test/browser/ で見る。
import assert from "node:assert/strict";
import fs from "node:fs";
import { chapterThreeScenes } from "../js/chapters/ch3-scenes.js";
import { BOND_AFTER, BOND_AFTER_SCENE_IDS, bondAfterEligible, bondAfterNext, markBondAfterRead } from "../js/core/bond-after.js";

const data = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/bond_after.json", import.meta.url), "utf8"));
const scenes = Object.fromEntries(data.dialogues.map(d => [d.dialogue_id, d]));
const characters = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8")).map(c => [c.id, c]));
// 表情は立ち絵の目録から読む（CI の quick は画像を取得しないので、画像のフォルダは見ない）
const manifest = JSON.parse(fs.readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8"));
const faces = id => manifest.portraits?.[id]?.faces || [];

// 台本: 全場面がそろい、話者と表情が実在する。報酬キュー・手動改行・大会を前提にした言い回しを入れない
for (const id of BOND_AFTER_SCENE_IDS) assert(scenes[id]?.lines?.length, `${id} の台本がない`);
assert.deepEqual(Object.keys(scenes).sort(), [...BOND_AFTER_SCENE_IDS].sort(), "台本と bond-after.js の一覧が一致する");
for (const [id, scene] of Object.entries(scenes)) {
  // 分岐（なるへの敬語・タメ口）は、第3章の和解（tournament_finished 3）で分ける。分岐先がそろっている
  for (const line of scene.lines.filter(line => line.type === "condition")) {
    assert.equal(line.condition_type, "tournament_finished", `${id}: 分岐は大会の前後だけ`);
    for (const key of [line.next_true, line.next_false]) assert(scene.branches?.[key]?.length, `${id}: 分岐 ${key} が無い`);
  }
  const lines = [...scene.lines, ...Object.values(scene.branches || {}).flat()].filter(line => line.type !== "condition" && line.type !== "sfx");
  for (const line of lines) {
    if (!line.speaker) continue;
    if (line.speaker === "customer") continue;
    assert(characters[line.speaker], `${id}: 話者 ${line.speaker}`);
    assert(faces(line.speaker).includes(line.face), `${id}: ${line.speaker} の表情 ${line.face} が無い`);
  }
  for (const line of lines) {
    assert.equal(typeof line.text, "string", `${id}: 台詞の行には text がある`);
    assert.doesNotMatch(line.text, /\n|が(少し|かなり|大きく)?上がった(?=[ 。]|$)/, `${id}: 手動改行・報酬の言い回しを入れない`);
    assert.doesNotMatch(line.text, /大会|本番|明日の/, `${id}: 大会の前後どちらでも読めるよう、大会を前提にしない`);
  }
}
// コロちゃんの代弁に、本人の語尾（じゃ・のう・おる）を混ぜない（samechan_story.mjs と同じ決まり）
for (const scene of Object.values(scenes)) for (const line of scene.lines)
  if (line.voice === "korochan") assert.doesNotMatch(line.text, /じゃ|のう|おる/, `${scene.dialogue_id}: コロちゃんの語尾`);
// なる: 和解の前は「なるさん」と敬語、後は「なる」とタメ口（締めくくり ch1_naru_bond_finale と同じ。#3693）
for (const id of BOND_AFTER.naru.scenes.map(scene => scene.id)) {
  const branches = Object.entries(scenes[id].branches || {});
  assert(branches.length, `${id}: はじめの台詞を敬語・タメ口に分ける`);
  for (const [key, list] of branches) for (const line of list) {
    if (key.startsWith("keigo_")) assert.doesNotMatch(line.text, /なる(?!さん)/, `${id}/${key}: 和解の前は「なるさん」`);
    else assert.doesNotMatch(line.text, /なるさん|です|ます/, `${id}/${key}: 和解の後はタメ口`);
  }
}
for (const [id, item] of Object.entries(BOND_AFTER)) {
  assert.equal(item.scenes.length, 5, `${id}: ♥5後は5本`);
  assert(item.shorts.length >= 3, `${id}: 短い汎用は3本以上`);
  for (const short of item.shorts) assert(scenes[short].lines.length <= 3, `${short}: 短い汎用は3行まで`);
}

const save = (fields = {}) => ({ finales: {}, lovers: [], owned: [], flags: {}, ...fields });
const friendOf = (id, extra = {}) => save({ finales: { [id]: { day: 20, chapter: 2, route: "friend" } }, ...extra });

// 利き味の回を飛ばさず、第3章の旧行程・現行程ともに味覚回復から再開する。
for (const [id, number] of [["adam", 2], ["adam", 4], ["minto", 3], ["naru", 2]]) {
  const read = BOND_AFTER[id].scenes.slice(0, number - 1).map(item => item.id);
  const s = friendOf(id, { chapter: 2, flags: { _bond_after: { [id]: read } } });
  const next = { kind: "story", scene: `bond_after_${id}_${number}` };
  assert.deepEqual(bondAfterNext(s, id), next);
  s.flags._ch2_taste_distant = true;
  const saved = JSON.stringify(s);
  assert.equal(bondAfterNext(s, id), null);
  assert.equal(JSON.stringify(s), saved);
  for (const routeVersion of [1, 3]) {
    const loaded = JSON.parse(saved);
    loaded.chapter = 3;
    const intro = loaded.flags._ch3_intro = { routeVersion };
    intro.stage = chapterThreeScenes(loaded).findIndex(scene => scene.id === "ch3_taste_return");
    assert.equal(bondAfterNext(loaded, id), null);
    intro.stage++;
    assert.deepEqual(bondAfterNext(loaded, id), next);
    markBondAfterRead(loaded, id, next);
    assert.equal(bondAfterNext(loaded, id).scene, `bond_after_${id}_${number + 1}`);
  }
}

// 対象: 締めくくり前・恋人・恋愛ルートは出さない。友人ルート（または _friend_<id>）だけ
assert.equal(bondAfterNext(save(), "kumicho"), null, "締めくくりの前は出さない");
assert.equal(bondAfterEligible(save({ finales: { kuraudo: { route: "romance" } } }), "kuraudo"), false, "恋愛ルートは出さない");
assert.equal(bondAfterEligible(save({ finales: { kuraudo: { route: "friend" } }, lovers: ["kuraudo"] }), "kuraudo"), false, "恋人には出さない");
assert.equal(bondAfterEligible(save({ finales: { kuraudo: { route: "romance" } }, flags: { _friend_kuraudo: true } }), "kuraudo"), true, "後から友人に落ち着いた人は出す");
assert.equal(bondAfterNext(friendOf("pakki"), "pakki"), null, "締めくくりの無い人は対象外（いつもの来店のまま）");
// 第5章で迎えた恋愛ルートの締めくくりも告白を待つ（RMC01。既定 B の撤廃で友人交流へは回さない）。回答と贈り物はそのまま。
// ましろの休日のお茶も、第3章で読めなかった時は第5章の東京の mukai で届くので待つ（RMC05）。
for (const id of ["tsumugi", "minto", "rio", "noor", "mashiro"]) {
  const s = save({ chapter: 5, finales: { [id]: { route: "romance", chapter: 5 } },
    romanceChoices: { [`bond_q2_${id}`]: { char: id, value: 1 } }, owned: [`suyaki_${id}`] });
  const before = structuredClone(s);
  assert.equal(bondAfterNext(s, id), null, "a romance finale waits for the confession");
  assert.deepEqual(s, before);
  s.lovers.push(id);
  assert.equal(bondAfterEligible(s, id), false, "lovers keep their own route");
  s.lovers.length = 0;
  s.finales[id].chapter = 3;
  assert.equal(bondAfterEligible(s, id), false, "a chapter 3 romance finale still waits in chapter 5");
  s.chapter = 3;
  assert.equal(bondAfterEligible(s, id), false);
}
// 締めくくりのある人は全員、♥5後の5本を持つ（#3693）。daily/bonds.js は画面の部品を読むので、BOND_FINALES の見出しを文字で読む
{
  const bonds = fs.readFileSync(new URL("../js/daily/bonds.js", import.meta.url), "utf8");
  const block = bonds.slice(bonds.indexOf("export const BOND_FINALES = {"), bonds.indexOf("\n};", bonds.indexOf("export const BOND_FINALES = {")));
  const finales = [...block.matchAll(/^  ([a-z_]+): /gm)].map(match => match[1]);
  assert(finales.length >= 19, "BOND_FINALES を読めた");
  for (const id of finales) assert(BOND_AFTER[id], `${id}: ♥5後の会話が無い`);
}

// 順番: 5本を一度ずつ順に。読んだ記録は場面のIDで持つ
{
  const value = friendOf("kuraudo");
  const order = [];
  for (let i = 0; i < 5; i++) {
    const next = bondAfterNext(value, "kuraudo");
    assert.equal(next.kind, "story");
    order.push(next.scene);
    assert.deepEqual(bondAfterNext(value, "kuraudo"), next, "読み終えるまで同じ場面（中断しても進まない）");
    markBondAfterRead(value, "kuraudo", next);
  }
  assert.deepEqual(order, BOND_AFTER.kuraudo.scenes.map(scene => scene.id));
  // その後は短い汎用を巡回
  const shorts = [];
  for (let i = 0; i < 6; i++) { const next = bondAfterNext(value, "kuraudo"); assert.equal(next.kind, "short"); shorts.push(next.scene); markBondAfterRead(value, "kuraudo", next); }
  assert.deepEqual(shorts, [...BOND_AFTER.kuraudo.shorts, ...BOND_AFTER.kuraudo.shorts].slice(0, 6));
  assert.deepEqual(value.flags._bond_after.kuraudo, order, "5本の記録は増えない");
}

// 前提の持ち物: 贈り物に触れる一本目は、同じ人の採用スキンか旧版の専用ハガルが必要。
const ADOPTED_SKIN = { samechan: "bond_samechan_a", sumi: "bond_sumi_b", adam: "bond_adam_a", tsumugi: "bond_tsumugi_a", ayatori: "bond_ayatori_a", kumicho: "bond_kumicho_a", naru: "bond_naru_b", minto: "bond_minto_a", rio: "bond_rio_a", ageha: "bond_ageha_a", mashiro: "bond_mashiro_a", steve: "bond_steve_a", volk: "bond_volk_a", master_hookah: "bond_master_hookah_b", noor: "bond_noor_a", da_silva: "bond_da_silva_a", sheikh: "bond_sheikh_a" };
for (const [id, skin] of Object.entries(ADOPTED_SKIN)) {
  const first = BOND_AFTER[id].scenes[0];
  assert.equal(first.requiresGift, true);
  assert.notEqual(bondAfterNext(friendOf(id), id).scene, first.id);
  const legacy = friendOf(id, { owned: [id === "ayatori" ? "suyaki_saku" : `suyaki_${id}`] });
  assert.equal(bondAfterNext(legacy, id).scene, first.id);
  const present = friendOf(id, { flags: { _kuji_tool_skins: { unlocked: { [skin]: true } } } });
  assert.equal(bondAfterNext(present, id).scene, first.id);
}
// ひよりの贈り物の話は友人の一服（friends.json）が描くので、一本目に前提を置かない
assert.equal(BOND_AFTER.hiyori.scenes.some(scene => scene.requiresGift), false);
// サメちゃんの来店（daily/samechan.js）は背景を渡さないので、台本の metadata に店の背景を持つ。ひよりは私的な場面
for (const id of [...BOND_AFTER.samechan.scenes.map(scene => scene.id), ...BOND_AFTER.samechan.shorts]) assert.match(scenes[id].metadata?.bg || "", /bg_shishark/, id);
for (const id of [...BOND_AFTER.hiyori.scenes.map(scene => scene.id), ...BOND_AFTER.hiyori.shorts]) assert.equal(scenes[id].metadata?.private_scene, true, id);
// みんとは営業中の店なので、私服の立ち絵（ura_*）を使わない
for (const id of [...BOND_AFTER.minto.scenes.map(scene => scene.id), ...BOND_AFTER.minto.shorts])
  for (const line of scenes[id].lines) assert.doesNotMatch(line.face || "", /^ura_/, `${id}: 営業の姿の表情`);
// 神崎の一本目は締めくくりの素焼きを持っている時だけ。無い保存では飛ばし、持てば読む
{
  const without = friendOf("kumicho");
  assert.equal(bondAfterNext(without, "kumicho").scene, "bond_after_kumicho_2", "贈り物が無ければ一本目を飛ばす");
  for (let i = 0; i < 4; i++) markBondAfterRead(without, "kumicho", bondAfterNext(without, "kumicho"));
  assert.equal(bondAfterNext(without, "kumicho").kind, "short", "前提を満たす4本の後は汎用へ");
  without.owned.push("suyaki_kumicho");
  assert.equal(bondAfterNext(without, "kumicho").scene, "bond_after_kumicho_1", "あとから持てば、その来店で読む");
  const withGift = friendOf("kumicho", { owned: ["suyaki_kumicho"] });
  assert.equal(bondAfterNext(withGift, "kumicho").scene, "bond_after_kumicho_1");
}
// 壊れた記録は空として読む
assert.equal(bondAfterNext(friendOf("kuraudo", { flags: { _bond_after: { kuraudo: "x", kuraudo_short: "y" } } }), "kuraudo").scene, "bond_after_kuraudo_1");

console.log(`bond_after: PASS ${Object.keys(BOND_AFTER).length} people, ${BOND_AFTER_SCENE_IDS.length} scenes (order, friend-only, requires, shorts)`);
