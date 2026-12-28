// 東京の自由時間に地図から選ぶ行き先（#1655）。「訪ねる理由」と結果を持つ一行動。
// DOMを持たない判定と確定。再生・演出は ch3-activities.js が担う。
import { chapterThreeScenes, chapterThreeProgress, completeChapterThreeFreeTime, recordVolkUmbrella } from "./ch3-progress.js";
import { chapterThreeActivityWindow } from "./ch3-activity-progress.js";
import { tokyoWindowReserved, tokyoGymWindowAllowed } from "../core/tokyo-clock.js";
import { visitAffinity } from "../core/stats.js";
import { shiftBasePay } from "../core/shift-pay.js";
import { rainyFor } from "../daily/weather.js";
import { tournamentFinished } from "../core/story-context.js";
import { trialRecord } from "./ch3-trial-progress.js";

/**
 * after=この必須場面を読んでから、before=この場面を読む前まで。met=この人物と面識がある時だけ。repeat=自由時間ごとに選べる。
 * stamina は消耗（負）か回復（正）。stat は自分で選び体力を使った行動だけの成長候補。
 * affinityWith は任意の外出で好感度が付く相手。台本には報酬行を置かず、確定時に outingAffinity で付ける。
 * talks は通うたびに読む台本（1回目は先頭、2回目からは残りを巡回）。reasonAgain は2回目からの理由。
 * regular は通いの行き先。同じ場所に一度きりの行き先がある間は出さない（そちらを先に読む）。
 * bg は場所の既定と違う背景（てつこは裏口）。toast は読了後の一言（省略時は結果から決める）。
 *
 * 好感度のつり合い（2026-11-02 オーナー指定・台帳 AFB02）: 第3章でも、ライバル3人のうち2人を多少寄り道しても
 * ♥5にできるように、洞吹の煙幕とスティーブ（客として来るmukai・Smoke & Glory）に何度でも通える。ヴォルクの鉄の煙も
 * 初来店の後は同じく通える（RVE07）。値は第1・2章と同じ
 * visitAffinity（一度きりの話と通いの1回目は段階会話の +16、通いの2回目からは小会話の +8）。本筋の場面には付けない。
 */
