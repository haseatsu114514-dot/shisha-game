import assert from "node:assert/strict";
import fs from "node:fs";
import { chapterFiveUnrecordedDialogue } from "../js/chapters/ch5-unrecorded.js";
const data = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/ch5_main.json", import.meta.url)));
const source = data.dialogues.find(scene => scene.dialogue_id === "ch5_unrecorded_day");
const text = d => d.lines.map(line => line.text || "").join("\n");

// 章の初日から連絡できる。未読の任意体験はひとつも前提にせず、読むだけでは保存を変えない。
for (const value of [{ chapter: 5, day: 1, flags: {} }, { chapter: 5, day: 300, flags: { _ch5: { read: {} } } }]) {
  const before = structuredClone(value);
  assert.deepEqual(chapterFiveUnrecordedDialogue(value, source).lines, source.lines);
  assert.deepEqual(value, before);
}
for (const [id, branch] of [["ch5_free_mashiro_visit", "mashiro_seen"], ["ch5_free_first_visitor", "visitor_seen"], ["ch5_free_tonari_practice", "practice_seen"]]) {
  const value = { chapter: 5, flags: { _ch5: { read: { [id]: true }, prep: { trial: "heat", adjusted: false } } } };
  const before = structuredClone(value), actual = text(chapterFiveUnrecordedDialogue(value, source));
  for (const line of source.branches[branch]) assert(actual.includes(line.text));
  for (const other of ["mashiro_seen", "visitor_seen", "practice_seen"].filter(x => x !== branch))
    for (const line of source.branches[other]) assert(!actual.includes(line.text));
  assert.deepEqual(value, before);
}
// 試作の入口だけ読み、分担・再調整が未完の保存では、試作を終えた体験にしない。
for (const prep of [undefined, { trial: "heat", adjusted: null }]) {
  const value = { chapter: 5, flags: { _ch5: { read: { ch5_free_tonari_practice: true }, prep } } };
  assert.deepEqual(chapterFiveUnrecordedDialogue(value, source).lines, source.lines);
}
const choice = source.lines.find(line => line.type === "choice");
assert.equal(choice.id, "ch5_unrecorded_task");
assert.deepEqual(choice.choices.map(item => item.next), ["water_first", "order_first"]);
for (const selected of choice.choices) {
  const lines = source.lines.flatMap(line => line === choice ? source.branches[selected.next] : [line]);
  assert(lines.some(line => /水/.test(line.text)));
  assert(lines.some(line => /注文/.test(line.text)));
  assert(lines.some(line => /日を決めるかどうかは、まだこれから/.test(line.text)));
}
for (const line of [...source.lines, ...Object.values(source.branches).flat()]) {
  assert(!["apply", "set_flag", "remember"].includes(line.type), "Ordinary work must not grant rewards or complete an optional scene");
  assert(!/病気|不調の原因|診断|無能|空っぽ/.test(line.text || ""), "Doctor's later reveal or a forced answer leaked early");
}
assert.equal(chapterFiveUnrecordedDialogue({}, undefined), undefined);
const other = data.dialogues.find(scene => scene !== source);
assert.equal(chapterFiveUnrecordedDialogue({}, other), other);
console.log("ch5 unrecorded ordinary work: ok");

