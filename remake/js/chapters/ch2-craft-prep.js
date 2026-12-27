// 第2章の大会準備で、実際に一台作る場面（VOL13）。第1章の DAY3「基礎の確認」・前日リハーサル・工程別の練習を流用する。
// tonari を選んだ時、期間中で未読なら「スミさんに見てもらう／いつものtonari」を先に聞く（任意。地図の tonari に「！」）。
// 基礎の確認（DAY2〜4）は店の葉（まかない）で一台、調整なし。課題の苺は当日に主催が出すので、まだ使わない。
// 中間の確認（DAY7〜9。第1章 DAY7 の中間準備にあたる）は店の葉で一台＋調整2回。苺はまだ使わない。
// DAY6 の検査と「残る匂い」で自分で吸って確かめるのをやめた後なので、味はスミさんが見る。苺の試作（DAY9 夜以降）より前。
// 最後の通し（DAY11〜12）は本番と同じ一台（15gのうち苺4g以上・主催支給の苺あり・調整2回）。工程を選んだ練習も選べる。
// どれも1行動・基本体力16。行動の経験値は共通の精算で受け取る。基礎と中間はまかない優先、通しは葉を消費しない。
// tonari で夜の本編がある日（DAY4・5・10・13）は calendar が tonari を塞ぐので、実際に選べるのはその前後の日。
import { state } from "../core/state.js";
import { DB } from "../core/data.js";
import { shishaStamina } from "../core/growth-effects.js";
import { practiceScore } from "../craft/practice-score.js";
import { addStamina } from "../core/stats.js";
import { modal } from "../core/ui.js";
import { play } from "../vn/engine.js";
import { chooseDrill } from "../daily/tonari.js";

export const CH2_CRAFT_PREP = Object.freeze([
  Object.freeze({ id: "basics", from: 2, until: 4, label: "基礎の確認", intro: "ch2_prep_basics_intro",
    body: "県大会の前にスミさんに一台見てもらう。調整はなし。<br>まかないの葉を優先し、足りない分は私物を使う。<br>1行動と体力を使い、経験値を獲得。" }),
  Object.freeze({ id: "midcheck", from: 7, until: 9, label: "中間の確認", intro: "ch2_prep_midcheck_intro",
    body: "大会までの折り返し。一台作り、吸われた後に2回調整する。<br>まかないの葉を優先し、足りない分は私物を使う。<br>1行動と体力を使い、経験値を獲得。" }),
  Object.freeze({ id: "rehearsal", from: 11, until: 12, label: "最後の通し", intro: "ch2_prep_rehearsal_intro",
    body: "苺4g以上（支給可）で計15g。審査はゲーム内30分、調整2回。<br>葉は減らず、1行動と体力で経験値を獲得。" }),
]);
const RESULTS = { basics: ["end", "failed"], midcheck: ["good", "rough", "failed"], rehearsal: ["great", "good", "rough", "burnt", "drill"] };
export const CH2_CRAFT_PREP_IDS = Object.freeze(CH2_CRAFT_PREP.flatMap(prep =>
  [prep.intro, ...RESULTS[prep.id].map(result => `ch2_prep_${prep.id}_${result}`)]));
export const craftPrepDoneKey = id => `_ch2_prep_${id}_done`;

/** いま tonari で受けられる大会準備（第2章の準備期間・期間内・未完了・台本あり）。 */
export function craftPrepDue(value = state) {
  if (!value || value.chapter !== 2 || value.phase !== "daily") return null;
  const startDay = value.flags?._ch2_day1?.startDay;
  if (!Number.isInteger(startDay)) return null;
  const day = value.day - startDay + 1;
  return CH2_CRAFT_PREP.find(prep => day >= prep.from && day <= prep.until && !value.flags[craftPrepDoneKey(prep.id)]
    && CH2_CRAFT_PREP_IDS.filter(id => id.startsWith(`ch2_prep_${prep.id}_`)).every(id => DB.dialogues[id]?.lines?.length)) || null;
}

/** 穴・炭・完成品・調整2回の平均。 */
export function rehearsalGrade(cs, computeShisha) {
  if (!cs || cs.failed) return "burnt";
  const score = practiceScore(cs, computeShisha(cs).craftQuality, 2);
  return score >= 85 ? "great" : score >= 68 ? "good" : "rough";
}