export const TOKYO_OUTINGS = Object.freeze([
  { id: "mukai_help", place: "mukai", label: "店番ゲームで働く", repeat: true, stamina: -14, money: 8000, stat: "charm",
    reason: { lost: "味が戻るまでは、煙の量と客の顔で手伝える", back: "戻った舌で、客席の調整を任せてもらう" } },
  // 洞吹の好感度は煙幕への外出で付く（#2028・AFB02）。♥1でLIME交換の任意場面が開く（ch3-story-wiring.js）。
  // roamLead: 一服をしない行動（"talk"＝話だけ／"work"＝店番）。後で居合わせた人の書き出しを合わせる（daily/roamers.js・#5659）
  { id: "enmaku_notes", place: "enmaku", after: "ch3_ayatori_first", before: "ch3_ayatori_advice", label: "煙幕に顔を出す",
    stamina: -10, stat: "insight", affinityWith: "ayatori", roamLead: "talk", reason: "洞吹のノートに、何が書いてあるか聞きに行く" },
  { id: "enmaku_answer", place: "enmaku", after: "ch3_ayatori_advice", label: "煙幕に顔を出す",
    stamina: -10, stat: "sense", affinityWith: "ayatori", roamLead: "talk", reason: "どうしたいか、洞吹に答えを返しに行く" },
  // 煙幕に通う（AFB02）。一度きりの話を読み終えてから、何度でも寄れる。
  { id: "enmaku_visit", place: "enmaku", after: "ch3_ayatori_first", label: "煙幕で一服する", repeat: true, regular: true,
    talks: ["ch3_outing_enmaku_visit", "ch3_outing_enmaku_visit_b",
      "ch3_outing_enmaku_visit_h", // #5055: 噂を流す b の次。第3章の残り日数で読める位置へ
      "ch3_outing_enmaku_visit_c", "ch3_outing_enmaku_visit_d", "ch3_outing_enmaku_visit_e",
      "ch3_outing_enmaku_visit_f", "ch3_outing_enmaku_visit_g"], // #3097: e〜g
    stamina: -10, stat: "insight", affinityWith: "ayatori", reason: "洞吹の店で、少し一緒に過ごす" },
  // スティーブがmukaiへ客として来る（#1696）。タイマー越しに香りの山を逃す癖と、全国へ来た理由。店を訪ねる前まで
  // 何度でも来る（AFB02。2回目からは合図を試す回と、客の顔の回を交互）。
  { id: "mukai_steve", place: "mukai", before: "ch3_steve_low_heat", met: "steve", label: "スティーブを迎える", repeat: true,
    talks: ["ch3_outing_mukai_steve", "ch3_outing_mukai_steve_b", "ch3_outing_mukai_steve_c"],
    stamina: -8, money: 3000, stat: "insight", affinityWith: "steve", roamLead: "work",
    reason: "配達先のスティーブが、今日は客として来るらしい", reasonAgain: "スティーブが、また客として来るらしい" },
  // 味の会話（#2028）。マウンテンミストを低い熱で待つ一台。
  { id: "steve_timer", place: "steve", after: "ch3_steve_low_heat", label: "Smoke & Glory に寄る",
    stamina: -10, stat: "technique", affinityWith: "steve", reason: "タイマーを置く場所を、もう一度見せてもらう" },
  // Smoke & Glory に通う（AFB02）。味の会話の後に、何度でも寄れる。
  { id: "steve_visit", place: "steve", after: "ch3_steve_low_heat", label: "Smoke & Glory で一服する", repeat: true, regular: true,
    talks: ["ch3_outing_steve_visit", "ch3_outing_steve_visit_b", "ch3_outing_steve_visit_c",
      "ch3_outing_steve_visit_d", "ch3_outing_steve_visit_e", "ch3_outing_steve_visit_f"], // #3097: d〜f
    stamina: -10, stat: "technique", affinityWith: "steve", reason: "スティーブの店で、少し一緒に過ごす" },
  // 鉄の煙に通う（2026-11-11 オーナー「推奨で全部」RVE07）。洞吹・スティーブと同じく、初来店（DAY12夜）の後に何度でも寄れる。
  // 大会の前後どちらでも読む小会話（再訪・LIME交換などの段階の寄り道は ch3-story-wiring.js の任意場面のまま）。
  { id: "volk_visit", place: "volk", after: "ch3_volk_first", label: "鉄の煙で一服する", repeat: true, regular: true,
    talks: ["ch3_outing_volk_visit", "ch3_outing_volk_visit_b", "ch3_outing_volk_visit_c",
      "ch3_outing_volk_visit_d", "ch3_outing_volk_visit_e", "ch3_outing_volk_visit_f"], // #3097: d〜f
    stamina: -10, stat: "technique", affinityWith: "volk", reason: "ヴォルクの店で、少し一緒に過ごす" },
  { id: "park_walk", place: "park", label: "公園を歩く", repeat: true, stamina: 20,
    reason: "何も決めずに歩いて、少し体を休める" },
  // mukaiの看板猫てつこ（#1993）。体力だけ少し戻す。能力・好感度は増やさない。
  // 通うほど懐いていく（2026-11-02 オーナー「てつこは店の裏で世話したい」）: 素っ気ない→ブラシ→待っている→自分から寄ってくる、
  // その後は懐いた後の場面を巡回する（stages の順に読み、尽きたら loop を回す）。
  { id: "tetsuko", place: "mukai", label: "裏口のてつこに会う", repeat: true, stamina: 12, bg: "bg_mukai_backdoor",
    stages: ["ch3_outing_tetsuko", "ch3_outing_tetsuko_brush", "ch3_outing_tetsuko_wait", "ch3_outing_tetsuko_trust"],
    loop: ["ch3_outing_tetsuko_lap", "ch3_outing_tetsuko_belly", "ch3_outing_tetsuko_door",
      "ch3_outing_tetsuko_box", "ch3_outing_tetsuko_sit", "ch3_outing_tetsuko_tongue"], // #3097: 懐いた後の巡回を6本に
    toast: "てつこに、少し元気をもらった", reason: "裏口で、てつこと少し過ごす" },
]);
export const OUTINGS_FLAG = "_ch3_outings";
// 外出で今日会った人（人物ID→"章:日"）。その日の通常の在店客（daily/roamers.js の居合わせ）で
// 同じ人が重ねて出ないようにする（#5659）。読み手は roamers.js が同じキーで読む。
export const OUTING_MET_DAY_FLAG = "_ch3_outing_met_day";
/** 今日の外出で、その人にもう会ったか（読むだけ）。 */
export const outingMetToday = (value, person) =>
  value?.flags?.[OUTING_MET_DAY_FLAG]?.[person] === `${value?.chapter}:${value?.day}`;