// 自由行動の最初の案内: 店の「！」は今読める場面にだけ付き、遠出の行き先も残す。博士への連絡（勝負の日を決める電話）と
// 研究所の挑戦は初日から出す（2026-12-26 オーナー「挑戦はいつでもできる」）。地図の案内が博士へ向くのは、準備を終えてから。
globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const core = await import("../js/core/state.js");
const progress = await import("../js/chapters/ch5-progress.js");
const { chapterFiveDailyDefinition, chapterFiveHomeSpots } = await import("../js/chapters/ch5-daily.js");
const { spotAvailability } = await import("../js/daily/spot-access.js");
const fresh = core.newState();
Object.assign(fresh, { chapter: 4, phase: "cleared", day: 60, slot: 0 });
fresh.flags._ch4_cleared = true;
assert(progress.advanceToChapterFive(fresh));
for (const { id } of progress.CH5_PROLOGUE) assert(progress.completeChapterFiveScene(fresh, id));
core.setState(fresh);
const def = chapterFiveDailyDefinition({});
const home = () => def.mapOptions().regions.find(region => region.id === "home").spots();
const lab = () => def.mapOptions().regions.find(region => region.id === "widehanga").spots().find(spot => spot.id === "ch5_lab");
const tonari = spots => spots.find(spot => spot.id === "tonari");
const before = structuredClone(fresh);
assert.equal(def.untilDay, 150, "The daily loop ends at the doctor's deadline (chapter day 90 = day 150)");
assert.match(def.undatedNote, /いつでもできる。急がなくていい/);
assert.equal(progress.chapterFiveCallOpen(fresh), true, "The doctor can be challenged from the first day");
assert.equal(tonari(home()).hasNew?.(), true, "Mashiro's visit is available on the first day");
assert.equal(tonari(chapterFiveHomeSpots()).hasNew, undefined, "The shared spot isn't mutated");
assert.equal(tonari(home()).visitTarget, null);
const eden = () => home().find(spot => spot.id === "adam");
assert.deepEqual([eden().cost, eden().stamina, eden().visitTarget], [0, 0, null], "EDEN の本編は行動だけを使う");
const edenRead = structuredClone(fresh);
assert(progress.completeChapterFiveScene(edenRead, "ch5_free_eden_adam"));
core.setState(edenRead);
assert(eden().cost > 0 && eden().stamina < 0 && eden().visitTarget === undefined, "読了後は通常のアダムとの交流に戻る");
core.setState(fresh);
const call = () => home().find(spot => spot.id === "ch5_call");
assert.deepEqual([call()?.kind, call()?.mapObjective], ["ch5_call", null], "The call is open on the first day, without pulling the cursor from tonari");
assert.equal(def.mapOptions().regions.length, 4, "Other places remain accessible");
assert.equal(lab()?.destinationType, "lab");
assert.match(lab().desc, /いつでもできる。\n期限の90日目まであと89日/);
assert.deepEqual([lab().mapFinale.left, lab().mapObjective?.label], [89, "本編のつづき"], "The lab card shows the deadline; the first visit is guided");
assert.deepEqual(fresh, before, "Showing the map must not consume time or create a visit");
fresh.slot = 1;
assert.equal(tonari(home()).hasNew, undefined, "Mashiro's scene waits until daytime");
fresh.slot = 0;
assert(progress.completeChapterFiveScene(fresh, "ch5_free_mashiro_visit"));
// つむぎ目線の新人編から入った保存には「初めての客」が無い（#4253）。次は夜の閉店後の練習
assert.equal(progress.completeChapterFiveScene(fresh, "ch5_free_first_visitor"), false);
assert.equal(tonari(home()).hasNew, undefined, "The workbench scene waits until night");
fresh.slot = 1;
assert.equal(tonari(home()).hasNew?.(), true);
// 練習を読んで試作が途中（試す→返答→直すか）の間も、挑戦はできる。案内はまだ博士へ向けない
assert(progress.completeChapterFiveScene(fresh, "ch5_free_tonari_practice"));
assert(progress.recordChapterFivePrepTrial(fresh, "heat"));
assert.equal(progress.chapterFiveCallOpen(fresh), true);
assert.equal(call().mapObjective, null, "The trial alone is not the end of the prep");
// 試作を終えたら、案内が博士へ向く。挑む日は自由に選べるが、博士の期限（章内日90日目・#5525）は最初から立っている
assert(progress.recordChapterFivePrepAdjustment(fresh, true));
assert.equal(call().mapObjective?.label, "本編のつづき", "The map points to the doctor after the prep");
assert.equal(def.untilDay, 150, "The doctor's deadline stands");
fresh.day += 30;
assert.equal(call()?.kind, "ch5_call", "Still open after a long preparation");
// 研究所を一度見たら、準備を終えるまで柚ヶ谷の地図を奪わない（行けば挑める）
const seen = structuredClone(fresh);
Object.assign(seen.flags._ch5, { read: { ...seen.flags._ch5.read, ch5_lab_intro: true }, prep: { trial: "heat", adjusted: null } });
core.setState(seen);
assert.deepEqual([lab().mapObjective, spotAvailability(lab(), {}).ok], [null, true]);
seen.visitedDay = { ...seen.visitedDay, ch5_lab: seen.day };
assert.equal(spotAvailability(lab(), {}).ok, true, "The lab stays open on the day it was visited");
core.setState(fresh);
// 電話で早めに決めた予定は期限より優先。期限前なら取り消しもできる。
const early = structuredClone(fresh);
assert(progress.completeChapterFiveScene(early, "ch5_unrecorded_day"));
assert(progress.recordChapterFiveScheduleDecision(early, "decide"));
assert(progress.completeChapterFiveScene(early, "ch5_schedule_contact"));
assert.equal(progress.chapterFiveProgress(early).part, "scheduled");
assert.equal(progress.chapterFiveCallOpen(early), false);
core.setState(early);
assert.equal(lab(), undefined);
assert.equal(def.untilDay, early.day + 1);
// 期限がなかった頃の保存に90日目より後の予約があっても、勝負日を書き換えない。
const oldBooking = structuredClone(early);
oldBooking.day = 150;
oldBooking.flags._ch5.matchDay = 151;
oldBooking.flags._ch2_region = "tokyo";
core.setState(oldBooking);
assert.equal(def.untilDay, 151);
assert.equal(progress.returnForChapterFiveDeadline(oldBooking), null);
assert.equal(oldBooking.flags._ch2_region, "tokyo");
assert.equal(progress.chapterFiveDeadlineDue(oldBooking), false);
assert.equal(progress.completeChapterFiveScene(oldBooking, "ch5_deadline"), false);
assert.equal(oldBooking.flags._ch5.matchDay, 151);
core.setState(early);
early.day++;
assert.equal(progress.chapterFiveDeadlineDue(early), false);
assert.equal(progress.completeChapterFiveScene(early, "ch5_deadline"), false);
assert(progress.completeChapterFiveScene(early, "ch5_timeout"));
assert.equal(def.untilDay, 150);
core.setState(fresh);

