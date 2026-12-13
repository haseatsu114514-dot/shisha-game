// 他店での相席 → スミさんへの報告 → 交流 → LIMEからtonariへ。
import { DB } from "../core/data.js";
import { state, save } from "../core/state.js";
import { seeded } from "../core/util.js";
import { gainAffinity, affinityLevel, releaseHiyoriAffinity, ensureAffinityLevel } from "../core/stats.js";
import { hiyoriRoute, hiyoriEventStatus, hiyoriHasContact } from "../core/hiyori-route.js";
import { play, isPlaying } from "../vn/engine.js";
import { afterStory, hiyoriQuestionReady, playHiyoriQuestion, finaleAtVisit, playFinale } from "./bonds.js";
import { on } from "../core/bus.js";
import { hiyoriAxeAffordable, playHiyoriAxeSequence, axeThrowExposed } from "./hiyori-axe.js";
import { addMoney, addStamina } from "../core/stats.js";
import { maybeRecruitTrpgMember } from "./trpg.js";
import { allSpots, isClosed, isUnlocked, shortNormalVisit } from "./spots.js";
import { hiyoriFirstMeetingReady, axeBarRumorDue } from "../core/axe-bar-discovery.js";
import { playAxeBarRumor } from "./axe-bar-discovery.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

let active = false;
let extraShopSource = () => [];
export function setHiyoriExtraShops(source) { extraShopSource = source; }
// 第5章の地元の地図に出ている店（chapters/ch5-daily.js が登録する）。第5章の相席は、ここから選ぶ（RMC06）
let chapterFiveShopSource = () => [];
export function setHiyoriChapterFiveShops(source) { chapterFiveShopSource = source; }

function ownedConversation(signal) {
  const owner = state, controller = new AbortController();
  const stop = () => controller.abort();
  const unsubscribe = on("hud", () => { if (state !== owner) stop(); });
  signal?.addEventListener("abort", stop, { once: true });
  if (signal?.aborted) stop();
  return { signal: controller.signal, close() { unsubscribe(); signal?.removeEventListener("abort", stop); stop(); } };
}

/** 実際に読み終えた後だけ進行を記録。同時呼び出し・再読で好感度を稼がない。 */
export async function playHiyoriEvent(id, options = {}) {
  if (options.signal?.aborted || active || isPlaying() || hiyoriEventStatus(id) !== "ready") return false;
  const event = hiyoriRoute().events.find((e) => e.id === id);
  if (id === "axe_reveal" && !hiyoriAxeAffordable()) return false;
  const owner = state;
  const lifetime = id === "work_talk" ? ownedConversation(options.signal) : null;
  active = true;
  try {
    if (id === "axe_reveal") {
      if (!await playHiyoriAxeSequence(event, options)) return false;
    } else {
      const result = await play(event.dialogue, { ...options, ...(lifetime ? { signal: lifetime.signal } : {}) });
      if (!result || result.cancelled) return false;
    }
    if (state !== owner || options.signal?.aborted || lifetime?.signal.aborted) return false;
    if (id === "axe_reveal") {
      // 前段・実プレイ・後段の読了と料金を同じ保存にする。中止は未払い。
      if (!hiyoriAxeAffordable()) return false;
      addMoney(-event.cost);
      addStamina(-event.staminaCost);
      state.slot = Math.min(2, state.slot + 1);
      state.flags._private_night_day = state.day;
      state.flags._private_night_char = "hiyori";
    }
    state.flags[event.flag] = true;
    if (id === "tonari_return") releaseHiyoriAffinity();
    if (hiyoriHasContact() && !state.contacts.includes("hiyori")) state.contacts.push("hiyori");
    if (hiyoriRoute().storyEvents.includes(id)) state.story.hiyori = (state.story.hiyori || 0) + 1;
    if (event.affinity) gainAffinity("hiyori", event.affinity, { firstMeeting: id === "meeting" });
    // 面識・読了と同じ確定境界。後続の勧誘待ちでLOADされても保証を取り残さない。
    if (id === "meeting") ensureAffinityLevel("hiyori", 1);
    await afterStory(event.dialogue, { signal: lifetime?.signal, deferSave: id === "work_talk" });
    if (state !== owner || options.signal?.aborted || lifetime?.signal.aborted) return false;
    await maybeRecruitTrpgMember("hiyori");
    if (state !== owner || options.signal?.aborted) return false;
    save();
    return true;
  } finally {
    lifetime?.close();
    active = false;
  }
}

