// 第5章、恋人のヌール（ドバイに住む）からのテレビ電話（#4640「遠距離のテレビ電話や時差のある朝を、恋人イベントとして」）。
// ヌールは地元のデートに誘ってこない（daily/romance.js の DUBAI_LOVERS）ので、帰国後の地元では朝のLIMEしか届かなかった。
// 地元・橙須の家で休むと、休む場面の代わりに未読の一本を読む（daily/calendar.js の chapterDef.restCall → daily/spots.js の restAtHome）。
// 台本は data/dialogue/ch5_noor_calls.json。一度きり・前の電話から NOOR_CALL_GAP 日おき・休む場面の巡回は進めない。
// 時差は五時間（日本の昼＝ドバイの朝、日本の夜＝ドバイの夕方）なので、台本ごとに昼・夜のどちらで読むかが決まっている。
// 恋人のときだけ。修羅場が未解決の間（ほかの恋人のLIMEも止まる）と、東京・ドバイ・隣町にいる間は届かない。
// 好感度・能力・お金は付けない（休んだ体力は restAtHome が戻す）。読了の記録は flags._ch5_noor_calls（場面ID→読んだ日）。
import { DB } from "../core/data.js";
import { readDialogues } from "../core/chapter-data.js";

export const NOOR_CALL_FLAG = "_ch5_noor_calls";
export const NOOR_CALL_FILE = "ch5_noor_calls";
/** 前の電話を読んだ日から、次の電話が届くまでの日数（同じ日の昼と夜に続けて鳴らない） */
export const NOOR_CALL_GAP = 2;
export const NOOR_CALLS = Object.freeze([
  { scene: "ch5_noor_call_morning", night: false }, // 日本の昼・ドバイの朝
  { scene: "ch5_noor_call_dusk", night: true },     // 日本の夜・ドバイの夕方
  { scene: "ch5_noor_call_father_cup", night: true },
].map(call => Object.freeze(call)));
export const NOOR_CALL_IDS = Object.freeze(NOOR_CALLS.map(call => call.scene));

const readDays = value => Object.values(value?.flags?.[NOOR_CALL_FLAG] || {}).filter(Number.isInteger);

/**
 * 今、家で休むと届くヌールの電話の台本ID。無ければ null（いつもの休む場面）。
 * @param options.night 夜の休みか（state.slot >= 1）
 */
export function noorCallId(value, { night = false } = {}) {
  if (value?.chapter !== 5 || value.phase !== "daily" || !(value.lovers || []).includes("noor")) return null;
  if (value.flags?._story_shuraba_unresolved) return null;
  const region = value.flags?._ch2_region;
  if (region && region !== "home") return null;
  const days = readDays(value);
  if (days.length && Math.max(...days) + NOOR_CALL_GAP > (value.day || 0)) return null;
  const read = value.flags?.[NOOR_CALL_FLAG] || {};
  return NOOR_CALLS.find(call => !read[call.scene] && call.night === !!night)?.scene || null;
}

/** 電話を読み終えた記録（読了後だけ。中断・LOAD では呼ばない）。 */
export function recordNoorCall(value, scene) {
  if (!value?.flags || !NOOR_CALL_IDS.includes(scene)) return false;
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
  return DB.dialogues[id]?.lines?.length ? { id, done: owner => recordNoorCall(owner, id) } : null;
}
