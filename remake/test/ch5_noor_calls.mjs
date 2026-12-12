// 第5章、恋人のヌールからのテレビ電話（#4640・chapters/ch5-noor-calls.js）の決まりと台本を、ブラウザ無しで確かめる。
// 届く条件（第5章の自由行動・恋人・地元・修羅場が未解決でない）・昼と夜の振り分け・一度きり・NOOR_CALL_GAP 日おき・読了の記録・
// 台本が読めない時は見送ること、台本（話者・表情・背景・時差・触れない話題）。実際に家で休む流れは remake/test/browser/ch5_noor_calls.mjs。
// node remake/test/ch5_noor_calls.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("../../", import.meta.url);
const readText = file => fs.readFileSync(new URL(file, root), "utf8");
const readJson = file => JSON.parse(readText(file));
const M = await import("../js/chapters/ch5-noor-calls.js");
const { DB } = await import("../js/core/data.js");
const { newGame } = await import("../js/core/state.js");
const { bond } = await import("../js/core/stats.js");

const save = (over = {}, flags = {}) => ({ chapter: 5, phase: "daily", day: 51, slot: 0, lovers: ["noor"],
  ...over, flags: { _ch2_region: "home", ...flags } });

// ---- 届く条件 ----
assert.equal(M.noorCallId(save()), "ch5_noor_call_morning", "昼の休み: ドバイの朝の電話");
assert.equal(M.noorCallId(save(), { night: true }), "ch5_noor_call_dusk", "夜の休み: ドバイの夕方の電話");
assert.equal(M.noorCallId(save({ lovers: [] })), null, "恋人でなければ届かない");
assert.equal(M.noorCallId(save({ lovers: ["tsumugi"] })), null, "ほかの恋人だけなら届かない");
assert.equal(M.noorCallId(save({ lovers: ["tsumugi", "noor"] })), "ch5_noor_call_morning", "恋人が二人でも、ヌールが恋人なら届く");
assert.equal(M.noorCallId(save({ chapter: 4 })), null, "第4章（ドバイにいる・帰国前）には届かない");
assert.equal(M.noorCallId(save({ phase: "story" })), null, "自由行動の外では届かない");
for (const region of ["tokyo", "dubai", "widehanga"]) {
  assert.equal(M.noorCallId(save({}, { _ch2_region: region })), null, `${region} にいる間は届かない`);
}
assert.equal(M.noorCallId(save({}, { _ch2_region: undefined })), "ch5_noor_call_morning", "現在地の記録が無い保存は地元");
assert.equal(M.noorCallId(save({}, { _story_shuraba_unresolved: true })), null, "修羅場が未解決の間は届かない");
assert.equal(M.noorCallId(save({}, { _cold_pending: true })), null, "体調不良で休む日に電話を予告しない");
assert.equal(M.noorCallId(save({ restDay: { chapter: 5, day: 51, illnessHealth: "red" } })), null);
assert.equal(M.noorCallId(null), null);

// ---- 一度きり・間隔・順番 ----
const value = save();
assert.equal(M.recordNoorCall(value, "ch5_noor_call_morning"), true);
assert.deepEqual(value.flags[M.NOOR_CALL_FLAG], { ch5_noor_call_morning: 51 }, "読んだ日を記録する");
assert.equal(M.noorCallId(value, { night: true }), null, "同じ日の夜には続けて鳴らない");
value.day = 51 + M.NOOR_CALL_GAP - 1;
assert.equal(M.noorCallId(value, { night: true }), null, `${M.NOOR_CALL_GAP}日たつまでは鳴らない`);
value.day = 51 + M.NOOR_CALL_GAP;
assert.equal(M.noorCallId(value), null, "昼の電話は読み終えている");
assert.equal(M.noorCallId(value, { night: true }), "ch5_noor_call_dusk");
M.recordNoorCall(value, "ch5_noor_call_dusk");
value.day += M.NOOR_CALL_GAP;
assert.equal(M.noorCallId(value, { night: true }), "ch5_noor_call_father_cup", "夜の二本目は夕日の後");
M.recordNoorCall(value, "ch5_noor_call_father_cup");
value.day += 4;
assert.equal(M.noorCallId(value), null); assert.equal(M.noorCallId(value, { night: true }), null, "近況は5日目から");
value.day++;
const cycle = ["ch5_noor_call_toast", "ch5_noor_call_window", "ch5_noor_call_wind", "ch5_noor_call_tea"];
for (const id of [...cycle, ...cycle]) {
  const night = /window|tea/.test(id);
  assert.equal(M.noorCallId(value, { night }), id, "最初の三本を繰り返さず昼・夜の近況を順に読む");
  assert(M.recordNoorCall(value, id));
  assert.equal(M.recordNoorCall(value, id), false, "既読を重ねない");
  value.day += M.NOOR_REPEAT_GAP;
}
value.flags._story_shuraba_unresolved = true;
assert.equal(M.noorCallId(value), null, "短い近況も話し直すまでは届かない");
assert.equal(M.recordNoorCall(value, "ch4_home_call_adam_apple"), false, "ほかの場面は記録しない");
assert.equal(M.recordNoorCall({}, "ch5_noor_call_dusk"), false);
// 昼の電話を読まないまま夜に休む人にも、夜の電話は届く（昼の一本が夜の二本を止めない）
assert.equal(M.noorCallId(save({ day: 60 }, { [M.NOOR_CALL_FLAG]: { ch5_noor_call_dusk: 55 } }), { night: true }),
  "ch5_noor_call_father_cup");