// ぺぱーみんとの相席で一度だけ（REL07）。いつもの相席の代わりに、店主のみんとが儚い女の注文に乗る。
// 相席の繰り返しの順番は進めない。相関の正本は brand/character_profiles.md「キャラ同士のつながり」。
const MINTO_SEAT = "hiyori_shop_minto";
export const hiyoriMintoSeatDue = spot => spot?.id === "minto" && !!state.met?.minto
  && !state.flags._hiyori_minto_seat_done && !!DB.dialogues[MINTO_SEAT]?.lines?.length;
// その後の夜（退勤後）のぺぱーみんとの相席で一度だけ（#3468 B案）。儚く見える窓際と、本当に休める奥の席。
// 既読の旗は、次のぺぱーみんとの来店での後日の一言（daily/spot-encounters.js の FOLLOWUPS）が source として読む。
const MINTO_REST_SEAT = "hiyori_shop_minto_seat";
const MINTO_REST_SEAT_SEEN = `_spot_seen_${MINTO_REST_SEAT}`;
export const hiyoriMintoRestSeatDue = spot => spot?.id === "minto" && state.slot >= 1
  && !!state.flags._hiyori_minto_seat_done && !state.flags[MINTO_REST_SEAT_SEEN]
  && !!DB.dialogues[MINTO_REST_SEAT]?.lines?.length;

// #3097 PR-C: 第2章の普段の相席（data/dialogue/ch2_home.json）。第2章のいつもの相席の代わりに一本ずつ・一度だけ、並びの順に。
// ひびの回（_hiyori_cracks_done）の後だけ（演技と本心の差を、既存の場面の範囲で見せるため）。相席の巡回は進めない。
// 店名を出さず、斧投げの前後・恋人／友人のどちらでも読める台本。第2章の準備期間に読み込むので、未読込なら出さない。既読は `_talk_seen_<scene>`。
// #3097 第2弾（VOL20）で ch2_hiyori_mirror_pose（儚く見える角度の研究で首がつりそうになる）を足した
// #3097 第3弾で ch2_hiyori_commute_poem（儚いポエムの中身は満員電車）を足した
export const HIYORI_CH2_TALKS = Object.freeze(["ch2_hiyori_health_check", "ch2_hiyori_capsule_toy", "ch2_hiyori_mirror_pose",
  "ch2_hiyori_commute_poem"]);
export const hiyoriChapterTalkDue = () => state.chapter === 2 && !!state.flags._hiyori_cracks_done
  && HIYORI_CH2_TALKS.find(id => !state.flags[`_talk_seen_${id}`] && !!DB.dialogues[id]?.lines?.length) || null;

/** 買い物だけでは会わない。実際に一服できる他店を滞在候補にする（ショールームは除外）。 */
export const hiyoriShopEligible = (spot) => !!spot && (spot.kind === "rival" || spot.kind === "samechan"
  || spot.id === "c_station");

// 同じ訪問をロードしても再抽選しない。店主・施設側の来店テーブルはそのまま使う。
function encounterRoll(spot) {
  const key = `hiyori:${state.chapter}:${state.day}:${state.slot}:${spot.id}`;
  let salt = 2166136261;
  for (const char of key) salt = Math.imul(salt ^ char.charCodeAt(0), 16777619) >>> 0;
  return seeded(state.seed, salt);
}

