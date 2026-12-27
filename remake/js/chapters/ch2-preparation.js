import { normalizeCommuteState, chooseMorningCity, readMorningStationCommute, returnCityHome, travelToLocalInvitation } from "./ch2-commute.js";
import { spendableMoney } from "../core/travel-budget.js";
import { CH2_CITY_NAME, HOME_CITY_NAME } from "../core/city-locations.js";
// 第2章の自由日。日常の消費・練習・保存・LIME・就寝は既存calendarを使う。
import { DB, bgUrl } from "../core/data.js";
import { silenceBgm } from "../core/audio.js";
import { state, save, markMet, timeOfDay } from "../core/state.js";
import { addMoney, addStamina, earnStat, gainAffinity, visitAffinity, affinityLevel } from "../core/stats.js";
import { imageReady, setBg, toast, withScenePreparation } from "../core/ui.js";
import { play } from "../vn/engine.js";
import { runDaily } from "../daily/calendar.js";
import { nightPlan } from "../daily/night-events.js";
import { allSpots, isClosed, VISIT_COST, CHAR_STAT, VISIT_BG, bgRef, setChapterVisitDue, hasNewEvent, chapterTalkDue } from "../daily/spots.js";
import { setHiyoriExtraShops } from "../daily/hiyori.js";
import { addRoamerSpots } from "../daily/roamers.js";
import { trpgSpot, maybeRecruitTrpgMember } from "../daily/trpg.js";
import { CITY_HALL, CITY_OUTINGS, CITY_SHOP, knownCityOutings, introduceCitySpot, outingDialogue, recordOutingVisit } from "./ch2-outings.js";
import { offerAgehaPurikura } from "./ch2-purikura.js";
import { openShop } from "../daily/shop.js";
import { MAP, STOPS, ROOMS } from "./ch2-city-data.js";
import { dayOneProgress, recordCityVisit } from "./ch2-progress.js";
import { chapterTwoNights, storyVisitDue, readStoryVisit, readChapterTwoDayScene } from "./ch2-story.js";
import { craftPrepDue, offerCraftPrep } from "./ch2-craft-prep.js";
import { agehaStoryScene, agehaLaterScene, AGEHA_BADDAY, AGEHA_LATER_SCENES, chapterTwoDaySceneDue, strawberryTrialReady, syncAgehaVibes } from "./ch2-story-data.js";
import { CH2_VISIT_STORIES, ch2VisitDone, ch2VisitReady } from "../core/affinity-stages.js";
import { BOND_QUESTIONS, BOND_FINALES, playQuestionVisit, questionVisitDue, finaleAtVisit, playFinale } from "../daily/bonds.js";
import { consultLessons } from "../core/growth.js";
import { readDialogues } from "../core/chapter-data.js";
import { kuraudoStickerDue, ryujiShopClosedForMelty, RYUJI_CLOSED_WEEKDAY } from "../core/ryuji-visit.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";

const stat = { ageha: "sense", kumicho: "guts", kuraudo: "charm" };
// day % 7（1=月曜）。第2章の準備期間（通算16〜27日）では各店とも1日だけ休む（#2027）。
// 定休日の私的な誘いは daily/romance.js の dateSchedule に同じ曜日を書いている。
export const CH2_CLOSED_ON = Object.freeze({ kumicho: RYUJI_CLOSED_WEEKDAY, kuraudo: 1 });
// 通い訪問の小会話。初回相談と続編だけを前提にし、来店数で巡回する（#2027）
// あげはの b〜d は ch2_ageha_story.json（VOL13）。大会の前後どちらに読んでも成り立つ話だけにする（出発前の準備期間でも読む）。
// あげはの f（ズボーの誤解・SPC02）は ch2_preparation.json。早めに読めるよう2番目に置く。
const REPEAT_POOL = {
  ageha: ["remake_ch2_ageha_repeat", "remake_ch2_ageha_repeat_f", "remake_ch2_ageha_repeat_b", "remake_ch2_ageha_repeat_c", "remake_ch2_ageha_repeat_d", "remake_ch2_ageha_repeat_e",
    "remake_ch2_ageha_repeat_g", "remake_ch2_ageha_repeat_h", "remake_ch2_ageha_repeat_i"], // #3097: g〜i（ch2_ageha_story.json）
  kumicho: ["remake_ch2_kumicho_repeat", "remake_ch2_kumicho_repeat_b", "remake_ch2_kumicho_repeat_c", "remake_ch2_kumicho_repeat_d", "remake_ch2_kumicho_repeat_e",
    "remake_ch2_kumicho_repeat_f", "remake_ch2_kumicho_repeat_g", "remake_ch2_kumicho_repeat_h", "remake_ch2_kumicho_repeat_i"], // VOL21 第3便: f〜i（ch2_preparation.json）
  kuraudo: ["remake_ch2_kuraudo_repeat", "remake_ch2_kuraudo_repeat_b", "remake_ch2_kuraudo_repeat_c", "remake_ch2_kuraudo_repeat_d", "remake_ch2_kuraudo_repeat_e",
    "remake_ch2_kuraudo_repeat_f", "remake_ch2_kuraudo_repeat_g", "remake_ch2_kuraudo_repeat_h", "remake_ch2_kuraudo_repeat_i"], // VOL21 第3便: f〜i（h は c のメモ帳の後に読む）
};
/** クラウドのライブの夜（RVE07）。台本は data/dialogue/ch2_rei.json（柚ヶ谷の台本と一緒に ch2-city-data.js が読み込む）。 */
export const KURAUDO_LIVE_SCENE = "ch3_prep_kuraudo_live";
/** クラウドのプリクラのシールの後日（#3468 A案）。台本は data/dialogue/ch2_deliveries.json。 */
const KURAUDO_STICKER_SCENE = "remake_ch2_kuraudo_purikura_after";
/**
 * 第3章の東京へ発つ前の準備期間（core/chapter-clock.js の departurePrep と同じ判定）の夜に、チケットを受け取っていて、まだ読んでいない。
 * 場面は終演後の夜なので、昼の来店では出さない（その日の夜にまた寄れば読める）。
 */
