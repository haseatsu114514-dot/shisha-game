// 章の最終日（大会・勝負の日）の判定（#2033）。第1〜4章は DAY14 のまま、第5章は日程が決まるまで博士の期限（章内日90日目・#5525）が最終日。
import assert from "node:assert/strict";
import { chapterDay, chapterFinalDay, chapterDaysLeft, atChapterFinalDay, chapterGoalLabel } from "../js/core/chapter-clock.js";
import { TOURNAMENT_DAY } from "../js/core/rules.js";

// 第1章: 通算日がそのまま章内日。大会は DAY14。
for (const day of [1, 7, 13, 14]) {
  const save = { chapter: 1, day, flags: {} };
  assert.equal(chapterFinalDay(save), TOURNAMENT_DAY);
  assert.equal(chapterDaysLeft(save), TOURNAMENT_DAY - day);
  assert.equal(atChapterFinalDay(save), day >= TOURNAMENT_DAY);
  assert.equal(chapterGoalLabel(save), "次の大会まで");
}

// 第2章: 章内日は開始日から数える。残り日数・最終日の判定は今までと同じ（14 − 章内日）。
const ch2 = (day) => ({ chapter: 2, day, flags: { _ch2_day1: { startDay: 15 } } });
assert.equal(chapterDay(ch2(15)), 1);
assert.equal(chapterDaysLeft(ch2(15)), 13);
assert.equal(chapterDaysLeft(ch2(28)), 0);
assert.equal(atChapterFinalDay(ch2(27)), false);
assert.equal(atChapterFinalDay(ch2(28)), true);

// 第5章: 博士と日程を決めるまでは、博士の期限（章内日90日目・#5525）が最終日。
// 残り日数は期限までを出し、90日目の朝に最終日へ達する（強制の勝負の日）。
const ch5 = (day, matchDay) => ({ chapter: 5, day, flags: { _ch5: { startDay: 60, ...(matchDay === undefined ? {} : { matchDay }) } } });
assert.equal(chapterFinalDay(ch5(60)), 90);
assert.equal(chapterDaysLeft(ch5(60)), 89);
assert.equal(chapterDaysLeft(ch5(61)), 88);
assert.equal(chapterDaysLeft(ch5(80)), 69);
assert.equal(chapterDaysLeft(ch5(148)), 1);
assert.equal(chapterDaysLeft(ch5(149)), 0);
assert.equal(chapterDaysLeft(ch5(200)), 0);
for (const day of [60, 61, 80, 148]) {
  assert.equal(atChapterFinalDay(ch5(day)), false);
}
assert.equal(atChapterFinalDay(ch5(149)), true);
assert.equal(atChapterFinalDay(ch5(200)), true);
assert.equal(chapterGoalLabel(ch5(60)), "勝負の日まで");
// 日程が決まったら、その日が最終日（通算日 → 章内日）。期限より優先する。
assert.equal(chapterFinalDay(ch5(63, 64)), 5);
assert.equal(chapterDaysLeft(ch5(63, 64)), 1);
assert.equal(atChapterFinalDay(ch5(63, 64)), false);
assert.equal(atChapterFinalDay(ch5(64, 64)), true);
// 壊れた値は「未定」として読む。開始日が読めなければ期限も決まらない。
// 日程だけが壊れている場合は、開始日が有効なら期限（90日目）が最終日になる。
assert.equal(chapterFinalDay(ch5(63, "64")), 90);
assert.equal(chapterFinalDay({ chapter: 5, day: 63, flags: {} }), null);

console.log("chapter_final_day: ok");
