// 第3章で恋愛ルートを着地させる、あげは・ましろの告白の入口（#1930）。DOMを持たない純粋ロジック。
// あげはの締めくくりとマウスピースは第2章のMELTY PUFF（daily/bonds.js・#2023）。日常の告白予約は使わず、告白はここだけ。
// ましろの♥3の質問・締めくくり・マウスピースは daily/bonds.js（#2022）にあるが、告白はここの寄り道のまま（締めくくりからは予約しない）。
// #1930: 告白台本（data/dialogue/confession.json・IR20 の正式原稿）の中の返事（付き合う／友達のまま）を実回答にする。
// 好感度・訪問回数だけからは開かない。
// - ましろ: 第3章の任意4場面（ch3_mashiro_*）の後の寄り道 confession_mashiro（ch3-story-wiring.js）。
// - あげは（#1988・master_spec §24）: 他のヒロインと同じく、第2章の♥3の分岐（ch2_ageha_bond_question）で恋愛寄りに答え、
//   ♥5に達した場合だけ。帰郷後の再会 ch3_ageha_reunion の翌日、帰り際の confession_ageha（ch3-aftermath.js）。
//   満たさなければ告白は起きず、再会の後そのまま第3章完へ進む。
// - あげは（第5章・RMC03）: 第5章のMELTY PUFFで、問いが未回答なら第5章の問い、恋愛寄り・♥5なら告白（agehaChapterFiveRomanceScene）。
// ましろの告白は締めくくりから予約せず、この寄り道だけ。日常の夜の帰り道（daily/romance.js の maybeConfession）でも拾わない。
// このモジュールは import を持たない（ch3_menu_bgm.mjs の harness が実物を直接読む）。

export const CH3_CONFESSION_IDS = Object.freeze(["ageha", "mashiro"]);
export const AGEHA_CONFESSION_SCENES = Object.freeze(["confession_ageha", "confession_ageha_accept", "confession_ageha_reject"]);
/** あげはの♥3の分岐の選択肢 id（data/dialogue/ch2_ageha_story.json・core/stats.js AFFINITY_GATE_CHOICES と同じ）。 */
export const AGEHA_ROUTE_CHOICE = "bond_q1_ageha";
/** 告白は再会（帰郷した夜・dayAfterWin 2。STK23）の翌日の昼。再会と同じ日には起こさない（#1988）。 */
export const AGEHA_CONFESSION_DAY_AFTER_WIN = 3;
/** ♥5の下限ポイント（core/stats.js の AFFINITY_RANK_PTS[5] と同じ値。ch3_aftermath.mjs が一致を確認する）。 */
export const AGEHA_HEART_MAX_PTS = 66;

/** 返事で着地済みか。ましろは質問より先にお茶に行けるが、すでに友情を選んでいれば再度の告白は出さない。 */
export const confessionLanded = (value, id) => (value?.lovers || []).includes(id) || !!value?.flags?.[`_friend_${id}`]
  || value?.finales?.[id]?.route === "friend"
  || Object.values(value?.romanceChoices || {}).some(answer => answer?.char === id && answer.value === 0);

/** ♥3の分岐で恋愛寄りに答えたか。未回答・友情寄り・友達のままで着地した保存は恋愛と推測しない。 */
export function agehaRomanceChosen(value) {
  const answer = value?.romanceChoices?.[AGEHA_ROUTE_CHOICE];
  return !!answer && answer.char === "ageha" && Number.isFinite(answer.value) && answer.value > 0
    && !value.flags?._friend_ageha;
}

/** ♥5（好感度MAX）に達しているか。恋人は好感度MAX扱い（affinityLevel と同じ）。 */
export const agehaHeartsMax = value => (value?.lovers || []).includes("ageha")
  || (value?.affinity?.ageha || 0) >= AGEHA_HEART_MAX_PTS;

/**
 * あげはの告白を待つ保存か: 第3章の後日談を読み終え（再会まで読了）、♥3の分岐で恋愛寄り・♥5で、まだ着地していない。
 * 条件を満たす間は第4章へ進めない。満たさない保存は告白を飛ばして第3章完へ。
 */
export const agehaConfessionDue = value => value?.chapter === 3 && value.flags?._ch3_cleared === true
  && !confessionLanded(value, "ageha") && agehaRomanceChosen(value) && agehaHeartsMax(value);

/**
 * 告白の日（再会の翌日の昼）へ時計を進める。すでに進んでいれば何もしない（戻さない）。
 * 呼び出し側（ch3-aftermath.js）が true のとき syncTokyoVisits と保存を行う。
 * @returns 日時を変えたか
 */
export function beginAgehaConfessionDay(value) {
  if (!agehaConfessionDue(value)) return false;
  const winDay = value.flags._ch3_aftermath?.winDay;
  if (!Number.isInteger(winDay)) return false;
  const day = winDay + AGEHA_CONFESSION_DAY_AFTER_WIN + (value.flags._ch3_aftermath.tokyoTurns === 4 ? 1 : 0);
  if (value.day >= day) return false;
  value.day = day;
  value.slot = 0;
  return true;
}

/** ♥3の下限ポイント（core/stats.js の AFFINITY_RANK_PTS[3] と同じ値。ch3_lover_entry.mjs が一致を確認する）。 */
export const AGEHA_HEART_QUESTION_PTS = 33;
/** 第5章のMELTY PUFFで聞く♥3の問い（data/dialogue/ch5_shops.json。選択肢 id は第2章と同じ bond_q1_ageha）。 */
export const AGEHA_CH5_QUESTION = "ch5_ageha_bond_question";
/**
 * 第5章のMELTY PUFFで、通いの小会話の代わりに読むあげはの恋愛の入口（RMC03・2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」）。
 * 第2章で♥3の問いを受けずに終えた保存は、♥3に届いたら第5章の問いを聞く。恋愛寄りに答えて♥5なら、帰り際の告白（confession_ageha）。
 * 第3章の帰郷後の告白（agehaConfessionDue）を♥が足りずに越えた保存も、ここで告白に届く。着地済み・友情寄り・恋人なら null。
 * 呼び出し側（chapters/ch5-shops.js）は、帰国後の最初の小会話の後に読む。
 */
export function agehaChapterFiveRomanceScene(value) {
  if (value?.chapter !== 5 || confessionLanded(value, "ageha")) return null;
  if (!value.romanceChoices?.[AGEHA_ROUTE_CHOICE]) return (value.affinity?.ageha || 0) >= AGEHA_HEART_QUESTION_PTS ? AGEHA_CH5_QUESTION : null;
  return agehaRomanceChosen(value) && agehaHeartsMax(value) ? "confession_ageha" : null;
}

/** 読み終えた告白の中で実際に入った返事の場面（confession_<id>_accept|reject）。無ければ null。 */
export function confessionAnswer(visited, id) {
  const re = new RegExp(`^confession_${id}_(accept|reject)$`);
  return [...(visited || [])].reverse().find(scene => re.test(scene)) || null;
}
