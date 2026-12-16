// シーシャークの出会いと店。競技のライバル枠とは分ける。
// 第2章の地元の地図に、開店準備中の店先として出る。夜に訪ねると初対面の場面を読み、試煙会（DAY9）を読み終えた翌日から店として通える（#5293）。
import { DB, sceneBg, loadCinemaDialogue } from "../core/data.js";
import { state, save, markMet, timeOfDay } from "../core/state.js";
import { setBg } from "../core/ui.js";
import { refreshPlaceCue } from "../core/transitions.js";
import { sharkSwim } from "../core/scene-motions.js";
import { gainAffinity, visitAffinity, affinityLevel, releaseAffinity, ensureAffinityLevel, earnStat, addMoney, addStamina, STAMINA_LOW } from "../core/stats.js";
import { play, isPlaying } from "../vn/engine.js";
import { finaleAtVisit, playFinale, BOND_FINALES } from "./bonds.js";
import { maybeRecruitTrpgMember } from "./trpg.js";
import { CINEMA_INTRO, cinemaIntroductionDue } from "../core/cinema-discovery.js";
import { SAMECHAN_HEART_EVENTS, samechanHeartEventDone, questionDoneKey, shisharkOpen } from "../core/affinity-stages.js";
import { readCinemaIntroduction } from "./cinema.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

export const SAMECHAN_NICKNAME_TOPIC = "lime_naru_samechan_nickname";
export const SAMECHAN_BOND_CHOICE = "bond_q1_samechan";
let visiting = false;
const encountersInFlight = new WeakSet();

const entryEvents = [
  { dialogue: "samechan_shop_quiet_seat", flag: "_samechan_quiet_seat_done" },
  { dialogue: "samechan_shop_closing_check", flag: "_samechan_closing_check_done", night: true },
];
// 路地裏シネマの最初の上映は必ずサメ映画。一度でも観た後の来店で、感想を一度だけ聞く。
const cinemaImpression = { dialogue: "samechan_shop_cinema_impression", flag: "_samechan_cinema_impression_done" };
const cinemaImpressionDue = () => (state.spotVisits?.rojiura_cinema || 0) >= 1 && !state.flags[cinemaImpression.flag];
// 体力が少ない日の来店で一度だけ、腹話術をしまって本人の声で叱る。ほかの来店イベントは押しのけない。
const unwellVisit = { dialogue: "samechan_shop_unwell", flag: "_samechan_unwell_done" };
const unwellVisitDue = () => state.stamina < STAMINA_LOW && !state.flags[unwellVisit.flag];
// 片付けの夜のあと、問いかけ・♥4・♥5・締めくくり・感想・不調が無い来店で一度ずつ。
const laterVisits = [
  { dialogue: "samechan_shop_own_seat", flag: "_samechan_own_seat_done" },
  { dialogue: "samechan_shop_look_away", flag: "_samechan_look_away_done" },
];
// みんとの開店祝い（REL03）。いつもの来店の代わりに一度だけ。みんとと面識のある時だけ（店名を見て分かるため）。
// 既読の旗は、ぺぱーみんとでの続き（daily/spot-encounters.js の FOLLOWUPS）が source として読む。
const mintoGift = { dialogue: "samechan_shop_minto_gift", flag: "_spot_seen_samechan_shop_minto_gift" };
const mintoGiftDue = () => !!state.met?.minto && !state.flags[mintoGift.flag] && !!DB.dialogues[mintoGift.dialogue]?.lines?.length;
// 新しいソファの沈み具合（SPC08）。静かな席で「客の目」を頼まれた後、いつもの来店の代わりに一度だけ。
const sofaTest = { dialogue: "samechan_shop_sofa_test", flag: "_samechan_sofa_test_done" };
const sofaTestDue = () => !!state.flags._samechan_quiet_seat_done && !state.flags[sofaTest.flag] && !!DB.dialogues[sofaTest.dialogue]?.lines?.length;
// 東京・ドバイへ発つ前の地元の準備3日（chapters/departure-prep.js）だけ、その章の送り出しの会話を一度（N3a。daily/spots.js の
// CHAPTER_TALKS の prep と同じ扱い。来店の処理が別なのでここに持つ）。初来店の後の来店で、ほかの来店イベントより先に読む。
// 台本は data/dialogue/ch3_ch4_home.json を準備期間に読み込むので、未読込なら出さない。既読は `_talk_seen_<scene>`。
export const SAMECHAN_PREP_TALKS = Object.freeze({ 3: "ch3_prep_samechan", 4: "ch4_prep_samechan" });
// 判定は core/chapter-clock.js の departurePrep と同じ（単体で読み込むテストがあるので import しない）。
const inDeparturePrep = value => {
  const prep = value?.chapter === 3 ? value.flags?._ch3_prep : value?.chapter === 4 ? value.flags?._ch4_prep : null;
  return !!prep && !prep.departed && Number.isInteger(prep.startDay);
};
export function samechanPrepTalkDue(value = state) {
  const scene = inDeparturePrep(value) && value.phase === "daily" ? SAMECHAN_PREP_TALKS[value.chapter] : null;
  return scene && !value.flags?.[`_talk_seen_${scene}`] && DB.dialogues[scene]?.lines?.length ? scene : null;
}
const isPrepTalk = id => Object.values(SAMECHAN_PREP_TALKS).includes(id);
// #3097 PR-I: 第2章の普段の会話。初来店の後、いつもの来店の代わりに一度だけ（ソファ・開店祝いより先。第2章の間しか読めないため）。
// 台本は data/dialogue/ch2_home.json を第2章の準備期間に読み込むので、未読込なら出さない。既読は `_talk_seen_<scene>`。恋愛・♥段階に触れない。
// #3097 PR-C で2本（コバンザメ席・予備のグラス）を足し、一来店に一本ずつ並びの順に読む。
export const SAMECHAN_CH2_TALK = "ch2_samechan_resting_shark";
// #3097 第2弾（VOL20）で ch2_samechan_poster（サメ映画のポスターを、どの席からも目が合わない位置に貼る）を足した
// #3097 第3弾で ch2_samechan_menu_letters（黒板の字をサメの歯の形にするか迷う）を足した
export const SAMECHAN_CH2_TALKS = Object.freeze([SAMECHAN_CH2_TALK, "ch2_samechan_remora_seat", "ch2_samechan_spare_teeth", "ch2_samechan_poster",
  "ch2_samechan_menu_letters"]);