// mukaiのシフトの導入（#3097・RLS03）。味が戻る前は手伝いの回数で、戻った後は戻ってからの回数（mukai_help_back）で巡回する。
// 戻った後の1回目は、いつも「味、ちゃんと戻ってきたねぇ」の場面から。
// d〜f はムカイさんが話す回（RLS10・第3章はムカイさんを厚く描く）。少ない回数でも読めるよう、ましろの回と交互に置く。
const MUKAI_HELP_TALKS = Object.freeze({
  lost: Object.freeze(["ch3_outing_mukai_help_lost", "ch3_outing_mukai_help_lost_d", "ch3_outing_mukai_help_lost_b",
    "ch3_outing_mukai_help_lost_e", "ch3_outing_mukai_help_lost_c", "ch3_outing_mukai_help_lost_f"]),
  back: Object.freeze(["ch3_outing_mukai_help", "ch3_outing_mukai_help_d", "ch3_outing_mukai_help_b",
    "ch3_outing_mukai_help_e", "ch3_outing_mukai_help_c", "ch3_outing_mukai_help_f"]),
});
// 雨の日の版（#3097 計画 3-1・PR-G）。雨の日だけ、通常の巡回の代わりに読む（第1章の観音堂・カフェの雨の回と同じ考え方）。
// 手伝いは、最初の1回と味が戻った後の1回目だけは通常の場面（導入と「味、ちゃんと戻ってきたねぇ」）を優先する。
// 手伝いの雨版は味が戻る前後のどちらでも読める台本で、雨の回数（mukai_help_rain）で巡回する。手伝いの回数は通常どおり数える。
// 公園の雨版は昼夜で1本ずつ。雨で歩いた回は、昼夜の巡回の回数を進めない（晴れの日に初回の場面から読める）。
const MUKAI_HELP_RAIN = Object.freeze(["ch3_outing_mukai_help_rain", "ch3_outing_mukai_help_rain_b"]);
const PARK_RAIN = Object.freeze({ day: "ch3_outing_park_walk_day_rain", night: "ch3_outing_park_walk_night_rain" });
// 公園の2回目からの巡回（昼夜それぞれ。#3097 で b・c に d・e、さらに f・g、RLS09 で h を足した）
const PARK_REVISITS = Object.freeze(["b", "c", "d", "e", "f", "g", "h"]);
const visitCount = raw => Math.max(0, Math.floor(Number(raw)) || 0);
const RECOVERY_SCENE = "ch3_taste_return";