export function kuraudoLiveDue(value) {
  const prep = value?.chapter === 3 ? value.flags?._ch3_prep : null;
  return !!prep && !prep.departed && Number.isInteger(prep.startDay) && (value.slot ?? 0) >= 1 && !!value.flags._ch2_kuraudo_ticket
    && !value.flags[`_talk_seen_${KURAUDO_LIVE_SCENE}`] && !!DB.dialogues[KURAUDO_LIVE_SCENE]?.lines?.length;
}
/** クラウド♥2の常連の集まりと余りチケット（core/affinity-stages.js の訪問列）。台本は data/dialogue/ch2_rei.json。 */
export const KURAUDO_TICKET_SCENE = "ch2_kuraudo_group_concert_prep";
/**
 * いまクラウドの♥2（KURAUDO_TICKET_SCENE）を読んだら、この後ライブの夜（kuraudoLiveDue）に来られるか（#5268）。
 * 第2章までは、この先の第3章の出発前の準備期間に来られる。第3章の準備期間は、昼の来店ならその夜から、夜の来店なら翌日から、
 * 出発の朝の前の夜までに、店の定休日（CH2_CLOSED_ON）でない夜が残っているか。
 * 第3章の出発後・準備期間の無い旧保存・第4章（出発前の準備期間を含む）より後は来られない。
 */
export function kuraudoLiveAhead(value) {
  if (!(value?.chapter >= 3)) return true;
  const prep = value?.chapter === 3 ? value.flags?._ch3_prep : null;
  if (!prep || prep.departed || !Number.isInteger(prep.startDay) || !Number.isInteger(prep.days) || !Number.isInteger(value.day)) return false;
  for (let day = (value.slot ?? 0) >= 1 ? value.day + 1 : value.day; day < prep.startDay + prep.days; day++) {
    if (day % 7 !== CH2_CLOSED_ON.kuraudo) return true;
  }
  return false;
}
/**
 * ライブの夜にもう来られない時（kuraudoLiveAhead が false）だけ、客が帰った後のチケットの話（kuraudo_ticket_offer の行から最後まで）を
 * branches.no_live に替える。隣の席は渡さず（_ch2_kuraudo_ticket を立てない）、二曲目の予想に三票目を入れて終える（#5268）。
 * 来られる時と、分岐の無い台本は、読み込んだ台本のまま。読み込んだ台本は書き換えない。
 */
export function kuraudoTicketScript(source, liveAhead) {
  const rest = liveAhead ? null : source?.branches?.no_live;
  const at = Array.isArray(source?.lines) ? source.lines.findIndex(line => line?.id === "kuraudo_ticket_offer") : -1;
  if (!Array.isArray(rest) || !rest.length || at < 0) return source;
  return { ...source, lines: [...source.lines.slice(0, at), ...rest] };
}
function repeatScene(id) {
  const pool = (REPEAT_POOL[id] || []).filter(scene => DB.dialogues[scene]?.lines?.length);
  return pool.length ? pool[(state.flags._ch2_talks?.[id] || 0) % pool.length] : `remake_ch2_${id}_repeat`;
}
const descriptions = {
  ageha: "平成ギャルの店。あげはと香りの話を。",
  kumicho: "雑居ビルの2階で、神崎と仕事の話をする。",
  kuraudo: "CDとギターの店。クラウドと曲の話をする。",
};
const unknownDescriptions = {
  ageha: "クマとギャル小物が並ぶシーシャ店。",
  kumicho: "雑居ビルの2階。黒い鉄扉の上に防犯カメラ。",
  kuraudo: "V系好きが集う、CDとギターのシーシャ屋。",
};
export const PREPARATION_SPOTS = STOPS.filter(stop => ROOMS[stop.id]).map(stop => ({
  ...stop, id: (stop.shopId || `ch2_${stop.id}`), charId: stop.id, kind: "rival", region: "widehanga",
  label: stop.name, area: CH2_CITY_NAME, closedOn: CH2_CLOSED_ON[stop.id],
  // 自由行動の施設ピンは絵の下に状態の札が付く。県大会ホールとMELTY PUFFの押せる範囲を左右に分ける。
  ...(stop.id === "ageha" ? { x: 76, y: 58 } : {}),
  ...(stop.id === "kumicho" ? { extraClosedDay: ryujiShopClosedForMelty } : {}),
  theme: "store", glyph: "煙", cost: VISIT_COST, stamina: -16, desc: descriptions[stop.id],
  unknownDesc: unknownDescriptions[stop.id],
  previewUrl: ROOMS[stop.id], face: stop.id,
}));