const ch2TalkDue = () => state.chapter === 2
  && SAMECHAN_CH2_TALKS.find(id => !state.flags[`_talk_seen_${id}`] && !!DB.dialogues[id]?.lines?.length) || null;

/**
 * 来店で入る好感度の種類（BLC01）。ほかの店（daily/spots.js）と同じ分け方で、量は core/stats.js の visitAffinity。
 * story＝初来店・段階の会話（静かな席・片付けの夜・♥4・♥5）・一度きりの来店の話・締めくくり。
 * talk＝♥3の問いかけ・送り出しの会話・映画の感想・不調の日・いつもの来店。
 * 以前は来店ごとに1ポイントで、第2章の行動数では♥3の問いかけより先（♥4・♥5・締めくくり・告白）に届かなかった。
 */
export function samechanVisitAffinityKind(dialogue) {
  const story = dialogue === "samechan_shop_first" || dialogue === BOND_FINALES.samechan.dialogue
    || [...entryEvents, ...SAMECHAN_HEART_EVENTS, ...laterVisits].some(event => event.dialogue === dialogue);
  return story ? "story" : "talk";
}

// 第5章は、帰国後の最初の通いの小会話（chapters/ch5-shops.js の ch5_samechan_shop）を初来店の代わりに数える。
// 開店の日の場面（samechan_shop_first）は第5章では読まない（RMC02）。
const CH5_SHOP_TALKS = "_ch5_shop_talks";
const visitCount = () => state.story.samechan
  || (state.chapter >= 5 && state.flags?.[CH5_SHOP_TALKS]?.shishark > 0 ? 1 : 0);