/**
 * tonari を選んだ時に呼ぶ。null なら通常の tonari メニューへ（「いつものtonari」）。
 * 練習は提供まで終えて初めて完了にする（中断・LOADでは既読も体力も残さない）。保存は calendar の行動の精算に任せる。
 */
export async function offerCraftPrep(prep, { staminaGuard, bg, trial = false }) {
  const owner = state;
  const options = prep.id !== "rehearsal"
    ? [{ label: "スミさんに一台見てもらう", value: "full", primary: true, test: "ch2-prep-full" }]
    : [{ label: "通しで一台（本番と同じ）", value: "full", primary: true, test: "ch2-prep-full" },
      { label: "工程を選んで練習する", value: "drill", test: "ch2-prep-drill" }];
  options.push({ label: trial ? "いつものtonariへ（苺の試作もここ）" : "いつものtonariへ", value: "usual", test: "ch2-prep-usual" }, { label: "やめておく", value: "cancel", test: "ch2-prep-cancel" });
  const pick = await modal({ title: `大会準備：${prep.label}`, body: prep.body, options });
  if (state !== owner || !pick || pick === "cancel") return { used: false, exerted: false };
  if (pick === "usual") return null;
  let drill = null;
  if (pick === "drill") {
    drill = await chooseDrill({ title: "最後の部分練習", lead: "気になる工程を練習しよう。部分練習でも経験値が入ります。", allowBack: true });
    if (state !== owner || !drill) return { used: false, exerted: false };
  }
  const stamina = drill ? -16 : shishaStamina(owner, -16);
  if (!(await staminaGuard(stamina)) || state !== owner) return { used: false, exerted: false };
  const read = async script => {
    const result = await play(script, { bg });
    return state === owner && !!result && !result.cancelled;
  };
  const isCurrent = () => state === owner;
  let result, otherFailure = false;
  if (drill) {
    // 体力は作業の前に引く（作業中の疲れの表情に出す・まかない練習と同じ）。中断なら保存せず行動にもしない。
    addStamina(stamina);
    const { runDrill } = await import("../craft/session.js");
    const tier = await runDrill(drill);
    if (state !== owner) return { used: false, exerted: false };
    owner.best[drill] = Math.max(owner.best[drill] ?? -1, tier);
    result = "drill";
  } else {
    if (!await read(prep.intro)) return { used: false, exerted: false };
    addStamina(stamina);
    const { runFullPractice } = await import("../craft/practice.js");
    // 基礎の確認・中間の確認は店の葉（まかない）。中間は第1章 DAY7 と同じく調整2回まで通す。
    const basics = prep.id === "basics", mid = prep.id === "midcheck";
    const cs = await runFullPractice({ kind: basics ? "early" : prep.id, adjustments: !basics, staffPractice: basics || mid, isCurrent });
    if (state !== owner || !cs || cs.cancelled || !cs.pullDone && !cs.failed) return { used: false, exerted: false };
    if (basics) result = cs.failed ? "failed" : "end";
    else {
      const grade = rehearsalGrade(cs, (await import("../craft/score.js")).computeShisha);
      // 中間は第1章の中間講評と同じく good / rough の二択（境界68）。崩れた一台は別の講評。
      result = !mid ? grade : grade === "burnt" ? "failed" : grade === "rough" ? "rough" : "good";
    }
    // 評価・既読は従来どおり。焦げた匂いの講評は、吸い出しで実際に焦がした時だけ。
    otherFailure = result === "burnt" && cs.pull?.failed !== "burnt";
  }
  const id = `ch2_prep_${prep.id}_${result}`;
  const scene = DB.dialogues[id];
  if (!await read(otherFailure ? { ...scene, lines: scene.branches.other_failure } : id)) return { used: false, exerted: false };
  owner.visitedDay.tonari_practice = owner.day;
  owner.flags[craftPrepDoneKey(prep.id)] = true;
  if (prep.id === "rehearsal") owner.flags._ch2_prep_rehearsal_result = result;
  return { used: true, exerted: true, exp: { key: "tonari_practice", place: "tonari_practice" } };
}