// 奥の部屋で休む（ch3-tokyo-daily.js）: 初回は ch3_tokyo_room_rest、2回目からは日常の小品を巡回する（#3097。公園の散歩と同じ読み分け）。
// 雨の日の版（#3097 計画 3-1・PR-G）は、2回目以降の雨の日だけ巡回の代わりに読み、巡回の回数は進めない。
const ROOM_REST_FLAG = "_ch3_room_rests";
const ROOM_REST_AGAIN = Object.freeze(["b", "c", "d", "e", "f", "g", "h", "i", "j", "k"].map(suffix => `ch3_tokyo_room_rest_${suffix}`)); // #3097 第2弾で f〜h、RLS09 で i〜k
const ROOM_REST_RAIN = "ch3_tokyo_room_rest_rain";
export const ROOM_REST_IDS = Object.freeze(["ch3_tokyo_room_rest", ...ROOM_REST_AGAIN, ROOM_REST_RAIN]);
const roomRestCount = value => visitCount(value?.flags?.[ROOM_REST_FLAG]);
/** 奥の部屋で休む回の台本ID（読むだけ）。 */
export function roomRestId(value) {
  const count = roomRestCount(value);
  if (count && rainyFor(value)) return ROOM_REST_RAIN;
  return count ? ROOM_REST_AGAIN[(count - 1) % ROOM_REST_AGAIN.length] : "ch3_tokyo_room_rest";
}
/** 奥の部屋で休んだ回を記録する（読了後）。雨の日の版を読んだ回は、晴れの日の巡回を進めない。 */
export function recordRoomRest(value) {
  if (roomRestId(value) === ROOM_REST_RAIN) return;
  value.flags[ROOM_REST_FLAG] = roomRestCount(value) + 1;
}

// 奥の部屋で休むと届く、地元からの電話（#3097 第2弾・2026-11-21 オーナー「交友を1章以降も厚く」）。台本は data/dialogue/ch3_home_calls.json。
// 初回の休み（部屋の場面）の後、休むたびに未読の一本を、休む場面の代わりに読む（一度きり。休む場面の巡回は進めない）。
// LIMEの連絡先にいる人だけ。night は夜だけ読める電話（閉店後の店・夜更けの話）。夜は、本筋の場面や遠くからの電話が入る夜には出さない。
// 全国大会の前の暮らしの電話なので、大会の後は出さない（交流の時系列ルール。core/story-context.js）。
export const HOME_CALL_FLAG = "_ch3_home_calls";
export const HOME_CALLS = Object.freeze([
  { scene: "ch3_home_call_sumi_fan", from: "sumi" },
  { scene: "ch3_home_call_adam_exit", from: "adam" },
  { scene: "ch3_home_call_samechan_movie", from: "samechan", night: true },
  { scene: "ch3_home_call_rio_face", from: "rio" },
  // DAL02: 券売機の「切符は、連れが買った」の行き先。閉園した遊園地と、アダムの夢（十年後のダブルアップルランド）
  { scene: "ch3_home_call_adam_park", from: "adam" },
  { scene: "ch3_home_call_sumi_pocket", from: "sumi", night: true },
  { scene: "ch3_home_call_kumicho_bow", from: "kumicho" },
  { scene: "ch3_home_call_kuraudo_last_song", from: "kuraudo", night: true },
  // #3097 第3弾: みんと（東京編のチェキの枠）・スミさん（冷蔵庫のプリン）・サメちゃん（東京の水族館のシロワニ）
  { scene: "ch3_home_call_minto_frame", from: "minto" },
  { scene: "ch3_home_call_sumi_pudding", from: "sumi", night: true },
  { scene: "ch3_home_call_samechan_aquarium", from: "samechan" },
  // VOL23: つむぎ・あげは・ひよりからも届く。店を持つ人たちの日常の電話も増やす。
  { scene: "ch3_home_call_tsumugi_reserved_seat", from: "tsumugi" },
  { scene: "ch3_home_call_ageha_curtain", from: "ageha" },
  { scene: "ch3_home_call_hiyori_umbrella", from: "hiyori" },
  { scene: "ch3_home_call_adam_menu_back", from: "adam" },
  { scene: "ch3_home_call_rio_attachment", from: "rio" },
  { scene: "ch3_home_call_kumicho_glasses", from: "kumicho" },
  { scene: "ch3_home_call_tsumugi_blue", from: "tsumugi" },
  { scene: "ch3_home_call_kuraudo_wrong_case", from: "kuraudo", night: true },
].map(call => Object.freeze(call)));
export const HOME_CALL_IDS = Object.freeze(HOME_CALLS.map(call => call.scene));
/**
 * 今、奥の部屋で休むと届く電話の台本ID（読むだけ）。無ければ null（いつもの休む場面を読む）。
 * @param options.night 夜の休みか
 * @param options.busy その夜に本筋の場面か遠くからの電話が入っているか（ch3-tokyo-daily.js が判定する。夜だけ見る）
 * @param options.away (id) => 今は地元にいない人か（東京へ来ている恋人など）
 */