/** 旧訪問回数は既存会話にだけ使う。新しい交流と問いかけの既読を推測しない。 */
export function samechanVisitDialogue() {
  if (!state || (state.chapter || 1) < 2) return null;
  // 開店前（第2章の試煙会まで）は、まだ会っていなければ店先での初対面だけ。会った後は開店を待つ。
  if (!shisharkOpen(state)) return samechanEncounterDue() ? "samechan_first_encounter" : null;
  const count = visitCount();
  if (count === 0) return "samechan_shop_first";
  const prepTalk = samechanPrepTalkDue();
  if (prepTalk) return prepTalk;
  // 初来店の次から、実際の♥と既読で進める。回数だけの空振り訪問は挟まない。
  if (count >= 1) {
    for (const event of entryEvents) {
      if (state.flags[event.flag]) continue;
      if (event.night && state.slot < 1) break;
      if (affinityLevel("samechan") < (event.night ? 3 : 2)) break;
      return event.dialogue;
    }
    if (state.flags._samechan_closing_check_done && affinityLevel("samechan") >= 3
      && !state.flags[questionDoneKey("samechan")] && !state.finales?.samechan
      && !state.flags._friend_samechan && !(state.lovers || []).includes("samechan")) {
      return "samechan_shop_bond_question";
    }
    if (state.flags[questionDoneKey("samechan")]) {
      for (const event of SAMECHAN_HEART_EVENTS) {
        if (samechanHeartEventDone(state, event)) continue;
        if (affinityLevel("samechan") >= event.heart && DB.dialogues[event.dialogue]?.lines?.length) return event.dialogue;
        break;
      }
    }
  }
  if (finaleAtVisit("samechan")) return BOND_FINALES.samechan.dialogue;
  if (count >= 1 && cinemaImpressionDue()) return cinemaImpression.dialogue;
  if (count >= 1 && unwellVisitDue()) return unwellVisit.dialogue;
  if (state.flags._samechan_closing_check_done) {
    for (const event of laterVisits) {
      if (state.flags[event.flag]) continue;
      if (DB.dialogues[event.dialogue]?.lines?.length) return event.dialogue;
    }
  }
  const ch2Talk = count >= 1 ? ch2TalkDue() : null;
  if (ch2Talk) return ch2Talk;
  if (count >= 1 && sofaTestDue()) return sofaTest.dialogue;
  if (count >= 1 && mintoGiftDue()) return mintoGift.dialogue;
  return `samechan_shop_repeat_${(count - 1) % 2}`;
}

// 第5章のSHISHARKで、関係を結ぶ途中の人だけ通いの小会話の代わりに読む続き（段階の会話・♥3の問い・♥4・♥5・締めくくり）。
// 2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」（RMC02）。映画の感想などの一度きりの来店の話は出さない。
// 締めくくりの台本名は呼ぶ時に読む（bonds.js とは読み込みが循環するので、読み込みの時点では参照しない）。
const relationshipScene = dialogue => dialogue === "samechan_shop_bond_question" || dialogue === BOND_FINALES.samechan.dialogue
  || [...entryEvents, ...SAMECHAN_HEART_EVENTS].some(event => event.dialogue === dialogue);
export function samechanRelationshipDue() {
  if (!state || state.finales?.samechan || (state.lovers || []).includes("samechan") || state.flags?._friend_samechan) return null;
  const dialogue = samechanVisitDialogue();
  return relationshipScene(dialogue) && DB.dialogues[dialogue]?.lines?.length ? dialogue : null;
}

// 中断セーブに実際の回答が残っていれば、その返事の続きを読む。回答を上書きしない。
function visitScript(id) {
  const answer = state.romanceChoices?.[SAMECHAN_BOND_CHOICE];
  if (id !== "samechan_shop_bond_question" || !answer) return id;
  const scene = DB.dialogues[id];
  if (!scene) return id;
  return { ...scene, lines: (scene.lines || []).flatMap(line => {
    if (line.type !== "choice" || line.id !== SAMECHAN_BOND_CHOICE) return [line];
    const choice = line.choices.find(c => (c.romance > 0) === (answer.value > 0));
    return scene.branches?.[choice.next] || [];
  }) };
}

/** 既存flags/contactsを使う。旧セーブの未読から名乗りを推測しない。 */
export function syncSamechanKnowledge() {
  if (!state) return;
  state.flags ||= {};
  state.contacts ||= [];
  state.met ||= {};
  // 交換したアカウントに書かれた通称は分かる。本名は後の名乗りまで伏せる。
  if (state.flags._lime_contact_samechan || state.contacts.includes("samechan")) state.flags._samechan_nickname_known = true;
  if ((state.limeRead || []).includes(SAMECHAN_NICKNAME_TOPIC)) state.flags._samechan_nickname_known = true;
  if (state.flags._samechan_nickname_known || state.flags._samechan_name_known) markMet("samechan");
  if (state.flags._lime_contact_samechan && !state.contacts.includes("samechan")) state.contacts.push("samechan");
  // 開店の知らせ（LIME lime_samechan_opening）はこの旗で届く。試煙会の翌朝に立つ。
  if (shisharkOpen(state)) state.flags._shishark_opened = true;
}

/**
 * 店先での初対面（#5293）。第2章の地元で、開店前（試煙会を読む前）に、まだ会っていない時だけ。
 * 試煙会で先に知り合った保存（通称を知っている）や、開店後には読まない。
 */
