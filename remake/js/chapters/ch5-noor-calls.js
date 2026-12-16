// 第5章、恋人のヌール（ドバイに住む）からのテレビ電話（#4640「遠距離のテレビ電話や時差のある朝を、恋人イベントとして」）。
// ヌールは地元のデートに誘ってこない（daily/romance.js の DUBAI_LOVERS）ので、帰国後の地元では朝のLIMEしか届かなかった。
// 地元・橙須の家で休むと、休む場面の代わりに未読の一本を読む（daily/calendar.js の chapterDef.restCall → daily/spots.js の restAtHome）。
// 台本は data/dialogue/ch5_noor_calls.json。最初の三本は一度ずつ。その後は短い近況を間隔を空けて巡回する。
// 時差は五時間（日本の昼＝ドバイの朝、日本の夜＝ドバイの夕方）なので、台本ごとに昼・夜のどちらで読むかが決まっている。
// 恋人のときだけ。修羅場が未解決の間（ほかの恋人のLIMEも止まる）と、東京・ドバイ・隣町にいる間は届かない。
// 通話を終えた時だけデートの半分の絆。flags._ch5_noor_calls（場面ID→最後に読んだ日）は既存の記録を使う。
import { DB } from "../core/data.js";
import { readDialogues } from "../core/chapter-data.js";
import { state } from "../core/state.js";
import { currentCondition, gainAffinity, prepareLoveAffinity, privateBondScope } from "../core/stats.js";

export const NOOR_CALL_FLAG = "_ch5_noor_calls";
export const NOOR_CALL_FILE = "ch5_noor_calls";
/** 前の電話を読んだ日から、次の電話が届くまでの日数（同じ日の昼と夜に続けて鳴らない） */
export const NOOR_CALL_GAP = 2;
export const NOOR_REPEAT_GAP = 5;
export const NOOR_CALLS = Object.freeze([
  { scene: "ch5_noor_call_morning", night: false }, // 日本の昼・ドバイの朝
  { scene: "ch5_noor_call_dusk", night: true },     // 日本の夜・ドバイの夕方
  { scene: "ch5_noor_call_father_cup", night: true },
  { scene: "ch5_noor_call_toast", night: false, repeat: true },
  { scene: "ch5_noor_call_wind", night: false, repeat: true },
  { scene: "ch5_noor_call_window", night: true, repeat: true },
  { scene: "ch5_noor_call_tea", night: true, repeat: true },
].map(call => Object.freeze(call)));
const TOPIC = "ch5_noor_pick_filling";
const ANSWERS = ["ch5_noor_pick_cheese", "ch5_noor_pick_honey"];
export const NOOR_CALL_IDS = Object.freeze([...NOOR_CALLS.map(call => call.scene), TOPIC, ...ANSWERS]);

const readDays = value => Object.values(value?.flags?.[NOOR_CALL_FLAG] || {}).filter(Number.isInteger);

/**
 * 今、家で休むと届くヌールの電話の台本ID。無ければ null（いつもの休む場面）。
 * @param options.night 夜の休みか（state.slot >= 1）
 */
export function noorCallId(value, { night = false } = {}) {
  if (value?.chapter !== 5 || value.phase !== "daily" || !(value.lovers || []).includes("noor")) return null;
  if (value.flags?._story_shuraba_unresolved) return null;
  // 体調不良の休みには電話が入らない（calendar.js）。人間関係の案内でも同じ日に予告しない。
  if (value.flags?._cold_pending || value === state && currentCondition().health === "red"
    || value.restDay?.chapter === value.chapter && value.restDay.day === value.day && value.restDay.illnessHealth) return null;
  const region = value.flags?._ch2_region;
  if (region && region !== "home") return null;
  const days = readDays(value);
  const read = value.flags?.[NOOR_CALL_FLAG] || {};
  const since = days.length ? value.day - Math.max(...days) : Infinity;
  if (since < NOOR_CALL_GAP) return null;
  const first = NOOR_CALLS.filter(call => !call.repeat && !Number.isInteger(read[call.scene]));
  if (first.length) return first.find(call => call.night === !!night)?.scene || null;
  if (since < NOOR_REPEAT_GAP) return null;
  // 同じ時間帯だけ休んでも、前回と違う近況になるよう最後に話した日が古い順に選ぶ。
  return NOOR_CALLS.filter(call => call.repeat && call.night === !!night)
    .sort((a, b) => (read[a.scene] || 0) - (read[b.scene] || 0))[0]?.scene || null;
}

/** 電話を読み終えた記録（読了後だけ。中断・LOAD では呼ばない）。 */
export function recordNoorCall(value, scene) {
  const call = NOOR_CALLS.find(entry => entry.scene === scene);
  if (!value?.flags || !call || noorCallId(value, call) !== scene) return false;
  value.flags[NOOR_CALL_FLAG] = { ...(value.flags[NOOR_CALL_FLAG] || {}), [scene]: value.day };
  return true;
}

let loading = null;
/**
 * 家で休む時に読む電話（daily/calendar.js の chapterDef.restCall の形）。{ id, done } か null。
 * 台本は使う時に読む。読めなければ今回は見送り、いつもの休む場面にする。
 */
export async function noorRestCall(value, { night = false } = {}) {
  const id = noorCallId(value, { night });
  if (!id) return null;
  if (!DB.dialogues[id]?.lines?.length) {
    loading ||= readDialogues(NOOR_CALL_FILE, NOOR_CALL_IDS).then(found => { Object.assign(DB.dialogues, found); })
      .finally(() => { loading = null; });
    try { await loading; } catch { return null; }
  }
  if (!DB.dialogues[id]?.lines?.length || state !== value) return null;
  const day = value.day;
  await prepareLoveAffinity(["noor"]);
  if (state !== value || value.day !== day) return null;
  // パンを分ける昼の電話で一度だけ。選んだ返事まで読んだ時に、通話の既読と一緒に覚える。
  const followUp = id === "ch5_noor_call_toast" && !value.flags[NOOR_CALL_FLAG]?.filling ? TOPIC : null;
  return { id, followUp, done(owner, reply) {
    if (owner !== value || state !== owner || owner.day !== day || !recordNoorCall(owner, id)) return false;
    const answer = followUp && ANSWERS.find(key => reply?.visited?.includes(key));
    if (answer) owner.flags[NOOR_CALL_FLAG].filling = answer;
    const restore = privateBondScope();
    try { gainAffinity("noor", 5); } finally { restore(); }
    return true;
  } };
}