// ---- 章の定義の restCall の形 ----
const fetched = [];
globalThis.fetch = async url => { fetched.push(String(url)); throw new Error("offline"); };
assert.equal(await M.noorRestCall(save()), null, "台本が読めなければ今回は見送る（いつもの休む場面）");
assert.equal(fetched.length, 1); assert.match(fetched[0], /data\/dialogue\/ch5_noor_calls\.json$/);
const file = readJson("data/dialogue/ch5_noor_calls.json");
globalThis.fetch = async () => ({ ok: true, json: async () => file });
const owner = Object.assign(newGame(), save(), { lovePts: { noor: 9 }, loveLevel: { noor: 1 } });
owner.stamina = 1;
assert.equal(M.noorCallId(owner), null, "体力が低く体調が赤い間も届かない");
owner.stamina = 100;
DB.loverEventsLoaded = true;
const call = await M.noorRestCall(owner, { night: false });
assert.equal(call?.id, "ch5_noor_call_morning");
for (const id of M.NOOR_CALL_IDS) assert(DB.dialogues[id]?.lines?.length, `${id} を読み込む`);
assert.equal(call.done(owner), true);
assert.equal(call.done(owner), false);
assert.equal(owner.lovePts.noor + owner.loveCarry.noor, 11.5, "最後まで読んだ時にだけデートの半分の絆");
assert.equal(bond.private, false, "通常の休みに私的な絆の判定を持ち越さない");
assert.deepEqual(owner.flags[M.NOOR_CALL_FLAG], { ch5_noor_call_morning: 51 }, "done は読み終えた保存へ記録する");
assert.equal(await M.noorRestCall(save({ lovers: [] })), null);
owner.day += M.NOOR_CALL_GAP;
const halfRead = await M.noorRestCall(owner, { night: true });
const swapped = Object.assign(newGame(), save());
assert.equal(halfRead.done(owner), false);
assert.equal(halfRead.done(swapped), false);
assert.equal(owner.lovePts.noor + owner.loveCarry.noor, 11.5);
assert.equal(swapped.flags[M.NOOR_CALL_FLAG], undefined);