export function homeCallId(value, { night = false, busy = false, away = () => false } = {}) {
  if (value?.chapter !== 3 || tournamentFinished(value, 3) || !roomRestCount(value) || night && busy) return null;
  const read = value.flags?.[HOME_CALL_FLAG] || {};
  const contacts = Array.isArray(value.contacts) ? value.contacts : [];
  return HOME_CALLS.find(call => !read[call.scene] && (night || !call.night)
    && contacts.includes(call.from) && !away(call.from))?.scene || null;
}
/** 電話を読んだ記録（読了後）。休む場面の巡回の回数は進めない。 */
export function recordHomeCall(value, scene) {
  if (!HOME_CALL_IDS.includes(scene)) return;
  value.flags[HOME_CALL_FLAG] = { ...(value.flags[HOME_CALL_FLAG] || {}), [scene]: true };
}

/** 店番が続く回だけ結びを替える。旧行程の手伝いは会話だけで精算する。 */
export function outingScript(value, scene, { shift = false } = {}) {
  const branches = scene?.branches;
  if (shift && branches?.shift_start) return { ...scene, lines: [...scene.lines.slice(0, -1), ...branches.shift_start] };
  if (scene?.dialogue_id !== "ch3_outing_enmaku_answer") return scene;
  // 試作を報告する枝の一言目だけを実績に合わせる。大会後・未試作の会話はそのまま。
  const result = trialRecord(value, "ayatori")?.result;
  const reply = result === "rough" ? branches.tried_rough : result === "failed" ? branches.tried_failed : null;
  if (!reply) return scene;
  return { ...scene, branches: { ...branches, tried: [...reply, ...branches.tried.slice(1)] } };
}

/** 台本ID。手伝いは味が戻る前後、公園は昼夜、通う行き先は回数で読み分ける。 */
export function outingDialogueId(value, outing, window = null) {
  if (outing.stages?.length) {
    const count = outingCounts(value)[outing.id] || 0;
    return count < outing.stages.length ? outing.stages[count] : outing.loop[(count - outing.stages.length) % outing.loop.length];
  }
  if (outing.talks?.length) {
    const count = outingCounts(value)[outing.id] || 0;
    return count === 0 || outing.talks.length === 1 ? outing.talks[0] : outing.talks[1 + (count - 1) % (outing.talks.length - 1)];
  }
  if (outing.id === "mukai_help") {
    if (rainyOuting(value, outing.id)) return MUKAI_HELP_RAIN[visitCount(outingCounts(value).mukai_help_rain) % MUKAI_HELP_RAIN.length];
    const back = tasteRecovered(value), talks = MUKAI_HELP_TALKS[back ? "back" : "lost"];
    return talks[visitCount(outingCounts(value)[back ? "mukai_help_back" : "mukai_help"]) % talks.length];
  }
  if (outing.id === "park_walk") {
    if (rainyOuting(value, outing.id)) return PARK_RAIN[(window?.slot ?? value.slot) ? "night" : "day"];
    const base = `ch3_outing_park_walk_${(window?.slot ?? value.slot) ? "night" : "day"}`;
    const count = outingCounts(value)[`park_walk_${(window?.slot ?? value.slot) ? "night" : "day"}`] || 0;
    // 昼夜を別に数える。旧セーブの合計から時間帯を推測せず、それぞれの初回から読む（SPV04）。
    return count ? `${base}_${PARK_REVISITS[(count - 1) % PARK_REVISITS.length]}` : base;
  }
  return `ch3_outing_${outing.id}`;
}
/**
 * 今日の手伝い・公園を雨の日の版で読むか（読むだけ）。雨は保存済みの天気の種で決まる（daily/weather.js）。
 * 手伝いの最初の1回と、味が戻った後の1回目は、雨でも通常の場面を読む。
 */