// 89日目に予約した場合は期限の電話を挟まず、90日目の勝負へ進む（#5525）。
fresh.day = 149;
assert.equal(progress.chapterFiveDeadlineDue(fresh), false);
assert.equal(progress.chapterFiveCallOpen(fresh), true);
assert.equal(lab().mapFinale.left, 1);
assert.match(lab().desc, /あと1日/);
const labVisit = structuredClone(fresh);
assert(progress.completeChapterFiveScene(labVisit, "ch5_lab_intro"));
assert.equal(progress.completeChapterFiveScene(labVisit, "ch5_lab_intro"), false);
assert(progress.completeChapterFiveScene(labVisit, "ch5_unrecorded_day"));
assert(progress.recordChapterFiveScheduleDecision(labVisit, "decide"));
assert(progress.completeChapterFiveScene(labVisit, "ch5_lab_challenge"));
assert.equal(labVisit.flags._ch5.matchDay, 150);
const scheduled = structuredClone(fresh);
assert(progress.completeChapterFiveScene(scheduled, "ch5_unrecorded_day"));
assert(progress.recordChapterFiveScheduleDecision(scheduled, "decide"));
assert(progress.completeChapterFiveScene(scheduled, "ch5_schedule_contact"));
assert.equal(progress.chapterFiveProgress(scheduled).part, "scheduled");
assert.equal(progress.chapterFiveCallOpen(scheduled), false);
assert.equal(progress.chapterFiveCallOpen({ chapter: 4, flags: {} }), false);
assert.equal(progress.chapterFiveCallOpen(undefined), false);
assert.equal(scheduled.flags._ch5.matchDay, 150);
scheduled.day = 150;
assert.equal(progress.chapterFiveDeadlineDue(scheduled), false);
assert.equal(progress.completeChapterFiveScene(scheduled, "ch5_deadline"), false);
assert.equal(progress.completeChapterFiveScene(scheduled, "ch5_timeout"), false);
assert.equal(progress.beginChapterFiveMatch(scheduled), true);