// 東京・ドバイへ発つ前の地元の準備3日（chapters/departure-prep.js）だけ、仕事帰りに寄ったtonariで送り出しの会話を一度（#3097 PR-I。
// daily/spots.js の CHAPTER_TALKS の prep・daily/samechan.js の SAMECHAN_PREP_TALKS と同じ扱い。来店の処理が別なのでここに持つ）。
// tonariでの再会（_hiyori_tonari_return_done）の後・夜だけ。物語の段階・質問・締めくくりが先で、それが無いtonariの対面で読む。
// 台本は準備期間に読み込む（第3章は data/dialogue/ch3_ch4_home.json、第4章は ch4_prep_home.json）ので、未読込なら出さない。
// 既読は `_talk_seen_<scene>`。好感度・報酬は付けない（tonariの来店の処理のまま）。恋人でも友人でも、ドバイへ来る人でも通る会話にする。
export const HIYORI_PREP_TALKS = Object.freeze({ 3: "ch3_prep_hiyori", 4: "ch4_prep_hiyori" });
// 判定は core/chapter-clock.js の departurePrep と同じ（単体で読み込むテストがあるので import しない）。
const inDeparturePrep = value => {
  const prep = value?.chapter === 3 ? value.flags?._ch3_prep : value?.chapter === 4 ? value.flags?._ch4_prep : null;
  return !!prep && !prep.departed && Number.isInteger(prep.startDay);
};
export function hiyoriPrepTalkDue(value = state) {
  const scene = inDeparturePrep(value) && value.phase === "daily" && value.slot === 1 && !!value.met?.hiyori
    && !!value.flags?._hiyori_tonari_return_done ? HIYORI_PREP_TALKS[value.chapter] : null;
  return scene && !value.flags?.[`_talk_seen_${scene}`] && DB.dialogues[scene]?.lines?.length ? scene : null;
}

/** tonariの次の対面で実際にひより本人が登場する場合。スミさんへの伝言だけの日は除く。 */
export function hiyoriAtTonari() {
  // 第5章は、夜のtonariの「ひよりと相席する」で続きを読む（RMC04・hiyoriChapterFiveStep）
  if (state?.chapter === 5) return hiyoriChapterFiveSeatOpen() && !!hiyoriChapterFiveStep();
  if (["tonari_followup", "tonari_afterwork", "work_talk", "peach_talk", "promise"].some(id => hiyoriEventStatus(id) === "ready")) return true;
  return hiyoriQuestionReady() || !!state.flags._hiyori_work_talk_done && finaleAtVisit("hiyori") || !!hiyoriPrepTalkDue();
}

/** 時間帯ごとに一つの滞在先を選ぶ。既存のseedを使い、ロードや地図再描画で再抽選しない。 */
export function hiyoriShopLocation() {
  if (!hiyoriRoute().enabled || state.slot !== 1 || hiyoriAtTonari()) return null;
  // 第5章は、tonariでの再会より前の相席だけ（RMC06・hiyoriChapterFiveShopsOpen）
  if (state.chapter === 5 ? !hiyoriChapterFiveShopsOpen() : ![1, 2].includes(state.chapter)) return null;
  if (state.pendingInvite && (state.pendingInvite.day ?? state.day) === state.day
    && (state.pendingInvite.sender === "hiyori" || state.pendingInvite.event === "hiyori_tonari_return")) return null;
  if (state.flags._hiyori_encounter_day === `${state.chapter}:${state.day}`) return null;
  const first = hiyoriEventStatus("meeting") === "ready";
  // 目撃後の最初の二晩から一晩を選び、初対面までは一晩おきに候補店へ出す。
  const sightingDay = state.flags._axe_bar_sighting_day;
  if (first && state.flags._axe_bar_sighting_done && Number.isInteger(sightingDay) && state.day > sightingDay
    && (state.day - sightingDay - 1) % 2 !== Math.floor(seeded(state.seed, sightingDay) * 2)) return null;
  if (!first && !state.flags._hiyori_sumi_message_done) return null;
  const ready = first || hiyoriEventStatus("relay") === "ready" || hiyoriEventStatus("cracks") === "ready"
    || !!DB.dialogues[`hiyori_shop_repeat_${Number(state.flags._hiyori_repeat_count || 0) % 4}`]?.lines?.length;
  if (!ready) return null;
  // 第5章は、地図に出ている店だけ（会っていない人の店など、第5章の地図に無い店を選ばない）
  const pool = state.chapter === 5 ? chapterFiveShopSource() || [] : [...allSpots(), ...extraShopSource()];
  const candidates = pool.filter(spot => hiyoriShopEligible(spot) && isUnlocked(spot)
    && !isClosed(spot) && !spot.unavailable && state.visitedDay?.[spot.id] !== state.day)
    .map(spot => ({ id: spot.id, roll: encounterRoll(spot), quiet: shortNormalVisit(spot) }))
    .filter(spot => first || spot.roll < 0.2)
    .sort((a, b) => Number(b.quiet) - Number(a.quiet) || a.roll - b.roll || a.id.localeCompare(b.id));
  return candidates[0]?.id || null;
}