export function rainyOuting(value, id) {
  if (id !== "mukai_help" && id !== "park_walk") return false;
  if (!rainyFor(value)) return false;
  if (id === "park_walk") return true;
  const counts = outingCounts(value);
  return visitCount(counts.mukai_help) > 0 && (!tasteRecovered(value) || visitCount(counts.mukai_help_back) > 0);
}
export const TETSUKO_NAME_SCENE = "ch3_outing_tetsuko_name";
export async function hearTetsukoName(value, read) {
  if (!value.met?.mashiro || !(outingCounts(value).tetsuko >= 1) || value.flags._tetsuko_name_known) return true;
  if (!await read(TETSUKO_NAME_SCENE)) return false;
  value.flags._tetsuko_name_known = true;
  return true;
}
export const OUTING_DIALOGUE_IDS = Object.freeze([TETSUKO_NAME_SCENE, ...MUKAI_HELP_TALKS.lost, ...MUKAI_HELP_TALKS.back, ...MUKAI_HELP_RAIN,
  ...Object.values(PARK_RAIN),
  "ch3_outing_enmaku_notes", "ch3_outing_enmaku_answer", "ch3_outing_mukai_steve", "ch3_outing_steve_timer",
  "ch3_outing_park_walk_day", "ch3_outing_park_walk_night", "ch3_outing_tetsuko",
  "ch3_outing_tetsuko_brush", "ch3_outing_tetsuko_wait", "ch3_outing_tetsuko_trust",
  "ch3_outing_tetsuko_lap", "ch3_outing_tetsuko_belly", "ch3_outing_tetsuko_door",
  "ch3_outing_tetsuko_box", "ch3_outing_tetsuko_sit", "ch3_outing_tetsuko_tongue",
  "ch3_outing_enmaku_visit", "ch3_outing_enmaku_visit_b", "ch3_outing_enmaku_visit_c",
  "ch3_outing_mukai_steve_b", "ch3_outing_mukai_steve_c", "ch3_outing_steve_visit", "ch3_outing_steve_visit_b",
  "ch3_outing_enmaku_visit_d", "ch3_outing_steve_visit_c",
  "ch3_outing_volk_visit", "ch3_outing_volk_visit_b", "ch3_outing_volk_visit_c",
  ...["enmaku_visit_e", "enmaku_visit_f", "enmaku_visit_g", "enmaku_visit_h", "steve_visit_d", "steve_visit_e", "steve_visit_f",
    "volk_visit_d", "volk_visit_e", "volk_visit_f"].map(id => `ch3_outing_${id}`),
  ...["day", "night"].flatMap(time => PARK_REVISITS.map(suffix => `ch3_outing_park_walk_${time}_${suffix}`))]);

/**
 * この外出で付く好感度（人物ID→pt。確定の前に呼ぶ）。一度きりの話と通いの1回目は段階会話、通いの2回目からは小会話（AFB02）。
 */
export function outingAffinity(value, outing) {
  if (!outing?.affinityWith) return {};
  const again = !!outing.talks && (outingCounts(value)[outing.id] || 0) > 0;
  return { [outing.affinityWith]: visitAffinity(again ? "talk" : "story", value) };
}

const readScene = (value, id) => {
  const index = chapterThreeScenes(value).findIndex(scene => scene.id === id);
  return index >= 0 && chapterThreeProgress(value).stage > index;
};
export const tasteRecovered = value => readScene(value, RECOVERY_SCENE);