// 宿泊中の89日目には帰らない。期限の朝の帰路で行動・所持品・成長を精算し直さない。
assert.equal(progress.CH5_SCENE_BG.ch5_deadline, "bg_tonari_inside_day");
for (const [region, lodging] of [["home", null], ["tokyo", "bg_mukai_attic"], ["dubai", "bg_dubai_sheikh_residence"]]) {
  const trip = structuredClone(fresh);
  trip.flags._ch2_region = region;
  if (region === "dubai") Object.assign(trip.flags, { _ch5_dubai_ticket: false, _ch5_dubai_flights: 1 });
  core.setState(trip);
  const beforeReturn = structuredClone(trip);
  assert.equal(progress.returnForChapterFiveDeadline(trip), null);
  assert.equal(def.wakeBackground(), lodging);
  assert.deepEqual(trip, beforeReturn);
  trip.day++; trip.slot = 0;
  const expected = structuredClone(trip);
  expected.flags._ch2_region = "home";
  if (region === "dubai") expected.flags._ch5_dubai_back_day = trip.day;
  assert.equal(def.wakeBackground(), region === "home" ? null : "bg_tokyo_station");
  assert.equal(progress.returnForChapterFiveDeadline(trip), region === "home" ? null : region);
  assert.equal(progress.returnForChapterFiveDeadline(trip), null);
  assert.deepEqual(trip, expected);
  assert(progress.completeChapterFiveScene(trip, "ch5_deadline"));
  // 旧版で電話を読んだ直後に中断した場合。進行と日付を変えず、現在地だけ補う。
  trip.flags._ch2_region = region;
  const resumed = JSON.parse(JSON.stringify(trip));
  progress.returnForChapterFiveDeadline(resumed);
  assert.equal(resumed.flags._ch2_region, "home");
  assert.equal(resumed.flags._ch5.matchDay, 150);
  assert.equal(progress.completeChapterFiveScene(resumed, "ch5_deadline"), false);
  assert(progress.beginChapterFiveMatch(resumed));
  resumed.flags._ch2_region = region;
  progress.returnForChapterFiveDeadline(resumed);
  assert.equal(resumed.flags._ch2_region, "home");
  assert.equal(resumed.flags._ch5.part, "match");
}
core.setState(fresh);

// 期限前の選択が残っていても、当日に電話・研究所のどちらからも翌日を予約できない。
const pending = structuredClone(fresh);
assert(progress.recordChapterFiveScheduleDecision(pending, "decide"));
pending.day = 150;
assert.equal(progress.completeChapterFiveScene(pending, "ch5_schedule_contact"), false);
assert.equal(progress.completeChapterFiveScene(pending, "ch5_lab_challenge"), false);
assert(progress.completeChapterFiveScene(pending, "ch5_deadline"));
assert.equal(pending.flags._ch5.scheduleDecision, null);
assert.equal(pending.flags._ch5.matchDay, 150);

// 期限当日と、既に期限を過ぎた旧セーブ。旧版で電話の後に取り消した状態からも復帰できる。
for (const [day, alreadyRead, unprepared] of [[150, false], [150, true], [261, false], [150, false, true]]) {
  const value = structuredClone(unprepared ? before : fresh);
  value.day = day;
  core.setState(value);
  assert.equal(lab(), undefined);
  if (alreadyRead) Object.assign(value.flags._ch5.read, { ch5_deadline: true, ch5_timeout: true });
  assert.equal(progress.chapterFiveDeadlineDue(value), true, "The deadline forces the match day");
  assert.equal(progress.chapterFiveCallOpen(value), false);
  assert.equal(progress.recordChapterFiveScheduleDecision(value, "decide"), false);
  assert(progress.completeChapterFiveScene(value, "ch5_deadline"));
  assert.equal(value.flags._ch5.matchDay, day);
  assert.equal(value.flags._ch5.read.ch5_deadline, true);
  const saved = JSON.parse(JSON.stringify(value));
  assert.equal(progress.chapterFiveDeadlineDue(saved), false);
  assert.equal(progress.completeChapterFiveScene(saved, "ch5_timeout"), false);
  assert.deepEqual(saved, value, "A stale cancellation cannot undo the deadline");
  assert.equal(progress.beginChapterFiveMatch(saved), true);
  assert.equal(saved.flags._ch5.part, "match");
  assert.equal(saved.phase, "tournament");
  assert.equal(saved.flags._ch5.secondCup, null);
  assert.equal(progress.chapterFiveMatchOutcome(saved), null);
}
for (const id of ["ch5_opening", "ch5_lab_intro", "ch5_lab_challenge", "ch5_deadline"]) {
  assert.doesNotMatch(text(data.dialogues.find(scene => scene.dialogue_id === id)), /棄権/);
}
console.log("ch5 home map: local story timing, the doctor's call from the first day (90-day deadline) and free choice passed");