// ---- 第2章の後の柚ヶ谷（第5章の日常ループ・#2033） ----------------------------------
// 第5章は、神崎・クラウドの店に「昼夜のあいさつ＋通い訪問の小会話」だけで通える。
// 第2章の段階会話・続編・締めくくり・あげはの通う回・プリクラ・質問は出さない（第2章の物語のため）。
// あげはの店（ヒロイン）は、第5章の通いの小会話として chapters/ch5-shops.js が出す。
// 神崎・クラウドも第5章の最初の来店だけは、一度だけの会話を chapters/ch5-shops.js が先に出す（ch5-first-talks.js）。
// 神崎のその会話は第2章の後日談 ch2_kumicho_after_ch2 を世界大会の後の場面に書き直したもので、上の決まりの唯一の例外。
export const CITY_REGULARS = Object.freeze(["kumicho", "kuraudo"]);
/** 第5章の柚ヶ谷に出す店（会ったことのある神崎・クラウドだけ）。 */
export const cityRegularSpots = (value = state) => PREPARATION_SPOTS.filter(spot => CITY_REGULARS.includes(spot.charId) && value.met?.[spot.charId]);
let regularScenes = null;
async function loadRegularScenes() {
  const ids = CITY_REGULARS.flatMap(id => REPEAT_POOL[id]);
  if (ids.every(id => DB.dialogues[id]?.lines?.length)) return;
  regularScenes ||= readDialogues("ch2_preparation", ids).then(scenes => { Object.assign(DB.dialogues, scenes); })
    .catch(error => { regularScenes = null; throw error; });
  await regularScenes;
}