export function outingCounts(value) {
  const record = value?.flags?.[OUTINGS_FLAG];
  return record && typeof record === "object" && !Array.isArray(record) ? record : {};
}

/** 完読した外出の回数。日常ループと旧行程の両方で、確定境界を通ってから呼ぶ。 */
export function recordChapterThreeOuting(value, id, slot = value.slot, scene = null) {
  const counts = outingCounts(value);
  const next = { ...counts, [id]: (counts[id] || 0) + 1 };
  // 雨の日の版を読んだ回（回数を記録する前に判定する。読み分けと同じ条件）
  const rain = rainyOuting(value, id);
  if (rain) next[`${id}_rain`] = visitCount(counts[`${id}_rain`]) + 1;
  if (id === "park_walk" && !rain) {
    const key = `park_walk_${slot ? "night" : "day"}`;
    next[key] = (counts[key] || 0) + 1;
  }
  // mukaiの手伝いは、味が戻ってからの回数も数える（導入の巡回を、戻った後の1回目から始めるため）
  if (id === "mukai_help" && tasteRecovered(value)) next.mukai_help_back = visitCount(counts.mukai_help_back) + 1;
  value.flags[OUTINGS_FLAG] = next;
  // 相手のいる外出は、その人を「今日会った」として残す（#5659。その日の居合わせで重ねない）
  const person = TOKYO_OUTINGS.find(outing => outing.id === id)?.affinityWith;
  if (person) value.flags[OUTING_MET_DAY_FLAG] = { ...(value.flags[OUTING_MET_DAY_FLAG] || {}), [person]: `${value.chapter}:${value.day}` };
  recordVolkUmbrella(value, scene);
}

export const outingReason = (value, outing) => outing.reasonAgain && outingCounts(value)[outing.id] ? outing.reasonAgain
  : typeof outing.reason === "string" ? outing.reason : outing.reason[tasteRecovered(value) ? "back" : "lost"];

/** 物語の時点で行ける行き先。自由時間かどうか・体力は見ない（案内の候補に使う）。 */
export function chapterThreeOutingCandidates(value) {
  if (value?.chapter !== 3 || !value.flags?._ch3_intro) return [];
  const counts = outingCounts(value);
  const open = TOKYO_OUTINGS.filter(outing => (!outing.after || readScene(value, outing.after))
    && (!outing.before || !readScene(value, outing.before))
    && (!outing.met || !!value.met?.[outing.met])
    && (outing.repeat || !counts[outing.id]));
  // 通いの行き先は、同じ場所の一度きりの話を読み終えてから（読める話がある間はそちらだけ）。
  return open.filter(outing => !outing.regular || !open.some(other => other.place === outing.place && !other.repeat))
    .map(outing => outing.id === "mukai_help" ? { ...outing, money: shiftBasePay(value) } : outing);
}

/** 今の自由時間で選べるか。読取のみで保存を変えない。 */
export function chapterThreeOutings(value, windowId) {
  const window = chapterThreeActivityWindow(value, windowId);
  if (!window || tokyoWindowReserved(value, window) || !tokyoGymWindowAllowed(value, window)) return [];
  return chapterThreeOutingCandidates(value).map(outing => ({ ...outing, window,
    reasonText: outingReason(value, outing),
    ok: outing.stamina >= 0 || value.stamina > 0,
    why: outing.stamina < 0 && !(value.stamina > 0) ? "体力が残っていない。今日は休もう。" : "" }));
}

/** 読了後の同期的な確定境界。自由時間を一つ閉じ、回数を記録する。主筋stageは進めない。 */
export function claimChapterThreeOuting(value, windowId, id) {
  const outing = chapterThreeOutings(value, windowId).find(item => item.id === id);
  if (!outing?.ok || !completeChapterThreeFreeTime(value, windowId)) return null;
  recordChapterThreeOuting(value, id, outing.window.slot, outingDialogueId(value, outing, outing.window));
  return outing;
}