/** 地図も実来店も同じ予定を読む。報酬・既読・抽選状態は更新しない。 */
export const hiyoriShopEncounterDue = spot => !!spot && hiyoriShopLocation() === spot.id;

/** 既存の訪問に相席を添える。同じ日の多重遭遇・無料の買い物による好感度稼ぎを防ぐ。 */
export async function visitHiyoriAtShop(spot, { bg, scheduledSpot = hiyoriShopLocation(), signal = null } = {}) {
  // 来店中の面識・訪問済みの更新で、入店前に示した滞在先を再抽選しない。
  if (signal?.aborted || state.slot !== 1 || !hiyoriShopEligible(spot) || !scheduledSpot || scheduledSpot !== spot.id
    || state.flags._hiyori_encounter_day === `${state.chapter}:${state.day}`) return false;
  const owner = state;
  const stamp = `${state.chapter}:${state.day}`;
  const options = { bg, signal };
  if (hiyoriEventStatus("meeting") === "ready") {
    if (!await playHiyoriEvent("meeting", options)) return false;
    state.flags._hiyori_meeting_shop = spot.id;
  } else {
    // 次のスミさんとの会話を先に読む。好感度から伝言の既読を推測しない。
    if (!state.flags._hiyori_sumi_message_done || active || isPlaying()) return false;
    if (hiyoriEventStatus("relay") === "ready") {
      if (!await playHiyoriEvent("relay", options)) return false;
    } else if (hiyoriEventStatus("cracks") === "ready") {
      if (!await playHiyoriEvent("cracks", options)) return false;
    } else if (hiyoriEventStatus("clockout") === "ready") {
      // 退勤後の食堂（bg_cafe）。他店の相席ではなく、仕事のあとの一台として読む。
      if (!await playHiyoriEvent("clockout", { ...options, bg: "bg_cafe.png" })) return false;
    } else if (hiyoriEventStatus("shop_charm") === "ready") {
      // 再会のあと他店で一度だけ。相席の繰り返しには数えない（#3081）。
      if (!await playHiyoriEvent("shop_charm", options)) return false;
    } else if (hiyoriChapterTalkDue()) {
      // 第2章の間しか読めないので、ぺぱーみんとの相席より先に読む
      const scene = hiyoriChapterTalkDue();
      active = true;
      try {
        const result = await play(scene, options);
        if (state !== owner || signal?.aborted || !result || result.cancelled) return false;
        state.flags[`_talk_seen_${scene}`] = true;
        gainAffinity("hiyori", 10); // いつもの相席と同じ
      } finally { active = false; }
    } else if (hiyoriMintoSeatDue(spot)) {
      active = true;
      try {
        const result = await play(MINTO_SEAT, options);
        if (state !== owner || signal?.aborted || !result || result.cancelled) return false;
        state.flags._hiyori_minto_seat_done = true;
        gainAffinity("hiyori", 10); // いつもの相席と同じ
      } finally { active = false; }
    } else if (hiyoriMintoRestSeatDue(spot)) {
      active = true;
      try {
        const result = await play(MINTO_REST_SEAT, options);
        if (state !== owner || signal?.aborted || !result || result.cancelled) return false;
        state.flags[MINTO_REST_SEAT_SEEN] = true;
        gainAffinity("hiyori", 10); // いつもの相席と同じ
      } finally { active = false; }
    } else {
      const n = Number(state.flags._hiyori_repeat_count || 0);
      const after = await bondAfterScene(owner);
      if (state !== owner || signal?.aborted || active || isPlaying()) return false;
      const id = after?.scene || `hiyori_shop_repeat_${n % 4}`;
      if (!DB.dialogues[id]?.lines?.length) return false;
      active = true;
      try {
        const result = await play(id, options);
        if (state !== owner || signal?.aborted || !result || result.cancelled) return false;
        // ♥5後の場面は、いつもの相席の巡回を進めない（読み終えた記録は bond-after 側）
        if (after) markBondAfterRead(state, "hiyori", after);
        else state.flags._hiyori_repeat_count = n + 1;
        gainAffinity("hiyori", 10);
      } finally { active = false; }
    }
  }
  state.flags._hiyori_encounter_day = stamp;
  if (affinityLevel("hiyori") >= 3 && state.flags._hiyori_cracks_done) state.flags._hiyori_tonari_ready = true;
  await maybeRecruitTrpgMember("hiyori");
  if (state !== owner) return false;
  save();
  return true;
}