/** 第5章の柚ヶ谷の店への来店。代金・体力・能力+4は第2章の通い訪問と同じ。好感度は第5章の通いの値（+5）。 */
export async function visitCityRegular(spot, { staminaGuard }) {
  const id = spot.charId;
  if (spot.region !== "widehanga" || !CITY_REGULARS.includes(id) || !state.met[id]) return null;
  if (isClosed(spot) || spendableMoney(state) < (spot.cost || 0)) return { used: false, exerted: false };
  if (!(await staminaGuard(spot.stamina))) return { used: false, exerted: false };
  const owner = state;
  try { await loadRegularScenes(); } catch {
    toast("会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
    return { used: false, exerted: false };
  }
  if (state !== owner) return { used: false, exerted: false };
  if (!await withScenePreparation(imageReady(ROOMS[id], 15000))) {
    toast("室内を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
    return { used: false, exerted: false };
  }
  // ♥5の締めくくりの後（#3693）: いつもの小会話の代わりに、♥5後の場面を一度ずつ。読み終えたら短い汎用（core/bond-after.js）。
  const after = bondAfterNext(state, id);
  if (after) {
    try { await loadBondAfterScenes(DB); } catch {
      toast("会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
      return { used: false, exerted: false };
    }
    if (state !== owner) return { used: false, exerted: false };
  }
  await withScenePreparation(setBg(ROOMS[id]));
  if (state !== owner) return { used: false, exerted: false };
  // ♥5後の場面は自前の導入があるので、昼夜の店のあいさつは挟まない（短い汎用の前は挟む）。
  const welcome = after?.kind === "story" ? null : `venue_${id}_${timeOfDay()}`;
  if (welcome && DB.dialogues[welcome]?.lines?.length) {
    const greeted = await play(welcome);
    if (state !== owner || !greeted || greeted.cancelled) return { used: false, exerted: false };
  }
  const result = await play(after?.scene || repeatScene(id));
  if (state !== owner || !result || result.cancelled) return { used: false, exerted: false };
  markBondAfterRead(state, id, after);
  addMoney(-spot.cost, { shishaShop: true }); addStamina(spot.stamina);
  const talks = state.flags._ch2_talks ||= {};
  talks[id] = (talks[id] || 0) + 1;
  state.visits[id] = (state.visits[id] || 0) + 1;
  markMet(id);
  gainAffinity(id, visitAffinity("talk")); earnStat(stat[id], 4);
  if (state === owner) await consultLessons(id, { bg: ROOMS[id] });
  return { used: true, exerted: true };
}

/**
 * VOL13: 地元の店で読む第2章の本編（DAY7のアダム・DAY12の夜のみんと）。期限の夜の救済より前に、この来店の会話として読む。
 * 料金・体力・能力は通常の来店と同じで、最後の場面まで読んでから精算する（中断・LOADでは何も残さない）。
 * 必ず読む場面なので好感度は付けない（オーナー方針。夜に読む場合と同じ）。
 * 本編の後に、隣町の客の一服やひよりの相席は重ねない（calendar の通常来店の後処理を通らない）。
 */
async function visitStoryAtHome(spot, night, { staminaGuard }) {
  const id = spot.charId;
  if (isClosed(spot) || spendableMoney(state) < (spot.cost || 0)) return { used: false, exerted: false };
  if (!(await staminaGuard(spot.stamina)) || isClosed(spot)) return { used: false, exerted: false };
  const owner = state, bg = bgRef(VISIT_BG[id]);
  const read = async (scene, opts) => {
    const result = await play(scene, opts);
    return state === owner && !!result && !result.cancelled;
  };
  if (!await readStoryVisit(night, { read, bg }) || state !== owner) return { used: false, exerted: false };
  addMoney(-(spot.cost || 0), { shishaShop: true }); addStamina(spot.stamina || -16);
  state.visits[id] = (state.visits[id] || 0) + 1;
  state.flags[`_spot_guide_${id}`] = true;
  markMet(id);
  earnStat(CHAR_STAT[id], 4);
  if (state === owner) await consultLessons(id, { bg });
  // storyVisit: 本編の来店だった印。地図の行動の結び（daily/calendar.js）は、練習の約束を
  // この来店に重ねず次の通常来店へ繰り延べる（#5655。帰り道の場面の後に店内へ巻き戻さない）。
  return { used: true, exerted: true, storyVisit: true };
}

/**
 * 柚ヶ谷の店・支店・外出先への来店（第2章と、第3・4章の出発前の準備期間 chapters/departure-prep.js）。
 * 第2章の地元の店で読む本編（VOL13）も、ここで先に受け持つ（第2章だけ）。
 */
export async function visitPreparationSpot(spot, { staminaGuard, work, roamer = null, meetRoamerNow = null }) {
  if (spot.unavailable) return { used: false, exerted: false };
  const storyVisit = spot.kind === "rival" && (spot.region || "home") === "home" ? storyVisitDue(state, spot.charId) : null;
  if (storyVisit) return visitStoryAtHome(spot, storyVisit, { staminaGuard });
  // 第2章の大会準備で一台作る（VOL13・ch2-craft-prep.js）。「いつものtonari」なら通常の tonari メニューへ（null）。
  const craftPrep = !work && spot.kind === "tonari" ? craftPrepDue(state) : null;
  if (craftPrep) return offerCraftPrep(craftPrep, {
    staminaGuard, bg: bgRef("bg_tonari_inside"), trial: strawberryTrialReady(state, DB.dialogues),
  });
  if (spot.region !== "widehanga" || spot.id === "rojiura_cinema") return null;
  if (!(await staminaGuard(spot.stamina))) return { used: false, exerted: false };
  const owner = state, id = spot.charId;
  if (spot.id === CITY_SHOP.id) {
    await openShop({ branch: "widehanga" });
    return { used: false, exerted: false };
  }
  const outing = knownCityOutings(state).find(item => item.id === spot.id && item.kind === "outing");
  if (outing) {
    if (spendableMoney(state) < outing.cost) return { used: false, exerted: false };
    const playOuting = id => play(id, { bg: DB.dialogues[id]?.metadata?.bg || outing.previewUrl || MAP[timeOfDay()], growthScene: true });
    // 通いの続き（chapters/visit-chains.js・#3097）の段があれば、再訪の会話の代わりに読む（巡回は進めない）。代金・体力・能力はいつもの来店と同じ
    const chain = await chainVisitDue(outing.id);
    if (state !== owner) return { used: false, exerted: false };
    if (chain) {
      const read = await playChainStage(chain, async id => { const r = await playOuting(id); return !!r && !r.cancelled; });
      if (state !== owner || !read) return { used: false, exerted: false };
    } else {
      const dialogueId = outingDialogue(outing, state.flags);
      const result = await playOuting(dialogueId); // 自分で選んだ外出の固有場面（X5）
      if (state !== owner || !result || result.cancelled) return { used: false, exerted: false };
    }
    addMoney(-outing.cost, { shishaShop: outing.id === "ch2_c_station" }); addStamina(outing.stamina);
    if (outing.stat) earnStat(outing.stat, 2);
    if (!chain) recordOutingVisit(state.flags, outing);
    return { used: true, exerted: outing.stamina < 0 };
  }
  if (spot.kind === "trpg") return null;
  if (isClosed(spot) || spendableMoney(state) < (spot.cost || 0)) return { used: false, exerted: false };
  const { first, live, sole, stages, stage, followup, finale, story, later, repeat, sticker, after } = cityVisitConversation(id);
  if (after) {
    try { await loadBondAfterScenes(DB); } catch {
      toast("会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
      return { used: false, exerted: false };
    }
    if (state !== owner) return { used: false, exerted: false };
  }
  const scene = sole || story || stage?.scene || (finale ? BOND_FINALES[id].dialogue
    : first ? `remake_ch2_${id}_chat` : followup ? `remake_ch2_${id}_followup` : later || sticker || after?.scene || repeatScene(id));
  const dialogue = DB.dialogues[scene];
  const followupDialogue = followup ? DB.dialogues[`remake_ch2_${id}_followup`] : null;
  if (!dialogue?.lines?.length || (followup || stage?.done) && !(followupDialogue || dialogue)?.lines?.every(line => line && !line.type
    && typeof line.text === "string" && line.text.length > 0 && typeof line.speaker === "string" && typeof line.face === "string")) {
    toast("会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
    return { used: false, exerted: false };
  }
  if (!await withScenePreparation(imageReady(ROOMS[spot.charId], 15000))) {
    toast("室内を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
    return { used: false, exerted: false };
  }
  if (state !== owner) return { used: false, exerted: false };
  // 未訪問なら先に実際の名乗りを読む。見学・顔合わせだけで交流回数を増やさない。
  if (!state.met[id]) {
    await withScenePreparation(setBg(MAP[timeOfDay()]));
    const result = await play(`ch2_city_${id}`);
    if (state !== owner || !result || result.cancelled) return { used: false, exerted: false };
    recordCityVisit(state, id);
  }
  // 続編・再訪・段階会話は、正常終端まで請求と既読を保留する。
  // cancelled/途中LOAD/例外で、追加の街紹介の前に費用だけが残らない。
  await withScenePreparation(setBg(ROOMS[id]));
  if (state !== owner) return { used: false, exerted: false };
  // 続編と段階を束ねても、既読・代金・来店数・好感度は下の共通精算で一度だけ確定する。
  if (followup && story) {
    const result = await play(`remake_ch2_${id}_followup`, { growthScene: true });
    if (state !== owner || !result || result.cancelled) return { used: false, exerted: false };
  }
  // 通い訪問の小会話の前だけ、昼夜の店のあいさつを挟む（段階会話・締めくくり・♥5後の場面は自前の導入がある。短い汎用は挟む）。
  const welcome = repeat && after?.kind !== "story" && REPEAT_POOL[id] ? `venue_${id}_${timeOfDay()}` : null;
  if (welcome && DB.dialogues[welcome]?.lines?.length) {
    const greeted = await play(welcome);
    if (state !== owner || !greeted || greeted.cancelled) return { used: false, exerted: false };
  }
  if (finale) {
    // 締めくくりの記録とマウスピースの受け取りは playFinale が完読時に一度だけ行う。保存は calendar の精算と同時。
    if (!await playFinale(id, { bg: ROOMS[id], deferSave: true }) || state !== owner) return { used: false, exerted: false };
  } else {
    // 長い段階会話の旧背景指定（metadata.bg）より、いま居る店の室内を優先する。
    // クラウドの♥2は、♥1の実回答で返事の一行だけを替える（#5258）。
    // 常連の集まりの♥2は、ライブの夜にもう来られない時期だけ、余りチケットを渡さない終わり方にする（#5268）
    const script = scene === "remake_ch2_kuraudo_revisit" ? kuraudoRevisitScript(dialogue, state.flags)
      : scene === KURAUDO_TICKET_SCENE ? kuraudoTicketScript(dialogue, kuraudoLiveAhead(state)) : dialogue;
    // ♥5「嘘」は店の音楽を止めて聴く。中断やLOADでもミュートだけを解き、新しい曲を上書きしない。
    const release = scene === "ch2_kuraudo_sixth" ? silenceBgm() : null;
    try {
      const result = await play(script === dialogue ? scene : script, { growthScene: true, ...(stage && !stage.done ? { bg: ROOMS[id] } : {}) }); // 段階会話・再訪の固有場面（X5）
      if (state !== owner || !result || result.cancelled) return { used: false, exerted: false };
    } finally {
      release?.();
    }
  }
  // 街の遊び場の紹介は、第2章でその店へ初めて通った回の最後に一度だけ（VOL13）。
  // 第3・4章の出発前の準備期間では読まない（紹介の記録が付かず、毎回読み直しになるため）。
  const discovered = state.chapter === 2 ? CITY_OUTINGS.find(item => item.introducedBy === id) : null;
  if (discovered && !state.flags[discovered.flag]) {
    const introduction = await play(discovered.introduction);
    if (state !== owner || !introduction || introduction.cancelled) return { used: false, exerted: false };
    introduceCitySpot(state, id);
  }
  // あげはの♥3の節目（#1988）: 「初めての客」を読んだ直後に恋愛／友情の質問を続ける。
  // 先に読み終えて未回答の保存（旧版）は次の訪問で受け取る。中断したら訪問ごと未確定にし、既読・請求を残さない。
  if (id === "ageha" && (story === BOND_QUESTIONS.ageha.host && DB.dialogues[BOND_QUESTIONS.ageha.dialogue]?.lines?.length
    || questionVisitDue("ageha"))) {
    if (!await playQuestionVisit("ageha", { bg: ROOMS.ageha, deferSave: true })) return { used: false, exerted: false };
    if (state !== owner) return { used: false, exerted: false };
  }
  if (id === "ageha") {
    // 居合わせた人（daily/roamers.js）とは、プリクラの前に話す。早じまい・店の休みの理由はその会話で明かし、その人とも撮れる
    const met = !!roamer && !!meetRoamerNow && await meetRoamerNow();
    if (state !== owner) return { used: false, exerted: false };
    if (!await offerAgehaPurikura(ROOMS.ageha, spot, { guests: met ? [roamer.id] : [] })) return { used: false, exerted: false };
  }
  addMoney(-spot.cost, { shishaShop: true }); addStamina(spot.stamina);
  if (followup) (state.flags._ch2_followup_done ||= {})[id] = true;
  if (stage?.done) (state.flags[stage.done] ||= {})[id] = true;
  else if (stage) state.flags[`_ch2_read_${stage.scene}`] = true;
  if (story) { state.flags[`_ch2_read_${story}`] = true; syncAgehaVibes(state.flags); }
  if (sole) state.flags[`_talk_seen_${sole}`] = true;
  if (sticker) state.flags._kuraudo_purikura_after = true;
  markBondAfterRead(state, id, after);
  if (later) {
    const extra = AGEHA_LATER_SCENES.find(item => item.id === later);
    if (extra) state.flags[extra.flag] = true;
  }
  const talks = state.flags._ch2_talks ||= {};
  talks[id] = (talks[id] || 0) + 1;
  state.visits[id] = (state.visits[id] || 0) + 1;
  markMet(id); recordCityVisit(state, id);
  // 台本で交換した連絡先は、訪問を終えた時点で連絡先一覧にも記録する（daily/spots.js の hasContact と同じ）
  if (state.flags[`_lime_contact_${id}`] && !state.contacts.includes(id)) state.contacts.push(id);
  // あげはの交換後LIME（lime_ch2_ageha_after_visit）と旧セーブ互換の到達フラグ
  if (id === "ageha" && state.flags._lime_contact_ageha) state.flags._ch2_ageha_contact = true;
  // 神崎・クラウドの長い段階会話・あげはの店に通う回（VOL06）・締めくくりは、第1章の固有会話と同じ（#2027）。
  // 値は core/stats.js の visitAffinity（段階 +16・いつもの会話 +8。第5章は +10／+5。AFB01）。
  gainAffinity(id, visitAffinity(first || finale || story || later || live || stages && stage?.file ? "story" : "talk")); earnStat(stat[id], 4);
  // 心得の盤で灯した授業があれば、その店で相談して習う（SBD61: 会った時だけ）
  if (state === owner) await consultLessons(id, { bg: ROOMS[id] });
  // 部活の勧誘（クラウド・あげは）も地元の訪問と同じく、会えた後にだけ。入部は暦の精算と一緒に保存する。
  if (state === owner) await maybeRecruitTrpgMember(id);
  return { used: true, exerted: true };
}

function cityVisitConversation(id) {
  const first = !state.flags._ch2_talks?.[id];
  // クラウドのライブの夜（2026-11-11 オーナー「推奨で全部」RVE07）: 第2章で余りチケットを受け取った人（_ch2_kuraudo_ticket）が、
  // 第3章の東京へ発つ前の準備期間にクラウドの店へ来たら、いつもの会話・段階・締めくくりより先に一度だけ。
  const live = id === "kuraudo" && !first && kuraudoLiveDue(state) ? KURAUDO_LIVE_SCENE : null;
  // 東京・ドバイへ発つ前の送り出しの会話（#3097 PR-I。daily/spots.js の CHAPTER_TALKS の prep）。ライブの夜と同じく、
  // いつもの会話・続編・段階・締めくくりより先に一来店に一本・一度だけ。あげはの途中の質問が残る来店では次の来店へ残す。
  const send = !first && !live && !(id === "ageha" && questionVisitDue("ageha")) ? chapterTalkDue(id) : null;
  const sole = live || send;
  // 旧セーブの総訪問・好感度・思い出から、新しい会話の読了を作らない。
  const stages = CH2_VISIT_STORIES[id];
  // 神崎・クラウドは訪問列の最古の未読を、必要ハートに届いた時だけ読む。届くまではrepeat（#1648）。
  const pendingStage = !first && stages ? stages.find(entry => !ch2VisitDone(state.flags, id, entry)) : null;
  const chapterDayNow = state.day - dayOneProgress(state).startDay + 1;
  // 物語の出来事が前提の段階（組長の♥3「味は遠い」）は、その出来事の後まで待つ（#2720）。
  const stage = !sole && pendingStage && affinityLevel(id) >= pendingStage.heart && ch2VisitReady(state.flags, pendingStage, chapterDayNow) ? pendingStage : null;
  const pendingFollowup = !first && !stages && !state.flags._ch2_followup_done?.[id];
  const followup = !sole && pendingFollowup && affinityLevel(id) >= 1;
  // 訪問列を読み終えた♥5の次の来店で、締めくくりを一度だけ（#2027）。
  let finale = !sole && !first && stages && !pendingStage && finaleAtVisit(id);
  // あげはの短い続編は次の来店の冒頭に。♥が届いていれば、そのまま店に通う回へ続ける。
  // 初回来店や未読は推測せず、「この前」の話を同じ初日に繰り上げない。
  const nextStory = id === "ageha" && !first && !sole ? agehaStoryScene(state, chapterDayNow, DB.dialogues) : null;
  // 「ダメな日」は入店時から様子が違う独立した場面。明るい続編と同じ来店には束ねない。
  const story = !pendingFollowup || followup && nextStory !== AGEHA_BADDAY.id ? nextStory : null;
  // あげは: 店に通う回と♥3の質問を読み終えた♥5の次の来店は、いつもの会話の代わりに締めくくり（#2023・一度だけ）。
  if (!finale && !sole && id === "ageha" && !first && !pendingFollowup && !story) finale = finaleAtVisit("ageha");
  // 締めくくりの次の来店から、グミ・店の言葉・白いクマの席を一度ずつ。小品の前に割り込む（#3081）
  const later = id === "ageha" && !sole && !first && !pendingFollowup && !story && !stage && !finale
    ? agehaLaterScene(state, DB.dialogues) : null;
  const repeat = !first && !followup && !story && !stage && !finale && !later && !sole;
  // MELTY PUFFでの挨拶回を読んだ日より後に一度だけ、いつもの小会話の代わりにシールの後日（#3468 A案）。好感度・能力は小会話と同じ。
  const sticker = id === "kuraudo" && repeat && kuraudoStickerDue(state) && DB.dialogues[KURAUDO_STICKER_SCENE]?.lines?.length ? KURAUDO_STICKER_SCENE : null;
  // ♥5の締めくくりの後（#3693）: いつもの小会話の代わりに、♥5後の場面を一度ずつ。読み終えたら短い汎用（core/bond-after.js）。
  const after = repeat && !sticker ? bondAfterNext(state, id) : null;
  return { first, live, sole, stages, stage, followup, finale, story, later, repeat, sticker, after };
}

/**
 * クラウド♥2（remake_ch2_kuraudo_revisit）の「俺に、ですか？」への返事を、♥1「月光花」の実回答で替える（#5258）。
 * 段階会話は台詞の行だけで組む（下の visit の検査）ので、条件の行を置かずに本文の一行を差し替える。
 * 記録のない保存は台本の文（「……キミに聴かせたくて、選んだ」）のまま。読み込んだ台本は書き換えない。
 */
export function kuraudoRevisitScript(source, flags = {}) {
  const key = flags?._kuraudo_moonflower_scene ? "reply_scene" : flags?._kuraudo_moonflower_listen ? "reply_listen" : null;
  const reply = key ? source?.branches?.[key]?.[0]?.text : null;
  if (!reply || !Array.isArray(source?.lines)) return source;
  return { ...source, lines: source.lines.map(line => line?.id === "kuraudo_revisit_reply" ? { ...line, text: reply } : line) };
}

// よその店に居合わせる人（daily/roamers.js）も、第2章は柚ヶ谷の店にいることがある
const ROAMER_CITY_SHOPS = () => state.chapter === 2 ? PREPARATION_SPOTS : [];

function morningCityNotices(nightEvents, day) {
  const notices = [];
  if (chapterTwoDaySceneDue(state, day, DB.dialogues)) notices.push("今日の昼にまだ用事がある。");
  const tonight = new Set(nightPlan(nightEvents));
  const fixed = nightEvents[state.day];
  if (fixed?.schedule === "fixed" && !fixed.done()) tonight.add(fixed);
  if (tonight.size) notices.push(`今夜の予定（自動）は${[...tonight].map(event => `「${event.label}」`).join("、")}。`);

  const homeVisits = ["adam", "minto"].map(id => storyVisitDue({ ...state, slot: 0 }, id)
    || storyVisitDue({ ...state, slot: 1 }, id)).filter(Boolean);
  const prep = craftPrepDue(state);
  const first = [], unread = homeVisits.map(visit => visit.label);
  if (prep) notices.push(`地元tonariの「入る」で${prep.label}（DAY${prep.until}まで）。`);
  for (const spot of PREPARATION_SPOTS) {
    if (isClosed(spot)) continue;
    const id = spot.charId, talk = cityVisitConversation(id);
    const introduction = CITY_OUTINGS.some(outing => outing.introducedBy === id && !state.flags[outing.flag]);
    if (talk.first && !state.flags[`_ch2_city_inside_${id}`]) first.push(spot.label);
    else if (talk.first || !state.met[id] || talk.sole || talk.stage || talk.followup || talk.finale || talk.story
      || talk.later || talk.sticker || talk.after?.kind === "story" || questionVisitDue(id) || introduction) unread.push(spot.label);
  }
  for (const spot of knownCityOutings(state)) {
    if (spot.kind === "outing" ? !state.flags[`_ch2_visited_${spot.id}`] : !state.flags._intro_sai) first.push(spot.label);
  }
  if (first.length) notices.push(`初めての利用は「${first.join("」「")}」。`);
  if (unread.length) notices.push(`新しい話は「${unread.join("」「")}」。`);
  if (state.inbox?.some(item => item.day === state.day && !item.read && !item.done
    && (item.msg?.important || item.msg?.type === "invitation" || item.msg?.replies?.length))) notices.push("LIMEに未読の用件がある。");
  if (state.pendingInvite && (state.pendingInvite.day ?? state.day) === state.day) notices.push("今日はLIMEで決めた約束がある。");
  return notices;
}

export async function runChapterTwoPreparation() {
  setHiyoriExtraShops(() => state.chapter === 2 ? PREPARATION_SPOTS : []);
  addRoamerSpots(ROAMER_CITY_SHOPS);
  // 地図の「！」: 地元の店で読める第2章の本編（VOL13）。tonariの大会準備は地図の tonari の hasNew で出す
  // （スミさんの固有会話の「！」には混ぜない。シフト上がりの会話が変わってしまうため）
  setChapterVisitDue(charId => !!storyVisitDue(state, charId));
  normalizeCommuteState(state);
  const startDay = dayOneProgress(state).startDay;
  const nightEvents = chapterTwoNights(startDay);
  let trialNoticeShown = false;
  let clinicNoticeShown = false;
  // 現行の卓は通常シフト後に集まれる。準備開始だけで旧DAY8の空き予定を追加しない。
  // 保存済みの個別予定・部員・連絡先はそのまま引き継ぐ。
  state.flags._ch2_preparation_started = true;
  state.flags._ch2_region ||= "home";
  save();
  await runDaily({
    // 昼の本筋（耳鼻科・なるの店のまかない。SPC28）は出かける前の朝に読み、昼の行動を使う。その後で今日の行き先を選ぶ
    morningDeparture: async () => {
      const owner = state, day = state.day - startDay + 1;
      await readChapterTwoDayScene(day);
      if (state === owner) await chooseMorningCity(() => morningCityNotices(nightEvents, day));
    },
    beforeHomecoming: returnCityHome,
    // 地元の予定の前だけ帰る。柚ヶ谷の試煙会などは現地のまま開く。
    beforeNightEvent: event => allSpots().some(spot => spot.id === event.pin && (spot.region || "home") === "home")
      ? returnCityHome() : true,
    startNextDay: true, untilDay: startDay + 13, tournamentName: "HAZE: OPEN CLOUD",
    // LIMEの会場が地元と分かる場合も、面会の前に既存の帰路を通す。
    beforeInvitation: travelToLocalInvitation,
    mapOptions: () => ({
      regionId: state.flags._ch2_region,
      onShown: () => {
        if (!clinicNoticeShown && state.day === startDay + 5 && state.flags._ch2_read_ch2_ent_clinic
            && !state.flags._ch2_read_ch2_lingering_smell) {
          clinicNoticeShown = true;
          toast("スミさんへの報告は自動。記録や再診の操作は不要です", { ms: 5500 });
        }
        // DAY10は夜の本編があるため、昼もtonariに入れない。
        if (!trialNoticeShown && state.day === startDay + 9 && strawberryTrialReady(state, DB.dialogues)) {
          trialNoticeShown = true;
          toast("苺の試作はDAY11・12に、地元のtonariで", { ms: 4500 });
        }
      },
      regions: [
        { id: "home", label: `地元・${HOME_CITY_NAME}`, background: () => bgUrl(`bg_osu_map_${timeOfDay()}`), spots: () => allSpots("home").filter(spot => spot.kind !== "trpg")
          .map(spot => {
            if (spot.kind !== "tonari") return spot;
            const trial = strawberryTrialReady(state, DB.dialogues);
            return {
              ...spot, visitHint: trial ? "苺の試作" : craftPrepDue(state)?.label || spot.visitHint,
              hasNew: () => trial || !!craftPrepDue(state) || hasNewEvent(spot),
            };
          }) },
        { id: "widehanga", label: `隣町・${CH2_CITY_NAME}`, background: () => MAP[timeOfDay()], spots: () => [...PREPARATION_SPOTS, CITY_HALL, CITY_SHOP, ...knownCityOutings(state).filter(spot => spot.kind !== "trpg"), trpgSpot(), ...allSpots("widehanga")].filter(Boolean) },
      ],
      onRegionChange: id => {
        state.flags._ch2_region = id;
        if (id === "widehanga") state.flags._ch2_last_yuzugaya_day = state.day;
        save();
      },
      onStationDeparture: readMorningStationCommute,
    }),
    spotById: id => [...PREPARATION_SPOTS, CITY_HALL, CITY_SHOP, ...knownCityOutings(state)].find(spot => spot.id === id),
    performSpot: visitPreparationSpot,
    nightEvents,
  });
}