export function samechanEncounterDue(value = state) {
  return !!value && value.phase === "daily" && value.chapter === 2 && !shisharkOpen(value)
    && !value.flags?._samechan_first_encounter && !value.flags?._samechan_nickname_known
    && !!DB.dialogues.samechan_first_encounter?.lines?.length;
}

/**
 * 出会いの場面。水が満ちてサメが横切る間に店先の絵へ替え、泡がはじけて会話へ。
 * deferSave: 地図の行動として読む時は、行動の精算（calendar）と同じ時点で保存する。
 */
export async function playSamechanEncounter({ signal = null, deferSave = false } = {}) {
  if (state.flags._samechan_first_encounter || signal?.aborted || encountersInFlight.has(state)) return false;
  const owner = state;
  encountersInFlight.add(owner);
  try {
    const front = sceneBg(DB.dialogues.samechan_first_encounter.metadata?.bg, timeOfDay());
    await sharkSwim(async () => { if (state === owner && !signal?.aborted && front.url) await setBg(front.url, { tint: front.tint }); });
    if (state !== owner || signal?.aborted) return false;
    const result = await play("samechan_first_encounter", { signal });
    if (state !== owner || signal?.aborted || (!result || result.cancelled)) return false;
    state.flags._samechan_first_encounter = true;
    // 初対面を読み終えた一度きりの境界で♥1を保証する（中断・LOADでは到達しない）。
    ensureAffinityLevel("samechan", 1);
    state.flags._lime_contact_samechan = true;
    // アカウントの通称を知った後の名前・旧セーブも同じ処理で揃える。
    syncSamechanKnowledge();
    gainAffinity("samechan", 1, { firstMeeting: true }); // 初対面は♥1だけ。端数を次回へ持ち越さない。
    if (!deferSave) save();
    return true;
  } finally { encountersInFlight.delete(owner); }
}

export function samechanSpot() {
  if (!state || (state.chapter || 1) < (DB.samechan?.spot?.minChapter || 2)
    || !DB.samechan?.spot) return null;
  const spot = { ...DB.samechan.spot, region: "home" };
  if (shisharkOpen(state)) return spot;
  // 開店準備中の店先（台本 samechan.json の preparing）。店先の絵は夜だけなので、初対面も夜に読む。
  const preparing = { ...spot, ...(DB.samechan.preparing || {}), preparing: true };
  if (!samechanEncounterDue()) return { ...preparing, unavailable: preparing.waitWhy || "開店は試煙会の次の日", unavailableTag: preparing.waitTag || "開店準備中" };
  if (state.slot !== 1) return { ...preparing, unavailable: preparing.dayWhy || "昼は工事中。夜に灯りがつく", unavailableTag: preparing.dayTag || "昼は工事中" };
  return preparing;
}

/** 開店準備中の店先を夜に訪ねる（#5293）。読み終えたら行動を使う。料金・体力は使わない。 */
async function visitPreparingShop(spot, { signal = null } = {}) {
  if (!spot.preparing || spot.unavailable || !samechanEncounterDue() || state.slot !== 1) return false;
  refreshPlaceCue("shishark");
  return playSamechanEncounter({ signal, deferSave: true });
}