/**
 * ♥5の締めくくりの後（#3693）: いつもの相席の小会話の代わりに読む、ひよりの♥5後の場面（core/bond-after.js）。
 * 友人ルートでなければ null。台本を読めなければ null（いつもの小会話のまま）。
 */
async function bondAfterScene(owner) {
  const after = bondAfterNext(state, "hiyori");
  if (!after) return null;
  try { await loadBondAfterScenes(DB); } catch { return null; }
  return state === owner ? after : null;
}

/** 返信で予約した店で既存の短い交流を読む。予約なしの確定出現は増やさない。 */
export async function playHiyoriHangout(options = {}) {
  if (!hiyoriFirstMeetingReady(state)) return false;
  const stamp = `${state.chapter}:${state.day}`;
  if (active || isPlaying() || state.flags._hiyori_encounter_day === stamp) return false;
  const n = Number(state.flags._hiyori_repeat_count || 0);
  const owner = state;
  // ♥5後の場面は、どの店でも・約束でも通る書き出し。約束の入りより先に読む
  const after = await bondAfterScene(owner);
  if (state !== owner || active || isPlaying()) return false;
  // 約束して来た店では、偶然の相席ではなく約束の入りを読む（再会後の最初の一本）
  const promised = state.flags._hiyori_tonari_return_done && n % 4 === 0;
  const id = after?.scene || (promised ? "hiyori_shop_repeat_0_promised" : `hiyori_shop_repeat_${n % 4}`);
  if (!DB.dialogues[id]?.lines?.length) return false;
  active = true;
  try {
    const result = await play(id, options);
    if (state !== owner || !result || result.cancelled) return false;
    if (after) {
      // ♥5後の場面を読んだ時は、いつもの相席の巡回を進めない。
      markBondAfterRead(state, "hiyori", after);
    } else state.flags._hiyori_repeat_count = n + 1;
    state.flags._hiyori_encounter_day = stamp;
    gainAffinity("hiyori", 10);
    await maybeRecruitTrpgMember("hiyori");
    if (state !== owner) return false;
    save();
    return true;
  } finally { active = false; }
}

/**
 * バイト・客席・スミさんとの会話、いずれも次の実際の対面で一度だけ進める。
 * @param opts.prepTalk false なら出発前の送り出し（HIYORI_PREP_TALKS）を次の対面へ残す（客席でつむぎの新しい話を読む来店。一来店に一本）
 */