// ---- 台本 ----
const scenes = new Map(file.dialogues.map(scene => [scene.dialogue_id, scene]));
assert.deepEqual([...scenes.keys()].sort(), [...M.NOOR_CALL_IDS].sort(), "台本と一覧が一致する");
for (const pick of ["ch5_noor_pick_cheese", "ch5_noor_pick_honey"]) {
  const s = Object.assign(newGame(), save({ day: 60 }, { [M.NOOR_CALL_FLAG]: {
    ch5_noor_call_morning: 51, ch5_noor_call_dusk: 53, ch5_noor_call_father_cup: 55,
  } }));
  const toast = await M.noorRestCall(s);
  assert.equal(toast.followUp, "ch5_noor_pick_filling");
  const question = scenes.get(toast.followUp).lines.find(line => line.type === "choice");
  assert(question.choices.some(choice => choice.next_id === pick) && scenes.has(pick));
  assert(toast.done(s, { visited: [toast.followUp, pick] }));
  assert.equal(s.flags[M.NOOR_CALL_FLAG].filling, pick);
  s.day += M.NOOR_REPEAT_GAP;
  assert(M.recordNoorCall(s, "ch5_noor_call_wind"));
  s.day += M.NOOR_REPEAT_GAP;
  assert.equal((await M.noorRestCall(s)).followUp, null, "次の電話で聞き直さない");
  s.flags[M.NOOR_CALL_FLAG].filling = "done";
  assert.equal((await M.noorRestCall(s)).followUp, null, "砂丘で話した後も聞き直さない");
}
// 表情は立ち絵の目録（quick の CI は assets/ を取得しないので、remake/data/manifest.json を見る）
const portraits = readJson("remake/data/manifest.json").portraits;
// ヌールの照れ（blush）は #4659 で入る新バージョンだけの表情。目録に無い間は、会話は通常の顔に戻る（core/portrait-resolver.js）
const variants = readJson("remake/data/manifest.json").portraitVariants?.new || {};
const allowed = { noor: new Set([...portraits.noor.faces, ...(variants.noor?.faces || []), "blush"]), hajime: new Set(portraits.hajime.faces) };
const cgs = readJson("remake/data/manifest.json").cgs;
for (const { scene: id, night } of M.NOOR_CALLS) {
  const scene = scenes.get(id);
  assert.equal(scene.metadata?.bg, "res://assets/backgrounds/bg_home.png", `${id}: はじめの家の背景（昼夜差分は bgUrl）`);
  assert.deepEqual(scene.lines[0], { type: "sfx", id: "phone" }, `${id}: 着信の音から`);
  const lines = scene.lines.filter(line => typeof line.text === "string");
  assert(lines.some(line => line.speaker === "noor") && lines.some(line => line.speaker === "hajime"), `${id}: 二人で話す`);
  for (const line of lines) {
    assert(["", "noor", "hajime"].includes(line.speaker), `${id}: 話者はヌールとはじめだけ（${line.speaker}）`);
    if (line.speaker) assert(allowed[line.speaker].has(line.face), `${id}: ${line.speaker} の表情 ${line.face} がある`);
    assert(!/大会|勝負|博士|審査|優勝|味覚|夜の線|キス|札/.test(line.text), `${id}: 勝負・大会・味覚・節目の場面に触れない: ${line.text}`);
    assert(!/ヌールちゃん|ヌール[^さ]/.test(line.text.replace(/ヌールさん/g, "")), `${id}: はじめは「ヌールさん」と呼ぶ`);
  }
  assert(!scene.lines.some(line => line.type && !["sfx", "show_cg", "hide_cg"].includes(line.type)), `${id}: 報酬・選択・フラグを持たない`);
  // スチルは目録にあるものだけ。出したら同じ場面の中で閉じる
  let still = null;
  for (const line of scene.lines) {
    if (line.type === "show_cg") { assert.equal(still, null, `${id}: スチルを重ねない`); assert(cgs.includes(`${line.cg_id}.png`), `${id}: ${line.cg_id} が目録にある`); still = line.cg_id; }
    if (line.type === "hide_cg") { assert(still, `${id}: 出していないスチルを閉じない`); still = null; }
  }
  assert.equal(still, null, `${id}: スチルを閉じて終わる`);
  const narration = lines.filter(line => !line.speaker).map(line => line.text).join("");
  assert(narration.includes(night ? "夜" : "昼"), `${id}: はじめの時間帯（${night ? "夜" : "昼"}）を地の文で示す`);
}
assert(scenes.get("ch5_noor_call_morning").lines.some(line => /朝の七時/.test(line.text || "")), "日本の昼はドバイの朝（五時間遅い）");
assert(scenes.get("ch5_noor_call_morning").lines.some(line => line.cg_id === "cg_ch5_noor_dawn"), "朝の電話で朝食のスチル（#4659 で描いたもの）");
assert(scenes.get("ch5_noor_call_dusk").lines.some(line => /夕日/.test(line.text || "")), "日本の夜はドバイの夕方");

// ---- 差し込み口 ----
const daily = readText("remake/js/chapters/ch5-daily.js");
assert.match(daily, /restCall: \(\) => noorRestCall\(state, \{ night: state\.slot >= 1 \}\)/, "第5章の日常ループが restCall を渡す");
const carry = readText("remake/js/core/carry.js");
assert.match(carry, /\["_ch5_noor_calls", "progression"\]/, "周回では持ち越さない");

console.log("ch5 noor calls: PASS (lover/home/shuraba gate, day/night split, once each, gap, record, load failure, script)");