/** 章2のランタイムが接続された時の訪問。地元マップから入店し、読了時に訪問を確定する。 */
export async function visitSamechan(spot, { signal = null } = {}) {
  if (!spot || spot.id !== "shishark" || spot.unavailable || (state.chapter || 1) < 2
    || visiting || isPlaying() || signal?.aborted) return false;
  if (spot.preparing || !shisharkOpen(state)) return visitPreparingShop(spot, { signal });
  const stamp = `${state.chapter}:${state.day}:${state.slot}`;
  const receipt = state.flags._samechan_visit;
  const pending = receipt?.stamp === stamp && !!DB.dialogues[receipt.dialogue]?.lines?.length;
  // 同じ行動への再入では、料金・報酬を再処理せずcalendarに返す。
  if (pending && receipt.complete === true) return true;
  const count = visitCount();
  let dialogue = pending ? receipt.dialogue : samechanVisitDialogue();
  // ♥5の締めくくりの後（#3693）: いつもの小会話（samechan_shop_repeat_*）の代わりに、♥5後の場面を一度ずつ。読み終えたら短い汎用
  // （core/bond-after.js）。物語の場面・段階・締めくくりが残る来店はそちらが先。台本を読めなければ小会話のまま。
  let bondAfter = pending ? receipt.bondAfter || null : null;
  if (!pending && String(dialogue || "").startsWith("samechan_shop_repeat_")) {
    bondAfter = bondAfterNext(state, "samechan");
    if (bondAfter) {
      const beforeLoad = state;
      try { await loadBondAfterScenes(DB); dialogue = bondAfter.scene; } catch { bondAfter = null; }
      if (state !== beforeLoad || visiting || isPlaying() || signal?.aborted
        || `${state.chapter}:${state.day}:${state.slot}` !== stamp) return false;
    }
  }
  if (!DB.dialogues[dialogue]?.lines?.length) return false;
  // 片付けのあと、同じ席で話を聞く流れのまま問いかける。別の来店や追加報酬には数えない。
  // 既存の回答は visitScript が引き継ぎ、反応を読み終えるまで質問済みにはしない。
  const appendQuestion = dialogue === "samechan_shop_closing_check" && affinityLevel("samechan") >= 3
    && !state.flags[questionDoneKey("samechan")] && !state.finales?.samechan
    && !state.flags._friend_samechan && !(state.lovers || []).includes("samechan")
    && !!DB.dialogues.samechan_shop_bond_question?.lines?.length;
  // 静かな席を読む当日には先取りせず、成立後の次の自主訪問に添える。
  const introduceCinema = pending && typeof receipt.cinemaIntroduction === "boolean"
    ? receipt.cinemaIntroduction : cinemaIntroductionDue(state);
  if (introduceCinema) {
    const beforeLoad = state;
    await loadCinemaDialogue();
    if (state !== beforeLoad || visiting || isPlaying() || signal?.aborted
      || `${state.chapter}:${state.day}:${state.slot}` !== stamp) return false;
  }
  if (introduceCinema && !DB.dialogues[CINEMA_INTRO]?.lines?.length) return false;
  const owner = state;
  const current = () => state === owner && `${state.chapter}:${state.day}:${state.slot}` === stamp && !signal?.aborted;
  visiting = true;
  try {
    if (!pending) {
      state.flags._samechan_visit = { stamp, dialogue, cinemaIntroduction: introduceCinema, complete: false, ...(bondAfter ? { bondAfter } : {}) };
      save();
    }
    refreshPlaceCue("shishark");
    if (dialogue === BOND_FINALES.samechan.dialogue) {
      if (!await playFinale("samechan", { deferSave: true, signal })) return false;
    } else {
      const result = await play(visitScript(dialogue), { signal, growthScene: true });
      if ((!result || result.cancelled)) return false;
    }
    if (!current()) return false;
    if (appendQuestion) {
      const result = await play(visitScript("samechan_shop_bond_question"), { signal, growthScene: true });
      if (!current() || !result || result.cancelled) return false;
    }
    const readQuestion = appendQuestion || dialogue === "samechan_shop_bond_question";
    if (readQuestion
      && state.romanceChoices?.[SAMECHAN_BOND_CHOICE]?.char !== "samechan") return false;
    if (introduceCinema && !await readCinemaIntroduction({ signal })) return false;
    if (!current()) return false;
    // 読了時に一度だけ確定。中断のセーブは未払いなので、残金が訪問料だけでも再開できる。
    addMoney(-(spot.cost || 0), { shishaShop: true });
    addStamina(spot.stamina || 0);
    const event = [...entryEvents, ...SAMECHAN_HEART_EVENTS, cinemaImpression, unwellVisit, sofaTest, mintoGift, ...laterVisits].find(e => e.dialogue === dialogue);
    if (event) state.flags[event.flag] = true;
    if (isPrepTalk(dialogue) || SAMECHAN_CH2_TALKS.includes(dialogue)) state.flags[`_talk_seen_${dialogue}`] = true;
    markBondAfterRead(state, "samechan", bondAfter);
    if (readQuestion) {
      state.flags[questionDoneKey("samechan")] = true;
      releaseAffinity("samechan");
    }
    state.story.samechan = count + 1;
    releaseAffinity("samechan");
    gainAffinity("samechan", visitAffinity(samechanVisitAffinityKind(dialogue)));
    earnStat("insight", 4);
    syncSamechanKnowledge();
    // 紹介・訪問の精算を同期的にまとめ、後続の任意勧誘では再課金しない。
    if (introduceCinema) state.flags._samechan_cinema_introduced = true;
    state.flags._samechan_visit.complete = true;
    await maybeRecruitTrpgMember("samechan");
    if (!current()) return false;
    // calendarが行動・育成の確定後に保存する。支払済み／行動未消費の中間セーブを作らない。
    return true;
  } finally { visiting = false; }
}