export async function meetHiyoriAtTonari({ prepTalk = true } = {}) {
  // 第5章の客席・店番では出さない。続きは「ひよりと相席する」から一本ずつ（RMC04・playHiyoriChapterFiveStep）
  if (state?.chapter === 5) return false;
  if (axeBarRumorDue(state)) return playAxeBarRumor();
  if (hiyoriEventStatus("sumi_message") === "ready") return playHiyoriEvent("sumi_message");
  if (hiyoriEventStatus("tonari_followup") === "ready") return playHiyoriEvent("tonari_followup");
  if (hiyoriEventStatus("tonari_afterwork") === "ready") return playHiyoriEvent("tonari_afterwork");
  if (hiyoriEventStatus("work_talk") === "ready") return playHiyoriEvent("work_talk");
  if (!active && !isPlaying() && hiyoriQuestionReady()) {
    const lifetime = ownedConversation(); active = true;
    try { if (await playHiyoriQuestion({ signal: lifetime.signal })) { await maybeRecruitTrpgMember("hiyori"); return true; } }
    finally { lifetime.close(); active = false; }
  }
  // ♥3の質問の後、♥4のピーチの会話（昼でも可）・♥5の約束を読んでから締めくくりへ。
  // 第1章の大会前に届くよう、♥5の約束の夜はそのまま締めくくりへ進む。♥5に届いている夜は♥4から続けて読む（#2294）。
  // 各場面は読了ごとに保存するので、途中で中断したら次の来店は続きの場面から。
  if (hiyoriEventStatus("peach_talk") === "ready") {
    const owner = state;
    if (!await playHiyoriEvent("peach_talk")) return false;
    if (state === owner && hiyoriEventStatus("promise") === "ready") await playHiyoriPromiseNight();
    return true;
  }
  if (hiyoriEventStatus("promise") === "ready") return playHiyoriPromiseNight();
  if (finaleAtVisit("hiyori") || !prepTalk) return playHiyoriFinaleAtVisit();
  return playHiyoriPrepTalk();
}

/** 出発前の送り出し。最後まで読んだ時だけ既読（中断・LOADでは次の対面で読み直せる）。 */
async function playHiyoriPrepTalk() {
  const scene = hiyoriPrepTalkDue();
  if (!scene || active || isPlaying()) return false;
  const owner = state;
  active = true;
  try {
    const result = await play(scene);
    if (state !== owner || !result || result.cancelled) return false;
    state.flags[`_talk_seen_${scene}`] = true;
    save();
    return true;
  } finally { active = false; }
}

async function playHiyoriPromiseNight() {
  const owner = state;
  if (!await playHiyoriEvent("promise")) return false;
  if (state === owner) await playHiyoriFinaleAtVisit();
  return true;
}

async function playHiyoriFinaleAtVisit() {
  if (active || isPlaying() || !finaleAtVisit("hiyori")) return false;
  const lifetime = ownedConversation(); active = true;
  try { const played = await playFinale("hiyori", { signal: lifetime.signal });
    if (played) await maybeRecruitTrpgMember("hiyori"); return played; }
  finally { lifetime.close(); active = false; }
}

// 第5章（RMC04・2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」
// 「付き合うかどうかって好感度5のイベントの最後に発生するはず　だからタイミングは割と不問」）:
// tonariで再会した後（_hiyori_tonari_return_done）の続きを、夜のtonariの「ひよりと相席する」（chapters/ch5-shops.js）で一本ずつ読む。
// 並びは第1・2章のtonariと同じ（その後の相席 → 仕事帰りの一服 → 斧投げ → 仕事の相談 → ♥3の問い → ♥4のピーチ → ♥5の約束 → 締めくくり）。
// 告白は締めくくりの後、ほかの相手と同じく地元の夜の帰り道（daily/romance.js）。
// 第5章で読めるのは、hiyori.json の route.events の chapters に 5 がある場面だけ。
// 再会より前（RMC06）は第1・2章と同じ道筋で、スミさんの話（tonariの「スミさんと話す」・chapters/ch5-shops.js）→
// 地元の夜の店の相席（伝言・ひび・退勤後・いつもの相席。hiyoriShopLocation）→ ♥3でスミさんのLIME → 昼のtonariで再会、と進む。
// 出会い（meeting）と再会の後の他店の一度きり（shop_charm）は第1・2章のまま。再会の後のよその店は居合わせ（daily/roamers.js）が受け持つ。
const CHAPTER_FIVE_STEPS = Object.freeze(["tonari_followup", "tonari_afterwork", "axe_reveal", "work_talk"]);

/** 第5章で、地元の夜の店にひよりが仕事帰りに寄る時（会ったことがあり、tonariでの再会より前・地元にいる）。RMC06 */
export const hiyoriChapterFiveShopsOpen = (value = state) => value?.chapter === 5 && !!value.met?.hiyori
  && !value.flags?._hiyori_tonari_return_done && (!value.flags?._ch2_region || value.flags._ch2_region === "home");
/** 第5章の「スミさんと話す」で、ひよりの話（出会いの後のスミさんの昔話と伝言）を読む時。RMC06 */
export const hiyoriChapterFiveSumiTalkDue = (value = state) => value === state && value?.chapter === 5
  && hiyoriEventStatus("sumi_message") === "ready";

/** 第5章の相席を選べる時（地元の夜・その日はまだ会っていない）。chapters/ch5-shops.js の「ひよりと相席する」と同じ */
export const hiyoriChapterFiveSeatOpen = (value = state) => value?.chapter === 5 && value.slot === 1
  && (!value.flags?._ch2_region || value.flags._ch2_region === "home") && value.flags?._hiyori_encounter_day !== `5:${value.day}`;

/** 第5章の相席で次に読む段階。tonari_followup などの route の id か、"question" / "peach_talk" / "promise" / "finale"。無ければ null */
export function hiyoriChapterFiveStep() {
  if (state?.chapter !== 5 || !state.met?.hiyori || !hiyoriRoute().enabled) return null;
  const step = CHAPTER_FIVE_STEPS.find(id => hiyoriEventStatus(id) === "ready");
  if (step) return step;
  if (hiyoriQuestionReady()) return "question";
  if (hiyoriEventStatus("peach_talk") === "ready") return "peach_talk";
  if (hiyoriEventStatus("promise") === "ready") return "promise";
  return finaleAtVisit("hiyori", 1) ? "finale" : null;
}

/**
 * 第5章の相席で、次の段階を読む。読み終えた時だけ true（進行・好感度・代金は各段階の処理のまま）。
 * 斧投げは、スミさんの一言（remake_sumi_axe_hint）をまだ聞いていなければ、その場で聞いてから行く（第1・2章はバイト上がりの会話で聞く）。
 */
export async function playHiyoriChapterFiveStep() {
  const step = hiyoriChapterFiveStep();
  if (!step || active || isPlaying()) return false;
  const owner = state;
  if (step === "axe_reveal") {
    if (!hiyoriAxeAffordable()) return false;
    if (!axeThrowExposed()) {
      const hint = await play("remake_sumi_axe_hint");
      if (state !== owner || !hint || hint.cancelled) return false;
      owner.flags._axe_throw_unlocked = true;
    }
    return playHiyoriEvent("axe_reveal");
  }
  if (step === "question") {
    const lifetime = ownedConversation(); active = true;
    try {
      if (!await playHiyoriQuestion({ signal: lifetime.signal })) return false;
      await maybeRecruitTrpgMember("hiyori");
      return true;
    } finally { lifetime.close(); active = false; }
  }
  // ♥4のピーチの会話の夜に♥5へ届いていれば、第1・2章と同じく約束から締めくくりまで続けて読む（#2294）
  if (step === "peach_talk") {
    if (!await playHiyoriEvent("peach_talk")) return false;
    if (state === owner && hiyoriEventStatus("promise") === "ready") await playHiyoriPromiseNight();
    return true;
  }
  if (step === "promise") return playHiyoriPromiseNight();
  if (step === "finale") return playHiyoriFinaleAtVisit();
  return playHiyoriEvent(step);
}
